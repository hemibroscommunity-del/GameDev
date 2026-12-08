/* ═══ v2.3.4470: A STRIP READ OFF THE PAGE'S THREAD (the page's side) ═══
 *
 * stripPack.js has the why.  This asks the reader's worker (png8Worker.js,
 * the one the Wheel's object sheets and the farm's pictures are read on) for
 * a monster strip's numbers, already cropped and packed:
 *
 *   readStrip(url, fw, fh, n) -> Promise<{ w, h, idx, pal, cells, n, fileW,
 *                                fileH } | null>
 *
 * null: no worker here, the file is not a 256-colour PNG, or it would not
 * read -- the caller then unpacks it on the page, as before
 * (zoneTextures.js).  ONE strip at a time is asked for: a strip's unpacked
 * bytes are held on the worker's side while it is read (up to 2 MB a strip,
 * and a look is fourteen), and a phone's memory counts the worker's.  The
 * worker is let go a few seconds after its last strip.
 *
 * `?stripworker=0`: every strip is unpacked on the page (the old way, for one
 * tab).  Probe: window.__btStripRead().
 */
import { pageAddress } from '../game/switches.js';   /* v2.3.5313: the page's one reader (card T) */
const _q = pageAddress();
const _off = /(^|[?&])stripworker=(0|off|false)(&|$)/.test(_q);
/* v2.3.7180 (card PERF PR 1): 30 s idle timeout (was 4 s, which terminated and
   cold-spawned png8Worker repeatedly during skateboard rides: 17-23 ms holds,
   SB-ride.md row 9). Still tears down immediately when the tab hides. */
const IDLE_MS = 30000;
const READ_MS = 20000;      /* a strip not back in this long is unpacked on the page */

let _w = null, _seq = 0, _idle = 0, _dead = false;
const _wait = new Map();
const _stats = { asked: 0, read: 0, failed: 0, ms: 0, last: '' };
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && !_wait.size && !_queueBusy()) stop();
  });
}

/** Are strips read this way here? */
export function stripReadOn() { return !_off && !_dead && typeof Worker !== 'undefined'; }

function stop() {
  if (_idle) { clearTimeout(_idle); _idle = 0; }
  if (_w) { try { _w.terminate(); } catch (e) { /* gone */ } _w = null; }
  for (const done of _wait.values()) done(null);
  _wait.clear();
}
function worker() {
  if (_w) return _w;
  try { _w = new Worker(new URL('./png8Worker.js', import.meta.url), { type: 'module' }); } catch (e) { _w = null; _dead = true; return null; }
  _w.onmessage = (ev) => {
    const m = ev.data || {};
    const done = _wait.get(m.id);
    if (!done) return;
    _wait.delete(m.id);
    done(m);
  };
  /* a worker that will not start or run: the page's way from here on */
  _w.onerror = () => { _dead = true; stop(); };
  return _w;
}
function ask(msg, transfer) {
  const w = worker();
  if (!w) return Promise.resolve(null);
  if (_idle) { clearTimeout(_idle); _idle = 0; }
  const id = ++_seq;
  return new Promise((resolve) => {
    const t = setTimeout(() => { if (_wait.delete(id)) resolve(null); }, READ_MS);
    _wait.set(id, (m) => { clearTimeout(t); resolve(m); });
    try { w.postMessage({ id, ...msg }, transfer || []); } catch (e) { clearTimeout(t); _wait.delete(id); resolve(null); }
  });
}

/* the worker let go IDLE_MS after its last answer */
function letGoWhenIdle() {
  if (_wait.size || _queueBusy()) return;
  if (_idle) clearTimeout(_idle);
  _idle = setTimeout(() => { _idle = 0; if (!_wait.size && !_queueBusy()) stop(); }, IDLE_MS);
}

/* ═══ v2.3.7184: FOUR-LANE PRIORITY SCHEDULER ON png8Worker ═══
 * Monster strips (`hi`), required whole p256 pictures (`lo`), background RAM
 * packs (`bg`, deflateOnWorker) and tiny hairmasks (`mask`) used to either
 * share one FIFO queue (`_line`) or run unqueued in parallel.  At login in
 * Brotown, 78-184 whole reads plus a burst of concurrent `deflateOnWorker`
 * jobs sat ahead of or stalled monster `readStrip` calls, leaving monsters
 * invisible for 20-120+ s.
 * Now:
 *   - `hi` (monster strips, `!whole`): strictly 1 at a time (worker RAM <= 1
 *     strip and `stripRowsAsk` plans stay in order), ALWAYS preempts everything;
 *   - `lo` (required whole p256 pictures: FX, icons, pets, HUD bars): 1 at a
 *     time, runs ahead of `bg` and `mask`;
 *   - `bg` (`deflateOnWorker`): strictly 1 at a time when `hi` and `lo` are
 *     empty, ahead of `mask` so already-uploaded multi-MB p256 buffers free
 *     promptly on arrival without ever overlapping or stalling reads;
 *   - `mask` (tiny 128px hairmasks): up to HAIRMASK_CONC at a time when `hi`,
 *     `lo`, and `bg` are empty, draining 100+ masks without trait timeouts. */
