/* v2.3.7462: compare visible carry art, not each texture's transparent margin.
 * Run with node tools/guards/sword-carry.test.mjs. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { paintedSwordFit, profileBowTilt, setWeaponScale, swordCarryTilt } from '../../src/rendering/swordCarry.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { getAnchor, getHeldHand, getWeaponHandle, loadPlayerAnchors } from '../../src/rendering/playerAnchors.js';
import { setBroStyle } from '../../src/game/broStyle.js';
import { NEWBRO_SCALE, newBroSize } from '../../src/rendering/newBro.js';
import { BODY_ANCHORS, HANDS } from '../../src/rendering/newBroRun.js';
import { LOCAL_BODY_SCALE } from '../../src/rendering/tables/look.js';

const asset = path => readFileSync(new URL('../../public' + path, import.meta.url));
const nativeFetch = globalThis.fetch;
try {
  globalThis.fetch = async path => ({ ok: true, json: () => JSON.parse(asset(path.split('?')[0])) });
  await loadPlayerAnchors();
  // A fresh load like a Classic rejoin. Its repeated half-stride keeps the leading fist.
  setBroStyle('classic');
  const classic = await import('../../src/rendering/playerAnchors.js?classic');
  await classic.loadPlayerAnchors();
  const poses = JSON.parse(asset('/sprites/player/anchors.json'))['jog-east'];
  for (const [i, { r, l }] of poses.entries()) for (const mirror of [false, true]) {
    assert.deepEqual(classic.getHeldHand('jog', 'east', i, mirror, false), r[0] >= l[0] ? r : l);
  }
} finally {
  setBroStyle('default');
  globalThis.fetch = nativeFetch;
}

for (const mirror of [false, true]) {
  assert.equal(swordCarryTilt('east', mirror, false), 0);
  for (const [i, pose] of HANDS['jog-east'].entries()) {
    for (const sword of [false, true]) {
      assert.deepEqual(getHeldHand('jog', 'east', i, mirror, sword), mirror ? pose.l : pose.r, 'grip switched arms at frame ' + i);
    }
  }
}

// Project the fitted weapon pixels around the actual fist at each carry angle.
function checkProfileCarry(name, pixels, mirror, angles) {
  const mx = mirror ? -1 : 1;
  const body = LOCAL_BODY_SCALE * NEWBRO_SCALE * newBroSize('jog', 'east');
  for (const [i, pose] of HANDS['jog-east'].entries()) {
    const [x, y] = mirror ? pose.l : pose.r;
    const { center, width, height } = BODY_ANCHORS['jog-east-' + i].head;
    for (const tilt of angles) {
      const c = Math.cos(tilt), s = Math.sin(tilt);
      const hit = pixels.some(([dx, dy]) => {
        const px = mx * (x - center[0]) + (mx * dx * c - dy * s) / body;
        const py = y - center[1] + (mx * dx * s + dy * c) / body;
        return (px / width) ** 2 + (py / height) ** 2 < 0.25;
      });
      assert.ok(!hit, (mirror ? 'west ' : 'east ') + name + ' crosses the face at frame ' + i);
    }
  }
}

for (const [name, h, dir] of [['bow-east', 52, 'east'], ['Bow2', 28, null]]) {
  const t = await decodePng8(asset('/sprites/weapons/bows/' + name + '.p256.png'), async z => inflateSync(z));
  const [hx, hy] = getWeaponHandle('bow', null, dir);
  const pixels = [];
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    if (t.alpha[t.idx[y * t.stride + x]] >= 128) pixels.push([(x + 0.5 - hx) * h / t.h, (hy - y - 0.5) * h / t.h]);
  }
  for (const mirror of [false, true]) checkProfileCarry(name, pixels, mirror, [profileBowTilt(mirror, !!dir)]);
}

const point = () => ({ set(x, y) { this.x = x; this.y = y; } });
const sprite = { scale: point(), skew: point() };
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' should be ' + y);
for (const dir of ['south', 'southwest', 'east', 'northeast', 'north']) {
  const t = await decodePng8(asset('/sprites/weapons/swords/greatsword-' + dir + '.p256.png'), async z => inflateSync(z));
  const [hx, hy] = getWeaponHandle('greatsword', 'iron', dir);
  const fit = paintedSwordFit[dir], { a, b, d } = fit;
  const profile = [];
  let reach = 0, count = 0;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    if (t.alpha[t.idx[y * t.stride + x]] < 128) continue;
    const dx = x + 0.5 - hx, dy = y + 0.5 - hy;
    if (dir === 'east') profile.push([dx * a + dy * b, -dx * b - dy * d]);
    reach = Math.max(reach, Math.hypot(dx * a + dy * b, dx * b + dy * d));
    count++;
  }
  const area = count * (a * d - b * b);
  assert.ok(reach > 44 && reach < 46, dir + ' reach ' + reach);
  assert.ok(area > 215 && area < 290, dir + ' visible area ' + area);
  for (const mirror of [false, true]) {
    if (dir === 'east') {
      const tilt = swordCarryTilt(dir, mirror, true);
      checkProfileCarry('greatsword', profile, mirror, [tilt - 0.06, tilt, tilt + 0.06]);
    }
    const mx = mirror || dir === 'south' || dir === 'north' ? -1 : 1;
    setWeaponScale(sprite, mx, -1, fit);
    // Pixi local matrix before rotation should equal the flipped Canvas fit.
    const { scale, skew } = sprite;
    close(scale.x * Math.cos(skew.y), mx * a);
    close(scale.x * Math.sin(skew.y), -b);
    close(scale.y * Math.sin(skew.x), mx * b);
    close(scale.y * Math.cos(skew.x), -d);
    for (const jog of [false, true]) assert.ok(Math.abs(swordCarryTilt(dir, mirror, jog)) < 1);
    setWeaponScale(sprite, -0.2, 0.3);
    assert.deepEqual([scale.x, scale.y, skew.x, skew.y], [-0.2, 0.3, 0, 0]);
  }
}
for (let i = 0; i < 8; i++) {
  const hand = mirror => getAnchor('jog', 'southwest', i, mirror);
  for (const mirror of [false, true]) {
    assert.equal(getHeldHand('jog', 'southwest', i, mirror, true)[0], Math.min(hand(true)[0], hand(false)[0]));
    assert.deepEqual(getHeldHand('jog', 'southwest', i, mirror, false), hand(mirror));
  }
}
console.log('Sword carry fits all five sheets and mirrors, clears skew on reuse and keeps the painted sword and bow off the face.');
