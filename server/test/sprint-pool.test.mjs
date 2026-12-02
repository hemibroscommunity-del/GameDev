/* ═══ v2.3.7020: THE SPRINT'S OWN POOL, ON THE WORKER (card SPR, PR 1) ═══
 * (server/src/sprintpool.js; spec docs/specs/sprint.md, "The sprint's own
 * pool"; the phone's half: sprint-pool-page.test.mjs)
 *
 * The owner, 2026-12-02: "Maybe a dedicated sprint resource pool could work
 * ?" ... "Go on both".  A sprint spends a pool of its own, never stamina.
 *
 *   1. CAPS: state_sync says `sprintpool: 1`; `sprintpool: false` and
 *      `sprint: false` in the live flags un-advertise it.
 *   2. DRAIN: FULL_MS of sprint steps empties the pool, and takes NO stamina;
 *      sprinting sends no player_state, no sprint_pool, and writes nothing.
 *   3. THE WAIT: the refill starts WAIT_MS after the last step, not before.
 *   4. REFILL: empty to full in REFILL_MS once it starts.
 *   5. RESTART: a pool that ran empty starts a sprint again only at RESTART
 *      of full (a marked move under it is judged at the walk); a pool paid
 *      down but never empty starts one with any amount.
 *   6. STAMINA'S REGEN goes on while sprinting (the wilds' and the hub's).
 *   7. THE KILL SWITCH: `sprintpool: false` bills stamina exactly as before
 *      and leaves the pool alone; `sprint: false` stops the sprint whole.
 *   8. A REJOIN: a join makes the player afresh, a full pool, and state_sync
 *      carries no `sprintPool`; a kept body's pool is carried when not full.
 *   9. ONE PHASE, ONE WRITER: no write of `._poolPhase` in server/src outside
 *      `_poolTo` (the phase table's guard reads it: DOOR_SUITES).
 *  10. A FORGED MOVE cannot refill the pool or overdraw it: a move's fields
 *      are never read for it, one step bills at most STEP_MAX_MS, it never
 *      goes below zero.
 *  11. THE CORRECTION: a marked move refused for the pool alone is told
 *      `sprint_pool` {ms, ph, w}, once each time the pool ran empty; a refusal for
 *      anything else (the shield) says nothing.
 *  12. BOTH PROTOCOLS (v1 and v2) drain, refuse and correct alike.
 *
 * Break proof, tried by hand (each turned this suite red, then put back):
 *   - `ps.stamina -= whole` left on the pool's path in _sprintBill -> FAIL 2
 *     ("no stamina");
 *   - `_poolAllows` returning `p.ms > 0` (no RESTART) -> FAIL 5;
 *   - `ps._poolPhase = 'ready'` in _poolDrain -> FAIL 9;
 *   - the correction sent on every refused move (no `_poolSaidFor`) -> FAIL 11;
 *   - `_queuePlayerStateFlush` called from _poolDrain -> FAIL 2 ("no
 *     player_state");
 *   - `_sprintHoldsRegen` without its pool line -> FAIL 6 and 7;
 *   - `ps._poolSpent = true` in _poolDrain -> FAIL 9 ("four fields").
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { GameRoom } from '../src/index.js';
import { SPRINT } from '../src/sprint.js';
import { SPRINT_POOL, poolAt } from '../src/sprintpool.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}

const P = SPRINT_POOL;

/* ── 9 first: the door, read off the source (no room needed) ── */
{
  const ROOT = new URL('../../', import.meta.url);
  const files = [];
  (function walk(rel) {
    for (const n of readdirSync(new URL(rel, ROOT))) {
      const r = rel + n;
      if (statSync(new URL(r, ROOT)).isDirectory()) { if (n !== 'vendor') walk(r + '/'); }
      else if (/\.(js|mjs)$/.test(n)) files.push(r);
    }
  })('server/src/');
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const WRITE = /(?:\._poolPhase\b|\[\s*['"]_poolPhase['"]\s*\])\s*(?:[-+*/]?=(?!=)|\+\+|--)|delete\s+[\w$.]+\._poolPhase\b|Object\.assign\(\s*[\w$.]+\s*,[^)]*\{[^}]*\b_poolPhase\s*:|\{\s*[^}]*\b_poolPhase\s*:/;
  const outside = [];
  let doorWrites = 0;
  for (const f of files) {
    const raw = readFileSync(new URL(f, ROOT), 'utf8');
    if (!/_poolPhase/.test(raw)) continue;
    const lines = strip(raw).split('\n');
    let inDoor = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (f === 'server/src/sprintpool.js') {
        if (/^\s{2}_poolTo\(ps, ph\) \{/.test(l)) inDoor = true;
        else if (inDoor && /^\s{2}\},?\s*$/.test(l)) inDoor = false;
      }
      if (!WRITE.test(l)) continue;
      if (inDoor) { doorWrites++; continue; }
      outside.push(f + ':' + (i + 1) + '  ' + l.trim().slice(0, 100));
    }
  }
  check('9. _poolTo writes the pool\'s phase (one write)', doorWrites === 1, doorWrites);
  check('9. no write of ._poolPhase in server/src outside _poolTo', outside.length === 0, outside);
  /* the dodge "a second boolean beside the phase" (`ps._poolSpent = true`):
     the pool's fields on a player are these four, and nothing else named
     _pool... is written anywhere in server/src */
  const FIELDS = new Set(['_poolPhase', '_poolMs', '_poolAt', '_poolSaidFor']);
  const extra = [];
  for (const f of files) {
    const t = strip(readFileSync(new URL(f, ROOT), 'utf8'));
    for (const m of t.matchAll(/\.(_pool[A-Za-z0-9_]*)\s*(?:[-+*/]?=(?!=)|\+\+|--)/g)) if (!FIELDS.has(m[1])) extra.push(f + ' ' + m[1]);
  }
  check('9. the pool is four fields (phase, value, at, said): no second flag beside the phase', extra.length === 0, extra);
}

/* the worker's clock, moved by hand */
const realNow = Date.now;
let T = realNow();
Date.now = () => T;
const wait = (ms) => { T += ms; };

let puts = 0;
const mockState = {
  storage: { get: async () => undefined, put: async () => { puts++; }, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [], acceptWebSocket: () => {},
};
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs(label) { return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} }; }

const room = new GameRoom(mockState, mockEnv);
room._liveFlags = { movetop: false };
async function joinAs(id, pv) {
  const ws = fakeWs(id);
  room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: T });
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'Runner' + id, protocolVersion: pv, data: { x: 1000, y: 1000, z: 'meadow' } }));
  return ws;
}
const ws = await joinAs('p1', 2);
const ws1 = await joinAs('p9', 1);   /* v1: full snapshots */
const ps = room.playerState.p1;
const ps1 = room.playerState.p9;
const moveOf = (w, p) => async (x, y, extra) => room.webSocketMessage(w, JSON.stringify(Object.assign({ type: 'move', x, y, z: p.z || 'meadow' }, extra || {})));

