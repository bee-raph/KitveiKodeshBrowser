import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync,readdirSync} from 'node:fs'
import '../public/catalog.js'

const dir='public/mefarshim/'
const load=key=>JSON.parse(gunzipSync(readFileSync(dir+key+'.bin')))
const [series,editions]=load('catalog')

test('the offline library contains every slice of all 932 selected Hebrew editions',()=>{
  const plan=JSON.parse(readFileSync('scripts/mefarshim.json'))
  assert.equal(series.length,73)
  assert.equal(editions.length,932)
  assert.deepEqual(series,plan.map(row=>row.slice(0,3)))
  assert.deepEqual(editions.map(([id,name,he,,version])=>[id,name,version,he]),
    plan.flatMap((row,id)=>row[3].map(t=>[id,...t])))
  assert.ok(!series.some(([name])=>/Steinsaltz/.test(name)))
  const files=new Set(['catalog.bin',...shassCatalog.map(([b])=>b.replaceAll(' ','_')+'.bin')])
  let segments=0
  for(const [i,edition] of editions.entries()){
    const [,,,,,,total,chunks]=edition
    let cursor=0
    for(const [start,first] of chunks){
      const key='t'+i+'-'+start
      files.add(key+'.bin')
      const rows=load(key)
      assert.equal(start,cursor,key)
      assert.equal(rows[0][0],first,key)
      assert.ok(rows.every(([addr,raw])=>addr&&typeof raw==='string'&&raw.length),key)
      cursor+=rows.length
    }
    assert.equal(cursor,total)
    assert.ok(total>0)
    segments+=total
  }
  assert.ok(segments>=308070)
  assert.deepEqual(new Set(readdirSync(dir)),files)
})

test('all amudim have local commentary indexes with valid row boundaries',()=>{
  const pages=new Set()
  for(const [book] of shassCatalog){
    const index=load(book.replaceAll(' ','_'))
    for(const [page,rows] of Object.entries(index)){
      pages.add(page.replaceAll(' ','_')+'.json')
      for(const [id,row,lo,hi,via] of rows){
        assert.ok(editions[id]&&row>=0&&row<editions[id][6],page)
        assert.ok(lo>=0&&hi>=lo&&via>=0&&via<=3,page)
        if(!via)assert.equal(lo,0)
      }
    }
  }
  assert.equal(pages.size,5350)
  assert.deepEqual(pages,new Set(readdirSync('public/texts')))
  const rows=load('Nedarim')['Nedarim 55a']
  const names=rows.filter(r=>r[2]===1&&r[4]===1).map(r=>editions[r[0]][1])
  assert.ok(names.includes('Commentary of the Rosh on Nedarim'))
  assert.ok(names.includes('Rashba on Nedarim'))
  assert.ok(rows.some(r=>r[4]===3))
})
