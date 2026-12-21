// v2.3.6210: two quest states, one warning. The observer goes offline
// before the opening ring and comes back in the middle of it.
import assert from 'node:assert/strict';
import { GameRoom } from '../src/index.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { fieldNumber, fieldPattern } from '../src/fieldcombos.js';
import { joinMonsters } from '../../src/networking/joinMonsters.js';
import { noteMoveCaps } from '../../src/game/monsterMoves.js';
import { fieldAim } from '../../src/game/fieldFacing.js';
import { makeWorkerClock } from '../../src/game/workerClock.js';
import { drawTelegraphShape } from '../../src/rendering/systems/telegraphShapes.js';

let now = 1800000000000;
Date.now = () => now;
Math.random = () => .999;
const fromWire = m => ({ ...m, curHp: m.hp });
const makeRoom = () => new GameRoom({
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [], acceptWebSocket: () => {},
}, { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } });

for (const version of [1, 2]) {
  const room = makeRoom();
  const quests = { tut_1: 'turnedIn', tut_2: 'turnedIn' };
  const m = room._ensureZoneMonsters(WHEEL_ZONE).find(foe => foe.level === 1 &&
    fieldNumber(foe, { _quests: quests }, true) === 11);
  assert.ok(m);
  room.monsters[WHEEL_ZONE] = [m];
  async function join(id, x) {
    const ws = { sent: [], send(data) { this.sent.push(JSON.parse(data)); }, close() {} };
    room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: now, moveSig: '' });
    await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, ws: [1,5], wn: 1, tb: 1,
      protocolVersion: version, data: { x, y: m.y, z: WHEEL_ZONE } }));
    return ws;
  }
  const sockets = {};
  for (const id of ['active', 'done']) {
    const x = m.x + (id === 'active' ? 75 : -125);
    sockets[id] = await join(id, x);
    const p = room.playerState[id];
    Object.assign(p, { x, y: m.y, z: WHEEL_ZONE, _quests: id === 'active' ? { ...quests, tut_2: 'active' } : quests,
      hp: p.maxHp, stamina: p.maxStamina, dead: false, dying: false, disconnected: false,
      _zoneEntryGraceUntil: 0, _godUntil: 0, blocking: false, _rollUntil: 0, dodging: false });
  }
  if (!room._moveKindOn('fieldmoves') || !room._moveKindOn('monstercombo') || !room._monsterMovesOn()) {
    console.log('SKIP switched off');
    process.exit(0);
  }
  room.webSocketClose(sockets.active, 1001, 'gone', true);
  room.eventBuffer.length = 0;
  const start = now += 1000;
  room._tickMonsters();
  const tell = room.eventBuffer.find(e => e.type === 'monster_ability').payload;
  assert.equal(tell.ms, 1150);
  assert.deepEqual(tell.beats, [[1150, [0, 0, 105, 42]]]);
  room.eventBuffer.length = 0;
  room.playerState.done.x = m.x + 140; // cross the caster after it aimed
  now += 575;
  const ws = await join('active', m.x + 75);
  const sync = ws.sent.find(msg => msg.type === 'state_sync');
  assert.equal(sync.fieldWarnings.length, 1);
  assert.equal(sync.fieldWarnings[0].face8, tell.face8);
  assert.equal(m._mvUntil, start + 1150);
  noteMoveCaps(sync.caps);
  const untouched = [{ geo: { shape: 'landing', mid: m.id } }, { geo: { shape: 'burst', mid: 'another' } }];
  const S = { _telegraphZones: [...untouched, { mid: m.id, geo: { shape: 'field' } }] };
  joinMonsters(S, sync, fromWire, now);
  joinMonsters(S, sync, fromWire, now + 10); // duplicate must not restart it
  assert.equal(S._telegraphZones.length, 3);
  const zone = S._telegraphZones[2], foe = S.monsters.find(c => c.id === m.id);
  assert.deepEqual(zone.geo.beats, tell.beats);
  assert.deepEqual([zone.x, zone.y, zone.ts + zone.duration - now], [tell.ax, tell.ay, 575]);
  assert.equal(foe._tgUntil, m._mvUntil);
  assert.equal(fieldAim(foe, now).face, 'W');
  const circles = [];
  const gfx = new Proxy({}, { get: (_, name) => (...args) => { if (name === 'circle') circles.push(args); } });
  assert.equal(drawTelegraphShape(gfx, zone, .5, 0x123456, S), true);
  assert.ok(circles.some(c => c[2] === 105) && circles.some(c => c[2] === 42));
  joinMonsters(S, { ...sync, fieldWarnings: undefined }, fromWire);
  assert.equal(S._telegraphZones.length, 3, 'old worker keeps the original warning');
  joinMonsters(S, { ...sync, fieldWarnings: [] }, fromWire);
  assert.deepEqual(S._telegraphZones, untouched);
  assert.equal(S.monsters.find(c => c.id === m.id)._tgUntil, 0);
  assert.deepEqual(room._fieldWarnings([{ ...m, _stunUntil: now + 100 }, { ...m, alive: false }], now), []);
  now = m._mvUntil - 1;
  room._tickMonsters();
  const hits = () => room.eventBuffer.filter(e => e.type === 'monster_attack' && e.payload.targetId === 'active');
  assert.equal(hits().length, 0);
  assert.ok(!room.eventBuffer.some(e => e.type === 'monster_ability'));
  now++;
  room._tickMonsters();
  assert.equal(hits().length, 1);
  assert.ok(hits()[0].payload.dmgTaken > 0);
  assert.deepEqual(room._fieldWarnings([m], now), []);
  console.log('PASS protocol', version, 'rejoin ring with 575ms left, one hit at original deadline');
}