/* A fresh start (as sprint.test's): a combat zone, stamina `st`, at (1000,
   1000) with an empty move budget, and a FULL pool. */
function fresh(p, st, zone, flags) {
  p.z = zone || 'meadow';
  p.x = 1000; p.y = 1000;
  p.maxStamina = 100; p.stamina = st == null ? 100 : st;
  p.blocking = false; p._guardBrokenUntil = 0; p.dead = false; p.dying = false; p.disconnected = false;
  p._sprintAt = 0; p._sprintOwed = 0; p._sprintStep = false; p._sprintLastPaid = false; p._sprintPrevPaid = false;
  p._sprintBilledAt = 0; p._mvWalk = { b: 0, at: T };
  p._poolMs = P.FULL_MS; p._poolAt = 0; room._poolTo(p, 'ready'); p._poolSaidFor = undefined;
  room._liveFlags = Object.assign({ movetop: false }, flags || {});
  p.lastMoveAt = T;
  p._mvBudget = 0; p._mvBudgetAt = T;
  p._regenDirty = false;
  room.pendingPlayerStateFlush.clear();   /* a player_state is queued here and flushed on the tick */
}
/* `n` moves `step` px east, `gapMs` apart; how many reached their claim */
async function run(w, p, n, step, gapMs, extra) {
  const mv = moveOf(w, p);
  let ok = 0;
  for (let i = 0; i < n; i++) {
    wait(gapMs);
    const want = p.x + step;
    await mv(p.x + step, p.y, extra);
    if (Math.abs(p.x - want) < 1e-6) ok++;
  }
  return ok;
}
const pool = (p) => room._poolNow(p, T);
const typesSince = (w, from) => w.sent.slice(from).map((m) => m.type);

