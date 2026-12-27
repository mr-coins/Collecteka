// 12x12 luminance differences. Use only comparison bits, not thumbnails.
export function fingerprint(rgba) {
 const l=Array(144).fill(0)
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  const b=(y*96+x)*4, a=rgba[b+3]/255
  l[(y>>3)*12+(x>>3)]+=(a*(rgba[b]*.299+rgba[b+1]*.587+rgba[b+2]*.114)+(1-a)*255)/64
 }
 let bits=''
 for(let y=1;y<11;y++)for(let x=1;x<11;x++){
  const i=y*12+x
  for(const j of [1,12,13,11])bits+=l[i]>l[i+j]?1:0
 }
 const mean=l.reduce((a,b)=>a+b,0)/144
 if(Math.sqrt(l.reduce((a,b)=>a+(mean-b)**2,0)/144)<7)return ''
 return bits.match(/.{4}/g).map(a=>parseInt(a,2).toString(16)).join('')
}
export function compare(a,b) {
 if(!a||!b||a.length!==b.length)return 0
 const pop=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4]
 let d=0
 for(let i=0;i<a.length;i++) d+=pop[parseInt(a[i],16)^parseInt(b[i],16)]
 return 1-d/(a.length*4)
}
