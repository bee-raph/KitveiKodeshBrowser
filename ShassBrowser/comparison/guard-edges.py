"""Reject unconfirmed edits and pages with reflows or worse browser metrics."""
from pathlib import Path
from collections import Counter
import json
from row_edges import OUT

edits=json.loads(Path('public/line-edges.js').read_text().split('globalThis.scanEdges=')[1])
checked={(ref,k,t):xs for ref,group in map(json.loads,(OUT/'edge-check.jsonl').open()) for k,t,xs in group}
after={x['ref']:x for x in map(json.loads,(OUT/'edited-candidate.jsonl').open())}
assert edits.keys()==after.keys()
flags={}
for page in map(json.loads,(OUT/'edges-original.jsonl').open()):
    name=page['ref']
    if name not in edits:continue
    new=after[name]
    rows={(k,t):(l,y,r) for k,t,l,y,r,*_ in new['rows']}
    bad=[key for key in ('missing','overlaps','minor','squeezed','corrected') if new[key]>page[key]]
    if [(a,b,y,text) for a,b,l,y,r,h,text,_ in new['rows']]!=[(a,b,y,text) for a,b,l,y,r,h,text,_ in page['rows']]:
        bad.append('reflow')
    for col,group in edits[name].items():
        for t,l,y,r,a,b in group:
            key=name,int(col),t
            hit=rows.get((int(col),t))
            probes=checked[key]
            if bad:flags[key]=bad[0]
            elif not hit or max(abs(x-z) for x,z in zip(hit,[a,y,b]))>.004:flags[key]='unused'
            elif not any(xs and all(abs(x-z)<=2.5 and abs(x-z)<abs(x-o)
                    for o,x,z in zip([l,r],xs,[a,b]) if abs(o-z)>.01)
                    for xs in probes):flags[key]='unconfirmed'
print(Counter(flags.values()),len(checked))
(OUT/'edge-rejected.json').write_text(json.dumps(list(flags)))
