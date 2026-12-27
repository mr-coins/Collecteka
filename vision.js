// Shared by browser, Node tests and the museum index builder.
// Locate a darker object inside a plain mount. Reject low-contrast or partial boxes.
export function objectBox(rgba,w,h){
 const light=[]
 for(let i=0;i<w*h;i++)light.push((rgba[i*4]*3+rgba[i*4+1]*6+rgba[i*4+2])/10)
 const sorted=light.slice().sort((a,b)=>a-b),bg=sorted[Math.floor(.78*w*h)]
 if(bg<82||bg-sorted[Math.floor(.023*w*h)]<24)return null
 const ring=circle(light,w,h)
 if(ring)return ring
 const cut=bg-Math.max(24,(bg-sorted[Math.floor(.02*w*h)])*.37)
 const xs=new Uint32Array(w),ys=new Uint32Array(h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(light[y*w+x]<cut){xs[x]++;ys[y]++}
 }
 function bounds(hist){
  const limit=Math.max(2,Math.max(...hist)*.13)
  return [hist.findIndex(n=>n>=limit),hist.findLastIndex(n=>n>=limit)]
 }
 const [l,r]=bounds(xs),[t,b]=bounds(ys)
 const width=r-l+1,height=b-t+1,d=Math.max(width,height)
 if(Math.min(width,height)<Math.min(w,h)*.105||d>Math.min(w,h)*.96||Math.min(width,height)<.52*d||l<1||t<1||r>=w-1||b>=h-1)return null
 return {x:(l+r+1)/(2*w),y:(t+b+1)/(2*h),side:d/Math.min(w,h)}
}
export const normalize=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/и\u0306/g,'й').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const ignored=new Set('with this that from year type roman coin coins the and medal silver gold unknown inscription possible probably image object reverse obverse portrait монета монеты медаль серебро золото год версия герб предмет'.split(' '))
export function tokens(s){
 return [...new Set(normalize(s).split(' ').filter(w=>w.length>=4&&w.length<=30&&!ignored.has(w)&&(!/^\d+$/.test(w)||/^(1\d{3}|20[0-2]\d)$/.test(w))))].slice(0,36)
}
const vocabulary=new WeakMap()
function index(r){
 let lookup=vocabulary.get(r)
 if(!lookup){
  lookup=new Set(normalize([r.title,r.place,r.year,r.note,r.terms,r.brand,r.kind,r.number,r.memo].join(' ')).split(' '))
  vocabulary.set(r,lookup)
 }
 return lookup
}
export function rankScans(rows,text,visuals=new Map(),cat=0){
 const terms=tokens(text),out=[]
 for(const r of rows){
  if(cat&&r.cat!==cat)continue
  const visual=visuals.get(r.id)||0
  if(!terms.length&&visual<.79)continue
  const lex=index(r),hits=terms.filter(t=>lex.has(t))
  const name=hits.some(x=>/[\p{L}]/u.test(x))
  const match=name&&(hits.length>=2||visual>=.69)
  if(visual<.79&&!match)continue
  const rank=visual>=.90?2+visual:Math.max(0,visual-.62)*3+Math.min(.84,hits.length*.23)+(hits.some(h=>/^\d{4}$/.test(h))?.08:0)
  out.push({r,hits,rank,visual})
 }
 out.sort((a,b)=>b.rank-a.rank)
 return out.slice(0,5)
}
export function validPrint(x){return typeof x==='string'&&/^[0-9a-f]{100}$/.test(x)}
const lookup=Uint8Array.from({length:256},(_,i)=>i.toString(2).replaceAll('0','').length)
const unpack=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16))
export function compareLibrary(samples,refs){
 const raw=samples.filter(validPrint).map(unpack)
 const out=new Map()
 if(!raw.length)return out
 for(const [id,prints] of Object.entries(refs)){
  if(!Array.isArray(prints))continue
  let min=126
  for(const print of prints.filter(validPrint)){
   const ref=unpack(print)
   for(const x of raw){
    let dist=0
    for(let k=0;k<50&&dist<min;k++)dist+=lookup[x[k]^ref[k]]
    if(dist<min)min=dist
   }
  }
  if(min<126)out.set(id,1-min/400)
 }
 return out
}
// A circular edge survives holder shadows, reflections and offset phone framing.
function circle(light,w,h){
 const phi=Array.from({length:32},(_,k)=>[Math.cos(k*Math.PI/16),Math.sin(k*Math.PI/16)])
 const m=Math.min(w,h),centerX=w/2,centerY=h/2
 let winner=null,best=0
 for(let r=Math.ceil(m*.074);r<m*.47;r++){
  const offsets=phi.map(([a,b])=>[r-2,r-1,r,r+1,r+2,r+3].map(d=>Math.round(a*d)+Math.round(b*d)*w))
  for(let y=Math.ceil(Math.max(r+4,centerY-m*.24));y<Math.min(h-r-4,centerY+m*.24);y+=2)
  for(let x=Math.ceil(Math.max(r+4,centerX-m*.21));x<Math.min(w-r-4,centerX+m*.21);x+=2){
   const i=y*w+x
   let score=0,support=0
   for(let j=0;j<32;j++){
    const q=offsets[j]
    const inner=Math.min(light[i+q[0]],light[i+q[1]],light[i+q[2]],light[i+q[3]])
    const outer=(light[i+q[4]]+light[i+q[5]])/2
    const v=outer-inner
    score+=Math.min(68,Math.max(0,v))
    if(v>17)support++
   }
   if(support<24)continue
   const value=score/32+support*.55+r*.12
   if(value>best&&value>41){best=value;winner={x:x/w,y:y/h,side:(r*2+1)/m}}
  }
 }
 return winner
}

// Personal descriptors are keyed by local item ID, never by public catalogue ID.
export function duplicates(samples,items,cat){
 const eligible=items.filter(i=>i.photos?.length&&i.localPrints?.length&&(!cat||i.cat===cat))
 const scores=compareLibrary(samples,Object.fromEntries(eligible.map(i=>[i.id,i.localPrints])))
 return {checked:eligible.length,ids:eligible.filter(i=>scores.get(i.id)>=.87)
  .sort((a,b)=>scores.get(b.id)-scores.get(a.id)).slice(0,3).map(i=>i.id)}
}

// Keep manual filters authoritative. Only offer an out-of-category alternative
// on a very close, unambiguous visual match. Never classify from a date alone.
export function alternative(records,cat,scores){
 if(!cat)return null
 const matches=rankScans(records,'',scores)
 const best=matches[0]
 if(!best||best.r.cat===cat||best.visual<.9||best.visual-(matches[1]?.visual||0)<.03)return null
 return best.r
}
