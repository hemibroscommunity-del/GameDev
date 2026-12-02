/* ═══ v2.3.6966: LIT 2D, THE BRO WITH DRAWINGS (card LIT, PR 7) ═══
 *
 * The owner, 2026-12-02, on the iPhone: "I don't see lit 2d effect on my bro
 * character yet".  His look wears the One Eye style and checked boots, which
 * the shared colour numbers refuse (playerSkins.js getLookBodyFrame), so his
 * whole body was a full-colour copy drawn by Pixi's flat program.  Now, while
 * the lit look program draws, such a body comes from the numbers (lit) and
 * its drawings alone are baked and laid over it.  The page's rules for that
 * (src/rendering/bodyRecolor.js, playerSkins.js, lookPalette.js,
 * bodyBakeWorker.js, the renderer read by its system): it imports nothing from
 * server/src, deploys nothing.  Pixi is stood in as lit-ground.test does.
 *
 *   §1 the drawings alone: every pixel the drawings left the same made clear,
 *      the rest kept exactly;
 *   §2 their own sheet: its own key (never the full copy's), baked by the same
 *      worker and the page alike, never cut to one blob a frame;
 *   §3 only while the LIT look program draws (`?lit=0`, a computer, a software
 *      chip: never asked, today's picture);
 *   §4 only where the numbers can stand for the body: bare (armour's masked
 *      frames read the full copy), not fishing, not in a baked shirt, not the
 *      south block; and laid over the numbers' frame alone;
 *   §5 baked behind the loading screen (preloading is law).
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-7.md):
 *   D1 a pixel the drawings left alone kept in the overlay (a flat copy of
 *   the body over the lit one): §1b;  D2 the marks asked for with no lit gate
 *   (`?lit=0` no longer today's picture): §3a;  D3 the marks laid over an
 *   armoured body: §4a;  D4 the jog's blob cut run on the marks (a pattern
 *   lost on one boot): §2c.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* the renderer by its system, never its path */

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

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

const read = (f) => readFileSync(join(SRC, f), 'utf8');
const RECOLOR = read('rendering/bodyRecolor.js');
const SKINS = read('rendering/playerSkins.js');
const LOOK = read('rendering/lookPalette.js');
const WORKER = read('rendering/bodyBakeWorker.js');
const ER = [...readSystem('render').values()].join('\n');   /* the renderer's files, by system */
/* a function's text, from its line to the next top-level line */
function fnText(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  const j = src.indexOf('\n}\n', i);
  return src.slice(i, j < 0 ? undefined : j + 2);
}

/* §1 the drawings alone */
const R = await import('../../src/rendering/bodyRecolor.js');
{
  const base = new Uint8ClampedArray([10, 20, 30, 255, 200, 50, 40, 255, 0, 0, 0, 0, 90, 90, 90, 128]);
  const d = new Uint8ClampedArray(base);
  d[4] = 43; d[5] = 58; d[6] = 103;          /* a boot's check stamped */
  d[12] = 91;                                 /* one channel touched */
  const kept = R.marksOfDiff(d, base);
  check('§1a the pixels a drawing changed are kept exactly', kept === 2 && d[4] === 43 && d[5] === 58 && d[6] === 103 && d[7] === 255 && d[12] === 91 && d[15] === 128, { kept, d: [...d] });
  check('§1b every pixel the drawings left the same is clear (D1)', d[0] === 0 && d[1] === 0 && d[2] === 0 && d[3] === 0 && d[8] === 0 && d[11] === 0, [...d]);
  const body = fnText(RECOLOR, 'export function recolorBodyToCanvas(');
  const iBase = body.indexOf('const _marksBase = marksOnly');
  const iStamp = body.indexOf('stampPattern(d, w, h, FW, pantsPaint');
  const iBlank = body.indexOf('if (eyeBlankRects) _blankEyes(');
  const iMarks = body.indexOf('if (_marksBase) {');
  const iTool = body.indexOf('if (tool && !TOOL_SOLID_OFF)');
  check('§1c the picture is kept after the retint and before the first drawing', iBase > 0 && iStamp > iBase && body.slice(0, iBase).indexOf('stampRegion(d') < 0, { iBase, iStamp });
  check('§1d made clear after the eye\'s erase, before the solid tool, the eyes painted on the kept picture as the numbers paint them',
    iMarks > iBlank && iBlank > 0 && iTool > iMarks && /_paintEyes\(_marksBase/.test(body.slice(iMarks, iTool)) && /marksOfDiff\(d, _marksBase\)/.test(body.slice(iMarks, iTool)), { iBlank, iMarks, iTool });
  check('§1e bakeBodyFull hands `marks` on, never for fishing', /const \{[^}]*\bmarks \} = j;/.test(RECOLOR) && /!!marks && pose !== 'fish'\)/.test(RECOLOR));
}

