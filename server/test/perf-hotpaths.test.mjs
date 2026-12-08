/* ═══ v2.3.7183: SERVER HOT-PATH OPTIMIZATION INVARIANTS (PR 4) ═══
 *
 * Verifies zero-wire-change parity and edge cases for the server hot-path
 * optimizations:
 *   1. Vitals-only player_state flush fast path (persistence.js):
 *      - byte-identical v2 delta vs full _sendPlayerState when pools change;
 *      - upgrades to full flush when a non-vitals caller queues the same id;
 *      - falls back to full for v1 and pre-bootstrap v2 sessions;
 *      - skips emit when no vital actually changed.
 *      v2.3.7191 (persistence.js PS_FLUSH): the fast path sees only the pools,
 *      so it is held to them:
 *      - 1f a hit's trained XP (no level-up, no flush of its own) goes out
 *        with the next regen flush, as before v2.3.7183: the XP bar's number
 *        (RED on v2.3.7183: `prog3` stayed on the worker until a kill);
 *      - 1g the flush after it is the fast one again (the whole state is
 *        built once, not on every regen flush);
 *      - 1h what nobody marked is told by the first regen flush
 *        WHOLE_EVERY_MS after the session's last whole compare, and not by
 *        the fast ones before; a flush after a quiet spell is whole at once;
 *        a stamp from ahead of the clock is no stamp;
 *      - 1d2 a regen flush that lands before a session's first whole send
 *        is the whole state (RED on v2.3.7183: the join's empty record was
 *        read as "sent"), and the join takes the stamp off with the record;
 *      - 1i `vitalsflush: false` makes every regen flush the whole compare;
 *      - 1j a second session of the same player keeps a clock of its own;
 *      - 1k the two taps that send nothing of their own (one shield for
 *        another, the hand you changed to) are told by the next regen flush,
 *        as before v2.3.7183, and a tap that moved nothing owes nothing.
 *      Break proofs (run in a copy, 2026-12-08): v2.3.7183's own test back
 *      (the record alone) -> both 1f, 1h's first, third, fourth and fifth
 *      lines, 1d2's second, 1i and 1k's first, second and fourth red; the
 *      `_playerStateOwed` call out of prog3.js -> both 1f red;
 *      `!ps._echoOwed` out of the fast path's test -> both 1f and all four
 *      1k red; the clock's test out -> 1h's first, third, fourth and fifth
 *      and 1d2's second red; a stamp from ahead of the clock trusted -> 1h's
 *      fourth red; a session with no stamp taken as told just now -> 1h's
 *      fifth and 1d2's second red; the stamp never set -> 1g, 1h's first,
 *      fourth and fifth, 1d2's second and 1k's third red; the stamp kept on
 *      the room, not the session -> 1h's fourth and fifth, 1d2's second and
 *      1j red; the join leaving the stamp on -> 1d2's first red;
 *      WHOLE_EVERY_MS ten minutes, or one regen tick -> 1h's second red;
 *      `_vitalsFlushOff` answering false always -> 1i red; the owed mark
 *      never taken off -> 1g and 1k's third red; the owed call out of a
 *      shield on, of a shield off or of set_active_slot -> its 1k line red;
 *      an owed mark on the same hand or the same shield again -> 1k's third
 *      red.
 *      With `vitalsflush: false` thrown on every room (tools/guards/lib/
 *      thrown.mjs) 1g, 1h's first line, 1j and 1k's third fail, and only
 *      they: the switch's own checks (they ask that the fast path IS taken).
 *   2. Pre-compiled wireDoorJudge (wire/door.js):
 *      - exact refusal priority (all fieldWhy checks BEFORE any formWhy);
 *      - single-segment, nested, and array paths in payload & top-level;
 *      - forms: false switch and custom rows Map.
 *   3. O(1) _wsBySessionId / _sessionById over an index (index.js):
 *      - LAST-match-wins for _wsBySessionId, FIRST-match-wins for _sessionById;
 *      - made again on add, delete, a same-size swap to the SAME id, and
 *        unjoined -> joined id.
 *      v2.3.7191: this section was titled "self-validating", and the index
 *      is not: a same-size swap to ANOTHER id is seen only because its
 *      writers reset the index (session-door.test section 3 holds them, and
 *      plays the two cases these checks cannot see).
 *   4. Incremental _wheelMonsterGrid (wheelzone.js):
 *      - stays exact when monsters cross cell boundaries or turn NaN.
 *   5. UTF-8 byte cache & _sendCount (send.js):
 *      - exact byte counts for ASCII & multi-byte frames in broadcasts.
 *   (v2.3.7191: what a dungeon run leaves in the two indexes kept by zone,
 *   and the tick's list of monsters with a status, are suites of their own:
 *   dungeon-indexes.test.mjs, status-list.test.mjs.)
 *
 * TRAPS §344 (one case): a hit's trained XP is told by the next regen flush though the fast path compares only the pools (the one field the suites showed riding the whole compare). Break: server/src/prog3.js: the `_playerStateOwed` call out of _prog3AwardXp -> FAIL (tried 2026-12-08).
 *
 * Pure node, zero pixi.js imports. */
