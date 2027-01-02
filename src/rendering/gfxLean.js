/* ═══ v2.3.4080: A BIG DRAWING'S BUILDING LISTS LET GO ONCE IT IS BUILT (`?gfxlean`) ═══
 *
 * The owner, 2026-11-03: "Raise to 38 MB + trim" (the memory check's heap
 * line; docs/specs/heap-trim-2026-11-03.md).  Heap snapshots of the check's
 * trip named the biggest single holder of the page's JavaScript objects: the
 * Wheel minimap's roads, river and railway (wheelMinimap.js `lines`), one
 * Graphics stroked once for the whole long Wheel -- ~26,600 points of
 * triangles with their round joins, kept as THREE plain arrays of numbers
 * (its points, their texture places and the triangles' corners: ~1.0 MB of
 * the heap) for the whole session, on every stop of the trip.
 *
 * Pixi 8 (GraphicsContextSystem) fills those arrays (`geometryData`) when it
 * builds a Graphics' shapes into triangles.  A SMALL Graphics (under 400
 * numbers: `isBatchable`) is copied from them into the shared batch every
 * time its layer's draw list is rebuilt, so it needs them.  A BIG one is not
 * batched: Pixi copies them ONCE into its own vertex and index buffers
 * (`graphicsData`, the typed arrays the graphics chip draws from, kept) and
 * never reads them again -- until the drawing changes (`dirty`), when Pixi
 * empties and refills them itself (buildContextBatches), or Pixi's own
 * collector unloads it (GraphicsContext.unload: a fresh build next time it
 * is drawn).  So once that copy exists, the three arrays are emptied here,
 * as Pixi's own reset() empties them (`length = 0`, the same arrays): what
 * the chip draws is the copy, and is the same to the pixel.
 *
 * leanGraphics(g) is called for a big Graphics drawn once (the minimap's
 * lines, buildings and places, each frame: a few property reads, a no-op
 * once done).  It does nothing to a Graphics that is batched, not yet drawn
 * or has fewer than MIN numbers.
 *
 * `?gfxlean=0` keeps the arrays (the page as before), or the Test panel's
 * Memory savers row, from the next load (game/clientOff.js).
 */
import { Graphics, BatchableGraphics, GCManagedHash, BigPool } from 'pixi.js';
import { clientOffAtLoad } from '../game/clientOff.js';
import { sw } from '../game/switches.js';   /* v2.3.5315: the page's one reader (card T) */
import { heapTrimOn } from './heapTrim.js';

/* v2.3.7192 (card PERF): Pixi's own isBatchable cutoff is 400 vertices; any
   drawn, unbatched Graphics (!isBatchable && graphicsData) has already copied
   its arrays into GPU vertex/index buffers, so lowering MIN from 4000 to 400
   also reclaims medium static Graphics (places 96 KB, frameBorder 18 KB, road 8 KB). */
const MIN = 400;

const _off = (() => {
  try {
    if (sw('gfxlean')) return true;
    return clientOffAtLoad('gfxlean');
  } catch (e) { return false; }
})();

/* the QA probe (window.__btGfxLean): drawings let go, and the numbers freed */
const _stats = { on: !_off, lean: 0, numbers: 0, contexts: 0, resets: 0, hashCompacts: 0 };
try { if (typeof window !== 'undefined') window.__btGfxLean = _stats; } catch (e) { /* no page */ }

function leanContext(ctx) {
  const all = ctx && ctx._gpuData;
  if (!all || ctx.dirty) return 0;
  let freed = 0;
  for (const k in all) {
    const gc = all[k];
    /* drawn (its own buffers made), not batched, not dirty (Pixi rebuilds it
       from the shapes then, refilling the lists itself) */
    if (!gc || gc.isBatchable || !gc.graphicsData || !gc.geometryData) continue;
    const d = gc.geometryData;
    if (!d.vertices || d.vertices.length < MIN) continue;
    freed += d.vertices.length + d.uvs.length + d.indices.length;
    d.vertices.length = 0;
    d.uvs.length = 0;
    d.indices.length = 0;
  }
  if (freed) { _stats.lean++; _stats.numbers += freed; }
  return freed;
}

/** Let go of a big, drawn, unbatched Graphics' building lists (the header).
 *  Returns how many numbers it freed (0 almost always). */
export function leanGraphics(g) {
  if (_off || !g || g.destroyed) return 0;
  return leanContext(g.context);
}

