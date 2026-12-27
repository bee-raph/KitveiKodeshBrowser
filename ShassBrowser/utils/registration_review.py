"""Recheck the new breaks and the previously flagged pages against PDF images."""
from collections import defaultdict
from functools import partial
from multiprocessing import Pool
from pathlib import Path
import csv, json, sys
from full_text_review import init, distance, review
from full_text import OUT
from vilna_pdf import load_map, locate, COLLECTION_MAP

ARCHIVE=OUT.parent/'recheck'


def load_plans(path):
    return json.loads(path.read_text().split('globalThis.printPlans=')[1])


def cuts(c, plans):
    result=c['cuts'].copy()
    for t,n in plans.get(str(c['k']),[None,[]])[1]:
        result[t]=n
    return result


def segment(c,p,i):
    return ' '.join(c['words'][p[i]:p[i+1]])


def jobs(root, plans, prior, focus, cache, pending):
    mapping=load_map(root,COLLECTION_MAP)
    for line in (OUT/'registered.jsonl').open():
        ref,_,cols=json.loads(line)
        if focus is not None and ref not in focus:continue
        changes=[]
        for c in cols:
            k=c['k']
            old=c['cuts']
            new=cuts(c,plans.get(ref,{}))
            first=cuts(c,prior.get(ref,{}))
            for i,row in enumerate(c['rows']):
                if old[i:i+2]==new[i:i+2]==first[i:i+2] and 'priorWords' not in c:continue
                key=(ref,k,i+1)
                source=dict(c,words=c.get('priorWords',c['words']))
                a,b=segment(source,old,i),segment(c,new,i)
                if a==b and old[i:i+2]==first[i:i+2]:continue
                pending[key]=[a,b,segment(source,first,i)]
                if key not in cache:changes.append([k,i,row,a,b])
        if changes:yield ref,*locate(mapping,ref),changes


def run(root,control):
    plans=load_plans(Path('public/print-plans.js'))
    cache={}
    prior={}
    focus=None
    if control:
        prior=load_plans(ARCHIVE/'old.js')
        focus={p['amud'] for p in csv.DictReader((ARCHIVE/'previous.csv').open())
               if int(p['edit_distance_after'])>int(p['edit_distance_before'])}
    elif '--reuse' in sys.argv:
        # Reuse recognitions only for identical physical slots. The original
        # letter strings are scored again even if a neighboring break changed.
        for line in (ARCHIVE/'best.jsonl').open():
            ref,k,t,a,b,x,y,text,png=json.loads(line)
            cache[ref,k,t]=(text,png)
        for left,right in zip((ARCHIVE/'scans.jsonl').open(),(OUT/'registered.jsonl').open(),strict=True):
            name,_,a=json.loads(left)
            ref,_,b=json.loads(right)
            assert name==ref
            for c,d in zip(a,b,strict=True):
                assert c['k']==d['k']
                for i,(box,new) in enumerate(zip(c['rows'],d['rows'],strict=True)):
                    if box!=new:cache.pop((ref,c['k'],i+1),None)
    if '--same-slots' in sys.argv:
        # Re-score an unchanged PDF and identical scan rows after editing
        # just the reading order. Never reuse across different coordinates.
        for line in (ARCHIVE/'registered-unreviewed.jsonl').open():
            ref,k,t,a,b,x,y,text,png=json.loads(line)
            cache[ref,k,t]=(text,png)
    pending={}
    tasks=list(jobs(root,plans,prior,focus,cache,pending))
    print('New OCR jobs',len(tasks),sum(len(job[-1]) for job in tasks),flush=True)
    if tasks:
        with Pool(5,initializer=init,initargs=('tess' if control else 'best',)) as pool:
            for batch in pool.imap(partial(review,zoom=3 if control else 4),tasks):
                for ref,k,t,a,b,x,y,text,png in batch:
                    cache[ref,k,t]=(text,png)
    dest=ARCHIVE/'control.jsonl' if control else OUT/'registered-ocr.jsonl'
    with dest.open('w') as out:
        for key,(a,b,first) in pending.items():
            text,png=cache[key]
            scores=[distance(text,s.replace(' ','')) for s in (a,b,first)]
            record=[*key,*scores] if control else [*key,a,b,*scores[:2],text,png]
            print(json.dumps(record,ensure_ascii=False),file=out)


if __name__=='__main__':
    run(Path(sys.argv[1]),'--control' in sys.argv)
