"""Build optional page works and the local commentary library using the pinned editions."""
import gzip
import json
import re
import sys
from collections import defaultdict
from html import unescape
from pathlib import Path

raw = Path(sys.argv[1])
root = Path('public')
catalog = json.loads((root/'catalog.json').read_text())
books = catalog['books']
selection = json.loads(Path('collections.json').read_text())
names = {b['title']:i for i,b in enumerate(books)}
names.update(Bereshit=0, Bereishit=0, Shemot=1, Vayikra=2, Bamidbar=3, Devarim=4)
names['Ohr Chadash'] = 33


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()


def source(i):
    d = json.loads((raw/f'{i}.json').read_text())
    assert [d['title'], d['versionTitle']] == [selection[i][4], selection[i][6]]
    return d


def book_id(title):
    return next((names[n] for n in sorted(names,key=len,reverse=True)
                 if title==n or title.endswith(' '+n)), None)


def leaves(data, path=()):
    if isinstance(data, list):
        for n, value in enumerate(data,1):
            yield from leaves(value, path+(n,))
    elif data and data.strip():
        yield path, data


def sections(data, path=()):
    if isinstance(data,dict):
        for key, child in data.items():
            yield from sections(child, path if key=='default' else path+(key,))
    else:
        yield path, data


def clean(text):
    text = re.sub(r'</?(?:b|strong)>', '\x01', text, flags=re.I)
    return ' '.join(unescape(re.sub('<[^>]*>', ' ', text)).split())


def page_works():
    # Separate IDs avoid changing an existing preference on an upgrade.
    labels = ['תרגום המיוחס ליונתן','תרגום ירושלמי','תרגום דברי הימים','חזקוני',
              'רבנו בחיי','רד״ק','מנחת שי','רלב״ג','מלבי״ם','מלבי״ם · ביאור המילות',
              'תרגום ארמי','תרגום שני','רמב״ן']
    catalog['names'][18:] = labels
    columns = defaultdict(dict)
    counts = defaultdict(int)
    for i,(mode,_,key,he,title,_,_) in enumerate(selection):
        if mode!='On page':
            continue
        label = {'Malbim Beur Hamilot':labels[9],'Aramaic Targum':labels[10]}.get(key,he.replace('"','״'))
        j = labels.index(label)+18
        d = source(i)
        for path, data in sections(d['chapter']):
            b = names.get(path[0]) if path else book_id(title)
            if b is None:
                continue  # unnumbered prefaces have no place in a verse column
            assert j not in columns[b], (title,path)
            columns[b][j] = data
            meta = {k:d.get(k) for k in ('title','versionTitle','versionSource','license')}
            meta.update(collection=key,ref=', '.join((title,*path)))
            books[b]['works'][str(j)] = meta
            for pos,t in leaves(data):
                c,v = pos[:2]
                assert v<=books[b]['counts'][c-1], (title,pos)
                counts[key]+=1
    assert len(counts)==12 and len(columns)==39
    for b,works in columns.items():
        for c in range(len(books[b]['counts'])):
            path = root/'texts'/f'{b}-{c}.json'
            rows = json.loads(path.read_text())
            for v,row in enumerate(rows):
                for j,data in works.items():
                    row.pop(str(j),None)
                    if c<len(data) and v<len(data[c]):
                        strings=[clean(t) for _,t in leaves(data[c][v])]
                        if any(strings):
                            row[str(j)]=strings
            path.write_bytes(encode(rows))
    (root/'catalog.json').write_bytes(encode(catalog))
    print('On page',len(counts),sum(counts.values()),dict(counts),flush=True)


page_works()

# The source uses both book and parashah keys. Never interpret a parashah
# section number as a chapter or verse.
parashot = """Bereshit|Noach|Lech Lecha|Vayera|Chayei Sara|Toldot|Vayetzei|Vayishlach|Vayeshev|Miketz|Vayigash|Vayechi|Shemot|Vaera|Bo|Beshalach|Yitro|Mishpatim|Terumah|Tetzaveh|Ki Tisa|Vayakhel|Pekudei|Vayikra|Tzav|Shmini|Tazria|Metzora|Achrei Mot|Kedoshim|Emor|Behar|Bechukotai|Bamidbar|Nasso|Beha'alotcha|Sh'lach|Korach|Chukat|Balak|Pinchas|Matot|Masei|Devarim|Vaetchanan|Eikev|Re'eh|Shoftim|Ki Teitzei|Ki Tavo|Nitzavim|Vayeilech|Ha'Azinu|V'Zot HaBerachah""".split('|')
readings=json.loads((root/'readings.json').read_text())
labels={key:readings[i]['name'] for i,key in enumerate(parashot)}
labels.update({key:books[i]['name'] for key,i in names.items() if key!='Ohr Chadash'})
labels.update({'Introduction':'הקדמה','Preface':'מבוא','Title Page':'שער','Foreword':'פתח דבר','Benefits':'תועלות','Addenda':'הוספות','Chanukah':'חנוכה'})
order={key:i for i,key in enumerate(parashot)}
order.update({b['title']:i for i,b in enumerate(books)})
def section_order(item):
    path=item[0]
    return tuple(order.get(k,-1 if k in ('Introduction','Preface','Title Page') else 100) for k in path)

