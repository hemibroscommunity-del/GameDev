// Exercise real drawing math, including the reduced-motion and crowded paths.
import assert from 'node:assert/strict';
import { ArcaneFrame, gatherLight, releaseSeal } from '../../src/rendering/arcaneBolt.js';

const frame = new ArcaneFrame();
const hue = 0x72dfff;
const gold = 0xffcb72;
const tiles = {
  cap: 144, count: 0, draws: [],
  draw(name, x, y, w, h, a, rotation = 0, tint = 0xffffff) {
    assert([x, y, w, h, a, rotation, tint].every(Number.isFinite), name);
    assert(a >= 0 && a <= 1 && w >= 0 && h >= 0, name);
    if (a <= .015 || !w || !h) return;
    assert(++this.count <= this.cap);
    this.draws.push({ name, x, y, w, h, a, rotation, tint });
  },
};
function start() { frame.begin(); tiles.count = tiles.draws.length = 0; }
for (const still of [false, true]) {
  for (let step = 0; step <= 20; step++) {
    const t = step / 20;
    start();
    releaseSeal(tiles, 14, 51, t, 1, hue, gold, still);
    frame.wake(118, 37, .38, 1, hue, gold, .45);
    frame.hit(304, 39, t, 1, hue, gold);
    frame.paint(tiles, 1_800_000_000_000 + step * 20, still);
    const trail = tiles.draws.filter(d => d.x === 118 && d.y === 37);
    assert.equal(trail.length, still ? 1 : 3);
    assert(trail.every(d => d.a <= .45));
    assert(tiles.draws.every(d => d.tint !== 0xffffff));
    if (still) {
      assert(tiles.draws.every(d => !['wisp', 'star', 'chip'].includes(d.name)));
      assert.equal(trail[0].rotation, Math.fround(.38));
    } else {
      assert(tiles.draws.some(d => d.name === 'wisp' && d.x < 118));
      assert(trail.some(d => d.tint === hue) && trail.some(d => d.tint === gold));
    }
    assert.equal(tiles.draws.some(d => d.x === 304 && d.y === 39 && d.name === 'core'), step < 20);
  }
  for (const hits of [1, 5, 14, 24]) {
    start();
    gatherLight(tiles, 0, 0, 1200, .85, 1, still);
    for (let i = 0; i < 32; i++) {
      releaseSeal(tiles, 100, 80, .25, 1, hue, gold, still);
      frame.wake(200, 100, .75, 1, i % 2 ? hue : 0, gold);
      if (i < hits) frame.hit(i, 100, .25, 1, i % 2 ? hue : 0, gold);
    }
    frame.paint(tiles, 1500, still);
    const cores = tiles.draws.filter(d => d.name === 'core' && d.y === 100 && d.x < hits);
    assert.equal(cores.length, hits);
  }
  start();
  frame.paint(tiles, 1600, still);
  assert.equal(tiles.count, 0);
}
console.log('PASS special seal, flight, impact, fade, motion reduction and mixed crowds.');
