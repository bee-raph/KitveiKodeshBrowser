// Offline build. Only measurements and one-way word fingerprints enter public/.
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,writeFileSync,copyFileSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import '../public/catalog.js'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const db=new DatabaseSync(process.env.SHASS_DB||'layouts/vilna.sqlite3',{readOnly:true})
const select=sql=>db.prepare(sql)
const pages=select('SELECT id,ref,width,height FROM pages ORDER BY id').all()
const refs=new Set(pages.map(p=>p.ref))
const index=s=>2*parseInt(s)+Number(s.endsWith('b'))
for(const [book,,first,last] of shassCatalog){
  for(let i=index(first);i<=index(last);i++){
    const ref=book+' '+Math.floor(i/2)+'ab'[i%2]
    if(!refs.delete(ref)) throw Error('Missing '+ref)
  }
}
if(refs.size)throw Error('Unexpected references: '+[...refs])
const frame=select('SELECT x,y,w,h FROM opening_frames WHERE page_id=?')
const printed=select(`SELECT p.seq,p.x0,p.y0,p.x1,p.y1,l.role,l.confidence,r.first_key,r.last_key
 FROM printed_lines p LEFT JOIN line_roles l ON p.page_id=l.page_id AND p.seq=l.printed_seq
 LEFT JOIN raster_keys r ON p.page_id=r.page_id AND p.seq=r.printed_seq
 WHERE p.page_id=? ORDER BY p.seq`)
const links=select(`SELECT f.printed_seq,f.source_seq,s.x0,s.y0,s.x1,s.y1,s.first_key,s.last_key
 FROM fragment_links f JOIN lines s ON s.page_id=f.page_id AND s.seq=f.source_seq
 WHERE f.page_id=? ORDER BY f.printed_seq,f.source_seq`)

