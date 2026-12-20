// The reader numbers parts in print order. Resolve those slots before
// reconciling coverage, including when another amud borrows a slice.
import {readFileSync,readdirSync} from 'node:fs'
import '../public/alignment.js'
const dir='public/texts/'
const read=ref=>JSON.parse(readFileSync(dir+ref.replaceAll(' ','_')+'.json'))
const words=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
const mapping=[],original=[]
for(const file of readdirSync(dir)){
  if(!file.endsWith('.json'))continue
  const data=JSON.parse(readFileSync(dir+file))
  const d=await VilnaLayout.prepare(data,read)
  for(const [k,parts] of [[2,d.printedTosafot||d.overflow],[3,d.printedRan],[4,d.printedRashbam]]){
    if(!parts)continue
    const parse=ref=>{
      const [page,i,j]=ref.split(' on ')[1].split(':')
      return [page,k,+i-1,+j-1]
    }
    for(const [i,{ref,skip=0,he,limit}] of parts.entries()){
      const size=words(he).length
      mapping.push([d.ref,k,i,0,...parse(ref),skip,Math.min(limit??size,size),size])
    }
    if(k===2||k===3)for(const {ref,he} of d.commentary){
      if(ref.startsWith(k===2?'Tosafot on ':'Ran on '))original.push([...parse(ref),words(he).length])
    }
  }
}
console.log(JSON.stringify({mapping,original}))
