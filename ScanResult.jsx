import React,{useEffect,useState,useRef} from 'react'
import {Search,ScanLine,ArrowUpRight,BookOpen,Plus,MessagesSquare,Send,Copy,Share2,ChevronRight,Camera} from 'lucide-react'
import catalog from './runtime.js'
import {cats,norm,search,compress,frame} from './match.js'
import {tokens,rankScans} from './vision.js'
import {localVision,question,sharePayload,sources} from './intelligence.js'
import {Shot,range} from './Editors.jsx'
import {api} from './Discussion.jsx'

const cleanText=s=>String(s||'').replace(/https?:\/\/\S+/gi,'').trim()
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
 return <form className="stack" onSubmit={publish}>
  <button type="button" className="link" onClick={back} disabled={sending}>← К результатам</button>
  <h3>Предложить находку</h3>
  <label>Краткое название<input required name="title" maxLength={120} defaultValue={item.title}/></label>
  <label>Раздел<select name="topic" defaultValue={item.cat}>{cats.slice(1).map((s,i)=><option value={i+1} key={i}>{s}</option>)}</select></label>
  <label>Что нужно проверить<textarea name="body" rows={4} maxLength={2800} required defaultValue={cleanText(item.memo)||'Помогите определить выпуск. Какие детали стоит проверить?'}/></label>
  <details><summary>Размер и вес, если известны</summary><div className="fields">
  <label>Размер, мм<input name="diameter" inputMode="decimal" placeholder="Например, 17,5–18" maxLength={30}/></label>
  <label>Вес, г<input name="weight" inputMode="decimal" placeholder="Например, 3,12" maxLength={24}/></label>
  </div></details>
  <input type="url" pattern="https://.+" placeholder="Ссылка на каталог или архив, если есть" name="source" maxLength={960} aria-label="Источник"/>
  <div><b>Публичное фото</b><small>Выберите один кадр по желанию. Проверьте, что в нём нет личных данных.</small></div>
  <div className="thumbs"><button type="button" className={'thumb '+(photo<0?'chosen marked':'')} onClick={()=>pick(-1)} aria-pressed={photo<0}>Без фото</button>
   {data.shots.map((f,i)=><button key={i} type="button" aria-label={'Прикрепить кадр '+(i+1)} aria-pressed={photo===i} className={'thumb '+(photo===i?'chosen marked':'')} onClick={()=>pick(photo===i?-1:i)}><Shot file={f}/></button>)}
  </div>
  <label className="check"><input type="checkbox" name="anon" defaultChecked/>Инкогнито в этой теме</label>
  <small>Всем будет виден текст{photo>=0?', а также уменьшенная копия кадра №'+(photo+1):' без фотографии'}. Сервис сохранит связь с профилем для модерации. Находка попадёт в раздел «На проверке».</small>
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
 return <div className="stack sourcesList"><small>Запрос · {text.slice(0,120)}</small>
  <button className="link" disabled={loading} onClick={lookup}><BookOpen/>{loading?'Ищем…':'Искать текст в Википедии'}</button>
  {error&&<small role="alert">{error}</small>}
  {items?.length===0&&<small>В Википедии нет точного ответа. Попробуйте название или надпись без года.</small>}
  {items?.map(r=><a className="sourceHit" href={r.url} target="_blank" rel="noreferrer" key={r.url}>{r.title} ↗<small>{r.summary}</small></a>)}
  <div className="row wrap">
  {[['Numista','https://en.numista.com/catalogue/index.php?r='],['Википедия','https://ru.wikipedia.org/wiki/Special:Search?search='],['Аукционы','https://www.google.com/search?q=site%3Anumisbids.com+']].map(([label,url])=><a key={label} href={url+q} target="_blank" rel="noreferrer">{label}<ArrowUpRight/></a>)}
  </div><small>Во внешний поиск передаётся только текст запроса.</small>
 </div>
}

