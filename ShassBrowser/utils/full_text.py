"""Collect PDF words in scan rows, plus independent raster measurements for evaluation."""
from pathlib import Path
from functools import lru_cache
from multiprocessing import Pool
import sys, json, sqlite3
import pymupdf as fitz
import numpy as np
from vilna_pdf import load_map, locate, COLLECTION_MAP, hebrew_tables
from scan_catalog import clean, PAGES
from registration import register

OUT = Path('comparison/results/raw/full')


@lru_cache(2)
def volume(path):
    return fitz.open(path)


def extract(task):
    ref, columns, path, number, method = task
    page = volume(path)[number-1]
    matrix = page.rotation_matrix
    hidden = []
    bins = {}
    for c in columns:
        c['print'] = [[] for _ in c['rows']]
        for i, (l,y,r,h) in enumerate(c['rows']):
            for b in range(int((y-h*.65)//5), int((y+h*.65)//5)+1):
                bins.setdefault(b, []).append((l,y,r,h,c['print'][i]))
    def put(box, word):
        if not word:
            return
        x,y = (box.x0+box.x1)/2, (box.y0+box.y1)/2
        if method == "embedded-ocr":
            hidden.append((box.x0,y,box.x1,word))
        best = None
        score = .65
        for l,cy,r,h,line in bins.get(int(y//5), []):
            gap = abs(cy-y)/h
            if l-1 <= x <= r+1 and gap < score:
                best,score = line,gap
        if best is not None:
            best.append((x,word))
    if method == 'native':
        blocks = page.get_text('rawdict', flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)['blocks']
        tables = hebrew_tables(blocks)
        for block in blocks:
            for line in block.get('lines', []):
                for span in line['spans']:
                    table = tables.get(span['font'], {})
                    chars = sorted([(fitz.Rect(ch['bbox'])*matrix, ch['c'].translate(table)) for ch in span['chars']],key=lambda p:-p[0].x1)
                    box,word = fitz.Rect(), ''
                    for rect,ch in chars+[(None,' ')]:
                        if ch.isspace():
                            put(box,clean(word))
                            box,word = fitz.Rect(), ''
                        else:
                            box |= rect
                            word += ch
    else:
        for w in page.get_text('words'):
            put(fitz.Rect(w[:4])*matrix, clean(w[4]))
    # Measure raster occupancy independently of OCR for the acceptance guard.
    pix = page.get_pixmap(matrix=fitz.Matrix(2,2), colorspace=fitz.csGRAY)
    im = np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
    if hidden:
        for c in columns:
            c['unregistered']=[[w for _,w in sorted(row,reverse=True)] for row in c['print']]
            c['print']=[[] for _ in c['rows']]
        register(columns,hidden,im)
    for c in columns:
        c['print'] = [[w for _,w in sorted(row,reverse=True)] for row in c['print']]
        if c.get('unregistered')==c['print']:del c['unregistered']
        c['ink'] = []
        for l,y,r,h in c['rows']:
            mid,rad = round(2*y),max(3,round(.63*min(15,h)))
            strip = im[max(0,mid-rad):mid+rad,max(0,round(l*2)):round(r*2)]
            c['ink'].append(int(((strip<165).sum(axis=0)>=2).sum()))
    return json.dumps([ref,method,columns],ensure_ascii=False,separators=(',',':'))


if __name__ == '__main__':
    mapping = load_map(Path(sys.argv[1]), COLLECTION_MAP)
    with sqlite3.connect('file:layouts/vilna.sqlite3?mode=ro',uri=True) as db:
        methods = dict(db.execute('select ref,method from pages'))
    data = {ref:cols for file in OUT.glob('b[0-9].jsonl') for ref,cols in map(json.loads,file.open())}
    assert set(data) == set(PAGES)
    tasks = ((ref,data[ref],*locate(mapping,ref),methods[ref]) for ref in PAGES)
    with Pool(6) as pool, (OUT/'registered.jsonl').open('w') as out:
        for result in pool.imap(extract,tasks,chunksize=6):
            print(result,file=out)
