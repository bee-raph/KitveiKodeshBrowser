// Read-only end-to-end check using the packaged assets and the browser matcher.
import {readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import '../public/alignment.js'
globalThis.Blake=createRequire(import.meta.url)('blakejs')
const read=(dir,ref)=>JSON.parse(readFileSync('public/'+dir+'/'+ref.replaceAll(' ','_')+'.json','utf8'))
const words=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
const files=readdirSync('public/texts').filter(f=>f.endsWith('.json'))
const refs=new Set(JSON.parse(readFileSync('scripts/recovery-pages.json')))
for(const file of files){
  const ref=file.slice(0,-5).replaceAll('_',' ')
  if(!refs.has(ref)&&!process.argv.includes('--all')&&!process.argv.includes('--control'))continue
  try{
    const d=await VilnaLayout.prepare(read('texts',ref),r=>read('texts',r))
    const page=VilnaLayout.fromJSON(read('geometry',ref),ref)
    if(process.argv.includes('--control')&&!page.ink)continue
    if(process.argv.includes('--control'))for(const a of Object.values(page.ink))a.reverse()
    const columns=VilnaLayout.sections(d,words)
    const nearby=new Map()
    const {result,stats}=await VilnaLayout.align(page,columns,async delta=>{
      const other=delta<0?d.prev:d.next
      if(!other)return []
      if(!nearby.has(delta))nearby.set(delta,VilnaLayout.sections(await VilnaLayout.prepare(read('texts',other),r=>read('texts',r)),words))
      return nearby.get(delta)
    })

    const groups={}
    for(const [k,,,,,chunks] of result)for(const [x,y,w,h,,,,t] of chunks){
      const id=k+','+t
      const r=groups[id]??=[k,x,y,x+w,h]
      r[1]=Math.min(r[1],x);r[3]=Math.max(r[3],x+w)
    }
    console.log(JSON.stringify([ref,stats,Object.values(groups)]))
  }catch(e){console.error(ref,e);process.exitCode=1}
}
