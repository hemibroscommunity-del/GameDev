/* v2.3.6224. Give the blade a short bite and let the struck body skid
 * away. These are drawing clocks only. They borrow time from the rest of
 * the same animation, never from movement, recovery or the next attack. */
import { motionReduced } from './contactPunch.js';

const bodies = new WeakMap();
const swings = new WeakMap();
const SKID = 148;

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
  if (!m._hitAnimStart || !(now < m._hitAnimEnd) || m.curHp <= 0) return;
  const px = 1.5 + hold * .056;
  bodies.set(m, { at: m._hitAnimStart, hold, x: Math.cos(angle) * px, y: Math.sin(angle) * px,
    white: false, dx: 0, dy: 0 });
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
  const kick = (1 - Math.exp(-15 * t)) * (1 - t * t) ** 3;
  p.dx = p.x * kick;
  p.dy = p.y * kick;
  p.white = age < (p.hold >= 54 ? 29 : 17);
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
