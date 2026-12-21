// Each request is a local catalog, tractate index, or small edition slice.
self.onmessage=async({data:{id,key,file}})=>{
  try{
    if(!/^[\w-]+$/.test(key))throw Error('Invalid key')
    const source=file||await fetch('mefarshim/'+key+'.bin',{mode:'same-origin',redirect:'error'})
    if(!file&&!source.ok)throw Error('Missing '+key)
    const stream=file?source.stream():source.body
    const value=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json()
    self.postMessage({id,value})
  }catch(error){self.postMessage({id,error:error.message})}
}
