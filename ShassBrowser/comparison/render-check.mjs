// From ShassBrowser. Use an isolated browser profile and only loopback resources.
import {chromium} from '../../MikraotGedolot/node_modules/playwright-core/index.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {appendFileSync,readFileSync,existsSync} from 'node:fs'
import {extname} from 'node:path'
const base=process.argv[2]==='baseline'
const edges=process.argv.includes('--edges')
const visual=process.argv.includes('--visual')
const prior=visual&&process.argv.includes('--prior')
const subset=process.env.REVIEW_REFS&&new Set(JSON.parse(readFileSync(process.env.REVIEW_REFS)))
const focus=process.env.RECHECK_AMUD
const original=edges&&process.argv.includes('--original')
const edited=edges&&process.argv.includes('--edited')
if(edited)await import('../public/line-edges.js')
const chapters=process.argv.includes('--chapters')
const openings=new Map()
if(chapters){
  await import('../public/catalog.js')
  for(const [book,,first] of globalThis.shassCatalog){
    let ref=book+' '+first,opening=true
    while(ref){
      const page=JSON.parse(readFileSync('public/texts/'+ref.replaceAll(' ','_')+'.json'))
      for(const [i,raw] of page.he.entries()){
        if(opening)openings.set(ref,i)
        opening=/^הדרן עלי?ך/.test(raw.replace(/<[^>]+>/g,'').normalize('NFKD').replace(/[\u0591-\u05c7]/g,'').trim())
      }
      ref=page.next
    }
  }
  if(openings.size!==313)throw Error('Recheck chapter coverage')
}
const stage=prior?'prior-':subset?'subset-':visual?'visual-':''
const recheck=focus?(visual?focus.replaceAll(' ','_')+'-':'')+'recheck-':''
const mode=edited?'edited-':edges?'edges-':chapters?'chapters-':''
const version=original?'original':base?'before':'candidate'
const file='comparison/results/raw/full/'+stage+recheck+mode+version+'.jsonl'
if(!['candidate','baseline'].includes(process.argv[2]))throw Error('Specify candidate or baseline')
if(existsSync(file)&&!process.argv.includes('--resume'))throw Error('Archive the old result first, or pass --resume for an interrupted run')
const seen=new Set(existsSync(file)?readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).ref):[])
const old=new Map()
if(prior){
  if(!focus)throw Error('Specify RECHECK_AMUD for a paired render')
  for(const name of ['alignment.js','reader.js','line-edges.js','print-plans.js','geometry/'+focus.replaceAll(' ','_')+'.json'])
    old.set(name,execFileSync('git',['show','2cb14844:ShassBrowser/public/'+name]))
}
if(original)old.set('line-edges.js',Buffer.from('globalThis.scanEdges={}'))
if(base)for(const name of ['geometry/Avodah_Zarah_44a.json','geometry/Keritot_17a.json','geometry/Bava_Kamma_119b.json','reader.js','alignment.js','index.html','static.js'])
  old.set(name,execFileSync('git',['show','15444f41:ShassBrowser/public/'+name]))
