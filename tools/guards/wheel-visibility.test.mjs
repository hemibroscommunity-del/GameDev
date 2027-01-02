/* v2.3.7197 (PERF). Drive the real Wheel index, page lifecycle and update
   with a fixed clock and no GPU. A page-count cache misses a same-size
   swap. A cache based only on camera distance misses edge crossings.
   The moving-camera case compares every frame with a full bounds check. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildObjectGrid, each } from '../../src/rendering/wheelObjectGrid.js';
import { pageDropDue } from '../../src/rendering/artHolds.js';

const moduleBody = name => readFileSync(new URL('../../src/rendering/' + name, import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export \{.*$/gm, '').replace(/^export /gm, '')
  .replaceAll('import.meta.url', 'null');
/* v2.3.7177: run the real crossings with the same GPU-free sprite as the
   rest of the objects. The check runs without a client install in CI.
   Break proof, 2026-12-21: omitting crossings.clear() on page drop
   leaves one visible site and fails the unloading check. */
const source = moduleBody('commonsCrossings.js') + '\n' + moduleBody('flamePage.js') + '\n' + moduleBody('wheelObjects.js');
const creek = JSON.parse(readFileSync(new URL('../../public/world/objects/creek-1.json', import.meta.url)));
const creekTextures = Object.fromEntries(Object.entries(creek.frames).map(([key, { frame }]) =>
  [key, { width: frame.w / +creek.meta.scale, height: frame.h / +creek.meta.scale }]));

function scene(points, info = {}, now = 100) {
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
  if (info.bridges) objects.manifest.atlases.push({ name: 'creek-1', sheet: 'creek-1.json', ...creek.meta.size });
  const stats = { loads: 0, lateDraws: 0 };
  const noop = () => {};
  const broken = new Set(), events = [];
  const change = (type, oi) => {
    if (type === 'break') broken.add(oi); else broken.delete(oi);
    events.push({ type, oi });
  };
  const deps = {
    WORLD_CUTOFF: info.cutoff === true,
    markerPage: (ix, k) => {
      const marker = (label, w, h) => ({
        label, source: { pixelWidth: w, pixelHeight: h }, destroy() { this.destroyed = true; },
      });
      const markers = moduleBody('worldMarkers.js');
      return new Function('marker', markers.slice(markers.indexOf('function markerPage(')) + '\nreturn markerPage;')(marker)(ix, k);
    },
    buildObjectGrid, each, pageDropDue,
    PropFooting: class { update() {} clear() {} destroy() {} },
    RailGuide: class { update() {} clear() {} }, fitRailSprite: pic => pic,
    wheelInfo: () => ({ objects, worldW: objects.worldW, walk: { cols: 256 }, ...info }), wheelObjectStats: stats, wheelOnStop: noop,
    pageAddress: () => '', wheelLifeOn: () => false, buildingFireOn: () => false,
    setZoneBlockerHook: noop, onWheelBreak: noop, playerGroundDy: () => 0,
    tickWheelBreak: noop, drainWheelEvents: () => events.length ? events.splice(0) : null,
    isWheelBroken: i => broken.has(i), wheelObjectKind: noop, materialInfo: () => ({ tint: 0 }),
    wheelMouthBlockVer: () => 0, wheelMouthBlockers: () => [],
    WheelShatter: class { update() {} add() {} remove() {} }, wheelMaterialOf: noop, SHADE: {},
    WHEEL_SUN: { lx: 0.5, ly: 0.34 }, performance: { now: () => now },
    paletteOn: () => false, paletteStats: () => ({}), assetUrl: path => path,
    loadSheetPage: async () => { assert(!info.cutoff); return {}; }, forgetSheet: noop, releaseShadowTextures: noop,
    Assets: { load: async ({ src }) => ({ textures: src.endsWith('creek-1.json') ? creekTextures : { oak: {}, rock: {} } }), unload: async () => {} },
    Sprite: class {
      constructor() {
        this.anchor = this.scale = { set: noop };
        this.position = { set: (x, y) => { this.x = x; this.y = y; } };
      }
      destroy() { this.destroyed = true; }
    },
  };
  const factory = new Function(...Object.keys(deps), source + `
    return { WheelObjects, index, setWheelUnderPlots, wheelObjectsResetCounts,
      load: k => loadPage(index(), k) };`);
  const api = factory(...Object.values(deps));
  const layer = name => ({ addChild: sprite => { sprite.layer = name; } });
  const view = new api.WheelObjects(layer('entities'), null, layer('ground'));
  const state = { currentZone: 'wheel', player: { x: 600, y: 600 } };
  const update = (x, y, w = 600, h = 800) => view.update(x, y, w, h, state);
  return { ...api, view, update, stats, state, change };
}

// Same page admission, canonical blockers and disposal, with no stock page.
{
  const s = scene([[550, 550, 0], [600, 580, 1]], { cutoff: true });
  const page = await s.load(0);
  s.update(400, 400);
  assert.deepEqual([...s.view.sprites.keys()], [0]);
  assert.deepEqual(s.view.blockers().map(b => b.oi), [0]);
  const t = page.textures.oak;
  assert.equal(t.label, 'oak');
  assert.equal(page.bytes, 80 * 100 * 4);
  s.view._dropPage(s.index(), 0);
  assert.equal(t.destroyed, true);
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

{
  /* A page with no ordinary props of its own. It has to stream, draw
     both sides of the crossing around the player and release both layers. */
  const s = scene([[7200, 7200, 0]], {
    worldW: 6144,
    bridges: [{ road: 'bog-trail', along: 'x', x0: 20, x1: 30, y0: 19, y1: 23 }],
    fenceRuns: [{ left: 1100, right: 1500, y: 990 }],
  }, 300);   /* first streaming pass after 250 ms */
  const ix = s.index(), visible = s.view.crossings.visible;
  const [bridge, pasture] = ix.sites;
  assert.equal(ix.sites.length, 2);
  s.update(400, 400, 390, 380);
  await new Promise(resolve => setImmediate(resolve));
  s.update(400, 400, 390, 380);
  const group = visible.get(bridge);
  assert.equal(visible.size, 1);
  const deck = group.find(p => p.label === 'creek-deck');
  assert.equal(deck.layer, 'ground');
  const rails = group.filter(p => p.layer === 'entities' && ['creek-far', 'creek-near'].includes(p.label));
  assert.equal(rails.length, 2);
  assert.ok(rails.some(p => p.y < bridge.y) && rails.some(p => p.y > bridge.y));
  assert.equal(s.view.blockers().length, 0);
  s.update(404, 402, 390, 380);
  assert.equal(visible.get(bridge), group, 'camera movement reuses the sprites');
  s.update(1100, 810, 390, 380);
  assert.ok(group.every(p => p.destroyed), 'both layers release on leaving');
  const details = visible.get(pasture);
  assert.ok(details.some(p => p.label === 'creek-hay'));
  s.view._dropPage(ix, ix.creekPage);
  assert.equal(visible.size, 0, 'a dropped sheet releases its visible sites');
  assert.ok(details.every(p => p.destroyed), 'a dropped sheet leaves no detail behind');
  await s.load(ix.creekPage);
  s.update(1100, 810, 390, 380);
  assert.ok(visible.has(pasture), 'reload restores scenery at rest');
}

console.log('Wheel visibility, page swaps, footprints and boundary crossings passed');
