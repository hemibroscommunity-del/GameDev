/* ═══ v2.3.6958: THE FISH'S WEIGHT AT THE CATCH (card OG part 37) ═══
 * (server/src/fishlog.js _fishWeighAtCatch; the page's src/game/fishCard.js
 * and ui/panels/FishCatchPop.jsx; spec docs/specs/fish-variants.md)
 *
 * The owner, 2026-12-02: "the size / weight of the fish you catch is
 * announced upon catching in a little pop up message above character";
 * agreed: every catch shows its weight in the quest card's form, big only
 * for a personal best of that fish.
 *
 *   1. CAPS: `fishcatchweigh` advertised; not under `fishcatchweigh: false`
 *      nor under `fishweigh: false` (the scales closed).
 *   2. A REAL STRIKE at a Wheel fish spot: harvest_credit.fish carries `g`
 *      in the species' range, `best`, and `nb` on the first; the weight SENT
 *      is the weight STORED as the best, written BEFORE the message goes
 *      (rule 10).
 *   3. A PERSONAL BEST ONLY WHEN IT IS ONE: lighter and equal are not, and
 *      write nothing; heavier is, and is written.
 *   4. ONE WEIGHT A FISH: a fish weighed at its catch is not counted to
 *      weigh (`u`), so Inspect never rolls it again: it answers `none` with
 *      `atCatch` and the best; a fish caught before (an old `u`) still
 *      weighs at Inspect.
 *   5. THE SWITCH OFF gives today's catch: no weight, counted to weigh,
 *      Inspect weighs it; and a locked log weighs nothing at the catch.
 *   6. NO FORGED WEIGHT: fields the phone adds to node_strike or
 *      fish_inspect change nothing; harvest_credit is privileged (a relay
 *      cannot carry one).
 *   7. THE BOARD: a best enters it (after its one read); an ordinary catch
 *      never writes it.
 *   8. THE PAGE'S CARD (game/fishCard.js): the words ("Trout · 1.8 kg",
 *      "Albino Trout", "LARGE Pike"), big only on `nb`, 4 s and 8 s from the
 *      raise, one at a time (a newer catch replaces it; an ordinary one never
 *      cuts a best short), `?fishcard=0` raises nothing, no weight no card;
 *      its place over the bro's head, or under his feet where the HUD leaves
 *      no room.
 *   9. THE WIRING: the socket hands every catch to fishCatchShow, which
 *      raises the card only against caps.fishcatchweigh (the old floaters
 *      otherwise); the drawing reuses the quest card's box, takes no touch
 *      outside itself, swallows its tap's click, clears its timer; the page
 *      mounts it once.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameRoom } from '../src/index.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { FISHLOG, FISHLOG_KEY } from '../src/fishlog.js';
import { PRIVILEGED_EVENTS } from '../src/index.js';
import { findIn, readSystem } from '../../tools/guards/lib/filesOf.mjs';
import {
  FISH_CARD_MS, fishCardOn, fishCardOf, fishCardRaise, fishCardNow, fishCardDrop, fishCardLeft, fishCardListen, fishCardReset, fishCardPlace,
} from '../../src/game/fishCard.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail).slice(0, 700)); }
}

/* one log of what happens, storage puts and socket sends together, so
   "written before the message" is an order that can be read */
