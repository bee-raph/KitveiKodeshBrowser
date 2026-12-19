"""Flag local gaps against scan ink and reconcile selected source ranges across amudim."""
from collections import defaultdict, Counter
from pathlib import Path
from statistics import median
import csv
import json
import sys

root = Path(__file__).resolve().parents[1] / 'comparison/results/raw/coverage'
names = ['Gemara', 'Rashi/inner', 'Tosafot', 'Ran', 'Rashi']
flags = []
expected = {}
placed = defaultdict(list)
scores = []
seen = set()
lines = 0


def density(ref, number, rows, measurements):
    global lines
    columns = defaultdict(list)
    for row, (width, ink) in zip(rows, measurements, strict=True):
        k, left, y, right, height, words, letters = row
        # Normalize the occupied horizontal pixels by the local type size.
        columns[k].append((y, width / (2*height), letters, (right-left)/height, words, left, right, height))
        lines += 1
    for k, items in columns.items():
        ratios = [a/b for _, a, b, length, *_ in items if b >= 10 and a >= 4 and length >= 6]
        normal = median(ratios) if len(ratios) >= 8 else .32
        normal = min(.41, max(.24, normal))
        worst = {}
        for n in (4, 8):
            for i in range(len(items)-n+1):
                subset = items[i:i+n]
                # Require one uninterrupted physical column, not a wrap
                # between two columns or unrelated fragments on a page.
                if any(not (.5*u[7] <= v[0]-u[0] <= 1.65*u[7]) or
                       min(u[6],v[6])-max(u[5],v[5]) < .5*min(u[6]-u[5],v[6]-v[5])
                       for u,v in zip(subset,subset[1:])):
                    continue
                # Exclude tiny fragments and rows without enough ink to compare.
                if sum(r[3] for r in subset)<n*8 or min(r[1] for r in subset)<1:
                    continue
                observed = sum(r[1] for r in subset)
                predicted = sum(r[2] for r in subset)*normal
                if not predicted:continue
                ratio = observed / predicted
                reason = 'sparse' if ratio>1 else 'dense'
                value = ratio if ratio>1 else 1/max(ratio,.01)
                if value <= worst.get(reason,[0])[0]:continue
                worst[reason]=[value,ref,names[k],reason,number,i+1,n,round(subset[0][0],1),
                    round(subset[-1][0],1),sum(r[4] for r in subset),round(observed),round(predicted)]
        for record in worst.values():
            record[0]=round(record[0],3)
            scores.append(record)
            if record[0]>=1.6:flags.append(record)


def write(stem, header, rows):
    with (root / (stem+'.csv')).open('w',newline='') as dest:
        out=csv.writer(dest)
        out.writerow(header.split(','))
        out.writerows(rows)


control = '--control' in sys.argv
sources = json.loads((root/'source-refs.json').read_text())
aliases = {}
for page, k, i, j, origin, role, a, b, start, stop, size in sources['mapping']:
    key = origin, role, a, b
    aliases[page,k,i,j] = key, start, stop
    expected[key] = size
for ref,k,i,j,size in sources['original']:
    if size:
        expected[ref,k,i,j] = size

with (root/('control.jsonl' if control else 'rows.jsonl')).open() as a, (root/('control-ink.jsonl' if control else 'ink.jsonl')).open() as b:
    for raw, image in zip(a,b,strict=True):
        ref,stats,rows,ranges,parts=json.loads(raw)
        name,number,measurements=json.loads(image)
        if ref!=name or ref in seen:raise ValueError(ref)
        seen.add(ref)
        density(ref,number,rows,measurements)
        for k,i,j,size in parts:
            if size and (ref,k,i,j) not in aliases:expected[ref,k,i,j]=size
        for source,k,i,j,low,high,size in ranges:
            if not 0<=low<high<=size:raise ValueError((source,k,i,j,low,high))
            key, offset, stop = aliases.get((source,k,i,j), ((source,k,i,j),0,size))
            if stop-offset != size:
                raise ValueError(('Wrong source slice', source,k,i,j,size,offset,stop))
            placed[key].append((offset+low,offset+high,ref))
if control:
    print(sorted(flags,reverse=True)[:3])
    sys.exit(0)
if len(seen)!=5350:raise ValueError(len(seen))
issues=[]
for key,size in expected.items():
    source,k,i,j=key
    coverage=sorted(placed.get(key,[]))
    end=0
    def issue(kind,a,b):
        issues.append([source,names[k],i,j,kind,a,b,b-a,size,'|'.join(x[2] for x in coverage)])
    for low,high,ref in coverage:
        if low>end:issue('gap',end,low)
        if low<end:issue('repeat',low,min(end,high))
        end=max(end,high)
    if end<size:issue('gap' if coverage else 'unplaced',end,size)
header='factor,page,column,flag,pdf_page,first_line,line_count,start_y,end_y,words,scan_units,text_units'
write('flags',header,sorted(flags,reverse=True))
write('scores',header,scores)
write('ranges','source,column,i,j,flag,start,end,words,total,printed_on',issues)
summary=dict(pages=len(seen),lines=lines,parts=len(expected),flags=len(flags),flaggedPages=len({r[1] for r in flags}),
    byKind=dict(Counter(r[3] for r in flags)),rangeIssues=dict(Counter(r[4] for r in issues)),
    rangePages=len({r[0] for r in issues}))
print(summary)
(root/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
pages = {ref: [0,0,0,0,0] for ref in seen}
for factor, ref, column, reason, *_ in flags:
    idx = 0 if reason == 'sparse' else 1
    pages[ref][idx] = max(pages[ref][idx], factor)
for ref, column, i, j, reason, *_ in issues:
    pages[ref][{'repeat':2,'gap':3,'unplaced':4}[reason]] += 1
write('pages', 'page,sparse_factor,dense_factor,repeated_ranges,gaps,unplaced_parts',
      sorted(([ref,*counts] for ref,counts in pages.items()),key=lambda r:(-max(r[1:3]),-sum(r[3:]),r[0])))

from equivalents import matches
write('equivalents','source,i,j,flag,start,end,other_source,other_i,other_j,other_start,printed_on',
      matches(issues, placed))
