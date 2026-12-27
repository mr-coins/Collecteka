// Local adapter for one developer. Never expose the dev server to a network.
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import {homedir} from 'node:os'
import {service} from './service.js'

export function database(name=':memory:'){
 const db=new DatabaseSync(name)
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='members'").get()){
  db.exec('BEGIN;\n'+fs.readFileSync('schema.sql','utf8')+'\nCOMMIT;')
 }
 return {close:()=>db.close(),prepare(sql){
  const query=db.prepare(sql)
  return {bind(...args){return {
   all:()=>({results:query.all(...args)}),first:()=>query.get(...args)??null,run:()=>({meta:query.run(...args)})
  }}}
 }}
}
export function plugin(server){
 const dir=path.join(homedir(),'.collecteka-local')
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const DB=database(path.join(dir,'collection.sqlite'))
 server.httpServer?.on('close',()=>DB.close())
 function file(key){
  if(!/^personal\/local\/[0-9a-f-]{36}$/.test(key))throw Error('Invalid media key')
  return path.join(dir,path.basename(key))
 }
 const BUCKET={
  async put(key,b){fs.writeFileSync(file(key),new Uint8Array(b),{mode:0o600})},
  async get(key){
   if(!fs.existsSync(file(key)))return null
   const body=fs.readFileSync(file(key))
   return {body,httpMetadata:{contentType:body[0]===255?'image/jpeg':'image/webp'}}
  },
  async delete(keys){for(const k of keys)fs.rmSync(file(k),{force:true})}
 }
 server.middlewares.use(async (req,res,next)=>{
  if(req.url.split('?')[0]!=='/api')return next()
  try{
   const host=req.headers.host||''
   if(!/^127\.0\.0\.1:\d+$/.test(host)||!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
      req.headers.origin&&req.headers.origin!=='http://'+host||
      req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])){
    res.writeHead(403);return res.end()
   }
   if(!['GET','POST'].includes(req.method)){res.writeHead(405);return res.end()}
   const chunks=[]
   let size=0
   for await(const chunk of req){
    size+=chunk.length
    if(size>3200000){res.writeHead(413);return res.end()}
    chunks.push(chunk)
   }
   const request=new Request('http://'+host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined})
   const response=await service(request,{DB,BUCKET},'local')
   res.writeHead(response.status,Object.fromEntries(response.headers))
   res.end(Buffer.from(await response.arrayBuffer()))
  }catch(err){next(err)}
 })
}