// Each shape, including the later stages. One-way clock estimates should
// use only remaining beats and never bring back an expired shield.
const room = makeRoom();
const clock = makeWorkerClock();
const phone = now - 40000;
clock.sample(now, phone);
let cases = 0;
for (const first of [true, false]) {
  const all = room._ensureZoneMonsters(WHEEL_ZONE);
  for (let id = first ? 5 : 1; id <= 32; id++) {
    const sample = all.find(m => fieldNumber(m, { _quests: { tut_1: 'turnedIn' } }, first) === id);
    const cast = fieldPattern(id, sample, { x: sample.x + 115, y: sample.y + 26 }, first);
    for (const [step, [time]] of cast.beats.entries()) {
      const prev = step ? cast.beats[step - 1][0] : 0;
      const m = { ...sample, _mvKind: 'combo', _mvPhase: step ? 'strike' : 'windup',
        _mvAim: cast, _mvStep: step, _mvUntil: now + time };
      // A join can run just before the next simulation tick settles a beat.
      const between = room._fieldWarnings([m], now + time + 1);
      if (step + 1 < cast.beats.length) {
        assert.equal(between[0].elapsed, time + 1);
        assert.equal(between[0].guard, undefined);
      } else assert.deepEqual(between, []);
      for (const age of [prev, Math.floor((time + prev) / 2), time - 1]) {
        const fieldWarnings = JSON.parse(JSON.stringify(room._fieldWarnings([m], now + age)));
        assert.equal(fieldWarnings.length, 1, 'pattern ' + id);
        for (const delay of [0, 80]) {
          const S = {};
          joinMonsters(S, { monsters: [sample], fieldWarnings }, fromWire, phone + age + delay, clock);
          const pending = cast.beats.filter(b => b[0] > age + delay);
          const z = S._telegraphZones[0];
          if (!pending.length) assert.equal(z, undefined);
          else {
            assert.equal(z.ts, phone);
            assert.deepEqual(z.geo.beats.filter(b => b[0] > phone + age + delay - z.ts), pending);
            if (age + delay >= cast.beats[0][0]) assert.equal(z.geo.guard, null);
          }
          cases++;
        }
      }
    }
  }
}
console.log('PASS', cases, 'timed field rejoins at two delays');
