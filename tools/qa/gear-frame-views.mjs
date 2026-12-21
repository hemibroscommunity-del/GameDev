import assert from 'node:assert/strict';
import { gearFrameViews } from '../../src/rendering/gearFrameViews.js';
let made = 0;
class View {
  constructor(o) { ++made; Object.assign(this, o); }
}
class Rect {
  constructor(x,y,width,height) { Object.assign(this,{x,y,width,height}); }
}
const crops = Array.from({ length: 12 }, (_,i) => ({
  ax: i*25, ay: i, tx: i+2, ty: 11-i, w: 12+i, h: 18-i,
}));
for (const cells of [crops,null]) {
  const src = {};
  const views = lazy => gearFrameViews(src, cells, crops.length, 128, 128, View, Rect, lazy);
  const expected = views(false);
  made = 0;
  const actual = views(true);
  assert.equal(made, 1);
  assert.equal(actual.length, crops.length);
  assert.strictEqual(actual[8].source, src);
  assert.strictEqual(actual[8], actual[8]);
  assert.equal(made, 2);
  assert.deepEqual([...actual], expected);
  assert.equal(made, crops.length);
  if (cells) assert.strictEqual(actual[0].orig, actual[1].orig);
}
console.log('PASS cropped and plain frame parity, reuse and source access');
