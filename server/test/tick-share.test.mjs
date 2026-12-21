/* ═══ v2.3.3195: THE TICK'S SHARED PARTS -- SAME BYTES, LESS WORK ═══
 *
 * The room-capacity change (docs/specs/load-test.md, "What was done") makes
 * three parts of the 45 Hz tick cheaper without changing what anyone gets:
 *
 *   1. tick.js buildShared puts every tick message together from parts
 *      stringified once a tick (a zone's players, a mute key's events, a
 *      zone's nodes, a monster's wire).  With `_tickShareVerify` set, the
 *      tick builds every message the old way too and compares: here over
 *      300 ticks of a busy mixed room -- v2 players in the Wheel's town and
 *      on its spokes (interest, monsters coming into reach), v1 and v2
 *      players in town and the meadow, a socket that never joined, presence
 *      ticks, chat and emotes with two players muting the speaker, and
 *      dirty nodes.  Every message must match byte for byte.
 *   2. `tickshare: false` in the live flags builds the old way (the check
 *      never runs) and the room still sends.
 *   3. The history snapshot reuses the entry that falls off the end: after
 *      every tick each player's history must equal what the old code would
 *      have stored, and no entry object may be in two places.
 *   4. The monster scan asks the safe-ground rule only of a player who would
 *      be the nearest: a nearer player on the safe ground is passed over for
 *      one off it, and a nearer one who provoked the monster is picked.
 *   6. v2.3.7191: item 1 compared a message only for the phone it was BUILT
 *      for.  The Wheel's shared frames (v2.3.7183) are TAKEN by the phones
 *      after the first: each of those is compared too now, and section 6 is
 *      a room that makes them (its break proofs are at the case).
 */
import { GameRoom } from '../src/index.js';
import { WHEEL_SPAWNS, WHEEL_CENTRE, WHEEL_SAFE_R } from '../src/wheelspawns.js';
import { WHEEL } from '../src/wheelzone.js';
import { FAR_PLAYERS } from '../src/tick.js';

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
function baseSession() { return { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now(), moveSig: '' }; }

/* a seeded random, so a failure reproduces */
let seed = 20261013;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);

async function makeRoom() {
  const room = new GameRoom(mockState(), mockEnv);
  let tickFn = null;
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => {
    if (ms === room.TICK_RATE && !tickFn) { tickFn = fn; return 1; }
    return realSetInterval(fn, ms);
  };
  room.startTickLoop();
  globalThis.setInterval = realSetInterval;
  return { room, tickFn };
}
async function join(room, id, { pv = 2, z = 'town', x = 1000, y = 1000 } = {}) {
  const ws = fakeWs();
  room.sessions.set(ws, baseSession());
  const msg = { type: 'join', id, name: id, ws: [1, 5], data: { x, y, z } };
  if (pv === 2) msg.protocolVersion = 2;
  await room.webSocketMessage(ws, JSON.stringify(msg));
  return { ws, id, pv };
}
async function move(room, p, x, y, z) {
  p.x = x; p.y = y;
  await room.webSocketMessage(p.ws, JSON.stringify({ type: 'move', x, y, d: 'south', f: 'south', z, vx: 1, vy: 0, dodging: false, blocking: false, ba: null, dead: false, ex: null }));
}

const ARRIVAL = { x: WHEEL_CENTRE[0], y: WHEEL_CENTRE[1] + 288 };   /* v2.3.3315: the live Wheel's */
const LANDS = Object.keys(WHEEL_SPAWNS);

