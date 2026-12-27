// Request camera alone. A denied browser prompt, an embedded-frame restriction
// and an occupied lens need different recovery actions.
export function constraints(side){
 return {video:{facingMode:{ideal:side},width:{ideal:1920},height:{ideal:1440}},audio:false}
}
export function failure(name){
 switch(name){
  case 'NotAllowedError':case 'PermissionDeniedError':case 'SecurityError':return 'blocked'
  case 'NotFoundError':case 'DevicesNotFoundError':return 'missing'
  case 'NotReadableError':case 'TrackStartError':return 'busy'
  case 'AbortError':case 'InvalidStateError':return 'interrupted'
  default:return 'failed'
 }
}
export function device(ua,touch=0){
 if(/Android/i.test(ua))return 'android'
 if(/iPhone|iPad|iPod/i.test(ua)||/Macintosh/i.test(ua)&&touch>1)return 'ios'
 if(/Windows NT/i.test(ua))return 'windows'
 if(/Macintosh/i.test(ua))return 'mac'
 return 'desktop'
}
export function scannerLink(origin,movie,category){
 const url=new URL('./',origin)
 url.searchParams.set('scan',movie?'video':'photo')
 if(Number.isInteger(category)&&category>0&&category<12)url.searchParams.set('cat',category)
 return url.href
}
export function androidLink(href){
 const u=new URL(href)
 if(u.protocol!=='https:')return href
 return 'intent://'+u.host+u.pathname+u.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(u.href)+';end'
}
export function stop(stream){
 stream?.getTracks().forEach(t=>t.stop())
}
export function policyBlocked(doc){
 try{return (doc.permissionsPolicy||doc.featurePolicy)?.allowsFeature?.('camera')===false}catch{return false}
}
export function cameraSession({nav,doc,win,side,video,update,online,offline,passive=false}){
 let phase='idle',generation=0,stream,status,deadline,waiting,closed=false,away=false,grantDelay
 const tracks=()=>stream?.getVideoTracks()||[]
 function state(next){
  phase=next
  if(!closed)update(next)
 }
 function release(){
  clearTimeout(deadline);clearTimeout(waiting);clearTimeout(grantDelay)
  tracks().forEach(t=>t.removeEventListener?.('ended',lost))
  stop(stream);stream=null
  if(video.srcObject)video.srcObject=null
  offline()
 }
 function fail(next){
  if(closed)return
  generation++;release();state(next)
 }
 function lost(){fail('interrupted')}
 async function attach(s,n){
  if(closed||n!==generation){stop(s);return}
  clearTimeout(waiting)
  stream=s
  const t=tracks()[0]
  if(!t||t.readyState==='ended'){fail('missing');return}
  t.addEventListener?.('ended',lost)
  video.srcObject=s
  try{
   await video.play()
   if(closed||n!==generation)return
   clearTimeout(deadline)
   state('ready');online(s,t)
  }catch{if(!closed&&n===generation)fail('playback')}
 }
 function begin(){
  generation++
  release()
  state('waiting')
  const n=generation
  waiting=setTimeout(()=>{if(!closed&&n===generation&&phase==='waiting')state('slow')},4500)
  deadline=setTimeout(()=>{if(!closed&&n===generation)fail('timeout')},35000)
  return n
 }
 async function request(){
  if(closed||['waiting','slow','ready'].includes(phase))return
  if(win.isSecureContext===false)return fail('insecure')
  if(policyBlocked(doc))return fail('policy')
  if(!nav.mediaDevices?.getUserMedia)return fail('unsupported')
  const n=begin()
  try{
   let s
   try{s=await nav.mediaDevices.getUserMedia(constraints(side))}
   catch(e){
    if(closed||n!==generation||e.name!=='OverconstrainedError')throw e
    s=await nav.mediaDevices.getUserMedia({video:true,audio:false})
   }
   await attach(s,n)
  }catch(e){if(!closed&&n===generation)fail(failure(e?.name))}
 }
 function fromControl(s){
  if(closed||!s){stop(s);return}
  return attach(s,begin())
 }
 function changed(){
  if(closed||doc.visibilityState==='hidden')return
  if(status?.state==='denied'&&phase==='ready')fail('blocked')
  else if(status?.state==='granted'&&['blocked','interrupted','timeout','ask'].includes(phase)){
   // A browser-owned control may already be about to deliver the stream.
   if(win.HTMLCameraElement){
    clearTimeout(grantDelay)
    grantDelay=setTimeout(()=>{if(status?.state==='granted'&&doc.visibilityState!=='hidden')request()},800)
   }else request()
  }
 }
 async function observe(){
  try{
   const p=await nav.permissions?.query({name:'camera'})
   if(!p||closed)return
   status=p;p.addEventListener?.('change',changed)
   if(phase==='ask'&&p.state==='denied')state('blocked')
   else if(phase==='ask')changed()
  }catch{/* WebKit may not expose the camera permission. */}
 }
 function visibility(){
  if(doc.visibilityState==='hidden'){away=true;return}
  if(!away||closed)return
  away=false
  if(phase==='ready'&&tracks()[0]?.readyState==='ended')lost()
  if(['blocked','timeout','interrupted','busy','playback'].includes(phase)){
   if(status?.state==='denied')return
   if(status?.state==='prompt'){state('ask');return}
   request()
  }else changed()
 }
 function pageshow(e){if(e.persisted){away=true;visibility()}}
 doc.addEventListener('visibilitychange',visibility)
 win.addEventListener('pageshow',pageshow)
 if(passive&&!policyBlocked(doc)&&nav.mediaDevices?.getUserMedia&&win.isSecureContext!==false)state('ask')
 else request()
 observe()
 return {request,fromControl,fail,close(){
  closed=true;generation++
  doc.removeEventListener('visibilitychange',visibility)
  win.removeEventListener('pageshow',pageshow)
  status?.removeEventListener?.('change',changed)
  release()
 }}
}
