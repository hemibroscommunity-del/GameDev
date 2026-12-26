/* ═══ v2.3.6991: THE FOLD-BACK -- `sixpoints: false` GIVES TODAY'S TWO POTS EXACTLY (card PTS, part 11) ═══
 *
 * prog3.js prog3SixFold, run at the join while six points are off: each
 * weapon's free points back to today's two pots, half to its lane, the rest
 * shared (an odd point to the shared).  Played through the real join of a
 * stored record (so v23's re-deal and the sanitizer run first), with:
 *   1. the switch off: Sword 24 / Bow 24 / Staff 9 comes back as today's deal
 *      exactly (Sword 69 lane, Body 69 shared, Bow 69, Staff 24, no free),
 *      placed points untouched, the total kept, and it is saved that way;
 *   2. a second join: nothing more moves (idempotent);
 *   3. a pot spent part-way, an odd remainder: the odd point to the shared;
 *   4. the switch on: nothing folds (the free pot stays: six points);
 *   5. `sixfold: false` beside `sixpoints: false`: nothing folds;
 *   6. a pot at its bound: that weapon is left free, never cut;
 *   7. the page's counts after the fold are today's two pots (src/data/prog3.js).
 * Plants (each RED here, written in docs/plan/census/PTS-mends.md): the
 * switch's check dropped; the odd point to the lane; the bound check dropped. */
import { GameRoom } from '../src/index.js';
import { prog3SixFold, PROG3 } from '../src/prog3.js';
import * as P3 from '../../src/data/prog3.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}
function makeState() {
  const store = new Map();
  return { _store: store, storage: {
    get: async (k) => store.get(k), put: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
    list: async (o) => { const m = new Map(); for (const [k, v] of store) if (!o?.prefix || k.startsWith(o.prefix)) m.set(k, v); return m; },
    delete: async (k) => { store.delete(k); } }, getWebSockets: () => [], acceptWebSocket: () => {} };
}
const env = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
const fakeWs = () => ({ sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} });
const settle = () => new Promise((r) => setTimeout(r, 15));
const sess = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function joinOnce(state, id, flags) {
  const room = new GameRoom(state, env);
  room._liveFlags = flags || {};
  const ws = fakeWs();
  room.sessions.set(ws, sess());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'Fold', phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5], data: { x: 0, y: 0, z: 'town' } }));
  await settle();
  return { room, ws, ps: room.playerState[id] };
}
/* Sunburn's shape: the levels, 69 Body points placed, the lanes empty, an old (v22) record */
const sunburn = () => ({ sk: { sword: { level: 24, xp: 1935 }, bow: { level: 24, xp: 0 }, staff: { level: 9, xp: 0 } },
  alloc: { hp: 21, def: 16, mana: 5, stam: 2, dodge: 14, move: 6, eres: 5 }, atk: { sword: {}, bow: {}, staff: {} },
  pool: 0, poolBy: { sword: 0, bow: 0, staff: 0 }, shared: 0, ppl: 3, spl: 3, olr: 1, ms: 0 });
async function seeded(id, p3, v) {
  const state = makeState();
  await joinOnce(state, id);
  const rec = state._store.get('rpg:' + id);
  rec.prog3 = p3; if (v) rec._v = v;
  state._store.set('rpg:' + id, rec);
  return state;
}
const pots = (p3) => ({ pool: p3.pool, poolBy: { ...p3.poolBy }, shared: p3.shared, free: p3.free || 0, freeBy: { ...(p3.freeBy || {}) } });
const total = (p3) => (p3.pool || 0) + (p3.shared || 0) + (p3.free || 0);
const placed = (p3) => Object.values(p3.alloc || {}).reduce((a, b) => a + (b || 0), 0)
  + PROG3.SKILLS.reduce((t, c) => t + Object.values((p3.atk && p3.atk[c]) || {}).reduce((a, b) => a + (b || 0), 0), 0);

