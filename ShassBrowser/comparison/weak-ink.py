"""Re-render faint and empty 3x strips at 6x for a separate review list."""
from pathlib import Path
import sys,json,csv
import pymupdf as fitz
import numpy as np
from row_edges import OUT
sys.path.insert(0,str(Path('utils').resolve()))
from full_text import volume
from vilna_pdf import locate,load_map,COLLECTION_MAP

mapping=load_map(Path(sys.argv[1]),COLLECTION_MAP)
with (OUT/'edges-original.jsonl').open() as pages,(OUT/'row-ink.jsonl').open() as scans, \
        Path('comparison/results/weak-ink.csv').open('w',newline='') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(['amud','pdf_page','column','row_index','kind','left','y','right','ink_fraction','near_left','near_right'])
    for p,(ref,probes) in zip(map(json.loads,pages),map(json.loads,scans),strict=True):
        assert p['ref']==ref
        for (k,t,l,y,r,size,_,kind),pair in zip(p['rows'],probes,strict=True):
            if all(pair):continue
            path,n=locate(mapping,ref)
            h=min(4,size*.38)
            pix=volume(path)[n-1].get_pixmap(matrix=fitz.Matrix(6,6),
                clip=(l,y-h,r,y+h),colorspace=fitz.csGRAY)
            im=np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
            ink=(im<195).sum(0)>=3
            x=np.flatnonzero(ink)
            left,right=(round((pix.x+x[0])/6,2),round((pix.x+x[-1]+1)/6,2)) if len(x) else ('','')
            writer.writerow([ref,n,k,t,kind or 'text',round(l,3),y,round(r,3),round(ink.mean(),3),left,right])
