import {showStarter} from './starter.mjs'
import {figureOwner} from './figure.mjs'
import {twoButtonsLive} from '../../game/latch.js'
import {BufferImageSource,Texture,Rectangle,Graphics} from 'pixi.js'
import {cycleMs as jogCycleMs,resolveDirection} from '../playerSprites.js'
import {localShadowView} from '../lightfx/shadows.js'
import {manualFreeSwing,manualOn,tapLockOn} from '../../game/manualCombat.js'
import {staffGatherNow,STAFF_FEEL} from '../../game/staffFeel.js'
import {staff} from './pine/staff.mjs'
import {pineBowFactory} from './pineBow152.mjs'

function pineResource(){
  const buffer=new Uint8Array(130*166*4),masks=[]
  const source=new BufferImageSource({resource:buffer,width:130,height:166,alphaMode:'premultiplied-alpha',label:'Pine143',autoGenerateMipmaps:false})
  const texture=new Texture({source,frame:new Rectangle(0,0,1,1),orig:new Rectangle(0,0,1,1),dynamic:true})
  return {texture,buffer,mask:i=>masks[i]??=new Graphics(),destroy(){
    for(const mask of masks)mask.destroy()
    localShadowView(texture,true)
    texture.destroy(true)
  }}
}
import {flowKey,extended,paint,bindSkin,attach} from './look.mjs'
import {phase} from './rolling.mjs'
import {register,stage} from './flow.mjs'
import {compass,flow} from './adapter.mjs'
import {actions} from '../../data/bronze/compassData.mjs'
import {direction} from '../combatPose.js'
import {idle,swing,selectAction,slot} from './compass.mjs'
import {held} from './east.mjs'
import { subscribe } from './feed.mjs';
import { receipts } from './receipt.mjs';
import {plainSource,plainOwner,plainLook} from './plain.mjs'
import { motion } from './motion.mjs';
import { index, localFile, descriptor, plan } from './adapter.mjs';
import { owner } from './owner.mjs';

