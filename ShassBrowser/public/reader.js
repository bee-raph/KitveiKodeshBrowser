const titles = {}
const catalog = new Map()
const allPages = []
function hebrew(n){
  let text=''
  for(const [v,c] of [[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']]){
    if(n>=v){text+=c;n-=v}
  }
  return text.replace('יה','טו').replace('יו','טז')
}
const $ = s => document.querySelector(s)
const tractate=$('#tractate'), daf=$('#daf'), amud=$('#amud'), paper=$('#paper'), sheet=$('#sheet'), view=$('#viewport')
const links=$('#links'), message=$('#message')
let entries=[], zoom=1, controller, selected, bounds
function node(tag,cls,text){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text)e.textContent=text
  return e
}
let entityDecoder
function words(raw){
  let plain=raw.replace(/<[^>]*>/g,'')
  if(plain.includes('&')){
    entityDecoder??=document.createElement('textarea')
    entityDecoder.innerHTML=plain
    plain=entityDecoder.value
  }
  return plain.split(/\s+/).filter(w=>/[א-ת]/.test(w.normalize('NFKD')))
}
function button(el,fn){
  el.tabIndex=0
  el.setAttribute('role','button')
  el.onclick=fn
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}}
}
function unpointed(text){
  return text.normalize('NFKD').replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g,'')
}
function display(text){
  return $('#vowels').checked ? text : unpointed(text)
}

