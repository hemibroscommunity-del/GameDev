import {flowKey,extended,paint,bindSkin,attach} from './look.mjs'
// Pure single-look lease for the host. A lease never spans renderer generations.
// The host's real receipt stays on the main thread, never copied into a message.
import {select,plan} from './adapter.mjs'
export function owner({enabled=false,index,key,accepted,current,retire,send}){
 let job=null,resident=null,closed=false
 const valid=()=>!closed&&select(index,enabled,key,accepted,current())===key
 function cancelPending(){
  const old=job;job=null
  if(old)send({id:old.id,cancel:true})
 }
 function clear(){
  cancelPending()
  if(resident!==null){const k=resident;resident=null;retire(k)}
 }
 return {
  cancelPending,
  request(msg,retain=false){
   if(!valid()){clear();return false}
   const p=plan(index,key,msg.heading,msg.page.attack)
   if(msg.page.kit!==p.kit||msg.page.page.sha!==p.result||msg.page.page.carrier!==key){clear();return false}
   if(retain&&(!p.flow||resident===null))return false
   if((!retain&&resident===msg.heading)||job?.id===msg.id)return true
   if(retain)cancelPending()
   else clear()
   job={id:msg.id,p};send(msg);return true
  },
  complete(reply,upload){
   const hit=job?.id===reply.id, p=job?.p
   if(hit)job=null
   if(!valid()){clear();reply.bitmap?.close();return false}
   if(hit&&p.flow){
    if(reply.bitmap||reply.cancel||reply.error||reply.heading!==p.k||reply.key!==key||
       reply.rawSHA!==p.result||!(reply.rows instanceof Uint8Array)||reply.rows.byteLength!==p.h.decoded||!bindSkin(reply,p)){
      reply.bitmap?.close();return false
    }
    upload(reply.rows,p);resident=p.k;return true
   }
   if(!hit||reply.cancel||reply.error||!reply.bitmap||reply.heading!==p.k||reply.key!==key||reply.rawSHA!==p.result||
      reply.bitmap.width!==p.h.size[0]||reply.bitmap.height!==p.h.size[1]){reply.bitmap?.close();return false}
   // upload takes ownership on success; use existing Pixi I/D on eviction.
   try{upload(reply.bitmap,p);resident=p.k;return true}
   catch(e){reply.bitmap.close();throw e}
  },
  cancel(){clear()},invalidate(){closed=true;clear()}
 }
}
