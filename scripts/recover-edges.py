"""Recover endpoint candidates where the embedded OCR split words into letters.
Usage: python3 scripts/recover-edges.py < first-pass.jsonl (one [ref, stats] per page).
Outputs only hashed candidates, never the transcription.
"""
import re, json, subprocess, sys, hashlib, sqlite3, unicodedata
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from html import unescape

root = Path(__file__).resolve().parents[1]
db = sqlite3.connect(f'file:{root}/layouts/vilna.sqlite3?mode=ro', uri=True)
sources = {ref:(name, n) for ref,name,n in db.execute("select ref,source,pdf_page from pages where method='embedded-ocr'")}

def key(s):
    return hashlib.blake2b(s.encode(),digest_size=12).hexdigest()

def clean(s):
    return re.sub('[^א-ת]','',unicodedata.normalize('NFKD',s))

def recover(ref):
    name,n = sources[ref]
    path=root.parent/'גמרא 2'/name
    if (path.parent/'corrected'/name).exists():
        path=path.parent/'corrected'/name
    if not path.exists():
        raise FileNotFoundError(path)
    xml=subprocess.check_output(['pdftotext','-f',str(n),'-l',str(n),'-bbox',path,'-']).decode()
    boxes=[]
    for l,t,r,b,w in re.findall(r'<word xMin="([^"]+)" yMin="([^"]+)" xMax="([^"]+)" yMax="([^"]+)">([^<]+)</word>',xml):
        word=clean(unescape(w))
        if word:boxes.append((float(l),float(r),(float(t)+float(b))/2,word))
    geom=json.loads((root/'public/geometry'/(ref.replace(' ','_')+'.json')).read_text())
    words=set()
    data=json.loads((root/'public/texts'/(ref.replace(' ','_')+'.json')).read_text())
    for s in data['he']+[p['he'] for p in data['commentary'] if isinstance(p.get('he'),str)]:
        words.update(clean(w) for w in re.sub('<[^>]*>','',s).split())
    extra={}
    for i,line in enumerate(geom['lines']):
        l,r,y,h=[line[k] for k in ('left','right','centerY','height')]
        pieces=sorted((a,b,w) for a,b,t,w in boxes if abs(t-y)<h*.52 and l-1<(a+b)/2<r+1)
        for first in [True,False]:
            alts=set()
            prior=line['firstKey' if first else 'lastKey']
            edge=r if first else l
            s=''
            for a,b,w in (pieces[::-1] if first else pieces):
                if (edge-b if first else a-edge)>max(2,h*.33):break
                edge=a if first else b
                s=w+s if first else s+w
                if len(s)>18:break
                for variant in (s[::-1],s):
                    if len(variant)>=2 and variant in words and key(variant)!=prior:
                        alts.add(key(variant))
                if len(w)>=3:break
            if alts:extra.setdefault(i,[[],[]])[int(not first)]=sorted(alts)
    return ref,extra

if __name__=='__main__':
    refs=[r for r,stats,*_ in map(json.loads,sys.stdin) if r in sources and any(x[2]<x[1]*.5 for x in stats)]
    with ThreadPoolExecutor(5) as pool:
        result={r:v for r,v in pool.map(recover,refs) if v}
    target=root/'scripts/edge-repairs.json'
    previous=json.loads(target.read_text()) if target.exists() else {}
    previous.update(result)
    target.write_text(json.dumps(previous,indent=2)+'\n')
    print(len(result))
