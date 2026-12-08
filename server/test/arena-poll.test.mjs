/* ═══ v2.3.7191 (card PERF PR 12): THE ARENA'S STATUS POLL SETS WHAT THE WINDOW NEEDS ═══
 *
 * The page asks for the arena's status on a timer and v2.3.7181 stopped it
 * setting an answer equal to its own copy of the last one (a redraw of the
 * whole page saved).  The copy was the fault: the Arena window writes the
 * same state, and the queue's count has no clock but that set
 * (src/game/arenaPoll.js says both).  The rule now, played on a stand-in for
 * React's setter (a set of the SAME object draws nothing):
 *
 *   1. THE SAVING: the same answer again, no count running, draws nothing.
 *   2. A changed answer is set.
 *   3. WHAT THE WINDOW WROTE IS PUT RIGHT: the window sets "none" on Leave
 *      before the worker has answered; a poll whose answer is the one it
 *      gave before (still queued) is set (RED on v2.3.7181: its copy said
 *      "same", and the window went on saying you had left).
 *   4. THE COUNT STEPS: while `startsAt` is ahead of the clock every answer
 *      is set, though it says the same (RED on v2.3.7181: the count stood
 *      at the number it had when the window opened); once the minute is
 *      over, the same answer draws nothing again.
 *   5. The tournament the same way; odd answers.
 *   6. The page's poll sets through the rule, and keeps no copy of its own.
 * Break proofs (run in a copy, 2026-12-07): arenaStatusNext answering by the
 * answer alone (v2.3.7181's form, its copy of the last answer kept in the
 * module) -> 3a, 3b, 5c red; the count's test out -> 4a red; arenaCounting
 * true for a `startsAt` behind the clock -> 3a, 3b, 4b, 4c, 5c red; the rule
 * answering the answer always (v2.3.7180 and before) -> 1a, 2a, 3a, 3b, 4b,
 * 5c red; v2.3.7181's lines back in the page -> 6a, 6b red.
 *
 * TRAPS §349 (one case): the arena's status poll sets by what the window shows, and every answer while the queue's count runs. Break: src/game/arenaPoll.js: the count's test out of arenaStatusNext -> FAIL (tried 2026-12-07).
 *
 * Pure node: the rule has no imports; the page's text is read by system
 * (tools/guards/lib/filesOf.mjs), never by its path. */
import { arenaSame, arenaCounting, arenaStatusNext, arenaTournamentNext } from '../../src/game/arenaPoll.js';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600))); }
}

/* React's setter, as far as this needs it: a value or a function of the
   state; the page is drawn again only when the state is another object */
function state(first) {
  const st = { v: first, draws: 0 };
  st.set = (x) => {
    const next = typeof x === 'function' ? x(st.v) : x;
    if (!Object.is(next, st.v)) { st.v = next; st.draws++; }
  };
  return st;
}
/* the page's poll, as BroTown writes it: one answer from the worker (a new
   object every time, as JSON off the wire is) */
const poll = (st, answer, now) => { const d = JSON.parse(JSON.stringify(answer)); st.set((prev) => arenaStatusNext(prev, d, now)); return d; };

const NOW = 1_800_000_000_000;
const IDLE = { ok: true, settled: true, queueSize: 0, queue: [], tournament: null };
const QUEUED = { ok: true, settled: true, status: 'queued', position: 1, queueSize: 2, queue: [{ playerId: 'bp_me' }, { playerId: 'bp_other' }], startsAt: NOW + 60000 };

/* ── 1 and 2. the saving, and a change ── */
{
  const st = state({ status: 'none' });
  poll(st, IDLE, NOW);
  const first = st.draws;
  for (let i = 1; i <= 20; i++) poll(st, IDLE, NOW + i * 300000);
  check('1a the same answer twenty times, no count running: the page is drawn for the first and never again (v2.3.7181\'s saving)',
    first === 1 && st.draws === 1, { first, draws: st.draws });
  poll(st, { ...IDLE, queueSize: 1, queue: [{ playerId: 'bp_other' }] }, NOW + 21 * 300000);
  check('2a a changed answer is set', st.draws === 2 && st.v.queueSize === 1, { draws: st.draws, v: st.v });
}

