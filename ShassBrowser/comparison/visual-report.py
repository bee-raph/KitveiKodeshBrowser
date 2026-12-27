"""Compare the frozen edge pass with the visually reviewed reader, in scan order."""
import csv,json,sys
from pathlib import Path
from collections import Counter
import numpy as np
import pymupdf as fitz
from row_edges import OUT,measure
sys.path.insert(0,str(Path('utils').resolve()))
from full_text import volume
from vilna_pdf import locate,load_map,COLLECTION_MAP

mapping=load_map(Path(sys.argv[1]),COLLECTION_MAP)
results=Path('comparison/results')
metrics=('missing','overlaps','minor','squeezed','corrected')
edits=json.loads(Path('comparison/visual-edges.json').read_text())
def read(name):
    return map(json.loads,(OUT/(name+'.jsonl')).open())

def ink(ref,row):
    path,n=locate(mapping,ref)
    _,_,l,y,r,size,*_=row
    h=min(4,size*.38)
    pix=volume(path)[n-1].get_pixmap(matrix=fitz.Matrix(6,6),
        clip=(l,y-h,r,y+h),colorspace=fitz.csGRAY)
    im=np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
    return int(((im<195).sum(0)>=3).sum())

def save(name,records):
    with (results/name).open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=records[0],lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)

def text(ref,rows,k):
    # 31b interleaves Rashi from 31a. A fragment's link index can precede
    # another fragment which physically sits to its right.
    return ''.join(r[8] if len(r)>8 and k==1 and ref=='Bava Kamma 31b' else r[6] for r in sorted(rows,key=lambda r:r[1]) if r[0]==k and r[7]!='title')

after={p['ref']:p for p in read('visual-edges-candidate')}
assert len(after)==5350
baseline={p['ref']:p for p in read('edges-candidate')}
reviewed=json.loads((OUT/'edge-rejected.json').read_text())
empty_before=[r for r in csv.DictReader((results/'weak-ink.csv').open()) if float(r['ink_fraction'])==0]
assert len(reviewed)==18 and len(empty_before)==42
focus={r[0] for r in reviewed}|{r['amud'] for r in empty_before}|{'Pesachim 47b','Bekhorot 8a','Bava Kamma 31b'}
def same(a,b):
    return len(a)==len(b) and all(x[:2]==y[:2] and x[6:8]==y[6:8] and
        max(abs(s-t) for s,t in zip(x[2:6],y[2:6]))<.004 for x,y in zip(a,b))
assert len(baseline)==5350
changed={}
totals=Counter()
report=[]
for original,(ref,probes) in zip(read('edges-original'),read('row-ink'),strict=True):
    assert original['ref']==ref
    old,new=baseline[ref],after[ref]
    a,b=old['rows'],new['rows']
    rechecked=0
    if ref not in focus and not same(a,b):
        pair=[next(read(tag+'-'+ref.replace(' ','_')+'-recheck-edges-candidate'))
              for tag in ('prior','visual')]
        assert pair[0]==pair[1] and pair[0]['ref']==ref,ref
        rechecked=1
    # Reuse the identical 3x strip only where both measured bounds and size match.
    prior=original['rows']
    if len(prior)!=len(b) or any(x[2:6]!=y[2:6] for x,y in zip(prior,b)):
        probes=json.loads(measure(dict(ref=ref,rows=[row[:8] for row in b])))[1]
    weak=empty=0
    for row,pair in zip(b,probes,strict=True):
        if not all(pair):
            weak+=1
            if not ink(ref,row):
                print('Empty',ref,row[:5])
                empty+=1
    for k in {r[0] for r in a+b}:
        before,end=text(ref,a,k),text(ref,b,k)
        if before!=end:changed[ref,k]=(before,end)
    verified=0
    for k,group in edits.get(ref,{}).items():
        for t,_,y,_,l,r in group:
            row=next(row for row in b if row[:2]==[int(k),t])
            assert max(abs(x-z) for x,z in zip(row[2:5],(l,y,r)))<.004,(ref,row)
            assert ink(ref,row)
            verified+=1
    stats=dict(rechecked=rechecked,before_rows=len(a),after_rows=len(b),weak_3x=weak,empty_6x=empty,edges=verified)
    for k in metrics:
        stats['before_'+k]=old[k]
        stats['after_'+k]=new[k]
        if new[k]>old[k]:print('Increase',ref,k,old[k],new[k])
    if not same(a,b) and not rechecked:
        totals['changed_pages']+=1
        assert ref in focus,ref
    totals.update(stats)
    report.append(dict(amud=ref,**stats))
# Two contiguous page breaks and a Rashi passage printed after the first
# comment on 31b. Verify exact character sequences including punctuation.
for left,right,k in [('Pesachim 47b','Pesachim 48a',2),('Bekhorot 8a','Bekhorot 8b',2),
                     ('Bava Kamma 31a','Bava Kamma 31b',1)]:
    a,b=changed.pop((left,k))
    c,d=changed.pop((right,k))
    if k==2:assert a+c==b+d
    else:
        assert a.startswith(b) and d.count(a[len(b):])==1
        assert d.replace(a[len(b):],'',1)==c
assert not changed,list(changed)
assert totals['edges']==17 and len(report)==5350
save('visual-comparison.csv',report)
notes={
    'Shabbat 149a':'Joined the isolated word to the Tosafot line beside it',
    'Pesachim 48a':'Returned 10 words to 47b and removed the empty opening line',
    'Megillah 25b':'Joined the citation to the last line above the catchword',
    'Taanit 14b':'Ended the column above the catchword and the wider Gemara',
    'Nedarim 48b':'Restored the reading order of the lower blocks and their central gap',
    'Kiddushin 47a':'Rejoined the last two Tosafot lines above the catchword',
    'Bava Kamma 25a':'Ended Rashi above the catchword and wider Gemara',
    'Bava Kamma 31a':'Moved five Rashi entries to their printed position on 31b',
    'Bekhorot 8b':'Returned 31 words to 8a and ended above the catchword',
    'Keritot 8b':'Rejoined the final word to Rashi above the catchword',
    'Niddah 25a':'Rejoined the final word to Tosafot above the catchword',
    'Niddah 31b':'Separated the two Rashi blocks around the printed Hadran',
}
cases=[]
for ref,k,t in reviewed+[(r['amud'],int(r['column']),float(r['row_index'])) for r in empty_before]:
    old=next(r for r in baseline[ref]['rows'] if r[:2]==[k,t])
    initial='edge' if len(cases)<18 else 'empty'
    if initial=='edge':
        new=next(r for r in after[ref]['rows'] if r[:2]==[k,t])
        note='Kept the original edge to exclude a margin label' if ref=='Avodah Zarah 16a' else 'Adjusted to the printed line'
    elif ref.startswith('Horayot '):
        new=next(r for r in after[ref]['rows'] if r[0]==k and r[7]=='title' and r[6]==old[6])
        note='Moved the heading over the printed title'
    else:
        new=None
        if ref.startswith('Nedarim ') and old[7]=='title':
            assert not any(r[0]==k and r[7]=='title' and r[6]==old[6] for r in after[ref]['rows'])
            note='Kept the editorial label off the printed sheet'
        else:note=notes[ref]
    def box(row):return ' '.join(str(round(z,2)) for z in row[2:5]) if row else ''
    cases.append(dict(amud=ref,pdf_page=locate(mapping,ref)[1],column=k,old_row=t,flag=initial,
                      old_box=box(old),replacement_box=box(new),decision=note))
save('visual-review.csv',cases)
print(totals)