// ── 1. CAPS ───────────────────────────────────────────────────────────────
{
  const sync = ws.sent.find((m) => m.type === 'state_sync');
  check('1. state_sync says caps.sprintpool', !!(sync && sync.caps && sync.caps.sprintpool === 1), sync && sync.caps && sync.caps.sprintpool);
  check('1. ...and carries no sprintPool: a join\'s pool is full', !!sync && !('sprintPool' in sync), sync && sync.sprintPool);
  const sync1 = ws1.sent.find((m) => m.type === 'state_sync');
  check('1. ...on v1 too', !!(sync1 && sync1.caps && sync1.caps.sprintpool === 1 && !('sprintPool' in sync1)));
  room._liveFlags = { movetop: false, sprintpool: false };
  const wsA = await joinAs('pA', 2);
  const sA = wsA.sent.find((m) => m.type === 'state_sync');
  check('1. `sprintpool: false` un-advertises it', !!(sA && sA.caps && !sA.caps.sprintpool), sA && sA.caps && sA.caps.sprintpool);
  room._liveFlags = { movetop: false, sprint: false };
  const wsB = await joinAs('pB', 2);
  const sB = wsB.sent.find((m) => m.type === 'state_sync');
  check('1. `sprint: false` un-advertises it too (no sprint, no pool)', !!(sB && sB.caps && !sB.caps.sprintpool), sB && sB.caps && sB.caps.sprintpool);
  room._liveFlags = { movetop: false };
  check('1. the table: 6 s full, 6 s to refill, 1 s wait, a quarter to restart', P.FULL_MS === 6000 && P.REFILL_MS === 6000 && P.WAIT_MS === 1000 && P.RESTART === 0.25);
}

// ── 2. DRAIN ──────────────────────────────────────────────────────────────
{
  fresh(ps, 100);
  const sent0 = ws.sent.length, puts0 = puts, ev0 = room.eventBuffer.length;
  await run(ws, ps, 21, 40, 100, { sp: 1 });          /* 20 billed gaps of 100 ms after the first */
  const p = pool(ps);
  check(`2. two seconds of sprint take two seconds off the pool (${P.FULL_MS - p.ms} of 2000)`, Math.abs((P.FULL_MS - p.ms) - 2000) < 1, p);
  check('2. ...in the draining phase', ps._poolPhase === 'draining', ps._poolPhase);
  check('2. ...and NO stamina', ps.stamina === 100, ps.stamina);
  const types = typesSince(ws, sent0);
  check('2. sprinting sends no player_state and no sprint_pool (none sent, none queued for the tick)', !types.includes('player_state') && !types.includes('sprint_pool') && !room.pendingPlayerStateFlush.has('p1'), types);
  check('2. ...and marks nothing for the regen\'s save', !ps._regenDirty);
  check('2. ...writes nothing', puts === puts0, { puts: puts - puts0 });
  check('2. ...and broadcasts nothing new', !room.eventBuffer.slice(ev0).some((e) => /sprint|pool/i.test(e.type)), room.eventBuffer.slice(ev0).map((e) => e.type));
  check('2. the sprint is still a sprint: the tick\'s `spr` (sprint.js _sprintWire)', room._sprintWire(ps, T) === true);
  await run(ws, ps, 41, 40, 100, { sp: 1 });          /* 4 s more: the pool runs dry */
  const q = pool(ps);
  check('2. FULL_MS of sprint empties it: spent, at zero', q.ms === 0 && ps._poolPhase === 'spent', { q, ph: ps._poolPhase });
  check('2. ...and stamina is still untouched', ps.stamina === 100, ps.stamina);
}

