// node tools/art/check-market-life.mjs, on Node 24 with the client installed.
// Run the actual stall placement and ground sort with GPU-free texture sources.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Container, Assets, Texture, TextureSource } from 'pixi.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { MARKET_VIEWS } from '../../src/data/marketViews.js';
import { BOOTHS, CELL, createDirector, pose } from '../../src/rendering/marketLife.js';
import { applyGroundSort } from '../../src/rendering/depthSort.js';

const sheet = await decodePng8(readFileSync('public/world/objects/market-jay.png'), inflateSync);
assert.equal(sheet.w, 4 * CELL);
assert.equal(sheet.h, 4 * CELL);
assert(sheet.n <= 256);
const opaque = Array.from({ length: 16 }, (_, id) => {
  const pixels = [];
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const k = x + CELL * (id % 4) + (y + CELL * Math.floor(id / 4)) * sheet.stride;
      if (sheet.alpha[sheet.idx[k]] > 64) pixels.push([x / CELL - 0.5, y / CELL - 0.5]);
    }
  assert(pixels.length > 0);
  return pixels;
});

// Check the whole arc against raised labels, including the sealed envelope.
let samples = 0;
const seen = new Set();
for (const [key, def] of Object.entries(BOOTHS)) {
  const view = Object.values(MARKET_VIEWS).find((v) => v.key === key);
  const cx = view.width / 2 - view.dx,
    cy = view.height - view.dy - 178;
  for (let i = -1; i < def.duration * 120; i++) {
    const t = i < 0 ? -1 : i / 120;
    let count = 0,
      birds = 0;
    pose(key, t, t + 5, (id, x, y, w, h, r, opacity) => {
      assert([id, x, y, w, h, r, opacity].every(Number.isFinite));
      assert(Number.isInteger(id) && id >= 0 && id < 16);
      assert(opacity >= 0 && opacity <= 1);
      seen.add(id);
      count++;
      if (id < 12) birds++;
      if (opacity < 0.05 || id > 12) return;
      const co = Math.cos(r),
        si = Math.sin(r);
      for (const [u, b] of opaque[id]) {
        const dx = Math.abs(x + u * w * co - b * h * si - cx),
          dy = Math.abs(y + u * w * si + b * h * co - cy);
        assert(dx > 87 || dy > 14);
      }
    });
    assert(birds <= 1);
    assert(count <= { post: 2, cookhouse: 10, forge: 16 }[key]);
    samples++;
  }
}
assert.equal(seen.size, 16);
const d = createDirector(),
  points = [
    { key: 'post', x: 0, y: 0, visible: true },
    { key: 'cookhouse', x: 300, y: 0, visible: true },
    { key: 'forge', x: 600, y: 0, visible: true },
  ];
function step(t, x, quiet = false) {
  return d.tick(t, x, 0, points, quiet).key;
}
assert.equal(step(0, 155), null);
assert.equal(step(0.1, 128), 'post');
assert.equal(step(5, 127), null, 'no catch-up on resume');
assert.equal(step(5.2, 180), 'cookhouse');
assert.equal(d.ageAt('post'), -2);
assert.equal(step(5.3, 600, true), null);
assert.equal(step(5.4, 600), null);
assert.equal(step(5.5, 445), null);
assert.equal(step(5.6, 600), 'forge');
assert.equal(step(7, 600), null);
assert.equal(step(8, 173), null, 'cooldown');
points[0].visible = false;
step(22, 154);
points[0].visible = true;
assert.equal(step(22.1, 13), 'post');
assert.equal(step(22.2, 68, true), null);
assert.equal(step(0, 580), 'forge', 'new scene clock');

const reduced = { matches: false };
globalThis.matchMedia = () => reduced;
globalThis.window = { location: { search: '?paintedworld' } };
const { npcStall, loadStallArt, updateMarket } = await import('../../src/rendering/stallArt.js');
const { setPaletteRenderer } = await import('../../src/rendering/paletteTex.js');
const { whenPaletteDecided } = await import('../../src/rendering/p256.js');
const texture = (width, height) => new Texture({ source: new TextureSource({ width, height }) });
const page = texture(sheet.w, sheet.h),
  booths = texture(1280, 960);
