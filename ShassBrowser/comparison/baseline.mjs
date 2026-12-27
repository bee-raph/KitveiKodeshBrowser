// Read-only end-to-end check using the packaged assets and the browser matcher.
import {readFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import '../public/alignment.js'
globalThis.Blake=createRequire(import.meta.url)('blakejs')
const read=(dir,ref)=>JSON.parse(readFileSync('public/'+dir+'/'+ref.replaceAll(' ','_')+'.json','utf8'))
const words=raw=>raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
const files=readdirSync('public/texts').filter(f=>f.endsWith('.json'))
const shard=Number(process.env.AUDIT_SHARD||0),workers=Number(process.env.AUDIT_WORKERS||1)
for(const [index,file] of files.entries()){
  if(index%workers!==shard||process.argv[2]&&file!==process.argv[2])continue
  const ref=file.slice(0,-5).replaceAll('_',' ')
  try{
    const d=await VilnaLayout.prepare(read('texts',ref),r=>read('texts',r))
    const geometry=process.env.FROZEN_VILNA==='1'&&ref==='Bava Kamma 119b'
      ?JSON.parse(execFileSync('git',['show','15444f41:ShassBrowser/public/geometry/'+file]))
      :read('geometry',ref)
    const page=VilnaLayout.fromJSON(geometry,ref)
    const columns=VilnaLayout.sections(d,words)
    const nearby=new Map()
    const samples=[]
    await VilnaLayout.align(page,columns,async delta=>{
      const other=delta<0?d.prev:d.next
      if(!other)return []
      if(!nearby.has(delta))nearby.set(delta,VilnaLayout.sections(await VilnaLayout.prepare(read('texts',other),r=>read('texts',r)),words))
      return nearby.get(delta)
    },(k,rows,words,cuts,frame)=>samples.push({k,rows:rows.map(r=>[r.l,r.y,r.r,r.h]),words,cuts,frame}))
    // Preserve a comparison against the original source sequence as well
    // as the scan-verified ordering of the two adjacent Rashi comments.
    if(ref==='Avodah Zarah 44a'){
      const inner=samples.find(c=>c.k===1)
      inner.priorWords=columns[1].flatMap(p=>p.words)
      if(inner.priorWords.length!==inner.words.length)throw Error('Changed Rashi coverage')
    }
    console.log(JSON.stringify([ref,samples]))
  }catch(e){console.error(ref,e);process.exitCode=1}
}
