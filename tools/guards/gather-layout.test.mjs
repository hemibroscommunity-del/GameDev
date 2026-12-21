import assert from 'node:assert/strict';
import { gatherLayout } from '../../src/game/gatherLayout.js';

function check(width, height, left, vw, scale, offset) {
  const box = { width, height, left, top: 50, vw, vh: height + 50 };
  const S = { player: { x: 100, y: 98 }, camera: { x: 100 - (width/2 + offset)/scale, y: 98 - height/(2*scale) },
    _worldScaleX: scale, _worldScaleY: scale, _nearNode: {x: 56} };
  const { x, y, size, side } = gatherLayout(S, box);
  const screenX = left + x;
  const playerX = left + width / 2 + offset;
  assert.ok(size > 96 && size <= 174, 'larger than the original button');
  assert.ok(screenX >= left && screenX + size <= left + width, 'inside the play column');
  assert.ok(y >= box.top && y + size + 40 <= box.top + height, 'room for the caption');
  assert.ok(Math.abs(screenX + size / 2 - playerX) >= size / 2 + 27, 'beside the character');
  if (offset === 0) {
    S._nearNode.x = 160;
    assert.equal(gatherLayout(S, box, side).side, side, 'stays on the chosen side');
  }
}
for (const offset of [-80, 0, 80]) {
  check(320, 370, 0, 320, .48, offset);
  check(390, 550, 0, 390, .58, offset);
  check(436, 490, 422, 1280, .55, offset);
  check(588, 340, 256, 844, .52, offset);
}
assert.equal(gatherLayout({}, null), null);
console.log('PASS 12 gathering layouts and missing-camera guard');
