/* v2.3.7195 (card PERF). Exercise the production functions without a GPU,
   with controlled browser callbacks, deliveries and renderer lifetimes. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';

function source(path) {
  return readFileSync(new URL('../../src/' + path + '.js', import.meta.url), 'utf8')
    .replace(/^import .*$/gm, '').replace(/^export /gm, '');
}
function load(code, deps, result) {
  return new Function(...Object.keys(deps), code + '\nreturn ' + result)(...Object.values(deps));
}
const turn = () => new Promise(done => setImmediate(done));

/* The browser offers 60 Hz. Offscreen renders and failed draws never count. */
for (const every of [1, 2]) {
  let tick = 0;
  const render = opts => { if (opts.fail) throw Error('lost'); };
  const app = { stage: {}, renderer: { gl: {}, render } };
  const deps = {
    window: { _pixiRenderer: { app }, __btPace: () => ({ every, changes: 0 }) },
    renderDpr: () => 2, performance: { now: () => tick * 1000 / 60 },
    requestAnimationFrame(fn) {
      tick++;
      app.renderer.render({ container: app.stage, target: {} });
      app.renderer.render({ container: {} });
      if (tick === 1) assert.throws(() => app.renderer.render({ container: app.stage, fail: true }));
      if (tick % every === 0) app.renderer.render({ container: app.stage });
      fn();
    },
  };
  const test = load(source('game/speedTest'), deps, '{ measure, drawStats, lowerRatio }');
  const result = await test.measure(4000);
  assert.equal(result.frames, 240 / every);
  assert.equal(result.callbacks, 240);
  assert.equal(result.callbackFps, 60);
  assert.equal(Math.round(result.fps), 60 / every);
  assert.equal(app.renderer.render, render);
  const gaps = test.drawStats([...Array.from({ length: 101 }, (_, i) => 16 * i), 1700]);
  assert.equal(gaps.p95, 16);
  assert.equal(gaps.p99, 16);
  assert.equal(gaps.maxMs, 100);
  assert.equal(gaps.over50, 1);
  assert.deepEqual([3, 2, 1.5, 1].map(test.lowerRatio), [2, 1.5, 0, 0]);
}
console.log('Game FPS and callback FPS separate at 60 and 30. Long gaps and resolution steps OK.');

for (const [k, name] of [['fireGoblin', 'FireGoblin'], ['skeleton', 'Skeleton']]) {
  const loot = [], bodies = [];
  let missing = false;
  const loader = load(source('rendering/' + k + 'Sprites'), {
    unloadBundle: () => Promise.resolve(),
    loadTrackedStrip(id, url) {
      if (url.includes('remnants')) return new Promise(resolve => loot.push(resolve));
      if (url.includes('fireball') || url.includes('run-s.')) return new Promise(resolve => bodies.push(resolve));
      if (missing && /walk-|run-/.test(url)) return Promise.resolve([]);
      return Promise.resolve([{ source: {} }]);
    },
  }, '{ load: load' + name + 'Sprites, unload: unload' + name + 'Sprites, hasFrames, getFrame, getRemnantsTexture }');
  const v = { load: loader.load, loadCombat: () => loader.load(true), walk: { has: loader.hasFrames }, unload: loader.unload };
  const gate = load(source('rendering/wheelMonsterArt') + "\n_zone = 'wheel';", {
    VARIANT_SPRITES: { [k]: v, mummy: { load: async () => {} } },
    MONSTER_VARIANTS: { [k]: {}, mummy: {} }, SLIME_WALK: false,
    recolorFamilyOf: () => null, heldBySibling: () => false,
    unloadVariantSprites: () => loader.unload(),
  }, '{ want, wheelArtReady, loadLook, reset: () => _looks.clear() }');
  const arch = k === 'skeleton' ? 'mummy' : k;
  if (arch === 'mummy') gate.want('mummy', 1000);
  gate.want(k, 1000);
  let full = false;
  const all = gate.loadLook(k).then(() => { full = true; });
  await turn();
  assert(!gate.wheelArtReady(arch), 'wait for combat art');
  bodies.shift()([{ source: {} }]);
  await turn();
  assert(gate.wheelArtReady(arch) && loader.getFrame('south', 0).tex.source);
  assert(!full && !loader.getRemnantsTexture(), 'full preload still waits');
  assert.equal(loot.length, 1, 'same request for combat and preload');
  await loader.unload();
  gate.reset();
  missing = true;
  gate.want(k, 2000);
  await turn();
  bodies.shift()([]);
  await turn();
  assert(!gate.wheelArtReady(k), 'empty movement strips cannot pass the gate');
  missing = false;
  gate.want(k, 7100);
  await turn();
  bodies.shift()([{ source: {} }]);
  await turn();
  assert(gate.wheelArtReady(k), 'failed body can be fetched again');
  const latest = { source: {} };
  loot.pop()([latest]);
  await turn();
  for (const release of loot) release([{ source: {} }]);
  await all;
  assert.equal(loader.getRemnantsTexture(), latest, 'stale load cannot overwrite fresh loot');
  console.log(k, 'combat, delayed loot, unload and retry OK');
}

