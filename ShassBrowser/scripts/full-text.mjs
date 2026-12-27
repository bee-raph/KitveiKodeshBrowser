// Adapted under the MIT license. See public/third-party-LICENSE.txt.
// Intern Hebrew words so each cell compares integers. The build runs offline.
export function align(a,b){
  const ids=new Map()
  function id(w){
    if(!ids.has(w))ids.set(w,ids.size+1)
    return ids.get(w)
  }
  const x=a.map(id),y=b.map(id)
  const width=b.length+1
  const dp=new Uint16Array((a.length+1)*width)
  for(let i=a.length-1;i>=0;i--){
    const row=i*width
    for(let j=b.length-1;j>=0;j--){
      const p=row+j
      dp[p]=x[i]===y[j]?dp[p+width+1]+1:Math.max(dp[p+width],dp[p+1])
    }
  }
  const matches=[]
  let i=0,j=0
  while(i<x.length&&j<y.length){
    if(x[i]===y[j])matches.push([i++,j++])
    else if(dp[(i+1)*width+j]>=dp[i*width+j+1])i++
    else j++
  }
  return matches
}

// OCR is noisier than a transcription. Only project a break within an
// anchored run, with equal word counts and similar lengths across any gap.
export function project({words,print,frame,cuts,rows}){
  const scan=print.flat()
  if(!scan.length||words.length*scan.length>12000000)return cuts
  const pairs=align(words,scan)
  if(pairs.length<.4*Math.max(words.length,scan.length))return cuts
  const out=cuts.slice()
  let j=0,at=0
  for(let t=1;t<print.length;t++){
    at+=print[t-1].length
    if((frame&&t===1)||!print[t-1].length||!print[t].length)continue
    while(j<pairs.length&&pairs[j][1]<at)j++
    if(!j||j===pairs.length)continue
    const [a,b]=pairs[j-1],[c,d]=pairs[j]
    if(c-a!==d-b||c-a>4)continue
    const next=a+at-b
    if(next===cuts[t]||Math.abs(next-cuts[t])>4)continue
    if(next<=out[t-1]||next>=cuts[t+1])continue
    let reliable=true
    for(let i=a+1;i<c;i++){
      if(Math.abs(words[i].length-scan[b+i-a].length)>1)reliable=false
    }
    // Reject isolated matches across missing passages or broken columns.
    if(j<2||j+1>=pairs.length||b-pairs[j-2][1]>5||pairs[j+1][1]-d>5)continue
    if(!reliable)continue
    out[t]=next
  }
  // Reject a change that introduces a severe width outlier.
  const prefix=[0]
  for(const w of words)prefix.push(prefix.at(-1)+w.length+.65)
  const density=(path,i)=>(prefix[path[i+1]]-prefix[path[i]])/(rows[i][2]-rows[i][0])
  const typical=rows.map((_,i)=>density(cuts,i)).sort((a,b)=>a-b)[rows.length>>1]
  for(let i=0;i<rows.length;i++){
    if(out[i]===cuts[i]&&out[i+1]===cuts[i+1])continue
    if(density(out,i)>Math.max(typical*1.35,density(cuts,i))||density(out,i)<Math.min(typical*.55,density(cuts,i))){
      out[i]=cuts[i]
      out[i+1]=cuts[i+1]
    }
  }
  return out
}

// Compare contiguous runs of proposed edits as a unit. A single shifted
// boundary affects two rows. Require a positive margin over the old fit
// and do not introduce a new extreme row or sacrifice OCR endpoint support.
export function verified(col,proposal=project(col),strict=false){
  const {words,cuts,ink,frame,print}=col
  if(proposal===cuts)return cuts
  const width=[0]
  for(const w of words)width.push(width.at(-1)+w.length)
  const first=frame?1:0
  const unit=ink.slice(first).reduce((a,b)=>a+b,0)/(width.at(-1)-width[cuts[first]])
  if(!(unit>0&&Number.isFinite(unit)))return cuts
  const out=cuts.slice()
  for(let t=first+1;t<cuts.length-1;t++){
    if(proposal[t]===cuts[t])continue
    const start=t-1
    while(proposal[t+1]!==cuts[t+1])t++
    let gain=0,votes=0,safe=true,severe=false
    for(let i=start;i<=t;i++){
      const measured=ink[i]/unit
      const old=width[cuts[i+1]]-width[cuts[i]]
      const next=width[proposal[i+1]]-width[proposal[i]]
      const miss=Math.abs(next-measured)
      const prior=Math.abs(old-measured)
      gain+=prior-miss
      if(!measured||!next||(miss>prior&&Math.max(next/measured,measured/next)>1.6))severe=true
      if(miss>prior+1.5)safe=false
      for(const path of [proposal,cuts]){
        const support=Number(print[i][0]===words[path[i]])+Number(print[i].at(-1)===words[path[i+1]-1])
        votes+=path===proposal?support:-support
      }
    }
    // Ink varies by glyph and by font. Let the text resolve ordinary
    // density differences when the sequence adds endpoint evidence.
    const supported=safe&&gain>.5&&votes>=0
    if(!severe&&(supported||(!strict&&votes>0)))for(let j=start+1;j<=t;j++)out[j]=proposal[j]
  }
  return out
}

// Count character edits against the newly registered PDF layer. A joined
// string lets OCR split or join tokens without changing the score.
function edits(a,b){
  let prev=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=0;i<a.length;i++){
    const next=[i+1]
    for(let j=0;j<b.length;j++)
      next.push(Math.min(prev[j+1]+1,next[j]+1,prev[j]+Number(a[i]!==b[j])))
    prev=next
  }
  return prev[b.length]
}

// An ambiguous boundary can discard a good sequence of neighboring cuts.
// Reconsider only whole multi-break runs in untouched baseline ranges.
// Both proposals must satisfy the original width guards. Use the corrected
// OCR as judge, never the Tesseract validation text.
export function recoverRuns(col,primary,alternate){
  const {words,print,cuts}=col
  const out=primary.slice()
  for(let i=1;i<cuts.length-1;i++){
    if(primary[i]===alternate[i])continue
    const start=i-1
    while(primary[i+1]!==alternate[i+1])i++
    if(i-start<2||primary.slice(start+1,i+1).some((n,j)=>n!==cuts[start+1+j]))continue
    let support=0,gain=0
    for(let t=start;t<=i;t++){
      const scan=print[t]
      if(!scan.length){gain=-Infinity;break}
      for(const path of [alternate,primary]){
        const row=words.slice(path[t],path[t+1])
        const sign=path===alternate?1:-1
        gain-=sign*edits(row.join(''),scan.join(''))
        support+=sign*(Number(row[0]===scan[0])+Number(row.at(-1)===scan.at(-1)))
      }
    }
    if(support>=2&&gain>=3*(i-start+1))
      for(let j=start+1;j<=i;j++)out[j]=alternate[j]
  }
  return out
}
