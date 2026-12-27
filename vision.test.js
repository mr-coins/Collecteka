import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
import {museum} from './editions.js'
import {objectBox,compareLibrary,rankScans} from './vision.js'
import {buildEncoder,measure} from './references.js'
import {interpret,pack,unpack,tensor} from './neural.js'
import {sources,askAI} from './intelligence.js'
const rows=JSON.parse(readFileSync('catalog.json'))
const archive=JSON.parse(new TextDecoder().decode(unzipSync(readFileSync('museum.zip'))['museum.json'])).map(museum)
test('OCR includes museum rows, a date or generic word alone cannot identify an item',()=>{
 const r=archive.find(x=>x.title.includes('Maurice Tiberius'))
 assert.ok(rankScans(archive,'Maurice Tiberius').some(x=>x.r.id===r.id))
 assert.equal(rankScans(rows,'1899 coin silver medal').length,0)
 assert.equal(rankScans(rows,'ERZHERZOG RAINER PROTECTOR')[0].r.id,'baden')
 assert.equal(rankScans(rows,'FRANZ JOSEPH 1898')[0].r.id,'vienna')
 assert.equal(rankScans(rows,'FRANZ JOSEPH 1898',new Map(),1).length,0)
})
test('Blank frame and offset coin inside rectangular holder',()=>{
 const w=120,h=160,p=new Uint8Array(w*h*4).fill(220)
 assert.equal(objectBox(p,w,h),null)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(Math.hypot(x-53,y-93)<16||x>=14&&x<=103&&[45,132].includes(y))p.fill(90,(y*w+x)*4,(y*w+x)*4+3)
 }
 const hit=objectBox(p,w,h)
 assert.ok(Math.abs(hit.x*w-53)<3&&Math.abs(hit.y*h-93)<3&&Math.abs(hit.side*w-32)<5)
})
test('Index builder shares fingerprints with client. Malformed entries are ignored.',async()=>{
 const refs=await measure(unzipSync(readFileSync('assets.zip'),{filter:x=>x.name==='m.webp'})['m.webp'])
 assert.ok(refs.length>0)
 const scores=compareLibrary(refs,{m:refs,broken:['???']})
 assert.equal(scores.get('m'),1);assert.equal(scores.has('broken'),false)
 assert.equal(rankScans(rows,'',scores)[0].r.id,'m')
})
test('Real local inference identifies a coin without a catalogue, then ranks a known example',async()=>{
 const model=unzipSync(readFileSync('ai-model.zip'))
 const load=k=>JSON.parse(new TextDecoder().decode(model[k+'.vectors.json']))
 const encoder=await buildEncoder(model['vision.onnx'])
 try{
  const input=unzipSync(readFileSync('assets.zip'),{filter:x=>x.name==='m.webp'})['m.webp']
  const image=unpack(await encoder.descriptor(input))
  const classify=idx=>interpret([image],load('labelmap'),load('motifs'),idx)
  assert.equal(classify({}).cat,1)
  assert.equal(classify({}).title,'Монета')
  const {near,count}=classify({bad:'invalid',m:pack(image)})
  assert.equal(count,1)
  assert.equal(near[0].id,'m')
  assert.ok(near[0].score>.99)
 }finally{await encoder.close()}
})
test('Invalid frame, invalid descriptors, no confident answer and cancelled recognition',async()=>{
 assert.throws(()=>tensor([]))
 assert.throws(()=>unpack('bad'))
 const x=Float32Array.from({length:512},(_,i)=>i===0?1:0)
 const none=interpret([x],[[0,'Другое',pack(x)],[1,'Монета',pack(x.map(v=>-v))]],[])
 assert.equal(none.title,'')
 assert.equal(none.near.length,0)
 const abort=new AbortController()
 abort.abort()
 await assert.rejects(askAI([],null,null,abort.signal),{name:'AbortError'})
})
test('External lookup forwards only typed text and uses stable article IDs',async()=>{
 const previous=globalThis.fetch
 try{
  globalThis.fetch=async (u,o)=>{
   assert.equal(u.hostname,'ru.wikipedia.org');assert.equal(u.searchParams.get('gsrsearch'),'Баден')
   assert.equal(o.body,undefined);assert.equal(o.credentials,'omit')
   return Response.json({query:{pages:{12:{title:'B',pageid:12}}}})
  }
  assert.equal((await sources('Баден',new AbortController().signal))[0].url,'https://ru.wikipedia.org/?curid=12')
 }finally{globalThis.fetch=previous}
})
import {duplicates} from './vision.js'
import {remoteBook,localPhotos} from './cloud.js'
test('Private matches use the local instance and never travel over sync',()=>{
 const key='ab'.repeat(50)
 const book={items:[{id:'x',cat:1,photos:['data:image/jpeg'],localPrints:[key]}]}
 assert.deepEqual(duplicates([key],book.items,0),{checked:1,ids:['x']})
 assert.deepEqual(duplicates([key],book.items,4).ids,[])
 const remote=remoteBook(book)
 assert.ok(!JSON.stringify(remote).includes(key))
 assert.deepEqual(localPhotos(remote,book),book)
 assert.equal(localPhotos(book,null).items[0].localPrints,undefined)
})
import {alternative} from './vision.js'
test('Wrong section can surface one strong visual alternative, never a weak or tied one',()=>{
 const scores=new Map([['m',.98],['i',.9]])
 assert.equal(alternative(rows,3,scores).id,'m')
 assert.equal(alternative(rows,1,scores),null)
 assert.equal(alternative(rows,0,scores),null)
 assert.equal(alternative(rows,3,new Map([['m',.87]])),null)
 scores.set('i',.97)
 assert.equal(alternative(rows,3,scores),null)
})
