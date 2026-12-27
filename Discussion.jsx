import {channelKey} from './channel.js'
import React,{useState,useEffect,useRef} from 'react'
import {Reply,ThumbsUp,ThumbsDown,Flag,Trash2,Link,Send,Plus,RefreshCw,UserRound,MessageCircle,Tags,Bell,BellRing,MessagesSquare,Check,BookOpen} from 'lucide-react'
import {onPages} from './runtime.js'
import {cats,norm} from './match.js'
import {samples} from './demo.js'
import {rpc,participant} from './cloud.js'
import {byId} from './Editors.jsx'

export async function api(data,path='/api'){
 if(onPages){if(data)await participant();return rpc(path,data)}
 const res=await fetch(path,data?{method:'POST',headers:{'content-type':data instanceof Blob?data.type:'application/json','x-collecteka':'1'},body:data instanceof Blob?data:JSON.stringify(data)}:{cache:'no-store'})
 if(!res.headers.get('content-type')?.includes('json'))throw Error('Сервис недоступен. Обновите страницу.')
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'Повторите попытку')
 return v
}
export const signIn=null
export const kinds={talk:'Обсуждение',identify:'Определение',authentic:'Подлинность',price:'Оценка',history:'История',wanted:'Ищу',exchange:'Обмен'}
const trade=p=>['exchange','wanted'].includes(p.kind)
const time=p=>p.demo?'Пример':new Date(p.created).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function read(key,fallback){try{return JSON.parse(localStorage.getItem(channelKey(key))??'null')??fallback}catch{return fallback}}
export function useCommunity(){
 const [posts,fill]=useState([]),[demo,examples]=useState(()=>read('club-demo',true)),[following,follow]=useState(()=>read('club-follow',[]))
 const [error,failed]=useState(''),[sync,syncing]=useState(false)
 const tick=useRef(0)
 async function refresh(){
  const id=++tick.current
  syncing(true)
  try{const data=await api(null,'/api?op=board');if(tick.current===id){fill(data);failed('')}}
  catch{if(tick.current===id)failed('Нет связи с обсуждениями. Попробуйте обновить.')}finally{if(id===tick.current)syncing(false)}
 }
 useEffect(()=>{refresh();const t=setInterval(()=>{if(!document.hidden)refresh()},90000);return ()=>clearInterval(t)},[])
 function toggle(which,value,set){set(value);try{localStorage.setItem(channelKey(which),JSON.stringify(value))}catch{}}
 return {posts,error,refresh,sync,demo,examples:()=>toggle('club-demo',!demo,examples),following,watch:id=>toggle('club-follow',following.includes(id)?following.filter(t=>t!==id):[id,...following],follow)}
}
const status=p=>!p.review?'':p.review.disputes?'Есть возражения · '+p.review.disputes:p.review.sources>=2?'Ссылки на разные сайты · '+p.review.sources:'На проверке · источников '+p.review.sources
function Evidence({id}){
 const [image,set]=useState(''),[label,change]=useState('Посмотреть фото')
 if(image)return <img className="evidence" src={image} alt="Фото к заявке"/>
 return <button className="link" onClick={async()=>{
  change('Загружаем…')
  try{const {image}=await api(null,'/api?op=preview&id='+encodeURIComponent(id));set(image)}
  catch{change('Не удалось загрузить. Повторить')}
 }}>{label}</button>
}
export function Discussion({record,open,notify,ensure,q='',club,section='all',show,globalCat=0}){
 const {posts,error,refresh,sync,demo,examples,following,watch}=club
 const [filter,pick]=useState(section),[kind,tag]=useState(section==='ads'?'wanted':'talk'),[topic,choose]=useState(globalCat)
 const [parent,reply]=useState(null),[source,attach]=useState(false),[incognito,hide]=useState(false),[busy,wait]=useState(false),[flag,report]=useState(''),[form,write]=useState(false),[author,view]=useState(null)
 const [verdict,judge]=useState('talk')
 const [history,readMore]=useState([]),[order,sort]=useState('new')
 const id=record?.id,box=useRef(null)
 useEffect(()=>{
  if(!id)return
  let alive=true
  api(null,'/api?op=board&thread='+encodeURIComponent(id)).then(v=>{if(alive)readMore(v)}).catch(()=>{})
  return ()=>{alive=false}
 },[id,posts])
 const actual=id?(history.length?history:posts.filter(p=>p.thread===id)):posts
 const list=actual.concat(demo?samples.filter(p=>!id||p.thread===id):[])
 const rows=new Map()
 for(const p of list){
  const k=(p.demo?'d':'r')+p.thread
  if(!rows.has(k))rows.set(k,[])
  rows.get(k).push(p)
 }
 const data=[...rows.values()].map(parts=>{
  const root=parts.find(t=>!t.parent)||parts[0],r=byId(root.thread)
  return {root,r,parts,cat:r?.cat||Number(root.topic)||0}
 }).filter(({parts,root,cat,r})=>
  (!topic||topic===cat)&&(!q||norm([r?.title,root.title,...parts.map(v=>v.body)].join(' ')).includes(norm(q)))&&
  (filter==='all'||filter==='review'&&parts.some(p=>p.kind==='identify'&&p.review)||filter==='comments'&&parts.some(t=>!trade(t)&&!t.parent)||filter==='ads'&&parts.some(trade)||filter==='questions'&&parts.some(t=>!t.parent&&!trade(t)&&!parts.some(p=>p.parent===t.id))||filter==='follow'&&following.includes(root.thread)||filter==='sources'&&parts.some(p=>p.source)||filter==='mine'&&parts.some(p=>p.me)))
 if(order==='best')data.sort((a,b)=>Number(!!a.root.demo)-Number(!!b.root.demo)||b.parts.length-a.parts.length)
 async function act(body,fn){
  if(busy)return
  wait(true)
  try{await ensure();await api(body);fn?.();await refresh()}catch(e){notify(e.message)}finally{wait(false)}
 }
 function send(e){
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  if(!fields.body.trim()||(!id&&!fields.title.trim())){notify('Добавьте текст');return}
  const thread=id||crypto.randomUUID()
  act({...fields,op:'post',thread,kind:parent?verdict:kind,topic:String(record?.cat||fields.topic||'general'),title:record?.title||fields.title,incognito,parent:parent?.id},()=>{
   reply(null);attach(false);write(false);pick('all');hide(false);if(!id)open({id:thread,title:fields.title,cat:Number(fields.topic),discussion:true})
  })
 }
 function compose(p,review='talk'){
  judge(review);attach(review!=='talk')
  reply(p||null);write(true)
  requestAnimationFrame(()=>{box.current?.scrollIntoView({block:'center'});box.current?.focus()})
 }
 function preview(p){
  const active=author===p.id
  return <article className={'post '+(p.parent?'indent':'')} key={p.id}>
   <div className="row wrap"><button className="link" disabled={!p.profile} onClick={()=>view(active?null:p.id)}><UserRound/>{p.name}</button>
   <small>{time(p)}</small>{(!p.parent||['support','dispute'].includes(p.kind))&&<span className="kind">{({support:'Подтверждение',dispute:'Возражение'})[p.kind]||kinds[p.kind]||kinds.talk}</span>}</div>
   {p.profile&&active&&<div className="box stack"><small>Коллекционер · {p.profile.code.slice(0,8)}</small>{p.profile.bio}{p.profile.links?.map(l=><a key={l} href={l} target="_blank" rel="noreferrer">{l}</a>)}</div>}
   {p.parent&&!p.demo&&<blockquote>{list.find(i=>i.id===p.parent)?.body.slice(0,125)||'Ответ на комментарий'}</blockquote>}
   {p.hasPhoto&&<Evidence id={p.id}/>}
   {p.review&&<div className="reviewNote">{status(p)}</div>}
   <p>{p.body}</p>{p.source&&<a target="_blank" rel="noreferrer nofollow" href={p.source}><BookOpen/>{new URL(p.source).hostname}</a>}
   {p.review&&!p.me&&<div className="row wrap"><button className="link" onClick={()=>compose(p,'support')}>Подтвердить источником</button><button className="link" onClick={()=>compose(p,'dispute')}>Возразить</button></div>}
   {!p.demo&&<div className="row actions">
   {[1,-1].map((n,i)=><React.Fragment key={n}>{i===1&&<b title="Оценки с учётом репутации в разделе">{p.score}</b>}<button className={p.vote===n?'active':''} disabled={p.me||busy} aria-label={i?'Не полезно':'Полезно'} aria-pressed={p.vote===n} onClick={()=>act({op:'vote',id:p.id,direction:p.vote===n?0:n})}>{i?<ThumbsDown/>:<ThumbsUp/>}</button></React.Fragment>)}
   <button onClick={()=>compose(p)}><Reply/>Ответить</button>
   {p.me?<button className="push" aria-label="Удалить комментарий" onClick={()=>{if(confirm('Удалить свой комментарий?'))act({op:'delete',id:p.id})}}><Trash2/></button>:<button className="push" aria-label="Пожаловаться" onClick={()=>report(flag===p.id?'':p.id)}><Flag/></button>}</div>}
   {flag===p.id&&<div className="row wrap">{['Спам','Оскорбление','Неверные сведения'].map(reason=><button className="btn" key={reason} onClick={()=>act({op:'flag',id:p.id,reason},()=>{report('');notify('Жалоба сохранена для проверки')})}>{reason}</button>)}</div>}
  </article>
 }
 return <div className="stack comments">
 <div className="row between wrap">
 {id?<button className="link" onClick={()=>watch(id)}>{following.includes(id)?<><BellRing/>В подписках</>:<><Bell/>Следить</>}</button>:<h3>Темы коллекционеров</h3>}
 <div className="row"><button className="icon" aria-label="Обновить обсуждения" disabled={sync} onClick={refresh}><RefreshCw className={sync?'spin':''}/></button>
 <button className="btn primary" onClick={()=>form?write(false):compose()}>{form?'Отмена':<><Plus/>{id?filter==='ads'?'Объявление':'Написать':'Новая тема'}</>}</button></div></div>
 {id&&record.src&&show&&<button className="link" onClick={()=>show(record)}><BookOpen/>Карточка предмета</button>}
 {!form&&<><div className="row wrap clubTabs">{Object.entries(id?{all:'Все',comments:'Комментарии',ads:'Объявления'}:{all:'Лента',review:'На проверке',questions:'Без ответа',ads:'Объявления',sources:'С источниками',follow:'Подписки',mine:'Мои'}).map(([k,v])=><button key={k} aria-pressed={filter===k} className={filter===k?'active':''} onClick={()=>{pick(k);tag(k==='ads'?'wanted':'talk')}}>{v}</button>)}</div>
 {!id&&<div className="row"><select value={topic} aria-label="Раздел обсуждений" onChange={e=>choose(Number(e.target.value))}>{cats.map((c,i)=><option key={i} value={i}>{i?c:'Все разделы'}</option>)}</select>
 <select value={order} aria-label="Порядок тем" onChange={e=>sort(e.target.value)}><option value="new">По активности</option><option value="best">Больше ответов</option></select></div>}</>}
 {error&&<p role="alert">{error}</p>}
 {form&&<form className="box stack writePost" onSubmit={send}>
 {!id&&<><input name="title" placeholder="Название темы или лота" required maxLength={128}/><select name="topic" aria-label="Категория обсуждения" defaultValue={topic}>{cats.map((v,i)=><option value={i||'general'} key={v}>{i?v:'Общая тема'}</option>)}</select></>}
 {parent?<button type="button" className="link" onClick={()=>reply(null)}>{verdict==='support'?'Подтверждение':verdict==='dispute'?'Возражение':'Ответ'} для {parent.name} · отменить</button>:<select aria-label="Тип публикации" value={kind} onChange={e=>tag(e.target.value)}>{Object.entries(kinds).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>}
 {trade({kind})&&<small>Только поиск и обмен. Не указывайте платёжные данные и домашний адрес. Денежные сделки здесь не проводятся.</small>}
 <textarea ref={box} rows={3} name="body" placeholder={kind==='identify'?'Что видно на обеих сторонах? Укажите размер, вес и надписи, если известны.':kind==='price'?'Уточните состояние и приложите результаты сопоставимых продаж.':'Наблюдение, вопрос или уточнение…'} maxLength={3000} required/>
 {parent&&verdict!=='talk'&&<small>Поясните, что совпадает или отличается. Приложите ссылку на каталог или архив. Учитывается последний ответ участника. Количество источников не гарантирует подлинность.</small>}
 {source&&<input required={!!parent&&verdict!=='talk'} name="source"  type="url" placeholder="https://… Ссылка на источник" maxLength={980}/>}
 <div className="row wrap"><button type="button" className="link" disabled={!!parent&&verdict!=='talk'} onClick={()=>attach(!source)}><Link/>{source?'Убрать ссылку':'Источник'}</button>
 <label className="check"><input type="checkbox" checked={incognito} onChange={e=>hide(e.target.checked)}/>Инкогнито</label>
 <button className="btn primary push" disabled={busy}><Send/>Отправить</button></div>
 <small>{incognito?'В этой теме у вас будет отдельный псевдоним. Сервис сохраняет связь с профилем для модерации.':'Сообщение будет видно всем. Без облачного профиля имя — Коллекционер.'}</small>
 </form>}
 <label className="check showDemo"><input type="checkbox" checked={demo} onChange={examples}/>Показывать примеры обсуждений</label>
 {!sync&&!error&&!data.length&&<div className="empty"><MessagesSquare/><h3>{filter==='follow'?'Вы пока не следите за темами':filter==='ads'?'Здесь пока нет объявлений':'Сообщений пока нет'}</h3><p>{filter==='follow'?'Откройте обсуждение и нажмите «Следить».':'Начните тему или выберите другой раздел.'}</p></div>}
 {data.map(({root,parts,r,cat})=>{
  const head=parts[0]
  if(!id)return <button key={root.id} className="clubRow" onClick={()=>open(r||{id:root.thread,title:root.title,cat},filter==='ads'?'ads':'all')}>
  <span className="clubMeta">{root.demo&&<span className="sample">Пример</span>} {cats[cat]||'Общее'} · {kinds[root.kind]||kinds.talk} <span className="push row"><MessageCircle/>{parts.length}</span></span>
  <strong>{root.demo?root.title:r?.title||root.title}</strong>{root.review&&<span className="reviewNote">{status(root)}{root.hasPhoto?' · с фото':''}</span>}<span className="snippet">{head.body}</span><small>{head.name} · {root.demo?r?.title:time(head)}</small></button>
  const skim=parts.filter(p=>!p.parent||!parts.some(t=>t.id===p.parent)).filter(p=>filter==='all'||trade(p)===(filter==='ads'))
  const shown=[]
  function append(p){if(shown.includes(p))return;shown.push(p);parts.filter(t=>t.parent===p.id).sort((a,b)=>a.created-b.created).forEach(append)}
  skim.forEach(append)
  return <div key={root.id} className={'stack '+(root.demo?'example':'')}>{root.demo&&<div><span className="sample">Пример обсуждения</span><h3>{root.title}</h3><small>Учебный диалог. Не участвует в рейтингах.</small></div>}{shown.map(preview)}</div>
 })}
 </div>
}
