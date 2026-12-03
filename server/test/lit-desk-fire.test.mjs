/* ═══ v2.3.6979: LIT 2D, A COMPUTER'S FIRE-LIGHTER AND SHIELD (card LIT, PR 19) ═══
 *
 * The page's rules for part 19 of lit 2D: the fire-lighter, the one gathering
 * figure a computer still drew flat (LIT-15's "Left flat" item 1: his figure
 * had no look set, so no shape to read).  His strip is baked once as the set
 * 'fire' (lookSets/fire.js through tools/art/role-bake.mjs, his own bake
 * _bakeFireSplit as its recolour; its shape by tools/art/shape-bake.mjs), and
 * his strips are told it where the effects renderer cuts them.  It imports
 * nothing from server/src, deploys nothing.  Pixi is stood in as
 * lit-desk.test does; the page is a computer's (`?lookpalette=0`: the look
 * program not drawing, so the lit form may).
 *
 *   §1 every frame the game cuts (packed, or whole) lands on its own cell of
 *      'fire', at the strip's own frame (384 x 512, the renderer's FIRE_FW,
 *      FIRE_FH);
 *   §2 the set's recolour is the renderer's (_bakeFireSplit: the skin
 *      window, the keep boxes, the glow's trousers, the log to bark);
 *   §3 the makers that tag (your figure, your drawings' layer, a peer's
 *      figure and drawings through STANDIN_INK's `lit`), the set read by the
 *      lit form behind `?litdeskskills=0`, its shapes on file;
 *   §4 a phone gains nothing: no phone registers the set, it is not a sheet
 *      of 'skills' (which every phone drawing the townsfolk's trades loads
 *      whole), its bar written with its reason;
 *   §5 the shield (found flat by this part: its three views were told no
 *      sheet): the set 'shield', a view's picture told it where it loads.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-15.md):
 *   D1 the fire-lighter told a sheet of 'skills' (no such sheet there: his
 *      frames read nothing, flat): §3a;
 *   D2 his drawings' layer left untold (the drawings flat over a lit
 *      figure): §3b;
 *   D3 the light on the wrong side: mp-litlook desk-fire (by reading);
 *   D4 the shield's views left untold (flat, as found): §5d.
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

/* a computer's page: the look program not drawing, so frames are told */
globalThis.location = { search: '?lookpalette=0' };
const D = await import('../../src/rendering/litDesk.js');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const m = JSON.parse(read('public/sprites/look/fire/roles.json'));
const litSrc = read('src/rendering/litDesk.js');
const fxSrc = [...readSystem('render').values()].join('\n');
const setSrc = read('src/rendering/lookSets/fire.js');
const leaf = read('src/rendering/leaves/effects-skills.js');
const FW = +((leaf.match(/FIRE_FW = (\d+)/) || [])[1]), FH = +((leaf.match(/FIRE_FH = (\d+)/) || [])[1]);

/* §1 every frame on its cell */
{
  const e = m.sheets['fire-south'];
  const fw = e.fw || m.fw, fh = e.fh || m.fh;
  check('§1a the set holds one sheet, his, at the strip\'s own frame (' + FW + ' x ' + FH + ', the renderer\'s), ds 1, a cell a frame',
    Object.keys(m.sheets).join() === 'fire-south' && m.set === 'fire' && fw === FW && fh === FH && (e.ds || 1) === 1 && e.cells.length === e.frames && e.frames >= 8, { fw, fh, frames: e.frames });
  const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw, cells: e.cells, native: false };
  const wrong = [];
  let n = 0;
  e.cells.forEach((c, i) => {
    if (c[6]) return;
    n++;
    const g = D.litDeskGeometry(info, i, { x: 640 + c[0], y: 20, width: c[4], height: c[5] }, { x: c[2], y: c[3] }, { width: fw }, 8192, 1024);
    if (!g || g.kd !== 1 || (640 + c[0]) + g.ox !== c[0] || 20 + g.oy !== c[1]) wrong.push({ i, g, c });
    const g2 = D.litDeskGeometry(info, i, { x: i * fw, y: 0, width: fw, height: fh }, null, null, 8192, 1024);
    const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
    if (!g2 || g2.kd !== 1 || (i * fw + tx) + g2.ox !== c[0] || ty + g2.oy !== c[1]) wrong.push({ i, g2, c, whole: true });
  });
  check('§1b every fire-lighter frame lands on its cell, cut or whole (' + n + ' frames)', n === e.frames && wrong.length === 0, wrong.slice(0, 3));
}

