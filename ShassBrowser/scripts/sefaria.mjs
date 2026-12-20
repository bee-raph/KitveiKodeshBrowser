// Build-time only. Use the MongoDB tools inside the network-isolated container.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync,createWriteStream,readFileSync,createReadStream} from 'node:fs'
import '../public/catalog.js'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))

async function* documents(collection,query,fields){
  const child=spawn('docker',['exec','shass-sefaria-mongo','mongoexport','--quiet',
    '--db','sefaria','--collection',collection,'--query',JSON.stringify(query),'--fields',fields],
    {stdio:['ignore','pipe','inherit']})
  const done=once(child,'close')
  for await(const line of createInterface({input:child.stdout,crlfDelay:Infinity})){
    if(line)yield JSON.parse(line)
  }
  const [code]=await done
  if(code!==0)throw Error('Failed to export '+collection)
}

const transcriptions=JSON.parse(readFileSync('scripts/vilna-transcriptions.json','utf8'))
const books=shassCatalog.map(([book])=>book)
const titles=books.flatMap(book=>[book,'Rashi on '+book,'Tosafot on '+book])
const manuscriptPages=new Set(JSON.parse(readFileSync('scripts/manuscript-pages.json','utf8')))
titles.push('Ktav Yad Rashi on Menachot','Ktav Yad Rashi on Bekhorot','Rabbeinu Gershom on Makkot')
titles.push('Rashbam on Menachot','Rashbam on Bava Batra','Ran on Nedarim','Mefaresh on Tamid','Rashbam on Pesachim')
const query={language:'he',title:{$in:titles}}
const fields='title,versionTitle,license,priority,versionTitleInHebrew,attribution,versionNotes,language'
if(process.argv.includes('--versions')){
  for await(const doc of documents('texts',query,fields))console.log(JSON.stringify(doc))
  process.exit(0)
}

const archive='.sefaria/export'
const stem=title=>title.replaceAll(' ','_')
const titlePattern='^('+titles.join('|')+') [0-9]+[ab](?:$|:|-)'
if(process.argv.includes('--extract')){
  mkdirSync(archive,{recursive:true})
  const exported=new Set()
  const filter={...query,versionTitle:{$in:['William Davidson Edition - Vocalized Aramaic','Vilna Edition','Wikisource Ktav Yad Rashi']}}
  for await(const doc of documents('texts',filter,fields+',chapter')){
    const name=archive+'/'+stem(doc.title)+'.json'
    if(!titles.includes(doc.title)||exported.has(doc.title))throw Error('Unexpected or duplicate edition '+doc.title)
    exported.add(doc.title)
    writeFileSync(name,JSON.stringify(doc))
  }
  console.log('Extracted Hebrew editions')
  const both={'refs.0':{$regex:titlePattern},'refs.1':{$regex:titlePattern}}
  const output=createWriteStream(archive+'/links.jsonl')
  let count=0
  for await(const {refs,type} of documents('links',both,'refs,type')){
    if(!output.write(JSON.stringify({refs,type})+'\n'))await once(output,'drain')
    count++
  }
  output.end()
  await once(output,'finish')
  console.log('Extracted',count,'interlinks')
}

// Index both endpoints. Retain range references and the original link types.
const links=new Map()
const pageOf=ref=>ref.match(/^(?:.*? on )?(.+? \d+[ab])(?:$|:|-)/)?.[1]
for await(const line of createInterface({input:createReadStream(archive+'/links.jsonl')})){
  const link=JSON.parse(line)
  for(const ref of new Set(link.refs.map(pageOf))){
    if(!links.has(ref))links.set(ref,[])
    links.get(ref).push(link)
  }
}
const out='public/texts'
mkdirSync(out,{recursive:true})
const source=title=>JSON.parse(readFileSync(archive+'/'+stem(title)+'.json','utf8'))
const leaf=s=>parseInt(s)*2-2+Number(s.endsWith('b'))
const label=i=>Math.floor(i/2)+1+'ab'[i%2]
const editions={},counts={pages:0,segments:0,comments:0,links:0,bytes:0,maxBytes:0}
const licenses=new Set(['Public Domain','CC-BY-NC','CC-BY-SA'])
function getEdition(title){
  const {chapter,_id,...metadata}=source(title)
  if(!licenses.has(metadata.license)||metadata.title!==title)throw Error('Check edition '+title)
  delete metadata.versionSource
  if(metadata.versionNotes)metadata.versionNotes=metadata.versionNotes.replace(/<[^>]*>/g,'')
  editions[title]={...metadata,id:_id.$oid}
  return chapter
}
function comments(title,index,chapter){
  const result=[]
  for(const [i,group] of (chapter[index]||[]).entries()){
    for(const [j,he] of group.entries()){
      if(he?.trim())result.push({ref:title+' '+label(index)+':'+(i+1)+':'+(j+1),he})
    }
  }
  return result
}