/* §2 their own sheet */
{
  const keyFn = fnText(SKINS, 'export function bodySheetKey(');
  check('§2a the drawings\' sheet has its own key (MARKS_SEG before the pose)', /marks\) \{/.test(keyFn) && /\(marks \? MARKS_SEG : ''\)[\s\S]*'\|' \+ pose/.test(keyFn) && /export const MARKS_SEG = '\/mk';/.test(SKINS));
  check('§2b the worker\'s job and the page\'s bake both read it off the key',
    /marks: isMarksKey\(sheetKey\)/.test(fnText(SKINS, 'function buildBodySheet(')) && /const marks = isMarksKey\(sheetKey\);[\s\S]*bakeBodyFull\(img, \{.*eyeBlank, marks \}\)/.test(fnText(SKINS, 'function _buildBodySheetPage(')));
  check('§2c the jog\'s one-blob cut never runs on the drawings alone, page or worker (D4)',
    /dir === 'northeast' && !marks\) cv = stripDetachedComponents/.test(SKINS) && /dir === 'northeast' && !j\.marks\) cv = stripDetachedComponents/.test(WORKER));
}

/* §3 only while the lit look program draws */
{
  const want = fnText(SKINS, 'export function lookMarksWanted(');
  check('§3a asked only while the LIT look program draws (D2)', /!lookLitDrawing\(\)/.test(want) && /return lookBodyRefused\(pose, dir, art, eyeStyleId\)/.test(want), want);
  check('§3b the look program lit is its own answer, latched (lookLit), never the address alone',
    /export function lookLitDrawing\(\) \{ return lookLit\(\) === true; \}/.test(LOOK));
  check('§3c a look the numbers draw whole never asks (lookBodyRefused: an eye style\'s erase or a drawing)',
    /return !!eyeBlankFor\(pose, dir, eyeStyleId\) \|\| !!bodyArtSeg\(artForFacing\(art, dir\)\);/.test(SKINS));
}

