/* ═══ v2.3.6764: THE WORLD'S PICTURES START AT THE DOOR (card LOAD-doorwarm) ═══
 *
 * The owner (2026-12-16): "Go with your recommended" -- the world's picture
 * groups start on the login screen and in the creator, not at the tap.
 * src/game/doorWarm.js is the rule (when, the order, how many at once, when
 * it stops); rendering/preloadAnimations.js DOOR_STARTS the door groups' own
 * loaders (each the one its loading-screen line calls); game/loadTimes.js and DevPanel.jsx the readout.  What it DOES:
 *
 *   1. nothing starts before the door's floor has passed (its own art first);
 *      then DOOR_AT_ONCE groups, in DOOR_ORDER;
 *   2. never more than DOOR_AT_ONCE at once; the next starts as one settles;
 *      every group on the order is started once, and only once;
 *   3. `?doorwarm=0` (on false): nothing ever starts, the floor's timer and
 *      a door's call notwithstanding;
 *   4. the tap ends the pacing at once: nothing more starts from the door
 *      after it, and what was ready at the tap is counted; a tap before the
 *      floor starts nothing at all;
 *   5. a group that throws or rejects at the door does not stop the others,
 *      leaves no unhandled rejection, and the loader's own promise (the one
 *      the loading screen awaits) is the one it gave, untouched;
 *   6. the bro's base sheets first, on the creator: no group starts before
 *      they settle (or their cap passes);
 *   7. THE CENSUS: every group of the loading screen is on DOOR_ORDER or in
 *      DOOR_LEFT_OUT (with its reason), never both, none unknown; and each
 *      door start is its group's own loader;
 *   8. the readout: loadTimes() carries the door's state (noteDoorWarm);
 *   9. the wiring, read from the source: the loading screen calls doorTapped()
 *      FIRST and then every group's own loader directly (no door between);
 *      the door is told only on 'login' and 'create'; the switch is
 *      `doorwarm`; BroTown calls wireDoorWarm(bootPhase).
 *
 * BREAK PROOF (each tried by hand, 2026-12-16; the phone test's own dodges
 * are in tools/qa/mp/mp-doorwarm.mjs):
 *   a. dressed() starts at the door's call, no floor        -> FAIL 1a
 *   b. pump ignores DOOR_AT_ONCE                            -> FAIL 2a
 *   c. `on` ignored (the warm runs under ?doorwarm=0)       -> FAIL 3
 *   d. the pacing goes on after the tap                     -> FAIL 4a
 *   e. the door swallows a failure (no `failed` noted;
 *      the loader's own promise it never touches)          -> FAIL 5d
 *   f. a group added to the loading screen and neither list -> FAIL 7a
 *   g. preloadWorldAnimations starting groups through the
 *      door's queue after the tap                           -> FAIL 9a
 *   h. a door start that is not its group's loader (another
 *      function, or a list of addresses)                    -> FAIL 7d
 *
 * Run from the repository's root: node tools/guards/doorwarm.test.mjs
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDoorWarm, DOOR_ORDER, DOOR_LEFT_OUT, LEFT_OUT_WHY, DOOR_FLOOR_MS, DOOR_AT_ONCE } from '../../src/game/doorWarm.js';
import { noteDoorWarm, loadTimes } from '../../src/game/loadTimes.js';
import { readSystem } from './lib/filesOf.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};
const tick = (n = 20) => new Promise((r) => { let i = 0; const go = () => (++i >= n ? r() : setImmediate(go)); go(); });
let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });

/* a door with a hand-run clock: timers fire when the clock is moved past
   them; each group's loader is a promise let go by hand */
function rig({ on = true, order = ['a', 'b', 'c', 'd', 'e'], atOnce = 2, throwing = {}, firstHang = false } = {}) {
  let t = 0;
  const timers = [];
  const starts = [], go = Object.create(null), promises = Object.create(null);
  const later = (fn, ms) => { timers.push({ at: t + ms, fn }); };
  const advance = (ms) => { t += ms; for (const tm of timers.slice()) if (tm.at <= t && !tm.done) { tm.done = true; tm.fn(); } };
  const start = (n) => {
    starts.push(n);
    if (throwing[n] === 'throw') throw new Error('boom ' + n);
    const p = new Promise((res, rej) => { go[n] = throwing[n] === 'reject' ? () => rej(new Error('no ' + n)) : res; });
    promises[n] = p;
    return p;
  };
  let firstGo = null;
  const first = () => new Promise((r) => { firstGo = r; if (!firstHang) { /* let go by hand */ } });
  const d = makeDoorWarm({ on, order, start, later, now: () => t, atOnce });
  return { d, starts, go, promises, advance, first, letFirst: () => firstGo && firstGo(), timers };
}

