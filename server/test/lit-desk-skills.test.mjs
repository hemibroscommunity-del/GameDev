/* ═══ v2.3.6978: LIT 2D, A COMPUTER'S GATHERING FIGURES (card LIT, PR 18) ═══
 *
 * The page's rules for part 18 of lit 2D: the woodcutter's, the cook's and
 * the farmer's figures (and his hoe and can) told their look sheet in
 * 'skills' (litDesk.js litDeskTagSkill) where the effects renderer cuts them,
 * so a computer's lit figure program lights them.  It imports nothing from
 * server/src, deploys nothing.  Pixi is stood in as lit-desk.test does.
 *
 *   §1 every frame the game cuts (packed, or whole a frame a step) lands on
 *      its own cell of 'skills', at the sheet's own frame;
 *   §2 the frame sizes the game cuts at are the sheets' (the woodcutter's
 *      240 x 220 twelve, the cook's, the farmer's three and their props);
 *   §3 the makers that tag (the woodcutter's bake, yours and a peer's; the
 *      cook's figure and drawings, yours and a peer's; the farmer's figure,
 *      yours and a peer's; his hoe and can), the set read, its shapes on file;
 *   §4 while flat nothing told, a sheet the set does not hold none; the switch.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-15.md):
 *   D1 a farmer told the hoe's sheet (his prop's cells on his figure): §3b;
 *   D2 a sheet name off the set's list told: §4b (v2.3.6979: the
 *      fire-lighter has his own set now, lit-desk-fire.test);
 *   D3 the light on the wrong side: mp-litlook desk-skills (by reading).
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
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const m = JSON.parse(read('public/sprites/look/skills/roles.json'));
const litSrc = read('src/rendering/litDesk.js');
const fxSrc = [...readSystem('render').values()].join('\n');

/* §1 every frame on its cell */
{
  let n = 0;
  const wrong = [];
  for (const [sheet, e] of Object.entries(m.sheets)) {
    const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw: e.fw || m.fw || 128, cells: e.cells, native: false };
    const fw = e.fw, fh = e.fh;
    e.cells.forEach((c, i) => {
      if (c[6]) return;
      n++;
      if (c[2] >= 0) {
        const g = D.litDeskGeometry(info, i, { x: 640 + c[0], y: 20, width: c[4], height: c[5] }, { x: c[2], y: c[3] }, { width: fw }, 8192, 1024);
        if (!g || g.kd !== 1 || (640 + c[0]) + g.ox !== c[0] || 20 + g.oy !== c[1]) wrong.push({ sheet, i, g, c });
      }
      const g2 = D.litDeskGeometry(info, i, { x: i * fw, y: 0, width: fw, height: fh }, null, null, 8192, 1024);
      const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
      if (!g2 || g2.kd !== 1 || (i * fw + tx) + g2.ox !== c[0] || ty + g2.oy !== c[1]) wrong.push({ sheet, i, g2, c, whole: true });
    });
  }
  check('§1a every gathering frame lands on its cell, cut or whole, at its sheet\'s frame (' + n + ' frames)', n >= 70 && wrong.length === 0, wrong.slice(0, 3));
  check('§1b every sheet at its display size (ds 1) with a frame of its own', Object.values(m.sheets).every((e) => (e.ds || 1) === 1 && e.fw > 0 && e.fh > 0));
  check('§1c the set\'s sheets are the ones litDesk.js may tell, no more, no fewer', [...D.LIT_DESK_SKILL_SHEETS].sort().join() === Object.keys(m.sheets).sort().join(), [...D.LIT_DESK_SKILL_SHEETS]);
}

