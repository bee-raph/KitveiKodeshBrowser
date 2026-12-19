// Read-only end-to-end check using the packaged assets and the browser matcher.
import {readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import '../public/alignment.js'
globalThis.Blake=createRequire(import.meta.url)('blakejs')
const read=(dir,ref)=>JSON.parse(readFileSync('public/'+dir+'/'+ref.replaceAll(' ','_')+'.json','utf8'))
const words=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
const audit=process.argv.includes('--audit')
const files=readdirSync('public/texts').filter(f=>f.endsWith('.json'))
const refs=new Set(JSON.parse(readFileSync('scripts/recovery-pages.json')))
const shard=Number(process.env.AUDIT_SHARD||0),workers=Number(process.env.AUDIT_WORKERS||1)
for(const [index,file] of files.entries()){
  if(audit&&index%workers!==shard)continue
  const ref=file.slice(0,-5).replaceAll('_',' ')
  if(!audit&&!refs.has(ref)&&!process.argv.includes('--all')&&!process.argv.includes('--control'))continue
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

    if(audit){
      const groups=new Map(),ranges=[]
      for(const [k,i,j,n,,chunks,delta=0,lo=0] of result){
        const source=delta<0?d.prev:delta>0?d.next:ref
        const part=(delta?nearby.get(delta):columns)[k].find(c=>c.i===i&&c.j===j)
        ranges.push([source,k,i,j,lo,lo+n,part.words.length])
        for(const [x,y,w,h,a,b,,t,frame] of chunks){
          if(frame)continue
          const key=k+','+t
          if(!groups.has(key))groups.set(key,[k,x,y,x+w,h,0,0])
          const row=groups.get(key)
          row[1]=Math.min(row[1],x)
          row[3]=Math.max(row[3],x+w)
          row[5]+=b-a
          for(const word of part.words.slice(lo+a,lo+b))row[6]+=word.length
        }
      }
      const expected=columns.flatMap((c,k)=>c.map(p=>[k,p.i,p.j,p.words.length]))
      console.log(JSON.stringify([ref,stats,[...groups.values()],ranges,expected]))
      continue
    }
    const groups={}
    for(const [k,,,,,chunks] of result)for(const [x,y,w,h,,,,t] of chunks){
      const id=k+','+t
      const r=groups[id]??=[k,x,y,x+w,h]
      r[1]=Math.min(r[1],x);r[3]=Math.max(r[3],x+w)
    }
    console.log(JSON.stringify([ref,stats,Object.values(groups)]))
  }catch(e){console.error(ref,e);process.exitCode=1}
}