/* §2 his own bake */
{
  const opts = (fxSrc.match(/const FIRE_SKIN_OPTS = (\{[^}]*\});/) || [])[1];
  const copy = (setSrc.match(/FIRE_SKIN_OPTS_COPY = Object\.freeze\((\{[^}]*\})\)/) || [])[1];
  check('§2a the skin window is the renderer\'s (FIRE_SKIN_OPTS)', !!opts && opts === copy, { opts, copy });
  const game = /recolorStandInSkinSplit\(img, skinT, FIRE_FH, \{ \.\.\.FIRE_SKIN_OPTS, frameW: FIRE_FW,\s*keepBoxes: FIRE_KEEP_BOXES, art, regions: FIRE_INK_REGIONS, glowLegs: true, patK: STANDIN_GARB_K\.fire,\s*\.\.\.\(clothes \? \{ \.\.\.clothes, pantsWide: true, legless:/.test(fxSrc);
  const set = /recolorStandInSkinSplit\(src\.img, T\[1\] \|\| null, FIRE_FH, \{ \.\.\.FIRE_SKIN_OPTS_COPY, frameW: FIRE_FW,\s*keepBoxes: FIRE_KEEP_BOXES, art: null, regions: FIRE_INK_REGIONS, glowLegs: true, patK: STANDIN_GARB_K\.fire,\s*pantsT: T\[2\] \|\| null, shoesT: T\[3\] \|\| null, garb: null, pantsWide: true, legless: false \}\)/.test(setSrc);
  check('§2b the set bakes as _bakeFireSplit does (keep boxes, his drawings\' regions, the glow\'s trousers, wide), no drawings, no patterns, legs on', game && set, { game, set });
  /* the log: the renderer's _fireLogToBark, step for step, but its switches and its probe */
  const body = (src, name) => {
    const i = src.indexOf('function ' + name + '(');
    if (i < 0) return '';
    const j = src.indexOf('\n}\n', i);
    return src.slice(src.indexOf('{', i), j).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
  };
  const a = body(fxSrc, '_fireLogToBark').replace('const lit = FIRE_LOG_LIT_OFF ? null : _litLogKey(fd, w, bh, fileKey);', 'const lit = _litLogKey(fd, w, bh, fileKey);').replace(' _fireLogWood = n;', '');
  const b = body(setSrc, 'logToBark');
  check('§2c his log turned to bark as the renderer turns it (_fireLogToBark), kept from the default look', !!a && a === b && /keepFromDefault: true/.test(setSrc) && /logToBark\(src\.img, out\.cv\)/.test(setSrc), { a: a.slice(0, 120), b: b.slice(0, 120) });
  check('§2d the strip the set bakes is the one the game loads (firemaking-strip.webp at FIRE_STRIP_V)',
    /const FIRE_URL = `\/sprites\/skills\/firemaking-strip\.webp\?v=\$\{FIRE_STRIP_V\}`/.test(fxSrc) && /FIRE_SET_URL = `\/sprites\/skills\/firemaking-strip\.webp\?v=\$\{FIRE_STRIP_V\}`/.test(setSrc));
}

/* §3 the makers, the set, the shapes */
{
  check('§3a your figure told his sheet where it is cut (_fireFrames), in his own set', /litDeskTagSkill\(this\._own\(_sliceStandIn\(cv, FIRE_FW, FIRE_FH, n, '_fireFrames', true\)\), 'fire-south'\)/.test(fxSrc)
    && D.LIT_DESK_FIRE_SHEETS.has('fire-south') && !D.LIT_DESK_SKILL_SHEETS.has('fire-south'));
  check('§3b your drawings\' layer over him told the same (_fireFramesInk)', /litDeskTagSkill\(this\._gpuOnly\(this\._own\(_sliceStandIn\(ink, FIRE_FW, FIRE_FH, n, '_fireFramesInk', false\)\)\), 'fire-south'\)/.test(fxSrc));
  check('§3c a peer\'s figure and drawings by STANDIN_INK\'s `lit` (_peerFigFrames, _peerStandInInk)', /fire: \{ fw: FIRE_FW, fh: FIRE_FH, url: \(\) => FIRE_URL, bake: _bakeFireSplit, lit: 'fire-south' \}/.test(fxSrc)
    && /_sliceStandIn\(cv, spec\.fw, spec\.fh, n, null, false\)\), spec\.lit\)/.test(fxSrc) && /_sliceStandIn\(ink, spec\.fw, spec\.fh, n, null, false\)\)\), spec\.lit\)/.test(fxSrc));
  check('§3d the set read by the lit form, behind the gathering figures\' `?litdeskskills=0`', /id: 'fire', manifest: '\/sprites\/look\/fire\/roles\.json', sw: 'litdeskskills'/.test(litSrc));
  const fr = [{}, {}];
  D.litDeskTagSkill(fr, 'fire-south');
  check('§3e on a computer his frames are told \'fire/fire-south\', each its number', fr[0]._btLitD === 'fire/fire-south' && fr[1]._btLitD === 'fire/fire-south' && fr[1].__btIx === 1 && D.litDeskStats().fireTagged === 1, fr);
  const cw = [{}];
  D.litDeskTagSkill(cw, 'chop-west');
  check('§3f ...and the woodcutter still \'skills/chop-west\'', cw[0]._btLitD === 'skills/chop-west');
  const e = m.sheets['fire-south'];
  const total = Math.ceil(e.w / 4) * Math.ceil(e.h / 4);
  const f = join(ROOT, 'public/world/shapes/look/fire.png');
  const png = existsSync(f) ? readFileSync(f) : null;
  check('§3g the shapes of \'fire\' on file, as many rows as his sheet needs', !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.ceil(total / 1024), png && [png.readUInt32BE(20), total]);
}

