// v2.3.7483: check the palette row as an object page loads, without Pixi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { objectDaylight } from '../../src/rendering/objectDaylight.js';
import { readPng8Chunks } from '../../src/rendering/png8Decode.js';

const paint = (name, rgb, glow = null) => {
  const row = new Uint8Array(4);
  objectDaylight(rgb, [255], 1, row, name, glow);
  return [...row].slice(0, 3);
};
const shade = paint('town-3.png', [56, 56, 56]);
const sun = paint('town-3.png', [176, 176, 176]);
assert(shade[0] < shade[1] && shade[1] < shade[2], 'cool shadow');
assert(sun[0] > sun[1] && sun[1] > sun[2], 'warm light');
assert(paint('commons-1.png', [197, 175, 22])[0] < 175, 'less yellow in the oak');
assert.deepEqual(paint('frost-1.png', [252, 251, 246]), [252, 251, 246], 'white snow');
assert.deepEqual(paint('commons-2.png', [91, 96, 204]), [91, 96, 204], 'flower');
assert.deepEqual(paint('town-1.png', [246, 135, 24], () => true), [246, 135, 24], 'lantern');

const dir = new URL('../../public/world/objects/', import.meta.url);
const { atlases } = JSON.parse(readFileSync(new URL('manifest.json', dir)));
for (const page of atlases) {
  if (page.palette === false) continue;
  const { n, plte: rgb, trns } = readPng8Chunks(readFileSync(new URL(page.image, dir)));
  const alpha = new Uint8Array(n).fill(255);
  if (trns) alpha.set(trns);
  const flat = new Uint8Array(1024), lit = new Uint8Array(1024);
  objectDaylight(rgb, alpha, n, flat, '', null);
  objectDaylight(rgb, alpha, n, lit, page.image, null);
  for (let i = 0; i < n; i++) {
    const k = 4 * i;
    assert.equal(lit[k + 3], alpha[i], page.image + ' opacity');
    assert.equal(flat[k + 3], alpha[i], page.image + ' flat opacity');
    for (let c = 0; c < 3; c++) {
      assert.equal(flat[k + c], Math.round(rgb[3 * i + c] * alpha[i] / 255), page.image + ' flat colour');
      assert(lit[k + c] <= alpha[i], page.image + ' premultiplied colour');
    }
    const dy = .299 * (lit[k] - flat[k]) + .587 * (lit[k+1] - flat[k+1]) + .114 * (lit[k+2] - flat[k+2]);
    assert(Math.abs(dy) <= 8, page.image + ' preserve light and dark detail');
  }
}
console.log('Daylight, accents and alpha verified across ' + atlases.length + ' object pages.');