// ── 3. THE WAIT, and 4. REFILL ───────────────────────────────────────────
{
  fresh(ps, 100);
  await run(ws, ps, 21, 40, 100, { sp: 1 });          /* 4000 left */
  wait(P.WAIT_MS - 50);
  const a = pool(ps);
  check('3. within WAIT_MS of the last step nothing refills', Math.abs(a.ms - 4000) < 1 && a.ph === 'draining', a);
  wait(50 + 1000);
  const b = pool(ps);
  check('3. a second after the wait, a second\'s refill (FULL_MS / REFILL_MS)', Math.abs(b.ms - 5000) < 1 && b.ph === 'refilling', b);
  wait(1000);
  const c = pool(ps);
  check('3. full: ready', c.ms === P.FULL_MS && c.ph === 'ready' && ps._poolPhase === 'ready', c);
  /* 4: from empty */
  fresh(ps, 100);
  await run(ws, ps, 61, 40, 100, { sp: 1 });
  check('4. empty', pool(ps).ms === 0);
  wait(P.WAIT_MS + P.REFILL_MS - 100);
  const d = pool(ps);
  check('4. 100 ms short of WAIT_MS + REFILL_MS it is not full yet', d.ms < P.FULL_MS && d.ms > P.FULL_MS - 200, d);
  wait(100);
  check('4. empty to full in REFILL_MS once it starts', pool(ps).ph === 'ready');
}

// ── 5. RESTART ────────────────────────────────────────────────────────────
{
  fresh(ps, 100);
  await run(ws, ps, 61, 40, 100, { sp: 1 });           /* empty */
  wait(P.WAIT_MS + P.FULL_MS * P.RESTART - 400);      /* 1100 back, 1300 at the move below: under a quarter */
  check('5. ran empty, under RESTART: still spent', ps._poolPhase === 'spent' || pool(ps).ph === 'spent', pool(ps));
  ps._mvBudget = 0; ps._mvBudgetAt = T; ps._mvWalk = { b: 0, at: T }; ps.lastMoveAt = T;
  const refused = await run(ws, ps, 1, 120, 200, { sp: 1 });
  check('5. ...so a marked move is judged at the walk (120 px in 200 ms refused)', refused === 0, { x: ps.x });
  wait(400);                                           /* 1300 + 200 + 400 = past a quarter */
  check('5. at RESTART of full it may start again (refilling)', pool(ps).ph === 'refilling', pool(ps));
  ps._mvBudget = 0; ps._mvBudgetAt = T; ps._mvWalk = { b: 0, at: T }; ps.lastMoveAt = T;
  ps._sprintAt = 0;
  const ok = await run(ws, ps, 1, 120, 200, { sp: 1 });
  check('5. ...and does', ok === 1, { x: ps.x });
  /* never empty: any amount starts one */
  fresh(ps, 100);
  await run(ws, ps, 55, 40, 100, { sp: 1 });           /* 5400 run: 600 left */
  await moveOf(ws, ps)(ps.x, ps.y);                    /* the rest packet: the run ends */
  wait(P.WAIT_MS + 100);                               /* 700 (12%) */
  const low = pool(ps);
  check('5. a pool paid down but never empty, at 12%: refilling, not spent', low.ph === 'refilling' && low.ms < P.FULL_MS * P.RESTART, low);
  ps._mvBudget = 0; ps._mvBudgetAt = T; ps._mvWalk = { b: 0, at: T }; ps.lastMoveAt = T; ps._sprintAt = 0;
  const ok2 = await run(ws, ps, 1, 120, 200, { sp: 1 });
  check('5. ...starts a sprint with any amount', ok2 === 1, { x: ps.x });
  check('5. room._sprintAllowed agrees', room._sprintAllowed(ps, T) === true);
}

// ── 6. STAMINA'S REGEN ────────────────────────────────────────────────────
{
  fresh(ps, 50);
  await run(ws, ps, 3, 40, 100, { sp: 1 });
  const st0 = ps.stamina;
  room._tickPlayerRegen();
  check('6. stamina refills while sprinting on the pool (the wilds)', ps.stamina > st0, { before: st0, after: ps.stamina });
  check('6. _sprintHoldsRegen is false with the pool', room._sprintHoldsRegen(ps, T) === false);
  fresh(ps, 50, 'town');
  await run(ws, ps, 3, 40, 100, { sp: 1 });
  const st1 = ps.stamina;
  room._tickPlayerRegen();
  check('6. ...and in a hub', ps.stamina > st1, { before: st1, after: ps.stamina });
}

