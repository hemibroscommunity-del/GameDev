/* The town's plots -- v2.3.7002 (card FRM PR 2; docs/specs/farm-anywhere.md
 * §1 to §5; server/src/farmspots.js).
 *
 * The owner, 2026-12-02: "I'm thinking of allowing farming anywhere in
 * Brotown just dig up wherever with a shovel and do normal planting
 * process."  The worker's half: the dig mask read, the plots stored in the
 * room's sixteen sector records, the farm's own op code run on the town's
 * cells, every refusal of the spec's §5, one write, the look and the tell.
 *
 *   1. THE MASK, READ BY THE WORKER (the gatekeeper's sitting 79, card FRM's
 *      next job): the worker's own reader agrees with the bake's `digBit` on
 *      every cell of both Wheels, and -- through neither -- every cell it
 *      opens is inside the safe ground and clear of the arrival, the
 *      commons' resource spots and the dungeon mouths, as the plan put them
 *      (a writer and the bake's reader flipped together still fail here).
 *   2. The cap (a count, 1) and the kill switch (`farmspots: false`, and
 *      `farm: false` closes both): un-advertised, `off`, storage untouched.
 *   3. farm_look: one bounded get of sixteen keys once a room's life, never
 *      a list(); the whole town, `mine` only on the asker's own.
 *   4. A dig on grass claims the cell, tilled: ONE row (its sector), no
 *      `rpg:`; the others in sight are told, the far and the elsewhere not.
 *   5. Every refusal, in the spec's order: off, dead, where (the zone, the
 *      safe ground, the reach, a cell the mask closes), newer, shovel,
 *      taken, theirs, full, growing; a forged message (both lists, `fill`
 *      on beds, no cell of the grid) is dropped.
 *   6. The farm's own rules on a town plot: plant (the seed), water, feed
 *      (the compost), harvest (the crop and the XP) -- two rows a plant, a
 *      feed or a harvest, IN ONE BATCH (the sector, then `rpg:`); one a
 *      water.  The plot turns before anything is paid; a resent harvest pays
 *      nothing.  A dig on your own rough plot tills it; fill gives it back.
 *   7. The allowance: SPOTS_FREE plots, then `full`; a fill frees one.
 *   8. A character restart takes the plots back to grass, their sectors put
 *      in the restart's own run; another's plot stays.
 *   9. A new room (a deploy) reads the plots back; what storage holds is
 *      healed (a junk crop rough, a plot with no owner or out of its sector
 *      grass, `__proto__` nothing); a sector from a newer worker is refused
 *      whole and never written.
 *  10. Test mode skips the reach and nothing else.
 *  11. The dev lever `farmripe` ripens the town's plots too.
 *  12. The cap is on its OWN line in join.js and in CAP_GATES (TRAPS §316).
 *  13. THE SHOVEL (v2.3.7003, card FRM PR 3; spec §6): farm_1 grants one on
 *      accept, never two; the Feed & Seed sells one (20 coins, one whatever
 *      `count` asks), refused `have` with one in the bag (no gold); `coins`;
 *      the kill switch stops the sale; a death keeps it (No man's land's
 *      takes it); the cap counts 2; the bank keeps it out (`kept`, in
 *      `noBank`), so a deposit and a second buy or farm_1's grant never
 *      give two (sitting 80's hold).
 *  14. v2.3.7009 (sitting 80's next jobs): a dig on another's ROUGH plot is
 *      `taken`; two digs of one cell on a cold room give it to the first and
 *      tell the second `taken` (it said `nothing`); dying while the first
 *      sector read is out farms nothing; a restart with the switch off reads
 *      and releases nothing; a forged `price` on the shovel takes 20.
 *      BREAK PROOF, each tried by hand 2026-12-04:
 *        the theirs-branch `continue` only for non-digs AND get()'s live
 *          check and set()'s guard removed                    -> FAIL 5, 14.1, 14.3
 *          (the `continue` alone stays green: get() refuses it again)
 *        a slot's get() returning the q it was made with      -> FAIL 14.2, 14.3
 *        `why` read when the slots were made                  -> FAIL 14.3
 *        farm.js's dying check after the await removed        -> FAIL 14.4
 *        _farmHubForReset's switch check removed              -> FAIL 14.5
 *        the shovel's price read from the page                -> FAIL 14.6
 */
import { readFileSync } from 'node:fs';
import { GameRoom } from '../src/index.js';
import { FARM, farmGrowMs } from '../src/farm.js';
import { BANK } from '../src/bank.js';   /* v2.3.7003: the Bank's door, for §13's two-shovel check */
import { digOpen, digCells, spotSector, spotCentre, hubKey, FARM_HUB_SECTORS } from '../src/farmspots.js';
import { wheelTable } from '../src/wheeltables.js';
import { LAST_PLACE } from '../src/lastplace.js';
import * as LONG from '../src/wheelspawns.js';
import * as SHORT from '../src/wheelspawns1.js';
import { digBit } from '../../tools/world/bake-wheel-spawns.mjs';

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 600) : ''); }
}

/* The worker's clock, movable (crops ripen on Date.now()). */
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const later = (ms) => { skew += ms; };

/* Storage as a Durable Object's: every write made in one synchronous run
   commits as ONE batch (inbox.test §8b's shape), and every write is noted
   with its batch, every get and list counted. */
function batchState(seed) {
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const store = new Map(seed ? [...seed].map(([k, v]) => [k, clone(v)]) : []);
  const writes = [];
  let pending = null, batch = 0;
  const reads = { get: 0, keys: 0, list: 0 };
  const commit = () => {
    const w = pending; pending = null; batch++;
    for (const [op, k, v] of w) { if (op === 'put') store.set(k, v); else store.delete(k); }
  };
  const write = (op, k, v) => {
    if (!pending) { pending = []; queueMicrotask(commit); }
    pending.push([op, k, clone(v)]);
    writes.push({ k, b: batch, op });
  };
  const view = (k) => {
    if (pending) for (let i = pending.length - 1; i >= 0; i--) if (pending[i][1] === k) return pending[i][0] === 'put' ? clone(pending[i][2]) : undefined;
    return clone(store.get(k));
  };
  return {
    store, writes, reads,
    storage: {
      get: async (k) => {
        reads.get++;
        if (Array.isArray(k)) { reads.keys += k.length; const r = new Map(); for (const x of k) { const v = view(x); if (v !== undefined) r.set(x, v); } return r; }
        reads.keys++;
        return view(k);
      },
      put: async (k, v) => {
        if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) write('put', kk, vv); return; }
        write('put', k, v);
      },
      delete: async (k) => { for (const x of (Array.isArray(k) ? k : [k])) write('del', x); return true; },
      list: async (opts) => { reads.list++; const out = new Map(); for (const [k, v] of store) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, clone(v)); return out; },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => new Response('{}') }) } };