/* ── 1. byte for byte, a busy mixed room ───────────────────────────────── */
{
  const { room, tickFn } = await makeRoom();
  const players = [];
  /* the Wheel, v2: 16 in its town, 12 on the spokes by their land's monsters */
  for (let i = 0; i < 28; i++) {
    const p = await join(room, 'ts' + i, { pv: 2 });
    const onSpoke = i >= 16;
    const land = LANDS[i % LANDS.length];
    const pt = (WHEEL_SPAWNS[land].points || [])[0] || [ARRIVAL.x, ARRIVAL.y];
    p.home = onSpoke ? { x: pt[0], y: pt[1] } : ARRIVAL;
    p.r = onSpoke ? 900 : 1200;
    p.z = 'wheel';
    await move(room, p, p.home.x + (rnd() - 0.5) * 200, p.home.y + (rnd() - 0.5) * 200, 'wheel');
    players.push(p);
  }
  /* one v1 player in the Wheel: the whole monster list, the old way */
  { const p = await join(room, 'tsv1w', { pv: 1 }); p.home = ARRIVAL; p.r = 800; p.z = 'wheel'; await move(room, p, ARRIVAL.x, ARRIVAL.y, 'wheel'); players.push(p); }
  /* town and the meadow, both protocols */
  for (const [id, pv, z] of [['tst1', 2, 'town'], ['tst2', 1, 'town'], ['tsm1', 2, 'meadow'], ['tsm2', 1, 'meadow']]) {
    const p = await join(room, id, { pv, z, x: 600, y: 600 }); p.home = { x: 600, y: 600 }; p.r = 300; p.z = z;
    await move(room, p, 600, 600, z);
    players.push(p);
  }
  /* a socket that never joined: the roster only */
  const lurker = fakeWs();
  room.sessions.set(lurker, baseSession());

  /* two players mute the speaker, a third mutes someone who never speaks */
  const speaker = players[0].id, emoter = players[5].id;
  room.chatMutes = new Map([
    [players[1].id, new Set([speaker])],
    [players[2].id, new Set([speaker])],
    [players[3].id, new Set(['nobody'])],
  ]);

  const verify = { checked: 0, mismatched: 0, first: null };
  room._tickShareVerify = verify;
  const TICKS = 300;
  for (let t = 0; t < TICKS; t++) {
    for (let k = 0; k < players.length; k++) {
      const p = players[k];
      if ((t + k) % 2) continue;   /* everyone moves every other tick */
      let x = p.x + (rnd() - 0.5) * 12, y = p.y + (rnd() - 0.5) * 12;
      if (Math.hypot(x - p.home.x, y - p.home.y) > p.r) { x = p.home.x; y = p.home.y; }
      await move(room, p, x, y, p.z);
    }
    /* a spoke player walks far and back: monsters leave and come into reach */
    if (t % 60 === 30) await move(room, players[20], ARRIVAL.x, ARRIVAL.y, 'wheel');
    if (t % 60 === 0) await move(room, players[20], players[20].home.x, players[20].home.y, 'wheel');
    if (t % 7 === 0) room.eventBuffer.push({ type: 'chat', from: speaker, payload: { id: speaker, name: 'S', text: 'line ' + t, color: '' } });
    if (t % 11 === 0) room.eventBuffer.push({ type: 'emote', from: emoter, payload: { id: emoter, emote: 'wave' } });
    if (t % 13 === 0) room.eventBuffer.push({ type: 'loot_despawn', payload: { lootId: 'l' + t, zone: 'wheel' } });
    if (t % 17 === 0) {
      const ns = room.nodes && room.nodes.wheel;
      if (ns && ns.length) room._markNodeDirty('wheel', ns[t % ns.length].id);
      const mn = room.nodes && room.nodes.meadow;
      if (mn && mn.length) room._markNodeDirty('meadow', mn[t % mn.length].id);
    }
    /* keep everyone standing: a death is a different path, not this one's */
    for (const p of players) {
      const ps = room.playerState[p.id];
      if (ps) { ps.hp = Math.max(ps.hp || 0, 1e6); ps.maxHp = Math.max(ps.maxHp || 0, 1e6); ps.dead = false; ps.dying = false; }
    }
    tickFn();
  }
  check('1a every tick message built from shared parts equals the old build, byte for byte', verify.mismatched === 0, verify.first);
  check('1b ... over thousands of messages', verify.checked > 3000, verify.checked);

  const all = players.flatMap((p) => p.ws.sent);
  const has = (part) => all.some((s) => s.indexOf(part) !== -1);
  check('1c the run exercised players, events, monsters and nodes', has('"players":') && has('"events":') && has('"monsters":') && has('"nodes":'),
    { players: has('"players":'), events: has('"events":'), monsters: has('"monsters":'), nodes: has('"nodes":') });
  const v1w = players.find((p) => p.id === 'tsv1w');
  check('1d the v1 Wheel player got the whole monster list (the old path)', v1w.ws.sent.some((s) => (s.match(/"id":"wm-/g) || []).length > 300));
  const lurkTicks = lurker.sent.filter((s) => s.startsWith('{"type":"tick"'));
  /* it hears the room-wide events too; the roster comes every
     PRESENCE_REFRESH_TICKS (45), so 6 or 7 times in 300 ticks */
  const lurkRoster = lurkTicks.filter((s) => s.indexOf('"players":') !== -1).length;
  check('1e the socket that never joined got the presence roster', lurkRoster >= 6, { ticks: lurkTicks.length, roster: lurkRoster });
  const muter = players[1], other = players[4];
  const lineOf = (p) => p.ws.sent.filter((s) => s.indexOf('"type":"chat"') !== -1).length;
  check('1f a player who mutes the speaker never gets their lines; others do', lineOf(muter) === 0 && lineOf(other) > 0, { muter: lineOf(muter), other: lineOf(other) });
  const tickMsgs = all.filter((s) => s.startsWith('{"type":"tick"'));
  let parsed = 0;
  for (const s of tickMsgs) { const d = JSON.parse(s); if (d && d.type === 'tick' && typeof d.seq === 'number' && typeof d.ts === 'number') parsed++; }
  check('1g every tick message is valid JSON with its seq and ts', tickMsgs.length > 1000 && parsed === tickMsgs.length, { ticks: tickMsgs.length, parsed });
  const spoke = players[20];
  check('1h a player walking back to the spokes hears its monsters come into reach', spoke.ws.sent.some((s) => s.indexOf('"monsters":{"wheel":[') !== -1));

  /* ── 2. tickshare: false ──────────────────────────────────────────────── */
  const before = verify.checked;
  const sentBefore = all.length;
  room._liveFlags = Object.assign({}, room._liveFlags || {}, { tickshare: false });
  for (let t = 0; t < 30; t++) {
    for (const p of players) await move(room, p, p.x + 1, p.y, p.z);
    tickFn();
  }
  const sentAfter = players.reduce((a, p) => a + p.ws.sent.length, 0);
  check('2a tickshare:false builds the old way (the comparison never runs)', verify.checked === before, verify.checked - before);
  check('2b ... and the room still sends', sentAfter > sentBefore + 30 * 10, sentAfter - sentBefore);
}

/* ── 3. the history snapshot, against the old code's ───────────────────── */
{
  const { room, tickFn } = await makeRoom();
  const ps = [];
  for (let i = 0; i < 6; i++) {
    const p = await join(room, 'th' + i, { pv: 2 });
    p.z = 'wheel'; await move(room, p, ARRIVAL.x + i * 30, ARRIVAL.y, 'wheel');
    ps.push(p);
  }
  const LIM = room.LAGCOMP_BUFFER_TICKS;
  const ref = Object.create(null);
  let same = true, firstDiff = null, aliased = false;
  for (let t = 0; t < 60; t++) {
    for (const p of ps) {
      await move(room, p, p.x + 3, p.y + (t % 2 ? 1 : -1), 'wheel');
      const s = room.playerState[p.id];
      if (t % 9 === 0) { s.blocking = true; s.ba = 0.5; } else { s.blocking = false; s.ba = undefined; }
      /* v2.3.3292: a PAID roll (the window _rollOn reads) -- a bare claim is
         recorded as not rolling now (anticheat §10) */
      if (t % 13 === 0) { s.dodging = true; room._rollStamp(s, Date.now()); } else s.dodging = false;
    }
    /* what the old code stored: a new object each tick, the oldest dropped */
    for (const id of Object.keys(room.playerState)) {
      const s = room.playerState[id];
      (ref[id] || (ref[id] = [])).push({
        x: s.x, y: s.y, d: s.d, z: s.z, dodging: s.dodging || false, blocking: s.blocking || false,
        ba: (typeof s.ba === 'number' && Number.isFinite(s.ba)) ? s.ba : null, dead: s.dead || false, tick: room.tickSeq,
      });
      if (ref[id].length > LIM) ref[id].shift();
    }
    tickFn();
    const seen = new Set();
    for (const id of Object.keys(ref)) {
      const got = JSON.stringify(room.stateHistory[id]);
      if (got !== JSON.stringify(ref[id])) { same = false; if (!firstDiff) firstDiff = { t, id, got, want: JSON.stringify(ref[id]) }; }
      for (const e of room.stateHistory[id] || []) { if (seen.has(e)) aliased = true; seen.add(e); }
    }
  }
  check('3a every player\'s history equals the old code\'s, tick after tick', same, firstDiff);
  check('3b no history entry object sits in two places', !aliased);
  check('3c each history is the lag-compensation window long', ps.every((p) => (room.stateHistory[p.id] || []).length === LIM), LIM);
}

/* ── 4. the monster scan ──────────────────────────────────────────────── */
{
  const { room } = await makeRoom();
  const a = await join(room, 'tma', { pv: 2 });
  const b = await join(room, 'tmb', { pv: 2 });
  for (const p of [a, b]) { p.z = 'wheel'; await move(room, p, ARRIVAL.x, ARRIVAL.y, 'wheel'); }
  const monsters = room._ensureZoneMonsters('wheel');
  const m = monsters.find((x) => x.arch === 'snowman') || monsters[0];
  /* on the ray from the middle to its spawn: the monster just off the safe
     ground, A just on it (nearer), B further out (off it) */
  const ang = Math.atan2(m.spawnY - WHEEL_CENTRE[1], m.spawnX - WHEEL_CENTRE[0]);
  const at = (r) => ({ x: WHEEL_CENTRE[0] + Math.cos(ang) * r, y: WHEEL_CENTRE[1] + Math.sin(ang) * r });
  const place = () => {
    /* (its home there too: v2.3.3315's longer Wheel stands most of a land's
       first stretch further out than its chase leash reaches) */
    const mp = at(WHEEL_SAFE_R + 60); m.x = m.spawnX = mp.x; m.y = m.spawnY = mp.y;
    const pa = at(WHEEL_SAFE_R - 20), pb = at(WHEEL_SAFE_R + 200);
    Object.assign(room.playerState[a.id], { x: pa.x, y: pa.y, z: 'wheel', dead: false, dying: false, hp: 1e6, maxHp: 1e6 });
    Object.assign(room.playerState[b.id], { x: pb.x, y: pb.y, z: 'wheel', dead: false, dying: false, hp: 1e6, maxHp: 1e6 });
    m.alive = true; m.targetId = null; m._aggroOverrideUntil = 0; m._aggroOverrideTarget = null;
    m.dmgByPlayer = Object.create(null);
    /* a monster mid-swing (the first case starts one at B) does not re-pick
       its target until the swing resolves: clear it, so each case starts
       from a monster at rest */
    room._clearMonsterMove(m);
    m._bwUntil = 0; m._bwTarget = null; m._bwKind = null; m._attackingUntil = 0; m.atkCd = 0;
  };
  for (const other of monsters) if (other !== m) { other.alive = false; other.respawnAt = 0; }
  place();
  room._tickMonsters();
  check('4a a nearer player on the safe ground is passed over for one off it', m.targetId === b.id, { target: m.targetId });
  place();
  m.dmgByPlayer[a.id] = 25;
  room.playerState[a.id]._lastDealtAt = Date.now();
  room._tickMonsters();
  check('4b a nearer player who provoked it from the safe ground is the one it picks', m.targetId === a.id, { target: m.targetId });
}

/* ── 5. the monster grid answers exactly what the full walk does ───────── */
{
  const room = new GameRoom(mockState(), mockEnv);
  const monsters = [];
  for (let i = 0; i < 420; i++) monsters.push({ id: 'g' + i, x: 15000 + rnd() * 13000, y: 15000 + rnd() * 13000 });
  monsters.push({ id: 'gnan', x: NaN, y: 21000 });   /* never in reach, either way */
  const walk = {}, grid = {};   /* two sessions: the full walk and the grid */
  const ps = { x: 21500, y: 21500 };
  let same = true, firstDiff = null, seenSome = 0, enteredSome = 0;
  const ids = (it) => JSON.stringify([...it].map((v) => (typeof v === 'string' ? v : v.id)));
  for (let t = 0; t < 400; t++) {
    for (const m of monsters) if (Number.isFinite(m.x)) { m.x += (rnd() - 0.5) * 90; m.y += (rnd() - 0.5) * 90; }
    if (t % 50 === 49) { ps.x = 15000 + rnd() * 13000; ps.y = 15000 + rnd() * 13000; }   /* a jump: a new reach */
    else { ps.x += (rnd() - 0.5) * 160; ps.y += (rnd() - 0.5) * 160; }
    const g = room._wheelMonsterGrid(monsters);
    const a = room._wheelInterest(walk, ps, monsters);
    const b = room._wheelInterest(grid, ps, monsters, g);
    const pairs = [['seen', ids(a.seen), ids(b.seen)], ['entered', ids(a.entered), ids(b.entered)], ['list', ids(a.list), ids(b.list)], ['kept', ids(walk._wheelSeen), ids(grid._wheelSeen)]];
    for (const [what, x, y] of pairs) if (x !== y) { same = false; if (!firstDiff) firstDiff = { t, what, walk: x.slice(0, 200), grid: y.slice(0, 200) }; }
    seenSome += a.seen.size; enteredSome += a.entered.size;
  }
  check('5a the grid gives the same monsters in reach, the same new ones and the same order as walking all of them', same, firstDiff);
  check('5b ... with monsters in reach and coming into reach on the way', seenSome > 1000 && enteredSome > 50, { seenSome, enteredSome });
  const off = room._wheelInterest({}, { x: Infinity, y: 21000 }, monsters, room._wheelMonsterGrid(monsters));
  check('5c a position that is not finite reaches nothing (and returns)', off.seen.size === 0 && off.list.length === 0);
  /* v2.3.3201: the squares' keys are numbers, good to 2^20 squares each way;
     past that (no Wheel is that big) the grid steps aside for the full walk */
  const far = monsters.concat([{ id: 'gfar', x: 1e12, y: 21000 }]);
  const gFar = room._wheelMonsterGrid(far);
  const a2 = room._wheelInterest({}, { x: 21500, y: 21500 }, far);
  const b2 = room._wheelInterest({}, { x: 21500, y: 21500 }, far, gFar);
  check('5d a monster past the keys\' reach: no grid, and the full walk\'s answer', gFar.cells === null
    && ids(a2.list) === ids(b2.list) && a2.list.length > 0, { cells: gFar.cells === null, a: a2.list.length, b: b2.list.length });
  const pFar = { x: 3e9, y: 21000 };
  const nearFar = monsters.concat([{ id: 'gfar2', x: 3e9 + 100, y: 21000 }]);
  const a3 = room._wheelInterest({}, pFar, nearFar);
  const b3 = room._wheelInterest({}, pFar, nearFar, room._wheelMonsterGrid(nearFar));
  check('5e a player past the keys\' reach: the full walk\'s answer', ids(a3.list) === ids(b3.list) && a3.list.length === 1, { a: ids(a3.list), b: ids(b3.list) });
}

/* ── 5f. v2.3.3242: the cheaper interest gives the old answer, exactly ───
   The code before v2.3.3242, copied (the full walk, which 5a holds the old
   grid path to): a crowd of players -- most in the same few squares, as the
   town is -- walking among moving monsters, a new grid each tick as tick.js
   builds it and every player asking it in turn, so its kept answers are
   shared; every player's seen, entered and list, in order, every tick. */
function interestBefore3242(session, ps, monsters) {
  const prev = session._wheelSeen || null;
  const seen = new Set(), entered = new Set(), list = [];
  const rIn2 = WHEEL.INTEREST_R * WHEEL.INTEREST_R, rOut2 = WHEEL.INTEREST_OUT * WHEEL.INTEREST_OUT;
  for (const m of monsters) {
    const dx = m.x - ps.x, dy = m.y - ps.y, d2 = dx * dx + dy * dy;
    const had = !!(prev && prev.has(m.id));
    if (d2 <= rIn2 || (had && d2 <= rOut2)) {
      seen.add(m.id);
      list.push(m);
      if (!had) entered.add(m.id);
    }
  }
  session._wheelSeen = seen;
  return { seen, entered, list };
}
{
  const room = new GameRoom(mockState(), mockEnv);
  const monsters = [];
  for (let i = 0; i < 420; i++) monsters.push({ id: 'h' + i, x: 15000 + rnd() * 13000, y: 15000 + rnd() * 13000 });
  monsters.push({ id: 'hnan', x: NaN, y: 21000 });
  const players = [];
  for (let i = 0; i < 40; i++) {
    const town = i < 28;   /* 70% in a few squares round the square, as the town */
    players.push({ ps: { x: town ? 21500 + (rnd() - 0.5) * 900 : 15000 + rnd() * 13000, y: town ? 21700 + (rnd() - 0.5) * 900 : 15000 + rnd() * 13000 },
      before: {}, now: {} });
  }
  players.push({ ps: { x: NaN, y: 21000 }, before: {}, now: {} });   /* a player at no place */
  const ids = (it) => JSON.stringify([...it].map((v) => (typeof v === 'string' ? v : v.id)));
  let same = true, firstDiff = null, seen = 0, entered = 0, shared = 0, asked = 0;
  for (let t = 0; t < 300; t++) {
    for (const m of monsters) if (Number.isFinite(m.x)) { m.x += (rnd() - 0.5) * 90; m.y += (rnd() - 0.5) * 90; }
    for (const p of players) {
      if (!Number.isFinite(p.ps.x)) continue;
      if (rnd() < 0.01) { p.ps.x = 15000 + rnd() * 13000; p.ps.y = 15000 + rnd() * 13000; }   /* a jump */
      else { p.ps.x += (rnd() - 0.5) * 120; p.ps.y += (rnd() - 0.5) * 120; }
    }
    const g = room._wheelMonsterGrid(monsters);   /* a new grid a tick, as tick.js */
    for (const p of players) {
      const a = interestBefore3242(p.before, p.ps, monsters);
      const b = room._wheelInterest(p.now, p.ps, monsters, g);
      const pairs = [['seen', ids(a.seen), ids(b.seen)], ['entered', ids(a.entered), ids(b.entered)], ['list', ids(a.list), ids(b.list)],
        ['kept', ids(p.before._wheelSeen), ids(p.now._wheelSeen)]];
      for (const [what, x, y] of pairs) if (x !== y) { same = false; if (!firstDiff) firstDiff = { t, what, before: x.slice(0, 200), now: y.slice(0, 200) }; }
      seen += a.seen.size; entered += a.entered.size;
    }
    asked += players.length;
    shared += g.near ? players.length - g.near.size : 0;
  }
  check('5f the cheaper interest (v2.3.3242) gives the old answer for every player, every tick: seen, entered, list, in order', same, firstDiff);
  check(`5g ... with monsters in reach (${seen}) and coming into reach (${entered}) on the way, and players sharing the grid's answer (${shared} of ${asked} asks)`,
    seen > 50000 && entered > 500 && shared > asked * 0.5, { seen, entered, shared, asked });
  const r1 = room._wheelInterest({}, { x: 21500, y: 21500 }, monsters, room._wheelMonsterGrid(monsters));
  const r2 = room._wheelInterest({ _wheelSeen: new Set(r1.seen) }, { x: 21500, y: 21500 }, monsters, room._wheelMonsterGrid(monsters));
  check('5h nothing new in reach: an empty `entered`, and the shared empty set is still empty after it all', r2.entered.size === 0 && r2.seen.size === r1.seen.size);
}

/* ── 6. v2.3.7191: a frame TAKEN from the tick's cache is the taker's own ──
   Since v2.3.7183 the v2 phones in the Wheel with nothing of their own in a
   tick take ONE frame between them (tick.js: the keys `|*n`, and `|*f` on a
   far send); a phone with monsters changing in its reach, or with its own
   list of the players near it, is still on its own (`|u:` and its id).
   Section 1's comparison was made only for the phone a frame was BUILT for,
   and section 1's room never makes a shared Wheel key at all: every tick of
   it has a mover far from somebody (counted at f8d47720: 8,400 frames built
   for one phone each, not one shared).  So no test compared what the other
   phones took, and a part that is one phone's own put under a shared key
   would have gone to the rest with section 1 green.  tick.js now compares
   every frame taken as well, and counts them (`verify.taken`).

   Four v2 phones in the Wheel and nobody else, so a frame taken here IS one
   of the Wheel's shared ones.  `a` and `b` stand in the middle of the town,
   no monster in reach; `ma` and `mb` out by its edge on either side, each
   among monsters, each near one of the two and far from the other.  A
   monster by each of them is marked changed before every tick but the last
   (where the monsters are held still), so nothing here waits on what the
   monsters choose to do.

   BREAK PROOFS, each tried 2026-12-08 on a copy of tick.js, one clause of
   the key's rule taken out at a time (`noMonDelta && (!plan || plan.far)`,
   `noMonDelta` being "nothing new in reach, and nothing changed in reach"):
   - the players clause (`&& (!plan || plan.far)` dropped): FAIL 6a, 6c --
     `b` took the frame built for `a` and heard `ma`.
   - the changed-monsters clause (`noMonDelta` as `interest.entered.size ===
     0` alone): FAIL 6a, 6b, 6d -- `ma` and `mb` took `a`'s frame and heard
     nothing of their monsters.
   - the new-in-reach clause (`interest.entered.size === 0 &&` dropped): FAIL
     6a, 6e.  No other suite held this one, before or after (fourteen were
     tried: the six more that set `_tickShareVerify`, and eight that tick a
     room in the Wheel or name its interest).
   - tick.js's `else if (verify)` branch taken out: FAIL 6b, 6d (no frame is
     counted as taken).
   With the comparison as it was before v2.3.7191 and sections 1 to 5 alone,
   each of the three clauses could go and this suite stayed green, 23 of 23. */
{
  const { room, tickFn } = await makeRoom();
  /* every step goes out: steady-movers would rightly hold a small one on its
     line (steadymovers.js; far-players.test does the same) */
  room._liveFlags = { steadymovers: false };
  const D = 400, R = D + FAR_PLAYERS.NEAR_R - 100;   /* `ma` is near `a` (R - D) and far from `b` (R + D) */
  const P = {};
  for (const [k, dy] of [['a', D], ['b', -D], ['ma', R], ['mb', -R]]) {
    P[k] = await join(room, 'tk' + k, { pv: 2 });
    await move(room, P[k], WHEEL_CENTRE[0], WHEEL_CENTRE[1] + dy, 'wheel');
  }
  const verify = { checked: 0, mismatched: 0, first: null };
  room._tickShareVerify = verify;
  const reach = (p) => [...([...room.sessions.values()].find((s) => s.id === p.id)._wheelSeen || [])];
  /* one tick with a line of chat in it: what each phone got, how many frames
     were built and how many taken */
  const step = (stir = true) => {
    if (stir) for (const p of [P.ma, P.mb]) room._markMonsterDirty('wheel', reach(p)[0]);
    room.eventBuffer.push({ type: 'chat', from: P.a.id, payload: { id: P.a.id, name: 'S', text: 'line', color: '' } });
    for (const k in P) P[k].ws.sent.length = 0;
    const built = verify.checked, taken = verify.taken || 0;
    tickFn();
    const got = {};
    for (const k in P) got[k] = P[k].ws.sent.map((s) => JSON.parse(s)).find((d) => d.type === 'tick') || {};
    return { built: verify.checked - built, taken: (verify.taken || 0) - taken, got, hears: (k) => Object.keys(got[k].players || {}).join() };
  };
  tickFn();   /* the roster's tick: each phone has now seen what is in its reach */
  const quiet = step();
  await move(room, P.ma, P.ma.x + 3, P.ma.y, 'wheel');
  await move(room, P.mb, P.mb.x + 3, P.mb.y, 'wheel');
  const both = step();
  room._liveFlags = { steadymovers: false, far_ms: 100 };
  room._farLastAt = 0;   /* the last far send long ago: one is due, with `ma`'s step in it */
  await move(room, P.ma, P.ma.x + 3, P.ma.y, 'wheel');
  const far = step();
  /* the monsters hold still for one tick, so not one of the Wheel's has
     changed, and `b` steps to where the one nearest it is just in its reach */
  room._liveFlags = { steadymovers: false };
  room._tickMonsters = () => {};
  const off = (m) => Math.hypot(m.x - P.b.x, m.y - P.b.y);
  const m0 = room._ensureZoneMonsters('wheel').reduce((n, m) => (off(m) < off(n) ? m : n));
  const part = 1 - (WHEEL.INTEREST_R - 20) / off(m0);   /* of the way to it: 20 px inside the reach */
  await move(room, P.b, P.b.x + (m0.x - P.b.x) * part, P.b.y + (m0.y - P.b.y) * part, 'wheel');
  const still = step(false);
  check('6a no frame differed from the old build for its phone, built or TAKEN', verify.mismatched === 0, verify.first);
  check('6b a quiet tick: `a` and `b` take one frame between them; the two among monsters are on their own, and theirs carry their monsters',
    quiet.built === 3 && quiet.taken === 1 && !!quiet.got.a.events && !!quiet.got.b.events && !quiet.got.a.monsters && !quiet.got.b.monsters && !!quiet.got.ma.monsters && !!quiet.got.mb.monsters,
    { built: quiet.built, taken: quiet.taken, a: Object.keys(quiet.got.a), b: Object.keys(quiet.got.b), ma: Object.keys(quiet.got.ma), mb: Object.keys(quiet.got.mb) });
  check('6c `ma` and `mb` both step: `a` hears only `ma` and `b` only `mb`, each in a frame of its own (none taken)',
    both.built === 4 && both.taken === 0 && both.hears('a') === P.ma.id && both.hears('b') === P.mb.id,
    { built: both.built, taken: both.taken, a: both.hears('a'), b: both.hears('b') });
  check('6d a far send (`far_ms`): `b`, far from `ma`, hears it in the frame it takes from `a`',
    far.built === 3 && far.taken === 1 && far.hears('a') === P.ma.id && far.hears('b') === P.ma.id,
    { built: far.built, taken: far.taken, a: far.hears('a'), b: far.hears('b') });
  check('6e a tick on which no monster changed, and one comes into `b`\'s reach: `b` is sent it, and nobody else any monster',
    ((still.got.b.monsters || {}).wheel || []).some((m) => m.id === m0.id) && !still.got.a.monsters && !still.got.ma.monsters && !still.got.mb.monsters,
    { built: still.built, taken: still.taken, a: Object.keys(still.got.a), b: Object.keys(still.got.b), ma: Object.keys(still.got.ma), mb: Object.keys(still.got.mb) });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all tick-share checks passed');
