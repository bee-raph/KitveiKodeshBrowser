// Dates are civil days. UTC arithmetic keeps the cycle independent of DST.
globalThis.dafYomi=(()=>{
  const order=['Berakhot','Shabbat','Eruvin','Pesachim','Shekalim','Yoma','Sukkah',
    'Beitzah','Rosh Hashanah','Taanit','Megillah','Moed Katan','Chagigah','Yevamot',
    'Ketubot','Nedarim','Nazir','Sotah','Gittin','Kiddushin','Bava Kamma','Bava Metzia',
    'Bava Batra','Sanhedrin','Makkot','Shevuot','Avodah Zarah','Horayot','Zevachim',
    'Menachot','Chullin','Bekhorot','Arakhin','Temurah','Keritot','Meilah','Kinnim',
    'Tamid','Middot','Niddah']
  const books=new Map(shassCatalog.map(([key,label,,last])=>[key,[label,2,parseInt(last)]]))
  books.set('Shekalim',['שקלים',2,22])
  books.set('Kinnim',['קינים',23,25])
  books.set('Tamid',['תמיד',26,33])
  books.set('Middot',['מידות',34,37])
  const first=Date.UTC(1923,8,11),eighth=Date.UTC(1975,5,24)
  return day=>{
    if(!Number.isFinite(day)||day<first)return null
    const early=day<eighth
    let offset=Math.floor((day-(early?first:eighth))/86400000)%(early?2702:2711)
    for(const key of order){
      const [label,start,end]=books.get(key)
      const count=(early&&key==='Shekalim'?13:end)-start+1
      if(offset<count){
        const daf=start+offset
        return {key,label,daf,ref:key+' '+daf+'a'}
      }
      offset-=count
    }
  }
})()