const server=createServer(async(req,res)=>{
 try{
  const name=req.url.slice(1).split('?')[0]||'index.html'
  if(!/^[\w./-]+$/.test(name)||name.includes('..'))throw Error()
  const data=old.get(name)??await readFile('public/'+name)
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'})[extname(name)]||'application/octet-stream')
  res.end(data)
 }catch{res.writeHead(404).end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 let index=0
 await Promise.all(Array.from({length:5},async()=>{
  const tab=await browser.newPage({viewport:{width:1230,height:820}})
  tab.on('console',m=>{if(m.type()==='warning')console.log(m.text())})
  tab.on('pageerror',e=>console.error(e.message))
  await tab.goto('http://127.0.0.1:'+server.address().port)
  await tab.waitForSelector('#paper:not([hidden])')
  const refs=await tab.evaluate(async()=>{
   await previewReady
   history.pushState=()=>{}
   document.querySelector('#pageMotion').checked=false
   document.querySelector('#sound').checked=false
   return allPages
  })
  if(!base)await tab.evaluate(()=>{
    const [a,b]=[0,1].map(i=>{
      const el=document.createElement('div')
      el.className='catchword'
      el.style.cssText='position:absolute;top:15px;left:10px;width:50px;height:20px'
      sheet.append(el)
      return el
    })
    settleCollisions()
    if(b.getBoundingClientRect().top<a.getBoundingClientRect().bottom-.6)throw Error('Collision probe failed')
    a.remove()
    b.remove()
  })
  while(index<refs.length){
   const ref=refs[index++]
   if(subset&&!subset.has(ref)||focus&&ref!==focus||seen.has(ref)||edited&&!globalThis.scanEdges[ref]||chapters&&!openings.has(ref))continue
   const result=await tab.evaluate(async ([name,opening,measure,visual])=>{
    await setPage(name)
    await previewReady
    if(paper.hidden||currentPage()!==name||!sheet.querySelector('.line'))throw Error(name+message.textContent)
    const rects=Array.from(sheet.querySelectorAll('.line,.catchword,.diagram'),el=>el.getBoundingClientRect()).sort((a,b)=>a.top-b.top)
    let overlaps=0,minor=0
    for(let i=0;i<rects.length;i++){
     const a=rects[i]
     for(let j=i+1;j<rects.length&&rects[j].top<a.bottom;j++){
      const b=rects[j],x=Math.min(a.right,b.right)-Math.max(a.left,b.left)
      const f=(Math.min(a.bottom,b.bottom)-b.top)/Math.min(a.height,b.height)
      if(x>2&&f>.4)overlaps++
      else if(x>1&&f>.15)minor++
     }
    }
    const squeezed=[...sheet.querySelectorAll('.line:not(.opening)')].filter(el=>el.children.length>1&&new DOMMatrix(getComputedStyle(el).transform).a<.5).length
    const missing=entries.filter(e=>{
      if(!e.range)return false
      if(!e.elements.length)return !e.k
      let [at,end]=e.range
      for(const el of e.elements)for(const word of el.children)
        if(word.dataset.n!==undefined&&Number(word.dataset.n)!==at++)return true
      return at!==end
    }).length
    if(missing)console.warn(name,JSON.stringify(entries.filter(e=>e.range).map(e=>[e.ref,e.range,e.elements.flatMap(el=>Array.from(el.children,w=>w.dataset.n).filter(n=>n!==undefined))]).filter(([,range,ns])=>ns.length!==range[1]-range[0]||ns.some((n,i)=>Number(n)!==range[0]+i))))
    const audit={}
    if(measure){
      const lines=new Map(),fragments=new Map()
      for(const e of entries)for(const el of e.elements){
        const [l,y,width,size,,,,t,height]=el.chunk
        const key=[e.k,t,y].join()
        const row=lines.get(key)||[e.k,t,l,y,l+width,size,'',height?'frame':e.closing?'title':el.classList.contains('continuation')?'extra':'']
        row[2]=Math.min(row[2],l)
        row[4]=Math.max(row[4],l+width)
        if(visual){
          if(!fragments.has(key))fragments.set(key,[])
          fragments.get(key).push([l,el.textContent])
        }
        row[6]+=el.textContent
        lines.set(key,row)
      }
      // Adjacent-page entries are indexed by source. Keep RTL display order
      // for mixed fragments which are not consecutive in the source index.
      if(visual)for(const [key,parts] of fragments){
        const row=lines.get(key),rtl=parts.sort((a,b)=>b[0]-a[0]).map(p=>p[1]).join('')
        if(rtl!==row[6])row.push(rtl)
      }
      audit.rows=[...lines.values()]
    }
    if(opening!==undefined){
      const first=entries.find(e=>!e.k&&e.i===opening).elements[0]
      const framed=first.classList.contains('opening')
      if(framed&&first.children.length!==1)throw Error('Invalid frame on '+name)
      audit.word=first.firstElementChild.textContent
      audit.framed=framed
      const start=first.chunk[7]+Number(framed),lines=new Map()
      for(const e of entries)if(!e.k)for(const el of e.elements){
        const [left,y,width,,,,,t]=el.chunk
        if(t<start||t>=start+6)continue
        const row=lines.get(t)||[left,y,left+width,10.5,'']
        row[0]=Math.min(row[0],left)
        row[2]=Math.max(row[2],left+width)
        row[4]+=el.textContent
        lines.set(t,row)
      }
      audit.rows=[...lines.values()]
    }
    return {...audit,ref:name,overlaps,minor,squeezed,missing,corrected:Number(sheet.dataset.collisions||0),lines:rects.length}
   },[ref,openings.get(ref),edges,visual])
   appendFileSync(file,JSON.stringify(result)+'\n')
   if(index%500===0)console.log(index)
  }
 }))
}finally{await browser?.close();server.close()}
