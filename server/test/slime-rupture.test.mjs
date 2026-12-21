/* v2.3.7463. The server owns the fuse. No second swell, corpse or replay
   when a dungeon re-sends the same kill, or a display or sheet goes away. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { carryMonsterState, monsterNewLife } from '../../src/game/monsterCarry.js';
import { resumeDeathWarning } from '../../src/game/fieldWarnings.js';
import { drawSlimePressure, drawSlimeRupture } from '../../src/rendering/slimeRupture.js';

const read = (dir) => decodePng8(new Uint8Array(readFileSync(
  new URL('../../public/' + dir + '/monsters/slime-rupture-v1.png', import.meta.url))), inflateSync);
const art = await read('sprites'), shape = await read('world/shapes');
assert.deepEqual([art.w, art.h], [4096, 256]);
assert.deepEqual([shape.w, shape.h], [1024, 64]);
const coverage = Array(16).fill(0);
for (let i = 0; i < art.idx.length; i++) if (art.alpha[art.idx[i]]) {
  const x = i % art.w, y = Math.floor(i / art.w);
  assert.ok(x % 256 && x % 256 !== 255 && y && y !== 255, 'no bleed into neighbour cells');
  coverage[x >> 8]++;
}
assert.equal(new Set(coverage).size, 16);
assert.ok(coverage[6] > 19000 && coverage[15] > 0 && coverage[15] < coverage[7] / 2);

const xy = () => ({ set(x, y = x) { this.x = x; this.y = y; } });
const display = () => ({ _spriteBody: { scale: xy(), anchor: xy() }, visible: true,
  _wildArt: { id: 'M000' }, _size: 8, _hpUi: { visible: true }, _body: { visible: true } });
const frame = (kind, cell) => {
  assert.equal(kind, 'rupture');
  assert.ok(coverage[cell]);
  return { cell };
};
const d = display(), b = d._spriteBody;
const m = { id: 'goo', type: 'blueSlime', curHp: 0, x: 120, y: 80, _burstUntil: 2600, _burstScale: 3.5 };
const S = {};
resumeDeathWarning(S, m, 1800);
assert.equal(S._telegraphZones[0].ts, 1000);
assert.equal(m._burstFrom, 1000);
assert.equal(drawSlimePressure({ ...m, _burstScale: 1.3 }, d, 1200, frame), false, 'boss split');
assert.equal(drawSlimePressure(m, { ...d, _wildArt: { id: 'M001' } }, 1200, frame), false);
const seen = new Set();
for (let now = 1000; now <= 2700; now += 10) {
  assert.ok(drawSlimePressure(m, d, now, frame));
  seen.add(b.texture.cell);
}
assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5, 6]);
assert.ok(b.visible && !d._hpUi.visible && !d._body.visible);
const peak = b.scale.x;
m._burstUntil = 0;
m._burstPeakFrom = 2700;
assert.ok(drawSlimePressure(m, d, 2710, frame));
assert.equal(b.texture.cell, 6);
assert.equal(b.scale.x, peak);

const packet = { id: m.id, type: m.type, alive: false, hp: 0, x: m.x, y: m.y };
let dead = { ...m, ...packet };
const spray = new Set();
for (let elapsed = 0; elapsed <= 440; elapsed += 10) {
  if (elapsed === 180 || elapsed === 410) dead = carryMonsterState({ ...packet }, dead);
  const active = new Set();
  assert.equal(drawSlimeRupture(dead, d, 2720 + elapsed, active, frame), true);
  assert.equal(active.has(m.id), elapsed < 400);
  assert.equal(b.texture, b._deathTex);
  if (!elapsed) assert.equal(b.scale.x, peak, 'no snap back to idle size');
  spray.add(b.texture.cell);
}
assert.deepEqual([...spray], [7, 8, 9, 10, 11, 12, 13, 14, 15]);
assert.ok(dead._paintedFinished);
monsterNewLife(dead, {});
assert.ok(!dead._paintedFinished && !dead._burstPeakFrom && !dead._slimeDeathStart);

for (const [target, tex] of [[null, frame], [display(), () => null], [display(), () => ({ source: { destroyed: true } })]]) {
  const active = new Set(), corpse = { ...packet };
  assert.ok(drawSlimeRupture(corpse, target, 3000, active, tex));
  assert.ok(drawSlimeRupture(corpse, display(), 3100, active, frame));
  assert.equal(active.size, 0);
}
assert.equal(drawSlimeRupture({ type: 'snowman' }, null, 5000, new Set(), frame), false);
// Ordinary kills use the starter's own pool. Only a fired fuse gets the
// large blast, even when a painted creature has a blueSlime combat kit.
for (const id of ['M000', 'M001']) {
  const painted = { ...display(), _wildPage: {}, _wildArt: { id } };
  assert.equal(drawSlimeRupture({ ...packet }, painted, 5000, new Set(), frame), false);
  assert.equal(drawSlimeRupture({ ...packet, _burstPeakFrom: 5000 }, painted, 5000, new Set(), frame), true);
  assert.equal(painted._spriteBody.texture.cell, 7);
  assert.notEqual(painted._spriteBody.tint, 0xffffff);
}
const pop = display(), active = new Set();
assert.ok(drawSlimeRupture({ ...packet, type: 'fodder' }, pop, 5000, active, frame));
assert.ok(active.has(m.id) && pop._spriteBody.scale.x < peak / 3);
console.log('PASS slime pressure, rupture, re-push, respawn and strip lifetime');
