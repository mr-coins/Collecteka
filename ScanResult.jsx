import React,{useEffect,useState,useRef} from 'react'
import {Search,ArrowLeft,ArrowUpRight,BookOpen,Plus,MessagesSquare,Send,ChevronRight,Camera} from 'lucide-react'
import catalog from './runtime.js'
import {cats,norm,search,compress,frame} from './match.js'
import {sources} from './intelligence.js'
import {Shot,range} from './Editors.jsx'
import {api} from './Discussion.jsx'

const questionFor=cat=>({
 1:'Помогите определить монету. Где и когда её отчеканили?',
 2:'Кто выпустил эту банкноту и к какой серии она относится?',
 3:'Как определить выпуск и каталожный номер марки?',
 4:'Подскажите модель часов и примерный год выпуска.',
 5:'К какой серии относится карточка? Как отличить это издание?',
 6:'Подскажите, к какому событию выпущена эта медаль и в каком году.',
 7:'Помогите определить награду и её разновидность.',
 8:'Где и когда использовали такой жетон?',
 9:'Что означает этот значок и когда его выпустили?',
 10:'Подскажите происхождение и примерный возраст предмета.'
}[cat]||'Помогите определить предмет. Какие детали стоит проверить?')
async function thumbnail(blob){
 const i=await createImageBitmap(blob)
 try{
  const image=await compress(frame(i,540),.78)
  if(image.size>108000)throw Error('Выберите другой кадр или отправьте только текст')
  return await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=()=>reject(Error('Не удалось подготовить фото'))
   reader.readAsDataURL(image)
  })
 }finally{i.close()}
}
function Propose({data,item,back,board}){
 const [photo,pick]=useState(-1),[sending,wait]=useState(false),[error,fail]=useState('')
 const sent=useRef(false)
 const draft=data.draft||{}
 const remember=e=>{
  const form=e.currentTarget
  if(e.target.name==='topic'){
   const body=form.elements.namedItem('body')
   if(body.value===questionFor(data.draft?.topic??item.cat))body.value=questionFor(e.target.value)
  }
  const fields=new FormData(form)
  data.draft={...Object.fromEntries(fields),anon:fields.has('anon')}
 }
 async function publish(e){
  e.preventDefault()
  if(sent.current)return
  sent.current=true;wait(true);fail('')
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  try{
   const title=fields.title.trim(),body=[fields.body.trim(),fields.diameter.trim()&&'Размер · '+fields.diameter.trim()+' мм',fields.weight.trim()&&'Вес · '+fields.weight.trim()+' г'].filter(Boolean).join('\n')
   if(!title||!body)throw Error('Добавьте название и описание находки')
   const preview=photo>=0?await thumbnail(data.shots[photo]):''
   await board.ensure()
   await api({op:'post',thread:data.thread,kind:'identify',title,topic:fields.topic,body,source:fields.source,incognito:!!fields.anon,publishImage:photo>=0,preview})
   if(!board.club.following.includes(data.thread))board.club.watch(data.thread)
   await board.club.refresh()
   board.open({id:data.thread,title,cat:Number(fields.topic)})
  }catch(err){fail(err.message);sent.current=false;wait(false)}
 }
 return <form className="stack" onChange={remember} onSubmit={publish}>
  <div className="row"><button type="button" className="icon" aria-label="К результату" onClick={back} disabled={sending}><ArrowLeft/></button><h3>Вопрос сообществу</h3></div>
  <label>Краткое название<input required name="title" maxLength={120} defaultValue={draft.title??item.title}/></label>
  <label>Раздел<select name="topic" defaultValue={draft.topic??item.cat}>{cats.slice(1).map((s,i)=><option value={i+1} key={i}>{s}</option>)}</select></label>
  <label>Что нужно проверить<textarea name="body" rows={4} maxLength={2800} required defaultValue={draft.body??questionFor(item.cat)}/></label>
  <details><summary>Размер, вес и источник</summary><div className="fields">
  <label>Размер, мм<input name="diameter" defaultValue={draft.diameter} inputMode="decimal" placeholder="Например, 17,5–18" maxLength={30}/></label>
  <label>Вес, г<input name="weight" defaultValue={draft.weight} inputMode="decimal" placeholder="Например, 3,12" maxLength={24}/></label>
  </div>
  <input type="url" pattern="https://.+" placeholder="Ссылка на каталог или архив, если есть" name="source" defaultValue={draft.source} maxLength={960} aria-label="Источник"/></details>
  <b>Прикрепить фото</b>
  <div className="thumbs"><button type="button" className={'thumb '+(photo<0?'chosen marked':'')} onClick={()=>pick(-1)} aria-pressed={photo<0}>Без фото</button>
   {data.shots.map((f,i)=><button key={i} type="button" aria-label={'Прикрепить кадр '+(i+1)} aria-pressed={photo===i} className={'thumb '+(photo===i?'chosen marked':'')} onClick={()=>pick(photo===i?-1:i)}><Shot file={f}/></button>)}
  </div>
  <label className="check"><input type="checkbox" name="anon" defaultChecked={draft.anon??true}/>Инкогнито в этой теме</label>
  <small>Всем будет виден текст{photo>=0?', а также уменьшенная копия кадра №'+(photo+1):' без фотографии'}. Модераторы могут установить автора.</small>
  {error&&<small role="alert">{error}</small>}
  <button className="btn primary" disabled={sending}><Send/>{sending?'Отправляем…':photo>=0?'Опубликовать с фото':'Опубликовать текст'}</button>
 </form>
}

