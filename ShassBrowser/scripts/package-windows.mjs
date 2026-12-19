import {execFileSync} from 'node:child_process'
import {existsSync, renameSync, rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const run=(command,args)=>execFileSync(command,args,{stdio:'inherit'})
const npm=(...args)=>run(process.execPath,[process.env.npm_execpath,...args])
npm('test')
if(!existsSync('desktop/electron/node_modules/@electron/packager')){
  npm('--prefix','desktop/electron','ci','--ignore-scripts')
}
npm('--prefix','desktop/electron','run','build','--','win32-x64')

process.chdir('dist')
const folder='ShassBrowser-win32-x64'
const output='ShassBrowser-Electron-win32-x64.zip'
const temp='windows-'+process.pid+'.zip'
try{
  if(process.platform==='win32')run('tar.exe',['-a','-cf',temp,folder])
  else run('zip',['-qr',temp,folder,'-x','*/.DS_Store'])
  renameSync(temp,output)
  console.log('dist/'+output)
}finally{
  rmSync(temp,{force:true})
}
