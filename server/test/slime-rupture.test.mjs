/* v2.3.7463. The server owns the fuse. No second swell, corpse or replay
   when a dungeon re-sends the same kill, or a display or sheet goes away. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BESTIARY } from '../../src/data/fieldArt.js';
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
const display = (art = BESTIARY[0]) => {
  const body = { visible: true, scale: xy(), anchor: xy(), texture: { source: {}, width: 96 },
    tint: 0xffb398, _btBaseTint: 0x74b7ff, y: 5 };
  body.scale.set(-1.4, 1.2);
  body.anchor.set(.5, 1);
  return { _spriteBody: body, visible: true, _wildPage: art && {}, _wildFrame: 0,
    _wildArt: art, _size: 8, _hpUi: { visible: true }, _body: { visible: true } };
};
const frame = (kind, cell) => {
  assert.equal(kind, 'rupture');
  assert.ok(coverage[cell]);
  assert.ok(cell < 7, 'only the seven live warning poses');
  return { cell, source: {}, width: 256 };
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
const lastPose = b.texture;
let previous = Infinity;
for (let elapsed = 0; elapsed <= 410; elapsed += 10) {
  if (elapsed === 100 || elapsed === 260) dead = carryMonsterState({ ...packet }, dead);
  const active = new Set();
  assert.ok(drawSlimeRupture(dead, d, 2720 + elapsed, active));
  assert.equal(active.has(m.id), elapsed < 220);
  assert.equal(b.texture, lastPose, 'no replacement sheet or spray');
  if (!elapsed) assert.equal(b.scale.x, peak, 'no snap back to idle size');
  if (elapsed < 220) {
    assert.ok(b.scale.x > 0 && b.scale.x < previous, 'no repeated swell, even on re-push');
    previous = b.scale.x;
  }
}
assert.ok(dead._paintedFinished);
monsterNewLife(dead, {});
assert.ok(!dead._paintedFinished && !dead._burstPeakFrom && !dead._slimeDeathStart);

// Same quiet exit if the full break was skipped due to reduced motion or
// budget. Keep the signed scale, last living pose and tint, with no drift.
for (const [type, art] of [['blueSlime', null], ['fishman', null], ['fodder', BESTIARY[0]],
  ...BESTIARY.slice(25, 29).map(a => ['brute', a])]) {
  const target = display(art), body = target._spriteBody, texture = body.texture;
  const corpse = { ...packet, type };
  if (art?.id === 'M026') {
    // v2.3.7473. Leave the complete body for fieldDefeat to land.
    const active = new Set();
    assert.equal(drawSlimeRupture(corpse, target, 3000, active), false);
    assert.ok(!active.size && target._hpUi.visible && !corpse._paintedFinished);
    assert.equal(body.texture, texture);
    assert.equal(body.scale.x, -1.4);
    continue;
  }
  for (const time of [3000, 3110, 3110, 3220]) {
    const active = new Set();
    assert.ok(drawSlimeRupture(corpse, target, time, active));
    assert.equal(active.has(m.id), time < 3220);
    assert.equal(body.texture, texture);
    assert.equal(body.y, 5);
    assert.equal(target._hpUi.visible, false);
    if (time === 3000) assert.equal(body.tint, body._btBaseTint);
    if (time === 3110) {
      assert.ok(body.tint < body._btBaseTint);
      assert.equal(body.scale.x, -1.4 * .75);
      assert.equal(body.scale.y, 1.2 * .75);
    }
  }
  assert.ok(corpse._paintedFinished);
}

// A quiet removal, missing display, hidden or retired art must not start
// an animation when the next snapshot arrives with a display.
for (const target of [null, { ...display(), visible: false }, { ...display(), _wildPage: null },
  ...[null, { width: 1, source: {} }, { width: 96, source: { destroyed: true } }]
    .map(texture => ({ ...display(), _spriteBody: { ...display()._spriteBody, texture } }))]) {
  const active = new Set(), corpse = { ...packet };
  assert.ok(drawSlimeRupture(corpse, target, 3000, active));
  assert.ok(drawSlimeRupture(carryMonsterState({ ...packet }, corpse), display(), 3100, active));
  assert.equal(active.size, 0);
}
const quiet = { ...packet, _quietDeath: true }, active = new Set();
assert.ok(drawSlimeRupture(quiet, display(), 3100, active));
assert.ok(quiet._paintedFinished && !active.size);

for (const art of BESTIARY.slice(1, 5)) {
  const plant = display(art), corpse = { ...packet, _burstPeakFrom: 5000 };
  assert.equal(drawSlimeRupture(corpse, plant, 5000, active), false, art.name);
  assert.ok(plant._hpUi.visible && !corpse._paintedFinished);
}
assert.equal(drawSlimeRupture({ type: 'snowman' }, null, 5000, active), false);
assert.ok(drawSlimeRupture({ type: 'snowman', _paintedFinished: true }, null, 5000, active));
console.log('PASS live pressure, dry fallback, re-push, respawn, pose lifetime and species routing');
