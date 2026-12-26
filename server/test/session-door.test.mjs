/* ═══ v2.3.4830: THE SESSION DOOR (spec docs/specs/session-door.md; src/leave.js) ═══
 *
 * Every way a player's socket leaves goes through _playerLeaves(ws, why),
 * whose row in LEAVE_WAYS says which duties that way runs.  Step 1 changes
 * nothing a player sees:
 *   1. each way of leaving, played through its REAL entry point (the
 *      runtime's close and error, the AFK sweep, the flood close, the kick,
 *      the device refusal, the reset, a takeover, a takeover mid-fight),
 *      runs exactly the duties it ran before the door, in the same order.
 *      The lists below were recorded by this same play against the code
 *      before v2.3.4830 (the PR says how) -- they are the "before";
 *   2. the session's phase: 'open', then 'joined', then 'gone'; a second
 *      leave of the same socket runs no duty twice;
 *   3. ONE DOOR: a scan of server/src fails a new caller of webSocketClose, a
 *      `sessions.delete` outside leave.js, a leave duty called from anywhere
 *      else, a player_leave sent from anywhere but the door and the linger's
 *      end, and a way named by a caller that the table has not got (or a row
 *      nobody uses).  v2.3.6446 (sitting 59): an `id` written on ANY
 *      receiver outside leave.js unless ID names whose it is; a field that
 *      binds a session to its player (id, phase) put on a session got from
 *      the map (get, a loop, values, forEach) unless BOUND lists it; the map
 *      handed where the scan cannot follow it (the allow list).
 *      Break: `s.id = null;` in admin.js _floodTallyLeave (s from
 *      `this.sessions.get(ws)`) -> FAIL 3 (plants-scans.json).
 *      v2.3.7191: a write of the map, or of an id on a thing already there,
 *      in ANY file (leave.js too), with no reset of the session index
 *      (index.js _sessionIndex, v2.3.7183) on its line or the two after,
 *      unless NEEDS_NONE says why; and the index's two cases, played with
 *      the resets and without (the note and its break proofs are at the
 *      checks).
 */
import { readFileSync } from 'node:fs';
import { SRC_DIR, srcFiles } from './src-walk.mjs';
import { doorWrites, doorCalls, visit, fnName, where as whereW } from '../../tools/guards/lib/writesOf.mjs';   /* v2.3.6441: the scan reads the syntax tree (card DG PR 2) */
import { GameRoom } from '../src/index.js';
import { LEAVE_WAYS } from '../src/leave.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { WHEEL_CENTRE } from '../src/wheelspawns.js';

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

let T = 1_950_000_000_000;
Date.now = () => T;
Math.random = () => 0.5;

function makeState() {
  const store = new Map();
  const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  return {
    _store: store,
    storage: {
      get: async (k) => copy(store.get(k)),
      put: async (k, v) => { store.set(k, copy(v)); },
      list: async () => new Map(),
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs() { return { sent: [], closed: null, send(s) { this.sent.push(JSON.parse(s)); }, close(c, r) { this.closed = { code: c, reason: r }; } }; }
const settle = () => new Promise((r) => setTimeout(r, 5));
const NML = { x: WHEEL_CENTRE[0] + 9000, y: WHEEL_CENTRE[1], z: WHEEL_ZONE };   /* No man's land */
const TOWN = { x: 50, y: 50, z: 'town' };

async function join(room, id, data) {
  const ws = fakeWs();
  room.sessions.set(ws, { phase: 'open', id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: T });
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5],
    device: { id: 'sdphone', env: 'e1' }, data: Object.assign({}, NML, data || {}) }));
  await settle();
  if (room.tickInterval) { clearInterval(room.tickInterval); room.tickInterval = null; }
  return ws;
}

/* The duties, spied on the room itself (an own property shadows the
   prototype's), each calling through.  The `save` is the leaver's own. */
