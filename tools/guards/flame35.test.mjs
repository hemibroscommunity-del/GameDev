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

// v2.3.7538: mixed pages expose only registered pieces. The other slots
// must still be labels, including when the player approaches from the west.
const commons = 'public/world/ground/commons35/';
const wanted = {
  'commons-2': ['flowers-1', 'flowers-2', 'flowers-3', 'flowers-4'],
  'town-3': ['signpost-1', 'signpost-2'],
  'town-4': ['gate-1', 'fence-1', 'fence-2', 'fence-3'],
  'town-5': ['fence-down-1'],
};
for (const [name, keys] of Object.entries(wanted)) {
  const bytes = ['objects/' + name + '.png', 'shapes/' + name + '.png', 'objects/' + name + '.json'].map(file => {
    const b = read(commons + file);
    assert.equal(shipped.find(r => r.path === commons + file)?.sha256, sha(b));
    return b;
  });
  const version = bytes.map(b => sha(b).slice(0, 10)).join('-');
  const picture = await decodePng8(bytes[0], inflateSync, 4);
  const shape = await decodePng8(bytes[1], inflateSync);
  const table = JSON.parse(bytes[2]);
  const old = JSON.parse(read('public/world/objects/' + name + '.json'));
  assert.deepEqual(table.meta, old.meta);
  assert.deepEqual([picture.w, picture.h], [old.meta.size.w, old.meta.size.h]);
  assert(withShape(picture.idx, picture.stride, picture.h, shape.idx, shape.w, shape.h)?.shapeRows > 0);
  for (const key of keys) assert.deepEqual(table.frames[key], old.frames[key]);
  const all = name === 'commons-2' ? keys.concat(keys.map(key => key + '-west')) : keys;
  assert.deepEqual(Object.keys(table.frames), all);
  const register = owner.split('\n').find(line => line.includes("case '" + name + "': return "));
  assert.deepEqual(JSON.parse(register.split('return ')[1].slice(0, -1).replaceAll("'", '"')), [version, all]);
  for (const key of all) {
    const { x, y, w, h } = table.frames[key].frame;
    assert(x >= 0 && y >= 0 && x + w <= picture.w && y + h <= picture.h);
    const native = old.frames[key.replace(/-west$/, '')].frame;
    assert.deepEqual([w, h], [native.w, native.h]);
  }
}
console.log('Commons and Town frame allowlists, registration and matching shape pairs verified');
