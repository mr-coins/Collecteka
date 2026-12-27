import {dev,channelKey} from './channel.js'
'use client'
import React,{useState,useRef,useEffect} from 'react'
import {LibraryBig,Search,Settings2,Settings as Cog,UserRound,ScanLine,Upload,SlidersHorizontal,LayoutGrid,List,Bookmark,Plus,Check,X,ChevronDown,Coins,Banknote,Stamp,Watch,GalleryVerticalEnd,Medal,Award,Ticket,Badge,Amphora,Shapes,FolderPlus,FolderOpen,MessagesSquare,MessageCircle,Camera,RefreshCw,Pencil,Share2,BookOpen,Layers,ArrowUpDown,Ellipsis,ImagePlus,Copy,Clock3} from 'lucide-react'
import catalog,{onPages,asset,base,deviceStore,loadArchive} from './runtime.js'
import {cats,hints,search,norm} from './match.js'
import Scanner from './Scanner.jsx'
import {Discussion,api,useCommunity} from './Discussion.jsx'
import {Flame,Tags,TrendingUp,Landmark,Compass,ChevronRight,MessageSquareText,BookMarked} from 'lucide-react'
import {Account} from './Account.jsx'
import {synced,remoteBook,localPhotos,rpc} from './cloud.js'
import {freshFilters as noFilter,rank,inRange,stats} from './discover.js'
import {Filters} from './Filters.jsx'
import {samples} from './demo.js'
import {byId,range,photo,amount,Profile,Settings,GroupForm,ItemForm,Shot} from './Editors.jsx'

