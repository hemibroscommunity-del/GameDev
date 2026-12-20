/* ═══ v2.3.7123: LIT 2D, THE TOWNSFOLK WITH DRAWINGS (card LIT, PR 23) ═══
 *
 * Four townsfolk wear looks the shared colour numbers refuse (an eye style:
 * the Farmer's wtf eyes, the Beastmaster's sleepy ones; a stripe on the
 * trousers): drawn from full-colour copies, flat, 16 to 18 MB of them held
 * (docs/plan/census/LIT-22.md).  Now, while lit, such a pose is the numbers'
 * frame with his drawings laid over it, as every other player's since LIT 12,
 * and the loading screen bakes his drawings' sheet instead of the copy.  The
 * page's rules, read from its files (src/rendering/): it imports nothing from
 * server/src, deploys nothing.  The functions' own texts run here with their
 * inputs stood in where they decide.
 *
 *   §1 _drawFolk: the numbers' frame with the drawings over it where the
 *      numbers refuse him, lit; the copy otherwise (flat, `?litfolk=0`, the
 *      drawings' sheet not in); the overlay hidden over any other frame;
 *   §2 prewarmFolkBodies: lit or flat known first (the same loading screen
 *      waits), then the drawings' sheet for a refused look INSTEAD of the
 *      copy; flat or `?litfolk=0`: the copy, as before;
 *   §3 the far-from-town step asks the drawings' sheets' keys too (they are
 *      let go of from the chip with the rest), baking nothing;
 *   §4 its switch.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-23.md):
 *   D1 the copy still baked beside the drawings' sheet: §2b;  D2 decided
 *   before lit is known (spares nothing): §2a;  D3 the overlay left over the
 *   copy: §1b;  D4 the far step baking a drawings' sheet: §3.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* the renderer by its system, never its path */

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const SRC = new URL('../../src/', import.meta.url).pathname;
const SKINS = readFileSync(join(SRC, 'rendering/playerSkins.js'), 'utf8');
const SWITCHES = readFileSync(join(SRC, 'game/switches.js'), 'utf8');
const ER = [...readSystem('render').values()].join('\n');
function fnText(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  const j = src.indexOf('\n}\n', i);
  return src.slice(i, j < 0 ? undefined : j + 2);
}

/* §1 the draw */
{
  const i = ER.indexOf('  _drawFolk(S, now, npc, display) {');
  const draw = i >= 0 ? ER.slice(i, ER.indexOf('\n  _updateNPCs(', i)) : '';
  const make = fnText(ER, 'export function createFolkFigure(');
  const build = new Function(make.replace('export ', '') + '\nreturn createFolkFigure;')();
  class Group { children = []; addChild(child) { this.children.push(child); } }
  class Layer { anchor = { set: (x, y) => { this.center = [x, y]; } }; }
  const figure = build(Group, Layer, 'shade');
  check('vendors keep their dress layers and share body shading without a second set of combat displays',
    draw.includes('createFolkFigure(') && !draw.includes('createOtherPlayerDisplay(') &&
    figure._vShadeRef === figure._spriteBody && figure._vShadeKids === 'shade' &&
    figure._spriteBody.center.join() === '0.5,0.5' && figure.children.length === 12 &&
    figure.children.every(s => !s.visible) && !figure._uiLayer && !figure._weaponContainer &&
    figure.children.indexOf(figure._gearShirt) > figure.children.indexOf(figure._spriteBody) &&
    figure.children.at(-1) === figure._headwearSprite);
  const lt = fnText(ER, 'export function folkLookTex(');
  check('§1a lit and refused: the numbers\' frame with his drawings over it (getLookMarksFrame), only where the numbers refuse him whole',
    /folk\._fmk = \(!lookTex && FOLK_MARKS\) \? getLookMarksFrame\(look\.skin, look\.pants, look\.shoes, pose, dir, frameIdx, null, look\.eyeColor, art, look\.eyeStyle\) : null;/.test(lt)
    && /return lookTex \|\| \(folk\._fmk && folk\._fmk\.body\);/.test(lt)
    && /const tex = folkLookTex\(folk, look, pose, dir, frameIdx, art\)\s*\|\| getBodyFrame\(look\.skin, look\.pants, look\.shoes, pose, dir, frameIdx, null, 'none', look\.eyeColor, art, look\.eyeStyle, true\);/.test(draw), lt + draw.slice(0, 200));   /* v2.3.7165: + `true`, a townsperson (getBodyFrame `folk`) */
  check('§1b the drawings laid only over the numbers\' frame they belong to, hidden over the copy (D3)',
    /_placeLookMarks\(folk, !!folk\._fmk && tex === folk\._fmk\.body, folk\._fmk && folk\._fmk\.marks, tex\);/.test(draw));
  check('§1c ...placed after his size is set (the overlay copies the body\'s scale)',
    draw.indexOf('spriteBody.scale.y = sizeMul') < draw.indexOf('_placeLookMarks(folk,'));
  const get = fnText(SKINS, 'export function getLookMarksFrame(');
  check('§1d getLookMarksFrame is lit only and null while its sheet bakes (the copy draws then)',
    /if \(!lookMarksWanted\(pose, dir, art, eyeStyleId\)\)/.test(get) && /if \(!Array\.isArray\(sheet\)\) \{[^}]*return null; \}/.test(get)
    && /!lookLitDrawing\(\)/.test(fnText(SKINS, 'export function lookMarksWanted(')));
}

