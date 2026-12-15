/* ═══ v2.3.7186 (card PERF): BUDGETED PER-FRAME GPU UPLOAD & DISPLAY PACER ═══
 *
 * Riding the skateboard toward a Wheel enemy land triggers three main-thread
 * bursts at once:
 *   1. Monster strips (zoneTextures.js) and Wheel object pages
 *      (wheelObjects.js) were never pre-uploaded to the GPU during preloading,
 *      so Pixi synchronously invoked gl.texImage2D for every newly visible
 *      strip/page inside one app.render() pass (5x render spike on first sight).
 *   2. Ahead ground chunks (wheelGround.js, up to 6 in flight on the board)
 *      and p256.js drainPack() called renderer.texture.initSource() with no
 *      per-frame budget, stacking multiple synchronous uploads on one frame.
 *   3. The exact frame a monster look became ready, entityRenderer created
 *      displays + 3-4 Canvas2D Text nameplates for every in-range monster in
 *      one frame.
 *
 * This leaf module (zero Pixi imports, zero .resource reads) provides:
 *   - queueGpuUpload(src, opts): schedules pre-upload via initSource() across
 *     frames (priority 0 = walk/idle strips, object pages, ahead ground;
 *     priority 1 = attack/hit/death strips, background p256).  Behind a loading
 *     screen (!inPlay) or with ?stripgentle=0, runs immediately with zero delay.
 *   - flushGpuUploads(renderer, frameElapsedMs): called once per frame after
 *     app.render().  Skips when the current frame already spent >= 14 ms
 *     (starvation-guarded after 3 frames) and otherwise uploads at most 1-2
 *     sources within a 2.0 ms budget.
 *   - takeMonsterDisplaySlot(frameNow): caps new monster display + nameplate
 *     creations to 2 per frame while in play in the Wheel so newly arrived
 *     monster groups appear smoothly over 2-4 frames with no text-bake spike.
 *
 * Probe: window.__btUploadQueue().
 */
import { sw } from '../game/switches.js';

const MAX_PER_FRAME = 2;
const BUDGET_MS = 2.0;
const BUSY_FRAME_MS = 10.0;
const SKIP_FRAME_MS = 14.0;
const MAX_DEFER_FRAMES = 3;
const MONSTER_DISPLAYS_PER_FRAME = 2;

const _q = {
  renderer: null,
  playFn: null,
  hi: [],
  lo: [],
  seen: new Set(),
  deferredFrames: 0,
  monStamp: -1,
  monCount: 0,
  stats: {
    queued: 0,
    uploaded: 0,
    hiUploaded: 0,
    loUploaded: 0,
    skipped: 0,
    budgetSkips: 0,
    maxMs: 0,
    maxWaitMs: 0,    /* v2.3.7195: oldest request at its turn */
    alreadyOnGpu: 0, /* the source reached the GPU before its queued turn */
    monsterDeferred: 0,
  },
};

function _off() {
  try {
    if (typeof window !== 'undefined' && window.__btNoUploadQueue === true) return true;
    return sw('stripgentle');
  } catch (e) { return false; }
}

/** True while the world is in play (no loading veil, tab visible). */
export function uploadInPlay() {
  if (_off() || !_q.playFn) return false;
  try { return +_q.playFn() > 0; } catch (e) { return false; }
}

/** Wired alongside zoneTextures.setStripPlay so loading screens never wait. */
export function setUploadInPlay(fn) {
  _q.playFn = typeof fn === 'function' ? fn : null;
}

/** Registered by pixiRenderer on init and cleared on destroy/rebuild. */
export function setUploadRenderer(renderer) {
  if (_q.renderer !== renderer) {
    /* Invoke pending onDone callbacks (e.g. letGoOfColours) cleanly only if
       already uploaded, otherwise drop stale queue entries from dead renderer. */
    _q.hi.length = 0;
    _q.lo.length = 0;
    _q.seen.clear();
    _q.deferredFrames = 0;
  }
  _q.renderer = renderer || null;
}

function _isOnGpu(src, r) {
  return !!(src && r && src._gpuData && src._gpuData[r.uid]);
}

function _uploadOne(src, r) {
  if (!src || src.destroyed) return false;
  if (_isOnGpu(src, r)) return true;
  if (!r || !r.texture || typeof r.texture.initSource !== 'function') return false;
  try {
    const gl = r.gl;
    if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) return false;
    r.texture.initSource(src);
    return _isOnGpu(src, r);
  } catch (e) {
    return false;
  }
}

/** Schedule a Pixi TextureSource for budgeted per-frame GPU pre-upload.
 *  Returns true if queued for later flush, false if handled immediately or skipped. */