function ReferenceSearch({text}){
 const [items,list]=useState(null),[loading,wait]=useState(false),[error,fail]=useState('')
 const current=useRef()
 useEffect(()=>{list(null);fail('');wait(false);return ()=>current.current?.abort()},[text])
 async function lookup(){
  const alive=new AbortController()
  current.current=alive;wait(true);fail('')
  try{
   const found=await sources(text,alive.signal)
   if(!alive.signal.aborted)list(found)
  }catch{if(!alive.signal.aborted)fail('Википедия не ответила. Откройте поиск по ссылке ниже.')}
  finally{if(!alive.signal.aborted)wait(false)}
 }
 if(text.trim().length<2)return null
 const q=encodeURIComponent(text.trim().slice(0,120))
 return <div className="stack sourcesList">
  <button className="link" disabled={loading} onClick={lookup}><BookOpen/>{loading?'Ищем…':'Искать текст в Википедии'}</button>
  {error&&<small role="alert">{error}</small>}
  {items?.length===0&&<small>В Википедии нет точного ответа. Попробуйте название или надпись без года.</small>}
  {items?.map(r=><a className="sourceHit" href={r.url} target="_blank" rel="noreferrer" key={r.url}>{r.title} ↗<small>{r.summary}</small></a>)}
  <div className="row wrap">
  {[['Numista','https://en.numista.com/catalogue/index.php?r='],['Википедия','https://ru.wikipedia.org/wiki/Special:Search?search='],['Аукционы','https://www.google.com/search?q=site%3Anumisbids.com+']].map(([label,url])=><a key={label} href={url+q} target="_blank" rel="noreferrer">{label}<ArrowUpRight/></a>)}
  </div><small>Во внешний поиск передаётся только текст запроса.</small>
 </div>
}

