/* v2.3.7176. Exercise the actual drawing tracks against the supplied
 * indexed strips and the worker's own selection of a weapon's gem. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { ELEMENTS } from '../../src/data/elements.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { WEAPON_MATTER, attackElement, blade, flight, scatter } from '../../src/rendering/elementAttack.js';
import { STRIKE_LIFE, drawStrike, rememberStrike } from '../../src/rendering/strikeContact.js';
import { weaponHitElement } from '../src/weapongem.js';

const keys = Object.keys(WEAPON_MATTER);
assert.deepEqual(keys.sort(), Object.keys(ELEMENTS).sort());
assert.equal(keys.length, 10);
for (const w of [null, {}, {element1: '__proto__'}, {element1: 'constructor'}, {element1: 'flame'},
  {element1: 'frost', element2: 'storm'}, {element1: 'water', element2: 'unknown'}]) {
  for (const special of [false, true]) assert.equal(attackElement(w, special), weaponHitElement(w, special));
}

function draw(track, ...args) {
  const pieces = [];
  const fx = { place(cell, x, y, angle, w, h, opacity, tint = 0xffffff) {
    assert(Number.isInteger(cell) && cell >= 0 && cell < 4);
    assert([x, y, angle, w, h, opacity].every(Number.isFinite));
    assert(w > 0 && h > 0 && opacity > 0 && opacity <= 1);
    assert(Number.isInteger(tint) && tint >= 0 && tint <= 0xffffff);
    pieces.push({cell, x, y, angle, w, h, opacity, tint});
  } };
  track(fx, ...args);
  return pieces;
}

for (const elem of keys) {
  const m = WEAPON_MATTER[elem];
  const url = new URL(`../../public/sprites/fx/matter/${elem}.png`, import.meta.url);
  const pixels = await decodePng8(await readFile(url), inflateSync);
  assert(pixels && pixels.w === 512 && pixels.h === 128 && pixels.n <= 256, elem);
  const ink = [0, 0, 0, 0];
  for (let i = 0; i < pixels.idx.length; i++) if (pixels.alpha[pixels.idx[i]]) ink[(i % pixels.w) >> 7]++;
  assert(ink.every(n => n > 80 && n < 128 * 128), elem);

  const ray = draw(blade, m, 0, 0, Math.PI / 2, 120, 300, 120, 43, -1);
  assert.equal(ray.length, 13);
  assert(Math.abs(ray[0].x) < .01 && ray[0].y === 43, 'front crosses aim on contact');
  assert.deepEqual(draw(blade, m, 0, 0, 0, 300, 300, 120, 43, 1), []);

  const shot = { _renderX: 24, _renderY: 100 };
  const arrows = draw(flight, m, shot, 0, .7, 125);
  assert(arrows.length >= 5 && arrows.length <= 6, elem);
  assert(arrows[0].x > arrows[arrows.length - 1].x);
  const orbit = draw(flight, m, { ...shot, isStaff: true, _fxResX: 4 }, 0, .7, 125);
  assert.equal(orbit.length, 7);
  assert.equal((orbit[2].x + orbit[3].x) / 2, shot._renderX + 4);
  for (const flag of ['_held', 'planted', 'planting', 'stuckIn', 'ice']) {
    assert.deepEqual(draw(flight, m, { ...shot, [flag]: true }, 0, 1, 125), []);
  }

  const impacts = [];
  for (const weapon of ['sword', 'arrow', 'bolt']) {
    const b = Object.freeze({id: 2, elem, weapon, ex: 120, ey: 200, ez: 23, ang: 0});
    const first = draw(scatter, m, b, 0);
    assert(first.every(p => p.x === 120 && p.y === 177));
    const at = draw(scatter, m, b, .1);
    impacts.push(at);
    for (let ms = 0; ms < 1000; ms += 17) assert(draw(scatter, m, b, ms / 1000).length <= 9);
    assert.deepEqual(draw(scatter, m, b, .1), at, 'same pose after skipping frames');
    assert.deepEqual(draw(scatter, m, b, m.life), [], 'fully expired');
    assert(draw(scatter, m, {...b, big:true}, .1)[0].w > at[0].w);
  }
  assert(impacts[1].slice(1).every(p => p.x > 120), 'arrow carries pieces forward');
  assert(impacts[2].some(p => p.x < 120), 'staff radiates behind the impact too');
  assert.notDeepEqual(impacts[0], impacts[1]);
}
console.log('PASS 40 indexed cells, ten elements, sword, bow and staff, gem parity, contact timing and expiry');

// This point is deliberately outside the material spray's height limit.
const tip = { id: 5, t0: 401, weapon: 'arrow', ex: 123, ey: 90, ez: 15, contactY: 52, ang: 0 };
const slot = {};
assert(rememberStrike(slot, tip));
assert.equal(slot.ey - slot.ez, tip.contactY);
const stored = { ...slot };
for (const skip of [{prop:true}, {bld:true}, {death:true}, {weapon:'splash'}, {weapon:null}]) {
  assert(!rememberStrike(slot, { ...tip, ...skip, id: 42 }));
  assert.deepEqual(slot, stored, 'a secondary burst cannot evict a weapon contact');
}
for (const weapon of ['arrow', 'sword', 'bolt']) {
  for (const elem of [null, ...keys]) {
    assert(rememberStrike(slot, { ...tip, weapon, elem }));
    const start = draw(drawStrike, slot, 0);
    assert(start.length && start.every(p => p.x === tip.ex && p.y === tip.contactY));
    assert(start.every(p => p.tint !== 0xffffff && p.opacity <= .75), 'coloured contact only');
    assert.equal(draw(drawStrike, slot, -.001).length, 0);
    assert.equal(draw(drawStrike, slot, STRIKE_LIFE).length, 0);
    const hard = { ...slot, crit: true };
    assert(draw(drawStrike, hard, 0)[0].w > start[0].w);
    for (let ms = 0; ms < 240; ms += 13) {
      const points = draw(drawStrike, hard, ms / 1000);
      assert(points.length <= 10 && points.every(p => p.tint !== 0xffffff && p.opacity <= .75));
    }
  }
}
assert.equal(new Set(keys.map(elem => draw(drawStrike, { ...tip, elem }, 0)[0].tint)).size, 10);
assert(draw(drawStrike, tip, .16).every(p => p.x > tip.ex));
assert(draw(drawStrike, { ...tip, ang: Math.PI }, .16).every(p => p.x < tip.ex));
const radial = draw(drawStrike, { ...tip, weapon: 'bolt' }, .16);
assert(radial.some(p => p.x < tip.ex) && radial.some(p => p.x > tip.ex));
assert(radial.some(p => p.cell === 3 && p.x === tip.ex && p.y === tip.contactY));
assert(rememberStrike(slot, { ...tip, weapon: 'sword', contactY: undefined }));
assert.equal(draw(drawStrike, slot, 0)[0].y, tip.ey - tip.ez, 'no stale projectile point');
for (const side of [-1, 1]) {
  const cut = { ...slot, side };
  const points = draw(drawStrike, cut, .08);
  assert.deepEqual(draw(drawStrike, cut, .08), points);
  assert(points.some(p => p.cell === 1 && Math.sign(p.angle) === side));
}
console.log('PASS direct strike masks, contact position, both sword turns, pressure wave, accents and bounded expiry');

// v2.3.6224. No extra burst on a verdict, even across a delayed landing.
import { bladeContact, bladeRing, expectStrike, confirmStrike } from '../../src/game/strikeFeedback.js';
for (const [weapon, key] of [['sword', 'melee'], ['arrow', 'ranged'], ['bolt', 'staff']]) {
  const target = { id: 'm', _paintedHit: 120, _hitAnimStart: 120 };
  const verdict = { attackerId: 'me', monsterId: 'm', slot: key, isCrit: true };
  const early = expectStrike(target, key, 50);
  for (const extra of [{attackerId:'them'}, {monsterId:'other'}, {slot:'other'}, {isCrit:undefined},
    ...['collision', 'ability', 'thorns', 'burst', 'dot', 'splash', 'spark'].map(k => ({[k]:true}))]) {
    confirmStrike(target, { ...verdict, ...extra }, 'me', 70);
    assert.equal(early.crit, false);
  }
  confirmStrike(target, verdict, 'me', 95);
  assert.equal(early.crit, true, 'the projectile already knows its verdict on landing');
  const older = expectStrike(target, key, 120);
  const newer = expectStrike(target, key, 180);
  target._paintedStrike = newer;
  target._paintedCrit = false;
  const active = {};
  assert(rememberStrike(active, { ...tip, weapon, strike: older, crit: false }));
  confirmStrike(target, verdict, 'me', 200);
  assert.equal(active.strike.crit, true);
  assert.equal(active.t0, tip.t0, 'a verdict never restarts the flash');
  assert.equal(target._paintedCrit, false, 'a newer pose keeps its own verdict');
  confirmStrike(target, verdict, 'me', 210);
  assert.equal(target._paintedCrit, true);
  assert(rememberStrike(active, { ...tip, weapon }));
  assert.equal(active.strike, undefined, 'pool reuse clears the earlier claim');
  const stale = expectStrike(target, key, 220);
  confirmStrike(target, verdict, 'me', 900);
  assert.equal(stale.crit, false);
  const normal = expectStrike(target, key, 1000);
  confirmStrike(target, { ...verdict, isCrit: false }, 'me', 1050);
  confirmStrike(target, verdict, 'me', 1060);
  assert.equal(normal.crit, false, 'a normal verdict consumes the record exactly once');
}
for (const turn of [-1, 1]) {
  for (let d = 0; d < 8; d++) {
    const angle = d * Math.PI / 4;
    const { hitX, hitY } = bladeContact(0, 0, 40, 32, angle, 65, 50, turn);
    assert(Math.hypot(hitX, hitY) < 32);
    assert(hitX * Math.cos(angle) + hitY * Math.sin(angle) < 0, 'near edge');
    assert((hitY * Math.cos(angle) - hitX * Math.sin(angle)) * turn < 0, 'incoming side');
  }
}
assert(bladeContact(0, 0, 12, 24, -Math.PI / 2, 74, 50, 1).hitY < 12, 'above slime feet');
console.log('PASS in-flight and active verdicts, isolation, expiry and 16 directional contacts');

{
  const m = { id: 'test' }, point = { hitX: 25, hitY: 49 };
  const hit = { attackerId: 'me', monsterId: m.id, slot: 'melee', isCrit: true };
  const ring = bladeRing(point, expectStrike(m, 'melee', 100), true, null, 100);
  assert.equal(ring.maxR, 16, 'a predicted crit cannot turn a server hit gold');
  confirmStrike(m, hit, 'me', 190);
  assert.deepEqual(ring, { x: 25, y: 49, ts: 100, color: '#f5c542', maxR: 30, duration: 250 });
  const normal = bladeRing(point, expectStrike(m, 'melee', 200), true, '#00f', 200);
  confirmStrike(m, { ...hit, isCrit: false }, 'me', 230);
  assert.equal(normal.maxR, 25);
  assert.equal(normal.color, '#00f', 'a noncritical collision keeps its element');
  const late = bladeRing(point, expectStrike(m, 'melee', 300), false, null, 300);
  confirmStrike(m, hit, 'me', 450);
  assert.equal(late.duration, 150, 'no revival after the ring ends');
  assert.equal(bladeRing(point, null, true, null, 500).maxR, 30);
}
