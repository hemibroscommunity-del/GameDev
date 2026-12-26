/* The Worker chooses the footprint. Phones on opposite sides draw its
 * coordinates directly. Test the full spawn table plus the GameRoom
 * wind-up, whiff, parry, interruption, sight and damage paths. */
import assert from 'node:assert/strict';
import { BASIC_WINDUP, SLIME_BURST } from '../src/telegraph.js';
import { abilityPoint, cancelWindup, markThrowLanding, noteGroundWarning, resumeDeathWarning } from '../../src/game/fieldWarnings.js';
import { GameRoom } from '../src/index.js';
import { monsterSnapWire } from '../src/spawnscale.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { fieldNumber, fieldPattern, containsPart, fieldGuard } from '../src/fieldcombos.js';
import { WEAPON_GEMS } from '../src/data.js';
import { ELEM_UP, elementUpMult } from '../src/elemental.js';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { BESTIARY as GUIDE } from '../../src/data/bestiary.js';
import { CODEX_ENTRIES, CODEX_TYPES } from '../../src/data/monsterCodex.js';
import { applyZoneVariant } from '../../src/data/monsterVariants.js';
import { noteMoveCaps, moveGeometry } from '../../src/game/monsterMoves.js';
import { drawTelegraphShape } from '../../src/rendering/systems/telegraphShapes.js';
import { noteFieldAim, fieldImpact } from '../../src/game/fieldFacing.js';
import { drawWorldImpact } from '../../src/rendering/systems/impactRings.js';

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
// These four species use the original Wheel sprites. Exercise the wire
// and the same variant lookup as wsClient, including first-tier spawns.
for (const [n, kind, sprite] of [[8, 'gobling', 'fireGoblin'], [10, 'snowling', 'snowman'],
    [20, 'pebbling', 'rockmonster'], [22, 'sparklet', 'stormEye']]) {
  const field = GUIDE[n], native = CODEX_ENTRIES[kind];
  assert.deepEqual([field.name, field.type, field.land], [native.name, native.type, native.home]);
  for (const m of all.filter(m => m.home === native.home)) {
    const wire = monsterSnapWire(m);
    assert.equal(wire.home, field.land);
    const local = applyZoneVariant({ ...wire, archetype: wire.arch, type: wire.arch }, wire.home);
    assert.equal(local.archetype, sprite, wire.id);
  }
}
assert.deepEqual([14, 15, 24, 28].map(n => GUIDE[n].name),
  ['Gale Serpent', 'Dust Devil', 'Thunderbird', 'Riptide Octopus']);
