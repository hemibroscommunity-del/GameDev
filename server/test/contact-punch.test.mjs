/* v2.3.6224: the screen-space kick has no camera trail or second pulse. */
import assert from 'node:assert/strict';
import { camPunch, followCamera } from '../../src/game/cameraFollow.js';
import { contactPunch, contactGain } from '../../src/game/contactPunch.js';

for (const angle of [0, Math.PI / 3, Math.PI, -Math.PI / 2]) {
  const S = { camera: { x: 0, y: 0 } };
  contactPunch(S, angle, 4, 100, 1000);
  assert.equal(S._camPunch.dx, Math.cos(angle) * 4);
  assert.equal(S._camPunch.dy, Math.sin(angle) * 4);
  assert.equal(contactGain(S, 1000), 1);
  for (const t of [1000, 1016, 1040, 1085]) {
    followCamera(S, 100, 150, 200, 300, 0, 0, t, true);
    assert.deepEqual(S.camera, { x: 0, y: 0 });
  }
  assert.ok(contactGain(S, 1050) > .11 && contactGain(S, 1050) < .13);
  assert.ok(contactGain(S, 1099) > 0);
  assert.equal(contactGain(S, 1100), 0);
  assert.equal(S._camPunch, null);
}

const S = {};
contactPunch(S, NaN, 4, 100, 1000);
contactPunch(S, 0, 0, 100, 1000);
assert.equal(S._camPunch, undefined);
contactPunch(S, Math.PI, 3, 70, 1000, true);
assert.equal(S._camPunch.contactMs, 80);
contactPunch(S, 0, 2, 80, 1010);
assert.equal(S._camPunch.dx, 2, 'nearby landing replaces release recoil');
contactPunch(S, 1, 1, 100, 1011);
assert.equal(S._camPunch.dx, 2, 'a weaker hit cannot change the direction');
contactPunch(S, 0, 6, 170, 1013);
assert.equal(S._camPunch.dx, 6, 'strongest hit only');
assert.equal(S._camPunch.contactMs, 120);
assert.equal(S._camPunch.ts, 1010, 'same sweep never rewinds');
assert.equal(contactGain(S, 1130), 0);
S._camPunch = { dx: 8, dy: -4, ts: 1200 };
contactPunch(S, 0, 4, 80, 1210);
assert.equal(contactGain(S, 1210), 0);
assert.deepEqual(camPunch(S, 1350), [6, -3], 'incoming hit keeps its original chase');

const saved = globalThis.matchMedia;
const preference = { matches: false };
try {
  globalThis.matchMedia = () => preference;
  const fx = await import('../../src/game/contactPunch.js?reduced');
  const state = {};
  fx.contactPunch(state, 0, 5, 90, 1600);
  assert.equal(fx.contactGain(state, 1600), 1);
  preference.matches = true;
  assert.equal(fx.contactGain(state, 1610), 0);
  fx.contactPunch(state, 0, 5, 90, 1620);
  assert.equal(state._camPunch, null, 'motion preference stops both active and new kicks');
} finally {
  if (saved === undefined) delete globalThis.matchMedia;
  else globalThis.matchMedia = saved;
}
console.log('PASS directional impact decay, no follow drift, one pulse per sweep, incoming punch and reduced motion');