// Private source seam only. No release host registered. An enabled host must supply the
// current render context and a synchronous uploader returning {texture,destroy()}.
// A frame only borrows a resident texture. It never starts network or decode work.
export function createPort({enabled=false, context, look, upload, staged=false, report=()=>{}}={}) {
  if (enabled!==true) return null;
  const plain=plainSource && plainOwner(plainSource,upload)
  const figure=plain && figureOwner(upload,report,()=>manualFreeSwing()?3:!manualOn()&&!tapLockOn()&&!twoButtonsLive()?4:null,(s,d,t)=>pine.drawnX(s,d,t))
  let observedSwing, page, stride, previous, ticket, worker, serial=0, stopped=false;
  let eastFailed=false;
  const failed=new Set(),retry=new Set(),used=new Set();
  let manifest, socket, warming, blocked=false;
  let choose, stagedKey, abortWarm, recoverySocket;
  function warm() {
    if (!staged || stopped) return Promise.resolve(false);
    if(plain && look()===plainLook)plain.prepare()
    if (warming) return warming;
    warming=new Promise(resolve=>{
      const deadline=setTimeout(fail,20000);
      abortWarm=fail;
      function fail(){
        if(abortWarm!==fail)return;
        abortWarm=null;
        choose=null;
        clearTimeout(deadline);
        blocked=true;
        invalidate();
        resolve(false);
      }
      choose=()=>{
        choose=null;
        const key=room.choice();
        if (key!=='goggles' || stopped) return fail();
        try {
          const w=worker=new Worker(new URL('./warm.mjs',import.meta.url),{type:'module'});
          w.onerror=w.onmessageerror=fail;
          w.onmessage=({data})=>{
            if(abortWarm!==fail || worker!==w){data?.bitmap?.close?.();return}
            if (!data?.manifest || key!==data.key || room.choice()!==key ||
                data.bytes!==(compass&&flowKey(key)?0:data.manifest.headings.reduce((n,_,k)=>n+plan(data.manifest,key,k).bytes,0))) return fail();
            clearTimeout(deadline);
            abortWarm=null;
            w.onerror=w.onmessageerror=()=>{if(worker===w)invalidate()};
            manifest=data.manifest;
            stagedKey=key;
            w.onmessage=receive;
            report('staged',data.bytes);
            resolve(true);
          };
          w.postMessage({key});
        } catch { fail(); }
      };
      if (socket) choose();
    });
    return warming;
  }
  function clearPage() {
    const old=page;
    page=null;
    if (old) try { old.resource.destroy(); } finally { old.image.close?.(); }
  }
  // The same serialized worker and lease own one replacement. No predicted headings.
  let turn=null
  function cancelTurn(reason) {
    const q=turn
    if(!q)return
    turn=null
    clearTimeout(q.timer)
    if(!q.ready)q.owner.lease.cancelPending()
    report('turn',[Date.now(),reason,q.k])
  }
  function requestTurn(t,k) {
    if(turn?.k===k)return
    cancelTurn('superseded')
    if(t.heading===k||failed.has(k)||!valid(t))return
    const {proof,key}=t.admission
    const p=plan(manifest,key,k,'flow')
    const q=turn={owner:t,k,id:++serial}
    q.timer=setTimeout(()=>{
      if(turn===q){failed.add(k);cancelTurn('deadline')}
    },4500)
    const request={attack:'flow',kit:proof.kit,width:p.h.size[0],height:p.h.size[1],page:{sha:p.result,carrier:key}}
    if(!t.lease.request({id:q.id,heading:k,page:request},true)){
      failed.add(k);cancelTurn('rejected');return
    }
    report('turn',[Date.now(),'start',k,p.bytes,p.h.decoded])
  }
  function receiveTurn(q,data) {
    const t=q.owner
    if(q.ready||!valid(t)){data.bitmap?.close();cancelTurn('stale');return}
    clearTimeout(q.timer)
    const ok=t.lease.complete(data,(image,p)=>{
      const base=page.resource
      // The new page cannot take ownership until the ordinary selector presents a legal frame.
      q.ready={image,heading:p.k,flow:p.h,cells:p.h.cells,attack:true,resource:{
        texture:base.texture,
        present(n,selection){
          if(turn!==q||!valid(t)||!base.present(n,selection,q.ready))return false
          q.ready.resource=base
          page=q.ready
          t.heading=p.k
          turn=null
          report('turn',[Date.now(),'commit',p.k])
          return true
        }
      }}
    })
    if(!ok){failed.add(q.k);cancelTurn('failed');return}
    report('turn',[Date.now(),'decoded',q.k])
  }
  function retire() {
    showStarter(null)
    figure?.retire()
    plain?.retire(!stopped)
    bow.clear();pine.reset();
    cancelTurn('retire')
    observedSwing=null;
    const old=ticket;
    ticket=previous=stride=null;
    if (!old) return;
    old.aborter.abort();
    old.lease?.invalidate();
    old.finish(false);
  }
  const room=receipts(retire);
  const bow=pineBowFactory(BufferImageSource,Texture,Rectangle,localShadowView,jogCycleMs,resolveDirection,motion)(report)
  const pine=staff({inspect:S=>{
    const c=context()
    return !manifest||!worker||ticket||page||blocked||stopped||!compass||stagedKey!=='goggles'||c?.S!==S||!c.live||c.socket!==socket||S.rpg?.activeSlot!=='staff'?null:room.inspect(S,socket,manifest,look(),c.epoch,'staff')
  },resource:pineResource,report,open:async()=>{const a=await import('./pine/open.mjs');return a.open()},motion,staffGatherNow,STAFF_FEEL,manualFreeSwing,manualOn,tapLockOn,twoButtonsLive})
  function prepareStaff(S,display,now){
    if(figure&&S.rpg?.activeSlot==='staff'){
      const c=context(),name=room.figure(S,c.socket,look())
      if(name&&c.live){
        if(ticket)retire()
        plain.retire()
        figure.prepare(c,name,display,now,stride)
        return
      }
    }
    if(S.rpg?.activeSlot!=='ranged')bow.clear()
    if(S.rpg?.activeSlot==='staff'){if(ticket)retire();pine.prepare(S,display,now,stride)}
    else pine.reset()
  }
  const release=subscribe(enabled,{
    ...room,
    pine:(kind,...args)=>figure && room.choice()==='none'
      ?figure.event(kind,...args)
      :kind==='held'||kind==='launch'||kind==='shot'?bow.event(kind,...args):pine[kind](...args),
    message(S,ws,msg) {
      if(msg.type==='player_projectile'){if(ws===socket){figure?.echo(msg);pine.echo(msg)};return}
      const replaced=msg.type==='state_sync' && socket!==ws;
      const previousSocket=socket;
      if (msg.type==='state_sync') socket=ws;
      if (msg.type==='player_state' && msg.payload?.activeSlot) report('echo',msg.payload.activeSlot);
      room.message(S,ws,msg);
      if(plain&&msg.type==='player_state'&&ws===socket&&room.figure(S,ws,look())==='plain')plain.prepare()
      if (staged && msg.type==='state_sync') {
        if (replaced) recoverySocket=null;
        if (replaced && previousSocket && abortWarm) abortWarm();
        if (stagedKey && stagedKey!==room.choice()) invalidate();
        // A new transport may recover a spent preload. A healthy same-look
        // immutable worker survives, while room.message retires all page leases.
        if (replaced && warming && !choose && !worker && room.choice())
          recoverySocket=ws;
        choose?.();
      } else if (staged && msg.type==='player_state' && ws===socket &&
                 recoverySocket===ws && msg.payload?.activeSlot && room.choice() && ws.readyState===1) {
        // One background start after the new owner echo. No page until
        // inspect() matches this room, active slot, gear IDs, look and canvas.
        recoverySocket=null;
        warming=manifest=stagedKey=null;
        blocked=eastFailed=false;
        failed.clear();retry.clear();used.clear();
        void warm();
      }
    },
    sentSword(S,weapon,angle) {
      observedSwing=null;
      if(!flow||S._swordPress!=null||!S._aiming||S._aimSrc!=='stick'||!S.autoAttack||
         S._aimAngle!==angle||S._directedSwordAt===S.swingTimer||S.rpg.activeSlot!=='melee'||
         weapon?.gid!==S.rpg.weapon?.gid||weapon?.type!=='greatsword'||S._specialAttack||
         !Number.isFinite(angle)||!ticket||ticket.S!==S||!valid(ticket))return;
      const channel=S.channel;
      observedSwing={stamp:S.swingTimer,angle,player:S.player,id:S.myId,weapon:S.rpg.weapon,
        sameChannel:()=>channel===S.channel,zone:S.currentZone,receipt:ticket.admission};
    },
    stride(S, display, now, clock, cycle, back) { stride={S,display,now,clock,cycle,back}; }
  });
  if (!release) return null;
  function invalidate() {
    try { retire(); } finally { worker?.terminate(); worker=null; }
  }
  function destroy() {
    stopped=true; release(); recoverySocket=null; abortWarm?.();
    try { room.close(); } finally { invalidate(); }
  }
  function valid(t) {
    if (stopped || t!==ticket || !t?.admission) return null;
    const c=context();
    if (c?.canvas!==t.canvas || !c.canvas.isConnected || c.renderer!==t.renderer ||
        c.epoch!==t.epoch || c.S!==t.S || c.S.player!==t.body || c.socket!==t.socket ||
        c.display!==t.display || c.live!==true) return null;
    const r=room.inspect(c.S,c.socket,t.manifest,look(),c.epoch);
    return r && r.key===t.admission.key && r.refs.every((ref,i)=>ref===t.admission.refs[i])
      ? t.admission.proof : null;
  }
  function receive({data}) {
    const t=ticket;
    if(turn&&turn.owner===t&&turn.id===data.id){
      try { receiveTurn(turn,data) } catch { invalidate() }
      return
    }
    if (!t?.lease || t.id!==data.id) { data.bitmap?.close(); return; }
    try {
      const ok=t.lease.complete(data,(image,p)=>{
        const resource=upload(image,t.renderer,p.result,p.flow?p.h:undefined);
        if (!resource?.texture || typeof resource.destroy!=='function') {
          resource?.destroy?.();
          throw Error('incomplete upload');
        }
        page={resource,image,flow:p.flow?p.h:null,heading:p.k,attack:p.attack,cells:p.h.tight?.[p.key]||p.h.cells};
      });
      if (!ok && t.attack) { if(compass) failed.add(t.heading); else eastFailed=true; }
      if (!ok || !valid(t)) retire();
      else t.finish(true);
    } catch { invalidate(); }
  }
  function preload(heading,attack=false) {
    if (stopped || (staged && (!manifest || !worker || blocked))) return Promise.resolve(false);
    retire();
    const c=context();
    if ((!staged && c?.loading!==true) || !c.S?.player || !c.display || !c.renderer || !c.canvas?.isConnected ||
        !Number.isInteger(heading) || heading<0 || heading>=16) return Promise.resolve(false);
    return new Promise(resolve=>{
      const deadline=setTimeout(()=>{ if (ticket===t) { if(compass&&attack){failed.add(heading);if(attack==='flow'&&!used.has(heading)){used.add(heading);retry.add(heading)}retire()}else invalidate(); } },4500);
      const t=ticket={...c,attack,body:c.S.player,heading,id:++serial,aborter:new AbortController(),
        finish(ok){ clearTimeout(deadline);resolve(ok); }};
      (staged ? Promise.resolve(manifest) : localFile('/bank/delta/manifest.json',87841,t.aborter.signal).then(index)).then(manifest=>{
        if (ticket!==t) return;
        t.manifest=manifest;
        t.admission=room.inspect(t.S,t.socket,manifest,look(),t.epoch);
        if (!valid(t) || (!staged && context().loading!==true)) return retire();
        const {proof,key}=t.admission;
        if (staged && !worker) return retire();
        if (!worker) {
          worker=new Worker(new URL('./decode.mjs',import.meta.url),{type:'module'});
          worker.onmessage=receive;
          const current=worker;
          worker.onerror=worker.onmessageerror=()=>{if(worker===current) destroy();};
        }
        t.lease=owner({enabled,index:manifest,key,accepted:proof,current:()=>valid(t),
          retire:clearPage,send:msg=>worker.postMessage(msg)});
        if(attack){
          const p=plan(manifest,key,heading,attack)
          const page={attack,kit:proof.kit,width:p.h.size[0],height:p.h.size[1],page:{sha:p.result,carrier:key}}
          if (!t.lease.request({id:t.id,heading,page})) retire()
          return
        }
        const h=manifest.headings[heading];
        const page={...descriptor(manifest,key)[h.name],kit:proof.kit};
        if (!t.lease.request({id:t.id,heading,page})) retire();
      }).catch(()=>{ if (ticket===t) invalidate(); });
    });
  }
  function frame(display, now,world) {
    try {
      const t=ticket;
      if (!t || !page) return null;
      if (display!==t.display || !valid(t) || page.resource.texture.destroyed || page.resource.texture.source?.destroyed) {
        retire(); return null;
      }
      previous=motion(t.S, display, now, stride, previous);
      if (!previous || page.heading!==previous.heading) return null;
      if(page.attack){
        if(previous.index!==22)return null
        if(compass)return idle(page,t.S,world,now,()=>ticket===t&&valid(t))
        const p=t.S.player
        return {texture:page.resource.texture,cell:[...page.cells[0].slice(0,6),22],stamp:now,
          commit(){if(ticket===t&&valid(t))page.idle={player:p,owner:t.S.myId,x:world?.x,y:world?.y,weapon:t.S.rpg.weapon,now}}}
      }
      return {texture:page.resource.texture,cell:page.cells[previous.index],stamp:now};
    } catch { invalidate(); return null; }
  }
  function select(display,now,fx,world) {
    if(plain){
      const view=context()
      const id=look()
      if(import.meta.env.VITE_BRONZE_TRACE==='1')report('plain199',[room.choice(),id,room.unarmed(view?.S,socket,id)])
      const name=!stopped&&view?.live&&view.socket===socket&&room.figure(view.S,socket,id)
      if(name){
        if(ticket||page||turn)retire()
        if(page||turn)return null
        if(name==='plain'){
          figure.retire()
          const frame=plain.select(view,display,now,stride)
          return frame && {...frame,commit:()=>showStarter(frame.portraitPage)}
        }
        plain.retire()
        const frame=figure.select(view,name,display,now,stride)
        return frame && {...frame,commit:()=>showStarter(frame.portraitPage)}
      }
      showStarter(null)
      figure.retire()
      plain.retire(!stopped && id===plainLook && !view?.S.rpg?.weapon)
    }
    if (!manifest || !worker || blocked) return null;
    const c=context();
    if(c.live&&c.S.rpg?.activeSlot==='ranged'){
      if(ticket)retire()
      const admit=room.inspect(c.S,c.socket,manifest,look(),c.epoch,'ranged')
      if(admit?.key!=='goggles'||stagedKey!=='goggles'||c.display!==display||page||turn){bow.clear();return null}
      return bow.select(c,admit,now,fx,stride)
    }
    if(c.S.rpg?.activeSlot==='staff')return pine.select(c.S,display,now)
    const active=c.live && room.inspect(c.S,c.socket,manifest,look(),c.epoch);
    if (!active || active.key!==stagedKey) { if(ticket) retire(); report('stock','receipt'); return null; }
    if (plain && active.key==='goggles') fx?._prepareCut?.()
    if (ticket && !valid(ticket)) retire();
    if(extended(active.key)&&failed.has(ticket?.heading))return null
    if(flow&&flowKey(active.key)&&
       !failed.has(ticket?.heading)){
      const S=c.S
      const job=ticket
      let live=page
      const current=()=>job===ticket&&(page===live||turn?.ready===live)&&valid(job)&&!live.resource.texture.destroyed&&!live.resource.texture.source?.destroyed
      const inCombat=S.isSwinging||S._swordSwinging
      const age=now-S.swingTimer
      const pose=motion(S,display,now,stride,previous,inCombat)
      if(pose?.pose==='stand' && S._facingSrc==='aim' && S._aiming && S._aimSrc==='stick' &&
         Number.isFinite(S._aimAngle) && direction(S._aimAngle)===S._renderFacing)
        pose.heading=slot(S._aimAngle)
      if(job?.attack==='flow'&&page?.flow&&current()){
        const captured=S._swordSwinging?phase(S,display,now,stride,pose):null
        const k=S._swordSwinging?captured?.k:pose?.heading
        if(k==null||S._specialAttack||S._dying||S._zoneLoading||S._swingBcastPending){
          cancelTurn('ineligible')
        }else if(!failed.has(k)){
          requestTurn(job,k)
          if(k!==job.heading){
            previous=pose
            if(turn?.k!==k||!turn.ready)return null
            live=turn.ready
          }
        }else cancelTurn('unsupported')
      }
      if(inCombat){
        previous=pose
        if(!live?.flow||!current())return null
        if(!pose){live.idle=null;return null}
        return selectAction(S,fx,display,now,live,world,current,pose,stride,observedSwing,job.admission)
      }
      if(!pose){if(live)live.idle=null;previous=null;return null}
      const k=pose.heading
      if(failed.has(k)){
        if(extended(active.key))return null
        if(job?.heading!==k){const sample=stride;void preload(k,false);stride=sample;previous=pose}
        return null
      }
      if((job?.heading!==k&&turn?.ready!==live)||job?.attack!=='flow'){
        const sample=stride
        void preload(k,'flow').then(ok=>report('ready',ok))
        stride=sample
      }
      previous=pose
      if(!live?.flow||!current()||live.heading!==k)return null
      return stage(live,register(live,pose,S,display,now,world,current,idle))
    }
    if(flow&&active.key==='goggles'&&failed.has(ticket?.heading)){
      const pose=motion(c.S,display,now,stride,previous)
      if(!pose)return null
      const k=pose.heading
      if(ticket.heading!==k){
        const sample=stride;void preload(k,failed.has(k)?false:'flow')
        stride=sample;previous=pose;return null
      }
      const f=frame(display,now,world)
      if(f&&f.cell[6]===22&&retry.has(k)){
        const t=ticket
        return {...f,commit:()=>{if(t===ticket&&valid(t)&&retry.delete(k))failed.delete(k)}}
      }
      return f
    }
    if(ticket?.attack && page?.attack && (c.S.isSwinging||c.S._swordSwinging)){
      if(!fx||page.resource.texture.destroyed||page.resource.texture.source?.destroyed)return null
      if(compass){
        const t=ticket
        return swing(c.S,fx,display,now,page,world,()=>ticket===t&&valid(t))
      }
      return held(c.S,fx,display,now,page,world)
    }
    const pose=motion(c.S,display,now,stride,previous);
    if (!pose) {if(page)page.idle=null;previous=null;report('stock','pose');return null;}
    const attack=(import.meta.env.VITE_FIRST_LAND === '1' || import.meta.env.VITE_EAST_STATIONARY==='1')&&active.key==='goggles'&&
      (compass?!!actions[pose.heading]&&!failed.has(pose.heading):!eastFailed&&pose.heading===0)&&pose.index===22&&pose.pose==='stand'
    if (ticket?.heading!==pose.heading || ticket.attack!==attack) {
      const sample=stride; // retain clock across a cold turn and the idle-to-action prefetch
      void preload(pose.heading,attack).then(ok=>report('ready',ok));
      stride=sample;
      previous=pose;
    }
    if(compass)previous=pose;
    return frame(display,now,world);
  }
  return {prepareStaff,preload,frame,invalidate,destroy,warm,select,retire,socket:()=>socket};
}
