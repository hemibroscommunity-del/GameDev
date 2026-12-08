/* ═══ v2.3.7191 (card PERF PR 12): "MONSTERS WITH ACTIVE STATUSES" MEANS A STATUS ON THEM ═══
 *
 * v2.3.7183 made the tick's status pass walk a list filled in the monster
 * loop, where it had walked every monster a second time.  The list asked
 * `if (m.statuses)`: has it a HOLDER.  But a holder is made, empty, on every
 * new life (monsterlife.js `_monsterNewLife`) and left empty when its last
 * status runs out, so every monster that had once died or been set alight
 * has one for good: in a room played a while the list was nearly every live
 * monster on every tick, the second walk it was made to spare, plus a list.
 * (The answers were right all along: the pass does nothing on an empty
 * holder.)  Now the list asks whether a status is ON the monster
 * (elemental.js `hasElementStatus`).
 *
 *   1a a monster with no holder, and one whose holder is empty, has no
 *      status on it; one set alight has;
 *   1b one whose last status ran out has none again, its holder kept;
 *   1c the tick fills its list by that question (RED on v2.3.7183:
 *      `if (m.statuses)`).
 * Break proofs (run in a copy, 2026-12-08): hasElementStatus answering for
 * the holder (`return !!h`) -> 1a, 1b red; the tick asking `m.statuses`
 * again -> 1c red.
 *
 * Pure node: a real room on a storage stand-in; 1c reads the tick's own line. */
import { readFileSync } from 'node:fs';
import { GameRoom } from '../src/index.js';
import { hasElementStatus, applyElementStatus, tickElementStatuses } from '../src/elemental.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600))); }
}

function mockState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
      list: async () => new Map(),
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };

{
  const room = new GameRoom(mockState(), mockEnv);
  const never = { id: 'n1', alive: true, hp: 50, maxHp: 50 };              /* never hit by an element, never died */
  const reborn = { id: 'r1', alive: false, hp: 0, maxHp: 50, level: 3 };
  room._monsterNewLife(reborn, Date.now());                                /* died once: a new life makes the holder, empty */
  const burning = { id: 'b1', alive: true, hp: 50, maxHp: 50, level: 3 };
  const now = Date.now();
  applyElementStatus(burning, 'flame', 'p1', 10, now);   /* a flame gem's hit: a burn */
  const lit = Object.keys(burning.statuses || {});
  check('1a a monster with no holder, and one whose holder is empty (a new life), has no status on it; one set alight has (' + lit.join(',') + ')',
    hasElementStatus(never) === false && !!reborn.statuses && Object.keys(reborn.statuses).length === 0 && hasElementStatus(reborn) === false
    && lit.length > 0 && hasElementStatus(burning) === true && hasElementStatus(null) === false,
    { never: hasElementStatus(never), reborn: hasElementStatus(reborn), holder: reborn.statuses, burning: hasElementStatus(burning), lit });
  /* the status runs out: the holder stays, empty */
  let guard = 0;
  while (Object.keys(burning.statuses || {}).length && guard++ < 10000) tickElementStatuses(burning, 0.1, now + guard * 100);
  check('1b ...and one whose last status ran out has none again, its holder kept',
    !!burning.statuses && Object.keys(burning.statuses).length === 0 && hasElementStatus(burning) === false, { guard, holder: burning.statuses });
  /* the tick's own line: the list is filled by the question above */
  const tickSrc = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  const fills = tickSrc.split('\n').filter((l) => /\(_statusMons \|\| \(_statusMons = \[\]\)\)\.push\(m\)/.test(l));
  check('1c the tick lists a monster for its status pass only when a status is on it (RED on v2.3.7183: `if (m.statuses)`, every monster that had once died)',
    fills.length === 1 && /if \(hasElementStatus\(m\)\)/.test(fills[0]), fills);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all status-list checks passed');
