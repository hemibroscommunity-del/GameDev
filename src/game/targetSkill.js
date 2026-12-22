/* v2.3.6654: One monster for a contextual control. Picking one never changes
   the lock or queues a shot. The caller owns stance, cost and cooldown. */
import { abilityCfg } from '../data/abilities.js';
import { getActiveWeapon, GS_OUTER_RADIUS, meleeRangeMult, bowRangeMult, staffRangeMult } from '../data/gameSystems.js';
import { isIntangible } from '../data/monsterVariants.js';
import { bowReachPx, staffReachPx } from '../data/rangedReach.js';
import { monsterById } from '../networking/entityIndex.js';
import { arrowEdgeRoom } from './arrowEdge.js';
import { bowSpecialMon } from './bowSpecialNow.js';
import { bowGripPoint, isPlayerDead, lockShotPoint, rangedAimAngle, shotGroundDy } from './combatHelpers.js';
import { comboMon } from './comboAim.js';
import { arrowSureReachPast, firstSightHit } from './projectiles.js';
import { angleOff, inSightView, SIGHT } from './sight.js';
import { swordAngle } from './swordStick.js';
import { monsterLock } from './targeting.js';
import { engageGap } from './thumbGlue.js';

// The worker also bounds a sword hit by the distance between the two
// positions (swordswing.js), even when a large boss overlaps the blade.
const SWORD_LIMIT = 150;

// v2.3.6656. A ranged combo still needs a touch trigger in manual combat.
// Keep it by Attack. Only a melee special follows the target.
export function rangedSpecial(R) {
  const type = R && getActiveWeapon(R)?.type;
  return type === 'bow' || type === 'staff';
}

// Cheap outer bound for mounting the weapon button. An ordinary swing's
// shorter reach would hide the spin before its own hit test has a say.
export function specialPerimeter(R) {
  const w = R && getActiveWeapon(R);
  if (w?.type === 'bow') return bowReachPx(R);
  if (w?.type === 'staff') return staffReachPx(R);
  return SWORD_LIMIT;
}

function currentMonster(S, m) {
  return m?.alive && !(m.curHp <= 0) && !isIntangible(m) && m.id != null
    && (m.zone == null || m.zone === S.currentZone) && monsterById(S.monsters, m.id) === m;
}

// v2.3.6655: Both the button and a swipe use the special's full sweep.
function bladeReaches(S, m, d2) {
  return d2 <= SWORD_LIMIT ** 2 && engageGap(m, S.player) <= GS_OUTER_RADIUS * 1.5 * meleeRangeMult(S.rpg);
}

/** Cheap between picks. No sight scan, lock hysteresis or button hold time. */
export function skillInReach(S, kind, m) {
  const P = S?.player, R = S?.rpg;
  if (!P || !R || isPlayerDead(S) || S._zoneLoading || !currentMonster(S, m)) return false;
  const lock = monsterLock(S)?.ref;
  if (S.lockedTarget && lock !== m) return false;
  const dx = m.x - P.x, dy = m.y - P.y;
  const d2 = dx * dx + dy * dy;
  if (kind === 'bash') {
    const cfg = abilityCfg(kind);
    return d2 <= (lock ? cfg.reach : cfg.radius) ** 2;
  }
  const w = getActiveWeapon(R);
  if (!w) return false;
  const sword = w.type === 'sword' || w.type === 'greatsword';
  if (kind === 'whirl') return !!lock && sword && d2 <= abilityCfg(kind).radius ** 2;
  if (kind !== 'special') return false;
  if (w.type === 'bow') return d2 <= bowReachPx(R) ** 2;
  if (w.type === 'staff') return d2 <= staffReachPx(R) ** 2;
  return sword && bladeReaches(S, m, d2);
}

