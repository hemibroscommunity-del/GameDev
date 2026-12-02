/* ═══ v2.3.6963: LIT 2D, THE GROUND AND THE WATER (card LIT, PR 4) ═══
 *
 * The page's own rules (src/rendering/paletteTex.js, litShape.js,
 * wheelWater.js): it imports nothing from server/src, deploys nothing.
 *
 * The ground is lit by its OWN colours (no shape stored: the card's "no
 * stored shape if the program can work it out"): a piece of the Wheel's
 * ground is marked `litCol`, its id carries 512 more for the lit programs,
 * and the lit blend reads the slope from the four colours it already read.
 * The water is lit by its swell's slope.  `?lit=0` draws today's picture:
 * no id changed, the flat texts untouched.
 *
 * The card's dodges for PR 4 (docs/plan/cards/LIT.md), each red here:
 *   D1  the ground's mark packed while the flat programs draw (the flat
 *       program would read row 512+: a wrong colour row) -- §1;
 *   D2  the mark rides beside a shape (a picture with both read as shaped
 *       AND coloured), or the ids overflow Pixi's 16 bits -- §1, §2;
 *   D3  the flat programs' texts touched (`?lit=0` no longer today's) -- §3;
 *   D4  the ground's slope read with no gate (the swatches' grain streaks
 *       the stones and speckles the sand) -- §4;
 *   D5  the water lit where it is calm (the self-test's strength 0 no longer
 *       exactly the picture) -- §5.
 * And in the browser (mp-litlook `ground`): the light on the wrong side
 * (its lighter pixels on the shaded side of their edges).
 */
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}

/* Pixi is the page's (the root's node_modules): CI's server job installs only
   server/'s, so a do-nothing stand-in is served for 'pixi.js' (as
   glint-peer-slots.test does), carrying every name the page imports from it
   (read off src/ at the start, so a new import does not break this suite).
   A made object keeps what is set on it and answers anything else with a
   no-op (a picture's `once`, a group's `update`). */
import { register } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const SRC = new URL('../../src/', import.meta.url).pathname;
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

const T = await import('../../src/rendering/paletteTex.js');
const L = await import('../../src/rendering/litShape.js');
const W = await import('../../src/rendering/wheelWater.js');

/* §1: the mark, flat and lit */
const ground = { row: 7, lit: false, litCol: true };
const shaped = { row: 7, lit: true, litCol: false };
const plain = { row: 7, lit: false, litCol: false };
check('§1a flat programs (no renderer said lit): nothing added to any id', T.litAdd(ground) === 0 && T.litAdd(shaped) === 0 && T.litAdd(plain) === 0);
L.setLitRenderer('Apple GPU');
check('§1b lit: a picture with a shape 256, the ground 512, a plain picture 0', T.litAdd(shaped) === 256 && T.litAdd(ground) === 512 && T.litAdd(plain) === 0,
  { shaped: T.litAdd(shaped), ground: T.litAdd(ground), plain: T.litAdd(plain) });
check('§1c ...and none once the lit programs fall to flat (a link or the self-test)', (() => { L.litOff('link'); const z = T.litAdd(ground) === 0 && T.litAdd(shaped) === 0; return z; })());

/* §2: a mark and a shape never both; the ids inside Pixi's 16 bits */
const src = (() => {
  try {
    return T.makePaletteSource({ idx: new Uint8Array(64 * 5), w: 4, h: 4, stride: 64, rgba: new Uint8Array([1, 2, 3, 255]), litColours: true, shapeRows: 1 });
  } catch (e) { return { error: String(e) }; }
})();
check('§2a a picture with its shape under it is read by its shape, never by its colours too', !!(src && src._btPal && src._btPal.lit === true && src._btPal.litCol === false), src && (src._btPal || src.error));
check('§2b the one program\'s largest code (2 + 255 + 512) and the palette program\'s largest row (255 + 512) fit the 16-bit id',
  15 + 64 * (2 + 255 + 512) <= 65535 && 15 + 16 * (255 + 512) <= 65535);

