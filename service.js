// Private data is keyed exclusively by the authenticated hosting identity.
const json = (o,status=200) => Response.json(o,{status,headers:{'cache-control':'private, no-store'}})
const clean = (v,n=160) => typeof v==='string'?v.trim().slice(0,n):''
const uid=()=>crypto.randomUUID()
function safe(url){
  try { const u=new URL(url); return u.protocol==='https:'&&!u.username&&!u.password?u.href:'' } catch{return ''}
}
function publicInfo(p){
  return {bio:clean(p.bio,420),links:Array.isArray(p.links)?p.links.slice(0,6).map(u=>safe(clean(u,512))).filter(Boolean):[]}
}
const day=86400000
const fail=(s,status=400)=>json({error:s},status)
function weightGraph(edges,now){
 const pairs=new Map(edges.map(e=>[JSON.stringify([e.topic,e.src,e.dst]),e.ts]))
 const totals=new Map()
 for(const e of edges){
   const key=JSON.stringify([e.topic,e.dst])
   const rev=pairs.get(JSON.stringify([e.topic,e.dst,e.src]))
   totals.set(key,(totals.get(key)||0)+(rev && now-rev<180*day?.25:1)*Math.pow(2,-(now-e.ts)/(180*day)))
 }
 return (topic,id)=>1+Math.min(.5,(totals.get(JSON.stringify([topic,id]))||0)/10)
}
export async function service(req,env,owner){
 const url=new URL(req.url), q=k=>url.searchParams.get(k), mode=q('op'), now=Date.now()
 const db=env.DB, files=env.BUCKET
 const sql=(s,...args)=>db.prepare(s).bind(...args)
 const query=async (...args)=>(await sql(...args).all()).results
 if(req.method==='POST' && (req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('x-collecteka')!=='1'))return fail('Запрос отклонён',403)
 if(!owner && req.method==='POST')return fail('Войдите, чтобы продолжить',401)
 try{
 if(mode==='media'){
   if(!owner)return fail('Нет доступа',401)
   const root='personal/'+encodeURIComponent(owner)+'/'
   if(req.method==='POST'){
    if(!['image/webp','image/jpeg'].includes(req.headers.get('content-type')))return fail('Нужен снимок')
    const raw=await req.arrayBuffer()
    if(raw.byteLength>2300000)return fail('Файл больше 2 МБ')
    const b=new Uint8Array(raw), isJPEG=b[0]===255&&b[1]===216, isWebp=new TextDecoder().decode(b.slice(8,12))==='WEBP'
    if(!isJPEG&&!isWebp)return fail('Формат не поддерживается')
    const id=uid()
    await files.put(root+id,raw,{httpMetadata:{contentType:isJPEG?'image/jpeg':'image/webp'}})
    return json({id})
   }
   if(!/^[0-9a-f-]{36}$/.test(q('id')))return fail('Файл не найден',404)
   const file=await files.get(root+q('id'))
   if(!file)return fail('Файл не найден',404)
   return new Response(file.body,{headers:{'content-type':file.httpMetadata.contentType,'cache-control':'private, no-store','x-content-type-options':'nosniff'}})
 }
 if(req.method==='GET'){
  if(mode==='board'){
   const thread=clean(q('thread')),who=owner||''
   const rows=await query(`SELECT p.*,m.display,m.published,m.code FROM posts p JOIN members m ON p.owner=m.owner WHERE p.hidden=0 AND (?='' OR p.thread=?) ORDER BY p.created DESC LIMIT 250`,thread,thread)
   if(!rows.length)return json([])
   const ids=rows.map(p=>p.id)
   const votes=await query('SELECT v.* FROM votes v WHERE post IN (SELECT value FROM json_each(?))',JSON.stringify(ids))
   const edges=await query(`SELECT v.voter AS src,p.owner AS dst,p.topic,max(v.created) AS ts FROM votes v JOIN posts p ON p.id=v.post WHERE v.direction=1 AND p.hidden=0 AND p.thread!=? GROUP BY src,dst,p.topic`,thread)
   const factor=weightGraph(edges,now)
   return json(rows.map(p=>{
    const vs=votes.filter(v=>v.post===p.id), anon=!!p.alias
    return {id:p.id,thread:p.thread,title:p.title,body:p.body,source:p.source,parent:p.parent,created:p.created,
      me:p.owner===who,incognito:anon,name:anon?'Инкогнито · '+p.alias:p.display,
      profile:anon?null:{code:p.code,...JSON.parse(p.published)},
      vote:vs.find(v=>v.voter===who)?.direction||0,
      score: Math.round(vs.reduce((a,v)=>a+v.direction*factor(p.topic,v.voter)*Math.pow(2,-(now-v.created)/(180*day)),0)*10)/10}
   }))
  }
  if(!owner)return json({guest:true})
  const m=await sql('SELECT code,library,rev FROM members WHERE owner=?',owner).first()
  return json({guest:false,code:m?.code,book:m?JSON.parse(m.library):null,rev:m?.rev||0})
 }
 const data=await req.json(), op=data.op
 if(op==='save'){
   const book=data.book, rev=Number(data.rev), code=uid()
   if(!book || !Array.isArray(book.items)|| !Array.isArray(book.groups)||!Number.isSafeInteger(rev))return fail('Неверный формат коллекции')
   const raw=JSON.stringify(book)
   if(raw.length>800000)return fail('Слишком много данных для одной синхронизации')
   const prof=book.profile||{},name=clean(prof.name,48)||'Коллекционер'
   const before=await sql('SELECT library,rev FROM members WHERE owner=?',owner).first()
   if((before?.rev||0)!==rev)return fail('В другой вкладке уже есть изменения. Обновите страницу перед сохранением.',409)
   const pub=JSON.stringify(prof.shared?publicInfo(prof):{})
   const res=rev===0?
    await sql('INSERT OR IGNORE INTO members VALUES(?,?,?,?,?,1)',owner,code,name,pub,raw).run():
    await sql('UPDATE members SET display=?,published=?,library=?,rev=rev+1 WHERE owner=? AND rev=?',name,pub,raw,owner,rev).run()
   if(!res.meta.changes)return fail('Другая вкладка сохранила изменения раньше. Обновите страницу.',409)
   if(before){
    const refs=b=>new Set(b.items.flatMap(i=>i.photos||[]))
    const keep=refs(book)
    const dropped=[...refs(JSON.parse(before.library))].filter(v=>/^[a-f0-9-]{36}$/.test(v)&&!keep.has(v))
    if(dropped.length)await files.delete(dropped.map(id=>'personal/'+encodeURIComponent(owner)+'/'+id)).catch(()=>{})
   }
   return json({rev:rev+1})
 }
 const me=await sql('SELECT code FROM members WHERE owner=?',owner).first()
 if(!me)await sql("INSERT OR IGNORE INTO members VALUES(?,?,?,'{}',?,1)",owner,uid(),'Коллекционер',JSON.stringify({groups:[],items:[],fav:[],profile:{}})).run()
 if(op==='post'){
  const thread=clean(data.thread),body=clean(data.body,3000),source=clean(data.source,980),parent=clean(data.parent)
  if(!thread || !body || !/^[\p{L}\p{N}_.: -]+$/u.test(thread))return fail('Проверьте название и текст')
  if(source&&!safe(source))return fail('Ссылка должна начинаться с https://')
  if(parent&&!await sql('SELECT id FROM posts WHERE id=? AND thread=? AND hidden=0',parent,thread).first())return fail('Комментарий недоступен')
  if((await sql('SELECT count(*) AS n FROM posts WHERE owner=? AND created>?',owner,now-60000).first()).n>=12)return fail('Слишком много сообщений. Подождите минуту.',429)
  const prev=await sql('SELECT title,topic FROM posts WHERE thread=? LIMIT 1',thread).first()
  let alias=null
  if(data.incognito)alias=(await sql('SELECT alias FROM posts WHERE owner=? AND thread=? AND alias IS NOT NULL LIMIT 1',owner,thread).first())?.alias||uid().slice(0,6)
  await sql('INSERT INTO posts(id,thread,topic,owner,alias,body,source,parent,title,created) VALUES(?,?,?,?,?,?,?,?,?,?)',uid(),thread,prev?.topic||clean(data.topic,60)||'general',owner,alias,body,safe(source),parent,prev?.title||clean(data.title,128)||thread,now).run()
  return json({ok:true})
 }
 const post=await sql('SELECT * FROM posts WHERE id=? AND hidden=0',clean(data.id)).first()
 if(!post)return fail('Сообщение недоступно',404)
 if(op==='delete'&&post.owner===owner){await sql("UPDATE posts SET hidden=1,body='',source='' WHERE id=?",post.id).run();return json({ok:true})}
 if(post.owner===owner)return fail('Нельзя оценить своё сообщение')
 if(op==='vote'&&[0,1,-1].includes(data.direction)){
  if(!data.direction)await sql('DELETE FROM votes WHERE voter=? AND post=?',owner,post.id).run()
  else await sql('INSERT INTO votes VALUES(?,?,?,?) ON CONFLICT(post,voter) DO UPDATE SET direction=excluded.direction,created=excluded.created WHERE votes.direction<>excluded.direction',post.id,owner,data.direction,now).run()
  return json({ok:true})
 }
 if(op==='flag'&&clean(data.reason)){await sql('INSERT OR IGNORE INTO flags VALUES(?,?,?,?)',post.id,owner,clean(data.reason,240),now).run();return json({ok:true})}
 return fail('Недопустимое действие')
 }catch{return fail('Нет связи с хранилищем. Повторите попытку.',503)}
}
