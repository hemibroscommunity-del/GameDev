/* ═══ v2.3.7191 (card PERF PR 12): THE ROSTER'S "LAST PLAYED" KEEPS MOVING ═══
 *
 * src/networking/charRoster.js rememberChar is called at PLAY and by the
 * 30 s heartbeat.  v2.3.7181 skipped its write "when nothing on the row
 * changed and it is already the most recently played" -- and the row's
 * last-played time (`at`) was not part of "changed".  The Continue list
 * prints that time (CharacterPicker.jsx ago(): "Played 3d ago"), so a
 * character whose level no longer moves read "Played 7d ago" an hour after
 * it was played, and the roster's cookie (renewed by the same write) ran out
 * a week after the last level.
 *
 *   1. A play a day later moves the time (RED on v2.3.7181: it stayed), and
 *      the write reaches the store.
 *   2. The saving is kept: a second stamp inside ROSTER_STAMP_MS writes
 *      nothing; the next one past it does.
 *   3. A play session of an hour: about one write a minute, and the time is
 *      never more than a heartbeat and a ROSTER_STAMP_MS behind.
 *   4. A stamp from a clock that ran ahead is written over, as it always was.
 *   5. What the skip never covered still writes at once: a new level, a new
 *      name, a row that is not the newest.
 * Break proofs (tried by hand, 2026-12-07): the age test out of the skip
 * (v2.3.7181's line) -> 1, 2, 3, 4 red; the skip itself out -> 2, 3a red; a
 * stamp from the future counted as fresh -> 4 red.
 *
 * Pure node: the browser's two stores are stood in for; no worker code. */
let now = Date.UTC(2026, 11, 7, 12, 0, 0);
const realNow = Date.now;
Date.now = () => now;

const LS = new Map();
let writes = 0;
globalThis.location = { hostname: 'localhost', protocol: 'http:', search: '' };
globalThis.document = { cookie: '' };
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => { if (k === 'bt_chars') writes++; LS.set(k, String(v)); },
  removeItem: (k) => LS.delete(k),
};
globalThis.sessionStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.window = { location: globalThis.location };

const R = await import('../../src/networking/charRoster.js');

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}
const KEY = 'alpha-blaze-coral-drift-ember-frost-grove-haven';
const rowAt = () => { const e = R.readRoster().find((x) => x.phrase === KEY); return e ? e.at : null; };
const stored = () => { try { return JSON.parse(LS.get('bt_chars')).list.find((x) => x.phrase === KEY).at; } catch (e) { return null; } };
const DAY = 86400000;

/* ── 1. a play a day later ── */
R.rememberChar(KEY, { name: 'Hemi', level: 40 });
const first = rowAt();
now += DAY;
R.rememberChar(KEY, { name: 'Hemi', level: 40 });
check('1a a play a day later, same name and level: the last-played time moves (RED on v2.3.7181)',
  rowAt() === now && first === now - DAY, { first, at: rowAt(), now });
check('1b ...and it is in the store, not only in the answer', stored() === now, { stored: stored(), now });

/* ── 2. the saving ── */
writes = 0;
now += 5000;
R.rememberChar(KEY, { name: 'Hemi', level: 40 });
check('2a a second stamp five seconds on writes nothing', writes === 0 && rowAt() === now - 5000, { writes });
now += R.ROSTER_STAMP_MS;
R.rememberChar(KEY, { name: 'Hemi', level: 40 });
check('2b the one past ROSTER_STAMP_MS does', writes === 1 && rowAt() === now, { writes, at: rowAt(), now });

/* ── 3. an hour of play: the heartbeat's 30 s ── */
{
  writes = 0;
  let worst = 0;
  for (let i = 0; i < 120; i++) {
    now += 30000;
    R.rememberChar(KEY, { name: 'Hemi', level: 40 });
    worst = Math.max(worst, now - rowAt());
  }
  check('3a an hour of heartbeats: about one write a minute (' + writes + '), where every heartbeat wrote before',
    writes >= 55 && writes <= 61, { writes });
  check('3b ...and the time is never more than a heartbeat behind a ROSTER_STAMP_MS', worst < R.ROSTER_STAMP_MS + 30000, { worst });
}

/* ── 4. a clock that ran ahead ── */
{
  const o = JSON.parse(LS.get('bt_chars'));
  o.list.find((x) => x.phrase === KEY).at = now + 30 * DAY;
  LS.set('bt_chars', JSON.stringify(o));
  const ahead = rowAt();
  R.rememberChar(KEY, { name: 'Hemi', level: 40 });
  check('4a a stamp from a clock that ran ahead is written over', ahead === now + 30 * DAY && rowAt() === now, { ahead, at: rowAt(), now });
}

/* ── 5. what the skip never covered ── */
{
  writes = 0;
  now += 1000;
  R.rememberChar(KEY, { name: 'Hemi', level: 41 });
  check('5a a new level writes at once', writes === 1 && R.readRoster().find((x) => x.phrase === KEY).level === 41, { writes });
  now += 1000;
  R.rememberChar(KEY, { name: 'Hemi the Bold', level: 41 });
  check('5b a new name writes at once', writes === 2, { writes });
  const OTHER = 'karma-lunar-mango-north-ocean-prism-quartz-river';
  now += 1000;
  R.rememberChar(OTHER, { name: 'Rangi', level: 3 });
  writes = 0;
  now += 1000;
  R.rememberChar(KEY, { name: 'Hemi the Bold', level: 41 });
  check('5c a row that is not the newest is stamped at once (the order is the owner\'s: last played on top of a tie)',
    writes === 1 && rowAt() === now, { writes });
}

Date.now = realNow;
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all roster-stamp checks passed');