const subtitle=r=>[r.place,r.year].filter(Boolean).join(' · ')||cats[r.cat]
export default function ScanResult({data,show,save,again,board,Art,existing}){
 const [term,change]=useState(data.query||''),[propose,offer]=useState(false)
 const [panel,setPanel]=useState(data.query?'search':'')
 const [compare,setCompare]=useState(false)
 const {coverage:c,ai,focused,blank,results,other,shots}=data
 const top=results[0],matched=data.strong?top.r:other
 const letterHit=!matched&&top?.hits?.length>=2&&(!results[1]||top.rank-results[1].rank>.12)?top.r:null
 const lead=matched||letterHit
 const group=lead?.cat||data.cat||existing[0]?.cat||(ai?.ambiguous?11:ai?.cat)||11
 const title=lead?.title||existing[0]?.title||ai?.title||''
 const detail=lead?subtitle(lead):blank?'Снимите предмет крупнее при рассеянном свете.':ai?.features||(!title?'Добавьте фото другой стороны или уточните надпись.':'Точный выпуск пока неизвестен.')
 const item={cat:group,title:(term.trim()||title||'Неизвестный предмет').slice(0,120),shots,
  memo:[!lead&&ai?.features,'Требуется проверка.'].filter(Boolean).join(' · ')}
 const similar=matched?[]:[...results.map(x=>x.r),...data.nearby].filter(r=>r!==lead)
 const q=term.trim()
 const matches=q?catalog.filter(r=>(!data.cat||data.cat===r.cat)&&search(r,q)).slice(0,8):[]
 const related=q.length<3?[]:board.club.posts.filter(p=>p.kind==='identify'&&norm(p.title+' '+p.body).includes(norm(q))).slice(0,3)
 const switchPanel=name=>setPanel(panel===name?'':name)
 const inspect=r=>show({...r,shots})
 const action=(label,fn,glyph,open)=><button className="icon" title={label} aria-label={label} aria-expanded={open} onClick={fn}>{glyph}</button>
 const candidate=r=><button className="candidate" key={r.id} onClick={()=>inspect(r)}><Art r={r}/><div><b>{r.title}</b><small>{subtitle(r)}</small></div><ChevronRight className="push"/></button>
 if(propose)return <Propose {...{item,data,board}} back={()=>offer(false)}/>
 const Lead=lead?'button':'div'
 return <div className="stack result">
  <Lead className="scanLead" onClick={lead?()=>inspect(lead):undefined}>
   <Shot file={focused[0]}/>
   <div>{title&&<small className="kicker">{matched?'Совпадение в каталоге':'Предположительно'}</small>}
   <h3>{title||(blank?'Мало деталей':'Нужна ещё одна деталь')}</h3>
   <small>{detail}</small>
   {matched&&range(matched)&&<small className="sold">Продажи · {range(matched)}</small>}</div>
   {lead&&<ChevronRight/>}
  </Lead>
  {other&&<small>Похожий предмет находится в разделе «{cats[other.cat]}».</small>}
  {data.aiFailed&&!matched&&<small role="status">ИИ недоступен. Проверили по каталогу.</small>}
  {existing.map(r=><button className="candidate" key={r.item.id} onClick={()=>show(r)}><Art r={r}/><div><b>{r.title}</b><small>Уже в коллекции</small></div></button>)}
  <div className="analysisActions">
   {matched?<button className="btn primary" onClick={()=>save({...matched,shots})}><Plus/>{existing.length?'Ещё один экземпляр':'В коллекцию'}</button>
    :<button className="btn primary" onClick={()=>offer(true)}><MessagesSquare/>Спросить сообщество</button>}
   {matched?action('Спросить сообщество',()=>offer(true),<MessagesSquare/>):action('В коллекцию',()=>save(item),<Plus/>)}
   {action('Уточнить по надписи',()=>switchPanel('search'),<Search/>,panel==='search')}
   {action('Переснять',again,<Camera/>)}
  </div>
  {panel==='search'&&<div className="stack">
   <div className="scanInput"><Search/><input autoFocus aria-label="Уточнить по надписи" type="search" value={term} onChange={e=>{data.query=e.target.value;change(data.query)}} maxLength={120} placeholder="Надпись, год или название"/></div>
   {q&&!matches.length&&<small>Попробуйте часть надписи или год.</small>}
   <div className="scanOptions">{matches.map(candidate)}
   {related.map(p=><button className="link" key={p.id} onClick={()=>board.open({id:p.thread,title:p.title,cat:Number(p.topic)})}><MessagesSquare/>{p.title}</button>)}</div>
   <ReferenceSearch text={q}/>
  </div>}
  {similar.length>0&&<details className="trace" onToggle={e=>setCompare(e.currentTarget.open)}><summary>Сравнить с другими предметами · {similar.length}</summary>
   <div className="scanOptions">{compare&&similar.map(candidate)}</div></details>}
  <details className="trace"><summary>Как определили</summary>
   <small>{ai?'ИИ на устройстве · образцов для сравнения '+ai.count+'. ':''}Кадров · {c.frames}. Фото в каталоге · {c.images}. Записей · {c.records.toLocaleString('ru')}.</small>
   {c.personal>0&&<small>Проверено в коллекции · {c.personal}.</small>}
   {data.letters&&<small>Надпись · {data.letters.slice(0,160)}</small>}
   {data.failed&&<small>Не удалось прочитать надписи.</small>}
   {!c.archive&&<small>Музейный архив сейчас недоступен.</small>}
   <small>Фото анализируются на устройстве. Подлинность требует отдельной проверки.</small>
  </details>
 </div>
}
