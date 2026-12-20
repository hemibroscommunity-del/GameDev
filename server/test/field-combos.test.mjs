/* The Worker chooses the footprint. Phones on opposite sides draw its
 * coordinates directly. Test the full spawn table plus the GameRoom
 * wind-up, whiff, parry, interruption, sight and damage paths. */
import assert from 'node:assert/strict';
import { GameRoom } from '../src/index.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { fieldNumber, fieldPattern, containsPart, fieldGuard } from '../src/fieldcombos.js';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { noteMoveCaps, moveGeometry } from '../../src/game/monsterMoves.js';
import { drawTelegraphShape } from '../../src/rendering/systems/telegraphShapes.js';

let now = 1_800_000_000_000;
Date.now = () => now;
Math.random = () => .999;
const room = new GameRoom({
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [], acceptWebSocket: () => {},
}, { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } });
const id = 'p1', ws = { send() {}, close() {} };
room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: now });
await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, protocolVersion: 2,
  ws: [1, 5], data: { x: 1000, y: 1000, z: WHEEL_ZONE } }));
const p = room.playerState[id];
const quests = { tut_1: 'turnedIn' };
const all = room._ensureZoneMonsters(WHEEL_ZONE);
const seen = new Map();
for (const m of all) {
  if (!(m.tier >= 2)) { assert.equal(fieldNumber(m, { _quests: quests }), 0); continue; }
  const pool = BESTIARY.filter(a => a.land === m.home);
  let seed = 0;
  for (const ch of m.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const key = fieldNumber(m, { _quests: quests });
  assert.equal(BESTIARY[key].id, pool[seed % pool.length].id);
  if (!seen.has(key)) seen.set(key, m);
}
assert.equal(seen.size, 33);
assert.equal(fieldNumber(seen.get(2), {}), 0);
assert.equal(fieldNumber(seen.get(9), { _quests: { tut_2: 'active' } }), 0);
assert.equal(fieldNumber(seen.get(13), { _quests: { tut_3: 'complete' } }), 0);
assert.equal(fieldNumber(seen.get(5), { _quests: { tut_4: 'active' } }), 0);
assert.equal(fieldNumber({ ...seen.get(7), boss: true }, { _quests: quests }), 0);

noteMoveCaps({ monstermoves: true });
const independent = new Set();
const shapes = [];
const gfx = {
  circle(x, y, r) { assert.ok(Number.isFinite(x + y + r) && r > 0); shapes.push([x, y, r]); },
  arc(x, y, r, a, b) { assert.ok(Number.isFinite(x + y + r + a + b) && a < b); shapes.push([x, y, r, a, b]); },
  poly(pts) { assert.ok(pts.every(Number.isFinite)); shapes.push(pts); },
  moveTo() {}, lineTo() {}, stroke() {}, fill() {},
};
const start = m => room._maybeStartFieldCombo(WHEEL_ZONE, m, { id }, now);
const reset = (n, dx = 70, dy = 0) => {
  now += 10000;
  const m = seen.get(n);
  room._clearMonsterMove(m);
  Object.assign(m, { atkCd: 0, _stunUntil: 0, _attackingUntil: 0, _tgPhase: null,
    _bwUntil: 0, _burPhase: null, _projImpactAt: 0, hp: m.maxHp, dmg: 30 });
  Object.assign(p, { x: Math.round(m.x) + dx, y: Math.round(m.y) + dy, z: WHEEL_ZONE,
    _quests: quests, hp: p.maxHp, stamina: p.maxStamina, dead: false, dying: false, disconnected: false,
    _zoneEntryGraceUntil: 0, _godUntil: 0, blocking: false, ba: undefined, blockStartT: 0,
    _rollUntil: 0, dodging: false, _rollKind: null, _chillUntil: 0, _stuckUntil: 0 });
  room.eventBuffer.length = 0;
  return m;
};
const hit = () => room.eventBuffer.filter(e => e.type === 'monster_attack');
const tick = (m, time) => { now = time; return room._resolveMonsterMove(WHEEL_ZONE, m, now); };
assert.equal(start(reset(0)), false);
// Verify a Worker with the signature switch off still starts a family
// combo. It must carry the plain follow ring and no signature geometry.
if (!room._moveKindOn('fieldmoves')) {
  const plain = reset(3);
  assert.equal(start(plain), false);
  assert.ok(room._maybeStartMove(WHEEL_ZONE, plain, { id }, now));
  const packet = room.eventBuffer[0].payload;
  assert.equal(packet.ability, 'combo');
  assert.equal(moveGeometry(packet).shape, 'follow');
  assert.equal(packet.beats, undefined);
  console.log('PASS signature rollback retains the ordinary family combo');
  process.exit(0);
}
let beatCount = 0;
for (let n = 1; n <= 32; n++) {
  const m = reset(n), t = now;
  assert.equal(start(m), true, 'started ' + BESTIARY[n].name);
  assert.equal(room.eventBuffer.length, 1);
  const packet = JSON.parse(JSON.stringify(room.eventBuffer[0].payload));
  const geo = moveGeometry(packet);
  assert.equal(geo.shape, 'field');
  assert.deepEqual(geo.beats, m._mvAim.beats);
  assert.deepEqual(geo.guard, m._mvAim.guard || null);
  assert.equal(!!geo.guard, [1, 5, 25, 31].includes(n));
  assert.equal(packet.face8, 0);
  assert.equal(packet.ms, geo.beats.at(-1)[0]);
  independent.add(JSON.stringify(geo.beats.map(b => b.slice(1))));
  for (const [at, ...parts] of geo.beats) {
    beatCount++;
    shapes.length = 0;
    assert.ok(drawTelegraphShape(gfx, { x: packet.ax, y: packet.ay, duration: packet.ms, geo },
      (at - 1) / packet.ms, 0xffffff, {}));
    assert.ok(shapes.length > 0);
    if (geo.guard) {
      const rim = shapes.filter(sh => sh[0] === packet.ax && sh[1] === packet.ay && sh[2] === 45);
      assert.equal(rim.length, at === geo.beats[0][0] ? 3 * geo.guard.length : 0);
    }
    for (const part of parts) {
      const [x, y, r, x1, y1] = part;
      assert.ok(Math.hypot(x, y) + r <= packet.radius);
      if (part.length === 5) {
        assert.ok(Math.hypot(x1, y1) + r <= packet.radius);
        assert.ok(containsPart(part, (x + x1) / 2, (y + y1) / 2));
        assert.ok(shapes.some(sh => sh.length === 8 &&
          Math.abs((sh[0] + sh[6]) / 2 - x - packet.ax) < 1e-6 &&
          Math.abs((sh[3] + sh[5]) / 2 - y1 - packet.ay) < 1e-6));
      } else {
        assert.ok(containsPart(part, x + r, y));
        assert.equal(containsPart(part, x, y), part.length === 3);
        assert.ok(shapes.some(sh => sh[0] === x + packet.ax && sh[1] === y + packet.ay && sh[2] === r));
      }
    }
    p.x = packet.ax + packet.radius + 1;
    assert.equal(tick(m, t + at - 1), true);
    assert.equal(m._mvUntil, t + at);
    tick(m, t + at);
    assert.equal(hit().length, 0);
  }
  assert.equal(m._mvPhase, null);
  assert.ok(m._mvCd.combo > now && m._mvGapAt > now);
}
assert.equal(independent.size, 32);
for (const malformed of [[], [[12, [1, 1, 33]]], [[900, [5, 0, 0]]], [[900, [NaN, 0, 22]]],
    [[900, [0, 0, 32, 45]]], [[900, [0, 0, 22, 0, 0]]]]) {
  assert.equal(moveGeometry({ ability: 'combo', ms: 900, shape: 'ring', beats: malformed }).shape, 'ring');
}
const brace = reset(1);
assert.ok(start(brace));
assert.ok(fieldGuard(brace, p) < 1);
p.x = brace.x - 50;
assert.equal(fieldGuard(brace, p), 1);
tick(brace, brace._mvUntil);
assert.equal(fieldGuard(brace, p), 1);

for (const [n, front, side, rear] of [[5, 1, 1, .55], [25, 1, .55, 1], [31, .55, .55, .55]]) {
  const shell = reset(n);
  assert.ok(start(shell));
  const { x, y } = shell._mvAim;
  assert.equal(fieldGuard(shell, { x: x + 60, y }), front);
  assert.equal(fieldGuard(shell, { x, y: y + 60 }), side);
  assert.equal(fieldGuard(shell, { x: x - 60, y }), rear);
  tick(shell, shell._mvUntil);
  assert.equal(fieldGuard(shell, { x: x - 60, y }), 1);
}

const pinch = reset(30);
assert.ok(start(pinch));
tick(pinch, pinch._mvUntil);
assert.equal(hit().length, 1, 'two overlapping lobes charge only once');
assert.ok(hit()[0].payload.dmgTaken > 0 && p.hp < p.maxHp);
const fox = reset(12);
assert.ok(start(fox));
fox._stunUntil = now + 5000;
tick(fox, fox._mvUntil);
assert.equal(fox._mvPhase, null);
assert.equal(hit().length, 0);

for (const flag of ['fieldmoves', 'monstermoves', 'monstercombo']) {
  const m = reset(11);
  room._liveFlags = {};
  assert.equal(start(m), true);
  room._liveFlags = { [flag]: false };
  tick(m, m._mvUntil);
  assert.equal(hit().length, 0);
  assert.equal(m._mvPhase, null);
  assert.equal(start(reset(11)), false);
}
room._liveFlags = {};
const bat = reset(19);
assert.ok(start(bat));
p.blocking = true;
p.ba = Math.atan2(bat.y - p.y, bat.x - p.x);
p.blockStartT = bat._mvUntil - 50;
tick(bat, bat._mvUntil);
assert.ok(hit().some(event => event.payload.parried));
assert.equal(bat._mvPhase, null);
const roll = reset(19);
assert.ok(start(roll));
p._rollUntil = roll._mvUntil + 120;
p._rollKind = 'roll';
p.dodging = true;
tick(roll, roll._mvUntil);
assert.equal(hit().length, 0);
const seed = reset(2);
assert.ok(start(seed));
room._breakMove(seed, now + 120);
assert.equal(seed._mvPhase, null);
assert.equal(seed._mvAim, null);
assert.ok(seed._mvCd.combo > now);

for (let i = 1; i <= 32; i++) for (let turn = 0; turn < 8; turn++) {
  const a = Math.PI / 4 * turn;
  const cast = fieldPattern(i, { x: 0, y: 0 }, { x: 145 * Math.cos(a), y: 145 * Math.sin(a) });
  const packet = { ability: 'combo', shape: 'ring', ms: cast.beats.at(-1)[0], beats: cast.beats };
  assert.equal(moveGeometry(packet).shape, 'field');
}
for (let i = 1; i <= 32; i++) {
  const m = reset(i, 48);
  room._tickMonsters();
  assert.equal(m._mvAim?.id, i, 'live aggro selected ' + BESTIARY[i].name);
}
console.log('PASS', all.length, 'spawns, 32 unique signatures and original slime,', beatCount,
  'timed beats, 256 rotations, guarded sides, overlap, interrupts and live rollback');