const events = [];
function makeState() {
  const store = new Map();
  let failGet = null;
  const writes = [];
  return {
    storage: {
      get: async (k) => { if (failGet && failGet(k)) throw new Error('read failed'); return store.get(k); },
      put: async (k, v) => {
        if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) { writes.push(kk); events.push('put:' + kk); store.set(kk, JSON.parse(JSON.stringify(vv))); } return; }
        writes.push(k); events.push('put:' + k); store.set(k, JSON.parse(JSON.stringify(v)));
      },
      list: async (opts) => {
        const out = new Map();
        for (const k of [...store.keys()].filter((x) => !opts?.prefix || x.startsWith(opts.prefix)).sort()) out.set(k, store.get(k));
        return out;
      },
      delete: async (k) => { if (Array.isArray(k)) { for (const x of k) store.delete(x); return k.length; } return store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
    _store: store,
    writes,
    failReads(fn) { failGet = fn; },
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs(label) {
  return { label, sent: [], send(s) { const m = JSON.parse(s); this.sent.push(m); events.push('send:' + m.type); }, close() {} };
}
const msgsOfType = (ws, type) => ws.sent.filter((m) => m.type === type);
const last = (ws, type) => { const r = msgsOfType(ws, type); return r.length ? r[r.length - 1].payload : null; };
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
const flush = () => new Promise((r) => setTimeout(r, 0));

/* dice: a queue, then 0.5 */
function hold(room, seq) {
  const q = seq.slice();
  room._fishDice = () => (q.length ? q.shift() : 0.5);
}

const state = makeState();
const room = new GameRoom(state, mockEnv);
room._liveFlags = {};
async function join(ws, id, name) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: name || id, phrase: 'p-' + id, protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
  return room.playerState[id];
}
const send = (ws, m) => room.webSocketMessage(ws, JSON.stringify(m));
const stored = (id) => state._store.get(FISHLOG_KEY(id));
const bookOf = (id) => room._fishlogOf(id);

// ── 1. CAPS ──────────────────────────────────────────────────────────────────
const wsA = fakeWs('A');
const A = await join(wsA, 'bp_fw_a', 'Angler');
{
  const sync = wsA.sent.find((m) => m.type === 'state_sync');
  check('1a caps.fishcatchweigh advertised by default', sync && sync.caps && sync.caps.fishcatchweigh === 1, sync && sync.caps && sync.caps.fishcatchweigh);
  for (const [flags, why] of [[{ fishcatchweigh: false }, 'fishcatchweigh: false'], [{ fishweigh: false }, 'fishweigh: false (the scales closed)']]) {
    room._liveFlags = flags;
    const w = fakeWs('cap');
    await join(w, 'bp_fw_cap_' + why.length, 'Cap');
    const s = w.sent.find((m) => m.type === 'state_sync');
    check('1b ...not advertised under `' + why + '`', s && s.caps && s.caps.fishcatchweigh === undefined && room._fishCatchWeighOn() === false, s && s.caps && s.caps.fishcatchweigh);
  }
  room._liveFlags = {};
}

// ── 2. A REAL STRIKE ─────────────────────────────────────────────────────────
A.inventory = Object.assign(A.inventory || {}, { fishing_pole: 1 });
room._ensureZoneNodes && room._ensureZoneNodes(WHEEL_ZONE);
const spots = (room.nodes[WHEEL_ZONE] || []).filter((n) => n && n.nodeType === 'fishSpot' && (n.tierLvl || 1) <= 1);
check('2 (guard) the Wheel has a first-tier fish spot', spots.length > 0);
const spot = spots[0];
async function strike(ws, ps, extra) {
  const n = spot;
  n.alive = true; n.respawnAt = 0;
  ps.z = WHEEL_ZONE; ps.x = n.x + 10; ps.y = n.y + 10; ps.dead = false; ps.dying = false; ps.lastMoveAt = undefined;
  ps._lastHarvestAt = 0; ps._harvestPerfectHistory = [];
  if (room._harvestRecoverAt && room._harvestRecoverAt.clear) room._harvestRecoverAt.clear();
  ws.sent.length = 0;
  await send(ws, { type: 'node_strike', payload: Object.assign({ id: n.id, zone: WHEEL_ZONE, accuracy: 'good' }, extra || {}) });
  return last(ws, 'harvest_credit');
}
{
  /* dice: plain (two variant rolls over the odds), then the weight 0.5 */
  hold(room, [0.5, 0.5, 0.5]);
  events.length = 0;
  const c = await strike(wsA, A);
  const f = c && c.fish;
  check('2a a minnow caught carries its weight: 0.05-0.2 kg at the middle roll (125 g), its best, `nb` (the first is a best)',
    !!f && f.key === 'fish_minnow' && f.g === 125 && f.best === 125 && f.nb === 1, f);
  check('2b the weight SENT is the weight STORED as the best (memory and storage)', !!f && bookOf('bp_fw_a').rec.b.minnow === f.g && stored('bp_fw_a') && stored('bp_fw_a').b.minnow === f.g, stored('bp_fw_a'));
  const iPut = events.indexOf('put:' + FISHLOG_KEY('bp_fw_a'));
  const iSend = events.indexOf('send:harvest_credit');
  check('2c ...written BEFORE the catch\'s message goes (rule 10)', iPut >= 0 && iSend > iPut, events);
}

// ── 3. A PERSONAL BEST ONLY WHEN IT IS ONE ───────────────────────────────────
{
  const logRows = () => state.writes.filter((k) => k === FISHLOG_KEY('bp_fw_a')).length;
  hold(room, [0.5, 0.5, 0.2]);
  let w0 = logRows();
  const c1 = await strike(wsA, A);
  check('3a a lighter minnow: its own weight, the best unchanged, no `nb`, nothing written', c1.fish.g === 80 && c1.fish.best === 125 && !c1.fish.nb && logRows() === w0 && bookOf('bp_fw_a').rec.b.minnow === 125, c1.fish);
  hold(room, [0.5, 0.5, 0.5]);
  w0 = logRows();
  const c2 = await strike(wsA, A);
  check('3b an EQUAL one is not a best either', c2.fish.g === 125 && !c2.fish.nb && logRows() === w0, c2.fish);
  hold(room, [0.5, 0.5, 0.9]);
  const c3 = await strike(wsA, A);
  check('3c a heavier one is: `nb`, the new best stored and written', c3.fish.g === 185 && c3.fish.nb === 1 && c3.fish.best === 185 && stored('bp_fw_a').b.minnow === 185 && logRows() === w0 + 1, { f: c3.fish, st: stored('bp_fw_a') });
  /* a large one: its own range, a best of the species */
  hold(room, [0.0001, 0]);
  const c4 = await strike(wsA, A);
  check('3d a LARGE minnow weighs 0.6-1 kg at the catch and is the species\' best', c4.fish.key === 'fish_minnow_large' && c4.fish.v === 'large' && c4.fish.g === 600 && c4.fish.nb === 1 && stored('bp_fw_a').b.minnow === 600, c4.fish);
  room._fishDice = () => 0.5;
}

// ── 4. ONE WEIGHT A FISH ─────────────────────────────────────────────────────
{
  check('4a no fish weighed at its catch is counted to weigh again (`u` empty)', Object.keys(bookOf('bp_fw_a').rec.u).length === 0, bookOf('bp_fw_a').rec.u);
  const w0 = state.writes.length;
  await send(wsA, { type: 'fish_inspect', payload: { key: 'fish_minnow' } });
  const r = last(wsA, 'fish_weight');
  check('4b Inspect on one: `none`, `atCatch`, the best -- no second roll, nothing written', r && r.none === true && r.atCatch === 1 && r.best === 600 && !(r.g > 0) && state.writes.length === w0, r);
  /* a fish caught before: its `u` on file at the join still weighs */
  state._store.set(FISHLOG_KEY('bp_fw_old'), { v: 1, u: { fish_trout: 1 }, b: { trout: 900 } });
  const wsO = fakeWs('O');
  const O = await join(wsO, 'bp_fw_old', 'Oldie');
  O.inventory = { fish_trout: 2 };
  hold(room, [0.2]);
  await send(wsO, { type: 'fish_inspect', payload: { key: 'fish_trout' } });
  const r2 = last(wsO, 'fish_weight');
  check('4c a fish caught before still weighs at Inspect (its own catch, once)', r2 && r2.g === 1000 && r2.newBest === true && r2.left === 0 && !bookOf('bp_fw_old').rec.u.fish_trout, r2);
  await send(wsO, { type: 'fish_inspect', payload: { key: 'fish_trout' } });
  check('4d ...then the other is the catch-weighed kind: `atCatch` with the best', last(wsO, 'fish_weight').atCatch === 1 && last(wsO, 'fish_weight').best === 1000, last(wsO, 'fish_weight'));
  room._fishDice = () => 0.5;
}

// ── 5. THE SWITCH OFF, AND A LOCKED LOG ──────────────────────────────────────
{
  room._liveFlags = { fishcatchweigh: false };
  const before = (bookOf('bp_fw_a').rec.u.fish_minnow || 0);
  hold(room, [0.5, 0.5]);
  const c = await strike(wsA, A);
  check('5a `fishcatchweigh: false`: today\'s catch -- no weight on the wire', c && c.fish && c.fish.key === 'fish_minnow' && c.fish.g === undefined && c.fish.best === undefined && c.fish.nb === undefined, c && c.fish);
  check('5b ...counted to weigh at Inspect', bookOf('bp_fw_a').rec.u.fish_minnow === before + 1, bookOf('bp_fw_a').rec.u);
  hold(room, [0.5]);
  await send(wsA, { type: 'fish_inspect', payload: { key: 'fish_minnow' } });
  const r = last(wsA, 'fish_weight');
  check('5c ...and Inspect weighs it, as before (no `atCatch`)', r && r.g === 125 && !r.atCatch && !bookOf('bp_fw_a').rec.u.fish_minnow, r);
  room._liveFlags = { fishweigh: false };
  const c2 = await strike(wsA, A);
  check('5d `fishweigh: false`: no weight at the catch either', c2 && c2.fish && c2.fish.g === undefined, c2 && c2.fish);
  room._liveFlags = {};
  /* a log whose read failed: locked -- the fish is caught, nothing weighed or written */
  const s4 = makeState();
  s4.failReads((k) => k === FISHLOG_KEY('bp_fw_f'));
  const r4 = new GameRoom(s4, mockEnv);
  r4._liveFlags = {};
  r4._fishDice = () => 0.5;
  const ws4 = fakeWs('F');
  r4.sessions.set(ws4, baseSession());
  await r4.webSocketMessage(ws4, JSON.stringify({ type: 'join', id: 'bp_fw_f', name: 'F', phrase: 'p', protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
  const F = r4.playerState.bp_fw_f;
  const out = F ? r4._fishCatch('bp_fw_f', F, 'fish_trout', 1) : null;
  check('5e a locked log: the fish caught, no weight, nothing written', !!F && F.inventory.fish_trout === 1 && out && out.g === undefined && !s4.writes.includes(FISHLOG_KEY('bp_fw_f')), out);
}

// ── 6. NO FORGED WEIGHT ──────────────────────────────────────────────────────
{
  hold(room, [0.5, 0.5, 0.1]);
  const c = await strike(wsA, A, { g: 999999, best: 999999, nb: 1, fish: { g: 999999, nb: 1 }, weight: 999999 });
  check('6a a strike the phone dresses with g/best/nb: the worker\'s own roll, no best', c && c.fish && c.fish.g === 65 && !c.fish.nb && bookOf('bp_fw_a').rec.b.minnow === 600, c && c.fish);
  await send(wsA, { type: 'fish_inspect', payload: { key: 'fish_minnow', g: 999999, best: 999999 } });
  check('6b an Inspect dressed with a weight changes no best', bookOf('bp_fw_a').rec.b.minnow === 600 && stored('bp_fw_a').b.minnow === 600, stored('bp_fw_a'));
  check('6c harvest_credit is privileged: no phone can relay one', PRIVILEGED_EVENTS instanceof Set ? PRIVILEGED_EVENTS.has('harvest_credit') : Array.from(PRIVILEGED_EVENTS || []).includes('harvest_credit'));
  room._fishDice = () => 0.5;
}

// ── 7. THE BOARD ─────────────────────────────────────────────────────────────
{
  await flush();
  const board = state._store.get(FISHLOG.BOARD_KEY);
  const row = board && board.b && (board.b.minnow || []).find((e) => e.pid === 'bp_fw_a');
  check('7a a best entered the species\' board (after its one read): the best weight', !!row && row.g === 600 && row.v === 'large', board && board.b && board.b.minnow);
  const b0 = state.writes.filter((k) => k === FISHLOG.BOARD_KEY).length;
  hold(room, [0.5, 0.5, 0.3]);
  await strike(wsA, A);
  await flush();
  check('7b an ordinary catch never writes the board', state.writes.filter((k) => k === FISHLOG.BOARD_KEY).length === b0);
  /* a second angler's first trout: a best, on the board at once (the board read already) */
  const wsB = fakeWs('B');
  const B = await join(wsB, 'bp_fw_b', 'Bea');
  B.inventory = {};
  hold(room, [0.5, 0.5, 0.5]);
  const out = room._fishCatch('bp_fw_b', B, 'fish_trout', 1);
  const tb = state._store.get(FISHLOG.BOARD_KEY).b.trout || [];
  check('7c with the board read, a best enters it in the catch\'s own run', out.nb === 1 && tb.some((e) => e.pid === 'bp_fw_b' && e.g === out.g), { out, tb });
  room._fishDice = () => 0.5;
}

// ── 8. THE PAGE'S CARD ───────────────────────────────────────────────────────
{
  fishCardReset();
  check('8a no weight (an older worker, its switch off): no card', fishCardOf({ key: 'fish_trout', sp: 'trout', v: null }) === null && fishCardOf(null) === null && fishCardOf({ sp: '__proto__', g: 5 }) === null && fishCardOf({ sp: 'kraken', g: 5 }) === null);
  const plain = fishCardOf({ key: 'fish_trout', sp: 'trout', v: null, g: 1800, best: 2400 });
  check('8b an ordinary trout: one short line, "Trout · 1.8 kg", not big', plain && plain.line === 'Trout · 1.8 kg' && plain.big === false && plain.head === '', plain);
  const alb = fishCardOf({ key: 'fish_trout_albino', sp: 'trout', v: 'albino', g: 650, best: 2400 });
  const lg = fishCardOf({ key: 'fish_pike_large', sp: 'pike', v: 'large', g: 41234, best: 41234, nb: 1 });
  check('8c an albino and a large one say so in the name ("Albino Trout · 0.65 kg", "LARGE Pike · 41.2 kg")', alb.line === 'Albino Trout · 0.65 kg' && lg.line === 'LARGE Pike · 41.2 kg', [alb.line, lg.line]);
  check('8d a personal best is the big card: its head and "Your heaviest Pike yet!"', lg.big === true && lg.head === 'New personal best' && lg.sub === 'Your heaviest Pike yet!', lg);
  let told = 0;
  const off = fishCardListen(() => { told++; });
  const T = 1_000_000;
  check('8e an ordinary catch stays 4 s, a best 8 s (the quest card\'s), from the raise',
    FISH_CARD_MS.short === 4000 && FISH_CARD_MS.big === 8000 && fishCardRaise(plain, T) && fishCardLeft(T + 1000) === 3000 && told === 1);
  const s1 = fishCardNow().seq;
  check('8f a newer catch replaces it (never stacked), its own time', fishCardRaise(alb, T + 2000) && fishCardNow().line === alb.line && fishCardNow().seq !== s1 && fishCardLeft(T + 2000) === 4000);
  check('8g ...an older card\'s timer never clears the newer', fishCardDrop(s1) === false && !!fishCardNow());
  fishCardRaise(lg, T + 3000);
  check('8h an ordinary catch never cuts a best short', fishCardRaise(plain, T + 5000) === false && fishCardNow().big === true && fishCardLeft(T + 5000) === 6000);
  check('8i ...once the best\'s time is up, the next catch shows', fishCardRaise(plain, T + 11001) === true && fishCardNow().big === false);
  check('8j a tap (its seq) puts it away and tells the drawing', fishCardDrop(fishCardNow().seq) === true && fishCardNow() === null && told >= 5, told);
  off();
  globalThis.location = { search: '?fishcard=0' };
  check('8k `?fishcard=0`: off, nothing raised (the old floaters)', fishCardOn() === false && fishCardRaise(plain) === false && fishCardNow() === null);
  globalThis.location = { search: '?fishcard=1' };
  delete globalThis.location;
  check('8l ...and on by default', fishCardOn() === true);
  fishCardReset();
  /* its place: from the bro's own place on the screen at the catch */
  const box = { top: 0, left: 0 };
  const up = fishCardPlace(box, { x: 0, y: 0 }, 1, 308, 844, false, true);
  check('8m upright, the card\'s bottom 8 px over his head (his feet 308, his head 102 over them), and under his feet kept for a quest card',
    !!up && up.above === 844 - (308 - 102 - 8) && up.below === 316, up);
  const side = fishCardPlace(box, { x: 0, y: 0 }, 1, 178, 390, true, true);
  check('8n sideways, no room over his head under the HUD: just under his feet', !!side && side.above === null && side.below === 186, side);
  check('8o nothing to read from (no camera, a bro off the screen): null, the CSS\'s place', fishCardPlace(null, { y: 0 }, 1, 10, 800, false, true) === null
    && fishCardPlace(box, null, 1, 10, 800, false, true) === null && fishCardPlace(box, { y: 0 }, 1, 5000, 800, false, true) === null);
}

// ── 9. THE WIRING ────────────────────────────────────────────────────────────
{
  /* found by system, never by a big file's path (tools/guards/lib/filesOf.mjs) */
  const call = findIn('wire', /fishCatchShow\(S, hc, pushDmgPopup, BT_AUDIO\);/);
  check('9a the socket\'s harvest_credit hands every catch to fishCatchShow', call.length === 1, call);
  const show = read('src/game/fishCatchShow.js');
  check('9b ...which raises the card only against caps.fishcatchweigh, placed from the bro\'s kept place, the old floaters otherwise',
    /S\._serverCaps && S\._serverCaps\.fishcatchweigh \? fishCardOf\(fish\)/.test(show) && /fishCardPlace\(canvasPlace\(\), S\.camera, S\._worldScaleY/.test(show)
    && /if \(fishCardRaise\(card\)\)[\s\S]{0,120}return;[\s\S]{0,80}if \(fish\.v && S\._serverCaps && S\._serverCaps\.fishvariants/.test(show));
  const pop = read('src/ui/panels/FishCatchPop.jsx');
  check('9c the drawing is the quest card\'s box (.bt-qdone), the layer takes no touch, a tap swallows its click, its timer cleared',
    /className=\{'bt-qdone bt-fishcard'/.test(pop) && /pointerEvents: 'none'/.test(pop) && /swallowTapClick\(e\)/.test(pop) && /clearTimeout\(end\)/.test(pop) && /startTransition/.test(pop));
  const mount = findIn('ui', /React\.createElement\(FishCatchPop, null\)/);
  check('9d the page mounts it once', mount.length === 1, mount);
  const css = [...readSystem('ui').values()].find((t) => t.indexOf('v2.3.6958: A CATCH') >= 0) || '';
  const c0 = css.indexOf('v2.3.6958: A CATCH');
  const block = css.slice(c0, c0 + 2000);
  check('9e its CSS adds no filter or animation of its own (the quest card\'s rise and fade)', c0 > 0 && !/filter|@keyframes|animation/.test(block.replace(/^[^*]*\*[\s\S]*?\*\//, '')));
}

console.log('\n' + passes + ' passed, ' + failures + ' failed');
if (failures) { console.log(failures + ' FAILURE(S)'); process.exit(1); }
console.log('ALL PASS');
