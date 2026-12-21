/* v2.3.7462: compare visible carry art, not each texture's transparent margin.
 * Run with node tools/guards/sword-carry.test.mjs. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { paintedSwordFit, setWeaponScale, swordCarryTilt } from '../../src/rendering/swordCarry.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { getAnchor, getHeldHand, getWeaponHandle, loadPlayerAnchors } from '../../src/rendering/playerAnchors.js';

const asset = path => readFileSync(new URL('../../public' + path, import.meta.url));
const nativeFetch = globalThis.fetch;
try {
  globalThis.fetch = async path => ({ ok: true, json: () => JSON.parse(asset(path.split('?')[0])) });
  await loadPlayerAnchors();
} finally {
  globalThis.fetch = nativeFetch;
}

const point = () => ({ set(x, y) { this.x = x; this.y = y; } });
const sprite = { scale: point(), skew: point() };
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' should be ' + y);
for (const dir of ['south', 'southwest', 'east', 'northeast', 'north']) {
  const t = await decodePng8(asset('/sprites/weapons/swords/greatsword-' + dir + '.p256.png'), async z => inflateSync(z));
  const [hx, hy] = getWeaponHandle('greatsword', 'iron', dir);
  const fit = paintedSwordFit[dir], { a, b, d } = fit;
  let reach = 0, count = 0;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    if (t.alpha[t.idx[y * t.stride + x]] < 128) continue;
    const dx = x + 0.5 - hx, dy = y + 0.5 - hy;
    reach = Math.max(reach, Math.hypot(dx * a + dy * b, dx * b + dy * d));
    count++;
  }
  const area = count * (a * d - b * b);
  assert.ok(reach > 44 && reach < 46, dir + ' reach ' + reach);
  assert.ok(area > 215 && area < 290, dir + ' visible area ' + area);
  for (const mirror of [false, true]) {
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
console.log('Sword carry fits all five sheets and mirrors, follows the leading fist and clears skew on reuse.');
