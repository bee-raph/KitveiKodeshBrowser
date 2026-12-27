"""Build a standalone local comparison for the original 132 flagged pages."""
import csv,json,base64,sys
from pathlib import Path
import pymupdf as fitz
sys.path.insert(0,str(Path('utils').resolve()))
from full_text import volume,OUT
from vilna_pdf import load_map,locate,COLLECTION_MAP
from registration_review import ARCHIVE,load_plans,cuts,segment

mapping=load_map(Path(sys.argv[1]),COLLECTION_MAP)
old=load_plans(ARCHIVE/'old.js')
final=load_plans(Path('public/print-plans.js'))
pages={c['amud']:dict(c,lines=[]) for c in csv.DictReader(Path('comparison/results/regressions.csv').open())}
for line in (OUT/'registered.jsonl').open():
    name=line.split('"')[1]
    if name not in pages:continue
    path,n=locate(mapping,name)
    page=volume(path)[n-1]
    for c in json.loads(line)[2]:
        source=dict(c,words=c.get('priorWords',c['words']))
        first=cuts(c,old.get(name,{}))
        last=cuts(c,final.get(name,{}))
        for i,(l,y,r,h) in enumerate(c['rows']):
            ranges=[segment(source,c['cuts'],i),segment(source,first,i),segment(c,last,i)]
            if len(set(ranges))==1:continue
            pix=page.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(l-1,y-h*.51,r+1,y+h*.51),colorspace=fitz.csGRAY)
            png=base64.b64encode(pix.tobytes('png')).decode()
            pages[name]['lines'].append([c['k'],i+1,*ranges,png])
assert len(pages)==132 and all(p['lines'] for p in pages.values())
template=Path('comparison/regression-view.html').read_text()
(OUT/'regressions.html').write_text(template.replace('/*DATA*/{}',json.dumps(pages,ensure_ascii=False)))
