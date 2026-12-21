const { chromium } = require(process.cwd() + '/../MikraotGedolot/node_modules/playwright-core')
const fs = require('fs'),
  http = require('http'),
  crypto = require('crypto')
// Run from ShassBrowser. Pass an older public directory for a baseline.
const pathUtil = require('node:path')
const root = pathUtil.resolve(process.argv[2] || 'public')
const baseline = !fs.existsSync(pathUtil.join(root, 'mefarshim.js'))
const out = { startup: [], turn: [], heap: [], popup: [], warm: [], shots: {}, requests: 0 }
const server = http.createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0])
  if (path.startsWith('/mefarshim/')) out.requests++
  if (!/^\/[a-zA-Z0-9_./-]+$/.test(path) || path.includes('..')) return res.writeHead(403).end()
  fs.readFile(root + path, (err, data) => {
    if (err) return res.writeHead(404).end()
    res.setHeader(
      'Content-Type',
      {
        js: 'application/javascript',
        css: 'text/css',
        html: 'text/html',
        json: 'application/json',
        png: 'image/png',
        svg: 'image/svg+xml',
      }[path.split('.').pop()] || 'application/octet-stream',
    )
    res.end(data)
  })
})
server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-precise-memory-info'] })
  try {
    for (let i = 0; i < 5; i++) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 850 }, reducedMotion: 'reduce' })
      p.on('pageerror', (e) => console.error(e.message))
      await p.goto('http://127.0.0.1:' + server.address().port + '/index.html?daf=Berakhot.2a')
      await p.waitForSelector('#sheet .line')
      out.startup.push(
        await p.evaluate(async () => {
          pageMotion.checked = false
          await document.fonts.ready
          await previewReady
          return performance.now()
        }),
      )
      const c = await p.context().newCDPSession(p)
      async function heap() {
        await c.send('HeapProfiler.collectGarbage')
        return (await c.send('Runtime.getHeapUsage')).usedSize / 1e6
      }
      for (const ref of [
        'Berakhot 2b',
        'Berakhot 3a',
        'Shabbat 21b',
        'Pesachim 2a',
        'Kiddushin 19b',
        'Bava Batra 29a',
        'Keritot 6a',
        'Nedarim 70a',
        'Nedarim 54a',
        'Nedarim 55a',
      ]) {
        out.turn.push(
          await p.evaluate(async (ref) => {
            let start = performance.now()
            await setPage(ref)
            await previewReady
            await document.fonts.ready
            sheet.getBoundingClientRect()
            if (currentPage() !== ref || paper.hidden) throw Error(ref)
            return performance.now() - start
          }, ref),
        )
        if (i === 0)
          out.shots[ref] = crypto
            .createHash('sha256')
            .update(await p.locator('#paper').screenshot())
            .digest('hex')
      }
      out.heap.push(await heap())
      if (!baseline) {
        const before = out.requests
        for (const key of ['popup', 'warm']) {
          out[key].push(
            await p.evaluate(async () => {
              const start = performance.now()
              await openMefarshim('Nedarim 55a:1')
              document.querySelector('#mfText article').getBoundingClientRect()
              return performance.now() - start
            }),
          )
          await p.keyboard.press('Escape')
        }
        ;(out.delta ??= []).push((await heap()) - out.heap.at(-1))
        ;(out.reads ??= []).push(out.requests - before)
      }
      await p.close()
    }
    const median = (values) => {
      const sorted = values.toSorted((a, b) => a - b)
      return (sorted[Math.floor((values.length - 1) / 2)] + sorted[Math.floor(values.length / 2)]) / 2
    }
    const medians = Object.fromEntries(
      Object.entries(out)
        .filter(([, v]) => Array.isArray(v) && v.length)
        .map(([k, v]) => [k, median(v)]),
    )
    console.log(JSON.stringify({ medians, ...out }, null, 2))
  } finally {
    await browser.close()
    server.close()
  }
})
