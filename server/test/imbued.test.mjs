/* v2.3.7151. Test what is sent to Pixi, including the handedness of
 * partial blade frames, the actual indexed artwork and server verdicts. */
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { ELEMENTS } from '../../src/data/elements.js';
import { applyElemHit, monsterContacts } from '../../src/game/elemHits.js';
import { paintCut, paintBreak, paintFlight, PAINT_RECTS, CUT_STEPS, lazyPaintedRow, shotElement } from '../../src/rendering/imbued.js';

const lines = [];
const pen = { place(cell, x, y, a, w, h, alpha) {
  assert([x, y, a, w, h, alpha].every(Number.isFinite));
  assert(w && h > 0 && alpha >= 0 && alpha <= 1);
  lines.push({ cell, x, y, a, w, h, alpha });
} };
const draw = (fn, ...args) => { lines.length = 0; fn(pen, ...args); return lines.slice(); };
const close = (a, b) => assert(Math.abs(a - b) < .001, a + ' should be ' + b);
const bodies = new Set(), weapons = new Set();
for (const elem of Object.keys(ELEMENTS)) {
  const png = await readFile(new URL('../../public/sprites/fx/imbued/' + elem + '.png', import.meta.url));
  const img = await decodePng8(png, inflateSync);
  assert(img && img.w === 320 && img.h === 176 && img.n <= 256, elem);
  for (const [name, [x, y, w, h]] of Object.entries(PAINT_RECTS)) {
    const tones = new Set();
    let ink = 0, solid = 0, shaftInk = 0, tipInk = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const k = img.idx[(v + y) * img.stride + u + x];
      if (u < w * .55) shaftInk += img.alpha[k];
      else tipInk += img.alpha[k];
      if (img.alpha[k] > 190) solid++;
      if (img.alpha[k] > 22) {
        assert(v && u && v < h - 1 && u < w - 1, elem + ' ' + name + ' needs a gutter');
        ink++; tones.add(k);
      }
    }
    // Negative space matters. The trail leaves the ground and shaft
    // visible. Only the core of a staff shot needs a solid silhouette.
    assert(tones.size > 50 && ink > w * h * (name === 'spray' ? .06 : .15), elem + ' ' + name + ' has paint');
    if (name === 'arrow') assert(shaftInk < .6 * tipInk && solid < w * h * .04);
    if (name === 'blade' || name === 'spray') assert(solid < w * h * .15);
  }
  for (let d = 0; d < 8; d++) {
    const a = d * Math.PI / 4;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (const turn of [-1, 1]) {
      const cut = ms => draw(paintCut, elem, 0, 0, a, ms, 300, 120, 43, turn);
      const front = cut(120)[0];
      assert.equal(cut(120)[1].cell, 'wake');
      assert.equal(front.cell, 'cut' + CUT_STEPS / 2);
      assert.equal(Math.sign(front.w), turn);
      close(front.a, a + Math.PI / 2);
      close(front.x * dy - front.y * dx, front.w / 2);
      close(front.x * dx + front.y * dy, 43 * .7);
      assert.equal(cut(223)[0].cell, 'cut' + CUT_STEPS);
      assert.deepEqual(cut(300), []);
      assert.deepEqual(cut(195), cut(195));
      assert(cut(195).some(p => p.cell === 'spray'));
      assert(cut(195).length <= 17);
      assert(front.alpha < .6);
    }
    for (const staff of [false, true]) for (const k of [1, 1.35, 2]) {
      const shot = { isStaff: staff, _renderX: 20, _renderY: 30, _fxResX: 8, _fxResY: -4 };
      const shaft = { width: 128, height: 32 };
      const v = draw(paintFlight, elem, shot, a, .5, 411, 52.5, .457, k, shaft);
      const last = v.at(-1);
      assert.equal(v.length, staff ? 7 : 8);
      assert.equal(v[0].cell, 'wake');
      assert.equal(v[1].cell, 'spray');
      assert.equal(last.cell, staff ? 'orb' : 'arrow');
      assert.equal(last.alpha, .5);
      assert.equal(v.filter(p => p.cell === 'orb' || p.cell === 'arrow').length, 1);
      if (staff) { close(last.x, 28); close(last.y, 26); bodies.add(last.a); }
      else {
        assert.equal(v.at(-2).cell, shaft);
        close(v.at(-2).x, last.x);
        close(v.at(-2).y, last.y);
        close(last.x + dx * last.w / 2, 28 + dx * 52.5 * .543);
        close(last.y + dy * last.w / 2, 26 + dy * 52.5 * .543);
        weapons.add(JSON.stringify(v.slice(0, 5)));
      }
    }
  }
  const b = { elem, ang: 0, ex: 10, ey: 40, ez: 24 };
  const burst = draw(paintBreak, b, 0)[0];
  assert.equal(burst.cell, 'burst');
  close(burst.y, 16);
  assert.deepEqual(draw(paintBreak, b, .5), []);
  assert.equal(shotElement({ _projElem: elem, element: 'wrong' }), elem);
  assert.equal(shotElement({ _releaseElem: null, _fxElem: elem }), null);
  assert.equal(shotElement({ element: elem, ice: true, isStaff: true }), elem);
}
assert.equal(bodies.size, 10);
assert.equal(weapons.size, 10 * 8 * 3);
for (const elem of [null, '__proto__', 'toString', 'unknown', 42]) assert.equal(shotElement({ element: elem }), null);
const S = { currentZone: 'wheel', player: { x: 50, y: 90 } };
const hit = { monsterId: 'mob', dmgTaken: 3, elem: 'storm', attackerX: 0, attackerY: 90 };
for (const flag of [{ blocked: true }, { dodged: true }, { dmgTaken: 0 }, { parried: true }, { zone: 'away' },
  { elem: 'constructor' }, { ability: 'shock' }, { ability: 'poison' }, { ability: 'burn' }, { monsterId: null }])
  applyElemHit(S, { ...hit, ...flag }, 1000);
assert.equal(monsterContacts(S), undefined);
applyElemHit(S, hit, 1200);
applyElemHit(S, hit, 1250, { renderX: 250, renderY: 90 });
S.player.x = 900;
assert.equal(monsterContacts(S)[0].x, 40);
assert.equal(monsterContacts(S)[1].x, 240);
for (let i = 0; i < 64; i++) applyElemHit(S, hit, 1300);
assert.equal(monsterContacts(S).length, 16);
// The already loaded source gets exactly the previous per-cell geometry,
 // but no wrapper until it is drawn. Repeated accesses keep identity.
const created = [];
const row = lazyPaintedRow((...rect) => { const value = { rect }; created.push(value); return value; });
assert.equal(created.length, 0);
for (const [name, rect] of Object.entries(PAINT_RECTS)) {
  assert.deepEqual(row(name).rect, rect);
  assert.equal(row(name), row(name));
}
for (let i = 1; i <= CUT_STEPS; i++) {
  const [x, y, w, h] = PAINT_RECTS.blade;
  assert.deepEqual(row('cut' + i).rect, [x, y, w * i / CUT_STEPS, h]);
  assert.equal(row('cut' + i), row('cut' + i));
}
assert.equal(created.length, Object.keys(PAINT_RECTS).length + CUT_STEPS);
for (const name of ['cut0', 'cut17', 'cut01', 'cutNaN', '__proto__', 'unknown']) assert.equal(row(name), undefined);
console.log('PASS 60 painted cells, 160 cuts, 480 flights, release selection and direct monster contacts');
