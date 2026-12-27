import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import '../public/catalog.js'
import '../public/alignment.js'

const context={Uint8Array,Uint32Array,TextEncoder}
runInNewContext(readFileSync('public/blake.js','utf8'),context)
globalThis.Blake=context.Blake

test('browser fingerprints agree with SQLite',()=>{
  assert.equal(Blake.blake2bHex('מאימתי',null,12),'1bf9bf98fe316ab4395b826c')
})

function readLayout(ref){
  const file='public/geometry/'+ref.replaceAll(' ','_')+'.json'
  return VilnaLayout.fromJSON(JSON.parse(readFileSync(file,'utf8')),ref)
}

test('every catalog page has readable geometry and usable Gemara lines',()=>{
  const index=s=>2*parseInt(s)+Number(s.endsWith('b'))
  let count=0
  for(const [book,,first,last] of shassCatalog){
    for(let i=index(first);i<=index(last);i++){
      const ref=book+' '+Math.floor(i/2)+'ab'[i%2]
      const page=readLayout(ref)
      const rows=VilnaLayout.identify(page,[[],[],[]],()=>null)
      assert.ok(VilnaLayout.slots(rows,0).length,ref)
      count++
    }
  }
  assert.equal(count,5350)
  assert.deepEqual(readdirSync('public/geometry').filter(f=>f.endsWith('.js')),[])
})

test('opening occupies its own frame and split baselines stay right to left',async()=>{
  const page={width:500,frame:[120,30,100,40],lines:[
    [110,220,80,12,0,1,null,null,[]],
    [15,60,90,10,1,1,null,null,[]],
    [300,350,91,10,1,1,null,null,[]]
  ]}
  const columns=VilnaLayout.sections({ref:'Berakhot 2a',he:['א ב ג'],commentary:[
    {ref:'Rashi on Berakhot 2a:1:1',he:'<b>ב ג</b> ד ה'}
  ]},s=>s.replace(/<[^>]*>/g,'').split(' '))
  const {result}=await VilnaLayout.align(page,columns)
  assert.deepEqual(result[0][5][0].slice(4),[0,1,0,0,40])
  assert.deepEqual(result[1][4],[1,3])
  assert.deepEqual(result[1][5].map(c=>c[0]),[300,15])
  assert.equal(result[1][5][0][6],2)
})

test('missing geometry preserves all words and flags the estimate',()=>{
  const parts=VilnaLayout.sections({ref:'Berakhot 2a',he:[Array(100).fill('אב').join(' ')]},s=>s.split(' '))
  const fallback=VilnaLayout.approximate('Berakhot 2a',parts)
  assert.ok(fallback.approximate)
  const chunks=fallback[0][5]
  assert.ok(chunks.length>1)
  assert.equal(chunks.reduce((n,c)=>n+c[5]-c[4],0),100)
})

test('commentary catchwords do not consume current words, even after an indented ending',async()=>{
  for(const name of ['Sukkah_2a','Sukkah_2b','Berakhot_2a']){
    const page=readLayout(name.replaceAll('_',' '))
    const parts=[0,1,2].map(()=>[{i:0,j:0,bold:0,words:Array(500).fill('א')}])
    const {result}=await VilnaLayout.align(page,parts)
    const cues=VilnaLayout.catchwords(page,result)
    for(const k of [1,2]){
      assert.ok(cues[k],name+' column '+k)
      const [x,y]=cues[k]
      assert.ok(!page.lines.some(r=>r[0]===x&&r[2]===y))
      assert.equal(result.find(r=>r[0]===k)[5].at(-1)[5],500)
    }
  }
})

test('preview follows printed order and the offset of a continued commentary',()=>{
  const current=[[],[{i:0,j:0,words:['א']}],[{i:1,j:0,words:['ב']}]]
  const previous=[[],[{i:4,j:2,words:['ג','ד']}]]
  const chunks=[[0,0,10,10,0,1]]
  const result=[[1,4,2,1,[],chunks,-1,1,2],[1,0,0,1,[],chunks],[2,1,0,1,[],chunks]]
  assert.equal(VilnaLayout.firstPrinted(result,current,previous,1),'ד')
  assert.equal(VilnaLayout.firstPrinted(result,current,previous,2),'ב')
  assert.equal(VilnaLayout.firstPrinted(result,current,previous,3),undefined)
})

test('layout loader requests JSON and rejects script content and mismatched references',async()=>{
  let response
  const context={VilnaLayout,location:{protocol:'https:'},fetch:async path=>{
    assert.equal(path,'geometry/Sukkah_2a.json')
    return new Response(response)
  }}
  runInNewContext(readFileSync('public/static.js','utf8'),context)
  const load=()=>context.loadLayout('Sukkah 2a',new AbortController().signal)
  response=readFileSync('public/geometry/Sukkah_2a.json','utf8')
  assert.equal((await load()).ref,'Sukkah 2a')
  response=response.replace('Sukkah 2a','Sukkah 2b')
  await assert.rejects(load,/Invalid layout/)
  response='globalThis.executed=true'
  await assert.rejects(load,SyntaxError)
  assert.equal(context.executed,undefined)
})

test('Berakhot 40a has uninterrupted Gemara below the Rashi catchword',()=>{
  const page=readLayout('Berakhot 40a')
  const rows=VilnaLayout.identify(page,[[],[],[]],()=>null)
  const band=rows.filter(r=>r.y>620&&r.y<640||r.y>730)
  assert.equal(VilnaLayout.slots(band,1).length,0)
  assert.equal(VilnaLayout.slots(band,0).length,4)
})

test('nested OCR fragments do not create a second line over the Gemara',()=>{
  const main={l:110,r:400,y:234,h:10}
  const nested={l:365,r:388,y:235,h:9}
  const adjacent={l:390,r:520,y:234,h:9}
  const below={l:110,r:400,y:245,h:10}
  const [gemara,side]=VilnaLayout.separateSlots([[main,below],[nested,adjacent]])
  assert.deepEqual(gemara,[main,below])
  assert.deepEqual(side,[{l:400.5,r:520,y:234,h:9}])
})

async function alignPage(ref,reverse=false,skipFooter=false){
  const read=name=>JSON.parse(readFileSync('public/texts/'+name.replaceAll(' ','_')+'.json','utf8'))
  const tokenize=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/)
    .filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
  const data=await VilnaLayout.prepare(read(ref),read),page=readLayout(ref)
  if(skipFooter)delete page.footer
  if(reverse)for(const widths of Object.values(page.ink))widths.reverse()
  return VilnaLayout.align(page,VilnaLayout.sections(data,tokenize),async delta=>{
    const next=delta<0?data.prev:data.next
    return next?VilnaLayout.sections(await VilnaLayout.prepare(read(next),read),tokenize):[]
  })
}

test('Berakhot 6a fills the upper-left Vilna lines with the entire Tosafot from 5b',async()=>{
  const read=ref=>JSON.parse(readFileSync('public/texts/'+ref.replace(' ','_')+'.json','utf8'))
  const data=await VilnaLayout.prepare(read('Berakhot 6a'),read)
  assert.deepEqual(data.printedTosafot.map(c=>c.ref.split(' on ')[1]),[
    'Berakhot 5b:25:1','Berakhot 6a:3:1','Berakhot 6a:14:1',
    'Berakhot 6a:19:1','Berakhot 6a:20:1','Berakhot 6b:18:1'
  ])
  const printed=async ref=>(await alignPage(ref)).result.filter(r=>r[0]===2)
  const rows=await printed('Berakhot 6a')
  assert.deepEqual(rows.map(r=>[r[1],r[3]]),[[0,50],[1,17],[2,24],[3,76],[4,12],[5,94]])
  // Page 26 of the corrected volume. The opening spans six baselines,
  // sharing the last with כי כסלא לאוגיא.
  const first=rows[0][5]
  assert.deepEqual(first.map(c=>Math.round(c[1])),[63,73,83,93,103,112])
  assert.ok(first[0][0]<120&&first[0][0]+first[0][2]>318)
  assert.equal(first[0][4],0)
  assert.equal(first.at(-1)[5],50)
  assert.equal(first.at(-1)[1],rows[1][5][0][1])
  assert.equal((await printed('Berakhot 5b')).length,7)
  assert.equal((await printed('Berakhot 6b')).length,0)
})