const before = page.source.listenerCount('resize');
const load = Assets.load;
let loaded = 0;
const pages = [];
let deliverBanner;
Assets.load = async (url) => {
  if (url.includes('stall-forge-banner.png')) return new Promise((resolve) => { deliverBanner = resolve; });
  if (url.includes('/world/objects/market-')) pages.push(url);
  if (url.includes('market-jay.png')) {
    assert.match(url, /[?&]stall=1/);
    loaded++;
    return page;
  }
  return booths;
};
try {
  const first = loadStallArt(), ready = whenPaletteDecided();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(pages.length, 0, 'indexed pages must wait for the renderer decision');
  setPaletteRenderer(null); // The original PNGs still load without WebGL 2.
  // Draw the forge before its banner arrives, then check it attaches just once.
  const display = new Container(), forge = { name: 'Blacksmith Bro', x: 0, y: 0 }, market = new Container();
  await ready;
  await new Promise((resolve) => setImmediate(resolve));
  assert(deliverBanner);
  npcStall(market, display, forge);
  assert(display._stall && !display._stallBanner);
  deliverBanner(texture(49, 80));
  await first;
  npcStall(market, display, forge);
  npcStall(market, display, forge);
  assert.equal(display._stall.children.length, 1);
  assert.equal(display._stallBanner.parent, display._stall);
  assert.equal(window.__btStallArt().own.banner.h, 40);
  display.destroy();
  market.destroy();
  assert.equal(pages.length, 6);
  for (const url of pages) assert.match(url, /[?&]stall=1(&|$)/);
} finally {
  Assets.load = load;
}
assert.equal(loaded, 1);
const layer = new Container();
const npcs = Object.entries(MARKET_VIEWS)
  .filter(([, v]) => BOOTHS[v.key])
  .map(([name], id) => Object.freeze({ name, id, stall: true, alive: true, x: id * 350, y: 0 }));
const S = { npcs, camera: { x: -100, y: -200 }, _viewW: 920, _viewH: 500, player: { x: 0, y: 35 } };
const displays = new Map();
const riders = () => layer.children.filter((c) => c._ridesOn);
for (let run = 0; run < 2; run++) {
  let life;
  for (const npc of npcs) {
    const display = new Container();
    displays.set(npc.id, display);
    npcStall(layer, display, npc);
    assert(display._stall);
  }
  let visits = new Set();
  for (let i = 0; i < 1080; i++) {
    S.player.x = Math.floor(i / 360) * 350;
    life = updateMarket(life, displays, S, (i * 1000) / 60);
    applyGroundSort(layer);
    assert.equal(layer.children.length, 6);
    assert.equal(riders().length, 3);
    let birds = 0;
    for (const r of riders()) {
      assert.equal(r.x, r._ridesOn.x);
      assert.equal(r.y, r._ridesOn.y);
      assert.equal(r.zIndex - r._ridesOn.zIndex, 0.25);
      assert.equal(r.eventMode, 'none');
      if (!r.visible) continue;
      for (const sprite of r.children)
        if (sprite.visible) {
          assert.equal(sprite.texture.source, page.source);
          if (sprite.texture.frame.y < 3 * CELL) {
            birds++;
            visits.add(r.label);
          }
        }
    }
    assert(birds <= 1);
  }
  assert.equal(visits.size, 3);
  for (const quiet of [
    { _uiBusy: true },
    { isSwinging: true },
    { lastDamageTaken: 19000 },
    { _thumbPhase: 'threat' },
    { _netHold: true },
  ]) {
    updateMarket(life, displays, { ...S, ...quiet }, 19100);
    assert(riders().every((r) => !r.visible));
  }
  reduced.matches = true;
  updateMarket(life, displays, S, 20000);
  assert(riders().every((r) => !r.visible));
  reduced.matches = false;
  updateMarket(life, displays, S, 20100);
  assert(riders().some((r) => r.visible));
  updateMarket(life, displays, { ...S, camera: { x: 4000, y: 0 } }, 20200);
  assert.equal(riders().length, 0);
  updateMarket(life, displays, S, 20300);
  for (const d of displays.values()) d.destroy({ children: true });
  displays.clear();
  life.destroy();
  life.destroy();
  assert.equal(layer.children.length, 0);
  assert(!page.source.destroyed);
  assert.equal(page.source.listenerCount('resize'), before);
}
// Exercise the actual painted counter slices and only their real triggers.
const { shopBus } = await import('../../src/ui/mobile/shopBus.js');
const accents = Object.entries(MARKET_VIEWS)
  .filter(([, v]) => !BOOTHS[v.key] && v.key !== 'guildhall' && v.key !== 'gambling')
  .map(([name], id) => ({ name, id, alive: true, stall: true, x: 0, y: 0 }));
