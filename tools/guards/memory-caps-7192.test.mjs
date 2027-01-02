/* ═══ v2.3.7192 (card PERF): PURE JS-HEAP OPTIMIZATION GUARDS ═══
 *
 * Verifies all six separable JS-heap optimizations in pure Node against real
 * Pixi 8.17 classes and production wiring:
 *   1. fieldLean.js: retains generalized V8 shape anchors (preventing weak
 *      transition GC sweep) across Rectangle, Matrix, ObservablePoint, Bounds,
 *      TextureUvs, Container, Sprite (+ _visualBounds), Graphics, Text,
 *      TextureSource, ImageSource, BufferImageSource, and GlTexture, and
 *      exposes window.__btFieldLeanAnchors so Rollup never tree-shakes them.
 *   2. batchIdsLean.js: forces V8 DICTIONARY_ELEMENTS on BatchTextureArray.ids
 *      on first clear and resets every 64 deletions so ramping texture uids
 *      never grow 12 KB flat HOLEY_SMI_ELEMENTS arrays per pooled batch.
 *   3. gfxLean.js: fixes Pixi Graphics.destroy({ children: true }) leaking
 *      private _ownedContext while preserving explicit { context: false } and
 *      shared GraphicsContexts; clears BatchableGraphics refs on reset();
 *      deletes & compacts GCManagedHash.items into dictionary mode; sweeps
 *      unbatched GraphicsContexts >= 400 vertices and scrubs BigPool.
 *   4. textRelease.js: caps Pixi CanvasTextMetrics._measurementCache at 64
 *      entries (clearing pre-existing overflow so tiny-lru's `size === max`
 *      check triggers) and exports clearTextMetricsCache() wired into zone
 *      changes and renderer recovery.
 *   5. spriteSheets.js + zoneTransitions.js: builds prop-only walkability
 *      grids (retired town 136x144, frost 64x64) lazily on zone entry rather
 *      than eagerly for every ZONES entry at boot, and drops unused prop-only
 *      grids on zone exit without touching Wheel/worldTrial grids.
 *   6. BottomDashboard.jsx + lazyPanels.js: lazy-splits unopened dashboard
 *      panels/pickers and defers ItemDetailPopup mount behind ItemDetailGate
 *      until itemDetailBus first opens.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BatchTextureArray, BatchableGraphics, BigPool, BufferImageSource, CanvasTextMetrics,
  Container, GCManagedHash, GlTexture, Graphics, GraphicsContext, ImageSource, Matrix,
  Sprite, Text, TextureSource,
} from 'pixi.js';
import { ROOT } from './lib/fourLines.mjs';
import { installFieldLean, fieldLeanAnchors } from '../../src/rendering/fieldLean.js';
import { installBatchIdsLean } from '../../src/rendering/batchIdsLean.js';
import { installGfxRelease, sweepGraphicsContexts } from '../../src/rendering/gfxLean.js';
import { installTextRelease, clearTextMetricsCache } from '../../src/rendering/textRelease.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400)));
};

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/* ── 1. fieldLean shape anchor retention ── */
{
  const installed = installFieldLean();
  const anchors = fieldLeanAnchors();
  const has = (Ctor) => anchors.some((o) => o instanceof Ctor);
  check('1a: installFieldLean succeeds and retains >= 14 shape anchors across core Pixi classes',
    installed === true && anchors.length >= 14
    && has(Matrix) && has(Sprite) && has(Container) && has(Graphics) && has(Text)
    && has(TextureSource) && has(ImageSource) && has(BufferImageSource) && has(GlTexture),
    { installed, count: anchors.length, names: anchors.map((o) => o && o.constructor && o.constructor.name) });

  const flSrc = read('src/rendering/fieldLean.js');
  check('1b: fieldLean attaches _anchors to window.__btFieldLeanAnchors so Rollup keeps it',
    /window\.__btFieldLeanAnchors = _anchors;/.test(flSrc));
}

/* ── 2. batchIdsLean dictionary-mode ids & reset ── */
{
  const installed = installBatchIdsLean();
  const b = new BatchTextureArray();
  const initialIds = b.ids;
  b.textures[0] = { uid: 42 };
  b.ids[42] = 0;
  b.count = 1;
  b.clear();
  const dictIds = b.ids;
  check('2a: first clear converts Pixi initial ids object to a fresh dictionary-mode map',
    installed === true && dictIds !== initialIds && b.count === 0 && b._btDict === true && b.ids[42] === undefined,
    { installed, changed: dictIds !== initialIds, dict: b._btDict });

  /* Run 64 texture clears -> must allocate a fresh ids object and keep lookups exact */
  for (let i = 0; i < 64; i++) {
    const uid = 1000 + i * 37;
    b.textures[0] = { uid };
    b.ids[uid] = 0;
    b.count = 1;
    b.clear();
  }
  const afterReset = b.ids;
  b.ids[2999] = 3;
  check('2b: 64 deletions replace ids with a fresh table and preserve positive integer uid lookups',
    afterReset !== dictIds && b._btGone === 0 && b.ids[2999] === 3 && b.ids[1000] === undefined,
    { rotated: afterReset !== dictIds, gone: b._btGone, read: b.ids[2999] });
}