// Some editions include a section marker only in the base text. Reuse
// that token in Rashi without shifting the API's Sefaria word offsets.
function markGemaraTransitions(){
  const inner=entries.filter(r=>r.k===1 && r.i>=0 && r.i<10000)
  let pending=null
  for(const section of entries){
    if(section.k)break
    const first=unpointed(section.text[0])
    if(/^מתני[׳'’]/.test(first))pending=null
    if(/^גמ[׳'’]$/.test(first))pending=section.text[0]
    if(!pending)continue
    const comment=inner.find(r=>r.i===section.i)
    if(!comment)continue
    if(!/^גמ[׳'’]/.test(unpointed(comment.text[0]))){
      comment.marker=pending
      comment.elements[0]?.prepend(node('b','section-marker',display(pending)))
    }
    pending=null
  }
}
$('#vowels').checked=false
$('#vowels').onchange=()=>{
  if(!entries.length)return
  for(const r of entries)for(const el of r.elements){
    for(const word of el.children){
      if(word.classList.contains('section-marker')){
        if(r.marker)word.textContent=display(r.marker)
      }else if(!word.hasAttribute('data-printed'))word.textContent=display(r.text[+word.dataset.n])
    }
  }
  for(const r of entries)if(r.supplement)r.supplement.textContent=display(r.text.join(' '))
  for(const cue of sheet.querySelectorAll('.catchword'))cue.textContent=display(cue.dataset.word)
  addSheetChoices()
  choose(selected)
  size()
}
const passageMenu=$('#passageMenu')
// Line fragments use independent, positioned spans. Preserve actual spaces
// and RTL source order for selections that cross a scanned line boundary.
function selectedText(){
  const selection=getSelection()
  if(!selection.rangeCount||selection.isCollapsed)return ''
  const range=selection.getRangeAt(0)
  if(!sheet.contains(range.commonAncestorContainer))return selection.toString()
  const nodes=[...sheet.querySelectorAll('[data-n]')].filter(el=>range.intersectsNode(el))
  return nodes.map(el=>{
    const part=range.cloneRange()
    if(!el.contains(range.startContainer))part.setStartBefore(el)
    if(!el.contains(range.endContainer))part.setEndAfter(el)
    return part.toString()
  }).filter(Boolean).join(' ')||selection.toString()
}
document.addEventListener('copy',event=>{
  const selection=getSelection()
  if(!selection.isCollapsed&&sheet.contains(selection.anchorNode)&&sheet.contains(selection.focusNode)&&event.clipboardData){
    event.clipboardData.setData('text/plain',selectedText())
    event.preventDefault()
  }
})
sheet.addEventListener('contextmenu',event=>{
  const line=event.target.closest('.line')
  if(!line||!passageMenu.showPopover)return
  event.preventDefault()
  const link=passageMenu.querySelector('a')
  const selection=selectedText()
  $('#mfContext').onclick=()=>openMefarshim(line.entry.anchor)
  const copy=passageMenu.querySelector('.copy')
  copy.textContent=selection?ReaderUI.t('העתקת הבחירה'):ReaderUI.t('העתקת הקטע')
  copy.onclick=()=>{
    closePassageMenu()
    copyText(selection||display(line.entry.text.join(' ')))
  }
  const ref=(line.entry.transcribed?line.entry.anchor:line.entry.ref).replaceAll(' ','_').replace(/_(\d+[ab]):(\d+)$/,'.$1.$2')
  link.href='https://www.sefaria.org/'+ref+'?lang=he&with=Commentary'
  passageMenu.showPopover()
  const rect=line.getBoundingClientRect()
  const x=event.clientX||rect.right,y=event.clientY||rect.bottom
  passageMenu.style.left=Math.max(6,Math.min(x,innerWidth-passageMenu.offsetWidth-6))+'px'
  passageMenu.style.top=Math.max(6,Math.min(y,innerHeight-passageMenu.offsetHeight-6))+'px'
  copy.focus({preventScroll:true})
})
function closePassageMenu(){
  if(passageMenu.showPopover&&passageMenu.matches(':popover-open'))passageMenu.hidePopover()
}
view.addEventListener('scroll',closePassageMenu)
window.addEventListener('resize',closePassageMenu)
const authorLabels={'Rabbeinu Gershom':ReaderUI.t('רבינו גרשום'),'Ktav Yad Rashi':ReaderUI.t('רש״י כת״י'),Rashi:ReaderUI.t('רש״י'),Rashbam:ReaderUI.t('רשב״ם'),Mefaresh:ReaderUI.t('המפרש'),Tosafot:ReaderUI.t('תוספות'),Ran:ReaderUI.t('ר״ן')}
let pageLinks=[]
function appendReferences(item,family){
  const refs=new Set(family.map(r=>r.ref))
  const targets=new Set()
  for(const {refs:pair} of pageLinks){
    if(!pair.some(ref=>ref===item.ref||ref===item.anchor))continue
    for(const ref of pair)if(!refs.has(ref))targets.add(ref)
  }
  if(item.anchor&&!refs.has(item.anchor))targets.add(item.anchor)
  for(const target of targets){
    const match=target.match(/^(?:(.+?) on )?(.+? \d+[ab])(?::(\d+))?(?::(\d+))?/)
    if(!match||!Object.hasOwn(titles,match[2]))continue
    const [,author,name,segment,comment]=match
    const title=[authorLabels[author],titles[name],segment&&ReaderUI.t('קטע ')+segment,comment&&ReaderUI.t('פירוש ')+comment].filter(Boolean)
    const button=node('button','more reference',title.join(' · '))
    button.onclick=async()=>{
      if(name!==currentPage())await setPage(name)
      if(name!==currentPage()||paper.hidden)return
      const other=entries.find(r=>r.ref===target)||entries.find(r=>!r.k&&r.i===Number(segment)-1)
      choose(other)
      other?.elements[0]?.scrollIntoView({block:'center',inline:'nearest'})
    }
    links.append(button)
  }
}
function choose(item){
  closePassageMenu()
  selected=item
  const paint=highlight.checked&&item
  Margins.mark(paint?.anchor)
  links.replaceChildren()
  const family=entries.filter(r=>r.anchor===item?.anchor)
  for(const r of entries){
    for(const el of r.elements){
      el.classList.toggle('active',!!paint&&family.includes(r))
      el.classList.toggle('picked',!!paint&&r===item && !!r.k)
      if(!r.k)for(const word of el.children){
        const [a,b]=item?.phrase||[]
        word.style.background=paint&&family.includes(r)&&+word.dataset.n>=a&&+word.dataset.n<b?'color-mix(in srgb, var(--color) 74%, #734300)':''
      }
    }
  }
  const missing=entries.filter(r=>!r.elements.length)
  if(!item){
    links.append(node('p','',entries.length+ReaderUI.t(' קטעים')+(missing.length?ReaderUI.t(' · ללא מיקום בדף: ')+missing.length:'')))
    if(missing.length)links.append(node('h3','',ReaderUI.t('קטעים נוספים')))
  }
  for(const r of item?family:missing){
    const box=node('div','entry '+r.type)
    box.append(node('div','label',r.label+(r.partial?ReaderUI.t(' · פירוש מלא'):r.elements.length?'':r.supplement?ReaderUI.t(' · בסוף העמוד'):ReaderUI.t(' · בחלונית בלבד'))))
    const excerpt=node('div','excerpt',display((r.marker ? r.marker+' ' : '')+r.text.join(' ')))
    excerpt.dir='rtl'
    excerpt.lang='he'
    const copy=node('button','copy',ReaderUI.t('העתקה'))
    copy.onclick=event=>{event.stopPropagation();copyText(excerpt.textContent)}
    copy.onkeydown=event=>event.stopPropagation()
    box.append(excerpt,sheetChoice(r),copy)
    button(box,()=>{
      choose(r)
      const el=r.elements[0]||entries.find(g=>!g.k&&g.ref===r.anchor)?.elements[0]
      el?.scrollIntoView({block:'center',inline:'nearest'})
    })
    const destination=r.k===2&&!r.elements.length&&(
      VilnaLayout.printedOn[r.ref]|| (r.ref==='Tosafot on Nazir 34a:4:1'?'Nazir 33a':VilnaLayout.destinations[currentPage()]))
    if(destination){
      const jump=node('button','more',ReaderUI.t('למיקום בדפוס וילנא · ')+titles[destination])
      jump.onclick=async event=>{
        event.stopPropagation()
        await setPage(destination)
        const placed=entries.find(e=>e.ref===r.ref)
        if(placed){choose(placed);placed.elements[0]?.scrollIntoView({block:'center'})}
      }
      box.append(jump)
    }
    links.append(box)
  }
  if(item)appendReferences(item,family)
  if(item&&missing.some(r=>r.i!==item.i)){
    const b=node('button','more',ReaderUI.t('הצגת קטעים ללא מיקום בדף'))
    b.onclick=()=>choose(null)
    links.append(b)
  }
  $('aside').scrollTop=0
}
function sheetChoice(r){
  const [author,base]=r.ref.includes(' on ')?r.ref.split(' on '):['',r.ref]
  const [page,...parts]=base.split(':')
  const citation=[titles[page]||page,...parts].join(':')
  const ref=r.closing?r.label+' · '+titles[r.anchor.split(':')[0]]
    :ReaderUI.en?r.ref:author?(authorLabels[author]||author)+' על '+citation:citation
  return SourceSheets.checkbox("bavli:"+r.ref,ref,()=>{
    // Keep the complete source even when the Vilna layout prints only an excerpt.
    const template=document.createElement("template")
    if(!r.fullText)return r.text.join(" ")
    template.innerHTML=r.fullText.replace(/<br\s*\/?>/gi," ")
    return template.content.textContent.replace(/\s+/g," ").trim()
  })
}
function addSheetChoices(){
  for(const r of entries){
    const word=r.elements[0]?.querySelector("[data-n]")
    if(word&&!word.querySelector(".sourceCheck"))word.prepend(sheetChoice(r))
  }
}
window.addEventListener("collectionmode",()=>{addSheetChoices();size()})
function fragment(r,chunk){
  const el=node('span','line '+r.type)
  el.entry=r
  el.chunk=chunk
  el.dataset.ref=r.ref
  el.title=r.label
  button(el,()=>choose(itemOrClear(r)))
  if(r.elements.length)el.tabIndex=-1
  r.elements.push(el)
  return el
}

// Use the actual glyph widths for rows that the endpoint matcher overfilled.
// Backward limits reserve room for the remaining words. The forward pass
// keeps every original cut that still fits and moves only whole words.
function balanceColumn(lines,scale,w,bottom){
  lines.sort((a,b)=>a[0].chunk[7]-b[0].chunk[7])
  // A dense side column must not borrow words from a separate lower block.
  const split=lines[0][0].entry.split
  if(split&&lines[0][0].chunk[7]<split){
    const start=lines.findIndex(row=>row[0].chunk[7]>=split)
    if(start>0){
      bottom=balanceColumn(lines.slice(0,start),scale,w,bottom)
      return balanceColumn(lines.slice(start),scale,w,bottom)
    }
  }
  // Reflow each chapter independently. Otherwise the width pass can
  // pull the next Mishnah back into a correctly aligned Hadran.
  if(!lines[0][0].entry.k){
    const heading=lines.findIndex(row=>VilnaLayout.isHadran(row[0].entry.text))
    if(heading>=0){
      if(heading)bottom=balanceColumn(lines.slice(0,heading),scale,w,bottom)
      return heading+1<lines.length?balanceColumn(lines.slice(heading+1),scale,w,bottom):bottom
    }
  }
  const words=[],slots=[]
  const unit=parseFloat(lines[0][0].style.fontSize)
  const gap=unit*.25
  for(const row of lines){
    row.sort((a,b)=>b.chunk[0]-a.chunk[0])
    const [left,top,,fs,,,,index]=row[0].chunk
    const width=left+row[0].chunk[2]-row.at(-1).chunk[0]
    for(const el of row){
      let marker
      for(const word of el.children){
        if(word.classList.contains('section-marker')){marker=word;continue}
        const width=word.getBoundingClientRect().width+gap+(marker?marker.getBoundingClientRect().width+gap:0)
        words.push({word,marker,width,entry:el.entry})
        marker=null
      }
    }
    // Keep the existing word allocation when a scan repair changes only
    // the printed edge. Justification uses the entire corrected width.
    const wrapWidth=row[0].chunk[9]??width
    slots.push({left:row.at(-1).chunk[0],top,width,wrapWidth,fs,index,end:words.length,extra:row[0].classList.contains("continuation")})
  }
  function reserve(limit,keepLines=false){
    let n=words.length
    for(let i=slots.length-1;i>=0;i--){
      const slot=slots[i]
      let free=slot.wrapWidth*scale/limit+gap
      const last=n
      while(n>(keepLines?i:0)&&words[n-1].width<=free)free-=words[--n].width
      if(keepLines&&last===n)return words.length
      slot.start=n
    }
    return n
  }
  // Preserve the original cuts where possible. Only relax the width
  // target when even a full column of whole words cannot fit.
  let limit=.77
  while(reserve(limit)&&limit>.6)limit-=.03
  // Some source columns are only fragments. Add readable continuation
  // lines after the printed area instead of crushing text into the last box.
  const keepLines=reserve(limit,true)===0
  if(!keepLines&&reserve(limit)){
    const last=slots.at(-1)
    let n=0
    for(const slot of slots){
      let free=slot.wrapWidth*scale/limit+gap
      while(n<words.length&&words[n].width<=free)free-=words[n++].width
      slot.end=n
    }
    while(n<words.length){
      const start=n
      let free=w*scale+gap
      while(n<words.length&&words[n].width<=free)free-=words[n++].width
      if(n===start)n++
      bottom+=unit*1.5/scale
      slots.push({left:bounds[0],top:bottom,width:w,wrapWidth:w,fs:last.fs,index:slots.length,end:n,extra:true})
    }
    reserve(limit)
  }
  const touched=new Set(words.map(v=>v.entry))
  // A Hadran may begin on the previous row and continue in its own
  // block (Bava Kamma 119b). Only replace fragments in this reflow.
  const replaced=new Set(lines.flat())
  for(const r of touched){
    for(const el of r.elements)if(replaced.has(el))el.remove()
    r.elements=r.elements.filter(el=>!replaced.has(el))
  }
  let n=0
  for(const [i,slot] of slots.entries()){
    const min=slots[i+1]?.start??words.length
    const cap=slot.wrapWidth*scale/limit+gap
    let used=0,end=n
    // Keep a word on each remaining baseline where the column allows it.
    const stop=keepLines ? words.length-(slots.length-i-1) : words.length
    while(end<stop&&used+words[end].width<=cap){
      if(end>n&&end>=min&&end>=slot.end)break
      used+=words[end++].width
    }
    if(n===end)continue
    let right=slot.left+slot.width
    while(n<end){
      const r=words[n].entry,first=+words[n].word.dataset.n
      const chunk=[0,slot.top,0,slot.fs,first,first,first,slot.index]
      if(slot.wrapWidth!==slot.width)chunk.push(0,slot.wrapWidth)
      const el=fragment(r,chunk)
      let width=0
      while(n<end&&words[n].entry===r){
        const item=words[n++]
        if(item.marker)el.append(item.marker)
        el.append(item.word)
        width+=item.width
        chunk[5]++
        if(item.word.tagName==='B')chunk[6]=chunk[5]
      }
      chunk[2]=slot.width*width/used
      chunk[0]=right-=chunk[2]
      if(slot.extra)el.classList.add('continuation')
      sheet.append(el)
    }
  }
  if(n!==words.length)throw Error('Incomplete word flow')
  for(const r of touched){
    r.elements.sort((a,b)=>a.chunk[4]-b.chunk[4])
    r.elements.forEach((el,i)=>{el.tabIndex=i?-1:0})
  }
  return bottom
}

function printedCount(el){
  return el.children.length-(el.joined||0)
}
// Fit the entire physical line as one unit. Each segment remains clickable.
function fitRows(scale,x,y,w,sizes){
  const rows=new Map()
  for(const entry of entries)for(const el of entry.elements){
    if(el.chunk[8]){
      const [left,top,width,,,,,,height]=el.chunk
      el.classList.add('opening')
      el.style.cssText='right:'+((x+w-left-width)*scale)+'px;top:'+((top-y)*scale)+'px;'+
        'width:'+width*scale+'px;height:'+height*scale+'px;font-size:'+height*scale*.49+'px'
      el.lastElementChild.style.transform='none'
      continue
    }
    const key=entry.k+','+el.chunk[1]+','+(el.chunk[7]??0)
    if(!rows.has(key))rows.set(key,[])
    rows.get(key).push(el)
  }
  // Measure pitch separately for the main text and the commentary.
  // Keep every line on its scanned center, even when the font changes.
  const main=[],side=[]
  for(const k of [0,1,2,3,4]){
    const lines=[...rows.values()].map(row=>row[0]).filter(el=>el.entry.k===k)
      .sort((a,b)=>a.chunk[1]-b.chunk[1])
    const pitches=k ? side : main
    for(let i=1;i<lines.length;i++){
      const delta=lines[i].chunk[1]-lines[i-1].chunk[1]
      const fs=lines[i].chunk[3]
      if(delta>.65*fs && delta<1.55*fs)pitches.push(delta)
    }
  }
  const medianPitch=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
  const mainPitch=medianPitch(main),sidePitch=medianPitch(side)
  // Mekorot Vilna uses 15 units of type per 17 units of line height.
  // Leave more white space around Rashi letters without moving baselines.
  const mainSize=sizes?.mainSize??mainPitch*15/17
  const sideSize=sizes?.sideSize??sidePitch*.72
  for(const row of rows.values())for(const el of row){
    const {type,k}=el.entry
    const [,top,,fs]=el.chunk
    const font=prefs[type].font
    const factor={Vilna:1,Romm:1.04,Rashi:.95,LegacyRashi:.95,Frank:1,Arial:.92}[font]
    const size=k ? Math.min(sideSize || fs*.72,fs*.74)*factor/.95
                 : font==='Vilna' && mainSize ? mainSize : fs*factor
    el.style.cssText='display:flex;width:max-content;transform:none;top:'+((top-y)*scale)+'px;font-size:'+size*scale+'px'
  }
  // Read sizes before writing positions to avoid repeated browser layouts.
  const widths=new Map()
  for(const row of rows.values())for(const el of row)widths.set(el,el.getBoundingClientRect().width)
  for(const el of sheet.querySelectorAll('.opening')){
    const word=el.lastElementChild
    const fit=el.getBoundingClientRect().width*.77/word.getBoundingClientRect().width
    word.style.transform='scale('+Math.min(1,fit)+')'
  }
  if(!sizes){
    const dense=new Set()
    for(const row of rows.values()){
      const room=scale*(row[0].chunk[9]??row.reduce((n,el)=>n+el.chunk[2],0))
      const gaps=row.reduce((n,el)=>n+printedCount(el),0)-1
      const need=row.reduce((n,el)=>n+widths.get(el),0)
      // Use the same minimum spacing as the justification pass. Avoid
      // moving words on rows that already fit at their printed positions.
      const last=row.reduce((a,b)=>a.chunk[0]<b.chunk[0]?a:b)
      const k=last.entry.k
      const end=k&&/[:׃][\s\u200e\u200f]*$/.test(last.lastElementChild.textContent)
      const gap=parseFloat(last.style.fontSize)*(end ? .25 : k ? .12 : .09)
      if(!last.entry.closing&&room<(need+gap*gaps)*.75)dense.add(k)
    }
    if(dense.size){
      let bottom=Math.max(y+bounds[3],...[...rows.values()].map(row=>row[0].chunk[1]))+12
      for(const k of dense)bottom=balanceColumn([...rows.values()].filter(row=>row[0].entry.k===k&&!row[0].entry.closing),scale,w,bottom)
      return fitRows(scale,x,y,w,{mainSize,sideSize})
    }
  }
  const continued=[...sheet.querySelectorAll('.continuation')]
  if(continued.length){
    sheet.style.height=(Math.max(...continued.map(el=>el.chunk[1]))-y+14)*scale+'px'
  }
  // Establish a single Gemara glyph width from full lines on this amud.
  // Reserve space for word gaps before measuring the common scale.
  const fits=[]
  for(const row of rows.values()){
    if(row[0].entry.k)continue
    const count=row.reduce((sum,el)=>sum+printedCount(el),0)
    if(count<4)continue
    const available=row.reduce((sum,el)=>sum+el.chunk[2],0)*scale
    const natural=row.reduce((sum,el)=>sum+widths.get(el),0)
    fits.push((available-(count-1)*parseFloat(row[0].style.fontSize)*.16)/natural)
  }
  fits.sort((a,b)=>a-b)
  const common=Math.max(.9,Math.min(1,fits[Math.floor(fits.length*.23)]||1))
  for(const row of rows.values()){
    row.sort((a,b)=>b.chunk[0]-a.chunk[0])
    const right=row[0].chunk[0]+row[0].chunk[2]
    const width=(right-row.at(-1).chunk[0])*scale
    const natural=row.reduce((sum,el)=>sum+widths.get(el),0)
    const spaces=row.reduce((sum,el)=>sum+printedCount(el),0)-1
    const gemara=row[0].entry.k===0
    const unit=parseFloat(row[0].style.fontSize)
    const base=gemara?common:1
    // Justify the complete physical line, including gaps across separate
    // clickable comments. A single word stays at its measured right edge.
    const paragraphEnd=!gemara && /[:׃][\s\u200e\u200f]*$/.test(row.at(-1).lastElementChild.textContent)
    // A colon can end a comment in the middle of a full printed line.
    // Use its measured width when it can be filled with normal word gaps.
    const shortEnding=paragraphEnd&&(!spaces||(width-natural)/spaces>unit*.55)
    const gap=shortEnding ? unit*.25
      : spaces ? Math.max(unit*(gemara ? .09 : .12),(width/base-natural)/spaces) : 0
    const stretch=Math.min(base,width/Math.max(.01,natural+gap*spaces))
    let offset=(x+w-right)*scale
    if(!spaces&&row[0].classList.contains('printHeading'))offset+=(width-natural*stretch)/2
    for(const el of row){
      el.style.gap=gap+'px'
      if(el.joined)el.style.setProperty('--date-gap',-gap+'px')
      el.style.right=offset+'px'
      el.style.transform='translateY(-50%) scaleX('+stretch+')'
      offset+=(widths.get(el)+printedCount(el)*gap)*stretch
    }
  }
}
function positionCatchwords(scale,x,y,w){
  for(const cue of sheet.querySelectorAll('.catchword')){
    const [left,top,width]=cue.box
    const line=sheet.querySelector('.line.'+cue.dataset.type+':not(.opening)')
    if(!line)continue
    cue.style.cssText='right:'+((x+w-left-width)*scale)+'px;top:'+((top-y)*scale)+
      'px;font-size:'+parseFloat(line.style.fontSize)*.9+'px'
    const fit=width*scale/cue.getBoundingClientRect().width
    cue.style.transform='translateY(-50%) scaleX('+Math.min(1,fit)+')'
  }
  separateBaselines(scale,y)
  settleCollisions()
}

// Verify the final transformed bounds before paint, including words that
// overhang their line boxes. Move a full baseline together, preserving
// clickable fragments, font size and source order. Runs again for late cues.
function settleCollisions(){
  const groups=new Map()
  const box=sheet.getBoundingClientRect()
  const scale=box.width/sheet.clientWidth
  if(!scale)return
  for(const el of sheet.querySelectorAll('.line,.catchword,.diagram')){
    const key=el.chunk?[el.entry.k,el.chunk[1],el.chunk[7]].join(','):el
    const rect=el.getBoundingClientRect()
    if(!groups.has(key))groups.set(key,{els:[],top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right})
    const row=groups.get(key)
    row.els.push(el)
    // RTL flex lines never wrap. Their two outer words bound the text.
    for(const b of [rect,el.firstElementChild?.getBoundingClientRect(),el.lastElementChild?.getBoundingClientRect()]){
      if(!b)continue
      row.left=Math.min(row.left,b.left)
      row.right=Math.max(row.right,b.right)
      row.top=Math.min(row.top,b.top)
      row.bottom=Math.max(row.bottom,b.bottom)
    }
  }
  const rows=[...groups.values()].sort((a,b)=>a.top-b.top)
  let count=0,lowest=box.bottom
  for(let i=0;i<rows.length;i++){
    const row=rows[i]
    let shift=0
    for(let j=i-1;j>=0&&rows[j].limit>row.top+.6;j--){
      const prev=rows[j]
      if(Math.min(prev.right,row.right)-Math.max(prev.left,row.left)>1)
        shift=Math.max(shift,prev.bottom-row.top)
    }
    if(shift>.6){
      count++
      for(const el of row.els)el.style.top=(parseFloat(el.style.top)+shift/scale)+'px'
      row.bottom+=shift
      lowest=Math.max(lowest,row.bottom)
    }
    row.limit=Math.max(row.bottom,rows[i-1]?.limit??-Infinity)
  }
  if(lowest>box.bottom)sheet.style.height=Math.ceil((lowest-box.top)/scale)+'px'
  sheet.dataset.collisions=count
}

// Keep fragments on the same baseline together. Resolve only rows with
// overlapping horizontal spans, including late-arriving next-page cues.
function separateBaselines(scale,origin){
  const groups=new Map()
  for(const el of sheet.querySelectorAll('.line,.catchword,.diagram')){
    const top=el.chunk?.[1]??el.box[1]
    const key=el.chunk?el.entry.k+','+top+','+el.chunk[7]:el
    if(!groups.has(key))groups.set(key,{y:(top-origin)*scale,h:0,els:[],left:Infinity,right:-Infinity})
    const row=groups.get(key),b=el.getBoundingClientRect()
    row.left=Math.min(row.left,b.left)
    row.right=Math.max(row.right,b.right)
    row.h=Math.max(row.h,b.height)
    // Rashi descenders can paint beyond a line-height of one em.
    row.guard=el.classList.contains('diagram')?0:el.entry?.k===0 ? .025 : .085
    row.els.push(el)
  }
  const rows=[...groups.values()].sort((a,b)=>a.y-b.y)
  // The scan may have separate notes between two blocks of reader text.
  // Leave one blank line at the break. Shift the whole lower block equally
  // so parallel columns keep their baselines, even when cues arrive late.
  let previous,removed=0
  for(const row of rows){
    const y=row.y
    const spacing=row.els[0].classList.contains('printHeading')?16:22
    if(previous!==undefined)removed+=Math.max(0,y-previous-spacing*scale)
    row.y-=removed
    previous=y
  }
  const maxAscent=Math.max(0,...rows.map(r=>r.h*r.guard))
  let bottom=0
  for(let i=0;i<rows.length;i++){
    const a=rows[i]
    a.top=a.y-a.h/2
    for(let j=i-1;j>=0&&rows[j].lowest>a.top;j--){
      const b=rows[j]
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.6)
        a.top=Math.max(a.top,b.top+b.h+b.h*b.guard+a.h*a.guard)
    }
    a.lowest=bottom=Math.max(bottom,a.top+a.h+a.h*a.guard+maxAscent)
  }
  for(const row of rows){
    const center=row.top+row.h/2
    for(const el of row.els)el.style.top=center+'px'
  }
  // Rebalancing may have left an unused box below the last visible row.
  const height=sheet.clientHeight
  if(bottom>height||height-bottom>10*scale)
    sheet.style.height=Math.ceil(bottom+scale*2)+'px'
}

async function addCatchwords(d,boxes,next,signal){
  if(!boxes||!Object.keys(boxes).length||!d.next||d.next!==allPages[allPages.indexOf(d.ref)+1]||
     d.next.replace(/ \d+[ab]$/,'')!==d.ref.replace(/ \d+[ab]$/,''))return
  const commentary=Object.keys(boxes).some(k=>+k>0)
  function updateCues(){
    const height=sheet.clientHeight,scale=sheet.clientWidth/bounds[2]
    positionCatchwords(scale,...bounds)
    if(height!==sheet.clientHeight)Margins.fit(scale,bounds)
  }
  function append(k,word){
    if(!word||signal.aborted||currentPage()!==d.ref)return
    const type='grttrr'[k]
    const cue=node('span','catchword '+type,display(word))
    cue.dataset.type=type
    cue.dataset.word=word
    cue.box=boxes[k]
    cue.title=ReaderUI.t('המילה הראשונה בעמוד הבא · ')+[ReaderUI.t('גמרא'),$('#author').textContent,ReaderUI.t('תוספות'),ReaderUI.t('ר״ן'),ReaderUI.t('רש״י')][k]
    sheet.append(cue)
  }
  try{
    next=next||await loadText(d.next,signal)
    if(signal.aborted||next.ref!==d.next||currentPage()!==d.ref)return
    if(boxes[0]){
      append(0,next.he.map(words).find(part=>part.length)?.[next.chapterOpenings?.includes(0)?1:0])
      updateCues()
    }
    if(!commentary)return
    const page=await loadLayout(d.next,signal)
    let following
    const {result}=await matchLayout(page,VilnaLayout.sections(next,words),async delta=>{
      if(delta===-1)return VilnaLayout.sections(d,words)
      if(!next.next||next.next!==allPages[allPages.indexOf(next.ref)+1])return []
      following??=await loadText(next.next,signal)
      return VilnaLayout.sections(following,words)
    },signal)
    const current=VilnaLayout.sections(next,words,w=>w)
    const previous=VilnaLayout.sections(d,words,w=>w)
    for(const k of [1,2,3,4]){
      if(boxes[k])append(k,VilnaLayout.firstPrinted(result,current,previous,k,following?VilnaLayout.sections(following,words,w=>w):[]))
    }
    updateCues()
  }catch{
    // A missing preview must never prevent reading the current amud.
  }
}
function size(){
  if(!bounds||paper.hidden)return
  zoomMotion?.cancel()
  const [x,y,w,h]=bounds
  paper.style.width=Math.min(1050,view.clientWidth-(innerWidth<=800?16:48))*zoom+'px'
  const scale=sheet.clientWidth/w
  sheet.style.height=h*scale+'px'
  for(const image of sheet.querySelectorAll('.diagram')){
    const [left,,width,height]=image.box
    image.style.cssText='position:absolute;transform:translateY(-50%);mix-blend-mode:multiply;left:'+
      (left-x)*scale+'px;width:'+width*scale+'px;height:'+height*scale+'px'
  }
  Margins.annotate()
  fitRows(scale,x,y,w)
  positionCatchwords(scale,x,y,w)
  Margins.fit(scale,bounds)
  for(const r of entries.filter(r=>r.k))for(const el of r.elements){
    el.classList.toggle('active',highlight.checked&&r.anchor===selected?.anchor)
    el.classList.toggle('picked',highlight.checked&&r===selected)
  }
}
// Keep source passages with no verified print position outside the scan coordinates.
function renderSupplements(flow){
  paper.querySelector('.supplements')?.remove()
  const refs=new Set(Object.values(flow||{}).flatMap(f=>f.supplements||[]))
  if(!refs.size)return
  const section=node('section','supplements')
  section.append(node('h2','',ReaderUI.t('קטעים נוספים מנוסח המקור')))
  for(const r of entries){
    if(!refs.has(r.ref)||r.elements.length)continue
    const excerpt=node('p',r.type,display(r.text.join(' ')))
    r.supplement=excerpt
    const link=node('button','',r.label)
    link.onclick=()=>choose(r)
    section.append(sheetChoice(r),link,excerpt)
  }
  if(section.childElementCount>1)paper.append(section)
}
// Some printed commentaries repeat the chapter closing in a shorter form.
// Keep scan transcriptions separate from the indexed text and its line breaks.
function renderPrintTitles(d,flow){
  // Inline print labels share a row with indexed words, outside their numbering.
  const inline=flow?.[2]?.inlineTitle
  if(inline){
    const [index,title]=inline
    const first=entries.filter(e=>e.k===2).flatMap(e=>e.elements)
      .filter(el=>el.chunk[7]===index).sort((a,b)=>b.chunk[0]-a.chunk[0])[0]
    first?.prepend(node('b','section-marker commentary-heading',title))
  }
  for(const k of [1,2,4])for(const kind of ['closing','heading']){
    // Some commentary labels identify a section with no title on the scan.
    if(kind==='heading'&&flow?.[k]?.editorialHeading)continue
    const rows=flow?.[k]?.[kind]
    if(!rows)continue
    const anchor=d.ref+':'+d.he.length
    const r={k,i:d.he.length-1,j:0,type:k===2?'t':'r',anchor,
      ref:anchor+'#'+kind+'-'+k,transcribed:true,closing:true,text:[],elements:[],
      label:(kind==='heading'?rows.map(row=>row[3]).join(' '):k===2?ReaderUI.t('תוספות'):k===4?ReaderUI.t('רש״י כת״י'):$('#author').textContent)+
        (kind==='closing'?ReaderUI.t(' · הדרן'):'')+ReaderUI.t(' · תעתיק מדפוס וילנא')}
    const lines=entries.filter(e=>e.k===k&&!e.closing).flatMap(e=>e.elements)
      .sort((a,b)=>a.chunk[1]-b.chunk[1])
    for(const [left,y,right,title,size=10] of rows){
      const start=r.text.length
      r.text.push(...words(title))
      const end=r.text.length
      // Keep inserted titles in reading order, including mid-page closings.
      const next=lines.find(el=>el.chunk[1]>=y)
      const index=next?next.chunk[7]-1+1/(2+next.chunk[1]-y):10000+r.elements.length
      const el=fragment(r,[left,y,right-left,size,start,end,end,index])
      if(kind==='heading')el.classList.add('printHeading')
      for(let n=start;n<end;n++){
        const word=node(size<10?'span':'b','',display(r.text[n]))
        word.dataset.n=n
        el.append(word)
      }
      sheet.append(el)
    }
    entries.push(r)
  }
}
function render(d,coords,adjacent,margins,flow,diagrams=[]){
  const name=d.ref
  const author=VilnaLayout.innerAuthor(name)
  pageLinks=d.links
  const anchors=new Map()
  for(const {refs,type} of pageLinks){
    if(type!=='commentary')continue
    const base=refs.find(ref=>ref.startsWith(name+':'))
    const comment=refs.find(ref=>ref.includes(' on '+name+':'))
    if(base&&comment&&comment.endsWith(' on '+base+':'+comment.split(':').at(-1)))anchors.set(comment,base)
  }
  $('#approx').hidden=!coords.approximate&&!coords.uncertain
  $('#approx').textContent=coords.approximate?ReaderUI.t('עימוד משוער · אין עימוד וילנא זמין לעמוד זה'):ReaderUI.t('חלק מחלוקת המילים לשורות משוער')
  $('#author').textContent=authorLabels[author]
  $('#style-r').textContent=coords.some(row=>row[0]===4)?(author==='Rashbam'||d.printedRashbam?ReaderUI.t('רש״י ורשב״ם'):name==='Makkot 24a'?ReaderUI.t('רש״י ורבינו גרשום'):ReaderUI.t('רש״י ורש״י כת״י')):$('#author').textContent
  const heading=paper.querySelector('h1')
  heading.textContent=titles[name]
  // In Nedarim the facing commentary is Ran. The narrow outer column
  // carries Tosafot. Preserve the printed left/right order on each amud.
  const hasRan=name.startsWith('Nedarim ')&&coords.some(row=>row[0]===3)
  $('#ranTitle').hidden=!hasRan
  heading.classList.toggle('withAuthors',hasRan)
  if(hasRan){
    const labels=[authorLabels[author],authorLabels.Ran]
    if(name.endsWith('b'))labels.reverse()
    heading.prepend(node('span','',labels[0]))
    heading.append(node('span','',labels[1]))
  }
  entries=[]
  sheet.replaceChildren()
  if(!coords.approximate)for(const [i,[left,top,width,height]] of diagrams.entries()){
    const image=node('img','diagram')
    image.src='diagrams/'+name.replaceAll(' ','_')+'-'+i+'.png'
    image.alt=ReaderUI.t('שרטוט מתוך דפוס וילנא · ')+titles[name]+' · '+(i+1)
    image.box=[left,top+height/2,width,height]
    sheet.append(image)
  }
  const transcribed=new Set(d.commentary.filter(c=>c.source==='Vilna scan').map(c=>c.ref))
  const map=new Map(coords.filter(a=>!a[6]).map(row=>[row.slice(0,3).join(),row]))
  // The Vilna dates in Megillah 2a take five spaces on the page.
  // Keep both indexed source tokens for each date and show the expansion on hover.
  const dates=name==='Megillah 2a'?['בי״א','בי״ב','בי״ג','בי״ד','בט״ו']:null
  function add(k,i,j,raw,ref,extra=null,indexedOnly=false,fullText=raw){
    const text=extra?words(raw).slice(extra[7],extra[8]):words(raw).slice(d.overflow?.[i]?.skip||0,d.overflow?.[i]?.limit)
    if(!text.length)return
    const data=!indexedOnly&&(extra||map.get([k,i,j].join()))
    const type='grttrr'[k]
    const label=d.overflow?ReaderUI.t('תוספות · המשך ')+(i+1):(k?authorLabels[ref.split(' on ')[0]]:ReaderUI.t('גמרא'))+ReaderUI.t(' · קטע ')+(i+1)+(k?ReaderUI.t(' · פירוש ')+(j+1):'')
    const r={k,fullText,i:extra?extra[6]*10000+i:i,j,text,ref,type,
      label:extra?label+(extra[6]<0?ReaderUI.t(' · מהעמוד הקודם'):ReaderUI.t(' · מהעמוד הבא')):label,phrase:data?.[4]||[],elements:[]}
    r.anchor=k?(anchors.get(ref)||ref.split(' on ')[1].split(':').slice(0,2).join(':')):ref
    if(transcribed.has(ref)){
      r.transcribed=true
      r.label+=ReaderUI.t(' · תעתיק מדפוס וילנא')
    }
    entries.push(r)
    if(!data)return
    const offset=data[6]===0?data[7]:0
    if(data[3]!==text.slice(offset,data[6]===0?data[8]:undefined).length)return
    r.split=flow?.[k]?.split?.[0]
    r.partial=data[3]!==text.length
    const printDates=dates&&!k&&!i&&!extra&&
      unpointed(text.slice(2,12).join(' ')).replace(/[.,]/g,'')==='באחד עשר בשנים עשר בשלשה עשר בארבעה עשר בחמשה עשר'
    const printStart=!k&&d.chapterOpenings?.includes(i)?1:offset
    r.range=[printStart,offset+data[3]]
    const emphasis=new Set()
    if(!k){
      for(const match of raw.matchAll(/<(strong|b)\b[^>]*>(.*?)<\/\1>/gis)){
        const first=words(raw.slice(0,match.index)).length
        const count=words(match[2]).length
        for(let n=first;n<first+count;n++)emphasis.add(n)
      }
    }
    const manuscript=ref.startsWith('Ktav Yad Rashi on ')
    for(const original of data[5]){
      const chunk=original.slice()
      for(const j of [4,5,6])chunk[j]+=offset
      // Suppress the label without renumbering the first real word.
      chunk[4]=Math.max(chunk[4],printStart)
      if(chunk[4]>=chunk[5])continue
      const [,,,,start,end,bold]=chunk
      const el=fragment(r,chunk)
      if(manuscript&&!flow?.[4]?.heading&&!chunk[7]&&!sheet.querySelector('.manuscript-heading'))
        el.append(node('b','section-marker manuscript-heading',ReaderUI.t('רש״י כת״י')))
      for(let n=start;n<end;n++){
        const word=node(chunk[8]||n<bold||emphasis.has(n)?'b':'span','',display(text[n]))
        if(printDates&&n>=2&&n<12&&start<=2&&end>=12){
          const date=dates[(n-2)>>1]
          const first=n-n%2
          word.title=text.slice(first,first+2).join(' ')
          word.setAttribute('aria-label',text[n])
          word.dataset.printed=''
          word.textContent=n%2?date.slice(-1):date.slice(0,-1)
          if(n%2){
            word.style.marginInlineStart='var(--date-gap,0px)'
            el.joined=(el.joined||0)+1
          }
        }
        word.dataset.n=n
        el.append(word)
      }
      sheet.append(el)
    }
  }
  d.he.forEach((raw,i)=>add(0,i,0,raw,name+':'+(i+1)))
  d.overflow?.forEach(({ref,he},i)=>add(2,i,0,he,ref))
  const seen=new Set()
  d.printedRashbam?.forEach(({he,ref},i)=>add(4,i,0,he,ref))
  const printed=(page,k)=>k===2?page.printedTosafot:k===3?page.printedRan:null
  for(const k of [2,3]){
    printed(d,k)?.forEach(({he,ref,skip,limit},i)=>{
      add(k,i,0,words(he).slice(skip,limit).join(' '),ref,null,false,he)
      seen.add(ref)
    })
  }
  for(const c of d.commentary){
    if(seen.has(c.ref)||typeof c.he!=='string')continue
    const k=c.ref.startsWith(author+' on '+name+':')?1:c.ref.startsWith('Tosafot on '+name+':')?2:name.startsWith('Nedarim ')&&c.ref.startsWith('Ran on '+name+':')?3:(author==='Rashbam'&&c.ref.startsWith('Rashi on '+name+':')||c.ref.startsWith('Rabbeinu Gershom on '+name+':')||c.ref.startsWith('Ktav Yad Rashi on '+name+':'))?4:5
    const suffix=c.ref.match(/:(\d+):(\d+)$/)
    if(!k||!suffix)continue
    seen.add(c.ref)
    add(k,+suffix[1]-1,+suffix[2]-1,c.he,c.ref,null,!!printed(d,k))
  }
  for(const extra of coords.filter(x=>x[6])){
    const [k,i,j]=extra, neighbor=adjacent[extra[6]]
    if(!neighbor)continue
    if(printed(neighbor,k)){
      const c=printed(neighbor,k)[i]
      if(c)add(k,i,j,words(c.he).slice(c.skip,c.limit).join(' '),c.ref,extra,false,c.he)
      continue
    }
    const secondary=neighbor.ref.startsWith('Makkot ')?'Rabbeinu Gershom':
      neighbor.commentary.some(c=>c.ref.startsWith('Ktav Yad Rashi on '))?'Ktav Yad Rashi':'Rashi'
    const ref=[null,VilnaLayout.innerAuthor(neighbor.ref),'Tosafot','Ran',secondary][k]+
      ' on '+neighbor.ref+':'+(i+1)+':'+(j+1)
    const c=neighbor.commentary.find(x=>x.ref===ref)
    if(c)add(k,i,j,c.he,ref,extra)
  }
  entries.sort((a,b)=>a.k-b.k||a.i-b.i||a.j-b.j)
  renderSupplements(flow)
  markGemaraTransitions()
  if(!coords.approximate)renderPrintTitles(d,flow)
  addSheetChoices()
  const rows=entries.flatMap(r=>r.elements.map(e=>e.chunk))
  if(!rows.length)throw Error('Text edition does not match this layout')
  for(const image of sheet.querySelectorAll(".diagram")){
    const [left,center,width,height]=image.box
    rows.push([left,center-height/2,width],[left,center+height/2,width])
  }
  const x=Math.min(...rows.map(r=>r[0])),y=Math.min(...rows.map(r=>r[1]))
  // Trimming the outermost line must not enlarge the sheet and rewrap its neighbors.
  bounds=[x,y-8,Math.max(...rows.map(r=>Math.max(r[0]+r[2],r[10]??0)))-x,Math.max(...rows.map(r=>r[1]))-y+18]
  Margins.set(margins,flow?.[2]?.scanColumn)
  window.notePage(name,titles[name])
  message.hidden=true
  paper.hidden=false
  selected=null
  size()
  view.scrollTo(0,0)
  choose(null)
}
function itemOrClear(r){return selected===r?null:r}
const keyboard=$('#keyboard'),pageMotion=$('#pageMotion')
let pageTurn,printedPage,previewReady
// The packaged reader gets a different port each launch. Its isolated
// Electron cookie jar keeps these two booleans across loopback ports.
const desktopReader=location.hostname==='127.0.0.1'&&navigator.userAgent.includes('Electron/')
for(const field of [keyboard,pageMotion]){
  const key='shass-'+field.id
  try{
    field.checked=desktopReader?!document.cookie.split(/; */).includes(key+'=0'):localStorage.getItem(key)!=='0'
  }catch{}
  field.onchange=()=>{
    $('#keyboardHint').hidden=!keyboard.checked
    if(!pageMotion.checked)stopTurn()
    const value=field.checked?'1':'0'
    try{
      if(desktopReader)document.cookie=key+'='+value+'; Path=/; Max-Age=31536000; SameSite=Strict'
      else localStorage.setItem(key,value)
    }catch{}
  }
}
$('#keyboardHint').hidden=!keyboard.checked
const sound=$('#sound'),theme=$('#theme')
function preference(field,value){
  const key='shass-'+field.id
  try{
    if(value===undefined)return desktopReader
      ?document.cookie.split(/; */).find(s=>s.startsWith(key+'='))?.slice(key.length+1)
      :localStorage.getItem(key)
    if(desktopReader)document.cookie=key+'='+value+'; Path=/; Max-Age=31536000; SameSite=Strict'
    else localStorage.setItem(key,value)
  }catch{}
}
function setupNotesResize(){
  const panel=$('#notes'),handle=$('#notesResize'),editor=$('#noteEditor')
  const area=panel.parentElement
  let preferred=Number(preference(handle))||90,drag
  function limits(){
    // Account for a wrapped toolbar and keep part of the daf visible.
    const chrome=panel.offsetHeight-editor.offsetHeight
    const max=Math.max(48,area.clientHeight-chrome-96)
    return {min:Math.min(80,max),max}
  }
  function resize(value){
    if(!panel.open)return
    const {min,max}=limits()
    const height=Math.round(Math.max(min,Math.min(max,value??preferred)))
    if(value!==undefined)preferred=height
    panel.style.setProperty('--editor-height',height+'px')
    handle.setAttribute('aria-valuemin',min)
    handle.setAttribute('aria-valuemax',max)
    handle.setAttribute('aria-valuenow',height)
  }
  handle.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||drag)return
    e.preventDefault()
    handle.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,y:e.clientY,height:editor.offsetHeight}
    handle.classList.add('dragging')
  }
  handle.onpointermove=e=>{
    if(drag?.id===e.pointerId)resize(drag.height+drag.y-e.clientY)
  }
  handle.onlostpointercapture=()=>{
    drag=null
    handle.classList.remove('dragging')
    preference(handle,preferred)
  }
  handle.onkeydown=e=>{
    const step=e.shiftKey?60:20
    const target={ArrowUp:editor.offsetHeight+step,ArrowDown:editor.offsetHeight-step,Home:0,End:Infinity}[e.key]
    if(typeof target!=='number')return
    e.preventDefault()
    resize(target)
    preference(handle,preferred)
  }
  panel.addEventListener('toggle',()=>resize())
  const observer=new ResizeObserver(()=>resize())
  observer.observe(area)
  observer.observe(panel.querySelector('.tools'))
}
setupNotesResize()
const highlight=$('#highlight')
highlight.checked=preference(highlight)!=='0'
function paintMode(){
  document.documentElement.classList.toggle('noHighlight',!highlight.checked)
  if(entries.length)choose(selected)
}
highlight.onchange=()=>{
  preference(highlight,Number(highlight.checked))
  paintMode()
}
paintMode()
sound.checked=preference(sound)!=='0'
sound.onchange=()=>{
  if(!sound.checked)rustle?.stop()
  preference(sound,Number(sound.checked))
}
theme.value=preference(theme)||'classic'
if(theme.selectedIndex<0)theme.value='classic'
theme.onchange=()=>{
  document.documentElement.dataset.theme=theme.value
  preference(theme,theme.value)
}
theme.onchange()

// A filtered burst of paper noise with a softer second pulse at the landing.
let audioContext,rustle
function unlockAudio(){
  if(!sound.checked||!pageMotion.checked||!window.AudioContext)return
  try{
    audioContext??=new AudioContext()
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{})
  }catch{}
}
document.addEventListener('pointerdown',unlockAudio,{passive:true})
document.addEventListener('keydown',unlockAudio)
function swish(){
  const ctx=audioContext
  if(!sound.checked||ctx?.state!=='running')return
  rustle?.stop()
  const t=ctx.currentTime
  const clip=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.52),ctx.sampleRate)
  const samples=clip.getChannelData(0)
  for(let i=0;i<samples.length;i++){
    const time=i/ctx.sampleRate
    samples[i]=(Math.random()*2-1)*(.8+.2*Math.sin(180*time+9*Math.sin(50*time)))
  }
  rustle=ctx.createBufferSource()
  rustle.buffer=clip
  const filter=ctx.createBiquadFilter(),volume=ctx.createGain()
  filter.type='bandpass'
  filter.Q.value=.65
  filter.frequency.setValueAtTime(650,t)
  filter.frequency.linearRampToValueAtTime(2700,t+.15)
  filter.frequency.exponentialRampToValueAtTime(380,t+.46)
  volume.gain.setValueAtTime(0,t)
  for(const [time,gain] of [[.06,.024],[.17,.065],[.34,.008],[.4,.04],[.51,0]])
    volume.gain.linearRampToValueAtTime(gain,t+time)
  rustle.connect(filter).connect(volume).connect(ctx.destination)
  rustle.start()
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let turning,zoomMotion,focusView
function stopTurn(){
  pageTurn?.cancel()
  turning?.remove()
  turning=null
  rustle?.stop()
}
function liftPage(name){
  if(!printedPage||printedPage===name||!pageMotion.checked||reduced.matches||paper.hidden)return
  const rect=paper.getBoundingClientRect(),port=view.getBoundingClientRect()
  const mask=node('div','turnMask')
  mask.inert=true
  mask.setAttribute('aria-hidden','true')
  Object.assign(mask.style,{left:port.left+'px',top:port.top+'px',width:view.clientWidth+'px',height:view.clientHeight+'px'})
  const leaf=paper.cloneNode(true)
  leaf.removeAttribute('id')
  leaf.querySelector('#sheet').classList.add('facsimile')
  for(const el of leaf.querySelectorAll('[id]'))el.removeAttribute('id')
  leaf.className='turnLeaf'
  Object.assign(leaf.style,{left:rect.left-port.left+'px',top:rect.top-port.top+'px',
    padding:getComputedStyle(paper).padding,width:rect.width+'px',height:rect.height+'px'})
  mask.append(leaf)
  return mask
}
function animatePage(name,mask){
  const previous=printedPage
  printedPage=name
  if(!mask||!paper.animate)return
  turning=mask
  document.body.append(mask)
  const leaf=mask.firstChild
  const forward=allPages.indexOf(name)>allPages.indexOf(previous)
  mask.classList.toggle('reverse',!forward)
  const sign=forward?1:-1
  const transform=(angle,skew)=>'rotateY('+sign*angle+'deg) skewY('+sign*skew+'deg)'
  pageTurn=leaf.animate([
    {transform:transform(0,0),filter:'brightness(1)'},
    {transform:transform(22,-1.8),filter:'brightness(1.05)',offset:.27},
    {transform:transform(62,-3),filter:'brightness(.89)',offset:.69},
    {transform:transform(94,0),filter:'brightness(.68)'}
  ],{duration:510,easing:'cubic-bezier(.3,.05,.2,1)',fill:'forwards'})
  pageTurn.onfinish=pageTurn.oncancel=()=>mask.remove()
  pageTurn.finished.then(()=>{if(turning===mask)turning=null},()=>{})
  swish()
}