/* ── 3. what the window wrote is put right ── */
{
  const after = { ...QUEUED, startsAt: NOW - 1000 };   /* the minute is over: no count to step for */
  const st = state(null);
  poll(st, after, NOW);                                 /* you are in the queue */
  poll(st, after, NOW + 3000);
  const settled = st.draws;
  st.set({ status: 'none' });                           /* Leave is pressed: the window says so at once (PartyPanel.jsx) */
  const left = st.draws;
  poll(st, after, NOW + 6000);                          /* ...but the worker still has you: its answer is the one before */
  check('3a a poll puts right what the window wrote in between, though its answer is the one it gave before (RED on v2.3.7181: "same as my last", so the window went on saying you had left)',
    settled === 1 && left === 2 && st.draws === 3 && st.v.status === 'queued', { settled, left, draws: st.draws, v: st.v });
  poll(st, after, NOW + 9000);
  check('3b ...and the answer after that draws nothing', st.draws === 3, { draws: st.draws });
}

/* ── 4. the queue's count steps with the poll ── */
{
  const st = state({ status: 'none' });
  const shown = [];
  /* the window's line: Math.ceil((startsAt - now) / 1000), read when the page is drawn */
  let drawn = st.draws;
  for (let t = 0; t <= 57000; t += 3000) {
    poll(st, QUEUED, NOW + t);
    if (st.draws !== drawn) { drawn = st.draws; shown.push(Math.ceil((st.v.startsAt - (NOW + t)) / 1000)); }
  }
  check('4a while the count runs every answer is set, though it says the same: the count steps with the poll (RED on v2.3.7181: it stood at ' + shown[0] + ')',
    shown.length === 20 && shown[0] === 60 && shown[1] === 57 && shown[19] === 3, shown);
  const during = st.draws;
  for (let t = 60000; t <= 90000; t += 3000) poll(st, QUEUED, NOW + t);
  check('4b ...and once the minute is over the same answer draws nothing again', st.draws === during, { during, draws: st.draws });
  check('4c arenaCounting: a start ahead of the clock, and only that',
    arenaCounting(QUEUED, NOW) === true && arenaCounting(QUEUED, NOW + 60000) === false && arenaCounting(QUEUED, NOW + 60001) === false
    && arenaCounting(IDLE, NOW) === false && arenaCounting(null, NOW) === false && arenaCounting({ startsAt: 'soon' }, NOW) === false && arenaCounting({ startsAt: 0 }, NOW) === false);
}

/* ── 5. the tournament, and odd answers ── */
{
  const T = { id: 't1', round: 1, players: [{ playerId: 'bp_me' }, { playerId: 'bp_other' }] };
  const st = state(null);
  const setT = (t) => st.set((prev) => arenaTournamentNext(prev, JSON.parse(JSON.stringify(t))));
  setT(T); setT(T); setT(T);
  const same = st.draws;
  setT({ ...T, round: 2 });
  check('5a the tournament: the same one draws once, a new round draws again', same === 1 && st.draws === 2 && st.v.round === 2, { same, draws: st.draws });
  const a = { x: 1 }; a.self = a;   /* an answer that cannot be written out is never "the same" */
  check('5b arenaSame: by what it says; a state not yet set (null) is not an answer; one that cannot be written out is never the same',
    arenaSame({ a: 1, b: [2] }, { a: 1, b: [2] }) === true && arenaSame({ a: 1 }, { a: 2 }) === false && arenaSame(null, { a: 1 }) === false && arenaSame(a, a) === false);
  const prev = { status: 'queued', startsAt: NOW - 5 };
  check('5c arenaStatusNext hands back the SAME object for a same answer (the page draws nothing), and the answer otherwise',
    arenaStatusNext(prev, { status: 'queued', startsAt: NOW - 5 }, NOW) === prev && arenaStatusNext(prev, { status: 'none' }, NOW).status === 'none');
}

/* ── 6. the page's poll ── */
{
  const page = [...readSystem('ui').entries()].find(([f]) => /\/BroTown\.jsx$/.test(f));
  const src = page ? page[1] : '';
  check('6a the page\'s status poll sets through the rule, in the setter\'s own function form (RED on v2.3.7181)',
    /setArenaStatus\(function \(prev\) \{ return arenaStatusNext\(prev, d, _aNow\); \}\);/.test(src)
    && /if \(d\.tournament\) setArenaTournament\(function \(prev\) \{ return arenaTournamentNext\(prev, d\.tournament\); \}\);/.test(src), !!src);
  check('6b ...and keeps no copy of the last answer on the side (RED on v2.3.7181: `setArenaStatus._lastSig`)',
    !!src && !/_lastSig/.test(src));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all arena-poll checks passed');
