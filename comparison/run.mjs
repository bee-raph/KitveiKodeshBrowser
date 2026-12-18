// macOS only. Each run uses a disposable APFS clone, never the reader being tested by the user.
import {execFileSync,spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const [label='desktop',turns='100']=process.argv.slice(2)
const product='ShassBrowser'
if(!/^[-\w]+$/.test(label)||!/^\d+$/.test(turns))throw Error('Invalid run')
const command=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:8e6})
const from=resolve('../dist/ShassBrowser-darwin-arm64/ShassBrowser.app')
if(!existsSync(from))throw Error(from)
mkdirSync('results/raw',{recursive:true})
const tmp=mkdtempSync(resolve('results/raw/run-'))
const app=tmp+'/'+product+'.app'
command('cp',['-cR',from,app])
const resources=app+'/Contents/Resources'
const path=resources+'/public/reader.js'
const pages=[],samples=[]
const server=createServer()
const key=randomUUID()
server.listen(0,'127.0.0.1')
await once(server,'listening')
// Exercise the actual reader pipeline. The test wrapper is added only to disposable builds.
async function route(endpoint,count){
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const painted=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  function send(data){
    const image=new Image()
    image.src=endpoint+encodeURIComponent(JSON.stringify(data))
  }
  try{
    while(paper.hidden&&!message.querySelector('button'))await wait(5)
    for(let i=0;i<=count;i++){
      const before=performance.now()
      if(i)await setPage(allPages[i])
      if(paper.hidden||currentPage()!==allPages[i]||!sheet.querySelector('.line.g'))throw Error('render failed '+i)
      await painted()
      const render=performance.now()-before
      if(!i)send({ready:true,width:innerWidth,height:innerHeight,scale:devicePixelRatio})
      await window.previewDone
      await painted()
      const lines=[...sheet.querySelectorAll('.line')]
      const boxes=lines.map(el=>el.getBoundingClientRect())
      const page=sheet.getBoundingClientRect()
      let hash=0,overlap=0,outside=0,collision
      for(const [j,box] of boxes.entries()){
        for(const c of JSON.stringify([lines[j].chunk,lines[j].textContent]))hash=(31*hash+c.charCodeAt(0))|0
        if(box.left<page.left-2||box.right>page.right+2)outside++
        for(let k=0;k<j;k++){
          const other=boxes[k]
          if(Math.min(box.right,other.right)-Math.max(box.left,other.left)>2 &&
             Math.min(box.bottom,other.bottom)-Math.max(box.top,other.top)>.4*Math.min(box.height,other.height)){overlap++;collision=[lines[j].chunk,lines[k].chunk]}
        }
      }
      send({collision,hash,overlap,outside,i,ref:currentPage(),render,complete:performance.now()-before,nodes:sheet.querySelectorAll('*').length,
        words:entries.reduce((n,e)=>n+(e.elements.length?e.text.length:0),0),cues:sheet.querySelectorAll('.catchword').length})
      if(i<count)await wait(i?100:3500)
    }
  }catch(e){send({error:String(e)})}
}
const endpoint='http://127.0.0.1:'+server.address().port+'/'+key+'/'
const code=readFileSync(path,'utf8').replace(/      (?:previewReady=)?addCatchwords\(d,coords\.cues/,'      window.previewDone=addCatchwords(d,coords.cues')
if(!code.includes('window.previewDone='))throw Error('Reader changed')
writeFileSync(path,code+'\n;('+route.toString()+')('+JSON.stringify(endpoint)+','+Number(turns)+')')
const mainFile=resources+'/app/main.cjs'
writeFileSync(mainFile,readFileSync(mainFile,'utf8')
  .replace('const root=',"app.setPath('userData',"+JSON.stringify(tmp)+")\nconst root=")
  .replace('  win.loadURL(', '  win.webContents.setAudioMuted(true)\n  win.loadURL('))
command('codesign',['--force','--sign','-','--timestamp=none',app])
const processes=()=>command('ps',['-axo','pid=,comm=']).split('\n').flatMap(row=>{
  const m=row.match(/^\s*(\d+)\s+(.+)$/)
  if(!m)return []
  let name=m[2].split('/').at(-1)
  if(!m[2].startsWith(app+'/'))return []
  if(name===product+' Helper'){
    const args=command('ps',['-p',m[1],'-o','args='])
    if(args.includes('--type=gpu-process'))name+=' (GPU)'
  }
  return [{name,pid:+m[1],main:m[2]===app+'/Contents/MacOS/'+product}]
})
const existing=new Set(processes().map(p=>p.pid))
const current=()=>processes().filter(p=>!existing.has(p.pid))
const info={label,pages,samples}
let ready,finished,error,main,group
server.on('request',(req,res)=>{
  res.writeHead(204).end()
  if(!req.url.startsWith('/'+key+'/'))return
  const data=JSON.parse(decodeURIComponent(req.url.slice(key.length+2)))
  if(data.error)error=data.error
  else if(data.ready){ready=performance.now();Object.assign(info,data,{startup:Math.round(ready-start)})}
  else {pages.push(data);if(data.i===+turns)finished=performance.now()}
})
function sample(tag){
  const active=current()
  if(!group){
    main=active.find(p=>p.main)
    if(!main)throw Error('Missing main process')
    group=active
    info.group=group
  }
  const targets=active
  const args=targets.flatMap(p=>['-p',String(p.pid)])
  const raw=command('footprint',['--noCategories','-f','bytes',...args])
  const byProcess={}
  for(const p of targets){
    const value=raw.match(new RegExp('\\['+p.pid+'\\].*Footprint: (\\d+) B'))
    if(!value)throw Error('Missing footprint '+p.pid)
    byProcess[p.name]=(byProcess[p.name]||0)+Math.round(+value[1]/1048576*10)/10
  }
  const total=Number(raw.match(/Summary Footprint: (\d+) B/)[1])/1048576
  const row={tag,ms:Math.round(performance.now()-start),page:pages.at(-1)?.i,total,byProcess}
  samples.push(row)
  if(tag!=='turn'||samples.length%15===0)console.log(tag,row.page,Math.round(total),JSON.stringify(byProcess))
}
const start=performance.now()
const child=spawn('open',['-n','-W',app],{stdio:'inherit'})
const exit=once(child,'exit')
try{
  while(!ready&&!error&&performance.now()-start<35000)await sleep(15)
  if(!ready)throw Error(error||'launch timeout')
  console.log('startup',info.startup,info.width,info.height)
  sample('paint')
  await sleep(900);sample('1s')
  await sleep(1900);sample('3s')
  while(!finished&&!error&&performance.now()-start<150000){
    await sleep(420)
    sample('turn')
  }
  if(!finished||error||pages.length!==+turns+1)throw Error(error||'Incomplete route '+pages.length)
  for(const ms of (+turns<100?[3000]:[3000,15000])){
    await sleep(Math.max(0,finished+ms-performance.now()))
    sample('end+'+ms)
  }
  console.log('Done',label,pages.at(-1))
}finally{
  writeFileSync('results/'+label+'.json',JSON.stringify(info,null,2)+'\n')
  server.close()
  const instance=current().find(p=>p.main)
  if(instance)process.kill(instance.pid,'SIGTERM')
  await Promise.race([exit,sleep(2000)])
  if(!current().some(p=>p.main))rmSync(tmp,{recursive:true,force:true})
}