import { PS_FLUSH } from '../src/persistence.js';   /* v2.3.7191 */
import { REGEN_TICKS } from '../src/tick.js';   /* v2.3.7191: the regen tick's pace, for the fast path's clock */
import { shieldSig } from '../src/shieldwear.js';   /* v2.3.7191: 1k */
import { makeStorage, openRoom, fakeWs as roomWs, join, settle } from './testroom.mjs';   /* v2.3.7191: a real character (prog3) for §1f-1j */
import { readFileSync } from 'node:fs';   /* v2.3.7191: 1d2 reads the join's own line */
import { GameRoom } from '../src/index.js';
import { wireDoorJudge } from '../src/wire/door.js';
import { WHEEL } from '../src/wheelzone.js';
import { WHEEL_CENTRE } from '../src/wheelspawns.js';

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
function fakeWs() { return { sent: [], send(s) { this.sent.push(s); }, close() {} }; }

/* ── 1. Vitals-only player_state fast path ── */
{
  const roomA = new GameRoom(mockState(), mockEnv);
  const roomB = new GameRoom(mockState(), mockEnv);
  const wsA = fakeWs(), wsB = fakeWs();
  const basePs = () => ({
    hp: 80, maxHp: 100, stamina: 50, maxStamina: 100, mana: 40, maxMana: 100,
    manaBlocks: 5, stamBlocks: 5, coins: 250, level: 7, xp: 1200,
    inventory: { apple: 3 }, weaponStash: [], armorStash: [], legsStash: [],
    shieldStash: [], gearStash: [], amuletStash: [],
  });
  roomA.sessions.set(wsA, { id: 'p1', protocolVersion: 2, data: {} });
  roomB.sessions.set(wsB, { id: 'p1', protocolVersion: 2, data: {} });
  roomA.playerState.p1 = basePs();
  roomB.playerState.p1 = basePs();

  // Bootstrap both sessions identically
  roomA._sendPlayerState(wsA, 'p1');
  roomB._sendPlayerState(wsB, 'p1');
  wsA.sent.length = 0;
  wsB.sent.length = 0;

  // Mutate vitals identically; roomA uses vitals fast path, roomB uses full path
  roomA.playerState.p1.hp = 90; roomA.playerState.p1.stamina = 65;
  roomB.playerState.p1.hp = 90; roomB.playerState.p1.stamina = 65;
  roomA._queuePlayerStateFlush('p1', 'vitals');
  roomA._flushPendingPlayerStates();
  roomB._sendPlayerState(wsB, 'p1');
  check('1a vitals fast path emits byte-identical v2 delta to full _sendPlayerState',
    wsA.sent.length === 1 && wsB.sent.length === 1 && wsA.sent[0] === wsB.sent[0],
    { fast: wsA.sent[0], full: wsB.sent[0] });

  // No-op vitals flush sends nothing
  wsA.sent.length = 0;
  roomA._queuePlayerStateFlush('p1', 'vitals');
  roomA._flushPendingPlayerStates();
  check('1b unchanged vitals fast path emits nothing', wsA.sent.length === 0, wsA.sent);

  // Vitals + full queued in the SAME tick upgrades to full (coins included!)
  wsA.sent.length = 0;
  roomA.playerState.p1.hp = 95;
  roomA.playerState.p1.coins = 999;
  roomA._queuePlayerStateFlush('p1', 'vitals');
  roomA._queuePlayerStateFlush('p1');
  roomA._flushPendingPlayerStates();
  const upgraded = wsA.sent.length === 1 ? JSON.parse(wsA.sent[0]).payload : null;
  check('1c vitals + full in same tick upgrades to full emit (includes coins + hp)',
    upgraded && upgraded.hp === 95 && upgraded.coins === 999, upgraded);

  // Pre-bootstrap v2 session falls back to full emit
  const wsC = fakeWs();
  roomA.sessions.set(wsC, { id: 'p2', protocolVersion: 2, data: {} });
  roomA.playerState.p2 = basePs();
  roomA._queuePlayerStateFlush('p2', 'vitals');
  roomA._flushPendingPlayerStates();
  const bootMsg = wsC.sent.map((s) => JSON.parse(s)).find((m) => m.type === 'player_state');
  const boot = bootMsg ? bootMsg.payload : null;
  check('1d pre-bootstrap v2 session falls back to full player_state',
    boot && boot.coins === 250 && boot.hp === 80, boot);

  // v1 session falls back to full emit
  const wsV1 = fakeWs();
  roomA.sessions.set(wsV1, { id: 'p3', protocolVersion: 1, data: {} });
  roomA.playerState.p3 = basePs();
  roomA._queuePlayerStateFlush('p3', 'vitals');
  roomA._flushPendingPlayerStates();
  const v1Msg = wsV1.sent.map((s) => JSON.parse(s)).find((m) => m.type === 'player_state');
  const v1 = v1Msg ? v1Msg.payload : null;
  check('1e v1 session falls back to full player_state',
    v1 && v1.coins === 250 && v1.level === 7, v1);
}

