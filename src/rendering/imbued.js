/* v2.3.7151: each element has its own paintings. A row of the old matter
 * strip supplies the loose pieces. The six new cells share one small page.
 * Coordinates are in world pixels. Time comes from the animation or from
 * the current flight, so a missed frame never piles up extra particles. */
import { motionReduced } from '../game/contactPunch.js';
import { WEAPON_MATTER } from './elementAttack.js';

export const PAINT_RECTS = Object.freeze({
  blade: [0, 0, 192, 88], arrow: [192, 0, 128, 44], wake: [192, 44, 128, 44],
  orb: [0, 88, 88, 88], burst: [88, 88, 88, 88], spray: [176, 88, 144, 88],
});
export const CUT_STEPS = 16;
/* v2.3.7152: the painted page is still preloaded, but a Texture wrapper
 * for its exact region only exists when the renderer actually asks for it.
 * No async load or first-attack gap; a neutral weapon never makes cut cells. */
export function lazyPaintedRow(make) {
  const cache = Object.create(null);
  return function frameAt(name) {
    if (cache[name]) return cache[name];
    const rect = Object.hasOwn(PAINT_RECTS, name) ? PAINT_RECTS[name] : null;
    if (rect) return cache[name] = make(...rect);
    if (typeof name !== 'string' || !name.startsWith('cut')) return undefined;
    const n = Number(name.slice(3));
    if (!Number.isInteger(n) || n < 1 || n > CUT_STEPS || name !== 'cut' + n) return undefined;
    const [x, y, w, h] = PAINT_RECTS.blade;
    return cache[name] = make(x, y, w * n / CUT_STEPS, h);
  };
}

const { sin, cos, min, max, PI } = Math;
const clamp = t => min(1, max(0, t));
const TAU = 2 * PI;

// Turns per second, trail stretch, speed of shedding, crosswind, duration
// of the break. Fragments carry over the material's own drag and gravity.
function motion(spin, stretch, speed, width, life) {
  return { spin: spin * TAU, stretch, speed, width, life };
}
const flows = Object.freeze({
  flame: motion(.26, 1.18, 3.9, 4, .26),
  frost: motion(-.18, 1.02, 2.9, 4, .33),
  water: motion(.52, 1.07, 2.6, 6, .34),
  venom: motion(.06, .84, 1.9, 4, .39),
  stone: motion(.31, .76, 2.2, 6, .32),
  wind:  motion(1.04, 1.36, 3.4, 8, .33),
  flora: motion(-.12, 1.04, 1.7, 9, .43),
  storm: motion(-.36, 1.23, 4.8, 7, .21),
  dark:  motion(-.85, 1.12, 2.8, 9, .36),
  light: motion(.24, 1.24, 3.3, 6, .29),
});

export function shotElement(p) {
  // An explicit null on release belongs to the projectile, even after a swap.
  const key = p._projElem !== undefined ? p._projElem
    : p._releaseElem !== undefined ? p._releaseElem
    : p.element !== undefined ? p.element : p._fxElem;
  return typeof key === 'string' && Object.hasOwn(flows, key) ? key : null;
}

