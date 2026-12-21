import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import '../public/catalog.js'
import '../public/alignment.js'

const file=path=>readFileSync('public/'+path,'utf8')
test('text files cover every layout and preserve segment and commentary references',()=>{
  const files=readdirSync('public/texts')
  assert.deepEqual(files.sort(),readdirSync('public/geometry').filter(f=>f.endsWith('.json')).sort())
  const editions=JSON.parse(file('editions.json')).editions
  let comments=0,segments=0,manuscript=0
  for(const name of files){
    const data=JSON.parse(file('texts/'+name))
    assert.equal(data.ref.replaceAll(' ','_')+'.json',name)
    assert.ok(data.he.some(Boolean)||data.overflow?.length)
    segments+=data.he.filter(Boolean).length
    for(const c of data.commentary){
      const [,author,base,i]=c.ref.match(/^(.+) on (.+ \d+[ab]):(\d+):\d+$/)
      assert.equal(base,data.ref)
      assert.ok(+i>0&&+i<=data.he.length)
      assert.ok(editions[author+' on '+base.replace(/ \d+[ab]$/,'')]?.license)
      if(author==='Ktav Yad Rashi')manuscript++
      else if(c.source!=='Vilna scan')comments++
    }
    assert.ok(data.links.every(l=>l.refs.length===2&&l.refs.some(ref=>ref.includes(data.ref))))
  }
  assert.equal(manuscript,1177)
  assert.equal(comments,150303)
  assert.equal(segments,81793)
})

test('page, neighbor and commentary references work with only local file access',async()=>{
  const context={VilnaLayout,location:{protocol:'http:'},fetch:async(path,options)=>{
    assert.match(path,/^texts\/[a-zA-Z_]+_\d+[ab]\.json$/)
    assert.equal(options.mode,'same-origin')
    assert.equal(options.redirect,'error')
    return new Response(file(path))
  }}
  runInNewContext(file('static.js'),context)
  const signal=new AbortController().signal
  const data=await context.loadText('Berakhot 2a',signal)
  assert.equal((await context.loadText(data.next,signal)).prev,data.ref)
  for(const author of ['Rashi','Tosafot']){
    const ref=author+' on Berakhot 2a:1:1'
    assert.ok(data.commentary.find(c=>c.ref===ref)?.he)
    assert.ok(data.links.some(l=>l.refs.includes(ref)&&l.refs.includes('Berakhot 2a:1')))
  }
  await assert.rejects(context.loadText('../external 2a',signal))
  assert.doesNotMatch(file('reader.js')+file('static.js'),/\/api\/texts/)
})

test('scan margins and Sefaria sources are addressable on every amud',()=>{
  const files=readdirSync('public/margins').filter(name=>name.endsWith('.json')).sort()
  assert.deepEqual(files,readdirSync('public/texts').filter(name=>name.endsWith('.json')).sort())
  const counts={masoret:0,ein:0,verses:0,chananel:0}
  for(const name of files){
    const data=JSON.parse(file('margins/'+name))
    assert.equal(data.ref.replaceAll(' ','_')+'.json',name)
    assert.ok(data.scan.width>0&&data.scan.height>0)
    for(const side of [data.scan.left,data.scan.right]){
      if(!side)continue
      assert.ok(side.end>side.x,name)
      for(const {kind,rows} of side.regions){
        assert.ok(Object.hasOwn(counts,kind))
        assert.ok(rows.every((y,i)=>y>=0&&(!i||y>rows[i-1])),name)
      }
    }
    for(const key of Object.keys(counts)){
      if(data[key]?.length)counts[key]++
      for(const item of data[key]||[]){
        assert.ok(item.ref&&item.anchors.every(a=>a.split(':')[0]===data.ref))
        if(key!=='chananel')assert.match(item.label,/[א-ת]/)
        if(key==='chananel'||key==='verses')assert.match(item.text,/[א-ת]/)
        if(key==='verses')assert.match(item.text,/[\u05b0-\u05bb]/u,item.ref)
      }
    }
  }
  assert.deepEqual(counts,{masoret:5106,ein:5021,verses:3792,chananel:1900})
  const megillah=JSON.parse(file('margins/Megillah_30a.json'))
  const kings=megillah.verses.find(v=>v.ref==='II Kings 12:1-22')
  assert.equal(kings.label,'מלכים ב יב:א-כב')
  assert.match(kings.text,/וַיִּמְלֹךְ אֲמַצְיָה בְנוֹ תַּחְתָּיו׃$/)
  const berakhot=JSON.parse(file('margins/Berakhot_2a.json'))
  assert.match(berakhot.verses.find(v=>v.ref==='Genesis 1:5').text,/וַיִּקְרָא/)
  assert.ok(berakhot.ein.some(x=>x.label.includes('טור')))
  const pesachim=JSON.parse(file('margins/Pesachim_2a.json'))
  assert.ok(pesachim.scan.left.regions.some(r=>r.kind==='chananel'))
  assert.ok(pesachim.chananel[0].anchors.includes('Pesachim 2a:1'))
})

test('Gemara reference signs resolve to words and corresponding margin entries',()=>{
  const counts={scan:0,reviewed:0,quotation:0,segment:0}
  for(const name of readdirSync('public/margins').filter(name=>name.endsWith('.json'))){
    const d=JSON.parse(file('margins/'+name))
    const base=JSON.parse(file('texts/'+name)).he
    const keys=new Set()
    for(const {kind,sign,segment,word,items,method} of d.signs){
      assert.ok(['masoret','ein','verses'].includes(kind))
      assert.ok(!keys.has(kind+sign),name)
      keys.add(kind+sign)
      assert.match(sign,kind==='verses'?/^\d+$/:/^[א-ת]+$/)
      const words=base[segment-1].replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').split(/\s+/).filter(t=>/[א-ת]/.test(t.normalize('NFKD')))
      assert.ok(words[word],name)
      assert.ok(items.length&&items.every(i=>d[kind][i]?.ref),name)
      counts[method]++
    }
  }
  assert.ok(counts.scan>9000&&counts.reviewed>=15&&counts.quotation>10000)
  const page=JSON.parse(file('margins/Berakhot_2a.json'))
  assert.deepEqual(page.signs.filter(s=>s.kind==='ein').map(s=>s.sign),[...'אבגדהוז'])
  assert.deepEqual(page.signs.filter(s=>s.kind==='verses').map(s=>page.verses[s.items[0]].ref),
    ['Deuteronomy 6:7','Genesis 1:5','Leviticus 22:7'])
})
