/* ═══ v2.3.7183: SERVER HOT-PATH OPTIMIZATION INVARIANTS (PR 4) ═══
 *
 * Verifies zero-wire-change parity and edge cases for the server hot-path
 * optimizations:
 *   1. Vitals-only player_state flush fast path (persistence.js):
 *      - byte-identical v2 delta vs full _sendPlayerState when pools change;
 *      - upgrades to full flush when a non-vitals caller queues the same id;
 *      - falls back to full for v1 and pre-bootstrap v2 sessions;
 *      - skips emit when no vital actually changed.
 *   2. Pre-compiled wireDoorJudge (wire/door.js):
 *      - exact refusal priority (all fieldWhy checks BEFORE any formWhy);
 *      - single-segment, nested, and array paths in payload & top-level;
 *      - forms: false switch and custom rows Map.
 *   3. O(1) self-validating _wsBySessionId / _sessionById (index.js):
 *      - LAST-match-wins for _wsBySessionId, FIRST-match-wins for _sessionById;
 *      - self-heals on add, delete, same-size swap, and unjoined -> joined id.
 *   4. Incremental _wheelMonsterGrid (wheelzone.js):
 *      - stays exact when monsters cross cell boundaries or turn NaN.
 *   5. UTF-8 byte cache & _sendCount (send.js):
 *      - exact byte counts for ASCII & multi-byte frames in broadcasts.
 *
 * Pure node, zero pixi.js imports. */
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

/* ── 3. O(1) self-validating _wsBySessionId / _sessionById ── */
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
  check('3e same-size swap self-heals for both _wsBySessionId and _sessionById',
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
