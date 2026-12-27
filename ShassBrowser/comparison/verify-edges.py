"""Independent 4x PDF crops for the candidate lines only."""
from pathlib import Path
from multiprocessing import Pool
import json,sys
import numpy as np
import pymupdf as fitz
from row_edges import bounds, OUT
sys.path.insert(0,str(Path('utils').resolve()))
from vilna_pdf import load_map, locate, COLLECTION_MAP
from full_text import volume

def verify(task):
    ref,path,number,columns=task
    page=volume(path)[number-1]
    results=[]
    for k,edits in columns.items():
        for t,l,y,r,a,b in edits:
            # Use a separate zoom, threshold, vertical band and gap tolerance.
            pad=6 if k=='0' else 4.8
            pix=page.get_pixmap(matrix=fitz.Matrix(4,4),colorspace=fitz.csGRAY,
                clip=(min(l,a)-15,y-pad,max(r,b)+15,y+pad))
            im=np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
            center=round(y*4)-pix.y
            h=14 if k=='0' else 11
            mask=(im[center-h:center+h]<145).sum(0)>=3
            # Compare both normal and widely spaced typesetting. Both
            # probes begin at the original box, without seeding a new edge.
            pair=[]
            for gap in ((28,36,48) if k=='0' else (20,28,40)):
                edges=bounds(mask,round(l*4)-pix.x,round(r*4)-pix.x,gap,4)
                if edges:edges=[pix.x/4+x for x in edges]
                pair.append(edges)
            results.append([int(k),t,pair])
    return json.dumps([ref,results])

if __name__=='__main__':
    mapping=load_map(Path(sys.argv[1]),COLLECTION_MAP)
    edits=json.loads(Path('public/line-edges.js').read_text().split('globalThis.scanEdges=')[1])
    tasks=[(ref,*locate(mapping,ref),cols) for ref,cols in edits.items()]
    with Pool(5) as pool, (OUT/'edge-check.jsonl').open('w') as f:
        for line in pool.imap(verify,tasks):print(line,file=f)
