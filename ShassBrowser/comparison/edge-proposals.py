"""Audit every line and re-read plausible changes against the page raster."""
import sys, json
from pathlib import Path
from multiprocessing import Pool
import numpy as np
from row_edges import DIR, OUT, measure
sys.path.insert(0,str(Path('utils').resolve()))
import full_text_review as tess
from scan_catalog import clean

def ocr(im,l,y,r,h):
    tile=im[round((y-h)*3):round((y+h)*3),round(3*l)-2:round(3*r)+2]
    arr=np.pad((1-tile)*255,10,constant_values=255)
    height,width=arr.shape
    api,handle=tess.api,tess.handle
    api['BaseAPIClearAdaptiveClassifier'](handle)
    api['BaseAPISetImage'](handle,arr.ctypes.data,width,height,1,width)
    ptr=api['BaseAPIGetUTF8Text'](handle)
    if not ptr:return ''
    text=clean(tess.ct.string_at(ptr).decode())
    api['DeleteText'](ptr)
    return text

def propose(task):
    page,previous,extra=task
    ref=page['ref']
    rows=page['rows']
    raw=measure(page,extra)
    _,pairs=json.loads(raw)
    findings=[] if previous is None else previous
    known={(v[0],v[1]) for v in findings if not v[5]}
    im=None
    for i,((k,t,l,y,r,size,text,kind),(light,dark)) in enumerate(zip(rows,pairs)):
        if not light or not dark or kind:continue
        for side,old in enumerate([l,r]):
            x=light[side]
            delta=(x-old)*(1 if side else -1)
            if abs(delta)<4 or abs(dark[side]-x)>1.5:continue
            near=[q for q in rows if q[0]==k and 4<abs(q[3]-y)<56 and
                  min(r,q[4])-max(l,q[2])>.4*(r-l)]
            ix=2+side*2
            support=[q[ix] for q in near if abs(q[ix]-x)<2.5]
            prior=sum(abs(q[ix]-old)<2.5 for q in near)
            target=round(float(np.median(support)),3) if len(support)>=2 else round(x+(.5 if side else -.5),3)
            a,b=(l,target) if side else (target,r)
            if previous is not None and ((i,side) in known or delta<5 or len(support)<2 or
                    prior>=len(support) or (extra>6 and (prior>1 or len(support)<3)) or delta>60 or not (r-l>38)):continue
            reason=''
            if b-a<24 or r-l<20 or abs(delta)>85:reason='extent'
            elif any(j!=i and abs(q[3]-y)<.65*max(q[5],size) and
                     min(b,q[4])-max(a,q[2])>.1 for j,q in enumerate(rows)):reason='neighbor'
            elif abs(delta)<5 and len(support)<2:reason='small'
            source=clean(text)
            before=after=None
            if not reason:
                if im is None:
                    with np.load(DIR/(ref+'.npz')) as z:im=np.unpackbits(z['light'],axis=1)
                h=min(5.6,max(3.5,size*(.43 if k else .48)))
                before=ocr(im,l,y,r,h)
                after=ocr(im,a,y,b,h)
            findings.append([i,side,target,len(support),prior,reason,source,before,after])
    return raw,json.dumps([ref,findings],ensure_ascii=False)

def jobs(previous,extra):
    with (OUT/'edges-original.jsonl').open() as f:
        if previous:
            with (OUT/(previous+'-review.jsonl')).open() as first:
                for line,review in zip(f,first,strict=True):
                    p=json.loads(line)
                    ref,findings=json.loads(review)
                    assert p['ref']==ref
                    yield p,findings,extra
        else:
            for line in f:yield json.loads(line),None,0

if __name__=='__main__':
    previous,prefix,extra={'normal':(None,'row',0),'wide':('row','wide',6),
                           'spaced':('wide','spaced',15)}[sys.argv[1]]
    with Pool(5,initializer=tess.init) as pool, (OUT/(prefix+'-ink.jsonl')).open('w') as ink, (OUT/(prefix+'-review.jsonl')).open('w') as review:
        for i,(a,b) in enumerate(pool.imap(propose,jobs(previous,extra),chunksize=4),1):
            print(a,file=ink)
            print(b,file=review,flush=True)
            if i%250==0:print(i,flush=True)
        assert i==5350