/* ── 1f-1j. v2.3.7191: the fast path held to what it can see ── */
{
  const VITALS = new Set(['hp', 'maxHp', 'stamina', 'maxStamina', 'mana', 'maxMana', 'manaBlocks', 'stamBlocks']);
  const states = (ws) => ws.sent.map((s) => (typeof s === 'string' ? JSON.parse(s) : s)).filter((m) => m && m.type === 'player_state').map((m) => m.payload);
  /* one regen tick with something to give back, and its flush: the frames it
     sent.  A different drain each time, so the pool it tells is never the
     number told last (a flush with nothing new sends nothing). */
  let drains = 0;
  /* THE CLOCK.  The fast path asks how long ago a session's whole compare
     was (PS_FLUSH.WHOLE_EVERY_MS), so this section plays on a clock of its
     own: each regen flush comes one regen tick after the one before (or
     `step` ms after), as the room's tick brings them. */
  const realNow = Date.now;
  let clock = 0;
  const at = (fn) => { Date.now = () => clock; try { return fn(); } finally { Date.now = realNow; } };
  const regenMs = (room) => REGEN_TICKS * room.TICK_RATE;
  const regenFlush = (room, ws, ps, step) => {
    clock += step === undefined ? regenMs(room) : step;
    ws.sent.length = 0;
    ps.stamina = Math.max(0, ps.maxStamina - 30 - (drains++ % 20));
    ps.lastDamageAt = 0;
    return at(() => {
      room._tickPlayerRegen();
      room._flushPendingPlayerStates();
      return states(ws);
    });
  };
  /* everything told, now: the session's clock starts here */
  const tell = (room, ws, pid) => { clock = Math.max(clock, realNow()); at(() => room._sendPlayerState(ws, pid)); };
  /* how many times the whole state was built (its first field asks the cape ledger) */
  const countBuilds = (room) => {
    const c = { n: 0 };
    const real = room._capeWornBy;
    room._capeWornBy = function (...a) { c.n++; return real.apply(this, a); };
    return c;
  };
  const open = async (pid, flags) => {
    const room = await openRoom(makeStorage(), flags);
    const ws = roomWs(pid); await join(room, ws, pid);
    await settle();
    const ps = room.playerState[pid];
    tell(room, ws, pid);
    return { room, ws, ps };
  };

  {
    const { room, ws, ps } = await open('bp_vitals_xp');
    const builds = countBuilds(room);
    const xp0 = ps.prog3.sk.sword.xp, lv0 = ps.prog3.sk.sword.level;
    room._prog3AwardXp('bp_vitals_xp', ps, 'sword', 20);   /* what a hit does (combat.js) */
    const got = regenFlush(room, ws, ps);
    const p3 = got.length === 1 ? got[0].prog3 : null;
    check('1f a hit\'s trained XP rides the next regen flush (the XP bar fills as you hit)',
      ps.prog3.sk.sword.level === lv0 && ps.prog3.sk.sword.xp > xp0 && !!p3 && p3.sk.sword.xp === ps.prog3.sk.sword.xp && 'stamina' in got[0],
      { xp0, now: ps.prog3.sk.sword, sent: got.map((g) => Object.keys(g)) });
    check('1f ...and it was one whole build', builds.n === 1, builds.n);

    builds.n = 0;
    const next = regenFlush(room, ws, ps);
    check('1g the regen flush after it is the fast one again (pools only, nothing rebuilt)',
      next.length === 1 && Object.keys(next[0]).every((k) => VITALS.has(k)) && builds.n === 0,
      { keys: next.map((g) => Object.keys(g)), builds: builds.n });
  }

  {
    const { room, ws, ps } = await open('bp_vitals_run');
    const builds = countBuilds(room);
    const session = room.sessions.get(ws);
    /* the first regen flush at or past the limit: the fourth, at the tick's pace */
    const due = Math.ceil(PS_FLUSH.WHOLE_EVERY_MS / regenMs(room));
    ps.svKills = (ps.svKills || 0) + 1;   /* a change nobody marked and nobody flushed */
    const told = [];
    for (let i = 0; i < due; i++) told.push(regenFlush(room, ws, ps).some((g) => 'svKills' in g));
    check('1h what nobody marked is told by the first regen flush WHOLE_EVERY_MS after the last whole compare (the ' + due + 'th), and not by the fast ones before',
      told.lastIndexOf(true) === due - 1 && told.indexOf(true) === due - 1 && builds.n === 1,
      { told, builds: builds.n, due, every: PS_FLUSH.WHOLE_EVERY_MS, regen: regenMs(room) });
    check('1h at the regen tick\'s pace most regen flushes stay fast (two in a row at least), and nothing waits 6 s',
      due - 1 >= 2 && PS_FLUSH.WHOLE_EVERY_MS <= 6000, { due, every: PS_FLUSH.WHOLE_EVERY_MS });

    builds.n = 0;
    ps.svKills++;
    const late = regenFlush(room, ws, ps, PS_FLUSH.WHOLE_EVERY_MS);   /* a quiet spell: full pools, no flush */
    check('1h a regen flush that comes WHOLE_EVERY_MS after the last whole compare is whole at once',
      late.some((g) => 'svKills' in g) && builds.n === 1, { keys: late.map((g) => Object.keys(g)), builds: builds.n });

    builds.n = 0;
    session._stateWholeAt = clock + 60000;   /* a stamp from ahead of the clock (a clock set back) */
    ps.svKills++;
    const ahead = regenFlush(room, ws, ps);
    check('1h a stamp from ahead of the clock is no stamp: the whole compare, and the stamp is put right',
      ahead.some((g) => 'svKills' in g) && builds.n === 1 && session._stateWholeAt === clock, { keys: ahead.map((g) => Object.keys(g)), builds: builds.n, stamp: session._stateWholeAt - clock });

    builds.n = 0;
    delete session._stateWholeAt;   /* no stamp at all */
    ps.svKills++;
    const none = regenFlush(room, ws, ps);
    check('1h a session with no stamp takes the whole compare', none.some((g) => 'svKills' in g) && builds.n === 1 && session._stateWholeAt === clock, { builds: builds.n });
  }

  {
    /* 1d2: the join's own state before its first whole send.  1d's session is
       made by hand with no record at all; the join's has an EMPTY one
       (join.js), which v2.3.7183's test took for "sent". */
    const { room, ws, ps } = await open('bp_vitals_boot');
    const session = room.sessions.get(ws);
    const joinSrc = readFileSync(new URL('../src/join.js', import.meta.url), 'utf8');
    check('1d2 the join takes the stamp off where it empties the record',
      /session\.lastPlayerStateSent = \{\};\n\s*session\._stateWholeAt = 0;/.test(joinSrc));
    session.lastPlayerStateSent = {}; session._stateWholeAt = 0;   /* as the join leaves it, long before its bootstrap send */
    const got = regenFlush(room, ws, ps);
    check('1d2 a regen flush that lands before a session\'s first whole send is the whole state, not the pools alone (RED on v2.3.7183: an empty record read as "sent")',
      got.length === 1 && 'coins' in got[0] && 'inventory' in got[0] && 'stamina' in got[0] && session._stateWholeAt === clock,
      { keys: got.map((g) => Object.keys(g).length), stamp: session._stateWholeAt });
  }

  {
    const { room, ws, ps } = await open('bp_vitals_off', { vitalsflush: false });
    const builds = countBuilds(room);
    ps.svKills = (ps.svKills || 0) + 1;
    const first = regenFlush(room, ws, ps);
    const second = regenFlush(room, ws, ps);
    check('1i vitalsflush: false -- every regen flush is the whole compare (the worker before v2.3.7183)',
      first.some((g) => 'svKills' in g) && second.length === 1 && builds.n === 2, { first: first.map((g) => Object.keys(g)), builds: builds.n });
  }

  {
    /* the clock is a session's: a phone that takes the character over has its own */
    const { room, ws, ps } = await open('bp_vitals_two');
    const due = Math.ceil(PS_FLUSH.WHOLE_EVERY_MS / regenMs(room));
    for (let i = 0; i < due - 1; i++) regenFlush(room, ws, ps);   /* the first session's time is nearly up: its next regen flush would be whole */
    const s1 = room.sessions.get(ws);
    const fresh = { ...s1, lastPlayerStateSent: { ...s1.lastPlayerStateSent }, _stateWholeAt: clock };   /* the newer phone: told everything just now */
    const ws2 = roomWs('bp_vitals_two#2');
    room.sessions.set(ws2, fresh);
    const builds = countBuilds(room);
    const got = regenFlush(room, ws2, ps);   /* LAST match wins: the newer socket is flushed */
    check('1j a second session of the same player keeps a clock of its own (its regen flush is fast, though the first session\'s time is up)',
      got.length === 1 && Object.keys(got[0]).every((k) => VITALS.has(k)) && builds.n === 0
        && clock - s1._stateWholeAt >= PS_FLUSH.WHOLE_EVERY_MS && clock - fresh._stateWholeAt === regenMs(room),
      { keys: got.map((g) => Object.keys(g)), builds: builds.n, s1: clock - s1._stateWholeAt, fresh: clock - fresh._stateWholeAt });
  }

  {
    /* 1k: the two taps that send nothing of their own ("answered by the
       player_state echo", shieldwear.js; gear.js).  Both rode the regen flush
       before v2.3.7183.  A shield coming ON or OFF is told anyway, by the
       regen tick's bars check (partners.js: the Stamina bar's partner is a
       shield; measured on v2.3.7183, 2026-12-07); one shield for another,
       and the hand, were not, nor a shield on or off under `partners: false`. */
    const PINE = { name: 'Pine Shield', gearBase: 'wood', tierMult: 1 };
    const OAK = { name: 'Oak Shield', gearBase: 'ww_oak', tierMult: 1.25 };
    const armed = async (pid, flags) => {
      const o = await open(pid, flags);
      o.ps.shield = { ...PINE };
      o.ps.shieldStash = [{ ...OAK }];
      o.room._prog3Recompute(o.ps);   /* the bars and their stamp, as a join leaves them */
      tell(o.room, o.ws, pid);   /* all of it told */
      regenFlush(o.room, o.ws, o.ps);
      return { ...o, session: o.room.sessions.get(o.ws) };
    };
    {
      const { room, ws, ps, session } = await armed('bp_vitals_taps');
      ws.sent.length = 0;
      const swap = room._handleShieldWear(session, { sig: shieldSig(OAK) });
      const tapSent = ws.sent.length;
      const gotSwap = regenFlush(room, ws, ps);
      check('1k one shield for another sends nothing of its own, and the next regen flush tells it (RED on v2.3.7183: the pools alone)',
        swap === 'worn' && tapSent === 0 && gotSwap.length === 1 && !!gotSwap[0].shield && gotSwap[0].shield.name === OAK.name
          && Array.isArray(gotSwap[0].shieldStash) && gotSwap[0].shieldStash.length === 1 && gotSwap[0].shieldStash[0].name === PINE.name,
        { swap, tapSent, keys: gotSwap.map((g) => Object.keys(g)) });

      room._handleSetActiveSlot(session, { slot: ps.activeSlot === 'ranged' ? 'melee' : 'ranged' });
      const gotHand = regenFlush(room, ws, ps);
      check('1k the hand you changed to (set_active_slot) is told by the next regen flush (RED on v2.3.7183)',
        gotHand.length === 1 && gotHand[0].activeSlot === ps.activeSlot, { keys: gotHand.map((g) => Object.keys(g)), slot: ps.activeSlot });

      const builds = countBuilds(room);
      room._handleSetActiveSlot(session, { slot: ps.activeSlot });   /* the same hand again: nothing moved */
      const same = room._handleShieldWear(session, { sig: shieldSig(ps.shield) });   /* the same shield again */
      const gotSame = regenFlush(room, ws, ps);
      check('1k a tap that moved nothing owes nothing (the next regen flush is the fast one)',
        same === 'same' && gotSame.length === 1 && Object.keys(gotSame[0]).every((k) => VITALS.has(k)) && builds.n === 0,
        { same, keys: gotSame.map((g) => Object.keys(g)), builds: builds.n });
    }
    {
      /* with the partners off nothing else tells a shield off */
      const { room, ws, ps, session } = await armed('bp_vitals_bare', { partners: false });
      const off = room._handleShieldWear(session, { none: true });
      const gotOff = regenFlush(room, ws, ps);
      check('1k a shield off under `partners: false` is told by the next regen flush (RED on v2.3.7183)',
        off === 'none' && gotOff.length === 1 && gotOff[0].shield === null && 'shieldStash' in gotOff[0],
        { off, keys: gotOff.map((g) => Object.keys(g)) });
    }
  }
}

