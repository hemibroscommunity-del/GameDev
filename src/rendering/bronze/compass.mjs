import {twoButtonsLive} from '../../game/latch.js'
// Entry is a submitted registered pose on the same admitted owner.
import {stage,register} from './flow.mjs'
import {phase,pair} from './rolling.mjs'
// No clocks, locks, combat flags, appearance, gear or movement are written here.
import {actions,edges} from '../../data/bronze/compassData.mjs'
import {swordHeading,swordTurn,classicSwordDir,direction} from '../combatPose.js'
import {swordCutDir} from '../../game/swordFeel.js'
import {manualOn,tapLockOn} from '../../game/manualCombat.js'
import {motionReduced} from '../../game/contactPunch.js'
import {swingElapsed} from '../../game/impactFeel.js'

export const slot=a=>Number.isFinite(a)?(Math.round(a*8/Math.PI)%16+16)%16:-1
export const cellAt=e=>e>=0&&e<300?edges.findIndex(x=>x>e)-1:-1
export function idle(page,S,world,now,current){
 const p=S.player,w=S.rpg.weapon,owner=S.myId,x=world?.x,y=world?.y,zone=S.currentZone
 const a=actions[page.heading]
 page.idle=null
 return {texture:page.resource.texture,cell:a.stand,stamp:now,commit(){
  if(current()&&world?.bodyRef===p&&Number.isFinite(x)&&Number.isFinite(y)&&
     p===S.player&&S.rpg.weapon===w&&owner===S.myId&&zone===S.currentZone&&
     !S.isSwinging&&!S._swordSwinging&&!S._swingBcastPending&&slot(S._facingSrc==='aim'&&S._aiming&&S._aimSrc==='stick'&&Math.hypot(S.player.vx,S.player.vy)>0?S._aimAngle:S._facingAngle)===page.heading)
   page.idle={p,w,owner,x,y,zone,now,
   priorHit127:S.lockedTarget?.hitLock===true&&S.lockedTarget.type==='monster'&&S.lockedTarget.src==='auto'&&
    S.lockedTarget.slot==='melee'&&S._engaged===true&&S._engagedId===String(S.lockedTarget.id)&&
    S.lockedTarget.ref?.alive&&S.lockedTarget.ref.curHp>0&&S.monsters.includes(S.lockedTarget.ref)&&
    Number.isFinite(S.lockedTarget.at)&&S.lockedTarget.at<=now,lock:S.lockedTarget,id:S.lockedTarget?.id,target:S.lockedTarget?.ref,at:S.lockedTarget?.at}
 }}
}
export function swing(S,fx,d,now,page,world,current,moving=null){
 const a=page.idle,k=page.heading,h=actions[k],p=S.player,t=S.swingTimer,u=now-t,
       heading=swordHeading(S),lock=S.lockedTarget,m=lock?.ref,texture=page.resource.texture
 const stock=()=>{page.idle=null;return null}
 const press=S._swordPress
 const direct=S._aiming&&S._aimSrc==='stick'&&slot(S._aimAngle)===k
 const center=press?.started&&!press.aimed&&press.angle==null
 if(press&&(press.canceled||press.interrupted||press.stroke||press.zone!==S.currentZone||
    press.weapon!==S.rpg.weapon?.gid||!Number.isFinite(press.at)||press.at>t||
    !(center||(press.aimed&&direct&&slot(press.angle)===k))))return stock()
 if(!a||!h||!current()||!fx||!Number.isFinite(now)||!Number.isFinite(t)||t<a.now||
   !S.isSwinging||S._swingBcastPending||!Number.isFinite(S._swingAng)||slot(S._swingAng)!==k||
   a.owner!==S.myId||a.zone!==S.currentZone||a.p!==p||a.w!==S.rpg.weapon||S.rpg.activeSlot!=='melee'||
   world?.bodyRef!==p||!Number.isFinite(world.x)||!Number.isFinite(world.y)||
   (a.last&&!!a.last.rolling!==!!moving)||
   (moving?(moving.stamp!==t||moving.k!==k||!(a.from>=0&&a.from<27)):
     (a.movingOnly||world.x!==a.x||world.y!==a.y||p.vx!==0||p.vy!==0))||
   !(S.rpg.hp>0)||('hp' in p&&!(p.hp>0))||!d.visible||d._jogAir||d._jumpLift>0||
   S._specialAttack||(!moving&&S._backpedaling)||S._dying||S._shieldUp||S._blockPose||S._dodgeRoll||
   S._bashPose||S._bashDash||S._ride?.on||S._jump||S._climb?.on||S._farmWork||
   S._firemaking||S._extraction||S._bowShot||motionReduced()||
   manualOn()||tapLockOn()||twoButtonsLive()||!(direct||center)||!S.autoAttack||
   slot(S._facingSrc==='aim'&&S._aiming&&S._aimSrc==='stick'&&Math.hypot(S.player.vx,S.player.vy)>0?S._aimAngle:S._facingAngle)!==k||slot(heading)!==k||
   direction(heading)!==S._renderFacing||swordTurn(heading,true)!==(moving?.turn??h.turn)||swordCutDir(S)||
   !lock||lock.type!=='monster'||lock.src!=='auto'||lock.id==null||lock.id!==m?.id||
   !m?.alive||!(m.curHp>0)||!S.monsters?.includes(m)||!Number.isFinite(lock.at)||lock.at>now||
   slot(Math.atan2(m.y-world.y,m.x-world.x))!==k||!(u>=0&&u<=450)||
   (a.last&&(a.last.stamp!==t||a.last.now>=now||a.last.target!==m||a.last.id!==lock.id)))return stock()
 // Normal auto target may renew once on a real melee hit of this exact target.
 if(a.last&&a.last.press!==press)return stock()
 if(!a.last&&a.lock&&(a.lock!==lock||a.at!==lock.at||a.id!==lock.id||a.target!==m))return stock()
 const carry127=a.priorHit127&&a.lock===lock&&a.target===m&&a.id===lock.id&&a.at===lock.at&&
   lock.hitLock===true&&lock.slot==='melee'&&S._engaged===true&&S._engagedId===String(m.id)&&
   !a.last?.hit&&(!a.last||a.last.lock===lock&&a.last.at===lock.at)
 if(carry127){
  if(m._hitThisSwing)return stock()
 }else if(lock.hitLock){
  if(!a.last||lock.slot!=='melee'||!m._hitThisSwing||!S._engaged||S._engagedId!==String(m.id)||
     lock.at<t+120||lock.at>=t+300||(a.last.hit&&(a.last.lock!==lock||a.last.at!==lock.at)))return stock()
 }else if(S._engaged||S._engagedId||lock.slot!=null||a.last&&(a.last.hit||a.last.lock!==lock||a.last.at!==lock.at))return stock()
 if(u>=300){
  if(S._swordSwinging||fx.swordSprite?.visible||fx.swordWeaponSprite?.visible||!d._spriteBody?.visible||
     d._animPose!=='stand'||!a.last||!h.exits.includes(a.last.i)||now-a.last.now>170)return stock()
  return {texture,cell:h.stand,stamp:t,age:u,heading}
 }
 const elapsed=swingElapsed(S,u,300),i=cellAt(elapsed)
 if(!S._swordSwinging||S._swordSwingDir!==classicSwordDir(heading)||!fx._newSwing||
   !fx.swordSprite?.visible||!fx.swordWeaponSprite?.visible||!Number.isFinite(S._swordFootY)||
   S._swordFootY!==S._standInFootY||i<0||!h.cells[i]||elapsed>u||
   (!a.last?i!==0:elapsed<a.last.elapsed))return stock()
 const selection=moving?pair(page.flow,moving,i):null
 if(moving&&!selection)return stock()
 const prior=a.last
 return {texture,selection,cell:h.cells[i],stamp:t,elapsed,age:u,heading,commit(){
  if(page.idle===a&&current()&&a.last===prior&&t===S.swingTimer&&S.lockedTarget===lock)
   a.last={press,i,rolling:selection,elapsed,now,stamp:t,target:m,id:lock.id,at:lock.at,lock,hit:!carry127&&!!lock.hitLock}
 }}
}

