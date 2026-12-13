/* v2.3.7197 (PERF). Drive the real Wheel index, page lifecycle and update
   with a fixed clock and no GPU. A page-count cache misses a same-size
   swap. A cache based only on camera distance misses edge crossings.
   The moving-camera case compares every frame with a full bounds check. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildObjectGrid, each } from '../../src/rendering/wheelObjectGrid.js';

const source = readFileSync(new URL('../../src/rendering/wheelObjects.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export \{.*$/gm, '').replace(/^export /gm, '')
  .replaceAll('import.meta.url', 'null');

function scene(points) {
  const n = points.length;
  const kinds = ['oak', 'rock'];
  const objects = {
    worldW: 8192, worldH: 8192, n, kinds, present: [true, true],
    x: points.map(p => p[0]), y: points.map(p => p[1]), kind: points.map(p => p[2]),
    flip: new Uint8Array(n), piece: new Uint8Array(n),
    boxOf: Array.from({ length: n + 1 }, (_, i) => i),
    boxes: points.flatMap(([x, y]) => [x - 5, y - 8, x + 5, y]),
    manifest: {
      atlases: kinds.map((name, k) => ({ name, sheet: name + '.json', w: 512, h: 512 * (1 + k) })),
      objects: kinds.map(id => ({ id, pieces: [{ atlas: id, frame: id, gameW: 80, gameH: 100 }] })),
    },
  };
  const stats = { loads: 0, lateDraws: 0 };
  const noop = () => {};
  const broken = new Set(), events = [];
  const change = (type, oi) => {
    if (type === 'break') broken.add(oi); else broken.delete(oi);
    events.push({ type, oi });
  };
  const deps = {
    buildObjectGrid, each,
    wheelInfo: () => ({ objects }), wheelObjectStats: stats, wheelOnStop: noop,
    pageAddress: () => '', wheelLifeOn: () => false, buildingFireOn: () => false,
    setZoneBlockerHook: noop, onWheelBreak: noop, playerGroundDy: () => 0,
    tickWheelBreak: noop, drainWheelEvents: () => events.length ? events.splice(0) : null,
    isWheelBroken: i => broken.has(i), wheelObjectKind: noop, materialInfo: () => ({ tint: 0 }),
    wheelMouthBlockVer: () => 0, wheelMouthBlockers: () => [],
    WheelShatter: class { update() {} add() {} remove() {} }, wheelMaterialOf: noop, SHADE: {},
    WHEEL_SUN: { lx: 0.5, ly: 0.34 }, performance: { now: () => 100 },
    paletteOn: () => false, paletteStats: () => ({}), assetUrl: path => path,
    loadSheetPage: async () => ({}), forgetSheet: noop, releaseShadowTextures: noop,
    Assets: { load: async () => ({ textures: { oak: {}, rock: {} } }), unload: async () => {} },
    Sprite: class {
      constructor() { this.anchor = this.scale = { set: noop }; }
      destroy() { this.destroyed = true; }
    },
  };
  const factory = new Function(...Object.keys(deps), source + `
    return { WheelObjects, index, setWheelUnderPlots, wheelObjectsResetCounts,
      load: k => loadPage(index(), k) };`);
  const api = factory(...Object.values(deps));
  const view = new api.WheelObjects({ addChild: noop });
  const state = { currentZone: 'wheel', player: { x: 600, y: 600 } };
  const update = (x, y, w = 600, h = 800) => view.update(x, y, w, h, state);
  return { ...api, view, update, stats, state, change };
}

{
  const s = scene([[550, 550, 0], [600, 580, 1]]);
  await s.load(0);
  s.update(400, 400);
  assert.deepEqual([...s.view.sprites.keys()], [0]);
  assert.deepEqual(s.view.blockers().map(b => b.oi), [0]);
  const old = s.view.sprites.get(0);
  s.view._dropPage(s.index(), 0);
  await s.load(1);
  s.wheelObjectsResetCounts();
  s.update(400, 400);
  assert.equal(old.destroyed, true);
  assert.deepEqual([...s.view.sprites.keys()], [1], 'a page replaced at rest must appear');
  assert.deepEqual(s.view.blockers().map(b => b.oi), [1], 'only the new page blocks walking');
  assert.equal(s.stats.pages, 1);
  assert.equal(s.stats.mb, 2);
}

{
  const points = [
    [862, 1100, 0], [1050, 918, 1], [1688, 1140, 0], [1240, 1948, 0], // just touching
    [798, 1111, 0], [1300, 854, 1], [1752, 1311, 1], [1560, 2012, 0], // at the scan limit
    ...Array.from({ length: 2600 }, (_, i) => [300 + i * 127 % 3200, 240 + i * 347 % 3253, i % 2]),
  ];
  const s = scene(points);
  await s.load(0);
  await s.load(1);
  const ix = s.index();
  let reads = 0;
  ix.items = new Proxy(ix.items, { get: (items, key) => { reads++; return items[key]; } });
  const check = (cx, cy, w = 600, h = 800) => {
    s.update(cx, cy, w, h);
    const expected = new Set();
    points.forEach(([x, y], i) => {
      // Picture 80 x 100 anchored at its foot, shadow 50 right and 34 down.
      if (x + 90 >= cx - 48 && x - 40 <= cx + w + 48 && y + 34 >= cy - 48 && y - 100 <= cy + h + 48) expected.add(i);
    });
    assert.deepEqual(new Set(s.view.sprites.keys()), expected, 'bounds at ' + [cx, cy, w, h]);
  };
  check(1000, 1000);
  const first = reads;
  assert.ok(first > 0);
  for (const d of [0, 0.25, -0.25, 32, 64, -64, 0]) check(1000 + d, 1000 + d);
  check(1000, 1000, 664, 864);
  assert.equal(reads, first, 'small moves and resizes reuse the grid walk');
  check(1000, 1000, 665, 865);
  assert.ok(reads > first, 'a resize beyond the cached border must scan again');
  for (let n = 0; n < 180; n++) check(1000 + 3.75 * n, 1000 + Math.sin(n / 12) * 120);
  check(2300, 1500, 844, 390);
  check(1000, 1000, 390, 844);
}

{
  const s = scene([[600, 600, 0], [1100, 550, 0]]);
  await s.load(0);
  s.update(400, 400);
  s.setWheelUnderPlots([[580, 580, 620, 620]]);
  s.update(400, 400);
  assert.equal(s.view.sprites.size, 0);
  s.setWheelUnderPlots(null);
  s.update(400, 400);
  assert.ok(s.view.sprites.has(0));
  s.change('break', 0);
  s.update(400, 400);
  assert.equal(s.view.sprites.size, 0);
  assert.deepEqual(s.view.blockers().map(b => b.oi), [1]);
  s.change('repair', 0);
  s.update(400, 400);
  assert.ok(s.view.sprites.has(0));
  assert.equal(s.view.blockers()[0].oi, 0);
}

{
  const s = scene([[880, 1000, 0], [2340, 1200, 1]]);
  s.update(1000, 1000);
  assert.equal(s.stats.lateDraws, 0, 'shadow alone is not late');
  s.update(968, 1000);
  assert.equal(s.stats.lateDraws, 1);
  s.update(2000, 1000);
  assert.equal(s.stats.lateDraws, 1, 'a camera jump does not count as late');
  s.update(2001, 1000);
  assert.equal(s.stats.lateDraws, 2);
  await s.load(1);
  s.update(2001, 1000);
  assert.ok(s.view.sprites.has(1), 'late page becomes visible at rest');
}

console.log('Wheel visibility, page swaps, footprints and boundary crossings passed');