/* ── 2. Pre-compiled wireDoorJudge ── */
{
  const rows = new Map([
    ['priority_test', [
      ['qty', 'request', 'count'],
      ['note', 'words'],
      ['nested.val', 'request', 'int'],
      ['items[].n', 'request', 'count'],
    ]],
  ]);
  // Earlier field fails formWhy ('qty': -1), later field fails fieldWhy ('note': 12345 not string)
  // MUST return 'words note', NOT 'form qty'
  const r1 = wireDoorJudge({ type: 'priority_test', payload: { qty: -1, note: 12345 } }, rows);
  check('2a wireDoorJudge checks all fieldWhy before any formWhy', r1 === 'words note', r1);

  const r2 = wireDoorJudge({ type: 'priority_test', payload: { qty: -1, note: 'ok' } }, rows);
  check('2b wireDoorJudge refuses form once all fieldWhy pass', r2 === 'form qty', r2);

  const r3 = wireDoorJudge({ type: 'priority_test', payload: { qty: -1, note: 'ok' } }, rows, { forms: false });
  check('2c wireDoorJudge respects forms: false', r3 === '', r3);

  const r4 = wireDoorJudge({ type: 'priority_test', payload: { qty: 2, nested: { val: 3.5 } } }, rows);
  check('2d wireDoorJudge checks nested path form', r4 === 'form nested.val', r4);

  const r5 = wireDoorJudge({ type: 'priority_test', payload: { qty: 2, items: [{ n: 1 }, { n: Infinity }] } }, rows);
  check('2e wireDoorJudge catches non-finite inside array path before form', r5 === 'number items[].n', r5);

  const r6 = wireDoorJudge({ type: 'priority_test', payload: { qty: 2, note: 'hi', nested: { val: 4 }, items: [{ n: 0 }, { n: 5 }] } }, rows);
  check('2f wireDoorJudge lets valid message through', r6 === '', r6);
}