function fakeWs() { return { sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} }; }
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
const settle = () => new Promise((r) => setTimeout(r, 10));

/* A character put on file first (a join reads no `rpg*` claim: CLAUDE.md),
   with the shovel and what to plant, then joined. */
function seed(st, id, inventory) {
  st.store.set('rpg:' + id, { _v: 22, coins: 100, level: 5, inventory: Object.assign({ seed_carrot: 6, compost: 3 }, inventory || {}) });
}
async function join(room, id) {
  const ws = fakeWs();
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
  await settle();
  return ws;
}

/* ── the grid of the Wheel the room plays (never a written coordinate) ── */
const st = batchState();
const room = new GameRoom(st, mockEnv);
room._liveFlags = {};
const T = wheelTable(room._wheelLongNow());
const D = T.WHEEL_DIG;
const C0 = T.WHEEL_CENTRE;
const open = [];
for (let c = 0; c < digCells(D); c++) if (digOpen(D, c)) open.push(c);
/* a cell the mask closes, its centre well inside the safe ground */
let shut = -1;
for (let c = 0; c < digCells(D) && shut < 0; c++) {
  const [x, y] = spotCentre(T, c);
  if (!digOpen(D, c) && Math.hypot(x - C0[0], y - C0[1]) < T.WHEEL_SAFE_R - 400) shut = c;
}

/* stand a player on a cell's centre, in the world */
const ps = (id) => room.playerState[id];
function stand(id, c, dx = 0, dy = 0) {
  const [x, y] = spotCentre(T, c);
  Object.assign(ps(id), { z: 'wheel', x: x + dx, y: y + dy });
}
const resetRate = () => { room._farmRate = new Map(); };
/* every list() a farm message made (none may: handoff rule 9) */
let farmLists = 0;
async function say(ws, type, payload) {
  ws.sent.length = 0;
  const l0 = st.reads.list;
  await room.webSocketMessage(ws, JSON.stringify({ type, payload }));
  await settle();
  farmLists += st.reads.list - l0;
  return ws.sent;
}
async function act(ws, op, spots, crop) {
  const sent = await say(ws, 'farm_act', crop ? { op, spots, crop } : { op, spots });
  const all = sent.filter((m) => m.type === 'farm_state');
  return all.length ? all[all.length - 1].payload : null;
}
async function look(ws) {
  const sent = await say(ws, 'farm_look', {});
  const all = sent.filter((m) => m.type === 'farm_spots');
  return all.length ? all[all.length - 1].payload : null;
}
const sectorRec = (c) => st.store.get(hubKey(T.WHEEL_LONG, spotSector(D, c)));
const writesSince = (n) => st.writes.slice(n);

// ── 1. the mask, read by the worker (and pinned without the bake's reader) ──
for (const W of [LONG, SHORT]) {
  const d = W.WHEEL_DIG, n = digCells(d);
  let agree = 0, ones = 0;
  const bad = [];
  for (let c = 0; c < n; c++) {
    const w = digOpen(d, c);
    if (w === digBit(d, c)) agree++;
    if (!w) continue;
    ones++;
    /* from the plan, through neither reader: the rectangle inside the safe
       edge less 64 (rule 1), its centre 192 px clear of the arrival, every
       resource spot of the commons and every dungeon mouth and way back
       (rule 4) */
    const i = c % d.cols, j = (c / d.cols) | 0;
    const x0 = W.WHEEL_CENTRE[0] + d.origin[0] + i * d.cellW, y0 = W.WHEEL_CENTRE[1] + d.origin[1] + j * d.cellH;
    const cx = x0 + d.cellW / 2, cy = y0 + d.cellH / 2;
    const R = W.WHEEL_SAFE_R - 64;
    for (const [px, py] of [[x0, y0], [x0 + d.cellW, y0], [x0, y0 + d.cellH], [x0 + d.cellW, y0 + d.cellH]]) {
      if (Math.hypot(px - W.WHEEL_CENTRE[0], py - W.WHEEL_CENTRE[1]) > R) { bad.push([c, 'edge']); break; }
    }
    const spots = [[W.WHEEL_CENTRE[0], W.WHEEL_CENTRE[1] + LAST_PLACE.ARRIVAL_DY]];
    for (const nd of (W.WHEEL_NODES.commons || [])) spots.push([nd[1], nd[2]]);
    for (const k of Object.keys(W.WHEEL_DOORS)) { spots.push(W.WHEEL_DOORS[k].at); spots.push(W.WHEEL_DOORS[k].back); }
    for (const [sx, sy] of spots) if (Math.hypot(sx - cx, sy - cy) < 192) { bad.push([c, 'spot', sx, sy]); break; }
  }
  check(`1. the ${W.WHEEL_LONG}x Wheel: the worker's own reader agrees with the bake's on every cell (${agree} of ${n})`, agree === n, { agree, n });
  check(`1. ...and opens as many cells as the table says (${ones} = ${d.count})`, ones === d.count && ones > 0, { ones, count: d.count });
  check(`1. ...every one inside the safe edge and 192 px clear of the arrival, the commons' resource spots and the dungeon mouths (from the plan, through neither reader)`, bad.length === 0, bad.slice(0, 6));
  const arr = [W.WHEEL_CENTRE[0], W.WHEEL_CENTRE[1] + LAST_PLACE.ARRIVAL_DY];
  const ai = Math.floor((arr[0] - W.WHEEL_CENTRE[0] - d.origin[0]) / d.cellW), aj = Math.floor((arr[1] - W.WHEEL_CENTRE[1] - d.origin[1]) / d.cellH);
  check(`1. ...and the cell under the arrival point is closed`, digOpen(d, aj * d.cols + ai) === 0);
}
check('1. (the suite found open cells and a closed one inside the safe ground to stand on)', open.length >= 10 && shut >= 0, { open: open.length, shut });
check('1. a cell outside the grid is never open, nor a junk one', digOpen(D, -1) === 0 && digOpen(D, digCells(D)) === 0 && digOpen(D, 1.5) === 0 && digOpen(D, '3') === 0);

