/* v2.3.7177: the same standing sprites can stream, break, mend, and
   change atlas while the camera never moves. Drive the real class with
   tiny fake sprites, so a server-only checkout needs no Pixi install.
   Break proof: skip the remove(rec) on a replacement and the old rider
   and shade fail the replacement check. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { destroyTextures } from '../../src/rendering/bulkTexDestroy.js';

const code = readFileSync(new URL('../../src/rendering/propFooting.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
class Sprite {
  constructor(tex) {
    this.tex = tex;
    this.anchor = { set() {} };
    this.scale = { set: (w, h) => { this.w = w * 160; this.h = h * 64; } };
    this.position = { set: (x, y) => { this.x = x; this.y = y; } };
  }
  destroy() { this.destroyed = true; this.parent.removeChild(this); }
}
const layer = () => ({
  sprites: new Set(),
  addChild(s) { this.sprites.add(s); s.parent = this; },
  removeChild(s) { this.sprites.delete(s); },
});
const ground = layer(), entities = layer();
let mat = null, shore = false;
const groundAt = x => shore && x > 200 ? { id: 'water', water: true } : mat;
const Footing = Function('Sprite', 'wheelGroundAt', 'document', 'destroyTextures', code + '\nreturn PropFooting;')(Sprite, groundAt, undefined, destroyTextures);
const v = new Footing(ground, entities);
const page = v.page = {
  cells: Array.from({ length: 6 }, (_, i) => ({ i, destroy() { this.gone = true; } })),
  base: { destroy(source) { this.gone = source; } },
};
const o = { x: [200], y: [300], piece: [0], kind: [0], kinds: ['crate'], flip: [0], rails: {} };
const ix = { o, pk: [1], w: [0, 50], scl: [0, 1] };
const sprites = new Map([[0, {}]]);
const draw = () => v.update(ix, sprites);
const cells = () => Array.from(ground.sprites, p => p.tex.i);
draw();
assert.deepEqual(cells(), [0], 'the contact is present while waiting for ground');
mat = { id: 'commons' };
for (let i = 0; i < 10; i++) draw();
assert.equal(ground.sprites.size, 2, 'the crate scuffs the soil');
assert.equal(entities.sprites.size, 1);
assert.equal([...entities.sprites][0]._ridesOn, sprites.get(0));
const first = [...ground.sprites, ...entities.sprites];
for (let i = 0; i < 20; i++) draw();
assert.deepEqual([...ground.sprites, ...entities.sprites], first);
const fresh = { _mendA: 0.24 };
sprites.set(0, fresh);
draw();
assert.ok(first.every(p => p.destroyed), 'a same-index replacement releases every old mark');
for (const p of [...ground.sprites, ...entities.sprites]) assert.equal(p.alpha, p._baseAlpha * fresh._mendA);
sprites.clear();
draw();
assert.equal(ground.sprites.size + entities.sprites.size, 0, 'a break leaves no stray tufts');

function sample(kind, material, rail) {
  o.kinds[0] = kind;
  o.rails[0] = rail;
  mat = material;
  sprites.set(0, {});
  draw();
}
sample('signpost', { id: 'boardwalk' });
assert.deepEqual(cells(), [0]);
assert.equal(entities.sprites.size, 0);
shore = true;
sample('signpost', { id: 'commons' });
assert.deepEqual(cells(), [0], 'keep soil out of the water');
assert.equal(entities.sprites.size, 0);
shore = false;
sample('haystack', { id: 'commons' });
assert.ok(cells().includes(3), 'loose straw');
sample('gate', { id: 'road' }, { arch: true, gate: true, span: 210 });
assert.deepEqual(cells(), [0, 0]);
assert.deepEqual([...ground.sprites].map(p => p.x), [96, 306], 'two arch feet, clear underneath');
sample('fence-down', { id: 'road' }, { gate: true, vertical: true, span: 90 });
assert.deepEqual(cells(), [2, 0, 0]);
assert.equal([...ground.sprites][0].y, 255);
o.piece[0] = 1;
o.flip[0] = 1;
sample('wildfruit', { id: 'commons' });
assert.equal([...ground.sprites][0].x, 272, 'a mirrored tree rests on its off-centre roots');
v.clear();
assert.equal(v.live.size + ground.sprites.size + entities.sprites.size, 0);
assert.ok(!page.base.gone);
draw();
v.destroy();
assert.equal(ground.sprites.size + entities.sprites.size, 0);
assert.ok(page.base.gone && page.cells.every(c => c.gone));
console.log('Prop contacts, ground materials, gate clearances and texture teardown passed.');
