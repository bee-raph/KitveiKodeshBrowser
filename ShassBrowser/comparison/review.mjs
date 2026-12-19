import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('./results/',import.meta.url)))
const read=p=>JSON.parse(readFileSync(p))
const pages=read('raw/pages.json')
const prior=new Map(readFileSync('before-fit.csv','utf8').trim().split(/\r?\n/).slice(1).map(row=>{
  const [ref,squeezed,warning,missing]=row.split(',')
  return [ref,{squeezed:+squeezed,warning:+warning,missing:+missing}]
}))
if(pages.length!==prior.size||pages.some(p=>!prior.has(p.ref)||p.error))throw Error('Incomplete audit')
const warnings=pages.filter(p=>p.warning)
const flagged=pages.filter(r=>r.collisions||r.error||r.overlaps.length||r.outside.length||r.missingWords||r.squeezed||r.warning)
const summary={signs:pages.reduce((n,p)=>n+(p.signs||0),0),marginBlocks:pages.reduce((n,p)=>n+(p.marginBlocks||0),0),
  marginCollisions:pages.filter(r=>r.collisions).length,pages:pages.length,unique:new Set(pages.map(r=>r.ref)).size,
  boxes:pages.reduce((s,r)=>s+(r.boxes||0),0),errors:pages.filter(r=>r.error).length,
  overlapPages:pages.filter(r=>r.overlaps?.length).length,outsidePages:pages.filter(r=>r.outside?.length).length,
  warnings:pages.filter(r=>r.warning).length,missingWords:pages.filter(r=>r.missingWords).length,
  continued:pages.filter(r=>r.continued).length,squeezedPages:pages.filter(r=>r.squeezed).length,minorPages:pages.filter(r=>r.minor).length}
writeFileSync('overlaps.json',JSON.stringify({summary,flagged},null,2)+'\n')
console.log({
 ...summary,
 sidebarOnly:pages.reduce((n,p)=>n+p.missing,0),
 sidebarPages:pages.filter(p=>p.missing).length,
 stillSqueezed:pages.filter(p=>p.squeezed&&prior.get(p.ref).squeezed).length,
 warningsResolved:pages.filter(p=>!p.warning&&prior.get(p.ref).warning).length,
 newWarnings:warnings.filter(p=>!prior.get(p.ref).warning).length,
 stillWarned:warnings.filter(p=>prior.get(p.ref).warning).length,
})
function csv(file,header,data){
 writeFileSync(file,[header,...data.map(x=>x.join(','))].join('\n')+'\n')
}
csv('review.csv','page,boxes,overlap,minor,squeezed,outside,sidebar_only,warning,partial,continuation_fragments,incomplete,prior_squeezed,prior_warning,prior_sidebar_only',pages.map(p=>{
 const old=prior.get(p.ref)
 return [p.ref,p.boxes,p.overlaps.length,p.minor,p.squeezed,p.outside.length,p.missing,+p.warning,p.partial,p.continued,p.missingWords,old.squeezed,old.warning,old.missing]
}))
csv('unresolved.csv','page,prior_warning,column,lines,matched_edges,words,shape_matches,confirmed_edges',warnings.flatMap(p=>{
 const rows=p.weak?.length?p.weak:[[null]]
 return rows.map(([k,...values])=>[p.ref,prior.get(p.ref).warning,['Gemara','Rashi/Rashbam','Tosafot','Ran'][k]??'Check source',...values])
}))
