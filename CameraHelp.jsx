import React,{useState,useRef,useEffect} from 'react'
import {Camera,Check,Copy,ExternalLink,LoaderCircle,RefreshCw,Settings,ShieldCheck} from 'lucide-react'
import {androidLink,constraints,device,failure,scannerLink,stop} from './camera.js'

const problems={
 ask:['Разрешите доступ к камере','Понадобится только камера. Микрофон останется выключен.'],
 blocked:['Доступ к камере закрыт','Если появится запрос, выберите «Разрешить».'],
 policy:['Окно приложения ограничивает камеру','Откройте сканер в браузере или сделайте снимок системной камерой.'],
 unsupported:['Встроенная камера недоступна','Откройте сканер в браузере или выберите файл.'],
 insecure:['Камере нужно защищённое соединение','Откройте Collecteka по HTTPS.'],
 missing:['Камера не найдена','Подключите камеру или выберите файл.'],
 busy:['Не удаётся включить камеру','Закройте приложения, которые могут использовать камеру.'],
 interrupted:['Съёмка прервалась','Камера отключилась. Выбранные кадры остались в серии.'],
 playback:['Не удалось запустить просмотр','Попробуйте включить камеру ещё раз.'],
 timeout:['Камера не ответила','Проверьте, не остался ли открытым запрос браузера.'],
 failed:['Не удалось запустить камеру','Повторите попытку или выберите файл.']
}
function guidance(os){
 if(os==='android')return <>
 <li>В Chrome нажмите значок слева от адреса сайта → «Разрешения» → «Камера».</li>
 <li>Если камера всё ещё заблокирована, удерживайте значок браузера → «О приложении» → «Разрешения» → «Камера» → «Разрешить».</li>
 </>
 if(os==='ios')return <>
 <li>В настройках iPhone или iPad выберите «Конфиденциальность и безопасность» → «Камера». Включите доступ для приложения, в котором открыт сканер.</li>
 <li>В Safari откройте меню страницы → «Настройки веб-сайта» → «Камера» → «Разрешить».</li>
 </>
 return <>
 <li>Нажмите значок слева от адреса сайта и проверьте доступ к камере в разрешениях сайта.</li>
 {os==='windows'&&<li>В Windows разрешите доступ к камере для классических приложений. <a href="ms-settings:privacy-webcam">Настройки камеры Windows</a></li>}
 {os==='mac'&&<li>Откройте «Системные настройки» → «Конфиденциальность и безопасность» → «Камера». Включите свой браузер.</li>}
 <li>Если сканер открыт внутри приложения, откройте его в отдельном окне браузера.</li>
 </>
}

// A real camera-only capability control can recover a prior denial in supporting browsers.
// Do not substitute a mixed camera/microphone permission element.
function AllowCamera({side,session,help,more}){
 const host=useRef(null),[useNative,native]=useState(false)
 useEffect(()=>{
  if(!window.HTMLCameraElement)return
  const el=document.createElement('camera')
  if(typeof el.setConstraints!=='function'||!('stream' in el))return
  try{el.setConstraints(constraints(side))}catch{return}
  const receive=()=>{if(session.current)session.current.fromControl(el.stream);else stop(el.stream)}
  const error=()=>{help(true);session.current?.fail(failure(el.error?.name||'NotAllowedError'))}
  const cancel=()=>help(true)
  el.addEventListener('stream',receive);el.addEventListener('error',error);el.addEventListener('cancel',cancel)
  host.current.append(el);native(true)
  const check=setTimeout(()=>{if(el.isValid===false||!el.getBoundingClientRect().width){el.remove();native(false)}},1100)
  return ()=>{clearTimeout(check);el.removeEventListener('stream',receive);el.removeEventListener('error',error);el.removeEventListener('cancel',cancel);el.remove()}
 },[session,side,help])
 return <><div ref={host} className="cameraControl"/>{!useNative&&<button className="btn primary wide" onClick={()=>{help(true);session.current?.request()}}>{more?<><RefreshCw/>Проверить доступ</>:<><Camera/>Разрешить доступ к камере</>}</button>}</>
}
export default function CameraHelp({phase,side,session,movie,cat,hasTiles,take,choose}){
 const [more,help]=useState(false),[copy,copied]=useState(''),[external,leaving]=useState(false)
 const os=device(navigator.userAgent,navigator.maxTouchPoints)
 const mobile=os==='android'||os==='ios'
 const permission=phase==='blocked'||phase==='ask'
 const limited=['policy','unsupported','insecure'].includes(phase)
 const waiting=phase==='waiting'||phase==='slow'
 const [title,detail]=problems[phase]||problems.failed
 const link=scannerLink(location.origin+import.meta.env.BASE_URL,movie,cat)
 const showExternal=limited||phase==='blocked'||phase==='slow'||phase==='timeout'
 const chrome=os==='android'
 const useCamera=mobile&&phase!=='missing'
 async function copyLink(){
  try{await navigator.clipboard.writeText(link);copied('yes')}catch{copied('manual')}
 }
 return <div className="camHelp">
 <div className="permissionBox">
 <div className="camMark">{waiting?<LoaderCircle className="spin"/>:permission?<ShieldCheck/>:<Camera/>}</div>
 <div role="status"><h3>{waiting?'Подключаем камеру':title}</h3>
 <p>{waiting?'В запросе браузера выберите «Разрешить».':limited&&mobile?'Можно снять сразу камерой телефона.':permission&&more?'Включите камеру в настройках и вернитесь сюда.':detail}</p></div>
 {permission&&<AllowCamera {...{session,side,help,more}}/>}
 {!permission&&!waiting&&!limited&&<button className="btn primary wide" onClick={()=>session.current?.request()}><RefreshCw/>Попробовать снова</button>}
 {limited&&<button className="btn primary wide" onClick={useCamera?take:choose}>{useCamera?<><Camera/>{movie?'Снять видео':'Снять на телефон'}</>:'Выбрать файл'}</button>}
 {showExternal&&<div className="row wrap recoveryLinks">
 {(phase==='blocked'||limited)&&<button className="link" aria-expanded={more} onClick={()=>help(!more)}><Settings/>{more?'Скрыть подсказку':'Как разрешить доступ'}</button>}
 {chrome&&<a className="link" href={androidLink(link)} onClick={()=>leaving(true)}><ExternalLink/>Открыть в Chrome</a>}
 {!chrome&&(limited||mobile||more)&&<button className="link" onClick={copyLink}>{copy==='yes'?<Check/>:<Copy/>}{copy==='yes'?'Ссылка скопирована':'Скопировать ссылку'}</button>}
 </div>}
 </div>
 {external&&<div className="camSteps">Если Chrome не открылся, выберите «Открыть в браузере» в меню ⋮ или вставьте ссылку в браузер. <button className="link" onClick={copyLink}>{copy==='yes'?'Ссылка скопирована':'Скопировать ссылку'}</button></div>}
 {copy==='manual'&&<input aria-label="Ссылка на сканер" readOnly onFocus={e=>e.target.select()} value={link}/>}
 {hasTiles&&showExternal&&<small>Выбранные файлы останутся в этом окне. В другое окно они не переносятся.</small>}
 {more&&(phase==='blocked'||limited)&&<div className="camSteps">
 {limited?<p>В меню ⋮ или «Поделиться» выберите «Открыть в браузере». Если такого пункта нет, вставьте ссылку в адресную строку браузера.</p>:<><ol>{guidance(os)}</ol>
 </>}
 </div>}
 </div>
}