/* v2.3.7192 (card PERF): Pixi 8.17 JS-heap lifecycle fixes (gated on ?gfxlean=0 / ?heaptrim=0):
   1. Graphics.prototype.destroy({ children: true }) checks `this._ownedContext && !options`,
      so destroying any Container with children leaks every child Graphics' private
      _ownedContext (53+ orphaned GraphicsContexts after 3 trips and on renderer recovery).
      Honor Pixi's documented contract: destroy _ownedContext unless options.context === false.
   2. BatchableGraphics.prototype.reset() leaves geometryData, texture, _batcher, _batch
      pointing at old objects while idle inside BigPool. Clear them on reset.
   3. GCManagedHash.prototype.remove() writes `items[uid] = null` and waits for 10,000 nulls
      before compacting, ramping flat V8 HOLEY_SMI_ELEMENTS arrays (~56 KB across 7 hashes).
      Delete on remove and compact into sparse-mode dictionary elements every 64 removals. */
export function installGfxRelease() {
  if (_off || !heapTrimOn()) return false;
  let ok = false;
  const GProto = Graphics && Graphics.prototype;
  if (GProto && !GProto.__btGfxRel && typeof GProto.destroy === 'function') {
    GProto.__btGfxRel = true;
    const gDestroy = GProto.destroy;
    GProto.destroy = function releasingGraphicsDestroy(options) {
      if (this._ownedContext && !this._ownedContext.destroyed && options && typeof options === 'object' && options.context !== false && options.context !== true) {
        try { this._ownedContext.destroy(options); _stats.contexts++; } catch (e) { /* already gone */ }
      }
      return gDestroy.call(this, options);
    };
    ok = true;
  }
  const BGProto = BatchableGraphics && BatchableGraphics.prototype;
  if (BGProto && !BGProto.__btGfxRel && typeof BGProto.reset === 'function') {
    BGProto.__btGfxRel = true;
    const bgReset = BGProto.reset;
    BGProto.reset = function leanBatchableGraphicsReset() {
      const r = bgReset.call(this);
      this.geometryData = null;
      this.texture = null;
      this._batcher = null;
      this._batch = null;
      _stats.resets++;
      return r;
    };
    ok = true;
  }
  const HProto = GCManagedHash && GCManagedHash.prototype;
  if (HProto && !HProto.__btGfxRel && typeof HProto.remove === 'function') {
    HProto.__btGfxRel = true;
    const hRemove = HProto.remove;
    HProto.remove = function compactGcHashRemove(item, ...args) {
      const had = !!(item && this.items && this.items[item.uid]);
      const r = hRemove.call(this, item, ...args);
      if (had && this.items && this.items[item.uid] === null) {
        delete this.items[item.uid];
        this._btGone = (this._btGone || 0) + 1;
        if (!this._btDict || this._btGone >= 64) {
          const fresh = Object.create(null);
          fresh[0x100000] = null;
          delete fresh[0x100000];
          for (const k in this.items) {
            const v = this.items[k];
            if (v != null) fresh[k] = v;
          }
          this.items = fresh;
          this._btDict = true;
          this._btGone = 0;
          _stats.hashCompacts++;
        }
      }
      return r;
    };
    ok = true;
  }
  return ok;
}

/** Sweep every drawn unbatched GraphicsContext managed by `renderer` and scrub
 *  idle pooled BatchableGraphics in Pixi's BigPool. Safe on zone change, 5s tick,
 *  and renderer recovery. */
export function sweepGraphicsContexts(renderer) {
  if (_off) return 0;
  let freed = 0;
  const items = renderer && renderer.graphicsContext && renderer.graphicsContext._managedContexts && renderer.graphicsContext._managedContexts.items;
  if (items) {
    for (const k in items) {
      const ctx = items[k];
      if (ctx) freed += leanContext(ctx);
    }
  }
  try {
    const pool = BigPool && BigPool._poolsByClass && BigPool._poolsByClass.get(BatchableGraphics);
    if (pool && pool._pool && pool._index > 0) {
      for (let i = 0; i < pool._index; i++) {
        const b = pool._pool[i];
        if (!b) continue;
        b.geometryData = null;
        b.texture = null;
        b._batcher = null;
        b._batch = null;
      }
    }
  } catch (e) { /* older pixi */ }
  return freed;
}