/* §4 a phone gains nothing */
{
  const reg = [];
  (function walk(d) {
    for (const x of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, x.name);
      if (x.isDirectory()) walk(p);
      else if (/\.(m?js|jsx)$/.test(x.name) && /registerLookSheets\(\s*'fire'|look\/fire\/roles\.json/.test(readFileSync(p, 'utf8'))) reg.push(p.slice(SRC.length));
    }
  })(SRC);
  check('§4a only the lit form (a computer\'s) reads the set: no phone registers it', reg.join() === 'rendering/litDesk.js', reg);
  const skills = JSON.parse(read('public/sprites/look/skills/roles.json'));
  check('§4b the fire-lighter is not a sheet of \'skills\' (every phone drawing the townsfolk\'s trades loads that set whole)', !Object.keys(skills.sheets).some((k) => /^fire/.test(k)));
  check('§4c his sheet\'s own bar written, with its reason (townsfolk-walk 6e\'s rule)', e2(m) && /'fire-south': \{ bar: 32, why: "[^"]{80,}" \}/.test(setSrc));
  function e2(mm) { return mm.sheets['fire-south'].bar === 32; }
}

/* §5 the shield (never checked before this part; flat, mp-litlook desk-shield) */
{
  const sm = JSON.parse(read('public/sprites/look/shield/roles.json'));
  const views = Object.keys(sm.sheets).sort().join();
  check('§5a the set \'shield\' holds the three views, one 64 x 64 frame each, every pixel kept (no roles)', views === '3q,front,side' && views === [...D.LIT_DESK_SHIELD_VIEWS].sort().join()
    && Object.values(sm.sheets).every((e) => e.frames === 1 && e.cells.length === 1 && (e.fw || sm.fw) === 64 && (e.fh || sm.fh) === 64) && sm.roles.join() === 'keep', { views, roles: sm.roles });
  /* a view loads whole (Assets: no trim, its own 64 frame) and lands on its sheet's one cell */
  const wrong = [];
  for (const [v, e] of Object.entries(sm.sheets)) {
    const c = e.cells[0];
    const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw: 64, cells: e.cells, native: false };
    const g = D.litDeskGeometry(info, 0, { x: 0, y: 0, width: 64, height: 64 }, null, { width: 64 }, 64, 64);
    const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
    if (!g || g.kd !== 1 || tx + g.ox !== c[0] || ty + g.oy !== c[1]) wrong.push({ v, g, c });
  }
  check('§5b each view\'s whole picture lands on its sheet\'s cell', wrong.length === 0, wrong);
  const t = {};
  D.litDeskTagShield(t, 'side');
  const odd = {};
  D.litDeskTagShield(odd, 'back');
  check('§5c on a computer a view\'s picture is told \'shield/<view>\' (a view the set lacks, nothing)', t._btLitD === 'shield/side' && t.__btIx === 0 && !odd._btLitD && D.litDeskStats().shieldTagged === 1, { t, odd });
  const ss = read('src/rendering/shieldSprites.js');
  check('§5d told where the views load (shieldSprites.js took: the one texture the slung pair, the held sprite and the clone behind draw)', /SHEETS\[view\]\.tex = litDeskTagShield\(tex, view\)/.test(ss));
  check('§5e the set read by the lit form, behind the kit\'s `?litdeskkit=0`', /id: 'shield', manifest: '\/sprites\/look\/shield\/roles\.json', sw: 'litdeskkit'/.test(litSrc));
  let total = 0;
  for (const e of Object.values(sm.sheets)) total += Math.ceil(e.w / 4) * Math.ceil(e.h / 4);
  const f = join(ROOT, 'public/world/shapes/look/shield.png');
  const png = existsSync(f) ? readFileSync(f) : null;
  check('§5f the shapes of \'shield\' on file, as many rows as its sheets need', !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.max(1, Math.ceil(total / 1024)), png && [png.readUInt32BE(20), total]);
  const reg = /registerLookSheets\(\s*'shield'/.test([...readSystem('render').values()].join('\n'));
  check('§5g no phone registers the set', !reg);
  const ls = read('src/rendering/lookSets/shield.js');
  check('§5h the bake reads the files the game loads (SHIELD_VIEW_URLS)', /loadImage\(SHIELD_VIEW_URLS\[sheet\]\)/.test(ls) && /export const SHIELD_VIEW_URLS/.test(ss));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
