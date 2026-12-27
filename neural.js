// Shared CLIP preprocessing for the static index builder and the browser worker.
// Scores only order candidates. They are not probabilities of identity.
const size=224*224, mean=[.48145466,.4578275,.40821073],sigma=[.26862954,.26130258,.27577711]
export function tensor(rgba){
 if(rgba.length!==size*4)throw Error('Expected 224 × 224 RGBA')
 const x=new Float32Array(size*3)
 for(let i=0;i<size;i++)for(let k=0;k<3;k++)x[k*size+i]=(rgba[4*i+k]/255-mean[k])/sigma[k]
 return x
}
function unit(x){
 const n=Math.hypot(...x)
 if(x.length!==512||!Number.isFinite(n)||!n)throw Error('Invalid vector')
 return Float32Array.from(x,v=>v/n)
}
export async function encode(ort,session,rgba){
 const input=new ort.Tensor('float32',tensor(rgba),[1,3,224,224])
 const {image_embeds:out}=await session.run({pixel_values:input})
 return unit(out.data)
}
export function pack(x){
 const scale=127/Math.max(...x.map(Math.abs))
 const bytes=Int8Array.from(x,v=>Math.max(-127,Math.min(127,Math.round(v*scale))))
 return btoa(String.fromCharCode(...new Uint8Array(bytes.buffer)))
}
export function unpack(s){
 if(typeof s!=='string'||s.length!==684)throw Error('Invalid descriptor')
 return unit(new Int8Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer))
}
const cosine=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
export function interpret(views,labels,motifs,index={}){
 const ranked=rows=>rows.map(([cat,title,s])=>{
  const vector=unpack(s)
  return {cat,title,score:views.reduce((a,v)=>a+cosine(v,vector),0)/views.length}
 }).sort((a,b)=>b.score-a.score)
 const [best,next]=ranked(labels)
 const cat=best.cat&&best.score>=.265&&best.score-next.score>=.002?best.cat:0
 const mixed=best.score>=.31&&best.score-next.score<.005&&[best.cat,next.cat].sort().join()==='1,6'
 const hints=[]
 if(!mixed){
  for(const group of ({1:['era','pattern'],2:['money'],4:['watch'],6:['pattern'],8:['pattern'],10:['antique']}[cat]||[])){
   const [one,two]=ranked(motifs.filter(row=>row[0]===group))
   if(!two||one.score<.29)continue
   const gap=one.score-two.score
   if(group==='era'){
    if(one.title==='Античный тип'&&one.score>.40&&gap>.006)hints.push('Напоминает античную чеканку')
   }else if(gap>.02)hints.push(one.title)
  }
 }
 const near=[]
 let count=0
 for(const [id,s] of Object.entries(index)){
  try{
   const v=unpack(s)
   count++
   const score=Math.max(...views.map(x=>cosine(x,v)))
   if(score>=.79)near.push({id,score})
  }catch{/* A malformed reference cannot invalidate the classification. */}
 }
 near.sort((a,b)=>b.score-a.score)
 return {cat,ambiguous:mixed,title:mixed?'Монета или медаль':cat?best.title:'',features:hints.join(' · '),near:near.slice(0,16),count}
}
