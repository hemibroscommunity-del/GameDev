/* ═══ v2.3.6967: LIT 2D, THE PORTRAITS (card LIT, PR 8) ═══
 *
 * The page's rules for the portraits' light (src/rendering/litPortrait.js,
 * characterPortrait.js): it imports nothing from server/src, deploys
 * nothing.  Pixi is stood in as lit-lights.test does (litShape.js imports it).
 *
 *   §1 the shape is the bake's for a character: its numbers and its steps
 *      (shape-bake.mjs LOOK_SHAPE, dt1, distanceOf, boxBlur) the same;
 *   §2 the light is litShape.js's, imported, never a copy: the sun, the
 *      bands, the slope (the program's text holds the same rule);
 *   §3 a round figure: lit on the upper left, shaded on the lower right,
 *      its middle its own colour, no alpha changed, an empty one untouched;
 *   §4 the switches: `?lit=0` and `?litportrait=0` flat; their rows;
 *   §5 the compositor: once, on the finished figure, a step a slice, only
 *      when lit, before the blit;
 *   §6 the work cut small (bands of rows, the figure's box); the time printed
 *      (judged on the page, in play, by mp-litportrait).
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-8.md):
 *   D1 the light from the wrong side (the slope's y not turned): §3a;
 *   D2 `?lit=0` still lit: §4a;  D3 a band's number copied: §2b.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

const SRC = new URL('../../src/', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url).pathname;
const pixiNames = new Set();
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|jsx)$/.test(e.name)) {
      for (const m of readFileSync(p, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]pixi\.js['"]/g)) {
        for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/)[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) pixiNames.add(n); }
      }
    }
  }
})(SRC);
const PIXI_STUB = 'const noop = () => {};\n'
  + 'const made = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (typeof k === "symbol" ? undefined : noop)) });\n'
  + 'const P = new Proxy(function () {}, { get: (t, k) => (k === "prototype" ? t.prototype : (typeof k === "symbol" ? undefined : P)), apply: () => P, construct: () => made() });\n'
  + [...pixiNames].map((n) => `export const ${n} = P;`).join('\n') + '\nexport default P;';
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) {
     if (s === 'pixi.js') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(PIXI_STUB)}), shortCircuit: true };
     return next(s, c);
   }`));

const L = await import('../../src/rendering/litShape.js');
const P = await import('../../src/rendering/litPortrait.js');
const B = await import('../../tools/art/shape-bake.mjs');
const SW = await import('../../src/game/switches.js');
const PSRC = readFileSync(join(SRC, 'rendering/litPortrait.js'), 'utf8');
const BSRC = readFileSync(join(ROOT, 'tools/art/shape-bake.mjs'), 'utf8');
const CSRC = readFileSync(join(SRC, 'rendering/characterPortrait.js'), 'utf8');

/* §1 the bake's shape */
const K = P.PORTRAIT_SHAPE;
check('§1a the shape\'s numbers are the bake\'s for a character (LOOK_SHAPE; SHAPE.CELL, GRAIN_R; the unit litShape.js\'s = the bake\'s)',
  K.RISE === B.LOOK_SHAPE.RISE && K.GRAIN === B.LOOK_SHAPE.GRAIN && K.GLOW === B.LOOK_SHAPE.GLOW
  && K.R_MIN === B.LOOK_SHAPE.R_MIN && K.R_MAX === B.LOOK_SHAPE.R_MAX && K.CELL === B.SHAPE.CELL && K.GRAIN_R === B.SHAPE.GRAIN_R
  && L.LIT.UNIT === B.SHAPE.UNIT, { K, LOOK: B.LOOK_SHAPE });
const body = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) return null;
  const j = src.indexOf('\n}\n', i);
  return src.slice(src.indexOf('{', i), j + 2).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
};
check('§1b its steps are the bake\'s, line for line (dt1, distanceOf, boxBlur)',
  ['dt1', 'distanceOf', 'boxBlur'].every((n) => body(PSRC, n) && body(PSRC, n) === body(BSRC, n)),
  ['dt1', 'distanceOf', 'boxBlur'].filter((n) => body(PSRC, n) !== body(BSRC, n)));
