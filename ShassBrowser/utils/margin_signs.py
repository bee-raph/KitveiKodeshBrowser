"""Reference signs. Positions are one-based Gemara segments, zero-based words."""
from collections import defaultdict
from difflib import SequenceMatcher

# Reviewed against the printed leaf. Sefaria sometimes combines multiple laws
# in one segment, or links a quotation from an earlier discussion as well.
# Keep these overrides tied to source IDs and check the destination word.
REVIEWED = {
    'Berakhot 2a': [
        ('ein','א',1,5,'משעה',['Mishneh Torah, Reading the Shema 1:9','Sefer Mitzvot Gadol, Positive Commandments 18','Tur, Orach Chayim 235','Shulchan Arukh, Orach Chayim 235:1']),
        ('ein','ב',2,2,'עד',['Shulchan Arukh, Orach Chayim 235:3']),
        ('ein','ג',3,3,'עד',['Shulchan Arukh, Orach Chayim 235:3']),
        ('ein','ד',5,0,'הקטר',['Mishneh Torah, Sacrificial Procedure 4:2','Sefer Mitzvot Gadol, Positive Commandments 183']),
        ('ein','ה',5,8,'וכל',['Mishneh Torah, Sacrificial Procedure 10:8']),
        ('ein','ו',10,4,'בשחר',['Mishneh Torah, Reading the Shema 1:5','Sefer Mitzvot Gadol, Positive Commandments 19','Tur, Orach Chayim 58','Tur, Orach Chayim 236','Shulchan Arukh, Orach Chayim 236:1']),
        ('ein','ז',13,5,'כהנים',['Mishneh Torah, Heave Offerings 7:2','Sefer Mitzvot Gadol, Negative Commandments 257']),
        ('masoret','ו',10,4,'בשחר',['Mishnah Berakhot 1:4','Berakhot 11a:24']),
        ('masoret','ח',13,19,'כדתניא',['Sifra, Emor, Chapter 4 8']),
        ('verses','1',8,4,'בשכבך',['Deuteronomy 6:7']),
        ('verses','2',9,8,'ויהי',['Genesis 1:5']),
        ('verses','3',13,20,'ובא',['Leviticus 22:7']),
    ],
    'Pesachim 2a': [
        ('ein','א',1,4,'בודקין',['Mishneh Torah, Leavened and Unleavened Bread 2:3','Sefer Mitzvot Gadol, Positive Commandments 39','Tur, Orach Chayim 431','Shulchan Arukh, Orach Chayim 431:1']),
        ('masoret','א',1,18,'ובמה',['Pesachim 8b:13-14']),
        ('masoret','ג',5,11,'למאיר',['Megillah 20b:2-3']),
    ],
}

def quote(segment,verse):
    # A related biblical link need not actually be quoted on this amud.
    simple=lambda w:w.replace('ו','').replace('י','')
    a,b=([simple(w) for w in seq] for seq in (segment,verse))
    m=SequenceMatcher(None,a,b,autojunk=False).find_longest_match()
    if m.size>=2 and len(''.join(a[m.a:m.a+m.size]))>=6:
        return m.a

def signs(data,segments,scan,words,gematria):
    ref=data['ref']
    out=[]
    for kind in ['ein','masoret','verses']:
        items=data.get(kind,[])
        if not items:continue
        reviewed=[v for v in REVIEWED.get(ref,[]) if v[0]==kind]
        if reviewed:
            ids=[item['ref'] for item in items]
            for _,symbol,s,w,expected,refs in reviewed:
                assert segments[s-1][w]==expected,(ref,s,w,segments[s-1][w])
                out.append(dict(kind=kind,sign=symbol,segment=s,word=w,items=[ids.index(t) for t in refs],method='reviewed'))
            continue
        groups=defaultdict(list)
        for i,item in enumerate(items):
            for anchor in item['anchors']:
                if not anchor.startswith(ref+':'):continue
                s=int(anchor.split(':')[1].split('-')[0])
                if s<1 or s>len(segments) or not segments[s-1]:continue
                if kind=='verses':
                    pos=quote(segments[s-1],words(item['text'].replace('־',' ')))
                    if pos is not None:groups[s,pos].append(i)
                else:
                    groups[s,0].append(i)
        for index,((s,w),ids) in enumerate(sorted(groups.items()),1):
            symbol=str(index) if kind=='verses' else gematria(index)
            method='quotation' if kind=='verses' else 'segment'
            positions={j for seg,j,k,letter in scan if seg==s and kind==k and letter==symbol}
            if len(positions)==1 and (kind!='verses' or w in positions):
                w=next(iter(positions))
                method='scan'
            out.append(dict(kind=kind,sign=symbol,segment=s,word=w,items=sorted(set(ids)),method=method))
    return out