export function selectAction(S,fx,d,now,page,world,current,pose,stride,observedSwing,receipt){
 const age=now-S.swingTimer
 if(!S._swordSwinging&&age>=300&&age<=450){
  if(!d._spriteBody?.visible||fx?.swordSprite?.visible||fx?.swordWeaponSprite?.visible||!fx||world?.bodyRef!==S.player||!Number.isFinite(world.x)||!Number.isFinite(world.y)||S._swingBcastPending||!S.isSwinging)return null
  return stage(page,register(page,pose,S,d,now,world,current,idle))
 }
 // Directed normal held sword. The current stock pose and swordSweep epoch
 // own this frame, including when a kill cleared the lock or hit ended.
 // Never manufacture a prior draw, target, hit lock or damage event.
 const press=S._swordPress
 const observed=observedSwing
 const stick137=press==null&&!manualOn()&&!tapLockOn()&&!twoButtonsLive()&&observed&&observed.stamp===S.swingTimer&&observed.id===S.myId&&observed.player===S.player&&observed.sameChannel()&&S.channel&&observed.weapon===S.rpg.weapon&&observed.zone===S.currentZone&&observed.receipt&&observed.receipt===receipt&&S._directedSwordAt!==S.swingTimer&&observed.angle===S._swingAng&&S._aimAngle===S._swingAng
 if((press?.aimed||stick137)&&S._aiming&&S._aimSrc==='stick'){
  page.idle=null
  const live=phase(S,d,now,stride,pose),t=S.swingTimer,k=page.heading,h=actions[k]
  if(!live||!h||live.k!==k||!current()||slot(S._aimAngle)!==k||!S.rpg.weapon?.gid||S._zoneLoading||!S.myId||!S.autoAttack||S.rpg.activeSlot!=="melee"||(!stick137&&(S._directedSwordAt!==t||
     S._directedSwordAngle!==S._swingAng||slot(S._aimAngle)!==k||slot(press.angle)!==k||
     !press.swung||press.canceled||press.interrupted||press.stroke||!Number.isFinite(press.at)||press.at>t||
     press.zone!==S.currentZone||S._zoneLoading||!S.myId||!S.autoAttack||S.rpg.activeSlot!=='melee'||
     !S.rpg.weapon?.gid||press.weapon!==S.rpg.weapon.gid))||!(S.rpg.hp>0)||
     world?.bodyRef!==S.player||!Number.isFinite(world.x)||!Number.isFinite(world.y)||
     ('hp' in S.player&&!(S.player.hp>0))||!d.visible||d._jogAir||d._jumpLift>0||
     S._specialAttack||S._abilitySwingUntil>now||S._dying||S._shieldUp||S._blockPose||S._dodgeRoll||
     S._bashPose||S._bashDash||S._ride?.on||S._jump||S._climb?.on||S._farmWork||
     S._firemaking||S._extraction||S._bowShot||motionReduced()||manualOn()||tapLockOn()||
     twoButtonsLive()||swordCutDir(S)||S._swordSwingDir!==classicSwordDir(S._swingAng)||
     !fx?._newSwing||!fx.swordSprite?.visible||!fx.swordWeaponSprite?.visible||
     !Number.isFinite(S._swordFootY)||S._swordFootY!==S._standInFootY)return null
  const elapsed=swingElapsed(S,age,300),i=cellAt(elapsed)
  if(i<0||!h.cells[i]||elapsed>age)return null
  const layered=pose.pose==='jog'||live.j!==22||h.turn!==live.turn
  const selection=layered?pair(page.flow,live,i):null
  if(layered&&!selection)return null
  return stage(page,{texture:page.resource.texture,selection,cell:h.cells[i],stamp:t,
   elapsed,age,heading:S._swingAng,j:live.j,turn:live.turn,joint:!!selection})
 }
 const p=phase(S,d,now,stride,pose),a=page.idle
 if(!p||p.k!==page.heading||a?.last?.rolling&&a.last.rolling.turn!==p.turn){page.idle=null;return null}
 const layered=a?.last?!!a.last.rolling:pose.pose==='jog'||pose.index!==22||a?.movingOnly||actions[p.k].turn!==p.turn
 const f=stage(page,swing(S,fx,d,now,page,world,current,layered?p:null))
 return f&&{...f,j:p.j,turn:p.turn,joint:!!f.selection}
}
