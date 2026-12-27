"""Compare the three readers against the same lines and OCR coordinates."""
import csv,json,sys
from collections import Counter,defaultdict
from pathlib import Path
sys.path.insert(0,str(Path('utils').resolve()))
from registration_review import ARCHIVE, OUT, load_plans, cuts, segment
from full_text_review import distance

first=load_plans(ARCHIVE/'old.js')
last=load_plans(Path('public/print-plans.js'))
scores={}
for path in (ARCHIVE/'best.jsonl',OUT/'registered-ocr.jsonl'):
    for line in path.open():
        ref,k,t,a,b,x,y,text,_=json.loads(line)
        scores[ref,k,t]=(text,{a:x,b:y})
results=[]
for line in (OUT/'registered.jsonl').open():
    ref,_,columns=json.loads(line)
    total=Counter()
    for c in columns:
        previous=cuts(c,first.get(ref,{}))
        final=cuts(c,last.get(ref,{}))
        old=dict(c,words=c.get('priorWords',c['words']))
        for i in range(len(c['rows'])):
            if 'priorWords' not in c and previous[i:i+2]==final[i:i+2]==c['cuts'][i:i+2]:continue
            a,b,d=segment(old,c['cuts'],i),segment(old,previous,i),segment(c,final,i)
            if a==b==d:continue
            text,cache=scores[ref,c['k'],i+1]
            x,y,z=[cache[s] if s in cache else distance(text,s.replace(' ','')) for s in (a,b,d)]
            total.update(rows=1,original=x,first=y,revised=z)
    results.append(dict(amud=ref,rows=total['rows'],original=total['original'],first=total['first'],revised=total['revised']))
assert len(results)==5350
with Path('comparison/results/common-rows.csv').open('w') as f:
    writer=csv.DictWriter(f,fieldnames=results[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(results)
print({k:sum(p[k] for p in results) for k in ['rows','original','first','revised']})
for key in ['original','first']:
    print(key,Counter((p[key]>p['revised'])-(p[key]<p['revised']) for p in results))
