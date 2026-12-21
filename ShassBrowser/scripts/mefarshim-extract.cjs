// Read the pinned Sefaria dump directly, without starting a database.
const fs = require('node:fs'),
  path = require('node:path')
const { deserialize } = require('../../MikraotGedolot/node_modules/bson')
const groups = require('./mefarshim.json')
const [source, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const titles = new Map(groups.flatMap((g) => g[3]).map(([name, edition], i) => [name, [edition, i]]))
function* read(name) {
  const fd = fs.openSync(path.join(source, name + '.bson'), 'r')
  let buf = Buffer.alloc(17000000)
  try {
    while (fs.readSync(fd, buf, 0, 4)) {
      const size = buf.readInt32LE()
      if (size > buf.length) {
        buf = Buffer.alloc(size)
        buf.writeInt32LE(size)
      }
      for (let i = 4; i < size;) {
        const n = fs.readSync(fd, buf, i, size - i)
        if (!n) throw Error('Incomplete BSON')
        i += n
      }
      yield deserialize(buf.subarray(0, size))
    }
  } finally {
    fs.closeSync(fd)
  }
}
let count = 0
for (const d of read('texts')) {
  const hit = titles.get(d.title)
  if (!hit || d.language !== 'he') continue
  if (d.versionTitle !== hit[0]) {
    if (d.chapter.length > 0)
      fs.writeFileSync(
        path.join(out, hit[1] + '-alt-' + d._id + '.json'),
        JSON.stringify([d.versionTitle, d.license, d.chapter]),
      )
    continue
  }
  fs.writeFileSync(path.join(out, hit[1] + '.json'), JSON.stringify([d.title, d.license, d.chapter]))
  if (++count % 100 === 0) console.log(count)
}
console.log(count, 'editions')
if (process.argv.includes('--texts-only')) process.exit(0)
const fd = fs.openSync(path.join(out, 'links.ndjson'), 'w')
for (const { type, refs } of read('links')) {
  if (type !== 'commentary' || refs?.length !== 2) continue
  if (refs.some((r) => titles.has(r.split(/ \d/)[0]))) fs.writeSync(fd, JSON.stringify(refs) + '\n')
}
fs.closeSync(fd)