const symbols=[Layers,Coins,Banknote,Stamp,Watch,GalleryVerticalEnd,Medal,Award,Ticket,Badge,Amphora,Shapes]
const pages=['Каталог','Коллекции','Обсуждения']
const blank={items:[],groups:[],fav:[],profile:{}}
const feeds=[['all','Подборка',Compass],['hot','Горячее',Flame],['comments','Обсуждаемые',MessagesSquare],['cost','Самые дорогие',TrendingUp],['ads','Объявления',Tags]]
const feedHints={hot:'По активности за неделю. У свежих сообщений больше вес.',comments:'По числу реальных комментариев в недавней ленте.',cost:'По самой высокой цене продажи в каждой валюте. Это результаты торгов, а не оценка вашего экземпляра.',ads:'Поиск и обмен из недавних публикаций сообщества.'}
const themes=['neutral','light','night']
const titles={settings:'Настройки',profile:'Мой профиль',scan:'Распознавание',matches:'Результат поиска',detail:'Карточка предмета',group:'Новая коллекция',item:'В коллекцию',filters:'Фильтры',categories:'Категории',talk:'Обсуждение',feeds:'Подборки каталога'}
const listing=(item)=>({...byId(item.ref),...item,id:item.ref||item.id,item,img:item.photos?.length?photo(item.photos[0]):byId(item.ref)?.img})
const price=r=>r.item?.value!=null?amount(r.item.value,r.item.currency):range(r)
const line=r=>[r.place,r.year].filter(Boolean).join(' · ')||cats[r.cat]
const ext={target:'_blank',rel:'noreferrer'}
function Art({r}){
 const Icon=symbols[r.cat]||Shapes
 const [broken,fail]=useState(false)
 return <div className={'art art-'+(r.item?.photos?.length?'mine':r.id)}>{r.img&&!broken?<img alt={r.title} loading="lazy" referrerPolicy="no-referrer" onError={()=>fail(true)} src={r.img}/>:r.shots?.length?<Shot file={r.shots[0]}/>:<div className="archiveArt"><Icon/><span>{r.origin||cats[r.cat]}</span><b>{r.number||r.year}</b></div>}</div>
}
function Modal({title,onClose,children}){
 const el=useRef(null)
 useEffect(()=>{const node=el.current;node.showModal();const prev=document.body.style.overflow;document.body.style.overflow='hidden'
 return ()=>{node.close();document.body.style.overflow=prev}},[])
 return <dialog aria-label={title} ref={el} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===el.current)onClose()}}>
 <div className="modal"><div className="modalHead"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={onClose}><X/></button></div>
 <div className="inner">{children}</div></div></dialog>
}
function Details({r,favorite,fav,edit,discuss,notify,talk}){
 const [index,pick]=useState(0),[badImage,bad]=useState(false)
 const ref=byId(r.id)
 const pics=[...(r.item?.photos||[]).map(photo),...(r.shots||[]),...(ref?.img?[ref.img]:[])]
 async function share(){
  const text=[r.title,line(r),r.story,range(r)?'Продажи аналогов · '+range(r):'',ref?.src,ref?location.origin+base+'?object='+encodeURIComponent(ref.id):''].filter(Boolean).join('\n')
  try{
   if(navigator.share)await navigator.share({text})
   else{await navigator.clipboard.writeText(text);notify('Описание скопировано')}
  }catch(e){if(e.name!=='AbortError')notify('Не удалось отправить описание')}
 }
 return <div className="stack">
 {pics.length>0&&!badImage&&<div className="gallery">{typeof pics[index]==='string'?<img referrerPolicy="no-referrer" src={pics[index]} onError={()=>bad(true)} alt={r.title}/>:<Shot file={pics[index]}/>}
 {pics.length>1&&<div className="dots">{pics.map((p,i)=><button key={i} onClick={()=>pick(i)} className={index===i?'on':''} aria-label={'Кадр '+(i+1)}>{i+1}</button>)}</div>}</div>}
 <div className="row between"><div><small>{line(r)} · {cats[r.cat]}</small><h2>{r.title}</h2></div>
 {ref&&<button className={'icon '+(fav?'active':'')} onClick={()=>favorite(ref.id)} aria-label="Закладка"><Bookmark fill={fav?'currentColor':'none'}/></button>}</div>
 {r.note&&<strong>{r.note}</strong>}
 <div className="row wrap"><button className="btn primary grow" onClick={()=>edit(r)}>{r.item?<><Pencil/>Изменить</>:<><FolderPlus/>В коллекцию</>}</button>
 <button className="btn grow" onClick={()=>talk(ref||{id:'general-'+r.cat,title:cats[r.cat],cat:r.cat})}><MessageCircle/>Обсудить</button>
 {ref&&<button className="icon" onClick={share} aria-label="Поделиться описанием"><Share2/></button>}</div>
 {r.item&&<div className="box stack"><strong>Мой экземпляр</strong>{r.tags?.length>0&&<small>{r.tags.map(v=>'#'+v).join(' ')}</small>}<p>{r.memo||'Без заметок'}</p>
 {r.value!=null&&<b>Моя оценка · {amount(r.value,r.currency)}</b>}
 {r.history.length>0&&<details><summary>История моих оценок</summary>{[...r.history].reverse().map(([d,v,c])=><p key={d}>{new Date(d).toLocaleDateString('ru')} · {amount(v,c)}</p>)}</details>}</div>}
 {r.number&&<div className="museumLabel"><Landmark/><div><strong>{r.origin}</strong><small>Инв. № {r.number}</small></div></div>}
 {r.story&&<p>{r.story}</p>}{r.dimensions&&<small>Размеры по каталогу · {r.dimensions}</small>}
 {ref?.src&&<div className="stack"><a {...ext} href={ref.src}><BookOpen/> {ref.number?'Оригинал в музее':ref.credit?'Фото и описание':'Подробнее об аналоге'}</a>
 {ref.credit&&<small>{ref.credit}{!ref.number&&' · WebP'} {ref.credit.includes('CC BY')&&<a {...ext} href={'https://creativecommons.org/licenses/'+(ref.credit.includes('SA')?'by-sa':'by')+'/4.0/'}>Лицензия</a>}</small>}</div>}
 <div className="box stack"><h3>Результаты торгов</h3>
 {r.sales?.length?<><h2>{range(r)}</h2>{r.sales.map(([date,val,cur,label,url],i)=><a key={url+i} className="sale" href={url} {...ext}><span>{label}<small>{new Date(date+'T00:00:00').toLocaleDateString('ru')}</small></span><b>{amount(val,cur)}</b></a>)}<small>Продажи конкретных экземпляров. Сверьте разновидность, сохранность и учёт комиссии. Подлинность по снимку не установлена.</small></>:<p>Проверенных продаж пока нет.</p>}</div>
 <small>{hints[r.cat]}</small>
 <div id="discussion">{discuss}</div></div>
}
function Matches({data,show,save,again}){
 const [term,change]=useState('')
 const found=norm(term)?catalog.filter(r=>search(r,term)).slice(0,50).map(r=>({r})):data.results
 return <div className="stack"><div className="thumbs">{data.shots.map((f,i)=><div key={i} className="thumb chosen"><Shot file={f}/></div>)}</div>
 <h3>{term?'Поиск вручную':found.length?'Похожие предметы':'Уверенного совпадения нет'}</h3>
 <small>{found.length?'Сверьте детали с образцом. Сходство с фото не подтверждает подлинность.':'Сравнение по фото охватывает часть каталога. Уточните надпись или сохраните находку.'}</small>
 {data.failed&&<small>Чтение надписей недоступно. Сравнение изображений выполнено.</small>}
 {data.letters&&<details><summary>Распознанные символы</summary><p>{data.letters.slice(0,350)}</p></details>}
 <input type="search" value={term} onChange={e=>change(e.target.value)} placeholder="Год, название или надпись"/>
 {found.map(({r,hits,visual})=><button className="candidate" key={r.id} onClick={()=>show({...r,shots:data.shots})}><Art r={r}/><div><b>{r.title}</b><small>{line(r)}</small>{hits&&<small>{visual>=.9?'Близкое сходство с эталоном':hits.length?'Надписи · '+hits.join(', '):'Похожий рисунок'}</small>}</div></button>)}
 {term&&!found.length&&<small>По вашему запросу ничего не найдено</small>}
 <div className="row wrap"><button className="btn primary grow" onClick={()=>save({shots:data.shots,cat:data.cat||11,title:term})}><Plus/>Сохранить вручную</button>
 <button className="btn" onClick={again}><Camera/>Переснять</button></div></div>
}

