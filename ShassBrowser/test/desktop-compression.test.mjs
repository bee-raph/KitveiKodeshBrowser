import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { compressPages } from '../../scripts/reader-resources.mjs'
import readerData from '../../scripts/reader-data.cjs'

for(const tanakh of [true,false]){
  test((tanakh?'Tanakh':'Shass')+' desktop serves compressed JSON and preserves worker archives',async t=>{
    const root=mkdtempSync(join(tmpdir(),'reader-gzip-'))
    t.after(()=>rmSync(root,{recursive:true,force:true}))
    const pages=tanakh?['texts/0-0.json']:['texts/Pesachim_2a.json','geometry/Pesachim_2a.json','margins/Pesachim_2a.json']
    const source=Object.fromEntries(pages.map(file=>{
      mkdirSync(join(root,file.split('/')[0]))
      const path=tanakh?'../../MikraotGedolot/public/':'../public/'
      const raw=readFileSync(new URL(path+file,import.meta.url))
      writeFileSync(join(root,file),raw)
      return [file,JSON.parse(raw)]
    }))
    mkdirSync(join(root,'mefarshim'))
    const opaque={'mefarshim/catalog.bin':gzipSync('[]'),'catalog.json':Buffer.from('{}')}
    if(!tanakh)opaque['margins/scan.png']=Buffer.from([137,80,78,71])
    for(const [file,data] of Object.entries(opaque))writeFileSync(join(root,file),data)
    const stats=compressPages(root)
    assert.equal(stats.files,pages.length)
    assert.ok(stats.before>stats.after)
    const server=createServer((req,res)=>{
      const file=req.url.slice(1)
      if(!pages.includes(file)&&!Object.hasOwn(opaque,file))return res.writeHead(404).end()
      readerData.sendResource(res,root,file,file.endsWith('.json')?'application/json':'application/octet-stream')
        .catch(()=>res.writeHead(500).end())
    })
    server.listen(0,'127.0.0.1')
    t.after(()=>server.close())
    await once(server,'listening')
    const base='http://127.0.0.1:'+server.address().port+'/'
    for(const file of pages){
      assert.equal(existsSync(join(root,file)),false)
      const bytes=readFileSync(join(root,file+'.gz'))
      assert.deepEqual(JSON.parse(gunzipSync(bytes)),source[file])
      const r=await fetch(base+file)
      assert.equal(r.headers.get('content-encoding'),'gzip')
      assert.equal(Number(r.headers.get('content-length')),bytes.length)
      assert.deepEqual(await r.json(),source[file])
    }
    for(const [file,data] of Object.entries(opaque)){
      const r=await fetch(base+file)
      assert.equal(r.headers.get('content-encoding'),null)
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),data)
    }
  })
}
