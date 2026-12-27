import * as ort from './ai-runtime.js'
import {encode,interpret} from './neural.js'
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
ort.env.wasm.wasmPaths={mjs:new URL('./ai-loader.js',self.location.href).href}
const report=(label,percent)=>postMessage({label,percent})
const read=async name=>{
 const res=await fetch(name)
 if(!res.ok)throw Error('Missing '+name)
 return res.json()
}
let received=0,shown=-1
async function binary(name,size){
 const r=await fetch(name,{cache:'force-cache'})
 if(!r.ok)throw Error('Model unavailable')
 const bytes=new Uint8Array(size),source=r.body.getReader()
 let offset=0
 while(true){
  const {done,value}=await source.read()
  if(done)break
  bytes.set(value,offset)
  received+=value.length
  offset+=value.length
  const percent=Math.floor(received*100/(8957138+11210254))
  if(percent!==shown)report('Загружаем модель',shown=percent)
 }
 if(offset!==size)throw Error('Incomplete model')
 return bytes
}
self.onmessage=async({data})=>{
 try{
  const index=read('neighbors.json').catch(()=>({}))
  const [model,wasm,labels,motifs]=await Promise.all([
   binary('vision-9463.onnx',8957138),binary('ort-1.22.0.wasm',11210254),
   read('labelmap.vectors.json'),read('motifs.vectors.json')
  ])
  report('Запускаем анализ')
  ort.env.wasm.wasmBinary=wasm
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
  const views=[]
  for(const pixels of data){
   report(data.length===1?'Изучаем детали':'Кадр '+(views.length+1)+' из '+data.length)
   views.push(await encode(ort,session,pixels))
  }
  report('Сравниваем с каталогом')
  const answer=interpret(views,labels,motifs,await index)
  postMessage({answer})
 }catch{postMessage({unavailable:true})}
}
