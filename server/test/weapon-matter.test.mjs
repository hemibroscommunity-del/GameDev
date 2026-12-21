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
  assert.equal(ray.length, 5);
  assert(Math.abs(ray[0].x) < .01 && ray[0].y === 43, 'front crosses aim on contact');
  assert.deepEqual(draw(blade, m, 0, 0, 0, 300, 300, 120, 43, 1), []);

  const shot = { _renderX: 24, _renderY: 100 };
  const arrows = draw(flight, m, shot, 0, .7, 125);
  assert.equal(arrows.length, 3);
  assert(arrows[0].x > arrows[1].x && arrows[1].x > arrows[2].x);
  const orbit = draw(flight, m, { ...shot, isStaff: true, _fxResX: 4 }, 0, .7, 125);
  assert.equal(orbit.length, 2);
  assert.equal((orbit[0].x + orbit[1].x) / 2, shot._renderX + 4);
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
    assert.equal(start[1].tint, 0xffffff, 'neutral white centre');
    assert.equal(draw(drawStrike, slot, -.001).length, 0);
    assert.equal(draw(drawStrike, slot, STRIKE_LIFE).length, 0);
    const hard = { ...slot, crit: true };
    assert(draw(drawStrike, hard, 0)[0].w > start[0].w);
    for (let ms = 0; ms < 240; ms += 13) assert(draw(drawStrike, hard, ms / 1000).length <= 11);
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
