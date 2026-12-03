/* ═══ v2.3.6968: LIT 2D, A CHARACTER'S HEAD PIECES (card LIT, PR 9) ═══
 *
 * The page's rules for part 9 of lit 2D: the hair, hats, beards, glasses and
 * eye styles in their OWN colours drawn from the numbers while the lit look
 * program draws (a phone; src/rendering/traits/headLook.js headLookAsDrawn,
 * asked by the five colour catalogs), and every head piece lit on a computer
 * (src/rendering/litDesk.js: the 'heads' set's shapes, a picture told its
 * piece and FACING: litDeskTagFacing).  It imports nothing from server/src,
 * deploys nothing.  Pixi is stood in as lit-desk.test does.
 *
 *   §1 the five catalogs: a piece in its own colours asks for the numbers
 *      as drawn, never a bare null (the shipped picture, flat);
 *   §2 the gate: as drawn only while the LIT look program draws and
 *      `?litheads=0` is not thrown; the shared row of no colours;
 *   §3 a computer: each facing's picture lands on its own cell of the
 *      heads sheet (the shape the phones read), by its facing's NAME;
 *   §4 the switch's row, the shapes' file, the makers that tag.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-9.md):
 *   D1 as drawn while flat (`?lit=0` no longer today's picture): §2a, §2b;
 *   D2 a facing found by its place in a fixed list (the beard has no north:
 *   every facing after it a cell off): §3c;  D3 a catalog's Default left a
 *   bare null: §1;  D4 the light on the wrong side: mp-litlook heads.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from '../../tools/png_raw.mjs';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* the renderer by its system, never its path */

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

const read = (f) => readFileSync(join(SRC, f), 'utf8');
const bodyOf = (src, name) => {
  const i = src.indexOf('export function ' + name + '(');
  if (i < 0) return '';
  const j = src.indexOf('\n}\n', i);
  return src.slice(i, j + 2);
};

