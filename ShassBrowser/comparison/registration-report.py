"""Compare all prior regression cases on the union of old and new slots."""
import csv,json
from collections import Counter,defaultdict
from pathlib import Path

base=Path('comparison/results/raw/recheck')
run=base.parent/'full'
def plans(path):
    return json.loads(path.read_text().split('globalThis.printPlans=')[1])

def breaks(p,ref):
    return {(k,t,n) for k,(_,edits) in p.get(ref,{}).items() for t,n in edits}

old=plans(base/'old.js')
raw=plans(base/'registered.js')
final=plans(Path('public/print-plans.js'))
prior={r['amud']:r for r in csv.DictReader((base/'previous.csv').open())}
current={r['amud']:r for r in csv.DictReader(Path('comparison/results/full-text.csv').open())}
assert len(prior)==len(current)==5350
control=defaultdict(Counter)
for line in (base/'control.jsonl').open():
    ref,k,t,a,b,c=json.loads(line)
    control[ref].update(baseline=a,final=b,previous=c)
geometry_only=defaultdict(int)
for line in (base/'registered-unreviewed.jsonl').open():
    ref,k,t,a,b,x,y,*_=json.loads(line)
    geometry_only[ref]+=x-y
summary=Counter()
cases=[]
for left,right in zip((base/'scans.jsonl').open(),(run/'registered.jsonl').open(),strict=True):
    ref,_,cols=json.loads(left)
    name,_,updated=json.loads(right)
    assert name==ref
    changes=breaks(old,ref)
    revisited=breaks(raw,ref)
    kept=breaks(final,ref)
    edges={(k,j) for k,t,n in changes for j in (t-1,t)}
    affected=0
    maximum=0
    for a,b in zip(cols,updated,strict=True):
        for i,(orig,new) in enumerate(zip(a['print'],b['print'],strict=True)):
            if orig!=new:
                summary['reassigned_rows']+=1
                if (str(a['k']),i) in edges:
                    affected+=1
                    maximum=max(maximum,abs(b['registration'][i]))
    summary['geometry_only_lost']+=int(geometry_only[ref]<0)
    summary['geometry_only_won']+=int(geometry_only[ref]>0)
    summary['geometry_only_changed']+=int(bool(revisited))
    p=prior[ref]
    loss=int(p['edit_distance_after'])-int(p['edit_distance_before'])
    if loss<=0:continue
    q=current[ref]
    gain=int(q['edit_distance_before'])-int(q['edit_distance_after'])
    check=control[ref]
    assert check
    notes={
        'Eruvin 23a':'The printed line starts with סוכת שומרין. Kept the original break.',
        'Keritot 17a':'Measured the 66 Rashi baselines again and moved 47 to the printed centers.',
        'Avodah Zarah 44a':'The print places רבותייהו before דכתיב ויעש לו. Reordered the two comments visually, preserving their source links.',
        'Eruvin 38a':'The scan starts the next line with לא עירב. The 288 dpi OCR missed לא. The 216 dpi reading favors the new break.',
        'Megillah 14b':'The scan starts the next line with לא נאה. The 288 dpi OCR missed לא. The 216 dpi reading ties.'
    }
    outcome='improved' if gain>0 else 'print confirmed' if gain<0 and ref in notes else 'regressed' if gain<0 else 'equal' if int(q['changed_rows']) else 'baseline retained'
    cases.append(dict(amud=ref,prior_deficit=loss,reassigned_prior_rows=affected,largest_offset_pt=maximum,
        old_breaks=len(changes),registered_breaks=len(revisited),verified_breaks=len(kept),
        gained_after_registration=geometry_only[ref],final_gain=gain,
        outcome=outcome,notes=notes.get(ref,''),
        control_baseline=check['baseline'],control_previous=check['previous'],control_final=check['final']))
assert len(cases)==132
with Path('comparison/results/regressions.csv').open('w') as f:
    writer=csv.DictWriter(f,fieldnames=cases[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(cases)
print(summary)
print(Counter(c['outcome'] for c in cases))
for key in ['gained_after_registration','reassigned_prior_rows']:
    print(key,Counter((c[key]>0)-(c[key]<0) for c in cases))
for version in ['previous','final']:
    print(version,Counter((c['control_baseline']>c['control_'+version])-(c['control_baseline']<c['control_'+version]) for c in cases))
print({k:sum(c[k] for c in cases) for k in ('control_baseline','control_previous','control_final')})
