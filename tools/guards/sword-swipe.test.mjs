// v2.3.6228. Follow an aimed drag all the way from the touch control
// to the blade. The actor may snap to a sheet, the edge must not.
import assert from 'node:assert/strict';
import { setManualCombat } from '../../src/game/manualCombat.js';
import { swordDown, swordMove, swordLift, swordSweep } from '../../src/game/swordStick.js';
import { rememberSpecialCut, startImpact, swingElapsed } from '../../src/game/impactFeel.js';
import { direction, swordHeading, swordTurn, swordPoseDirection, peerAttackPose } from '../../src/rendering/combatPose.js';
import { drawSwordSwipe, drawCrescent, SWIPE_W, SWIPE_H, SWIPE_FRAMES } from '../../src/rendering/swordSwipe.js';

setManualCombat(4);
const at = 4000, x = 60, y = 80;
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
const turns = [1, 1, 1, -1, -1, -1, -1, 1];
const dirs = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
const frames = Array.from({length:4}, () => ({height:128}));
for (let j = 0; j < 16; j++) {
  const a = (j - 8) * Math.PI / 8, dx = Math.cos(a), dy = Math.sin(a);
  const s = { currentZone:'wheel', player: {x,y}, rpg:{hp:10, weapon:{type:'sword'}} };
  assert(swordDown(s, at - 50));
  assert(swordMove(s, 50 * dx, 50 * dy, null, at - 20));
  swordLift(s, at, false);
  s.isSwinging = true;
  s.swingTimer = at;
  s._swingAng = swordSweep(s, at);
  near(s._swingAng, a);
  // A previous target, stale stick and a later tap cannot aim this pose.
  s._aimAngle = s._lastAimAngle = a + 1;
  near(swordHeading(s), a);
  assert(swordPoseDirection(s, at + 120, 300, 400, (kind, angle) => {
    assert.equal(kind, 'sword'); near(angle, a); return true;
  }));
  assert.equal(swordPoseDirection(s, at + 300, 300, 400), null);
  if (j % 2 === 0) {
    const i = ((j + 8) / 2) % 8;
    assert.equal(direction(swordHeading(s)), dirs[i]);
    assert.equal(swordTurn(a, true), turns[i]);
    if (i % 2 === 0) assert.equal(swordTurn(a, false), i === 4 ? 1 : -1);
  }
  for (const turn of [1, -1]) {
    for (const radius of [72, 108]) {
      let last = -1;
      for (const ms of [0, 45, 80, 120, 170, 225, 290, 300]) {
        let drawn = false;
        const fx = { place(frame, cx, cy, angle, w, h, alpha) {
          drawn = true;
          assert(frame >= last && frame < SWIPE_FRAMES && alpha > 0 && alpha <= 1);
          last = frame;
          near(angle, a);
          near(h / SWIPE_H, turn * w / SWIPE_W);
          // The strip's pivot must stay on the player through both mirrors.
          near(cx - w * .5 * dx, x); near(cy - w * .5 * dy, y);
          if (ms === 120) {
            assert.equal(frame, 3);
            near(72 * w / SWIPE_W, radius);
          }
        } };
        drawSwordSwipe(fx, x, y, swordHeading(s), ms, 300, 120, radius, turn);
        assert.equal(drawn, ms > 0 && ms < 300);
      }
    }
  }
  s._specialAttack = true;
  rememberSpecialCut(s, a);
  s._swingAng = Math.PI / 2;
  const sprite = { position: { set(cx, cy) { near(cx, x + 54 * dx); near(cy, y + 54 * dy); } }, scale: { set() {} } };
  drawCrescent(sprite, frames, x, y, swordHeading(s), .4, 108, 0xffcc33);
  near(sprite.rotation, a + Math.PI);
  assert.equal(sprite.tint, 0xffcc33);
  s.swingTimer++;
  near(swordHeading(s), Math.PI / 2);
}
const next = { _swingBcastPending:true, _aimAngle:0, _swingAng:-1, swingTimer:at };
assert.equal(swordHeading(next), 0);
startImpact(next, {curHp: 12}, 0, { mine:true, weapon:'sword' }, at + 120);
assert.equal(swingElapsed(next, 145), 120);
assert.equal(swingElapsed(next, 300), 300);
for (const w of [{_swingBash:true}, {_swingWpn:'bow'}, {_swingWpn:'staff'}]) {
  assert.equal(peerAttackPose({...w, _swingTs:at}, at+120, 300, 400), null);
}
console.log('PASS sword swipe: 16 directions, mirrored strokes, contact, lift, specials and expiry');