/* the players: A and B hold a shovel, N none, F stands far off */
const A = 'bp_fs_a', B = 'bp_fs_b', N = 'bp_fs_n', F = 'bp_fs_f';
seed(st, A, { farming_shovel: 1 });
seed(st, B, { farming_shovel: 1 });
seed(st, N);
seed(st, F, { farming_shovel: 1 });
const wsA = await join(room, A), wsB = await join(room, B), wsN = await join(room, N), wsF = await join(room, F);

/* cells for A: seven open ones; B's own; one more for the allowance */
const [a1, a2, a3, a4, a5, a6, a7, b1] = open;

// ── 2. the cap and the kill switch ──
{
  const sync = wsA.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('2. caps.farmspots is advertised as a count: 2, the town\'s plots and the shovel\'s sale (v2.3.7003)', !!sync && sync.caps.farmspots === 2, sync && sync.caps.farmspots);
  check('2. the shovel was put on file and joined with the character', ps(A).inventory.farming_shovel === 1 && ps(N).inventory.farming_shovel === undefined);
  room._liveFlags = { farmspots: false };
  check('2. farmspots: false un-advertises the cap', room._farmSpotsCap() === undefined);
  stand(A, a1);
  const w0 = st.writes.length, k0 = st.reads.keys;
  const v = await act(wsA, 'dig', [a1]);
  const l = await look(wsA);
  check('2. ...and a town act is answered off, a look too, nothing read or written', !!v && v.err === 'off' && !!l && l.err === 'off'
    && st.writes.length === w0 && st.reads.keys === k0, { v, l });
  room._liveFlags = { farm: false };
  check('2. farm: false closes the town\'s plots too', room._farmSpotsCap() === undefined);
  room._liveFlags = {};
  check('2. ...and with neither thrown it is back', room._farmSpotsCap() === 2);
  resetRate();
}

// ── 3. the look ──
{
  const k0 = st.reads.keys, g0 = st.reads.get;
  const l = await look(wsA);
  check('3. a look before any plot: the whole town, empty, with the worker\'s clock and the Wheel\'s size', !!l && l.all === 1 && Array.isArray(l.spots) && l.spots.length === 0
    && l.long === T.WHEEL_LONG && Math.abs(l.now - Date.now()) < 1000, l);
  check(`3. ...read in ONE get of the sixteen sectors (${st.reads.keys - k0} keys, ${st.reads.get - g0} get)`, st.reads.keys - k0 === FARM_HUB_SECTORS && st.reads.get - g0 === 1);
  const k1 = st.reads.keys;
  await look(wsB);
  check('3. ...and once a room\'s life: a second look reads nothing', st.reads.keys === k1);
  check('3. a look lists no storage', farmLists === 0, farmLists);
}

// ── 4. a dig on grass ──
{
  stand(A, a1);
  stand(B, b1);
  /* F in the world but far from the town; N in the town's old zone */
  Object.assign(ps(F), { z: 'wheel', x: C0[0] + T.WHEEL_SAFE_R + FARM.SPOT_SEE + 500, y: C0[1] });
  Object.assign(ps(N), { z: 'town', x: 100, y: 100 });
  wsB.sent.length = 0; wsF.sent.length = 0; wsN.sent.length = 0;
  const w0 = st.writes.length;
  const v = await act(wsA, 'dig', [a1]);
  const w = writesSince(w0);
  check('4. a dig on open grass claims the cell, tilled, and answers your plots', !!v && v.did && v.did.n === 1 && !v.err
    && v.spots.length === 1 && v.spots[0][0] === a1 && v.spots[0][1] === 'tilled' && v.spots[0][7] === 1, v);
  check('4. ...ONE row written: its sector, no rpg:', w.length === 1 && w[0].k === hubKey(T.WHEEL_LONG, spotSector(D, a1)), w);
  const rec = sectorRec(a1);
  check('4. ...stored as { v, plots: { "<c>": { p, s } } }', !!rec && rec.v === 1 && rec.plots[String(a1)] && rec.plots[String(a1)].p === A && rec.plots[String(a1)].s === 'tilled', rec);
  const toB = wsB.sent.find((m) => m.type === 'farm_spots');
  check('4. another player in sight is told the change (no `all`, `mine` 0)', !!toB && !toB.payload.all && toB.payload.spots.length === 1
    && toB.payload.spots[0][0] === a1 && toB.payload.spots[0][1] === 'tilled' && toB.payload.spots[0][7] === 0, toB);
  check('4. ...one far off in the world, and one elsewhere, are not', !wsF.sent.some((m) => m.type === 'farm_spots') && !wsN.sent.some((m) => m.type === 'farm_spots'));
  check('4. ...nor the digger (its answer is farm_state)', !wsA.sent.some((m) => m.type === 'farm_spots'));
  const l = await look(wsB);
  check('4. B\'s look sees A\'s plot, not as B\'s', !!l && l.spots.length === 1 && l.spots[0][0] === a1 && l.spots[0][7] === 0, l);
  const lA = await look(wsA);
  check('4. A\'s look sees it as A\'s', !!lA && lA.spots[0][7] === 1, lA);
  resetRate();
}

