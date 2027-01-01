// Both layout and text are packaged resources. Never fall back to a remote API.
const localFiles=new Map()
function selectReaderFolder(container){
  return new Promise(resolve=>{
    const input=document.createElement('input')
    input.type='file'
    input.webkitdirectory=true
    input.accept='.json,.bin'
    const label=document.createElement('label')
    label.textContent=ReaderUI.t('בחרו בתיקיית public כדי לפתוח את הטקסטים ואת העימוד מהמחשב.')
    label.append(document.createElement('br'),input)
    container.replaceChildren(label)
    input.onchange=()=>{
      for(const file of input.files){
        const [,dir,name,...more]=file.webkitRelativePath.split('/')
        if(!more.length&&dir==='mefarshim'&&name?.endsWith('.bin'))localFiles.set(dir+'/'+name,file)
        if(!more.length&&['texts','geometry','margins'].includes(dir)&&name?.endsWith('.json'))
          localFiles.set(dir+'/'+name,file)
      }
      if(['texts','geometry'].every(dir=>localFiles.has(dir+'/Berakhot_2a.json')))return resolve()
      localFiles.clear()
      input.value=''
      label.firstChild.textContent=ReaderUI.t('לא נמצאו טקסטים ועימוד. בחרו בתיקיית public.')
    }
  })
}

async function readPageFile(folder,name,signal){
  if(!/^[A-Za-z ]+ \d+[ab]$/.test(name))throw Error('Invalid page reference')
  const path=folder+'/'+name.replaceAll(' ','_')+'.json'
  signal.throwIfAborted()
  let data
  if(location.protocol==='file:'){
    const file=localFiles.get(path)
    if(!file)throw Error('Missing '+path)
    data=JSON.parse(await file.text())
  }else{
    const response=await fetch(path,{signal,mode:'same-origin',redirect:'error'})
    if(!response.ok)throw Error('Missing '+path)
    data=await response.json()
  }
  signal.throwIfAborted()
  return data
}

async function loadLayout(name,signal){
  return VilnaLayout.fromJSON(await readPageFile('geometry',name,signal),name)
}

async function loadText(name,signal){
  const data=await readPageFile('texts',name,signal)
  if(data.ref!==name||!Array.isArray(data.he)||!Array.isArray(data.commentary)||!Array.isArray(data.links))
    throw Error('Invalid text for '+name)
  const read=ref=>readPageFile('texts',ref,signal)
  const prepared=await VilnaLayout.prepare(data,read)
  prepared.chapterOpenings=await VilnaLayout.chapterOpenings(prepared,async ref=>{
    try{return await read(ref)}
    catch(error){
      signal.throwIfAborted()
      return {he:[]} // A missing previous page must not block the current one.
    }
  })
  return prepared
}

// Keep one idle worker. Concurrent requests always use separate workers.
let idleWorker
async function matchLayout(page,columns,neighbor,signal){
  signal.throwIfAborted()
  if(location.protocol==='file:'||!window.Worker)return VilnaLayout.align(page,columns,neighbor)
  const worker=idleWorker??new Worker('layout-worker.js?v=2')
  idleWorker=null
  let abort
  try{
    const output=await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason)
      signal.addEventListener('abort',abort,{once:true})
      worker.onerror=reject
      worker.onmessage=async({data})=>{
        if(data.error)return reject(Error(data.error))
        if(!data.delta)return resolve(data)
        try{
          const parts=await neighbor(data.delta)
          if(!signal.aborted)worker.postMessage({delta:data.delta,columns:parts})
        }catch(error){reject(error)}
      }
      worker.postMessage({page,columns})
    })
    signal.throwIfAborted()
    idleWorker?.terminate()
    idleWorker=worker
    return output
  }finally{
    signal.removeEventListener('abort',abort)
    worker.onmessage=worker.onerror=null
    if(worker!==idleWorker)worker.terminate()
  }
}

async function positionPage(page,d,signal){
  const adjacent={},requests=new Map()
  let uncertain=false
  async function readNeighbor(delta){
    const name=delta<0?d.prev:d.next
    if(!name||name!==allPages[allPages.indexOf(d.ref)+delta]||
       name.replace(/ \d+[ab]$/,'')!==d.ref.replace(/ \d+[ab]$/,''))return []
    try{
      const data=await loadText(name,signal)
      if(data.ref!==name)throw Error('Wrong adjacent page')
      adjacent[delta]=data
      return VilnaLayout.sections(data,words)
    }catch(error){
      signal.throwIfAborted()
      uncertain=true
      return []
    }
  }
  function neighbor(delta){
    if(!requests.has(delta))requests.set(delta,readNeighbor(delta))
    return requests.get(delta)
  }
  const columns=VilnaLayout.sections(d,words)
  const fallback=()=>[VilnaLayout.approximate(d.ref,columns),{}]
  if(!page)return fallback()
  const {result,stats}=await matchLayout(page,columns,neighbor,signal)
  if(!result.length||(!result.some(r=>r[0]===0)&&d.he.some(Boolean)))return fallback()
  result.cues=VilnaLayout.catchwords(page,result)
  result.uncertain=uncertain||stats.some(([,lines,hits,,,confirmed=hits])=>confirmed<lines*.5)
  return [result,adjacent]
}
