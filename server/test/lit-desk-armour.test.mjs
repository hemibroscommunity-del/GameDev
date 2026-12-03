/* ═══ v2.3.6975: LIT 2D, A COMPUTER'S ARMOUR (card LIT, PR 15b) ═══
 *
 * The page's rules for part 16 of lit 2D: the shine's program's lit form
 * (src/rendering/lightfx/sheenBatch.js) and the armour's strips told their
 * look sheet (litDesk.js litDeskTagGear, where the walking layers and the
 * combat poses' layers are cut).  It imports nothing from server/src,
 * deploys nothing.  Pixi is stood in as lit-desk.test does.
 *
 *   §1 every armour frame the game cuts (packed, or whole a frame a step)
 *      lands on its own cell of 'gear' or 'gearwalk', at the sheet's frame;
 *   §2 a strip's sheet: every sheet both sets hold is found from its slot,
 *      art, pose and facing; what no set holds, none;
 *   §3 the program: the light ONCE, at the very end, after the shine's lift
 *      (never in the slot chain, never before the shine); the flat shine's
 *      text untouched;
 *   §4 the batcher: lit only where the figure's lit form is, two units kept,
 *      the directory and the shapes bound after the pictures, the frame's
 *      entry in its texture id;
 *   §5 the makers that tag, the sets the lit form reads, the shapes on file;
 *   §6 while flat nothing told; the switch's row.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-15.md):
 *   D1 the light before the shine (the lift brightens the shade back): §3a;
 *   D2 the lit form built with all the units (the directory in a picture's
 *   slot): §4a;  D3 the walking tee told a sheet (it is baked into the body):
 *   §2b;  D4 the light on the wrong side: mp-litlook desk-armour.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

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


const D = await import('../../src/rendering/litDesk.js');
const S = await import('../../src/rendering/sharpPixels.js');
const B = await import('../../src/rendering/lightfx/sheenBatch.js');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const litSrc = read('src/rendering/litDesk.js');
const sheenSrc = read('src/rendering/lightfx/sheenBatch.js');
/* the cutters, found by system (the effects renderer: render; the walking layers: look) */
const renderSrc = [...readSystem('render').values(), ...readSystem('look').values()].join('\n');
const setsRow = litSrc.match(/const DESK_SETS = Object\.freeze\(\[([\s\S]*?)\]\);/)[1];
const SETS = { gear: json('public/sprites/look/gear/roles.json'), gearwalk: json('public/sprites/look/gearwalk/roles.json') };

/* §1 every armour frame on its cell */
{
  let n = 0;
  const wrong = [];
  for (const [id, m] of Object.entries(SETS)) {
    for (const [sheet, e] of Object.entries(m.sheets)) {
      const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw: e.fw || m.fw || 128, cells: e.cells, native: false };
      const fw = e.fw || m.fw, fh = e.fh || m.fh;
      e.cells.forEach((c, i) => {
        if (c[6]) return;
        n++;
        if (c[2] >= 0) {
          const g = D.litDeskGeometry(info, i, { x: 900 + c[0], y: 12, width: c[4], height: c[5] }, { x: c[2], y: c[3] }, { width: fw }, 4096, 512);
          if (!g || g.kd !== 1 || (900 + c[0]) + g.ox !== c[0] || 12 + g.oy !== c[1]) wrong.push({ id, sheet, i, g, c });
        }
        const g2 = D.litDeskGeometry(info, i, { x: i * fw, y: 0, width: fw, height: fh }, null, null, 8192, 512);
        const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
        if (!g2 || g2.kd !== 1 || (i * fw + tx) + g2.ox !== c[0] || ty + g2.oy !== c[1]) wrong.push({ id, sheet, i, g2, c, whole: true });
      });
    }
  }
  check('§1a every armour frame lands on its cell, cut or whole, at its sheet\'s frame (' + n + ' frames)', n > 900 && wrong.length === 0, wrong.slice(0, 3));
  check('§1b every armour sheet is at its display size (ds 1: a sheet px a display px)', Object.values(SETS).every((m) => Object.values(m.sheets).every((e) => (e.ds || 1) === 1)));
  /* the chop's twin: cut by its count (12 of 240 px), as the set's sheet */
  const ch = SETS.gear.sheets['chest-chop-west'];
  check('§1c the chop\'s twin is cut as the set keeps it (12 frames of 240)', ch && ch.fw === 240 && ch.frames === 12 && /chop: \{ suffix: '-220', frames: 12 \}/.test(read('src/rendering/tables/skills.js')));
}

/* §2 a strip's sheet */
{
  const ART = { chest: 'steelplate', legs: 'steelgreaves', fullset: 'steel', shirt: 'tshirt' };
  const bad = [];
  let n = 0;
  for (const [id, m] of Object.entries(SETS)) {
    for (const sheet of Object.keys(m.sheets)) {
      const [slot, pose, dir] = sheet.split('-');
      if (id === 'gearwalk' && slot === 'shirt') continue;
      n++;
      if (D.litDeskGearSheet(slot, ART[slot], pose, dir) !== id + '/' + sheet) bad.push({ id, sheet, got: D.litDeskGearSheet(slot, ART[slot], pose, dir) });
    }
  }
  check('§2a every armour sheet found from its slot, art, pose and facing (' + n + ' sheets)', n > 80 && bad.length === 0, bad.slice(0, 3));
  check('§2b the walking tee (baked into the body) and a combat full set (none ships): none',
    D.litDeskGearSheet('shirt', 'tshirt', 'jog', 'south') === null && D.litDeskGearSheet('fullset', 'steel', 'swing', 'east') === null);
  check('§2c an art that does not ship (a metal is a tint over the steel; the caller resolves it first): none',
    D.litDeskGearSheet('chest', 'copperplate', 'jog', 'south') === null && D.litDeskGearSheet('chest', '__proto__', 'jog', 'south') === null && D.litDeskGearSheet('', '', '', '') === null);
}