// ── 5. the refusals ──
{
  const quiet = (n0) => st.writes.length === n0;
  /* dead: the dying seconds farm nothing */
  stand(A, a2);
  ps(A).dead = true;
  let n0 = st.writes.length;
  let v = await act(wsA, 'dig', [a2]);
  check('5. dead: answered dead, nothing written', !!v && v.err === 'dead' && quiet(n0), v);
  ps(A).dead = false;
  /* where: not in the world */
  ps(A).z = 'town';
  n0 = st.writes.length;
  v = await act(wsA, 'dig', [a2]);
  check('5. where: not in the world', !!v && v.err === 'where' && quiet(n0), v);
  /* where: in the world, off the safe ground */
  Object.assign(ps(A), { z: 'wheel', x: C0[0] + T.WHEEL_SAFE_R + 300, y: C0[1] });
  v = await act(wsA, 'dig', [a2]);
  check('5. where: off the safe ground', !!v && v.err === 'where' && quiet(n0), v);
  /* reach: 300 px from the cell's centre */
  stand(A, a2, 300, 0);
  v = await act(wsA, 'dig', [a2]);
  check(`5. reach: a cell whose centre is past ${FARM.SPOT_REACH} px of the worker's own x, y is refused (where)`, !!v && v.err === 'where' && quiet(n0), v);
  stand(A, a2, 150, 0);
  v = await act(wsA, 'dig', [a2]);
  check('5. ...and one within it is dug', !!v && v.did && v.did.n === 1 && !v.err, v);
  /* the mask: a closed cell */
  stand(A, shut);
  n0 = st.writes.length;
  v = await act(wsA, 'dig', [shut]);
  check('5. a dig on a cell the mask closes is refused (where), nothing written', !!v && v.err === 'where' && v.did.n === 0 && quiet(n0), v);
  /* no shovel */
  stand(N, a3);
  v = await act(wsN, 'dig', [a3]);
  check('5. shovel: a town dig with no shovel', !!v && v.err === 'shovel' && quiet(n0), v);
  /* taken / theirs: B at A's plot */
  stand(B, a1);
  v = await act(wsB, 'dig', [a1]);
  check('5. taken: a dig on another\'s plot, nothing written', !!v && v.err === 'taken' && v.did.n === 0 && quiet(n0), v);
  ps(B).inventory.seed_carrot = 6;
  v = await act(wsB, 'plant', [a1], 'carrot');
  check('5. theirs: a plant on another\'s plot, no seed taken', !!v && v.err === 'theirs' && v.did.n === 0 && ps(B).inventory.seed_carrot === 6 && quiet(n0), v);
  v = await act(wsB, 'fill', [a1]);
  check('5. theirs: a fill of another\'s plot, which stays', !!v && v.err === 'theirs' && room._farmHub.cells.get(a1).p === A && quiet(n0), v);
  resetRate();
  /* forged: both lists, fill on beds, no cell of the grid, a string */
  const dropped = async (payload) => (await say(wsA, 'farm_act', payload)).filter((m) => m.type === 'farm_state').length === 0;
  stand(A, a1);
  check('5. a message naming both beds and spots is dropped', await dropped({ op: 'dig', beds: [0], spots: [a1] }) && quiet(n0));
  check('5. fill on the farm\'s beds is dropped', await dropped({ op: 'fill', beds: [0] }) && quiet(n0));
  v = await act(wsA, 'dig', [digCells(D), 1.5, String(a1), -1]);
  check('5. no cell of the grid (out of range, a fraction, a string, -1) is answered nothing, nothing written', !!v && v.err === 'nothing' && quiet(n0), v);
  check('5. spots not a list is dropped', await dropped({ op: 'dig', spots: a1 }) && quiet(n0));
  resetRate();
}

// ── 6. the farm's own rules on a town plot ──
{
  stand(A, a1);
  const sameBatch = (w, keys) => w.length === keys.length && keys.every((k, i) => w[i].k === k) && w.every((x) => x.b === w[0].b);
  const SK = hubKey(T.WHEEL_LONG, spotSector(D, a1));
  const seeds0 = ps(A).inventory.seed_carrot;
  let w0 = st.writes.length;
  let v = await act(wsA, 'plant', [a1], 'carrot');
  let w = writesSince(w0);
  check('6. plant: one seed, the plot planted on the worker\'s clock', !!v && v.did.n === 1 && ps(A).inventory.seed_carrot === seeds0 - 1
    && v.spots[0][1] === 'planted' && v.spots[0][2] === 'carrot' && v.spots[0][4] - v.spots[0][3] === farmGrowMs(FARM.CROPS.carrot, false), v);
  check('6. ...two rows, the sector then rpg:, in ONE batch (one synchronous run)', sameBatch(w, [SK, 'rpg:' + A]), w);
  check('6. ...and a player_state, the bag having changed', wsA.sent.some((m) => m.type === 'player_state'));
  w0 = st.writes.length;
  v = await act(wsA, 'water', [a1]);
  w = writesSince(w0);
  check('6. water: 25% sooner, once; ONE row', !!v && v.did.n === 1 && v.spots[0][5] === 1
    && v.spots[0][4] - v.spots[0][3] === farmGrowMs(FARM.CROPS.carrot, true) && sameBatch(w, [SK]), { v, w });
  check('6. ...watered again does nothing', (await act(wsA, 'water', [a1])).err === 'nothing');
  const comp0 = ps(A).inventory.compost;
  w0 = st.writes.length;
  v = await act(wsA, 'feed', [a1]);
  w = writesSince(w0);
  check('6. feed: one bag of compost; two rows in one batch', !!v && v.did.n === 1 && v.spots[0][6] === 1 && ps(A).inventory.compost === comp0 - 1 && sameBatch(w, [SK, 'rpg:' + A]), { v, w });
  v = await act(wsA, 'fill', [a1]);
  check('6. growing: a planted plot is not filled', !!v && v.err === 'growing' && v.did.n === 0 && room._farmHub.cells.get(a1).s === 'planted', v);
  v = await act(wsA, 'harvest', [a1]);
  check('6. harvest before it is ripe does nothing', !!v && v.err === 'nothing' && room._farmHub.cells.get(a1).s === 'planted', v);
  resetRate();
  later(farmGrowMs(FARM.CROPS.carrot, true) + 1000);
  /* THE PLOT TURNS BEFORE ANYTHING IS PAID: the bag's write of the crop
     looks at the plot as it is paid */
  const crop0 = Math.floor(ps(A).inventory.crop_carrot || 0);
  const xp0 = (ps(A).lifeSkills && ps(A).lifeSkills.farming && ps(A).lifeSkills.farming.xp) || 0;
  const plain = ps(A).inventory;
  let atPay = null;
  ps(A).inventory = new Proxy(plain, {
    set(o, k, val) { if (k === 'crop_carrot' && atPay === null) { const q = room._farmHub.cells.get(a1); atPay = q ? q.s : 'grass'; } o[k] = val; return true; },
  });
  w0 = st.writes.length;
  v = await act(wsA, 'harvest', [a1]);
  w = writesSince(w0);
  ps(A).inventory = plain;
  const got = Math.floor(ps(A).inventory.crop_carrot || 0) - crop0;
  check('6. harvest: the crop (fed: 3) and Farming XP, the plot rough again', !!v && v.did.n === 1 && got === 3 && v.did.xp === FARM.CROPS.carrot.xp
    && ((ps(A).lifeSkills.farming.xp || 0) > xp0 || ps(A).lifeSkills.farming.level > 1) && room._farmHub.cells.get(a1).s === 'rough', { v, got });
  check('6. ...the plot was rough already when the crop reached the bag (it turns before it pays)', atPay === 'rough', atPay);
  check('6. ...two rows, the sector then rpg:, in ONE batch', sameBatch(w, [SK, 'rpg:' + A]), w);
  const crop1 = ps(A).inventory.crop_carrot;
  v = await act(wsA, 'harvest', [a1]);
  check('6. a resent harvest pays nothing', !!v && v.err === 'nothing' && ps(A).inventory.crop_carrot === crop1, v);
  w0 = st.writes.length;
  v = await act(wsA, 'dig', [a1]);
  w = writesSince(w0);
  check('6. a dig on your own rough plot tills it: ONE row', !!v && v.did.n === 1 && room._farmHub.cells.get(a1).s === 'tilled' && sameBatch(w, [SK]), { v, w });
  resetRate();
}