out=root/'mefarshim'
out.mkdir(exist_ok=True)
generated=set()
def store(key,data):
    dest=out/(key+'.bin')
    generated.add(dest)
    dest.write_bytes(gzip.compress(encode(data),compresslevel=6,mtime=0))


series=[]
ids={}
editions=[]
locators={}
inferred={}
chapters=defaultdict(set)
def add_rows(eid,rows):
    chunks=[]
    start=weight=0
    for i,(addr,body) in enumerate(rows):
        if weight>=48000 or i-start>=160:
            store(f't{eid}-{start}',rows[start:i])
            chunks.append([start,rows[start][0]])
            start=i
            weight=0
        weight+=len(body)
    store(f't{eid}-{start}',rows[start:])
    chunks.append([start,rows[start][0]])
    return chunks


def valid(b,c,v):
    return b is not None and 1<=c<=len(books[b]['counts']) and 1<=v<=books[b]['counts'][c-1]


for i,(mode,category,key,label,title,he,_) in enumerate(selection):
    if mode!='Popup':
        continue
    if key not in ids:
        ids[key]=len(series)
        group={'Torah and other peshat':'early','Rashi and Targum':'rashi',
               'Extended commentaries':'late','Ketuvim and Megillot':'writings'}[category]
        if key in ['Netinah LaGer','Ohev Ger']:
            group='targum'
        series.append([key,label,group])
    doc=source(i)
    eid=len(editions)
    rows=[]
    primary=book_id(title)
    for path,data in sorted(sections(doc['chapter']),key=section_order):
        numbered=key not in ('Paaneach Raza','Penei David','Beit HaLevi on Torah','Ohev Ger') and title!='Malbim on Leviticus'
        b=(primary if not path else names.get(path[0]) if len(path)==1 else None) if numbered else None
        prefix=', '.join((title,*path))
        heading=' · '.join(labels.get(k,k) for k in path)
        for pos,text in leaves(data):
            addr=':'.join(map(str,pos))
            poskey=(eid,len(rows))
            locators[prefix+' '+addr]=poskey
            if len(pos)>=2 and valid(b,*pos[:2]):
                inferred[poskey]=(b,*pos[:2])
            rows.append([(heading+' ' if heading else '')+addr,text])
    assert rows,title
    editions.append([ids[key],title,he,primary,doc['versionTitle'],doc.get('license'),len(rows),add_rows(eid,rows)])
    if len(editions)%20==0:
        print('Popup',len(series),'collections',len(editions),'records',flush=True)


def targets(ref):
    first,sep,last=ref.partition('-')
    hit=locators.get(first)
    if not hit:
        return []
    if sep:
        start=first.rsplit(' ',1)
        parts=start[1].split(':')
        end=last.split(':')
        final=locators.get(start[0]+' '+':'.join(parts[:-len(end)]+end))
        if final and final[0]==hit[0] and final[1]>=hit[1]:
            return [(hit[0],n) for n in range(hit[1],final[1]+1)]
    return [hit]


def anchor(ref):
    m=re.fullmatch(r'(?:(Rashi on |Onkelos |Haamek Davar on |Or HaChaim on |Ibn Ezra on ))?([A-Za-z ]+) (\d+):(\d+)(?::\d+)?(?:-([\d:]+))?',ref)
    if not m:
        return
    via,key,c,v,end=m.groups()
    b=names.get(key)
    c,v=int(c),int(v)
    if not valid(b,c,v):
        return
    last_c,last_v=c,v
    if end and not via:
        if ':' in end:
            last_c,last_v=map(int,end.split(':')[:2])
        else:
            last_v=int(end)
        if not valid(b,last_c,last_v):
            last_c,last_v=c,v
    for ch in range(c,last_c+1):
        yield b,ch,v if ch==c else 1,last_v if ch==last_c else books[b]['counts'][ch-1],2 if via else 1


linked=set()
for line in (raw/'links.ndjson').open():
    refs=json.loads(line)
    for base,ref in (refs,refs[::-1]):
        for b,c,start,end,via in anchor(base):
            for pos in targets(ref):
                chapters[b,c].add((*pos,start,end,via))
                linked.add(pos)
for pos,(b,c,v) in inferred.items():
    if pos not in linked:
        chapters[b,c].add((*pos,v,v,0))
for b,info in enumerate(books):
    store('book'+str(b),[sorted(chapters[b,c]) for c in range(1,len(info['counts'])+1)])
assert len(series)==46 and len(editions)==155
store('catalog',[series,editions])
for p in out.glob('t[0-9]*-*.bin'):
    if p not in generated and re.fullmatch(r't\d+-\d+\.bin',p.name):
        p.unlink()
print(len(series),'collections',len(editions),'records',sum(t[6] for t in editions),'segments',len(linked),'explicit links')
print('Without verse matches',set(ids)-{series[editions[eid][0]][0] for rows in chapters.values() for eid,*_ in rows})
