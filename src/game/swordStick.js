// v2.3.6558 · The same touch can be a nearest-target press or a directed swing.
// Ignore thumb jitter. Give a drag a short head start before committing a hold.
// A quick tap fires on lift, without waiting for the hold threshold.
import { manualOn, tapLockOn } from './manualCombat.js';
import { fineInput } from './deviceProfile.js';
import { latchHolds, twoButtonsLive } from './latch.js';
import { twoButtonPress, twoButtonRelease } from './freeAttack.js';
import { requestTapAttack, tapAttackWaiting, tagSwordTap, tapSwingAim } from './tapJump.js';
import { dragAimAngle } from './dragAim.js';

const HOLD_MS = 110;
export function swordTouchMode() {
  return !fineInput() && !manualOn() && !tapLockOn();
}

function melee(S) {
  return S && S.rpg && (S.rpg.activeSlot || 'melee') === 'melee';
}

export function swordDown(S, now) {
  if (!melee(S) || !swordTouchMode()) return false;
  S._swordPress = { at: now, zone: S.currentZone, angle: null, aimed: false, started: false, canceled: false };
  return true;
}

function blocked(S, p) {
  return p.canceled || p.interrupted || !melee(S) || S._zoneLoading || S._dying || S.rpg.hp <= 0 || S.currentZone !== p.zone;
}

function reset(S, el) {
  if (el) el.removeAttribute('data-sword-aim');
  if (twoButtonsLive()) twoButtonRelease(S, el);
  S.autoAttack = latchHolds(S);
  S._aiming = false;
}

// v2.3.6558: keep the ring and the buffered swing on the same press time.
// An unlock or refused attack leaves the previous request untouched.
function center(S, p, now, el, held) {
  p.started = true;
  const at = held ? p.at : now;
  const previous = S._tapAtk;
  if (twoButtonsLive()) twoButtonPress(S, at, requestTapAttack, el);
  else if (held) S.autoAttack = true;
  else requestTapAttack(S, at);
  if (S._tapAtk !== previous) tagSwordTap(S, at, p.zone, null);
}

export function swordFrame(S, now, dead, el) {
  const p = S._swordPress;
  if (!p || p.canceled) return;
  if (dead || blocked(S, p)) {
    p.canceled = true; p.angle = null;
    reset(S, el);
  } else if (p.angle != null) {
    S.autoAttack = true;
    steer(S, p.angle);
  } else if (!p.aimed && !p.started && now - p.at >= HOLD_MS) {
    center(S, p, now, el, true);
  }
}

function steer(S, angle) {
  S._aiming = true;
  S._aimSrc = 'stick';
  S._aimAngle = S._lastAimAngle = angle;
  S._facing = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle))
    ? (Math.cos(angle) > 0 ? 'right' : 'left') : (Math.sin(angle) > 0 ? 'down' : 'up');
}

// Returns whether the physical knob should track the drag.
export function swordMove(S, dx, dy, el) {
  const p = S._swordPress;
  if (!p || blocked(S, p)) return false;
  const angle = dragAimAngle(dx, dy);
  if (angle == null) {
    if (p.angle != null) {
      p.angle = null;
      reset(S, el);
      if (!twoButtonsLive()) {
        p.started = true;
        S.autoAttack = true;
      }
    }
    return false;
  }
  if (p.angle == null) {
    if (twoButtonsLive()) twoButtonRelease(S, el);
    if (el) el.setAttribute('data-sword-aim', '1');
  }
  p.angle = angle;
  p.aimed = true;
  steer(S, p.angle);
  S.autoAttack = true;
  return true;
}

export function swordLift(S, now, cancel, el) {
  const p = S && S._swordPress;
  if (!p) return;
  if (!cancel && !blocked(S, p)) {
    if (!p.aimed && !p.started) center(S, p, now, el, false);
    // Even a flick between two simulation ticks gets one attack. Never queue
    // an extra swing after the simulation has already seen this gesture.
    if (p.angle != null && !p.swung && requestTapAttack(S, now)) {
      tagSwordTap(S, now, p.zone, p.angle);
      steer(S, p.angle);
    }
  }
  S._swordPress = null;
  reset(S, el);
}

export function swordNearest(S, now) {
  const p = S._swordPress;
  return !!((p && !p.canceled && p.started && p.angle == null) ||
    (S._tapAtk && S._tapAtk.swordCenter && tapAttackWaiting(S, now)));
}

// The damage arc, local painting and multiplayer swing all use this angle.
// Keep a directed swing pointed through the end of its sweep after lift.
export function swordAngle(S, now) {
  if (!melee(S)) return null;
  const p = S._swordPress;
  if (p && p.angle != null && !p.canceled) return p.angle;
  if (S.isSwinging && !S._specialAttack && S._directedSwordAt === S.swingTimer && now - S.swingTimer < 400) return S._directedSwordAngle;
  if (S._tapAtk && S._tapAtk.swordAngle != null) {
    if (tapAttackWaiting(S, now)) return S._tapAtk.swordAngle;
    if (S.isSwinging && !S._specialAttack && now - S.swingTimer < 400) return tapSwingAim(S);
  }
  return null;
}

export function swordSweep(S, now) {
  const angle = swordAngle(S, now);
  if (angle == null || S._specialAttack) return null;
  if (S._swordPress && S._swordPress.angle != null) S._swordPress.swung = true;
  S._directedSwordAt = S.swingTimer;
  S._directedSwordAngle = S._aimAngle = S._lastAimAngle = angle;
  return angle;
}
