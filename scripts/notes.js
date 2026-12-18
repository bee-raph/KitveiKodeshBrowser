import {Editor} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import {Markdown} from '@tiptap/markdown'

const panel=document.querySelector('#notes')
const status=panel.querySelector('output')
const drafts=new Map()
let page,editor,timer,dirty=false
const notes=window.desktopNotes??{
  read:ref=>localStorage.getItem('amud-note:'+ref)??'',
  write(ref,md){localStorage.setItem('amud-note:'+ref,md);return true}
}
function save(){
  clearTimeout(timer)
  if(!dirty)return
  const markdown=editor.getMarkdown()
  try{
    if(!notes.write(page,markdown))throw Error()
    dirty=false
    drafts.delete(page)
    status.textContent='נשמר'
  }catch{
    drafts.set(page,markdown)
    status.textContent='השמירה נכשלה · הורידו גיבוי'
  }
}
function open(){
  if(!page||!panel.open)return
  editor?.destroy()
  let markdown
  try{markdown=drafts.get(page)??notes.read(page)}catch{}
  const failed=typeof markdown!=='string'
  status.textContent=failed?'לא ניתן לקרוא את ההערה':drafts.has(page)?'טרם נשמר':''
  editor=new Editor({
    element:panel.querySelector('.editor'),
    extensions:[StarterKit.configure({link:false,underline:false,heading:{levels:[2]}}),Markdown],
    content:failed?'':markdown,contentType:'markdown',editable:!failed,
    editorProps:{attributes:{dir:'rtl','aria-label':'הערות לעמוד',role:'textbox'}},
    onUpdate(){
      dirty=true
      status.textContent='שומר…'
      clearTimeout(timer)
      timer=setTimeout(save,300)
    }
  })
  dirty=drafts.has(page)
}
window.notePage=(ref,title)=>{
  if(page===ref)return
  save()
  dirty=false
  page=ref
  panel.querySelector('summary').textContent='הערות · '+title
  open()
}
panel.ontoggle=()=>panel.open?open():save()
for(const [action,label,title] of [
  ['bold','B','מודגש'],['italic','I','נטוי'],['heading','כותרת','כותרת'],
  ['list','☷','רשימה'],['quote','❞','ציטוט'],['undo','↶','ביטול'],['download','↓','הורדת קובץ Markdown']
]){
  const btn=document.createElement('button')
  btn.textContent=label
  btn.title=title
  btn.setAttribute('aria-label',title)
  btn.onmousedown=e=>e.preventDefault()
  btn.onclick=()=>{
    if(!editor?.isEditable)return
    if(action==='download'){
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([editor.getMarkdown()],{type:'text/markdown;charset=utf-8'}))
      link.download=page.replaceAll(' ','_')+'.md'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      return
    }
    const chain=editor.chain().focus()
    const commands={bold:()=>chain.toggleBold(),italic:()=>chain.toggleItalic(),
      heading:()=>chain.toggleHeading({level:2}),list:()=>chain.toggleBulletList(),
      quote:()=>chain.toggleBlockquote(),undo:()=>chain.undo()}
    commands[action]().run()
  }
  panel.querySelector('.tools').append(btn)
}
window.addEventListener('beforeunload',save)
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
