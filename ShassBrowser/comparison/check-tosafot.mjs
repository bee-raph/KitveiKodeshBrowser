// Run with npm start serving ShassBrowser on port 8790.
import assert from 'node:assert/strict'
import {chromium} from '../../MikraotGedolot/node_modules/playwright-core/index.mjs'

const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:8790/?daf=Berakhot.2a')
  await page.waitForSelector('#sheet .line.g')
  await page.evaluate(async()=>await previewReady)
  for(const width of [1350,950,390]){
    await page.setViewportSize({width,height:930})
    for(const font of ['Vilna','Romm','Rashi','Frank','LegacyRashi','Arial']){
      const {gap,collisions}=await page.evaluate(async face=>{
        prefs.g.font=face
        applyStyles()
        await document.fonts.load('24px '+face)
        size()
        const lines=[...sheet.querySelectorAll('.line.t')]
        function center(y){
          const line=lines.find(el=>el.chunk[1]===y)
          const rect=line.getBoundingClientRect()
          return rect.top+rect.height/2
        }
        // Last narrow and first wide Tosafot rows, in PDF points.
        const gap=(center(584.5)-center(574.333))*bounds[2]/sheet.clientWidth
        return {gap,collisions:Number(sheet.dataset.collisions)}
      },font)
      assert.ok(Math.abs(gap-10.167)<.3,`${font} at ${width}px separated by ${gap}pt`)
      assert.equal(collisions,0,`${font} at ${width}px`)
    }
    console.log('Berakhot 2a passed for all six Gemara fonts at',width,'px')
  }
}finally{
  await browser.close()
}
