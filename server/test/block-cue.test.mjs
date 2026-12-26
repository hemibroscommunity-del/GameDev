/* ═══ v2.3.6947: THE BLOCK BUTTON'S FLASH, WHEN (card OG part 27; src/game/blockCue.js) ═══
 *
 * The owner, 2026-12-02: "have the block button flash for a moment so if you time it right you can block
 * incoming attacks".  The rule, played on the module:
 *
 *   1. its numbers are the worker's: the parry window is index.js PARRY_WINDOW_MS, the arc the shield's
 *      (gameSystems.js BLOCK_ARC_HALF), the flash as long as its CSS animation;
 *   2. the window this page's taps parry in sits LINE_MS before the hit, PARRY_MS long;
 *   3. a thumb that reacts to the flash (180 to 250 ms) lands inside it, for every wind-up the worker has
 *      (350 to 1200 ms), and so does one that taps as the flash fades;
 *   4. a short wind-up flashes the moment it is heard; one heard too late does not flash;
 *   5. the soonest hit wins; a blow from behind, or one that cannot be parried, gives none;
 *   6. `on` only between the flash's start and end;
 *   7. no flash with the shield up, dead, cooling down, the button off the screen, or ?blockflash=0;
 *   8. the wiring: the Block button hands its element over, BroTown's loop asks each frame, the class is
 *      set on a change only, and the switch has its row.
 *
 * Imports the client module only (no worker code); the worker's numbers are read as text.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOCK_CUE, cueWindow, facesBlow, pickCue, cueAllowed } from '../../src/game/blockCue.js';
import { findIn, systemNames } from '../../tools/guards/lib/filesOf.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(REPO, p), 'utf8');
/* found by system, never by a big file's path (tests-by-system) */
const findAll = (re) => systemNames().flatMap((n) => findIn(n, re));
let passes = 0, failures = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { failures++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}

