"""Create a private local review with scan strips, plus a metrics-only CSV."""
from pathlib import Path
from collections import Counter,defaultdict
import csv,json
root=Path('comparison/results/raw/full')
out=root/'review'
out.mkdir(exist_ok=True)
plans=json.loads(Path('public/print-plans.js').read_text().split('globalThis.printPlans=')[1])
guard=json.loads((root/'strict.json').read_text())
metrics=json.loads((root/'metrics.json').read_text())
def read(path):
    return [json.loads(line) for line in (root/path).open()]
before,after=({r['ref']:r for r in read(f+'.jsonl')} for f in ['before','candidate'])
assert len(before)==len(after)==len(metrics)==5350
totals=defaultdict(Counter)
pages=defaultdict(Counter)
index={}
def export(ref,group):
    if not group:return
    key=len(index)
    (out/f'{key}.js').write_text('show('+json.dumps([ref,group],ensure_ascii=False)+')')
    index[ref]=[key,len(group),sum(1 for row in group if row[4]<row[5]),sum(1 for row in group if row[4]<row[5] and row[6]),sum(1 for row in group if not row[8])]
prev=None
group=[]
for line in (root/'registered-ocr.jsonl').open():
    ref,k,t,a,b,x,y,text,png=json.loads(line)
    if prev!=ref:
        export(prev,group)
        group=[]
        prev=ref
    strict=any(i in (t-1,t) for i,n in guard.get(ref,{}).get(str(k),[]))
    used=a!=b or any(i in (t-1,t) for i,n in plans.get(ref,{}).get(str(k),[None,[]])[1])
    clear=bool(text) and min(x,y)<=len(text)*.3
    stats=Counter(lines=1,old=x,new=y,wins=int(x>y),losses=int(x<y),ties=int(x==y),clear=int(clear),clearWins=int(clear and x>y),clearLosses=int(clear and x<y))
    totals['raw'].update(stats)
    totals['ink accepted' if strict else 'ink declined'].update(stats)
    if used:
        totals['candidate'].update(stats)
        totals['column '+str(k)].update(stats)
        pages[ref].update(stats)
        group.append([k,t,a,b,x,y,clear,png,strict])
export(prev,group)
assert set(index)=={p['ref'] for p in metrics if any(s['changed'] for s in p['stats'])}
rows=[]
for p in metrics:
    ref=p['ref']
    r=pages[ref]
    a,b=before[ref],after[ref]
    s=p['stats']
    add=lambda key:sum(c[key] for c in s)
    metric=lambda group,i:sum(c[group][i] for c in s)
    assert add('changed')==r['lines'],ref
    rows.append(dict(amud=ref,source=p['method'],rows=add('lines'),breaks_changed=add('edits'),changed_rows=r['lines'],
      closer_to_rescan=r['wins'],farther=r['losses'],equal=r['ties'],clear_closer=r['clearWins'],clear_farther=r['clearLosses'],
      edit_distance_before=r['old'],edit_distance_after=r['new'],
      matching_edges_before=metric('before',1),matching_edges_after=metric('after',1),density_flags_before=metric('before',2),density_flags_after=metric('after',2),
      overlaps_before=a['overlaps'],overlaps_after=b['overlaps'],minor_before=a['minor'],minor_after=b['minor'],
      compressed_before=a['squeezed'],compressed_after=b['squeezed'],range_alerts_before=a['missing'],range_alerts_after=b['missing'],corrected=b['corrected']))
with Path('comparison/results/full-text.csv').open('w') as f:
    writer=csv.DictWriter(f,fieldnames=rows[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
print(json.dumps(totals,indent=2))
print({k:sum(r[k] for r in rows) for k in list(rows[0])[2:]})
print(Counter('better' if r['old']>r['new'] else 'worse' if r['old']<r['new'] else 'tie' for r in pages.values() if r['lines']))
print(Counter(p['source'] for p in rows if p['changed_rows']))
(out/'index.html').write_text(Path('comparison/full-review.html').read_text().replace('/*INDEX*/{}',json.dumps(index)).replace('/*TOTALS*/{}',json.dumps(totals['candidate'])))