test('long Gemara paths keep the correct endpoints across the column',async()=>{
  const {stats}=await alignPage('Ketubot 50a')
  assert.ok(stats[0][2]>=90)
  assert.equal(stats[0][3],418)
})

test('commentaries can span both margins and switch authors at the printed boundary',async()=>{
  const {stats}=await alignPage('Berakhot 6b')
  assert.deepEqual(stats.map(s=>s[0]),[0,1])
  assert.ok(stats[1][1]>=58&&stats[1][2]>=80)
  assert.equal(VilnaLayout.innerAuthor('Pesachim 99a'),'Rashi')
  assert.equal(VilnaLayout.innerAuthor('Pesachim 99b'),'Rashbam')
})

test('a partial Tosafot keeps contiguous word indices without fitting the full next portion',async()=>{
  const {result,stats}=await alignPage('Chullin 106a')
  const parts=result.filter(r=>r[0]===2)
  assert.ok(parts.some(r=>r[6]===0))
  // The final ליחלק is a catchword. The next amud starts there.
  assert.equal(stats[2][3],347)
  const next=(await alignPage('Chullin 106b')).result.find(p=>p[0]===2)
  assert.equal(parts.at(-1)[8],next[7])
  assert.equal(next[6],-1)
  for(const [,,,length,,chunks,,from,to] of parts){
    if(from!==undefined)assert.equal(to-from,length)
    let pos=0
    for(const chunk of chunks){
      assert.equal(chunk[4],pos)
      pos=chunk[5]
    }
    assert.equal(pos,length)
  }
})

test('Nedarim 27b and 28a each print their own Tosafot once',async()=>{
  for(const [ref,count] of [['Nedarim 27b',315],['Nedarim 28a',291]]){
    const parts=(await alignPage(ref)).result.filter(p=>p[0]===2)
    assert.equal(parts.reduce((sum,p)=>sum+p[3],0),count,ref)
    assert.ok(parts.every(p=>!p[6]),ref)
    assert.equal(new Set(parts.map(p=>p[1]+','+p[2])).size,parts.length)
  }
})

test('reversing the scanned word widths removes optical confirmation',async()=>{
  const good=(await alignPage('Nedarim 17a')).stats[2]
  const bad=(await alignPage('Nedarim 17a',true)).stats[2]
  assert.ok(good[5]>=good[1]*.5&&good[2]<good[1]*.5)
  assert.equal(bad[5],bad[2])
})

test('the outer Tosafot margin on Nedarim 24b uses the measured lines',async()=>{
  const {stats,result}=await alignPage('Nedarim 24b')
  const [role,lines,hits,words]=stats.find(s=>s[0]===2)
  assert.equal(role,2)
  assert.equal(lines,29)
  assert.equal(words,116)
  assert.ok(hits>=lines)
  const chunks=result.filter(p=>p[0]===2).flatMap(p=>p[5])
  assert.ok(chunks.every(([left,y,width])=>left+width<105&&y>294&&y<517))
  assert.ok(result.filter(p=>p[0]===3).every(p=>p[5].every(c=>c[1]<610)))
})

test('short Tosafot remain attached to the correct baselines',async()=>{
  for(const [name,words,hits] of [['Taanit 25a',21,6],['Bava Metzia 84b',13,3],['Yevamot 100b',44,10]]){
    const {stats}=await alignPage(name)
    const side=stats.find(s=>s[0]===2)
    assert.ok(side[2]>=hits,name)
    assert.ok(side[3]>=words,name)
  }
})

test('a commentary printed on a different leaf retains its original source reference',async()=>{
  const read=name=>JSON.parse(readFileSync('public/texts/'+name.replaceAll(' ','_')+'.json','utf8'))
  const tokenize=s=>s.replace(/<[^>]*>/g,'').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
  for(const [source,target] of Object.entries(VilnaLayout.destinations)){
    const data=await VilnaLayout.prepare(read(target),read)
    const items=data.printedTosafot
    const pos=items.findIndex(c=>c.ref.startsWith('Tosafot on '+source+':'))
    assert.ok(pos>=0,source)
    const columns=VilnaLayout.sections(data,tokenize)
    const {result}=await VilnaLayout.align(readLayout(target),columns,async delta=>{
      const name=delta<0?data.prev:data.next
      return VilnaLayout.sections(await VilnaLayout.prepare(read(name),read),tokenize)
    })
    assert.ok(result.some(p=>p[0]===2&&p[1]===pos&&!p[6]),target)
    assert.equal(items[pos].he,read(source).commentary.find(c=>c.ref===items[pos].ref).he)
  }
})

test('the two truncated columns use all the scanned baselines',async()=>{
  for(const [ref,k,n,total] of [['Sanhedrin 113a',0,59,509],['Niddah 44a',1,49,314]]){
    const {stats}=await alignPage(ref)
    const [,lines,hits,words]=stats.find(row=>row[0]===k)
    assert.equal(lines,n,ref)
    assert.equal(words,total,ref)
    assert.ok(hits>=lines,ref)
  }
})

test('Pesachim places Rashi and Rashbam independently in the same margin',async()=>{
  const {result}=await alignPage('Pesachim 111b')
  const segments=k=>result.filter(p=>p[0]===k&&!p[6])
  assert.equal(segments(4).length,37)
  assert.ok(segments(1).length)
  assert.ok(segments(4).every(p=>p[5].every(([x,y])=>y<86||x<230&&y<429)))
  const {stats}=await alignPage('Pesachim 76b')
  assert.equal(stats.find(s=>s[0]===1)[3],517)
})

test('Niddah 43a follows Rashi from the inner column into the footer',async()=>{
  const {result,stats}=await alignPage('Niddah 43a')
  assert.equal(stats.find(s=>s[0]===1)[3],548)
  const chunks=result.filter(p=>p[0]===1).flatMap(p=>p[5])
  assert.ok(chunks.some(([x,y])=>x>410&&y<650))
  assert.ok(chunks.some(([x,y])=>x<150&&y>655))
})

test('Tosafot on Niddah 44a ends exactly where the 44b continuation starts',async()=>{
  const a=await alignPage('Niddah 44a'),b=await alignPage('Niddah 44b')
  const end=a.result.find(r=>r[0]===2&&r[1]===17&&!r[6])
  const start=b.result.find(r=>r[0]===2&&r[1]===17&&r[6]===-1)
  assert.equal(end[8],136)
  assert.equal(end[8],start[7])
  assert.equal(end[3]+start[3],243)
  assert.equal(a.stats[0][1],43)
})

