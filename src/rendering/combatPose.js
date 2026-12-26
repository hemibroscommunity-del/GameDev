// The world hides the dressed figure before the effects pass draws an
// attack. Only hand it over when that exact facing has a drawable body.
// A different facing can still be loading, or a peer's first recolour
// can be waiting on the worker.
import { newBroSwingFacing, newBroSwingSweep } from './newBro.js';
import { specialCutAngle } from '../game/impactFeel.js';
import { SECTORS } from './tables/render.js';

export function direction(angle) {
  return SECTORS[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];
}

export function classicSwordDir(angle) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'east' : 'west') : (dy >= 0 ? 'south' : 'north');
}

// v2.3.6228. Only the body snaps to a sheet. Monster combat publishes
// the live sweep angle each tick, including a buffered drag after lift.
// Before that first tick the cached angle belongs to the previous swing.
export function swordHeading(state) {
  const special = specialCutAngle(state);
  if (Number.isFinite(special)) return special;
  if (!state._swingBcastPending && Number.isFinite(state._swingAng)) return state._swingAng;
  if (Number.isFinite(state._aimAngle)) return state._aimAngle;
  if (Number.isFinite(state._lastAimAngle)) return state._lastAimAngle;
  if (Number.isFinite(state._facingAngle)) return state._facingAngle;
  const i = SECTORS.indexOf(state._renderFacing);
  return i < 0 ? Math.PI / 2 : i * Math.PI / 4;
}

export function swordTurn(aim, painted) {
  if (!painted) return classicSwordDir(aim) === 'west' ? 1 : -1;
  const [src, mirror] = newBroSwingFacing(direction(aim));
  return newBroSwingSweep(src) * (mirror ? -1 : 1);
}

export function swordPoseDirection(state, now, swordMs, shotMs, ready) {
  if (!state.isSwinging || !state.swingTimer || now - state.swingTimer >= swordMs
    || state._extraction || state._firemaking || state._farmWork
    || (state._bowShotAt > state.swingTimer && now - state._bowShotAt < shotMs)) return null;
  const angle = swordHeading(state);
  return ready?.('sword', angle) === false ? null : classicSwordDir(angle);
}

function usable(strip) {
  const frame = strip?.[0];
  return !!frame && !frame.destroyed && !!frame.source && !frame.source.destroyed;
}

export function combatPoseReady(fx, kind, aim, peer) {
  const sword = kind === 'sword';
  if (sword && fx._newSwing) {
    const src = newBroSwingFacing(direction(aim))?.[0];
    return usable(fx._newSwing.body[src]) && usable(fx._newSwing.sword[src]);
  }
  const facing = sword ? classicSwordDir(aim) : aim;
  const map = (sword ? fx._swordFacing : fx._bowFacing)[facing];
  if (!map) return false;
  const [dir, mirror] = map;
  const cfg = (sword ? fx._swordCfg : fx._bowCfg)[dir];
  if (!cfg) return false;
  if (peer) return usable(fx._remoteBodyFramesFor(peer, dir, cfg, mirror));
  return usable(fx._standInStrip(sword ? fx._swordBodyFrames : fx._bowBodyFrames, dir, mirror));
}

// Peers can send weapon changes between two frames. Both passes must use
// the same active window, including the first frame after an attack ends.
export function peerAttackPose(peer, now, swordMs, shotMs, ready) {
  const wpn = peer._swingWpn;
  const swing = peer._swingTs;
  const shot = peer._bowShotAt;
  const shooting = shot && shot <= now && now - shot < shotMs;
  if (swing && swing <= now && now - swing < swordMs && !peer._swingBash
      && (!wpn || wpn === 'sword' || wpn === 'greatsword') && !(shooting && shot > swing)) {
    return ready?.('sword', peer._swingAng ?? 0, peer) === false ? null : 'sword';
  }
  if (shooting && ready?.('bow', direction(peer._bowShotAng ?? 0), peer) !== false) return 'bow';
  return null;
}
