/* SIX POINTS A LEVEL, ONE POT -- v2.3.6981 (card PTS PR 2;
 * docs/specs/six-points.md (a), (f) and (g) 1; prog3.js FREE_POINTS_PER_LEVEL).
 *
 * The owner, 2026-12-02: "allow 6 points per combat level to allocate however
 * you want between character and the leveled up primary combat skill".
 *
 *   1. A new character: no free points, the stamp `sxr` set, and the join
 *      advertises caps.sixPoints.
 *   2. The mint: a level-up that raises your level mints 6 free points
 *      stamped to its weapon (no lane, no shared); one below your best mints
 *      its 3 lane points (no shared); an award crossing your best pays both
 *      kinds, in order; the prog3_level message carries them.
 *   3. The spend: a weapon's free points place on that weapon's six stats or
 *      the seven character stats and nowhere else; a weapon stat draws its
 *      lane points first, a character stat the shared pool first, then the
 *      weapon in hand's free points, else the weapon with the most; the old
 *      remainder last; the ack carries the free points.
 *   4. The re-deal: at every level 1 to 100 and for every order of training,
 *      the points a character earns live total what the six-points deal of
 *      the same levels gives, and what the old 3 + 3 rule gave (3 every
 *      weapon level past 1 + 3 your level past 1).
 *   5. The re-deal at a real join of a stored character (migration v23):
 *      every placed point back, the deal's pools, saved and stamped; never
 *      twice; the join's heal deals a blob the migration missed.
 *   6. The sanitizer: the free points bounded, every one stamped (a forged
 *      `free` above its parts buys nothing), `sxr` kept.
 *   7. The switch `sixpoints: false` (through the admin route): 3 + 3 again,
 *      the reset deals that way, caps.sixPoints off at the next join, free
 *      points already minted still spend; `onelevel: false` the same.
 *
 * Break proofs, tried by hand (each fails this suite; listed in the PR):
 *   - the mint's `continue` dropped (free AND lane points)            -> 2
 *   - `> lvlBefore` as `>= lvlBefore` (every level-up is a free one)  -> 2
 *   - the free points spendable on any weapon (freeOf ignoring `c`)   -> 3
 *   - a character stat drawing free before shared                     -> 3
 *   - the deal's free pool 3 a level (POINTS_PER_LEVEL)               -> 4
 *   - the re-deal's stamp not set (dealt at every join)               -> 5
 *   - the sanitizer reading `free` without its parts                  -> 6
 *   - a new character's block left unstamped (prog3FromLegacy)        -> 1
 *   - the switch not read in the mint                                 -> 7
 */
import { GameRoom } from '../src/index.js';
import { PROG3, prog3XpRequired, prog3RespecPoints, prog3SixRedeal, SIX_REDEAL } from '../src/prog3.js';
import { RPG_SCHEMA_VERSION } from '../src/migrations.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 700) : ''); }
}
function makeState(seed) {
  const store = new Map(seed || []);
  return {
    _store: store,
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
      list: async () => new Map(),
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs() { return { sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} }; }
const settle = () => new Promise((r) => setTimeout(r, 5));

const state = makeState();
const room = new GameRoom(state, mockEnv);
room._liveFlags = { sixpoints: true };
async function join(ws, id) {
  room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5], data: { x: 0, y: 0, z: 'town' } }));
  await settle();
  return room.sessions.get(ws);
}
const FREE = PROG3.FREE_POINTS_PER_LEVEL, LANE = PROG3.POINTS_PER_LEVEL;
const total = (p3) => (Number(p3.free) || 0) + (Number(p3.pool) || 0) + (Number(p3.shared) || 0);
/* one level of `cat` by the real award (a flat award: no pie, no rest) */
const levelUp = (ps, pid, cat, n = 1) => {
  let xp = 0;
  for (let i = 0; i < n; i++) xp += prog3XpRequired(ps.prog3.sk[cat].level + i);
  room._prog3AwardXp(pid, ps, cat, xp - ps.prog3.sk[cat].xp, { flat: true });
};
/* a clean character at 1/1/1 with nothing placed and no points */
const fresh = (ps) => {
  for (const c of PROG3.SKILLS) ps.prog3.sk[c] = { level: 1, xp: 0 };
  prog3RespecPoints(ps.prog3, false, 'points_reset', true);
  room._prog3Recompute(ps);
};
const spend = async (ws, stat, cat) => {
  await room.webSocketMessage(ws, JSON.stringify({ type: 'prog3_allocate', payload: cat ? { stat, cat } : { stat } }));
  await settle();
};