/* §3: the texts, flat untouched, lit decoding all three */
const X = T.paletteProgramTexts();
check('§3a the flat programs carry nothing of the light', X.flat.every((t) => !/vLit|litG|litColGrad|uLit/.test(t)));
check('§3b the lit vertices read 512+ as lit by colours (vLit 2), 256+ as shaped (vLit 1)',
  X.lit[0].includes('vLit = vPalRow > 511.5 ? 2.0 : (vPalRow > 255.5 ? 1.0 : 0.0);') && X.lit[2].includes('vLit = vCode > 513.5 ? 2.0 : (vCode > 257.5 ? 1.0 : 0.0);'));
check('§3c the lit fragments read a shape only for vLit 1, and the colours\' slope only for vLit 2, from the blend\'s own four colours',
  [X.lit[1], X.lit[3]].every((t) => /if \(vLit > 0\.5 && vLit < 1\.5\) litG = litGrad\(/.test(t) && t.includes('if (vLit > 1.5) litG = litColGrad(c00, c10, c01, c11, f);')
    && !/if \(vLit > 0\.5\) litG = litGrad/.test(t)));
check('§3d every lit splice found its line', (() => { const ok = T.litSpliced(); return ok; })());

/* §4: the gate, worked out as the program does (litShape.js litColGrad) */
const Y = [0.299, 0.587, 0.114];
const lum = (c) => c[0] * Y[0] + c[1] * Y[1] + c[2] * Y[2];
function colGrad(c00, c10, c01, c11, f) {
  const l00 = lum(c00), l10 = lum(c10), l01 = lum(c01), l11 = lum(c11);
  const g = [(l10 - l00) * (1 - f[1]) + (l11 - l01) * f[1], (l01 - l00) * (1 - f[0]) + (l11 - l10) * f[0]];
  const m = Math.hypot(g[0], g[1]);
  const k = L.LIT.GROUND_RISE * Math.min(1, Math.max(0, (m - L.LIT.GROUND_GATE) / L.LIT.GROUND_GATE));
  return [g[0] * k, g[1] * k];
}
const sand = [0.70, 0.52, 0.30], grain = [0.73, 0.55, 0.33], stone = [0.80, 0.78, 0.76];
const gGrain = colGrad(sand, grain, sand, grain, [0.5, 0.5]);
const gEdge = colGrad(sand, stone, sand, stone, [0.5, 0.5]);
check('§4a the program\'s own text gates the slope by GROUND_GATE', X.lit[1].includes(`clamp((length(g) - ${L.LIT.GROUND_GATE}) / ${L.LIT.GROUND_GATE}, 0.0, 1.0)`) || /clamp\(\(length\(g\) - /.test(L.LIT_FRAG_DECL),
  L.LIT_FRAG_DECL.slice(L.LIT_FRAG_DECL.indexOf('litColGrad'), L.LIT_FRAG_DECL.indexOf('litColGrad') + 700));
check('§4b the sand\'s own grain (a step of 0.03) is no slope; a stone\'s edge on it (0.24) is', gGrain[0] === 0 && gGrain[1] === 0 && gEdge[0] > 0.5, { gGrain, gEdge });

/* §5: the water: its lit forms spliced, lit only where it moves */
check('§5a every water splice found its line, both forms', W.waterLitSpliced() === true);
const { LIT_WATER_TEXT } = W;
check('§5b the swell lit only where it moves (amp > 0: calm water and the self-test\'s strength 0 exactly the picture)',
  typeof LIT_WATER_TEXT === 'string' && /^\s*(\/\*[^]*?\*\/\s*)?if \(amp > 0\.0\) col \*= litShade\(off \* /.test(LIT_WATER_TEXT), LIT_WATER_TEXT);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
