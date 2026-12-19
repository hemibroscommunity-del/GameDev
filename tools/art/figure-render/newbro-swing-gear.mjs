#!/usr/bin/env node
/* v2.3.7169 • Step 12, sword. Run from the repo root with Node 22 and
   ImageMagick 7 (JPEG decoding only). --check compares all 15 sheets.
   A supplies the depth mask for B and C. The shirt comes from D. Leave
   the skin and weapon to the existing recolourable body and blade.
   Nothing here runs in the client. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { FACINGS, SHEET } from '../../../src/rendering/newBroSwing.js';
import { ROLES } from '../../../src/rendering/newBroRoles.js';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { labelMask } from '../../../public/tools/style/process.js';
import { reduce256 } from '../../../public/tools/style/quant256.js';
import { encodeIndexedPng } from '../../../public/tools/world/core/png8.js';

const ART = 'public/sprites/newbro';
const SRC = 'docs/design/owner-2026-12-08-mannequin';
/* Registration against swing-strip-<dir>.jpg. Total width, height, scale
   from newbro-swing.py, then the source (x,y) mapping to (mid,foot+0.5)
   of each finished cell. The figures aren't equally spaced. In the south
   strip several sword tips actually cross into the next figure. */
const FIT = {
  south: [3328, 1248, .1276, [[238.75,1187.75],[650,1191.75],[1068.25,1193],[1485,1193],[1903.75,1188],[2318.75,1180.75],[2739.5,1183.75],[3151.25,1187]]],
  southwest: [4096, 1024, .1437, [[274.75,964],[775.75,965],[1306,964],[1823.75,964.25],[2322.75,965],[2811,965],[3352.75,964.25],[3859,964]]],
  east: [4096, 1024, .1527, [[225.25,934.25],[760.5,934.5],[1224.75,933.25],[1686,933.5],[2206,932.5],[2782,931.75],[3228.5,933.5],[3776.5,933.5]]],
  northeast: [4096, 1024, .1486, [[223,962.25],[742.5,964.25],[1246.25,963.25],[1765,962.25],[2276,963.25],[2847.25,963.25],[3304.5,962.25],[3803.5,962.25]]],
  north: [4454, 928, .1755, [[288.5,878.5],[843.75,881.75],[1396,883.5],[1964,884.5],[2528.5,875.75],[3082,874.75],[3625,875.75],[4184.5,878.5]]],
};

function source(dir, kind) {
  const file = SRC + '/swing-' + dir + '-arm-' + kind + '-gemini.jpg';
  const bytes = execFileSync('magick', [file, '-depth', '8', 'ppm:-'], { maxBuffer: 24 << 20 });
  const match = /^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(bytes.toString('ascii', 0, 64));
  if (!match) throw Error('Bad JPEG decode for ' + file);
  const w = +match[1], h = +match[2], data = bytes.subarray(match[0].length);
  const [width, height, k] = FIT[dir];
  if (data.length !== w * h * 3 || Math.abs(w * height / width - h) > 1) throw Error('Check aspect ratio of ' + file);
  return { data, w, h, sx: w / width, sy: h / height, k };
}

/* Area sample each file in its own coordinates. A and D are sometimes
   half the resolution of the separate pieces. Reject white paper and
   magenta before averaging so neither colour bleeds into equipment. */
function sample(im, cx, cy, mode) {
  const { data, w, h, sx, sy, k } = im;
  const x0 = (cx - .5 / k) * sx, x1 = (cx + .5 / k) * sx;
  const y0 = (cy - .5 / k) * sy, y1 = (cy + .5 / k) * sy;
  let sum = 0, red = 0, green = 0, blue = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < y1 && y < h; y++) {
    const dy = Math.min(y + 1, y1) - Math.max(y, y0);
    for (let x = Math.max(0, Math.floor(x0)); x < x1 && x < w; x++) {
      const p = 3 * (y * w + x), r = data[p], g = data[p + 1], b = data[p + 2];
      const weight = dy * (Math.min(x + 1, x1) - Math.max(x, x0));
      if (mode === 'skin') {
        if (r - g > 25 && r - b > 36) sum += weight;
        continue;
      }
      if (Math.min(r, g, b) > 235) continue;
      if (mode === 'shirt' && (Math.max(r, g, b) - Math.min(r, g, b) > 32 || r - g > 16)) continue;
      sum += weight;
      red += r * weight; green += g * weight; blue += b * weight;
    }
  }
  const cover = sum / ((x1 - x0) * (y1 - y0));
  if (mode === 'skin') return cover;
  if (cover < .43) return null;
  if (mode === 'shirt') {
    const v = Math.min(255, Math.round((red + 2 * green + blue) / (4 * sum) * 1.18));
    return [v, v, v];
  }
  return [red / sum, green / sum, blue / sum];
}

