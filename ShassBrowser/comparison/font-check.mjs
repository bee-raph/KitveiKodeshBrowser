// Run from ShassBrowser with a local reader (npm start). Each line's chunk
// holds its PDF coordinates before the browser applies vertical clearance.
import {chromium} from '../../MikraotGedolot/node_modules/playwright-core/index.mjs'
import {appendFileSync,readFileSync,existsSync} from 'node:fs'
const [out]=process.argv.slice(2)
if(!out)throw Error('Specify output JSONL')
const subset=process.env.REVIEW_REFS&&new Set(JSON.parse(readFileSync(process.env.REVIEW_REFS)))
const seen=new Set(existsSync(out)?readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).ref):[])
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let index=0
try{
 await Promise.all(Array.from({length:6},async()=>{
  const page=await browser.newPage({viewport:{width:1230,height:820}})
  await page.goto('http://127.0.0.1:8790/')
  await page.waitForSelector('#sheet .line')
  const refs=await page.evaluate(async()=>{
    await previewReady
    history.pushState=()=>{}
    document.querySelector('#pageMotion').checked=false
    return allPages
  })
  while(index<refs.length){
    const ref=refs[index++]
    if(seen.has(ref)||subset&&!subset.has(ref))continue
    const checks=await page.evaluate(async ref=>{
      const results=[]
      for(const font of ['Vilna','Romm','Frank','Rashi','LegacyRashi','Arial']){
        prefs.g.font=font
        applyStyles()
        if(font==='Vilna'){
          await setPage(ref)
          await previewReady
          if(paper.hidden||currentPage()!==ref||!sheet.querySelector('.line'))throw Error(ref)
        }else size()
        const scale=sheet.clientWidth/bounds[2]
        const rows=new Map(),rects=[]
        for(const el of sheet.querySelectorAll('.line,.diagram,.catchword')){
          const b=el.getBoundingClientRect()
          rects.push(b)
          if(!el.chunk)continue
          const [l,y,w,,,,,t,h]=el.chunk,k=el.entry.k,key=[k,t,y].join()
          const row=rows.get(key)||{k,t,y,l,r:l+w,center:(b.top+b.bottom)/2/scale,skip:h||el.entry.closing||el.classList.contains('continuation')}
          row.l=Math.min(row.l,l)
          row.r=Math.max(row.r,l+w)
          rows.set(key,row)
        }
        let overlaps=0
        rects.sort((a,b)=>a.top-b.top)
        for(let i=0;i<rects.length;i++){
          const a=rects[i]
          for(let j=i+1;j<rects.length&&rects[j].top<a.bottom;j++){
            const b=rects[j]
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-b.top>.15*Math.min(a.height,b.height))overlaps++
          }
        }
        let missing=0
        for(const entry of entries){
          if(!entry.range||(!entry.elements.length&&entry.k))continue
          let [at,end]=entry.range
          for(const el of entry.elements)for(const word of el.children)
            if(word.dataset.n!==undefined&&Number(word.dataset.n)!==at++)missing++
          if(at!==end)missing++
        }
        const prev=[],gaps=[]
        let pairs=0,wide=0,total=0
        for(const row of [...rows.values()].sort((a,b)=>a.y-b.y)){
          const {k,y,l,r,center}=row,a=prev[k]
          prev[k]=row
          if(!a||row.skip||a.skip||y-a.y<5||y-a.y>17)continue
          const delta=center-a.center-(y-a.y),widen=r-l-(a.r-a.l)>30
          pairs++
          total+=Math.abs(delta)
          if(widen)wide++
          if(Math.abs(delta)>=2)gaps.push([k,y,+delta.toFixed(2),+widen])
        }
        // Save the physical boxes once per distinct layout for PDF ink checks.
        const boxes=[...rows.values()].filter(r=>!r.skip).map(r=>[r.k,r.y,+r.l.toFixed(2),+r.r.toFixed(2)])
        const same=results.length&&JSON.stringify(boxes)===JSON.stringify(results[0].boxes)
        results.push({font,missing,boxes:same?undefined:boxes,lines:rows.size,pairs,wide,total:+total.toFixed(3),overlaps,gaps})
      }
      return results
    },ref)
    appendFileSync(out,JSON.stringify({ref,checks})+'\n')
    if(index%100===0)console.log(new Date(),index)
  }
 }))
}finally{await browser.close()}