/* ── 1 and 2 ── */
{
  const R = rig();
  R.d.door('login');
  R.advance(DOOR_FLOOR_MS - 1);
  check('1a. nothing starts before the floor (' + DOOR_FLOOR_MS + ' ms)', R.starts.length === 0, R.starts);
  R.advance(1);
  check('1b. at the floor, DOOR_AT_ONCE groups start, in order', R.starts.join() === 'a,b', R.starts);
  await tick();
  check('2a. no more than DOOR_AT_ONCE at once while none settles', R.starts.length === 2, R.starts);
  R.go.a(); await tick();
  check('2b. the next starts as one settles', R.starts.join() === 'a,b,c', R.starts);
  R.go.b(); R.go.c(); await tick();
  R.go.d(); await tick(); R.go.e(); await tick();
  check('2c. every group started once, and only once, in order', R.starts.join() === 'a,b,c,d,e', R.starts);
  const s = R.d.state();
  check('2d. the state says warming, all ready', s.phase === 'warming' && s.ready.length === 5 && s.started.length === 5, s);
  check('2e. the default pace is a few at a time', DOOR_AT_ONCE >= 1 && DOOR_AT_ONCE <= 4 && DOOR_FLOOR_MS >= 2500, { DOOR_AT_ONCE, DOOR_FLOOR_MS });
}

/* ── 3 ── */
{
  const R = rig({ on: false });
  R.d.door('create', R.first);
  R.advance(60000);
  await tick();
  const s = R.d.state();
  check('3. ?doorwarm=0: nothing ever starts (phase off, no timer; the door noted)', R.starts.length === 0 && R.timers.length === 0 && s.phase === 'off' && s.doorAt === 0 && s.headStart === null, { starts: R.starts, s });
}

/* ── 4 ── */
{
  const R = rig();
  R.d.door('create');
  R.advance(DOOR_FLOOR_MS);
  R.go.a(); await tick();
  R.d.tap();
  const at = R.starts.slice();
  R.go.b(); R.go.c(); await tick();
  const s = R.d.state();
  check('4a. after the tap the door starts nothing more', R.starts.join() === at.join() && at.join() === 'a,b,c', R.starts);
  check('4b. the tap counts what was ready (1 of 5, 3 begun) and the head start', s.phase === 'tapped' && s.readyAtTap === 1 && s.startedAtTap === 3 && s.headStart === 0, s);
  const Q = rig();
  Q.d.door('login');
  Q.advance(1000);
  Q.d.tap();
  Q.advance(10000);
  await tick();
  check('4c. a tap before the floor: nothing starts, no head start', Q.starts.length === 0 && Q.d.state().headStart === null && Q.d.state().phase === 'tapped', Q.d.state());
  const N = rig();
  N.d.tap();
  N.d.door('login');
  N.advance(10000); await tick();
  check('4d. no door before the tap (a resume): nothing starts after it either', N.starts.length === 0 && N.d.state().doorAt === null, N.d.state());
}

/* ── 5 ── */
{
  const before = unhandled;
  const R = rig({ throwing: { a: 'throw', b: 'reject' }, atOnce: 1 });
  R.d.door('login');
  R.advance(DOOR_FLOOR_MS);
  await tick();
  R.go.b(); await tick();
  const screens = R.promises.b;   /* what the loader gave: the loading screen awaits this one */
  let screenSaw = null;
  screens.then(() => { screenSaw = 'fulfilled'; }, () => { screenSaw = 'rejected'; });
  await tick();
  check('5a. a group that throws, and one that rejects, do not stop the next', R.starts.join() === 'a,b,c', R.starts);
  check('5b. no unhandled rejection from the door', unhandled === before, { unhandled, before });
  check('5c. the loader\'s promise still rejects for the loading screen (the door changed nothing)', screenSaw === 'rejected', screenSaw);
  check('5d. the state names the failures', R.d.state().failed.join() === 'a,b', R.d.state());
  R.go.c(); await tick();
  R.d.tap();
  const snapshot = R.d.state();
  check('5e. the two failed groups never count as ready at the tap',
    snapshot.readyAtTap === 1 && snapshot.ready.join() === 'c' && snapshot.failed.length === 2, snapshot);
}

/* ── 6 ── */
{
  const R = rig();
  R.d.door('create', R.first);
  R.advance(DOOR_FLOOR_MS);
  await tick();
  check('6a. on the creator the bro\'s base sheets go first: no group yet', R.starts.length === 0, R.starts);
  R.letFirst(); await tick();
  check('6b. ...then the groups', R.starts.join() === 'a,b', R.starts);
  const H = rig({ firstHang: true });
  H.d.door('create', H.first);
  H.advance(DOOR_FLOOR_MS);
  H.advance(8000); await tick();
  check('6c. ...never waited on past their cap', H.starts.join() === 'a,b', H.starts);
}

