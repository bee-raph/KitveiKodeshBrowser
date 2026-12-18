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

async function alignPage(ref,reverse=false){
  const read=name=>JSON.parse(readFileSync('public/texts/'+name.replaceAll(' ','_')+'.json','utf8'))
  const tokenize=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/)
    .filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
  const data=read(ref),page=readLayout(ref)
  if(reverse)for(const widths of Object.values(page.ink))widths.reverse()
  return VilnaLayout.align(page,VilnaLayout.sections(data,tokenize),async delta=>{
    const next=delta<0?data.prev:data.next
    return next?VilnaLayout.sections(read(next),tokenize):[]
  })
}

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
  assert.equal(stats[2][3],360)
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

test('reversing the scanned word widths removes optical confirmation',async()=>{
  const good=(await alignPage('Nedarim 28a')).stats[2]
  const bad=(await alignPage('Nedarim 28a',true)).stats[2]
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
      const shifted=k===2&&d.printedTosafot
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