// ── 1. a new character ──
const wsA = fakeWs();
await join(wsA, 'bp_six_a');
const A = room.playerState.bp_six_a;
{
  const p3 = A.prog3;
  check('1: a new character holds no free points, an empty breakdown, and the stamp (dealt by the six-points rule from the start)',
    !!p3 && p3.free === 0 && PROG3.SKILLS.every((c) => p3.freeBy[c] === 0) && p3.sxr === SIX_REDEAL && p3.pool === 0 && p3.shared === 0, p3);
  const sync = wsA.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('1: the join advertises caps.sixPoints', !!sync && sync.caps.sixPoints === 1, sync && sync.caps.sixPoints);
  check('1: the constant is 6 (the owner\'s "6 points per combat level")', FREE === 6 && LANE === 3);
  /* a new character's points survive its second join: its block was stamped
     at birth, so no heal deals them back (the join builds it from its fresh
     state, not from null) */
  const wsB = fakeWs();
  await join(wsB, 'bp_six_b');
  const B = room.playerState.bp_six_b;
  levelUp(B, 'bp_six_b', 'sword');
  await spend(wsB, 'hp');
  room._saveRpg('bp_six_b', B);
  await room.webSocketClose(wsB); room.sessions.delete(wsB);
  delete room.playerState.bp_six_b;
  const wsB2 = fakeWs();
  await join(wsB2, 'bp_six_b');
  const B2 = room.playerState.bp_six_b;
  check('1: a new character\'s placed point stays placed at its next join (never re-dealt)', !!B2 && B2.prog3.alloc.hp === 1 && B2.prog3.free === 5 && B2.prog3.sxr === SIX_REDEAL, B2 && { hp: B2.prog3.alloc.hp, free: B2.prog3.free, sxr: B2.prog3.sxr });
  await room.webSocketClose(wsB2); room.sessions.delete(wsB2);
}

// ── 2. the mint ──
{
  fresh(A);
  const p3 = A.prog3;
  wsA.sent.length = 0;
  levelUp(A, 'bp_six_a', 'sword');
  check('2: the best weapon\'s level-up (sword 1 -> 2, your level 2) mints 6 free points stamped to the sword, no lane and no shared points',
    A.level === 2 && p3.free === 6 && p3.freeBy.sword === 6 && p3.freeBy.bow === 0 && p3.pool === 0 && p3.poolBy.sword === 0 && p3.shared === 0,
    { level: A.level, free: p3.free, freeBy: p3.freeBy, pool: p3.pool, shared: p3.shared });
  const lv = wsA.sent.find((m) => m.type === 'prog3_level');
  check('2: ...and prog3_level carries them (free, freeBy)', !!lv && lv.payload.free === 6 && lv.payload.freeBy.sword === 6, lv && lv.payload);
  levelUp(A, 'bp_six_a', 'bow');
  check('2: a weapon below your best (bow 1 -> 2, your level stays 2) mints its 3 lane points, no free and no shared',
    A.level === 2 && p3.pool === 3 && p3.poolBy.bow === 3 && p3.free === 6 && p3.freeBy.bow === 0 && p3.shared === 0,
    { level: A.level, free: p3.free, pool: p3.pool, poolBy: p3.poolBy, shared: p3.shared });
  levelUp(A, 'bp_six_a', 'bow');
  check('2: the bow passing the sword (2 -> 3, your level 3): 6 free points stamped to the bow',
    A.level === 3 && p3.freeBy.bow === 6 && p3.free === 12 && p3.poolBy.bow === 3, { free: p3.free, freeBy: p3.freeBy, poolBy: p3.poolBy });
  /* one award taking the sword 2 -> 7 with the bow at 3: levels 3 is not above
     your best (3 lane), 4..7 are (4 x 6 free) */
  levelUp(A, 'bp_six_a', 'sword', 5);
  check('2: one award taking the sword 2 -> 7 pays 3 lane points for level 3 (not above your best) and 24 free for 4..7, in order',
    A.prog3.sk.sword.level === 7 && A.level === 7 && p3.poolBy.sword === 3 && p3.freeBy.sword === 6 + 24 && p3.free === 36 && p3.shared === 0,
    { lv: p3.sk.sword.level, free: p3.free, freeBy: p3.freeBy, poolBy: p3.poolBy });
  check('2: ...the total held is the old 3 + 3 rule\'s (3 x (6 + 2) + 3 x 6 = 42)', total(p3) === 42, total(p3));
  /* the 100 cap: nothing past it */
  A.prog3.sk.staff = { level: 100, xp: 0 };
  const t0 = total(p3);
  room._prog3AwardXp('bp_six_a', A, 'staff', 1e9, { flat: true });
  check('2: a weapon at 100 mints nothing more', total(p3) === t0 && A.prog3.sk.staff.level === 100, { t0, t: total(p3) });
}