/* ── 7: the census ── */
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const pa = readFileSync(join(ROOT, 'src/rendering/preloadAnimations.js'), 'utf8');
const paCode = strip(pa);
const pwa = (() => { const i = paCode.indexOf('export async function preloadWorldAnimations()'); return i < 0 ? '' : paCode.slice(i, paCode.indexOf('\n}', i)); })();
const lit = /const groups = \{([\s\S]*?)\n {2}\};/.exec(pwa);
const groupLine = Object.create(null);   /* name -> its expression on the loading screen */
for (const m of (lit ? lit[1] : '').matchAll(/^ {4}(\w+): (.+?),\s*$/gm)) groupLine[m[1]] = m[2];
const groups = Object.keys(groupLine);
const wave2 = (() => { const m = /const wave2 = \{([\s\S]*?)\};/.exec(pwa); return m ? [...m[1].matchAll(/^\s*(\w+):/gm)].map((x) => x[1]) : []; })();
{
  const inOrder = new Set(DOOR_ORDER), left = new Set(Object.keys(DOOR_LEFT_OUT));
  const neither = groups.filter((g) => !inOrder.has(g) && !left.has(g));
  const both = groups.filter((g) => inOrder.has(g) && left.has(g));
  const unknown = DOOR_ORDER.filter((g) => !groups.includes(g)).concat(Object.keys(DOOR_LEFT_OUT).filter((g) => !groups.includes(g) && !wave2.includes(g)));
  check(`7a. every one of the loading screen's ${groups.length} groups is on the door's order or left out by name (${DOOR_ORDER.length} on, ${Object.keys(DOOR_LEFT_OUT).length} out)`, groups.length >= 30 && neither.length === 0, { neither });
  check('7b. none both, none unknown, no name twice on the order', both.length === 0 && unknown.length === 0 && inOrder.size === DOOR_ORDER.length, { both, unknown });
  check('7c. the second wave is left out, and every reason is one of LEFT_OUT_WHY', wave2.length >= 2 && wave2.every((g) => left.has(g)) && Object.values(DOOR_LEFT_OUT).every((w) => LEFT_OUT_WHY.includes(w)), { wave2 });
  /* THE SAME LOADER: the door's start for a group is the very function its
     line on the loading screen calls, with nothing around it (no list of
     files: an address is the loader's own) */
  const tbl = /export const DOOR_STARTS = \{([\s\S]*?)\n\};/.exec(paCode);
  const starts = Object.create(null);
  for (const m of (tbl ? tbl[1] : '').matchAll(/^\s*(\w+): (\w+),\s*$/gm)) starts[m[1]] = m[2];
  const wrong = DOOR_ORDER.filter((n) => !starts[n] || groupLine[n] !== starts[n] + '()');
  const extra = Object.keys(starts).filter((n) => !DOOR_ORDER.includes(n));
  check(`7d. every door group starts through the same loader as its loading-screen line (${DOOR_ORDER.map((n) => n + ' ' + starts[n]).slice(0, 3).join(', ')} ...)`, !!tbl && wrong.length === 0 && extra.length === 0, { wrong: wrong.map((n) => [n, starts[n], groupLine[n]]), extra });
}

/* ── 8 ── */
{
  const R = rig();
  noteDoorWarm(() => R.d.state());
  R.d.door('login');
  R.advance(DOOR_FLOOR_MS);
  R.d.tap();
  const lt = loadTimes();
  check('8. loadTimes() carries the door\'s state (head start, groups ready at the tap)', !!lt.door && lt.door.phase === 'tapped' && lt.door.headStart === 0 && lt.door.readyAtTap === 0 && lt.door.total === 5, lt.door);
  noteDoorWarm(null);
}

/* ── 9: the wiring ── */
{
  const tapAt = pwa.indexOf('doorTapped()'), litAt = pwa.indexOf('const groups = {');
  check('9a. the loading screen tells the door first, then starts every group as before (no door between)', tapAt > 0 && litAt > tapAt && !/_door\.|DOOR_STARTS/.test(pwa), { tapAt, litAt });
  check('9b. the door starts a group through DOOR_STARTS, switch `doorwarm`', /start: \(n\) => DOOR_STARTS\[n\]\(\)/.test(paCode) && /on: !sw\('doorwarm'\)/.test(paCode));
  const cce = strip(readFileSync(join(ROOT, 'src/game/characterCreatorEffects.js'), 'utf8'));
  const w = /export function wireDoorWarm\(bootPhase\) \{([\s\S]*?)\n\}/.exec(cce);
  check('9c. the door is told on \'login\' and \'create\' only', !!w && /bootPhase !== 'login' && bootPhase !== 'create'\) return;/.test(w[1]) && /warmAtDoor\(bootPhase/.test(w[1]), w && w[1]);
  const ui = strip([...readSystem('ui').values()].join('\n'));   /* the screens, read by system */
  check('9d. the game\'s screen tells it every boot phase', /useEffect\(function \(\) \{ wireDoorWarm\(bootPhase\); \}, \[bootPhase\]\);/.test(ui));
}

console.log(failed ? `doorwarm: ${failed} FAIL` : 'doorwarm: all ok');
process.exit(failed ? 1 : 0);
