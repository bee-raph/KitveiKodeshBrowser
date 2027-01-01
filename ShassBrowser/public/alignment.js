// Live Vilna matching. Each call owns its text and hash cache.
globalThis.VilnaLayout=(()=>{
  // Convert named JSON fields to the matcher's compact row representation.
  function fromJSON(data,expectedRef){
    const {ref,width,frame,cue,sideCues,lines}=data
    if(ref!==expectedRef||!Number.isFinite(width)||width<=0||!Array.isArray(lines)||!lines.length)
      throw Error('Invalid layout for '+expectedRef)
    const roles={gemara:0,rashi:1,tosafot:2,other:-1}
    function role(name){
      if(!Object.hasOwn(roles,name))throw Error('Invalid layout role')
      return roles[name]
    }
    function numbers(...values){
      if(!values.every(Number.isFinite))throw Error('Invalid layout coordinates')
      return values
    }
    return {
      ref,width,edges:globalThis.scanEdges?.[ref],chapterRows:data.chapterRows,plan:globalThis.printPlans?.[ref],balance:data.balance,diagrams:data.diagrams,footer:data.footer,flow:data.flow,readingOrder:data.readingOrder,coverage:data.coverage,columns:data.columns,repairs:data.repairs,ink:data.ink,ocr:data.ocr,
      frame:frame&&numbers(frame.left,frame.top,frame.width,frame.height),
      cue:cue&&numbers(cue.left,cue.centerY,cue.width,cue.bottom),
      sideCues:sideCues?.map(c=>numbers(c.left,c.centerY,c.width,c.columnLeft,c.lineCenterY,role(c.role))),
      lines:lines.map(line=>{
        const {left,right,centerY,height,confidence,firstKey,lastKey,sources,extraKeys=[]}=line
        if(!Array.isArray(sources)||!Array.isArray(extraKeys))throw Error('Invalid layout fragments')
        return [...numbers(left,right,centerY,height,role(line.role),confidence),
          firstKey,lastKey,sources,...extraKeys]
      })
    }
  }

  // Compensated sums keep near-tied line breaks consistent with Python 3.12+.
  function sum(values){
    let total=0,error=0
    for(const value of values){
      const next=total+value
      error+=Math.abs(total)>=Math.abs(value)?(total-next)+value:(value-next)+total
      total=next
    }
    return total+error
  }
  const clean=w=>w.normalize('NFKD').replace(/[^א-ת]/g,'')
  const rounded=n=>Math.round(n*1000)/1000
  const median=a=>{
    a.sort((x,y)=>x-y)
    return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
  }
  function counts(items){
    const result=new Map()
    for(const item of items)result.set(item,(result.get(item)||0)+1)
    return result
  }
  function lowerBound(a,x){
    let l=0,r=a.length
    while(l<r){
      const mid=(l+r)>>1
      if(a[mid]<x)l=mid+1
      else r=mid
    }
    return l
  }
  function offsets(words){
    const out=[0]
    for(const w of words)out.push(out.at(-1)+w.length+.65)
    return out
  }
  const span=row=>row.r-row.l
  const tokens=column=>column.flatMap(p=>p.words)
  const capacity=rows=>sum(rows.map(span))/median(rows.map(r=>r.h))

  function innerAuthor(name){
    if(name.startsWith('Tamid '))return 'Mefaresh'
    if(name.startsWith('Bava Batra ')&&parseInt(name.split(' ').at(-1))>=29||name.startsWith('Pesachim ')&&(name==='Pesachim 99b'||parseInt(name.split(' ')[1])>=100))return 'Rashbam'
    return 'Rashi'
  }

  // Vilna occasionally prints Tosafot several leaves away from the reference.
  // Keep the complete indexed entry available in the study panel.
  const destinations={'Niddah 31a':'Niddah 30b','Taanit 23a':'Taanit 22b','Sotah 9b':'Sotah 11a','Nazir 33a':'Nazir 34a'}
  // Indexed references follow the Gemara. These Tosafot actually print on
  // a different amud. Keep the original ID on the displayed passage.
  const printedOn={
    'Tosafot on Niddah 24b:14:1':'Niddah 25b',
    'Tosafot on Niddah 59b:15:1':'Niddah 60a',
    // Vilna 6a starts with the final Tosafot indexed on 5b and ends
    // with the only Tosafot indexed on 6b.
    "Tosafot on Berakhot 5b:25:1": "Berakhot 6a",
    "Tosafot on Berakhot 6b:18:1": "Berakhot 6a",
    "Tosafot on Bava Kamma 55b:5:1": "Bava Kamma 58b",
    "Tosafot on Yoma 70a:15:1": "Yoma 71a",
    "Tosafot on Yoma 70a:15:2": "Yoma 71a",
    "Tosafot on Shabbat 52b:2:1": "Shabbat 52a",
    "Tosafot on Shabbat 93b:7:2": "Shabbat 94a",
    "Tosafot on Shabbat 94a:1:1": "Shabbat 93b",
    "Tosafot on Shabbat 148b:19:1": "Shabbat 149b",
    "Tosafot on Pesachim 61b:1:1": "Pesachim 61a",
    "Tosafot on Yoma 27b:5:1": "Yoma 27a",
    "Tosafot on Yoma 62b:4:1": "Yoma 62a",
    "Tosafot on Yevamot 41a:20:1": "Yevamot 42b",
    "Tosafot on Ketubot 57a:12:1": "Ketubot 58a",
    "Tosafot on Nedarim 9b:4:1": "Nedarim 10a",
    "Tosafot on Nazir 40a:1:1": "Nazir 39b",
    "Tosafot on Nazir 50a:2:1": "Nazir 49b",
    "Tosafot on Nazir 52b:1:1": "Nazir 52a",
    "Tosafot on Nazir 56a:1:2": "Nazir 55b",
    "Tosafot on Nazir 56a:1:3": "Nazir 55b",
    "Tosafot on Nazir 60b:4:1": "Nazir 60a",
    "Tosafot on Nazir 62a:4:2": "Nazir 61b",
    "Tosafot on Gittin 81b:13:1": "Gittin 82a",
    "Tosafot on Kiddushin 37a:1:1": "Kiddushin 36b",
    "Tosafot on Bava Kamma 15b:22:1": "Bava Kamma 16a",
    "Tosafot on Bava Batra 39a:1:1": "Bava Batra 38b",
    "Tosafot on Chullin 101b:1:1": "Chullin 101a",
    "Tosafot on Bekhorot 50a:1:1": "Bekhorot 49b",
    "Tosafot on Nazir 62a:3:1": "Nazir 61b"
  }
  const transfers=new Map()
  for(const [id,target] of Object.entries(printedOn)){
    const from=id.split(' on ')[1].split(':')[0]
    if(!transfers.has(from))transfers.set(from,[])
    if(!transfers.has(target))transfers.set(target,[])
    transfers.get(target).push({id,from})
  }
  async function prepare(data,read){
    const target=data.ref
    if(target==='Nedarim 18b'){
      // The Ran on the next mishnah is printed before the Gemara on 18b.
      const later=await read('Nedarim 20a')
      const printedRan=data.commentary.filter(c=>c.ref.startsWith('Ran on Nedarim 18b:'))
      const insert=printedRan.findIndex(c=>c.ref.endsWith(':7:1'))
      const borrowed=later.commentary.filter(c=>/^Ran on Nedarim 20a:[1-4]:/.test(c.ref))
      if(insert<0||borrowed.length!==7)throw Error('Check Ran on Nedarim 18b')
      printedRan.splice(insert,0,...borrowed)
      return {...data,printedRan}
    }
    const source=Object.keys(destinations).find(ref=>destinations[ref]===target)
    if(!source&&!transfers.has(target)&&!['Shabbat 139b','Nazir 13b','Nazir 20b','Nazir 33a','Sotah 25a','Sotah 25b','Sotah 24a'].includes(target))return data
    const parts=[]
    async function append(ref,select=()=>true,skip=0,limit){
      const d=ref===target?data:await read(ref)
      if(d.ref!==ref)throw Error('Wrong printed commentary source')
      const prefix='Tosafot on '+ref+':'
      for(const c of d.commentary){
        if(!c.ref.startsWith(prefix)||!select(c.ref.slice(prefix.length)))continue
        parts.push({...c,skip,limit})
      }
    }
    if(transfers.has(target)){
      const pageNumber=r=>parseInt(r.split(' ').at(-1))*2+Number(r.endsWith('b'))
      const incoming=transfers.get(target)
      for(const {id,from} of incoming)if(pageNumber(from)<pageNumber(target))
        await append(from,s=>'Tosafot on '+from+':'+s===id)
      await append(target,s=>!printedOn['Tosafot on '+target+':'+s])
      for(const {id,from} of incoming)if(pageNumber(from)>pageNumber(target))
        await append(from,s=>'Tosafot on '+from+':'+s===id)
    }else if(target==='Sotah 24a'){
      // The opening of בית שמאי אומרים is printed two amudim later.
      await append(target,s=>!s.startsWith('4:'))
    }else if(target==='Sotah 25a'){
      await append(target)
      await append('Sotah 24a',s=>s==='4:1',0,78)
    }else if(target==='Sotah 25b'){
      await append('Sotah 24a',s=>s==='4:1',78)
      await append('Sotah 24a',s=>s==='4:2')
      await append(target)
    }else if(target==='Shabbat 139b'){
      await append(target)
      await append('Shabbat 140b',s=>s==='3:1')
    }else if(target==='Nazir 13b'){
      // The first three comments finish on 13a. The two comments on
      // the birth after seventy days are indexed under the sugya on 15a.
      await append(target,s=>s.startsWith('1:')||s.startsWith('2:'))
      await append('Nazir 15a',s=>s==='2:1'||s==='2:4')
      await append(target,s=>!s.startsWith('1:')&&!s.startsWith('2:'))
    }else if(target==='Nazir 20b'){
      // 23a:2:2 continues with the same 75 words as 20b:5:1.
      await append(target,s=>!s.startsWith('5:')&&!s.startsWith('6:'))
      await append('Nazir 23a',s=>s==='2:1')
      await append('Nazir 23a',s=>s==='2:2',0,70)
      await append(target,s=>s.startsWith('5:')||s.startsWith('6:'))
    }else if(target==='Nazir 33a'){
      await append('Nazir 32b',s=>s==='9:2',127)
      await append('Nazir 34a',s=>s==='4:1')
      await append('Nazir 31a',s=>s!=='1:1')
      await append('Nazir 31b',s=>s==='2:1')
      await append('Nazir 31b',s=>s==='3:1',0,30)
    }else if(target==='Nazir 34a'){
      await append('Nazir 32b',s=>s==='10:1',7)
      await append(source)
      await append(target,s=>s!=='4:1')
    }else{
      await append(target)
      await append(source)
    }
    return {...data,printedTosafot:parts}
  }

  function sections(data,words,normalize=clean){
    const name=data.ref
    const columns=[data.he.map((raw,i)=>({i,j:0,words:words(raw).map(normalize),bold:0}))]
    if(data.overflow)return [[],[],data.overflow.map(({he,skip,limit},i)=>({
      i,j:0,words:words(he).slice(skip||0,limit).map(normalize),bold:0
    }))]
    const inner=innerAuthor(name)
    const authors=[inner,'Tosafot']
    if(name.startsWith('Nedarim '))authors.push('Ran')
    if(data.commentary?.some(c=>c.ref.startsWith('Ktav Yad Rashi on ')))authors.push(null,'Ktav Yad Rashi')
    if(name==='Makkot 24a'||name==='Makkot 24b')authors.push(null,'Rabbeinu Gershom')
    // Slot 3 is Ran. Slot 4 uses the inner commentary style for the
    // separate Rashi block above Rashbam in Arvei Pesachim.
    if(name==='Bava Batra 29a'||name.startsWith('Pesachim ')&&inner==='Rashbam')authors.push(null,'Rashi')
    for(const author of authors){
      if(!author){columns.push([]);continue}
      const prefix=author+' on '+name+':'
      const parts=new Map()
      for(const {ref,he} of data.commentary||[]){
        if(typeof he!=='string'||!ref.startsWith(prefix))continue
        const tail=ref.slice(prefix.length)
        if(!/^\d+:\d+$/.test(tail))continue
        const [i,j]=tail.split(':').map(n=>Number(n)-1)
        const marked=he.match(/^\s*<(b|strong)\b[^>]*>(.*?)<\/\1>/is)
        let bold=marked?words(marked[2]).length:0
        if(!marked){
          const plain=he.replace(/<[^>]*>/g,'').replace(/&(?:ndash|mdash);/g,'–').trim()
          for(const delimiter of [/\s+[-–—־]\s+/,/\.(?=\s)/]){
            const at=plain.search(delimiter)
            if(at<0)continue
            const n=words(plain.slice(0,at)).length
            if(n>0&&n<=20){bold=n;break}
          }
        }
        parts.set(tail,{i,j,words:words(he).map(normalize),bold})
      }
      // Both Sefaria anchors transcribe the same printed Tosafot. Keep
      // the duplicate reference in the sidebar and print at its scan position.
      if(name==='Nedarim 12b'&&author==='Tosafot'&&parts.has('8:1')&&
          parts.get('2:1')?.words.map(clean).join(' ')===parts.get('8:1').words.map(clean).join(' '))parts.delete('2:1')
      columns.push([...parts.values()].sort((a,b)=>a.i-b.i||a.j-b.j))
    }
    if(data.printedRashbam){
      columns[3]=[]
      columns[4]=data.printedRashbam.map(({he},i)=>{
        const split=he.search(/\s+-\s+/)
        return {i,j:0,words:words(he).map(normalize),bold:split<0?1:words(he.slice(0,split)).length}
      })
    }
    for(const [k,parts] of [[2,data.printedTosafot],[3,data.printedRan]]){
      if(!parts)continue
      columns[k]=parts.map(({he,skip,limit},i)=>({
        i,j:0,words:words(he).slice(skip,limit).map(normalize),bold:skip?0:1
      }))
    }
    return columns
  }

  // Resolve whole runs, since a single commentary can wrap across the page.
  function identify(page,columns,hash){
    const owners=new Map()
    columns.forEach((col,k)=>{
      for(const word of tokens(col)){
        if(word.length<3)continue
        const key=hash(word)
        owners.set(key,owners.has(key)&&owners.get(key)!==k?-1:k)
      }
    })
    const rows=page.lines.map(([l,r,y,h,k,score,first,last,sources,...rest],idx)=>{
      const [starts,ends]=page.repairs?.[idx]||[]
      const keys=new Set([first,last,...rest].filter(Boolean))
      const votes=[0,0,0,0]
      for(const key of keys)if(owners.get(key)>=0)votes[owners.get(key)]++
      return {l,r,y,h,k,score,first,last,starts,ends,sources,keys,votes}
    }).sort((a,b)=>a.y-b.y||b.r-a.r)
    const runs=[]
    for(const row of rows){
      if(row.k===0)continue
      const run=runs.findLast(group=>{
        const prev=group.at(-1)
        return (row.k===-1)===(prev.k===-1)&&row.y-prev.y<2.4*Math.max(row.h,prev.h)
          &&Math.abs(row.l-prev.l)+Math.abs(row.r-prev.r)<page.width*.115
      })
      if(run)run.push(row)
      else runs.push([row])
    }
    for(const run of runs){
      const votes=[1,2,3].map(k=>[k,sum(run.map(r=>r.votes[k]))]).sort((a,b)=>b[1]-a[1])
      const [[best,n],[,second]]=votes
      const support=n-second
      const prior=[...counts(run.map(r=>r.k))].sort((a,b)=>b[1]-a[1])[0][0]
      if(prior===-1){
        const main=sum(run.map(r=>r.votes[0]))
        if(main>=4&&main>n*2)for(const r of run)r.k=0
        else if(support>=3&&n>main)for(const r of run)r.k=best
        continue
      }
      const wide=median(run.map(span))>page.width*.4
      for(const r of run){
        if(support>=2&&n>=1.5*second&&(wide||r.score<.75||support>=6&&n>=3*second||(best===3&&support>=3)))r.k=best
        else if(wide)r.k=prior
        if(r.k===2&&!wide&&columns[3]?.length)r.k=3
      }
    }
    for(const r of rows){
      if(r.k!==0||r.score>=.85||r.votes[0])continue
      const other=rows.find(o=>o.k>0&&o.score>=.85&&Math.abs(r.y-o.y)<=r.h*.45
        &&(r.votes[o.k]||r.sources.some(i=>o.sources.includes(i))))
      if(other)r.k=other.k
    }
    if(/^Pesachim (7[6-9]|8[0-3])[ab]$/.test(page.ref)){
      for(const r of rows)if(r.k===-1&&r.y>36&&r.h>=7&&r.l>page.width*.06&&r.r<page.width*.94&&span(r)>80){
        const inner=page.ref.endsWith('a')?r.l>page.width*.5:r.r<page.width*.5
        if(inner||span(r)>page.width*.6)r.k=1
      }
    }
    // A commentary can wrap across both margins. Use votes for the whole
    // margin to classify isolated heading fragments with no usable key.
    const middle=page.width/2
    for(const right of [true,false]){
      const side=rows.filter(r=>r.k>0&&(right?r.l>middle-8:r.r<middle+8))
      const votes=[1,2,3].map(k=>[k,sum(side.map(r=>r.votes[k]))]).sort((a,b)=>b[1]-a[1])
      const [[role,n],[,runner]]=votes
      if(n>=9&&n>=6*runner&&runner<=1&&side.filter(r=>r.k===role).length>=side.length*.65){
        for(const r of side)if(!r.votes[r.k])r.k=role
      }
    }
    // Some volumes print an entire block of Tosafot below a short Gemara.
    // Require several independent fingerprints and no Gemara evidence.
    for(const r of rows){
      if(r.k!==0||r.votes[0]||span(r)<page.width*.4)continue
      const near=rows.filter(o=>Math.abs(r.y-o.y)<r.h*2.6&&span(o)>page.width*.4)
      for(const k of [1,2,3]){
        if(r.votes[k]>=3||r.votes[k]&&sum(near.map(o=>o.votes[k]))>=6&&!near.some(o=>o.votes[0]))r.k=k
      }
    }
    if(page.ref?.startsWith('Niddah ')){
      for(const r of rows){
        if(r.k===0&&r.h<9.4&&span(r)>page.width*.47&&r.y>400&&!r.votes[0])r.k=2
        if(r.k>0&&r.votes[0]>=2&&r.h>=10&&!r.votes[r.k])r.k=0
      }
    }
    if(page.cue){
      const bottom=page.cue[3]
      for(const r of rows){
        if(r.k!==0||r.y<=bottom)continue
        const distance=a=>Math.abs(a.y-r.y)+.05*Math.abs(a.l+a.r-r.l-r.r)
        const nearby=rows.filter(a=>a.k>0&&a.y>bottom&&Math.abs(a.y-r.y)<1.8*r.h)
        r.k=nearby.sort((a,b)=>distance(a)-distance(b))[0]?.k??-1
      }
    }
    // In these editions Tosafot is set in smaller type underneath
    // the main commentary. It can span one wide or two narrow columns.
    if(/^(Nedarim|Horayot) /.test(page.ref)&&columns[2]?.length){
      const ned=page.ref.startsWith('Nedarim ')
      const foot=rows.filter(r=>r.y>page.width*.65&&span(r)>page.width*.22&&
        (ned?(r.l<page.width*.11||r.r>page.width*.89)&&r.h<9.5:
          span(r)<page.width*.34&&r.h>=5.9&&r.h<8))
      if(foot.length>=3){
        const start=foot[0].y
        for(const r of rows){
          if(foot.includes(r))r.k=2
          else if(r.k===2&&r.y<start-4&&(!r.votes[2]||span(r)>page.width*.46)){
            r.k=ned&&columns[3]?.length?3:1
          }
        }
      }
    }
    return rows
  }

  function slots(rows,k){
    const group=rows.filter(r=>r.k===k)
    if(!group.length)return []
    const height=median(group.map(r=>r.h)),bands=[],out=[]
    for(const r of group){
      if(!bands.length||r.y-bands.at(-1)[0].y>=height*.48)bands.push([])
      bands.at(-1).push(r)
    }
    for(const band of bands){
      for(const r of band.sort((a,b)=>b.r-a.r)){
        const prev=out.at(-1)
        if(prev&&Math.abs(r.y-prev.y)<height*.48&&prev.l-r.r<height*(k?1.7:3)){
          for(const key of r.keys)prev.keys.add(key)
          if(r.l<prev.l){prev.l=r.l;prev.last=r.last;prev.ends=r.ends}
          if(r.r>prev.r){prev.r=r.r;prev.first=r.first;prev.starts=r.starts}
        }else if(span(r)>=height*.85)out.push({...r,keys:new Set(r.keys)})
      }
    }
    if(k)return out.filter(r=>!(span(r)<height*4&&r.score<.7&&!r.votes[k]
      &&out.some(o=>Math.abs(o.y-r.y)<height*.5&&span(o)>height*7)
      &&rows.some(g=>!g.k&&r.y>g.y&&r.y-g.y<height*1.6&&g.l<=r.l&&g.r>=r.r)))
    out.forEach((r,i)=>{
      for(const edge of ['l','r']){
        const close=out.slice(Math.max(0,i-4),i+5).map(o=>o[edge]).filter(x=>Math.abs(x-r[edge])<height*.55)
        if(close.length>=3)r[edge]=median(close)
      }
    })
    return out
  }

  // Relative advances in the printed Hebrew type. Word widths are compared
  // as a sequence, independent of the scale and the justified spaces.
  function advance(word){
    let n=0
    for(const ch of word)n+=ch==='י'?.45:'וזן'.includes(ch)?.58:'אבדהחמסתש'.includes(ch)?1.08:.93
    return n
  }
  function shape(ink,widths,a,b){
    if(!ink||ink.length!==b-a)return 0
    let xx=0,yy=0,xy=0,x=0,y=0
    for(let i=a;i<b;i++){
      const p=ink[i-a],q=widths[i]
      xx+=p*p;yy+=q*q;xy+=p*q;x+=p;y+=q
    }
    const n=ink.length
    const corr=(xy-x*y/n)/Math.sqrt((xx-x*x/n)*(yy-y*y/n))
    const residual=1-xy*xy/(xx*yy)
    if(!(corr>.72&&residual<.055))return 0
    return corr>.89&&residual<.03&&n>=5?2:1
  }
  function match(row,first,key){
    return (first?row.first:row.last)===key||!!(first?row.starts:row.ends)?.includes(key)
  }
  function evidence(rows,words,cuts,hash){
    if(!rows.some(row=>row.ink))return {visual:0,confirmed:hits(rows,words,cuts,hash)}
    const widths=words.map(advance)
    let confirmed=0,visual=0
    for(const [i,row] of rows.entries()){
      const start=match(row,true,hash(words[cuts[i]]))
      const end=match(row,false,hash(words[cuts[i+1]-1]))
      const aligned=shape(row.ink,widths,cuts[i],cuts[i+1])===2
      if(aligned)visual++
      confirmed+=aligned?2:Number(start)+Number(end)
    }
    // Sparse accidental shape agreements are not reliable across a page.
    return {visual,confirmed:visual>=Math.max(4,rows.length*.2)?confirmed:hits(rows,words,cuts,hash)}
  }
  function hits(rows,words,cuts,hash){
    let total=0
    for(let i=0;i<rows.length;i++){
      if(match(rows[i],true,hash(words[cuts[i]])))total++
      if(match(rows[i],false,hash(words[cuts[i+1]-1])))total++
    }
    return total
  }

  // Optimize both edges with a cost for uneven density. Keep a band around
  // cumulative width, not the 48 cheapest prefixes: those can all run out of
  // room at the bottom of the page. An open interval is used only to locate
  // a commentary continuation within the adjacent amudim.
  function breaks(rows,words,hash,window,weights,balance){
    const keys=words.map(hash),freq=counts(keys),adv=offsets(words)
    const n=keys.length,parents=[]
    const ratio=window?1/(median(rows.map(r=>r.h))*.47):adv[n]/sum(weights||rows.map(span))
    const widths=rows.some(r=>r.ink)?words.map(advance):null
    const rewards=keys.map(k=>5.5/freq.get(k)**.3)
    let prev=new Float64Array(n+1).fill(Infinity),next=prev.slice()
    if(window){
      for(let i=0;i<n&&i<=(window.latest??n);i++)prev[i]=i===window.start?0:5
    }else prev[0]=0
    let center=0,low=0,high=window?n-1:0
    for(const [i,row] of rows.entries()){
      const remaining=rows.length-i-1,goal=ratio*(weights?.[i]??span(row))
      center+=goal
      const middle=lowerBound(adv,center)
      const from=window?i+1:Math.max(i+1,Math.min(n-remaining,middle-38))
      const to=window?n-remaining:Math.min(n-remaining,Math.max(i+1,middle+38))
      const back=new Int32Array(n+1),endReward=new Float32Array(n+1)
      for(let b=from;b<=to;b++)if(match(row,false,keys[b-1]))endReward[b]=rewards[b-1]
      next.fill(Infinity)
      let expected=low
      for(let a=low;a<=high;a++){
        if(!Number.isFinite(prev[a]))continue
        const cost=prev[a]-(match(row,true,keys[a])?rewards[a]:0)
        while(expected<n&&adv[expected]<adv[a]+goal)expected++
        const min=Math.max(from,a+1,Math.min(to,expected-6))
        const max=Math.min(to,Math.max(from,expected+5))
        for(let b=min;b<=max;b++){
          const diff=(adv[b]-adv[a]-goal)/Math.max(goal*.24,5)
          const excess=Math.max(0,diff-1.15)
          // A run of short words can satisfy ambiguous OCR endpoints while
          // leaving most of the printed line empty. Use the measured ink
          // distribution for columns where the scan shows this mismatch.
          let penalty=0
          if(balance==='column'){
            // A long run of matching endpoints later in the column can
            // otherwise push the entire width deficit onto its first rows.
            penalty=diff*diff*6+Math.max(0,Math.abs(diff)-1)**2*70
          }else if(balance==='strict')penalty=diff*diff*6
          else if(balance)penalty=Math.max(0,Math.abs(diff)-.52)**2*6
          else if(weights)penalty=Math.max(0,-diff-1.12)**2*2.8+Math.max(0,diff-1.2)**2*.8
          const value=cost+penalty+Math.abs(diff)*.65+.18*diff*diff+excess*excess*2-endReward[b]-(row.ink?shape(row.ink,widths,a,b)*4:0)
          if(value<next[b]){next[b]=value;back[b]=a}
        }
      }
      parents.push(back)
      const swap=prev;prev=next;next=swap
      low=from;high=to
    }
    let end=n
    if(window){
      for(let j=Math.max(low,window.earliest??0);j<=high;j++)if(prev[j]+(j===window.end?0:5)<prev[end]+(end===window.end?0:5))end=j
    }
    if(!Number.isFinite(prev[end])&&window?.latest!==undefined)return null
    if(!Number.isFinite(prev[end]))throw Error('No continuous word partition')
    const path=[end]
    for(const back of parents.reverse())path.push(back[path.at(-1)])
    return path.reverse()
  }

  async function printedWindow(rows,k,original,neighbor,hash,score,coverage){
    const before=(await neighbor(-1))[k]||[],after=(await neighbor(1))[k]||[]
    const parts=[...before,...original,...after],words=tokens(parts)
    if(words.length<rows.length)return
    const start=tokens(before).length,end=start+tokens(original).length
    const bounds={start,end}
    // A stronger match in an adjacent column must not erase an entry
    // independently located on this scan. Bound the open ends of the match.
    if(coverage){
      let offset=start
      for(const part of original){
        const marker=coverage.find(([i,j])=>part.i===i&&part.j===j)
        if(marker){
          const [,,lo=0,hi=part.words.length]=marker
          bounds.latest??=offset+lo
          bounds.earliest=offset+hi
        }
        offset+=part.words.length
      }
    }
    const cuts=breaks(rows,words,hash,bounds)
    if(!cuts)return
    const a=cuts[0],b=cuts.at(-1)
    const support=hits(rows,words,cuts,hash)
    const {confirmed}=evidence(rows,words,cuts,hash)
    if(confirmed<Math.max(5,score+3,rows.length*.45))return
    // Don't move a page to an unrelated passage based on common words.
    if(b<=start||a>=end){
      if(confirmed<rows.length*.85)return
    }
    const column=[]
    let pos=0
    for(const [index,p] of parts.entries()){
      const lo=Math.max(0,a-pos),hi=Math.min(p.words.length,b-pos)
      const delta=index<before.length?-1:index<before.length+original.length?0:1
      if(lo<hi)column.push({...p,words:p.words.slice(lo,hi),bold:Math.max(0,p.bold-lo),
        extra:delta||lo||hi<p.words.length?[delta,lo,hi]:undefined})
      pos+=p.words.length
    }
    return {column,cuts:cuts.map(i=>i-a),words:words.slice(a,b),support}
  }

  function subset(rows,column,hash){
    const words=tokens(column),space=capacity(rows)
    if(!words.length||space/offsets(words).at(-1)>=.32)return column
    const freq=counts(words.map(hash)),found=new Set()
    for(const row of rows)for(const key of row.keys)if(freq.get(key)===1)found.add(key)
    if(found.size<5)return column
    const supported=column.map((p,i)=>p.words.filter(w=>found.has(hash(w))).length>=2?i:-1).filter(i=>i>=0)
    if(!supported.length)return column
    const slice=column.slice(supported[0],supported.at(-1)+1)
    const ratio=space/offsets(tokens(slice)).at(-1)
    return ratio>.28&&ratio<.66?slice:column
  }

  async function continuation(rows,column,k,neighbor,hash){
    const space=capacity(rows),current=offsets(tokens(column)).at(-1)
    if(space<Math.max(80,current*.565))return []
    const missing=space/.46-current,height=median(rows.map(r=>r.h))
    for(const delta of [-1,1]){
      const parts=(await neighbor(delta))[k]
      if(!parts?.length)continue
      const words=tokens(parts)
      if(delta>0)words.reverse()
      const keys=words.map(hash),freq=counts(keys),adv=offsets(words)
      const pos=new Map(keys.map((key,i)=>[key,i]))
      const estimates=[]
      let x=0
      const ordered=delta<0?rows:rows.slice().reverse()
      ordered.forEach((row,i)=>{
        const length=span(row)/(height*.46)
        const edges=delta<0?[row.first,row.last]:[row.last,row.first]
        edges.forEach((key,skip)=>{
          if(freq.get(key)!==1)return
          const tail=adv.at(-1)-adv[pos.get(key)+skip]
          const estimate=tail+x+skip*length
          if(estimate>=.45*missing&&estimate<=1.55*missing)estimates.push({estimate,i,tail})
        })
        x+=length
      })
      const tolerance=Math.max(36,missing*.09)
      let cluster=[]
      for(const e of estimates){
        const near=estimates.filter(o=>Math.abs(o.estimate-e.estimate)<=tolerance)
        if(near.length>cluster.length)cluster=near
      }
      if(new Set(cluster.map(o=>o.i)).size<3||cluster[0].i>6)continue
      let length=median(cluster.map(o=>o.estimate))
      if(!cluster[0].i&&cluster[0].tail>length-tolerance)length=cluster[0].tail
      const at=lowerBound(adv,adv.at(-1)-length)
      const [a,b]=delta<0?[at,keys.length]:[0,keys.length-at]
      let offset=0
      const extras=[]
      for(const p of parts){
        const lo=Math.max(0,a-offset),hi=Math.min(p.words.length,b-offset)
        if(lo<hi)extras.push({...p,words:p.words.slice(lo,hi),bold:Math.max(0,p.bold-lo),extra:[delta,lo,hi]})
        offset+=p.words.length
      }
      return extras
    }
    return []
  }

  function phrase(text,comment){
    if(!text)return []
    for(let n=Math.min(9,text.length,comment.length);n>=2;n--){
      let found=-1
      for(let i=0;i+n<=text.length;i++){
        if(comment.slice(0,n).every((word,j)=>text[i+j]===word)){
          if(found>=0){found=-1;break}
          found=i
        }
      }
      if(found>=0)return [found,found+n]
    }
    return []
  }

  // Resolve a cue against the column actually printed above it. A wide
  // commentary can change sides or be reclassified after matching.
  function catchwords(page,result){
    const boxes={}
    if(page.cue)boxes[0]=page.cue.slice(0,3)
    const scores={}
    for(const [x,y,w,left,top,prior] of page.sideCues||[]){
      for(const [k,,,,,chunks] of result){
        if(!k)continue
        for(const [l,t] of chunks){
          const distance=Math.abs(l-left)+Math.abs(t-top)
          if(distance>5)continue
          const score=distance+(k===prior?0:1)
          if(score>=(scores[k]??Infinity))continue
          scores[k]=score
          boxes[k]=[x,y,w]
        }
      }
    }
    return boxes
  }

  // The first printed comment can be a continuation from the preceding amud.
  function firstPrinted(result,current,previous,k,following=[]){
    const row=result.find(r=>r[0]===k)
    if(!row)return
    const [,i,j,,,chunks,delta,offset=0]=row
    const parts=(delta===-1?previous:delta===1?following:current)[k]
    return parts?.find(part=>part.i===i&&part.j===j)?.words[offset+chunks[0][4]]
  }

  // OCR sometimes splits one physical line into several roles, then the
  // column merge spans a smaller fragment a second time. Resolve the boxes
  // before assigning words so those words flow into the remaining lines.
  function separateSlots(groups){
    const active=groups.flat().sort((a,b)=>a.y-b.y||span(b)-span(a))
    const duplicates=new Set()
    for(let i=0;i<active.length;i++){
      const a=active[i]
      if(duplicates.has(a))continue
      for(let j=i+1;j<active.length&&active[j].y-a.y<5.6;j++){
        const b=active[j]
        if(duplicates.has(b)||Math.min(a.r,b.r)-Math.max(a.l,b.l)<.5)continue
        if(!!a.measured!==!!b.measured){
          const [fixed,old]=a.measured?[a,b]:[b,a]
          if(old.r-fixed.r>=old.h*3||fixed.l-old.l>=old.h*3){
            if(old.r-fixed.r>fixed.l-old.l)old.l=fixed.r+.5
            else old.r=fixed.l-.5
          }else duplicates.add(old)
          if(duplicates.has(a))break
          continue
        }
        const [wide,small]=span(a)>=span(b)?[a,b]:[b,a]
        const left=wide.l-small.l,right=small.r-wide.r
        if(Math.max(left,right)>=Math.max(.4*span(small),small.h)){
          if(left>right)small.r=wide.l-.5
          else small.l=wide.r+.5
        }else{
          duplicates.add(small)
          if(small===a)break
        }
      }
    }
    return groups.map(group=>group.filter(row=>!duplicates.has(row)))
  }

  // Limits are word offsets relative to the start of the prepared local
  // column. A negative start or an end beyond its length crosses an amud.
  // Keep original part IDs for links, highlighting and copy.
  async function sharedRange(source,k,[start,end],neighbor){
    const length=tokens(source).length,out=[]
    if(!Number.isInteger(start)||!Number.isInteger(end)||end<=start)throw Error('Invalid printed range')
    for(let delta=start<0?-1:0;delta<=(end>length?1:0);delta++){
      const parts=delta?(await neighbor(delta))[k]||[]:source
      let pos=delta<0?-tokens(parts).length:delta?length:0
      for(const part of parts){
        const n=part.words.length,lo=Math.max(0,start-pos),hi=Math.min(n,end-pos)
        if(lo<hi)out.push(!delta&&!lo&&hi===n?part:{
          ...part,words:part.words.slice(lo,hi),bold:Math.max(0,(part.bold||0)-lo),extra:[delta,lo,hi]
        })
        pos+=n
      }
    }
    if(tokens(out).length!==end-start)throw Error('Printed range exceeds adjacent pages')
    return out
  }

  // Transfer the edge evidence with each fragment. For a joined Hebrew
  // line the rightmost fragment supplies the first word, the left the last.
  function printedRows(groups,k,boxes,lines){
    const all=groups.flat().concat(lines)
    return boxes.map(([l,r,y,h,scanStart,scanEnd])=>{
      if(![l,r,y,h].every(Number.isFinite)||l>=r||h<=0)throw Error('Invalid scan row')
      const pieces=all.filter(p=>Math.abs(p.y-y)<.38*h&&Math.min(p.r,r)-Math.max(p.l,l)>1)
        .sort((a,b)=>a.l-b.l)
      const left=pieces[0],right=pieces.at(-1)
      return {l,r,y,h,k,first:right?.first,last:left?.last,starts:scanStart?[...right?.starts||[],scanStart]:right?.starts,
        ends:scanEnd?[...left?.ends||[],scanEnd]:left?.ends,keys:new Set()}
    })
  }

  // Keep source offsets intact. Only the displayed daf omits the editorial
  // Mishnah label at a tractate start or after a chapter closing.
  async function chapterOpenings(data,read){
    const starts=[]
    const tokens=raw=>(raw||'').replace(/<[^>]*>/g,'').trim().split(/\s+/)
    for(let i=0;i<data.he.length;i++){
      const part=tokens(data.he[i])
      if(part.length<2||!/^מתני[׳’']$/.test(part[0].normalize('NFKD').replace(/[\u0591-\u05c7]/g,'')))continue
      if(!i&&!data.prev){starts.push(i);continue}
      const last=i?data.he[i-1]:(await read(data.prev)).he.at(-1)
      if(isHadran(tokens(last)))starts.push(i)
    }
    return starts
  }

  function isHadran(words){
    return words.length>=2&&clean(words[0])==='הדרן'&&/^עלי?ך$/.test(clean(words[1]))
  }

  // A chapter ending occupies a line of its own even when the scan lacks
  // an endpoint for מתני׳. Keep the other matched line breaks intact.
  function separateChapters(column,rows,cuts){
    let end=0
    for(const part of column){
      const start=end
      end+=part.words.length
      if(!isHadran(part.words))continue
      if(end===cuts.at(-1)){
        // Do not pull the preceding sentence into a centered closing title.
        if(cuts.at(-2)<start&&rows.length>1&&rows.at(-1).y-rows.at(-2).y>1.45*rows.at(-1).h)
          cuts[cuts.length-2]=start
        continue
      }
      const first=lowerBound(cuts,start+1)-1,last=lowerBound(cuts,end)-1
      if(cuts[first]===start&&cuts[first+1]===end)continue
      // Some scans omit the centered heading between two normal lines.
      // Restore it in the blank space without taking a line from either side.
      let inserted=false
      for(let i=Math.max(1,first);i<=Math.min(last+1,rows.length-1);i++){
        const a=rows[i-1],b=rows[i]
        if(b.y-a.y<2.6*Math.max(a.h,b.h)||cuts[i-1]>=start||cuts[i+1]<=end)continue
        const center=(b.l+b.r)/2
        const half=Math.min(span(b)/2,part.words.join(' ').length*b.h*.28)
        rows.splice(i,0,{l:center-half,r:center+half,y:(a.y+b.y)/2,h:b.h})
        cuts.splice(i,1,start,end)
        inserted=true
        break
      }
      if(inserted)continue
      // If the heading straddles two lines, prefer the one separated
      // from the next chapter by the larger vertical gap.
      let index=first
      for(let i=first+1;i<=last&&i+1<rows.length;i++){
        if(rows[i+1].y-rows[i].y>rows[index+1].y-rows[index].y)index=i
      }
      if(index>0&&cuts[index-1]<start&&cuts[index+2]>end){
        cuts[index]=start
        cuts[index+1]=end
      }
    }
  }

  // A plan is bound to the selected passage, scan geometry and baseline
  // breaks. If any input changes, retain the live match for this column.
  function applyPlan(plan,words,cuts,rows){
    if(!Array.isArray(plan)||!Array.isArray(plan[1]))return cuts
    const boxes=rows.map(r=>[r.l,r.y,r.r,r.h])
    if(Blake.blake2bHex(JSON.stringify([words,cuts,boxes]),null,12)!==plan[0])return cuts
    const path=cuts.slice()
    for(const edit of plan[1]){
      if(!Array.isArray(edit))return cuts
      const [t,n]=edit
      if(!Number.isInteger(t)||t<=0||t>=cuts.length-1||!Number.isInteger(n))return cuts
      path[t]=n
    }
    return path.every((n,i)=>!i||n>path[i-1])?path:cuts
  }

  // A PDF opening can include a dropped word, a false row from a margin,
  // or two fragments on one baseline. Replace the verified span only when
  // the entire input still matches, including any accepted OCR plan.
  function restoreChapterRows(edit,words,cuts,rows){
    const {start,remove,lines,digest}=edit
    const boxes=rows.map(r=>[r.l,r.y,r.r,r.h])
    if(Blake.blake2bHex(JSON.stringify([words,cuts,boxes]),null,12)!==digest)return false
    if(!Number.isInteger(start)||!Number.isInteger(remove)||start<0||remove<1||
       start+remove>rows.length||!Array.isArray(lines))return false
    let previous=cuts[start]
    for(const line of lines){
      if(!Array.isArray(line)||line.length!==5||!line.every(Number.isFinite))return false
      const [l,y,r,h,end]=line
      if(l>=r||h<=0||!Number.isInteger(end)||end<=previous)return false
      previous=end
    }
    if(previous!==cuts[start+remove])return false
    rows.splice(start,remove,...lines.map(([l,y,r,h])=>({l,y,r,h})))
    cuts.splice(start+1,remove,...lines.map(line=>line[4]))
    return true
  }

  // Edges were measured on the final physical lines, after OCR and chapter
  // repairs. A different layout must not inherit a correction by row number.
  function restoreEdges(rows,edits){
    for(const [t,l,y,r,left,right] of edits){
      const row=rows[t]
      if(!row||Math.abs(row.l-l)>.003||Math.abs(row.r-r)>.003||Math.abs(row.y-y)>.003)continue
      if(!Number.isFinite(left)||!Number.isFinite(right)||left<0||left>=right)continue
      rows[t]={...row,l:left,r:right,wrapWidth:r-l,wrapRight:r}
    }
  }

  async function align(page,columns,neighbor=async()=>[],inspect){
    const cache=new Map()
    function hash(word){
      if(!cache.has(word))cache.set(word,Blake.blake2bHex(word,null,12))
      return cache.get(word)
    }
    const lines=identify(page,columns.slice(0,4),hash),result=[],stats=[],applied=[]
    // A late heading or isolated footer can inherit the role of the margin
    // above it. Only discard uncorroborated tails separated by several rows.
    if(page.columns&&page.ref.startsWith('Nedarim ')){
      for(const k of [1,3]){
        const run=lines.filter(r=>r.k===k).sort((a,b)=>a.y-b.y)
        while(run.length>6){
          const tail=run.at(-1)
          if(tail.y-run.at(-2).y<3.5*tail.h||tail.votes[k])break
          run.pop().k=-1
        }
      }
    }
    const groups=separateSlots(columns.map((_,k)=>{
      const measured=page.columns?.[k]
      if(measured)return measured.map(([l,r,y,h,first,last,starts=[],ends=[]])=>({
        l,r,y,h,first,last,starts,ends,k,measured:true,keys:new Set([first,last,...starts,...ends])
      }))
      if(page.ref==='Tamid 25b'&&k===1){
        const main=lines.filter(r=>r.k!==0&&r.y<628&&r.l>130&&r.r<565).map(r=>({...r,k:1,measured:true}))
        return [true,false].flatMap(side=>slots(main.filter(r=>(r.l>345)===side),1))
      }
      if(!k)return slots(lines,k)
      const mid=page.width/2
      const left=lines.filter(r=>r.k===k&&r.r<mid+20&&r.l<mid-55)
      const right=lines.filter(r=>r.k===k&&r.l>mid-20&&r.r>mid+55)
      if(Math.min(left.length,right.length)<(k===2&&/^(Nedarim|Horayot) /.test(page.ref)?2:5))return slots(lines,k)
      // The gap between the column heads can be narrower than a word.
      // Merging across it interleaves the first lines of the two columns.
      const halves=new Set([...left,...right])
      const rest=lines.filter(r=>r.k===k&&!halves.has(r))
      for(const row of rest){
        if(span(row)<mid*.56)(row.l+row.r>2*mid?right:left).push(row)
      }
      const ordered=a=>slots(a.sort((a,b)=>a.y-b.y||b.r-a.r),k)
      return [...ordered(right),...ordered(left),...ordered(rest.filter(r=>span(r)>=mid*.56))]
    }))
    for(const [k,source] of columns.entries()){
      // Scan order may differ from the order of the Gemara references.
      // Keep each original index and expose the complete indexed text.
      const flow=page.flow?.[k]
      const order=flow?.order??page.readingOrder?.[k]
      const adjacent=new Map()
      for(const record of order||[]){
        if(record.length===5&&!adjacent.has(record[0]))adjacent.set(record[0],await neighbor(record[0]))
      }
      const original=order?order.flatMap(record=>{
        if(record.length===5){
          const [delta,i,j,lo,hi]=record
          const part=adjacent.get(delta)[k]?.find(p=>p.i===i&&p.j===j)
          return part?[{...part,words:part.words.slice(lo,hi),bold:Math.max(0,(part.bold||0)-lo),extra:[delta,lo,hi]}]:[]
        }
        const [index,lo,hi]=Array.isArray(record)?record:[record]
        const part=source[index]
        if(!part)return []
        return lo===undefined?[part]:[{...part,words:part.words.slice(lo,hi),bold:Math.max(0,(part.bold||0)-lo),extra:[0,lo,hi]}]
      }):source
      if(k===4&&!page.columns?.[4]&&!flow?.rows)continue
      let rows=flow?.rows?printedRows(groups,k,flow.rows,lines):groups[k],column=original
      if(flow?.range)column=await sharedRange(source,k,flow.range,neighbor)
      // Both columns on this leaf carry Tosafot in RTL reading order.
      if(page.ref==='Nazir 33b'&&!flow?.rows){
        if(k!==2)continue
        const halves=[true,false].map(right=>lines.filter(r=>(r.l>page.width/2)===right))
        rows=halves.flatMap(half=>slots(half.map(r=>({...r,k:2})),2))
      }
      if(!rows.length)continue
      const coverage=page.coverage?.[k]
      if(k&&!flow?.range&&!flow?.order&&!coverage&&!page.columns?.[k]&&page.ref!=='Nazir 33b'){
        column=subset(rows,column,hash)
        const extra=await continuation(rows,column,k,neighbor,hash)
        if(extra.length)column=extra[0].extra[0]<0?extra.concat(column):column.concat(extra)
      }
      // The final Tosafot crosses onto 44b. The catchword under the
      // preceding line previews the first word of that continuation.
      if(page.ref==='Niddah 44a'&&k===2){
        const last=column.at(-1)
        if(last?.i===17&&last.words[135]==='חותך'&&last.words[136]==='אבר'){
          column=[...column.slice(0,-1),{...last,words:last.words.slice(0,136),extra:[0,0,136]}]
        }
      }
      let words=tokens(column)
      if(!words.length)continue
      if(words.length<rows.length){
        rows.sort((a,b)=>span(b)-span(a)).splice(words.length)
        rows.sort((a,b)=>a.y-b.y)
      }
      if(page.ink||page.ocr)for(const row of rows){
        const id=[k,Math.round(row.l),Math.round(row.y),Math.round(row.r)].join(',')
        row.ink=page.ink?.[id]
        const edges=page.ocr?.[id]
        if(edges){
          row.starts=[...row.starts||[],edges[0]]
          row.ends=[...row.ends||[],edges[1]]
        }
      }
      const frame=!k&&words.length>1&&page.frame
      // Reserve both source offsets so the first body line starts after the framed word.
      const framedWords=frame&&column[0].words.length>1&&words.length>2&&clean(words[0])==='מתני'?2:1
      let cuts
      if(frame){
        const [x,y,w,h]=frame
        rows=rows.slice(0,words.length-framedWords)
        cuts=[0,...breaks(rows,words.slice(framedWords),hash).map(n=>n+framedWords)]
        rows.unshift({l:x,r:x+w,y:y+h/2,h})
      }else cuts=breaks(rows,words,hash)
      let matched=hits(rows,words,cuts,hash)
      if(k&&!flow?.rows&&matched<rows.length&&rows.length>=8){
        // When the same commentary occupies both margins, read down the
        // right column before moving left. Compare both orders against ink.
        const right=rows.filter(r=>r.l>=page.width*.47)
        const left=rows.filter(r=>r.r<=page.width*.53&&!right.includes(r))
        if(Math.min(left.length,right.length)>=4){
          const other=rows.filter(r=>!left.includes(r)&&!right.includes(r))
          for(const order of [[...right,...left,...other],[...left,...right,...other],rows.slice().sort((a,b)=>a.y-b.y||b.r-a.r)]){
            const path=breaks(order,words,hash)
            const count=hits(order,words,path,hash)
            if(count>matched+2){rows=order;cuts=path;matched=count}
          }
        }
      }
      if(k&&!flow?.range&&!flow?.order&&!order?.some(Array.isArray)&&matched<.95*rows.length&&page.ref!=='Nazir 33b'){
        const found=await printedWindow(rows,k,original,neighbor,hash,evidence(rows,words,cuts,hash).confirmed,coverage)
        if(found){
          column=found.column
          words=found.words
          cuts=found.cuts
          matched=found.support
        }
      }
      // An end-of-tractate colophon, notes or a second commentary can
      // share a label with the text. Keep all words and test an earlier
      // finish, accepting it only when more endpoints actually agree.
      if(!flow?.range&&!flow?.order&&!frame&&matched<rows.length*.65&&rows.length>=6){
        const area=capacity(rows),length=offsets(words).at(-1)
        if(length/area<1.95){
          const expected=length/(k?2.25:2.1)
          let best=matched,bestRows=rows
          for(const reverse of [false,true]){
            let used=0
            for(let i=1;i<rows.length;i++){
              const row=rows[reverse?rows.length-i:i-1]
              used+=span(row)/row.h
              if(used<expected*.68||used>expected*1.4||i<2)continue
              const trial=reverse?rows.slice(-i):rows.slice(0,i)
              const path=breaks(trial,words,hash),count=hits(trial,words,path,hash)
              if(count>best&&count>=i*.65){best=count;bestRows=trial;cuts=path}
            }
          }
          rows=bestRows;matched=best
        }
      }
      // A wide opening can be split between two commentaries by the scan.
      // Keep the matched passage boundaries, then replace only the affected
      // baselines and carry forward the measured weights for lower rows.
      let weights=flow?.weights
      if(flow?.opening){
        const [through,...boxes]=flow.opening
        const first=printedRows(groups,k,boxes,lines)
        const below=rows.filter(row=>row.y>through)
        if(weights){
          const unit=sum(weights)/sum(rows.map(span))
          weights=first.map(row=>span(row)*unit).concat(weights.filter((_,i)=>rows[i].y>through))
        }
        rows=first.concat(below)
        if(!rows.length||rows.length>words.length)throw Error('Invalid opening for '+page.ref+' column '+k)
        if(!weights){
          cuts=breaks(rows,words,hash)
          matched=hits(rows,words,cuts,hash)
        }
      }
      if(weights){
        const offset=frame?1:0
        const weighted=rows.slice(offset)
        if(weighted.length!==weights.length||weights.some(w=>!Number.isFinite(w)||w<=0))
          throw Error('Invalid scan weights for '+page.ref+' column '+k)
        const path=breaks(weighted,words.slice(frame?framedWords:0),hash,null,weights,flow.balance)
        cuts=frame?[0,...path.map(n=>n+framedWords)]:path
        matched=hits(rows,words,cuts,hash)
      }
      // Correct the scan boxes only after selecting the source passage.
      // Each edit is [start, deleteCount, ...[left, centerY, right]] in
      // descending index order. A framed opening has its own word and box.
      const footer=page.footer?.[k]
      const corrected=footer&&footer[0]===rows.length
      if(corrected){
        const height=median(rows.map(r=>r.h))
        rows=rows.slice()
        for(const [start,count,...boxes] of footer.slice(1)){
          const replacement=printedRows(groups,k,boxes.map(([l,y,r])=>[l,r,y,height]),lines)
          rows.splice(start,count,...replacement)
        }
        if(!rows.length||rows.length>words.length)throw Error('Invalid footer for '+page.ref+' column '+k)
      }
      // Refit only the reviewed columns after selecting the source range.
      // A scan endpoint can otherwise attract a whole run of one-word lines.
      const balance=page.balance?.includes(k)?'column':undefined
      if(balance||corrected){
        const offset=frame?1:0
        const path=breaks(rows.slice(offset),words.slice(frame?framedWords:0),hash,null,null,balance)
        cuts=frame?[0,...path.map(n=>n+framedWords)]:path
        matched=hits(rows,words,cuts,hash)
      }
      // A separate printed block starts with a complete commentary entry.
      // Fit each side of the boundary independently, preserving source offsets.
      if(flow?.split){
        const [row,part]=flow.split
        const start=tokens(column.slice(0,part)).length
        if(row<=0||row>=rows.length||part<=0||part>=column.length)
          throw Error('Invalid printed block boundary for '+page.ref)
        const first=breaks(rows.slice(0,row),words.slice(0,start),hash,null,null,'column')
        const next=breaks(rows.slice(row),words.slice(start),hash,null,null,'column')
        cuts=first.concat(next.slice(1).map(n=>n+start))
        matched=hits(rows,words,cuts,hash)
      }
      if(!k||flow?.separateChapters){
        separateChapters(column,rows,cuts)
        matched=hits(rows,words,cuts,hash)
      }
      inspect?.(k,rows,words,cuts,!!frame)
      const plan=page.plan?.[k]
      if(plan){
        const path=applyPlan(plan,words,cuts,rows)
        if(path!==cuts){
          applied.push(k)
          cuts=path
          matched=hits(rows,words,cuts,hash)
        }
      }
      if(!k&&page.chapterRows&&restoreChapterRows(page.chapterRows,words,cuts,rows))
        matched=hits(rows,words,cuts,hash)
      if(page.edges?.[k])restoreEdges(rows,page.edges[k])
      const adv=offsets(words),size=rounded(median(rows.map(r=>r.h))*(k?1.15:1.12))
      const {confirmed,visual}=evidence(rows,words,cuts,hash)
      stats.push([k,rows.length,matched,words.length,visual,confirmed])
      let offset=0
      for(const part of column){
        const {i,j,extra}=part,end=offset+part.words.length,chunks=[]
        const opening=k&&!extra?phrase(columns[0][i]?.words,part.words):[]
        const bold=part.bold||(opening.length?opening[1]-opening[0]:0)
        for(let t=Math.max(0,lowerBound(cuts,offset)-1);t<rows.length&&cuts[t]<end;t++){
          const a=Math.max(offset,cuts[t]),b=Math.min(end,cuts[t+1])
          if(a>=b)continue
          const row=rows[t],unit=span(row)/(adv[cuts[t+1]]-adv[cuts[t]])
          const x=row.r-(adv[b]-adv[cuts[t]])*unit
          // An inset may switch to smaller type within the same column.
          const inset=flow?.smallPrint
          const fs=inset&&t>=inset[0]&&t<=inset[1]?inset[2]:size
          const chunk=[rounded(x),rounded(row.y),rounded((adv[b]-adv[a])*unit),fs,
            a-offset,b-offset,Math.max(a-offset,Math.min(b-offset,bold)),t]
          if(frame&&!t)chunk.push(frame[3])
          else if(row.wrapWidth){
            chunk.push(0,rounded(row.wrapWidth))
            if(row.wrapRight>row.r)chunk.push(rounded(row.wrapRight))
          }
          chunks.push(chunk)
        }
        if(chunks.length)result.push([k,i,j,part.words.length,opening,chunks,...(extra||[])])
        offset=end
      }
    }
    return {result,stats,applied}
  }
  // Keep the text readable if an individual layout asset cannot be loaded.
  function approximate(ref,columns){
    const result=[],right=ref.endsWith('a')?1:2
    result.approximate=true
    const mainWidth=180+120*columns.slice(1,3).filter(c=>!c.length).length
    for(const [k,parts] of columns.slice(0,3).entries()){
      const left=k?(k===right?310:0):(columns[3-right].length?120:0)
      const size=k?11:13,width=k?110:mainWidth
      let y=0
      for(const {i,j,words,bold} of parts){
        const chunks=[]
        for(let a=0,b=0;a<words.length;a=b){
          let used=0
          while(b<words.length){
            const advance=(words[b].length+.65)*size*(k ? .4 : .49)
            if(b>a&&used+advance>width)break
            used+=advance
            b++
          }
          const w=b===words.length?Math.min(width,used):width
          chunks.push([left+width-w,y,w,size,a,b,Math.max(a,Math.min(b,bold))])
          y+=size*1.12
        }
        if(chunks.length)result.push([k,i,j,words.length,[],chunks])
      }
    }
    return result
  }
  return {applyPlan,chapterOpenings,isHadran,prepare,printedOn,destinations,innerAuthor,fromJSON,align,sections,catchwords,firstPrinted,breaks,slots,separateSlots,identify,approximate}
})()
