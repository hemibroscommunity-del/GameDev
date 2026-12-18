/* v2.3.7199: exercise the four memory options independently, with the page's own switch reader. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sw } from '../../src/game/switches.js';

const source = file => readFileSync(new URL('../../src/rendering/' + file, import.meta.url), 'utf8');
const combat = source('leaves/effects-combat.js');
const flag = combat.match(/export const DMG_FONT_2X = ([^;]+);/);
assert.ok(flag);
const twoX = new Function('sw', 'location', 'return ' + flag[1]);
const palette = source('p256.js');
const start = palette.indexOf('const PLOT_PACK_ON =');
const end = palette.indexOf('addPictureRestorer(', start);
assert.ok(start >= 0 && end > start);
const makeQueue = new Function('sw', 'WANTED', '_toPack', 'CompressionStream',
  palette.slice(start, end).replace('export function', 'function') + '\nreturn queueSourcePack;');

const before = globalThis.location;
try {
  for (const search of ['', '?dmgfont2x=0', '?plotpack=0']) {
    globalThis.location = { search };
    assert.equal(twoX(sw, location), search !== '?dmgfont2x=0');
    const queued = new Set();
    const queue = makeQueue(sw, true, queued, class {});
    const image = { autoGarbageCollect: true };
    const enabled = search !== '?plotpack=0';
    assert.equal(queue(image), enabled);
    assert.equal(queued.has(image), enabled);
    assert.equal(image.autoGarbageCollect, !enabled);
    assert.equal(queue({ destroyed: true }), false);
  }
  globalThis.location = { search: '?sfx24k=0' };
  const rate = await import('../../src/data/sfxDiet.js?rate');
  assert.equal(rate.sfxDietLowRate('bow-release'), false);
  assert.equal(rate.sfxDietLowRate('coin-pickup'), true);
  assert.equal(rate.SFX_MONO_ON, true);
  globalThis.location = { search: '?sfxmono=0' };
  const stereo = await import('../../src/data/sfxDiet.js?stereo');
  assert.equal(stereo.SFX_MONO_ON, false);
  assert.equal(stereo.sfxDietLowRate('bow-release'), true);
  let allocations = 0;
  const make = () => { allocations++; return null; };
  for (const key of ['zoneamb-sky', 'axe-chop']) {
    const original = { length: 20 * 24000, sampleRate: 24000, numberOfChannels: 2 };
    const out = await stereo.finishSfxDiet(Promise.resolve(original), original, key, make, null, { [key]: true }, true, false);
    assert.equal(out, original);
  }
  assert.equal(allocations, 0, 'disabling mono also disables both duration trims');
} finally {
  if (before === undefined) delete globalThis.location;
  else globalThis.location = before;
}
console.log('memory fallbacks passed');