// v2.3.6655: The swipe itself names a monster. Use the player's bearing,
// not the line from the button to the sprite. Don't pull an offscreen foe
// into a fight, or turn a swipe away from the crowd back into the crowd.
export function strokeTarget(S, gesture, angle, view) {
  if (!S?.player || !S.rpg || !S.monsters?.length || isPlayerDead(S) || S._zoneLoading
      || S._extraction || S._climb || S.lockedTarget?.type === 'player') return null;
  const bash = gesture === 'bash', spin = gesture === 'spiral';
  if (!bash) {
    const w = S.rpg.weapon;
    if (S._shieldUp || (S.rpg.activeSlot || 'melee') !== 'melee'
        || (w?.type !== 'sword' && w?.type !== 'greatsword')) return null;
  } else if (!S._shieldUp || !S.rpg.shield) return null;
  if (!spin && !Number.isFinite(angle)) return null;
  const kind = bash ? 'bash' : spin ? 'whirl' : 'sworddash';
  const cfg = abilityCfg(kind);
  const radius = spin ? cfg.radius : cfg.reach;
  let target = null, best = radius ** 2;
  let offset = Math.PI / 6;
  for (const m of S.monsters) {
    if (!m?.alive || !inSightView(view, m.renderX ?? m.x, m.renderY ?? m.y)) continue;
    const dx = m.x - S.player.x, dy = m.y - S.player.y;
    const d2 = dx * dx + dy * dy;
    if (!(d2 <= radius ** 2) || !currentMonster(S, m)) continue;
    const off = spin || d2 === 0 ? 0 : angleOff(Math.atan2(dy, dx), angle);
    if (off > offset || (off === offset && d2 > best)) continue;
    target = m;
    best = d2;
    offset = off;
  }
  if (!target) return null;
  return { target, kind: kind === 'sworddash' && bladeReaches(S, target, best) ? 'special' : kind };
}

// Match playerActions.specialAttack. Without a combo pick the bow's empty
// sight would only queue a shot. The staff can fire along a manual aim.
function rangedTarget(S, w, lock) {
  const R = S.rpg, P = S.player, bow = w.type === 'bow';
  const mult = bow ? bowRangeMult(R) : staffRangeMult(R);
  const pick = (bow && bowSpecialMon(S, w)) || comboMon(S, mult, Date.now());
  if (bow && !pick && S._bowSight?.d == null) return null;
  const m = pick || lock;
  if (m && !skillInReach(S, 'special', m)) return null;
  const origin = bow ? bowGripPoint(S) : P;
  if (!origin) return null;
  const pt = lockShotPoint(m, S.currentZone);
  const ang = pt ? Math.atan2(pt.y - origin.y, pt.x - origin.x) : rangedAimAngle(S, origin.x, origin.y).ang;
  const room = bow ? arrowEdgeRoom(S.camera, S._viewW, S._viewH, origin.x, origin.y, ang) : staffReachPx(R);
  const reach = bow ? Math.min(bowReachPx(R), room + arrowSureReachPast(mult)) : room;
  const hit = firstSightHit(S, origin.x, origin.y, ang, reach, {
    isStaff: !bow, isSpecial: true, aimAt: m?.id,
    ground: { x: P.x, y: P.y + shotGroundDy(S), len: room },
  });
  if (!hit?.m) return null; // empty line or cover
  const target = m || hit.m;
  return skillInReach(S, 'special', target) ? target : null;
}

// Unlocked Bash takes the nearest. A sword special hits a full circle,
// so prefer the directed swing or sight, then the closest body in reach.
function nearby(S, kind) {
  const sword = kind === 'special';
  const angle = sword ? swordAngle(S, Date.now()) : null;
  let nearest = null, directed = null;
  let best = (sword ? SWORD_LIMIT : abilityCfg('bash').radius) ** 2;
  let off = SIGHT.CONE_DEG * Math.PI / 180;
  for (const m of S.monsters) {
    if (!m?.alive) continue;
    const dx = m.x - S.player.x, dy = m.y - S.player.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > SWORD_LIMIT ** 2 || !skillInReach(S, kind, m)) continue;
    if (angle != null) {
      const delta = angleOff(Math.atan2(dy, dx), angle);
      if (delta <= off) { directed = m; off = delta; }
    } else if (sword && m.id === S._sightId) return m;
    if (d2 <= best) { nearest = m; best = d2; }
  }
  return directed || nearest;
}

/** Reacquire periodically and again at the press, never for a player lock. */
export function skillTarget(S, kind) {
  if (!S?.player || !S.rpg || !S.monsters?.length || S._zoneLoading || isPlayerDead(S)) return null;
  const lock = monsterLock(S)?.ref;
  if (S.lockedTarget && !lock) return null;
  if (kind === 'special') {
    const w = getActiveWeapon(S.rpg);
    if (!w) return null;
    if (w.type === 'bow' || w.type === 'staff') return rangedTarget(S, w, lock);
  }
  if (lock) return skillInReach(S, kind, lock) ? lock : null;
  return kind === 'special' || kind === 'bash' ? nearby(S, kind) : null;
}
