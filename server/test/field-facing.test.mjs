import assert from 'node:assert/strict';
import { telegraphMethods } from '../src/telegraph.js';
import { sector, noteFieldAim, fieldAim } from '../../src/game/fieldFacing.js';
import { marketFacing } from '../../src/data/marketViews.js';

const ids = ['E','SE','S','SW','W','NW','N','NE'];
const room = { ...telegraphMethods, playerState: {}, eventBuffer: [], _markMonsterDirty() {} };
const m = { id: 'attacker', x: 0, y: 0 };
const now = 10000;
for (const last of ids) {
  for (let i = 0; i < ids.length; i++) {
    const x = Math.cos(i * Math.PI / 4) * 48, y = Math.sin(i * Math.PI / 4) * 48;
    assert.equal(sector(x, y, last, .63), ids[i]);
    assert.equal(marketFacing('S', last, x, y), ids[i]);
    room.playerState.target = { x, y, z: 'wheel' };
    room._startBasicWindup('wheel', m, 'target', now, 'swing', 1500);
    const p = room.eventBuffer.pop().payload;
    assert.equal(p.face8, i);
    const a = {}, b = {};
    noteFieldAim(a, p, now);
    noteFieldAim(b, JSON.parse(JSON.stringify(p)), now);
    assert.equal(fieldAim(a, now + p.ms).face, ids[i]);
    assert.deepEqual(fieldAim(a, now), fieldAim(b, now + 200));
    assert.equal(fieldAim(a, now + p.ms + 360), null);
    noteFieldAim(b, { ms: p.ms }, now + 1);
    assert.equal(fieldAim(b, now + 2), null);
  }
}
const beats = [[950, [0, 0, 20]], [1270, [50, 0, 20]], [1590, [100, 0, 20]]];
noteFieldAim(m, { face8: 5, ms: 1590, beats }, now);
for (const [time] of beats) {
  assert.equal(fieldAim(m, now + time).face, 'NW');
  assert.equal(fieldAim(m, now + time).end, now + time);
}
assert.equal(fieldAim(m, now + 1950), null);
console.log('PASS 64 creature turns, 64 vendor turns and synchronized basic and three-hit wind-ups');
