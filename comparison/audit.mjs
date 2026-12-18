// Run an isolated Electron copy. Only the test copy exposes the preview promise.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('results/raw',{recursive:true})
const tmp=mkdtempSync(resolve('results/raw/check-'))
const app=tmp+'/ShassBrowser.app'
const base=app+'/Contents/Resources/'
const read=file=>readFileSync(base+file,'utf8')
const write=(file,s)=>writeFileSync(base+file,s)
try{
 execFileSync('cp',['-cR','../dist/ShassBrowser-darwin-arm64/ShassBrowser.app',app])
 const code=read('public/reader.js').replace('previewReady=addCatchwords','window.previewDone=previewReady=addCatchwords')
 if(!code.includes('window.previewDone='))throw Error('preview hook missing')
 write('public/reader.js',code)
 const matcher=read('public/static.js').replace('result.uncertain=','window.auditStats=stats;result.uncertain=')
 if(!matcher.includes('window.auditStats='))throw Error('matcher hook missing')
 write('public/static.js',matcher)
 write('app/main.cjs',read('app/main.cjs').replace('const root=',"app.setPath('userData',"+JSON.stringify(tmp)+")\nconst root=").split('let win\n')[0]+
  'const output='+JSON.stringify(resolve('results'))+'\n'+readFileSync('audit-main.cjs','utf8'))
 execFileSync('codesign',['--force','--sign','-','--timestamp=none',app])
 execFileSync(app+'/Contents/MacOS/ShassBrowser',[],{stdio:'inherit'})
}finally{rmSync(tmp,{recursive:true,force:true})}
await import('./review.mjs')