export default function Collecteka(){
 const [page,setPage]=useState(0),[theme,paint]=useState(0),[q,type]=useState(''),[cat,select]=useState(0),[filter,sort]=useState(noFilter),[view,layout]=useState(0),[group,folder]=useState('')
 const [book,load]=useState(blank),[guest,local]=useState(true),[ready,initialized]=useState(false),[modal,open]=useState(null),[notice,toast]=useState(''),[mobile,expand]=useState(false),[busy,wait]=useState(false)
 const [market,prices]=useState({}),[drag,hover]=useState(false)
 const [device]=useState(()=>deviceStore())
 const [account,identity]=useState(''), cloud=useRef(null)
 const [feed,chooseFeed]=useState('all'),[limit,more]=useState(24),[archive,loaded]=useState(0)
 const [draft,write]=useState(''),[scope,rangeScope]=useState(8)
 const club=useCommunity(),counts=stats(club.posts)
 const tray=useRef(null)
 useEffect(()=>{more(24)},[q,cat,group,page,filter,feed])
 useEffect(()=>{
  const measure=()=>rangeScope(window.innerWidth>1290?9:window.innerWidth>1090?7:window.innerWidth>900?6:window.innerWidth>710?5:window.innerWidth>530?4:window.innerWidth>349?3:2)
  measure();window.addEventListener('resize',measure)
  return ()=>window.removeEventListener('resize',measure)
 },[])
 function fetchArchive(){loadArchive().then(loaded).catch(()=>loaded(-1))}
 const revision=useRef(0),timer=useRef(),query=useRef(),picker=useRef(),lock=useRef(false)
 const manager=(name,props={})=>open({name,...props})
 const close=()=>{if(!lock.current)open(m=>m?.prev||null)}
 function notify(msg){clearTimeout(timer.current);toast(msg);timer.current=setTimeout(()=>toast(''),4000)}
 function switchTheme(n){paint(n);document.documentElement.dataset.theme=themes[n];try{localStorage.setItem(channelKey('cole-theme'),String(n))}catch{}}
 useEffect(()=>{
  try{switchTheme(Number(localStorage.getItem(channelKey('cole-theme')))||0);layout(Number(localStorage.getItem(channelKey('cole-layout')))||0)}catch{}
  const params=new URLSearchParams(location.search)
  const id=params.get('object'),scanMode=params.get('scan')
  if(params.get('view')==='community')setPage(2)
  if(params.get('view')==='profile')manager('profile')
  if(scanMode==='video'||scanMode==='photo'){
   const cat=Number(params.get('cat'))
   manager('scan',{mode:'live',launch:{movie:scanMode==='video',cat:Number.isInteger(cat)&&cat>=0&&cat<cats.length?cat:0}})
   window.history.replaceState(window.history.state,'',location.pathname)
  }
  if(byId(id))manager('detail',{r:byId(id)})
  loadArchive().then(n=>{loaded(n);if(id&&/^(met|cma)\d+$/.test(id)&&byId(id))manager('detail',{r:byId(id)})}).catch(()=>loaded(-1))
  async function boot(){
   try{
    if(onPages){
     if(synced()){
      const remote=await rpc()
      if(!remote.code)throw Error('Профиль не загружен. Откройте настройки профиля.')
      cloud.current=deviceStore('private-'+remote.code)
      const cache=await cloud.current.read()
      revision.current=remote.rev;identity(remote.code)
      load(localPhotos(remote.book||blank,cache))
      return
     }
     const entries=await device.read()
     load(entries||blank)
     return
    }
    const user=await api()
    local(user.guest);revision.current=user.rev||0
    load(user.guest?JSON.parse(localStorage.getItem(channelKey('cole-guest'))||'null')||blank:user.book||blank)
   }catch(e){
    if(onPages){notify(e.message);if(synced())open({name:'profile'});return}
    try{load(JSON.parse(localStorage.getItem(channelKey('cole-guest'))||'null')||blank)}catch{}
    notify('Нет связи с аккаунтом. Работает гостевой режим.')
   }finally{initialized(true)}
  }
  boot()
  function key(e){
   if(e.key==='/'&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){
    e.preventDefault();expand(true);requestAnimationFrame(()=>query.current?.focus())
   }
  }
  document.addEventListener('keydown',key)
  if('serviceWorker' in navigator&&!import.meta.env.DEV)navigator.serviceWorker.register(asset('sw.js'),{scope:base}).catch(()=>{})
  return ()=>document.removeEventListener('keydown',key)
 },[])
 async function ensure(){
  if(!ready)throw Error('Профиль ещё загружается')
  if(!guest&&!revision.current)revision.current=(await api({op:'save',book,rev:0})).rev
 }
 async function save(next,callback,msg='Сохранено'){
  if(!ready||lock.current)return notify('Подождите завершения загрузки')
  wait(true);lock.current=true
  try{
   if(onPages&&synced()){
    if(!account||!cloud.current)throw Error('Откройте профиль, чтобы восстановить подключение')
    const {rev}=await rpc('/api',{op:'save',book:remoteBook(next),rev:revision.current})
    revision.current=rev
    try{await cloud.current.save(next)}catch{msg='Записи синхронизированы. Локальные снимки сохранить не удалось.'}
   }else if(onPages)await device.save(next)
   else if(guest)localStorage.setItem(channelKey('cole-guest'),JSON.stringify(next))
   else revision.current=(await api({op:'save',book:next,rev:revision.current})).rev
   load(next)
   if(callback)callback();else open(null)
   if(msg)notify(msg)
  }catch(e){notify(e.name==='QuotaExceededError'?'В браузере недостаточно места':e.message)}
  finally{wait(false);lock.current=false}
 }
 function favorite(id){
  const was=book.fav.includes(id)
  save({...book,fav:was?book.fav.filter(v=>v!==id):[...book.fav,id]},()=>{},was?'Закладка удалена':'В закладках · Коллекции')
 }
 function reset(){type('');write('');select(0);sort(noFilter);chooseFeed('all')}
 function searchNow(value){
  const target=value.trim()
  if(page)go(0)
  type(target);write(target);select(0);sort(noFilter);chooseFeed('all');expand(false)
  requestAnimationFrame(()=>tray.current?.scrollIntoView({block:'start'}))
 }
 function go(n,g=''){setPage(n);reset();folder(g);open(null);expand(false);window.scrollTo(0,0)}
 function scan(mode='live',files){manager('scan',{mode,files})}
 const edit=r=>manager('item',{r,prev:modal})
 const show=r=>manager('detail',{r,prev:modal})
 const talk=(r,section='all')=>manager('talk',{r,section,prev:modal?.name==='talk'?null:modal})
 const filtered=Object.keys(noFilter).some(k=>filter[k]!==noFilter[k])
 const currentGroup=book.groups.find(g=>g.id===group)
 const starred=page===1&&group==='fav'
 const all=page===0?catalog:starred?catalog.filter(r=>book.fav.includes(r.id)):book.items.filter(i=>!group||i.group===group).map(listing)
 const enrich=r=>market[r.id]?{...r,sales:market[r.id]}:r
 const categoryRows=cat?all.filter(r=>r.cat===cat):all
 const relevant=categoryRows.filter(r=>inRange(r,filter)&&search(r,q))
 const rows=rank(relevant,feed,counts,filter.sort)
 const sampleRows=club.demo&&!rows.length&&['hot','comments','ads'].includes(feed)?relevant.filter(r=>samples.some(p=>r.id===p.thread&&(feed==='hot'||(feed==='ads')===['wanted','exchange'].includes(p.kind)))):[]
 const visible=(rows.length?rows:sampleRows).slice(0,limit)
 const total={}
 all.forEach(r=>{if(r.value!=null)total[r.currency]=(total[r.currency]||0)+r.value})
 async function refresh(){
  try{
   const res=await fetch(asset('market.json')+'?check='+Date.now(),{cache:'no-store'})
   if(!res.ok)throw Error()
   const market=await res.json();prices(market)
   const update=book.items.map(r=>({id:r.id,value:range({sales:market[r.ref]})})).filter(r=>r.value)
   if(!update.length)return notify('Для этих экземпляров пока нет сопоставимых продаж')
   const prev=book.snapshots||[]
   if(JSON.stringify(prev.at(-1)?.values)===JSON.stringify(update))return notify('Проверено по каталогу. Новых цен нет.')
   save({...book,snapshots:[...prev.slice(-24),{ts:Date.now(),values:update}]},()=>{},'Ориентиры из каталога сохранены')
  }catch{notify('Каталог цен временно недоступен')}
 }
 const common={guest,book,save,notify,account}, board={ensure,open:talk,notify,club}
 const r=modal?.r,m=modal?.name
 const iconBtn=(label,cb,glyph,cls='')=><button title={label} aria-label={label} onClick={cb} className={'icon '+cls}>{glyph}</button>
 function chip(n){const Icon=symbols[n];return <button key={n} aria-pressed={n===cat} className={'chip '+(n===cat?'chosen':'')} onClick={()=>{select(n);sort(noFilter);if(m==='categories')close()}}>{!!n&&<Icon/>}{n?cats[n]:'Все'}</button>}
 const categories=[0,1,2,3,4,6,7,5,8,9,10,11]
 const shown=categories.slice(0,scope)
 if(!shown.includes(cat))shown[scope-1]=cat
 const profile=()=>manager('profile')
 function tile(a){
  const c=counts.get(a.id)||{ads:0,comments:0}
  const demo=!a.item&&club.demo&&samples.filter(p=>p.thread===a.id)
  const hasDemo=demo?.length>0&&c.ads+c.comments===0
  const money=price(enrich(a))
  const record=a.item?byId(a.item.ref):a
  return <article className={'tile'+(!a.img?' paper':'')} key={a.item?.id||a.id}>
  <button className="card" onClick={()=>show(enrich(a))}><Art r={a}/><div className="text"><strong>{a.title}</strong><small>{line(a)}</small>
  {a.tags?.length>0&&<small>{a.tags.map(v=>'#'+v).join(' ')}</small>}
  {money&&<div className="value"><b>{money}</b><span>{a.item?.value!=null?'Моя оценка':a.sales.length===1?'Продажа':'Торги'}</span></div>}</div></button>
  {record&&<div className="tileFoot"><button aria-label={'Комментарии · '+a.title+' · '+c.comments} title="Комментарии" onClick={()=>talk(record,'comments')}><MessageCircle/>{c.comments}</button>
   <button aria-label={'Объявления · '+a.title+' · '+c.ads} title="Объявления" onClick={()=>talk(record,'ads')}><Tags/>{c.ads}</button>
   {hasDemo&&<button className="sample push" title="Открыть пример обсуждения" onClick={()=>talk(record,feed==='ads'?'ads':'all')}>Пример</button>}
   {!hasDemo&&c.comments+c.ads>0&&<button className="link push" onClick={()=>talk(record)}>Читать</button>}</div>}
  {a.item?iconBtn('Изменить экземпляр',()=>edit(a),<Pencil/>,'pin'):iconBtn(book.fav.includes(a.id)?'Убрать из закладок':'В закладки',()=>favorite(a.id),<Bookmark fill={book.fav.includes(a.id)?'currentColor':'none'}/>,book.fav.includes(a.id)?'pin active':'pin')}
  </article>
 }
 const clear=()=>{reset();expand(false);window.scrollTo(0,0)}
 return <>
 <header><div className="wrapPage top">
 <button className="brand" onClick={()=>go(0)}><img src={asset('favicon.svg')} alt=""/>Collecteka{dev&&<span style={{fontSize:10,letterSpacing:1,color:"var(--accent)",border:"1px solid",padding:"3px 5px",borderRadius:5}}>DEV</span>}</button>
 <nav>{pages.map((p,i)=><button key={p} aria-current={i===page?'page':undefined} onClick={()=>go(i)}>{p}</button>)}</nav>
 <div className="tools">
 <div className={'search '+(mobile?'expanded':'')}><Search/><input type="text" ref={query} placeholder={page===2?'Найти тему':'Поиск'} aria-label="Поиск" value={q} onChange={e=>{type(e.target.value);if(!page){chooseFeed('all');write(e.target.value)}}} onKeyDown={e=>{if(e.key==='Escape')clear();if(e.key==='Enter'){e.currentTarget.blur();window.scrollTo(0,0)}}}/>
 {q||mobile?iconBtn('Очистить',clear,<X/>):<kbd>/</kbd>}</div>
 {iconBtn('Поиск',()=>{expand(true);requestAnimationFrame(()=>query.current?.focus())},<Search/>,'mob')}
 {iconBtn('Настройки',()=>manager('settings'),<Cog/>)}
 {iconBtn('Мой профиль',profile,book.profile.name?book.profile.name[0].toUpperCase():<UserRound/>,'avatar')}
 </div></div></header>
 <main className="wrapPage">
 {!page&&!q&&!cat&&feed==='all'&&!filtered&&<section className={'hero '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();hover(true)}} onDragLeave={()=>hover(false)} onDrop={e=>{e.preventDefault();hover(false);if(e.dataTransfer.files.length)scan('upload',[...e.dataTransfer.files])}}>
 <h1>{drag?'Отпустите файлы':'Что у вас в руках?'}</h1>
 <p>Узнайте историю и стоимость предмета по фото или видео. Создайте свою коллекцию.</p>
 <div className="row heroActions"><button className="btn primary" onClick={()=>scan()}><ScanLine/>Сканировать</button>
 <button className="btn light" onClick={()=>picker.current.click()}><Upload/>Загрузить</button></div>
 </section>}
 {!page&&<div className="lookup" ref={tray}>
 <form role="search" className="lookupField" onSubmit={e=>{e.preventDefault();searchNow(draft)}}><Search/>
 <input aria-label="Искать во всём каталоге" placeholder={scope<=3?"Название, страна или год":"Название, страна, год или надпись"} value={draft} onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')reset()}}/>
 {draft&&<button className="icon" type="button" aria-label="Стереть запрос" onClick={reset}><X/></button>}
 <button className="btn primary" type="submit">Найти</button></form>
 {!cat&&!q&&!filtered&&feed==='all'&&<div className="quick"><span>Например</span>{['Древний Рим','Omega','Австро-Венгрия','Птицы'].map(x=><button key={x} onClick={()=>searchNow(x)}>{x}</button>)}</div>}
 </div>}
 <input ref={picker} type="file" accept="image/*,video/*" multiple hidden onChange={e=>{if(e.target.files?.length)scan('upload',[...e.target.files]);e.target.value=''}}/>
 <section className="titlebar"><div className="row catalogueTitle"><h2>{q?'Поиск':pages[page]}</h2>{page!==2&&<small className="total">{rows.length.toLocaleString('ru')}</small>}</div>
 {!page&&<div className="feeds" aria-label="Подборки каталога">{feeds.map(([k,name,Icon])=><button key={k} className="desktopFeed" aria-pressed={feed===k} onClick={()=>{chooseFeed(k);sort({...filter,sort:'default'})}}><Icon/>{name}</button>)}<button className="compactFeed" onClick={()=>manager('feeds')}><SlidersHorizontal/>{feeds.find(x=>x[0]===feed)[1]}<ChevronDown/></button></div>}
 <div className="row">{page===1&&<>{iconBtn('Добавить по фото',()=>scan(),<ScanLine/>,'desktop')}<button className="btn primary" onClick={()=>edit({})}><Plus/>Предмет</button></>}
 {page!==2&&<><button className={'btn flat '+(filtered?'active':'')} aria-label="Фильтры" onClick={()=>manager('filters')}><SlidersHorizontal/><span>Фильтры</span></button>
 <div className="seg view">{[LayoutGrid,List].map((Icon,i)=><button key={i} className={view===i?'on':''} aria-label={i?'Список':'Сетка'} aria-pressed={view===i} onClick={()=>{layout(i);localStorage.setItem(channelKey('cole-layout'),i)}}><Icon/></button>)}</div></>}</div></section>
 {page===1&&<><div className="scroller"><button className={'chip '+(!group?'chosen':'')} onClick={()=>go(1)}>Все · {book.items.length}</button>
 <button className={'chip '+(starred?'chosen':'')} onClick={()=>go(1,'fav')}><Bookmark/>Закладки · {book.fav.length}</button>
 {book.groups.map(g=><button className={'chip '+(group===g.id?'chosen':'')} key={g.id} onClick={()=>go(1,g.id)}><FolderOpen/>{g.name}</button>)}
 <button className="chip" onClick={()=>manager('group')}><FolderPlus/>Новая коллекция</button></div>
 {!starred&&<div className="row wrap summary">{currentGroup&&<button className="link" onClick={()=>manager('group',{existing:currentGroup})}><Pencil/>Изменить коллекцию</button>}
 {Object.keys(total).length>0&&<b>Моя оценка · {Object.entries(total).map(([c,v])=>amount(v,c)).join(' + ')}</b>}
 {!!all.length&&<button className="link" onClick={refresh}><RefreshCw/>Обновить цены</button>}
 {book.snapshots?.length>0&&<button className="link" onClick={()=>manager('history')}><Clock3/>История</button>}</div>}</>}
 {page===2?<div className="discussionPage"><Discussion {...board} q={q}/></div>:<>
 {(!page||all.length>0)&&<div className="scroller categories">{shown.map(chip)}<button className="chip" onClick={()=>manager('categories')}>Ещё<ChevronDown/></button></div>}
 {!page&&archive<0&&<button className="link" onClick={fetchArchive}>Повторить загрузку музейных данных</button>}
 {!page&&feedHints[feed]&&<small className="feedNote">{feedHints[feed]}</small>}
 {!!cat&&<button className="facetHint" onClick={()=>manager('filters')}><SlidersHorizontal/>{['','Номинал и металл','Номинал и эмитент','Номинал и сюжет','Марка и тип часов','Серия и издатель','Автор и тема','Вид и знак','Серия и назначение','Тема и вид','Мастер и вид','Производитель и тип'][cat]} · Годы и века<ChevronDown/></button>}
 {(filtered||q)&&<div className="summary row between"><small>{[q,filter.brand,filter.kind,filter.material,filter.place,filter.start,filter.end,filter.century&&filter.century+' век',filter.tag,filter.images&&'С фото',filter.price&&'С продажами'].filter(Boolean).join(' · ')||'Порядок изменён'}</small><button className="link" onClick={clear}><X/>Сбросить</button></div>}
 {sampleRows.length>0&&<div className="emptyFeed"><div><strong>{feed==='ads'?'Активных объявлений пока нет':'Пока недостаточно активности'}</strong><small>Ниже примеры. Они не входят в статистику.</small></div><button className="link" onClick={club.examples}>Скрыть примеры</button></div>}
 {feed==='cost'?[...new Set(visible.map(a=>a.sales[0][2]))].map(currency=><section className="marketGroup" key={currency}><h3>{currency}</h3><div className={'grid '+(view?'list':'')}>{visible.filter(a=>a.sales[0][2]===currency).map(tile)}</div></section>):<div className={'grid '+(view?'list':'')}>{visible.map(tile)}</div>}
 {rows.length>limit&&<button className="btn loadMore" onClick={()=>more(limit+24)}>Показать ещё {Math.min(24,rows.length-limit)}<ChevronDown/></button>}
 {!visible.length&&<div className="empty panel">{all.length?<><Search/><h3>{feed==='all'?'Совпадений нет':'В этой подборке пока нет предметов'}</h3><p>{feed==='all'?'Попробуйте указать только год или часть названия.':'Выберите другую категорию или вернитесь к каталогу.'}</p><button className="btn" onClick={clear}>Сбросить поиск</button></>:starred?<><Bookmark/><h3>Здесь будут ваши закладки</h3><button className="btn" onClick={()=>go(0)}>Открыть каталог</button></>:<><FolderOpen/><h3>Добавьте первый предмет</h3><p>Сфотографируйте находку или добавьте её вручную.</p><div className="row wrap"><button className="btn primary" onClick={()=>scan()}><Camera/>Снять</button><button className="btn" onClick={()=>edit({})}><Plus/>Вручную</button></div></>}</div>}
 </>}
 </main>
 <div className="bottom">{[LibraryBig,FolderOpen,ScanLine,MessagesSquare,UserRound].map((Icon,i)=><button key={i} aria-label={['Каталог','Коллекции','Сканировать','Обсуждения','Профиль'][i]} className={(i===2?'scanNav':i===[0,1,3][page]?'active':'')} onClick={()=>i===2?scan():i===4?profile():go(i===3?2:i)}><Icon/>{['Каталог','Коллекции','','Обсуждения','Профиль'][i]}</button>)}</div>
 {modal&&<Modal key={m} title={m==='item'&&r.item?'Мой экземпляр':m==='group'&&modal.existing?'Моя коллекция':m==='history'?'История цен':titles[m]} onClose={close}>
 {m==='settings'&&<Settings {...{theme,switchTheme,book,profile}}/>}
 {m==='profile'&&!ready&&<p>Загружаем профиль…</p>}
 {m==='profile'&&ready&&<div className="stack">{onPages&&<Account {...common}/>}{(!onPages||!synced()||account)&&<Profile {...common}/>}</div>}
 {m==='scan'&&<Scanner launch={modal.launch} mode={modal.mode} initial={modal.files} notify={notify} onResult={data=>manager('matches',{data})}/>}
 {m==='matches'&&<Matches data={modal.data} show={show} save={edit} again={()=>scan()}/>}
 {m==='feeds'&&<div className="stack feedMenu">{feeds.map(([k,name,Icon])=><button key={k} aria-pressed={feed===k} onClick={()=>{chooseFeed(k);sort({...filter,sort:'default'});close()}}><Icon/><span>{name}<small>{feedHints[k]||'Все категории, музейные записи и справочник'}</small></span>{k===feed&&<Check/>}</button>)}</div>}
 {m==='categories'&&<div className="row wrap">{categories.map(chip)}</div>}
 {m==='filters'&&<Filters rows={categoryRows} cat={cat} feed={feed} filter={filter} apply={v=>{sort(v);close()}}/>}
 {m==='group'&&<GroupForm {...common} existing={modal.existing} after={g=>go(1,g)}/>}
 {m==='item'&&<ItemForm {...common} group={currentGroup?.id} r={r} after={g=>go(1,g)} remove={old=>save({...book,items:book.items.filter(i=>i.id!==old.id)},()=>go(1,old.group),'Экземпляр удалён')}/>}
 {m==='detail'&&<Details {...{r,favorite,notify,edit,talk}} fav={book.fav.includes(r.id)} discuss={byId(r.id)&&<button className="btn wide" onClick={()=>talk(byId(r.id))}><MessagesSquare/>Обсуждения и объявления</button>}/>}
 {m==='talk'&&<><h2>{r.title}</h2><Discussion {...board} show={show} record={r} section={modal.section}/></>}
 {m==='history'&&<div className="stack"><small>Ориентиры по продажам из каталога на момент обновления. Личные оценки хранятся в карточках.</small>{[...book.snapshots].reverse().map(h=><div key={h.ts} className="box stack"><b>{new Date(h.ts).toLocaleString('ru')}</b>{h.values.map(v=>{const item=book.items.find(i=>i.id===v.id);return item&&(!group||item.group===group)?<div className="row between" key={v.id}>{item.title}<b>{v.value}</b></div>:null})}</div>)}</div>}
 {notice&&<div role="status" className="toast">{notice}</div>}
 {busy&&<div className="busy"/>}
 </Modal>}
 {!modal&&notice&&<div role="status" className="toast">{notice}</div>}
 </>
}
