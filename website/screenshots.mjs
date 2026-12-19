// Run after node website/build.mjs with Chrome and MikraotGedolot's dev dependencies installed.
const { chromium } = await import('../MikraotGedolot/node_modules/playwright-core/index.mjs')
const { resolve, sep } = await import('node:path')
const browser = await chromium.launch({channel:'chrome'})
const root = resolve('_site/read')
const shots = 'ShassBrowser/docs/screenshots/'
try {
  async function render(path,width,height) {
    const page = await browser.newPage({viewport:{width,height}})
    page.setDefaultTimeout(10000)
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      const file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
      if(url.host!=='reader.test'||!file.startsWith(root+sep))return route.abort()
      return route.fulfill({path:file})
    })
    await page.goto('https://reader.test/'+path)
    await page.waitForSelector(path.startsWith('tanakh')?'.base':'#paper .line.g')
    await page.evaluate(()=>document.fonts.ready)
    await page.locator('header img').evaluate(el=>el.decode())
    return page
  }
  async function save(page,path){
    await page.mouse.move(0,0)
    await page.screenshot({path,animations:'disabled',caret:'hide'})
  }
  const tanakh=await render('tanakh/#Genesis.1.1',1440,890)
  await tanakh.keyboard.press("Escape")
  await save(tanakh,'MikraotGedolot/docs/genesis.png')
  const pesachim=await render('talmud/?daf=Pesachim.2a',1400,897)
  await pesachim.locator('#paper .line.g').first().click()
  await pesachim.waitForSelector('.line.t.active')
  await save(pesachim,shots+'pesachim-2a.png')
  await pesachim.locator('.verses .railTitle').click()
  await pesachim.waitForSelector('dialog[open]')
  await save(pesachim,shots+'pesachim-verses.png')
  const berakhot=await render('talmud/?daf=Berakhot.2a',1400,897)
  await berakhot.locator('#paper .line.g').first().click()
  await berakhot.click('#notes summary')
  await berakhot.locator('#noteEditor [contenteditable=true]').fill('שאלה לחזרה\nמדוע המשנה קובעת את זמן קריאת שמע לפי כניסת הכהנים לאכול בתרומתם?')
  await save(berakhot,shots+'berakhot-notes.png')
}finally{
  await browser.close()
}