function zoomTo(target,restore=false){
  if(paper.hidden||paper.inert)return
  zoomMotion?.cancel()
  stopTurn()
  const before=paper.getBoundingClientRect()
  const port=view.getBoundingClientRect()
  if(restore){
    if(!focusView)return
    zoom=focusView.zoom
  }else{
    const rects=target.entry.elements.map(el=>el.getBoundingClientRect())
    const width=Math.max(...rects.map(b=>b.right))-Math.min(...rects.map(b=>b.left))
    focusView??={zoom,x:view.scrollLeft,y:view.scrollTop}
    zoom=Math.min(4,Math.max(zoom*1.4,zoom*(view.clientWidth-72)/Math.max(width,1)))
  }
  $('#fit').textContent=Math.round(zoom*100)+'%'
  const entry=target?.entry,word=target?.chunk[4]
  size()
  if(restore){
    view.scrollTo(focusView.x,focusView.y)
    focusView=null
  }else{
    const clicked=entry.elements.find(el=>el.chunk[4]<=word&&el.chunk[5]>word)||entry.elements[0]
    const rects=entry.elements.map(el=>el.getBoundingClientRect())
    const top=Math.min(...rects.map(r=>r.top)),bottom=Math.max(...rects.map(r=>r.bottom))
    const left=Math.min(...rects.map(r=>r.left)),right=Math.max(...rects.map(r=>r.right))
    const b=clicked.getBoundingClientRect()
    const cx=right-left>view.clientWidth?(b.left+b.right)/2:(left+right)/2
    const cy=bottom-top>view.clientHeight?(b.top+b.bottom)/2:(top+bottom)/2
    view.scrollBy(cx-port.left-view.clientWidth/2,cy-port.top-view.clientHeight/2)
    choose(entry)
  }
  const after=paper.getBoundingClientRect()
  if(!reduced.matches)zoomMotion=paper.animate([
    {transform:'translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+before.width/after.width+')'},
    {transform:'none'}
  ],{duration:400,easing:'cubic-bezier(.22,.75,.25,1)'})
}
sheet.addEventListener('dblclick',event=>{
  const el=event.target.closest('.line')
  if(!el)return
  event.preventDefault()
  getSelection()?.removeAllRanges()
  zoomTo(el,!!focusView&&focusView.entry===el.entry)
  if(focusView)focusView.entry=el.entry
})
async function load(){
  stopTurn()
  zoomMotion?.cancel()
  if(focusView){
    zoom=focusView.zoom
    focusView=null
    $('#fit').textContent=Math.round(zoom*100)+'%'
  }
  closePassageMenu()
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  const name=currentPage()
  if(!titles[name])return
  const ref=name.replaceAll(' ','_').replace(/_(\d+[ab])$/,'.$1')
  const query=location.hash.startsWith('#daf=')?location.hash.slice(1):location.search
  if(new URLSearchParams(query).get('daf')!==ref){
    try{history.pushState(null,'','?daf='+ref)}catch{location.hash='daf='+ref}
  }
  document.title=titles[name]+ReaderUI.t(' · ש״ס')
  // Keep the last fitted page visible until its replacement is ready.
  paper.inert=true
  message.hidden=!paper.hidden
  message.textContent=ReaderUI.t('טעינת ')+titles[name]+ReaderUI.t(' וסידור העמוד…')
  try{
    const [d,page,margins]=await Promise.all([
      loadText(name,signal),
      loadLayout(name,signal).catch(error=>{
        signal.throwIfAborted()
        console.warn(error)
        return null
      }),
      readPageFile('margins',name,signal).catch(()=>null),
      document.fonts.load('24px Vilna'),document.fonts.load('700 24px Vilna'),document.fonts.load('24px Romm'),document.fonts.load('20px Rashi'),document.fonts.load('20px LegacyRashi'),document.fonts.load('20px Frank')
    ])
    if(signal.aborted)return
    const [coords,adjacent]=await positionPage(page,d,signal)
    if(!signal.aborted){
      const mask=liftPage(name)
      render(d,coords,adjacent,margins,page?.flow,page?.diagrams)
      paper.inert=false
      animatePage(name,mask)
      previewReady=addCatchwords(d,coords.cues,adjacent[1],signal)
    }
  }catch(e){
    if(signal.aborted)return
    console.error(e)
    paper.hidden=true
    entries=[]
    links.replaceChildren()
    message.hidden=false
    message.textContent=ReaderUI.t('לא ניתן לטעון את הדף. ')
    const retry=node('button','',ReaderUI.t('ניסיון חוזר'))
    retry.onclick=load
    message.append(retry)
  }
}
function currentPage(){
  return tractate.value+' '+daf.value+amud.value
}
function setPage(name){
  if(!titles[name])name=allPages[0]
  const split=name.lastIndexOf(' ')
  tractate.value=name.slice(0,split)
  const numbers=catalog.get(tractate.value)
  if(daf.dataset.tractate!==tractate.value){
    daf.replaceChildren(...Array.from(numbers.keys(),n=>new Option(ReaderUI.t('דף ')+(ReaderUI.en?n:hebrew(n)),n)))
    daf.dataset.tractate=tractate.value
  }
  daf.value=parseInt(name.slice(split+1))
  const sides=numbers.get(+daf.value)
  amud.replaceChildren(...sides.map(s=>new Option(s==='a'?ReaderUI.t('עמוד א'):ReaderUI.t('עמוד ב'),s)))
  amud.value=name.at(-1)
  $('#prev').disabled=name===allPages[0]
  $('#next').disabled=name===allPages.at(-1)
  return load()
}
function fromURL(){
  const initial=new URLSearchParams(location.hash.startsWith('#daf=')?location.hash.slice(1):location.search).get('daf')?.replace(/[._]/g,' ')
  setPage(Object.hasOwn(titles,initial)?initial:allPages[0])
}
tractate.onchange=()=>{
  const [n,sides]=catalog.get(tractate.value).entries().next().value
  setPage(tractate.value+' '+n+sides[0])
}
daf.onchange=()=>{
  const sides=catalog.get(tractate.value).get(+daf.value)
  setPage(tractate.value+' '+daf.value+(sides.includes(amud.value)?amud.value:sides[0]))
}
amud.onchange=()=>setPage(currentPage())
for(const [id,step] of [['prev',-1],['next',1]])$('#'+id).onclick=()=>{
  const target=allPages[allPages.indexOf(currentPage())+step]
  if(target)setPage(target)
}
for(const [id,step] of [['minus',-.25],['fit',0],['plus',.25]])$('#'+id).onclick=()=>{
  zoomMotion?.cancel()
  focusView=null
  zoom=step?Math.min(3,Math.max(.75,zoom+step)):1
  $('#fit').textContent=zoom*100+'%'
  size()
}
$('#clear').onclick=()=>choose(null)
document.onkeydown=e=>{
  if(SourceSheets.open||e.target.isContentEditable||$('#mf').open||$('#reading').open||$('#yomi').open)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='c'&&selected&&!getSelection().toString()){
    e.preventDefault()
    copyText(display(selected.text.join(' ')))
    return
  }
  if(e.key==='Escape'&&passageMenu.showPopover&&passageMenu.matches(':popover-open'))return
  if(e.key==='Escape'&&focusView)return zoomTo(null,true)
  if(e.key==='Escape')return choose(null)
  if(!keyboard.checked)return
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  if(paper.hidden||paper.inert||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
  if(SourceSheets.open||e.target.isContentEditable||e.target.closest?.('input:not([type=checkbox]), select, textarea'))return

  const forward=e.key==='ArrowLeft'
  const passages=entries.filter(r=>!r.k&&r.elements.length)
  // A selected commentary shares its passage index with the yellow Gemara.
  const next=forward
    ? passages.find(r=>!selected||r.i>selected.i)
    : passages.findLast(r=>!selected||r.i<selected.i)
  e.preventDefault()
  if(!next)return
  choose(next)
  const first=next.elements[0]
  first.focus({preventScroll:true})
  first.scrollIntoView({block:'nearest',inline:'nearest'})
}
window.onresize=size
function showPanel(open){
  const toggle=$('#panelToggle')
  const title=open?ReaderUI.t('הסתרת חלונית הפירושים'):ReaderUI.t('הצגת חלונית הפירושים')
  const previous=sheet.clientWidth
  const position=view.scrollTop
  $('#studyPanel').hidden=!open
  $('main').classList.toggle('collapsed',!open)
  toggle.setAttribute('aria-expanded',String(open))
  toggle.setAttribute('aria-label',title)
  toggle.title=title
  size()
  if(previous)view.scrollTop=position*sheet.clientWidth/previous
}
$('#panelToggle').onclick=()=>{
  showPanel($('#studyPanel').hidden)
  try{localStorage.setItem('shass-panel',$('#studyPanel').hidden?'closed':'open')}catch{}
}
try{showPanel(localStorage.getItem('shass-panel')!=='closed')}catch{}
async function initialize(){
  Margins.init()
  if(location.protocol==='file:'){
    await selectReaderFolder(message)
    const fonts=document.createElement('script')
    fonts.src='local-fonts.js'
    await new Promise(resolve=>{
      fonts.onload=fonts.onerror=resolve
      document.head.append(fonts)
    })
  }
  const index=leaf=>2*parseInt(leaf)+(leaf.endsWith('b')?1:0)
  for(const [book,label,first,last] of shassCatalog){
    tractate.add(new Option(ReaderUI.en?book:label,book))
    const numbers=new Map()
    catalog.set(book,numbers)
    for(let n=index(first);n<=index(last);n++){
      const number=Math.floor(n/2),side=n%2?'b':'a'
      if(!numbers.has(number))numbers.set(number,[])
      numbers.get(number).push(side)
      const name=book+' '+number+side
      allPages.push(name)
      titles[name]=ReaderUI.en?name:label+' '+hebrew(number)+(side==='a'?ReaderUI.t(' ע״א'):ReaderUI.t(' ע״ב'))
    }
  }
  window.onpopstate=fromURL
  fromURL()
}
queueMicrotask(()=>initialize().catch(error=>{
  console.error(error)
  message.textContent=ReaderUI.t('לא ניתן לפתוח את הקורא. נסו לרענן את העמוד.')
}))

