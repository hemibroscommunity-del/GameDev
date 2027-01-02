// Keep the oriented frame table, single backing and cutoff paths together.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { withShape } from '../../src/rendering/litLayout.js';

const read = name => readFileSync(new URL('../../' + name, import.meta.url));
const owner = String(read('src/rendering/flamePage.js'));
const worker = String(read('public/tools/world/core/ground-worker.js'));
const shipped = JSON.parse(read('tools/assets/shipped.json')).rows;
const root = 'public/world/ground/flame35/';
const sha = data => createHash('sha256').update(data).digest('hex');
const asset = path => {
  const data = read(root + path);
  assert.equal(shipped.find(row => row.path === root + path)?.sha256, sha(data), path);
  return data;
};
for (let n = 1; n <= 4; n++) {
  const bytes = asset('ground/ember-' + n + '-A.png');
  assert(worker.includes("'ember-" + n + "': '" + sha(bytes) + "'"));
  const tile = await decodePng8(bytes, inflateSync);
  assert.deepEqual([tile.w, tile.h], [1024, 1024]);
  assert(tile.alpha.every(a => a === 255));
}
const page = asset('objects/ember-1.png'), shape = asset('shapes/ember-1.png'), meta = asset('objects/ember-1.json');
assert(owner.includes('?v=' + [page, shape, meta].map(b => sha(b).slice(0, 10)).join('-')));
const dec = await decodePng8(page, inflateSync, 4), sh = await decodePng8(shape, inflateSync);
assert.deepEqual([dec.w, dec.h, dec.n, dec.stride, sh.w, sh.h], [813, 1143, 248, 816, 204, 286]);
assert.equal(withShape(dec.idx, dec.stride, dec.h, sh.idx, sh.w, sh.h).idx.length, 991440);
const { frames } = JSON.parse(meta);
const original = JSON.parse(read('public/world/objects/ember-1.json')).frames;
assert.equal(Object.keys(original).length, 10);
assert.equal(Object.keys(frames).length, 18);
for (const [key, f] of Object.entries(original)) {
  assert.deepEqual(frames[key], f);
  if (!key.startsWith('deadtree-')) {
    const west = frames[key + '-west'].frame;
    assert.deepEqual([west.w, west.h], [f.frame.w, f.frame.h]);
    assert(west.x + west.w <= dec.w && west.y + west.h <= dec.h);
  }
}
console.log('Flame materials, signed frames, version pins and indexed backing verified');
