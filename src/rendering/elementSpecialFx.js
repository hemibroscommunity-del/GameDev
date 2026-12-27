/* v2.3.7152: paid specials shed the element in the weapon's own motion.
 * Painted fragments, no new textures, damage, particles or temporal state.
 * Each profile changes silhouette, trajectory and drag, not just colour. */
import { WEAPON_MATTER } from './elementAttack.js';
import { motionReduced } from '../game/contactPunch.js';

const { sin, cos, PI, min, max } = Math;
const TAU = 2 * PI;
const clamp = t => min(1, max(0, t));
export const SPECIAL_EXTRA_MAX = 6;
// length, thickness, drift, buoyancy, turning, silhouette
const shapes = Object.freeze({
  flame: [1.15, .48, 1.3, -1, 1.2, 'spray'],
  frost: [.72, .22, .7, .2, .1, 0],
  water: [1.08, .42, 1.1, .8, .5, 'spray'],
  venom: [.52, .71, .45, .95, .25, 3],
  stone: [.64, .78, .7, 1.4, 2.8, 2],
  flora: [.84, .38, .65, .4, 2.1, 0],
  storm: [1.25, .24, 1.55, 0, .6, 0],
  wind: [1.5, .25, 1.45, 0, .9, 'wake'],
  dark: [.92, .66, -.9, -.15, -2.6, 'wake'],
  light: [1.4, .18, 1.65, 0, 0, 3],
});
function profile(elem) {
  return Object.hasOwn(shapes, elem) ? shapes[elem] : null;
}
// Shoulder of a powered cut: short broken filaments along the same crest,
// crossing the aim at the actual contact; neither a second attack nor an orb.
export function paintSpecialCut(fx, elem, x, y, aim, ms, duration, contact, radius, turn, still = motionReduced()) {
  const p = profile(elem);
  if (!p || !(ms >= 0 && ms < duration && radius > 0)) return;
  const m = WEAPON_MATTER[elem];
  const span = min(contact, duration - contact) * .84;
  const opacity = min(1, (ms + 6) / 54, (duration - ms) / 94);
  const n = still ? 2 : SPECIAL_EXTRA_MAX;
  for (let i = 0; i < n; i++) {
    const q = (i + .5) / n;
    const age = (ms - contact - (q * 2 - 1) * span) / 170;
    if (!still && !(age >= 0 && age < 1)) continue;
    const t = still ? .25 : age;
    const a = aim + turn * (q * 2 - 1) * 1.13;
    const r = radius * (.92 + t * .22 * p[2]);
    const tang = a + turn * PI / 2;
    const drift = radius * .17 * t;
    const lift = p[3] * 14 * t * t;
    const cell = i % 2 ? m.chips[i % 4] : p[5];
    const wide = radius * (i % 2 ? .19 : .49) * p[0] * (1 - .45 * t);
    fx.place(cell, x + cos(a) * r + cos(tang) * drift,
      y + sin(a) * r + sin(tang) * drift + lift,
      tang - (typeof cell === 'number' ? m.aim : 0) + p[4] * t * .48,
      wide, wide * p[1], opacity * (1 - t) * .61);
  }
}

// The paid arrow keeps exactly the real arrow tip; two broken streamers
// travel back from it. The staff's big bolt has an element-specific corona
// and a wake, never a duplicate opaque projectile core.
export function paintSpecialFlight(fx, elem, shot, aim, alpha, now, length, anchor, k, still = motionReduced()) {
  const p = profile(elem);
  if (!p || !shot.isSpecial || shot._held || shot.planted || shot.planting || shot.stuckIn || !(alpha > 0)) return;
  const staff = shot.isStaff || shot._isStaffProj;
  const x = shot._renderX + (shot._fxResX || 0), y = shot._renderY + (shot._fxResY || 0);
  if (!Number.isFinite(x + y + aim + k)) return;
  const m = WEAPON_MATTER[elem];
  const tip = staff ? 0 : (1 - anchor) * length;
  const theta = still ? .3 : (now % 60000) * .004;
  const n = still ? 2 : SPECIAL_EXTRA_MAX;
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const t = (Math.floor(i / 2) + .5) / (n / 2);
    const phase = theta * p[4] + i * 1.37;
    let back, cross;
    if (staff) {
      // Different orbit pitches and radii: water fans, rock tumbles, frost
      // cuts across the forward edge, light rays and storm forks radiate.
      const orbit = 15 + 9 * t * p[2];
      back = (9 + 21 * t) * p[0] + cos(phase) * orbit * .56 - 12;
      cross = side * orbit * (.65 + .35 * sin(phase));
    } else {
      back = (12 + 29 * t) * p[0] - tip / k;
      cross = side * (4 + t * 7) * (1 + .4 * p[2]) + sin(phase) * 3;
    }
    const cell = i % 2 ? m.chips[i % 4] : p[5];
    const w = (staff ? 20 : 16) * p[0] * (1 - .32 * t) * k;
    fx.place(cell, x - k * (cos(aim) * back + sin(aim) * cross),
      y + k * (cos(aim) * cross - sin(aim) * back + p[3] * 8 * t * t),
      aim + side * (staff ? phase * .45 : .2 + t * .22) - (typeof cell === 'number' ? m.aim : 0),
      w, w * p[1], alpha * (.65 - t * .31));
  }
}

// Tactical effects are separate from the paid attacks. They accent only
// the actual radius/timing record, and never promise extra coverage.
export function paintSpecialField(fx, field, age, duration, still = motionReduced()) {
  const p = profile(field.elem);
  if (!p || !(age >= 0 && age < duration && field.radius > 0)) return;
  const m = WEAPON_MATTER[field.elem], u = age / duration;
  const healing = field.kind === 'heal', push = field.kind === 'pushback';
  const n = still ? 2 : push ? min(16, max(1, field.count || 16)) : SPECIAL_EXTRA_MAX;
  const opacity = min(1, (age + 8) / 80, (1 - u) * 2.5);
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + (healing || push || still ? 0 : u * 1.85);
    const progress = still ? .65 : u;
    const r = field.radius * (healing ? .38 + .18 * progress : push ? .08 + .9 * progress : .94 - progress * .58);
    const cell = push ? 'arrow' : healing ? m.chips[i % 4] : i % 2 ? m.chips[i % 4] : p[5];
    const w = (healing ? 8 : push ? 24 : 22) * (healing ? .9 : p[0]) * (1 - progress * .28);
    const angle = push ? a : healing ? -PI / 2 - m.aim : a + PI / 2 - (typeof cell === 'number' ? m.aim : 0);
    fx.place(cell, field.x + cos(a) * r,
      field.y + sin(a) * r - (healing ? 14 + progress * 27 : 0),
      angle, w, push ? w * 44 / 128 : w * (healing ? .8 : p[1]), opacity * (healing ? .52 : .64));
  }
}