// ── 3. the spend ──
{
  fresh(A);
  const p3 = A.prog3;
  A.activeSlot = 'melee';
  levelUp(A, 'bp_six_a', 'sword', 2);   /* 12 free, the sword's */
  levelUp(A, 'bp_six_a', 'bow');        /* 3 bow lane points */
  check('3: the guard: 12 free (sword), 3 bow lane points', p3.free === 12 && p3.freeBy.sword === 12 && p3.poolBy.bow === 3 && p3.pool === 3 && p3.shared === 0, { free: p3.free, poolBy: p3.poolBy });
  await spend(wsA, 'luck', 'staff');
  check('3: the sword\'s free points never buy the staff\'s stats (refused, nothing moved)', p3.atk.staff.luck === 0 && p3.free === 12, { luck: p3.atk.staff.luck, free: p3.free });
  await spend(wsA, 'dmg', 'bow');
  check('3: a bow stat draws the bow\'s lane point, never the sword\'s free one', p3.atk.bow.dmg === 1 && p3.poolBy.bow === 2 && p3.pool === 2 && p3.free === 12, { free: p3.free, poolBy: p3.poolBy });
  await spend(wsA, 'dmg', 'bow'); await spend(wsA, 'dmg', 'bow');
  await spend(wsA, 'dmg', 'bow');
  check('3: ...and with the bow\'s lane points spent, a fourth is refused: the sword\'s free points are not the bow\'s', p3.atk.bow.dmg === 3 && p3.free === 12 && p3.pool === 0, { dmg: p3.atk.bow.dmg, free: p3.free });
  wsA.sent.length = 0;
  await spend(wsA, 'aspd', 'sword');
  check('3: a sword stat draws the sword\'s free point', p3.atk.sword.aspd === 1 && p3.free === 11 && p3.freeBy.sword === 11, { free: p3.free, freeBy: p3.freeBy });
  const ack = wsA.sent.find((m) => m.type === 'prog3_allocated');
  check('3: ...the ack carries the free points', !!ack && ack.payload.free === 11 && ack.payload.freeBy.sword === 11, ack && ack.payload);
  await spend(wsA, 'hp');
  check('3: a character stat draws the free points (no shared pool): the seven are theirs too', p3.alloc.hp === 1 && p3.free === 10 && p3.freeBy.sword === 10, { hp: p3.alloc.hp, free: p3.free });
  /* order: a shared point before a free one; a lane point before a free one */
  p3.shared = 1;
  await spend(wsA, 'def');
  check('3: with a shared point on hand, a character stat takes it first (the narrower point)', p3.alloc.def === 1 && p3.shared === 0 && p3.free === 10, { shared: p3.shared, free: p3.free });
  p3.pool = 1; p3.poolBy.sword = 1;
  await spend(wsA, 'luck', 'sword');
  check('3: with a sword lane point on hand, a sword stat takes it first', p3.atk.sword.luck === 1 && p3.poolBy.sword === 0 && p3.pool === 0 && p3.free === 10, { pool: p3.pool, poolBy: p3.poolBy, free: p3.free });
  /* the old remainder (an unchannelled point) comes after the free ones */
  p3.pool = 1;
  await spend(wsA, 'range', 'sword');
  check('3: the old remainder waits: a sword stat takes a free point before an unchannelled one', p3.atk.sword.range === 1 && p3.pool === 1 && p3.free === 9, { pool: p3.pool, free: p3.free });
  p3.pool = 0;
  /* which weapon's free points a character stat draws */
  p3.free = 9 + 4; p3.freeBy.bow = 4;
  A.activeSlot = 'ranged';
  await spend(wsA, 'move');
  check('3: a character stat draws the free points of the weapon in hand (the bow)', p3.alloc.move === 1 && p3.freeBy.bow === 3 && p3.freeBy.sword === 9 && p3.free === 12, p3.freeBy);
  A.activeSlot = 'staff';
  await spend(wsA, 'move');
  check('3: ...with none in hand (the staff), the weapon with the most (the sword)', p3.alloc.move === 2 && p3.freeBy.sword === 8 && p3.freeBy.bow === 3 && p3.free === 11, p3.freeBy);
  A.activeSlot = 'melee';
  /* nothing to spend: refused */
  p3.free = 0; p3.freeBy = { sword: 0, bow: 3, staff: 0 };
  await spend(wsA, 'stam');
  check('3: a weapon\'s part with no whole behind it buys nothing (free 0)', p3.alloc.stam === 0 && p3.freeBy.bow === 3, { stam: p3.alloc.stam, freeBy: p3.freeBy });
}