test('scan recovery keeps inset Tosafot and both Bava Batra commentators',async()=>{
  for(const [ref,i] of [['Taanit 21a',4],['Chullin 138a',7],['Nedarim 63b',0]]){
    const {result}=await alignPage(ref)
    assert.ok(result.some(p=>p[0]===2&&p[1]===i&&!p[6]&&p[5].length),ref)
  }
  const {result}=await alignPage('Bava Batra 29a')
  assert.equal(result.filter(p=>p[0]===4&&!p[6]).length,5)
  assert.ok(result.some(p=>p[0]===1&&!p[6]))
})

test('individual Tosafot transfers retain the original text and reference',async()=>{
  const read=name=>JSON.parse(readFileSync('public/texts/'+name.replaceAll(' ','_')+'.json','utf8'))
  const prepare=name=>VilnaLayout.prepare(read(name),read)
  const tokenize=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
  for(const [id,target] of Object.entries(VilnaLayout.printedOn)){
    const source=id.split(' on ')[1].split(':')[0]
    const data=await prepare(target)
    const pos=data.printedTosafot.findIndex(c=>c.ref===id)
    assert.ok(pos>=0,id)
    assert.equal(data.printedTosafot[pos].he,read(source).commentary.find(c=>c.ref===id).he)
    assert.ok(!(await prepare(source)).printedTosafot.some(c=>c.ref===id))
    const {result}=await VilnaLayout.align(readLayout(target),VilnaLayout.sections(data,tokenize),async delta=>{
      const name=delta<0?data.prev:data.next
      return name?VilnaLayout.sections(await prepare(name),tokenize):[]
    })
    assert.ok(result.some(p=>p[0]===2&&p[1]===pos&&!p[6]&&p[5].length),id)
  }
})

test('all 612 scan matches cover their full source word range',async()=>{
  const read=name=>JSON.parse(readFileSync('public/texts/'+name.replaceAll(' ','_')+'.json','utf8'))
  const tokenize=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
  const sections=d=>VilnaLayout.sections(d,tokenize)
  const records=readFileSync('comparison/results/scan-612.csv','utf8').trim().split(/\r?\n/).slice(1)
  const pages=new Map()
  for(const row of records){
    const [id,,,page]=row.split(',')
    if(!pages.has(page))pages.set(page,[])
    pages.get(page).push(id)
  }
  assert.equal(new Set(records.map(row=>row.split(',')[0])).size,612)
  for(const [page,ids] of pages){
    const d=await VilnaLayout.prepare(read(page),read)
    const columns=sections(d)
    const {result}=await VilnaLayout.align(readLayout(page),columns,async delta=>{
      const name=delta<0?d.prev:d.next
      return name?sections(await VilnaLayout.prepare(read(name),read)):[]
    })
    for(const id of ids){
      const [author,source]=id.split(' on ')
      const [ref,segment,comment]=source.split(':')
      const k=author==='Tosafot'?2:author==='Ran'?3:author===VilnaLayout.innerAuthor(page)?1:4
      const shifted=k===2?d.printedTosafot:k===3?d.printedRan:null
      const i=shifted?shifted.findIndex(c=>c.ref===id):Number(segment)-1
      const j=shifted?0:Number(comment)-1
      const local=result.find(p=>p[0]===k&&p[1]===i&&p[2]===j&&!p[6])
      assert.ok(local?.[5].length,id)
      const words=tokenize(read(ref).commentary.find(c=>c.ref===id).he).length
      assert.equal(local[7]??0,0,id)
      if(local[3]===words)continue
      const next=await alignPage(d.next)
      const rest=next.result.find(p=>p[0]===k&&p[1]===i&&p[2]===j&&p[6]===-1)
      assert.equal(rest?.[7],local[3],id)
      assert.equal(rest[8],words,id)
      assert.equal(local[3]+rest[3],words,id)
    }
  }
})

test('Berakhot split scan lines rejoin their actual Hebrew column',async()=>{
  for(const [ref,k,top,bottom,left,right] of [
    ['Berakhot 4a',0,330,365,120,408],
    ['Berakhot 58b',1,59,92,97,507]
  ]){
    const {result}=await alignPage(ref)
    const lines=new Map()
    for(const [role,,,,,chunks] of result)for(const [x,y,width,,,,,line] of chunks){
      if(y<top||y>bottom)continue
      assert.notEqual(role,2,ref)
      if(role!==k)continue
      const extents=lines.get(line)||[Infinity,0]
      lines.set(line,[Math.min(extents[0],x),Math.max(extents[1],x+width)])
    }
    assert.equal(lines.size,4,ref)
    for(const [l,r] of lines.values())assert.ok(l<=left&&r>=right,ref)
  }
})

test('restored Tosafot columns continue the preceding source without losing or repeating words',async()=>{
  for(const [before,after] of [['Yoma 54a','Yoma 54b'],['Makkot 17b','Makkot 18a'],['Zevachim 74b','Zevachim 75a']]){
    const prev=(await alignPage(before)).result.filter(p=>p[0]===2).at(-1)
    const {result,stats}=await alignPage(after)
    const first=result.find(p=>p[0]===2)
    assert.equal(first[6],-1,after)
    assert.deepEqual(first.slice(1,3),prev.slice(1,3),after)
    assert.equal(first[7],prev[8],after)
    assert.ok(stats.find(s=>s[0]===2)[1]>=60,after)
  }
})

test('a column can consist entirely of a continuation even without a local commentary',async()=>{
  const prev=(await alignPage('Yoma 82a')).result.filter(p=>p[0]===2).at(-1)
  const {result,stats}=await alignPage('Yoma 82b')
  const parts=result.filter(p=>p[0]===2)
  assert.equal(parts.length,1)
  assert.equal(parts[0][6],-1)
  assert.deepEqual(parts[0].slice(1,3),prev.slice(1,3))
  assert.equal(parts[0][7],prev[8])
  assert.equal(parts[0][8],1369)
  assert.equal(stats.find(s=>s[0]===2)[1],66)
})

test('Gittin 87b places a transferred Tosafot between local passages',async()=>{
  const parts=(await alignPage('Gittin 87b')).result.filter(p=>p[0]===2)
  assert.deepEqual(parts.map(p=>[p[6]||0,p[1]]),[[0,0],[0,1],[0,3],[-1,17],[0,8],[0,11],[0,12]])
  assert.equal(parts[3][3],246)
})

test('Sanhedrin 73b finishes the first Tosafot indexed on 74a',async()=>{
  const prev=(await alignPage('Sanhedrin 73b')).result.filter(p=>p[0]===2).at(-1)
  assert.deepEqual(prev.slice(6),[1,0,220])
  const first=(await alignPage('Sanhedrin 74a')).result.find(p=>p[0]===2)
  assert.equal(first[1],7)
})

test('the interleaved Makkot comments appear once and keep their references',async()=>{
  const printed=async ref=>(await alignPage(ref)).result.filter(p=>p[0]===2).map(p=>[p[6]||0,p[1]])
  assert.deepEqual(await printed('Makkot 21a'),[[0,2],[0,13]])
  assert.deepEqual(await printed('Makkot 21b'),[[0,2],[-1,3],[-1,5],[0,3]])
})

