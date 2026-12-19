"""Combine the measured rails and Hebrew Sefaria references for the offline reader."""
import json, re, bson, unicodedata
from collections import Counter
from margin_signs import signs
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT/'.desktop-cache'
LABELS = {}
def index(entries):
    for entry in entries:
        if 'title' in entry and 'heTitle' in entry:
            LABELS[entry['title']]=entry['heTitle']
        index(entry.get('contents',[]))

def schema(node, parent='', hebrew=''):
    titles={t['lang']:t['text'] for t in node.get('titles',[]) if t.get('primary')}
    if 'en' in titles and 'he' in titles:
        parent=', '.join(filter(None,[parent,titles['en']]))
        hebrew=', '.join(filter(None,[hebrew,titles['he']]))
        LABELS[parent]=hebrew
    for child in node.get('nodes',[]):
        schema(child,parent,hebrew)

def gematria(n):
    out=''
    for num,ch in zip([400,300,200,100,90,80,70,60,50,40,30,20,10,9,8,7,6,5,4,3,2,1],'תשרקצפעסנמלכיטחזוהדגבא'):
        while n>=num:
            out+=ch
            n-=num
    return out.replace('יה','טו').replace('יו','טז')

def label(ref):
    match=re.search(r' (\d+[ab]?[:\d.ab-]*)$',ref)
    title=ref[:match.start()] if match else ref
    name=LABELS.get(title)
    if not name:
        unknown[title]+=1
        name=LABELS.get(title.split(',')[0],'מקור בספריא')
    if not match:return name
    address=re.sub(r'(\d+)([ab]?)',lambda m:gematria(int(m[1]))+{'a':'.','b':':','':''}[m[2]],match[1].split(':')[0] if re.match(r'\d+[ab]',match[1]) else match[1])
    return name+' '+address

def start(anchor):
    if ':' not in anchor:return 0
    return int(anchor.split(':')[1].split('-')[0])

def words(text):
    text=unicodedata.normalize('NFKD',re.sub('<[^>]*>','',text))
    return [w for t in text.split() if (w:=re.sub('[^א-ת]','',t))]

def match_opening(item,ref,segments):
    # Some Vilna Edition comments have only a page reference. Require a
    # distinctive consecutive phrase near the opening in exactly one segment.
    opening=words(item['text'])[:13]
    for length in range(min(9,len(opening)),3,-1):
        hits=set()
        for i in range(min(5,len(opening)-length+1)):
            phrase=' '.join(opening[i:i+length])
            if len(phrase)-length<12:continue
            hits.update(j for j,segment in enumerate(segments,1) if ' '+phrase+' ' in segment)
        if hits:
            if len(hits)==1:
                item['anchors']=[ref+':'+str(hits.pop())]
                item['inferred']=True
            return

def generate():
    index(json.loads((CACHE/'sefaria-index.json').read_text()))
    with (CACHE/'index.bson').open('rb') as stream:
        for doc in bson.decode_file_iter(stream):
            schema(doc.get('schema',{}))
    scans=json.loads((CACHE/'margin-scans.json').read_text())
    markers=json.loads((CACHE/"scan-markers.json").read_text())
    texts=json.loads((CACHE/'margin-texts.json').read_text())
    assert set(scans)==set(texts) and len(scans)==5350
    dest=ROOT/'public/margins'
    dest.mkdir(exist_ok=True)
    coverage=Counter()
    for ref,page in texts.items():
        data={'ref':ref,'scan':scans[ref]}
        if page:
            base=json.loads((ROOT/'public/texts'/(ref.replace(' ','_')+'.json')).read_text())
            segments=[' '+' '.join(words(t))+' ' for t in base['he']]
        for kind,records in page.items():
            items=[]
            for target,value in records.items():
                item={'ref':target,**value}
                if kind!='chananel':
                    item['label']=label(target)
                elif not item['anchors']:
                    match_opening(item,ref,segments)
                items.append(item)
            if kind!='chananel':
                items.sort(key=lambda x:min(map(start,x['anchors'])))
            if items:
                data[kind]=items
                coverage[kind]+=1
        data["signs"]=signs(data,[s.split() for s in segments] if page else [],markers.get(ref,[]),words,gematria)
        (dest/(ref.replace(' ','_')+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
    print(coverage,unknown.most_common(18),sum(unknown.values()))

unknown=Counter()
if __name__=='__main__':generate()