assert.equal(accents.length, 7);
S.npcs = accents;
for (const npc of accents) {
  const d = new Container();
  displays.set(npc.id, d);
  npcStall(layer, d, npc);
}
const cutCount = booths.source.listenerCount('resize');
let scene,
  ms = 0;
const cues = { acceptedBids: 2, played: { hardWood: 5, shopBuy: 1 } };
const frame = (dt = 60, wind) => {
  scene = updateMarket(scene, displays, S, (ms += dt), wind, cues);
  applyGroundSort(layer);
  const active = riders();
  for (const r of active) {
    assert.equal(r.zIndex - r._ridesOn.zIndex, 0.25);
    assert.equal(r.eventMode, 'none');
    for (const s of r.children) {
      assert([s.x, s.y, s.alpha, s.rotation, s.width, s.height].every(Number.isFinite));
      assert([page.source, booths.source].includes(s.texture.source));
      const f = s.texture.frame,
        b = r._ridesOn.texture.frame;
      if (s.texture.source === booths.source)
        assert(f.x >= b.x && f.y >= b.y && f.right <= b.right && f.bottom <= b.bottom);
    }
  }
  return active.map((r) => r.label.slice('market_detail_'.length)).sort();
};
S.player.x = 0;
assert.deepEqual(frame(), []);
cues.played.marketSold = 1;
shopBus.setNote('refused', false);
assert.deepEqual(frame(), []);
cues.played.shopBuy++;
shopBus.setNote('purchase', true);
assert.deepEqual(frame(), []);
S._uiBusy = true;
cues.acceptedBids++;
cues.played.hardWood++;
shopBus.setNote('sale', true);
assert.deepEqual(frame(), []);
S._uiBusy = false;
assert.deepEqual(frame(), ['auction', 'store', 'woodworker']);
for (let i = 0; i < 60; i++) frame(16);
assert.deepEqual(frame(), []);
window.__btWorldMap = { open: true };
assert.deepEqual(frame(), []);
window.__btWorldMap.open = false;
assert.deepEqual(frame(), ['landoffice']);
assert.deepEqual(frame(1200), []);
S.player.y += 3;
assert.deepEqual(frame(), ['gemcutter']);
frame(120);
const redY = riders()[0].children[0].y;
S._sprint = { on: true };
S.player.y += 4;
assert.deepEqual(frame(), ['feedseed', 'gemcutter']);
assert.equal(riders().find((r) => r.label.endsWith('feedseed')).children.length, 3);
for (let i = 0; i < 8; i++) frame(220);
S.player.y -= 4;
S._sprint.on = false;
assert.deepEqual(frame(), ['gemcutter']);
frame(120);
assert(riders()[0].children[0].y > redY);
frame(1200);
const oldPerformance = globalThis.performance;
try {
  globalThis.performance = { now: () => 400 };
  assert.deepEqual(frame(60, { ang: 0 }), ['sheriff']);
} finally {
  globalThis.performance = oldPerformance;
}
reduced.matches = true;
cues.acceptedBids++;
assert.deepEqual(frame(), []);
reduced.matches = false;
assert.deepEqual(frame(), []);
S._uiBusy = true;
cues.acceptedBids++;
assert.deepEqual(frame(), []);
for (let i = 0; i < 10; i++) frame(175);
S._uiBusy = false;
assert.deepEqual(frame(), [], 'no bell queued behind a long auction');
S._uiBusy = true;
cues.acceptedBids++;
frame();
S._realtimeStatus = 'disconnected';
frame();
S._realtimeStatus = 'connected';
S._uiBusy = false;
assert.deepEqual(frame(), [], 'no sound receipts across a reconnect');
S.player.x = 310;
cues.played.hardWood++;
frame();
S.player.x = 0;
assert.deepEqual(frame(), []);
assert.deepEqual(frame(), [], 'distant craft is not replayed');
S.player = { ...S.player };
cues.acceptedBids++;
assert.deepEqual(frame(), [], 'new player');
scene.destroy();
assert.equal(booths.source.listenerCount('resize'), cutCount);
assert.equal(page.source.listenerCount('resize'), before);
for (const d of displays.values()) d.destroy({ children: true });
displays.clear();
assert.equal(layer.children.length, 0);
layer.destroy({ children: true });
page.destroy(true);
booths.destroy(true);
console.log(
  'Passed',
  samples,
  'poses and label clearances, 2160 Pixi frames, seven stall events, cooldown, reduced motion, culling and teardown',
);
