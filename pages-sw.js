// Restricted to the application path on a shared github.io origin.
const root=new URL(self.registration.scope)
const version='collecteka-public-v1-'+root.pathname
const path=name=>new URL(name,root).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(['./','favicon.svg','cover.webp','icon-192.png','icon-512.png','manifest.webmanifest'].map(path))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return
 const file=url.pathname.slice(root.pathname.length)
 if(file.startsWith('dev/')||file==='version.json')return
 const shell=req.mode==='navigate'&&(file===''||file==='index.html')
 if(!shell&&!/\.(js|css|webp|png|svg|woff2|traineddata|wasm|onnx|webmanifest|json)$/.test(file))return
 const key=shell?root.href:path(file)
 event.respondWith((async()=>{
  let cache
  try{cache=await caches.open(version)}catch{return fetch(req)}
  try{
   if(file==='vision-9463.onnx'||file==='ort-1.22.0.wasm'){
    const stored=await cache.match(key)
    if(stored)return stored
   }
   const res=await fetch(req)
   if(res.ok&&!res.redirected&&res.status===200&&(shell||!/html/.test(res.headers.get('content-type')||'')))await cache.put(key,res.clone()).catch(()=>{})
   return res
  }catch{return await cache.match(key)||Response.error()}
 })())
})
