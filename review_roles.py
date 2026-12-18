"""Generate local Hebrew scan overlays for checking physical print roles."""
import argparse
from pathlib import Path
from scan_catalog import CATALOG
import pymupdf as fitz
from layout_db import read_page, DEFAULT_DB
from vilna_pdf import DEFAULT_ROOT, discover, locate
from line_roles import HOLDOUT

COLORS = dict(gemara='#146ad5',rashi='#009457',tosafot='#bd4094',other='#85765c')
LABELS = ['גמרא','פירוש פנימי','תוספות','אחר']
DEFAULT = [*HOLDOUT,'Yevamot 89b','Yevamot 121a','Yevamot 122b','Nedarim 2a']


def review(path, out, refs):
    out.mkdir(exist_ok=True,parents=True)
    mapping = discover(DEFAULT_ROOT)
    html = ['''<!doctype html><html dir="rtl" lang="he"><meta charset="utf-8">
    <title>בדיקת סיווג שורות</title><style>
    body{margin:0;background:#eeefec;font:18px system-ui}header{position:sticky;top:0;
    background:white;padding:12px;z-index:2;text-align:center}label{margin:8px}
    select{font:inherit}svg{display:block;margin:auto;background:white;width:min(1100px,100%)}
    rect{fill-opacity:.26}rect:hover{fill-opacity:.65}.weak{stroke:#eb8b00;stroke-width:.6}
    </style><header><select aria-label="עמוד" onchange="show(this.value)">''']
    for i,ref in enumerate(refs):
        book,leaf = ref.rsplit(' ',1)
        title = next(he for name,he,_,_ in CATALOG if name==book)
        side = 'א' if leaf.endswith('a') else 'ב'
        html.append(f'<option value="{i}">{title} {leaf[:-1]} ע״{side}</option>')
    html.append('</select>')
    for (role,color),name in zip(COLORS.items(),LABELS):
        html.append(f"""<label style="color:{color}"><input type="checkbox" checked
        onchange="document.querySelectorAll('.{role}').forEach(e=>e.style.display=this.checked?'':'none')">{name}</label>""")
    html.append('מסגרת כתומה מסמנת שורה לבדיקה</header>')
    for i,ref in enumerate(refs):
        data = read_page(ref,path,printed=True)
        source,n = locate(mapping,ref)
        if (source.name,n,source.stat().st_size,source.stat().st_mtime_ns)!=tuple(
                data[k] for k in ('source','pdf_page','source_bytes','modified_ns')):
            raise ValueError('Source changed for '+ref)
        with fitz.open(source) as doc:
            doc[n-1].get_pixmap(matrix=fitz.Matrix(2,2),colorspace=fitz.csGRAY).save(out/f'{i}.jpg')
        w,h = data['width'],data['height']
        html.append(f'<svg viewBox="0 0 {w} {h}"><image href="{i}.jpg" width="{w}" height="{h}"/>')
        for row in data['lines']:
            x,y,r,b = (row[k] for k in ('x0','y0','x1','y1'))
            role = row['role']
            weak = 'weak' if row['confidence']<.7 else ''
            html.append(f'<rect class="{role} {weak}" fill="{COLORS[role]}" x="{x:.2f}" y="{y:.2f}" width="{r-x:.2f}" height="{b-y:.2f}"/>')
        html.append('</svg>')
    html.append('''<script>function show(i){document.querySelectorAll('svg').forEach(
        (e,j)=>e.style.display=j===Number(i)?'block':'none');window.scrollTo(0,0)}show(0)</script></html>''')
    (out/'index.html').write_text(''.join(html),encoding='utf-8')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    parser.add_argument('--out',type=Path,default=DEFAULT_DB.parent/'roles')
    parser.add_argument('refs',nargs='*',default=DEFAULT)
    args = parser.parse_args()
    review(args.db,args.out,args.refs)
