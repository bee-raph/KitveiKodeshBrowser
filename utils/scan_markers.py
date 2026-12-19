"""Locate raised reference signs by matching neighboring print to Sefaria words."""
from margin_scans import ROOT, book, load_map, DEFAULT_ROOT, COLLECTION_MAP, locate, clean
from concurrent.futures import ProcessPoolExecutor
from collections import defaultdict
import re, json

def norm(s):
    return clean(s).translate(str.maketrans('ךםןףץ','כמנפצ','וי'))

def measure(job):
    ref,path,n=job
    page=book(path)[n-1]
    words=page.get_text('words')
    bands=defaultdict(list)
    for x,y,b,z,t,*_ in words:
        if z-y>=7.6 and 80<x<page.rect.width-65:
            bands[int((y+z)/2)].append((x,b,t))
    body=json.loads((ROOT/'public/texts'/(ref.replace(' ','_')+'.json')).read_text())
    offsets={}
    text=''
    for seg,raw in enumerate(body['he'],1):
        tokens=[t for t in re.sub('<[^>]*>','',raw).replace('&nbsp;',' ').split() if clean(t)]
        for i,t in enumerate(tokens):
            offsets[len(text)]=(seg,i)
            text+=norm(t)
    found=[]
    for x,y,b,z,t,*_ in words:
        if not (2<z-y<6.8 and 100<x<page.rect.width-85 and y>40):continue
        letter=clean(t)
        if not re.fullmatch('[א-ת]|[1-9]',letter or t):continue
        near=sorted([w for k in range(int(y)+1,int(y)+8) for w in bands[k]],reverse=True)
        right=[w for w in near if w[0]>=b-1.2]
        left=[w for w in near if w[1]<=x+1.2]
        if not left or x-left[0][1]>11:continue
        after=norm(''.join(w[2] for w in left[:12]))
        before=norm(''.join(w[2] for w in right[-12:])) if right and right[-1][0]-b<10 else ''
        # Require a unique match across the marker or on its following phrase.
        pos=None
        for a,c in [(5,6),(3,6),(6,3),(0,10),(0,8)]:
            if len(before)<a or len(after)<c:continue
            phrase=before[len(before)-a:]+after[:c]
            at=text.find(phrase)
            if at>=0 and text.find(phrase,at+1)<0 and at+a in offsets:
                pos=offsets[at+a]
                break
        if not pos:continue
        paren=any(p in t for p in '()') or any(abs(y-u)<1.6 and min(abs(x-r),abs(b-l))<2.5 and ('(' in s or ')' in s) for l,u,r,v,s,*_ in words if v-u<7)
        kind='masoret' if paren else 'ein' if letter else 'verses'
        found.append([*pos,kind,letter or t])
    return ref,sorted(found)

if __name__=='__main__':
    mapping=load_map(DEFAULT_ROOT,COLLECTION_MAP)
    refs=sorted(p.stem.replace('_',' ') for p in (ROOT/'public/texts').glob('*.json'))
    with ProcessPoolExecutor(5) as pool:
        out={}
        for i,(ref,items) in enumerate(pool.map(measure,[(r,*locate(mapping,r)) for r in refs],chunksize=20)):
            if items:out[ref]=items
            if not i%500:print(i,ref,flush=True)
    (ROOT/'.desktop-cache/scan-markers.json').write_text(json.dumps(out,ensure_ascii=False))
