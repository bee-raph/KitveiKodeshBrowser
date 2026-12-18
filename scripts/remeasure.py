"""Rebuild narrow and wrapped columns from the word coordinates in the original PDFs."""
import hashlib, json, re, sys, unicodedata
from pathlib import Path
from statistics import median
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from vilna_pdf import locate, load_map, DEFAULT_ROOT, COLLECTION_MAP

def clean(word):
    return re.sub('[^א-ת]','',unicodedata.normalize('NFKD',word))

def fingerprint(word):
    return hashlib.blake2b(word.encode(),digest_size=12).hexdigest()

def measure(words,box):
    left,top,right,bottom=box
    words=sorted(((y+z)/2,x,u,clean(s)) for x,y,u,z,s,*_ in words
                 if clean(s) and left<(x+u)/2<right and top<(y+z)/2<bottom)
    bands=[]
    for y,x,u,s in words:
        if not bands or y-bands[-1][0][0]>3:
            bands.append([])
        bands[-1].append((y,x,u,s))
    out=[]
    for line in bands:
        line.sort(key=lambda w:-w[1])
        y=median(a[0] for a in line)
        l=max(left,min(a[1] for a in line))
        r=min(right,max(a[2] for a in line))
        if r-l<6:continue
        out.append([round(l,2),round(r,2),round(y,2),fingerprint(line[0][3]),fingerprint(line[-1][3])])
    return out

def measure_column(words,regions):
    lines=[]
    for region in regions:
        if isinstance(region,int):
            # Tosafot in the outer margin, ending before a wide continuation or a new heading.
            headers=[(x,u,z,y) for x,y,u,z,s,*_ in words if clean(s) in ('תוספות','תוםפות') and (x<110 or x>500)]
            x,u,z,_=max(headers,key=lambda a:a[3])
            m=(x+u)/2
            region=(m-30,z+1,m+30,region)
        lines.extend(measure(words,region))
    gaps=[b[2]-a[2] for a,b in zip(lines,lines[1:]) if 5.8<b[2]-a[2]<13]
    h=round(median(gaps),2) if gaps else 8
    if not lines:raise ValueError(regions)
    return [[l,r,y,h,f,t] for l,r,y,f,t in lines]

# PDF points in right-to-left reading order. Margin headings mark the top.
ned={
'2b':[680,[110,680,610,710]],'12b':[645,[320,645,600,651]],
'14b':[658,[322,658,606,697]],'15b':[720,[108,720,600,759]],'16a':[680],
'19a':[660],'20b':[633,[320,633,605,658],[35,633,320,649]],
'21a':[630,[30,630,315,652]],'24b':[520],'25b':[566,[313,566,601,724]],
'26b':[630],'27a':[695,[42,695,528,727]],'30a':[460],'31a':[735],'31b':[490],
'32b':[546,[316,546,602,628]],'36b':[679,[318,679,610,741],[40,743,605,757]],
'37a':[700],'38a':[[317,760,602,822],[33,760,316,822]],'39b':[647],
'40a':[210],'41b':[580],'44b':[602,[320,602,596,662]],'45a':[364,[50,364,602,373]],
'47a':[807],'49a':[588],'53b':[376,[315,376,603,383]],'55a':[510],'55b':[594],
'61b':[503,[320,503,600,518]],'62a':[554],'64b':[653],'66b':[622,[30,622,315,631]],
'67b':[530],'68a':[650],'68b':[460],'72a':[518,[315,518,602,549]],
'78a':[405],'78b':[398],'79a':[[105,762,526,770]],'80a':[610],'80b':[659],
'81b':[620,[310,620,595,687]],'84a':[680],'84b':[663,[32,663,595,694]],
'86a':[340],'86b':[598],'88a':[495],'90a':[638,[30,638,315,663]],
'91b':[[307,360,590,382],[22,360,307,382]]}
ned.update({
 '11b':[608],'16b':[445],'21b':[585],'24a':[600],'29a':[450],
 '33a':[295],'34a':[562],'38b':[340],'42b':[599],'42a':[660],
 '45b':[236],'46b':[543],'49b':[510],'50a':[537],'50b':[569],
 '51b':[633,[306,637,580,696],[30,637,305,696]],
 '52a':[383],'63a':[603],'63b':[585],'82a':[698,[46,698,527,722]],
 '18a':[361],'22b':[438],'25a':[588],'39a':[376],'41a':[297],
 '54b':[356],'87b':[492]})