/* ── 3. O(1) _wsBySessionId / _sessionById over an index (v2.3.7191: not "self-validating"; session-door section 3) ── */
{
  const room = new GameRoom(mockState(), mockEnv);
  const ws1 = fakeWs(), ws2 = fakeWs(), ws3 = fakeWs();
  const s1 = { id: 'p1', tag: 'first' };
  const s2 = { id: 'p1', tag: 'second' };
  const s3 = { id: null, tag: 'unjoined' };
  room.sessions.set(ws1, s1);
  room.sessions.set(ws2, s2);
  room.sessions.set(ws3, s3);

  check('3a _wsBySessionId returns LAST match on duplicate id', room._wsBySessionId('p1') === ws2);
  check('3b _sessionById returns FIRST match on duplicate id', room._sessionById('p1') === s1);
  check('3c _wsBySessionId returns null for unknown id', room._wsBySessionId('missing') === null);

  // Unjoined socket acquires id in place WITHOUT changing sessions.size
  s3.id = 'p3';
  check('3d unjoined socket acquiring id in place is found immediately',
    room._wsBySessionId('p3') === ws3 && room._sessionById('p3') === s3);

  // Same-size delete + add swap
  const ws4 = fakeWs();
  const s4 = { id: 'p3', tag: 'swapped' };
  room.sessions.delete(ws3);
  room.sessions.set(ws4, s4);
  check('3e a same-size swap to the same id is seen by both _wsBySessionId and _sessionById',
    room._wsBySessionId('p3') === ws4 && room._sessionById('p3') === s4);

  // Delete latest duplicate restores previous
  room.sessions.delete(ws2);
  check('3f deleting newer duplicate restores earlier socket', room._wsBySessionId('p1') === ws1);
}

