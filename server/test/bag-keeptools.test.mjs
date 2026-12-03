/* ═══ v2.3.7008: A KEPT TOOL STAYS WITH ITS OWNER (card FRM; bank.js _keptTool) ═══
 *
 * The owner's standing "continue recommended" (22:20 UTC 2026-12-03), on the
 * LOOK "refuse": the shovel, axe, rod and pickaxe -- the keys the vault keeps
 * out (bank.js _bankKept) -- no longer leave their owner by any door that
 * hands them to someone else.  Sitting 81's find: drop the shovel, buy
 * another (the sale's `have` reads the bag), pick the first back up: two.
 *
 *   1. the ground (itemdrop.js): a tool is refused `kept`, the bag
 *      unchanged; a log still drops;
 *   2. the trade window (trade2.js): a stage holding a tool is refused whole
 *      (`kept`, the offer on the table unchanged); a stage made while the
 *      switch was off is cancelled at the commit (`kept:<id>`), nothing moved;
 *   3. the old gift (trade.js): an offer holding a tool is not relayed (the
 *      sender gets the lane's refusal), and an accept of one made before the
 *      switch came on is refused;
 *   4. an auction listing (store.js): refused, nothing escrowed; a stack of
 *      gel still lists;
 *   5. a character who ALREADY holds two of a tool keeps both: a join, a
 *      save, every refused door -- nothing is taken;
 *   6. `keeptools: false`: the tools move as they did (the drop, the stage).
 *
 * BREAK PROOF, each tried by hand 2026-12-03:
 *   a. itemdrop.js's `kept` line removed                    -> FAIL 1a, 1b, 5b
 *   b. trade2.js's stage check removed                      -> FAIL 2a
 *   c. trade2.js's commit check removed                     -> FAIL 2c
 *   d. trade.js's offer check removed                       -> FAIL 3a
 *   e. store.js's listing check removed                     -> FAIL 4a, 5b
 *   f. _keepToolsOn() always true (no switch)               -> FAIL 2b, 3b, 6a, 6b
 *   g. _keptTool reading only the shovel                    -> FAIL 1b
 *   h. trade.js's accept check removed                      -> FAIL 3b
 */
import { GameRoom } from '../src/index.js';
import { FARM } from '../src/farm.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}

function mockState() {
  const store = new Map();
  return {
    _store: store,
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => {
        if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) store.set(kk, vv); return; }
        store.set(k, v);
      },
      list: async (opts) => {
        const out = new Map();
        for (const [k, v] of store) if (!opts || !opts.prefix || k.startsWith(opts.prefix)) out.set(k, v);
        return out;
      },
      delete: async (k) => { for (const x of (Array.isArray(k) ? k : [k])) store.delete(x); return true; },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs() { return { sent: [], send(s) { this.sent.push(s); }, close() {} }; }
function baseSession() { return { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now(), moveSig: '' }; }
const settle = () => new Promise((r) => setTimeout(r, 5));