zones={'Nedarim '+r:{2:v} for r,v in ned.items()}
# Other regions
zones.update({
 'Shabbat 31a':{2:[[104,100,220,165]]},
 'Shabbat 63a':{2:[[102,102,219,159]]},
 'Eruvin 47a':{2:[[110,430,228,453]]},
 'Pesachim 56a':{2:[[104,102,220,144]]},
 'Pesachim 98b':{2:[[306,297,381,349]]},
 'Pesachim 119a':{2:[[101,100,216,141]]},
 'Pesachim 121b':{0:[[98,48,515,111]],1:[[97,139,515,162]]},
 'Beitzah 40b':{0:[[314,47,524,124]],1:[[104,48,311,114]]},
 'Rosh Hashanah 31a':{2:[[216,462,311,506]]},
 'Yoma 35a':{1:[[410,100,526,229]]},
 'Yoma 71a':{2:[[105,250,220,286]]},
 'Megillah 12a':{2:[[105,100,220,195]]},
 'Taanit 23a':{1:[[317,48,524,97],[410,99,524,386],[106,48,315,97],[106,99,221,386]],2:[]},
 'Taanit 24a':{2:[[107,103,221,179]]},
 'Taanit 25a':{2:[[108,101,223,145]]},
 'Yevamot 100b':{2:[[430,94,544,166]]},
 'Nazir 33a':{1:[[401,97,527,184]],2:[[106,46,315,86],[106,86,224,187],[106,188,526,790]]},
 'Nazir 55b':{1:[[102,102,224,227]]},
 'Bava Kamma 77a':{0:[[199,102,372,130]],1:[[380,100,495,131]]},
 'Bava Kamma 118b':{2:[[418,100,534,205]]},
 'Bava Metzia 84b':{2:[[394,108,507,150]]},
 'Bava Batra 123a':{2:[[111,112,215,143]]},
 'Bava Batra 176b':{0:[[310,44,518,98],[208,98,404,108],[208,110,408,125]]},
 'Sanhedrin 51a':{2:[[110,104,217,144]]},
 'Sanhedrin 113b':{0:[[300,54,507,149],[94,150,508,175]],1:[[94,55,298,120]]},
 'Horayot 3b':{2:[[320,642,515,666],[123,642,319,666]]},
 'Horayot 6a':{2:[[332,625,524,645],[130,625,330,641]]},
 'Horayot 8b':{2:[[117,691,517,721]]},
 'Makkot 24b':{0:[[92,54,302,247],[90,248,517,273]],2:[[306,54,517,240]]},
 'Zevachim 120b':{0:[[112,48,318,127]],1:[[321,48,526,139]]},
 'Menachot 22b':{1:[[105,103,220,128]]},
 'Keritot 2a':{2:[[136,713,485,722]]},
 'Keritot 4a':{1:[[324,55,510,92],[402,92,510,503],[132,55,323,92],[132,92,238,503]],2:[[133,698,510,724]]},
 'Keritot 5a':{1:[[320,51,506,90],[398,90,506,411],[127,51,319,90],[127,90,239,411]],2:[[125,646,511,668]]},
 'Keritot 10a':{2:[[128,645,512,743]]},
 'Keritot 28b':{0:[[306,49,506,124],[113,124,506,190]],1:[[116,49,304,97]]},
 'Shabbat 140a':{1:[[321,54,526,97],[322,97,526,398],[106,54,319,97]],2:[]},
 'Avodah Zarah 70a':{2:[[116,688,320,706],[116,706,534,730]]},
 'Bava Batra 66b':{1:[[94,49,305,90],[95,91,211,257],[304,257,511,535],[94,257,303,535]]},
 'Bava Batra 170a':{1:[[320,49,528,92],[416,92,528,691],[108,49,319,92],[108,92,222,691]]},
 'Horayot 12a':{0:[[244,94,408,438],[131,439,523,663]]},
 'Horayot 12b':{1:[[314,40,504,85],[405,85,504,384],[110,40,312,85],[110,85,215,384]]},
 'Horayot 6b':{1:[[320,49,519,91],[416,91,520,546],[114,49,319,91],[114,91,217,546]]},
 'Niddah 31a':{1:[[319,46,526,88],[413,88,526,323],[114,46,318,88],[114,88,225,323]],2:[]},
 'Sotah 9b':{1:[[319,51,526,96],[414,96,526,702],[108,51,315,96],[108,96,220,702],[106,704,526,755]],2:[]},
 'Pesachim 78b':{0:[[168,91,335,604],[49,605,330,718],[48,721,458,744]]},
 'Sanhedrin 113a':{0:[[117,56,322,720]]},
 'Niddah 44a':{1:[[315,43,520,91],[376,91,490,101],[407,101,522,552]]},
 'Nazir 25b':{1:[[109,45,319,87],[109,87,225,309],[109,309,319,583]]},
})
zones['Nedarim 91b'][0]=[[222,92,394,241],[96,242,516,298],[180,301,433,315]]
zones['Keritot 10a'][1]=[[136,56,514,92],[405,93,513,491],[135,93,240,491],[135,492,514,637]]
zones.setdefault('Keritot 16a',{})[1]=[[315,52,503,97],[396,97,503,454],[124,160,232,454],[124,455,503,641]]
zones['Berakhot 22a']={1:[[329,56,536,107],[420,107,536,405],[119,56,327,107],[119,107,236,405]]}
zones['Gittin 86a']={1:[[313,48,519,100],[404,100,519,644],[103,645,519,719]]}
zones['Shabbat 62a']={1:[[318,54,525,106],[409,106,525,606],[109,607,525,688]]}
# Rashi continues below the last Gemara line. The narrow inner margin can
# run several rows past the end of the outer commentary before widening.
for leaf,edge,top,body,foot,end in [
 ('43a',518,47,99,655,730),('30b',67,49,102,720,762),
 ('53a',518,41,94,615,730),('11a',510,44,97,574,741),
 ('38b',79,45,98,651,744),('46a',516,45,96,650,722),
 ('69b',71,42,95,714,757),('62b',70,43,96,493,660),
 ('35b',80,42,96,642,755),('41b',73,44,97,660,731),
 ('34b',81,41,93,622,721),('38a',506,42,95,605,755),
 ('69a',507,41,95,578,755),('14b',75,47,102,718,790)]:
    if leaf.endswith('a'):
        boxes=[[edge-201,top,edge+4,body],[edge-110,body,edge+4,foot],[edge-405,foot,edge+4,end]]
    else:
        boxes=[[edge-4,top,edge+201,body],[edge-4,body,edge+110,foot],[edge-4,foot,edge+405,end]]
    zones['Niddah '+leaf]={1:boxes}
