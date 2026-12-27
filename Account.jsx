import {deviceStore} from './runtime.js'
import React,{useState,useEffect,useRef} from 'react'
import {Cloud,CloudCheck,Copy,RefreshCw,Smartphone,LogOut} from 'lucide-react'
import {join,logout,rpc,synced} from './cloud.js'
export function Account({book,notify,account}){
 const [entry,show]=useState(false),[busy,wait]=useState(false),[code,set]=useState(''),[google,config]=useState(''),[error,fail]=useState('')
 const host=useRef(null)
 async function run(fn){
  if(busy)return
  wait(true);fail('')
  try{await fn()}catch(e){fail(e.message)}finally{wait(false)}
 }
 useEffect(()=>{if(!synced())rpc('/config',null,'').then(x=>config(x.google)).catch(()=>{})},[])
 useEffect(()=>{
  if(!google||!host.current)return
  const s=document.createElement('script')
  s.onload=()=>{
   if(!host.current)return
   window.google.accounts.id.initialize({client_id:google,callback:({credential})=>run(()=>join('google',{credential},book))})
   window.google.accounts.id.renderButton(host.current,{type:'standard',size:'large',locale:'ru',theme:'outline',shape:'pill'})
  }
  s.onerror=()=>fail('Не загрузился вход Google. Попробуйте ещё раз.')
  s.src='https://accounts.google.com/gsi/client';document.head.append(s)
  return ()=>s.remove()
 },[google])
 return <div className="box stack sync">
 {synced()?<>
 <strong className="row"><CloudCheck/>{account?'Синхронизация включена':'Профиль не загружен'}</strong>
 <small>Записи, закладки и профиль доступны на подключённых устройствах. Фото хранятся отдельно в этом браузере. На другом устройстве снимки не появятся.</small>
 <div className="row wrap">{account&&<button type="button" className="btn primary" disabled={busy} onClick={()=>run(async()=>set((await rpc('/link',{})).token))}><Smartphone/>Подключить устройство</button>}
 <button type="button" className="link" onClick={()=>location.reload()}><RefreshCw/>Обновить</button></div>
 {code&&<><small>В течение 5 минут введите код в профиле на своём втором устройстве. Не передавайте его другим людям. Он даёт доступ к коллекции.</small>
 <div className="row"><input readOnly aria-label="Одноразовый код" value={code} onFocus={e=>e.target.select()}/><button className="icon" type="button" aria-label="Скопировать код" onClick={()=>run(async()=>{await navigator.clipboard.writeText(code);notify('Код скопирован')})}><Copy/></button></div></>}
 <button type="button" className="link" onClick={()=>run(logout)}><LogOut/>Выйти на этом устройстве</button>
 <small>Перед выходом подключите другое устройство, чтобы сохранить доступ. Сеанс действует 90 дней.</small>
 </>:<>
 <strong>Профиль на этом устройстве</strong>
 <small>Можно читать и собирать без регистрации. Новый облачный профиль сохранит текущие записи, заметки и контакты. Снимки останутся в браузере. Имя появится у обычных комментариев.</small>
 <button type="button" disabled={busy} className="btn primary" onClick={()=>run(()=>join('new',{},book,deviceStore))}><Cloud/>Создать облачный профиль</button>
 {google&&<div ref={host}/>}
 <button type="button" className="link" onClick={()=>show(!entry)}><Smartphone/>Войти по коду с другого устройства</button>
 {entry&&<><small>На первом устройстве откройте «Мой профиль» → «Подключить устройство». Гостевая коллекция на этом устройстве сохранится отдельно.</small>
 <div className="row"><input autoComplete="off" placeholder="Одноразовый код" aria-label="Одноразовый код" value={code} onChange={e=>set(e.target.value.trim())}/>
 <button type="button" className="btn primary" disabled={busy||!code} onClick={()=>run(()=>join('link',{code},book))}>Войти</button></div></>}
 </>}
 {error&&<p role="alert">{error}</p>}
 </div>
}