test('manuscript Rashi has separate placed lines and original Sefaria IDs',async()=>{
  const pages=JSON.parse(readFileSync('scripts/manuscript-pages.json'))
  const expected=new Map(),ranges=new Map()
  for(const page of pages){
    const data=JSON.parse(readFileSync('public/texts/'+page.replaceAll(' ','_')+'.json'))
    for(const {ref,he} of data.commentary){
      if(ref.startsWith('Ktav Yad Rashi on '))expected.set(ref,
        he.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD'))).length)
    }
    const printed=(await alignPage(page)).result.filter(p=>p[0]===4)
    assert.ok(printed.length,page)
    for(const [,i,j,n,,,delta,lo=0] of printed){
      const source=delta<0?data.prev:delta>0?data.next:page
      const id='Ktav Yad Rashi on '+source+':'+(i+1)+':'+(j+1)
      if(!ranges.has(id))ranges.set(id,[])
      ranges.get(id).push([lo,lo+n])
    }
  }
  assert.equal(ranges.size,expected.size)
  for(const [id,n] of expected){
    let end=0
    for(const [a,b] of (ranges.get(id)||[]).sort((a,b)=>a[0]-b[0])){
      assert.equal(a,end,id)
      end=b
    }
    assert.equal(end,n,id)
  }
})

test('Rabbeinu Gershom completes the inner commentary on Makkot 24a',async()=>{
  const {result}=await alignPage('Makkot 24a')
  const refs=result.filter(p=>p[0]===4).map(([,i,j,,,,delta])=>
    'Rabbeinu Gershom on Makkot 24'+(delta?'b':'a')+':'+(i+1)+':'+(j+1))
  assert.deepEqual(refs,['a','b'].flatMap(side=>
    JSON.parse(readFileSync('public/texts/Makkot_24'+side+'.json')).commentary
      .filter(c=>c.ref.startsWith('Rabbeinu Gershom on ')).map(c=>c.ref)))
  assert.ok(!(await alignPage('Makkot 24b')).result.some(p=>p[0]===4))
})

test('Menachot 13a prints the Rashbam supplement between the two Rashi blocks',async()=>{
  const {printedRashbam}=JSON.parse(readFileSync('public/texts/Menachot_13a.json'))
  assert.equal(new Set(printedRashbam.map(c=>c.ref)).size,21)
  assert.ok(printedRashbam.every(c=>/^Rashbam on Menachot 12[ab]:/.test(c.ref)))
  const {result}=await alignPage('Menachot 13a')
  const parts=result.filter(p=>p[0]===4)
  assert.equal(parts.length,printedRashbam.length)
  const rows=k=>result.filter(p=>p[0]===k).flatMap(p=>p[5].map(row=>row[1]))
  assert.ok(Math.min(...rows(1))<Math.min(...rows(4)))
  assert.ok(Math.max(...rows(1))>Math.max(...rows(4)))
})

test('Chullin 131b matches both transcribed Tosafot line by line',async()=>{
  const {result}=await alignPage('Chullin 131b')
  const printed=result.filter(p=>p[0]===2)
  assert.deepEqual(printed.map(p=>p[1]),[7,11])
  assert.deepEqual(printed.flatMap(p=>p[5].map(c=>c[5]-c[4])),
    [12,9,10,11,6,6,5,5,3,6,5,6,6,8,6,6])
  const data=JSON.parse(readFileSync('public/texts/Chullin_131b.json'))
  assert.deepEqual(data.commentary.filter(c=>c.source==='Vilna scan'),
    JSON.parse(readFileSync('scripts/vilna-transcriptions.json'))[data.ref])
})

test('Nazir 31a through 32b Tosafot appear exactly once across the Vilna leaves',async()=>{
  const read=r=>JSON.parse(readFileSync('public/texts/'+r.replaceAll(' ','_')+'.json'))
  const length=he=>he.replace(/<[^>]+>/g,'').split(/\s+/).filter(w=>/[א-ת]/.test(w)).length
  const ranges=new Map()
  for(const side of ['31a','31b','32a','32b','33a','33b','34a']){
    const name='Nazir '+side
    const d=await VilnaLayout.prepare(read(name),read)
    for(const [k,i,j,n,,,delta,lo=0] of (await alignPage(name)).result){
      if(k!==2)continue
      const source=delta?read(delta<0?d.prev:d.next):d
      const c=(source.printedTosafot||source.overflow)?.[i]||
        source.commentary.find(c=>c.ref==='Tosafot on '+source.ref+':'+(i+1)+':'+(j+1))
      const start=lo+(c.skip||0)
      if(!ranges.has(c.ref))ranges.set(c.ref,[])
      ranges.get(c.ref).push([start,start+n])
    }
  }
  for(const side of ['31a','31b','32a','32b']){
    for(const {he,ref} of read('Nazir '+side).commentary){
      if(!ref.startsWith('Tosafot on '))continue
      let end=0
      for(const [a,b] of (ranges.get(ref)||[]).sort((a,b)=>a[0]-b[0])){
        assert.equal(a,end,ref)
        end=b
      }
      assert.equal(end,length(he),ref)
    }
  }
})

test('the left column on Yevamot 68a and Zevachim 94a continues the preceding Tosafot',async()=>{
  for(const [prev,ref,cut,total] of [
    ['Yevamot 67b','Yevamot 68a',105,419],
    ['Zevachim 93b','Zevachim 94a',72,440]
  ]){
    const last=(await alignPage(prev)).result.filter(p=>p[0]===2).at(-1)
    const {result}=await alignPage(ref)
    const first=result.find(p=>p[0]===2)
    assert.deepEqual(first.slice(1,4),[last[1],last[2],total-cut],ref)
    assert.equal(last[8],cut,prev)
    assert.equal(first[6],-1,ref)
    assert.equal(first[7],cut,ref)
    assert.ok(first[5].some(([x,y])=>x<200&&y>150),ref)
    assert.ok(result.filter(p=>p[0]===1).every(p=>p[5].every(([x])=>x>300)),ref)
  }
})

test('Kiddushin 19b ends Rashi before Tosafot spans both margins',async()=>{
  const ref='Kiddushin 19b'
  const {result}=await alignPage(ref)
  const cues=VilnaLayout.catchwords(readLayout(ref),result)
  const parts=k=>result.filter(p=>p[0]===k)
  const chunks=k=>parts(k).flatMap(p=>p[5])
  assert.deepEqual([1,2].map(k=>parts(k).reduce((n,p)=>n+p[3],0)),[402,457])
  assert.ok(chunks(1).every(c=>c[1]<cues[1][1]))
  const footer=chunks(2).filter(c=>c[1]>cues[1][1]+5)
  assert.deepEqual([...new Set(footer.map(c=>Math.round(c[1])))],[704,714])
  assert.ok(footer.every(c=>c[1]<cues[2][1]))
  assert.ok(footer.some(([x,,w])=>x<115&&x+w>500))
  assert.equal(parts(2).at(-1)[5][0][4],0)
  assert.equal(Math.round(parts(2).at(-1)[5][0][1]),714)
})

test('the next Mishnah starts below the Hadran across the catalog',async()=>{
  let checked=0
  for(const file of readdirSync('public/texts')){
    const {ref,he}=JSON.parse(readFileSync('public/texts/'+file))
    const headings=he.flatMap((s,i)=>i+1<he.length&&/^הדרן עלי?ך /.test(
      s.replace(/<[^>]*>/g,'').replace(/[^א-ת ]/g,'').trim())?[i]:[])
    if(!headings.length)continue
    const main=(await alignPage(ref)).result.filter(p=>p[0]===0)
    for(const i of headings){
      const line=main.find(p=>p[1]===i)[5]
      const next=main.find(p=>p[1]>i)
      assert.equal(line.length,1,ref)
      assert.ok(next[5][0][1]>line[0][1],ref)
      assert.ok(main.every(p=>p[1]===i||p[5].every(c=>c[1]!==line[0][1])),ref)
      checked++
    }
  }
  assert.ok(checked>=215)
})

test('Kiddushin 19a restores the top left and keeps duplicate glosses off the page',async()=>{
  const ref='Kiddushin 19a'
  const {result}=await alignPage(ref)
  const parts=k=>result.filter(p=>p[0]===k)
  const tosafot=parts(2),rashi=parts(1)
  assert.deepEqual(tosafot.map(p=>[p[1],p[2]]),[[1,0],[3,0],[5,0],[6,1],[12,0],[14,0]])
  assert.equal(tosafot.reduce((n,p)=>n+p[3],0),692)
  assert.deepEqual(tosafot[0][5].slice(0,4).map(c=>Math.round(c[1])),[52,62,73,83])
  assert.equal(tosafot[0][5][0][5],10)
  const prev=(await alignPage('Kiddushin 18b')).result.filter(p=>p[0]===1).at(-1)
  assert.equal(prev[8],2)
  assert.equal(rashi[0][7],prev[8])
  const cues=VilnaLayout.catchwords(readLayout(ref),result)
  for(const k of [0,1,2])assert.ok(parts(k).every(p=>p[5].every(c=>c[1]<cues[k][1])),ref)
  assert.ok(tosafot.at(-1)[5].at(-1)[2]>400)
})

test('scan corrections retain the boundaries of split commentaries',async()=>{
  for(const [ref,k,expected] of [
    ['Berakhot 8b',2,[[29,0,51,-1,13,64]]],
    ['Megillah 17a',2,[[8,0,4],[0,0,39,1,0,39]]],
    ['Megillah 17b',2,[[3,0,54]]],
    ['Nedarim 6a',2,[[3,1,34,-1,381,415],[4,0,15,-1,0,15],[7,0,102,-1,0,102]]],
    ['Zevachim 41a',1,[[0,0,89],[10,1,21,-1,0,21]]],
  ]){
    const parts=(await alignPage(ref)).result.filter(p=>p[0]===k)
    assert.deepEqual(parts.slice(0,expected.length).map(([,i,j,n,,, ...span])=>[i,j,n,...span]),expected,ref)
  }
})

test('supplemental passages have a source and no competing placement on the sheet',async()=>{
  for(const ref of ['Arakhin 13b','Gittin 67b','Bava Metzia 85b']){
    const {commentary}=JSON.parse(readFileSync('public/texts/'+ref.replaceAll(' ','_')+'.json'))
    const {result}=await alignPage(ref)
    const k=ref.startsWith('Nedarim')?3:2
    for(const id of readLayout(ref).flow[k].supplements){
      const [,i,j]=id.split(':')
      assert.ok(commentary.find(c=>c.ref===id)?.he,id)
      assert.ok(!result.some(p=>p[0]===k&&p[1]===i-1&&p[2]===j-1&&!p[6]),id)
    }
  }
})

test('Arakhin 33a starts with four full-width Rashi lines above Tosafot',async()=>{
  const {result}=await alignPage('Arakhin 33a')
  const rows=k=>result.filter(p=>p[0]===k).flatMap(p=>p[5])
  const rashi=rows(1).filter(c=>c[1]<100)
  assert.equal(new Set(rashi.map(c=>c[1])).size,4)
  for(const y of new Set(rashi.map(c=>c[1]))){
    const line=rashi.filter(c=>c[1]===y)
    assert.ok(Math.min(...line.map(c=>c[0]))<115)
    assert.ok(Math.max(...line.map(c=>c[0]+c[2]))>520)
  }
  assert.ok(rows(2).every(([,y])=>y>105&&y<230))
  assert.ok(rows(0).some(([x,y])=>x<115&&Math.abs(y-254)<3))
  assert.deepEqual([0,1,2].map(k=>rows(k).reduce((n,c)=>n+c[5]-c[4],0)),[464,592,73])
})

test('scan-verified openings keep the correct commentary across the page',async()=>{
  for(const [ref,k] of [['Arakhin 8b',1],['Bava Batra 11a',1],['Avodah Zarah 21b',2],
    ['Nedarim 78b',3],['Pesachim 117a',4],['Shabbat 32a',1]]){
    const {result}=await alignPage(ref)
    const [through,...boxes]=readLayout(ref).flow[k].opening
    assert.equal(boxes.length,4)
    const lines=result.flatMap(p=>p[5].map(c=>[p[0],...c])).filter(c=>c[2]<=through)
    assert.ok(lines.every(c=>c[0]===k),ref)
    for(const [left,right,y] of boxes){
      const row=lines.filter(c=>Math.abs(c[2]-y)<1)
      assert.ok(Math.abs(Math.min(...row.map(c=>c[1]))-left)<.01,ref)
      assert.ok(Math.abs(Math.max(...row.map(c=>c[1]+c[3]))-right)<.01,ref)
    }
  }
})

test('genuine two-column openings and Tosafot continuations stay distinct',async()=>{
  for(const ref of ['Ketubot 20b','Yevamot 40a','Niddah 2b']){
    const {result}=await alignPage(ref)
    for(const k of [1,2]){
      const top=result.filter(p=>p[0]===k).flatMap(p=>p[5]).filter(c=>c[1]<85)
      assert.ok(top.length&&top.every(c=>c[2]<225),ref)
    }
  }
  for(const [ref,count] of [['Bava Batra 78b',32],['Eruvin 87a',17],['Shabbat 133b',35]]){
    const {result}=await alignPage(ref)
    assert.equal(result.filter(p=>p[0]===2).reduce((sum,p)=>sum+p[3],0),count,ref)
  }
})

test('restored scan blocks keep the full passage and the wider baselines',async()=>{
  for(const [ref,k,count,words,top,bottom] of [
    ['Pesachim 79b',0,54,494,104,743],
    ['Niddah 63b',1,66,411,59,726],
    ['Niddah 24b',1,46,345,43,504],
    ['Niddah 25a',1,61,364,47,662],
    ['Keritot 11a',2,16,163,59,613]
  ]){
    const {result}=await alignPage(ref)
    const parts=result.filter(p=>p[0]===k)
    const lines=new Map()
    for(const [,y,width] of parts.flatMap(p=>p[5]))lines.set(y,(lines.get(y)||0)+width)
    assert.equal(lines.size,count,ref)
    assert.equal(parts.reduce((n,p)=>n+p[3],0),words,ref)
    assert.ok(Math.min(...lines.keys())<top&&Math.max(...lines.keys())>bottom,ref)
    if(ref==='Pesachim 79b')assert.equal([...lines].filter(([y,w])=>y>700&&w>400).length,4)
    if(ref==='Niddah 24b')assert.equal([...lines].filter(([y,w])=>y<80&&w>400).length,4)
  }
})

test('Nedarim 3b begins Tosafot at the outer margin without borrowing from 4a',async()=>{
  for(const [ref,count] of [['Nedarim 3a',242],['Nedarim 3b',234]]){
    const parts=(await alignPage(ref)).result.filter(p=>p[0]===2)
    assert.equal(parts.reduce((n,p)=>n+p[3],0),count)
    assert.ok(parts.every(p=>!p[6]))
    if(ref==='Nedarim 3b'){
      const outer=parts.flatMap(p=>p[5]).filter(([x,y])=>x>=526&&y<575)
      assert.equal(new Set(outer.map(c=>c[1])).size,20)
      assert.ok(parts.flatMap(p=>p[5]).every(([x,y])=>y<575||x>=317))
    }
  }
})

test('Niddah Tosafot retain their source IDs at the scan location only',async()=>{
  const read=ref=>JSON.parse(readFileSync('public/texts/'+ref.replace(' ','_')+'.json','utf8'))
  for(const [from,to,suffix] of [['Niddah 24b','Niddah 25b','14:1'],['Niddah 59b','Niddah 60a','15:1']]){
    const ref='Tosafot on '+from+':'+suffix
    const before=await VilnaLayout.prepare(read(from),read)
    const after=await VilnaLayout.prepare(read(to),read)
    assert.ok(!before.printedTosafot.some(c=>c.ref===ref))
    assert.equal(after.printedTosafot.filter(c=>c.ref===ref).length,1)
    const parts=(await alignPage(to)).result.filter(p=>p[0]===2)
    assert.equal(parts.filter(p=>after.printedTosafot[p[1]].ref===ref).length,1)
  }
})

test('Makkot 9b prints the missing Tosafot between the two indexed glosses',async()=>{
  const d=JSON.parse(readFileSync('public/texts/Makkot_9b.json'))
  const additions=JSON.parse(readFileSync('scripts/vilna-transcriptions.json'))[d.ref]
  assert.deepEqual(d.commentary.filter(c=>c.source==='Vilna scan'),additions)
  assert.match(additions[0].he,/נשמט אנשמט.*בסכנת מות:/)
  const {result}=await alignPage(d.ref)
  assert.deepEqual(result.filter(r=>r[0]===2).map(r=>[r[1]+1,r[3],r[6]||0]),
    [[8,25,0],[12,65,0],[18,73,0],[19,22,0]])
})

test('Nazir and Nedarim restore the misplaced comments in print order',async()=>{
  const read=ref=>JSON.parse(readFileSync('public/texts/'+ref.replaceAll(' ','_')+'.json'))
  for(const [target,origin,k,expected] of [
    ['Nazir 13b','Nazir 15a',2,[202,293]],
    ['Nazir 20b','Nazir 23a',2,[38,70]],
    ['Nedarim 18b','Nedarim 20a',3,[60,11,42,68,13,30,53]],
    ['Shabbat 139b','Shabbat 140b',2,[103]]
  ]){
    const d=await VilnaLayout.prepare(read(target),read)
    const parts=k===2?d.printedTosafot:d.printedRan
    const {result}=await alignPage(target)
    const matches=result.filter(r=>r[0]===k&&!r[6]&&parts[r[1]].ref.includes(' on '+origin+':'))
    assert.deepEqual(matches.map(r=>r[3]),expected,target)
    assert.ok(!readLayout(origin).flow?.[k]?.supplements)
  }
  const {result}=await alignPage('Nazir 13a')
  assert.deepEqual(result.filter(r=>r[0]===2&&r[6]===1).map(r=>r[3]),[24,44,149])
})

test('corrected boundaries do not print the same source words twice',async()=>{
  const read=ref=>JSON.parse(readFileSync('public/texts/'+ref.replaceAll(' ','_')+'.json'))
  const spans=async(ref,k)=>{
    const {result}=await alignPage(ref)
    const page=read(ref),parts=[]
    const sources=new Map()
    for(const [column,i,j,n,,,delta,lo=0] of result){
      if(column!==k)continue
      const name=delta<0?page.prev:delta>0?page.next:ref
      if(!sources.has(name))sources.set(name,await VilnaLayout.prepare(read(name),read))
      const source=sources.get(name)
      const printed=k===2?source.printedTosafot:k===3?source.printedRan:null
      const id=printed?.[i]?.ref??[name,i,j].join(':')
      const start=(printed?.[i]?.skip||0)+lo
      parts.push({id,start,end:start+n})
    }
    assert.ok(parts.length,ref)
    return parts
  }
  for(const [k,refs] of [
    [1,['Arakhin 20a','Eruvin 57b','Kiddushin 67a','Nedarim 63a','Tamid 30b','Yevamot 100b']],
    [2,['Bava Batra 34a','Beitzah 16a','Keritot 2a','Makkot 9a','Meilah 3a','Meilah 7b','Nazir 13a',
      'Niddah 19a','Niddah 57b','Shabbat 154a','Yevamot 101a','Yevamot 117b','Yoma 11b',
      ...'7a 7b 10b 11a 12a 34a 43b 47b 57b 59b 60a 63b 66a 68b 69a 83b 86b'.split(' ').map(s=>'Nedarim '+s)]],
    [3,['Nedarim 18b']]
  ]){
    for(const ref of refs){
      const left=await spans(ref,k),right=await spans(read(ref).next,k)
      for(const a of left)for(const b of right){
        if(a.id===b.id)assert.equal(a.end,b.start,ref+' '+a.id)
      }
    }
  }
})

test('scan footer corrections restore full lines and preserve the selected passages',async()=>{
  for(const [ref,k,expected] of [
    ['Berakhot 5a',0,[627,638]],
    ['Yoma 41a',1,[599,609]],
    ['Shabbat 24a',2,[680]],
    ['Eruvin 33a',1,[728]]
  ]){
    const {result}=await alignPage(ref)
    const chunks=result.filter(r=>r[0]===k).flatMap(r=>r[5])
    for(const y of expected){
      const width=chunks.filter(c=>Math.round(c[1])===y).reduce((n,c)=>n+c[2],0)
      assert.ok(width>400,ref+' at '+y)
    }
    const original=await alignPage(ref,false,true)
    const ranges=parts=>parts.map(([k,i,j,n,,chunks,...extra])=>
      [k,i,j,n,chunks[0][4],chunks.at(-1)[5],...extra])
    assert.deepEqual(ranges(result),ranges(original.result),ref)
  }
})

test('footnote headings cannot take the last words of either commentary',async()=>{
  const {result}=await alignPage('Yoma 77b')
  for(const [k,y] of [[1,637],[2,218]]){
    const last=Math.max(...result.filter(r=>r[0]===k).flatMap(r=>r[5].map(c=>c[1])))
    assert.ok(Math.abs(last-y)<1)
  }
})

test('offline diagrams have matching geometry and local PNG files',()=>{
  const figures=JSON.parse(readFileSync('scripts/diagrams.json'))
  assert.ok(figures['Eruvin 55a'].length>=5)
  assert.ok(Object.keys(figures).length>=79)
  for(const [ref,boxes] of Object.entries(figures)){
    const page=readLayout(ref)
    assert.deepEqual(page.diagrams,boxes,ref)
    boxes.forEach(([x,y,w,h],i)=>{
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=page.width,ref)
      const png=readFileSync('public/diagrams/'+ref.replaceAll(' ','_')+'-'+i+'.png')
      assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a',ref)
    })
  }
})

