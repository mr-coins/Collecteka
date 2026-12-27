// One dedicated, disposable worker per scan. Never upload a frame.
export function askAI(objects,workerURL,report,signal){
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted()
  const pixels=objects.map(obj=>{
   const c=document.createElement('canvas');c.width=c.height=224
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(obj,0,0,224,224)
   return ctx.getImageData(0,0,224,224).data
  })
  const worker=new Worker(workerURL,{type:'module'})
  const stop=()=>{
   worker.terminate()
   clearTimeout(timer)
   signal.removeEventListener('abort',fail)
  }
  const fail=()=>{stop();reject(signal.reason||Error('Local analysis unavailable'))}
  const timer=setTimeout(fail,60000)
  signal.addEventListener('abort',fail,{once:true})
  worker.onerror=worker.onmessageerror=fail
  worker.onmessage=({data})=>{
   if(data.label)report(data.label,data.percent)
   else if(data.answer){stop();resolve(data.answer)}
   else fail()
  }
  try{worker.postMessage(pixels,pixels.map(p=>p.buffer))}catch{fail()}
 })
}
// A deliberate text-only public reference lookup. Images never go to Wikipedia.
export async function sources(query,signal){
 const host=/[а-яё]/i.test(query)?'ru.wikipedia.org':'en.wikipedia.org'
 const url=new URL('https://'+host+'/w/api.php')
 url.search=new URLSearchParams({origin:'*',format:'json',action:'query',generator:'search',gsrsearch:query.trim().slice(0,120),gsrlimit:'4',prop:'extracts',exintro:'1',explaintext:'1',exchars:'260',exlimit:'4',redirects:'1'})
 const res=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),credentials:'omit',referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('No response')
 const data=await res.json()
 if(data.error)throw Error('Unavailable')
 return Object.values(data.query?.pages||{}).filter(r=>r.pageid>0).sort((a,b)=>a.index-b.index)
  .map(p=>({title:p.title,summary:p.extract?.slice(0,300),url:'https://'+host+'/?curid='+p.pageid}))
}
