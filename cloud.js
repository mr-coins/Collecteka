import {dev,channelKey} from './channel.js'
export const server=dev?'https://collecteka-dev-api.chaossliders.chatgpt.site':'https://collecteka-community.chaossliders.chatgpt.site'
const key=channelKey('collecteka-access-v2'),sync=channelKey('collecteka-account-v2')
function get(k){try{return localStorage.getItem(k)||''}catch{return ''}}
let token=get(key)
export const synced=()=>!!token&&get(sync)==='on'
export async function rpc(path='/api',data,access=token){
 let r
 try{
  r=await fetch(server+path,{method:data?'POST':'GET',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),
    headers:{...(data?{'Content-Type':'application/json','X-Collecteka':'1'}:{}),...(access?{Authorization:'Bearer '+access}:{})},
    body:data&&JSON.stringify(data)})
 }catch{throw Error('Нет связи с сообществом. Проверьте интернет и повторите попытку.')}
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Сервис временно недоступен')
 const x=await r.json()
 if(!r.ok){const e=Error(x.error||'Не удалось выполнить действие');e.status=r.status;throw e}
 return x
}
export const remoteBook=book=>({...book,items:book.items.map(({localPrints,...i})=>({...i,photos:[]}))})
export function localPhotos(book,previous){
 const images=new Map(previous?.items?.map(i=>[i.id,{photos:i.photos,...(i.localPrints?{localPrints:i.localPrints}:{})}])||[])
 return {...book,items:book.items.map(({localPrints,...i})=>({...i,...(images.get(i.id)||{photos:[]})}))}
}
let pending
export async function participant(){
 if(!token){
  pending??=rpc('/login',{mode:'new'},'').then(r=>{localStorage.setItem(key,r.token);token=r.token}).finally(()=>{pending=null})
  await pending
 }
 return token
}
export async function join(mode,data,book,deviceStore){
 const id=mode==='new'?await participant():(await rpc('/login',{mode,...data},'')).token
 const before=await rpc('/api',null,id)
 if(mode==='new'||!before.book){
  if(before.book?.items?.length||before.book?.groups?.length)throw Error('В этом профиле есть данные. Обновите страницу.')
  const initial=mode==='link'?{profile:{},items:[],groups:[],fav:[]}:remoteBook(book)
  await rpc('/api',{op:'save',book:initial,rev:before.rev},id)
  if(mode==='new'&&book.items.some(i=>i.photos?.length)){
   const remote=await rpc('/api',null,id)
   const local=deviceStore('private-'+remote.code);await local.read();await local.save(book)
  }
 }
 localStorage.setItem(key,id);localStorage.setItem(sync,'on')
 location.reload()
}
export async function logout(){
 try{await rpc('/logout',{})}catch(e){if(e.status!==401)throw e}
 localStorage.removeItem(key);localStorage.removeItem(sync);token='';location.reload()
}