const SPIES = {
  _lingerOnClose: 'linger', _sparOnLeave: 'spar', _drOnClose: 'daily', _placeRemember: 'body',
  _duelOnDisconnect: 'duel', _trade2OnDisconnect: 'trade', _partyOnDisconnect: 'party',
  _botfpFlush: 'botfp', _clearPvpConsent: 'consent', _chatModOnClose: 'mute',
};
function spy(room, who) {
  const log = [];
  for (const [m, tag] of Object.entries(SPIES)) {
    const orig = room[m];
    if (typeof orig !== 'function') continue;
    room[m] = function (...a) { const id = a[0] && typeof a[0] === 'object' ? a[0].id : a[0]; if (id === who) log.push(tag); return orig.apply(this, a); };
  }
  const save = room._saveRpg;
  room._saveRpg = function (id, ...a) { if (id === who) log.push('save'); return save.call(this, id, ...a); };
  const bc = room.broadcastAll;
  room.broadcastAll = function (msg, ...a) {
    if (msg && msg.type === 'player_leave' && msg.id === who) log.push('leave');
    if (msg && msg.type === 'player_count') log.push('count');
    return bc.call(this, msg, ...a);
  };
  return log;
}

const ID = 'bp_sd_x', WIT = 'bp_sd_w';
/* a fresh room: the leaver and a witness (so the room never empties) */
async function setup(fight) {
  const room = new GameRoom(makeState(), mockEnv);
  await join(room, WIT, { x: NML.x + 60 });
  const ws = await join(room, ID, fight ? null : TOWN);
  const ps = room.playerState[ID];
  ps._regenDirty = true;   /* something unsaved: the close's flush runs */
  if (fight) {
    ps.z = WHEEL_ZONE; ps.x = NML.x + 40; ps.y = NML.y; ps.dead = false; ps.dying = false; ps._zoneEntryGraceUntil = 0;
    room._notePvpExchange(WIT, ID, T);
  }
  return { room, ws };
}

/* What each way ran before the door (recorded by this play against the
   code before v2.3.4830): every close-like way the same list, the takeover
   two duties, the fight takeover the close with the body kept. */
const CLOSE = ['linger', 'spar', 'save', 'daily', 'body', 'duel', 'trade', 'party', 'botfp', 'consent', 'mute', 'leave', 'count'];
const PLAYS = {
  close: async ({ room, ws }) => { await room.webSocketClose(ws); },
  error: async ({ room, ws }) => { room.webSocketError(ws); await settle(); },
  afk: async ({ room }) => { room.IDLE_TIMEOUT_MS = 1; for (const [, s] of room.sessions) if (s.id === ID) s.lastRecv = T - 10; else s.lastRecv = T + 1e9; room._tickPingAndAfk(T); await settle(); },
  flood: async ({ room, ws }) => { room._floodClose(ws, 4008, 'flood'); await settle(); },
  kick: async ({ room, ws }) => { await room._adminPutOut(ws, 4003, 'kick'); },
  device: async ({ room, ws }) => { await room._authPutOut(ws, 'device'); },
  reset: async ({ room }) => { await room._resetCharacterData(ID); await settle(); },
};
const EXPECT = {
  close: CLOSE, error: CLOSE, afk: CLOSE, flood: CLOSE, kick: CLOSE, device: CLOSE,
  /* the reset deletes the record first, so the close finds nothing dirty to save */
  reset: CLOSE.filter((t) => t !== 'save'),
};