zones['Niddah 62b']={
    1:[[66,43,270,96],[66,96,180,495],[66,495,269,660]],
    2:[[271,43,472,96],[357,96,472,495],[270,495,472,660],[66,661,472,744]]}
# Pesachim's last chapter prints both Rashi and Rashbam. The outer x
# coordinate and the end of Rashi (usually the Rashbam heading) are in pt.
pesachim=[
 (100,251),(514,233),(114,178),(510,171),(116,313),(512,289),(120,178),
 (516,186),(114,228),(526,270),(105,219),(530,403),(99,271),(528,232),
 (96,161),(527,251),(98,332),(513,291),(118,231),(513,208),(117,448),
 (515,371),(119,592),(513,418),(117,429),(527,189),(106,410),(528,478),
 (102,128),(527,313),(101,291),(530,123),(97,252),(514,323),(114,143),
 (512,202),(114,139),(514,97),(119,219),(516,330),(113,281),(524,134),
 (107,135),(528,250)]
for i,(edge,end) in enumerate(pesachim,199):
    name='Pesachim '+str(i//2)+'ab'[i%2]
    def area(top,bottom,width):
        return [edge-4,top,edge+width,bottom] if i%2 else [edge-width,top,edge+4,bottom]
    zones.setdefault(name,{})[4]=[area(43,91,205),area(91,end,113)]
zones['Pesachim 113a'][1]=[[114,519,531,692]]
zones['Pesachim 113a'][4].append([114,479,530,500])
zones['Pesachim 121a'][4].append([325,250,531,321])
zones['Pesachim 76b']={1:[[49,39,251,80],[48,80,163,597],[48,597,453,698]]}

# Full-width opening Rashi above the two side columns. Rashbam starts
# below its own heading, then wraps across the foot of the page.
zones['Pesachim 111b']={
    4:[[115,44,530,86],[115,86,229,429]],
    1:[[115,443,229,596],[115,596,532,700]],
    2:[[416,97,531,239]]}
zones['Niddah 43a'][2]=[[115,46,317,99],[115,99,224,586]]
zones['Niddah 44a'][0]=[[231,100,401,568],[231,568,520,602]]
zones['Niddah 44a'][2]=[[112,48,316,100],[112,100,224,613],[112,615,519,758]]
# The top and bottom of the columns abut editorial headings on these scans.
zones['Nedarim 24b'][0]=[[227,95,400,285],[106,286,400,304]]
zones['Nedarim 47a'][0]=[[227,95,400,265],[226,266,522,283]]
# Seven printed baselines in an image-only patch missing from the PDF word layer.
yevamot=[('היו','השני'),('כו','נשאר'),('כי','מייבם'),('אבל','לה'),
         ('יבמה','שקידושיה'),('קידושי','בעלמא'),('היא','נינהו')]

if __name__=='__main__':
    mapping=load_map(DEFAULT_ROOT,COLLECTION_MAP)
    results={}
    for ref,columns in zones.items():
        path,n=locate(mapping,ref)
        with pymupdf.open(path) as doc:
            words=doc[n-1].get_text('words')
            if ref=='Yevamot 100b':
                results[ref]={2:[[432,543,97.8+i*10.5,10.5,fingerprint(first),fingerprint(last)]
                                for i,(first,last) in enumerate(yevamot)]}
                continue
            results[ref]={k:measure_column(words,boxes) if boxes else [] for k,boxes in columns.items()}
    # The image is intact but the PDF's text layer skips entire lines.
    # Preserve the measured first/last words of each narrow Rashi row.
    col=results['Niddah 46a'][1]
    edges="""הא לרבנן והדר היא ואליבא לתינוק כדקתני דמשוית יג בתנוקת
    הויא דמשמע שומא דאמר יג הנך תירוצי זמן והוא נשרו בינתיים הוי
    מתני לישנא דשמעת כלפני זמן חוששין שמא דאפילו הביאה זמן כלפני שמא
    הביאה לאחר זמן חשבינן לה חולצת גדולה תימא מספקא לא הביאה הביאה
    וחליצה הביאה והא לרבא דכיון דודאי הביאה אתיא למיחלץ אשכחן ליה היא
    ותחלוץ לענין מיאון לחומרא וקנאה חיישינן קאמר וחיישינן לחומרא לעולם
    אינה בדקנוה הלכך שהגיעה לכלל ואינה צריכה ולענין חליצה ולענין חליצה דחיישינן
    שמא לך האמר לק כי דלא ממאנת בעיא בדיקה ואם הגיעה אשכחו לא זמן
    יתומה לדעתה ובעל דאשת איש דלאחר זמן זו קדושין אינה יוצאה דמכי עברה לא
    חיישינן בה""".split()
    col[:]=[r for r in col if r[2]<97]+[
        [412,516,round(99.7+i*10.31,2),10.31,fingerprint(a),fingerprint(b)]
        for i,(a,b) in enumerate(zip(edges[::2],edges[1::2]))]+[r for r in col if r[2]>650]
    # The OCR layer loses the middle Gemara rows and misreads the catchword
    # as a final line. Use the ink baselines down to the three wider rows.
    edges="""ונוחל הוא לאביו שלם מנהני אשה בת בת ימים אלא אשה ואשה
    תינוק דתר איש יום אחד רבי ישמעאל אומר אינו לזכר ולנקבה קטן
    לנקבה כן מה בני אדם יהיה בעור בטמא מת שם נפש ישבו אחים אחת
    בעולם אמר רחמנא בתרומה דכתיב ביה יאכילו אין לה וזרע אפילו כנעוריה
    למעוברת אין לה תרי גופי והשתא חד כנעוריה ואי דמעיקרא גופה הכא
    דמעיקרא סריקא אימא אלא מתניתין עובר נמי שתי נשים ויש לו אחד
    מן מלאכול בתרומה נמי פוסל נוחל""".split()
    col=results['Niddah 44a'][0]
    col[:]=[[234,397,round(105.9+i*11.69,2),11.69,fingerprint(a),fingerprint(b)]
            for i,(a,b) in enumerate(zip(edges[::2],edges[1::2]))]+col[-3:]
    # Broken OCR merges or skips ten rows in the middle of the Rashi column.
    col=results['Niddah 44a'][1]
    edges=[('לירושה','אוכלין'),('כולן','ולאפוקי'),('מדר','יבמות'),
           ('בפרק','סז'),('יש','במעי'),('אשה','פוסלה'),
           ('דקסבר','זר'),('הוא','הוא'),('דאפילו','לאחיו'),('מן','לקרובי')]
    col[24:30]=[[412,516,round(300.7+i*10.15,2),10.15,fingerprint(a),fingerprint(b)]
                for i,(a,b) in enumerate(edges)]
    # The scan's initial aleph-bet and the abbreviations below are split or misread.
    col=results['Nazir 25b'][1]
    for index,first,last in [(0,'אבל','ובאת'),(2,'מהלכתא','חטאת'),(3,'ואשם','דכתיב'),
                             (4,'רק','הוא'),(5,'דמפרש','עולותיך'),(6,'מקריב','ותמורותיהם'),
                             (7,'אבל','אשם'),(8,'אי','בעשה'),(9,'דלאו','אשם')]:
        col[index][4:6]=[fingerprint(first),fingerprint(last)]
    Path('scripts/columns.json').write_text(json.dumps(results,indent=1)+'\n')