// ── 7. the allowance, and fill ──
{
  /* A holds a1, a2; four more to SPOTS_FREE */
  const mine = () => (room._farmHub.byPid.get(A) || new Set()).size;
  for (const c of [a3, a4, a5, a6]) { stand(A, c); await act(wsA, 'dig', [c]); }
  check(`7. a player holds SPOTS_FREE (${FARM.SPOTS_FREE}) plots`, mine() === FARM.SPOTS_FREE, mine());
  stand(A, a7);
  const n0 = st.writes.length;
  let v = await act(wsA, 'dig', [a7]);
  check('7. full: one more is refused, nothing written', !!v && v.err === 'full' && v.did.n === 0 && st.writes.length === n0 && !room._farmHub.cells.has(a7), v);
  stand(A, a6);
  const SK = hubKey(T.WHEEL_LONG, spotSector(D, a6));
  const w0 = st.writes.length;
  v = await act(wsA, 'fill', [a6]);
  const w = writesSince(w0);
  check('7. fill: the plot back to grass, ONE row, and out of the record', !!v && v.did.n === 1 && !room._farmHub.cells.has(a6) && w.length === 1 && w[0].k === SK
    && !(sectorRec(a6).plots || {})[String(a6)], { v, w });
  stand(A, a7);
  v = await act(wsA, 'dig', [a7]);
  check('7. ...which frees one: the next dig lands', !!v && v.did.n === 1 && mine() === FARM.SPOTS_FREE, v);
  resetRate();
}

// ── 8. a character restart ──
{
  stand(B, b1);
  await act(wsB, 'dig', [b1]);
  const aCells = [...room._farmHub.byPid.get(A)];
  wsB.sent.length = 0;
  const w0 = st.writes.length;
  await room._resetCharacterData(A);
  await settle();
  const w = writesSince(w0);
  const sectors = new Set(aCells.map((c) => hubKey(T.WHEEL_LONG, spotSector(D, c))));
  const rpgDel = w.find((x) => x.k === 'rpg:' + A && x.op === 'del');
  const hubW = w.filter((x) => x.k.startsWith('farmhub:'));
  check('8. a restart takes the player\'s plots back to grass, in memory and in storage', !room._farmHub.byPid.has(A)
    && aCells.every((c) => !room._farmHub.cells.has(c) && !((sectorRec(c) || {}).plots || {})[String(c)]), aCells);
  check('8. ...each sector they held put once, in the restart\'s own run (the batch of its deletes)', !!rpgDel && hubW.length === sectors.size
    && hubW.every((x) => sectors.has(x.k) && x.b === rpgDel.b), { hubW, rpgDel });
  check('8. ...another\'s plot stays', room._farmHub.cells.get(b1) && room._farmHub.cells.get(b1).p === B);
  const told = wsB.sent.find((m) => m.type === 'farm_spots');
  check('8. ...and the others in sight are told they are grass', !!told && told.payload.spots.length === aCells.length && told.payload.spots.every((r) => r[1] === null), told);
  resetRate();
}

// ── 9. a new room reads them back; what storage holds is healed; a newer sector ──
{
  /* B's plot planted, then junk put beside it in its sector */
  ps(B).inventory.seed_carrot = 6;
  await act(wsB, 'plant', [b1], 'carrot');
  await settle();
  const n = spotSector(D, b1);
  const rec = JSON.parse(JSON.stringify(st.store.get(hubKey(T.WHEEL_LONG, n))));
  const other = open.find((c) => c !== b1 && spotSector(D, c) === n);
  const outside = open.find((c) => spotSector(D, c) !== n);
  rec.plots[String(other)] = { p: 'bp_x', s: 'planted', crop: 'not_a_crop', plantedAt: 1, readyAt: 2 };
  rec.plots['999999'] = { p: 'bp_x', s: 'tilled' };
  rec.plots[String(outside)] = { p: 'bp_x', s: 'tilled' };
  rec.plots['00' + b1] = { p: 'bp_x', s: 'tilled' };
  st.store.set(hubKey(T.WHEEL_LONG, n), rec);
  /* a sector from a newer worker, holding a plot */
  const newerCell = open.find((c) => spotSector(D, c) !== n && spotSector(D, c) !== spotSector(D, other));
  const newerKey = hubKey(T.WHEEL_LONG, spotSector(D, newerCell));
  const newerRec = { v: FARM.V + 1, plots: { [String(newerCell)]: { p: 'bp_y', s: 'planted', crop: 'moonbean', plantedAt: 1, readyAt: 2 } } };
  st.store.set(newerKey, newerRec);
  /* and one with a junk owner and a __proto__ key, in its own sector */
  const junkCell = open.find((c) => ![n, spotSector(D, newerCell)].includes(spotSector(D, c)));
  const junkKey = hubKey(T.WHEEL_LONG, spotSector(D, junkCell));
  st.store.set(junkKey, JSON.parse('{"v":1,"plots":{"__proto__":{"p":"bp_z","s":"tilled"},"' + junkCell + '":{"s":"tilled"}}}'));
  const room2 = new GameRoom(st, mockEnv);
  room2._liveFlags = {};
  const hub = await room2._farmHubEnsure();
  check('9. a new room (a deploy) reads the plots back', hub.cells.get(b1) && hub.cells.get(b1).p === B && hub.cells.get(b1).s === 'planted' && hub.cells.get(b1).crop === 'carrot', [...hub.cells]);
  check('9. ...a planted plot whose crop cannot be read is rough, never a free harvest', hub.cells.get(other) && hub.cells.get(other).s === 'rough', hub.cells.get(other));
  check('9. ...a cell off the grid, or in another sector\'s record, or spelled otherwise, is grass', !hub.cells.has(999999) && !hub.cells.has(outside) && [...hub.cells.keys()].every((c) => Number.isInteger(c)));
  check('9. ...a plot with no owner, and a `__proto__` key, are nothing', !hub.cells.has(junkCell) && !hub.byPid.has('bp_z') && Object.getPrototypeOf(hub.cells) === Map.prototype);
  check('9. ...a sector from a newer worker is refused whole: its plots are not read', hub.newer.has(spotSector(D, newerCell)) && !hub.cells.has(newerCell));
  /* acts on room2: a dig into the newer sector answers newer and writes nothing */
  seed(st, 'bp_fs_c', { farming_shovel: 1 });
  const wsC = await join(room2, 'bp_fs_c');
  Object.assign(room2.playerState.bp_fs_c, { z: 'wheel', x: spotCentre(T, newerCell)[0], y: spotCentre(T, newerCell)[1] });
  const w0 = st.writes.length;
  wsC.sent.length = 0;
  await room2.webSocketMessage(wsC, JSON.stringify({ type: 'farm_act', payload: { op: 'dig', spots: [newerCell] } }));
  await settle();
  const ans = wsC.sent.filter((m) => m.type === 'farm_state').pop();
  check('9. ...an act on one of its cells answers newer, and nothing is written', !!ans && ans.payload.err === 'newer' && st.writes.length === w0
    && JSON.stringify(st.store.get(newerKey)) === JSON.stringify(newerRec), ans);
  wsC.sent.length = 0;
  room2._farmRate = new Map();
  await room2.webSocketMessage(wsC, JSON.stringify({ type: 'farm_look', payload: {} }));
  await settle();
  const lk = wsC.sent.filter((m) => m.type === 'farm_spots').pop();
  check('9. ...and its plots are not sent', !!lk && !lk.payload.spots.some((r) => r[0] === newerCell) && lk.payload.spots.some((r) => r[0] === b1), lk);
  /* a restart in room2 of the newer sector's player writes nothing there */
  st.store.delete(newerKey);
}

