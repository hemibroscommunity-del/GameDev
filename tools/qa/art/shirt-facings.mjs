// node tools/qa/art/shirt-facings.mjs
// Read the shipped sheets, not a coloured mock of their panels.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { dressFabric } from '../../../src/rendering/shirtFabric.js';
import { framePieces } from '../../../src/rendering/playerDecal.js';
import { SHEET } from '../../../src/rendering/newBroSwing.js';

async function image(path) {
  const { idx, rgb, alpha, w, h } = await decodePng8(readFileSync('public/sprites/' + path + '.png'), inflateSync);
  const data = new Uint8ClampedArray(idx.length * 4);
  for (let i = 0; i < idx.length; i++) {
    const ix = idx[i];
    data[i * 4] = rgb[ix * 3];
    data[i * 4 + 1] = rgb[ix * 3 + 1];
    data[i * 4 + 2] = rgb[ix * 3 + 2];
    data[i * 4 + 3] = alpha[ix];
  }
  return { data, w, h };
}

const fabrics = {};
for (const style of ['bolt', 'duelist', 'overalls', 'smith', 'ranger']) {
  fabrics[style] = (await image('traits/shirt/' + style + '/fabric')).data;
}
const gold = (r, g, b) => r > 100 && g > 40 && r > b + 85;
const sash = (r, g, b) => r > 80 && r > g * 2.1 && r > b * 2;
const denim = (r, g, b) => b > r + 28 && b > g + 10;
const leather = (r, g, b) => r > b + 25 && r > g + 9;

// Normalized positions in the visible shirt after the renderer mirrors it.
function sample(sheet, dir, mirror, style, test, step = sheet.w) {
  const { w, h, data } = sheet;
  const mask = Uint8Array.from({ length: w * h }, (_, i) => +(data[4 * i + 3] > 40));
  const seen = new Uint8Array(mask.length);
  const pieces = (a, b) => framePieces(mask, w, h, a, b, seen, .025);
  const dressed = data.slice();
  dressFabric(dressed, data, w, h, step, { dir, mirror, style, fabric: fabrics[style] }, pieces,
    { width: .72, height: .76, center: .547 });
  const points = [];
  let left = w, top = h, right = 0, bottom = 0;
  for (let a = 0; a < w; a += step) for (const part of pieces(a, a + step)) for (const i of part) {
    const p = i * 4;
    assert.equal(dressed[p + 3], data[p + 3]);
    if (data[p + 3] < 96) continue;
    const x = mirror ? w - 1 - (i % w) : i % w, y = Math.floor(i / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    if (test(dressed[p], dressed[p + 1], dressed[p + 2])) points.push([x, y]);
  }
  return points.map(([x, y]) => [(x - left + .5) / (right - left + 1), (y - top + .5) / (bottom - top + 1)]);
}

function meanX(points, y0, y1) {
  const row = points.filter(([, y]) => y >= y0 && y < y1);
  return row.reduce((sum, [x]) => sum + x, 0) / row.length;
}

const facings = [
  ['south', false], ['southwest', false], ['east', true], ['northeast', true],
  ['north', false], ['northeast', false], ['east', false], ['southwest', true],
];
for (const [dir, mirror] of facings) {
  const frame = await image('newbro/gear/shirt/hi/' + dir);
  const bolt = sample(frame, dir, mirror, 'bolt', gold);
  const band = sample(frame, dir, mirror, 'duelist', sash);
  const jeans = sample(frame, dir, mirror, 'overalls', denim);
  const smith = sample(frame, dir, mirror, 'smith', leather);
  const ranger = sample(frame, dir, mirror, 'ranger', leather);
  const label = dir + (mirror ? ' mirrored' : '');
  if (dir === 'south' || dir === 'southwest') {
    assert.ok(bolt.length > 100, label + ' shows the bolt');
    assert.ok(meanX(bolt, 0, .34) > meanX(bolt, .70, 1) + .03, label + ' keeps the bolt upright');
  } else {
    assert.equal(bolt.length, 0, label + ' hides the bolt');
  }

  // One shoulder from every angle. The sash descends toward screen
  // right on the chest and screen left on the back.
  const slope = meanX(band, .55, .73) - meanX(band, .14, .35);
  assert.ok(dir.startsWith('north') ? slope < -.10 : slope > .10, label + ' duelist sash');
  for (const straps of [jeans, smith, ranger]) {
    const center = meanX(straps, .40, .48);
    if (dir === 'northeast' || dir === 'southwest') {
      assert.ok(mirror ? center > .55 : center < .45, label + ' straps follow torso');
    } else if (dir === 'east') {
      assert.ok(mirror ? center < .25 : center > .75, label + ' near strap only');
    } else {
      assert.ok(Math.abs(center - .5) < .05, label + ' centers the straps');
    }
  }
}

let count = 0;
for (const dir of Object.keys(SHEET)) {
  for (const pose of ['', 'run-', 'hit-', 'swing-']) {
    const strip = await image('newbro/gear/shirt/' + pose + dir);
    const step = pose === 'swing-' ? SHEET[dir].w : strip.h;
    for (const flip of [false, true]) {
      const bolt = sample(strip, dir, flip, 'bolt', gold, step);
      assert.equal(bolt.length > 0, dir === 'south' || dir === 'southwest', pose + dir + ' bolt');
    }
    count += strip.w / step;
  }
}
assert.equal(count, 119);
console.log('Directional shirts passed on eight standing views and both flips of', count, 'animation frames');