test('Tosafot continues at the scanned Eruvin and Megillah page breaks',()=>{
  for(const [left,right,end,start] of [['Eruvin 55a','Eruvin 55b',277,-33],['Megillah 30b','Megillah 31a',53,0]]){
    assert.equal(readLayout(left).flow[2].range[1],end)
    assert.equal(readLayout(right).flow[2].range[0],start)
  }
  assert.deepEqual(readLayout('Berakhot 54a').flow[2].supplements,['Tosafot on Berakhot 54a:9:1'])
})

test('scan corrections keep the selected word ranges across the reviewed pages',async()=>{
  const pages=new Set(Object.keys(JSON.parse(readFileSync('scripts/diagrams.json'))))
  for(const ref of ["Berakhot 57a","Rosh Hashanah 17b","Rosh Hashanah 31a","Yoma 17a","Yoma 35a","Megillah 11a","Nedarim 18b","Nedarim 59a","Nedarim 64a","Sotah 43a","Gittin 2b","Bava Kamma 31a","Bava Kamma 119b","Shevuot 38b","Avodah Zarah 70a","Horayot 6a","Zevachim 87b","Menachot 14a","Temurah 8a","Temurah 15b","Keritot 7b","Niddah 30a","Niddah 30b","Niddah 45a","Niddah 63a","Niddah 70b"])pages.add(ref)
  const ranges=({result})=>result.map(([k,i,j,n,,chunks,...extra])=>
    [k,i,j,n,chunks[0][4],chunks.at(-1)[5],...extra])
  for(const ref of pages){
    assert.deepEqual(ranges(await alignPage(ref)),ranges(await alignPage(ref,false,true)),ref)
  }
})

