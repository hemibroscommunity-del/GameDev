/* ═══ v2.3.7085 (card ART, part 5): A GROUND'S A AND B ON ONE SHARED PALETTE ═══
 *
 * The owner, 2026-12-02, of the remade grounds' colours: *"Shared 128"*
 * Shown what it costs the phone: *"Ok do 96"* (bible.js PIXEL.groundPairColours).
 * The Ground Studio cuts a ground's A and B, made from now on, to ONE
 * palette (public/tools/style/process.js pairPalette, PIXEL.groundPairColours),
 * so each picture may use all of it and the pair holds no more colours than
 * two pictures of 64 do today -- what keeps the game's ground pieces colour
 * numbers on the graphics chip (public/tools/world/core/piecePalette.js).
 * This pins the cut without a browser (the Studio itself:
 * tools/qa/ground-studio.mjs section 5b):
 *
 *   1. the numbers: a pair shares groundPairColours, a picture made before
 *      keeps ownColours (64);
 *   2. two rich pictures cut together: A and B TOGETHER hold the pair's
 *      number or fewer, and each uses more than 64 (the point of it);
 *   3. a planted fault goes red: the same pair cut apart, each on the pair's
 *      number of its own, holds more than the pair's number, and the check
 *      that passes (2) fails it;
 *   4. one version made again against the other's file: every one of the old
 *      file's colours is kept exactly, the old pixels are not touched, and the
 *      pair still holds the pair's number or fewer;
 *   5. the same pictures, the same palette (the Studio cuts again on every
 *      load, and a reload must give the same pixels);
 *   6. a real pair of the game (the commons), softened back toward full colour
 *      and cut: within the pair's number.
 *
 * Imports nothing from server/src (a tools-only check, the fast lane).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pairPalette, ownPalette, mapPixels, coloursOf } from '../../public/tools/style/process.js';
import { PIXEL } from '../../public/tools/style/bible.js';
import { decodePNG } from '../../tools/world/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fails = 0;
const check = (name, ok, info) => { if (ok) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name, info === undefined ? '' : JSON.stringify(info)); } };

const PAIR = PIXEL.groundPairColours, OWN = PIXEL.ownColours;
const N = 256;   /* a small picture: quick, and plenty of colours */

/* a rich picture: smooth hues and a deterministic grain, thousands of colours */
function richPicture(seed, hue) {
  const d = new Uint8ClampedArray(N * N * 4);
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return s / 4294967296; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, g = rnd() * 40;
    d[i] = hue[0] + 60 * Math.sin(x / 23) + g;
    d[i + 1] = hue[1] + 50 * Math.cos(y / 17) + g;
    d[i + 2] = hue[2] + 40 * Math.sin((x + y) / 31) + g;
    d[i + 3] = 255;
  }
  return { d, w: N, h: N };
}
const cut = (p, pal) => { const d = new Uint8ClampedArray(p.d); mapPixels(d, p.w, p.h, pal); return { d, w: p.w, h: p.h }; };
const colourSet = (...ps) => { const u = new Set(); for (const p of ps) for (const c of coloursOf(p.d, 1 << 20) || []) u.add(c.join()); return u; };
/* THE CHECK: a ground's pair holds the pair's number or fewer */
const pairHolds = (a, b) => colourSet(a, b).size <= PAIR;

/* 1. the numbers */
/* (the size is the owner's: a shared 128 asked, then, shown its cost, "Ok do 96" -- bible.js) */
check(`1: a ground's pair made from now on shares ${PAIR}, more than the ${OWN} a picture made before keeps, and no more than 2 x ${OWN}`,
  OWN === 64 && Number.isInteger(PAIR) && PAIR > OWN && PAIR <= 2 * OWN, { PAIR, OWN });

/* 2. two rich pictures cut together */
const A = richPicture(1, [110, 150, 70]), B = richPicture(2, [120, 140, 80]);
const pal = pairPalette([A, B], PAIR);
const a2 = cut(A, pal), b2 = cut(B, pal);
const nA = colourSet(a2).size, nB = colourSet(b2).size, nAB = colourSet(a2, b2).size;
check(`2: A and B cut together hold ${PAIR} or fewer between them`, pal.length <= PAIR && pairHolds(a2, b2), { pal: pal.length, nAB });
check(`2b: ...and each picture uses more than the ${OWN} a picture keeps today`, nA > OWN && nB > OWN, { nA, nB });

/* 3. a planted fault: the pair cut APART, each on PAIR of its own */
const aF = cut(A, ownPalette(A.d, N, N, PAIR)), bF = cut(B, ownPalette(B.d, N, N, PAIR));
const nF = colourSet(aF, bF).size;
check(`3: a planted fault (each cut apart on ${PAIR} of its own) goes red: the pair holds ${nF}`, !pairHolds(aF, bF) && nF > PAIR, { nF });

/* 4. one version made again against the other's file */
const oldB = cut(B, ownPalette(B.d, N, N, OWN));           /* today's file: 64 of its own */
const oldBytes = Buffer.from(oldB.d);
const fixed = coloursOf(oldB.d, 256);
const palA = pairPalette([A], PAIR, fixed);
const a4 = cut(A, palA);
const keys = new Set(palA.map((c) => c.join()));
check('4: every colour of the version not made again is kept exactly', fixed.length > 0 && fixed.length <= OWN && fixed.every((c) => keys.has(c.join())), { fixed: fixed.length, pal: palA.length });
check('4b: ...its pixels are not touched', Buffer.from(oldB.d).equals(oldBytes));
check(`4c: ...and the new one with it hold ${PAIR} or fewer, the new one using more than ${OWN}`, palA.length <= PAIR && pairHolds(a4, oldB) && colourSet(a4).size > OWN,
  { pal: palA.length, pair: colourSet(a4, oldB).size, a: colourSet(a4).size });

/* 5. deterministic */
const again = pairPalette([A, B], PAIR);
check('5: the same pictures make the same palette (a reload gives the same pixels)', JSON.stringify(again) === JSON.stringify(pal));

/* 6. a real pair of the game, softened back toward full colour */
function soften(t) {
  const { w, h } = t, src = t.data, out = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = (((y + dy + h) % h) * w + ((x + dx + w) % w)) * 4;
      r += src[i]; g += src[i + 1]; b += src[i + 2];
    }
    const o = (y * w + x) * 4;
    out[o] = r / 9; out[o + 1] = g / 9; out[o + 2] = b / 9; out[o + 3] = 255;
  }
  return { d: out, w, h };
}
const real = ['A', 'B'].map((v) => soften(decodePNG(fs.readFileSync(path.join(ROOT, `public/world/ground/commons-${v}.png`)))));
const rp = pairPalette(real, PAIR);
const r6 = real.map((p) => cut(p, rp));
check(`6: the game's commons, softened and cut as a pair, holds ${PAIR} or fewer`, pairHolds(r6[0], r6[1]), { n: colourSet(r6[0], r6[1]).size });

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nground-pair: all passed');