// ── 10. test mode skips the reach, and only the reach ──
{
  /* B holds b1; one more open cell, far off */
  const far = open.find((c) => !room._farmHub.cells.has(c) && Math.hypot(spotCentre(T, c)[0] - spotCentre(T, b1)[0], spotCentre(T, c)[1] - spotCentre(T, b1)[1]) > 1000);
  stand(B, b1);
  let v = await act(wsB, 'dig', [far]);
  check('10. without test mode, a far cell is out of reach', !!v && v.err === 'where', v);
  ps(B)._testMode = true;
  v = await act(wsB, 'dig', [far]);
  check('10. a test-mode character digs it from where they stand', !!v && v.did && v.did.n === 1, v);
  v = await act(wsB, 'dig', [shut]);
  check('10. ...but the mask still closes a cell to it', !!v && v.err === 'where' && v.did.n === 0, v);
  const someoneElse = [...room._farmHub.cells].find(([, q]) => q.p !== B);
  if (someoneElse) {
    v = await act(wsB, 'water', [someoneElse[0]]);
    check('10. ...and another\'s plot is still theirs', !!v && v.err === 'theirs', v);
  }
  ps(B).inventory.farming_shovel = 0;
  v = await act(wsB, 'fill', [far]);
  check('10. ...and the shovel is still needed', !!v && v.err === 'shovel', v);
  ps(B).inventory.farming_shovel = 1;
  Object.assign(ps(B), { x: C0[0] + T.WHEEL_SAFE_R + 300, y: C0[1] });
  v = await act(wsB, 'fill', [far]);
  check('10. ...and the safe ground', !!v && v.err === 'where', v);
  ps(B)._testMode = false;
  resetRate();
}

// ── 11. the dev lever ripens the town's plots ──
{
  stand(B, b1);
  const q = room._farmHub.cells.get(b1);
  check('11. (B\'s carrot is growing)', !!q && q.s === 'planted' && q.readyAt > Date.now());
  wsB.sent.length = 0;
  const r = await room._devFarmRipe(B);
  await settle();
  check('11. farmripe ripens the town plots too, and says how many', r.ok && r.spots === 1 && r.ripened >= 1 && room._farmHub.cells.get(b1).readyAt <= Date.now(), r);
  check('11. ...stored, and the player told', sectorRec(b1).plots[String(b1)].readyAt <= Date.now() && wsB.sent.some((m) => m.type === 'farm_state' && Array.isArray(m.payload.spots)));
  const v = await act(wsB, 'harvest', [b1]);
  check('11. ...and it harvests', !!v && v.did.n === 1, v);
}

