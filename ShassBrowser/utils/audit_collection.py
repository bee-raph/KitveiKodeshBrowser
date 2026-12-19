"""Measure both SQLite layouts against the same 144 dpi raster for every page."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
import csv
from functools import lru_cache
from pathlib import Path
import sqlite3

import cv2 as cv
import numpy as np
import pymupdf as fitz

from layout_db import DEFAULT_DB
from vilna_pdf import DEFAULT_ROOT, discover, locate

SCALE = 2


@lru_cache(2)
def document(path):
    return fitz.open(path)


def strip_observations(ink):
    # Same 24 point wide strips as the Poppler sample audit. A connected
    # run in y represents a local observation, not necessarily an entire line.
    width = 24*SCALE
    profiles = ink[:,:ink.shape[1]//width*width].reshape(len(ink),-1,width).mean(axis=2)
    result = []
    for i,density in enumerate(profiles.T):
        profile = np.convolve(density, [.25,.5,.25], mode="same")
        edges = np.flatnonzero(np.diff(np.r_[False,profile>.055,False]))
        top,bottom = edges[::2],edges[1::2]
        valid = ((bottom-top)>=2.5*SCALE) & ((bottom-top)<=11*SCALE)
        if len(top):
            valid &= np.maximum.reduceat(profile,edges[edges<len(profile)])[::2]>=.20
        result.append((i*width, (top[valid]+bottom[valid])*.5))
    return result


def measure(ink, observations, rows):
    boxes=np.rint(np.asarray(rows)*SCALE).astype(int)
    mask=np.zeros_like(ink)
    for x,y,r,b in boxes:
        mask[y:b,x:r]+=1
    covered=cv.countNonZero(cv.bitwise_and(ink,ink,mask=mask))
    multiple=cv.countNonZero(cv.bitwise_and(ink,ink,mask=cv.compare(mask,1,cv.CMP_GT)))
    x,y,r,b=boxes.T
    centers=(y+b)*.5
    aligned=0
    for left,hits in observations:
        ys=centers[np.minimum(r,left+24*SCALE)-np.maximum(x,left)>=8*SCALE]
        distances=np.abs(hits[:,None]-ys)
        a,c=np.nonzero(distances<=2*SCALE)
        # Greedy one-to-one nearest centers within the 2 pt tolerance.
        taken=set()
        used=set()
        for idx in distances[a,c].argsort(kind='stable'):
            i,j=a[idx],c[idx]
            if i not in used and j not in taken:
                taken.add(j)
                used.add(i)
        aligned+=len(used)
    return covered,multiple,aligned


def inspect(task):
    dbfile,ref,path,num=task
    with closing(sqlite3.connect(dbfile,uri=True,timeout=60)) as db:
        db.execute("BEGIN")
        pid,source,n=db.execute("SELECT id,source,pdf_page FROM pages WHERE ref=?",(ref,)).fetchone()
        if (source,n)!=(path.name,num):
            raise ValueError(ref)
        new=db.execute("SELECT x0,y0,x1,y1 FROM printed_lines WHERE page_id=? ORDER BY seq",(pid,)).fetchall()
        if not new:
            return None
        old=db.execute("SELECT x0,y0,x1,y1 FROM lines WHERE page_id=? ORDER BY seq",(pid,)).fetchall()
        spans=db.execute("SELECT count(distinct column_id) FROM printed_lines WHERE page_id=?",(pid,)).fetchone()[0]
    page=document(path)[n-1]
    pix=page.get_pixmap(matrix=fitz.Matrix(SCALE,SCALE),colorspace=fitz.csGRAY,alpha=False,annots=False)
    gray=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
    _,ink=cv.threshold(gray,0,1,cv.THRESH_BINARY_INV|cv.THRESH_OTSU)
    observations=strip_observations(ink)
    count=sum(len(hits) for _,hits in observations)
    total=cv.countNonZero(ink)
    if not total or not count:
        raise ValueError("Empty reference: "+ref)
    record=dict(ref=ref,source=source,pdf_page=n,fragments=len(old),printed_lines=len(new),
                column_spans=spans,ink_pixels=total,strip_bands=count)
    for suffix,rows in [('before',old),('after',new)]:
        covered,multiple,aligned=measure(ink,observations,rows)
        for key,value,den in [('covered',covered,total),('overlap',multiple,total),('aligned',aligned,count)]:
            record[key+'_'+suffix]=value
            record[key+'_pct_'+suffix]=round(100*value/den,3)
    return record


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    parser.add_argument('--out',type=Path,default=DEFAULT_DB.parent/'reconstruction'/'collection.csv')
    parser.add_argument('--jobs',type=int,default=3)
    parser.add_argument('--resume',action='store_true',help='Reuse completed rows from this same build')
    args=parser.parse_args()
    mapping=discover(DEFAULT_ROOT)
    uri=args.db.resolve().as_uri()+'?mode=ro'
    with closing(sqlite3.connect(uri,uri=True)) as db:
        refs=[r[0] for r in db.execute('SELECT ref FROM pages ORDER BY ref')]
    done=set()
    if args.resume and args.out.exists():
        with args.out.open(encoding='utf-8-sig') as f:
            done={r['ref'] for r in csv.DictReader(f)}
    tasks=[(uri,ref,*locate(mapping,ref)) for ref in refs if ref not in done]
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with ProcessPoolExecutor(args.jobs) as pool, args.out.open('a' if done else 'w',encoding='utf-8-sig',newline='') as f:
        writer=None
        for row in pool.map(inspect,tasks,chunksize=5):
            if row is None:
                continue
            if writer is None:
                writer=csv.DictWriter(f,fieldnames=row.keys())
                if not done:writer.writeheader()
            writer.writerow(row)
            done.add(row['ref'])
            if len(done)%100==0:
                f.flush()
                print(len(done),flush=True)
    if done!=set(refs):
        raise SystemExit(f"{len(set(refs)-done)} pages pending reconstruction")
    print("Verified",len(done))


if __name__=='__main__':
    main()