function median(values){
  values.sort((a,b)=>a-b)
  return (values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2
}
function findCue(rows,width){
  const main=rows.filter(a=>a.role==='gemara'&&a.x1-a.x0>width*.085)
  if(!main.length)return
  const h=median(main.map(a=>a.y1-a.y0))
  const sorted=rows.slice().sort((a,b)=>a.y0-b.y0)
  for(const c of sorted.slice().reverse()){
    const l=c.x0,w=c.x1-l,y=(c.y0+c.y1)/2
    if(w<=.35*h||w>=5.5*h||l<=.11*width||l>=.54*width||c.y1-c.y0<=.29*h||c.y1-c.y0>=1.5*h)continue
    const above=sorted.find(g=>{
      const dy=y-(g.y0+g.y1)/2
      return dy>.58*h&&dy<1.65*h&&l-g.x0>.95*h&&l-g.x0<2.05*h&&g.x1-g.x0>h&&
        (g.role==='gemara'||main.some(m=>y>m.y0&&y-m.y0<4.5*h&&Math.abs(m.x0-g.x0)<h*.55))
    })
    if(!above)continue
    const edge=above.x0
    if(sorted.some(t=>t!==c&&Math.abs((t.y0+t.y1)/2-y)<.52*h&&t.x1>edge+h*.3&&t.x0<edge+width*.19))continue
    const later=main.filter(g=>g.y0>y)
    if(later.length<=2&&!later.some(g=>g.y0<y+2*h&&Math.abs(g.x0-edge)<h*.5))return c
  }
}

// A Vilna commentary catchword sits about 14 PDF points inside the
// left edge, one baseline below the column. Include unclassified ink.
function findSideCues(rows,mainCue){
  const side=rows.filter(r=>r.role==='rashi'||r.role==='tosafot')
  const center=r=>(r.y0+r.y1)/2
  const found=new Map()
  for(const c of rows){
    const y=center(c),w=c.x1-c.x0,h=c.y1-c.y0
    if(c===mainCue||w<3||w>40||h<3||h>16)continue
    const above=side.filter(r=>{
      const dy=y-center(r),inset=c.x0-r.x0
      return dy>5.5&&dy<23.5&&inset>=11.5&&inset<=17&&r.x1-r.x0>25
    }).sort((a,b)=>Math.abs(y-center(a)-10)-Math.abs(y-center(b)-10))[0]
    if(!above)continue
    const left=above.x0
    const aligned=r=>Math.abs(r.x0-left)<2.5&&r.x1-left>45
    if(side.filter(r=>aligned(r)&&center(r)<y&&center(r)>y-45).length<2)continue
    if(rows.some(r=>r!==c&&Math.abs(center(r)-y)<4.5&&r.x1>left+2&&r.x0<left+88))continue
    if(side.some(r=>aligned(r)&&center(r)>y&&center(r)<y+30&&r.role===above.role&&
      Math.abs(r.x1-above.x1)<12&&!(c.first_key&&key(c.first_key)===key(c.last_key))))continue
    found.set(c,{left:c.x0,centerY:y,width:w,columnLeft:above.x0,lineCenterY:center(above),role:above.role})
  }
  return found
}

const roles={gemara:0,rashi:1,tosafot:2,other:-1}
const key=bytes=>bytes&&Buffer.from(bytes).toString('hex')
function measurePage({id,ref,width,height}){
  const opening=frame.get(id)
  const rows=printed.all(id)
  if(!rows.length||rows.some((r,i)=>r.seq!==i||!Object.hasOwn(roles,r.role)))throw Error('Incomplete '+ref)
  if(ref==='Kiddushin 19a'){
    // The first Tosafot baseline was joined to a marginal note. Below
    // Rashi the Gemara widens, then Tosafot takes the entire footer.
    for(const row of rows){
      if(row.seq===6)Object.assign(row,{x0:112,role:'tosafot',first_key:null,last_key:null})
      if(row.seq===213)row.role='other'
      if(row.seq===214)Object.assign(row,{x0:413,last_key:null})
      if(row.seq===227)row.role='gemara'
      if(row.y0>573&&row.x0>105&&row.x1<525)row.role='tosafot'
    }
  }
  // The opening Mishnah is one wide line below the Hadran. The
  // smaller line below it is a commentary, not the Mishnah.
  if(ref==='Keritot 17a'){
    Object.assign(rows[301],{role:'gemara',x0:139,last_key:null})
    rows[303].role='other'
    rows[315].role='tosafot'
  }
  const cue=findCue(rows,width)
  // Rashi ends at לקרובים. The last two lines of Tosafot continue
  // across the gutter below that catchword, ending above שאינו.
  if(ref==='Kiddushin 19b'){
    for(const row of rows)if(row.y0>697)row.role='tosafot'
  }
  const sideCues=findSideCues(rows,cue)
  const sources=rows.map(()=>[])
  for(const f of links.all(id))sources[f.printed_seq].push(f)
  const lines=[],supplement=[]
  for(const r of rows){
    const {x0:l,x1:right,y0,y1,confidence}=r,y=(y0+y1)/2,k=roles[r.role]
    if(cue===r||sideCues.has(r))continue
    if(opening){
      const {x,y:top,w,h}=opening
      if(y>=top-2&&y<=top+h+2&&(l+right)/2>=x-3&&(l+right)/2<=x+w+3)continue
      if(y<top+h&&k===0)continue
    }
    const extra=k===-1&&(!ref.startsWith('Nedarim ')||right-l<.22*width||y<.45*height)
    if(extra&&(!recovery.has(ref)||right-l<.145*width))continue
    const fs=sources[r.seq]
    const first=[],last=[]
    for(const f of r.first_key?[r]:fs){
      const cy=(f.y0+f.y1)/2
      if(cy<y0||cy>y1)continue
      if(f.first_key&&f.x1>=l-3&&f.x1<=right+3)first.push([f.x1,key(f.first_key)])
      if(f.last_key&&f.x0>=l-3&&f.x0<=right+3)last.push([f.x0,key(f.last_key)])
    }
    const sort=([x,k],[y,v])=>x-y||k.localeCompare(v)
    const start=first.sort(sort).at(-1)?.[1],end=last.sort(sort)[0]?.[1]
    const keys=new Set([...first,...last].map(e=>e[1]))
    keys.delete(start);keys.delete(end)
    const target=extra?supplement:lines
    target.push({
      left:l,right,centerY:y,height:y1-y0,role:r.role,confidence,
      firstKey:start??null,lastKey:end??null,sources:fs.map(f=>f.source_seq),
      ...(keys.size?{extraKeys:[...keys]}:{})
    })
  }
  if(ref==='Arakhin 33a'){
    // The first line is all Rashi. Tosafot starts at אלא on the left
    // and ends before the Gemara widens at ונביא מתנבא.
    const top=lines.filter(r=>r.centerY<70).sort((a,b)=>a.left-b.left)
    const right=top.at(-1)
    Object.assign(right,{left:top[0].left,lastKey:top[0].lastKey,role:'rashi',
      sources:top.flatMap(r=>r.sources)})
    for(const part of top.slice(0,-1))lines.splice(lines.indexOf(part),1)
    for(const line of lines)if(line.role==='tosafot'&&Math.abs(line.centerY-254)<3)line.role='gemara'
  }
  if(ref==='Kiddushin 19a'){
    // Join the split Rashi ending so the indented וכי is recognized
    // as a catchword. The last Tosafot line spans the whole page.
    const footer=lines.find(r=>r.sources.includes(351)&&r.left<200)
    const right=lines.find(r=>r.sources.includes(351)&&r.left>400)
    footer.right=right.right
    footer.firstKey=right.firstKey
    lines.splice(lines.indexOf(right),1)
  }
  if(ref==='Makkot 7a'){
    // The extracted box covers only the middle of הדרן עלך כיצד העדים.
    const heading=lines.find(r=>r.role==='gemara'&&Math.abs(r.centerY-565)<2)
    Object.assign(heading,{left:326,right:437,firstKey:null,lastKey:null})
  }
  // These fragments share the Gemara baseline below the Rashi catchword.
  if(ref==='Berakhot 40a')for(const line of lines){
    if(line.sources.some(id=>[428,433,498,503].includes(id)))line.role='gemara'
  }
  if(ref==='Kiddushin 19b'){
    // Join the fragments before margin voting can split this baseline.
    const band=lines.filter(r=>r.centerY>700&&r.centerY<707)
    const left=band.find(r=>r.sources.includes(343))
    const right=band.reduce((a,b)=>a.right>b.right?a:b)
    Object.assign(left,{right:right.right,firstKey:right.firstKey})
    for(const r of band)if(r!==left)lines.splice(lines.indexOf(r),1)
  }
  if(!lines.length)throw Error('Empty '+ref)
  lines.push(...supplement)
  if(ref==='Niddah 31a'){
    // OCR joined the main text to Rashi. The first three centerlines
    // were remeasured from the 4x ink projection between x=236 and 402.
    for(const row of lines){
      if(row.sources.includes(51))Object.assign(row,{left:236,right:401,centerY:118.125})
      if(row.sources.includes(62))Object.assign(row,{left:236,right:401,centerY:128.625,
        role:'gemara',firstKey:null,lastKey:null})
      if(row.sources.includes(44)||row.sources.includes(48))Object.assign(row,{left:414,right:519,
        role:'rashi',firstKey:null,lastKey:null})
    }
    lines.push({left:236,right:401,centerY:106.875,height:9,role:'gemara',confidence:.9,
      firstKey:null,lastKey:null,sources:[]})
  }
  return {ref,width,sideCues:sideCues.size?[...sideCues.values()]:undefined,frame:opening&&{left:opening.x,top:opening.y,width:opening.w,height:opening.h},
    cue:cue&&{left:cue.x0,centerY:(cue.y0+cue.y1)/2,width:cue.x1-cue.x0,bottom:cue.y1},lines}
}

buildSync({entryPoints:['node_modules/blakejs/blake2b.js'],bundle:true,globalName:'Blake',outfile:'public/blake.js'})
copyFileSync('node_modules/blakejs/LICENSE','public/blake-LICENSE.txt')
// Fonts embedded for file:// readers, where adjacent font files can fail CORS.
const faces=readFileSync('public/reader.css','utf8').match(/@font-face\{[^}]+\}/g)
writeFileSync('public/local-fonts.js',`if(location.protocol==='file:'){
  const style=document.createElement('style')
  style.textContent=${JSON.stringify(faces.join('\n').replace(/url\((fonts\/[^)]+)\)/g,(_,file)=>
    'url(data:font/ttf;base64,'+readFileSync('public/'+file).toString('base64')+')'))}
  document.head.append(style)
}\n`)
mkdirSync('public/geometry',{recursive:true})
const chapterRows=JSON.parse(readFileSync('scripts/chapter-rows.json','utf8'))
const diagrams=JSON.parse(readFileSync('scripts/diagrams.json','utf8'))
const balance=JSON.parse(readFileSync('scripts/line-balance.json','utf8'))
const footer=JSON.parse(readFileSync('scripts/footer-rows.json','utf8'))
const flow=JSON.parse(readFileSync('scripts/print-flow.json','utf8'))
const recoveryLayouts=JSON.parse(readFileSync("scripts/scan-recovery.json","utf8"))
const columns=JSON.parse(readFileSync("scripts/columns.json","utf8"))
const recovery=new Set(JSON.parse(readFileSync("scripts/recovery-pages.json","utf8")))
const ocr=JSON.parse(readFileSync("scripts/ocr-edges.json","utf8"))
const ink=JSON.parse(readFileSync("scripts/ink-widths.json","utf8"))
const repairs=JSON.parse(readFileSync("scripts/edge-repairs.json","utf8"))
let bytes=0,largest=0,cues=0,frames=0
for(const page of pages){
  if(process.env.COLUMNS_ONLY&&!columns[page.ref]&&!recoveryLayouts[page.ref])continue
  if(process.env.RECOVER_ONLY&&!ink[page.ref]&&!ocr[page.ref]&&!recovery.has(page.ref)&&!/^(Niddah|Horayot|Nedarim) /.test(page.ref))continue
  const data=measurePage(page)
  if(columns[page.ref])data.columns=columns[page.ref]
  const correction=recoveryLayouts[page.ref]
  if(correction){
    if(correction.columns)data.columns={...data.columns,...correction.columns}
    if(correction.coverage)data.coverage=correction.coverage
    if(correction.readingOrder)data.readingOrder=correction.readingOrder
  }
  if(repairs[page.ref])data.repairs=repairs[page.ref]
  if(ink[page.ref])data.ink=ink[page.ref]
  if(ocr[page.ref])data.ocr=ocr[page.ref]
  if(flow[page.ref])data.flow=flow[page.ref]
  if(diagrams[page.ref])data.diagrams=diagrams[page.ref]
  if(balance[page.ref])data.balance=balance[page.ref]
  if(footer[page.ref])data.footer=footer[page.ref]
  if(chapterRows[page.ref])data.chapterRows=chapterRows[page.ref]
  if(data.cue)cues++
  if(data.frame)frames++
  const json=JSON.stringify(data,null,2)+'\n'
  writeFileSync('public/geometry/'+page.ref.replaceAll(' ','_')+'.json',json)
  bytes+=json.length
  largest=Math.max(largest,json.length)
}
db.close()
console.log({pages:pages.length,frames,cues,bytes,largest})