// The Vilna overflow on Nazir 33b is indexed under the original passages.
// Retain their real references. Bounds are based on the printed edge keys.
function nazirOverflow(chapter){
  const parts=[]
  for(const [index,start,end] of [[61,2,9],[62,2,11],[63,2,5]]){
    for(const part of comments('Tosafot on Nazir',index,chapter)){
      const [,i,j]=part.ref.split(':')
      if(+i-1<start||+i-1>end||index===61&&+i===10&&+j>2)continue
      if(!parts.length)part.skip=30
      parts.push(part)
    }
  }
  const ending=comments('Tosafot on Nazir',63,chapter).find(c=>c.ref.endsWith(':10:1'))
  parts.push({...ending,limit:7})
  return parts
}

for(const [book,,start,end] of shassCatalog){
  const gemara=getEdition(book)
  const authors=book==='Tamid'?['Mefaresh']:['Rashi','Tosafot']
  if(['Bava Batra','Pesachim'].includes(book))authors.push('Rashbam')
  if(book==='Nedarim')authors.push('Ran')
  const chapters=authors.map(author=>{
    const title=author+' on '+book
    return [title,getEdition(title)]
  })
  const supplement=book==='Makkot'?'Rabbeinu Gershom on Makkot':'Ktav Yad Rashi on '+book
  const extra=titles.includes(supplement)?getEdition(supplement):null
  const name=i=>book+' '+label(i)
  for(let i=leaf(start);i<=leaf(end);i++){
    const ref=name(i),he=gemara[i]||[]
    const commentary=chapters.flatMap(([title,chapter])=>comments(title,i,chapter))
    if(extra&&(book==='Makkot'||manuscriptPages.has(ref)))commentary.push(...comments(supplement,i,extra))
    if(transcriptions[ref]){
      // Makkot 9b has three indexed comments surrounding a gap in the print order.
      const known=ref==='Makkot 9b'?['8:1','18:1','19:1']:[]
      const indexed=commentary.filter(c=>c.ref.startsWith('Tosafot on '))
      if(indexed.length!==known.length||indexed.some(c=>!known.includes(c.ref.split(':').slice(1).join(':'))))
        throw Error('Check the Vilna transcription against newly available Tosafot on '+ref)
      commentary.push(...transcriptions[ref])
    }
    const data={ref,prev:i>leaf(start)?name(i-1):null,next:i<leaf(end)?name(i+1):null,
      he,commentary,links:links.get(ref)||[]}
    // The Vilna supplement on 13a prints the complete Rashbam edition,
    // whose Sefaria anchors point to the two preceding amudim.
    if(ref==='Menachot 13a'){
      const title='Rashbam on Menachot',chapter=getEdition(title)
      data.printedRashbam=['12a','12b'].flatMap(side=>comments(title,leaf(side),chapter))
    }
    if(ref==='Nazir 33b')data.overflow=nazirOverflow(chapters[1][1])
    if(!he.some(Boolean)&&!data.overflow?.length)throw Error('Missing '+ref)
    if(!he.every(s=>typeof s==='string'))throw Error('Malformed '+ref)
    const json=JSON.stringify(data,null,2)+'\n'
    writeFileSync(out+'/'+stem(ref)+'.json',json)
    counts.pages++
    counts.comments+=commentary.length
    counts.segments+=he.filter(Boolean).length
    counts.links+=data.links.length
    counts.bytes+=Buffer.byteLength(json)
    counts.maxBytes=Math.max(counts.maxBytes,Buffer.byteLength(json))
  }
}
writeFileSync('public/editions.json',JSON.stringify({
  source:'Sefaria',generation:'1797558557113787',md5:'92af77ae570516b792d5e8c511eec488',
  archive:'https://storage.googleapis.com/sefaria-mongo-backup/dump_small.tar.gz',
  changes:'Hebrew editions split by amud, HTML retained. Optional removal of vowel marks and reflow in the reader.',
  editions
},null,2)+'\n')
console.log(counts)
