/* ═══ v2.3.7093 (card ART, part 9): A GROUND'S SECOND VERSION, FROM ITS FIRST ═══
 *
 * The owner, 2026-12-03: a script may make each ground's second version
 * (*"Go recommended"*).  public/tools/style/process.js secondVersionPixels
 * makes B from A's seamless tile, mirrored left to right and shifted with a
 * wrap; the Ground Studio's "Make B from A" uses it (public/tools/ground/
 * app.js makeSecondVersion; in a browser: tools/qa/ground-studio.mjs 5c).
 *
 *   1. B holds exactly A's colours (the pair's palette is A's);
 *   2. B is as seamless as A: every pair of side-by-side and of stacked
 *      pixels A has (its wrap included), B has, as many times -- no new seam;
 *   3. never flipped top to bottom: a picture lit from above stays lit from
 *      above (each of B's rows is one of A's rows, mirrored);
 *   4. B differs from A where it lies (the game mixes them so the repeat does
 *      not show): on the game's grass, few pixels the same;
 *   5. the planted fault: a picture flipped top to bottom fails 3.
 *
 * Imports nothing from server/src (a tools-only check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { secondVersionPixels, coloursOf } from '../../public/tools/style/process.js';
import { decodePNG } from '../../tools/world/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fails = 0;
const check = (name, ok, info) => { if (ok) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name, info === undefined ? '' : JSON.stringify(info)); } };

const png = decodePNG(fs.readFileSync(path.join(ROOT, 'public/world/ground/commons-A.png')));
const A = png.data || png.rgba || png.pixels, w = png.width, h = png.height;
const B = secondVersionPixels(A, w, h);

/* 1 */
const set = (d) => new Set((coloursOf(d, 1 << 20) || []).map((c) => c.join()));
const ca = set(A), cb = set(B);
check(`1: B holds exactly A's colours (${ca.size})`, ca.size === cb.size && [...cb].every((c) => ca.has(c)), { a: ca.size, b: cb.size });

/* 2: the multiset of neighbour pairs, unordered, wrap included */
function pairs(d) {
  const m = new Map();
  const px = (x, y) => { const i = (((y + h) % h) * w + ((x + w) % w)) * 4; return (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    for (const [p, q, t] of [[px(x, y), px(x + 1, y), 'h'], [px(x, y), px(x, y + 1), 'v']]) {
      const k = t + (p < q ? p + ',' + q : q + ',' + p);
      m.set(k, (m.get(k) || 0) + 1);
    }
  }
  return m;
}
const pa = pairs(A), pb = pairs(B);
let same = pa.size === pb.size;
if (same) for (const [k, n] of pa) if (pb.get(k) !== n) { same = false; break; }
check(`2: B is as seamless as A: the same ${pa.size} kinds of neighbouring pixels, as many times each`, same, { a: pa.size, b: pb.size });

/* 3: each row of B is a row of A, mirrored, in order */
const W8 = 64;   /* a small picture lit from above: quick */
const lit = new Uint8ClampedArray(W8 * W8 * 4);
for (let y = 0; y < W8; y++) for (let x = 0; x < W8; x++) { const i = (y * W8 + x) * 4, v = 250 - y * 3 + ((x * 7 + y * 13) % 11); lit[i] = v; lit[i + 1] = v; lit[i + 2] = v * 0.6; lit[i + 3] = 255; }
check('3: never flipped top to bottom: every row of B is a row of A, mirrored, in A\'s order', (() => {
  const B8 = secondVersionPixels(lit, W8, W8);
  return rowsIn(lit, B8, W8, W8);
})());
function rowsIn(src, out, W, H) {
  const key = (d, y) => { const r = []; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; r.push(d[i] + '.' + d[i + 1]); } return r; };
  const rowsA = []; for (let y = 0; y < H; y++) rowsA.push(key(src, y).join());
  let prev = null;
  for (let y = 0; y < H; y++) {
    const back = key(out, y).reverse();
    let found = -1;
    for (let s = 0; s < W && found < 0; s++) { const k = back.slice(s).concat(back.slice(0, s)).join(); const j = rowsA.indexOf(k); if (j >= 0) found = j; }
    if (found < 0) return false;
    if (prev != null && found !== (prev + 1) % H) return false;
    prev = found;
  }
  return true;
}

/* 4 */
let eq = 0;
for (let i = 0; i < A.length; i += 4) if (A[i] === B[i] && A[i + 1] === B[i + 1] && A[i + 2] === B[i + 2]) eq++;
const share = eq / (w * h);
check(`4: B differs from A where it lies: ${(share * 100).toFixed(1)}% of pixels the same (the game's grass)`, share < 0.2, share);

/* 5: planted faults */
const flipped = new Uint8ClampedArray(lit.length);
for (let y = 0; y < W8; y++) flipped.set(lit.subarray((W8 - 1 - y) * W8 * 4, (W8 - y) * W8 * 4), y * W8 * 4);
check('5: a picture flipped top to bottom fails the rows check', !rowsIn(lit, secondVersionPixels(flipped, W8, W8), W8, W8));

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nground-second: all passed');
