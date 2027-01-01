import {looks} from './lookIndex.mjs'
export const extended=k=>typeof k==='string'&&Object.hasOwn(looks,k)
export const flowKey=k=>k==='goggles'||extended(k)
export async function attach(m,key,read,digest){
 const {identity,n,sha}=looks[key]
 const bytes=await read('/bank/look154/'+key+'.json',n)
 if(bytes.length!==n||await digest(bytes)!==sha)throw Error('look manifest')
 const entries=JSON.parse(new TextDecoder().decode(bytes))
 if(entries.length!==16||m.look[key]&&m.look[key]!==identity)throw Error('look identity')
 return {...m,look:{...m.look,[key]:identity},skin:{key,entries}}
}
export function bindSkin(reply,p){
 if(!p.skin)return !reply.skin
 const q=p.skin
 if(reply.skinSHA!==q.raw||!(reply.skin instanceof Uint8Array)||reply.skin.length!==q.length)return false
 reply.rows.cut={q,bytes:reply.skin,key:p.key}
 return true
}
// Original Drive C rows stay immutable. Composite only the selected cell into the existing GPU staging pixels.
export function paint(h,rows,j,out,raw=false){
 const {q,bytes}=rows.cut
 const [off,n,l,t,w,height]=q.cells[j]
 const [,,W,H,u,v,id]=h.cells[j]
 if(q.source!==h.sha||j!==(j<27?id:id+27)||out.length!==172*201*4||w+4>172||height+4>201)throw Error('crop')
 const dx=Math.round(144-u)-l,dy=Math.round(197.7118-v)-t
 out.fill(0)
 function pixel(x,y,a,i){
  if(x<0||y<0||x>=w||y>=height)return
  const p=((y+2)*172+x+2)*4,alpha=a[i+3]
  for(let c=0;c<3;c++)out[p+c]=raw?a[i+c]:Math.round(a[i+c]*alpha/255)
  out[p+3]=alpha
 }
 let p=h.offsets[j]
 for(let y=0;y<H;y++){
  let runs=rows[p++]
  while(runs--){
   let x=rows[p++],len=rows[p++]
   if(x+len>W)throw Error('span')
   for(let a=0;a<len;a++,p+=4)pixel(x+dx+a,y+dy,rows,p)
  }
 }
 if(p!==(h.offsets[j+1]??rows.length))throw Error('span end')
 for(let i=off;i<off+n;i+=7){
  const z=bytes[i]+(bytes[i+1]<<8)+(bytes[i+2]<<16)
  pixel(z%288-l,Math.floor(z/288)-t,bytes,i+3)
 }
 return [2,2,w,height,144-l,197.7118-t,id]
}