// ── 13. the shovel (v2.3.7003, card FRM PR 3; spec §6) ──
{
  const S1 = 'bp_fs_s1', S2 = 'bp_fs_s2', S3 = 'bp_fs_s3';
  seed(st, S1);                          /* a new farmer: no shovel */
  seed(st, S2, { farming_shovel: 1 });   /* one who bought one first */
  seed(st, S3);
  const w1 = await join(room, S1), w2 = await join(room, S2), w3 = await join(room, S3);
  /* farm_1 on accept: the shovel, beside the carrots and the compost */
  for (const id of [S1, S2]) ps(id)._quests.tut_1 = 'turnedIn';
  await say(w1, 'quest_accept', { questId: 'farm_1' });
  await say(w2, 'quest_accept', { questId: 'farm_1' });
  check('13. a new character accepting farm_1 holds ONE shovel', ps(S1)._quests.farm_1 === 'active' && ps(S1).inventory.farming_shovel === 1, ps(S1).inventory);
  check('13. ...and one who held one already still holds ONE, never two (the grant\'s `max: 1`)', ps(S2)._quests.farm_1 === 'active' && ps(S2).inventory.farming_shovel === 1, ps(S2).inventory);
  const buy = async (ws, item, count) => {
    resetRate();
    const sent = await say(ws, 'farm_buy', count === undefined ? { item } : { item, count });
    const all = sent.filter((m) => m.type === 'farm_state');
    return all.length ? all[all.length - 1].payload : null;
  };
  /* a buy with one in the bag: `have`, no gold, nothing written */
  let c0 = ps(S1).coins, w0 = st.writes.length;
  let v = await buy(w1, FARM.SHOVEL, 1);
  check('13. a buy with a shovel in the bag is refused `have` and takes no gold, writes nothing', !!v && v.err === 'have' && v.did.n === 0
    && ps(S1).coins === c0 && ps(S1).inventory.farming_shovel === 1 && st.writes.length === w0, { v, coins: ps(S1).coins });
  /* the sale: 20 coins, ONE whatever `count` asks, the farm's own roads */
  c0 = ps(S3).coins; w0 = st.writes.length;
  v = await buy(w3, FARM.SHOVEL, 5);
  check('13. the Feed & Seed sells one shovel for SHOVEL_PRICE (20), one whatever `count` asks', FARM.SHOVEL_PRICE === 20 && !!v && v.did && v.did.n === 1 && v.did.cost === 20
    && ps(S3).coins === c0 - 20 && ps(S3).inventory.farming_shovel === 1, { v, coins: ps(S3).coins, inv: ps(S3).inventory });
  check('13. ...saved: the character\'s own row', writesSince(w0).some((w) => w.k === 'rpg:' + S3), writesSince(w0).map((w) => w.k));
  v = await buy(w3, FARM.SHOVEL, 1);
  check('13. ...and a second is refused `have`', !!v && v.err === 'have' && ps(S3).inventory.farming_shovel === 1 && ps(S3).coins === c0 - 20, v);
  /* too poor; and the kill switch stops the sale */
  delete ps(S3).inventory.farming_shovel;
  ps(S3).coins = 19;
  v = await buy(w3, FARM.SHOVEL, 1);
  check('13. 19 coins buys no shovel (`coins`)', !!v && v.err === 'coins' && ps(S3).coins === 19 && !ps(S3).inventory.farming_shovel, v);
  ps(S3).coins = 100;
  room._liveFlags = { farmspots: false };
  v = await buy(w3, FARM.SHOVEL, 1);
  check('13. farmspots: false stops the sale (`off`), no gold taken', !!v && v.err === 'off' && ps(S3).coins === 100 && !ps(S3).inventory.farming_shovel, v);
  room._liveFlags = {};
  v = await buy(w3, FARM.COMPOST, 3);
  check('13. ...compost still sells as many as asked (the shovel\'s one is its own)', !!v && v.did && v.did.n === 3, v);
  /* a death keeps it, as the gathering tools; No man's land's takes all */
  ps(S1).inventory.herb_rock_vine = 2;
  const kept = room._wipeInventoryOnDeath(ps(S1), false);
  check('13. a death keeps the shovel (and drops the herbs)', kept.farming_shovel === 1 && !kept.herb_rock_vine, kept);
  check('13. ...one predicate: _keptThroughDeath', room._keptThroughDeath(FARM.SHOVEL) === true);
  const nml = room._wipeInventoryOnDeath(ps(S1), true);
  check('13. ...and No man\'s land\'s loss takes it with the rest (`all`)', !nml.farming_shovel, nml);
  /* the cap counts 2: the shovel's sale */
  check('13. caps.farmspots counts 2 now (the shovel\'s sale)', room._farmSpotsCap() === 2, room._farmSpotsCap());

  /* v2.3.7003 (sitting 80's hold): NEVER TWO THROUGH THE BANK.  The sale's
     `have` and farm_1's `max: 1` read only the bag, so a shovel in the vault
     was a second for the asking: buy, deposit, buy again, withdraw -- the
     gatekeeper's steps, on the real handlers.  The shovel stays out of the
     vault as the gathering tools do (`_bankKept`), and the page's `noBank`
     list says so. */
  const S4 = 'bp_fs_s4', S5 = 'bp_fs_s5';
  seed(st, S4);
  seed(st, S5);
  const w4 = await join(room, S4), w5 = await join(room, S5);
  const atBank = (id) => {
    const c = room._wheelT().WHEEL_CENTRE;
    Object.assign(ps(id), { z: 'wheel', x: c[0] + BANK.DOOR[0], y: c[1] + BANK.DOOR[1] + 150, dead: false, dying: false });
  };
  let bop = 0;
  const bank = async (ws, type, n) => {
    const sent = await say(ws, type, { kind: 'item', id: FARM.SHOVEL, n: n || 1, opId: 'fs-shovel-' + (++bop) });
    const all = sent.filter((m) => m.type === 'bank_state');
    return all.length ? all[all.length - 1].payload : null;
  };
  atBank(S4);
  c0 = ps(S4).coins;
  v = await buy(w4, FARM.SHOVEL, 1);
  const dep = await bank(w4, 'bank_deposit');
  check('13. the bank refuses the shovel (`kept`): it stays in the bag', !!dep && dep.last && dep.last.ok === false && dep.last.err === 'kept'
    && ps(S4).inventory.farming_shovel === 1 && !(dep.items || []).some((i) => i.key === FARM.SHOVEL), { dep, inv: ps(S4).inventory });
  check('13. ...and the page\'s `noBank` list names it (the bag row drawn dim)', !!dep && Array.isArray(dep.noBank) && dep.noBank.includes(FARM.SHOVEL), dep && dep.noBank);
  v = await buy(w4, FARM.SHOVEL, 1);
  await bank(w4, 'bank_withdraw');
  check('13. buy, deposit, buy again, withdraw: ONE shovel and 20 coins, never two', ps(S4).inventory.farming_shovel === 1 && ps(S4).coins === c0 - 20,
    { inv: ps(S4).inventory, coins: ps(S4).coins, c0 });
  /* farm_1's grant the same way: a shovel bought, an attempt to bank it,
     then the quest -- the grant's `max: 1` still finds it in the bag */
  atBank(S5);
  await buy(w5, FARM.SHOVEL, 1);
  await bank(w5, 'bank_deposit');
  ps(S5)._quests.tut_1 = 'turnedIn';
  await say(w5, 'quest_accept', { questId: 'farm_1' });
  await bank(w5, 'bank_withdraw');
  check('13. buy, deposit, accept farm_1, withdraw: ONE shovel, never two', ps(S5)._quests.farm_1 === 'active' && ps(S5).inventory.farming_shovel === 1,
    { q: ps(S5)._quests.farm_1, inv: ps(S5).inventory });
}