function cell(dir, i, src, body) {
  const { w, h, n, mid, foot } = SHEET[dir];
  const [W, , k, anchors] = FIT[dir], [cx, cy] = anchors[i];
  const layers = { chest: [], legs: [], shirt: [] };
  const roles = ROLES['swing-' + dir].roles;
  const role = [], skinInFront = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = y * w + x;
    const index = body.idx[y * w * n + i * w + x];
    role[q] = body.alpha[index] ? +roles[index] : -1;
    const X = cx + (x + .5 - mid) / k, Y = cy + (y - foot) / k;
    if (X < i * W / n || X >= (i + 1) * W / n) continue;
    skinInFront[q] = role[q] === 1 && sample(src.a, X, Y, 'skin') >= .4;
    layers.chest[q] = sample(src.chest, X, Y, 'chest');
    layers.legs[q] = sample(src.legs, X, Y, 'legs');
    layers.shirt[q] = sample(src.shirt, X, Y, 'shirt');
  }

  const top = Math.floor(layers.chest.findIndex(Boolean) / w);
  const waist = Math.floor(layers.legs.findIndex(Boolean) / w);
  /* An isolated white highlight in B or C is steel, not paper. Do this
     before cutting around the chin, arms and hands visible in A. */
  for (const metal of [layers.chest, layers.legs]) {
    const holes = Uint8Array.from(role, (_, q) => !metal[q]);
    const { parts, lab } = labelMask(holes, w, h);
    for (let q = 0; q < w * h; q++) {
      if (skinInFront[q]) metal[q] = null;
      else if (holes[q] && parts[lab[q]].n <= 6) metal[q] = [240, 240, 238];
    }
  }
  const cloth = Uint8Array.from(role, (_, q) => layers.shirt[q]?.[0] > 90);
  const near = [-w - 1, -w, -w + 1, -1, 0, 1, w - 1, w, w + 1];
  for (let q = 0; q < w * h; q++) {
    const y = Math.floor(q / w);
    if (y < top || y > waist + 13 || role[q] === 3 || !near.some(d => cloth[q + d])) layers.shirt[q] = null;
  }
  for (const [kind, pixels] of Object.entries(layers)) {
    const { parts, lab } = labelMask(pixels, w, h);
    for (let q = 0; q < lab.length; q++) {
      const part = parts[lab[q]];
      if (!part) continue;
      if (part.n < 9 || (kind === 'shirt' && (part.n < 16 || part.y0 > waist + 3))) pixels[q] = null;
    }
  }
  /* The original trousers and shoes can be any colour. Carry the
     greaves' dark outline over any exposed hem in the base silhouette. */
  for (let q = waist * w; q < w * h; q++) {
    if (role[q] === 2 || role[q] === 3) layers.legs[q] ??= [34, 31, 39];
  }
  return layers;
}

for (const dir of FACINGS) {
  const { w, h, n } = SHEET[dir];
  const body = await decodePng8(readFileSync(ART + '/swing-' + dir + '.png'));
  if (!body || body.w !== w * n || body.h !== h || FIT[dir][3].length !== n) throw Error('Check registration for ' + dir);
  const src = Object.fromEntries(['a', 'chest', 'legs', 'shirt'].map(kind => [kind, source(dir, kind)]));
  const cells = Array.from({ length: n }, (_, i) => cell(dir, i, src, body));
  for (const layer of ['chest', 'legs', 'shirt']) {
    const rgba = new Uint8ClampedArray(w * n * h * 4);
    cells.forEach((c, i) => {
      if (c[layer].filter(Boolean).length < 180) throw Error('Missing ' + layer + ' at ' + dir + ' frame ' + i);
      c[layer].forEach((rgb, q) => {
        if (rgb) rgba.set([...rgb, 255], 4 * (Math.floor(q / w) * w * n + i * w + q % w));
      });
    });
    const { idx, pal } = reduce256(rgba, w * n, h);
    const bytes = await encodeIndexedPng(idx, pal, w * n, h);
    const file = ART + '/gear/' + layer + '/swing-' + dir + '.png';
    if (process.argv.includes('--check')) {
      if (!readFileSync(file).equals(bytes)) throw Error('Stale ' + file);
    } else writeFileSync(file, bytes);
    console.log(file, bytes.length);
  }
}