/* ── 1. each way of leaving runs what it ran before ── */
for (const [why, play] of Object.entries(PLAYS)) {
  const env = await setup(false);
  const log = spy(env.room, ID);
  await play(env);
  await settle();
  check('1. ' + why + ': the duties, in order, as before the door', JSON.stringify(log) === JSON.stringify(EXPECT[why]), log);
  check('1. ' + why + ': the session is out of the map and the body out of the world',
    ![...env.room.sessions.values()].some((s) => s.id === ID) && !env.room.playerState[ID]);
}
/* the takeover: a second login outside a fight -- the bot summary and the
   save, nothing else (the trade lives on: TRAPS §162) */
{
  const env = await setup(false);
  const log = spy(env.room, ID);
  const ws2 = await join(env.room, ID, TOWN);
  const before = log.slice(0, log.indexOf('save') + 1);
  check('1. takeover: the bot summary, then the save, first', JSON.stringify(before) === '["botfp","save"]', log);
  for (const skipped of ['duel', 'trade', 'party', 'consent', 'mute', 'leave', 'daily', 'linger', 'spar'])
    check('1. takeover: skips ' + skipped + ' (as before the door)', !log.includes(skipped), log);
  check('1. takeover: the old socket is superseded, the new one holds the character',
    env.ws.closed && env.ws.closed.code === 1000 && env.room.sessions.get(ws2) && env.room.sessions.get(ws2).id === ID && !env.room.sessions.has(env.ws), env.ws.closed);
}
/* the fight takeover: a second login while the body is in a fight with
   another player -- the old session's real close, the body lingers */
{
  const env = await setup(true);
  const log = spy(env.room, ID);
  await join(env.room, ID, TOWN);
  const lingering = !!(env.room.playerState[ID] && env.room.playerState[ID].lingering);
  check('1. takeoverFight: the close ran, the body kept (no player_leave, no body out)',
    lingering && ['linger', 'duel', 'trade', 'party', 'botfp', 'consent', 'mute', 'count'].every((t) => log.includes(t)) && !log.includes('leave') && !log.includes('body'), { log, lingering });
  check('1. takeoverFight: the new login waits (linger_wait)', !env.room.sessions.has(env.ws));
}

/* ── 2. the phase ── */
{
  const room = new GameRoom(makeState(), mockEnv);
  await join(room, WIT);
  const ws = fakeWs();
  const s = { phase: 'open', id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: T };
  room.sessions.set(ws, s);
  check('2. a new socket is open', s.phase === 'open');
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id: ID, name: ID, phrase: 'p-' + ID, protocolVersion: 2, ws: [1, 5], device: { id: 'sdphone', env: 'e1' }, data: TOWN }));
  await settle();
  if (room.tickInterval) { clearInterval(room.tickInterval); room.tickInterval = null; }
  check('2. ...joined once the join names the character', s.phase === 'joined' && s.id === ID, s.phase);
  room.playerState[ID]._regenDirty = true;
  const log = spy(room, ID);
  /* two leaves at once (a kick while the runtime's close lands): the first
     is still awaiting its save when the second arrives */
  const a = room._adminPutOut(ws, 4003, 'kick');
  const b = room.webSocketClose(ws);
  await Promise.all([a, b]); await settle();
  check('2. ...gone, and two leaves at once run each duty once', s.phase === 'gone'
    && log.filter((t) => t === 'duel').length === 1 && log.filter((t) => t === 'leave').length === 1, log);
  /* a refusal before a character: the session dropped, nothing else */
  const ws3 = fakeWs();
  room.sessions.set(ws3, { phase: 'open', id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: T });
  room._playerLeaves(ws3, 'refused');
  check('2. a refusal drops the session at once', !room.sessions.has(ws3));
  /* v2.3.4921: a refusal reaching a session that HAS joined (two joins on one
     socket, the second refused by the account check after the first was in)
     runs the full leave: the body goes and everyone is told */
  {
    const ID4 = 'bp_sd_refj';
    const ws4 = fakeWs();
    room.sessions.set(ws4, { phase: 'open', id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: T });
    await room.webSocketMessage(ws4, JSON.stringify({ type: 'join', id: ID4, name: 'R', phrase: 'p-' + ID4, ws: [1, 5], data: { x: 0, y: 0, z: 'wheel' } }));
    await settle();
    if (room.tickInterval) { clearInterval(room.tickInterval); room.tickInterval = null; }
    const joined = room.sessions.get(ws4) && room.sessions.get(ws4).phase === 'joined' && !!room.playerState[ID4];
    room._verifyRefuse(ws4);
    await settle();
    check('2. a refusal of a session that has joined takes its body out of the world',
      joined && !room.sessions.has(ws4) && !room.playerState[ID4], { joined, body: !!room.playerState[ID4] });
    /* the switch: the session dropped only, the old way (the body stands) */
    const ID5 = 'bp_sd_refk';
    const ws5 = fakeWs();
    room.sessions.set(ws5, { phase: 'open', id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: T });
    await room.webSocketMessage(ws5, JSON.stringify({ type: 'join', id: ID5, name: 'K', phrase: 'p-' + ID5, ws: [1, 5], data: { x: 0, y: 0, z: 'wheel' } }));
    await settle();
    if (room.tickInterval) { clearInterval(room.tickInterval); room.tickInterval = null; }
    const keep = room._liveFlags;
    room._liveFlags = Object.assign({}, keep || {}, { refusejoined: false });
    room._verifyRefuse(ws5);
    await settle();
    room._liveFlags = keep;
    check('2. `refusejoined: false`: the session dropped only, the body left standing (the old way)',
      !room.sessions.has(ws5) && !!room.playerState[ID5]);
    delete room.playerState[ID5];
  }
  let threw = false;
  try { room._playerLeaves(fakeWs(), 'nosuchway'); } catch (e) { threw = true; }
  check('2. a way the table has not got throws', threw);
}

