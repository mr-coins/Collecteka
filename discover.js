export const freshFilters={price:false,place:'',sort:'default',tag:'',brand:'',kind:'',century:'',start:'',end:'',material:'',images:false}
const cache=new WeakMap()
const norm=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/и\u0306/g,'й').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const equivalents={монету:'монет',монета:'монет',монеты:'монет',монетку:'монет',часов:'часы',марку:'марк',марки:'марк',марок:'марк',птицы:'птиц',птицами:'птиц',птица:'птиц',римские:'рим',римский:'рим',золотые:'золот',серебряные:'серебр',серебра:'серебр',австрийские:'австр',старинные:'',наручных:'наручн',наручные:'наручн',карманные:'карманн',монетой:'монет',животными:'животн'}
const omit=new Set('с из по в на под мне и у для это год года годов найти найдите найди покажи пожалуйста хочу посмотреть старые а за про серии'.split(' '))
const queries=new Map()
export function findText(r,q,category=''){
 if(!q)return true
 let parts=queries.get(q)
 if(!parts){
  parts=norm(q).split(' ').filter(x=>!omit.has(x)).map(x=>equivalents[x]??(x.length>4?x.replace(/(ами|ого|ые|ых|ий|ую|ая|ов|ом|у|ы|и|а|е|я)$/,''):x))
  if(queries.size>60)queries.clear()
  queries.set(q,parts)
 }
 let text=cache.get(r)
 if(!text){
  text=norm([r.title,r.place,r.year,r.note,r.terms,r.brand,r.kind,category,r.origin?'':r.story,r.tags?.join(' '),r.memo].join(' '))
  cache.set(r,text)
 }
 return parts.every(x=>text.includes(x))
}
const romans='I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI'.split(' ')
export function years(r){
 if(Number.isFinite(r.a))return [r.a,r.b??r.a]
 const dates=r.year?.match(/\d+/g)?.map(Number)
 if(!dates){const c=romans.indexOf(r.year?.split(' ')[0])+1;return c?[(c-1)*100+1,c*100]:[]}
 return r.year.includes('до н.')?[-dates[0],-(dates[1]||dates[0])]:[dates[0],dates[1]||dates[0]]
}
export const century=y=>y?Math.ceil(Math.abs(y)/100)*Math.sign(y):0
export const era=n=>(romans[Math.abs(n)-1]||Math.abs(n))+' век'+(n<0?' до н. э.':'')
export function inRange(r,f){
 if(f.brand&&r.brand!==f.brand||f.kind&&r.kind!==f.kind||f.material&&r.mat!==f.material||f.price&&!r.sales?.length||f.place&&r.place!==f.place||f.tag&&!r.tags?.includes(f.tag)||f.images&&!r.img)return false
 if(!f.century&&!f.start&&!f.end)return true
 const [a,b]=years(r)
 if(a==null||f.start&&b<+f.start||f.end&&a>+f.end)return false
 return !f.century||century(a)<=+f.century&&century(b)>=+f.century
}
export function stats(posts,now=Date.now()){
 const counters=new Map()
 for(const p of posts){
  if(p.demo)continue
  const c=counters.get(p.thread)||{comments:0,ads:0,hot:0}
  if(['wanted','exchange'].includes(p.kind))c.ads++
  else c.comments++
  if(now-p.created<7*86400000)c.hot+=(1+Math.max(-.8,Math.min(3,p.score||0)))*Math.pow(.5,(now-p.created)/86400000)
  counters.set(p.thread,c)
 }
 return counters
}
export function rank(rows,feed,counters,sort){
 const highest=r=>Math.max(...r.sales.map(v=>v[1]))
 if(feed==='cost')return rows.filter(r=>r.sales?.length).sort((a,b)=>a.sales[0][2].localeCompare(b.sales[0][2])||highest(b)-highest(a))
 if(['comments','hot','ads'].includes(feed))return rows.filter(r=>counters.get(r.id)?.[feed]>0).sort((a,b)=>counters.get(b.id)[feed]-counters.get(a.id)[feed])
 if(sort==='abc')rows.sort((a,b)=>a.title.localeCompare(b.title,'ru'))
 if(sort==='new'||sort==='old')rows.sort((a,b)=>((years(a)[0]??(sort==='new'?-1e5:1e5))-(years(b)[0]??(sort==='new'?-1e5:1e5)))*(sort==='new'?-1:1))
 return rows
}
