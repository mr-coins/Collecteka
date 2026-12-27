import React,{useState} from 'react'
import {facets} from './editions.js'
import {years,era,century,freshFilters} from './discover.js'
export function Filters({filter,rows,cat,apply,feed}){
 const [v,set]=useState(filter)
 const update=(field,val)=>set(old=>({...old,[field]:val}))
 const field=(name,label,options,all='Все')=>options.length?<label key={name}>{label}<select value={v[name]} onChange={e=>update(name,e.target.value)}><option value="">{all}</option>{options.map(a=><option key={a} value={a}>{name==='century'?era(a):a}</option>)}</select></label>:null
 const values=key=>[...new Set(rows.map(r=>r[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'))
 const centuries=[...new Set(rows.flatMap(r=>years(r).map(century)).filter(Boolean))].sort((a,b)=>b-a)
 const [first,second]=facets[cat]||[]
 const tags=[...new Set(rows.flatMap(r=>r.tags||[]))]
 return <form className="stack" onSubmit={e=>{e.preventDefault();if(v.start&&v.end&&+v.start>+v.end)return;apply(v)}}>
 {feed==='all'&&<label>Порядок<select value={v.sort} onChange={e=>update('sort',e.target.value)}><option value="default">Подборка</option><option value="abc">По названию</option><option value="old">Сначала ранние выпуски</option><option value="new">Сначала поздние выпуски</option></select></label>}
 {first&&field('brand',first,values('brand'))}{second&&field('kind',second,values('kind'))}
 {cat!==1&&field('material','Материал',values('mat'))}
 {field('place','Страна или культура',values('place'))}
 {field('century','Век',centuries)}
 <div className="fields">{['start','end'].map((k,i)=><label key={k}>{i?'По год':'С года'}<input type="number" placeholder={i?'2026':'1800'} min="-20000" max={new Date().getFullYear()} value={v[k]} onChange={e=>update(k,e.target.value)}/></label>)}</div>
 {v.start&&v.end&&+v.start>+v.end?<small role="alert">Конец периода раньше начала</small>:<small>Годы до нашей эры вводите со знаком минус. Даты серий указаны по первому выпуску.</small>}
 {field('tag','Тег',tags)}
 {feed!=='cost'&&<label className="check"><input type="checkbox" checked={v.price} onChange={e=>update('price',e.target.checked)}/>С результатами торгов</label>}
 <label className="check"><input type="checkbox" checked={v.images} onChange={e=>update('images',e.target.checked)}/>С фотографиями</label>
 <div className="row"><button type="button" className="btn" onClick={()=>apply(freshFilters)}>Сбросить</button><button className="btn primary wide">Применить</button></div></form>
}