/* ── 3. gfxLean Pixi Graphics / BigPool / GCManagedHash lifecycle ── */
{
  const installed = installGfxRelease();
  const parent = new Container();
  const child = new Graphics();
  const owned = child._ownedContext;
  parent.addChild(child);
  parent.destroy({ children: true });
  check('3a: Container.destroy({ children: true }) destroys child Graphics._ownedContext',
    installed === true && owned.destroyed === true,
    { installed, destroyed: owned && owned.destroyed });

  const gKeep = new Graphics();
  const ctxKeep = gKeep._ownedContext;
  gKeep.destroy({ context: false });
  const shared = new GraphicsContext();
  const pShared = new Container();
  pShared.addChild(new Graphics(shared));
  pShared.destroy({ children: true });
  check('3b: explicit { context: false } and shared GraphicsContext are preserved on destroy',
    ctxKeep.destroyed === false && shared.destroyed === false,
    { keepDestroyed: ctxKeep.destroyed, sharedDestroyed: shared.destroyed });
  ctxKeep.destroy();
  shared.destroy();

  const bg = BigPool.get(BatchableGraphics);
  bg.geometryData = { vertices: [1, 2, 3], uvs: [0, 0], indices: [0, 1, 2] };
  bg.texture = { uid: 7 };
  bg._batcher = {};
  bg._batch = {};
  BigPool.return(bg);
  check('3c: BatchableGraphics.reset clears geometryData, texture, _batcher, _batch before pooling',
    bg.geometryData === null && bg.texture === null && bg._batcher === null && bg._batch === null,
    { gd: bg.geometryData, tex: bg.texture, batcher: bg._batcher, batch: bg._batch });

  const fakeRenderer = { uid: 1, gc: { now: 1, addResourceHash() {} } };
  const hash = new GCManagedHash({ renderer: fakeRenderer, type: 'resource', name: 'test' });
  const item = { uid: 123456, _gpuData: { 1: { destroy() {} } }, once() {} };
  hash.add(item);
  hash.remove(item);
  check('3d: GCManagedHash.remove deletes removed uid and compacts into dictionary mode',
    !('123456' in hash.items) && hash._btDict === true,
    { hasKey: '123456' in hash.items, dict: hash._btDict });

  const mockCtx = {
    dirty: false,
    _gpuData: {
      1: {
        isBatchable: false,
        graphicsData: {},
        geometryData: { vertices: new Array(450).fill(1), uvs: new Array(450).fill(0), indices: new Array(500).fill(0) },
      },
    },
  };
  const freed = sweepGraphicsContexts({ graphicsContext: { _managedContexts: { items: { 1: mockCtx } } } });
  check('3e: sweepGraphicsContexts empties drawn unbatched GraphicsContext arrays at >= 400 vertices',
    freed === 1400 && mockCtx._gpuData[1].geometryData.vertices.length === 0,
    { freed, left: mockCtx._gpuData[1].geometryData.vertices.length });
}

/* ── 4. textRelease CanvasTextMetrics._measurementCache LRU cap & clear ── */
{
  const mc = CanvasTextMetrics._measurementCache;
  for (let i = 0; i < 80; i++) mc.set('pre_' + i, { i });
  const installed = installTextRelease();
  const afterInstall = mc.size;
  for (let i = 0; i < 120; i++) mc.set('k_' + i, { i });
  const cappedSize = mc.size;
  const cleared = clearTextMetricsCache();
  check('4a: installTextRelease caps CanvasTextMetrics._measurementCache at 64 (even with >64 pre-existing entries) and clearTextMetricsCache empties it',
    installed === true && mc.max === 64 && afterInstall <= 64 && cappedSize === 64 && cleared === 64 && mc.size === 0,
    { installed, max: mc.max, afterInstall, cappedSize, cleared, finalSize: mc.size });

  const pr = read('src/rendering/pixiRenderer.js');
  check('4b: pixiRenderer clears CanvasTextMetrics cache on zone change and renderer destroy',
    /clearTextMetricsCache\(\)/.test(pr) && (pr.match(/_clearTextCache\(\)/g) || []).length >= 2);
}

/* ── 5. Lazy prop-only walkability grids for retired town/frost ── */
{
  const ss = read('src/game/spriteSheets.js');
  const zt = read('src/game/zoneTransitions.js');
  check('5a: spriteSheets builds prop-only walkability grids lazily via ensureZoneWalkGrid and skips eager town at boot',
    /export function ensureZoneWalkGrid\(S, zid\)/.test(ss)
    && /export function dropOtherPropGrids\(S, keepZoneId\)/.test(ss)
    && /S\.currentZone !== 'town'/.test(ss)
    && !/Object\.keys\(ZONES\)\.forEach/.test(ss));
  check('5b: zoneTransitions ensures target prop-only grid on entry/nudge/town-stay and drops departed ones on zone change',
    /ensureZoneWalkGrid\(S, zoneId\)/.test(zt)
    && /ensureZoneWalkGrid\(S, 'town'\)/.test(zt)
    && /dropOtherPropGrids\(S, to\)/.test(zt));
}

/* ── 6. Dashboard lazy split & ItemDetailGate in BottomDashboard ── */
{
  const bd = read('src/ui/mobile/BottomDashboard.jsx');
  const lp = read('src/ui/lazyPanels.js');
  check('6a: BottomDashboard renders ItemDetailGate rather than unconditionally mounting ItemDetailPopup',
    /function ItemDetailGate\(\{ stateRef \}\)/.test(bd)
    && /<ItemDetailGate stateRef=\{stateSnapRef\} \/>/.test(bd)
    && !/<ItemDetailPopup stateRef=\{stateSnapRef\} \/>/.test(bd.replace(/return everOpen \? <ItemDetailPopup stateRef=\{stateRef\} \/> : null;/, '')));
  check('6b: lazyPanels exports lazy dashboard doors (Pets, Quests, Life, Social, More, BroDoorPage)',
    /DashPetsPanel/.test(lp) && /DashQuestsPanel/.test(lp) && /DashLifeSkillsDoor/.test(lp)
    && /DashSocialPanel/.test(lp) && /DashMorePanel/.test(lp) && /DashBroDoorPage/.test(lp));
}

if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall memory-caps-7192 checks passed');
