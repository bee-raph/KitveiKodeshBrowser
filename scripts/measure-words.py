"""Extract RTL ink widths for weak columns. No recognized text is exported."""
import sys
from pathlib import Path
import json
import numpy as np
import pymupdf
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from vilna_pdf import locate, load_map, DEFAULT_ROOT, COLLECTION_MAP

def measure(img, row):
    k,x,y,r,h=row
    left,right=round(x*4),round(r*4)
    mid=round(4*y)
    height=round(min(12,h)*1.45)
    crop=img[mid-height:mid+height,left:right]
    occupied=np.flatnonzero((crop<155).sum(axis=0)[::-1]>=2)
    if len(occupied)<10:return []
    gaps=np.diff(occupied)
    # Small gaps separate letters. Word spaces are typically justified
    # to a common width within a line. Keep punctuation with its word.
    large=gaps[gaps>max(5,h*.6)]
    if not len(large):return []
    gap=max(5,min(h*1.15,np.median(large)*.63))
    runs=np.split(occupied,np.flatnonzero(gaps>gap)+1)
    return [int(v[-1]-v[0]+1) for v in runs if len(v)>=max(5,h*.64)]

mapping=load_map(DEFAULT_ROOT,COLLECTION_MAP)
profiles={}
for ref,stats,rows in map(json.loads,sys.stdin):
    weak={s[0] for s in stats if (s[5] if len(s)>5 else s[2])<.5*s[1]}
    if not weak:continue
    f,n=locate(mapping,ref)
    with pymupdf.open(f) as doc:
        pix=doc[n-1].get_pixmap(matrix=pymupdf.Matrix(4,4),colorspace=pymupdf.csGRAY)
        img=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
        result={}
        for row in rows:
            k,x,y,r,_=row
            if k not in weak:continue
            widths=measure(img,row)
            if len(widths)>=4:
                result[f'{k},{int(x+.5)},{int(y+.5)},{int(r+.5)}']=widths
        if result:profiles[ref]=result
target=Path('scripts/ink-widths.json')
previous=json.loads(target.read_text()) if target.exists() else {}
for ref,values in profiles.items():
    previous.setdefault(ref,{}).update(values)
target.write_text(json.dumps(previous,indent=1)+'\n')
