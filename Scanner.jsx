import React,{useRef,useState,useEffect} from 'react'
import {Camera,Check,ImagePlus,SwitchCamera,Flashlight,Sun,ZoomIn,X,Sparkles,LoaderCircle,Video,Smartphone} from 'lucide-react'
import {frame,compress,readFrame,match,cats,hints} from './match.js'

import CameraHelp from './CameraHelp.jsx'
import {cameraSession,device} from './camera.js'

export default function Scanner({sample,items,onResult,initial,mode,notify,launch}){
 const session=useRef(null),passive=useRef(!!launch)
 const mobile=['android','ios'].includes(device(navigator.userAgent,navigator.maxTouchPoints))
 const [phase,phaseChange]=useState('waiting')
 const ready=phase==='ready',limited=['policy','unsupported','insecure'].includes(phase)

 const feed=useRef(),media=useRef(),rec=useRef(),urls=useRef([]),timer=useRef(),active=useRef(true),native=useRef(),upload=useRef()
 const [live,show]=useState(mode==='live'),[side,flip]=useState('environment')
 const [movie,toggle]=useState(launch?.movie||false),[record,setRecord]=useState(false),[secs,tick]=useState(0),[cat,choose]=useState(launch?.cat||0)
 const [tiles,change]=useState([]),[busy,setBusy]=useState(null),[caps,setCaps]=useState({}),[torch,light]=useState(false)
 const [focus,setFocus]=useState(null),[lighting,hint]=useState('')
 const report=(label,percent)=>setBusy(label?{label,percent}:null)
 const selected=tiles.filter(t=>t.on)
 function add(batch){
  const accepted=Array.from(batch).filter(f=>/^(image|video)\//.test(f.type)&&f.size<=125e6)
  if(accepted.length!==batch.length)notify('Выберите фото или видео до 125 МБ')
  const next=accepted.slice(0,8).map(file=>{
   const uri=URL.createObjectURL(file);urls.current.push(uri)
   return {file,uri,on:true,video:file.type.startsWith('video')}
  })
  change(old=>[...old,...next].slice(0,8))
  if(batch.length+tiles.length>8)notify('В серии помещается до восьми файлов')
 }
 function end(){
  if(rec.current?.state==='recording')rec.current.stop()
  clearInterval(timer.current);setRecord(false)
 }
 useEffect(()=>{
  active.current=true
  if(initial?.length)add(initial)
  if(mode==='upload'&&!initial?.length)upload.current?.click()
  return ()=>{active.current=false;clearInterval(timer.current);urls.current.forEach(u=>URL.revokeObjectURL(u))}
 },[])
 useEffect(()=>{
  if(!live||busy)return
  let watch
  function offline(){
   clearInterval(watch)
   end()
   media.current=null
   if(active.current){light(false);hint('');setCaps({})}
  }
  function online(s,t){
   media.current=s
   const options=t.getCapabilities?.()||{}
   setCaps(options)
   for(const k of ['focusMode','exposureMode','whiteBalanceMode'])if(options[k]?.includes('continuous'))t.applyConstraints({advanced:[{[k]:'continuous'}]}).catch(()=>{})
   watch=setInterval(()=>{
    if(!feed.current?.videoWidth)return
    const b=frame(feed.current,96,.7).getContext('2d').getImageData(0,0,96,96).data
    let total=0,hot=0
    for(let i=1;i<b.length;i+=4){total+=b[i];if(b[i]>247)hot++}
    hint(total/9216<55?'Добавьте света':hot>2850?'Уменьшите яркость или измените угол':'')
   },750)
  }
  const run=cameraSession({nav:navigator,doc:document,win:window,side,video:feed.current,passive:passive.current,update:phaseChange,online,offline})
  session.current=run
  return ()=>{session.current=null;run.close()}
 },[live,side,!!busy])
 function adjust(key,value){
  const t=media.current?.getVideoTracks()[0]
  return t?.applyConstraints({advanced:[{[key]:value}]}).catch(()=>notify('Настройка недоступна на этой камере'))
 }
 function point(e){
  if(!ready)return
  const b=e.currentTarget.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
  if(caps.pointsOfInterest||caps.focusMode?.includes('single-shot')){
   setFocus({left:x*100+'%',top:y*100+'%'})
   media.current.getVideoTracks()[0].applyConstraints({advanced:[{pointsOfInterest:[{x,y}],...(caps.focusMode?.includes('single-shot')?{focusMode:'single-shot'}:{})}]}).catch(()=>{})
   setTimeout(()=>setFocus(null),1200)
  }
 }
 async function shoot(){
  if(record){end();return}
  try{
   if(!movie){add([await compress(frame(feed.current,2000))]);return}
   if(!window.MediaRecorder){native.current.click();return}
   const recorder=new MediaRecorder(media.current)
   rec.current=recorder
   let chunks=[]
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onstop=()=>{if(active.current&&chunks.length)add([new Blob(chunks,{type:recorder.mimeType})])}
   recorder.start(1000);setRecord(true);tick(0)
   const time=Date.now()
   timer.current=setInterval(()=>{const t=Math.floor((Date.now()-time)/1000);tick(t);if(t>=20)end()},250)
  }catch{notify('Не получилось снять. Попробуйте системную камеру.')}
 }
 const analysis=useRef(null)
 useEffect(()=>()=>analysis.current?.abort(),[])
 async function submit(){
  if(!selected.length||busy)return
  try{
   let frames=[]
   for(let i=0;i<selected.length;i++){
    report(selected.length>1?'Файл '+(i+1)+' из '+selected.length:'Готовим кадр')
    const tile=selected[i]
    frames.push(...await readFrame(tile.uri,tile.video))
    if(!active.current)return
   }
   show(false)
   analysis.current?.abort()
   analysis.current=new AbortController()
   const result=await match(frames,report,cat,analysis.current.signal,items)
   const shots=await Promise.all(frames.slice(0,8).map(v=>compress(v)))
   if(active.current)onResult({...result,shots,cat,thread:crypto.randomUUID()})
  }catch(e){if(active.current&&e.name!=='AbortError')notify('Не удалось прочитать файл. Попробуйте JPEG, PNG или короткое видео.')}
  finally{report('')}
 }
 const load=e=>{
  if(e.target.files?.length){add(e.target.files);if(!ready)show(false)}
  e.target.value=''
 }
 function take(){native.current?.click()}
 function gallery(){upload.current?.click()}
 function resume(){passive.current=false;phaseChange('waiting');show(true)}
 return <div className="stack">

 <input hidden ref={native} type="file" accept={movie?'video/*':'image/*'} capture="environment" onChange={load}/>
 <input hidden ref={upload} type="file" accept="image/*,video/*" multiple onChange={load}/>
 {busy?<div className="analysisState" role="status" aria-live="polite">
 <LoaderCircle className="spin"/><strong>{busy.label}{busy.percent!=null?' · '+busy.percent+'%':''}</strong>
 <progress max="100" value={busy.percent} aria-label={busy.label}/>
 </div>:<>
 <div className="row between wrap">
 {(live||!tiles.length)?<div className="seg">{['Фото','Видео'].map((t,i)=><button key={t} disabled={record} onClick={()=>toggle(!!i)} className={movie===!!i?'on':''}>{i?<Video/>:<Camera/>}{t}</button>)}</div>:<div className="row attachButtons">
 <button className="icon" title="Открыть камеру" aria-label="Открыть камеру" onClick={resume}><Camera/></button>
 {mobile&&<button className="icon" title="Системная камера" aria-label="Системная камера" onClick={take}><Smartphone/></button>}
 <button className="icon" title="Добавить файл" aria-label="Добавить файл" onClick={gallery}><ImagePlus/></button>
 </div>}
 <select className="slim" aria-label="Категория для съёмки" value={cat} onChange={e=>choose(+e.target.value)}>{cats.map((c,i)=><option key={c} value={i}>{i?c:'Авто'}</option>)}</select>
 </div>
 {live?<>{!ready&&<CameraHelp {...{phase,side,session,movie,cat,hasTiles:tiles.length>0,take,choose:gallery}}/>}
 <div className="finder" hidden={!ready}>
 <video playsInline autoPlay muted ref={feed} onClick={point}/>
 {ready&&<><div className={'reticle '+([1,6,8,9].includes(cat)?'round':'')}/>{focus&&<span className="point" style={focus}/>}
 <div className="camtop">{caps.torch&&<button className={torch?'active':''} aria-label="Подсветка" onClick={()=>{adjust('torch',!torch);light(!torch)}}><Flashlight/></button>}<span>{record?'● '+secs+' / 20 c':lighting}</span><button aria-label="Сменить камеру" disabled={record} onClick={()=>{passive.current=false;flip(side==='user'?'environment':'user')}}><SwitchCamera/></button></div>
 <button className={'capture '+(movie?'movie ':'')+(record?'record':'')} aria-label={record?'Остановить':movie?'Снять видео':'Сделать снимок'} disabled={!record&&tiles.length>=8} onClick={shoot}><i/></button>
 </>}</div>
 {['zoom','exposureCompensation'].map(k=>caps[k]?.max>caps[k]?.min&&<label className="row" key={k}>{k==='zoom'?<ZoomIn/>:<Sun/>}<input type="range" aria-label={k} min={caps[k].min} max={caps[k].max} step={caps[k].step||.1} defaultValue={media.current?.getVideoTracks()[0].getSettings()[k]} onChange={e=>adjust(k,+e.target.value)}/></label>)}
 </>:!tiles.length&&<button className="drop" onClick={()=>upload.current.click()}><ImagePlus/><strong>Выбрать фото или видео</strong>До 8 файлов одного предмета</button>}
 {live&&ready&&cat>0&&<small>{hints[cat]} {movie?'Из видео выберем кадры, звук не сохраняется.':''}</small>}
 {(live||!tiles.length)&&<div className="row wrap cameraChoices">{!live&&<button className="btn" onClick={resume}><Camera/>Камера</button>}
 {mobile&&!(live&&limited)&&<button disabled={record} className="btn" onClick={take}><Smartphone/>{movie?'Записать на телефон':'Системная камера'}</button>}
 {live&&(!limited||mobile)&&<button disabled={record} className="btn" onClick={gallery}><ImagePlus/>{mobile?'Галерея':'Выбрать файл'}</button>}</div>}
 {sample&&!tiles.length&&<small>Выберите свой снимок.</small>}
 {tiles.length>0&&<><div className={'thumbs '+(!live&&tiles.length===1?'singleShot':'')}>{tiles.map(t=><div className={'thumb '+(t.on?'chosen':'')} key={t.uri}>
 <button onClick={()=>change(tiles.map(v=>v===t?{...v,on:!v.on}:v))} aria-pressed={t.on} aria-label="Включить кадр в анализ" disabled={tiles.length===1&&t.on}>{t.video?<><video src={t.uri} muted playsInline/><Video/></>:<img src={t.uri} alt="Снимок"/>}{t.on&&tiles.length>1&&<i><Check/></i>}</button>
 <button className="remove" aria-label="Убрать файл" onClick={()=>change(tiles.filter(v=>v!==t))}><X/></button>
 </div>)}</div>
 <button className="btn primary wide" disabled={!selected.length||record} onClick={submit}><Sparkles/>Спросить ИИ</button></>}
 </>}</div>
}
