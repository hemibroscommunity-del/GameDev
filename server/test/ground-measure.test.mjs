/* ═══ v2.3.7095 (card ART, part 8): DOES A GROUND PICTURE TAKE THE GAME'S LIGHT? ═══
 *
 * public/tools/style/groundMeasure.js reads a ground picture as the trial
 * read the owner's painted meadow (docs/plan/census/ART-paintedground.md):
 * its light and dark, the share that takes a step of the game's light, and
 * whether its detail runs one way.  The Ground Studio shows its verdict on a
 * new picture's card; tools/art/ground-measure.mjs reads files.
 *
 *   1. its gate is LIT's (src/rendering/litShape.js GROUND_GATE): a change
 *      there changes what "takes the light" means here, in the same PR;
 *   2. today's grass (commons-A) reads as the trial measured it (about 0.11
 *      and 35%) and takes the light;
 *   3. the same grass softened (box blurs, as a soft painting is) reads too
 *      flat: the planted fault, the verdict turns;
 *   4. a grain that runs diagonally is said to run one way; one that runs up
 *      and down (blades of grass) is not;
 *   5. a picture's accents (small far-off colours) are counted.
 *
 * Imports nothing from server/src (a tools-only check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureGround, measureWords, LIT_GATE, FLAT_SPREAD, FLAT_LIT } from '../../public/tools/style/groundMeasure.js';
import { decodePNG } from '../../tools/world/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fails = 0;
const check = (name, ok, info) => { if (ok) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name, info === undefined ? '' : JSON.stringify(info)); } };

/* 1 */
const lit = fs.readFileSync(path.join(ROOT, 'src/rendering/litShape.js'), 'utf8');
const gate = /GROUND_GATE:\s*([0-9.]+)/.exec(lit);
check(`1: the measure's gate is LIT's GROUND_GATE (${gate && gate[1]})`, !!gate && +gate[1] === LIT_GATE, { lit: gate && gate[1], here: LIT_GATE });

/* 2 */
const png = decodePNG(fs.readFileSync(path.join(ROOT, 'public/world/ground/commons-A.png')));
const px = png.data || png.rgba || png.pixels;
const m = measureGround(px, png.width, png.height);
check(`2: today's grass reads light and dark ${m.spread}, taking the light ${Math.round(m.lit * 100)}%: takes the light`,
  m.spread > 0.10 && m.spread < 0.13 && m.lit > 0.30 && m.lit < 0.40 && !m.flat && m.verdict === 'takes the light', m);
check('2: its words say so', /takes the light 3\d% — takes the light/.test(measureWords(m)), measureWords(m));

/* 3: softened, as a soft painting is */
function soften(d, w, h, passes) {
  let a = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) a[i] = d[i];
  for (let p = 0; p < passes; p++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += a[((((y + dy) + h) % h) * w + (((x + dx) + w) % w)) * 4 + c];
        b[(y * w + x) * 4 + c] = s / 9;
      }
      b[(y * w + x) * 4 + 3] = 255;
    }
    a = b;
  }
  return Uint8ClampedArray.from(a);
}
const W = 256;   /* a corner, quick */
const corner = new Uint8ClampedArray(W * W * 4);
for (let y = 0; y < W; y++) corner.set(px.subarray((y * png.width) * 4, (y * png.width + W) * 4), y * W * 4);
const soft = measureGround(soften(corner, W, W, 3), W, W);
check(`3: the same grass softened reads too flat (${soft.spread}, ${Math.round(soft.lit * 100)}%; flat under ${FLAT_SPREAD} or ${FLAT_LIT * 100}%)`, soft.flat && soft.verdict === 'too flat: ask again', soft);
const sharp = measureGround(corner, W, W);
check('3: ...while its corner, unsoftened, takes the light', !sharp.flat, sharp);

/* 4: stripes */
function stripes(fx, fy) {
  const d = new Uint8ClampedArray(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const v = 110 + 50 * Math.sin((x * fx + y * fy) * 0.7), i = (y * W + x) * 4;
    d[i] = v * 0.8; d[i + 1] = v; d[i + 2] = v * 0.4; d[i + 3] = 255;
  }
  return d;
}
const diag = measureGround(stripes(1, -1), W, W);
const upright = measureGround(stripes(1, 0), W, W);
check(`4: a diagonal grain runs one way (${diag.lean.coherence}, ${diag.lean.deg} degrees)`, diag.lean.oneWay, diag.lean);
check(`4: a grain up and down (blades) does not (${upright.lean.deg} degrees)`, !upright.lean.oneWay && Math.abs(upright.lean.deg) >= 67, upright.lean);

/* 5: accents */
const dots = stripes(0, 0);
for (let k = 0; k < 12; k++) for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
  const i = (((20 * k + 7 + dy) % W) * W + ((31 * k + 5 + dx) % W)) * 4;
  dots[i] = 250; dots[i + 1] = 240; dots[i + 2] = 250;
}
check('5: twelve small white flowers are twelve accents', measureGround(dots, W, W).accents === 12, measureGround(dots, W, W).accents);

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nground-measure: all passed');