// ── 14. v2.3.7009 (card FRM): sitting 80's next jobs for #2500 and #2505 ──
{
  /* (1) a dig on another's ROUGH plot: refused `taken`, the plot still theirs.
     §5 dug only over a tilled one, and every plot is rough after a harvest. */
  const R1 = 'bp_fs_r1', R2 = 'bp_fs_r2';
  seed(st, R1, { farming_shovel: 1 }); seed(st, R2, { farming_shovel: 1 });
  const r1 = await join(room, R1), r2 = await join(room, R2);
  const cR = open.find((c) => !room._farmHub.cells.has(c) && open.indexOf(c) > 40);
  stand(R1, cR); stand(R2, cR);
  resetRate(); await act(r1, 'dig', [cR]);
  room._farmHubSet(room._farmHub, cR, { p: R1, s: 'rough' });   /* as a harvest leaves it */
  resetRate();
  const v1 = await act(r2, 'dig', [cR]);
  const q1 = room._farmHub.cells.get(cR);
  check('14.1 a dig on another\'s rough plot: refused `taken`, the plot still theirs and rough', !!v1 && v1.err === 'taken' && v1.did.n === 0
    && !!q1 && q1.p === R1 && q1.s === 'rough', { v1, q1 });
}
{
  /* (2), (3) two digs of one cell sent together on a COLD room (its first
     sector read in flight): one owner, the first; the second is told `taken`
     (it said `nothing`, which the page says no words for) */
  const cold = new GameRoom(st, mockEnv);
  cold._liveFlags = {};
  const A2 = 'bp_fs_race_a', B2 = 'bp_fs_race_b';
  seed(st, A2, { farming_shovel: 1 }); seed(st, B2, { farming_shovel: 1 });
  const joinC = async (id) => { const ws = fakeWs(); cold.sessions.set(ws, baseSession()); await cold.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } })); await settle(); return ws; };
  const wa = await joinC(A2), wb = await joinC(B2);
  cold._farmHub = null; cold._farmHubLoading = null;   /* cold: the first read is still to come */
  const cRace = open.find((c) => !(room._farmHub.cells.has(c)) && open.indexOf(c) > 60);
  for (const id of [A2, B2]) { const [x, y] = spotCentre(T, cRace); Object.assign(cold.playerState[id], { z: 'wheel', x, y }); }
  wa.sent.length = 0; wb.sent.length = 0;
  await Promise.all([
    cold.webSocketMessage(wa, JSON.stringify({ type: 'farm_act', payload: { op: 'dig', spots: [cRace] } })),
    cold.webSocketMessage(wb, JSON.stringify({ type: 'farm_act', payload: { op: 'dig', spots: [cRace] } })),
  ]);
  await settle();
  const last = (ws) => { const a = ws.sent.filter((m) => m.type === 'farm_state'); return a.length ? a[a.length - 1].payload : null; };
  const va = last(wa), vb = last(wb), q = cold._farmHub && cold._farmHub.cells.get(cRace);
  check('14.2 two digs of one cell on a cold room: ONE owner (the first), tilled', !!q && q.p === A2 && q.s === 'tilled' && !!va && va.did && va.did.n === 1, { q, va });
  check('14.3 ...and the second is told `taken` (it said `nothing`), nothing dug', !!vb && vb.err === 'taken' && (!vb.did || !vb.did.n), vb);
  /* (4) dying while that first read is in flight: nothing farmed */
  cold._farmHub = null; cold._farmHubLoading = null;
  const cD = open.find((c) => !(room._farmHub.cells.has(c)) && c !== cRace && open.indexOf(c) > 80);
  { const [x, y] = spotCentre(T, cD); Object.assign(cold.playerState[B2], { z: 'wheel', x, y, life: 'alive' }); }
  cold._farmRate = new Map();
  wb.sent.length = 0;
  const pending = cold.webSocketMessage(wb, JSON.stringify({ type: 'farm_act', payload: { op: 'dig', spots: [cD] } }));
  cold.playerState[B2].life = 'dying';   /* the body begins dying while the read is out */
  await pending; await settle();
  const vd = last(wb), qd = cold._farmHub && cold._farmHub.cells.get(cD);
  check('14.4 dying while the first sector read is out: nothing dug, answered `dead`', !qd && !!vd && vd.err === 'dead', { vd, qd });
  cold.playerState[B2].life = 'alive';
}
{
  /* (5) a restart with `farmspots: false`: the town's plots stay as they are,
     and nothing is read */
  const owner = [...room._farmHub.byPid.keys()][0];
  const before = room._farmHub.byPid.get(owner) ? room._farmHub.byPid.get(owner).size : 0;
  room._liveFlags = { farmspots: false };
  const g0 = st.reads.get;
  const rel = await room._farmHubForReset(owner);
  room._liveFlags = {};
  check('14.5 a restart with the switch off releases nothing and reads nothing', rel === null && st.reads.get === g0
    && before > 0 && room._farmHub.byPid.get(owner).size === before, { rel: rel === null, reads: st.reads.get - g0, before });
}
{
  /* #2505's job (1): a price sent from the page is never read: 20 taken */
  const P1 = 'bp_fs_price';
  seed(st, P1);
  const wp = await join(room, P1);
  const c0 = ps(P1).coins;
  resetRate();
  await say(wp, 'farm_buy', { item: FARM.SHOVEL, count: 1, price: 1 });
  check('14.6 a forged `price: 1` on the shovel: 20 taken, one shovel', ps(P1).coins === c0 - FARM.SHOVEL_PRICE && ps(P1).inventory.farming_shovel === 1,
    { coins: ps(P1).coins, c0 });
}

check('3. no look and no act of this suite listed storage (handoff rule 9)', farmLists === 0, farmLists);

// ── 12. the cap on its own line (TRAPS §316) ──
{
  const join_ = readFileSync(new URL('../src/join.js', import.meta.url), 'utf8').split('\n');
  check('12. join.js: `farmspots:` on a line of its own', join_.some((l) => /^\s*farmspots: this\._farmSpotsCap\(\),\s*$/.test(l)), null);
  const panel = readFileSync(new URL('../../src/ui/panels/DevPanel.jsx', import.meta.url), 'utf8').split('\n');
  check('12. CAP_GATES: `farmspots` on a line of its own', panel.some((l) => /^\s*'farmspots'( \/\*.*\*\/)?,\s*$/.test(l)));
}

if (failures) { console.log(`\n${failures} FAILED`); process.exit(1); }
console.log('\nall farmspots checks passed');
process.exit(0);
