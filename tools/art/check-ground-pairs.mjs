// Rebuild the actual Worker index and palette arrays for each tagged pair.
// Uses raw PNGs, not file hashes: A and B can have different palette orders.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodePNG } from '../world/png.mjs';
import { coloursOf, nearestIn, secondVersionIndexed } from '../../public/tools/style/process.js';
import { EDGE_CLEAR } from '../../public/tools/world/core/ground.js';

const read = path => readFileSync(new URL('../../public/' + path, import.meta.url));
const worker = read('tools/world/core/ground-worker.js').toString();
const convert = worker.slice(worker.indexOf('function indexed('), worker.indexOf('/* ── one piece ── */'));
const indexed = new Function('nearestIn', 'EDGE_CLEAR', convert + '\nreturn indexed;')(nearestIn, EDGE_CLEAR);
const man = JSON.parse(read('world/ground/manifest.json'));
const unpack = file => {
  const { width, height, data } = decodePNG(file);
  assert.equal(width, man.tile);
  assert.equal(height, man.tile);
  return indexed(data, width, coloursOf(data, 255));
};
let n = 0, saved = 0;
for (const { id, fromA } of man.swatches) {
  if (!fromA?.includes('B')) continue;
  const a = unpack(read('world/ground/' + id + '-A.png'));
  const bFile = read('world/ground/' + id + '-B.png');
  const actual = secondVersionIndexed(a), expected = unpack(bFile);
  assert(actual, id + ': indexed conversion required');
  assert.deepEqual(actual.pal, expected.pal, id + ': same ordered palette');
  assert.deepEqual(actual.idx, expected.idx, id + ': same colour at every pixel');
  saved += bFile.byteLength;
  n++;
}
assert(n > 0);
assert.equal(secondVersionIndexed(null), null, 'source missing, fall back to second file');
assert.equal(secondVersionIndexed({ data: new Uint8Array(4) }), null, 'full-colour source falls back');
console.log(n + ' tagged pairs match in both index and palette. Saved ' + saved + ' PNG bytes over the complete set.');