async function makeRoom(flags) {
  const state = mockState();
  if (flags) await state.storage.put('liveflags', flags);
  const room = new GameRoom(state, mockEnv);
  await room._liveFlagsEnsure();
  return { room, state };
}
async function join(room, id) {
  const ws = fakeWs();
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id.slice(3), phrase: 'p-' + id, data: { x: 1000, y: 1000, z: 'town' } }));
  await settle();
  return { ws, id };
}
const msgs = (p, from = 0) => p.ws.sent.slice(from).map((s) => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
const cmd = (room, p, type, payload) => room.webSocketMessage(p.ws, JSON.stringify({ type, payload: payload || {} }));
/* to the Wheel's safe ground, where a drop is allowed (itemdrop.test's spot) */
function toWheel(room, p, dx = 0) {
  const T = room._wheelT();
  const ps = room.playerState[p.id];
  ps.x = T.WHEEL_CENTRE[0] + dx; ps.y = T.WHEEL_CENTRE[1] + 288; ps.z = WHEEL_ZONE;
}
async function drop(room, p, key, qty = 1) {
  const from = p.ws.sent.length;
  room.playerState[p.id]._dropAt = 0;
  await room.webSocketMessage(p.ws, JSON.stringify({ type: 'item_drop', key, qty }));
  const a = msgs(p, from).filter((m) => m.type === 'item_drop_result').map((m) => m.payload);
  return a[a.length - 1] || null;
}

const SHOVEL = FARM.SHOVEL;

/* ── 1. the ground ── */
{
  const { room } = await makeRoom();
  const A = await join(room, 'bp_kt_drop');
  toWheel(room, A);
  const AXE = [...room._GATHER_TOOL_KEYS()].find((k) => /axe/.test(k) && !/pick/.test(k)) || [...room._GATHER_TOOL_KEYS()][0];
  const ps = room.playerState[A.id];
  ps.inventory = Object.assign({}, ps.inventory, { [SHOVEL]: 1, [AXE]: 1, wood_pine: 3 });
  const a = await drop(room, A, SHOVEL);
  check('1a the shovel: refused `kept`, still in the bag', !!a && a.ok === false && a.reason === 'kept' && ps.inventory[SHOVEL] === 1, { a, n: ps.inventory[SHOVEL] });
  const b = await drop(room, A, AXE);
  check('1b a gathering tool (' + AXE + '): refused the same', !!b && b.ok === false && b.reason === 'kept' && ps.inventory[AXE] === 1, { b, n: ps.inventory[AXE] });
  const c = await drop(room, A, 'wood_pine', 2);
  check('1c a log still drops (3 -> 1)', !!c && c.ok === true && ps.inventory.wood_pine === 1, { c, n: ps.inventory.wood_pine });
}

/* ── 2. the trade window ── */
{
  const { room } = await makeRoom();
  const A = await join(room, 'bp_kt_ta'), B = await join(room, 'bp_kt_tb');
  for (const p of [A, B]) { room.playerState[p.id].coins = 100; }
  room.playerState[A.id].inventory = { [SHOVEL]: 1, fish_minnow: 4 };
  room.playerState[B.id].inventory = {};
  await cmd(room, A, 'trade2_open', { target: B.id });
  await cmd(room, B, 'trade2_open', { target: A.id });
  const s0 = [...room._trades2.values()][0];
  check('2 (guard) the window is open', !!s0 && s0.offers !== undefined);
  await cmd(room, A, 'trade2_set', { offer: { fish_minnow: 2 } });
  const from = A.ws.sent.length;
  await cmd(room, A, 'trade2_set', { offer: { fish_minnow: 2, [SHOVEL]: 1 } });
  const last = msgs(A, from).filter((m) => m.type === 'trade2_state').pop();
  const st = last && last.payload;
  check('2a a stage with the shovel: refused `kept`, the offer on the table unchanged (2 minnows, no shovel)',
    !!st && st.reason === 'kept' && s0.offers[A.id] && s0.offers[A.id].fish_minnow === 2 && !s0.offers[A.id][SHOVEL], { reason: st && st.reason, offer: s0.offers[A.id] });
  /* the switch off: the stage goes through; on again before the commit */
  room._liveFlags = Object.assign({}, room._liveFlags, { keeptools: false });
  await cmd(room, A, 'trade2_set', { offer: { [SHOVEL]: 1 } });
  check('2b with the switch off the stage takes it', !!s0.offers[A.id] && s0.offers[A.id][SHOVEL] === 1, s0.offers[A.id]);
  room._liveFlags = Object.assign({}, room._liveFlags, { keeptools: true });
  await cmd(room, A, 'trade2_ready', { ready: true });
  await cmd(room, B, 'trade2_ready', { ready: true });
  for (const s2 of room._trades2.values()) s2.changedAt = Date.now() - 999999;
  await cmd(room, A, 'trade2_confirm');
  await cmd(room, B, 'trade2_confirm');
  await settle();
  check('2c ...on again at the commit: cancelled, nothing moved (A keeps the shovel, B has none)',
    room.playerState[A.id].inventory[SHOVEL] === 1 && !(room.playerState[B.id].inventory || {})[SHOVEL] && !room._trades2.has(s0.id),
    { a: room.playerState[A.id].inventory, b: room.playerState[B.id].inventory });
}

/* ── 3. the old gift ── */
{
  const { room } = await makeRoom({ giftclosed: false });
  const A = await join(room, 'bp_kt_ga'), B = await join(room, 'bp_kt_gb');
  room.playerState[A.id].inventory = { [SHOVEL]: 1, fish_minnow: 3 };
  room.playerState[B.id].inventory = {};
  room.eventBuffer.length = 0;
  const o = await room._interceptTrade(A.id, { type: 'trade_offer', payload: { target: B.id, fromName: 'A', offer: { [SHOVEL]: 1 } } });
  const rej = room.eventBuffer.find((e) => e && e.type === 'trade_reject' && e.payload && e.payload.target === A.id);
  check('3a an offer with the shovel is not relayed, and the sender is refused', o === null && !!rej && !(room._pendingTradeOffers && room._pendingTradeOffers.has(A.id + '>' + B.id)));
  /* one made while the switch was off, accepted once it is on */
  room._liveFlags = Object.assign({}, room._liveFlags, { keeptools: false });
  const o2 = await room._interceptTrade(A.id, { type: 'trade_offer', payload: { target: B.id, fromName: 'A', offer: { [SHOVEL]: 1 } } });
  room._liveFlags = Object.assign({}, room._liveFlags, { keeptools: true });
  const acc = await room._interceptTrade(B.id, { type: 'trade_accept', payload: { target: A.id } });
  await settle();
  check('3b ...an offer made with the switch off is refused at the accept: nothing moved', !!o2 && acc === null
    && room.playerState[A.id].inventory[SHOVEL] === 1 && !(room.playerState[B.id].inventory || {})[SHOVEL], { o2: !!o2, acc });
}

/* ── 4. an auction listing ── */
{
  const { room } = await makeRoom();
  const S = await join(room, 'bp_kt_seller');
  room.playerState[S.id].inventory = { [SHOVEL]: 1, slime_gel: 4 };
  await room._stEnsureIndex();
  const r = await room._stCreateListing({ playerId: S.id, kind: 'item', invKey: SHOVEL, qty: 1, price: 50 });
  check('4a the shovel: refused ("Your tools stay with you"), still in the bag, no listing',
    !!r && r.ok === false && /tools stay with you/.test(r.error || '') && room.playerState[S.id].inventory[SHOVEL] === 1
    && ![...room._stIndex.values()].some((x) => x.invKey === SHOVEL), r);
  const g = await room._stCreateListing({ playerId: S.id, kind: 'item', invKey: 'slime_gel', qty: 2, price: 10 });
  check('4b a stack of gel still lists (4 -> 2)', !!g && g.ok === true && room.playerState[S.id].inventory.slime_gel === 2, g);
}

/* ── 5. two already held: nothing is taken ── */
{
  const { room, state } = await makeRoom();
  const id = 'bp_kt_two';
  /* the record on file first (a join reads no rpg* claim): two shovels, from before this */
  const A0 = await join(room, id);
  const ps0 = room.playerState[id];
  ps0.inventory = Object.assign({}, ps0.inventory, { [SHOVEL]: 2 });
  room._saveRpg(id, ps0);
  await settle();
  const { room: room2 } = await (async () => { const r2 = new GameRoom(state, mockEnv); await r2._liveFlagsEnsure(); return { room: r2 }; })();
  const A = await join(room2, id);
  const ps = room2.playerState[id];
  check('5a a character holding two shovels joins with both', !!ps && ps.inventory[SHOVEL] === 2, ps && ps.inventory);
  toWheel(room2, A);
  const d = await drop(room2, A, SHOVEL);
  await room2._stEnsureIndex();
  const l = await room2._stCreateListing({ playerId: id, kind: 'item', invKey: SHOVEL, qty: 1, price: 50 });
  room2._saveRpg(id, ps);
  await settle();
  const rec = state._store.get('rpg:' + id);
  check('5b ...and keeps both: the drop and the listing refused, saved with two', !!d && d.reason === 'kept' && !!l && l.ok === false
    && ps.inventory[SHOVEL] === 2 && !!rec && (rec.inventory || {})[SHOVEL] === 2, { d, l: l && l.error, live: ps.inventory[SHOVEL], rec: rec && rec.inventory });
  void A0;
}

/* ── 6. keeptools: false -- the tools move as they did ── */
{
  const { room } = await makeRoom({ keeptools: false });
  const A = await join(room, 'bp_kt_off');
  toWheel(room, A);
  const ps = room.playerState[A.id];
  ps.inventory = Object.assign({}, ps.inventory, { [SHOVEL]: 1, slime_gel: 1 });
  const a = await drop(room, A, SHOVEL);
  check('6a the drop: the shovel goes on the ground, as before', !!a && a.ok === true && !ps.inventory[SHOVEL], { a, inv: ps.inventory });
  ps.inventory[SHOVEL] = 1;
  await room._stEnsureIndex();
  const l = await room._stCreateListing({ playerId: A.id, kind: 'item', invKey: SHOVEL, qty: 1, price: 50 });
  check('6b the listing: it lists, as before', !!l && l.ok === true && !ps.inventory[SHOVEL], l);
}

console.log(`\nbag-keeptools: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