for (const m of all) {
  if (!(m.tier >= 2)) { assert.equal(fieldNumber(m, { _quests: quests }), 0); continue; }
  const pool = BESTIARY.filter(a => a.land === m.home);
  let seed = 0;
  for (const ch of m.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const key = fieldNumber(m, { _quests: quests });
  assert.equal(BESTIARY[key].id, pool[seed % pool.length].id);
  const entry = GUIDE[key];
  assert.equal(entry.id, BESTIARY[key].id);
  assert.equal(entry.name, BESTIARY[key].name);
  assert.equal(entry.land, room._rewardZone(WHEEL_ZONE, m));
  assert.equal(entry.element, m.element);
  assert.equal(entry.deathBurst, room._burstsOnDeath(m));
  assert.deepEqual([...WEAPON_GEMS].filter(gem => elementUpMult(gem, m.element) === ELEM_UP.MULT),
    [entry.weakness], entry.name);
  if (!seen.has(key)) seen.set(key, m);
}
assert.equal(seen.size, 33);
assert.equal(GUIDE.length, seen.size);
for (const field of ['id', 'name', 'attack', 'cue', 'counter', 'description']) {
  assert.ok(GUIDE.every(entry => entry[field]?.trim()), field);
  assert.equal(new Set(GUIDE.map(entry => entry[field])).size, seen.size, field);
}
for (const entry of GUIDE) assert.ok(CODEX_TYPES.includes(entry.type), entry.name);
assert.equal(GUIDE[0].windupMs, SLIME_BURST.SWELL_MS);
assert.equal(GUIDE[0].beats, 1);
console.log('PASS all 33 bestiary entries match the field art, spawn elements, weaknesses and death bursts');
assert.equal(fieldNumber(seen.get(2), {}), 0);
assert.equal(fieldNumber(seen.get(9), { _quests: { tut_2: 'active' } }), 0);
assert.equal(fieldNumber(seen.get(13), { _quests: { tut_3: 'complete' } }), 0);
assert.equal(fieldNumber(seen.get(5), { _quests: { tut_4: 'active' } }), 0);
assert.equal(fieldNumber({ ...seen.get(7), boss: true }, { _quests: quests }), 0);

noteMoveCaps({ monstermoves: true });
const independent = new Set();
const shapes = [];
const gfx = {
  ellipse(x, y, rx, ry) { assert.ok(Number.isFinite(x + y + rx + ry) && rx > 0 && ry > 0); shapes.push([x, y, rx, ry]); },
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
// The basic attacks run even before any field moves unlock. Use the
// worker's real event, geometry and expiry, with a spectator looking west.
for (const arch of ['slime', 'snowman']) {
  const m = { ...reset(0, -60), arch, variant: 'blueSlime', alive: true, curHp: 20 };
  const S = { monsters: [m], player: { x: m.x + 60, y: m.y }, _worldScaleX: 0.7 };
  room._startBasicWindup(WHEEL_ZONE, m, id, now, 'swing', 1500);
  const swing = room.eventBuffer.at(-1).payload;
  noteGroundWarning(S, m, swing, now);
  const zones = S._telegraphZones;
  assert.equal(zones.length, 1);
  const z = zones[0];
  assert.equal(z.duration, m._bwUntil - now);
  assert.equal(z.geo.ux, -1);
  const geom = room._basicAtkGeom(m, WHEEL_ZONE);
  const r = geom.range * BASIC_WINDUP.WHIFF_GRACE;
  assert.equal(z.r, r);
  m.x += 13; // a shove during the swing
  shapes.length = 0;
  assert.ok(drawTelegraphShape(gfx, z, .5, 0xff582a, S));
  assert.deepEqual(shapes[0], [m.x, m.y, r, r / geom.yScale]);
  assert.ok(shapes.some(a => a[2] === r / 2));
  shapes.length = 0;
  m.curHp = 0;
  drawTelegraphShape(gfx, z, .8, 0xff582a, S);
  assert.equal(shapes.length, 0);
  m.curHp = 20;
  room._startBasicWindup(WHEEL_ZONE, m, id, now, 'throw', 1500);
  noteGroundWarning(S, m, room.eventBuffer.at(-1).payload, now);
  assert.equal(zones.length, 1);
  assert.equal(zones[0].geo.shape, 'throw');
  drawTelegraphShape(gfx, zones[0], .4, 0xff582a, S);
  assert.equal(shapes.length, 0, 'aim has no invented destination');
  const shot = { monsterId: m.id, tx: p.x, ty: p.y };
  markThrowLanding(S, shot, 650, { t: .75 }, now);
  assert.equal(zones.length, 0, 'no impact behind a blocking prop');
  markThrowLanding(S, shot, 650, null, now);
  assert.equal(zones[0].duration, 650);
  S.player.x += 100;
  drawTelegraphShape(gfx, zones[0], .5, 0xff582a, S);
  assert.deepEqual(shapes[0], [shot.tx, shot.ty, room.SNOWBALL_HIT_RADIUS]);
  noteGroundWarning(S, m, swing, now);
  assert.ok(room._startSlimeBurst(WHEEL_ZONE, m, id, null, now));
  const burst = room.eventBuffer.at(-1).payload;
  noteGroundWarning(S, m, burst, now);
  assert.deepEqual(zones.map(z => z.geo.shape), ['landing', 'burst']);
  assert.equal(zones[1].duration, SLIME_BURST.SWELL_MS);
  shapes.length = 0;
  drawTelegraphShape(gfx, zones[1], .5, 0xff582a, S);
  assert.deepEqual(shapes[0], [burst.ax, burst.ay, SLIME_BURST.RADIUS]);
  noteGroundWarning(S, m, { ...burst, phase: 'execute' }, now);
  assert.deepEqual(zones.map(z => z.geo.shape), ['landing']);
  resumeDeathWarning(S, m, now + 900);
  assert.equal(zones.length, 1, 'a living boss split is not a death fuse');
  m.curHp = 0;
  resumeDeathWarning(S, m, now + 900);
  assert.equal(zones[1].ts, now);
  assert.equal(zones[1].duration, SLIME_BURST.SWELL_MS);
  assert.equal(zones[1].r, SLIME_BURST.RADIUS);
  assert.equal(zones[1].ts + zones[1].duration, m._burstUntil);
  cancelWindup(zones, m.id);
  assert.deepEqual(zones.map(z => z.geo.shape), ['landing', 'burst']);
}
console.log('PASS basic swings, frozen landings, blocked throws and slime fuses match worker geometry');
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
  const mark = { mid: packet.monsterId, x: packet.ax, y: packet.ay, duration: packet.ms, ts: t, geo };
  for (const interruption of [{ curHp: 0 }, { alive: false }, { _stunUntil: t + 10 }]) {
    shapes.length = 0;
    assert.ok(drawTelegraphShape(gfx, mark, .5, 0xffffff, { monsters: [{ id: m.id, ...interruption }] }));
    assert.equal(shapes.length, 0, 'interrupted combo cannot light up a later strike');
  }
  assert.equal(GUIDE[n].windupMs, geo.beats[0][0], GUIDE[n].name);
  assert.equal(GUIDE[n].beats, geo.beats.length, GUIDE[n].name);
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
    const effect = room.eventBuffer.at(-1).payload;
    assert.equal(effect.phase, 'execute');
    if (n === 26) {
      assert.equal(parts.length, 5);
      assert.equal(effect.quill, 'fire');
      assert.deepEqual(abilityPoint(effect, p), { x: packet.ax, y: packet.ay });
      assert.equal(m._mvPhase, 'flight');
      tick(m, m._mvUntil);
      assert.equal(hit().length, 0);
    } else assert.deepEqual(abilityPoint(effect, p), { x: packet.ax + parts[0][0], y: packet.ay + parts[0][1] });
  }
  assert.equal(m._mvPhase, null);
  assert.ok(m._mvCd.combo > now && m._mvGapAt > now);
}
assert.equal(independent.size, 32);
assert.deepEqual(abilityPoint({ phase: 'execute', ax: 0, ay: 0, x: 8, y: 7 }, p), { x: 0, y: 0 });
for (const event of [{ phase: 'execute', x: 22, y: 7, ax: Infinity, ay: 0 },
  { phase: 'telegraph', x: 22, y: 7, ax: 50, ay: 100 }]) assert.equal(abilityPoint(event, p), event);
