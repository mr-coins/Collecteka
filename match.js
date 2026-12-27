import catalog,{asset} from './runtime.js'
import patterns from './patterns.json'
import {fingerprint,compare} from './fingerprint.js'

export const cats=['Все','Монеты','Банкноты','Марки','Часы','Карточки','Медали','Ордена','Жетоны','Значки','Антиквариат','Другое']
export const hints=[
 'Поместите предмет в центр. Избегайте бликов.',
 'Снимите обе стороны, затем гурт, если он доступен.',
 'Снимите всю купюру с полями. Проверьте серию и подписи.',
 'Снимите зубцы по краям и штемпель крупно.',
 'Снимите циферблат, заводную головку и крышку. Скройте серийный номер.',
 'Снимите обе стороны, углы, номер и обозначение выпуска.',
 'Покажите надписи, дату и подпись медальера.',
 'Добавьте оборотную сторону, клейма и крепление.',
 'Снимите обе стороны на ровном фоне. Укажите диаметр.',
 'Покажите лицевую сторону, застёжку и знак производителя.',
 'Снимите силуэт целиком, основание, клеймо и следы реставрации.',
 'Снимите общий вид и отличительные детали крупно.'
]
export const norm=t=>String(t||'').toLowerCase().replaceAll('ё','е').replace(/[^\p{N}\p{L}]+/gu,' ').trim()
export const content=r=>norm([r.title,r.place,r.year,r.note,r.terms,cats[r.cat],r.story,r.tags?.join(' '),r.memo].join(' '))
export function search(r,q){
 const words=norm(q).split(' ').filter(v=>!['с','из','по','в','на','под','мне','и','у','найди','найти','года','год','покажи','хочу','моей','там'].includes(v))
 const str=content(r)
 return words.every(v=>str.includes(v)||(/^[а-я]{5,}$/.test(v)&&str.includes(v.replace(/(ого|ой|ым|ая|ие|ые|ой|ых|ов|ом|ами|ам|у|а|ы|и|е|я)$/,''))))
}
export function frame(input,size=1500,crop=0){
 let w=input.videoWidth||input.naturalWidth||input.width,h=input.videoHeight||input.naturalHeight||input.height
 if(!w||!h)throw Error('Кадр недоступен')
 const side=Math.round(Math.min(w,h)*crop),sw=side||w,sh=side||h
 const s=size===96?0:Math.min(1,size/Math.max(sw,sh))
 const c=document.createElement('canvas')
 c.width=s?Math.max(1,Math.round(sw*s)):96;c.height=s?Math.max(1,Math.round(sh*s)):96
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
 ctx.drawImage(input,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height)
 return c
}
export const compress=(c,quality=.87)=>new Promise((ok,fail)=>c.toBlob(v=>v?ok(v):fail(Error('Не удалось сохранить кадр')),'image/jpeg',quality))
export const timeout=(p,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Не удалось обработать файл. Попробуйте другое фото.')),ms)
 p.then(resolve,reject).finally(()=>clearTimeout(timer))
})
export async function readFrame(url,video=false){
 if(!video){
  const i=new Image();i.src=url
  await timeout(i.decode(),10000)
  return [frame(i)]
 }
 const v=document.createElement('video')
 v.muted=true;v.playsInline=true;v.preload='auto'
 const wait=name=>timeout(new Promise((ok,no)=>{v['on'+name]=ok;v.onerror=()=>no(Error('Не удалось прочитать видео'))}),9500)
 try{
  const loaded=wait('loadeddata');v.src=url;await loaded
  const out=[]
  for(const t of [.1,.5,.85]){
   if(isFinite(v.duration)&&v.duration>.15){
    const seek=wait('seeked');v.currentTime=v.duration*t;await seek
   }else if(out.length)break
   out.push(frame(v,1200))
  }
  return out
 }finally{v.removeAttribute('src');v.load()}
}
async function lettering(frames){
 if(!window.Tesseract)await new Promise((ok,no)=>{
  const s=document.createElement('script');s.onload=ok;s.onerror=no;s.src=asset('ocr/tesseract.min.js');document.head.append(s)
 })
 let w
 try{
  const root=new URL(asset('ocr/'),location.origin).href
  w=await window.Tesseract.createWorker('eng',1,{workerPath:root+'worker.min.js',workerBlobURL:false,corePath:root+'tesseract-core-lstm.js',langPath:root,gzip:false,errorHandler:()=>{}})
  await w.setParameters({tessedit_pageseg_mode:'11'})
  let message=''
  for(const f of frames.slice(0,3))message+=' '+(await w.recognize(frame(f,1100))).data.text
  return message.trim()
 }finally{if(w)await w.terminate()}
}
export async function match(frames,report){
 report('Сравниваем изображения')
 const extra=await timeout(fetch(asset('supplement.json')).then(r=>r.json()),3000).catch(()=>({}))
 const refs={...patterns,...extra}
 const samples=frames.flatMap(f=>[0,1,.85,.65,.5,.35,.27,.24,.2].map(z=>fingerprint(frame(f,96,z).getContext('2d').getImageData(0,0,96,96).data))).filter(Boolean)
 const rows=catalog.map(r=>({r,visual:Math.max(0,...(refs[r.id]||[]).flatMap(v=>samples.map(s=>compare(s,v))))}))
 let letters='',failed=false
 if(samples.length&&!rows.some(x=>x.visual>=.9)){
  report('Читаем надписи на устройстве')
  try{letters=await timeout(lettering(frames),24000)}catch{failed=true}
 }
 const words=[...new Set(norm(letters).split(' ').filter(w=>w.length>3&&!['with','this','that','from'].includes(w)))]
 const results=rows.map(({r,visual})=>{
  const terms=content(r).split(' '),hits=words.filter(w=>terms.includes(w))
  return {r,visual,hits,rank:visual+Math.min(.28,hits.length*.08)}
 }).filter(x=>x.visual>=.785||x.hits.length>=2||x.hits.length===1&&x.visual>.69).sort((a,b)=>b.rank-a.rank).slice(0,3)
 return {letters,failed,results}
}
