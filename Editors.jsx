import {dev,build} from './channel.js'
import React,{useState,useEffect,useRef} from 'react'
import {Check,Plus,Trash2,Camera,LockKeyhole,ImagePlus,Bookmark,FolderPlus,Download} from 'lucide-react'
import {cats,hints,frame,readFrame,compress,personalPrints} from './match.js'
import {api,signIn} from './Discussion.jsx'
import catalog,{onPages} from './runtime.js'

export const byId=id=>catalog.find(r=>r.id===id)
export const photo=id=>id?.startsWith('data:image/')?id:'/api?op=media&id='+encodeURIComponent(id)
export const amount=(a,c)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:c,maximumFractionDigits:Number.isInteger(a)?0:2}).format(a)
export const range=r=>{
 if(!r?.sales?.length)return ''
 const c=r.sales[0][2],p=r.sales.filter(v=>v[2]===c).map(v=>v[1]),lo=Math.min(...p),hi=Math.max(...p)
 return lo===hi?amount(lo,c):lo.toLocaleString('ru')+' – '+amount(hi,c)
}
export const split=s=>[...new Set(s.split(/[,;\n]+/).map(x=>x.trim().replace(/^#/,'')).filter(Boolean))].slice(0,20)
export function Shot({file,...props}){
 const [link,set]=useState('')
 useEffect(()=>{const u=URL.createObjectURL(file);set(u);return ()=>URL.revokeObjectURL(u)},[file])
 return link?<img src={link} alt="Ваш кадр" {...props}/>:null
}
export function Profile({book,save,guest,account}){
 const p=book.profile
 const [links,edit]=useState(p.links||[])
 return <form className="stack" onSubmit={e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.currentTarget))
  save({...book,profile:{name:data.name.trim(),bio:data.bio,shared:!!data.share,links:links.map(v=>v.trim()).filter(Boolean)}})
 }}>
 <div className="box stack"><strong>{account?'Сведения профиля':onPages?'Гостевой профиль':guest?'Гостевой профиль':p.name||'Коллекционер'}</strong><small>{account?'Можно оставить все поля пустыми.':onPages?'Сохраните изменения перед подключением профиля.':guest?'Сохранения остаются в этом браузере. Войдите для синхронизации и обсуждений.':'Коллекции и снимки видны только вам. Все поля ниже необязательны.'}</small>{!onPages&&guest&&signIn}</div>
 <label>{onPages?"Имя":"Имя в обсуждениях"}<input name="name" placeholder="Коллекционер" maxLength={48} defaultValue={p.name}/></label>
 <label>О себе<textarea name="bio" rows={3} maxLength={420} defaultValue={p.bio} placeholder="Что вы собираете?"/></label>
 {links.map((v,i)=><div className="row" key={i}><input type="url" value={v} onChange={e=>edit(links.map((a,j)=>i===j?e.target.value:a))} pattern="https://.+" title="Начните с https://" placeholder="https://…" maxLength={512} aria-label="Контакт"/><button className="icon" type="button" aria-label="Убрать контакт" onClick={()=>edit(links.filter((_,j)=>j!==i))}><Trash2/></button></div>)}
 {links.length<6&&<button type="button" className="link" onClick={()=>edit([...links,''])}><Plus/>Добавить контакт или ссылку</button>}
 {!onPages&&<label className="check"><input type="checkbox" name="share" defaultChecked={p.shared}/>Показывать биографию и контакты в обсуждениях</label>}
 <button className="btn primary">Сохранить профиль</button></form>
}
export function Settings({theme,switchTheme,book,profile}){
 function exportBook(){
  const f=new Blob([JSON.stringify(book,null,2)],{type:'application/json'})
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download='Collecteka.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 return <div className="stack"><h3>Оформление</h3><div className="themes">{['Серая','Светлая','Ночная'].map((s,i)=><button className={i===theme?'selected':''} key={s} onClick={()=>switchTheme(i)}><span>{i===theme&&<Check/>}</span>{s}</button>)}</div>
 <hr/><button className="btn" onClick={profile}>Профиль и контакты</button>
 <button className="btn" onClick={exportBook}><Download/>Выгрузить записи в JSON</button><small>Выгрузка содержит личные записи и {onPages?'ваши снимки':'ссылки на сохранённые снимки'}. Не публикуйте этот файл.</small>
 <hr/><strong>Collecteka · {build.version} · {dev?'Тестовая версия':'Продакшн'}</strong>
 {build.commit!=='local'&&<small>Сборка <a href={'https://github.com/mr-coins/Collecteka/commit/'+build.commit} target="_blank" rel="noreferrer">{build.commit.slice(0,8)}</a></small>}
 {dev&&<a href="/Collecteka/dev/?sample=m" target="_blank" rel="noreferrer">Попробовать сканер на примере</a>}
 {dev&&<small>Коллекции и обсуждения здесь отдельные. Тестовые данные не переносятся в основную версию.</small>}
 {onPages&&<a href={dev?'/Collecteka/':'/Collecteka/dev/'} target="_blank" rel="noreferrer">{dev?'Открыть основную версию':'Открыть тестовую версию'}</a>}<small>В каталоге {catalog.length} записей. Сведения о торгах проверяются по ссылкам в карточках. Фотографии анализируются локально. Чтобы установить приложение, выберите в меню браузера «На экран Домой» или «Установить».</small><a target="_blank" rel="noreferrer" href="https://github.com/mr-coins/Collecteka">Код на GitHub</a></div>
}
export function GroupForm({book,save,existing,after}){
 return <form className="stack" onSubmit={e=>{
  e.preventDefault()
  const values=Object.fromEntries(new FormData(e.currentTarget)), name=values.name.trim()
  if(!name)return
  const group={id:existing?.id||crypto.randomUUID(),name,required:split(values.tags)}
  save({...book,items:book.items.map(v=>v.group===group.id?{...v,tags:[...new Set([...v.tags,...group.required])]}:v),groups:existing?book.groups.map(g=>g.id===existing.id?group:g):[...book.groups,group]},()=>after(group.id))
 }}>
 <label>Название<input name="name" required pattern=".*\S.*" maxLength={64} defaultValue={existing?.name} placeholder="Например, Австро-Венгрия"/></label>
 <label>Общие теги<input name="tags" maxLength={250} defaultValue={existing?.required.join(', ')} placeholder="Австрия, XIX век"/></label>
 <small>Укажите обязательные для этой коллекции теги через запятую. Они добавятся ко всем её предметам.</small>
 <button className="btn primary">{existing?'Сохранить':'Создать коллекцию'}</button>
 {existing&&!book.items.some(v=>v.group===existing.id)&&<button className="link danger" type="button" onClick={()=>{if(confirm('Удалить пустую коллекцию?'))save({...book,groups:book.groups.filter(g=>g.id!==existing.id)},()=>after(''))}}>Удалить пустую коллекцию</button>}</form>
}
export function ItemForm({r,book,save,notify,guest,group,after,remove}){
 const old=r.item,ref=old?byId(old.ref):byId(r.id)
 const [cat,choose]=useState(r.cat||11),[gid,select]=useState(old?.group||group||book.groups[0]?.id||'new')
 const [photos,set]=useState([...(old?.photos||[]),...(r.shots||[])].slice(0,8)),[busy,wait]=useState(false)
 const required=book.groups.find(g=>g.id===gid)?.required||[]
 const picker=useRef()
 async function importMore(e){
  const files=Array.from(e.target.files).slice(0,8-photos.length);e.target.value=''
  wait(true)
  try{const added=[];for(const f of files){
   const uri=URL.createObjectURL(f)
   try{added.push(await compress((await readFrame(uri))[0]))}finally{URL.revokeObjectURL(uri)}
  }set([...photos,...added])}catch{notify('Этот файл не открывается. Попробуйте JPEG.')}finally{wait(false)}
 }
 async function insert(e){
  e.preventDefault();if(busy)return
  const data=Object.fromEntries(new FormData(e.currentTarget))
  if(!data.title.trim()||gid==='new'&&!data.group.trim())return notify('Укажите название')
  const g=gid==='new'?{id:crypto.randomUUID(),name:data.group.trim(),required:[]}:book.groups.find(v=>v.id===gid)
  wait(true)
  try{
   let ids=[]
   for(const f of photos){
    if(typeof f==='string'){ids.push(f);continue}
    if(guest){
     const uri=URL.createObjectURL(f)
     try{ids.push(frame((await readFrame(uri))[0],680).toDataURL('image/jpeg',.7))}finally{URL.revokeObjectURL(uri)}
    }else ids.push((await api(f,'/api?op=media')).id)
   }
   const localPrints=onPages&&ids.length?await personalPrints(ids):[]
   const value=data.value!==''?Number(data.value):null,history=old?.history||[]
   const item={id:old?.id||crypto.randomUUID(),ref:ref?.id||'',group:g.id,title:data.title.trim(),cat,place:data.place,year:data.year,memo:data.memo,tags:[...new Set([...required,...split(data.tags)])],photos:ids,...(localPrints.length?{localPrints}:{}),created:old?.created||Date.now(),value,currency:data.currency,history:value!==null&&(value!==old?.value||data.currency!==old?.currency)?[...history,[Date.now(),value,data.currency]]:history}
   await save({...book,groups:gid==='new'?[...book.groups,g]:book.groups,items:old?book.items.map(i=>i.id===old.id?item:i):[item,...book.items]},()=>after(g.id))
  }catch(e){notify(e.message)}finally{wait(false)}
 }
 return <form className="stack" onSubmit={insert}>
 <div className="thumbs">{photos.map((f,i)=><div className="thumb chosen" key={i}>{typeof f==='string'?<img src={photo(f)} alt="Снимок"/>:<Shot file={f}/>}<button aria-label="Убрать снимок" type="button" className="remove" onClick={()=>set(photos.filter((_,j)=>j!==i))}><Trash2/></button></div>)}
 {!photos.length&&ref?.img&&<div className="thumb chosen"><img src={ref.img} alt={ref.title}/></div>}
 {photos.length<8&&<button className="thumb chosen center" type="button" aria-label="Добавить снимки" onClick={()=>picker.current.click()}><ImagePlus/></button>}
 <input hidden ref={picker} type="file" accept="image/*" onChange={importMore} multiple/></div>
 <label>Предмет<input required name="title" placeholder="Название" maxLength={120} defaultValue={r.title}/></label>
 <div className="fields"><label>Категория<select value={cat} onChange={e=>choose(+e.target.value)}>{cats.slice(1).map((c,i)=><option key={c} value={i+1}>{c}</option>)}</select></label>
 <label>Коллекция<select value={gid} onChange={e=>select(e.target.value)}>{book.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}<option value="new">+ Новая коллекция</option></select></label></div>
 {gid==='new'&&<label>Название коллекции<input name="group" required defaultValue={!book.groups.length?'Моя коллекция':''} placeholder="Введите название" maxLength={64}/></label>}
 {required.length>0&&<small>Общие теги · {required.join(', ')}</small>}
 <label>Ваши теги<input name="tags" maxLength={280} placeholder="Например, животные, серебро" defaultValue={old?.tags.filter(v=>!required.includes(v)).join(', ')}/></label>
 <details open={!!old}><summary>Описание и личная оценка</summary>
 <div className="stack"><div className="fields"><label>Страна<input name="place" maxLength={64} defaultValue={r.place}/></label><label>Год или период<input name="year" maxLength={48} defaultValue={r.year}/></label></div>
 <label>Состояние и детали<textarea name="memo" placeholder={hints[cat]} defaultValue={old?.memo??r.memo} maxLength={1500}/></label>
 <div className="fields"><label>Моя оценка<input name="value" type="number" min="0" step=".01" max="100000000000" defaultValue={old?.value??''}/></label><label>Валюта<select name="currency" defaultValue={old?.currency||'EUR'}>{['EUR','USD','UAH','PLN','GBP','RUB','KZT','CHF','CAD','BYN'].map(v=><option key={v}>{v}</option>)}</select></label></div></div></details>
 <small><LockKeyhole/> {guest?'Сохранится только в этом браузере':'Сохранится в вашем личном аккаунте'}{photos.length?' вместе со снимками':''}</small>
 <button className="btn primary" disabled={busy}>{busy?'Сохраняем…':old?'Сохранить изменения':'Добавить в коллекцию'}</button>
 {old&&<button className="link danger" type="button" disabled={busy} onClick={()=>{if(confirm('Удалить этот экземпляр со снимками и историей оценок?'))remove(old)}}><Trash2/>Удалить экземпляр</button>}
 </form>
}
