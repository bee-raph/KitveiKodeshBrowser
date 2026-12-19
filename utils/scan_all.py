"""Build a resumable SQLite layout database from the local PDF collection."""
import argparse
from concurrent.futures import ProcessPoolExecutor, wait, FIRST_COMPLETED
from contextlib import closing
import sys

from layout_db import current, store, writer
from scan_layout import PAGES, measure, options, page_name, signature
from vilna_pdf import discover, load_map, locate


def build(args, pages, mapping, db):
    written = skipped = failed = 0
    pending = {}

    def finish():
        nonlocal written, failed
        for future in wait(pending, return_when=FIRST_COMPLETED).done:
            name, source = pending.pop(future)
            try:
                store(db, name, source, future.result())
            except Exception as exc:
                print(f"{name}: {exc}", file=sys.stderr, flush=True)
                failed += 1
            else:
                written += 1
                if written % 100 == 0 or written <= 3:
                    print(f"{written} saved, latest {name}", flush=True)

    # Separate processes for PyMuPDF. Only the parent writes to SQLite.
    with ProcessPoolExecutor(args.jobs) as pool:
        for name in pages:
            if args.limit and written + failed + len(pending) >= args.limit:
                break
            try:
                pdf, n = locate(mapping, name)
                source = signature(pdf, n, args.ocr)
                if not args.force and current(db, name, source):
                    skipped += 1
                    continue
            except (OSError, ValueError) as exc:
                print(f"{name}: {exc}", file=sys.stderr)
                failed += 1
                continue
            pending[pool.submit(measure, pdf, source)] = name, source
            if len(pending) >= args.jobs * 2:
                finish()
        while pending:
            finish()
    print(f"Written {written}, skipped {skipped}, failed {failed}. Database {args.db}")
    return int(bool(failed))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    options(parser)
    parser.add_argument("--start", type=page_name, default=PAGES[0])
    parser.add_argument("--end", type=page_name, default=PAGES[-1])
    parser.add_argument("--limit", type=int, help="Maximum new attempts, excluding skipped pages")
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--force", action="store_true", help="Regenerate even completed pages")
    args = parser.parse_args()
    pages = PAGES[PAGES.index(args.start):PAGES.index(args.end)+1]
    if not pages or args.jobs < 1 or args.limit is not None and args.limit < 1:
        parser.error("Check page order, jobs and limit")
    mapping = load_map(args.root, args.map) if args.map else discover(args.root)
    with closing(writer(args.db)) as db:
        return build(args, pages, mapping, db)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit("Stopped. Repeat the command to resume.")
