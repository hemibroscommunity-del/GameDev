/* Sprint — v2.3.3006 (server/src/sprint.js; spec docs/specs/sprint.md).
 *
 * Owner, 2026-10-03: "a sprint button by the left joystick that drains down
 * stamina but makes you run about 33% faster until it drains out".
 *
 *   v2.3.7020: every room here plays with `sprintpool: false` in its live
 *   flags -- the stamina billing this suite holds is the kill switch's
 *   (today's rule, exactly); the sprint's own pool, on by default, is
 *   sprint-pool.test.mjs's.
 *   1. CAPS: state_sync advertises caps.sprint; `sprint: false` in liveflags
 *      un-advertises it.
 *   2. THE BOUND: a move at sprinting pace is refused at the walking bound and
 *      accepted as a sprint step (`sp: 1`) -- by SPRINT.MULT, no more.
 *   3. THE BILL: a second of sprint steps costs DRAIN_PER_S, at a phone's
 *      pace or a slow one's; standing still, or the run after a stop (the
 *      client's rest packet in between), costs nothing; one step bills at
 *      most STEP_MAX_MS.
 *   4. EMPTY: at zero the next marked move is an ordinary one; GRACE_MS of
 *      wide bound after the last paid step, then the walking bound.
 *   5. WHO MAY: a new sprint needs MIN_START; one under way runs to zero; not
 *      while blocking, with a broken guard, or dead.
 *   6. THE REGEN is held off while sprinting, the hub top-off too, and comes
 *      back after REGEN_PAUSE_MS.
 *   7. THE KILL SWITCH: `sprint: false` stops every sprint step.
 *   8. THE WIRE: only `sp === 1` counts; nothing new is emitted.
 *   9. THE CLIENT'S RULES (src/game/sprint.js, no imports, so node runs it):
 *      who may start one, the speed, the predicted drain, what ends one, and
 *      the regen it holds off -- the half of the feature the browser runs.
 *  10. WHAT THE OTHERS SEE (v2.3.3015): the tick's player carries `spr: 1`
 *      while a paid step is within WIRE_MS -- never on a marked move the
 *      worker did not pay for -- and a walking player's wire is unchanged;
 *      the client's push-off ('run' on a sprint's first stride) and dust;
 *      and (v2.3.3475) a run-out's grunt and tired breath, turn about.
 */
import { GameRoom, PRIVILEGED_EVENTS } from '../src/index.js';
import { SPRINT } from '../src/sprint.js';
import * as C from '../../src/game/sprint.js';

/* v2.3.3639: a window of real time is not a tick.  Waiting TICK_RATE x N ms
   and reading the socket failed whenever the machine was busy (the precheck
   run beside a phone soak): 66 ms passed with no tick run, and the check read
   an empty socket.  ticksRun waits that window as before, then on until the
   tick loop has really run `n` ticks (its own tickSeq), at most 5 s more. */
const ticksRun = async (room, n, ms) => {
  const from = room.tickSeq || 0, t0 = Date.now();
  await new Promise((r) => setTimeout(r, ms));
  while ((room.tickSeq || 0) - from < n && Date.now() - t0 < ms + 5000) await new Promise((r) => setTimeout(r, 5));
};

const mockState = {
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [], acceptWebSocket: () => {},
};
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs(label) { return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} }; }

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}

/* the worker's clock, moved by hand */
const realNow = Date.now;
let T = realNow();
Date.now = () => T;
const wait = (ms) => { T += ms; };

const room = new GameRoom(mockState, mockEnv);
const ws = fakeWs('p');
room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: T });
await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id: 'p1', name: 'Runner', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'meadow' } }));
const ps = room.playerState.p1;
const move = async (x, y, extra) => room.webSocketMessage(ws, JSON.stringify(Object.assign({ type: 'move', x, y, z: ps.z || 'meadow' }, extra || {})));

/* A fresh start: in a combat zone (no hub top-off), stamina `st`, standing at
   (1000, 1000) with a first move behind it so the bound is live.
   v2.3.3325: and an EMPTY move budget (movement.js MOVE_BUDGET) -- the bound
   is a budget that refills at its speed now, so the first step after
   `wait(gap)` has exactly the bound x the gap to spend: a step's own speed is
   what is judged, not 3 s of savings */
