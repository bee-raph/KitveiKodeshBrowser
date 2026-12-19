"""SQLite storage for PDF measurements. No network, OCR or reader dependencies."""
from contextlib import closing
from hashlib import blake2b
from pathlib import Path
import sqlite3

DEFAULT_DB = Path(__file__).resolve().parents[1] / "layouts" / "vilna.sqlite3"
VERSION = 1


def fingerprint(normalized):
    """Exact lookup key for a single normalized Hebrew word."""
    return blake2b(normalized.encode("utf-8"), digest_size=12).digest() if normalized else None


def writer(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=30)
    db.execute("PRAGMA foreign_keys=ON")
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version not in (0, VERSION) or (not version and db.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table'").fetchone()):
        db.close()
        raise ValueError("Not a compatible Vilna layout database")
    db.executescript("""
        CREATE TABLE IF NOT EXISTS pages(
            id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE,
            source TEXT NOT NULL, pdf_page INTEGER NOT NULL CHECK(pdf_page>0),
            source_bytes INTEGER NOT NULL, modified_ns INTEGER NOT NULL,
            extractor INTEGER NOT NULL, forced_ocr INTEGER NOT NULL,
            width REAL NOT NULL, height REAL NOT NULL, method TEXT NOT NULL,
            line_count INTEGER NOT NULL CHECK(line_count>0), keyed_count INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS lines(
            page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            seq INTEGER NOT NULL, x0 REAL NOT NULL, y0 REAL NOT NULL,
            x1 REAL NOT NULL, y1 REAL NOT NULL,
            baseline REAL, font TEXT, font_size REAL,
            first_key BLOB, last_key BLOB,
            PRIMARY KEY(page_id,seq), CHECK(x1>x0 AND y1>y0)
        ) WITHOUT ROWID;
    """)
    db.execute(f"PRAGMA user_version={VERSION}")
    return db


def current(db, ref, source):
    return db.execute("""
        SELECT 1 FROM pages WHERE ref=? AND source=? AND pdf_page=?
        AND source_bytes=? AND modified_ns=? AND extractor=? AND forced_ocr=?
        AND line_count=(SELECT count(*) FROM lines WHERE page_id=pages.id)
    """, (ref, *source)).fetchone() is not None


def store(db, ref, source, result):
    width, height, method, lines = result
    keyed = sum(row[-1] is not None for row in lines)
    if not lines or not keyed:
        raise ValueError("No readable Hebrew line endpoints")
    with db:
        db.execute("DELETE FROM pages WHERE ref=?", (ref,))
        page_id = db.execute("""
            INSERT INTO pages(ref,source,pdf_page,source_bytes,modified_ns,extractor,forced_ocr,
                              width,height,method,line_count,keyed_count)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
        """, (ref, *source, width, height, method, len(lines), keyed)).lastrowid
        db.executemany("INSERT INTO lines VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                       ((page_id, seq, *row) for seq, row in enumerate(lines)))
    return keyed


def read_page(ref, path=DEFAULT_DB, *, printed=False, endpoints=False):
    """Read a consistent snapshot of one page, leaving the stored keys as bytes."""
    with closing(sqlite3.connect(Path(path).resolve().as_uri()+"?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        page = db.execute("SELECT * FROM pages WHERE ref=?", (ref,)).fetchone()
        if page is None:
            return None
        if printed:
            lines = db.execute("SELECT * FROM printed_lines WHERE page_id=? ORDER BY seq",
                               (page["id"],)).fetchall()
            if not lines:
                raise KeyError(f"No reconstructed rows for {ref}")
            items = [dict(row, sources=[]) for row in lines]
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='line_roles'").fetchone():
                for i, role, score in db.execute(
                    "SELECT printed_seq,role,confidence FROM line_roles WHERE page_id=?", (page["id"],)
                ):
                    items[i].update(role=role, confidence=score)
            for i, j in db.execute("SELECT printed_seq,source_seq FROM fragment_links WHERE page_id=?",
                                   (page["id"],)):
                items[i]["sources"].append(j)
            if endpoints:
                fragments = {r["seq"]:dict(r) for r in db.execute(
                    "SELECT * FROM lines WHERE page_id=?", (page["id"],))}
                for item in items:
                    item["fragments"] = [fragments[j] for j in item["sources"]]
                if page["method"]=="raster" and db.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name='raster_keys'"
                ).fetchone():
                    for i,first,last in db.execute(
                        "SELECT printed_seq,first_key,last_key FROM raster_keys WHERE page_id=?", (page["id"],)
                    ):
                        items[i]["fragments"] = [dict(items[i],first_key=first,last_key=last)]
            frame = None
            if db.execute("SELECT 1 FROM sqlite_master WHERE name='opening_frames'").fetchone():
                frame = db.execute("SELECT x,y,w,h FROM opening_frames WHERE page_id=?",
                                   (page["id"],)).fetchone()
            return dict(page, frame=tuple(frame) if frame else None, lines=items, line_count=len(items), source_count=page["line_count"],
                        keyed_count=None)
        lines = db.execute("SELECT * FROM lines WHERE page_id=? ORDER BY seq", (page["id"],))
        return dict(page, lines=[dict(row) for row in lines])
