import assert from 'node:assert/strict'
import test from 'node:test'
import {setImmediate as next} from 'node:timers/promises'
import {cameraSession,device,scannerLink,androidLink} from './camera.js'

function stream(){
 const t=new EventTarget()
 t.stop=()=>{t.stopped=true}
 return {track:t,getTracks:()=>[t],getVideoTracks:()=>[t]}
}
function setup(t,{media,permission,policy=true,secure=true,play,passive=false}={}){
 const doc=new EventTarget(),win=new EventTarget(),status=new EventTarget()
 doc.visibilityState='visible';win.isSecureContext=secure
 doc.featurePolicy={allowsFeature:name=>name==='camera'&&policy}
 status.state=permission
 let requests=[],states=[],online=[]
 const nav={}
 if(media)nav.mediaDevices={getUserMedia:params=>{requests.push(params);return media(requests.length)}}
 if(permission)nav.permissions={query:async ({name})=>name==='camera'?status:null}
 const video={play:play||(()=>Promise.resolve())}
 const session=cameraSession({nav,doc,win,side:'environment',video,passive,update:s=>states.push(s),online:s=>online.push(s),offline:()=>{}})
 t.after(()=>session.close())
 return {session,requests,online,states,video,phase:()=>states.at(-1),change(s){status.state=s;status.dispatchEvent(new Event('change'))},visibility(v){doc.visibilityState=v;doc.dispatchEvent(new Event('visibilitychange'))}}
}
const reject=name=>Promise.reject(Object.assign(Error(name),{name}))
test('first visit requests rear camera only and releases it on close',async t=>{
 const s=stream(),a=setup(t,{media:()=>s});await next()
 assert.equal(a.phase(),'ready')
 assert.equal(a.video.srcObject,s)
 assert.equal(a.requests[0].audio,false)
 assert.equal(a.requests[0].video.facingMode.ideal,'environment')
 a.session.close();assert.equal(s.track.stopped,true);assert.equal(a.video.srcObject,null)
})
for(const [name,phase] of Object.entries({NotAllowedError:'blocked',SecurityError:'blocked',NotFoundError:'missing',NotReadableError:'busy',AbortError:'interrupted',Unknown:'failed'})){
 test(name+' has a separate recovery route',async t=>{
  const a=setup(t,{media:()=>reject(name)});await next()
  assert.equal(a.phase(),phase);assert.equal(a.requests.length,1)
 })
}
test('explicit retry after a rejected request works without Permissions API',async t=>{
 const a=setup(t,{media:n=>n===1?reject('NotAllowedError'):stream()})
 await next();await a.session.request();assert.equal(a.phase(),'ready');assert.equal(a.requests.length,2)
})
test('return from Android settings waits for visibility and opens only once',async t=>{
 const a=setup(t,{permission:'denied',media:n=>n===1?reject('NotAllowedError'):stream()})
 await next()
 a.visibility('hidden');a.change('granted')
 assert.equal(a.requests.length,1)
 a.visibility('visible');a.visibility('visible');await next()
 assert.equal(a.phase(),'ready');assert.equal(a.requests.length,2)
 a.change('denied');assert.equal(a.phase(),'blocked')
 assert.equal(a.online[0].track.stopped,true)
})
test('a persistent denial does not repeatedly prompt',async t=>{
 const a=setup(t,{permission:'denied',media:()=>reject('NotAllowedError')})
 await next();a.visibility('hidden');a.visibility('visible')
 assert.equal(a.requests.length,1)
})
test('blocked host frame never requests a stream',async t=>{
 const a=setup(t,{policy:false,media:stream});await next();await a.session.request()
 assert.equal(a.phase(),'policy');assert.equal(a.requests.length,0)
})
test('missing media API and HTTP get different messages',t=>{
 assert.equal(setup(t).phase(),'unsupported')
 assert.equal(setup(t,{secure:false,media:stream}).phase(),'insecure')
})
test('a delayed answer after close is stopped rather than displayed',async t=>{
 let resolve
 const s=stream(),a=setup(t,{media:()=>new Promise(r=>{resolve=r})})
 await a.session.request();assert.equal(a.requests.length,1);a.session.close()
 resolve(s);await next();assert.equal(s.track.stopped,true);assert.deepEqual(a.online,[])
})
test('capability control supplies a stream without requesting microphone or starting a second capture',async t=>{
 const a=setup(t,{permission:'denied',passive:true,media:stream});await next()
 assert.equal(a.phase(),'blocked');assert.equal(a.requests.length,0)
 const s=stream();await a.session.fromControl(s);assert.equal(a.phase(),'ready');assert.equal(a.requests.length,0)
 s.track.dispatchEvent(new Event('ended'));assert.equal(a.phase(),'interrupted')
})
test('external launch does not prompt until the button is tapped',async t=>{
 const a=setup(t,{permission:'prompt',passive:true,media:stream})
 await next();assert.equal(a.phase(),'ask');assert.equal(a.requests.length,0)
 await a.session.request();assert.equal(a.phase(),'ready')
})
test('constraint fallback uses video only',async t=>{
 const a=setup(t,{media:n=>n===1?reject('OverconstrainedError'):stream()})
 await next();assert.deepEqual(a.requests[1],{video:true,audio:false});assert.equal(a.phase(),'ready')
})
test('failure to play video stops the hardware',async t=>{
 const s=stream(),a=setup(t,{media:()=>s,play:()=>reject('NotAllowedError')})
 await next();assert.equal(a.phase(),'playback');assert.equal(s.track.stopped,true)
})
test('user ignored prompt is bounded, stale response cannot replace the retry',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let resolve
 const slow=stream(),ok=stream(),a=setup(t,{media:n=>n===1?new Promise(f=>{resolve=f}):ok})
 t.mock.timers.tick(5000);assert.equal(a.phase(),'slow')
 t.mock.timers.tick(31000);assert.equal(a.phase(),'timeout')
 await a.session.request();resolve(slow);await next()
 assert.equal(slow.track.stopped,true);assert.equal(a.video.srcObject,ok)
})
test('handoff preserves only mode and category, never object ids or photos',()=>{
 const href=scannerLink('https://example.org/?object=private#photo',true,6)
 assert.equal(href,'https://example.org/?scan=video&cat=6')
 assert.ok(androidLink(href).endsWith('S.browser_fallback_url='+encodeURIComponent(href)+';end'))
 assert.equal(device('Android 10; MI 8'),'android')
 assert.equal(device('Macintosh',5),'ios');assert.equal(device('Windows NT 10'),'windows')
})
test('open the camera at the public Pages path including the selected mode',()=>{
 const link=scannerLink('https://mr-coins.github.io/Collecteka/',false,6)
 assert.equal(link,'https://mr-coins.github.io/Collecteka/?scan=photo&cat=6')
 assert.ok(androidLink(link).startsWith('intent://mr-coins.github.io/Collecteka/?scan=photo&cat=6#Intent;'))
})
