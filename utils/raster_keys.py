"""Re-read endpoints on reconstructed scan-only pages, offline."""
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
import subprocess

import cv2 as cv
import numpy as np
import pymupdf as fitz

from scan_catalog import clean
from layout_db import DEFAULT_DB, fingerprint, read_page, writer
from scan_layout import check_ocr
from vilna_pdf import DEFAULT_ROOT, discover, locate


def measure(ref):
    page = read_page(ref, printed=True)
    path,n = locate(discover(DEFAULT_ROOT),ref)
    if (path.name,n,path.stat().st_size,path.stat().st_mtime_ns) != tuple(
            page[key] for key in ('source','pdf_page','source_bytes','modified_ns')):
        raise ValueError(ref)
    with fitz.open(path) as doc:
        pix = doc[n-1].get_pixmap(matrix=fitz.Matrix(4,4),colorspace=fitz.csGRAY)
    gray = np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
    keys = []
    for role in ('gemara','rashi','tosafot'):
        lines = [r for r in page['lines'] if r['role']==role]
        lines.sort(key=lambda r:r['y0'])
        for start in range(0,len(lines),60):
            rows = lines[start:start+60]
            crops = []
            for row in rows:
                x,y,right,bottom = [round(row[k]*4) for k in ('x0','y0','x1','y1')]
                im = gray[y:bottom,x:right]
                crops.append(cv.threshold(im,0,255,cv.THRESH_BINARY+cv.THRESH_OTSU)[1])
            pitch = max(80,max(im.shape[0] for im in crops)+12)
            width = max(im.shape[1] for im in crops)+40
            canvas = np.full((len(rows)*pitch,width),255,np.uint8)
            for j,im in enumerate(crops):
                h,w = im.shape
                y = j*pitch+(pitch-h)//2
                canvas[y:y+h,-20-w:-20] = im
            proc = subprocess.run(['tesseract','stdin','stdout','-l','heb','--psm','6',
                                   '-c','tessedit_create_tsv=1'],check=True,timeout=120,
                                  input=cv.imencode('.png',canvas)[1].tobytes(),capture_output=True)
            results = [[] for _ in rows]
            for line in proc.stdout.decode().splitlines()[1:]:
                f = line.split('\t',11)
                if f[0]=='5' and len(f)==12 and clean(f[-1]):
                    idx = (int(f[7])+int(f[9])//2)//pitch
                    results[idx].append((int(f[6]),fingerprint(clean(f[-1]))))
            for row,words in zip(rows,results):
                if words:
                    keys.append((page['id'],row['seq'],max(words)[1],min(words)[1]))
    return keys


if __name__=='__main__':
    check_ocr()
    with closing(writer(DEFAULT_DB)) as db, ProcessPoolExecutor(4) as pool:
        refs = [ref for ref, in db.execute("SELECT ref FROM pages WHERE method='raster' ORDER BY ref DESC")]
        db.execute("""CREATE TABLE IF NOT EXISTS raster_keys(
            page_id INTEGER NOT NULL, printed_seq INTEGER NOT NULL,
            first_key BLOB NOT NULL, last_key BLOB NOT NULL,
            PRIMARY KEY(page_id,printed_seq),
            FOREIGN KEY(page_id,printed_seq) REFERENCES printed_lines(page_id,seq) ON DELETE CASCADE
        ) WITHOUT ROWID""")
        for ref,keys in zip(refs,pool.map(measure,refs)):
            with db:
                db.executemany("INSERT OR REPLACE INTO raster_keys VALUES(?,?,?,?)",keys)
            print(ref,len(keys),flush=True)
