/* v2.3.6224. Give the blade a short bite and let the struck body skid
 * away. These are drawing clocks only. They borrow time from the rest of
 * the same animation, never from movement, recovery or the next attack. */
import { motionReduced } from './contactPunch.js';

import { MONSTER_MATTER } from './monsterMatter.js';

const bodies = new WeakMap();
const swings = new WeakMap();
const specialCuts = new WeakMap();
const SKID = 148;

// v2.3.6228. The special sends its angle immediately. Its all-around
// hit test can fall back to a cardinal facing after the thumb lifts.
// Keep the same picture as the other players for this swing only.
export function rememberSpecialCut(S, angle) {
  specialCuts.set(S, { at: S.swingTimer, angle });
}

export function specialCutAngle(S) {
  const cut = S._specialAttack && specialCuts.get(S);
  return cut && cut.at === S.swingTimer ? cut.angle : null;
}

// The weight is locked at contact. A late server crit grows the sparks,
// but must never rewind a pose or start a second stop.
export function impactWeight(o) {
  const hard = !!(o.big || o.perfect || o.crit || o.strike?.crit);
  if (o.weapon === 'arrow') return hard ? 30 : 18;
  if (o.weapon === 'bolt') return hard ? 54 : o.light ? 22 : 36;
  if (o.weapon !== 'sword') return 0;
  return o.light ? 28 : o.heavy ? (hard ? 84 : 68) : (hard ? 59 : 42);
}

export function startImpact(S, m, angle, o, now = Date.now()) {
  if (!o.mine || !Number.isFinite(angle) || motionReduced()) return;
  const hold = impactWeight(o);
  if (!hold) return;
  // A cleave may hit several monsters. Each has its own recoil but the
  // attacker only pauses once, at the frame actually reached on this device.
  if (o.weapon === 'sword' && S.swingTimer && swings.get(S)?.stamp !== S.swingTimer) {
    swings.set(S, { stamp: S.swingTimer, at: Math.max(0, now - S.swingTimer), hold });
  }
  recoil(m, angle, hold, o.weapon, now, 1);
}

// v2.3.6227. A confirmed hit with no prediction site only moves its
// target. It must never pause this phone's swing or punch its camera.
export function echoImpact(m, angle, o, now = Date.now()) {
  if (!Number.isFinite(angle) || motionReduced()) return;
  recoil(m, angle, impactWeight(o) || (o.crit ? 50 : 24), o.weapon, now, .74);
}

function recoil(m, angle, hold, weapon, now, power) {
  if (!m._hitAnimStart || !(now < m._hitAnimEnd) || m.curHp <= 0) return;
  const mat = MONSTER_MATTER[m._paintedLook];
  const mass = mat?.weight || (m.boss ? 1.75 : 1);
  const px = power * (3 + hold * .119) / Math.sqrt(mass);
  const softness = mat?.kind === 'slime' ? 1.55 : 1 / mass;
  bodies.set(m, { at: m._hitAnimStart, hold, x: Math.cos(angle) * px, y: Math.sin(angle) * px,
    weapon, softness, dx: 0, dy: 0, lean: 0, squeeze: 0, lift: 0 });
}

// No transient vectors or filters allocated in the render loop. Most of
// the travel happens in the first 30 ms, before the feet settle again.
export function readImpact(m, now) {
  const p = bodies.get(m);
  if (!p) return null;
  const age = now - p.at;
  if (p.at !== m._hitAnimStart || !(now < m._hitAnimEnd) || motionReduced()) {
    bodies.delete(m);
    return null;
  }
  if (age < 0 || age >= p.hold + SKID) return null;
  const t = Math.max(0, age - p.hold) / SKID;
  // Load into the hit, spring clear of the planted foot, then brake.
  // A bolt lifts the body. A blade twists it. An arrow jabs and settles.
  const bite = 1 - Math.min(1, age / p.hold);
  const kick = (1 - Math.exp(-17 * t)) * (1 - t * t) ** 5;
  const rebound = Math.sin(Math.PI * t) * t ** 2;
  const weight = Math.min(1, Math.hypot(p.x, p.y) / 10);
  p.squeeze = weight * p.softness * (.15 * bite - .076 * kick + .09 * rebound);
  p.lean = p.x * (p.weapon === 'sword' ? .012 : .006) * (kick - .69 * rebound);
  p.lift = weight * (p.weapon === 'bolt' ? 9 : p.weapon === 'arrow' ? 1 : 4) * kick;
  p.dx = p.x * kick;
  p.dy = p.y * kick;
  return p;
}

function freezeFrame(elapsed, duration, at, hold) {
  if (elapsed <= at || elapsed >= duration) return elapsed;
  const left = duration - at;
  const wait = Math.min(hold, left * .52);
  return at + Math.max(0, elapsed - at - wait) * left / (left - wait);
}

export function reactionElapsed(m, now) {
  const elapsed = now - m._hitAnimStart;
  const p = bodies.get(m);
  return p && p.at === m._hitAnimStart && !motionReduced()
    ? freezeFrame(elapsed, m._hitAnimEnd - p.at, 0, p.hold) : elapsed;
}

export function swingElapsed(S, elapsed, duration = 300) {
  const p = swings.get(S);
  return p && p.stamp === S.swingTimer && !motionReduced()
    ? freezeFrame(elapsed, duration, p.at, p.hold) : elapsed;
}
