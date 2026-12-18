"""Refine a v5 layout database into a separate candidate, preserving all lookup keys."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
from pathlib import Path
import sqlite3

from ink_geometry import refine
from layout_db import DEFAULT_DB
from scan_layout import VERSION, volume
from vilna_pdf import DEFAULT_ROOT, COLLECTION_MAP, load_map, locate


def calculate(job):
    path, source, rows = job
    ref, page_id, n, size, modified, w, h = source
    pdf = volume(path, size, modified)
    page = pdf[n-1]
    if (page.rect.width, page.rect.height) != (w,h):
        raise ValueError(f"Unexpected PDF dimensions for {ref}")
    new = refine(page, rows)
    return ref, page_id, [(*row,page_id,i) for i,(old,row) in
                         enumerate(zip(rows,new,strict=True)) if row != old]


def jobs(db, mapping):
    for row in db.execute("""SELECT ref,id,pdf_page,source_bytes,modified_ns,width,height,source
                             FROM pages WHERE extractor=5 ORDER BY source,pdf_page"""):
        ref, page_id, n, size, modified, w, h, filename = row
        path, mapped = locate(mapping,ref)
        stat = path.stat()
        if (path.name,mapped,stat.st_size,stat.st_mtime_ns) != (filename,n,size,modified):
            raise ValueError(f"Source changed for {ref}")
        rows = db.execute("""SELECT x0,y0,x1,y1,baseline FROM lines
                             WHERE page_id=? ORDER BY seq""",(page_id,)).fetchall()
        yield path, row[:-1], rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source",type=Path,default=DEFAULT_DB)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--jobs",type=int,default=4)
    args = parser.parse_args()
    if args.source.resolve()==args.out.resolve():
        parser.error("Choose a separate output file")
    mapping=load_map(DEFAULT_ROOT,COLLECTION_MAP)
    with closing(sqlite3.connect(args.source.resolve().as_uri()+"?mode=ro",uri=True)) as src:
        if not args.out.exists():
            with closing(sqlite3.connect(args.out)) as dest:
                src.backup(dest)
        with closing(sqlite3.connect(args.out)) as db:
            db.execute("ATTACH DATABASE ? AS original",(args.source.resolve().as_uri()+"?mode=ro",))
            if db.execute("""SELECT count(*) FROM pages JOIN original.pages AS old
                ON pages.id=old.id AND pages.ref=old.ref AND pages.source=old.source
                AND pages.modified_ns=old.modified_ns AND pages.line_count=old.line_count""").fetchone()[0] != db.execute("SELECT count(*) FROM original.pages").fetchone()[0]:
                raise ValueError("Candidate does not correspond to source")
            db.execute("DETACH DATABASE original")
            db.execute("PRAGMA cache_size=-64000")
            # Bound work in flight and commit batches for resumability.
            from itertools import islice
            total=0
            with ProcessPoolExecutor(args.jobs) as pool:
                while batch:=list(islice(jobs(db,mapping),100)):
                    with db:
                        for ref,page_id,updates in pool.map(calculate,batch):
                            db.executemany("""UPDATE lines SET x0=?,y0=?,x1=?,y1=?,baseline=?
                                              WHERE page_id=? AND seq=?""",updates)
                            db.execute("UPDATE pages SET extractor=? WHERE id=?",(VERSION,page_id))
                            total+=1
                            if not updates:
                                print("Retained",ref,flush=True)
                    print(total,ref,flush=True)


if __name__=="__main__":
    main()
