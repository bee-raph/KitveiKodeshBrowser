"""Build a separate SQLite candidate for physical lines and column spans."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
from functools import lru_cache
import json
from pathlib import Path
import random
import sqlite3

import pymupdf as fitz

from layout_db import DEFAULT_DB, read_page
from printed_lines import reconstruct, S
from vilna_pdf import DEFAULT_ROOT, discover, locate

OUT = DEFAULT_DB.parent / 'reconstruction'
SCHEMA = """
CREATE TABLE IF NOT EXISTS printed_lines(
 page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
 seq INTEGER NOT NULL, x0 REAL NOT NULL, y0 REAL NOT NULL, x1 REAL NOT NULL, y1 REAL NOT NULL,
 column_id INTEGER NOT NULL, column_left REAL NOT NULL, column_right REAL NOT NULL,
 PRIMARY KEY(page_id,seq),
 CHECK(x0<x1 AND y0<y1 AND column_left<=x0 AND column_right>=x1)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS fragment_links(
 page_id INTEGER NOT NULL, printed_seq INTEGER NOT NULL, source_seq INTEGER NOT NULL,
 PRIMARY KEY(page_id,printed_seq,source_seq),
 FOREIGN KEY(page_id,printed_seq) REFERENCES printed_lines(page_id,seq) ON DELETE CASCADE,
 FOREIGN KEY(page_id,source_seq) REFERENCES lines(page_id,seq) ON DELETE CASCADE
) WITHOUT ROWID;
"""


@lru_cache(maxsize=2)
def document(path):
    return fitz.open(path)


def calculate(task):
    ref, path, n, source = task
    orig=read_page(ref,source)
    if (orig['source'],orig['pdf_page'],orig['source_bytes'],orig['modified_ns']) != (
            path.name,n,path.stat().st_size,path.stat().st_mtime_ns):
        raise ValueError('PDF mapping or file changed for '+ref)
    page=document(path)[n-1]
    rows,links,columns=reconstruct(page,orig['lines'])
    output=[]
    for i,((x,y,r,b),(col,l,h)) in enumerate(zip(rows,columns,strict=True)):
        output.append((orig['id'],i,x/S,y/S,min(r/S,page.rect.width),min(b/S,page.rect.height),
                       col,l/S,min(h/S,page.rect.width)))
    if not output:
        raise ValueError('No printed lines on '+ref)
    return orig['id'],output,[(orig['id'],i,j) for i,ids in enumerate(links) for j in ids]


def build(source,out,refs,jobs):
    if out.resolve()==source.resolve():
        raise ValueError('Use a separate candidate path')
    if jobs<1:
        raise ValueError("Use at least one worker")
    mapping=discover(DEFAULT_ROOT)
    tasks=[(ref,*locate(mapping,ref),source) for ref in refs]
    out.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(source.resolve().as_uri()+'?mode=ro',uri=True)) as src, closing(sqlite3.connect(out)) as db:
        if db.execute('PRAGMA user_version').fetchone()[0]==0:
            src.backup(db)
        db.execute('PRAGMA foreign_keys=ON')
        db.executescript(SCHEMA)
        db.execute('ATTACH DATABASE ? AS original',(source.resolve().as_uri()+'?mode=ro',))
        if db.execute('SELECT * FROM original.pages EXCEPT SELECT * FROM main.pages LIMIT 1').fetchone():
            raise ValueError('Stale candidate. Use a fresh output path.')
        db.execute('DETACH DATABASE original')
        with ProcessPoolExecutor(jobs) as pool:
            for count,(pid,rows,links) in enumerate(pool.map(calculate,tasks),1):
                with db:
                    db.execute('DELETE FROM printed_lines WHERE page_id=?',(pid,))
                    db.executemany('INSERT INTO printed_lines VALUES(?,?,?,?,?,?,?,?,?)', rows)
                    db.executemany('INSERT INTO fragment_links VALUES(?,?,?)',links)
                if count%20==0:print(count,flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    parser.add_argument('--out',type=Path,default=OUT/'candidate.sqlite3')
    parser.add_argument('--jobs',type=int,default=4)
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--refs',type=Path,nargs='+')
    group.add_argument('--all',action='store_true',help='Reconstruct every page in the source database')
    args=parser.parse_args()
    if args.refs:
        refs=[ref for path in args.refs for ref in json.loads(path.read_text())]
    else:
        with closing(sqlite3.connect(args.db.resolve().as_uri()+'?mode=ro',uri=True)) as db:
            refs=[r[0] for r in db.execute('SELECT ref FROM pages ORDER BY ref')]
        if not args.all:
            refs=random.Random(61709).sample(refs,min(100,len(refs)))
    build(args.db,args.out,refs,args.jobs)


if __name__=='__main__':
    main()
