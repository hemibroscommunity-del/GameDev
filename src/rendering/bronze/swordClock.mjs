// v2.3.7539. Both sword outfits use the same 16 cuts and contact pause.
// The normal game clock continues during a turn, a slow draw or a cold page.
import {edges} from '../../data/bronze/compassData.mjs'
import {swingElapsed} from '../../game/impactFeel.js'

export const slot=a=>Number.isFinite(a)?(Math.round(a*8/Math.PI)%16+16)%16:-1
export const cellAt=e=>e>=0&&e<300?edges.findIndex(x=>x>e)-1:-1

// The legacy attack sprite may never have loaded on the restored body.
// Read the actual combat sweep, independent of the old sprite's visibility.
export function swordFrame(s,now) {
  const stamp=s.swingTimer,age=now-stamp
  if(!s.isSwinging||!Number.isFinite(stamp)||stamp<=0||!(age>=0&&age<300)||
     s._swingBcastPending||s._specialAttack||s._abilitySwingUntil>now||
     s.rpg?.activeSlot!=='melee'||s.rpg.weapon?.type!=='greatsword')return null
  const k=slot(s._swingAng)
  if(k<0)return null
  const elapsed=swingElapsed(s,age,300),i=cellAt(elapsed)
  return i<0?null:{k,index:27+i,elapsed,stamp,age}
}

// v2.3.7539. The eased idle angle sweeps through unrelated pages on a turn.
// Use the renderer's direct aim or resting target until the turn settles.
export function swordCarry(s,m){
  if(m.pose!=='stand')return m.heading
  const angle=s._facingSrc==='aim'?s._aimAngle:
    s._facingSrc==='facingAngle'||s._facingSrc==='stick'?s._targetFacingAngle:null
  return Number.isFinite(angle)?slot(angle):m.heading
}