test('reviewed line balancing preserves commentary ranges and word order',async()=>{
  const columns=JSON.parse(readFileSync('scripts/line-balance.json','utf8'))
  for(const [ref,keys] of Object.entries(columns)){
    assert.deepEqual(readLayout(ref).balance,keys,ref)
    const {result}=await alignPage(ref)
    for(const k of keys){
      const parts=result.filter(r=>r[0]===k)
      assert.ok(parts.length,ref)
      for(const part of parts){
        const chunks=part[5]
        let start=0
        for(const chunk of chunks){
          assert.equal(chunk[4],start,ref)
          assert.ok(chunk[5]>start,ref)
          start=chunk[5]
        }
        assert.equal(start,part[3],ref)
      }
    }
  }
})

test('chapter titles and the next Rashi opening stay on separate lines',async()=>{
  for(const [ref,k,section] of [['Megillah 17a',1,7],['Sanhedrin 39b',0,21]]){
    const parts=(await alignPage(ref)).result.filter(r=>r[0]===k)
    const title=parts.find(r=>r[1]===section)
    assert.equal(title[5].length,1,ref)
    const y=title[5][0][1]
    for(const part of parts){
      if(part===title)continue
      for(const chunk of part[5])assert.ok(part[1]<section?chunk[1]<y:chunk[1]>y,ref)
    }
  }
  const last=(await alignPage('Shabbat 143a')).result.filter(r=>r[0]===1).at(-1)
  const first=(await alignPage('Shabbat 143b')).result.find(r=>r[0]===1)
  assert.equal(last[6]??0,0)
  assert.equal(first[5][0][4],0)
})