// The arc's open side faces the wielder. Reveal it along the cutting edge,
// then shed separate splinters tangentially. The crest crosses the aim at
// contact regardless of the attack direction or which hand led the cut.
export function paintCut(fx, elem, x, y, aim, ms, duration, contact, radius, turn) {
  if (!(ms >= 0 && ms < duration)) return;
  const still = motionReduced();
  const f = flows[elem], m = WEAPON_MATTER[elem];
  const span = min(contact, duration - contact) * .84;
  const progress = clamp(.5 + (ms - contact) / (2 * span));
  const opacity = min(1, (ms + 6) / 54, (duration - ms) / 94);
  const release = clamp((ms - contact) / (duration - contact));
  const n = still ? CUT_STEPS : max(1, Math.round(progress * CUT_STEPS));
  const part = n / CUT_STEPS;
  const dx = cos(aim), dy = sin(aim);
  const length = radius * 2.13;
  const front = radius * (.7 + (still ? 0 : release * .23));
  const along = turn * length * (part - 1) / 2;
  fx.place('cut' + n, x + front * dx - along * dy, y + front * dy + along * dx,
    aim + PI / 2, turn * length * part, radius * .83, opacity * (still ? .62 : .52 - .31 * release));
  if (still) return;
  // Break up the straight edge of each reveal with a comet of the same
  // material. Follow the tangent of the painted arch, fading at its tips.
  if (n < CUT_STEPS) {
    const s = 2 * part - 1;
    const crest = front + radius * (.19 - .56 * s * s);
    const tangent = aim + turn * (PI / 2 + Math.atan(s * 1.05));
    const tip = turn * s * length * .5;
    const scale = radius * sin(PI * part);
    fx.place('wake', x + crest * dx - tip * dy - cos(tangent) * scale * .12,
      y + crest * dy + tip * dx - sin(tangent) * scale * .12,
      tangent, scale * .72, scale * .31, opacity * .72);
  }
  for (let i = 0; i < 10; i++) {
    const q = (i + .5) / 10;
    const age = (ms - contact - (q * 2 - 1) * span) * .001;
    if (age < 0 || age > .23) continue;
    const t = age / .23;
    const a = aim + turn * (q * 2 - 1) * 1.14;
    const ca = cos(a), sa = sin(a);
    const outward = elem === 'dark' ? -t * 18 : (8 + i % 3 * 6) * t;
    const r = radius * (i % 2 ? .94 : 1.02) + outward;
    const sweep = turn * (1 - Math.exp(-age * (3 + m.drag))) * (8 + i % 4 * 3);
    const fall = .5 * m.gravity * age * age;
    // The arm pulls sheets out of the edge at different times. They
    // fragment and drift through world space while the thin cut recedes.
    if (i % 2) {
      const trail = a + turn * PI / 2;
      const len = radius * (.25 + t * .62) * f.stretch;
      fx.place('spray', x + ca * (r - 4) - sa * sweep, y + sa * (r - 4) + ca * sweep + fall,
        trail + turn * (.15 - t * .6), len, len * .59, opacity * sin(PI * t) * .86);
    }
    const w = (i % 3 ? .49 : .72) * m.size * (1 - t * .55);
    const angle = elem === 'flame' ? ca * .4 : a + turn * PI / 2 - m.aim + age * f.spin;
    fx.place(m.chips[i % 4], x + ca * r - sa * sweep, y + sa * r + ca * sweep + fall,
      angle, w, w, min(.84, (1 - t) * 2.1) * opacity);
  }
}

// A flame sheds upward in world space even on a downward shot. Viscous
// droplets hang and fall, stone chips tumble, and the void pulls inward.
// The shared wake is also used behind the snowman's own painted snowball.
export function paintWake(fx, elem, x, y, a, k, alpha, now, bow = false, tip = 0) {
  const f = flows[elem], m = WEAPON_MATTER[elem];
  const dx = cos(a), dy = sin(a);
  const still = motionReduced();
  const time = still ? 0 : now * .001;
  const beat = time * f.speed;
  const size = k * f.stretch * (bow ? 36 : 32);
  const offset = (bow ? 0 : 5) * k + size * .44 - tip;
  const flap = sin(beat * 4) * .075;
  fx.place('wake', x - dx * offset, y - dy * offset,
    a + flap, size, k * (bow ? 10 : 15) * (1 + flap), alpha * (bow ? .51 : .64));
  // This second strand is made from droplets and torn filaments with
  // transparent gaps. Move its tail, keeping the point on the missile.
  const len = size * (1.27 + flap * 2), flow = a - 1.55 * flap;
  const front = tip + (bow ? 1 : 6) * k;
  fx.place('spray', x + dx * front - cos(flow) * len * .45, y + dy * front - sin(flow) * len * .45,
    flow, len, k * (bow ? 21 : 28) * (1 - flap), alpha * .95);
  if (still) return;
  for (let i = 0; i < 4; i++) {
    const t = (beat + i * .25) % 1;
    const side = i % 2 ? 1 : -1;
    let back = (bow ? 2 - tip / k : 5) + t * (bow ? 55 : 39) * f.stretch;
    let cross = side * f.width * (1 + .5 * t);
    let fall = m.gravity * .024 * t * t;
    let rot = a - m.aim + side * t * 4;
    let w = m.size * (i % 2 ? .56 : .38) * (1 - .48 * t);
    let h = w;
    switch (elem) {
      case 'flame': fall -= t * 12; rot = sin(beat * 5 + i) * .32; h *= 1.42; break;
      case 'water': cross *= 1 + .54 * sin(t * TAU); h *= 1 + t * .5; rot = -side * .38; break;
      case 'frost': rot = a - m.aim + side * .17; cross *= .45 + t; break;
      case 'stone': fall *= 1.65; rot += side * t * 5; break;
      case 'venom': fall *= 1.48; rot = 0; h *= 1 + t; break;
      case 'flora': cross *= cos(2 * PI * t + i); h *= .38 + .62 * Math.abs(cos(t * 8)); break;
      case 'storm': rot = a - m.aim + side * .45 * sin(beat * 7); w *= 1.7; h = w; fall = 0; break;
      case 'wind': cross *= cos(t * TAU + beat); fall = 0; rot = a + .26 * sin(t * TAU); break;
      case 'dark': back = 49 - t * 38; cross *= (1 - t) * cos(t * TAU); break;
      case 'light': cross *= .55 + t * 1.6; rot = a - m.aim; fall = 0; break;
    }
    fx.place(m.chips[i], x - k * (dx * back + dy * cross), y + k * (dx * cross - dy * back + fall),
      rot, w * k, h * k, alpha * min(1, t * 9, (1 - t) * 3) * .91);
  }
}