const HAIRMASK_CONC = 4;
const _isHairMask = (url) => /\/hairmask[/-]/.test(String(url));
const _sched = { hi: [], lo: [], bg: [], mask: [], busy: false, wholeBusy: 0 };
function _queueBusy() {
  return _sched.busy || _sched.wholeBusy > 0 || _sched.hi.length > 0 || _sched.lo.length > 0 || _sched.bg.length > 0 || _sched.mask.length > 0;
}
function _drain() {
  if (_sched.busy) return;
  if (_sched.hi.length) {
    if (_sched.wholeBusy > 0) return;
    const item = _sched.hi.shift();
    _sched.busy = true;
    Promise.resolve().then(item.run).then(item.res, () => item.res(null)).finally(() => {
      _sched.busy = false;
      _drain();
      letGoWhenIdle();
    });
    return;
  }
  if (_sched.lo.length) {
    if (_sched.wholeBusy > 0) return;
    const item = _sched.lo.shift();
    _sched.busy = true;
    Promise.resolve().then(item.run).then(item.res, () => item.res(null)).finally(() => {
      _sched.busy = false;
      _drain();
      letGoWhenIdle();
    });
    return;
  }
  if (_sched.bg.length) {
    if (_sched.wholeBusy > 0) return;
    const item = _sched.bg.shift();
    _sched.busy = true;
    Promise.resolve().then(item.run).then(item.res, () => item.res(null)).finally(() => {
      _sched.busy = false;
      _drain();
      letGoWhenIdle();
    });
    return;
  }
  while (!_sched.busy && !_sched.hi.length && !_sched.lo.length && !_sched.bg.length && _sched.wholeBusy < HAIRMASK_CONC && _sched.mask.length) {
    const item = _sched.mask.shift();
    _sched.wholeBusy++;
    Promise.resolve().then(item.run).then(item.res, () => item.res(null)).finally(() => {
      _sched.wholeBusy--;
      _drain();
      letGoWhenIdle();
    });
  }
}
function _enqueue(lane, run) {
  return new Promise((res) => {
    lane.push({ run, res });
    _drain();
  });
}

/** v2.3.5004: a palette PNG the page holds as a Blob, read as its numbers on
 *  the same worker -- the level-up burst's frames (levelUpBurstNumbers.js),
 *  kept packed between bursts and opened as one starts.  NOT in the strips'
 *  line: a burst's frame is wanted within a frame or two, never behind a
 *  monster's strip, and its bytes are small (a frame at most 359 x 645).
 *  -> { w, h, stride, n, idx, rgb, alpha } or null */
export function readPaletteBlob(blob) {
  if (!stripReadOn() || !blob) return Promise.resolve(null);
  return ask({ pngBlob: blob }).then((m) => {
    letGoWhenIdle();
    return m && m.ok && m.idx ? m : null;
  });
}

/** v2.3.6962 (card LIT, PR 3): a look set's shapes (tools/art/shape-bake.mjs:
 *  one grey palette PNG a set, its numbers the heights) fetched and read on
 *  the same worker, with the shapes' own limit there (png8Worker.js
 *  readShape: 5 s of silence is no shape), never on the page.  Behind the
 *  loading screen with the set's sheets (lookPalette.js).
 *  -> { w, h, idx } (idx w x h bytes) or null: the set drawn flat. */
export function readLookShapes(url) {
  if (!stripReadOn() || !url) return Promise.resolve(null);
  return ask({ lookShape: url }).then((m) => {
    letGoWhenIdle();
    return m && m.ok && m.idx && m.w > 0 && m.h > 0 ? { w: m.w, h: m.h, idx: m.idx } : null;
  });
}

