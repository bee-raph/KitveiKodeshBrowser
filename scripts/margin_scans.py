"""Measure the outer columns in PDF points. No scan text is exported."""
import json, re, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
from statistics import median

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from vilna_pdf import locate, load_map, DEFAULT_ROOT, COLLECTION_MAP

@lru_cache(maxsize=2)
def book(path):
    return pymupdf.open(path)

def clean(s):
    return re.sub('[^א-ת]', '', unicodedata.normalize('NFKD', s))

def column(words, width, right, default):
    # The white gutter is a local minimum in the count of words crossing it.
    edge = width if right else 0
    candidates = [w for w in words if abs(w[0]-edge)<175 and 18<w[2]<755]
    if not candidates:
        return None
    heads = [w for w in candidates if w[2]<84 and w[3] in
             ('משפט','מסורת','מםורת','עין','השס','מצוה','השמ')]
    centre = median(w[0] for w in heads) if heads else edge+(-73 if right else 73)
    sign = -1 if right else 1
    def cost(x):
        return sum(abs(a-x)<b/2+1 for a,b,_,_ in candidates)+abs(x-centre-sign*32)*0.6
    gutter = min((centre+sign*i for i in range(19,49)), key=cost)
    rail = sorted(((y,x,b,t) for x,b,y,t in candidates if 0<(gutter-x)*sign<64))
    if len(rail)<6:
        return None
    rows = []
    for row in rail:
        if not rows or row[0]-rows[-1][0][0]>3:
            rows.append([])
        rows[-1].append(row)
    lines = [(round(median(w[0] for w in line),1), ''.join(w[3] for w in sorted(line,key=lambda w:-w[1]))) for line in rows]
    starts = []
    for i,(y,label) in enumerate(lines):
        kind = None
        if re.search('חננאל|חננל|רב[יי]?נו?חנ',label):
            kind = 'chananel'
        elif 'תורהאור' in label or 'תורהאוד' in label:
            kind = 'verses'
        elif y<90 and ('משפט' in label or 'נרמצו' in label):
            kind = 'ein'
        elif y<90 and re.search('מ[סם]ורת',label):
            kind = 'masoret'
        elif re.search('הגהות|גליוןהש|תוספות|מוסףרשי|רבינוגרש',label) and len(label)<16:
            kind = 'other'
        if kind and (not starts or starts[-1][1]!=kind):
            starts.append((i,kind))
    if not starts or starts[0][0]>2:
        starts.insert(0,(0,default))
    regions = []
    for (i,kind),(j,_) in zip(starts,starts[1:]+[(len(lines),'')]):
        if kind=='other':
            continue
        ys = [y for y,_ in lines[i:j]]
        if len(ys)>1:
            regions.append(dict(kind=kind,rows=ys))
    return dict(x=round(min(x-b/2 for _,x,b,_ in rail),1),
                end=round(max(x+b/2 for _,x,b,_ in rail),1),regions=regions)

def measure(job):
    ref,path,n = job
    page = book(path)[n-1]
    W = page.rect.width
    words = [((x+b)/2,b-x,(y+z)/2,clean(t)) for x,y,b,z,t,*_ in page.get_text('words') if clean(t)]
    kinds = ['ein','masoret'] if ref.endswith('a') else ['masoret','ein']
    return ref,dict(width=round(W,1),height=round(page.rect.height,1),
                    left=column(words,W,False,kinds[0]),right=column(words,W,True,kinds[1]))

if __name__=='__main__':
    mapping = load_map(DEFAULT_ROOT,COLLECTION_MAP)
    refs = sorted(p.stem.replace('_',' ') for p in (ROOT/'public/texts').glob('*.json'))
    jobs = [(r,*locate(mapping,r)) for r in refs]
    dest = ROOT/'.desktop-cache/margin-scans.json'
    dest.parent.mkdir(exist_ok=True)
    with ProcessPoolExecutor(5) as pool:
        data = {}
        for i,(ref,scan) in enumerate(pool.map(measure,jobs,chunksize=24)):
            data[ref]=scan
            if i%500==0: print(i,ref,flush=True)
    dest.write_text(json.dumps(data))
