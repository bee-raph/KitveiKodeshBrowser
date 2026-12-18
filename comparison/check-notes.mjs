// Exercise real preload and storage across two launches in a disposable profile.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
mkdirSync('comparison/results/raw',{recursive:true})
const tmp=mkdtempSync(resolve('.desktop-cache','amud-'))
const app=tmp+'/ShassBrowser.app'
const main=app+'/Contents/Resources/app/main.cjs'
async function exercise(second){
  const check=(value,why)=>{if(!value)throw Error(why)}
  const pause=()=>new Promise(r=>setTimeout(r,80))
  while(paper.hidden&&!message.querySelector('button'))await pause()
  check(!paper.hidden,message.textContent)
  sound.checked=false
  pageMotion.checked=false
  const panel=$('#notes')
  check(!panel.open,'collapsed')
  check([...document.querySelectorAll('#margins input')].every(e=>e.checked),'default margins')
  check(highlight.checked,'default highlighting')
  const sign=sheet.querySelector('.refSign.ein[data-sign="א"]')
  check(sign?.parentNode.textContent==='משעה','Berakhot 2a reference position')
  sign.click()
  check(dialogOpen()&&$('.sources').textContent.includes('קריאת שמע'),'inline reference opens linked laws')
  function dialogOpen(){return $('#reading').open}
  $('#reading').close()
  highlight.click()
  check(!paper.querySelector('.active,.picked,.linked'),'highlights cleared')
  sign.click()
  check(dialogOpen()&&!paper.querySelector('.active,.picked,.linked')&&!$('#reading .linked'),'links with highlighting off')
  $('#reading').close()
  highlight.click()
  check(paper.querySelector('.active')&&paper.querySelector('.linked'),'highlights restored')
  panel.open=true
  await pause()
  const editor=()=>panel.querySelector('.tiptap')
  check(editor(),'editor')
  check(panel.getBoundingClientRect().top>=view.getBoundingClientRect().bottom-1,'notes below page')
  showPanel(false)
  check(panel.clientWidth>view.clientWidth*.94&&panel.clientHeight>80,'notes independent of sidebar')
  showPanel(true)
  if(second){
    check(editor().textContent.includes('בדיקת הערה')&&editor().querySelector('strong'),'restore Markdown')
    await new Promise(r=>setTimeout(r,450))
    return 'restored'
  }
  editor().focus()
  panel.querySelector('.tools button').click()
  document.execCommand('insertText',false,'בדיקת הערה')
  await setPage('Pesachim 2a')
  check(!editor().textContent,'different page')
  editor().focus()
  document.execCommand('insertText',false,'פסחים')
  await new Promise(r=>setTimeout(r,500))
  check(desktopNotes.read('Pesachim 2a').includes('פסחים'),'autosave')
  check(desktopNotes.read('../file')===null,'path restriction')
  panel.open=false
  const toggle=$('#margin-masoret')
  toggle.click()
  check(!sheet.querySelector('.refSign.masoret'),'inline toggle')
  toggle.click()
  check(sheet.querySelector('.refSign.masoret'),'restored inline toggle')
  check(document.querySelectorAll('.marginBlock').length===4,'four margin types')
  const gemara=entries.find(e=>!e.k)
  choose(gemara)
  check(document.querySelector('.linked'),'related links')
  let copied
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{copied=value}}})
  $('#links .copy').click()
  check(copied===display(gemara.text.join(' ')),'copy in reading order')
  $('.verses .railTitle').click()
  check($('#reading').open&&$('.sources p').textContent.length>20,'verse')
  $('#reading').close()
  const words=gemara.elements.flatMap(el=>[...el.querySelectorAll('[data-n]')])
  const selection=getSelection()
  selection.setBaseAndExtent(words[0].firstChild,0,words[3].firstChild,words[3].textContent.length)
  check(selectedText()===words.slice(0,4).map(el=>el.textContent).join(' '),'word spacing')
  selection.removeAllRanges()
  makePrintCopy()
  check(document.querySelectorAll('#printArea .marginBlock').length===4,'print margins')
  check(document.querySelector('#printArea .refSign'),'printed signs')
  clearPrintCopy()
  check(!audioContext,'quiet')
  await new Promise(r=>setTimeout(r,1800))
  return 'saved'
}
try{
  execFileSync('cp',['-cR','dist/ShassBrowser-darwin-arm64/ShassBrowser.app',app])
  const code=readFileSync(main,'utf8').replace('const root=',"app.setPath('userData',"+JSON.stringify(tmp)+")\nconst root=")
    .replace('win=new BrowserWindow({','win=new BrowserWindow({show:false,')
    .replace('  win.loadURL(',`  win.webContents.setAudioMuted(true)
  win.webContents.on('did-finish-load',async()=>{
    try{
      const script='('+(${exercise.toString()}).toString()+')('+process.argv.includes('--second')+')'
      console.log(await win.webContents.executeJavaScript(script))
      await fs.writeFile(path.join(app.getPath('userData'),'preview.png'),(await win.webContents.capturePage()).resize({width:1000}).toPNG())
      app.exit(0)
    }catch(e){console.error(e);app.exit(1)}
  })
  win.loadURL(`)
  writeFileSync(main,code)
  execFileSync('codesign',['--force','--sign','-','--timestamp=none',app])
  for(const args of [[],['--second']]){
    execFileSync(app+'/Contents/MacOS/ShassBrowser',args,{stdio:'inherit',timeout:40000})
    writeFileSync('comparison/results/raw/'+(args.length?'notes':'margins')+'.png',readFileSync(tmp+'/preview.png'))
    assert.match(readFileSync(tmp+'/notes/Berakhot_2a.md','utf8'),/\*\*בדיקת הערה\*\*/)
  }
}finally{rmSync(tmp,{recursive:true,force:true})}
