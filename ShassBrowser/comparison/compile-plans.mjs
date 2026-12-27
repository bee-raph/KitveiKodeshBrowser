import {createReadStream,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import Blake from 'blakejs'
import {verified,project,recoverRuns} from '../scripts/full-text.mjs'
import '../public/catalog.js'
const root='comparison/results/raw/full/'
const plans={},report=[],proposals={},strictPlans={}
const sum=a=>a.reduce((x,y)=>x+y,0)
for await(const line of createInterface({input:createReadStream(root+'registered.jsonl')})){
  const [ref,method,columns]=JSON.parse(line)
  const stats=[]
  for(const col of columns){
    const {k,words,cuts,frame,rows,ink,print}=col
    const raw=project(col)
    let path=verified(col,raw)
    if(col.unregistered){
      const alternative=verified({...col,print:col.unregistered})
      path=recoverRuns(col,path,alternative)
    }
    // Verified against the wider PDF, including the gutter outside each
    // extracted strip. Preserve these printed starts when rebuilding.
    const reviewed={
      'Bava Kamma 25a':[2,1,'דיו היכא'],
      'Chullin 65a':[2,39,'אעפ שאין'],
      'Tamid 33a':[0,22,'א החלו'],
      'Eruvin 23a':[1,4,'סוכת שומרין'],
      'Avodah Zarah 44a':[1,67,'דמשמע שהיו']
    }[ref]
    if(reviewed?.[0]===k){
      const [,i,start]=reviewed
      if(words.slice(cuts[i],cuts[i]+2).join(' ')!==start)throw Error('Review '+ref)
      path[i]=cuts[i]
    }
    for(const [group,trial] of [[proposals,raw],[strictPlans,verified(col,raw,true)]]){
      const changes=[]
      for(let t=1;t<cuts.length-1;t++)if(trial[t]!==cuts[t])changes.push([t,trial[t]])
      if(changes.length)(group[ref]??={})[k]=changes
    }
    const edits=[]
    for(let t=1;t<cuts.length-1;t++)if(path[t]!==cuts[t])edits.push([t,path[t]])
    if(edits.length){
      const stamp=Blake.blake2bHex(JSON.stringify([words,cuts,rows]),null,12)
      ;(plans[ref]??={})[k]=[stamp,edits]
    }
    const first=frame?1:0
    const width=[0]
    for(const w of words)width.push(width.at(-1)+w.length)
    const ratio=sum(ink.slice(first))/(width.at(-1)-width[cuts[first]])
    let changed=0,better=0,worse=0
    const before=[0,0,0],after=[0,0,0]
    for(let t=first;t<rows.length;t++){
      function score(p,total){
        const line=total===before && col.priorWords ? col.priorWords : words
        const n=line===words?width[p[t+1]]-width[p[t]]:sum(line.slice(p[t],p[t+1]).map(w=>w.length))
        const error=Math.abs(ink[t]-ratio*n)
        total[0]+=error
        total[1]+=Number(print[t][0]===line[p[t]])+Number(print[t].at(-1)===line[p[t+1]-1])
        total[2]+=Number(ink[t]>0&&Math.max(ink[t]/(n*ratio),n*ratio/ink[t])>1.6)
        return error
      }
      const a=score(cuts,before),b=score(path,after)
      if(path[t]!==cuts[t]||path[t+1]!==cuts[t+1]||col.priorWords?.slice(cuts[t],cuts[t+1]).some((w,i)=>w!==words[cuts[t]+i])){
        changed++
        if(b<a)better++
        if(b>a)worse++
      }
    }
    stats.push({k,lines:rows.length-first,ink:sum(ink.slice(first)),edits:edits.length,changed,better,worse,before,after})
  }
  report.push({ref,method,stats})
}
const expected=new Set()
for(const [title,,start,end] of shassCatalog){
 const num=s=>parseInt(s)*2+Number(s.endsWith('b'))
 for(let i=num(start);i<=num(end);i++)expected.add(title+' '+(i>>1)+'ab'[i%2])
}
for(const {ref} of report)if(!expected.delete(ref))throw Error(ref)
if(expected.size)throw Error('Incomplete scan run')
writeFileSync(root+'proposals.json',JSON.stringify(proposals))
writeFileSync(root+'strict.json',JSON.stringify(strictPlans))
writeFileSync(root+'metrics.json',JSON.stringify(report))
writeFileSync('public/print-plans.js','// Generated from local PDF word positions. See comparison/full-text.md.\nglobalThis.printPlans={\n'+Object.entries(plans).map(([key,value])=>JSON.stringify(key)+':'+JSON.stringify(value)).join(',\n')+'\n}\n')
console.log(report.length,Object.keys(plans).length)
