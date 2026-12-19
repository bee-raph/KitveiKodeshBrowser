"""Compare a reproducible sample of SQLite rectangles with independently rendered PDF ink."""
import argparse
import csv
import json
from pathlib import Path
import random
import sqlite3
import shutil
import subprocess
from contextlib import closing

import cv2 as cv
import numpy as np
import pymupdf as fitz

from layout_db import DEFAULT_DB, read_page
from vilna_pdf import DEFAULT_ROOT, COLLECTION_MAP, load_map, locate

SCALE = 4  # 288 dpi


def render(pdf, number):
    # Poppler renders the visible PDF. No OCR text or hidden bounding boxes
    # are consulted to create the reference mask.
    raw = subprocess.check_output(["pdftoppm", "-f", str(number), "-l", str(number),
                                   "-singlefile", "-cropbox", "-gray", "-r", str(72*SCALE), str(pdf)])
    gray = cv.imdecode(np.frombuffer(raw, np.uint8), cv.IMREAD_GRAYSCALE)
    threshold, binary = cv.threshold(gray, 0, 255, cv.THRESH_BINARY_INV | cv.THRESH_OTSU)
    return gray, binary, int(threshold)


def bands(ink, boxes):
    # Measure horizontal bands in 24 pt strips independently of the database.
    # Isolate distinct rows by near-white valleys. Discard blank, tiny or
    # merged regions. Compare against at most one stored row per observation.
    centers = []
    offsets = []
    for left in range(0, ink.shape[1]-24*SCALE+1, 24*SCALE):
        right = left+24*SCALE
        density = ink[:, left:right].mean(axis=1)/255
        profile = np.convolve(density, [0.25, 0.5, 0.25], mode='same')
        changes = np.diff(np.r_[0, (profile > .055).astype(int), 0])
        hits = []
        for top, bottom in zip(np.flatnonzero(changes == 1), np.flatnonzero(changes == -1)):
            if not 2.5*SCALE <= bottom-top <= 11*SCALE:
                continue
            if profile[top:bottom].max() < .20:
                continue
            hits.append((top+bottom)*.5)
        overlap = np.minimum(boxes[:,2], right) - np.maximum(boxes[:,0], left)
        ys = [(y+t)*.5 for x,y,r,t in boxes[overlap >= 8*SCALE]]
        candidates = sorted((abs(y-c), i, j) for i,y in enumerate(hits)
                            for j,c in enumerate(ys) if abs(y-c) <= 4*SCALE)
        used, taken = set(), set()
        for distance, i, j in candidates:
            if i not in used and j not in taken:
                used.add(i)
                taken.add(j)
                offsets.append(distance/SCALE)
        centers.extend(hits)
    return len(centers), offsets


def pct(a, b):
    return round(100*a/b, 2) if b else None