export function queueGpuUpload(src, opts) {
  if (!src || src.destroyed) return false;
  const priority = (opts && opts.priority != null) ? opts.priority : 1;
  const onDone = (opts && typeof opts.onDone === 'function') ? opts.onDone : null;
  const immediate = !!(opts && opts.immediate);
  const r = _q.renderer;

  if (!r || _isOnGpu(src, r)) {
    if (onDone && _isOnGpu(src, r)) { try { onDone(src); } catch (e) { /* best-effort */ } }
    return false;
  }
  /* Behind a loading screen, off-ramp active, or caller demanded immediate upload */
  if (immediate || !uploadInPlay()) {
    const ok = _uploadOne(src, r);
    if (ok) {
      _q.stats.uploaded++;
      if (onDone) { try { onDone(src); } catch (e) { /* best-effort */ } }
    }
    return false;
  }
  if (_q.seen.has(src)) return true;
  _q.seen.add(src);
  const queuedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const item = { src, onDone, hi: priority <= 0, queuedAt };
  if (item.hi) _q.hi.push(item);
  else _q.lo.push(item);
  _q.stats.queued++;
  return true;
}

/** Drain at most 1-2 queued GPU texture uploads within a tight per-frame ms budget.
 *  Called once per frame by pixiRenderer right after app.render(). */
export function flushGpuUploads(renderer, frameElapsedMs) {
  const r = renderer || _q.renderer;
  if (!r || (!_q.hi.length && !_q.lo.length)) return 0;
  if (!r.texture || typeof r.texture.initSource !== 'function') return 0;
  try {
    const gl = r.gl;
    if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) return 0;
  } catch (e) { return 0; }

  const elapsed = Number(frameElapsedMs) || 0;
  if (elapsed >= SKIP_FRAME_MS && _q.deferredFrames < MAX_DEFER_FRAMES) {
    _q.deferredFrames++;
    _q.stats.budgetSkips++;
    return 0;
  }
  _q.deferredFrames = 0;

  const busy = elapsed >= BUSY_FRAME_MS;
  const maxCount = busy ? 1 : MAX_PER_FRAME;
  const budgetMs = busy ? 1.0 : BUDGET_MS;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let uploaded = 0;

  while (uploaded < maxCount && (_q.hi.length || _q.lo.length)) {
    const item = _q.hi.length ? _q.hi.shift() : _q.lo.shift();
    _q.seen.delete(item.src);
    if (!item.src || item.src.destroyed) { _q.stats.skipped++; continue; }
    const u0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    _q.stats.maxWaitMs = Math.max(_q.stats.maxWaitMs, Math.round(u0 - item.queuedAt));
    if (_isOnGpu(item.src, r)) {
      _q.stats.alreadyOnGpu++;
      _q.stats.skipped++;
      if (item.onDone) { try { item.onDone(item.src); } catch (e) { /* best-effort */ } }
      continue;
    }
    const ok = _uploadOne(item.src, r);
    const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - u0;
    if (ms > _q.stats.maxMs) _q.stats.maxMs = +ms.toFixed(2);
    if (ok) {
      uploaded++;
      _q.stats.uploaded++;
      if (item.hi) _q.stats.hiUploaded++;
      else _q.stats.loUploaded++;
      if (item.onDone) { try { item.onDone(item.src); } catch (e) { /* best-effort */ } }
    } else {
      _q.stats.skipped++;
    }
    if ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0 >= budgetMs) break;
  }
  return uploaded;
}

/** Rate-limit new Wheel monster display + Canvas2D nameplate creations to
 *  MONSTER_DISPLAYS_PER_FRAME per frame while in play so newly-ready looks
 *  do not spike entityMs + appMs on a single frame. */
export function takeMonsterDisplaySlot(frameNow) {
  if (!uploadInPlay()) return true;
  if (frameNow !== _q.monStamp) {
    _q.monStamp = frameNow;
    _q.monCount = 0;
  }
  if (_q.monCount < MONSTER_DISPLAYS_PER_FRAME) {
    _q.monCount++;
    return true;
  }
  _q.stats.monsterDeferred++;
  return false;
}

/** QA probe and unit-test accessor. */
export function uploadQueueStats() {
  return {
    ..._q.stats,
    pending: _q.hi.length + _q.lo.length,
    pendingHi: _q.hi.length,
    pendingLo: _q.lo.length,
    inPlay: uploadInPlay(),
  };
}

if (typeof window !== 'undefined') {
  window.__btUploadQueue = uploadQueueStats;
}
