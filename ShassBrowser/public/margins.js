let copyTimer
async function copyText(text){
  const toast=$('#copied')
  const host=document.querySelector('dialog[open]')||document.body
  if(toast.parentNode!==host)host.append(toast)
  try{
    await navigator.clipboard.writeText(text)
    toast.textContent=ReaderUI.t('הטקסט הועתק')
  }catch{
    // Local file and non-secure browser contexts may lack async clipboard access.
    const area=node('textarea')
    area.value=text
    host.append(area)
    area.select()
    const ok=document.execCommand('copy')
    area.remove()
    toast.textContent=ok?ReaderUI.t('הטקסט הועתק'):ReaderUI.t('ההעתקה נכשלה')
  }
  toast.hidden=false
  clearTimeout(copyTimer)
  copyTimer=setTimeout(()=>toast.hidden=true,1700)
}

const Margins=(()=>{
  const names={chananel:ReaderUI.t('רבנו חננאל'),masoret:ReaderUI.t('מסורת הש״ס'),ein:ReaderUI.t('עין משפט נר מצוה'),verses:ReaderUI.t('פסוקים מלאים')}
  const controls={}
  const dialog=document.querySelector('#reading')
  let data,layout,scanColumn
  const enabled=k=>controls[k].checked&&data?.[k]?.length
  function init(){
    for(const [kind,title] of Object.entries(names)){
      const label=node('label','vowels')
      const input=node('input')
      controls[kind]=input
      input.type='checkbox'
      input.id='margin-'+kind
      input.checked=preference(input)!=='0'
      input.onchange=()=>{
        preference(input,Number(input.checked))
        set(data,scanColumn)
        size()
        mark(selected?.anchor)
      }
      label.append(input,title,node('small'))
      $('#margins .choices').append(label)
    }
    $('#chananelTitle').onclick=()=>show('chananel')
    $('#allMargins').onclick=()=>show()
    dialog.querySelector('button').onclick=()=>dialog.close()
  }
  function set(page,column){
    scanColumn=column
    data=page
    const folio=paper.querySelector('.folio')
    const sides=['left','right']
    layout={left:[],right:[]}
    for(const side of sides)folio.querySelector('.'+side).replaceChildren()
    $('#chananelTitle').hidden=!enabled('chananel')
    $('#allMargins').disabled=!data
    for(const kind of Object.keys(names)){
      const count=data?.[kind]?.length||0
      controls[kind].parentNode.querySelector('small').textContent=count||'—'
      if(!enabled(kind))continue
      // Prefer the longest region carrying this heading. Unidentified headings
      // share the measured outer column, never an existing main-text line.
      const candidates=sides.flatMap(side=>(data.scan[side]?.regions||[])
        .filter(region=>region.kind===kind).map(r=>({side,rows:r.rows})))
      const best=candidates.sort((a,b)=>b.rows.length-a.rows.length)[0]
      const outer=data.ref.endsWith('a')?'left':'right'
      const side=best?.side||(['ein','chananel'].includes(kind)?outer:outer==='left'?'right':'left')
      layout[side].push({kind,rows:best?.rows})
    }
    if(data&&scanColumn){
      const [,y,,h]=scanColumn
      layout[data.ref.endsWith('a')?'left':'right'].push({kind:'tosafotScan',rows:[y-11,y+h]})
    }
    for(const side of sides){
      const rail=data?.scan[side]
      const width=rail?Math.max(42,Math.min(68,rail.end-rail.x)):54
      const ratio=layout[side].length?(width+8)/bounds[2]:0
      folio.style.setProperty('--'+side,ratio+'fr')
      layout[side].sort((a,b)=>(a.rows?.[0]??Infinity)-(b.rows?.[0]??Infinity))
    }
  }
  function related(item,anchor){
    if(!anchor)return false
    const n=Number(anchor.split(':')[1])
    return item.anchors.some(ref=>{
      if(ref===anchor)return true
      const [page,range]=ref.split(':')
      if(page!==anchor.split(':')[0]||!range)return false
      const [a,b]=range.split('-').map(Number)
      return n>=a&&n<=b
    })
  }
  const symbol=group=>group.sign+(group.kind==='masoret'?')':'')
  function explain(group){
    const source={reviewed:ReaderUI.t('לפי הדפוס'),scan:ReaderUI.t('זיהוי מהסריקה'),quotation:ReaderUI.t('לפי לשון הפסוק'),segment:ReaderUI.t('סימון משוחזר לפי הקטע')}
    return names[group.kind]+' · '+symbol(group)+' · '+source[group.method]
  }
  function sourceChoice(item){
    return SourceSheets.checkbox("margin:"+item.ref,ReaderUI.en||!item.label?item.ref:item.label+" · "+item.ref,()=>item.text)
  }
  function annotate(){
    // Empty superscripts use generated content so copy, vocalization and word
    // indices stay unchanged. Include their widths in the normal line fitter.
    for(const el of sheet.querySelectorAll('.refSign'))el.remove()
    if(!data?.signs?.length)return
    const bases=new Map(entries.filter(e=>!e.k).map(e=>[e.i+1,e]))
    for(const group of data.signs){
      if(!enabled(group.kind))continue
      const entry=bases.get(group.segment)
      if(!entry)continue
      const candidates=entry.elements.filter(el=>!el.chunk[8])
      const chunk=candidates.find(el=>group.word>=el.chunk[4]&&group.word<el.chunk[5])
      const word=chunk?.querySelector('[data-n="'+group.word+'"]')||candidates[0]?.querySelector('[data-n]')
      if(!word)continue
      const sup=node('sup','refSign '+group.kind)
      sup.dataset.sign=symbol(group)
      sup.title=explain(group)
      sup.setAttribute('aria-label',sup.title)
      sup.setAttribute('role','link')
      sup.tabIndex=0
      sup.onkeydown=event=>{
        if(event.key==='Enter'||event.key===' '){
          event.preventDefault()
          event.stopPropagation()
          sup.click()
        }
      }
      sup.onclick=event=>{
        event.stopPropagation()
        choose(entry)
        show(group.kind,data[group.kind][group.items[0]],group)
      }
      word.append(sup)
    }
  }
  function mark(anchor){
    if(!highlight.checked)anchor=null
    let verse
    for(const el of paper.querySelectorAll('.rail .source')){
      const linked=el.segment?anchor===data.ref+':'+el.segment:related(el.record,anchor)
      el.classList.toggle('linked',linked)
      if(linked&&!verse&&el.classList.contains('verse'))verse=el
    }
    // Move only the margin. The Gemara must stay under the reader's eyes.
    if(verse){
      const body=verse.parentElement
      const bounds=body.getBoundingClientRect(),line=verse.getBoundingClientRect()
      if(line.top<bounds.top||line.bottom>bounds.bottom)body.scrollTop+=line.top-bounds.top
    }
  }
  function caption(item,kind){
    // Scripture retains its nikkud independently of the Gemara vowel switch.
    if(kind==='verses')return item.text

    return item.label?.replace('משנה תורה, הלכות ','רמב״ם ').replace('שולחן ערוך, ','שו״ע ')
      .replace('ספר מצוות גדול, ','סמ״ג ').replace('אורח חיים','או״ח').replace('יורה דעה','יו״ד')
      .replace('חושן משפט','חו״מ').replace('אבן העזר','אה״ע')||display(item.text)
  }
  // Use unoccupied space before enabling independent scrolling. Keep the
  // measured positions where possible and preserve each neighbour's visible text.
  function fitVerses(body){
    const box=body.parentElement,rail=box.parentElement
    const overflows=()=>body.scrollHeight>body.clientHeight
    if(!overflows())return
    function measure(side){
      const blocks=[...side.children].filter(b=>b!==box).map(b=>{
        const content=b.lastElementChild
        const spare=Math.max(0,b.offsetHeight-content.offsetTop-content.scrollHeight-2)
        return {box:b,height:b.offsetHeight-spare}
      })
      const room=side.clientHeight-blocks.reduce((sum,b)=>sum+b.height,0)
      return {blocks,room}
    }
    const needed=()=>body.offsetTop+body.scrollHeight+1
    let {blocks,room}=measure(rail)
    if(room<needed()){
      // The verses are supplementary. They can fit below the printed
      // references in the other margin even when this one is full.
      const other=paper.querySelector(rail.classList.contains('left')?'.rail.right':'.rail.left')
      if(other.clientWidth){
        const alt=measure(other)
        const next=box.nextSibling
        other.append(box)
        if(alt.room>=needed()){
          blocks=alt.blocks
          room=alt.room
        }else rail.insertBefore(box,next)
      }
    }
    const height=Math.min(room,needed())
    if(box.parentElement!==rail||height>box.offsetHeight){
      const items=[...box.parentElement.children]
      const sizes=new Map(blocks.map(b=>[b.box,b.height]))
      sizes.set(box,height)
      let cursor=0,slack=room-height
      for(const item of items){
        const gap=Math.min(slack,Math.max(0,item.offsetTop-cursor))
        cursor+=gap
        slack-=gap
        item.style.top=cursor+'px'
        item.style.height=sizes.get(item)+'px'
        cursor+=sizes.get(item)
      }
    }
    if(overflows()){
      body.classList.add('scrollable')
      const title=body.previousElementSibling
      title.textContent+=' ↕'
      title.title+=ReaderUI.t(' · גלילה לקריאת המשך הפסוקים')
    }
  }
  function fit(scale,[,top]){
    if(!data||!scale)return
    // Line fitting and late catchwords can change the actual page height.
    const height=sheet.clientHeight/scale
    for(const side of ['left','right']){
      const rail=paper.querySelector('.rail.'+side)
      rail.replaceChildren()
      const blocks=layout[side]
      if(!blocks.length)continue
      // Reserve a minimum for each heading. If OCR missed a heading, allocate
      // the remaining strip in proportion to the printed rows and text length.
      const min=Math.min(40,height/(blocks.length*2))
      const weights=blocks.map(b=>b.kind==='tosafotScan'?scanColumn[3]/8:b.rows?.length||Math.min(55,4+data[b.kind].reduce((n,x)=>n+caption(x,b.kind).length,0)/18))
      const total=weights.reduce((a,b)=>a+b)
      let cursor=0
      for(const [i,{kind,rows}] of blocks.entries()){
        const remaining=blocks.length-i-1
        const maxEnd=height-remaining*min
        const estimated=blocks.some(b=>!b.rows)
        const start=estimated?cursor:Math.min(maxEnd-min,Math.max(cursor,rows[0]-top))
        const end=estimated?Math.min(maxEnd,start+min+(height-min*blocks.length)*weights[i]/total):
          Math.min(maxEnd,Math.max(start+min,rows.at(-1)-top+6))
        cursor=end
        const box=node('section','marginBlock '+kind)
        const steps=rows?.slice(1).map((v,j)=>v-rows[j]).filter(x=>x>4&&x<13).sort((a,b)=>a-b)
        const pitch=steps?.[Math.floor(steps.length/2)]||7.3
        Object.assign(box.style,{top:start*scale+'px',height:(end-start)*scale+'px',fontSize:Math.max(5,Math.min(8,pitch*.91))*scale+'px'})
        if(kind==='tosafotScan'){
          appendScan(box)
          rail.append(box)
          continue
        }
        const title=node('button','railTitle',names[kind]+(estimated?' ⁎':''))
        title.title=ReaderUI.t('לקריאת כל המקורות')+(estimated?ReaderUI.t(' · מיקום משוער'):'')
        title.onclick=()=>show(kind)
        box.append(title)
        const body=node('div','railBody')
        const groups=(data.signs||[]).filter(g=>g.kind===kind)
        const listed=new Set()
        function append(item,group,first){
          const link=node('span','source',caption(item,kind))
          if(kind==='verses'){
            link.classList.add('verse')
            link.append(' ',node('span','citation','('+item.label+')'))
          }
          if(first&&group){
            const marker=node('b','marker',symbol(group)+' ')
            marker.title=explain(group)
            link.prepend(marker)
          }
          if(item.text)link.prepend(sourceChoice(item))
          link.record=item
          link.segment=group?.segment
          link.title=group?explain(group):names[kind]+ReaderUI.t(' · לקריאה מלאה')
          button(link,()=>{
            const base=entries.find(r=>!r.k&&(group?r.i+1===group.segment:related(item,r.ref)))
            if(base)choose(base)
            show(kind,item,group)
          })
          body.append(link,' ')
        }
        for(const group of groups)group.items.forEach((index,i)=>{
          listed.add(index)
          append(data[kind][index],group,i===0)
        })
        if(kind==='verses'&&groups.length&&listed.size<data[kind].length)
          body.append(node('strong','additionalVerses',ReaderUI.t('פסוקים נוספים')))
        data[kind].forEach((item,index)=>{
          if(!listed.has(index))append(item)
        })
        box.append(body)
        rail.append(box)
      }
    }
    // Clamp at a whole baseline. A heading always opens every source even
    // when the original margin is too short for the Sefaria wording.
    const verses=paper.querySelector('.verses .railBody')
    if(verses)fitVerses(verses)
    const bodies=[...paper.querySelectorAll('.marginBlock:not(.verses) .railBody')]
    const heights=bodies.map(body=>{
      if(body.scrollHeight<=body.clientHeight)return null
      return Math.floor(body.getBoundingClientRect().height/parseFloat(getComputedStyle(body).lineHeight))
    })
    bodies.forEach((body,i)=>{
      if(heights[i]===null)return
      if(!heights[i])body.hidden=true
      else body.style.webkitLineClamp=heights[i]
    })
    mark(selected?.anchor)
  }
  // Some Nedarim columns survive only in the scan. Keep the complete page
  // accessible because the last lines can continue outside the narrow strip.
  function appendScan(box){
    const [x,y,w,h]=scanColumn
    const {width,height}=data.scan
    const image=node('img')
    image.alt=''
    image.src='margins/'+data.ref.replaceAll(' ','_')+'-tosafot.png'
    Object.assign(image.style,{left:-100*x/w+'%',width:100*width/w+'%',
      transform:'translateY('+(-100*y/height)+'%)'})
    const title=node('button','railTitle',ReaderUI.t('תוספות'))
    title.append(node('small','',ReaderUI.t(' צילום ↗')))
    const preview=node('button','scanPreview')
    preview.style.aspectRatio=w+'/'+h
    preview.setAttribute('aria-label',ReaderUI.t('תוספות · פתיחת צילום הדף המלא'))
    preview.append(image)
    box.append(title,preview)
    title.onclick=preview.onclick=()=>{
      const sources=dialog.querySelector('.sources')
      const page=node('img','scanPage')
      page.alt=ReaderUI.t('תוספות · צילום דפוס וילנא · ')+titles[data.ref]
      dialog.querySelector('h2').textContent=page.alt
      sources.replaceChildren(page)
      function focusColumn(){
        sources.scrollLeft=x/width*page.clientWidth-30
        sources.scrollTop=(y-25)/height*page.clientHeight
      }
      page.onload=focusColumn
      page.onclick=()=>{if(!page.classList.toggle('overview'))focusColumn()}
      dialog.showModal()
      page.src=image.src
    }
  }
  function show(kind,focus,group){
    if(!data)return
    const sources=dialog.querySelector('.sources')
    sources.replaceChildren()
    dialog.querySelector('h2').textContent=(names[kind]||ReaderUI.t('מקורות'))+' · '+titles[data.ref]
    let target
    for(const key of kind?[kind]:Object.keys(names)){
      if(!data[key]?.length)continue
      if(!kind)sources.append(node('h3','',names[key]))
      const records=group?group.items.map(i=>data[key][i]):data[key]
      if(group)sources.append(node('h3','',explain(group)))
      for(const item of records){
        const card=node('section','sourceCard')
        if(focus===item){target=card;if(highlight.checked)card.classList.add('linked')}
        if(!group){
          const index=data[key].indexOf(item)
          const refs=(data.signs||[]).filter(g=>g.kind===key&&g.items.includes(index))
          if(refs.length){
            const badges=node('div','sourceSigns')
            for(const g of refs){
              const jump=node('button','copy',symbol(g))
              jump.title=explain(g)
              jump.onclick=()=>{
                dialog.close()
                const base=entries.find(e=>!e.k&&e.i+1===g.segment)
                if(!base)return
                choose(base)
                const el=base.elements.find(line=>line.querySelector('[data-n="'+g.word+'"]'))
                ;(el||base.elements[0])?.scrollIntoView({block:'center'})
              }
              badges.append(jump)
            }
            card.append(badges)
          }
        }
        const text=[item.label,key==='verses'?item.text:display(item.text||'')].filter(Boolean).join(' · ')
        card.append(node('p','',text))
        const copy=node('button','copy',ReaderUI.t('העתקה'))
        copy.onclick=()=>copyText(text)
        if(item.text)card.append(sourceChoice(item))
        card.append(copy)
        const anchor=entries.find(r=>!r.k&&(group?r.i+1===group.segment:related(item,r.ref)))
        if(anchor){
          const locate=node('button','copy',item.inferred?ReaderUI.t('התאמה משוערת בגמרא'):ReaderUI.t('הצגה בגמרא'))
          locate.onclick=()=>{dialog.close();choose(anchor);anchor.elements[0]?.scrollIntoView({block:'center'})}
          card.append(locate)
        }
        const dest=item.ref.split(':')[0]
        if(titles[dest]){
          const jump=node('button','copy',ReaderUI.t('מעבר לעמוד'))
          jump.onclick=async()=>{
            dialog.close()
            await setPage(dest)
            const r=entries.find(e=>!e.k&&e.ref===item.ref)
            if(r){choose(r);r.elements[0]?.scrollIntoView({block:'center'})}
          }
          card.append(jump)
        }
        const external=node('a','copy',ReaderUI.t('ספריא ↖'))
        external.target='_blank'
        external.rel='noopener noreferrer'
        external.href='https://www.sefaria.org/'+encodeURIComponent(item.ref.replaceAll(' ','_'))
        card.append(external)
        sources.append(card)
      }
    }
    if(!sources.childElementCount)sources.append(node('p','',ReaderUI.t('אין מקורות נוספים לעמוד זה')))
    dialog.showModal()
    sources.scrollTop=0
    target?.scrollIntoView({block:'center'})
  }
  return {init,set,fit,mark,annotate}
})()