def audit(ref, mapping, db, out, index, printed=False):
    pdf, n = locate(mapping, ref)
    page = read_page(ref, db, printed=printed)
    assert (pdf.name, n) == (page["source"], page["pdf_page"]), ref
    with fitz.open(pdf) as doc:
        rect = doc[n-1].rect
        assert abs(rect.width-page["width"]) < .01 and abs(rect.height-page["height"]) < .01
    gray, ink, threshold = render(pdf, n)
    h,w = gray.shape
    assert abs(rect.width*SCALE-w) <= 1 and abs(rect.height*SCALE-h) <= 1
    boxes = np.rint(np.array([[l[k] for k in ("x0","y0","x1","y1")]
                              for l in page["lines"]])*SCALE).astype(int)
    boxes = np.clip(boxes, 0, [w,h,w,h])
    coverage = np.zeros_like(ink, dtype=np.uint16)
    weak, edges = [], []
    for i,(x,y,r,t) in enumerate(boxes):
        coverage[y:t,x:r] += 1
        part = ink[y:t,x:r]
        if not part.size or cv.countNonZero(part) < .03*part.size:
            weak.append(i)
        elif r-x >= 50*SCALE:
            # Exclude isolated specks at the line ends.
            cols = np.flatnonzero(np.count_nonzero(part, axis=0) >= 3)
            if len(cols):
                edges.extend([cols[0]/SCALE, (r-x-1-cols[-1])/SCALE])
    missed = cv.bitwise_and(ink, ink, mask=(coverage==0).astype('uint8'))
    count = cv.countNonZero(ink)
    covered = count-cv.countNonZero(missed)
    multiple = np.count_nonzero((ink>0)&(coverage>1))
    near = cv.dilate((coverage>0).astype('uint8'), np.ones((9,9),np.uint8))
    within = cv.countNonZero(cv.bitwise_and(ink, ink, mask=near))
    observed, errors = bands(ink, boxes)
    aligned = int(sum(v<=2 for v in errors))
    data = dict(ref=ref, pdf=pdf.name, pdf_page=n, method=page["method"],
                width_pt=round(rect.width,2), height_pt=round(rect.height,2),
                boxes=len(boxes), low_ink_boxes=len(weak), threshold=threshold,
                ink_pixels=count, covered_pixels=covered, ink_coverage_pct=pct(covered,count),
                within_1pt_pct=pct(within,count), overlapping_ink_pct=pct(multiple,count),
                sheet_box_area_pct=pct(np.count_nonzero(coverage),w*h),
                strip_bands=observed, within_2pt=aligned, aligned_pct=pct(aligned,observed),
                matched_bands=len(errors), median_y_error_pt=round(float(np.median(errors)),3),
                p95_y_error_pt=round(float(np.percentile(errors,95)),3),
                p95_edge_inset_pt=round(float(np.percentile(edges,95)),3) if edges else None)
    # Static local inspection viewer. Use a transparent mask for missed ink.
    cv.imwrite(str(out/f'{index}.jpg'), cv.resize(gray,(w//2,h//2),interpolation=cv.INTER_AREA),
               [cv.IMWRITE_JPEG_QUALITY,90])
    mask = cv.resize(missed,(w//2,h//2),interpolation=cv.INTER_AREA)
    rgba = np.zeros((*mask.shape,4),np.uint8)
    rgba[:,:,2] = 245
    rgba[:,:,3] = cv.convertScaleAbs(mask,alpha=2)
    cv.imwrite(str(out/f'{index}.png'),rgba)
    columns = [[l['column_id'],l['column_left']*SCALE,l['column_right']*SCALE] for l in page['lines']] if printed else []
    return data, dict(columns=columns,i=index, w=w,h=h,rects=boxes.tolist(),weak=weak,**data), errors


def write_view(out, before=None):
    from scan_catalog import CATALOG
    labels = {name: he for name, he, _, _ in CATALOG}
    data = json.loads((out/'measurements.json').read_text())
    for page in data['pages']:
        name, leaf = page['ref'].rsplit(' ',1)
        page['label'] = labels[name] + ' ' + leaf[:-1] + (' ע״א' if leaf[-1]=='a' else ' ע״ב')
    if before:
        old = json.loads((before/'measurements.json').read_text())
        by_ref = {row['ref']:row for row in old['pages']}
        keys = ('ink_coverage_pct', 'aligned_pct', 'overlapping_ink_pct', 'sheet_box_area_pct',
                'median_y_error_pt', 'p95_y_error_pt')
        with (out/'comparison.csv').open('w', encoding='utf-8-sig', newline='') as f:
            writer = csv.writer(f)
            writer.writerow(['ref']+[key+'_'+stage for key in keys for stage in ('before','after')])
            for row in data['pages']:
                prior = by_ref[row['ref']]
                for k in ('pdf','pdf_page','w','h','ink_pixels','strip_bands'):
                    if row[k] != prior[k]:
                        raise ValueError(f"Different audit reference for {row['ref']}: {k}")
                writer.writerow([row['ref']]+[r[key] for key in keys for r in (prior,row)])
                row['prior'] = prior
                shutil.copyfile(before/f"{prior['i']}.png",out/f"old-{row['i']}.png")
    template = (Path(__file__).resolve().parents[1] / 'audit_view.html').read_text()
    (out/'index.html').write_text(template.replace('__AUDIT__', json.dumps(data)))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seed',type=int,default=20261218)
    parser.add_argument('--count',type=int,default=40)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    parser.add_argument('--out',type=Path,default=Path('layouts/audit40'))
    parser.add_argument('--before',type=Path,help='Earlier audit folder for an interactive comparison')
    parser.add_argument('--refs',type=Path,help='JSON array of page references')
    parser.add_argument('--printed',action='store_true')
    args=parser.parse_args()
    if args.before and args.before.resolve()==args.out.resolve():
        parser.error('Use a different output folder for the new audit')
    args.out.mkdir(exist_ok=True,parents=True)
    mapping=load_map(DEFAULT_ROOT,COLLECTION_MAP)
    with closing(sqlite3.connect(args.db.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        refs=[row[0] for row in db.execute('select ref from pages order by ref')]
    sample=json.loads(args.refs.read_text()) if args.refs else random.Random(args.seed).sample(refs,args.count)
    items, offsets = [], []
    with (args.out/'results.csv').open('w',encoding='utf-8-sig',newline='') as f:
        for i,ref in enumerate(sample):
            row,item,errors=audit(ref,mapping,args.db,args.out,i,args.printed)
            if i==0:
                writer=csv.DictWriter(f,fieldnames=row)
                writer.writeheader()
            writer.writerow(row)
            f.flush()
            items.append(item)
            offsets.extend(errors)
            print(ref,row['ink_coverage_pct'],row['aligned_pct'],flush=True)
    summary={'seed':None if args.refs else args.seed,'n':len(items),'median':float(np.median(offsets)),
             'p95':float(np.percentile(offsets,95))}
    (args.out/'measurements.json').write_text(json.dumps(dict(summary=summary,pages=items),default=lambda n: n.item()))
    write_view(args.out,args.before)
    print(summary)


if __name__ == '__main__':
    main()
