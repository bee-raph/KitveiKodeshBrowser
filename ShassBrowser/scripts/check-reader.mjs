// Read-only end-to-end check using the packaged assets and the browser matcher.
import {readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import '../public/alignment.js'
import '../public/print-plans.js'
import '../public/line-edges.js'
globalThis.Blake=createRequire(import.meta.url)('blakejs')
const read=(dir,ref)=>JSON.parse(readFileSync('public/'+dir+'/'+ref.replaceAll(' ','_')+'.json','utf8'))
const words=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
const files=readdirSync('public/texts').filter(f=>f.endsWith('.json'))
const times=[]
let failures=0,estimated=0
for(const file of files){
  const ref=file.slice(0,-5).replaceAll('_',' ')
  const start=performance.now()
  try{
    const d=await VilnaLayout.prepare(read('texts',ref),r=>read('texts',r))
    const page=VilnaLayout.fromJSON(read('geometry',ref),ref)
    const columns=VilnaLayout.sections(d,words)
    const nearby=new Map()
    const {result,stats,applied}=await VilnaLayout.align(page,columns,async delta=>{
      const other=delta<0?d.prev:d.next
      if(!other)return []
      if(!nearby.has(delta))nearby.set(delta,VilnaLayout.sections(await VilnaLayout.prepare(read('texts',other),r=>read('texts',r)),words))
      return nearby.get(delta)
    })
    assert.deepEqual(applied,Object.keys(page.plan||{}).map(Number),ref)
    if(!result.length||d.he.some(Boolean)&&!result.some(r=>!r[0])){
      assert.ok(VilnaLayout.approximate(ref,columns).length)
      estimated++
    }
    for(const [k,i,j,n,,chunks,delta,lo,hi] of result){
      const part=(delta?nearby.get(delta):columns)[k].find(p=>p.i===i&&p.j===j)
      assert.equal(part.words.slice(lo,hi).length,n)
      assert.equal(chunks[0][4],0)
      assert.equal(chunks.at(-1)[5],n)
      assert.ok(chunks.every(c=>c.every(Number.isFinite)&&c[2]>0&&c[5]>c[4]))
    }
    times.push(performance.now()-start)
    if(['Nazir 33b','Berakhot 2a','Tamid 25b','Sukkah 2a'].includes(ref))console.log(ref,stats)
    if(times.length%500===0)console.log('checked',times.length)
  }catch(error){console.error(ref,error.message);failures++}
}
times.sort((a,b)=>a-b)
console.log({pages:times.length,failures,estimated,medianMs:times[Math.floor(times.length/2)],p95Ms:times[Math.floor(times.length*.95)]})
assert.equal(times.length,5350)
