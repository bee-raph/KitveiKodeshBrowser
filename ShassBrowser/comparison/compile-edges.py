"""Build compact geometry-only repairs from audited reader coordinates."""
from collections import defaultdict, Counter
from pathlib import Path
import json, sys
sys.path.insert(0,str(Path('utils').resolve()))
from full_text_review import OUT, distance

def eligible(d,width,n,prior,gain,source):
    # Ink at a common column boundary outweighs OCR noise (particularly
    # for Rashi type). Isolated ends need additional text evidence.
    if abs(d)<3 or width+d<max(24,width*.78):return False
    if d<0:return n>=2 and n>prior and gain>=0
    if d>max(26,width*.55):return False
    if n>=2 and n>prior and (prior<2 or gain>=0):return True
    if prior<2 and gain>0 and d<=45:return True
    return gain>=3 and d<35 and (n or not prior) and len(source)>5

def compile_edges(skip):
    edits={}
    stats=Counter()
    diagrams=json.loads(Path('scripts/diagrams.json').read_text())
    for pl,rl in zip((OUT/'edges-original.jsonl').open(),(OUT/'spaced-review.jsonl').open(),strict=True):
        ref,findings=json.loads(rl)
        page=json.loads(pl)
        assert ref==page['ref']
        rows=page['rows']
        stats['pages']+=1
        stats['rows']+=len(rows)
        chosen={}
        for i,s,target,n,prior,reason,source,before,after in findings:
            if reason:continue
            k,t,l,y,r,size,_,kind=rows[i]
            if (ref,k,t) in skip:continue
            d=target-r if s else l-target
            gain=distance(source,before)-distance(source,after)
            if not eligible(d,r-l,n,prior,gain,source):continue
            if any(y0-5<y<y0+h+5 and x-2<target<x+w+2 for x,y0,w,h in diagrams.get(ref,[])):continue
            chosen.setdefault(i,[l,r])[s]=target
        columns=defaultdict(list)
        for i,(left,right) in chosen.items():
            k,t,l,y,r,size,_,_=rows[i]
            if right-left<max(24,.78*(r-l)):continue
            # Two proposed ends can expand into the same space.
            if any(i!=j and abs(y-rows[j][3])<.65*max(size,rows[j][5])
                   and min(right,b)>max(left,a)+.1 for j,(a,b) in chosen.items()):continue
            columns[k].append([t,*[round(v,3) for v in (l,y,r,left,right)]])
            stats['repairs']+=1
            stats[k]+=1
        if columns:edits[ref]=columns
    assert stats['pages']==5350
    print(len(edits),stats)
    return edits

if __name__=='__main__':
    skip=set(map(tuple,json.loads(Path(sys.argv[1]).read_text()))) if len(sys.argv)>1 else set()
    edits=compile_edges(skip)
    if skip:
        for ref,columns in json.loads(Path('comparison/visual-edges.json').read_text()).items():
            for k,rows in columns.items():
                for row in rows:
                    assert (ref,int(k),row[0]) in skip
                    edits.setdefault(ref,defaultdict(list))[int(k)].append(row)
    body=',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(edits.items()))
    Path('public/line-edges.js').write_text('// Local PDF measurements. See comparison/full-text.md.\nglobalThis.scanEdges={\n'+body+'\n}\n')
