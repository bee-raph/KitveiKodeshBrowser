// Loaded only by audit.mjs after the packaged local server definition.
async function inspectPage(i){
  const ref=allPages[i]
  await setPage(ref)
  await window.previewDone
  if(paper.hidden||currentPage()!==ref||!sheet.querySelector('.line'))return {ref,error:message.textContent}
  const verses=$('#margin-verses')
  if(verses.checked){
    const expected=Number(verses.parentNode.querySelector('small').textContent)||0
    const links=[...paper.querySelectorAll('.marginBlock.verses .source')]
    if(new Set(links.map(el=>el.record.ref)).size!==expected||
       links.some(el=>!el.textContent.includes(display(el.record.text)))||
       (expected&&!paper.querySelector('.marginBlock.verses .railBody')?.clientHeight))
      return {ref,error:'Incomplete inline verse text'}
  }
  const page=sheet.getBoundingClientRect()
  const rects=[...sheet.querySelectorAll('.line,.catchword')].map(el=>{
    const b=el.getBoundingClientRect()
    return {x:b.left-page.left,y:b.top-page.top,w:b.width,h:b.height,
      id:el.dataset.ref||el.className,chunk:el.chunk?.slice(0,3)||el.box}
  }).sort((a,b)=>a.y-b.y)
  const squeezed=[...sheet.querySelectorAll('.line:not(.opening)')].filter(el=>
    el.children.length>1&&new DOMMatrix(getComputedStyle(el).transform).a<.5).length
  const overlaps=[],outside=[]
  let minor=0
  for(let j=0;j<rects.length;j++){
    const a=rects[j]
    if(a.x< -2||a.x+a.w>page.width+2||!a.w||!a.h)outside.push(a)
    for(let k=j+1;k<rects.length&&rects[k].y<a.y+a.h;k++){
      const b=rects[k]
      const x=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)
      const y=Math.min(a.y+a.h,b.y+b.h)-b.y
      const fraction=y/Math.min(a.h,b.h)
      if(x>2&&fraction>.4)overlaps.push({a,b,x,y})
      else if(x>1&&fraction>.15)minor++
    }
  }
  const missingWords=entries.filter(e=>{
    if(!e.elements.length)return !e.k
    let [at,end]=e.range
    for(const el of e.elements)for(const word of el.children){
      if(word.dataset.n!==undefined&&Number(word.dataset.n)!==at++)return true
    }
    return at!==end
  }).length
  const blocks=[...paper.querySelectorAll('.marginBlock')].map(el=>el.getBoundingClientRect())
  const center=sheet.getBoundingClientRect()
  const collisions=blocks.some((a,i)=>a.width<=0||a.height<=0||
    Math.min(a.right,center.right)-Math.max(a.left,center.left)>1||
    blocks.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
      Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1))
  return {ref,signs:sheet.querySelectorAll('.refSign').length,marginBlocks:blocks.length,collisions,weak:window.auditStats?.filter(s=>s[5]<s[1]*.5),warning:!$('#approx').hidden,partial:entries.filter(e=>e.partial).length,missingWords,
    unplaced:entries.filter(e=>!e.elements.length).map(e=>e.ref),
    imported:entries.filter(e=>e.k&&e.elements.length&&!e.ref.includes(' on '+ref+':')).map(e=>e.ref),
    continued:sheet.querySelectorAll('.continuation').length,squeezed,boxes:rects.length,missing:entries.filter(e=>!e.elements.length).length,
    minor,overlaps,outside}
}
async function audit(){
  const results=[]
  let next=0,total,order
  const workers=Array.from({length:4},async(_,id)=>{
    const win=new BrowserWindow({show:false,width:1230,height:820,
      webPreferences:{partition:"audit"+id,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
    win.webContents.setAudioMuted(true)
    await win.loadURL('http://127.0.0.1:'+server.address().port+'/')
    const run=script=>win.webContents.executeJavaScript(script)
    total=await run(`(async()=>{
      while(paper.hidden&&!message.querySelector('button'))await new Promise(r=>setTimeout(r,20))
      if(paper.hidden)throw Error(message.textContent)
      await window.previewDone
      sound.checked=false
      if(${process.env.AUDIT_MARGINS==='0'})for(const field of document.querySelectorAll('#margins input'))if(field.checked)field.click()
      history.pushState=()=>{}
      window.inspectPage=${inspectPage.toString()}
      return allPages.length
    })()`)
    if(!id){
      const check=await run(`(async()=>{
        try{
          const assert=(condition,msg)=>{if(!condition)throw Error(msg)}
          const arrow=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
          const passages=entries.filter(e=>!e.k&&e.elements.length)
          assert(!sound.checked&&!audioContext,'silent audit')
          assert(keyboard.checked&&pageMotion.checked,'defaults')
          arrow('ArrowLeft')
          assert(selected===passages[0]&&selected.elements[0].classList.contains('active'),'first highlight')
          arrow('ArrowLeft')
          assert(selected===passages[1],'advance')
          arrow('ArrowRight')
          assert(selected===passages[0],'back')
          keyboard.click()
          arrow('ArrowLeft')
          assert(selected===passages[0]&&document.cookie.includes('shass-keyboard=0'),'disabled')
          keyboard.click()
          arrow('ArrowLeft')
          assert(selected===passages[1],'restored')
          await setPage(allPages[1])
          assert(pageTurn?.playState==='running','motion on')
          pageMotion.click()
          assert(pageTurn.playState==='idle','cancelled')
          await setPage(allPages[0])
          assert(!paper.getAnimations().length,'motion off')
          pageMotion.click()
          await window.previewDone
          assert(!audioContext&&!rustle,'sound stayed off')
          return 'ok'
        }catch(e){return String(e)}
      })()`)
      console.log('Keyboard and page motion',check)
      if(check!=='ok')throw Error(check)
    }
    // Run high-risk amudim first and keep the report in catalog order.
    if(!order){
      const priority=new Set((process.env.AUDIT_FIRST||'').split('|'))
      const names=await run('allPages.slice()')
      order=names.map((_,i)=>i).sort((a,b)=>Number(priority.has(names[b]))-Number(priority.has(names[a])))
    }
    while(next<total){
      const i=order[next++]
      const data=await run('inspectPage('+i+').catch(e=>({ref:allPages['+i+'],error:String(e)}))')
      results[i]=data
      if(data.error||data.warning||data.continued||data.overlaps?.length||data.squeezed||data.missingWords)
        console.log('Review',data.ref,data.error||'',data.weak,data.continued,data.overlaps?.length,data.squeezed,data.missingWords)
      if(i%500===0)console.log(i,data.ref)
      if([0,1,20,76,100].includes(i)||['Sanhedrin 113a','Niddah 44a','Pesachim 111b','Niddah 43a','Niddah 31a','Nazir 13a','Nedarim 13a','Pesachim 82b','Berakhot 6b','Chullin 106a'].includes(data.ref)){
        if(i===76||data.ref==='Nedarim 13a')await run('view.scrollTop=view.scrollHeight')
        await new Promise(done=>setTimeout(done,i<2?1200:350))
        const image=await win.webContents.capturePage()
        await fs.writeFile(path.join(output,'raw',i+'.png'),image.resize({width:1230}).toPNG())
      }
    }
    win.destroy()
  })
  await Promise.all(workers)
  require('node:fs').writeFileSync(path.join(output,'raw','pages.json'),JSON.stringify(results))
  app.exit(results.some(r=>r.error)||new Set(results.map(r=>r.ref)).size!==5350?1:0)
}
app.whenReady().then(()=>server.listen(0,'127.0.0.1',()=>audit().catch(e=>{console.error(e);app.exit(1)})))
