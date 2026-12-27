import React,{useState,useEffect} from 'react'
import {MessageSquare,Reply,ThumbsUp,ThumbsDown,Flag,Trash2,Link,Send,Plus,RefreshCw,UserRound} from 'lucide-react'
import {onPages} from './runtime.js'
import {cats,norm} from './match.js'

export async function api(data,path='/api'){
 const res=await fetch(path,data?{method:'POST',headers:{'content-type':data instanceof Blob?data.type:'application/json','x-collecteka':'1'},body:data instanceof Blob?data:JSON.stringify(data)}:{cache:'no-store'})
 if(!res.headers.get('content-type')?.includes('json'))throw Error('Сервис недоступен. Обновите страницу.')
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'Повторите попытку')
 return v
}
export const signIn=null
export function Discussion(props){
 if(!onPages)return <HostedDiscussion {...props}/>
 const entry=props.record
 const root='https://github.com/mr-coins/Collecteka/issues'
 // Use only public catalog titles. No local collection data or private search
 // queries in outgoing URLs. The visitor decides what to write on GitHub.
 const known=entry?.src&&entry?.title
 const link=known?root+'?q='+encodeURIComponent('is:issue "'+known+'"'):root
 return <div className="stack">
 <h3>{entry?'Обсуждение предмета':'Обсуждения на GitHub'}</h3>
 <p>Здесь можно задать вопрос о предмете или предложить уточнение. Сообщения в GitHub публичны и подписаны именем аккаунта.</p>
 <div className="row wrap">
 <a className="btn primary" href={link} target="_blank" rel="noreferrer"><MessageSquare/>Открыть темы</a>
 <a className="btn" href={root+'/new'+(known?'?title='+encodeURIComponent(known):'')} target="_blank" rel="noreferrer"><Plus/>Задать вопрос</a>
 </div>
 </div>
}
function HostedDiscussion({guest,record,open,notify,ensure,q=''}){
 const [posts,fill]=useState(null),[sync,syncing]=useState(false),[parent,reply]=useState(null),[source,show]=useState(false),[incog,hide]=useState(false),[error,failed]=useState(''),[sending,busy]=useState(false),[flag,report]=useState(''),[newTopic,start]=useState(false)
 const [author,view]=useState(null)
 const id=record?.id
 async function refresh(){
  syncing(true);failed('')
  try{fill(await api(null,'/api?op=board'+(id?'&thread='+encodeURIComponent(id):'')))}
  catch(e){failed('Обсуждения временно недоступны.')}finally{syncing(false)}
 }
 useEffect(()=>{refresh()},[id])
 async function act(body,cb){
  if(guest){notify('Войдите для участия в обсуждении');return}
  if(sending)return
  busy(true)
  try{await ensure();await api(body);cb?.();await refresh()}catch(e){notify(e.message)}finally{busy(false)}
 }
 function send(e){
  e.preventDefault()
  const form=e.currentTarget,fields=Object.fromEntries(new FormData(form))
  if(!fields.body.trim()||(!record&&!fields.title.trim())){notify('Добавьте текст');return}
  const thread=id||crypto.randomUUID()
  act({...fields,op:'post',thread,topic:String(record?.cat||fields.topic||'general'),title:record?.title||fields.title,incognito:incog,parent:parent?.id},()=>{
   form.reset();reply(null);show(false);start(false);if(!id)open({id:thread,title:fields.title,discussion:true})
  })
 }
 const list=posts||[]
 const heads=list.filter((p,i)=>list.findIndex(v=>v.thread===p.thread)===i&&(!q||list.some(v=>v.thread===p.thread&&norm(v.title+' '+v.body).includes(norm(q)))))
 return <div className="stack comments">
 <div className="row between"><h3>{id?'Обсуждение'+(list.length?' · '+list.length:''):'Темы сообщества'}</h3><div className="row">
 <button className="icon" aria-label="Обновить обсуждения" disabled={sync} onClick={refresh}><RefreshCw className={sync?'spin':''}/></button>
 {!id&&<button className="btn primary" onClick={()=>start(!newTopic)}>{newTopic?'Отмена':<><Plus/>Новая тема</>}</button>}</div></div>
 {error&&<p>{error}</p>}
 {(id||newTopic)&&(guest?<div className="stack"><small>Для публикации нужен аккаунт.</small>{signIn}</div>:<form className="stack" onSubmit={send}>
 {!id&&<><input name="title" placeholder="Название темы или лота" required maxLength={128}/><select name="topic" aria-label="Категория обсуждения">{cats.map((v,i)=><option value={i||'general'} key={v}>{i?v:'Общая тема'}</option>)}</select></>}
 {parent&&<button type="button" className="link" onClick={()=>reply(null)}>Ответ для {parent.name} · отменить</button>}
 <textarea id="postText" rows="3" name="body" placeholder={id?'Добавьте наблюдение или задайте вопрос':'Что хотите обсудить?'} maxLength={3000} required/>
 {source&&<input name="source" type="url" placeholder="https://… Ссылка на источник" maxLength={980}/>}
 <div className="row wrap"><button type="button" className="link" onClick={()=>show(!source)}><Link/>{source?'Убрать ссылку':'Источник'}</button>
 <label className="check"><input type="checkbox" checked={incog} onChange={e=>hide(e.target.checked)}/>Инкогнито</label>
 <button className="btn primary push" disabled={sending}><Send/>Отправить</button></div>
 {incog&&<small>В этой теме у вас будет отдельный псевдоним. Связь с аккаунтом остаётся у сервиса для модерации.</small>}
 </form>)}
 {!error&&posts&&!heads.length&&<div className="empty"><MessageSquare/><h3>{q?'Тем по запросу пока нет':id?'Здесь можно начать обсуждение':'Пока нет обсуждений'}</h3><p>Сравните клейма, уточните атрибуцию или разберите результат торгов.</p></div>}
 {!id?heads.map(p=><button key={p.id} className="thread" onClick={()=>open({id:p.thread,title:p.title,discussion:true})}><strong>{p.title}</strong><p>{p.body.slice(0,160)}</p><small>{p.name} · {new Date(p.created).toLocaleDateString('ru')} · Сообщений {list.filter(x=>x.thread===p.thread).length}</small></button>):
 list.map(p=><article className="post" key={p.id}><div className="row wrap"><button className="link" disabled={!p.profile} onClick={()=>view(author===p.id?null:p.id)}><UserRound/>{p.name}</button><small>{new Date(p.created).toLocaleString('ru',{dateStyle:'short',timeStyle:'short'})}</small></div>
 {p.profile&&author===p.id&&<div className="box stack"><small>Коллекционер · {p.profile.code.slice(0,8)}</small>{p.profile.bio}{p.profile.links?.map(l=><a key={l} href={l} target="_blank" rel="noreferrer">{l}</a>)}</div>}
 {p.parent&&<blockquote>{list.find(i=>i.id===p.parent)?.body.slice(0,125)||'Ответ на комментарий'}</blockquote>}
 <p>{p.body}</p>{p.source&&<a target="_blank" rel="noreferrer nofollow" href={p.source}>Источник · {new URL(p.source).hostname}</a>}
 <div className="row actions"><button className={p.vote===1?'active':''} disabled={guest||p.me||sending} aria-label="Полезно" onClick={()=>act({op:'vote',id:p.id,direction:p.vote===1?0:1})}><ThumbsUp/></button><b title="Рейтинг с учётом репутации в категории">{p.score}</b>
 <button className={p.vote===-1?'active':''} disabled={guest||p.me||sending} aria-label="Не полезно" onClick={()=>act({op:'vote',id:p.id,direction:p.vote===-1?0:-1})}><ThumbsDown/></button>
 {!guest&&<><button onClick={()=>{reply(p);document.getElementById('postText')?.focus()}}><Reply/>Ответить</button>
 {p.me?<button className="push" aria-label="Удалить комментарий" onClick={()=>{if(confirm('Удалить этот комментарий?'))act({op:'delete',id:p.id})}}><Trash2/></button>:<button className="push" aria-label="Пожаловаться" onClick={()=>report(flag===p.id?'':p.id)}><Flag/></button>}</>}</div>
 {flag===p.id&&<div className="row wrap">{['Спам','Оскорбление','Неверные сведения'].map(reason=><button className="btn" key={reason} onClick={()=>act({op:'flag',id:p.id,reason},()=>{report('');notify('Жалоба сохранена для проверки')})}>{reason}</button>)}</div>}</article>)}
 </div>
}
