"""Measure ornamental frames on the first amud of each local Vilna volume."""
from contextlib import closing

import cv2 as cv
import numpy as np
import pymupdf as fitz

from scan_catalog import CATALOG
from layout_db import DEFAULT_DB, writer
from vilna_pdf import DEFAULT_ROOT, discover, locate


def frame(page):
    pix = page.get_pixmap(colorspace=fitz.csGRAY)
    gray = np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
    ink = cv.dilate((gray<160).astype('uint8'),np.ones((2,2),np.uint8))
    boxes = cv.connectedComponentsWithStats(ink)[2][1:]
    candidates = [(int(x),int(y),int(w),int(h)) for x,y,w,h,_ in boxes
                  if 75<w<195 and 32<h<95 and 50<y<190 and abs(x+w/2-pix.width/2)<60]
    if len(candidates)!=1:
        raise ValueError(f'Expected one opening frame, found {candidates}')
    return candidates[0]


def build():
    mapping = discover(DEFAULT_ROOT)
    with closing(writer(DEFAULT_DB)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS opening_frames(
            page_id INTEGER PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
            x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL)""")
        for book,_,first,_ in CATALOG:
            ref = book+' '+first
            path,n = locate(mapping,ref)
            pid,*source = db.execute(
                'SELECT id,source,pdf_page,source_bytes,modified_ns FROM pages WHERE ref=?',(ref,)
            ).fetchone()
            if source!=[path.name,n,path.stat().st_size,path.stat().st_mtime_ns]:
                raise ValueError('Source changed for '+ref)
            with fitz.open(path) as doc:
                box = frame(doc[n-1])
            db.execute('INSERT OR REPLACE INTO opening_frames VALUES(?,?,?,?,?)',(pid,*box))
        print(db.execute('SELECT count(*) FROM opening_frames').fetchone()[0],'frames')


if __name__=='__main__':
    build()