test('Rosh Hashanah 22a keeps the Hadran within its printed heading box',async()=>{
  const {result}=await alignPage('Rosh Hashanah 22a')
  const heading=result.find(r=>r[0]===0&&r[1]===11)
  assert.equal(heading[5].length,1)
  const [left,y,width]=heading[5][0]
  assert.ok(Math.abs(y-562.17)<1)
  assert.ok(Math.abs(left-241)<1&&Math.abs(left+width-393)<1)
})

test('printed commentary closings stay distinct from indexed passages',async()=>{
  for(const [ref,k,expected] of [
    ['Shabbat 143a',1,'הדרן עלך נוטל'],
    ['Moed Katan 29a',1,'הדרן עלך ואלו מגלחין וסליקא לה מסכת מועד קטן'],
    ['Nedarim 53b',1,'הדרן עלך הנודר מן המבושל'],
    ['Nedarim 53b',2,'הדרן עלך הנודר מן המבושל']
  ]){
    const rows=readLayout(ref).flow[k].closing
    assert.equal(rows.map(row=>row[3]).join(' '),expected)
    const {result}=await alignPage(ref)
    const chunks=result.filter(part=>part[0]===k).flatMap(part=>part[5])
    assert.ok(chunks.length&&chunks.every(chunk=>chunk[1]<rows[0][1]),ref)
  }
})

test('chapter openings omit the editorial label without shifting the source offsets',async()=>{
  const read=ref=>JSON.parse(readFileSync('public/texts/'+ref.replaceAll(' ','_')+'.json','utf8'))
  assert.deepEqual(await VilnaLayout.chapterOpenings(read('Berakhot 2a'),read),[])
  assert.ok((await VilnaLayout.chapterOpenings(read('Pesachim 58a'),read)).includes(0))
  const within=await VilnaLayout.chapterOpenings(read('Arakhin 13b'),read)
  assert.ok(within.includes(16))
  assert.ok(!within.includes(5))
  for(const ref of ['Shabbat 2a','Pesachim 2a','Sanhedrin 2a','Avodah Zarah 2a','Chullin 2a','Tamid 25b']){
    const {result}=await alignPage(ref)
    assert.ok((await VilnaLayout.chapterOpenings(read(ref),read)).includes(0),ref)
    const [first,second]=result.find(r=>r[0]===0)[5]
    assert.ok(first[8]>0,ref)
    assert.deepEqual([first[4],first[5],second[4]],[0,2,2],ref)
  }
})

test('Tosafot on Bava Batra 162b continues at the top of 163a without overlap',async()=>{
  const left=(await alignPage('Bava Batra 162b')).result.filter(r=>r[0]===2)
  const right=(await alignPage('Bava Batra 163a')).result.filter(r=>r[0]===2)
  assert.deepEqual(left.at(-1).slice(6),[0,0,182])
  assert.deepEqual(right[0].slice(6),[-1,182,463])
  assert.equal(right[0][5][0][7],0)
  assert.equal(left.at(-1)[3]+right[0][3],463)
})

test('corrected commentary columns do not jump into the footer and back',async()=>{
  for(const [ref,k] of [['Nedarim 81a',1],['Bava Metzia 55b',2],['Zevachim 76a',2],['Shabbat 109b',1]]){
    const {result}=await alignPage(ref)
    const chunks=result.filter(r=>r[0]===k).flatMap(r=>r[5])
    assert.ok(chunks.length>20)
    for(let i=1;i<chunks.length;i++)assert.ok(chunks[i][1]>=chunks[i-1][1],ref)
  }
})

test('Keritot lower Tosafot blocks start at the printed comment and preserve every selected word',async()=>{
  for(const [daf,i,j,count] of [
    ['9a',9,2,232],['10b',4,1,193],['11a',4,1,163],['12b',5,1,402],
    ['13a',4,1,436],['13b',5,1,358],['15a',4,1,188],['15b',3,2,304]
  ]){
    const ref='Keritot '+daf
    const parts=(await alignPage(ref)).result.filter(r=>r[0]===2)
    const lower=parts.find(r=>r[5][0][1]>510)
    assert.deepEqual(lower.slice(1,3),[i-1,j-1],ref)
    assert.ok(parts.every(r=>r[5].every(c=>(c[1]>510)===(r[5][0][1]>510))),ref)
    assert.equal(new Set(parts.map(r=>[r[6]||0,r[1],r[2]].join())).size,parts.length,ref)
    assert.equal(parts.reduce((n,r)=>n+r[5].reduce((a,c)=>a+c[5]-c[4],0),0),count,ref)
  }
})

test('Vilna closings follow the completed commentary in both versions of Rashi and in Tosafot',async()=>{
  for(const [ref,k,title] of [
    ['Menachot 94a',1,'הדרן עלך שתי מדות'],['Menachot 94a',4,'הדרן עלך שתי מדות'],
    ['Bava Metzia 119a',2,'הדרן עלך הבית והעלייה וסליקא לה מסכת בבא מציעא']
  ]){
    const {closing}=readLayout(ref).flow[k]
    assert.equal(closing.map(c=>c[3]).join(' '),title)
    const parts=(await alignPage(ref)).result.filter(r=>r[0]===k)
    const before=parts.filter(r=>r[5][0][1]<closing[0][1])
    assert.ok(before.length&&before.every(r=>r[5].at(-1)[1]<closing[0][1]),ref)
    if(k===1){
      assert.equal(before.at(-1)[1],8)
      assert.equal(parts[before.length][1],10)
      assert.ok(parts[before.length][5][0][1]>470)
    }
  }
})