async function fresh(st, zone) {
  ps.z = zone || 'meadow';
  ps.x = 1000; ps.y = 1000;
  ps.maxStamina = 100; ps.stamina = st == null ? 100 : st;
  ps.blocking = false; ps._guardBrokenUntil = 0; ps.dead = false; ps.dying = false; ps.disconnected = false;
  ps._sprintAt = 0; ps._sprintOwed = 0; ps._sprintStep = false; ps._sprintLastPaid = false; ps._sprintPrevPaid = false;
  ps._sprintBilledAt = 0; ps._mvWalk = { b: 0, at: T };   /* v2.3.5541: the walk's own budget empty, as the move's is */
  room._liveFlags = { movetop: false, sprintpool: false };
  ps.lastMoveAt = T;
  ps._mvBudget = 0; ps._mvBudgetAt = T;
}
/* `n` moves `step` px east, `gapMs` apart; returns how many were TAKEN --
   reached their claim (v2.3.3325: one past the budget is followed as far as
   it reaches, never refused, so "moved at all" would count it) */
async function run(n, step, gapMs, extra) {
  let ok = 0;
  for (let i = 0; i < n; i++) {
    wait(gapMs);
    const want = ps.x + step;
    await move(ps.x + step, ps.y, extra);
    if (Math.abs(ps.x - want) < 1e-6) ok++;
  }
  return ok;
}

// ── 1. CAPS ───────────────────────────────────────────────────────────────
{
  const sync = ws.sent.find((m) => m.type === 'state_sync');
  check('caps: state_sync advertises caps.sprint', !!(sync && sync.caps && sync.caps.sprint === true), sync && sync.caps && sync.caps.sprint);
  const ws2 = fakeWs('q');
  room._liveFlags = { movetop: false, sprintpool: false, sprint: false };
  room.sessions.set(ws2, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: T });
  await room.webSocketMessage(ws2, JSON.stringify({ type: 'join', id: 'p2', name: 'Walker', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'meadow' } }));
  const sync2 = ws2.sent.find((m) => m.type === 'state_sync');
  check('caps: `sprint: false` in liveflags un-advertises it', !!(sync2 && sync2.caps && sync2.caps.sprint === false), sync2 && sync2.caps && sync2.caps.sprint);
  room._liveFlags = { movetop: false, sprintpool: false };
}

// ── 2. THE BOUND ──────────────────────────────────────────────────────────
/* 200 ms from an empty budget: the walking bound refills 500 px/s x 0.2 s =
   100 px; at SPRINT.MULT, 500 x 1.33 x 0.2 = 133 px.  (v2.3.3325: it was
   500 x 0.2 + 80 = 180 and 213 px a message -- the 80 again every message,
   the anti-bot review's fix 7.) */
{
  await fresh(100);
  const walkOk = await run(1, 120, 200);
  check('bound: a 120 px step in 200 ms is refused at the walking bound', walkOk === 0, { x: ps.x });
  check('bound: ...followed only the walking bound\'s 100 px of it', Math.abs(ps.x - 1100) < 1e-6, { x: ps.x });
  await fresh(100);
  const sprintOk = await run(1, 120, 200, { sp: 1 });
  check('bound: ...and accepted as a sprint step', sprintOk === 1, { x: ps.x });
  await fresh(100);
  const tooFar = await run(1, 140, 200, { sp: 1 });
  check('bound: a sprint widens it by SPRINT.MULT and no more (140 px refused)', tooFar === 0, { x: ps.x });
  check('bound: SPRINT.MULT is the owner\'s "about 33% faster"', SPRINT.MULT === 1.33);
}

