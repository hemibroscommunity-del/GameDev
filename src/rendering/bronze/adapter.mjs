import {layers} from '../../data/bronze/keys.mjs'
import {diagnostics} from '../../data/bronze/diagnostics.mjs'
import {readBytes} from './read.mjs'
import {flowKey,extended,paint,bindSkin,attach} from './look.mjs'
import { extra, solo, relocate } from './core146.mjs';
import {banks} from './flowData.mjs'
import {actions} from '../../data/bronze/compassData.mjs'
export const compass=(import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_EAST_STATIONARY==='1')&&(import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_BRONZE_COMPASS==='1')
export const flow=compass&&(import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_BRONZE_FLOW==='1')
import {east} from './eastData.mjs'
// BTD1 movement only. This module never starts a worker.
const pin='40bfea3177b057ca58bf7ca67aaeb5c5358813bc5e0af94342bf287da0640b85'
const requireOk=(x,m)=>{if(!x)throw Error(m)}
export const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
export async function index(bytes){
 requireOk(await digest(bytes)===pin,diagnostics.manifestPin)
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o}
 return freeze(JSON.parse(new TextDecoder().decode(bytes)))
}
const keys=['flat-top','none','goggles','split-hair',...Object.keys(extra)]
const ids=['flat88','none11','m2','split99',...Object.keys(extra).map(k=>'core146-'+k)]
export function plan(m,key,k,attack=false){
 if(attack==='flow'){
  const h=banks[k]
  requireOk(flow&&flowKey(key)&&Number.isInteger(k)&&h?.k===k&&actions[k].name===m.headings[k].name&&
   h.decoded+4*h.size[0]*h.size[1]<=1700000&&h.bytes<=1048576&&h.cells.length===43,'flow')
  const skin=extended(key)?m.skin?.entries[k]:null
  if(extended(key))requireOk(m.skin?.key===key&&m.look[key]&&skin?.source===h.sha&&skin.k===k&&skin.bytes+h.bytes<=1048576&&skin.length+h.decoded+172*201*4<=1700000,diagnostics.skinPin)
  return {kit:ids[keys.indexOf(key)],key,k,bytes:h.bytes+(skin?.bytes||0),result:h.result,h,attack:true,flow:true,skin}
 }
 if(attack&&compass){
   const h=actions[k]
   requireOk(key==='goggles'&&Number.isInteger(k)&&h&&h.k===k&&h.name===m.headings[k]?.name&&
     h.decoded===4*h.size[0]*h.size[1]&&h.decoded<=1700000&&h.bytes<=1048576&&
     h.cells.length===16&&h.stand[6]===22,'action')
   return {kit:'m2',key,k,bytes:h.bytes,result:h.result,h,attack:true}
 }
 if(attack){
   requireOk((import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_EAST_STATIONARY==='1')&&key==='goggles'&&k===0&&east.decoded<=1700000&&east.bytes<=1048576,'east')
   return {kit:'m2',key,k,bytes:east.bytes,result:east.result,h:east,attack:true}
 }
 requireOk(keys.includes(key)&&Number.isInteger(k)&&k>=0&&k<16,'identity/heading')
 const h=m.headings[k],steps=key==='flat-top'?[]:key==='none'?[layers.clear]:[layers.clear,key==='split-hair'||Object.hasOwn(extra,key)?key:layers.optics]
 const bytes=h.bytes+steps.reduce((n,s)=>n+h.patch[s][1],0)
 const result=steps.length?h.patch[steps.at(-1)][4]:h.flatRGBA
 requireOk(bytes<=1048576&&h.decoded<=1700000,'reservation')
 return {kit:ids[keys.indexOf(key)],key,k,bytes,result,h,steps}
}
// Only after the existing host has admitted its real receipt. This is NOT an authority.
export function select(m,enabled,requested,accepted,live){
 if(enabled!==true||!keys.includes(requested)||!accepted||accepted!==live||
    accepted.look!==m.look[requested]||accepted.kit!==ids[keys.indexOf(requested)]||
    !accepted.owner||!Number.isSafeInteger(accepted.epoch)||accepted.epoch<0)return null
 const i=accepted.self
 if(Object.hasOwn(extra,requested))return i&&solo(i)===requested?requested:null
 if(!i||i.hr!==(['flat-top','split-hair'].includes(requested)?requested:'none')||i.ew!==(requested==='goggles'?requested:'none')||
 !['hw','fh','es','st'].every(k=>i[k]==='none')||!['hc','htc','ewc','fhc','ec','sk'].every(k=>i[k]==='default')||
 ['sa','sb','pa','pb','ta','tf','tm','tb','tr','sp','pp','fp'].some(k=>i[k]))return null
 return requested
}
// Immutable carrier descriptors. page.sha intentionally identifies OUTPUT RGBA.
export function descriptor(m,key){
 return Object.fromEntries(m.headings.map((h,k)=>{
  const p=plan(m,key,k),[w,height]=h.size
  return [h.name,{width:w,height,yaw:h.name.length<=3?h.name.toUpperCase():h.name.replace(/east|west|north|south/g,x=>x[0].toUpperCase()),
   cells:h.tight[key]||h.cells,bindings:h.bindings,parts:{body:[p.bytes,h.decoded]},
   page:{file:h.file,w,h:height,sha:p.result,bytes:p.bytes,carrier:key}}]
 }))
}
async function inflate(input,size,limit=65536,capacity=size){
 requireOk(size>0&&size<=limit,diagnostics.inflateBound)
 const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
 const out=new Uint8Array(capacity).subarray(0,size);let offset=0
 try{for(;;){const {value,done}=await reader.read();if(done)break
  requireOk(offset+value.length<=size,'overflow');out.set(value,offset);offset+=value.length}
  requireOk(offset===size,'length');return out
 }finally{await reader.cancel().catch(()=>{})}
}
function apply(dst,bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 requireOk(d.getUint32(0)===0x42544431,'BTD1')
 let p=8,last=0
 for(let n=d.getUint32(4,true);n>0;n--){
  const start=d.getUint32(p,true)*4,len=d.getUint16(p+4,true)*4;p+=6
  requireOk(start>=last&&len>0&&start+len<=dst.length&&p+len<=bytes.length,'range')
  dst.set(bytes.subarray(p,p+len),start);p+=len;last=start+len
 }
 requireOk(p===bytes.length,'trailing')
}
export async function straight(encoded,[w,h],signal,capacity=w*h*4){
 signal.throwIfAborted()
 return inflate(encoded,w*h*4,1700000,capacity)
}
export async function localFile(url,size,signal){
 const buf=new Uint8Array(await readBytes(url+'?v=151',signal));requireOk(buf.length===size,'size');return buf
}
export async function bitmap(bytes,[w,h]){
 return createImageBitmap(new ImageData(new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.length),w,h),{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'})
}
export async function reconstruct(p,signal,{read=localFile,decode=straight}={}){
 const {h}=p
 async function fetchPinned(url,len,sha){
  signal.throwIfAborted()
  const buf=await read(url,len,signal)
  requireOk(buf.length===len&&await digest(buf)===sha,diagnostics.assetPin)
  signal.throwIfAborted();return buf
 }
 if(p.attack&&compass){
  const bytes=await fetchPinned('/bank/'+h.file,h.bytes,h.sha)
  signal.throwIfAborted()
  const raw=h.file.endsWith('.webp')?await decode(bytes,h.size,signal):await inflate(bytes,h.decoded,1700000)
  requireOk(await digest(raw)===h.result,diagnostics.actionOutput)
  if(p.skin){
   const v=p.skin,b=await fetchPinned('/bank/look154/'+p.key+'-'+p.k+'.z',v.bytes,v.sha)
   const delta=await inflate(b,v.length,200000)
   requireOk(await digest(delta)===v.raw,diagnostics.lookOutput)
   raw.cutBytes=delta
  }
  signal.throwIfAborted()
  return raw
 }
 if(p.attack){
  const bytes=await localFile('/bank/east123.z',east.bytes,signal)
  requireOk(await digest(bytes)===east.sha,diagnostics.eastPin)
  signal.throwIfAborted()
  const raw=await inflate(bytes,east.decoded,1700000)
  requireOk(await digest(raw)===east.result,diagnostics.eastOutput)
  signal.throwIfAborted()
  return raw
 }
 let data=await decode(await fetchPinned('/bank/'+h.file,h.bytes,h.sha),h.inputSize||h.size,signal,h.decoded)
 signal.throwIfAborted()
 requireOk(data instanceof Uint8Array&&data.length===(h.inputBytes||h.decoded)&&await digest(data)===h.flatRGBA,diagnostics.straightPixelPin)
 for(const name of p.steps){
  if(h.inputSize&&name===p.key)data=relocate(data,h)
  const [file,size,len,sha,out]=h.patch[name]
  const delta=await inflate(await fetchPinned('/bank/delta/'+file,size,sha),len)
  signal.throwIfAborted();apply(data,delta);requireOk(await digest(data)===out,diagnostics.replayPin)
 }
 signal.throwIfAborted();return data
}
// One serialized lane. A canceled decode must settle before a successor allocates.
export function lane(m,{send,read,decode,finish=bitmap}){
 let running=null,next=null,dead=false,last=0
 const cancel=id=>send({id,cancel:true})
 async function drain(){
  if(dead||running||!next)return
  const job=running=next;next=null
  const {id,heading,page}=job.msg,s=job.ctrl.signal
  let image
  try{
   const p=plan(m,page.page.carrier,heading,page.attack)
   requireOk(page.kit===p.kit&&page.page.sha===p.result&&page.width===p.h.size[0]&&page.height===p.h.size[1],diagnostics.ownerPin)
   const t=performance.now()
   const pixels=await reconstruct(p,s,{read,decode})
   const end=performance.now()
   if(p.flow){
    s.throwIfAborted()
    const skin=pixels.cutBytes
    send({id,rows:pixels,rawSHA:p.result,key:p.key,heading,bytes:p.bytes,skin,skinSHA:p.skin?.raw},skin?[pixels.buffer,skin.buffer]:[pixels.buffer])
    return
   }
   image=await finish(pixels,p.h.size)
   s.throwIfAborted()
   send({id,bitmap:image,ms:end-t,composeMs:performance.now()-end,rawSHA:p.result,key:p.key,heading,bytes:p.bytes},[image])
   image=null
  }catch(e){if(!dead)s.aborted?cancel(id):send({id,error:String(e)})}
  finally{image?.close();running=null;void drain()}
 }
 return {message(msg){
  if(dead)return
  if(msg.cancel){
   if(next?.msg.id===msg.id){next=null;cancel(msg.id)}
   if(running?.msg.id===msg.id)running.ctrl.abort()
   return
  }
  if(!Number.isSafeInteger(msg.id)||msg.id<=last){cancel(msg.id);return}
  last=msg.id
  if(next)cancel(next.msg.id)
  next={msg,ctrl:new AbortController()}
  running?.ctrl.abort();void drain()
 },dispose(){dead=true;next=null;running?.ctrl.abort()}}
}