/* §3 the program */
{
  const N = 12;
  const tb = D.litDeskTextureBit(N, S.sharpTextureBitGl, true);
  const after = D.LIT_DESK_AFTER_BIT.fragment.end;
  check('§3a the light ONCE, at the very end (after the shine\'s lift), on the colour drawn', !/litShade|litDeskGrad\(/.test(tb.fragment.main)
    && (after.match(/litDeskGrad\(/g) || []).length === 1 && /finalColor\.rgb = min\(finalColor\.rgb \* litShade\(/.test(after)
    && /litDeskTextureBit\(n, sharpTextureBitGl, true\), sheenBitGl, LIT_DESK_AFTER_BIT, roundPixelsBitGl\]/.test(sheenSrc));
  check('§3b the shapes and the directory read by fixed units (no slot chain in the light)', /uniform highp sampler2D uLitDir;/.test(tb.fragment.header) && (tb.fragment.header.match(/texelFetch\(uLitShapes/g) || []).length === 1
    && (tb.fragment.main.match(/sharpSample\(/g) || []).length === N);
  check('§3c the flat shine\'s text carries nothing of the light', !/vLit|uLit|litShade/.test(JSON.stringify(B.sheenBitGl))
    && /bits: \[globalUniformsBitGl, colorBitGl, sharpTextureBitGl\(maxTextures\), sheenBitGl, roundPixelsBitGl\]/.test(sheenSrc));
  check('§3d the figure\'s lit form keeps its light in its own place (part 6: after the chain, in main)', /if \(vLit > 0\.5\) outColor\.rgb = min\(outColor\.rgb \* litShade/.test(D.litDeskTextureBit(N, S.sharpTextureBitGl).fragment.main));
  check('§3e the light\'s uniforms sent at each batch\'s start (paletteTex.js reads `_btLit`)', /function litSheenShader[\s\S]*?litUniforms,[\s\S]*?sh\._btLit = true;/.test(sheenSrc));
}

/* §4 the batcher */
{
  const cls = sheenSrc.slice(sheenSrc.indexOf('class SheenBatcher'), sheenSrc.indexOf('SheenBatcher.extension'));
  check('§4a lit only where the figure\'s lit form is, two units kept for the directory and the shapes', /const lit = litDeskOn\(\);/.test(cls) && /const maxTextures = lit \? all - LIT_DESK_UNITS : all;/.test(cls));
  check('§4b the directory and the shapes bound after the pictures, the empty one in any slot left', /textureBatch\.textures\[this\._btN\] = dir;/.test(cls) && /textureBatch\.textures\[this\._btN \+ 1\] = shapes;/.test(cls)
    && /textureBatch\.count = this\._btN \+ LIT_DESK_UNITS;/.test(cls));
  check('§4c the frame\'s entry in its texture id (packSheenQuad\'s id), today\'s while flat', /id = litDeskOn\(\) \? litDeskId\(el, tid\) : null;/.test(cls) && /packSheenQuad\(this, el, f32, u32, idx, tid, id\);/.test(cls));
  check('§4d fallen (litDeskOff): the flat shine at the same count', /return sheenShaderAt\(this\._btN\);/.test(cls));
}

/* §5 the makers, the sets, the shapes */
{
  const calls = (renderSrc.match(/(?<!function )litDeskTagGear\(/g) || []).length;
  check('§5a the armour tagged where it is cut (the walking layers on the page and on the worker, the combat poses\' layers)', calls === 3, calls);
  check('§5b a drawn shirt (its own picture, not the sheet) told nothing', (renderSrc.match(/if \(!stampArt\) litDeskTagGear\(out, slot, item, pose, dir\);/g) || []).length === 2);
  for (const id of ['gear', 'gearwalk']) {
    check(`§5c the set '${id}' read by the lit form, behind \`?litdeskarmour=0\``, new RegExp(`id: '${id}', manifest: '/sprites/look/${id}/roles.json', sw: 'litdeskarmour'`).test(setsRow));
    let total = 0;
    for (const e of Object.values(SETS[id].sheets)) total += Math.ceil(e.w / 4) * Math.ceil(e.h / 4);
    const f = join(ROOT, `public/world/shapes/look/${id}.png`);
    const png = existsSync(f) ? readFileSync(f) : null;
    check(`§5d the shapes of '${id}' on file, as many rows as its sheets need`, !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.ceil(total / 1024), png && [png.readUInt32BE(20), total]);
  }
}

/* §6 flat, and the switch */
{
  const fr = [{}, {}];
  D.litDeskTagGear(fr, 'chest', 'steelplate', 'jog', 'south');
  check('§6a while flat, nothing told', !fr[0]._btLitD && !fr[1]._btLitD);
  check('§6b `?litdeskarmour` in the switch table', /name: '\?litdeskarmour', side: 'page', system: 'render', kind: 'switch', born: 6975/.test(read('tools/guards/lib/switches.mjs')));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