// ── 3. THE BILL ───────────────────────────────────────────────────────────
{
  await fresh(100);
  await run(11, 40, 100, { sp: 1 });          /* 10 billed gaps of 100 ms after the first */
  const spent = 100 - ps.stamina;
  check(`bill: a second of sprinting costs DRAIN_PER_S (${spent} of ${SPRINT.DRAIN_PER_S})`, Math.abs(spent - SPRINT.DRAIN_PER_S) <= 1, { spent });
  await fresh(100);
  for (let i = 0; i < 10; i++) { wait(100); await move(ps.x, ps.y, { sp: 1 }); }
  check('bill: standing still with the flag on costs nothing', ps.stamina === 100, { st: ps.stamina });
  await fresh(100);
  await run(3, 40, 100, { sp: 1 });
  wait(60); await move(ps.x + 2, ps.y);       /* the client's rest packet as he stops: unmarked */
  const afterRun = ps.stamina;
  wait(5000);
  await run(1, 40, 100, { sp: 1 });
  check('bill: the first step after a stop bills nothing (he stood through the gap)', ps.stamina === afterRun, { before: afterRun, after: ps.stamina });
  /* a phone drawing a few frames a second sends its moves ~450 ms apart:
     every one of those gaps was run through, and is billed (the old rule
     called any gap over 400 ms a pause and billed nothing -- mp-sprint's
     test machine sprinted for free) */
  await fresh(100);
  await run(6, 150, 450, { sp: 1 });
  const slowSpent = 100 - ps.stamina;
  const slowWant = 5 * 0.45 * SPRINT.DRAIN_PER_S;
  check(`bill: a slow phone's moves (450 ms apart) are billed in full (${slowSpent} of ${slowWant.toFixed(1)})`, Math.abs(slowSpent - slowWant) <= 1, { slowSpent });
  await fresh(100);
  await run(2, 40, 100, { sp: 1 });
  const beforeStall = ps.stamina;
  wait(4000);
  ps.lastMoveAt = T - 200;   /* the bound is not what this asks about */
  await move(ps.x + 40, ps.y, { sp: 1 });
  const stall = beforeStall - ps.stamina;
  check(`bill: one step bills at most STEP_MAX_MS (${SPRINT.STEP_MAX_MS} ms, ${stall} stamina for a 4 s gap)`, stall >= 10 && stall <= Math.ceil(SPRINT.DRAIN_PER_S * SPRINT.STEP_MAX_MS / 1000), { stall });
  await fresh(100);
  await run(20, 40, 100);
  check('bill: an unmarked walk costs nothing', ps.stamina === 100, { st: ps.stamina });
}

// ── 4. EMPTY ──────────────────────────────────────────────────────────────
{
  await fresh(6);
  await run(10, 40, 100, { sp: 1 });
  check('empty: the bill stops at zero, never below', ps.stamina === 0, { st: ps.stamina });
  const lastPaid = ps._sprintAt;
  /* inside the grace: a sprinting-pace move with the flag still on is let
     through (v2.3.3325: from an empty budget with the 200 ms to refill --
     133 px at the sprint's bound, 100 at the walk's) */
  T = lastPaid + 200; ps.lastMoveAt = lastPaid;
  ps._mvBudget = 0; ps._mvBudgetAt = lastPaid;
  const x0 = ps.x;
  await move(ps.x + 120, ps.y, { sp: 1 });
  check('empty: for GRACE_MS after the last paid step the bound stays wide (no snap-back as the client catches up)', ps.x === x0 + 120, { x: ps.x, x0 });
  T = lastPaid + SPRINT.GRACE_MS + 400; ps.lastMoveAt = T - 200;
  ps._mvBudget = 0; ps._mvBudgetAt = T - 200;
  const x1 = ps.x;
  await move(ps.x + 120, ps.y, { sp: 1 });
  check('empty: after it, at zero, a marked move is judged at the walking bound', ps.x < x1 + 120 - 1, { x: ps.x, x1 });
}

// ── 5. WHO MAY ────────────────────────────────────────────────────────────
{
  await fresh(SPRINT.MIN_START - 1);
  const low = await run(1, 120, 200, { sp: 1 });
  check(`who: a new sprint needs MIN_START (${SPRINT.MIN_START}) stamina`, low === 0 && ps.stamina === SPRINT.MIN_START - 1, { st: ps.stamina });
  await fresh(SPRINT.MIN_START);
  await run(2, 40, 100, { sp: 1 });
  ps.stamina = 2;
  ps._mvBudget = 0; ps._mvBudgetAt = T;   /* the step's own speed, not the two before it */
  const going = await run(1, 120, 200, { sp: 1 });
  check('who: ...but a sprint under way runs on to zero', going === 1, { st: ps.stamina });
  await fresh(100);
  ps.blocking = true;
  const blk = await run(1, 120, 200, { sp: 1, blocking: true });
  check('who: not while blocking', blk === 0 && ps.stamina === 100, { st: ps.stamina });
  await fresh(100);
  ps._guardBrokenUntil = T + 5000;
  const brk = await run(1, 120, 200, { sp: 1 });
  check('who: not with a broken guard', brk === 0, { x: ps.x });
  await fresh(100);
  ps.dying = true;
  check('who: not dying', room._sprintAllowed(ps, T) === false);
  ps.dying = false;
}

