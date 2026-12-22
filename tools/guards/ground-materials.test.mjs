// v2.3.7481. The phone can reconstruct B from just A. Check every pair
// through the game's indexed decoder, so a replacement can't silently
// increase the footprint or leave the fallback picture a different color.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { secondVersionIndexed } from '../../public/tools/style/process.js';

const dir = new URL('../../public/world/ground/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
assert.equal(manifest.tile, 1024);
assert.equal(manifest.ownColours, 64);
let files = 0, pairs = 0;
async function tile(name) {
  const bytes = new Uint8Array(readFileSync(new URL(name + '.png', dir)));
  const d = await decodePng8(bytes, inflateSync);
  assert(d && d.w === manifest.tile && d.h === manifest.tile, name + ' indexed dimensions');
  assert(d.n <= manifest.ownColours && d.alpha.every(a => a === 255), name + ' palette');
  files++;
  return { w: d.w, h: d.h, idx: d.idx, pal: d.rgb };
}
for (const s of manifest.swatches) {
  const a = await tile(s.id + '-A');
  for (const v of s.versions) {
    if (v === 'A') continue;
    const b = await tile(s.id + '-' + v);
    if (s.fromA?.includes(v)) {
      assert.deepEqual(b, secondVersionIndexed(a), s.id + ' rebuilt ' + v);
      pairs++;
    }
  }
}
console.log('Ground materials verified on', files, 'indexed files and', pairs, 'reconstructed pairs');