// ── 1. the switch off: today's deal exactly ──
{
  const state = await seeded('bp_fold_a', sunburn(), 22);
  const { room, ps } = await joinOnce(state, 'bp_fold_a', { sixpoints: false });
  const p3 = ps.prog3;
  check('1 the guard: v23 re-dealt this record at the join (its stamp)', p3.sxr >= 1, p3.sxr);
  check('1 `sixpoints: false`: Sword 24 / Bow 24 / Staff 9 is today\'s deal exactly (Sword 69, Bow 69, Staff 24 lane; Body 69 shared; no free)',
    p3.poolBy.sword === 69 && p3.poolBy.bow === 69 && p3.poolBy.staff === 24 && p3.pool === 162 && p3.shared === 69 && (p3.free || 0) === 0
      && PROG3.SKILLS.every((c) => (p3.freeBy[c] || 0) === 0), pots(p3));
  check('1 ...the total kept (231 = 162 + 69), nothing placed (v23 gave every point back)', total(p3) === 231 && placed(p3) === 0, { total: total(p3), placed: placed(p3) });
  await room._saveRpg('bp_fold_a', ps); await settle();
  const saved = state._store.get('rpg:bp_fold_a').prog3;
  check('1 ...and saved that way', saved.shared === 69 && saved.poolBy.sword === 69 && (saved.free || 0) === 0, pots(saved));
  // ── 2. idempotent ──
  const again = await joinOnce(state, 'bp_fold_a', { sixpoints: false });
  check('2 a second join moves nothing', JSON.stringify(pots(again.ps.prog3)) === JSON.stringify(pots(saved)), pots(again.ps.prog3));
  // ── 7. the page reads today's two pots ──
  P3.setProg3SharedEnabled(true); P3.setSixPointsEnabled(false);
  const R = { prog3: again.ps.prog3, activeSlot: 'melee' };
  check('7 the page after the fold: Sword 69, Bow 69, Staff 24, Body 69 (two pots, no free)',
    P3.prog3PoolFor(R, 'sword') === 69 && P3.prog3PoolFor(R, 'bow') === 69 && P3.prog3PoolFor(R, 'staff') === 24 && P3.prog3PoolShared(R) === 69 && P3.prog3Free(R) === 0,
    { sword: P3.prog3PoolFor(R, 'sword'), body: P3.prog3PoolShared(R) });
  P3.setProg3SharedEnabled(false);
}

// ── 3. a pot spent part-way, an odd remainder ──
{
  const p3 = { ...sunburn(), sxr: 1, alloc: { hp: 5 }, atk: { sword: { dmg: 128 }, bow: {}, staff: {} },
    pool: 93, poolBy: { sword: 0, bow: 69, staff: 24 }, shared: 0, free: 5, freeBy: { sword: 5, bow: 0, staff: 0 } };
  const state = await seeded('bp_fold_b', p3);
  const { ps } = await joinOnce(state, 'bp_fold_b', { sixpoints: false });
  const q = ps.prog3;
  check('3 five free left: 2 to the Sword lane, 3 shared (the odd one to the wider pot); placed points untouched',
    q.poolBy.sword === 2 && q.pool === 95 && q.shared === 3 && (q.free || 0) === 0 && q.atk.sword.dmg === 128 && q.alloc.hp === 5, pots(q));
}

// ── 4. the switch on: nothing folds ──
{
  const state = await seeded('bp_fold_c', sunburn(), 22);
  const { ps } = await joinOnce(state, 'bp_fold_c', { sixpoints: true });
  const q = ps.prog3;
  check('4 six points on: the pot stays (Sword 138 free, no shared)', q.free === 138 && q.freeBy.sword === 138 && q.shared === 0 && q.poolBy.sword === 0, pots(q));
}

// ── 5. its own kill switch ──
{
  const state = await seeded('bp_fold_d', sunburn(), 22);
  const { ps } = await joinOnce(state, 'bp_fold_d', { sixpoints: false, sixfold: false });
  check('5 `sixfold: false` beside `sixpoints: false`: nothing folds (the page shows the pot, v2.3.6982)', ps.prog3.free === 138 && ps.prog3.shared === 0, pots(ps.prog3));
}

// ── 6. a pot at its bound: left free, never cut ──
{
  const p3 = { sk: { sword: { level: 2 } }, pool: 0, poolBy: { sword: 0, bow: 0, staff: 0 }, shared: 998, free: 10, freeBy: { sword: 6, bow: 4, staff: 0 } };
  const moved = prog3SixFold(p3);
  check('6 a fold that would pass the shared pot\'s 999 is left in the free pot (nothing cut)',
    moved === 0 && p3.free === 10 && p3.freeBy.sword === 6 && p3.freeBy.bow === 4 && p3.shared === 998 && p3.pool === 0, pots(p3));
  const p4 = { pool: 3, poolBy: { sword: 3, bow: 0, staff: 0 }, shared: 3, free: 6, freeBy: { sword: 6, bow: 0, staff: 0 } };
  check('6 ...and an ordinary one moves the six (3 lane, 3 shared), the total kept', prog3SixFold(p4) === 6 && p4.pool === 6 && p4.poolBy.sword === 6 && p4.shared === 6 && p4.free === 0 && total(p4) === 12, pots(p4));
  const p5 = { pool: 0, poolBy: { sword: 0, bow: 0, staff: 0 }, shared: 0, free: 4, freeBy: { sword: 50, bow: 0, staff: 0 } };
  check('6 ...a forged part above the whole folds only the whole', prog3SixFold(p5) === 4 && p5.free === 0 && p5.pool + p5.shared === 4, pots(p5));
}

console.log(`six-fold: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