/* ── 4. Incremental _wheelMonsterGrid ── */
{
  const room = new GameRoom(mockState(), mockEnv);
  const C = WHEEL.GRID_CELL;
  const monsters = [
    { id: 'm0', x: C * 10 + 100, y: C * 10 + 100 },
    { id: 'm1', x: C * 10 + 200, y: C * 10 + 200 },
    { id: 'm2', x: C * 11 + 50, y: C * 10 + 50 },
  ];
  const g1 = room._wheelMonsterGrid(monsters);
  // Move m0 across cell boundary to m2's cell, turn m1 NaN
  monsters[0].x = C * 11 + 80;
  monsters[1].x = NaN;
  const g2 = room._wheelMonsterGrid(monsters);
  // Build fresh on another room for exact comparison
  const refRoom = new GameRoom(mockState(), mockEnv);
  const gRef = refRoom._wheelMonsterGrid(monsters);
  const dump = (g) => [...g.cells.entries()].sort((a, b) => a[0] - b[0]);
  check('4a incremental _wheelMonsterGrid matches fresh build after cell crossing + NaN (in index order)',
    JSON.stringify(dump(g2)) === JSON.stringify(dump(gRef)) && g1.cells === g2.cells,
    { got: dump(g2), ref: dump(gRef) });
}