// ── 6. THE REGEN ──────────────────────────────────────────────────────────
{
  await fresh(50);
  await run(3, 40, 100, { sp: 1 });
  const st0 = ps.stamina;
  room._tickPlayerRegen();
  check('regen: held off while sprinting', ps.stamina === st0, { before: st0, after: ps.stamina });
  wait(SPRINT.REGEN_PAUSE_MS + 50);
  room._tickPlayerRegen();
  check('regen: back after REGEN_PAUSE_MS', ps.stamina > st0, { before: st0, after: ps.stamina });
  await fresh(50, 'town');
  await run(3, 40, 100, { sp: 1 });
  const st1 = ps.stamina;
  room._tickPlayerRegen();
  check('regen: the hub top-off is held off too (sprinting in town still drains)', ps.stamina === st1, { before: st1, after: ps.stamina });
}

// ── 7. THE KILL SWITCH ────────────────────────────────────────────────────
{
  await fresh(100);
  room._liveFlags = { movetop: false, sprintpool: false, sprint: false };
  const off = await run(1, 120, 200, { sp: 1 });
  await run(10, 40, 100, { sp: 1 });
  check('kill switch: `sprint: false` stops every sprint step -- walking bound, nothing billed', off === 0 && ps.stamina === 100, { st: ps.stamina });
  room._liveFlags = { movetop: false, sprintpool: false };
}

// ── 8. THE WIRE ───────────────────────────────────────────────────────────
{
  for (const sp of [true, '1', 2, 'yes', 1.0001]) {
    await fresh(100);
    const n = await run(1, 120, 200, { sp });
    if (n !== 0) check(`wire: sp ${JSON.stringify(sp)} is not a sprint`, false, { sp });
  }
  check('wire: only `sp === 1` is a sprint (true, "1", 2 are not)', true);
  const before = room.eventBuffer.length;
  await fresh(100);
  await run(5, 40, 100, { sp: 1 });
  const kinds = new Set(room.eventBuffer.slice(before).map((e) => e.type));
  /* v2.3.7020: but one: `sprint_pool`, the sprint pool's correction, sent
     only when a marked move is refused for the pool (sprint-pool.test) */
  check('wire: a sprint emits no new event type (no sprint message either way)', ![...kinds].some((k) => /sprint/i.test(k)) && ![...PRIVILEGED_EVENTS].some((k) => /sprint/i.test(k) && k !== 'sprint_pool'), [...kinds]);
}

