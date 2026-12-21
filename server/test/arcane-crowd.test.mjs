// v2.3.6225: run the renderer's actual pass, with a pool that rejects even
// one draw past the cap rather than hiding the symptom by dropping it.
import assert from 'node:assert/strict';
import { ArcaneFrame, gatherLight } from '../../src/rendering/arcaneBolt.js';

const frame = new ArcaneFrame();
const cores = new Set();
const tiles = {
  cap: 144, count: 0,
  draw(name, x, y, w, h, alpha) {
    if (!(alpha > .015 && w > 0 && h > 0)) return;
    assert.ok([x, y, w, h, alpha].every(Number.isFinite));
    assert.ok(++this.count <= this.cap);
    if (name === 'core') cores.add(x);
  },
};
for (const trails of [0, 1, 8, 10, 12, 24, 40]) {
  for (const impacts of [0, 1, 5, 6, 12, 24]) {
    for (const cast of [true, false]) {
      frame.begin();
      cores.clear();
      tiles.count = 0;
      for (let i = 0; i < trails; i++) frame.wake(300 + i * 10, 1, 0, 1);
      if (cast) gatherLight(tiles, 0, 0, 1234, .9, 1);
      for (let i = 0; i < impacts; i++) frame.hit(10 + i, 100, .25, 1);
      frame.paint(tiles, 1234);
      assert.equal(cores.has(0), cast, 'the caster controls the charge');
      for (let i = 0; i < impacts; i++) assert.ok(cores.has(10 + i), 'every impact has a center');
      if (impacts === 1 && trails === 0 && cast) assert.equal(tiles.count, 35);
      if (impacts === 1 && trails === 12 && cast) assert.equal(tiles.count, 35 + 12 * 9);
    }
  }
}
frame.begin();
tiles.count = 0;
frame.paint(tiles, 1250);
assert.equal(tiles.count, 0);
console.log('PASS charge, every impact center, wake thinning and reset across 84 frames at the original 144-tile cap');