// ── 4. the totals: every level 1 to 100, every order of training ──
{
  const P = A;
  /* a seeded walk, so a failure replays */
  let seed = 6981;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const ORDERS = [['sword', 'bow', 'staff'], ['sword', 'staff', 'bow'], ['bow', 'sword', 'staff'], ['bow', 'staff', 'sword'], ['staff', 'sword', 'bow'], ['staff', 'bow', 'sword']];
  const bad = [];
  let runs = 0;
  for (let L = 1; L <= 100; L++) {
    const best = PROG3.SKILLS[L % 3];
    const target = {};
    for (const c of PROG3.SKILLS) target[c] = c === best ? L : 1 + Math.floor(rnd() * L);
    const want = 3 * PROG3.SKILLS.reduce((n, c) => n + (target[c] - 1), 0) + 3 * (L - 1);
    /* the deal of the same levels */
    const d = { sk: {} };
    for (const c of PROG3.SKILLS) d.sk[c] = { level: target[c], xp: 0 };
    prog3RespecPoints(d, false, 'points_reset', true);
    if (total(d) !== want || d.freeBy[best] !== 6 * (L - 1) && target[best] === L && PROG3.SKILLS.filter((c) => target[c] === L).length === 1) bad.push({ L, target, deal: total(d), want });
    /* each order trained a weapon at a time, then two interleaved walks */
    const plans = ORDERS.map((o) => o.flatMap((c) => Array(target[c] - 1).fill(c)));
    for (let k = 0; k < 2; k++) {
      const left = { ...target }; for (const c of PROG3.SKILLS) left[c] -= 1;
      const walk = [];
      while (PROG3.SKILLS.some((c) => left[c] > 0)) {
        const open = PROG3.SKILLS.filter((c) => left[c] > 0);
        const c = open[Math.floor(rnd() * open.length)];
        walk.push(c); left[c] -= 1;
      }
      plans.push(walk);
    }
    for (const plan of plans) {
      fresh(P);
      for (const c of plan) levelUp(P, 'bp_six_a', c);
      runs++;
      if (total(P.prog3) !== want || P.prog3.shared !== 0) bad.push({ L, target, plan: plan.slice(0, 6), got: total(P.prog3), want });
      if (bad.length > 4) break;
    }
    if (bad.length > 4) break;
  }
  check('4: at every level 1 to 100, for each of the six orders and two interleaved walks (' + runs + ' characters), the points earned live total the six-points deal\'s and the old 3 + 3 rule\'s', bad.length === 0 && runs === 800, bad);
  /* the deal's shape, at one level */
  const d = { sk: { sword: { level: 40, xp: 0 }, bow: { level: 12, xp: 0 }, staff: { level: 1, xp: 0 } } };
  prog3RespecPoints(d, false, 'points_reset', true);
  check('4: the deal: 6 a level of the best weapon past 1, stamped to it (234 sword); each other weapon 3 a level past 1 (33 bow); no shared',
    d.free === 234 && d.freeBy.sword === 234 && d.freeBy.bow === 0 && d.poolBy.sword === 0 && d.poolBy.bow === 33 && d.pool === 33 && d.shared === 0, d);
  const d0 = { sk: { sword: { level: 40, xp: 0 }, bow: { level: 12, xp: 0 }, staff: { level: 1, xp: 0 } } };
  prog3RespecPoints(d0, false, 'points_reset', false);
  check('4: ...and without six points the deal is the old one, to the field (117 + 33 lane, 117 shared, no free)',
    d0.free === 0 && d0.poolBy.sword === 117 && d0.poolBy.bow === 33 && d0.shared === 117 && total(d0) === total(d), d0);
  const sum = { sk: { sword: { level: 40, xp: 0 }, bow: { level: 12, xp: 0 }, staff: { level: 1, xp: 0 } } };
  prog3RespecPoints(sum, true, 'points_reset', true);
  check('4: under the sum rule (`onelevel: false`) the deal is the old one even asked for six (six points stand on one level)',
    sum.free === 0 && sum.poolBy.sword === 117 && sum.shared === 3 * (39 + 11), { free: sum.free, poolBy: sum.poolBy, shared: sum.shared });
  const tie = { sk: { sword: { level: 9, xp: 0 }, bow: { level: 9, xp: 0 }, staff: { level: 2, xp: 0 } } };
  prog3RespecPoints(tie, false, 'points_reset', true);
  check('4: a tie for best: the first in order (sword) takes the free pool, the bow its lane points; the same total',
    tie.freeBy.sword === 48 && tie.poolBy.bow === 24 && tie.poolBy.staff === 3 && total(tie) === 3 * (8 + 8 + 1) + 3 * 8, tie);
}

