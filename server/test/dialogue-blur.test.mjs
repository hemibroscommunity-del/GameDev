/* ═══ v2.3.7191 (card PERF PR 12): THE DIALOGUE'S BACKDROP KEEPS ITS BLUR ═══
 *
 * The dark backdrop behind a townsperson's words and the quest windows
 * blurs the world a little (2 px, `.bt-npcdlg-scrim`).  It is the stylesheet's
 * one blur, kept by the owner's own word after the review of 2026-10-19, which
 * had suggested removing it: "Keep blur" (v2.3.3481; docs/UI-DESIGN-NOTES.md,
 * "Decided (2026-10-19)" and its "Please don't suggest").  v2.3.7180 took it
 * off and darkened the backdrop from 62% to 72%, in a performance change that
 * said nothing of the look, and nothing failed: no test read the rule.  This
 * one does.
 *
 *   1. The rule holds the blur under both spellings, and the 62% backdrop
 *      (RED on v2.3.7180: no blur, 72%).
 *   2. The notes still say it is kept.  If the owner ever says otherwise, the
 *      rule, the notes and this suite change together, with their words.
 * Break proofs (run in a copy, 2026-12-08): v2.3.7180's rule back -> 1a, 1b
 * red; either spelling alone left out (`-webkit-backdrop-filter` is iPhone
 * Safari's), or the blur made 6 px -> 1a red; the owner's "Keep blur" out of
 * the notes, or their "please don't suggest" line -> 2a red.  (The rule
 * moved to another sheet of the ui system is still found: not a break.)
 *
 * TRAPS §350 (one case): the dialogue backdrop's 2 px blur, kept by the owner's word, is in the stylesheet under both spellings. Break: src/styles/game.css: v2.3.7180's rule back (72%, no blur) -> FAIL (tried 2026-12-08).
 *
 * Pure node: the stylesheet is read by system (tools/guards/lib/filesOf.mjs). */
import { readFileSync } from 'node:fs';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}

/* the one rule that opens `.bt-npcdlg-scrim{`, its comments taken out */
const sheets = [...readSystem('ui').values()].filter((t) => /(^|\n)\.bt-npcdlg-scrim\{/.test(t));
const css = sheets.length === 1 ? sheets[0] : '';
const at = css.search(/(^|\n)\.bt-npcdlg-scrim\{/);
const rule = at < 0 ? '' : css.slice(at, css.indexOf('\n}', at)).replace(/\/\*[\s\S]*?\*\//g, '');

check('1a the dialogue\'s backdrop blurs the world 2 px, under both spellings (RED on v2.3.7180: taken off)',
  /(^|[;\s])backdrop-filter:blur\(2px\);/.test(rule) && /-webkit-backdrop-filter:blur\(2px\);/.test(rule), { sheets: sheets.length, rule: rule.slice(0, 300) });
check('1b ...over a 62% dark backdrop (RED on v2.3.7180: 72%)',
  /background:rgba\(4,7,9,\.62\);/.test(rule) && !/background:rgba\(4,7,9,\.72\)/.test(rule), rule.slice(0, 300));

const notes = readFileSync(new URL('../../docs/UI-DESIGN-NOTES.md', import.meta.url), 'utf8');
check('2a the notes still say the owner kept it ("Keep blur"), and that removing it is not to be suggested',
  /the owner: "Keep blur" \(v2\.3\.3481\)/.test(notes) && /Removing the dialogue backdrop's 2 px blur \(the owner kept it, below\)/.test(notes));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all dialogue-blur checks passed');
