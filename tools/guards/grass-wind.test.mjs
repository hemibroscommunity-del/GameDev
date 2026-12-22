/* v2.3.7177: test actual grass geometry and gust travel without a GPU.
   Break proof: the old uncorrected dot product fails the turning-wind
   check for a viewer well away from the map origin. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windAt, gustAt } from '../../src/game/timeOfDay.js';
import { grassRoots, grassGeometry, turnWind, bendGrass } from '../../src/rendering/grassWind.js';

const piece = { under: new Uint8Array(64 * 64) };
const info = id => ({ chunk: { under: 64, gamePx: 192 }, catalog: [{ id }, { id: 'road' }] });
test('grass follows the material on a piece, staying clear of paths and bare ground', () => {
  for (const id of ['boardwalk', 'water', 'road', 'gravel', 'frost-1', 'stone', 'lava', 'sky-2', 'town-yard']) {
    assert.equal(grassRoots(piece, info(id), 0, 0), null, id);
  }
  for (const id of ['commons', 'mist-1', 'ember-1', 'verdant-1', 'border-mist-verdant']) {
    const a = grassRoots(piece, info(id), 0, 0);
    assert.ok(a.length > 0);
    assert.deepEqual(a, grassRoots(piece, info(id), 0, 0));
    assert.equal(grassRoots({ ...piece, partial: true }, info(id), 0, 0), null);
  }
  const under = piece.under.slice();
  for (let i = 0; i < 64; i++) under.fill(1, i * 64 + 25, i * 64 + 33);
  const a = grassRoots({ under }, info('commons'), 0, 0);
  assert.ok(a.length > 0);
  for (let i = 0; i < a.length; i += 6) assert.ok(a[i] + 26 < 75 || a[i] - 17 >= 99);
});

test('the front travels downwind, and a change of bearing cannot flip it across the viewer', () => {
  const x = 920 * 70, y = 39000;
  const wind = turnWind({ ang: 0, speed: 14 }, null, x, y);
  const turned = turnWind({ ang: 0.09, speed: 14 }, wind, x, y);
  const move = turnWind({ ang: 0, speed: 14 }, wind, x + 123, y);
  const first = gustAt(x, y, 0.4, wind);
  assert.ok(first > 0.15 && gustAt(x + 70, y, 0.4, wind) < first);
  assert.ok(Math.abs(first - gustAt(x + 70, y, 1.4, wind)) < 0.04);
  assert.ok(Math.abs(first - gustAt(x, y, 0.4, turned)) < 1e-9);
  assert.equal(first, gustAt(x, y, 0.4, move));
});

test('grass bends in patches, settles, keeps its roots and clears its mesh when the field leaves view', () => {
  const roots = grassRoots(piece, info('commons'), 0, 0);
  const geometry = { ...grassGeometry(), getBuffer: () => ({ update() {} }) };
  const mesh = { geometry, vertices: geometry.vertices };
  const cam = { cx: 0, cy: 0, viewW: 192, viewH: 192 };
  const pieces = [{ draw: true, grass: roots }];
  const probe = {};
  let calm = 0, patches = 0, peak = 0, wind;
  for (let n = 0; n < 900; n++) {
    const t = n / 30;
    wind = turnWind(windAt(1234567 + t * 1000), wind, 96, 96);
    bendGrass(mesh, pieces, cam, t, wind, probe);
    const { clumps, bending, peak: lean } = probe.grass;
    if (lean === 0) calm++;
    if (bending > 0 && bending < clumps) patches++;
    peak = Math.max(peak, lean);
    assert.equal(clumps, roots.length / 6);
    for (let i = 0, p = 0; i < roots.length; i += 6, p += 12) {
      assert.equal(mesh.vertices[p + 9], roots[i + 1]);
      assert.equal(mesh.vertices[p + 8], Math.fround(roots[i] - roots[i + 2]));
    }
  }
  assert.ok(peak > 3 && peak < 22 && calm > 150 && patches > 120, JSON.stringify({ peak, calm, patches }));
  pieces[0].draw = false;
  bendGrass(mesh, pieces, cam, 31, wind, probe);
  assert.equal(mesh.alpha, 0);
  assert.ok(mesh.vertices.every(x => x === 0));
});