// ── 7. THE KILL SWITCH ───────────────────────────────────────────────────
{
  fresh(ps, 100, 'meadow', { sprintpool: false });
  const sent0 = ws.sent.length;
  await run(ws, ps, 11, 40, 100, { sp: 1 });
  check(`7. sprintpool: false -- a second of sprint costs DRAIN_PER_S stamina, as before (${100 - ps.stamina})`, Math.abs((100 - ps.stamina) - SPRINT.DRAIN_PER_S) <= 1, ps.stamina);
  check('7. ...the pool untouched (ready)', pool(ps).ph === 'ready' && ps._poolPhase === 'ready');
  check('7. ...and stamina\'s player_state is queued as before (and the regen\'s save marked)', room.pendingPlayerStateFlush.has('p1') && ps._regenDirty === true, { sent: typesSince(ws, sent0) });
  check('7. ...and the regen is held off again', room._sprintHoldsRegen(ps, T) === true);
  fresh(ps, 100, 'meadow', { sprint: false });
  const n = await run(ws, ps, 1, 120, 200, { sp: 1 });
  check('7. sprint: false -- no sprint at all (refused at the walk), the pool off too', n === 0 && room._sprintPoolOn() === false);
  room._liveFlags = { movetop: false };
}

// ── 10. A FORGED MOVE ────────────────────────────────────────────────────
{
  fresh(ps, 100);
  await run(ws, ps, 61, 40, 100, { sp: 1 });           /* empty */
  const forged = { sp: 1, _poolMs: P.FULL_MS, _poolPhase: 'ready', poolMs: P.FULL_MS, pool: 6000, ph: 'ready', sprintPool: { ms: 6000, ph: 'ready' } };
  wait(100);
  await moveOf(ws, ps)(ps.x + 10, ps.y, forged);
  check('10. a move naming the pool does not refill it', pool(ps).ms < 200 && ps._poolPhase === 'spent', pool(ps));
  fresh(ps, 100);
  await run(ws, ps, 1, 40, 100, { sp: 1 });
  await run(ws, ps, 1, 40, 4000, { sp: 1 });          /* a 4 s stall in a run */
  check('10. one step bills at most STEP_MAX_MS (a 4 s stall in a run: 1000 off, never 4000)', pool(ps).ms >= P.FULL_MS - SPRINT.STEP_MAX_MS - 1, pool(ps));
  fresh(ps, 100);
  for (let i = 0; i < 20; i++) await run(ws, ps, 1, 40, 900, { sp: 1 });
  const z = pool(ps);
  check('10. it never goes below zero', z.ms >= 0 && ps._poolMs >= 0, { z, raw: ps._poolMs });
}

// ── 11. THE CORRECTION ───────────────────────────────────────────────────
{
  fresh(ps, 100);
  await run(ws, ps, 61, 40, 100, { sp: 1 });           /* empty */
  const sent0 = ws.sent.length;
  await run(ws, ps, 5, 10, 100, { sp: 1 });            /* the phone believes it has some */
  const said = ws.sent.slice(sent0).filter((m) => m.type === 'sprint_pool');
  check('11. a marked move refused for the pool is told sprint_pool, once for this empty pool', said.length === 1, said.length);
  const pl = said[0] && said[0].payload;
  check('11. ...{ms, ph, w}: the worker\'s pool, its phase, the wait left', !!pl && typeof pl.ms === 'number' && pl.ph === 'spent' && typeof pl.w === 'number' && pl.w >= 0 && pl.w <= P.WAIT_MS, pl);
  wait(2000);
  const sent1 = ws.sent.length;
  await run(ws, ps, 3, 10, 100, { sp: 1 });
  check('11. ...and not again while that same pool stays spent, however long (a forged mark on every move buys one message)', ws.sent.slice(sent1).filter((m) => m.type === 'sprint_pool').length === 0);
  /* the next empty pool may be said again */
  wait(P.WAIT_MS + P.REFILL_MS);
  await moveOf(ws, ps)(ps.x, ps.y);
  ps._mvBudget = 0; ps._mvBudgetAt = T; ps._mvWalk = { b: 0, at: T }; ps.lastMoveAt = T; ps._sprintAt = 0;
  await run(ws, ps, 61, 40, 100, { sp: 1 });
  const sent1b = ws.sent.length;
  await run(ws, ps, 2, 10, 100, { sp: 1 });
  check('11. ...and the next time it runs empty, said again', ws.sent.slice(sent1b).filter((m) => m.type === 'sprint_pool').length === 1);
  ps.blocking = true;
  const sent2 = ws.sent.length;
  await run(ws, ps, 1, 10, 10, { sp: 1 });
  check('11. a refusal for anything else (the shield up) says nothing', ws.sent.slice(sent2).filter((m) => m.type === 'sprint_pool').length === 0);
  ps.blocking = false;
  const sent3 = ws.sent.length;
  await run(ws, ps, 3, 10, 400, {});
  check('11. an unmarked move says nothing', ws.sent.slice(sent3).filter((m) => m.type === 'sprint_pool').length === 0);
  check('11. sprint_pool is a privileged type (the wire table\'s out row)', (await import('../src/index.js')).PRIVILEGED_EVENTS.has('sprint_pool'));
}