check('§1c the dome and the grain as the bake writes them (lookShapeOf)',
  /hh = LOOK_SHAPE\.RISE \* R \* Math\.sqrt\(1 - \(1 - t\) \* \(1 - t\)\)/.test(BSRC) && /hh = K\.RISE \* R \* Math\.sqrt\(1 - \(1 - t\) \* \(1 - t\)\)/.test(PSRC)
  && /if \(L0 < LOOK_SHAPE\.GLOW\) hh \+= LOOK_SHAPE\.GRAIN \* \(L0 - mean\) \* Math\.min\(1, dist\[q\] \/ 3\)/.test(BSRC)
  && /if \(L0 < K\.GLOW\) hh \+= K\.GRAIN \* \(L0 - mean\) \* Math\.min\(1, dist\[c\] \/ 3\)/.test(PSRC));

/* §2 the light is litShape.js's */
check('§2a the sun, the bands and the slope are imported from litShape.js',
  /import \{ LIT, slope9 \} from '\.\/litShape\.js';/.test(PSRC) && /LIT\.BAND_K/.test(PSRC) && /LIT\.LIFT/.test(PSRC) && /LIT\.SINK/.test(PSRC) && /LIT\.SUN/.test(PSRC));
const code = PSRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
check('§2b ...never a copy of a number of the light (BAND_K, LIFT, SINK, the sun\'s)',
  ![L.LIT.BAND_K, L.LIT.LIFT, L.LIT.SINK, ...L.LIT.SUN].some((v) => new RegExp('(^|[^\\w.])' + String(v).replace('.', '\\.') + '(?![\\w.])').test(code)));
check('§2c the program\'s band rule is the one bandOf follows (litShape.js litShade)',
  L.LIT_FRAG_DECL.includes(`clamp(floor(d * ${L.LIT.BAND_K} + 0.5), -2.0, 1.0)`) && L.LIT_FRAG_DECL.includes(`st * (st > 0.0 ? ${L.LIT.LIFT} : ${L.LIT.SINK})`)
  && /vec3\(-gs\.x, -gs\.y, 1\.0\)/.test(L.LIT_FRAG_DECL) && /dot\(n, uLitSun\.xyz\) - uLitSun\.z/.test(L.LIT_FRAG_DECL));
const bands = new Set();
for (let a = 0; a < 64; a++) { const r = a / 64 * Math.PI * 2; for (const m of [0.3, 1, 3]) bands.add(+P.bandOf(Math.cos(r) * m, Math.sin(r) * m).toFixed(4)); }
check('§2d flat is its own colour; four bands, the program\'s',
  P.bandOf(0, 0) === 1 && [...bands].sort().join() === [1 - 2 * L.LIT.SINK, 1 - L.LIT.SINK, 1, 1 + L.LIT.LIFT].map((v) => +v.toFixed(4)).sort().join(), [...bands]);
check('§2e the sun is up and to the left: a face rising to the right and down (the upper left rim) lit, its opposite shaded',
  P.bandOf(1, 1) > 1 && P.bandOf(-1, -1) < 1);