// ── 5. the re-deal at a real join (migration v23) ──
{
  const id = 'bp_six_old';
  await state.storage.put('rpg:' + id, {
    _v: 22, coins: 321, level: 12, xp: 0, inventory: { wood_pine: 4 }, lifeSkills: {},
    prog3: {
      sk: { sword: { level: 12, xp: 90 }, bow: { level: 4, xp: 3 }, staff: { level: 2, xp: 0 } },
      alloc: { def: 12, hp: 9, dodge: 5, stam: 1, eres: 0, mana: 2, move: 4 },
      atk: { sword: { range: 2, luck: 6, aspd: 4, dmg: 14, elem: 0, special: 3 }, bow: { range: 0, luck: 2, aspd: 0, dmg: 3, elem: 0, special: 0 }, staff: { range: 0, luck: 0, aspd: 0, dmg: 3, elem: 0, special: 0 } },
      pool: 0, poolBy: { sword: 0, bow: 0, staff: 0 }, shared: 0, ms: 0, ppl: 3, spl: 3, olr: 1,
    },
  });
  const ws = fakeWs();
  await join(ws, id);
  const P = room.playerState[id];
  const p3 = P && P.prog3;
  check('5: the stored character joins (guard)', !!p3);
  check('5: every placed point is handed back', !!p3 && Object.values(p3.alloc).every((v) => v === 0) && PROG3.SKILLS.every((c) => Object.values(p3.atk[c]).every((v) => v === 0)), p3 && { alloc: p3.alloc, atk: p3.atk });
  check('5: the pools are the deal\'s: 66 free (the sword\'s, 6 a level past 1), 9 bow and 3 staff lane points, no shared',
    !!p3 && p3.free === 66 && p3.freeBy.sword === 66 && p3.poolBy.bow === 9 && p3.poolBy.staff === 3 && p3.pool === 12 && p3.shared === 0, p3 && { free: p3.free, freeBy: p3.freeBy, pool: p3.pool, poolBy: p3.poolBy, shared: p3.shared });
  check('5: ...the old placed total (78) back to the point', !!p3 && total(p3) === 78, p3 && total(p3));
  check('5: skills, XP, gold and the bag kept', !!p3 && p3.sk.sword.level === 12 && p3.sk.sword.xp === 90 && p3.sk.bow.xp === 3 && P.coins === 321 && P.inventory.wood_pine === 4 && P.level === 12, p3 && { sk: p3.sk, coins: P.coins });
  const saved = state._store.get('rpg:' + id);
  check('5: the deal is saved, stamped (sxr), at schema 23', !!saved && saved.prog3.sxr === SIX_REDEAL && saved._v === RPG_SCHEMA_VERSION && RPG_SCHEMA_VERSION === 23 && saved.prog3.free === 66, saved && { sxr: saved.prog3.sxr, v: saved._v, free: saved.prog3.free });
  await spend(ws, 'def'); await spend(ws, 'dmg', 'sword');
  room._saveRpg(id, P);
  await room.webSocketClose(ws); room.sessions.delete(ws);
  delete room.playerState[id];
  const ws2 = fakeWs();
  await join(ws2, id);
  const P2 = room.playerState[id];
  check('5: back again, the points spent since stay spent (dealt once)', !!P2 && P2.prog3.alloc.def === 1 && P2.prog3.atk.sword.dmg === 1 && P2.prog3.free === 64, P2 && { def: P2.prog3.alloc.def, free: P2.prog3.free });
  check('5: prog3SixRedeal on a stamped block does nothing', prog3SixRedeal(P2.prog3) === false && P2.prog3.alloc.def === 1);
  await room.webSocketClose(ws2); room.sessions.delete(ws2);
  /* the join's heal: a record stamped 23 whose block missed the deal (a
     migration that failed open, then a save) is dealt at the join */
  const id2 = 'bp_six_heal';
  await state.storage.put('rpg:' + id2, {
    _v: 23, coins: 0, level: 5, xp: 0, inventory: {}, lifeSkills: {},
    prog3: { sk: { sword: { level: 5, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, alloc: { hp: 4, def: 0, dodge: 0, stam: 0, eres: 0, mana: 0, move: 0 }, atk: {}, pool: 12, poolBy: { sword: 12, bow: 0, staff: 0 }, shared: 8, ms: 0, ppl: 3, spl: 3, olr: 1 },
  });
  const ws3 = fakeWs();
  await join(ws3, id2);
  const H = room.playerState[id2] && room.playerState[id2].prog3;
  check('5: the join\'s heal deals a block the migration missed: 24 free, nothing placed, stamped', !!H && H.free === 24 && H.freeBy.sword === 24 && H.pool === 0 && H.shared === 0 && H.alloc.hp === 0 && H.sxr === SIX_REDEAL, H);
  await room.webSocketClose(ws3); room.sessions.delete(ws3);
}

// ── 6. the sanitizer ──
{
  const base = { sk: { sword: { level: 30, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, alloc: {}, atk: {}, pool: 0, poolBy: {}, shared: 0, ppl: 3, spl: 3, olr: 1, sxr: 1 };
  const a = room._sanitizeProg3({ ...base, free: 999, freeBy: {} });
  check('6: a forged `free` with no parts behind it reads 0 (every free point is stamped)', a.free === 0 && a.freeBy.sword === 0, { free: a.free, freeBy: a.freeBy });
  const b = room._sanitizeProg3({ ...base, free: 10, freeBy: { sword: 50, bow: 5 } });
  check('6: parts above the whole are cut to it, and the whole is their sum', b.free === 10 && b.freeBy.sword === 10 && b.freeBy.bow === 0, { free: b.free, freeBy: b.freeBy });
  const c = room._sanitizeProg3({ ...base, free: 5000, freeBy: { sword: 5000, bow: -4, staff: 'x', __proto__x: 9 } });
  check('6: bounded (999), never below 0, a string 0, an unknown key dropped', c.free === 999 && c.freeBy.sword === 999 && c.freeBy.bow === 0 && c.freeBy.staff === 0 && Object.keys(c.freeBy).sort().join() === 'bow,staff,sword', { free: c.free, freeBy: c.freeBy });
  const d = room._sanitizeProg3({ ...base, free: 7.9, freeBy: { bow: 7.9 } });
  check('6: whole points only', d.free === 7 && d.freeBy.bow === 7, d.freeBy);
  check('6: the stamp survives the sanitizer (a dropped one is a re-deal at every join)', room._sanitizeProg3(d).sxr === SIX_REDEAL && room._sanitizeProg3(d).free === 7);
  const e = room._sanitizeProg3({ ...base, sxr: 0, free: 3, freeBy: { sword: 3 }, alloc: { hp: 7 } });
  check('6: an unstamped block is dealt at the sanitizer (the boundary heal): 174 free, the placed point back', e.sxr === SIX_REDEAL && e.free === 174 && e.alloc.hp === 0, { sxr: e.sxr, free: e.free, hp: e.alloc.hp });
}

// ── 7. the switch ──
{
  fresh(A);
  const p3 = A.prog3;
  const jsonOf = (o) => o;
  levelUp(A, 'bp_six_a', 'sword', 2);   /* 12 free, with six points on */
  await room._liveopsRoutes({ method: 'POST', json: async () => ({ name: 'sixpoints', value: false }) }, new URL('http://x/admin/flags'), '/flags', jsonOf);
  check('7: the switch thrown through the admin route (guard)', room._liveFlags && room._liveFlags.sixpoints === false, room._liveFlags);
  levelUp(A, 'bp_six_a', 'sword');
  check('7: `sixpoints: false`: your level\'s level-up mints 3 lane points and 3 shared again, no free',
    p3.poolBy.sword === 3 && p3.shared === 3 && p3.free === 12, { poolBy: p3.poolBy, shared: p3.shared, free: p3.free });
  levelUp(A, 'bp_six_a', 'bow');
  check('7: ...and a weapon below your best its 3 lane points, as always', p3.poolBy.bow === 3 && p3.shared === 3 && p3.free === 12, { poolBy: p3.poolBy, shared: p3.shared });
  p3.shared = 0;
  await spend(wsA, 'hp');
  await spend(wsA, 'special', 'sword'); await spend(wsA, 'special', 'sword'); await spend(wsA, 'special', 'sword'); await spend(wsA, 'special', 'sword');
  check('7: ...the free points already minted still spend (a character stat; a sword stat after its lane points)', p3.alloc.hp === 1 && p3.atk.sword.special === 4 && p3.poolBy.sword === 0 && p3.free === 10, { hp: p3.alloc.hp, sp: p3.atk.sword.special, free: p3.free });
  A.lastDamageAt = 0; A._lastDealtAt = 0; A._pointsResetAt = 0; if (room._pointsResetAts) room._pointsResetAts.clear();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'points_reset', payload: {} }));
  await settle();
  check('7: ...and the points reset deals by the old rule (sword 4: 9 lane + 9 shared; bow 2: 3 lane; no free)', p3.free === 0 && p3.poolBy.sword === 9 && p3.poolBy.bow === 3 && p3.shared === 9 && p3.alloc.hp === 0, { free: p3.free, poolBy: p3.poolBy, shared: p3.shared });
  const wsN = fakeWs();
  await join(wsN, 'bp_six_n');
  const sync = wsN.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('7: caps.sixPoints is not advertised at the next join', !!sync && !sync.caps.sixPoints, sync && sync.caps.sixPoints);
  await room._liveopsRoutes({ method: 'DELETE', json: async () => ({}) }, new URL('http://x/admin/flags?name=sixpoints'), '/flags', jsonOf);
  room._liveFlags = { onelevel: false, sixpoints: true };
  fresh(A);
  levelUp(A, 'bp_six_a', 'sword');
  check('7: `onelevel: false` is the old 3 + 3 too (six points stand on one level)', p3.free === 0 && p3.poolBy.sword === 3 && p3.shared === 3, { free: p3.free, poolBy: p3.poolBy, shared: p3.shared });
  room._liveFlags = { sixpoints: true };
  fresh(A);
  levelUp(A, 'bp_six_a', 'sword');
  check('7: switched back: six free points again', p3.free === 6 && p3.freeBy.sword === 6 && p3.shared === 0, { free: p3.free });
  /* the owner's Test panel deals the same way (/dev/combat deal: true) */
  const dv = room._devCombatLevel('bp_six_a', { skill: 'sword', level: 10, deal: true });
  check('7: the Test panel\'s deal is the six-points deal (54 free, no shared), and says so', !!dv && dv.ok && dv.free === 54 && p3.freeBy.sword === 54 && p3.shared === 0, dv);
  room._liveFlags = { sixpoints: false };
  const dv0 = room._devCombatLevel('bp_six_a', { skill: 'sword', level: 10, deal: true });
  check('7: ...and the old one with the switch thrown', !!dv0 && dv0.free === 0 && p3.shared === 27 && p3.poolBy.sword === 27, dv0);
  room._liveFlags = {};
}

console.log('\n' + passes + ' passed, ' + failures + ' failed');
if (failures) { console.log('six-points: FAILED'); process.exit(1); }
console.log('all six-points checks passed');