// ── 9. THE CLIENT'S RULES ─────────────────────────────────────────────────
{
  const FR = 16.667;
  const mk = (st, caps) => ({ rpg: { stamina: st == null ? 100 : st, maxStamina: 100 }, _serverCaps: caps === undefined ? { sprint: true } : caps, currentZone: 'wheel' });
  /* `n` frames of the given inputs from time t; returns the last event */
  const frames = (S, t, n, f) => { let ev = null; for (let i = 0; i < n; i++) { const e = C.updateSprint(S, t + i * FR, Object.assign({ dtMs: FR }, f)); if (e) ev = e; } return ev; };

  let S = mk(100, {});
  check('client: no sprint against a worker without caps.sprint (it would snap every one back)',
    C.startSprint(S, 0, 'tap') === false && S._sprint.why === 'unsupported' && !C.sprintArmed(S));
  S = mk(C.SPRINT_MIN_START - 0.5);
  check(`client: a tap under ${C.SPRINT_MIN_START} stamina is refused as 'tired'`, C.toggleSprint(S, 0) === false && S._sprint.why === 'tired' && S._sprint.refusedAt === 0);
  S = mk(100);
  check('client: a tap turns it on, a second tap off', C.toggleSprint(S, 0) === true && C.sprintArmed(S) && C.toggleSprint(S, 10) === false && !C.sprintArmed(S) && S._sprint.why === 'tap');

  S = mk(100);
  C.toggleSprint(S, 0);
  frames(S, 0, 1, { moving: false });
  check('client: armed but standing, the walk is unchanged (and no step is marked)', C.sprintMult(S) === 1 && C.sprintStepFlag(S) === 0 && C.sprintArmed(S));
  frames(S, FR, 1, { moving: true });
  check('client: moving, the walk is SPRINT_MULT and the move is marked', C.sprintMult(S) === C.SPRINT_MULT && C.sprintStepFlag(S) === 1);
  const st0 = S.rpg.stamina;
  frames(S, 2 * FR, 60, { moving: true });
  const spent = st0 - S.rpg.stamina;
  check(`client: the predicted drain is DRAIN_PER_S a second of running (${spent.toFixed(2)} in 60 frames)`, Math.abs(spent - C.SPRINT_DRAIN_PER_S) < 0.3, { spent });
  check('client: the regen is held off while running, and after REGEN_PAUSE_MS it is not',
    C.sprintHoldsRegen(S, 61 * FR + 500) && !C.sprintHoldsRegen(S, 61 * FR + C.REGEN_PAUSE_MS + 1));
  const slow = mk(100);
  C.toggleSprint(slow, 0);
  C.updateSprint(slow, 1000, { moving: true, dtMs: 5000 });
  check('client: a long frame drains at most 100 ms of it (a hitch is not a sprint)', slow.rpg.stamina >= 100 - C.SPRINT_DRAIN_PER_S * 0.1 - 1e-9, { st: slow.rpg.stamina });

  S = mk(100);
  C.toggleSprint(S, 0);
  frames(S, 0, 1, { moving: false });
  C.updateSprint(S, C.START_WAIT_MS - 100, { moving: false, dtMs: FR });
  check(`client: a tap waits START_WAIT_MS (${C.START_WAIT_MS}) for the thumb to get back to the stick`, C.sprintArmed(S));
  C.updateSprint(S, C.START_WAIT_MS + 100, { moving: false, dtMs: FR });
  check('client: ...then, never having run, it ends', !C.sprintArmed(S) && S._sprint.why === 'still');
  S = mk(100);
  C.toggleSprint(S, 0);
  frames(S, 0, 10, { moving: true });
  C.updateSprint(S, 10 * FR + C.IDLE_STOP_MS - 100, { moving: false, dtMs: FR });
  const held = C.sprintArmed(S);
  C.updateSprint(S, 10 * FR + C.IDLE_STOP_MS + 100, { moving: false, dtMs: FR });
  check(`client: once running, a pause under IDLE_STOP_MS (${C.IDLE_STOP_MS}) keeps it, a longer one ends it`, held && !C.sprintArmed(S) && S._sprint.why === 'still');

  for (const [k, why] of [['shield', 'shield'], ['attacking', 'attack'], ['swimming', 'swim'], ['dead', 'dead']]) {
    S = mk(100);
    C.toggleSprint(S, 0);
    frames(S, 0, 3, { moving: true });
    const ev = C.updateSprint(S, 100, { moving: true, dtMs: FR, [k]: true });
    if (!(ev === 'stop' && !C.sprintArmed(S) && S._sprint.why === why && C.sprintMult(S) === 1)) check(`client: ${k} ends a sprint`, false, S._sprint);
  }
  check('client: the shield, an attack, the water and death each end a sprint (and its speed)', true);
  S = mk(100);
  C.toggleSprint(S, 0);
  frames(S, 0, 3, { moving: true });
  S.currentZone = 'town';
  check('client: a zone change ends it', C.updateSprint(S, 100, { moving: true, dtMs: FR }) === 'stop' && S._sprint.why === 'zone');
  S = mk(100, {});
  S._sprint = { on: true, how: 'tap', at: 0, moving: true, ran: true, lastMoveAt: 0, ranAt: 0, zone: 'wheel', key: false, n: 1 };
  check('client: a worker that drops caps.sprint (the kill switch, a reconnect) ends it', C.updateSprint(S, 10, { moving: true, dtMs: FR }) === 'stop' && S._sprint.why === 'unsupported');

  S = mk(20);
  C.toggleSprint(S, 0);
  const evE = frames(S, 0, 200, { moving: true });
  check(`client: run dry and it ends ('empty'), the bar at 0 (${S.rpg.stamina})`, evE === 'stop' && S._sprint.why === 'empty' && S.rpg.stamina === 0 && C.sprintMult(S) === 1);
  check('client: ...and a new tap at 0 is refused', C.toggleSprint(S, 5000) === false && S._sprint.why === 'tired');

  S = mk(100);
  /* v2.3.3523: Shift pressed while walking starts it and strides in one frame:
     that frame is its push-off ('run'), never a bare 'start' nothing plays */
  check('client: Shift held while walking starts one (\'key\') and pushes off in the same frame (\'run\')', C.updateSprint(S, 0, { key: true, moving: true, dtMs: FR }) === 'run' && S._sprint.how === 'key');
  {
    const S2 = mk(100);
    const a = C.updateSprint(S2, 0, { key: true, moving: false, dtMs: FR });
    const b = C.updateSprint(S2, FR, { key: true, moving: true, dtMs: FR });
    const c = C.updateSprint(S2, 2 * FR, { key: true, moving: true, dtMs: FR });
    check('client: ...Shift pressed standing starts it (\'start\'), the first stride pushes off (\'run\'), once', a === 'start' && b === 'run' && c === null, { a, b, c });
  }
  frames(S, FR, 1, { key: true, moving: false });
  C.updateSprint(S, 5000, { key: true, moving: false, dtMs: FR });
  check('client: ...standing still with Shift held keeps it armed', C.sprintArmed(S));
  check('client: ...let go of Shift and it stops', C.updateSprint(S, 5100, { key: false, moving: true, dtMs: FR }) === 'stop' && S._sprint.why === 'key');
  S = mk(2);
  C.updateSprint(S, 0, { key: true, moving: true, dtMs: FR });
  const n1 = S._sprint.refusedAt;
  C.updateSprint(S, 500, { key: true, moving: true, dtMs: FR });
  check('client: Shift held while tired is refused once per press, not every frame', !C.sprintArmed(S) && S._sprint.why === 'tired' && S._sprint.refusedAt === n1 && n1 === 0);
  S = mk(100);
  C.toggleSprint(S, 0);
  C.updateSprint(S, 10, { key: true, moving: true, dtMs: FR });
  C.updateSprint(S, 20, { key: false, moving: true, dtMs: FR });
  check('client: letting go of Shift never ends a sprint the button started', C.sprintArmed(S) && S._sprint.how === 'tap');
}

