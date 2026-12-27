"""Recheck rendered rows against identical PDF probes before and after."""
import csv,json
from collections import Counter
from pathlib import Path
from row_edges import OUT

edits=json.loads(Path('public/line-edges.js').read_text().split('globalThis.scanEdges=')[1])
probes={(ref,k,t):xs for ref,group in map(json.loads,(OUT/'edge-check.jsonl').open()) for k,t,xs in group}
after={x['ref']:x for x in map(json.loads,(OUT/'edges-candidate.jsonl').open())}
report=[]
totals=Counter()
metrics=('overlaps','minor','missing','squeezed','corrected')
with (OUT/'edges-original.jsonl').open() as source,(OUT/'row-ink.jsonl').open() as scans:
    for page,scan in zip(map(json.loads,source),map(json.loads,scans),strict=True):
        ref=page['ref']
        new=after.pop(ref)
        assert ref==scan[0]
        expected={(int(k),t) for k,group in edits.get(ref,{}).items() for t,*_ in group}
        stats=Counter()
        # Keep transient differences visible. Require a matched pair of
        # fresh isolated renders before accepting a non-reproducible change.
        if not expected and any(a[6]!=b[6] for a,b in zip(page['rows'],new['rows'],strict=True)):
            reruns=[json.loads((OUT/('recheck-edges-'+version+'.jsonl')).read_text())
                    for version in ('original','candidate')]
            assert reruns[0]==reruns[1] and reruns[0]['ref']==ref
            assert all(a[6]==b[6] for a,b in zip(reruns[0]['rows'],page['rows'],strict=True))
            stats['rechecked']=1
            new=reruns[1]
        for key in metrics:
            assert new[key]<=page[key],(ref,key)
            stats[key]=new[key]
        for old,row,pair in zip(page['rows'],new['rows'],scan[1],strict=True):
            k,t,l,y,r,h,text,kind=old
            assert [k,t,y,text,kind]==[row[j] for j in (0,1,3,6,7)],(ref,t)
            stats['rows']+=1
            if not all(pair):stats['weak_ink']+=1
            a,b=row[2],row[4]
            if max(abs(l-a),abs(r-b))<.004:continue
            expected.remove((k,t))
            stats['repaired']+=1
            totals['column '+str(k)]+=1
            changed=[(i,x,z) for i,(x,z) in enumerate(((l,a),(r,b))) if abs(x-z)>.004]
            # Use the same verified ink run for the original and new boxes.
            ink=next(xs for xs in probes[ref,k,t] if xs and all(
                abs(xs[i]-z)<=2.5 and abs(xs[i]-z)<abs(xs[i]-x) for i,x,z in changed))
            for i,x,z in changed:
                stats['extended' if (z-x)*(2*i-1)>0 else 'trimmed']+=1
                stats['before_pt']+=abs(ink[i]-x)
                stats['after_pt']+=abs(ink[i]-z)
        assert not expected,(ref,expected)
        totals.update(stats)
        report.append(dict(amud=ref,**{key:round(stats[key],2) for key in
            ('rows','weak_ink','rechecked','repaired','extended','trimmed','before_pt','after_pt',*metrics)}))
assert not after and len(report)==5350
with Path('comparison/results/line-edges.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=report[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(sorted(report,key=lambda row:row['amud']))
print(len(report),len(edits),totals)