/** v2.3.5257: pieces of a strip's colour numbers DEFLATED on the same
 *  worker (framePack.js: a monster strip's numbers kept a frame at a time
 *  once the chip has it), off the page's thread, and each checked there to
 *  come back as the very bytes it was (inflateRaw.js, the page's own
 *  inflater).  Each piece is a Uint8Array of its own, HANDED OVER (it is
 *  empty here after).  v2.3.7184: queued in `_sched.bg`, 1 at a time behind
 *  monster strips and required whole reads, so synchronous inflate verification
 *  never stalls or times out reads.
 *  -> Promise<{ zs: Uint8Array[] }> (raw DEFLATE, one a piece, in order),
 *  { no: true } (a piece did not come back: keep the strip as it is), or
 *  null (no worker here, or no answer). */
export function deflateOnWorker(pieces) {
  if (!stripReadOn() || !pieces || !pieces.length) return Promise.resolve(null);
  return _enqueue(_sched.bg, () => {
    if (!stripReadOn()) return null;
    return ask({ deflate: pieces }, pieces.map((u) => u.buffer)).then((m) => {
      if (m && m.no) return { no: true };
      return m && m.ok && m.checked === true && Array.isArray(m.zs) && m.zs.length === pieces.length ? { zs: m.zs } : null;
    });
  });
}

/* one monster strip at a time.  v2.3.5044: `rows`, a function giving the
   strip's bundle's rows of colours, asked when this strip's read STARTS
   (picsNumbers.js stripRowsAsk: the answers before it counted), and the answer
   carries the strip numbered for its row too (`onRow`: stripRows.js) */
/* v2.3.6961 (card LIT, PR 2): a strip's shape's address, by the page's own
   rule (zoneTextures.js registers it: this module imports no Pixi, so node
   tests it); null or no rule: no shape asked for, the strip drawn flat */
let _shapeOf = null;
export function setStripShapeOf(fn) { _shapeOf = typeof fn === 'function' ? fn : null; }
export function readStrip(url, fw, fh, n, rows, rgb, whole) {
  if (!stripReadOn()) return Promise.resolve(null);
  _stats.asked++;
  const job = async () => {
    if (!stripReadOn()) return null;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    let sent = null;
    try { sent = typeof rows === 'function' ? rows() : (rows || null); } catch (e) { sent = null; }
    const msg = { strip: String(url), fw, fh, n: n || 0 };
    if (sent) msg.rows = sent;
    if (rgb) msg.rgb = rgb;   /* v2.3.5044: a colour variant, retinted on the worker */
    if (whole) { msg.whole = true; if (typeof whole === 'string') msg.shape = whole; }   /* v2.3.6284: a picture loaded whole (readWhole, below); v2.3.6969: and its shape's address, when it has one (the pet sheet, card LIT PR 10) */
    else if (_shapeOf) { let shape = null; try { shape = _shapeOf(String(url)); } catch (e) { shape = null; } if (typeof shape === 'string' && shape) msg.shape = shape; }   /* v2.3.6961: its shape, read beside it on the worker (card LIT, PR 2) */
    const m = await ask(msg);
    if (!m || !m.ok || !m.idx || !m.pal) { _stats.failed++; _stats.last = (m && m.error) || 'no answer'; return null; }
    _stats.read++;
    _stats.ms += (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    return m;
  };
  return _enqueue(whole ? (_isHairMask(url) ? _sched.mask : _sched.lo) : _sched.hi, job);
}

/** v2.3.6284 (card HB2 PR 5): a 256-colour picture loaded WHOLE (p256.js: an effect's or an icon's twin), read as
 *  its numbers on the same worker (v2.3.7184: in `_sched.lo`/`_sched.mask`, yielding to monster strips): no crop, its own size.  `rows` as readStrip's.
 *  v2.3.6969 (card LIT, PR 10): `shape`, the picture's shape's address (litShapeUrl): read beside it on the worker and
 *  laid under its numbers (`shapeRows`, `shapeTail`, as a monster strip's); none, or one that does not fit: flat.
 *  -> Promise<{ w, h, idx, pal, onRow? } | null> (null: the page reads it, as before). */
export function readWhole(url, rows, shape) {
  return readStrip(url, 0, 0, 1, rows, null, typeof shape === 'string' && shape ? shape : true);   /* v2.3.6969: + `shape`, its shape's address (none: flat, as before) */
}

if (typeof window !== 'undefined') window.__btStripRead = () => ({ on: stripReadOn(), off: _off, dead: _dead, ..._stats, ms: Math.round(_stats.ms), qHi: _sched.hi.length, qLo: _sched.lo.length, qBg: _sched.bg.length, qMask: _sched.mask.length });