// ── 8. A REJOIN ──────────────────────────────────────────────────────────
{
  fresh(ps, 100);
  await run(ws, ps, 31, 40, 100, { sp: 1 });           /* half spent */
  const w = room._poolWire(ps, T);
  check('8. a pool not full is carried {ms, ph, w}', !!w && w.ms === 3000 && w.ph === 'draining' && w.w === P.WAIT_MS, w);
  fresh(ps, 100);
  check('8. a full one is not (absent = full)', room._poolWire(ps, T) === null);
  /* a real rejoin: the player made afresh, a full pool */
  fresh(ps1, 100);
  await run(ws1, ps1, 31, 40, 100, { sp: 1 });
  check('8. (v1) half spent before leaving', Math.abs(pool(ps1).ms - 3000) < 1);
  await room.webSocketClose(ws1, 1000, 'bye', true);
  room.sessions.delete(ws1);
  const ws1b = await joinAs('p9', 1);
  const sync = ws1b.sent.find((m) => m.type === 'state_sync');
  const ps1b = room.playerState.p9;
  check('8. a rejoin is a full pool: state_sync carries no sprintPool', !!sync && !('sprintPool' in sync), sync && sync.sprintPool);
  check('8. ...and the worker\'s pool is full', !!ps1b && pool(ps1b).ph === 'ready', ps1b && pool(ps1b));
  /* a body kept across the join keeps its pool, and state_sync says it */
  ps1b._poolMs = 1200; ps1b._poolAt = T; room._poolTo(ps1b, 'spent');
  const ws1c = fakeWs('p9c');
  room.sessions.set(ws1c, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: T });
  const keep = room._poolWire(ps1b, T);
  check('8. a kept body\'s pool is what state_sync would carry', !!keep && keep.ms === 1200 && keep.ph === 'spent' && keep.w === P.WAIT_MS, keep);
}

// ── 12. BOTH PROTOCOLS ───────────────────────────────────────────────────
{
  const wsV1 = await joinAs('pv1', 1);
  const wsV2 = await joinAs('pv2', 2);
  const a = room.playerState.pv1, b = room.playerState.pv2;
  fresh(a, 100); fresh(b, 100);
  for (let i = 0; i < 61; i++) {
    wait(100);
    await moveOf(wsV1, a)(a.x + 40, a.y, { sp: 1 });
    await moveOf(wsV2, b)(b.x + 40, b.y, { sp: 1 });
  }
  check('12. v1 and v2 drain alike (both empty, stamina untouched)', pool(a).ms === 0 && pool(b).ms === 0 && a.stamina === 100 && b.stamina === 100, { a: pool(a), b: pool(b) });
  const s1 = wsV1.sent.length, s2 = wsV2.sent.length;
  wait(100);
  await moveOf(wsV1, a)(a.x + 10, a.y, { sp: 1 });
  await moveOf(wsV2, b)(b.x + 10, b.y, { sp: 1 });
  check('12. ...and both are corrected alike', wsV1.sent.slice(s1).some((m) => m.type === 'sprint_pool') && wsV2.sent.slice(s2).some((m) => m.type === 'sprint_pool'));
}

// ── the arithmetic, at a glance (the phone plays the same: sprint-pool-page.test) ──
{
  check('arith: ready is full', poolAt('ready', 0, 0, 0).ms === P.FULL_MS);
  check('arith: draining holds for WAIT_MS', poolAt('draining', 1000, 0, P.WAIT_MS).ms === 1000);
  check('arith: spent turns refilling at a quarter', poolAt('spent', 0, 0, P.WAIT_MS + 1499).ph === 'spent' && poolAt('spent', 0, 0, P.WAIT_MS + 1500).ph === 'refilling');
}

Date.now = realNow;
console.log(`\n${passes} passed, ${failures} failed`);
if (failures) { console.log(`${failures} FAILED`); process.exit(1); }