export default function ScanResult({data,show,save,again,board,Art,existing}){
 const [term,change]=useState(data.query||''),[propose,offer]=useState(false),[ai,result]=useState(data.ai)
 const [progress,update]=useState(''),[message,note]=useState(''),[paste,write]=useState(data.notes||'')
 useEffect(()=>{data.query=term;data.notes=paste;data.ai=ai},[term,paste,ai])
 const alive=useRef(new AbortController())
 useEffect(()=>()=>alive.current.abort(),[])
 const {coverage:c,blank,focused}=data
 const rows=data.cat?catalog.filter(r=>r.cat===data.cat):catalog
 const fromText=norm(term)?rows.filter(r=>search(r,term)).slice(0,15).map(r=>({r})):null
 const found=fromText||((ai&&!data.tried)?rankScans(rows,[ai.title,ai.year,ai.legend,data.letters].join(' ')):data.results)
 const top=found[0],strong=top?.visual>=.9
 const other=!term&&!ai&&data.other
 const canInstall=['downloadable','downloading','available'].includes(data.nano)
 const seed=term.trim()||ai?.title||tokens(data.letters).slice(0,4).join(' ')
 const recognized=ai&&[ai.title,ai.country,ai.year].filter(Boolean).join(' · ')
 const item={cat:other?.cat||data.cat||top?.r.cat||11,title:(term.trim()||ai?.title||other?.title||top?.r.title||'Неизвестный предмет').slice(0,120),place:ai?.country||'',year:ai?.year||'',shots:data.shots,memo:[ai&&'Гипотеза Gemini Nano · '+recognized,ai?.features,ai?.legend||data.letters,paste,'Требуется проверка атрибуции.'].filter(Boolean).join('\n').slice(0,1450)}
 const related=seed.length>=3?board.club.posts.filter(p=>p.kind==='identify'&&norm(p.title+' '+p.body).includes(norm(seed))).slice(0,3):[]
 if(propose)return <Propose {...{item,data,board}} back={()=>offer(false)}/>
 async function analyze(){
  update('Запускаем модель…');note('')
  try{
   const ai=await localVision(focused,alive.current.signal,p=>update(p===100?'Изучаем снимки…':'Загрузка · '+p+'%'))
   result(ai);change('')
  }catch{note('Gemini Nano не смог прочитать детали. Можно передать кадры в приложение Gemini.')}
  finally{update('')}
 }
 async function copy(){try{await navigator.clipboard.writeText(question);note('Вопрос скопирован. Приложите фото в Gemini.')}catch{note(question)}}
 let payload
 try{const p=sharePayload(data.shots);if(navigator.share&&navigator.canShare?.({files:p.files}))payload=p}catch{}
 async function send(){
  try{await navigator.share(payload)}catch(e){if(e.name!=='AbortError')note('Не удалось передать фото. Откройте Gemini и выберите снимок вручную.')}
 }
 return <div className="stack result">
  <div className="scanLead">
   <Shot file={focused[0]}/>
   <div><h3>{existing.length?'Похоже, уже есть':other?'Похожий предмет в другом разделе':blank?'Не хватает деталей':strong?'Близкое сходство':term?'Поиск по каталогу':found.length?'Возможные совпадения':'Поможем определить'}</h3>
   <small>{existing.length?'Проверьте свою коллекцию перед добавлением.':other?'Вы выбрали «'+cats[data.cat]+'». Проверьте раздел «'+cats[other.cat]+'».':blank?'Добавьте резкий снимок при рассеянном свете.':strong?'Сверьте надписи и оборотную сторону.':found.length?'Версия требует проверки.':'Данных пока мало. Уточните надпись или спросите коллекционеров.'}</small></div>
  </div>
  {existing.map(r=><button className="candidate" key={r.item.id} onClick={()=>show(r)}><Art r={r}/><div><b>{r.title}</b><small>В вашей коллекции · Открыть</small></div></button>)}
  {other&&<button className="candidate" onClick={()=>show({...other,shots:data.shots})}><Art r={other}/><div><b>{other.title}</b><small>{[cats[other.cat],other.place,other.year].filter(Boolean).join(' · ')}</small><small>Открыть карточку →</small></div></button>}
  <details className="trace"><summary>Где искали · эталонов {c.images}</summary>
  <small>{c.personal>0&&<>Личных экземпляров · {c.personal}. </>}Кадров · {c.frames}. Выделено предметов · {c.crops}.</small>
  <small>Сравнение рисунка по всем разделам. Карточек с фотоэталонами · {c.images}. {data.failed?'Не удалось запустить чтение надписей.':data.strong||data.other||existing.length?'Чтение текста пропущено из-за близкого сходства.':data.letters?'Поиск надписей · '+(data.cat?cats[data.cat]:'все категории')+'. Проверено записей · '+c.records.toLocaleString('ru')+'.':'Надёжно прочитать надпись не удалось.'}</small>
  <small>{c.archive?'Загружены каталог, The Met и Cleveland Museum of Art.':'Музейный архив не загрузился. Поиск ограничен встроенным каталогом.'} {ai?'Использован локальный Gemini Nano.':data.tried?'Gemini Nano не дал ответа.':'Облачный ИИ не вызывался.'} Подлинность по фото не устанавливается.</small>
  {data.letters&&<p>{data.letters.slice(0,260)}</p>}
  </details>
  {ai&&<section className="box stack"><small>Гипотеза Gemini Nano · на устройстве</small><b>{recognized||ai.legend}</b><p>{ai.features}</p>{ai.legend&&<small>{ai.legend}</small>}</section>}
  <div className="scanInput"><Search/><input aria-label="Уточнить по надписи" type="search" value={term} onChange={e=>change(e.target.value)} maxLength={120} placeholder="Надпись, год или название"/></div>
  {fromText&&!found.length&&<small>Уберите часть слов или проверьте надпись во внешних источниках.</small>}
  <div className="scanOptions">
  {found.map(({r,hits,visual})=><button className="candidate" key={r.id} onClick={()=>show({...r,shots:data.shots})}><Art r={r}/><div><b>{r.title}</b><small>{[r.place,r.year].filter(Boolean).join(' · ')}</small>
   {hits&&<small>{visual>=.90?'Сходство рисунка':hits.length?'Надписи · '+hits.slice(0,3).join(', '):'Схожий рисунок'}</small>}{range(r)&&<small>Продажи · {range(r)}</small>}</div><ChevronRight className="push"/></button>)}
  {related.map(p=><button className="link" key={p.id} onClick={()=>board.open({id:p.thread,title:p.title,cat:Number(p.topic)})}><MessagesSquare/>На проверке · {p.title}</button>)}
  </div>
  {seed&&<ReferenceSearch text={seed}/>}
  {!strong&&canInstall&&!ai&&<div className="box stack">
   <button className="btn" onClick={analyze} disabled={!!progress}><ScanLine/>{progress||'Распознать с Gemini Nano'}</button>
   <small>{data.nano==='available'?'Анализ на устройстве.':'Chrome может загрузить несколько ГБ. Используйте Wi-Fi.'}</small>
  </div>}
  {!strong&&<details className="assist" open={!other&&!found.length&&!ai&&!existing.length}>
   <summary>Спросить Gemini</summary>
   <div className="stack">
    {payload?<><small>Выберите Gemini в меню «Поделиться». В выбранное приложение уйдут вопрос и до двух первых кадров.</small><button className="btn" onClick={send}><Share2/>Передать кадры и вопрос</button></>:<small>Скопируйте вопрос, откройте Gemini и прикрепите фото. Ответ можно вставить здесь.</small>}
    <div className="row wrap"><button className="link" onClick={copy}><Copy/>Скопировать вопрос</button><a className="push" href="https://gemini.google.com/app" target="_blank" rel="noreferrer">Открыть Gemini ↗</a></div>
    <textarea rows={2} aria-label="Ответ Gemini" placeholder="Вставьте ответ для карточки находки" value={paste} maxLength={1150} onChange={e=>{const t=e.target.value;write(t);if(!term&&t.length>4&&e.nativeEvent.inputType==='insertFromPaste')change(t.split('\n')[0].replaceAll('*','').slice(0,100))}}/>
    <small>Ответ сохранится как версия для проверки. Автоматического обмена с приложением Gemini нет.</small>
   </div>
  </details>}
  {message&&<small role="status">{message}</small>}
  <div className="stack resultsAct">
   {strong&&<button className="btn primary" onClick={()=>save({...top.r,shots:data.shots})}><Plus/>{existing.length?'Добавить ещё один экземпляр':'Добавить в коллекцию'}</button>}
   <button className={'btn '+(strong?'':'primary')} onClick={()=>offer(true)}><MessagesSquare/>Предложить на проверку</button>
   <div className="row between wrap">{!strong&&<button className="link" onClick={()=>save(item)}><Plus/>Сохранить у себя</button>}<button className="link" onClick={again}><Camera/>Переснять</button></div>
  </div>
 </div>
}
