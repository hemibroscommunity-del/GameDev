#!/usr/bin/env node
/* ═══ v2.3.6962: A LOOK SHEET'S FRAME LIT, ON THE CPU (card LIT, PR 3) ═══
 *
 *   node tools/art/lit-preview.mjs <set> <sheet> [frame] [--out file.png] [--scale 4] [--own]
 *
 * Part 2's notes asked for it (docs/plan/census/LIT-2.md: "a part that tunes
 * again may want it in tools/art/"): one frame of a character sheet drawn
 * three times side by side -- flat, lit by the sun, and lit by a lantern at
 * its upper right -- with the look program's own arithmetic (litShape.js
 * litShade: the slope of the four heights round the point, the normal, the
 * bands of LIT.BAND_K, LIFT and SINK), from the shape tools/art/shape-bake.mjs
 * bakes (lookShapeOf), at the art's own colours (no look's recolour).  For
 * tuning the bake's numbers (shape-bake.mjs LOOK_SHAPE) by eye without a
 * browser.  `set` is `body` for the body's sheets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { lookShapeOf, SHAPE } from './shape-bake.mjs';
import { decodePng, encodePng } from '../png_raw.mjs';
import { LIT } from '../../src/rendering/litShape.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--out', '--scale'].includes(args[i - 1])));
const [set, sheet, frameArg] = pos;
if (!set || !sheet) { console.log('node tools/art/lit-preview.mjs <set> <sheet> [frame] [--out file.png] [--scale 4]'); process.exit(1); }
const frameI = Number(frameArg || 0);
const K = Number(opt('--scale', 4));
const out = opt('--out', path.join(ROOT, 'tools/qa/mp/out', 'lit-preview-' + set + '-' + sheet + '-' + frameI + '.png'));

const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const SUN = unit(LIT.SUN);
function shade(gx, gy, light) {
  const n = unit([-gx, gy, 1]);   /* the texture's v runs down; the screen's y up */
  let d = 0;
  if (light.sun) d += n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2] - SUN[2];
  if (light.lamp) {
    const l = unit([light.lamp[0], light.lamp[1], LIT.LAMP_Z]);
    d += n[0] * l[0] + n[1] * l[1] + n[2] * l[2] - l[2];
  }
  const st = Math.max(-2, Math.min(1, Math.floor(d * LIT.BAND_K + 0.5)));
  return 1 + st * (st > 0 ? LIT.LIFT : LIT.SINK);
}

const dir = set === 'body' ? path.join(ROOT, 'public/sprites/look') : path.join(ROOT, 'public/sprites/look', set);
const man = JSON.parse(fs.readFileSync(path.join(dir, 'roles.json'), 'utf8'));
const e = man.sheets[sheet];
const ds = e.ds || 1, W = e.w, n = e.h, bits = (e.bits != null ? e.bits : man.bits) === 8 ? 8 : 16;
const png = decodePng(path.join(dir, sheet + '.png'));
const px = png.data;
const col = (k) => {
  const s0 = (W * n + 2 * k) * 4, s1 = s0 + 4;
  return [px[s0], px[s0 + 1], px[s1], px[s1 + 1]];
};
const sh = await lookShapeOf(set, sheet, new Map(), { own: args.includes('--own') });   /* --own: the layer's own dome, not the body's (to compare) */
const [ax, ay, , , w, h] = e.cells[frameI];
const dW = W / ds;
/* a display texel's colour: the ds x ds box of its source pixels (premultiplied mean) */
const texel = (x, y) => {
  let r = 0, g = 0, b = 0, a = 0;
  for (let j = 0; j < ds; j++) for (let i = 0; i < ds; i++) {
    const q = ((y * ds + j) * W + x * ds + i) * 4;
    let k = bits === 8 ? px[q] : px[q] + 256 * px[q + 1];
    if (man.kind === 'shirt') k &= 255;   /* the tee's entry in the low byte */
    const c = col(k);
    r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
  }
  return a > 0 ? [r / a, g / a, b / a, a / (ds * ds)] : [0, 0, 0, 0];
};
const height = (qx, qy) => sh.bytes[Math.max(0, Math.min(sh.qh - 1, qy)) * sh.qw + Math.max(0, Math.min(sh.qw - 1, qx))];
const grad = (X, Y) => {
  const p = [X * 0.25 - 0.5, Y * 0.25 - 0.5];
  const fx = Math.floor(p[0]), fy = Math.floor(p[1]), f = [p[0] - fx, p[1] - fy];
  const h00 = height(fx, fy), h10 = height(fx + 1, fy), h01 = height(fx, fy + 1), h11 = height(fx + 1, fy + 1);
  const s = 1 / SHAPE.UNIT / 4;
  return [((h10 - h00) * (1 - f[1]) + (h11 - h01) * f[1]) * s, ((h01 - h00) * (1 - f[0]) + (h11 - h10) * f[0]) * s];
};
const lights = [null, { sun: true }, { lamp: [w * 0.9, h * 0.6] }];
const OW = w * K * lights.length + (lights.length - 1) * 8, OH = h * K;
const img = Buffer.alloc(OW * OH * 4);
for (let i = 0; i < img.length; i += 4) { img[i] = 54; img[i + 1] = 72; img[i + 2] = 52; img[i + 3] = 255; }
lights.forEach((L, li) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = texel(ax + x, ay + y);
    if (c[3] <= 0) continue;
    let m = 1;
    if (L) {
      let lamp = L.lamp ? [L.lamp[0] - x, L.lamp[1] - y] : null;
      if (lamp) lamp = [lamp[0], -lamp[1]];   /* to the lamp, screen y up */
      const g = grad(ax + x + 0.5, ay + y + 0.5);
      m = shade(g[0], g[1], { sun: L.sun, lamp });
    }
    const a = c[3] / 255;
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const o = ((y * K + j) * OW + li * (w * K + 8) + x * K + i) * 4;
      for (let ch = 0; ch < 3; ch++) img[o + ch] = Math.round(Math.min(255, c[ch] * m) * a + img[o + ch] * (1 - a));
    }
  }
});
fs.mkdirSync(path.dirname(out), { recursive: true });
encodePng(out, OW, OH, img);
console.log(out + ' (flat | sun | lantern; shares ' + (sh.base || 'its own') + ')');