// ── 10. WHAT THE OTHERS SEE (v2.3.3015) ─────────────────────────────────
{
  check('wire: the flag lasts SPRINT.WIRE_MS after the last paid step (a slow phone\'s ~400 ms gaps inside it)', SPRINT.WIRE_MS >= 450 && SPRINT.WIRE_MS <= 1000, SPRINT.WIRE_MS);
  await fresh(100);
  await run(4, 40, 100, { sp: 1 });
  check('wire: sprinting, the worker says so (_sprintWire)', room._sprintWire(ps, T) === true);
  wait(SPRINT.WIRE_MS + 1);
  check('wire: ...and WIRE_MS after the last paid step, no longer', room._sprintWire(ps, T) === false);
  await fresh(0);
  await run(3, 40, 100, { sp: 1 });
  check('wire: a marked move the worker did not pay for (no stamina) says nothing', room._sprintWire(ps, T) === false && !ps._sprintAt);
  /* the real tick, to a second player in the same zone: the runner's
     player carries spr while sprinting and is exactly as before walking --
     and never `sp`, which in a player's data is the shirt pattern */
  const wsW = fakeWs('w');
  room.sessions.set(wsW, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: T });
  await room.webSocketMessage(wsW, JSON.stringify({ type: 'join', id: 'pw', name: 'Watcher', protocolVersion: 2, data: { x: 1100, y: 1000, z: 'meadow' } }));
  room.playerState.pw.z = 'meadow';
  const tickOnce = async () => {
    wsW.sent.length = 0;
    room.startTickLoop();
    await ticksRun(room, 2, room.TICK_RATE * 3);
    clearInterval(room.tickInterval); room.tickInterval = null;
    const ticks = wsW.sent.filter((m) => m.type === 'tick' && m.players && m.players.p1);
    return ticks.length ? ticks[ticks.length - 1].players.p1 : null;
  };
  await fresh(100);
  await run(4, 40, 100, { sp: 1 });
  room.dirtyPlayers.add('p1');
  const seen = await tickOnce();
  check('wire: the watcher\'s tick says the runner sprints (spr: 1), and leaves `sp` (the shirt pattern\'s key) alone', !!seen && seen.spr === 1 && !('sp' in seen), seen);
  wait(SPRINT.WIRE_MS + 1);
  await run(2, 40, 100);
  room.dirtyPlayers.add('p1');
  const walking = await tickOnce();
  check('wire: ...and walking, the runner\'s player is exactly as before (no spr key at all)', !!walking && !('spr' in walking) && !('sp' in walking), walking);
  room.sessions.delete(wsW);
  delete room.playerState.pw;

  /* the client: a sprint's first stride is its push-off, once */
  const S = { rpg: { stamina: 100, maxStamina: 100 }, _serverCaps: { sprint: true }, currentZone: 'wheel', hitParticles: [] };
  C.startSprint(S, 1000, 'tap');
  const e1 = C.updateSprint(S, 1017, { moving: true, dtMs: 16.7 });
  const e2 = C.updateSprint(S, 1034, { moving: true, dtMs: 16.7 });
  check('client: the first moving frame of a sprint is its push-off (\'run\'), and only the first', e1 === 'run' && e2 === null, { e1, e2 });
  const n = C.sprintDust(S, 100, 200, 'snow', 0, 1, 4);
  check('client: a footfall\'s dust is the ground\'s colour, thrown back against the run',
    n === 4 && S.hitParticles.length === 4 && S.hitParticles.every((p) => C.SPRINT_DUST.snow.includes(p.color) && p.vx < 0.5), S.hitParticles.slice(0, 2));
  S.hitParticles.length = 0;
  C.sprintDust(S, 100, 200, 'lava', null, 1, 3);
  check('client: a ground it does not know is the dirt\'s', S.hitParticles.every((p) => C.SPRINT_DUST.dirt.includes(p.color)));

  /* v2.3.3475: a sprint that runs dry is the owner's grunt and their tired
     breath turn about, the first of a visit the grunt */
  const ran = {};
  const turns = [1, 2, 3, 4, 5].map(() => C.sprintOutBreathTurn(ran));
  check('client: running dry takes turns -- the grunt first, then the tired breath, then the grunt again',
    turns.join() === 'false,true,false,true,false' && ran._sprintRunOuts === 5, { turns, n: ran._sprintRunOuts });
}

