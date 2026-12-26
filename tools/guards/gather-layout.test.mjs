import assert from 'node:assert/strict';
import { gatherLayout } from '../../src/game/gatherLayout.js';
import { followCamera } from '../../src/game/cameraFollow.js';

const views = [
  // phone, compact phone, landscape, desktop with a top bar and side gutters
  { width:390, height:806, left:0, top:0, vw:390, vh:844, reserved:160, scale:.65, shift:false },
  { width:320, height:536, left:0, top:0, vw:320, vh:568, reserved:150, scale:.54, shift:true },
  { width:750, height:352, left:47, top:0, vw:844, vh:390, reserved:148, scale:.55, shift:true },
  { width:436, height:490, left:422, top:50, vw:1280, vh:720, reserved:180, scale:.55, shift:false },
];

function project(box, offset, atEdge = false) {
  const { width, height, left, top, vh, reserved, scale } = box;
  const player = { x:1000, y:1000 };
  const camera = { x:player.x - width / (2 * scale), y:player.y - height / (2 * scale) };
  const S = { player, camera, _worldScaleX:scale, _worldScaleY:scale, _dtScale:1 };
  const start = gatherLayout(S, box, reserved);
  assert.equal(start.lift > 0, box.shift, 'only shift the view when the ground is behind the controls');
  for (let i = 0; i < 160; i++) {
    const { lift } = gatherLayout(S, box, reserved);
    assert.equal(lift, start.lift, 'camera settles on one target');
    followCamera(S, player.x, player.y, width / scale, height / scale, 0, 0, Date.now(), true, lift);
  }
  camera.x -= offset / scale;
  const bottom = Math.min(top + height, vh - reserved);
  if (atEdge) camera.y = player.y - (bottom - top - 33) / scale;
  const { x, y, size, hint, hintWidth } = gatherLayout(S, box, reserved);
  const playerX = width / 2 + offset;
  const feet = top + (player.y + 52 - camera.y) * scale;
  assert.ok(size >= (atEdge ? 76 : 104) && size <= 108, 'room for the full gesture without covering the character');
  assert.ok(left + x >= left && x + size <= width, 'inside the play column');
  assert.ok(y >= top && y + size <= bottom, 'above the controller');
  if (hint === 'below') assert.ok(y + size + 54 <= bottom, 'two clear lines for the lesson');
  if (hint === 'left') assert.ok(x >= hintWidth + 6, 'left caption fits');
  if (hint === 'right') assert.ok(x + size + 6 + hintWidth <= width, 'right caption fits');
  if (atEdge) {
    assert.ok(Math.abs(x + size / 2 - playerX) >= size / 2 + 30, 'leave the player clear at the map edge');
  } else {
    assert.ok(Math.abs(x + size / 2 - playerX) <= 1, 'directly below the player');
    assert.ok(y > feet && y < feet + 20, 'near the boots');
  }
}
for (const box of views) {
  for (const offset of [-76, 0, 76]) project(box, offset);
  project(box, 0, true);
}
assert.equal(gatherLayout({}, null), null);
console.log('PASS 16 gathering layouts and missing-camera guard');