/* §4 only where the numbers can stand for the body */
{
  const gate = fnText(ER, 'function _localLookMarks(');
  /* v2.3.6971 (card LIT, PR 12): bare, or under armour masked from the numbers (_marksArmourOk; `?litmarks=0` bare only) */
  const ok = fnText(ER, 'function _marksArmourOk(');
  check('§4a bare or under armour masked from the numbers, not the south block, not fishing (D3)',
    /if \(southBlock \|\| pose === 'fish' \|\| !_marksArmourOk\(getEquip\('chest'\), getEquip\('legs'\), pose\)\) return null;/.test(gate)
    && /\(_bareOf\(chest\) && _bareOf\(legs\)\) \|\| \(_marksUnderArmour && pose !== 'pickup' && lookArmourOn\(\)\)/.test(ok)
    && /const _marksUnderArmour = !sw\('litmarks'\);/.test(ER)
    && /const _lmk = _lookTex \? null : _localLookMarks\(pose, dir, frameIdx, _shirtT, _bodyArt, _southBlock\);/.test(ER)
    && /let tex = _lookTex \|\| \(_lmk && _lmk\.body\) \|\| /.test(ER), gate + ok);
  check('§4b laid over the numbers\' own frame alone, bare or its masked frame (the body drawn is that frame)',
    /_placeLookMarks\(display, !!_lmk && \(_bodyTex === tex \|\| !!\(_la && _la\.tex && _bodyTex === _la\.tex\)\), _lmk && _lmk\.marks, _bodyTex\);/.test(ER));
  /* v2.3.6971: the masked frame from the numbers asks with `marks` (getLookBodyEntries), only for a body that IS the marks' */
  const ent = fnText(SKINS, 'export function getLookBodyEntries(');
  check('§4e under armour the mask is made from the numbers only for a body with drawings laid over it',
    /if \(!\(marks && lookMarksWanted\(pose, dir, art, eyeStyleId\)\)\) \{/.test(ent)
    && /getLookBodyEntries\(getSkin\(\), getPants\(\), getShoes\(\), pose, dir, _shirtT, getEyeColor\(\), _bodyArt, getEyeStyle\(\), !!_lmk\)/.test(ER), ent);
  /* v2.3.6971: other players with drawings, the same gate and the same overlay */
  check('§4f other players with drawings: their numbers\' body and their drawings over it',
    /const _oLmk = _lookTex \? null : _peerLookMarks\(other, _oEq, pose, dir, frameIdx, _oShirtT, _oBodyArt\);/.test(ER)
    && /let tex = _lookTex \|\| \(_oLmk && _oLmk\.body\) \|\| /.test(ER)
    && /_placeLookMarks\(display, !!_oLmk && \(_sbt === tex \|\| !!\(_rla && _rla\.tex && _sbt === _rla\.tex\)\), _oLmk && _oLmk\.marks, _sbt\);/.test(ER)
    && /if \(!_marksUnderArmour \|\| pose === 'fish' \|\| !_marksArmourOk\(eq\.chest, eq\.legs, pose\)\) return null;/.test(fnText(ER, 'function _peerLookMarks(')));
  /* v2.3.6971: the residue sits over the drawings, so neither moves the other every frame (TRAPS §218) */
  check('§4g the residue placed over the drawings, each its own place',
    /const mk = slot === '_lookResidue' \? display\._lookMarks : null;/.test(fnText(ER, 'function _placeLookResidue(')));
  const get = fnText(SKINS, 'export function getLookMarksFrame(');
  check('§4c not in a baked shirt; nothing until its sheet is in (the old path draws)',
    /if \(shirtT\) \{[^}]*return null; \}/.test(get) && /if \(!lookMarksWanted\(pose, dir, art, eyeStyleId\)\)/.test(get) && /if \(!Array\.isArray\(sheet\)\) \{[^}]*return null; \}/.test(get), get);
  const place = fnText(ER, 'function _placeLookResidue(');
  check('§4d the overlay hides itself over any other frame (its own slot, the residue\'s rule)',
    /let g = display\[slot\];/.test(place) && /sb\.texture === g\._forTex/.test(place) && /'_lookMarks'\)/.test(ER));
}

/* §5 behind the loading screen */
{
  const pre = fnText(SKINS, 'export function preloadBodyAll(');
  check('§5 the drawings\' sheets baked behind the loading screen once lit or flat is known, instead of the full copy (flat: the copy, as before)',
    /if \(\(blank \|\| a\) && lookPaletteWanted\(\)\) marksAsk\.push\(\[pose, dir, a, full\]\);/.test(pre) && /whenLitKnown\(\), preloadLookSheets\(\)\]\)[\s\S]*lookMarksWanted\(pose, dir, a, styleId\) \? _marksSheet\(.*\) : full\(\)/.test(pre));
}

console.log(`\nlit-bro: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
