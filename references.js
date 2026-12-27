// Build-time only. Images remain on the museum CDN. Retain only comparison bits.
import sharp from 'sharp'
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs'
import {fingerprint} from './fingerprint.js'
import {objectBox,validPrint} from './vision.js'
export async function measure(buf){
 const img=sharp(buf,{limitInputPixels:24000000}).flatten({background:'#fff'}).toColourspace('srgb')
 const {width:w,height:h}=await img.metadata()
 const pixels=async s=>s.ensureAlpha().raw().toBuffer()
 const thumb=await img.clone().resize(160,160,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const region=objectBox(thumb.data,thumb.info.width,thumb.info.height)
 const prints=[fingerprint(await pixels(img.clone().resize(96,96,{fit:'fill'})))]
 if(region){
  const side=Math.min(w,h,Math.round(region.side*Math.min(w,h)))
  const left=Math.min(w-side,Math.max(0,Math.round(w*region.x-side/2))),top=Math.min(h-side,Math.max(0,Math.round(h*region.y-side/2)))
  prints.push(fingerprint(await pixels(img.clone().extract({left,top,width:side,height:side}).resize(96,96))))
 }
 return [...new Set(prints.filter(validPrint))]
}
async function generate(){
 const rows=JSON.parse(readFileSync('dist/museum.json')).filter(x=>/^cma\d+$/.test(x[0])&&/^https:\/\/openaccess-cdn\.clevelandart\.org\/[\w.-]+\/[\w.-]+_web\.jpg$/.test(x[13])).sort((a,b)=>a[1]-b[1])
 const dev=process.env.COLLECTEKA_CHANNEL==='dev'
 const file='reference-archive.json'
 const origin='https://mr-coins.github.io/Collecteka/'+(dev?'dev/':'')
 const old=await fetch(origin+file,{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).catch(()=>({}))
 const refs={},end=Date.now()+200000
 let cursor=0,failures=0
 for(const [id] of rows)if(Array.isArray(old?.[id])&&old[id].length&&old[id].length<=2&&old[id].every(validPrint))refs[id]=old[id]
 async function ingest(){
  while(cursor<rows.length&&Date.now()<end&&failures<25){
   const row=rows[cursor++],id=row[0]
   if(refs[id])continue
   try{
    const r=await fetch(row[13],{redirect:'error',signal:AbortSignal.timeout(9500),headers:{'User-Agent':'Collecteka/1.0 (+https://github.com/mr-coins/Collecteka)'}})
    if(r.status===429){failures=25;break}
    if(!r.ok||Number(r.headers.get('content-length'))>8500000)throw Error('HTTP '+r.status)
    const prints=await measure(Buffer.from(await r.arrayBuffer()))
    if(prints.length)refs[id]=prints
   }catch(e){if(++failures<=3)console.warn(id,e.message)}
   await new Promise(r=>setTimeout(r,220))
  }
 }
 await Promise.all(Array.from({length:4},ingest))
 const count=Object.keys(refs).length
 const previous=rows.filter(([id])=>old?.[id]?.length).length
 if(!count&&previous)throw Error('Refusing to drop museum index')
 writeFileSync('dist/'+file,JSON.stringify(refs))
 const info=JSON.parse(readFileSync('dist/version.json'))
 info.museumReferences=count
 info.visualReferences=count+Object.keys(JSON.parse(readFileSync('patterns.json'))).length
 writeFileSync('dist/version.json',JSON.stringify(info))
 const message='Cleveland CC0 · '+count+' / '+rows.length+' indexed · '+info.visualReferences+' visual records total'
 console.log(message)
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,message+'\n')
}
if(process.argv[1]?.endsWith('/references.js'))await generate()
