'use client'
import React,{useState,useRef,useEffect} from 'react'
import {LibraryBig,Search,Settings2,Settings as Cog,UserRound,ScanLine,Upload,SlidersHorizontal,LayoutGrid,List,Bookmark,Plus,Check,X,ChevronDown,Coins,Banknote,Stamp,Watch,GalleryVerticalEnd,Medal,Award,Ticket,Badge,Amphora,Shapes,FolderPlus,FolderOpen,MessagesSquare,MessageCircle,Camera,RefreshCw,Pencil,Share2,BookOpen,Layers,ArrowUpDown,Ellipsis,ImagePlus,Copy,Clock3} from 'lucide-react'
import catalog,{onPages,asset,base,deviceStore} from './runtime.js'
import {cats,hints,search,norm} from './match.js'
import Scanner from './Scanner.jsx'
import {Discussion,api} from './Discussion.jsx'
import {byId,range,photo,amount,Profile,Settings,GroupForm,ItemForm,Shot} from './Editors.jsx'

const symbols=[Layers,Coins,Banknote,Stamp,Watch,GalleryVerticalEnd,Medal,Award,Ticket,Badge,Amphora,Shapes]
const pages=['Каталог','Коллекции','Обсуждения']
const blank={items:[],groups:[],fav:[],profile:{}}
const noFilter={price:false,place:'',sort:'default',tag:''}
const themes=['neutral','light','night']
const titles={settings:'Настройки',profile:'Мой профиль',scan:'Распознавание',matches:'Результат поиска',detail:'Карточка предмета',group:'Новая коллекция',item:'В коллекцию',filters:'Фильтры',categories:'Категории',talk:'Обсуждение'}
const listing=(item)=>({...byId(item.ref),...item,id:item.ref||item.id,item,img:item.photos?.length?photo(item.photos[0]):byId(item.ref)?.img})
const price=r=>r.item?.value!=null?amount(r.item.value,r.item.currency):range(r)
const line=r=>[r.place,r.year].filter(Boolean).join(' · ')||cats[r.cat]
const ext={target:'_blank',rel:'noreferrer'}
function Art({r}){
 const Icon=symbols[r.cat]||Shapes
 return <div className={'art art-'+(r.item?.photos?.length?'mine':r.id)}>{r.img?<img alt={r.title} loading="lazy" src={r.img}/>:r.shots?.length?<Shot file={r.shots[0]}/>:<Icon className="placeholder"/>}</div>
}
function Modal({title,onClose,children}){
 const el=useRef(null)
 useEffect(()=>{const node=el.current;node.showModal();const prev=document.body.style.overflow;document.body.style.overflow='hidden'
 return ()=>{node.close();document.body.style.overflow=prev}},[])
 return <dialog aria-label={title} ref={el} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===el.current)onClose()}}>
 <div className="modal"><div className="modalHead"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={onClose}><X/></button></div>
 <div className="inner">{children}</div></div></dialog>
}
function Filters({filter,rows,apply}){
 const places=[...new Set(rows.map(r=>r.place).filter(Boolean))].sort()
 const tags=[...new Set(rows.flatMap(r=>r.tags||[]))].sort()
 return <form className="stack" onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));apply({...noFilter,...v,price:!!v.price})}}>
 <label>Порядок<select defaultValue={filter.sort} name="sort"><option value="default">По умолчанию</option><option value="abc">По названию</option><option value="old">Сначала ранние выпуски</option><option value="new">Сначала поздние выпуски</option></select></label>
 <label>Страна или регион<select defaultValue={filter.place} name="place"><option value="">Все страны</option>{places.map(v=><option key={v}>{v}</option>)}</select></label>
 {!!tags.length&&<label>Тег<select defaultValue={filter.tag} name="tag"><option value="">Все теги</option>{tags.map(v=><option key={v}>{v}</option>)}</select></label>}
 <label className="check"><input name="price" type="checkbox" defaultChecked={filter.price}/>Только с результатами торгов</label>
 <div className="row"><button type="button" className="btn" onClick={()=>apply(noFilter)}>Сбросить</button><button className="btn primary wide">Применить</button></div></form>
}
function Details({r,favorite,fav,edit,discuss,notify}){
 const [index,pick]=useState(0)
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
 {pics.length>0&&<div className="gallery">{typeof pics[index]==='string'?<img src={pics[index]} alt={r.title}/>:<Shot file={pics[index]}/>}
 {pics.length>1&&<div className="dots">{pics.map((p,i)=><button key={i} onClick={()=>pick(i)} className={index===i?'on':''} aria-label={'Кадр '+(i+1)}>{i+1}</button>)}</div>}</div>}
 <div className="row between"><div><small>{line(r)} · {cats[r.cat]}</small><h2>{r.title}</h2></div>
 {ref&&<button className={'icon '+(fav?'active':'')} onClick={()=>favorite(ref.id)} aria-label="Закладка"><Bookmark fill={fav?'currentColor':'none'}/></button>}</div>
 {r.note&&<strong>{r.note}</strong>}
 <div className="row wrap"><button className="btn primary grow" onClick={()=>edit(r)}>{r.item?<><Pencil/>Изменить</>:<><FolderPlus/>В коллекцию</>}</button>
 <button className="btn grow" onClick={()=>document.getElementById('discussion')?.scrollIntoView({behavior:'smooth'})}><MessageCircle/>Обсудить</button>
 {ref&&<button className="icon" onClick={share} aria-label="Поделиться описанием"><Share2/></button>}</div>
 {r.item&&<div className="box stack"><strong>Мой экземпляр</strong>{r.tags?.length>0&&<small>{r.tags.map(v=>'#'+v).join(' ')}</small>}<p>{r.memo||'Без заметок'}</p>
 {r.value!=null&&<b>Моя оценка · {amount(r.value,r.currency)}</b>}
 {r.history.length>0&&<details><summary>История моих оценок</summary>{[...r.history].reverse().map(([d,v,c])=><p key={d}>{new Date(d).toLocaleDateString('ru')} · {amount(v,c)}</p>)}</details>}</div>}
 {r.story&&<p>{r.story}</p>}
 {ref?.src&&<div className="stack"><a {...ext} href={ref.src}><BookOpen/> {ref.credit?'Фото и описание':'Подробнее об аналоге'}</a>
 {ref.credit&&<small>{ref.credit} · WebP {ref.credit.includes('CC BY')&&<a {...ext} href={'https://creativecommons.org/licenses/'+(ref.credit.includes('SA')?'by-sa':'by')+'/4.0/'}>Лицензия</a>}</small>}</div>}
 <div className="box stack"><h3>Результаты торгов</h3>
 {r.sales?.length?<><h2>{range(r)}</h2>{r.sales.map(([date,val,cur,label,url],i)=><a key={url+i} className="sale" href={url} {...ext}><span>{label}<small>{new Date(date+'T00:00:00').toLocaleDateString('ru')}</small></span><b>{amount(val,cur)}</b></a>)}<small>Продажи конкретных экземпляров. Сверьте разновидность, сохранность и учёт комиссии. Подлинность по снимку не установлена.</small></>:<p>Проверенных продаж пока нет.</p>}</div>
 <small>{hints[r.cat]}</small>
 <div id="discussion">{discuss}</div></div>
}
function Matches({data,show,save,again}){
 const [term,change]=useState('')
 const found=norm(term)?catalog.filter(r=>search(r,term)).map(r=>({r})):data.results
 return <div className="stack"><div className="thumbs">{data.shots.map((f,i)=><div key={i} className="thumb chosen"><Shot file={f}/></div>)}</div>
 <h3>{term?'Поиск вручную':found.length?'Похожие предметы':'Уверенного совпадения нет'}</h3>
 <small>{found.length?'Сверьте детали с образцом. Сходство с фото не подтверждает подлинность.':'В стартовом каталоге '+catalog.length+' записи. Уточните надпись или сохраните находку для дальнейшего изучения.'}</small>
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
 const [device]=useState(deviceStore)
 const revision=useRef(0),timer=useRef(),query=useRef(),picker=useRef(),lock=useRef(false)
 const manager=(name,props={})=>open({name,...props})
 const close=()=>{if(!lock.current)open(m=>m?.prev||null)}
 function notify(msg){clearTimeout(timer.current);toast(msg);timer.current=setTimeout(()=>toast(''),4000)}
 function switchTheme(n){paint(n);document.documentElement.dataset.theme=themes[n];try{localStorage.setItem('cole-theme',String(n))}catch{}}
 useEffect(()=>{
  try{switchTheme(Number(localStorage.getItem('cole-theme'))||0);layout(Number(localStorage.getItem('cole-layout'))||0)}catch{}
  const params=new URLSearchParams(location.search)
  const id=params.get('object'),scanMode=params.get('scan')
  if(scanMode==='video'||scanMode==='photo'){
   const cat=Number(params.get('cat'))
   manager('scan',{mode:'live',launch:{movie:scanMode==='video',cat:Number.isInteger(cat)&&cat>=0&&cat<cats.length?cat:0}})
   window.history.replaceState(window.history.state,'',location.pathname)
  }
  if(byId(id))manager('detail',{r:byId(id)})
  async function boot(){
   try{
    if(onPages){
     const entries=await device.read()
     load(entries||blank)
     return
    }
    const user=await api()
    local(user.guest);revision.current=user.rev||0
    load(user.guest?JSON.parse(localStorage.getItem('cole-guest')||'null')||blank:user.book||blank)
   }catch(e){
    if(onPages){notify(e.message);return}
    try{load(JSON.parse(localStorage.getItem('cole-guest')||'null')||blank)}catch{}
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
  if(!ready)throw Error('Аккаунт ещё загружается')
  if(!guest&&!revision.current)revision.current=(await api({op:'save',book,rev:0})).rev
 }
 async function save(next,callback,msg='Сохранено'){
  if(!ready||lock.current)return notify('Подождите завершения загрузки')
  wait(true);lock.current=true
  try{
   if(onPages)await device.save(next)
   else if(guest)localStorage.setItem('cole-guest',JSON.stringify(next))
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
 function reset(){type('');select(0);sort(noFilter)}
 function go(n,g=''){setPage(n);reset();folder(g);open(null);expand(false);window.scrollTo(0,0)}
 function scan(mode='live',files){manager('scan',{mode,files})}
 const edit=r=>manager('item',{r,prev:modal})
 const show=r=>manager('detail',{r,prev:modal})
 const talk=r=>{const x=byId(r.id);if(x)show(x);else manager('talk',{r})}
 const filtered=JSON.stringify(filter)!==JSON.stringify(noFilter)
 const currentGroup=book.groups.find(g=>g.id===group)
 const starred=page===1&&group==='fav'
 const all=page===0?catalog:starred?catalog.filter(r=>book.fav.includes(r.id)):book.items.filter(i=>!group||i.group===group).map(listing)
 const enrich=r=>market[r.id]?{...r,sales:market[r.id]}:r
 const year=r=>Number(r.year?.match(/\d+/)?.[0]||0)*(r.year?.includes('до н.')?-1:1)
 const rows=all.map(enrich).filter(r=>(!cat||r.cat===cat)&&search(r,q)&&(!filter.price||r.sales?.length)&&(!filter.place||r.place===filter.place)&&(!filter.tag||r.tags?.includes(filter.tag)))
 if(filter.sort==='abc')rows.sort((a,b)=>a.title.localeCompare(b.title,'ru'))
 if(filter.sort==='new'||filter.sort==='old')rows.sort((a,b)=>(year(a)-year(b))*(filter.sort==='new'?-1:1))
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
 const common={guest,book,save,notify}, board={ensure,guest:!ready||guest,open:talk,notify}
 const r=modal?.r,m=modal?.name
 const iconBtn=(label,cb,glyph,cls='')=><button title={label} aria-label={label} onClick={cb} className={'icon '+cls}>{glyph}</button>
 function chip(n){const Icon=symbols[n];return <button key={n} aria-pressed={n===cat} className={'chip '+(n===cat?'chosen':'')} onClick={()=>{select(n);if(m==='categories')close()}}>{!!n&&<Icon/>}{cats[n]}</button>}
 const categories=[0,1,2,3,4,6,7,5,8,9,10,11]
 const profile=()=>manager('profile')
 const clear=()=>{reset();expand(false)}
 return <>
 <header><div className="wrapPage top">
 <button className="brand" onClick={()=>go(0)}><img src={asset('favicon.svg')} alt=""/>Collecteka</button>
 <nav>{pages.map((p,i)=><button key={p} aria-current={i===page?'page':undefined} onClick={()=>go(i)}>{p}</button>)}</nav>
 <div className="tools">
 <div className={'search '+(mobile?'expanded':'')}><Search/><input type="text" ref={query} placeholder={page===2?'Найти тему':'Найти предмет'} aria-label="Поиск" value={q} onChange={e=>type(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')clear();if(e.key==='Enter')e.currentTarget.blur()}}/>
 {q||mobile?iconBtn('Очистить',clear,<X/>):<kbd>/</kbd>}</div>
 {iconBtn('Поиск',()=>{expand(true);requestAnimationFrame(()=>query.current?.focus())},<Search/>,'mob')}
 {iconBtn('Настройки',()=>manager('settings'),<Cog/>)}
 {iconBtn('Мой профиль',profile,book.profile.name?book.profile.name[0].toUpperCase():<UserRound/>,'avatar')}
 </div></div></header>
 <main className="wrapPage">
 {!page&&!q&&<section className={'hero '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();hover(true)}} onDragLeave={()=>hover(false)} onDrop={e=>{e.preventDefault();hover(false);if(e.dataTransfer.files.length)scan('upload',[...e.dataTransfer.files])}}>
 <h1>{drag?'Отпустите файлы':'Что у вас в руках?'}</h1>
 <p>Узнайте историю и стоимость предмета<br className="smallbreak"/> по фото или видео</p>
 <div className="row heroActions"><button className="btn primary" onClick={()=>scan()}><ScanLine/>Сканировать</button>
 <button className="btn light" onClick={()=>picker.current.click()}><Upload/>Загрузить</button></div>
 </section>}
 <input ref={picker} type="file" accept="image/*,video/*" multiple hidden onChange={e=>{if(e.target.files?.length)scan('upload',[...e.target.files]);e.target.value=''}}/>
 <section className="titlebar"><h2>{q?'Поиск':pages[page]}</h2>
 <div className="row">{page===1&&<>{iconBtn('Добавить по фото',()=>scan(),<ScanLine/>,'desktop')}<button className="btn primary" onClick={()=>edit({})}><Plus/>Предмет</button></>}
 {page!==2&&<><button className={'btn flat '+(filtered?'active':'')} aria-label="Фильтры" onClick={()=>manager('filters')}><SlidersHorizontal/><span>Фильтры</span></button>
 <div className="seg view">{[LayoutGrid,List].map((Icon,i)=><button key={i} className={view===i?'on':''} aria-label={i?'Список':'Сетка'} aria-pressed={view===i} onClick={()=>{layout(i);localStorage.setItem('cole-layout',i)}}><Icon/></button>)}</div></>}</div></section>
 {page===1&&<><div className="scroller"><button className={'chip '+(!group?'chosen':'')} onClick={()=>go(1)}>Все · {book.items.length}</button>
 <button className={'chip '+(starred?'chosen':'')} onClick={()=>go(1,'fav')}><Bookmark/>Закладки · {book.fav.length}</button>
 {book.groups.map(g=><button className={'chip '+(group===g.id?'chosen':'')} key={g.id} onClick={()=>go(1,g.id)}><FolderOpen/>{g.name}</button>)}
 <button className="chip" onClick={()=>manager('group')}><FolderPlus/>Новая коллекция</button></div>
 {!starred&&<div className="row wrap summary">{currentGroup&&<button className="link" onClick={()=>manager('group',{existing:currentGroup})}><Pencil/>Изменить коллекцию</button>}
 {Object.keys(total).length>0&&<b>Моя оценка · {Object.entries(total).map(([c,v])=>amount(v,c)).join(' + ')}</b>}
 {!!all.length&&<button className="link" onClick={refresh}><RefreshCw/>Обновить цены</button>}
 {book.snapshots?.length>0&&<button className="link" onClick={()=>manager('history')}><Clock3/>История</button>}</div>}</>}
 {page===2?<div className="discussionPage"><Discussion {...board} q={q}/></div>:<>
 {(!page||all.length>0)&&<div className="scroller categories">{categories.slice(0,8).map(chip)}{![0,1,2,3,4,5,6,7].includes(cat)&&chip(cat)}<button className="chip" onClick={()=>manager('categories')}>Ещё<ChevronDown/></button></div>}
 {(filtered||q)&&<div className="summary row between"><small>Найдено · {rows.length}</small><button className="link" onClick={clear}><X/>Сбросить</button></div>}
 <div className={'grid '+(view?'list':'')}>{rows.map(a=><article className="tile" key={a.item?.id||a.id}>
 <button className="card" onClick={()=>show(a)}><Art r={a}/><div className="text"><strong>{a.title}</strong><small>{line(a)}</small>
 {a.tags?.length>0&&<small>{a.tags.map(v=>'#'+v).join(' ')}</small>}
 {price(a)&&<div className="value"><b>{price(a)}</b><span>{a.item?.value!=null?'Моя оценка':a.sales.length===1?'Продажа':'Торги'}</span></div>}</div></button>
 {a.item?iconBtn('Изменить экземпляр',()=>edit(a),<Pencil/>,'pin'):iconBtn(book.fav.includes(a.id)?'Убрать из закладок':'В закладки',()=>favorite(a.id),<Bookmark fill={book.fav.includes(a.id)?'currentColor':'none'}/>,book.fav.includes(a.id)?'pin active':'pin')}
 </article>)}</div>
 {!rows.length&&<div className="empty panel">{all.length?<><Search/><h3>Совпадений нет</h3><p>Попробуйте указать только год или часть названия.</p><button className="btn" onClick={clear}>Сбросить поиск</button></>:starred?<><Bookmark/><h3>Здесь будут ваши закладки</h3><button className="btn" onClick={()=>go(0)}>Открыть каталог</button></>:<><FolderOpen/><h3>Добавьте первый предмет</h3><p>Сфотографируйте находку или добавьте её вручную.</p><div className="row wrap"><button className="btn primary" onClick={()=>scan()}><Camera/>Снять</button><button className="btn" onClick={()=>edit({})}><Plus/>Вручную</button></div></>}</div>}
 </>}
 </main>
 <div className="bottom">{[LibraryBig,FolderOpen,ScanLine,MessagesSquare,UserRound].map((Icon,i)=><button key={i} aria-label={['Каталог','Коллекции','Сканировать','Обсуждения','Профиль'][i]} className={(i===2?'scanNav':i===[0,1,3][page]?'active':'')} onClick={()=>i===2?scan():i===4?profile():go(i===3?2:i)}><Icon/>{['Каталог','Коллекции','','Обсуждения','Профиль'][i]}</button>)}</div>
 {modal&&<Modal key={m} title={m==='item'&&r.item?'Мой экземпляр':m==='group'&&modal.existing?'Моя коллекция':m==='history'?'История цен':titles[m]} onClose={close}>
 {m==='settings'&&<Settings {...{theme,switchTheme,book,profile}}/>}
 {m==='profile'&&<Profile {...common}/>}
 {m==='scan'&&<Scanner launch={modal.launch} mode={modal.mode} initial={modal.files} notify={notify} onResult={data=>manager('matches',{data})}/>}
 {m==='matches'&&<Matches data={modal.data} show={show} save={edit} again={()=>scan()}/>}
 {m==='categories'&&<div className="row wrap">{categories.map(chip)}</div>}
 {m==='filters'&&<Filters rows={all} filter={filter} apply={v=>{sort(v);close()}}/>}
 {m==='group'&&<GroupForm {...common} existing={modal.existing} after={g=>go(1,g)}/>}
 {m==='item'&&<ItemForm {...common} group={currentGroup?.id} r={r} after={g=>go(1,g)} remove={old=>save({...book,items:book.items.filter(i=>i.id!==old.id)},()=>go(1,old.group),'Экземпляр удалён')}/>}
 {m==='detail'&&<Details {...{r,favorite,notify,edit}} fav={book.fav.includes(r.id)} discuss={<Discussion {...board} record={byId(r.id)||{id:r.id,title:cats[r.cat],cat:r.cat}}/>}/>}
 {m==='talk'&&<><h2>{r.title}</h2><Discussion {...board} record={r}/></>}
 {m==='history'&&<div className="stack"><small>Ориентиры по продажам из каталога на момент обновления. Личные оценки хранятся в карточках.</small>{[...book.snapshots].reverse().map(h=><div key={h.ts} className="box stack"><b>{new Date(h.ts).toLocaleString('ru')}</b>{h.values.map(v=>{const item=book.items.find(i=>i.id===v.id);return item&&(!group||item.group===group)?<div className="row between" key={v.id}>{item.title}<b>{v.value}</b></div>:null})}</div>)}</div>}
 {notice&&<div role="status" className="toast">{notice}</div>}
 {busy&&<div className="busy"/>}
 </Modal>}
 {!modal&&notice&&<div role="status" className="toast">{notice}</div>}
 </>
}