/* §2 behind the loading screen */
{
  const pw = fnText(ER, 'export function prewarmFolkBodies(');
  check('§2a lit or flat known first, the same promise the loading screen waits on (D2)',
    /if \(FOLK_MARKS && !marksDecidable\(\)\) return whenMarksDecidable\(\)\.then\(\(\) => prewarmFolkBodies\(jobs\)\);/.test(pw)
    && pw.indexOf('whenMarksDecidable()') < pw.indexOf('return awaitBodyBuilds('), pw.slice(0, 300));
  check('§2b a refused look, lit: his drawings\' sheet and never the copy (D1)',
    /folkPrewarmMarks\(look, j\.pose, dir, art\) \|\| getBodyFrame\(look\.skin, look\.pants, look\.shoes, j\.pose, dir, 0, null, 'none', look\.eyeColor, art, look\.eyeStyle, true\);/.test(pw)   /* v2.3.7165: + `true` (folk) */
    && /return FOLK_MARKS && folkMarksAsk\(look\.skin, look\.pants, look\.shoes, pose, dir, look\.eyeColor, art, look\.eyeStyle\);/.test(fnText(ER, 'export function folkPrewarmMarks(')));
  const ask = fnText(SKINS, 'export function folkMarksAsk(');
  const run = (wanted) => {
    const calls = [];
    const fn = new Function('lookMarksWanted', '_marksSheet', ask.replace(/^export /, '') + '\nreturn folkMarksAsk("s","p","b","jog","east","e",{},"sleepy");');
    const r = fn(() => wanted, (...a) => { calls.push(a); return null; });
    return { r, calls: calls.length };
  };
  const lit = run(true), flat = run(false);
  check('§2c folkMarksAsk: lit asks the drawings\' sheet (true); flat asks nothing (false: the copy)', lit.r === true && lit.calls === 1 && flat.r === false && flat.calls === 0, { lit, flat });
  const dec = fnText(SKINS, 'export function whenMarksDecidable(');
  check('§2d decidable once lit or flat is known AND the numbers are in', /Promise\.all\(\[whenLitKnown\(\), preloadLookSheets\(\)\]\)/.test(dec) && /_marksKnown = true;/.test(dec), dec);
}

/* §3 the far-from-town step */
{
  const ms = fnText(SKINS, 'function _marksSheet(');
  check('§3 a drawings\' sheet asked under bodyKeysAsked answers its key and bakes nothing (D4)',
    /if \(_askOnly\) \{ _askOnly\.push\(key\); return null; \}/.test(ms) && ms.indexOf('_askOnly') < ms.indexOf('buildBodySheet('), ms.slice(0, 500));
  check('§3b the step still asks the keys his own bake asks', /unloadBodySheets\(new Set\(bodyKeysAsked\(\(\) => \{ prewarmFolkBodies\(jobs\); \}\)\)\)/.test(ER));
}

/* §4 its switch */
check('§4 `?litfolk=0` (the switch table and the page\'s reader)', /export const FOLK_MARKS = !sw\('litfolk'\);/.test(ER) && /'litfolk': '0',/.test(SWITCHES));

console.log(`\nlit-folk: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
