"""Offline export from Sefaria's texts and links BSON collections."""
import json, re, html
from pathlib import Path
from collections import defaultdict
import bson

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT/'.desktop-cache'
PREFIX = 'Rabbeinu Chananel on '
TYPES = {'mesorat hashas':'masoret','ein mishpat':'ein','ein mishpat / ner mitsvah':'ein'}

def docs(name):
    with (ROOT/'.sefaria/dump/sefaria'/f'{name}.bson').open('rb') as stream:
        yield from bson.decode_file_iter(stream)

def plain(t):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ',t)).split())

def export():
    pages = {p.stem.replace('_',' '):defaultdict(dict) for p in (ROOT/'public/texts').glob('*.json')}
    bible = {}
    sources = {}
    for d in docs('texts'):
        if d.get('language')!='he': continue
        title = d['title']
        if d.get('versionTitle')=='Tanach with Text Only':
            bible[title] = d['chapter']
        elif title.startswith(PREFIX) and d.get('versionTitle')=='Vilna Edition':
            for n,comments in enumerate(d['chapter'],2):
                ref = title[len(PREFIX):]+f" {n//2}{'ab'[n%2]}"
                if ref not in pages: continue
                for i,t in enumerate(comments,1):
                    if isinstance(t,str) and re.search('[א-ת]',t):
                        pages[ref]['chananel'][PREFIX+ref+':'+str(i)]={'text':plain(t),'anchors':[]}
        else: continue
        sources[title]={k:d.get(k) for k in ('versionTitle','license')}
    print('books',len(sources),flush=True)
    for link in docs('links'):
        refs=link.get('refs',[])
        if len(refs)!=2 or not all(isinstance(s,str) for s in refs): continue
        for base,other in (refs,refs[::-1]):
            ref=base.partition(':')[0]
            if ref not in pages: continue
            page=pages[ref]
            kind=TYPES.get(link.get('type'))
            text=''
            if other.startswith(PREFIX+ref+':'):
                kind='chananel'
                if other not in page[kind]:continue
            elif other.split(':')[0].rsplit(' ',1)[0] in bible:
                m=re.fullmatch(r'(.+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?',other)
                if not m:continue
                title,a,b,c,e=m.groups()
                if title not in bible:continue
                chapters=bible[title]
                first,last=int(a),int(c or a)
                # The Megillah 30a link ends at II Kings 12:27, but this
                # edition ends the chapter at verse 22. Cite what we print.
                if e and 1<=last<=len(chapters) and int(e)>len(chapters[last-1]):
                    e=str(len(chapters[last-1]))
                    other=other.rsplit('-',1)[0]+'-'+(c+':' if c else '')+e
                selected=[]
                for chapter in range(first,last+1):
                    if not 1<=chapter<=len(chapters):break
                    vs=chapters[chapter-1]
                    selected.extend(vs[int(b)-1 if chapter==first else 0:int(e or b) if chapter==last else None])
                text=plain(' '.join(selected))
                if not text:continue
                kind='verses'
            if not kind:continue
            item=page[kind].setdefault(other,{'anchors':[]})
            if text:item['text']=text
            if base not in item['anchors']:item['anchors'].append(base)
    (CACHE/'margin-texts.json').write_text(json.dumps(pages,ensure_ascii=False))
    (ROOT/'public/margin-editions.json').write_text(json.dumps(sources,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':export()
