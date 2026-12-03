/* ═══ v2.3.7120: LIT 2D, THE FULL COPIES THE LIT BRO NEVER DRAWS (card LIT, PR 22) ═══
 *
 * LIT 17's flag 4, measured by mp-bodysheets (docs/plan/census/LIT-22.md):
 * with the owner's look, lit, 33.9 MB of full-colour body sheets were held and
 * none drawn; 14.5 MB were his own, built by the loading screen's armour
 * readout (__btMaskedCoverage, which asked getBodyFrame for every frame), the
 * spare sets' pass (preloadBodyVariant) and preloadBodyAll.  Now such a sheet
 * is not built where the lit bro is drawn from the colour numbers
 * (playerSkins.js fullSheetSpared), and the readout never bakes
 * (peekBodyFrame).  The page's rules, read from its files (src/rendering/):
 * it imports nothing from server/src, deploys nothing.  The functions' own
 * texts run here with their inputs stood in.
 *
 *   §1 spared only while the lit look program draws the pose from the numbers
 *      (whole, or with the drawings over them), under armour too; KEPT facing
 *      south (the shield's south block draws the copy), fishing, picking up,
 *      flat, a computer, `?litmarks=0` for a drawn look, `?litsheets=0`;
 *   §2 the readout reads what is built and never bakes;
 *   §3 the three builders ask it (preloadBodyAll once lit or flat is known,
 *      behind the same loading screen; the spare sets' pass);
 *   §4 its switch.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-22.md):
 *   D1 south spared (the south block's copy gone): §1;  D2 spared flat
 *   (`?lit=0`, a computer): §1;  D3 the readout still baking: §2;
 *   D4 preloadBodyAll deciding before lit is known (spares nothing, or
 *   spares on a guess): §3.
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

/* §1 the gate */
{
  const gate = fnText(SKINS, 'export function fullSheetSpared(');
  const run = (o, pose = 'jog', dir = 'east') => {
    const env = {
      SHEETS_SPARE: !o.off,
      lookLitDrawing: () => !o.flat,
      lookPaletteWanted: () => !o.noPalette,
      lookPose: () => !o.noPose,
      lookArmourOn: () => !o.noArmour,
      lookBodyRefused: () => !!o.refused,
      lookMarksWanted: () => !o.noMarks,
      sw: (n) => (n === 'litmarks' ? !!o.marksOff : false),
    };
    const fn = new Function(...Object.keys(env), gate.replace(/^export /, '') + '\nreturn fullSheetSpared(P, D, null, null);'.replace('P', JSON.stringify(pose)).replace('D', JSON.stringify(dir)));
    return fn(...Object.values(env));
  };
  check('§1 lit, the numbers draw the pose whole: spared', run({}) === true);
  check('§1 lit, a drawn look, its drawings over the numbers: spared', run({ refused: true }) === true);
  check('§1 facing south (the shield\'s south block draws the copy): kept, every pose (D1)',
    ['stand', 'jog', 'hit', 'dodge', 'mine'].every((p) => run({}, p, 'south') === false));
  check('§1 fishing and picking up: kept', run({}, 'fish') === false && run({}, 'pickup') === false);
  check('§1 flat (`?lit=0`, a software chip): kept (D2)', run({ flat: true }) === false);
  check('§1 no look palette (a computer, `?lookpalette=0`): kept', run({ noPalette: true }) === false);
  check('§1 under armour not drawn from the numbers (lookArmourOn false): kept', run({ noArmour: true }) === false);
  check('§1 a pose the numbers lack: kept', run({ noPose: true }) === false);
  check('§1 a drawn look with `?litmarks=0` (the copy under armour): kept', run({ refused: true, marksOff: true }) === false);
  check('§1 a drawn look whose drawings are not laid over the numbers: kept', run({ refused: true, noMarks: true }) === false);
  check('§1 `?litsheets=0`: kept', run({ off: true }) === false);
}

/* §2 the readout never bakes */
{
  const peek = fnText(SKINS, 'export function peekBodyFrame(');
  check('§2 peekBodyFrame reads the store and builds nothing (D3)',
    !!peek && !/buildBodySheet|_bodyLater|_buildSink/.test(peek) && /Array\.isArray\(entry\) && entry\.length \?/.test(peek), peek);
  const c0 = ER.indexOf('window.__btMaskedCoverage = () => {'), c1 = ER.indexOf('window.__btMaskedSources', c0);
  const cov = c0 >= 0 && c1 > c0 ? ER.slice(c0, c1) : '';
  check('§2 the armour readout (read at every loading screen\'s lift) asks peekBodyFrame, never getBodyFrame (D3)',
    !!cov && /peekBodyFrame\(getSkin\(\), getPants\(\), getShoes\(\), pose, dir, f, getEyeColor\(\), art, getEyeStyle\(\)\)/.test(cov)
    && !/getBodyFrame\(/.test(cov) && /if \(tex && _maskedBodyCache\.has\(_maskedKey\(tex, worn, 6\)\)\) out\.have\+\+;/.test(cov), cov.slice(0, 300));
}

/* §3 the builders ask it */
{
  const all = fnText(SKINS, 'export function preloadBodyAll(');
  check('§3 preloadBodyAll: a look the numbers draw waits for lit or flat, then builds only what is not spared (D4)',
    /else if \(lookPaletteWanted\(\)\) spareAsk\.push\(\[pose, dir, a, full\]\);/.test(all)
    && /Promise\.all\(\[whenLitKnown\(\), preloadLookSheets\(\)\]\)[\s\S]*spareAsk\.map\(\(\[pose, dir, a, full\]\) =>\s*\(fullSheetSpared\(pose, dir, a, styleId\) \? \(_sparedStats\.preload\+\+, null\) : full\(\)\)/.test(all)
    && /tasks\.push\(/.test(all.slice(all.indexOf('if (spareAsk.length)'))), all.slice(-800));
  check('§3 ...flat or no palette, at once as before', /else tasks\.push\(full\(\)\);/.test(all));
  const variant = fnText(SKINS, 'export function preloadBodyVariant(');
  check('§3 the spare sets\' pass (preloadBodyVariant) skips a spared sheet',
    /if \(!shirtT && fullSheetSpared\(pose, dir, a, styleId\)\) \{ _sparedStats\.variant\+\+; continue; \}/.test(variant), variant);
  check('§3 the townsfolk\'s bake is untouched (prewarmFolkBodies asks getBodyFrame, no gate)',
    !/fullSheetSpared/.test(fnText(ER, 'export function prewarmFolkBodies(')));
}

/* §4 its switch */
check('§4 `?litsheets=0` (the switch table and the page\'s reader)', /const SHEETS_SPARE = !sw\('litsheets'\);/.test(SKINS) && /'litsheets': '0',/.test(SWITCHES));

console.log(`\nlit-sheets: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
