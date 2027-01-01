import {twoButtonsLive} from '../../game/latch.js'
// Local stationary East trial. No state writes or simulated attack time.
import {swordHeading,swordTurn} from '../combatPose.js'
import {swordCutDir} from '../../game/swordFeel.js'
import {manualOn,tapLockOn} from '../../game/manualCombat.js'
import {motionReduced} from '../../game/contactPunch.js'
import {swingElapsed} from '../../game/impactFeel.js'
const east=a=>Number.isFinite(a)&&Math.round(a*8/Math.PI)%16===0
export function held(S,fx,display,now,page,world){
 const a=page?.idle,p=S.player,t=S.swingTimer,age=now-t,heading=swordHeading(S),lock=S.lockedTarget
 const elapsed=swingElapsed(S,age,300)
 if(import.meta.env.VITE_BRONZE_TRACE==='1'){
  const trace=globalThis.__bronze103
  if(trace&&(trace.cuts??=[]).length<60)trace.cuts.push({now,age,elapsed,heading,idle:!!a,
   x:p.x,y:p.y,dx:world?.x-a?.x,dy:world?.y-a?.y,vx:p.vx,vy:p.vy,src:S._facingSrc,
   painted:!!fx._newSwing,sprite:!!fx.swordSprite?.visible,weapon:!!fx.swordWeaponSprite?.visible,
   dir:S._swordSwingDir,face:S._renderFacing,targetAlive:lock?.ref?.alive,t:lock?.id,
   targetAngle:lock&&Math.atan2(lock.ref?.y-p.y,lock.ref?.x-p.x),display:display.visible,
   turn:swordTurn(heading,true),cut:swordCutDir(S),feet:[S._swordFootY,S._standInFootY]})
 }
 if(!a||a.owner!==S.myId||a.player!==p||a.weapon!==S.rpg.weapon||a.now>t||
    world?.bodyRef!==p||!Number.isFinite(world.x)||!Number.isFinite(world.y)||a.x!==world.x||a.y!==world.y||p.vx!==0||p.vy!==0||!(S.rpg.hp>0)||('hp'in p&&!(p.hp>0))||
    !Number.isFinite(S._swordFootY)||S._swordFootY!==S._standInFootY||!S.isSwinging||!S._swordSwinging||S._swordSwingDir!=='east'||!display.visible||
    !fx._newSwing||!fx.swordSprite?.visible||!fx.swordWeaponSprite?.visible||
    !east(heading)||swordTurn(heading,true)!==1||swordCutDir(S)||motionReduced()||manualOn()||tapLockOn()||twoButtonsLive()||
    S._specialAttack||S._backpedaling||S._dying||S._shieldUp||S._blockPose||S._dodgeRoll||
    S._bashPose||S._bashDash||S._ride?.on||S._jump||S._climb?.on||S._farmWork||
    S._firemaking||S._extraction||display._jogAir||display._jumpLift>0||
    !lock||lock.type!=='monster'||lock.ref?.id!==lock.id||!lock.ref?.alive||!(lock.ref.curHp>0)||
    !S.monsters?.includes(lock.ref)||!east(Math.atan2(lock.ref.y-world.y,lock.ref.x-world.x))||
    !(age>=0&&age<300&&elapsed>=0&&elapsed<=age)||
    (a.stamp!=null&&(a.stamp!==t||a.target!==lock.ref||a.elapsed>elapsed))){
    if(page)page.idle=null
    return null
 }
 Object.assign(a,{stamp:t,target:lock.ref,elapsed})
 const i=elapsed<120?Math.floor(elapsed/20):6+Math.floor((elapsed-120)/18)
 return {texture:page.resource.texture,cell:page.cells[i],stamp:t,elapsed,age,heading}
}