/* v2.3.7187: keep the candidates across ticks, but recompute who is in range. */
{
  const room = new GameRoom(mockState(), mockEnv);
  const C = WHEEL.GRID_CELL;
  const player = { x: Math.floor(WHEEL_CENTRE[0] / C) * C, y: WHEEL_CENTRE[1] };
  const monsters = [
    { id: 'edge', x: player.x + WHEEL.INTEREST_R + 4, y: player.y },
    { id: 'far', x: player.x + 8 * C, y: player.y },
  ];
  const session = {};
  let grid = room._wheelMonsterGrid(monsters);
  const outside = room._wheelInterest(session, player, monsters, grid).seen.size === 0;
  const initialCandidates = [...grid.near.values()][0];
  monsters[0].x -= 8;
  grid = room._wheelMonsterGrid(monsters);
  const inside = room._wheelInterest(session, player, monsters, grid);
  check('4b same cell reuses the candidate list and still detects a monster entering exact range',
    outside && inside.entered.has('edge') && [...grid.near.values()][0] === initialCandidates);

  monsters[1].x = player.x + C / 2;
  grid = room._wheelMonsterGrid(monsters);
  const crossed = room._wheelInterest(session, player, monsters, grid);
  check('4c crossing in from outside the rectangle invalidates a previously cached miss',
    crossed.entered.has('far') && crossed.list.map(m => m.id).join(',') === 'edge,far');

  monsters.pop();
  grid = room._wheelMonsterGrid(monsters);
  check('4d shrinking the same monster array rebuilds candidate indices',
    room._wheelInterest(session, player, monsters, grid).list.length === 1);
  const replacement = [{ id: 'replacement', x: player.x + 8 * C, y: player.y }];
  grid = room._wheelMonsterGrid(replacement);
  check('4e a different list of the same size starts with fresh cells',
    room._wheelInterest(session, player, replacement, grid).seen.size === 0);
  for (let i = 0; i < 600; i++) {
    room._wheelInterest(session, { x: player.x + i * C, y: player.y }, replacement, grid);
  }
  check('4f travelling across a stable grid keeps at most 512 rectangles', grid.near.size <= 512);
}

