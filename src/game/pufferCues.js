// Server notices drive entirely cosmetic state. Losing the fish or
// leaving the zone also loses the flight, without any timer callbacks.
import { spinePath } from './spineVolley.js';
import { bracePose, heroFrame } from './coveContact.js';
import { motionReduced } from './contactPunch.js';

const casts = new WeakMap(), reactions = new WeakMap();
export function pufferCast(m, now) {
  const c = casts.get(m);
  if (!c) return null;
  if (m.alive === false || m.curHp <= 0 || now > c.end || (!c.paths && m._stunUntil > now)) {
    casts.delete(m);
    return null;
  }
  return c;
}

export function noteSpines(S, m, p, now) {
  if (!m || p.ability !== 'combo' || !Number.isFinite(p.ax) || !Number.isFinite(p.ay)) return false;
  if (p.quill === 'stop' && p.phase === 'impact') {
    const c = casts.get(m);
    if (!Number.isInteger(p.n) || p.n < 0 || p.n >= 5 || !c?.paths || now > c.end) return false;
    const path = c.paths[p.n];
    if (path.stop) return false;
    path.stop = { x: p.ax, y: p.ay, at: now };
    const victim = p.targetId === S.myId ? S : S.others?.[p.targetId];
    if (victim && typeof victim === 'object') reactions.set(victim, { at: now, blocked: !!p.blocked, u: path.u, v: path.v });
    return true;
  }
  if (!Number.isFinite(p.ang) || Math.abs(p.ang) > Math.PI) return false;
  if (p.quill === 'draw' && p.phase === 'telegraph' && (p.ms === 940 || p.ms === 1150)) {
    casts.set(m, { start: now, fire: now + p.ms, end: now + p.ms + 120, a: p.ang });
  } else if (p.quill === 'lock' && p.phase === 'lock' && Number.isFinite(p.ms) && p.ms >= 0 && p.ms <= 1150) {
    const c = casts.get(m);
    if (!c || c.paths) return false;
    c.a = p.ang;
    c.locked = true;
    c.fire = now + p.ms;
    c.end = c.fire + 120;
  } else if (p.quill === 'fire' && p.phase === 'execute') {
    casts.set(m, { x: p.ax, y: p.ay, a: p.ang, fire: now, end: now + 1430,
      paths: Array.from({ length: 5 }, (_, i) => spinePath(p.ang, i)) });
  } else return false;
  return true;
}

export function hurtFrame(owner, hitT, now) {
  const r = reactions.get(owner);
  if (r && !r.blocked && now >= r.at && now - r.at < 250) return heroFrame((now - r.at) / 250);
  return Math.max(0, Math.min(5, Math.floor(hitT * 6)));
}

export function applySpineRecoil(owner, display, now) {
  // Called just after setting world position each frame. Rotate the
  // assembled figure about its feet. All equipment shares that pivot.
  if (display._spineLean) {
    if (Math.abs(display.rotation - display._spineLean) < 1e-5) display.rotation = 0;
    display._spineLean = 0;
  }
  const r = reactions.get(owner);
  if (!r || motionReduced()) return;
  const age = now - r.at;
  if (age < 0 || age >= (r.blocked ? 205 : 310)) { reactions.delete(owner); return; }
  const k = bracePose(age, r.blocked);
  display.x += k.slip * r.u;
  display.y += k.slip * r.v + k.bend;
  display._spineLean = k.tilt * r.u;
  display.rotation = display._spineLean;
}