/* §1 the five catalogs */
const CATS = [
  ['hairColorCatalog.js', 'getColoredHairTextures', 'hair', 2],
  ['hatColorCatalog.js', 'getColoredHatTextures', 'headwear', 2],
  ['facialHairColorCatalog.js', 'getColoredFacialHairTextures', 'facialhair', 1],
  ['eyewearColorCatalog.js', 'getColoredEyewearTextures', 'eyewear', 2],
  ['eyeStyleColorCatalog.js', 'getColoredEyeStyleTextures', 'eyestyle', 2],
];
for (const [file, fn, cat, n] of CATS) {
  const b = bodyOf(read('rendering/traits/' + file), fn);
  const asked = (b.match(new RegExp("headLookAsDrawn\\('" + cat + "', ", 'g')) || []).length;
  /* the Default colour's branch returns the numbers as drawn, not null */
  const dflt = b.split('\n').filter((l) => /colorId === 'default'/.test(l));
  check(`§1 ${fn}: a piece in its own colours (the Default, a colour it does not take) asks for the numbers as drawn (${asked} of ${n})`,
    asked >= n && dflt.length > 0 && dflt.every((l) => /headLookAsDrawn\(/.test(l) && !/return null/.test(l)), { asked, dflt });
}

/* §2 the gate */
const HL = await import('../../src/rendering/traits/headLook.js');
const hl = read('rendering/traits/headLook.js');
const ad = bodyOf(hl, 'headLookAsDrawn');
check('§2a no renderer, no lit look program (node): as drawn answers null (the shipped picture, today\'s)', HL.headLookAsDrawn('hair', 'afro') === null && HL.headLookAsDrawn('headwear', 'cowboy-hat') === null);
const gate = ad.indexOf('lookLitDrawing()'), off = ad.indexOf('headsLitOn()'), ask = ad.indexOf('getLookPartFrames(');
check('§2b asked only while the LIT look program draws and `?litheads=0` is not thrown, before any frame is asked for', gate > 0 && off > 0 && ask > gate && ask > off, ad.slice(0, 300));
check('§2c the shared row of no colours (the armour\'s and weapons\' as drawn: no row more)', /const AS_DRAWN = Object\.freeze\(\{ key: 'gear', asDrawn: true \}\)/.test(hl)
  && /getLookPartFrames\(SET, sheet, NO_ENTRIES, AS_DRAWN\)/.test(ad) && /const NO_ENTRIES = Object\.freeze\(\[\]\)/.test(hl));
check('§2d the off-ramp read through the page\'s one reader', /_headsLitOn = !sw\('litheads'\)/.test(hl));
check('§2e a piece the set does not hold: null (its shipped picture)', /if \(!e \|\| !lookHas\(SET, sheet\)\) return null;/.test(ad));

/* §3 a computer: every facing's picture on its own cell */
const D = await import('../../src/rendering/litDesk.js');
const m = JSON.parse(readFileSync(join(ROOT, 'public/sprites/look/heads/roles.json'), 'utf8'));
let facings = 0;
const wrong = [];
for (const [sheet, e] of Object.entries(m.sheets)) {
  const dash = sheet.indexOf('-');
  const cat = sheet.slice(0, dash), id = sheet.slice(dash + 1);
  const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw: m.fw, cells: e.cells, dirs: e.dirs };
  e.dirs.forEach((dir, i) => {
    const p = join(ROOT, 'public/sprites/traits', cat, id, dir + '.png');
    if (!existsSync(p)) { wrong.push({ sheet, dir, missing: true }); return; }
    const img = decodePng(p);
    const W = img.width, H = img.height, d = img.data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    }
    facings++;
    /* the picture as entityRenderer loads it (loadCroppedStrip, one frame):
       its art cropped, `trim` its place in the whole frame, `orig` the frame */
    const g = D.litDeskGeometry(info, i, { x: 0, y: 0, width: x1 - x0 + 1, height: y1 - y0 + 1 }, { x: x0, y: y0 }, { width: W }, x1 - x0 + 1, y1 - y0 + 1);
    const c = e.cells[i];
    /* its first texel lands on the art's own place in the cell, and the art
       lies inside the cell (the bake's even-texel pad round it) */
    if (!g || g.kd !== 1 || g.ox !== c[0] + x0 - c[2] || g.oy !== c[1] + y0 - c[3]
      || x0 < c[2] || y0 < c[3] || x1 > c[2] + c[4] - 1 || y1 > c[3] + c[5] - 1) wrong.push({ sheet, dir, bb: [x0, y0, x1, y1], c, g });
    /* a colour catalog's copy: the whole frame, no trim */
    const g2 = D.litDeskGeometry(info, i, { x: 0, y: 0, width: W, height: H }, null, { width: W }, W, H);
    if (!g2 || g2.ox !== c[0] - c[2] || g2.oy !== c[1] - c[3]) wrong.push({ sheet, dir, copy: g2 });
  });
}
check(`§3a every head piece's facing (shipped and copied) lands on its own cell of the heads sheet (${facings} facings)`, facings > 250 && wrong.length === 0, wrong.slice(0, 3));
const ld = read('rendering/litDesk.js');
check('§3b the heads set beside the body, behind its own off-ramp', /\{ id: 'heads', manifest: '\/sprites\/look\/heads\/roles\.json', sw: 'litheads' \}/.test(ld) && /if \(s\.sw && sw\(s\.sw\)\) continue;/.test(ld));
check('§3c a facing found by its NAME in its sheet\'s own list (a piece may lack one: the beard has no north)',
  /t\._btLitDir \? \(info\.dirs \? info\.dirs\.indexOf\(t\._btLitDir\) : -1\)/.test(ld)
  /* v2.3.6974 (LIT 15): the list is the facings, or a species strip's frame numbers */
  && /const names = e\.dirs \|\| \(Array\.isArray\(e\.frames\) \? e\.frames\.map\(String\) : null\);/.test(ld) && /dirs: names,/.test(ld)
  && !m.sheets['facialhair-beard'].dirs.includes('north'));
const t0 = {};
D.litDeskTagFacing(t0, 'hair', 'afro', 'south');
check('§3d not decided (a phone, node): nothing tagged', !t0._btLitD && !t0._btLitDir);

/* §4 the switch, the file, the makers */
check('§4a `?litheads` in the switch table', /name: '\?litheads', side: 'page', system: 'render', kind: 'switch', born: 6968/.test(readFileSync(join(ROOT, 'tools/guards/lib/switches.mjs'), 'utf8')));
check('§4b the heads set\'s shapes are on file', existsSync(join(ROOT, 'public/world/shapes/look/heads.png')));
const er = [...readSystem('render').values()].join('\n');   /* the renderer's files, by system */
check('§4c the shipped pictures tagged where they are loaded (_loadTraitDir)', /e\.tex\[dir\] = litDeskTagFacing\(t, category, id, dir\);/.test(er));
const copies = CATS.map(([file, , cat]) => (read('rendering/traits/' + file).match(new RegExp("tex\\[dir\\] = litDeskTagFacing\\(t, '" + cat + "', ", 'g')) || []).length);
check('§4d every colour catalog\'s copies tagged where they are made', copies.every((x) => x === 1), copies);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
