"""Second OCR pass for weak columns, keyed by the merged line rectangle."""
import json, sys, subprocess, hashlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
import pymupdf
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from vilna_pdf import locate, load_map, DEFAULT_ROOT, COLLECTION_MAP
from scan_catalog import clean

def measure(record):
    ref,stats,rows=record
    roles={s[0] for s in stats if s[-1]<s[1]*.5}
    rows=[r for r in rows if r[0] in roles]
    if not rows:return ref,{}
    path,n=locate(load_map(DEFAULT_ROOT,COLLECTION_MAP),ref)
    with pymupdf.open(path) as doc:
        pix=doc[n-1].get_pixmap(matrix=pymupdf.Matrix(4,4),colorspace=pymupdf.csGRAY)
        img=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
    output={}
    pitch=72
    for start in range(0,len(rows),40):
        block=rows[start:start+40]
        canvas=np.full((pitch*len(block),pix.width+50),255,np.uint8)
        for i,(k,x,y,r,h) in enumerate(block):
            t,b=round(4*y-1.84*h),round(4*y+1.84*h)
            clip=img[t:b,round(x*4):round(r*4)]
            h,w=clip.shape
            if h>pitch:continue
            top=i*pitch+(pitch-h)//2
            canvas[top:top+h,-20-w:-20]=clip
        raw=subprocess.run(['tesseract','stdin','stdout','-l','heb','--psm','6','-c','tessedit_create_tsv=1'],
            input=cv2.imencode('.png',canvas)[1].tobytes(),capture_output=True,check=True).stdout
        parts=[[] for _ in block]
        for line in raw.decode().splitlines()[1:]:
            v=line.split('\t',11)
            if len(v)!=12 or v[0]!='5':continue
            value=clean(v[-1])
            if value:parts[(int(v[7])+int(v[9])//2)//pitch].append((int(v[6]),value))
        for row,words in zip(block,parts):
            if len(words)<2:continue
            k,x,y,r,h=row
            output[f'{k},{int(x+.5)},{int(y+.5)},{int(r+.5)}']=[hashlib.blake2b(w.encode(),digest_size=12).hexdigest() for _,w in [max(words),min(words)]]
    return ref,output

if __name__=='__main__':
    with ProcessPoolExecutor(4) as pool:
        output={r:v for r,v in pool.map(measure,map(json.loads,sys.stdin)) if v}
    target=Path('scripts/ocr-edges.json')
    previous=json.loads(target.read_text()) if target.exists() else {}
    for ref,values in output.items():
        previous.setdefault(ref,{}).update(values)
    target.write_text(json.dumps(previous,indent=1)+'\n')
    print(len(output))