/* §2 the game's cut sizes */
{
  const fa = read('src/data/farmAnims.js');
  const bad = [];
  for (const mm of fa.matchAll(/pose: '([a-z]+)', fw: (\d+), fh: (\d+), n: (\d+)/g)) {
    const e = m.sheets[mm[1] + '-south'];
    if (!e || e.fw !== +mm[2] || e.fh !== +mm[3] || e.frames !== +mm[4]) bad.push(mm.slice(1));
    const p = m.sheets[mm[1] + '-prop-south'];
    if (p && (p.fw !== +mm[2] || p.fh !== +mm[3] || p.frames !== +mm[4])) bad.push(['prop'].concat(mm.slice(1)));
  }
  check('§2a the farmer\'s three moves and their props are cut as the set keeps them', bad.length === 0 && (fa.match(/pose: '[a-z]+', fw: \d+/g) || []).length === 3, bad);
  const sk = read('src/rendering/leaves/effects-skills.js');
  const cw = +((sk.match(/COOK_FW = (\d+)/) || [])[1]), ch = +((sk.match(/COOK_FH = (\d+)/) || [])[1]);
  check('§2b the cook is cut as the set keeps him (' + cw + ' x ' + ch + ')', m.sheets['cook-south'].fw === cw && m.sheets['cook-south'].fh === ch);
  const chop = m.sheets['chop-west'];
  check('§2c the woodcutter\'s twelve played frames of 240 x 220, as _bakeChopStrip cuts them', chop.fw === 240 && chop.fh === 220 && chop.frames === 12
    && /function _bakeChopStrip[\s\S]*?const FW = 240, FH = 220, COUNT = 12;/.test(fxSrc));
}

/* §3 the makers, the set, the shapes */
{
  const calls = (fxSrc.match(/(?<!function )litDeskTagSkill\(/g) || []).length;
  /* v2.3.6979: 7 -> 9, the fire-lighter's own figure and drawings (lit-desk-fire.test; a peer's ride STANDIN_INK's `lit`) */
  check('§3a the gathering figures tagged where they are cut (the woodcutter\'s bake; the cook, his drawings, a peer\'s drawings, a peer\'s figure; the farmer; his hoe and can; the fire-lighter and his drawings)', calls === 9, calls);
  check('§3b the farmer told his own figure\'s sheet, his hoe and can their prop\'s', /_sliceStandIn\(cv, A\.fw, A\.fh, A\.n, 'farm-' \+ a, false\)( : farmFramesOf\(ws\[i\], A\.fw, A\.fh, A\.n, this\._captureRenderer\))?\), A\.pose \+ '-south'\)/.test(fxSrc)   /* v2.3.7010: + the worker's frames (farmBake.js) */
    && /litDeskTagSkill\(arr, A\.pose \+ '-prop-south'\);/.test(fxSrc) && /lit: A\.pose \+ '-south'/.test(fxSrc) && /bake: _bakeCookSplit, lit: 'cook-south'/.test(fxSrc));
  check('§3c the set read by the lit form, behind `?litdeskskills=0`', /id: 'skills', manifest: '\/sprites\/look\/skills\/roles\.json', sw: 'litdeskskills'/.test(litSrc));
  let total = 0;
  for (const e of Object.values(m.sheets)) total += Math.ceil(e.w / 4) * Math.ceil(e.h / 4);
  const f = join(ROOT, 'public/world/shapes/look/skills.png');
  const png = existsSync(f) ? readFileSync(f) : null;
  check('§3d the shapes of \'skills\' on file, as many rows as its sheets need', !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.ceil(total / 1024), png && [png.readUInt32BE(20), total]);
}

/* §4 flat, and the switch */
{
  const fr = [{}, {}];
  D.litDeskTagSkill(fr, 'chop-west');
  check('§4a while flat, nothing told', !fr[0]._btLitD && !fr[1]._btLitD);
  /* v2.3.6979: the fire-lighter has a set of his own now ('fire', lit-desk-fire.test), never a sheet of this one */
  const odd = [{}];
  D.litDeskTagSkill(odd, 'mine-south');
  check('§4b a sheet the set does not hold is never told (the fire-lighter\'s is his own set\'s, not this one\'s)', !D.LIT_DESK_SKILL_SHEETS.has('fire-south') && !odd[0]._btLitD
    && /SKILL_SHEETS\.has\(sheet\) \? 'skills' : FIRE_SHEETS\.has\(sheet\) \? 'fire' : null/.test(litSrc));
  check('§4c `?litdeskskills` in the switch table', /name: '\?litdeskskills', side: 'page', system: 'render', kind: 'switch', born: 6978/.test(read('tools/guards/lib/switches.mjs')));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