/* §3 a round figure */
function disc(W, H, r, rgb, a = 255) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if ((x + 0.5 - W / 2) ** 2 + (y + 0.5 - H / 2) ** 2 > r * r) continue;
    const i = (y * W + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a;
  }
  return d;
}
const W0 = 128, d0 = disc(W0, W0, 40, [150, 100, 80]), d1 = d0.slice();
const st = {};
const n = P.lightPortrait(d1, W0, W0, 2, st);
const at = (d, x, y) => d[(y * W0 + x) * 4];
const ul = at(d1, 64 - 26, 64 - 26), lr = at(d1, 64 + 26, 64 + 26), mid = at(d1, 64, 64);
check('§3a lit on the upper left, shaded on the lower right (D1: the slope\'s y not turned)', ul > 150 && lr < 150, { ul, lr, st });
check('§3b its middle is its own colour', mid === 150, mid);
let alphaSame = true;
for (let i = 3; i < d0.length; i += 4) if (d0[i] !== d1[i]) { alphaSame = false; break; }
check('§3c no alpha changed; some pixels lit, some shaded', alphaSame && n > 0 && st.lit > 0 && st.shade + st.deep > 0, st);
const e = new Uint8ClampedArray(64 * 64 * 4);
check('§3d an empty picture is untouched', P.lightPortrait(e, 64, 64, 2) === 0 && e.every((v) => v === 0));
const d3 = disc(W0 * 3, W0 * 3, 120, [150, 100, 80]);
P.lightPortrait(d3, W0 * 3, W0 * 3, 6);
let same = 0, tot = 0;
for (let y = 0; y < W0; y += 4) for (let x = 0; x < W0; x += 4) {
  tot++; if (Math.abs(at(d1, x, y) - d3[((y * 3 + 1) * W0 * 3 + x * 3 + 1) * 4]) <= 1) same++;
}
check('§3e the bands fall on the art\'s pixels at any scale (3x, the Bro window on an iPhone: the same picture)', same / tot > 0.97, { same, tot });

/* §4 the switches */
check('§4a `?lit=0` gives the flat portrait (D2)', P.litPortraitChoice('0', false).on === false);
check('§4b `?litportrait=0` the portraits alone flat; lit by default, `?lit=1` too',
  P.litPortraitChoice(null, true).on === false && P.litPortraitChoice(null, false).on === true && P.litPortraitChoice('1', false).on === true);
check('§4c the page reads `?litportrait=0` as thrown', SW.readerFor('?litportrait=0').sw('litportrait') === true && SW.readerFor('').sw('litportrait') === false);
const SWT = readFileSync(join(ROOT, 'tools/guards/lib/switches.mjs'), 'utf8');
check('§4d `?litportrait` has its row in the switch table', /name: '\?litportrait', side: 'page'[^\n]*born: 6967[^\n]*thrown: '=0'/.test(SWT));

