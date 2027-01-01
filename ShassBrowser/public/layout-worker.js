importScripts('blake.js','alignment.js?v=2')
const pending=new Map()
self.onmessage=async({data})=>{
  if(data.delta){
    pending.get(data.delta)(data.columns)
    pending.delete(data.delta)
    return
  }
  try{
    const output=await VilnaLayout.align(data.page,data.columns,delta=>new Promise(resolve=>{
      pending.set(delta,resolve)
      self.postMessage({delta})
    }))
    self.postMessage(output)
  }catch(error){
    self.postMessage({error:error.message})
  }
}