/* Raw buffers survive canceled tasks. A stale completion cannot pack on
   a replacement renderer. A busy frame leaves the movement strip first. */
{
  const q = load(source('rendering/uploadQueue'), { sw: () => false }, '{ queueGpuUpload, uploadInPlay, setUploadInPlay, setUploadRenderer, flushGpuUploads, uploadQueueStats }');
  const raw = { resource: new Uint8Array(1) }, waiting = new Set([raw]), sent = [], packed = [];
  const renderer = { uid: 3, gl: { isContextLost: () => false }, texture: {
    initSource(s) { s._gpuData = { 3: {} }; sent.push(s); },
  } };
  let tick, play = true;
  const p = source('rendering/p256');
  const start = load(p.slice(p.indexOf('let _timer = 0;'), p.indexOf('if (typeof window', p.indexOf('let _timer = 0;'))), {
    ...q, WANTED: true, _toPack: waiting, _pk: { sent: 0 },
    setInterval: fn => { tick = fn; return fn; }, clearInterval() {},
    pack: async src => packed.push(src),
  }, 'startP256Pack');
  q.setUploadInPlay(() => play);
  q.setUploadRenderer(renderer);
  start(renderer, null);
  tick();
  assert.equal(q.uploadQueueStats().pendingLo, 1);
  q.setUploadRenderer(null);
  q.setUploadRenderer(renderer);
  tick();
  assert.equal(q.flushGpuUploads(renderer, 15), 0);
  assert(waiting.has(raw) && !packed.length);
  const walk = {};
  q.queueGpuUpload(walk, { priority: 0 });
  q.flushGpuUploads(renderer, 0);
  q.flushGpuUploads(renderer, 0);
  await turn();
  assert.deepEqual(sent, [walk, raw]);
  assert.deepEqual(packed, [raw]);
  const cold = { resource: new Uint8Array(12) };
  const small = { resource: new Uint8Array(3), _gpuData: { 3: {} } };
  const large = { resource: new Uint8Array(8), _gpuData: { 3: {} } };
  waiting.add(cold);
  waiting.add(small);
  waiting.add(large);
  tick();
  await turn();
  assert.deepEqual(packed, [raw, large, small], 'resident pictures pack while a larger upload waits');
  assert.equal(q.uploadQueueStats().pendingLo, 1);
  assert.deepEqual(sent, [walk, raw]);
  assert(waiting.has(cold));
  q.flushGpuUploads(renderer, 0);
  await turn();
  assert.deepEqual(packed, [raw, large, small, cold]);
  play = false;
  const behind = { resource: new Uint8Array(1) };
  waiting.add(behind);
  tick();
  assert.equal(packed[4], behind);
  console.log('Full frame budget, movement priority, queue reset and loading-screen path OK');
}

/* A field heading can keep its own PNG only after a successful upload.
   Simulate a rebuild without a worker and compare every palette index. */
{
  const { decodePng8 } = await import('../../src/rendering/png8Decode.js');
  const { readdirSync } = await import('node:fs');
  const dir = new URL('../../public/sprites/field/', import.meta.url);
  const bytes = new Uint8Array(readFileSync(new URL(readdirSync(dir).find(f => f.endsWith('.png')), dir)));
  const { idx } = await decodePng8(bytes, undefined, 4);
  const p = source('rendering/p256');
  const a = load(p.slice(p.indexOf('const _toPack ='), p.indexOf('let _timer = 0;')), {
    WANTED: true, sw: () => false, addPictureRestorer() {}, decodePng8, readPaletteBlob: async () => null,
  }, '{ queueSourcePack, installP256Upload, unpack, _packed, _toPack }');
  const src = Object.assign(new EventEmitter(), { resource: idx, options: { resource: idx }, _gpuData: {}, __btPng: { bytes, idx } });
  class TextureSystem {
    _renderer = { uid: 3 };
    _gl = { isContextLost: () => false };
    onSourceUpdate(s) { assert.deepEqual(s.resource, idx); }
  }
  a.installP256Upload(TextureSystem);
  const gpu = new TextureSystem();
  a.queueSourcePack(src);
  gpu.onSourceUpdate(src);
  assert.equal(src.resource, idx, 'must wait for this renderer');
  src._gpuData[3] = {};
  for (let i = 0; i < 2; i++) {
    gpu.onSourceUpdate(src);
    assert.equal(src.resource.length, 0);
    assert.equal(src.options.resource, null);
    assert.equal(src.__btPack.z, bytes);
    assert(!a._toPack.has(src) && a._packed.has(src));
    assert.equal(await a.unpack(src), true);
    assert.deepEqual(src.resource, idx);
  }
  gpu.onSourceUpdate(src);
  assert.equal(src.listenerCount('destroy'), 1);
  src.emit('destroy', src);
  assert(!a._packed.size && !a._toPack.size && !src.__btPack && !src.__btPng);
  console.log('PNG reuse, two renderer rebuilds, retirement and lossless recovery OK');
}

/* Each shared palette row has one owner across independent Pixi sources. */
{
  const p = source('rendering/paletteLoad');
  const freed = [];
  let rows = 0;
  const make = load(p.slice(p.indexOf('const plotRows'), p.indexOf('function textureOf')), {
    takePaletteRow: () => rows++, givePaletteRow: r => freed.push(r),
    makePaletteSourceOnRow: o => Object.assign(new EventEmitter(), o), makePaletteSource: () => 'private',
  }, 'pictureSource');
  const a = make(1, { rgba: [1] }), b = make(1, { rgba: [1] }), c = make(2, { rgba: [2] });
  assert.equal(rows, 2);
  assert.equal(a.rgba, b.rgba);
  assert.equal(make(0, {}), 'private');
  a.emit('destroy');
  assert.deepEqual(freed, []);
  c.emit('destroy');
  b.emit('destroy');
  assert.deepEqual(freed, [1, 0]);
  assert.equal(make(1, { rgba: [1] }).row, 2);
  console.log('Shared rows released exactly once and reacquired after rebuild');
}
