import {findText} from './discover.js'
import catalog,{asset,loadArchive} from './runtime.js'
import patterns from './patterns.json'
import {objectBox,compareLibrary,rankScans,tokens,duplicates,alternative} from './vision.js'
import {askAI} from './intelligence.js'
import {fingerprint} from './fingerprint.js'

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
export const search=(r,q)=>findText(r,q,cats[r.cat])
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
async function lettering(frames,signal){
 if(!window.Tesseract)await new Promise((ok,no)=>{
  const s=document.createElement('script');s.onload=ok;s.onerror=no;s.src=asset('ocr/tesseract.min.js');document.head.append(s)
 })
 let w
 const cancel=()=>{if(w){w.terminate();w=null}}
 signal.addEventListener('abort',cancel,{once:true})
 try{
  const root=new URL(asset('ocr/'),location.origin).href
  w=await window.Tesseract.createWorker(['eng','rus'],1,{workerPath:root+'worker.min.js',workerBlobURL:false,corePath:root+'tesseract-core-lstm.js',langPath:root,gzip:false,errorHandler:()=>{}})
  signal.throwIfAborted()
  await w.setParameters({tessedit_pageseg_mode:'11'})
  let lines=[]
  for(const f of frames.slice(0,2)){
   signal.throwIfAborted()
   const data=(await w.recognize(frame(f,1100),{},{text:true,blocks:true})).data
   const words=data.blocks?.flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words)))||[]
   lines.push(words.length?words.filter(x=>x.confidence>=54&&tokens(x.text).length).map(x=>x.text).join(' '):data.confidence>65?data.text:'')
  }
  return lines.join(' ').trim().slice(0,600)
 }finally{signal.removeEventListener('abort',cancel);cancel()}
}
function pixels(f){
 return f.getContext('2d',{willReadFrequently:true}).getImageData(0,0,f.width,f.height).data
}
export function isolate(f){
 const small=frame(f,160)
 const box=objectBox(pixels(small),small.width,small.height)
 if(!box)return f
 const d=Math.round(Math.min(f.width,f.height)*box.side*1.03)
 const c=document.createElement('canvas')
 c.width=c.height=d
 const ctx=c.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,d,d)
 ctx.drawImage(f,Math.round(d/2-box.x*f.width),Math.round(d/2-box.y*f.height))
 return c
}
function signatures(f,crop){
 const prints=[0,1,.85,.65,.5,.35,.27,.24,.2].map(z=>fingerprint(pixels(frame(f,96,z))))
 const small=frame(crop,96)
 const c=document.createElement('canvas');c.width=c.height=96
 const ctx=c.getContext('2d',{willReadFrequently:true})
 for(const angle of [0,90,180,270,-9,9]){
  ctx.fillStyle='white';ctx.fillRect(0,0,96,96)
  ctx.save();ctx.translate(48,48);ctx.rotate(angle*Math.PI/180);ctx.drawImage(small,-48,-48);ctx.restore()
  prints.push(fingerprint(pixels(c)))
 }
 return prints.filter(Boolean)
}
export async function personalPrints(photos){
 const keys=new Set()
 for(const url of photos){
  if(!url.startsWith('data:image/'))continue
  try{
   const [f]=await readFrame(url)
   for(const c of [f,isolate(f)])keys.add(fingerprint(pixels(frame(c,96))))
  }catch{}
 }
 return [...keys].filter(Boolean)
}
export async function match(frames,report,cat,signal,items=[]){
 report('Выделяем предмет на фото')
 const preload=Promise.all([
  timeout(loadArchive(),7500).catch(()=>0),
  timeout(fetch(asset('reference-archive.json')).then(r=>r.json()),6000).catch(()=>({}))
 ])
 const objects=[],samples=new Set()
 for(const f of frames){
  signal.throwIfAborted()
  await new Promise(resolve=>setTimeout(resolve,0))
  const crop=isolate(f)
  objects.push(crop)
  for(const key of signatures(f,crop))samples.add(key)
 }
 const [archive,more]=await preload
 signal.throwIfAborted()
 const refs={...patterns,...more}
 const rows=cat?catalog.filter(r=>r.cat===cat):catalog
 const selected=Object.fromEntries(catalog.filter(r=>refs[r.id]).map(r=>[r.id,refs[r.id]]))
 const personal=duplicates([...samples],items,cat)
 const coverage={personal:personal.checked,archive:!!archive,images:Object.keys(selected).length,records:rows.length,frames:frames.length,crops:objects.filter((c,i)=>c!==frames[i]).length}
 report('Сравниваем с эталонами · '+coverage.images)
 const visuals=compareLibrary([...samples],selected)
 const other=alternative(catalog,cat,visuals)
 let results=rankScans(rows,'',visuals),letters='',failed=false,ai=null,aiFailed=false
 const strong=results[0]?.visual>=.9
 const focused=await Promise.all(objects.slice(0,2).map(c=>compress(frame(c,1050))))
 if(samples.size){
  report('Готовим анализ')
  try{ai=await askAI(objects.slice(0,8),asset('ai-worker.js'),report,signal)}
  catch{signal.throwIfAborted();aiFailed=true}
 }
 if(!other&&!strong&&samples.size&&!personal.ids.length){
  report('Читаем надписи')
  const controller=new AbortController()
  try{letters=await timeout(lettering(objects,AbortSignal.any([signal,controller.signal])),14000)}catch{failed=true}
  finally{controller.abort()}
  signal.throwIfAborted()
  report('Проверяем по каталогу')
  results=rankScans(rows,letters,visuals)
 }
 const group=cat||ai?.cat
 const nearby=[]
 for(const item of ai?.near||[]){
  const r=rows.find(x=>x.id===item.id)
  if(!r||group&&r.cat!==group||results.some(x=>x.r.id===r.id))continue
  nearby.push(r)
  if(nearby.length===3)break
 }
 return {other,duplicates:personal.ids,letters:tokens(letters).length>=2?letters:'',failed,results,coverage,strong,ai,aiFailed,nearby,focused,blank:!samples.size}
}