/* ── 3. ONE DOOR: the scan ── */
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
const dir = SRC_DIR;
const files = srcFiles();   /* v2.3.5060: in depth, a folder's files too (src-walk.mjs) */
const raw = Object.create(null);
const code = Object.create(null);
for (const f of files) {
  raw[f] = readFileSync(new URL(f, dir), 'utf8');
  code[f] = strip(raw[f]);
}
function where(re, allow) {
  const out = [];
  for (const f of files) {
    const lines = code[f].split('\n');
    lines.forEach((ln, i) => { if (re.test(ln) && !allow(f, ln)) out.push(f + ':' + (i + 1)); });
  }
  return out;
}
const isDef = (ln) => /^\s*(async\s+)?\w+\([^)]*\)\s*\{/.test(ln);
{
  /* v2.3.7440. Nine full call scans hit the switch runner's three-minute limit.
     Keep webSocketClose global. Only the other eight are allowed in leave.js. */
  const hooks = ['_duelOnDisconnect', '_trade2OnDisconnect', '_partyOnDisconnect', '_chatModOnClose', '_drOnClose', '_lingerOnClose', '_sparOnLeave'];
  const refs = doorCalls(raw, {
    names: ['webSocketClose', ...hooks, '_playerLeaves'],
    road: args => args[1] || null,  /* used only by the _playerLeaves check */
  });
  const allRefs = [...refs.calls, ...refs.odd];
  const outside = name => ref => ref.name === name && ref.file !== 'leave.js';
  const bad = allRefs.filter(ref => ref.name === 'webSocketClose').map(whereW);
  check('3. nothing calls webSocketClose: every way of leaving names its row (leave.js)', bad.length === 0, bad);
  const del = where(/sessions\.delete\(/, (f) => f === 'leave.js');
  check('3. a session leaves the map only through the door', del.length === 0, del);
  /* v2.3.6441 (card DG PR 2): read off the syntax tree, however it is
     spelled: the map changed or made again (`this.sessions.clear()`,
     `this.sessions = new Map([...].filter(...))`, plants3 LEAVE-1, LEAVE-3),
     a body deleted from the room in place, a session's id put back to
     nobody (plants3 LEAVE-2).  Each place that is not the door's, by file,
     function and count. */
  const MAP = [
    { file: 'index.js', fn: 'constructor', field: 'sessions', n: 1, why: 'the room makes its map of sessions' },
    { file: 'index.js', fn: 'fetch', field: 'sessions', n: 1, why: 'a new socket\'s session is put in the map (`.set`), phase open' },
  ];
  /* v2.3.6446 (sitting 59): THE ALLOW LIST on the map too (writesOf
     opts.handout): the map appears outside leave.js only as a read (`.get`,
     `.has`, `.size`, a loop, a copy of its entries), a test or a name the
     scan follows; the map itself handed to a function, returned or put into
     an object or a list written out is RED (none today) */
  const MAP_SCAN = { skip: ['leave.js'], fields: ['sessions'], containers: ['sessions'], shallow: ['sessions'], handout: { doors: ['_playerLeaves'], objects: [] } };
  const m = doorWrites(raw, { ...MAP_SCAN, listed: MAP });   /* v2.3.6441 (sitting 58): a session's own field is no write of the map */
  check('3. the map of sessions is changed or made again only by the door (leave.js) and the two places listed, however it is spelled', m.found.length === 0, m.found.map(whereW));
  check('3. ...each listed place still holds its count', m.stale.length === 0, m.stale);
  {
    const outs = (t) => doorWrites({ 'x.js': 'export const x = {\n  _a(ws, f) {\n' + t + '\n  },\n};' }, MAP_SCAN).found.filter((w) => w.out).length;
    check('3. ...ALLOW LIST: the map handed to a function, returned, put into an object or a list, is red',
      outs('sweep(this.sessions);') && outs('return this.sessions;') && outs('const o = { all: this.sessions }; f(o);') && outs('const s = this.sessions; this._tidy(s);'));
    check('3. ...and its reads are not: a session got, a loop, a copy of its entries, a size',
      outs('const s = this.sessions.get(ws); if (this.sessions.has(ws) && this.sessions.size > 1) f(s);\nfor (const [w, ss] of this.sessions) f(w, ss);\nconst all = [...this.sessions.values()]; f(all);') === 0);
  }
  /* v2.3.6446 (sitting 59: `s.id = null` with `s = this.sessions.get(ws)`
     in admin.js stayed green -- the scan kept only receivers NAMED
     `session|sess`, a pattern of text).  A write of `id` on ANY receiver
     outside leave.js is red unless a row below says whose id it is (a
     session's is the join's alone); and a write of a field that binds a
     session to its player (`id`, `phase`: what join.js names and leave.js
     ends) on a session got from the map -- `.get`, a loop, `.values()`,
     `forEach`, or under a key the tree cannot know -- is red unless listed. */
  const I = (file, fn, why) => ({ file, fn, field: 'id', n: 1, why });
  const ID = [
    I('join.js', '_handleJoin', 'the join names the session\'s player'),
    I('elemental.js', 'applyElementStatus', 'a monster\'s element status written out with its own id (a status, never a session)'),
    I('elemental.js', 'applySmoulder', 'v2.3.6984: the smoulder, a status written out with its own id (a status, never a session)'),
    { ...I('emotes.js', '_sanitizeEmoteRelay', 'an emote relay\'s payload names its sender (a message, never a session)'), n: 2 },
    I('gathering.js', '_strikeSnapBack', 'the session\'s proof note names the NODE struck (`_proofDirty: { id: n.id }`), never the session\'s id'),
    I('gathering.js', '_handleNodeStrike', 'the same note, at the strike'),
    I('index.js', '_sanitizeChatRelay', 'a chat relay\'s payload names its sender (a message)'),
    I('leaderboard.js', 'markGone', 'a leaderboard row of a deleted character renamed gone (a row, never a session)'),
    I('relay.js', '_relayBuild', 'a relay rebuilt in the sender\'s name (a message)'),
  ];
  const ids = doorWrites(raw, { skip: ['leave.js'], fields: ['id'], listed: ID });
  check('3. an `id` is written outside leave.js only where ID says whose it is (a session\'s: the join\'s alone), on ANY receiver', ids.found.length === 0 && ids.stale.length === 0, { found: ids.found.map(whereW), stale: ids.stale });
  const BIND = ['id', 'phase'];
  const BIND_SCAN = { skip: ['leave.js'], containers: ['sessions'], getters: ['get'], keep: (w) => w.inside && w.key !== undefined && (w.key === null || w.key.some((k) => BIND.includes(k))) };
  const BOUND = [
    { file: 'persistence.js', fn: '_sendPlayerState', field: 'sessions', n: 1, why: 'the session\'s cache of what it was last sent (`lastPlayerStateSent`), a key a field of the player\'s state' },
    { file: 'persistence.js', fn: '_resendPlayerState', field: 'sessions', n: 1, why: 'the same cache forgotten, a field at a time' },
  ];
  const bound = doorWrites(raw, { ...BIND_SCAN, listed: BOUND });
  check('3. a field that binds a session to its player (id, phase) is never put on a session got from the map (get, a loop, values, forEach) outside leave.js', bound.found.length === 0 && bound.stale.length === 0, { found: bound.found.map(whereW), stale: bound.stale });
  {
    const put = (t) => doorWrites({ 'x.js': 'export const x = {\n  _a(ws, f) {\n' + t + '\n  },\n};' }, BIND_SCAN).found.length;
    check('3. ...planted: `s.id = null` (the review\'s, admin.js), a phase put in a loop, through values(), forEach, Object.assign, a key the tree cannot know',
      put('const s = this.sessions && this.sessions.get(ws);\nif (s) s.id = null;') && put('for (const [, s] of this.sessions) s.phase = \'gone\';') && put('for (const s of this.sessions.values()) s.id = null;')
      && put('this.sessions.forEach((s) => { s.phase = \'open\'; });') && put('Object.assign(this.sessions.get(ws), { id: null });') && put('const s = this.sessions.get(ws); s[f] = null;')
      && put('const s = this.sessions.get(ws); s.lastPing = 1; s.data.x = 2;') === 0);
  }
  /* ═══ v2.3.7191: THE SESSION INDEX IS RIGHT ONLY BY THE RESETS BESIDE ITS WRITERS ═══
     v2.3.7183 put an index in front of _sessionById and _wsBySessionId
     (index.js _sessionIndex) and called it self-validating.  It is not: its
     own checks see another map, another size, a socket that had no id when
     the index was made and has one now, and a hit whose socket has gone.
     They do not see a session NAMED while the map is the size it was (a
     socket opened since, that joins as another closes): nothing looks at a
     miss again, so that lookup answers null, or the OLDER socket of the id.
     In the room that is a send to one player that goes nowhere or to the
     socket that was replaced (their player_state, a trade's or a duel's
     other side, a kill's credit).  Nothing was wrong yet (the review of
     2026-12-07, A1): the one write of a session's id (join.js) and the three
     deletes (leave.js) each null the index on their next line.  But nothing
     held a NEW writer to it, and the checks above send its author to their
     lists, never to the index.  So:
       - every write of the map, and every write of an `id` on a thing that is
         already there, in EVERY file (the door's own too), found on the
         syntax tree however it is spelled, has the reset on its line or one
         of the two after, or NEEDS_NONE says why it needs none (by file,
         function and count).  An object written out with an id of its own
         (`x.note = { id }`) is a new thing: it becomes a session only through
         the map's `.set`, which is held here;
       - the two cases the review ran are played on the room's own three
         methods, with the resets and without.  WITHOUT is the documented
         limit: if that line goes red because the index has learned to see
         these, the guard above, this case and the index's comment change
         together.
     BREAK PROOFS, tried 2026-12-07 on a copy: join.js's reset taken out ->
     FAIL "resets the session index" (join.js:939); leave.js's last reset
     commented out -> the same FAIL (leave.js:300); fetch's `id: null` as
     `id: 'x'` -> FAIL "with NO id"; `_sessionIndex` made to build on every
     call -> FAIL "WITHOUT them" (the limit is live). */
  {
    const RESET = /\._wsByIdCache = (?:\w+\._firstWsByIdCache = \w+\._wsByIdUnjoined = )?null;/;
    const NEEDS_NONE = [
      { file: 'index.js', fn: 'constructor', n: 1, why: 'the room makes its map before any index: the index keeps the map it was made from, and another map is never taken for it' },
      { file: 'index.js', fn: 'fetch', n: 1, why: 'a new socket\'s session goes in with NO id (held below): no lookup answers it, and the map is one longer than the index knew, which only a delete (with its reset) undoes' },
      { file: 'leaderboard.js', fn: 'markGone', n: 1, why: 'a leaderboard row of a deleted character renamed gone (a row, never a session)' },
      { file: 'relay.js', fn: '_relayBuild', n: 1, why: 'a relay rebuilt in the sender\'s name (a message, never a session)' },
    ];
    const KNOWN = ['join.js _handleJoin', 'leave.js _leaveRun', 'leave.js _playerLeaves', 'leave.js done'];
    const MAPW = { fields: ['sessions'], containers: ['sessions'], shallow: ['sessions'] };
    /* `text`: the sources with their comments blanked (a reset in a comment is no reset) */
    const near = (text, ws) => ws.filter((w) => !w.out && !/^assign \{/.test(w.how))
      .map((w) => ({ ...w, reset: RESET.test(text[w.file].split('\n').slice(w.line - 1, w.line + 2).join('\n')) }));
    /* outside the door the two scans above read them already (`m`, `ids`: their `writes` are every one seen); the door's own file is read here */
    const inDoor = { 'leave.js': raw['leave.js'] };
    const all = near(code, [...m.writes, ...ids.writes, ...doorWrites(inDoor, MAPW).writes, ...doorWrites(inDoor, { fields: ['id'] }).writes]);
    const row = (w) => NEEDS_NONE.find((r) => r.file === w.file && r.fn === w.fn);
    const bare = all.filter((w) => !w.reset && !row(w));
    check('3. a write of the map of sessions, or of an `id` on a thing already there, resets the session index on its line or the two after (`this._wsByIdCache = null`, index.js _sessionIndex), or NEEDS_NONE says why it needs none', bare.length === 0, bare.map(whereW));
    const resets = all.filter((w) => w.reset).map((w) => w.file + ' ' + w.fn);
    const stale = NEEDS_NONE.filter((r) => all.filter((w) => !w.reset && row(w) === r).length !== r.n).map((r) => r.file + ' ' + r.fn);
    check('3. ...the known four still reset (the join\'s name, the door\'s three deletes), and each exception still holds its count', KNOWN.every((k) => resets.includes(k)) && stale.length === 0, { resets, stale });
    check('3. ...and a new socket\'s session still goes into the map with NO id (the reason its `.set` needs no reset)', /this\.sessions\.set\(server, \{ phase: 'open',\s*id: null,/.test(code['index.js']));
    {
      const put = (t) => { const src = { 'x.js': 'export const x = {\n  _a(ws, s, id) {\n' + t + '\n  },\n};' }; return near({ 'x.js': strip(src['x.js']) }, [...doorWrites(src, MAPW).writes, ...doorWrites(src, { fields: ['id'] }).writes]).filter((w) => !w.reset).length; };
      const R = '\nthis._wsByIdCache = null;';
      check('3. ...planted: a delete, a set, a clear, an alias\'s delete, `s.id = id`, Object.assign, `delete s.id` with no reset; a reset in a comment, or three lines down; each is red, and green with the reset beside it',
        put('this.sessions.delete(ws);') && put('this.sessions.set(ws, { id });') && put('this.sessions.clear();') && put('const all = this.sessions; all.delete(ws);')
        && put('s.id = id;') && put('Object.assign(s, { id });') && put('delete s.id;')
        && put('this.sessions.delete(ws);\n/* this._wsByIdCache = null; */') && put('s.id = id;\n// this._wsByIdCache = null;') && put('s.id = id;\nf();\nf();' + R)
        && put('this.sessions.delete(ws);\nthis._wsByIdCache = this._firstWsByIdCache = this._wsByIdUnjoined = null;') === 0 && put('s.id = id;' + R) === 0 && put('Object.assign(s, { id });' + R) === 0
        && put('const o = {}; o.note = { id };') === 0);
    }
    /* the two cases, on the room's own three methods (no room is made): a socket is opened with no id (fetch),
       named (join.js) and closed (leave.js), each with its reset or, for the limit, without */
    const P = GameRoom.prototype;
    const indexCases = (withResets) => {
      const r = { sessions: new Map(), _sessionIndex: P._sessionIndex, _sessionById: P._sessionById, _wsBySessionId: P._wsBySessionId };
      const open = () => { const ws = fakeWs(); r.sessions.set(ws, { id: null }); return ws; };
      const name = (ws, id) => { r.sessions.get(ws).id = id; if (withResets) r._wsByIdCache = null; return ws; };
      const close = (ws) => { r.sessions.delete(ws); if (withResets) r._wsByIdCache = r._firstWsByIdCache = r._wsByIdUnjoined = null; };
      /* (a) a socket opened after the index was made joins as another closes: the map the same size */
      name(open(), 'a'); const shut = name(open(), 'b');
      r._wsBySessionId('a');
      const late = open(); close(shut); name(late, 'c');
      const a = { ws: r._wsBySessionId('c') === late, session: r._sessionById('c') === r.sessions.get(late) };
      /* (b) ...and it joins under an id an older socket still holds: the LAST one wins (v2.3.702) */
      const old = name(open(), 'p'); const other = name(open(), 'x');
      r._wsBySessionId('p');
      close(other); const fresh = name(open(), 'p');
      const got = r._wsBySessionId('p');
      return { a, lastWins: got === fresh, older: got === old };
    };
    const withR = indexCases(true), without = indexCases(false);
    check('3. ...played WITH the resets: a socket that joins as another closes is found by both lookups, and the last socket of an id wins (v2.3.702)', withR.a.ws && withR.a.session && withR.lastWins, withR);
    check('3. ...and WITHOUT them (the limit the resets are there for): the index\'s own checks do not see it, the lookups answer nobody and the OLDER socket', !without.a.ws && !without.a.session && without.older, without);
  }
  const BODY = { 'join.js _handleJoin': 'a join whose record could not be read takes its body back', 'linger.js _lingerEnd': 'the end of a lingering body (its session left before)', 'persistence.js _resetCharacterData': 'the owner\'s reset of a character, its session gone', 'spar.js _sparRemove': 'a sparring CLONE, never a session' };
  const gone = [];
  for (const f of files) {
    if (f === 'leave.js') continue;
    visit(raw[f], { UnaryExpression(path) {
      const a = path.node.argument;
      if (path.node.operator !== 'delete' || (a.type !== 'MemberExpression' && a.type !== 'OptionalMemberExpression')) return;
      const o = a.object;
      if ((o.type === 'MemberExpression' || o.type === 'OptionalMemberExpression') && !o.computed && o.property.name === 'playerState') gone.push(f + ' ' + fnName(path));
    } });
  }
  check('3. a body leaves playerState only through the door and the places listed (BODY), once each', JSON.stringify(gone.sort()) === JSON.stringify(Object.keys(BODY).sort()), gone);
  for (const m of hooks) {
    const bad2 = allRefs.filter(outside(m)).map(whereW);
    check('3. ' + m + ' is the door\'s alone (by any receiver, in any position)', bad2.length === 0, bad2);
  }
  /* spar.js: a sparring CLONE leaving (never a session) */
  const pl = where(/type:\s*'player_leave'/, (f) => f === 'leave.js' || f === 'linger.js' || f === 'spar.js');
  check('3. player_leave comes from the door (and the end of a lingering body) only', pl.length === 0, pl);
  /* every way named is a row; every row is named */
  const named = new Set();
  const leaves = { calls: refs.calls.filter(outside('_playerLeaves')), odd: refs.odd.filter(outside('_playerLeaves')) };
  check('3. _playerLeaves is called plainly, each call naming its way as a plain string', leaves.odd.length === 0 && leaves.calls.every((c) => c.road), [...leaves.odd, ...leaves.calls.filter((c) => !c.road)].map(whereW));
  for (const c of leaves.calls) if (c.road) named.add(c.road);
  const unknown = [...named].filter((w) => !Object.prototype.hasOwnProperty.call(LEAVE_WAYS, w));
  const unused = Object.keys(LEAVE_WAYS).filter((w) => !named.has(w));
  check('3. every way a caller names is a row of LEAVE_WAYS', unknown.length === 0, unknown);
  check('3. every row has a caller (deleting a way deletes its row)', unused.length === 0, unused);
}

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('session-door: all passed');
process.exit(0);