const defaults={
  g:{font:'Vilna',ink:'#191919',color:'#ffe294'},
  r:{font:'Rashi',ink:'#191919',color:'#a8e3c4'},
  t:{font:'Rashi',ink:'#191919',color:'#bad8ff'}
}
const fonts={Vilna:ReaderUI.t('מקורות וילנא'),Romm:ReaderUI.t('וילנא ראָם'),Rashi:ReaderUI.t('כתב רש״י'),LegacyRashi:ReaderUI.t('מקורות רגיל'),Frank:ReaderUI.t('פרנק ריהל'),Arial:ReaderUI.t('אריאל')}
let prefs=structuredClone(defaults)
try{
  const saved=JSON.parse(localStorage.getItem('shass-style')||'{}')
  for(const k of 'grt'){
    if(Object.hasOwn(fonts,saved[k]?.font))prefs[k].font=saved[k].font
    for(const key of ['color','ink'])if(/^#[a-f0-9]{6}$/i.test(saved[k]?.[key]))prefs[k][key]=saved[k][key]
  }
}catch{}
function applyStyles(){
  for(const k of 'grt')for(const [key,value] of Object.entries(prefs[k])){
    document.documentElement.style.setProperty('--'+k+'-'+key,value)
  }
  try{localStorage.setItem('shass-style',JSON.stringify(prefs))}catch{}
}
function initStyles(){
  const grid=$('.controls')
  for(const k of 'grt'){
    const label=node('span','',{g:ReaderUI.t('גמרא'),r:ReaderUI.t('רש״י'),t:ReaderUI.t('תוספות')}[k])
    label.id='style-'+k
    grid.append(label)
    for(const [key,title] of [['font',ReaderUI.t('גופן')],['ink',ReaderUI.t('צבע הכתב')],['color',ReaderUI.t('צבע הסימון')]]){
      const field=node(key==='font'?'select':'input')
      if(key==='font')for(const [f,name] of Object.entries(fonts))field.add(new Option(name,f))
      else field.type='color'
      field.id=k+'-'+key
      field.setAttribute('aria-label',title+' · '+label.textContent)
      field.value=prefs[k][key]
      field.oninput=async()=>{
        prefs[k][key]=field.value
        applyStyles()
        if(key==='font'){
          await document.fonts.load('20px '+field.value)
          size()
        }
      }
      grid.append(field)
    }
  }
  $('#resetStyles').onclick=()=>{
    prefs=structuredClone(defaults)
    for(const k of 'grt')for(const key in prefs[k])$('#'+k+'-'+key).value=prefs[k][key]
    applyStyles()
    size()
  }
  applyStyles()
}
initStyles()

// Freeze the fitted sheet so print-media reflow cannot change the line breaks.
function makePrintCopy(){
  if(SourceSheets.open||paper.hidden||paper.inert||$('#printArea'))return
  stopTurn()
  zoomMotion?.cancel()
  const area=node('div')
  area.id='printArea'
  const leaf=paper.cloneNode(true)
  leaf.removeAttribute('id')
  leaf.className='printCopy'
  leaf.querySelector('#sheet').classList.add('facsimile')
  for(const el of leaf.querySelectorAll('[id]'))el.removeAttribute('id')
  const rect=paper.getBoundingClientRect()
  leaf.style.padding=getComputedStyle(paper).padding
  leaf.style.width=rect.width+'px'
  leaf.style.height=rect.height+'px'
  leaf.style.setProperty('--print-scale',Math.min(192/rect.width,279/rect.height)*96/25.4)
  area.append(leaf)
  document.body.append(area)
}
const clearPrintCopy=()=>$('#printArea')?.remove()
window.addEventListener('beforeprint',makePrintCopy)
window.addEventListener('afterprint',clearPrintCopy)
$('#exportPage').onclick=async()=>{
  if(paper.hidden||paper.inert)return
  const control=$('#exportPage')
  control.disabled=true
  try{
    await document.fonts.ready
    await previewReady
    makePrintCopy()
    if(window.desktopPDF)await window.desktopPDF.save()
    else window.print()
  }catch(error){
    console.error(error)
    alert(ReaderUI.t('לא ניתן לשמור את העמוד. נסו שוב.'))
  }finally{
    if(window.desktopPDF)clearPrintCopy()
    control.disabled=false
  }
}

function todayUTC(){
  const now=new Date()
  return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())
}
const yomiDialog=$('#yomi'),yomiDate=$('#yomiDate')
function yomiLabel(item){return ReaderUI.en?item.key+" "+item.daf:item.label+' '+hebrew(item.daf)}
function showYomi(){
  const output=$('#yomiResult')
  output.replaceChildren()
  let day=yomiDate.valueAsNumber,item=dafYomi(day)
  if(!item){
    output.textContent=ReaderUI.t('יש לבחור תאריך החל מ־11.9.1923')
    return
  }
  let label=yomiLabel(item)
  if(!titles[item.ref]){
    output.append(node('p','',label+ReaderUI.t(' · המסכת אינה כלולה במהדורה זו')))
    do{day+=86400000;item=dafYomi(day)}while(!titles[item.ref])
    label=ReaderUI.t('הדף הזמין הבא · ')+yomiLabel(item)+' · '+new Date(day).toLocaleDateString(ReaderUI.en?'en-US':'he-IL',{timeZone:'UTC'})
  }
  const open=node('button','',label+' ←')
  open.onclick=()=>{yomiDialog.close();setPage(item.ref)}
  output.append(open)
}
function resetYomi(){yomiDate.valueAsNumber=todayUTC();showYomi()}
$('#pickDaf').onclick=()=>{resetYomi();yomiDialog.showModal()}
$('#yomi button').onclick=()=>yomiDialog.close()
$('#yomiReset').onclick=resetYomi
yomiDate.oninput=showYomi
$('#todayDaf').onclick=()=>{
  const item=dafYomi(todayUTC())
  if(item&&titles[item.ref])setPage(item.ref)
  else $('#pickDaf').click()
}

// The popup and its index stay out of the page-turn path.
let mfScript
$('#mfOpen').onclick=()=>openMefarshim(selected?.anchor)
$('#mfClose').onclick=()=>$('#mf').close()
async function openMefarshim(anchor){
  closePassageMenu()
  const dialog=$('#mf')
  if(dialog.open)return
  dialog.showModal()
  $('#mfText').textContent=ReaderUI.t('טוען מפרשים…')
  try{
    mfScript??=new Promise((resolve,reject)=>{
      const script=node('script')
      script.onload=resolve
      script.onerror=()=>{mfScript=null;reject(Error('Missing commentary reader'))}
      script.src='mefarshim.js'
      document.head.append(script)
    })
    await mfScript
    if(dialog.open)await Mefarshim.open(currentPage(),anchor)
  }catch(error){
    console.error(error)
    $('#mfText').textContent=ReaderUI.t('לא ניתן לפתוח את ספריית המפרשים המקומית.')
  }
}