/* §5 the compositor */
const hook = CSRC.slice(CSRC.indexOf('if (litPortraitOn()) {'), CSRC.indexOf("canvas.getContext('2d').drawImage(work, 0, 0);"));
check('§5a once, on the finished figure, only when lit, before the blit',
  CSRC.split('if (litPortraitOn())').length === 2 && hook.length > 0 && hook.length < 3000
  && /portraitGridRows\(/.test(hook) && /portraitBands\(/.test(hook) && /portraitApply\(/.test(hook) && /putImageData/.test(hook));
check('§5b a step a slice (`_turn` before each: the read, each band of the grid, the shape, each band of the colours, the write)',
  /const _go = async \(k\) => \{ if \(!\(await _turn\(\)\)\) return false;/.test(hook) && ['get', 'grid', 'shape', 'apply', 'put'].every((k) => hook.includes(`await _go('${k}')`))
  && /for \(let _y = 0; _y < _H; _y \+= _rows\) \{\s*if \(!\(await _go\('grid'\)\)\) return;/.test(hook) && /for \(let _y = 0; _y < _H; _y \+= _rows\) \{\s*if \(!\(await _go\('apply'\)\)\) return;/.test(hook));
{
  /* the bands of rows give the picture the one go gives */
  const W = 300, H = 300, d = disc(W, H, 100, [150, 100, 80]), a = d.slice(), b = d.slice(), rows = 37;
  P.lightPortrait(a, W, H, 2.6);
  const g = P.portraitGridStart(W, H, 2.6);
  for (let y = 0; y < H; y += rows) P.portraitGridRows(g, b, W, y, Math.min(H, y + rows));
  P.portraitGridEnd(g);
  const k = P.portraitBands(g);
  for (let y = 0; y < H; y += rows) P.portraitApply(b, W, H, g, k, y, Math.min(H, y + rows));
  check('§5d read and written a band of rows at a time: the same picture as in one go', a.every((v, i) => v === b[i]) && P.portraitBandRows(256) >= 256 && P.portraitBandRows(768) < 768);
}
check('§5c the grid is the figure\'s art px, read off the body\'s own transform', /_artPx = 2 \* Math\.hypot\(_m\.a, _m\.b\)/.test(CSRC));

/* §3f the shape over the figure's box alone is the shape over the whole grid */
{
  const W = 160, d = new Uint8ClampedArray(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if ((x - 37) ** 2 / 400 + (y - 101) ** 2 / 900 > 1 && !(x > 90 && x < 110 && y > 20 && y < 60)) continue;
    const i = (y * W + x) * 4; d[i] = 120 + (x * 7 % 50); d[i + 1] = 90; d[i + 2] = 70; d[i + 3] = 255;
  }
  const g = P.portraitGrid(d, W, W, 2.3), cut = P.portraitBands(g);
  /* the whole grid, by hand: the same steps with the box the whole grid (a figure touching all four sides cannot be cut) */
  const g2 = { ...g, alpha: g.alpha.slice(), lum: g.lum.slice() };
  const pin = [0, g.gw - 1, (g.gh - 1) * g.gw, g.gh * g.gw - 1];
  for (const c of pin) g2.alpha[c] = 0.01;   /* a breath of alpha in each corner: the box is the whole grid, nothing else changes (under 0.5: not solid) */
  const whole = P.portraitBands(g2);
  let diff = 0;
  for (let c = 0; c < cut.length; c++) if (!pin.includes(c) && cut[c] !== whole[c]) diff++;
  check('§3f the shape over the figure\'s box alone gives the bands of the whole grid', diff === 0, diff);
}

/* §6 the work is cut small (the page's 12 ms line is a step's, in play: the
   phone test mp-litportrait times it on the page.  v2.3.6967: a wall-clock
   line here was red on CI's shared runner, four suites at a time -- the
   time is printed, never judged here) */
const time = (W, p) => {
  const d = disc(W, W, W * 0.3, [150, 100, 80]);
  const t0 = process.hrtime.bigint();
  P.lightPortrait(d, W, W, p);
  return Number(process.hrtime.bigint() - t0) / 1e6;
};
time(256, 2.2);
const ms1 = Math.min(time(256, 2.2), time(256, 2.2), time(256, 2.2));
const ms3 = Math.min(time(768, 6.6), time(768, 6.6));
console.log(`  (this box: a 256 portrait ${ms1.toFixed(2)} ms; the Bro window's 768 ${ms3.toFixed(2)} ms, every step together)`);
{
  /* the Bro window's figure: a standing figure's width in a 768 canvas */
  const W = 768, d = new Uint8ClampedArray(W * W * 4);
  for (let y = 60; y < 700; y++) for (let x = 300; x < 470; x++) { const i = (y * W + x) * 4; d[i] = 150; d[i + 1] = 100; d[i + 2] = 80; d[i + 3] = 255; }
  const st = {};
  P.lightPortrait(d, W, W, 6.6, st);
  const g = P.portraitGrid(d, W, W, 6.6);
  check('§6a the read and the write cut into bands of rows: a 256 portrait one band, the 768 figure nine or more',
    Math.ceil(256 / P.portraitBandRows(256)) === 1 && Math.ceil(768 / P.portraitBandRows(768)) >= 9);
  check('§6b the shape works over the figure\'s box, not the whole picture (a standing figure: under half its cells)',
    st.cells > 0 && st.cells < 0.5 * g.gw * g.gh, { cells: st.cells, all: g.gw * g.gh });
}

console.log(`\nlit-portrait: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