/* ── 1 ── */
{
  const idx = read('server/src/index.js');
  const m = idx.match(/this\.PARRY_WINDOW_MS\s*=\s*(\d+)/);
  check('1a. PARRY_MS is the worker\'s parry window (index.js PARRY_WINDOW_MS)', !!m && Number(m[1]) === BLOCK_CUE.PARRY_MS, m && m[1]);
  const arcHit = findAll(/export const BLOCK_ARC_HALF\s*=\s*Math\.PI\s*\/\s*\d+/).find((h) => /^src\//.test(h.file));
  const arc = arcHit && arcHit.text.match(/Math\.PI\s*\/\s*(\d+)/);
  check('1b. the arc is the shield\'s (gameSystems.js BLOCK_ARC_HALF)', !!arc && Math.abs(BLOCK_CUE.ARC_DEG - 180 / Number(arc[1])) < 1e-9, arc && arc[1]);
  const css = read('src/styles/game.css');
  const a = css.match(/\.bt-blockflash::after\s*\{[^}]*animation:\s*bt-blockflash\s+(\d+)ms/);
  check('1c. the CSS flash lasts FLASH_MS', !!a && Number(a[1]) === BLOCK_CUE.FLASH_MS, a && a[1]);
  check('1d. the flash is short (120 to 200 ms) and draws no filter', BLOCK_CUE.FLASH_MS >= 120 && BLOCK_CUE.FLASH_MS <= 200 && !/\.bt-blockflash[^{]*\{[^}]*filter\s*:/.test(css));
}

/* ── 2, 3 ── */
{
  const T = BLOCK_CUE;
  const c = cueWindow(1000, 1000 + 900, T);
  check('2a. the window closes LINE_MS before the hit and is PARRY_MS long', !!c && c.close === 1900 - T.LINE_MS && c.close - c.open === T.PARRY_MS, c);
  /* every wind-up the worker has: basic 350-600, a throw's 350, the kits 900-1200 (telegraph.js) */
  const ups = [350, 400, 450, 500, 550, 600, 700, 900, 1000, 1200];
  const bad = [];
  for (const ms of ups) {
    const w = cueWindow(0, ms, T);
    if (!w) { bad.push({ ms, none: true }); continue; }
    for (const react of [180, 215, 250]) {
      const tap = w.start + react;
      if (!(tap >= w.open && tap <= w.close)) bad.push({ ms, react, tap, open: w.open, close: w.close });
    }
    /* tapping as it fades */
    if (!(w.end >= w.open && w.end <= w.close)) bad.push({ ms, fade: w.end, open: w.open, close: w.close });
  }
  check('3a. a thumb reacting in 180, 215 or 250 ms, and one tapping as it fades, parries, for every wind-up (350 to 1200 ms)', bad.length === 0, bad);
  /* the line wrong by 40 ms either way: the reacting thumb still lands */
  const off = [];
  for (const ms of [450, 600, 900]) {
    const w = cueWindow(0, ms, T);
    for (const err of [-40, 40]) {
      const open = w.open + err, close = w.close + err;
      for (const react of [180, 250]) { const tap = w.start + react; if (!(tap >= open && tap <= close)) off.push({ ms, err, react }); }
    }
  }
  check('3b. ...and still with the line 40 ms longer or shorter than LINE_MS', off.length === 0, off);
  const long = cueWindow(0, 900, T);
  check('3c. a long wind-up (a brute\'s slam, 900) does not flash at once: it waits for its moment', long.start > 300, long);
}

/* ── 4 ── */
{
  const w = cueWindow(5000, 5000 + 350);
  check('4a. a swarm\'s 350 ms flashes the moment it is heard', !!w && w.start === 5000, w);
  const late = cueWindow(5000, 5000 + BLOCK_CUE.LINE_MS + BLOCK_CUE.MIN_LEAD_MS - 1);
  check('4b. a wind-up heard too late to answer does not flash', late === null, late);
  check('4c. a land that is not a number does not flash', cueWindow(0, NaN) === null);
}

/* ── 5, 6 ── */
{
  const now = 10000;
  const a = { key: 'a', seenAt: now, land: now + 900, front: true };
  const b = { key: 'b', seenAt: now, land: now + 500, front: true };
  check('5a. the soonest hit wins', (pickCue([a, b], now) || {}).key === 'b');
  check('5b. a blow from behind is no flash, and the next one wins', (pickCue([a, Object.assign({}, b, { front: false })], now) || {}).key === 'a');
  check('5c. a blow that cannot be parried (a thrown ball) is none', pickCue([Object.assign({}, b, { parry: false })], now) === null);
  check('5d. a blow already landed is none', pickCue([{ key: 'x', seenAt: now - 900, land: now - 1, front: true }], now) === null);
  check('5e. nothing to pick, or no list, is none', pickCue([], now) === null && pickCue(null, now) === null);
  const c = pickCue([b], now);
  check('6a. on from the flash\'s start', pickCue([b], c.start).on === true && pickCue([b], c.start - 1).on === false);
  check('6b. off at its end', pickCue([b], c.end - 1).on === true && pickCue([b], c.end).on === false);
  check('5f. facing: inside 60 degrees yes, outside no, across the half-turn as well',
    facesBlow(0, Math.PI / 3) && !facesBlow(0, Math.PI / 3 + 0.01) && facesBlow(Math.PI - 0.1, -Math.PI + 0.1) && !facesBlow(0, Math.PI) && !facesBlow(NaN, 0));
}

/* ── 7 ── */
{
  const ok = { shown: true };
  check('7a. allowed with the button shown and nothing against it', cueAllowed(ok) === true);
  check('7b. none with the shield up, dead, cooling down, the button gone, or the switch thrown',
    !cueAllowed({ shown: true, shieldUp: true }) && !cueAllowed({ shown: true, dead: true }) && !cueAllowed({ shown: true, cooling: true })
    && !cueAllowed({ shown: false }) && !cueAllowed({ shown: true, off: true }) && !cueAllowed(null));
}

/* ── 8 ── */
{
  const btn = read('src/ui/panels/ShieldButton.jsx');
  const fl = read('src/ui/panels/blockFlash.js');
  check('8a. the Block button hands its element over (blockFlashEl)', /ref: blockFlashEl/.test(btn) || (/blockFlashEl\(el\)/.test(btn) && /ref:\s*setRoot/.test(btn)));
  check('8b. the game\'s loop asks each frame (blockFlashFrame)', findAll(/blockFlashFrame\(S, Date\.now\(\)\)/).length === 1);
  check('8c. the class is set only on a change (drawOnChange drawNow), never by React', /drawNow\(/.test(fl) && /classList\.(add|toggle)\(/.test(fl) && !/setState|useState/.test(fl));
  check('8d. no layout read in the wiring', !/getBoundingClientRect|clientWidth|offsetWidth|getComputedStyle/.test(fl));
  const sws = read('tools/guards/lib/switches.mjs');
  check('8e. ?blockflash has its row in the switch table', /name: '\?blockflash'/.test(sws) && /sw\('blockflash'\)/.test(fl));
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