export function paintFlight(fx, elem, p, a, alpha, now, length, anchor, k, shaft) {
  const bow = !(p.isStaff || p._isStaffProj);
  const x = p._renderX + (p._fxResX || 0), y = p._renderY + (p._fxResY || 0);
  if (!p.planting && !p.stuckIn && !p._held) paintWake(fx, elem, x, y, a, k, alpha, now, bow, bow ? (1 - anchor) * length : 0);
  if (bow) {
    // Preserve the pine arrow's pivot and tip. The extra length of a heavy
    // arrow extends behind the point, so a hit never appears premature.
    const w = length * k, shift = (1 - anchor) * length - w * .5;
    const cx = x + cos(a) * shift, cy = y + sin(a) * shift;
    if (shaft) fx.place(shaft, cx, cy, a, w, w * shaft.height / shaft.width, alpha);
    fx.place('arrow', cx, cy, a, w, w * 44 / 128, alpha);
    return;
  }
  const time = motionReduced() ? 0 : now * .001;
  const rot = time * flows[elem].spin;
  const roll = elem === 'water' || elem === 'venom' ? .05 * sin(time * 19) : 0;
  const d = 23 * k;
  fx.place('orb', x, y, rot, d * (1 + roll), d * (1 - roll), alpha);
}

export function paintBreak(fx, b, t) {
  const f = flows[b.elem];
  const u = t / f.life;
  if (!(u >= 0 && u < 1)) return;
  const still = motionReduced();
  const spread = still ? .64 : b.elem === 'dark' ? 1 - u * u : 1 - (1 - u) ** 3;
  const size = (17 + 26 * spread) * (b.big ? 1.34 : b.crit ? 1.17 : 1) * (b.enemy ? .9 : 1);
  const lift = still ? 0 : b.elem === 'flame' ? -u * 14 : b.elem === 'stone' ? u * 6 : 0;
  fx.place('burst', b.ex, b.ey - b.ez + lift, b.ang + (still ? 0 : f.spin * t * .7),
    size, size, (still ? .45 : .74) * min(1, (1 - u) * 1.65));
  if (still) return;
  // Shear away from the blade, pierce forward from the arrow, break
  // radially from a cast. Each wisp stretches, then falls apart.
  const n = b.weapon === 'bolt' ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = b.ang + (n === 4 ? i * PI / 2 : (i - 1) * (b.weapon === 'arrow' ? .56 : 1.38));
    const r = spread * size * (i % 2 ? .42 : .57);
    const len = size * (.92 - .43 * u);
    fx.place('spray', b.ex + r * cos(a), b.ey - b.ez + lift + r * sin(a) * .82,
      a + u * f.spin * .045, len, len * .61, (1 - u) * .78);
  }
}
