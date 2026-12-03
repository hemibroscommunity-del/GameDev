/* ═══ v2.3.7103: THE SMOKE'S CRASH LOG, READ (card OG) ═══
 *
 * qa-smoke fails on a crash in the page's crash log, and no longer on the
 * thaw road's notes a slow runner's freeze writes there (tools/qa/
 * crashlogVerdict.mjs says why).  This holds that the mend hides no crash:
 *   §1 a log of freeze notes alone passes; empty or absent passes;
 *   §2 a real crash among the notes fails, and only it is named;
 *   §3 a log it cannot read fails;
 *   §4 every note is a kind the game records (src/), so a renamed kind can't
 *      leave a dead entry; none is one crashTrap sends at once (_IMMEDIATE);
 *      all but the rejoin note are crashTrap's _QUIET ("context, not events");
 *   §5 qa-smoke gates on the verdict, never on the raw log's presence.
 * Reads files only; imports no worker code.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FREEZE_NOTES, crashesIn } from '../qa/crashlogVerdict.mjs';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const ROOT = new URL('../../', import.meta.url).pathname;
const at = (kind, msg) => ({ t: '2026-12-02T23:50:00.000Z', kind, msg });
/* the notes as the slow runner wrote them (the smoke's output, 12-02) */
const FROZE = [at('resume', 'thaw wsState=1'), at('resume-resync', 'thaw away 8s, forcing rejoin'),
  at('audio-kick', 'first tap after freeze 8s: context was running')];

/* §1 */
check('§1 a slow runner\'s freeze notes alone are no crash', crashesIn(JSON.stringify(FROZE)).length === 0);
check('§1b no log, an empty log: no crash', crashesIn(null).length === 0 && crashesIn('').length === 0 && crashesIn('[]').length === 0);

/* §2 */
for (const kind of ['error', 'rejection', 'CONTEXT_LOST', 'gl-context-lost', 'pixi-render-err', 'body-sheet-failed', 'died', 'dead-pipe']) {
  const got = crashesIn(JSON.stringify([...FROZE, at(kind, 'boom')]));
  check('§2 a \'' + kind + '\' among the notes fails, named alone', got.length === 1 && got[0].kind === kind, got);
}
check('§2b an entry with no kind is a crash', crashesIn(JSON.stringify([{ msg: 'x' }])).length === 1);

/* §3 */
check('§3 an unreadable log fails', crashesIn('{oops').length === 1 && crashesIn('{"a":1}').length === 1);

/* §4 */
function walk(dir, out) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|jsx|mjs)$/.test(n)) out.push(readFileSync(p, 'utf8'));
  }
  return out;
}
const SRC = walk(join(ROOT, 'src'), []).join('\n');
const recorded = (k) => SRC.includes("recordCrash('" + k + "'") || SRC.includes("_forceRejoin('" + k + "'");
check('§4 every note is a kind the game records', FREEZE_NOTES.every(recorded), FREEZE_NOTES.filter((k) => !recorded(k)));
const TRAP = readFileSync(join(ROOT, 'src/debug/crashTrap.js'), 'utf8');
const setOf = (name) => { const m = TRAP.match(new RegExp('const ' + name + ' = new Set\\(\\[([^\\]]*)\\]\\)')); return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : null; };
const IMM = setOf('_IMMEDIATE'), QUIET = setOf('_QUIET');
check('§4b crashTrap\'s two sets read', Array.isArray(IMM) && IMM.length > 0 && Array.isArray(QUIET) && QUIET.length > 0);
check('§4c no note is a kind crashTrap sends at once', IMM && FREEZE_NOTES.every((k) => !IMM.includes(k)));
check('§4d all but the rejoin note ride quiet in crashTrap', QUIET && FREEZE_NOTES.filter((k) => k !== 'resume-resync').every((k) => QUIET.includes(k)));

/* §5 */
const SMOKE = readFileSync(join(ROOT, 'tools/qa/qa-smoke.mjs'), 'utf8');
check('§5 qa-smoke gates on the crashes, not the raw log',
  /const crashes = crashesIn\(crashlog\);/.test(SMOKE) && /process\.exit\(!joined \|\| pageErrors > 0 \|\| crashes\.length > 0 \? 1 : 0\);/.test(SMOKE)
  && !/\|\| crashlog \?/.test(SMOKE));

console.log(`\nsmoke-crashlog: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