for (const malformed of [[], [[12, [1, 1, 33]]], [[900, [5, 0, 0]]], [[900, [NaN, 0, 22]]],
    [[900, [0, 0, 32, 45]]], [[900, [0, 0, 22, 0, 0]]]]) {
  assert.equal(moveGeometry({ ability: 'combo', ms: 900, shape: 'ring', beats: malformed }).shape, 'ring');
}
// v2.3.7473. Use real room hits. Never accept a painted quill as evidence.
{
  const m = reset(26, 145), t = now;
  assert.ok(start(m));
  assert.equal(room.eventBuffer[0].payload.quill, 'draw');
  const { x, y } = m._mvAim;
  p.x = x; p.y = y + 145;
  tick(m, t + 480);
  assert.equal(room.eventBuffer.at(-1).payload.ang, Math.PI / 2);
  p.x = x + 145; p.y = y;
  tick(m, t + 940);
  assert.equal(room.eventBuffer.at(-1).payload.ang, Math.PI / 2);
  tick(m, t + 1800);
  assert.equal(hit().length, 0, 'moving after lock dodges the fan');
  reset(26, 145);
  assert.ok(start(m));
  tick(m, now + 480);
  tick(m, m._mvUntil);
  tick(m, now + 300);
  assert.equal(hit().length, 0, 'no damage before tip arrives');
  tick(m, now + 300);
  assert.equal(hit().length, 1, 'a late tick cannot skip contact');
  assert.ok(p.hp < p.maxHp);
  tick(m, m._mvUntil);
  assert.equal(hit().length, 1);
  for (const shield of [false, true]) {
    reset(26, 14);
    if (shield) Object.assign(p, { blocking: true, ba: Math.PI, blockStartT: now });
    const hp = p.hp;
    assert.ok(start(m));
    tick(m, m._mvUntil);
    tick(m, m._mvUntil);
    assert.equal(hit().length, 1, 'one contact even where all five rays overlap');
    assert.equal(p.hp === hp, shield);
    assert.equal(!!hit()[0].payload.blocked, shield);
    assert.equal(room.eventBuffer.filter(e => e.payload.quill === 'stop').length, 1);
  }
  // The nearest player catches the centre spine. A second player in
  // line is safe, but an adjacent spine can still strike a third player.
  reset(26, 80);
  const side = Math.PI * .23;
  room.playerState.inLine = { ...p, id: 'inLine', x: p.x + 88 };
  room.playerState.onSide = { ...p, id: 'onSide',
    x: p.x - 80 + 140 * Math.cos(side), y: p.y + 140 * Math.sin(side) };
  try {
    assert.ok(start(m));
    tick(m, m._mvUntil);
    tick(m, m._mvUntil);
    const struck = room.eventBuffer.filter(e => e.payload.quill === 'stop').map(e => e.payload.targetId);
    assert.deepEqual(struck, [id, 'onSide']);
    assert.equal(room.playerState.inLine.hp, p.maxHp);
  } finally {
    delete room.playerState.inLine;
    delete room.playerState.onSide;
  }
  reset(26, 95);
  assert.ok(start(m));
  m._stunUntil = now + 3000;
  tick(m, now + 510);
  assert.equal(m._mvPhase, null);
  assert.equal(hit().length, 0);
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

// The Dust Devil's gust reaches the shield in front even when the player
// behind it was targeted first. Both players stand inside the same gust.
const gust = reset(15, 110);
const guard = room.playerState.p2 = { ...p, id: 'p2', x: p.x - 50,
  blocking: true, ba: Math.PI, blockStartT: now };
assert.ok(start(gust));
const lane = gust._mvAim.beats[0][1];
for (const player of [p, guard]) {
  assert.ok(containsPart(lane, player.x - gust._mvAim.x, player.y - gust._mvAim.y));
}
tick(gust, gust._mvUntil);
assert.deepEqual(hit().map(e => [e.payload.targetId, e.payload.blocked]), [['p2', true]]);
assert.equal(p.hp, p.maxHp);
delete room.playerState.p2;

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
const pending = [{ mid: bat.id, geo: { shape: 'field' } }, { geo: { shape: 'swing', mid: bat.id } },
  { mid: fox.id, geo: { shape: 'field' } }];
cancelWindup(pending, room.eventBuffer.find(e => e.type === 'parry').payload.monsterId);
assert.deepEqual(pending, [{ mid: fox.id, geo: { shape: 'field' } }]);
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

// Outside the tutorial meadow the first encounter teaches a single,
// slower beat. Observe a vertical approach through the real AI selector.
const first = new Map();
for (const m of all.filter(m => !(m.tier >= 2))) {
  const n = fieldNumber(m, p, true);
  if (m.home === 'verdant') { assert.equal(n, 0); continue; }
  assert.equal(GUIDE[n].land, m.home);
  first.set(n, m);
}
assert.equal(first.size, 28);
for (const [n, m] of first) {
  seen.set(100, m);
  reset(100, 0, n === 27 ? 178 : 105);
  const cast = fieldPattern(n, m, p, true);
  assert.equal(cast.beats.length, 1);
  assert.ok(cast.beats[0][0] >= 1150 && !cast.guard);
  if (n === 26) {
    room.monsters[WHEEL_ZONE] = [m];
    const { x, y } = m;
    room._tickMonsters();
    assert.equal(m._mvAim?.id, 26);
    assert.equal(m._mvUntil - now, 1150);
    assert.equal(m.x, x);
    assert.equal(m.y, y, 'a first-stretch fish holds its swimming distance');
  }
  if (n !== 27) continue;
  room.monsters[WHEEL_ZONE] = [m];
  room._tickMonsters();
  assert.equal(m._mvAim?.id, n, 'Cannon Claw opens with its water attack instead of chasing or throwing');
  const tell = room.eventBuffer.find(e => e.type === 'monster_ability' && e.payload.phase === 'telegraph').payload;
  assert.equal(tell.ms, m._mvUntil - now);
  noteFieldAim(m, tell, now);
  assert.equal(fieldImpact(m, tell, now), null);
  p.x += 500;
  tick(m, m._mvUntil);
  const shot = room.eventBuffer.find(e => e.type === 'monster_ability' && e.payload.phase === 'execute').payload;
  assert.equal(shot.hit, false);
  assert.equal(hit().length, 0);
  assert.equal(m._mvPhase, null);
  assert.ok(m._mvCd.combo > now);
  const ring = fieldImpact(m, shot, now);
  assert.equal(ring.element, 'water');
  assert.deepEqual([ring.x, ring.y, ring.beat], [tell.ax, tell.ay, tell.beats[0]]);
  shapes.length = 0;
  drawWorldImpact(gfx, ring, .4, {});
  assert.ok(shapes.length > 3, 'the dodge still shows water striking the empty lane');
  assert.equal(fieldImpact(m, shot, now + 2000), null);
}
console.log('PASS 28 first encounters, vertical water attack, dodge, matching landing spray and expiry');

// The first Frost encounter keeps its introductory snowball lesson.
// On returning after the quest, the same player sees the signature.
const earlyFrost = first.get(10);
seen.set(101, earlyFrost);
room.monsters[WHEEL_ZONE] = [earlyFrost];
for (const stage of [null, 'active', 'complete', 'turnedIn']) {
  reset(101, 130, 0);
  p._quests = { ...quests, tut_2: stage };
  room._tickMonsters();
  assert.equal(earlyFrost._mvAim?.id === 10, stage === 'turnedIn', 'first Frost lesson ' + stage);
}