/* ── 5. send.js UTF-8 byte cache & _sendCount ── */
{
  const room = new GameRoom(mockState(), mockEnv);
  const ws1 = fakeWs(), ws2 = fakeWs();
  room.sessions.set(ws1, { id: 'a' });
  room.sessions.set(ws2, { id: 'b' });
  room._sendRoom({ type: 'chat', text: 'héllo 🔥' });
  const frame = ws1.sent[0];
  const expectedBytes = Buffer.byteLength(frame, 'utf8');
  const tree = room._sendTree(true);
  check('5a _sendRoom tallies exact multi-byte UTF-8 length across recipients',
    tree && tree.chat && tree.chat[0] === 2 && tree.chat[1] === expectedBytes * 2,
    { tree, expectedBytes });
}

/* Dungeon teardown must release hit-event indices for each unique zone. */
{
  const room = new GameRoom(mockState(), mockEnv);
  const session = { id: 'dungeon-player', name: 'Runner' };
  const [x, y] = WHEEL_CENTRE;
  room.playerState[session.id] = { id: session.id, z: 'wheel', x, y, hp: 100, maxHp: 100, level: 10 };
  room.monsters.wheel = [{ id: 'world-monster', x, y }];
  const hit = (zone, id) => room._eventPlaces([{ type: 'monster_hit', payload: { zone, monsterId: id, attackerId: session.id } }]);
  hit('wheel', 'world-monster');
  const worldIndex = room._eventMonsterIdx.get('wheel');
  let indexedEveryRun = true;
  for (let i = 0; i < 3; i++) {
    room._handleDungeonStart(session, { config: { waves: 2, monsterLevel: 5, hasBoss: false } });
    const [inst] = room._dungeons.values();
    const target = room.monsters[inst.zone][0];
    const place = hit(inst.zone, target.id)[0];
    indexedEveryRun &&= place.x === target.x && room._eventMonsterIdx.has(inst.zone);
    room._dungeonCleanup(inst);
  }
  check('6a cleaned dungeons release their hit indices and keep the shared world index',
    indexedEveryRun && room._dungeons.size === 0 && room._eventMonsterIdx.size === 1
      && room._eventMonsterIdx.get('wheel') === worldIndex);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all perf-hotpaths checks passed');
