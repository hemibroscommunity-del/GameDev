/* Four white masks share one texture. A punch of light at the point of
 * contact, a blade edge, a splinter and a broken pressure wave. */
import { motionReduced } from '../game/contactPunch.js';

export function paintStrikeAtlas(c) {
  c.translate(64, 64);
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 62);
  halo.addColorStop(0, '#fff');
  halo.addColorStop(.28, 'rgba(255,255,255,.65)');
  halo.addColorStop(.56, 'rgba(255,255,255,.19)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = halo;
  c.fillRect(-62, -62, 124, 124);
  c.fillStyle = '#fff';
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    c.lineTo(i % 2 ? 33 : 61, 0);
    c.quadraticCurveTo(12, 3, 11, 5);
    c.rotate(Math.PI / 4);
  }
  c.closePath();
  c.fill();
  c.translate(128, 0);
  c.beginPath();
  c.moveTo(-62, 39);
  c.bezierCurveTo(-21, -51, 32, -29, 62, 17);
  c.bezierCurveTo(28, -10, -3, 51, -62, 39);
  c.moveTo(-45, -4);
  c.quadraticCurveTo(-4, -65, 51, -9);
  c.quadraticCurveTo(-4, -50, -45, -4);
  c.fill();
  c.translate(128, 0);
  c.beginPath();
  c.moveTo(-62, 0);
  c.lineTo(26, -51);
  c.lineTo(61, 2);
  c.lineTo(22, 49);
  c.fill();
  c.translate(128, 0);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(0, 0, 55, 0, 1.86);
    c.bezierCurveTo(8, 39, 54, 43, 55, 0);
    c.fill();
    c.beginPath();
    c.arc(0, 0, 61, .28, 1.2);
    c.arc(0, 0, 59, 1.2, .28, true);
    c.fill();
    c.rotate(2 * Math.PI / 3);
  }
}

const ACCENTS = {
  __proto__: null,
  flame: 0xff7938, frost: 0x94f5ff, water: 0x52beff, venom: 0xb6ff52,
  stone: 0xf9b480, wind: 0xa6ffef, flora: 0x58f298, storm: 0xb69aff,
  dark: 0xc678ff, light: 0xffef88,
};
export const STRIKE_LIFE = .24;

/* One pool slot per direct contact. An ordinary weapon has no element,
 * so the weapon itself marks an occupied slot. */
export function rememberStrike(b, rec) {
  if (rec.prop || rec.bld || rec.death) return false;
  if (rec.weapon !== 'sword' && rec.weapon !== 'arrow' && rec.weapon !== 'bolt') return false;
  b.id = rec.id;
  b.t0 = rec.t0;
  b.elem = rec.elem;
  b.weapon = rec.weapon;
  b.ang = rec.ang;
  b.side = rec.side;
  b.ex = rec.ex;
  b.contactY = rec.contactY;
  b.ez = rec.ez;
  b.ey = rec.contactY == null ? rec.ey : rec.contactY + rec.ez;
  b.strike = rec.strike;
  b.crit = rec.crit;
  b.big = rec.big;
  b.heavy = rec.heavy;
  return true;
}

/* World pixels, seconds since the accepted hit. The arrow follows the
 * shaft. A cut sweeps tangentially in the direction the blade turned.
 * The bolt's wave and splinters radiate from the visible orb. */
export function drawStrike(fx, b, t) {
  if (!(t >= 0 && t < STRIKE_LIFE)) return;
  const x = b.ex, y = b.contactY ?? b.ey - b.ez;
  const bolt = b.weapon === 'bolt', sword = b.weapon === 'sword';
  const hue = ACCENTS[b.elem] || (bolt ? 0x83dfff : 0xffb948);
  const power = b.crit ? 1.4 : b.big ? 1.25 : b.heavy ? 1.14 : 1;
  const turn = b.side || (Math.cos(b.ang) < 0 ? 1 : -1);
  const angle = sword ? b.ang + turn * 1.13 : b.ang;
  const u = t / STRIKE_LIFE, travel = 1 - (1 - u) ** 3;
  // One coloured point. Never stack a second full-white burst over it.
  // Reduced motion keeps the direction and removes the spray and expansion.
  if (motionReduced()) {
    fx.place(bolt ? 3 : sword ? 1 : 2, x, y, angle, 18, bolt ? 18 : 7, .34 * (1 - u), hue);
    return;
  }
  const flash = 1 - t / .14;
  if (flash > 0) {
    const size = (16 + 7 * Math.sin(flash * Math.PI)) * power;
    fx.place(0, x, y, angle, size, size, .48 * flash, hue);
  }
  if (bolt) {
    const diameter = (9 + travel * 44) * power;
    fx.place(3, x, y, angle + travel * 1.2, diameter, diameter, .66 * (1 - u), hue);
  } else if (t < .155) {
    const fade = 1 - t / .155;
    const d = travel * (sword ? 12 : 8) * power;
    const cx = x + Math.cos(angle) * d, cy = y + Math.sin(angle) * d;
    const w = (sword ? 42 : 22) * (1 + travel * .52) * power;
    const h = (sword ? 16 : 8) * power * fade;
    fx.place(sword ? 1 : 2, cx, cy, angle, w, h, .74 * fade, hue);
  }
  if (!t) return; // Let fragments separate before they become visible.
  const count = (bolt ? 6 : 4) + (b.crit ? 2 : 0);
  for (let i = 0; i < count; i++) {
    const step = (i + .5) / count;
    const a = angle + (bolt ? step * Math.PI * 2 : (step - .5) * (sword ? 1.95 : 1.13));
    const d = travel * (14 + ((i * 11 + b.id * 7) % 19)) * power;
    const length = (1 - u) * (i % 2 ? 9 : 15) * power;
    fx.place(2, x + Math.cos(a) * d, y + Math.sin(a) * d + 5 * u * u,
      a, length, (1 - u) * 4 * power, Math.min(1, t / .035) * .7 * (1 - u * u), hue);
  }
}
