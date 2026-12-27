import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {database} from './local.js'
import {service} from './service.js'
import {compare,fingerprint} from './fingerprint.js'

const data={profile:{name:'Ada',bio:'Private notes',links:['https://example.org'],shared:false},groups:[],items:[],fav:[]}
function client(){
 const files=new Map()
 const env={DB:database(),BUCKET:{put:async(k,body,{httpMetadata})=>files.set(k,{body,httpMetadata}),get:async k=>files.get(k),delete:async ks=>ks.forEach(k=>files.delete(k))}}
 return async function call(who,body,path='',expected=200){
  const raw=body instanceof Uint8Array
  const req=new Request('https://example.org/api'+path,body?{method:'POST',headers:{'content-type':raw?'image/jpeg':'application/json','x-collecteka':'1'},body:raw?body:JSON.stringify(body)}:{})
  const res=await service(req,env,who)
  if(res.headers.get('content-type')==='image/jpeg'){assert.equal(res.status,expected);return new Uint8Array(await res.arrayBuffer())}
  const json=await res.json()
  assert.equal(res.status,expected,json.error)
  return json
 }
}
const msg={op:'post',thread:'m',title:'Morgan',topic:'1',body:'Is the mint mark visible?'}
test('new visitors can browse, first save creates a profile, stale revisions fail',async()=>{
 const call=client()
 assert.equal((await call(null)).guest,true)
 await call(null,msg,'',401)
 assert.equal((await call('A',{op:'save',book:data,rev:0})).rev,1)
 assert.equal((await call('B')).book,null)
 await call('A',{op:'save',book:data,rev:0},'',409)
 assert.equal((await call('A')).book.profile.name,'Ada')
})
test('photos are private and removed after the last reference disappears',async()=>{
 const call=client(),raw=Uint8Array.of(255,216,0,0)
 const {id}=await call('A',raw,'?op=media')
 const path='?op=media&id='+id
 await call('B',null,path,404)
 await call(null,null,path,401)
 assert.deepEqual(await call('A',null,path),raw)
 await call('A',{op:'save',rev:0,book:{...data,items:[{photos:[id]}]}})
 await call('A',{op:'save',rev:1,book:data})
 await call('A',null,path,404)
})
test('a pseudonym is stable inside one discussion and hides profile data',async()=>{
 const call=client()
 await call('author',{op:'save',book:{...data,profile:{...data.profile,shared:true}},rev:0})
 for(const thread of ['m','m','b'])await call('author',{...msg,thread,incognito:true})
 const board=await call(null,null,'?op=board')
 const m=board.filter(p=>p.thread==='m')
 assert.equal(m[0].profile,null)
 assert.equal(m[0].name,m[1].name)
 assert.notEqual(m[0].name,board.find(p=>p.thread==='b').name)
 assert.ok(!JSON.stringify(board).includes('Ada'))
 assert.ok(!board.some(p=>'owner' in p))
})
test('votes are reversible, self-promotion is blocked and reports do not censor',async()=>{
 const call=client(),board=()=>call('B',null,'?op=board&thread=m')
 await call('A',msg)
 const [{id}]=await board(),vote={op:'vote',id,direction:1}
 await call('A',vote,'',400)
 await call('B',vote);await call('B',vote)
 assert.equal((await board())[0].score,1)
 await call('B',{...vote,direction:0})
 await call('B',{op:'flag',id,reason:'review'})
 assert.equal((await board())[0].score,0)
 await call('B',{op:'delete',id},'',400)
 await call('A',{op:'delete',id})
 assert.deepEqual(await board(),[])
})
test('independent nominations increase weight only in their topic, reciprocity is discounted',async()=>{
 const call=client()
 const post=async (who,thread,topic='1')=>{
  await call(who,{...msg,thread,topic})
  return (await call(who,null,'?op=board&thread='+thread))[0].id
 }
 const up=async (who,id)=>call(who,{op:'vote',id,direction:1})
 const score=async()=> (await call('A',null,'?op=board&thread=m'))[0].score
 await up('B',await post('A','m'))
 await up('C',await post('B','stamp','3'));assert.equal(await score(),1)
 await up('D',await post('B','medal'));assert.equal(await score(),1.1)
 await up('B',await post('D','other'));assert.equal(await score(),1)
})
test('prevents cross-thread replies, insecure sources and profile contact disclosure',async()=>{
 const call=client()
 await call('A',{op:'save',book:data,rev:0})
 await call('A',{...msg,source:'javascript:void(0)'},'',400)
 await call('A',msg)
 const [p]=await call(null,null,'?op=board')
 assert.deepEqual(Object.keys(p.profile),['code'])
 await call('B',{...msg,thread:'x',parent:p.id},'',400)
})
test('catalog has traceable references, dated prices and usable image signatures',()=>{
 const rows=JSON.parse(readFileSync('catalog.json')),patterns=JSON.parse(readFileSync('patterns.json'))
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
 assert.equal(new Set(rows.map(r=>r.cat)).size,11)
 for(const row of rows){
  assert.ok(row.src.startsWith('https://'))
  for(const [d,p,c,description,link] of row.sales)assert.ok(Number.isFinite(Date.parse(d))&&p>0&&c.length===3&&description&&link.startsWith('https://'))
  if(row.img){
   const a=patterns[row.id][0];assert.equal(a.length,100);assert.equal(compare(a,a),1)
   assert.ok(Object.entries(patterns).filter(([id])=>id!==row.id).every(([,v])=>compare(a,v[0])<.9))
  }
 }
 assert.equal(fingerprint(new Uint8Array(96*96*4)), '')
})

