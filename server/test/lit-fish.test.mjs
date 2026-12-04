/* ═══ v2.3.7124: LIT 2D, THE OWNER FISHING (card LIT, PR 24) ═══
 *
 * The owner's fishing pose was his full-colour fish sheet (getFishFrame: the
 * rod in pine, his drawings unmirrored, his colours), which the light never
 * reached, 1.9 MB held: the numbers refuse it (a drawing), and LIT 7 kept the
 * drawings alone away from fishing.  Now, while lit and BARE (no chest, legs
 * or shirt: dressed, _placeFishHead reads the copy's pixels), his cast is the
 * numbers' fish frame (the rod is in it) with his drawings alone laid over it,
 * and the loading screen bakes that sheet instead of the copy.  The page's
 * rules, read from its files (src/rendering/): it imports nothing from
 * server/src, deploys nothing.  The functions' own texts run here with their
 * inputs stood in where they decide.
 *
 *   §1 the draw: bare and lit, the drawings over the numbers' fish frame;
 *      dressed, the south block, flat, `?litfish=0`, no drawings or the sheet
 *      not in: the copy;
 *   §2 the bake: the drawings alone for fishing too; behind the loading screen
 *      once lit or flat is known, bare: that sheet INSTEAD of the copy;
 *      dressed (then or at an equip later): the copy;
 *   §3 the armour readout never bakes the fish sheet (it built the copy at
 *      every loading screen's lift);
 *   §4 its switch.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-24.md):
 *   D1 the drawings laid over a dressed fisher (the head overlay reads the
 *   copy): §1a;  D2 the fish bake still whole (a flat copy laid over the lit
 *   body): §2a;  D3 decided before lit is known (the copy baked): §2b;
 *   D4 the readout baking the copy: §3.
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
const RECOLOR = readFileSync(join(SRC, 'rendering/bodyRecolor.js'), 'utf8');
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
  const lm = fnText(ER, 'export function _localLookMarks(');
  check('§1a fishing: the drawings over the numbers only bare (no chest, legs or shirt) and not in the south block (D1)',
    /if \(pose === 'fish'\) return \(!southBlock && _bareOf\(getEquip\('chest'\)\) && _bareOf\(getEquip\('legs'\)\) && _bareOf\(getEquip\('shirt'\)\)\) \? getFishMarksFrame\(bodyArt, frameIdx, getSkin\(\), getPants\(\), getShoes\(\)\) : null;/.test(lm), lm.slice(0, 400));
  const lit = fnText(SKINS, 'function _fishMarksLit(');
  const get = fnText(SKINS, 'export function getFishMarksFrame(');
  const run = (o) => {
    const env = {
      _fishMarksLit: () => !o.flat,
      _fishMarksArt: () => (o.noArt ? null : { a: 1 }),
      _fishMarksSheet: () => (o.baking ? 'loading' : ['m0', 'm1']),
      getLookFrame: () => (o.noBody ? null : 'body'),
      poseSkinTarget: (t) => t, skinTarget: (t) => t, pantsTarget: (t) => t, shoesTarget: (t) => t,
    };
    const fn = new Function(...Object.keys(env), get.replace(/^export /, '') + '\nreturn getFishMarksFrame({}, 3, "s", "p", "b");');
    return fn(...Object.values(env));
  };
  const ok = run({});
  check('§1b lit, drawings, the sheet in: the numbers\' fish frame and his drawings\' frame', !!ok && ok.body === 'body' && ok.marks === 'm1', ok);
  check('§1c flat (`?lit=0`, a computer, `?litfish=0`), no drawings, the sheet baking, no numbers: null (the copy)',
    run({ flat: true }) === null && run({ noArt: true }) === null && run({ baking: true }) === null && run({ noBody: true }) === null);
  check('§1e v2.3.7106: fishing decided on its own line; the next asks no fish (it never was: sitting 82\'s debt)',
    /\n  if \(southBlock \|\| !_marksArmourOk\(getEquip\('chest'\), getEquip\('legs'\), pose\)\) return null;/.test(lm)
    && lm.indexOf("if (pose === 'fish') return") >= 0 && (lm.match(/pose === 'fish'/g) || []).length === 1, lm.slice(0, 600));
  check('§1d lit means the lit look program drawing, the numbers having the pose, and the switch',
    /return FISH_MARKS && lookPaletteWanted\(\) && lookLitDrawing\(\) && lookPose\('fish'\);/.test(lit) && /const FISH_MARKS = !sw\('litfish'\);/.test(SKINS), lit);
}

/* §2 the bake */
{
  check('§2a the drawings alone for fishing too (a whole copy over the lit body would be flat) (D2)',
    /    !!marks\);   \/\* v2\.3\.6966; v2\.3\.7124/.test(RECOLOR) && !/!!marks && pose !== 'fish'/.test(RECOLOR));
  const pw = fnText(SKINS, 'function _fishPrewarm(');
  check('§2b lit or flat known first; then bare and lit, his drawings\' sheet, else the copy (D3)',
    /if \(FISH_MARKS && lookPaletteWanted\(\) && !marksDecidable\(\)\) return whenMarksDecidable\(\)\.then\(\(\) => _fishPrewarm\(art, skinId, pantsId, shoesId\)\);/.test(pw)
    && /if \(a && _fishMarksLit\(\) && _fishBare\(\)\) return Promise\.resolve\(_fishMarksSheet\(a, skinId, pantsId, shoesId\)\)/.test(pw)
    && /return prewarmFish\(art, skinId, pantsId, shoesId\);/.test(pw)
    && pw.indexOf('marksDecidable()') < pw.indexOf('_fishBare()'), pw);
  const all = fnText(SKINS, 'export function preloadBodyAll(');
  check('§2c behind the loading screen (preloadBodyAll) and on a change of look (prewarmBody)',
    /tasks\.push\(_fishPrewarm\(art, skinId, pantsId, shoesId\)\);/.test(all) && /_fishDressFollows\(\);/.test(all)
    && /if \(_fishFollows\) _fishPrewarm\(art, skinId, pantsId, shoesId\);/.test(SKINS));
  check('§2d a change of dress in play bakes the copy then (chest, legs, shirt)',
    /for \(const sl of \['chest', 'legs', 'shirt'\]\) onEquipChange\(sl, \(\) => \{ if \(_fishFollows\) _fishPrewarm\(/.test(fnText(SKINS, 'function _fishDressFollows(')));
  check('§2e bare is no chest, no legs and no shirt', /return \['chest', 'legs', 'shirt'\]\.every\(\(sl\) => \{ const it = getEquip\(sl\); return !it \|\| it === 'none'; \}\);/.test(SKINS));
}

/* §3 the readout */
{
  const c0 = ER.indexOf('window.__btMaskedCoverage = () => {'), c1 = ER.indexOf('window.__btMaskedSources', c0);
  const cov = c0 >= 0 && c1 > c0 ? ER.slice(c0, c1) : '';
  check('§3 the armour readout peeks at the fish sheet, never getFishFrame (D4)',
    /\(pose === 'fish'\) \? peekFishFrame\(art, f, getSkin\(\), getPants\(\), getShoes\(\)\)/.test(cov) && !/getFishFrame\(/.test(cov));
  check('§3b peekFishFrame is getFishFrame\'s key, read only', /return peekBodyFrame\(skinId \|\| null, pantsId \|\| null, shoesId \|\| null, 'fish', 'south', frameIdx, undefined, _fishArt\(art\), undefined\);/.test(fnText(SKINS, 'export function peekFishFrame(')));
}

/* §4 its switch */
check('§4 `?litfish=0` (the switch table and the page\'s reader)', /'litfish': '0',/.test(SWITCHES));

console.log(`\nlit-fish: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
