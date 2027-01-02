// v2.3.7534. A portrait follows the local renderer's confirmed starter,
// never a peer, the picker, or an empty inventory before the room replies.
const listeners=new Set()
let shown=false
const key=p=>p?.name||(p?'plain':'')
export const starterShown=()=>key(shown)
export function watchStarter(fn){
  listeners.add(fn)
  return ()=>listeners.delete(fn)
}
export function showStarter(value){
  const changed=key(value)!==key(shown)
  shown=value
  if(!changed)return
  for(const fn of listeners)fn()
}

// Paint the registered idle from the active page into the existing panel.
// Temporary CPU scratch never touches the gameplay upload or loads a second heading.
async function equippedSnapshot(canvas,size,bank,signal){
  if(!bank)return false
  const {width,height}=bank
  const raw=new Uint8ClampedArray(width*height*4)
  const [x,y,w,h]=bank.present(22,raw)
  for(let i=0;i<raw.length;i+=4){
    const a=raw[i+3]
    if(a&&a<255)for(let c=0;c<3;c++)raw[i+c]=Math.round(raw[i+c]*255/a)
  }
  const token=canvas.__pseq=(canvas.__pseq||0)+1
  const source=await createImageBitmap(new ImageData(raw,width,height))
  try{
    if(signal?.aborted||token!==canvas.__pseq||shown?.read?.()!==bank)return false
    const scale=.80*size/Math.max(w,h)
    canvas.width=canvas.height=size
    canvas.getContext('2d').drawImage(source,x,y,w,h,(size-w*scale)/2,.96*size-h*scale,w*scale,h*scale)
    canvas.__btPainted=true
    return true
  }finally{source.close()}
}
export function starterSnapshot(canvas,size,face=false,signal){
  if(shown?.read)return !face&&equippedSnapshot(canvas,size,shown.read(),signal)
  const {h,image,resource}=shown||{}
  if(!image?.width || resource.texture.destroyed || !resource.texture.source ||
     resource.texture.source.destroyed || (face && h.k!==4))return false
  const [x,y,w,height,ax,ay]=h.cells[22]
  const ctx=canvas.getContext('2d')
  if(!ctx)return false
  canvas.__pseq=(canvas.__pseq||0)+1
  canvas.width=canvas.height=size
  if(face){
    const {pivot,density}=h.portrait
    ctx.drawImage(image,x+ax-pivot[0]+96/density,y+ay-pivot[1],144/density,144/density,0,0,size,size)
  }else{
    const scale=.82*size/height
    ctx.drawImage(image,x,y,w,height,.4975*size-ax*scale,.157*size,w*scale,height*scale)
  }
  canvas.__btPainted=true
  return true
}