// ── 11. v2.3.5541: THE SPRINT MARK, ON (`sprintmark: true`, an opt-in) ─────
/* review-z16 (sitting 16): the ON path, played.  A step of 60 px every 100 ms
   is 600 px a second: over the walk's 500, inside the sprint's 665; the
   walk's budget starts empty (fresh), so each such move needs the sprint. */
{
  const on = () => { room._liveFlags = { movetop: false, sprintpool: false, sprintmark: true }; };
  /* the cheat: every other move marked, all at sprint speed, 2 s */
  await fresh(100); on();
  for (let i = 0; i < 20; i++) { wait(100); await move(ps.x + 60, ps.y, i % 2 ? { sp: 1 } : undefined); }
  const alt = 100 - ps.stamina;
  await fresh(100); on();
  for (let i = 0; i < 20; i++) { wait(100); await move(ps.x + 60, ps.y, { sp: 1 }); }
  const full = 100 - ps.stamina;
  check(`11: on, every other move marked pays as a sprint marked on every move (${alt} of ${full})`, full >= 15 && Math.abs(alt - full) <= 2, { alt, full });
  /* off (as it lands), the cheat ran free */
  await fresh(100);
  for (let i = 0; i < 20; i++) { wait(100); await move(ps.x + 60, ps.y, i % 2 ? { sp: 1 } : undefined); }
  check('11: off, every other move marked spent nothing (the hole, as today)', ps.stamina >= 99, { st: ps.stamina });
  /* the review's variant: one mark every 1.5 s, the rest unmarked at sprint speed */
  await fresh(100); on();
  for (let i = 0; i < 40; i++) { wait(100); await move(ps.x + 60, ps.y, i % 15 === 0 ? { sp: 1 } : undefined); }
  check('11: on, one mark every 1.5 s and the rest at sprint speed still pays for the run', 100 - ps.stamina >= 20, { st: ps.stamina });
  /* honest: a sprint, the rest packet, a pause under a second, the keepalive, a sprint again */
  await fresh(100); on();
  await run(10, 6, 33, { sp: 1 });
  const before = ps.stamina;
  wait(40); await move(ps.x + 2, ps.y);   /* the rest packet */
  wait(600);                                /* standing */
  await run(1, 6, 33, { sp: 1 });           /* pressed again */
  check('11: on, an honest pause under a second, after the rest packet, bills nothing', ps.stamina === before, { before, after: ps.stamina });
  /* honest: let go and walk on (unmarked, at a walk) inside the grace */
  await fresh(100); on();
  await run(10, 6, 33, { sp: 1 });
  const b2 = ps.stamina;
  await run(30, 5, 33);                     /* 150 px a second: no sprint needed */
  check('11: on, the walk after letting go is never billed', ps.stamina === b2, { b2, after: ps.stamina });
  /* v2.3.5541 (the claims' bench: the move liar took as much ground with the
     mark on as off, its stamina run out every 3 s): THE SPRINT'S BOUND ONLY
     FOR WHAT IS BILLED (movement.js).  At zero, inside the grace, a move
     past the walk's own budget is judged at the walk -- off, the grace gives
     it the sprint's bound free */
  const atZero = async () => {
    let n = 0;
    while (ps.stamina > 0 && n++ < 30) { wait(100); await move(ps.x + 60, ps.y, n % 2 ? { sp: 1 } : undefined); }
    ps._mvBudget = 0; ps._mvBudgetAt = T; ps._mvFollow = undefined;
    const z0 = ps.x;
    wait(100); await move(ps.x + 60, ps.y, { sp: 1 });
    return { px: ps.x - z0, grace: T - ps._sprintAt < SPRINT.GRACE_MS, st: ps.stamina };
  };
  await fresh(6); on();
  const zOn = await atZero();
  await fresh(6); ps.stamina = 0; ps._sprintAt = T;
  const zOff = await atZero();
  check(`11: on, at zero inside the grace a move past the walk's budget is judged at the walk (${zOn.px} px of 60)`,
    zOn.grace && zOn.st === 0 && Math.abs(zOn.px - 50) < 1e-6, zOn);
  check(`11: off, ...the grace gives it the sprint's bound (${zOff.px} px of 60: the hole, as today)`, zOff.grace && zOff.px === 60, zOff);
  /* a liar marking only the steps the walk cannot cover, the move between
     each at the walk (so each marked one is a run's first, which bills
     nothing): billed for those steps' own gaps with the mark, free without */
  const fastSlow = async () => { for (let i = 0; i < 20; i++) { wait(100); await move(ps.x + (i % 2 ? 60 : 49), ps.y, i % 2 ? { sp: 1 } : undefined); } return 100 - ps.stamina; };
  await fresh(100); on();
  const fsOn = await fastSlow();
  await fresh(100);
  const fsOff = await fastSlow();
  check(`11: on, a sprint step the walk cannot cover is billed its own gap though its run is new (${fsOn} spent)`, fsOn >= 5, { fsOn });
  check(`11: off, ...each such step ran free (${fsOff} spent: the hole, as today)`, fsOff === 0, { fsOff });
  /* review-z18 (the gatekeeper, sitting 18): a marked move that goes nowhere
     (under 0.5 px) inside a run bills nothing and ends the run (sprint.js
     _sprintPay), so it must not get the sprint's bound either: else the move
     budget refills at the sprint's rate over its gap, and the next marked
     move spends that bank free (658 px a second for no stamina) */
  const zeroBank = async () => {
    await run(10, 6, 33, { sp: 1 });   /* a run under way */
    const x0 = ps.x, t0 = T, s0 = ps.stamina;
    for (let i = 0; i < 20; i++) { wait(200); await move(ps.x, ps.y, { sp: 1 }); wait(10); await move(ps.x + 135, ps.y, { sp: 1 }); }
    return { pxs: Math.round((ps.x - x0) / ((T - t0) / 1000)), spent: s0 - ps.stamina };
  };
  await fresh(100); on();
  const zb = await zeroBank();
  check(`11: on, a marked move that goes nowhere banks nothing for the next (${zb.pxs} px a second for ${zb.spent} stamina)`, zb.spent > 0 || zb.pxs <= 540, zb);
  /* honest: a sprint marked on every move, the rest packet, a walk, a sprint
     again -- billed and placed exactly as with the mark off */
  const honest = async () => {
    await run(20, 20, 100, { sp: 1 }); wait(40); await move(ps.x + 2, ps.y);
    await run(10, 15, 100); await run(10, 20, 100, { sp: 1 });
    return { st: ps.stamina, x: ps.x };
  };
  await fresh(100);
  const hOff = await honest();
  await fresh(100); on();
  const hOn = await honest();
  check(`11: on, an honest sprint is billed and placed exactly as with it off (${100 - hOn.st} spent, at ${hOn.x})`, hOn.st === hOff.st && hOn.x === hOff.x && hOn.st < 100, { hOn, hOff });
}

Date.now = realNow;
console.log(failures ? `\n${failures} FAILED` : '\nall sprint checks passed');
process.exit(failures ? 1 : 0);
