import records from './catalog.json'

// Use Vite's deployment base for both the local app and project subdirectories.
export const onPages = import.meta.env.MODE === 'pages'
export const base = import.meta.env.BASE_URL
export const asset = path => base + path.replace(/^\/+/, '')
export default records.map(r => r.img ? {...r,img:asset(r.img)} : r)

// Public Pages has no application server. Keep everything, including the
// compressed photos, inside this origin. Reject stale writes from other tabs.
function openStore() {
 return new Promise((resolve,reject)=>{
  const r = indexedDB.open('collecteka-device-v1',1)
  r.onupgradeneeded = ()=>r.result.createObjectStore('collections')
  r.onsuccess = ()=>resolve(r.result)
  r.onerror = ()=>reject(r.error)
  r.onblocked = ()=>reject(Error('Закройте другие вкладки Collecteka и повторите попытку'))
 })
}
export function deviceStore() {
 let fallback=false, failed=false, current=0
 const key='collecteka-device-v1'
 async function transact(book) {
  const db=await openStore()
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('collections',book?'readwrite':'readonly')
    const store=tx.objectStore('collections')
    const get=store.get('personal')
    let entry,conflict=false
    get.onsuccess=()=>{
     entry=get.result||{rev:0,book:null}
     if(!book)return
     if(current!==entry.rev){conflict=true;tx.abort();return}
     entry={rev:current+1,book}
     store.put(entry,'personal')
    }
    tx.oncomplete=()=>{current=entry.rev;resolve(entry.book)}
    tx.onabort=()=>reject(conflict?Error('В другой вкладке есть изменения. Обновите страницу.'):tx.error)
   })
  }finally{db.close()}
 }
 return {
  async read(){
   try{return await transact()}
   catch{
    fallback=true
    try{return JSON.parse(localStorage.getItem(key)||'null')}
    catch{failed=true;throw Error('Браузер запретил хранение данных. Откройте приложение в обычном режиме.')}
   }
  },
  async save(book){
   if(failed)throw Error('В этом браузере сохранение отключено')
   if(fallback)localStorage.setItem(key,JSON.stringify(book))
   else await transact(book)
  }
 }
}
