import {topics} from './help.mjs'
const {cpSync,readFileSync,writeFileSync,mkdirSync,existsSync,statSync,readdirSync}=await import('node:fs')
const {dirname,join}=await import('node:path')
const {default:assert}=await import('node:assert/strict')
const {execFileSync}=await import('node:child_process')
const {createHash}=await import('node:crypto')
const languages=await import('./content.mjs')
const repo='https://github.com/bee-raph/KitveiKodeshBrowser'
const root='/KitveiKodeshBrowser/'
const base='https://bee-raph.github.io'+root
const site='_site'
const codes=['en','he'], labels=['English','עברית']
const folders=['MikraotGedolot','ShassBrowser']
// Give each new capture its own URL, including the WebP used by modern browsers.
const captures=new Map(topics.map(([,name])=>{
  const i=Number(!['english-reader','commentary-vowels','sheet-create','tanakh-commentaries','tanakh-library','genesis','weekly','reading','translations','settings'].includes(name))
  const source=(i?'ShassBrowser/docs/screenshots/':'MikraotGedolot/docs/')+name+'.png'
  const png=readFileSync(source)
  const key=name+'-'+createHash('sha256').update(png).digest('hex').slice(0,12)
  write(key+'.png',png)
  execFileSync('cwebp',['-quiet','-lossless',source,'-o',site+'/'+key+'.webp'])
  // Keep direct links and cached copies of older HTML working.
  for(const ext of ['.png','.webp'])cpSync(site+'/'+key+ext,site+'/'+name+ext)
  return [name,{key,i}]
}))
const shots=['genesis','pesachim-2a','berakhot-notes'].map(name=>captures.get(name).key)
const pages=Object.keys(languages.en.pages)
const path=(lang,page)=>(lang==='en'?'':lang+'/')+(page==='home'?'':page+'/')
const read=file=>readFileSync(file,'utf8')
function write(file,data){
  mkdirSync(dirname(join(site,file)),{recursive:true})
  writeFileSync(join(site,file),data)
}
const verify=process.env.GOOGLE_SITE_VERIFICATION
if(verify) assert.match(verify,/^[a-zA-Z0-9_-]+$/)
const favicon='<link rel="icon" type="image/svg+xml" href="'+root+'favicon.svg">'
cpSync('website/media',site+'/media',{recursive:true})
cpSync('website/privacy.html',site+'/privacy.html')
cpSync('website/favicon.svg',site+'/favicon.svg')
cpSync('website/kitvei-kodesh.png',site+'/kitvei-kodesh.png')
execFileSync('cwebp',['-quiet','-q','94','website/kitvei-kodesh.png','-o',site+'/kitvei-kodesh.webp'])
const reader=['read/tanakh/','read/talmud/']
const paths=[...reader]
const examples=['#Genesis.1.1','?daf=Pesachim.2a','?daf=Berakhot.2a']
const release=repo+'/releases/latest/download/'
for(const [i,folder] of folders.entries()){
  const dir=reader[i]
  cpSync(folder+'/public',site+'/'+dir,{recursive:true})
  const html=read(folder+'/public/index.html')
  write(dir+'index.html',html.replace('<title>',`<link rel="canonical" href="${base+dir}"><meta name="description" content="${languages.he.pages[i?'talmud':'tanakh'][2]}"><title>`))
}
cpSync('website/style.css',site+'/style.css')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const arrow='<span aria-hidden="true">↗</span>'
const icon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>'
const schema=(i,t,lang)=>({
  '@context':'https://schema.org','@type':'SoftwareApplication',
  name:folders[i],operatingSystem:'macOS, Windows',applicationCategory:'EducationalApplication',
  url:base+path(lang,i?'talmud':'tanakh'), screenshot:base+shots[i]+'.png',
  description:t.pages[i?'talmud':'tanakh'][2],inLanguage:'he',
  downloadUrl:['macOS-universal','Windows-x64'].map(os=>release+folders[i]+'-'+os+'.zip'),
  offers:{'@type':'Offer',price:0,priceCurrency:'USD'}
})
for(const lang of codes) for(const page of pages)render(lang,page)
// Keep previously shared French URLs working without listing them in search.
for(const page of pages){
  const target=base+path('en',page)
  write(path('fr',page)+'index.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="refresh" content="0; url=${target}">
<link rel="canonical" href="${target}">
<title>${esc(languages.en.pages[page][0])}</title>
</head><body><a href="${target}">${esc(languages.en.pages[page][1])}</a></body></html>`)
}
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(dir=>`  <url><loc>${base+dir}</loc></url>`).join('\n')}
</urlset>`)
write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml\n')
for(const dir of paths){
  const html=read(join(site,dir,'index.html'))
  for(const [,link] of html.matchAll(/(?:href|src|poster)="([^"]+)"/g)){
    const u=new URL(link,base+dir)
    if(u.host!=='bee-raph.github.io')continue
    assert(u.pathname.startsWith(root),link)
    assert(existsSync(join(site,u.pathname.slice(root.length),u.pathname.endsWith('/')?'index.html':'')),link)
  }
}
let bytes=0
for(const f of readdirSync(site,{recursive:true}))bytes+=statSync(join(site,f)).size
assert(bytes<1e9,'GitHub Pages storage limit exceeded')
console.log(paths.length,'pages,',bytes,'bytes')
function render(lang,page){
  const t=languages[lang], rtl=lang==='he'
  const [title,heading,summary,...sections]=t.pages[page]
  const dir=path(lang,page),url=base+dir
  const home=page==='home', download=page==='download', help=page==='help'
  const shot=page==='daf-yomi'?2:page==='talmud'?1:0
  const app=Number(shot>0)
  const href=p=>root+path(lang,p)
  const open=i=>root+reader[Number(i>0)]+examples[i]
  const shotHtml=i=>`<figure>
<a class="screen" href="${open(i)}"><picture><source type="image/webp" srcset="${root+shots[i]}.webp"><img src="${root+shots[i]}.png" alt="${t.alt[i]}" width="${[1440,1400,1400][i]}" height="${[890,897,897][i]}" ${i===shot?'fetchpriority="high"':'loading="lazy"'}></picture></a>
<figcaption><bdi>${t.caption[i]}</bdi><a href="${open(i)}">${t.online} ${arrow}</a></figcaption></figure>`
  const nav=(p,label)=>`<a href="${href(p)}" ${page===p?'aria-current="page"':''}>${label}</a>`
  const actions=home?t.study.map((label,i)=>`<a class="button" href="${root+reader[i]}">${label} ${arrow}</a>`).join(''):
    `<a class="button" href="${open(shot)}">${t.online} ${arrow}</a><a class="button" href="${href('download')}">${t.offline}</a>`
  const tourUrl=root+'media/tour-'+lang
  const tour=`<figure>
<video class="screen tour" controls playsinline preload="none" width="1280" height="720"
  aria-label="${t.tour}" poster="${tourUrl}.jpg" src="${tourUrl}.mp4">
  <a href="${tourUrl}.mp4">${t.tour}</a>
</video>
<figcaption><bdi>${t.tour}</bdi><a href="${href('download')}">${t.offline} ${arrow}</a></figcaption></figure>`
  const hero=`<section class="hero">
<div><div class="eyebrow">${home?(rtl?'Kitvei Kodesh Browser':'כתבי קודש'):folders[app]}</div>
<h1>${esc(heading)}</h1><p>${summary}</p>
<div class="actions">${actions}</div></div>
${home?tour:shotHtml(shot)}</section>`
  const cards=folders.map((name,i)=>`<article>
<div class="app-title">
<img src="${root+reader[i]}icon.svg" width="64" height="64" alt="">
<div><h2>${t.pages[i?'talmud':'mikraot-gedolot'][1]}</h2>
<p dir="ltr">${name}</p></div></div>
${['macOS-universal','Windows-x64'].map((os,k)=>`<a class="file" href="${release+name}-${os}.zip" dir="ltr">${k?'Windows · x64':'macOS · Intel & Apple Silicon'} ${icon}</a>`).join('')}
<a href="${root+reader[i]}">${t.online} ${arrow}</a></article>`).join('')
  const downloads=`<section class="intro"><h1>${heading}</h1><p>${summary}</p></section>
<div class="grid">${cards}</div><div class="grid instructions">${t.install.map((s,i)=>`<section><h2>${i?'Windows':'macOS'}</h2><p>${s}</p>${i?'':`<a href="${repo}/blob/main/ShassBrowser/README.md#mac-first-launch${rtl?'-he':''}">${t.help} ${arrow}</a>`}</section>`).join('')}</div>
<p><a href="${release}SHA256SUMS.txt">${t.sums}</a> · <a href="${repo}/releases/latest">${t.releases}</a> · <a href="${repo}/blob/main/CHANGELOG.md">${rtl?'יומן שינויים':'Changelog'}</a></p>`
  const manual=help?`<section class="intro" id="topics"><h1>${heading}</h1><p>${summary}</p>
<div class="actions">${t.study.map((label,i)=>`<a class="button" href="${root+reader[i]}">${label} ${arrow}</a>`).join('')}
<a class="button" href="${href('download')}">${t.offline}</a></div></section>
<ol class="contents">${topics.map(([id,,en,he])=>`<li><a href="#${id}">${(rtl?he:en)[0]}</a></li>`).join('')}</ol>
${topics.map(([id,name,en,he])=>{
    const [heading,...copy]=rtl?he:en
    const {key,i}=captures.get(name)
    const image=root+key
    return `<section id="${id}" class="topic"><div><h2>${heading}</h2>${copy.map(p=>`<p>${esc(p)}</p>`).join('')}
<a href="#topics">${rtl?'חזרה לנושאים':'Back to topics'} ↑</a></div>
<figure><a class="screen" href="${image}.png"><picture><source type="image/webp" srcset="${image}.webp">
<img loading="lazy" src="${image}.png" width="${i?1400:1440}" height="${i?897:890}" alt="${esc(heading)}"></picture></a>
<figcaption><a href="${image}.png">${rtl?'פתיחה בגודל מלא':'View full size'} ${arrow}</a><a href="${root+reader[i]}">${t.study[i]} ${arrow}</a></figcaption></figure></section>`
  }).join('')}`:''
  const guides=pages.slice(1,-1).filter(p=>p!==page).map(p=>`<a class="guide" href="${href(p)}"><strong>${t.pages[p][1]}</strong>${arrow}</a>`).join('')
  const faq=`<section class="faq"><h2>${t.questions}</h2>${t.faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`
  const meta=esc(title+' | Kitvei Kodesh Browser')
  const locales={en:'en_US',he:'he_IL'}
  write(dir+'index.html',`<!doctype html>
<html lang="${lang}" dir="${rtl?'rtl':'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${meta}</title>
<meta name="description" content="${esc(summary)}">
${!dir&&verify?`<meta name="google-site-verification" content="${verify}">`:''}
<link rel="canonical" href="${url}">
${[...codes,'x-default'].map(c=>`<link rel="alternate" hreflang="${c}" href="${base+path(c==='x-default'?'en':c,page)}">`).join('\n')}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kitvei Kodesh Browser">
<meta property="og:locale" content="${locales[lang]}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${meta}">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:image" content="${base+shots[shot]}.png">
<meta property="og:image:alt" content="${t.alt[shot]}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify((home||download||help?[0,1]:[app]).map(i=>schema(i,t,lang)))}</script>
${home||download||help?favicon:`<link rel="icon" type="image/svg+xml" href="${root+reader[app]}icon.svg">`}
<link rel="stylesheet" href="${root}style.css?v=5">
</head>
<body><header><div class="bar">
<a class="brand" href="${href('home')}"><picture><source type="image/webp" srcset="${root}kitvei-kodesh.webp"><img alt="${t.brand}" src="${root}kitvei-kodesh.png" width="2172" height="724"></picture></a>
<nav>${['tanakh','talmud','download','help'].map((p,i)=>nav(p,(i===2?icon:'')+t.nav[i])).join('')}</nav>
<div class="languages" dir="ltr">${codes.map((c,i)=>`<a href="${root+path(c,page)}" lang="${c}" hreflang="${c}" ${c===lang?'aria-current="page"':''}>${labels[i]}</a>`).join('')}</div>
</div></header>
<main>${download?downloads:help?manual:hero}
${home?`<div class="feature">${shotHtml(1)}<section><div class="eyebrow">תלמוד בבלי</div><h2>${t.pages.talmud[1]}</h2><p>${t.pages.talmud[2]}</p><a href="${href('talmud')}">${t.study[1]} ${arrow}</a></section></div>`:''}
${sections.length?`<div class="grid instructions">${sections.map(([h,p])=>`<section><h2>${h}</h2><p>${p}</p></section>`).join('')}</div><a href="${repo}/tree/main/${folders[app]}">${t.source} ${arrow}</a>`:''}
<section class="guides"><h2>${t.guides}</h2>${guides}</section>
${home||download||help?faq:''}
<p class="note">${t.note}</p></main>
<footer><div class="bar"><a href="${href('home')}">Kitvei Kodesh Browser</a><a href="${href('download')}">${t.offline}</a><a href="${repo}">${t.github} ${arrow}</a>
<p>${t.license} <a dir="ltr" href="${repo}/blob/main/LICENSE">GPL-3.0-only</a>. ${t.exclusions}</p>
</div></footer>
</body></html>`)
  paths.push(dir)
}
