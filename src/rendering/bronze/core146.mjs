export const extra=Object.freeze({"beard":["fh","default/default/default/default/default/none/none/none/none/none/beard/none/none/tshirt/coppergreaves/copperplate/none",19609,"30cb26ea7a9e96cda4b8fd01af036def54cca9eb455add38749dddba5ac96370"],"slick-back-hair":["hr","default/default/default/default/default/none/none/none/none/slick-back-hair/none/none/none/tshirt/coppergreaves/copperplate/none",19806,"c498947bf5f34a107a0ee90667c02476de72df6b1883c80256657166f6f89d61"],"blonde-hair":["hr","default/default/default/default/default/none/none/none/none/blonde-hair/none/none/none/tshirt/coppergreaves/copperplate/none",9577,"5ba4d635942753e6a513d2e80419ab23c8760504ff5a4fe2fc82bc424a6c87e3"],"long":["hr","default/default/default/default/default/none/none/none/none/long/none/none/none/tshirt/coppergreaves/copperplate/none",19630,"8b8d7cd6c1b33761031a4ee85b122790ec9b41f197bc3cf434ea57762ac466c2"],"cat-ears":["hw","default/default/default/default/default/none/none/none/cat-ears/none/none/none/none/tshirt/coppergreaves/copperplate/none",20139,"438cde034350416623300bc93e83a1c327b79cba9ca181049ffd020c85b44044"],"crown":["hw","default/default/default/default/default/none/none/none/crown/none/none/none/none/tshirt/coppergreaves/copperplate/none",20418,"377dac2231a71408bdfa4987ec52999d89ba88499537bbf28265025128b1d952"],"halo":["hw","default/default/default/default/default/none/none/none/halo/none/none/none/none/tshirt/coppergreaves/copperplate/none",20904,"fd6ece6d992a04c72f2338e1c1408aeb56ea50d6db447f5767f563434ff9d3ef"],"happy":["es","default/default/default/default/default/none/happy/none/none/none/none/none/none/tshirt/coppergreaves/copperplate/none",10510,"3580e0d1a0b7727791f11b393674aea3605ba44f4aca7b5e1beb2e76ae4eb5ba"],"devil-horns":["hw","default/default/default/default/default/none/none/none/devil-horns/none/none/none/none/tshirt/coppergreaves/copperplate/none",20144,"dcbfe19783a3b4c1d4ce80b1e3792c2c689875b3d316d00a89853c872be2f9e3"],"evil-crown":["hw","default/default/default/default/default/none/none/none/evil-crown/none/none/none/none/tshirt/coppergreaves/copperplate/none",20354,"2116191ef023e19be3adf189fde7c1c8f186d4c8830ac011a58c8304951502e3"],"mickey-ears":["hw","default/default/default/default/default/none/none/none/mickey-ears/none/none/none/none/tshirt/coppergreaves/copperplate/none",19936,"40c8529c5ad20b1f2e1e5011e97c12abc1f995eee67b5ac0eb3106518f4ac1ed"]})
const slots=['hr','ew','hw','es','fh']
export function solo(i){
 const used=slots.filter(s=>i[s]!=='none')
 if(used.length!==1)return null
 const s=used[0],key=i[s]
 if(typeof key!=='string'||!Object.hasOwn(extra,key)||extra[key][0]!==s)return null
 if(i.st!=='none'||i.sc!=='none'||!['hc','htc','ewc','fhc','ec','sk','pt','sh','stc'].every(f=>i[f]==='default')||
    ['sa','sb','pa','pb','ta','tf','tm','tb','tr','sp','pp','fp'].some(f=>i[f]))return null
 return key
}
export async function selected(m,key,read){
 if(!Object.hasOwn(extra,key))return m
 const [,identity,n,sha]=extra[key]
 const data=await read('/bank/core146/'+key+'.json',n)
 const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')
 if(data.length!==n||hex!==sha)throw Error('selected manifest')
 const pages=JSON.parse(new TextDecoder().decode(data))
 if(pages.length!==16)throw Error('headings')
 const headings=m.headings.map((g,k)=>{
  const q=pages[k],size=[g.size[0],q.height??g.size[1]],decoded=4*size[0]*size[1]
  if(decoded<g.decoded||decoded>1630112)throw Error('capacity')
  return {...g,inputSize:g.size,inputBytes:g.decoded,size,decoded,moves:q.moves||[],
    patch:{...g.patch,[key]:q.patch},tight:{...g.tight,[key]:q.tight||g.tight.none}}
 })
 return {...m,look:{...m.look,[key]:identity},headings}
}
export function relocate(data,h){
 if(data.byteOffset||data.buffer.byteLength!==h.decoded)throw Error('backing')
 const out=new Uint8Array(data.buffer),stride=h.size[0]*4
 for(const [j,dy] of h.moves){
  const [x,y,w,height]=h.cells[j]
  if(dy<=0||y+height+dy>h.size[1])throw Error('move')
  for(let row=y+height-1;row>=y;row--){
   const p=row*stride+x*4
   out.copyWithin(p+dy*stride,p,p+4*w)
   out.fill(0,p,p+4*w)
  }
 }
 return out
}