test('Nedarim 55a distinguishes the narrow Tosafot column from Ran',async()=>{
  const ref='Nedarim 55a'
  const [left,y,right,title]=readLayout(ref).flow[2].heading[0]
  assert.equal(title,'תוספות')
  const {result}=await alignPage(ref)
  const first=k=>result.filter(row=>row[0]===k).flatMap(row=>row[5]).sort((a,b)=>a[1]-b[1])[0]
  assert.ok(first(2)[1]>y+8&&first(2)[0]<right)
  assert.ok(first(3)[0]>right&&first(3)[0]<first(1)[0])
  assert.ok(left<right)
})

test('Nedarim distinguishes printed Tosafot titles, editorial labels and scanned columns',()=>{
  let indexed=0,editorial=0,scanned=0
  for(let i=4;i<=183;i++){
    const ref='Nedarim '+Math.floor(i/2)+(i%2?'b':'a')
    const column=readLayout(ref).flow?.[2]
    if(['Nedarim 22a','Nedarim 23a','Nedarim 32a','Nedarim 40b'].includes(ref)){
      assert.ok(!column?.heading&&!column?.scanColumn,ref)
    }else if(column?.scanColumn){
      const [x,y,w,h]=column.scanColumn
      const file='public/margins/'+ref.replace(' ','_')
      const {scan}=JSON.parse(readFileSync(file+'.json'))
      assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=scan.width&&y+h<=scan.height,ref)
      assert.equal(readFileSync(file+'-tosafot.png').readUInt32BE(0),0x89504e47)
      scanned++
    }else{
      assert.equal(column?.heading?.[0][3],'תוספות',ref)
      if(column.editorialHeading)editorial++
      else indexed++
    }
  }
  assert.deepEqual([indexed,editorial,scanned],[133,28,15])
})

test('printed commentary headings survive geometry export and have a body',async()=>{
  const flow=JSON.parse(readFileSync('scripts/print-flow.json'))
  for(const [ref,columns] of Object.entries(flow)){
    for(const [k,column] of Object.entries(columns)){
      if(!column.heading&&!column.inlineTitle&&!column.scanColumn)continue
      assert.deepEqual(readLayout(ref).flow[k],column,ref)
    }
  }
  for(const [ref,k] of [['Pesachim 102b',1],['Horayot 4a',2],['Keritot 6a',2],['Nedarim 24b',2]]){
    const column=flow[ref][k]
    const {result}=await alignPage(ref)
    const chunks=result.filter(row=>row[0]===k).flatMap(row=>row[5])
    if(column.inlineTitle)assert.ok(chunks.some(c=>c[7]===column.inlineTitle[0]),ref)
    else assert.ok(Math.min(...chunks.map(c=>c[1]))>column.heading[0][1],ref)
  }
})

test('PDF chapter repairs match the packaged plans and preserve Gemara ranges',async()=>{
  const edits=JSON.parse(readFileSync('scripts/chapter-rows.json','utf8'))
  const previous=globalThis.printPlans
  try{
    const scope={}
    runInNewContext(readFileSync('public/print-plans.js','utf8'),scope)
    globalThis.printPlans=scope.printPlans
    for(const [ref,edit] of Object.entries(edits)){
      assert.deepEqual(readLayout(ref).chapterRows,edit,ref)
      const {result}=await alignPage(ref)
      const chunks=result.filter(r=>!r[0]).flatMap(r=>r[5])
      for(const [i,[left,y,right,,end]] of edit.lines.entries()){
        const t=edit.start+i
        const line=chunks.filter(c=>c[7]===t)
        assert.ok(line.length,ref)
        assert.ok(Math.abs(Math.min(...line.map(c=>c[0]))-left)<.01,ref)
        assert.ok(Math.abs(Math.max(...line.map(c=>c[0]+c[2]))-right)<.01,ref)
        assert.ok(line.every(c=>Math.abs(c[1]-y)<.01),ref)
        assert.equal(chunks.reduce((n,c)=>n+(c[7]<=t?c[5]-c[4]:0),0),end,ref)
      }
    }
    const {result}=await alignPage('Pesachim 2a')
    const [frame,first,second]=result.find(r=>!r[0])[5]
    assert.deepEqual([frame[5],first[4],first[5]],[2,2,9])
    assert.ok(Math.abs(first[0]-second[0])<1)
    assert.ok(first[1]>frame[1]+frame[8]/2)
  }finally{
    globalThis.printPlans=previous
  }
})

test('scan edge repairs preserve cuts, support either edge and ignore stale boxes',async()=>{
  const page={width:500,lines:[
    [120,260,80,12,0,1,null,null,[]],
    [100,240,92,12,0,1,null,null,[]]
  ]}
  const columns=VilnaLayout.sections({ref:'Berakhot 2b',he:['א ב ג ד ה ו'],commentary:[]},s=>s.split(' '))
  const align=async edits=>(await VilnaLayout.align({...page,edges:{0:edits}},columns)).result[0][5]
  const original=await align([])
  const fixed=await align([[0,120,80,260,100,260],[1,100,92,240,100,260]])
  assert.deepEqual(fixed.map(c=>c.slice(0,3)),[[100,80,160],[100,92,160]])
  assert.deepEqual(fixed.map(c=>c.slice(4,8)),original.map(c=>c.slice(4,8)))
  assert.deepEqual(fixed.map(c=>c[9]),[140,140])
  assert.deepEqual(await align([[0,120,81,260,100,260],[1,100,92,240,270,260]]),original)
})

test('reviewed PDF breaks keep the transferred commentary on exactly one amud',async()=>{
  for(const [left,right,words] of [['Pesachim 47b','Pesachim 48a',39],['Bekhorot 8a','Bekhorot 8b',31]]){
    const parts=ref=>alignPage(ref).then(({result})=>result.filter(p=>p[0]===2))
    const a=await parts(left),b=await parts(right)
    assert.equal(a.reduce((n,p)=>n+p[3],0),left==='Pesachim 47b'?750:521)
    assert.equal(b.reduce((n,p)=>n+p[3],0),words)
    assert.ok(b.every(p=>!p[6]))
    assert.equal(b[0][5][0][1],left==='Pesachim 47b'?105.5:113)
  }
  const left=(await alignPage('Bava Kamma 31a')).result.filter(p=>p[0]===1)
  const right=(await alignPage('Bava Kamma 31b')).result.filter(p=>p[0]===1)
  assert.ok(left.every(p=>p[1]!==17))
  assert.deepEqual(right.slice(1,6).map(p=>[p[6],p[1],p[2],p[3]]),
    [10,13,10,7,9].map((n,j)=>[-1,17,j,n]))
  assert.equal(right.filter(p=>p[6]===-1).length,5)
})

test('reviewed commentary ends above catchwords and resumes below the printed Hadran',async()=>{
  for(const [ref,k,last] of [['Megillah 25b',2,271],['Kiddushin 47a',2,438],
    ['Bava Kamma 25a',1,556],['Keritot 8b',1,316],['Niddah 25a',2,582]]){
    const rows=(await alignPage(ref)).result.filter(p=>p[0]===k).flatMap(p=>p[5])
    assert.ok(Math.abs(rows.at(-1)[1]-last)<1,ref)
  }
  const y=readLayout('Niddah 31b').flow[1].closing[0][1]
  const rows=(await alignPage('Niddah 31b')).result.filter(p=>p[0]===1).flatMap(p=>p[5])
  assert.ok(rows.every(c=>Math.abs(c[1]-y)>14))
})
