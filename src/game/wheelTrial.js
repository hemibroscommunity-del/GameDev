import { WORLD_CUTOFF } from './worldCutoff.js';
/* ═══ v2.3.2943: THE WHEEL TRIAL — the game's side of the ground worker ═══
 *
 * `?trial=wheel` (src/game/worldTrial.js) turns the World View into the whole
 * Wheel at full size, its ground laid on the phone from the owner's swatches
 * by public/tools/world/core/ground-worker.js.  This module is the one place
 * that talks to that worker: it starts it, asks it for pieces of ground, and
 * keeps what the rest of the game needs from it --
 *
 *   the walk grid   where the sea and the rivers stop you, as the rows of
 *                   booleans isSolid() reads (false = blocked) -- but made a
 *                   row at a time as they are read: the Wheel is 1792 x 1792
 *                   cells, and as plain rows that is 3.2 million booleans,
 *                   ~26 MB on iPhone Safari.  Held as bits it is 400 KB.
 *                   v2.3.3298: the bits come a BLOCK at a time, as the
 *                   worker builds the blocks round you (core/worldblocks.js:
 *                   it no longer builds the whole Wheel), ~4 KB a block.
 *   the overview    the whole Wheel, small, in the plan's colours: the
 *                   underlay for ground still being laid, and the Map panel.
 *   the numbers     for the trial's readout.
 *
 * The worker lives only while you are in (or walking into) the Wheel:
 * worldTrial.syncWorldTrial stops it a few seconds after you leave, which
 * frees the plan and every unpacked swatch with it (the ZONE-ASSET rule in
 * CLAUDE.md: what a zone loads, it frees on the way out).
 *
 * No pixi here: tiledMaps.js reaches this module through worldTrial.js, and
 * tools/qa/qa-mapfree-race.mjs loads that straight into Node.
 */

/* Served as-is from public/, never bundled: it imports the World Builder's
   own modules, which live there too. */
const WORKER_URL = '/tools/world/core/ground-worker.js';
import { landLook, hexRgb } from '../data/wheelLands.js';   /* v2.3.3024: each land's flat colour */
import { wheelLong, noteWheelBuilt } from './wheelSize.js';   /* v2.3.3315: which Wheel the room plays */
import { clientOffAtLoad } from './clientOff.js';   /* v2.3.3755: the Test panel's Memory savers */
import { fillOrder } from './zoneGate.js';   /* v2.3.4400: the gate's pieces, nearest the arrival first */
import { PAINTED_WORLD } from './paintedWorld.js';
import { sw, swHas, pageAddress } from './switches.js';   /* v2.3.5310: the page's one reader (card T); v2.3.5311 its address */
import { hereCells, hereFor } from './hereCells.js';   /* v2.3.6720: the last few cells' answers (card PRT) */
import { assetUrl } from './assetUrl.js';   /* v2.3.6744: the objects' manifest at its file's version (card KEEP) */
import { stallDoors } from './stallTown.js';   /* v2.3.7060: the stall town's doors (card STL) */

const ROW_KEEP = 160;          /* walk-grid rows kept made, a byte a cell (v2.3.3315: 1.8 KB today, 7 KB on the long Wheel; a JS array was ~14 KB and would be ~58) */
/* v2.3.3298: the Wheel's walls come a block at a time (the worker's 'block':
   public/tools/world/core/worldblocks.js), ~4 KB each; the ones furthest
   from the last read go past this many */
const BLOCK_KEEP = 96;
const UNDER_KEEP = 160;        /* v2.3.2967: pieces whose ground-underfoot is kept, 4 KB each */

let _w = null;
let _initP = null;
let _info = null;
let _grid = null;
/* v2.3.3298: the walls of each block the worker has built: "I,J" -> { x, y,
   w, h, walk, swim } (cells, one bit a cell of the block) -- and the rows the
   walk grid has made from them, so a block that comes can unmake its rows */
const _blocks = new Map();
let _rowsMade = null;
let _overview = null;
let _overviewLands = null;     /* v2.3.3024: the same, each land one flat colour */
let _seq = 0;
const _pending = new Map();    /* request id -> { resolve, reject } */
const _warm = new Map();       /* "i,j" -> a piece laid ahead by the zone gate, not yet shown */
const _filling = new Map();    /* v2.3.4094: "i,j" -> the zone gate's piece still being laid (wheelWarm) */
let _here = null;              /* the swatch under your feet: { q, x, y } */
let _hereAsked = null;
/* v2.3.6720 (card PRT): the last few cells' answers, so two places a fraction
   of a pixel apart in two cells are not a message to the worker on every
   frame (game/hereCells.js has the story).  `?herecells=0`: one answer, as
   before. */
const _hereKept = hereCells();
const _gotFns = new Set();     /* v2.3.2959: told when a picture some piece went without has come */
const _under = new Map();      /* v2.3.2967: "i,j" -> the swatch drawn at every 3 game px of that piece */

export const wheelStats = {
  entryMs: null,       /* the way in: the plan, then the first screen of ground */
  planMs: null,        /* the worker's plan build */
  swatchMs: null,      /* finding the swatches */
  resident: 0,         /* pieces in memory now */
  loading: 0,          /* pieces asked for and not back yet */
  loads: 0,            /* pieces laid since entering */
  lastMs: 0,           /* the last piece's time in the worker */
  maxMs: 0,
  sumMs: 0,
  popIns: 0,           /* came on screen before its ground was laid */
  pieceBytes: 0,       /* the colours of one piece */
  unpacked: 0,         /* swatch pictures unpacked in the worker now */
  lastPieceAt: 0,      /* v2.3.5005: when the last piece came back from the worker (performance.now): how long the ground has been quiet, for the memory check's standing stops (mp-membudget) */
  cold: 0,             /* v2.3.5005: ...and held squeezed (cold) -- both said again when the worker squeezes the ones no piece has used for 3 s ('rest': ground-worker.js THE GROUND AT REST) */
  calm: null,          /* v2.3.3021: { n, ms }, water pictures calmed (ground.js CALM WATER) */
  diet: null,          /* v2.3.3717: decodes, redecodes, keepMax... (ground-worker.js DIET, `?groundlean`) */
  dl: null,            /* v2.3.4400: cuts, far, gateWaitMs (ground-worker.js A SLOW LINE) */
  dlBytes: 0,          /* v2.3.4400: bytes of ground pictures downloaded this visit, said as they come ('dl') */
  unreadable: 0,       /* swatch pictures this browser could not unpack (drawn in plan colour) */
  /* v2.3.2959: the downloads (ground-worker.js, DOWNLOADS THAT CANNOT STOP THE
     GROUND) -- pictures on their way now, tries that failed and will be made
     again, pieces laid without some of their pictures, and laid again */
  downloading: 0,
  dlFails: 0,
  partial: 0,          /* pieces laid short of a picture */
  relaid: 0,           /* ...laid again when one came */
  mended: 0,           /* ...and whole at last */
  short: 0,            /* pieces in memory now still short of one */
  failures: 0,         /* pieces the worker could not lay */
  lastFailure: null,
  error: null,
};

export function wheelInfo() { return _info; }

/* ═══ v2.3.2975: THE WHEEL'S OBJECTS ═══
   Where every building, tree, rock and prop stands comes with the worker's
   'ready' (`objects`, public/tools/world/core/placing.js); the renderer that
   draws them is src/rendering/wheelObjects.js.  Its numbers live here so the
   readout (worldTrial.js) can show them without loading pixi, and it is told
   when the worker stops, so it lets go of its sprite sheets with it. */
export const wheelObjectStats = {
  placed: 0,        /* objects on the Wheel with a picture */
  drawn: 0,         /* sprites now */
  pages: 0,         /* sprite sheets in memory */
  pagesOf: 0,       /* ...of how many */
  mb: 0,            /* their colours, decoded (w x h x 4) */
  loading: 0,
  loads: 0,         /* pages loaded since entering */
  failed: 0,
  lateDraws: 0,     /* objects that came on screen before their page */
  blockers: 0,      /* footprints the walk test is looking at */
  placeMs: null,    /* the worker's placing */
  version: null,    /* v2.3.2999: which placing (PLACING, or PLACING_V2 with `?placing=2`) */
  warmMs: null,     /* the way in's wait for the pages round the arrival */
  alive: 0,         /* v2.3.2983: buildings drawn with their life (smoke, lamps...) */
  lifeMs: null,     /* ...and what moving it costs a frame, smoothed */
  seeThrough: 0,    /* v2.3.2999: trees see-through because you stand behind them (`?placing=2`/`?fade`) */
};
export function wheelObjectsInfo() { return _info ? _info.objects || null : null; }
/* `?noobjects` in the address leaves the Wheel bare, as before v2.3.2975 --
   the ground alone -- so its cost can be told from theirs on a phone */
export function wheelObjectsOn() {
  return !swHas('noobjects');
}
/* v2.3.2983: `?nolife` leaves the buildings still -- no smoke, lamps,
   sparks or glints (src/rendering/wheelLife.js) -- to tell their cost */
export function wheelLifeOn() {
  if (WORLD_CUTOFF) return false;
  return !swHas('nolife');
}
const _stopFns = new Set();
export function wheelOnStop(fn) {
  _stopFns.add(fn);
  return () => { _stopFns.delete(fn); };
}
/* ═══ v2.3.3003: SWIMMING ═══
   Owner: "add swimming and just use the characters head poking out of the
   water plus code effects to make it look like swimming and change the
   movement behavior".  The rivers, ponds and lakes and the sea's shallows
   are open to walk into (the walk grid below), and you SWIM there
   (game/wheelSwim.js; the look, rendering/swimFx.js); the open sea past
   the shallows stays a wall (ground.js swimBits).  `?noswim` in the
   address puts the water back as it was: every drop of it a wall. */
export function wheelSwimOn() {
  return !sw('noswim');
}
/* Is the plan's cell at (x, y) water you can swim in (not land, not open
   sea)?  false outside the Wheel's worker, or with `?noswim`. */
export function wheelSwimCell(x, y) {
  const info = _info;
  if (!info || !info.walk || !wheelSwimOn()) return false;
  const cell = info.worldW / info.walk.cols;
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  if (cx < 0 || cy < 0 || cx >= info.walk.cols || cy >= info.walk.rows) return false;
  /* v2.3.3298: from the block there (none yet: not water you swim in) */
  const b = blockWalls(cx, cy, info.walk.block);
  if (!b) return false;
  const k = (cy - b.y) * b.w + (cx - b.x);
  return !!(b.swim[k >> 3] & (1 << (k & 7)));
}
/* v2.3.3298: the walls of the block that cell (cx, cy) is in, or null when
   the worker has not built it */
function blockWalls(cx, cy, B) {
  if (!B) return null;
  return _blocks.get(Math.floor(cx / B) + ',' + Math.floor(cy / B)) || null;
}
/* how many blocks' walls the game holds now (the readout, the tests) */
export function wheelBlocksHeld() { return _blocks.size; }
/* v2.3.3298: the walls of every block within `r` game px of (x, y), asked
   of the worker -- for a reader that needs them far from any piece of ground
   laid (the worker builds the blocks round the pieces it lays, and the walk
   grid reads a block not built yet as open).  Resolves once they are here. */
export function wheelBlocksAround(x, y, r) {
  if (!_w || !_info) return Promise.resolve(0);
  const id = ++_seq;
  return new Promise((resolve, reject) => {
    _pending.set(id, { resolve, reject });
    _w.postMessage({ type: 'blocks', id, x0: x - r, y0: y - r, x1: x + r, y1: y + r });
  }).then((m) => m.n);
}
if (typeof window !== 'undefined') window.__btWheelBlocks = (x, y, r) => wheelBlocksAround(x, y, r);
/* Is the ground DRAWN at (x, y) water (the piece laid there, every 3 game
   px: wheelGroundAt)?  true / false, or null where no piece is laid yet --
   the swimmer then stays as they were.  The pictures decide, not the cells,
   so the head sinks where the water's edge is drawn. */
export function wheelWaterAt(x, y) {
  const c = wheelGroundAt(x, y);
  return c ? !!c.water : null;
}
export function wheelWalkGrid() { return _grid; }
/* v2.3.3994: the rises -- raised ground, its faces, vines and chest -- the
   ground worker sent with its 'ready' (`?climb=1`; null without, or before
   it is ready): core/rises.js riseMessage, read by game/climbActions.js */
export function wheelRises() { return (_info && _info.rises) || null; }
export function wheelOverview() { return _overview; }
/* v2.3.3024: the Wheel's overview with each land one flat colour, its water
   as drawn (src/data/wheelLands.js; null before the worker is ready, or when
   it sent no lands, then wheelOverview) -- for the minimap and the world map */
export function wheelOverviewLands() { return _overviewLands || _overview; }
export function wheelRunning() { return !!_w; }
/* which swatches were found, and where: { id: 'studio' | 'game' } */
export function wheelMade() { return _info ? _info.made : null; }
/* v2.3.2947: which grounds have edge pieces (their loose tufts, scattered
   where they lie over another ground).  v2.3.2948: none unless the address
   says `edgepieces` -- they are put away */
export function wheelEdges() { return _info && _info.edges ? _info.edges : []; }
/* v2.3.2951: which pairs of alike grounds have a BLEND picture, laid through
   the middle of the zone where they mix (their keys, as ground.js blendKey) */
export function wheelBlends() { return _info && _info.blends ? _info.blends : []; }
/* v2.3.2982: the big-town preview's building size (`?trial=wheel&bigtown`,
   public/tools/world/plan.js bigTownPlan): 1 without it */
export function wheelBigTown() { return _info && _info.bigTown > 1 ? _info.bigTown : 1; }
/* v2.3.3022: and the buildings' own size, which may be smaller than the town
   laid for them (plan.js: the town laid 1.5, its pictures drawn 1.15) */
export function wheelBuildingScale() { return _info && _info.buildings > 1 ? _info.buildings : wheelBigTown(); }

/* v2.3.3021: does this device draw the Wheel's water moving (WebGL2, not
   `?nowaves`)?  Said by rendering/wheelWater.js as the renderer is made --
   long before the Wheel's worker starts -- and handed to the worker, which
   then takes the frozen web of light out of the water pictures (the game's
   web moves).  Never said (Node, a tool): the pictures as made. */
let _waterMoves = false;
export function setWheelWaterMoves(on) { _waterMoves = !!on; }
/* v2.3.3190: does the game draw pictures as colour numbers here
   (rendering/paletteTex.js: WebGL2, its programs built, not `?nopalette`)?
   Said as the renderer is made, and handed to the worker, which then sends
   each piece as one byte a pixel and its colours instead of four bytes a
   pixel.  Never said (Node, a tool): colours, as before. */
let _palette = false;
export function setWheelPalette(on) { _palette = !!on; }
export function wheelPaletteAsked() { return _palette; }

/* ═══ v2.3.3709: THE WORKER WAITS FOR THE RENDERER'S WORD ═══
   Both answers above are the renderer's, said as it is made
   (pixiRenderer.js initPixiRenderer), and the worker is told them ONCE, as it
   starts: it lays every piece of the visit by them.  On a phone the renderer
   is made about 3 s before the trip into the Wheel starts the worker, but it
   is made asynchronously and the trip is not held for it: on a busy page (two
   phones on the QA box, mp-palette) the worker started first, was told
   "colours, still water", and kept that for the visit -- every ground piece
   four bytes a pixel where one would do (the GPU ~26 MB fuller at the
   arrival), and the water still.  So the worker's start waits until the
   renderer has said (`wheelRendererSaid`, after both setters), at most
   RENDERER_WAIT_MS (a renderer that never comes: the worker as before).  In
   Node or a tool nothing will say, and nothing waits. */
const RENDERER_WAIT_MS = 15000;
/* `?groundwait=0` starts it at once, as before (mp-groundwait's comparison) */
let _waitOn = true;
if (sw('groundwait')) _waitOn = false;
/* v2.3.3717: `?heaplean`, the page's own leftovers let go (the overview's
   pixels, above): docs/specs/worker-code-diet.md.
   v2.3.3736: ON unless the address says `heaplean=0` (the owner's "including
   the new memory change work by default would be better") */
let _heapLean = true;
if (sw('heaplean')) _heapLean = false;
/* v2.3.3755: ...and off when the Test panel's Memory savers row turned it off, from the next load (clientOff.js) */
try { if (clientOffAtLoad('heaplean')) _heapLean = false; } catch (e) { /* as the address says */ }
let _said = false;
let _sayWaiters = [];
export function wheelRendererSaid() {
  if (_said) return;
  _said = true;
  const w = _sayWaiters;
  _sayWaiters = [];
  for (let i = 0; i < w.length; i++) w[i]();
}
/* QA and the suite: how long the last start waited, and whether the word
   came (window.__btGroundWait) */
export const wheelSayStats = { waited: null };
if (typeof window !== 'undefined') window.__btGroundWait = () => ({ on: _waitOn, said: _said, waited: wheelSayStats.waited });
function rendererSaid(ms) {
  if (_said || !_waitOn || typeof window === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    _sayWaiters.push(resolve);
    setTimeout(resolve, ms);
  });
}

/* v2.3.4370: A FAILED START IS TRIED AGAIN.  A worker whose script or one of
   its imports did not load (a Wi-Fi blip as the world opened), or whose plan
   build said 'error', was kept: its rejected start was handed to every later
   ask, and only a reload brought the ground, the buildings and the doors back
   (state-machine sweep 2026-11-03, V11 G3-4).  Now the failed worker is
   stopped and let go, and an ask after START_RETRY_MS (doubling to
   START_RETRY_MAX_MS while it keeps failing) starts a fresh one; before that
   the same failure is handed back, so the ground's every-frame ask
   (rendering/wheelGround.js) is not a new worker a frame.  The way in
   (worldTrial.js preloadWheel) waits for that and asks again behind its own
   loading screen; a 'ready' or wheelStop starts the count again. */
const START_RETRY_MS = 2000, START_RETRY_MAX_MS = 30000;
let _failP = null, _retryAt = 0, _retryWait = 0;
/** ms until a failed start may be tried again: 0 when it may now (or none failed) */
export function wheelRetryIn() { return _failP ? Math.max(0, _retryAt - Date.now()) : 0; }
function startFailed(p, w, msg) {
  if (_initP !== p) return;   /* stopped, or already a later start */
  wheelStats.error = msg;
  if (w && _w === w) { try { w.terminate(); } catch (e) { /* gone */ } _w = null; }
  _retryWait = _retryWait ? Math.min(START_RETRY_MAX_MS, _retryWait * 2) : START_RETRY_MS;
  _retryAt = Date.now() + _retryWait;
  _failP = p;
}

/* Start the worker (once) and build the plan.  Resolves with its 'ready'
   message; rejects, and leaves the trial on flat sea, if this browser cannot
   run it. */
export function wheelStart() {
  if (_initP && !(_initP === _failP && Date.now() >= _retryAt)) return _initP;
  if (typeof Worker === 'undefined') return Promise.reject(new Error('no workers'));
  wheelStats.error = null;
  _failP = null;
  /* v2.3.4370: the promise made first, so a failure can name it (startFailed) */
  let resolve, reject;
  const p = _initP = new Promise((res, rej) => { resolve = res; reject = rej; });
  {
    let w;
    /* v2.3.4370: each failure lets the worker go (startFailed) BEFORE the
       rejection reaches anyone, so an ask made in its catch sees the wait */
    let settled = false;   /* an error after 'ready' is not a failed start: that worker is kept, as before */
    const fail = (e) => {
      if (!settled) { settled = true; startFailed(p, w, String((e && e.message) || e)); }
      reject(e);
    };
    try { w = new Worker(WORKER_URL, { type: 'module' }); } catch (e) { fail(e); p.catch(() => {}); return p; }
    _w = w;
    w.onmessage = (ev) => onMessage(ev.data, (m) => { if (!settled) { settled = true; _retryWait = 0; } resolve(m); }, fail);
    w.onerror = (ev) => {
      const msg = (ev && ev.message) || 'the ground worker failed to start';
      wheelStats.error = msg;
      fail(new Error(msg));
      for (const q of _pending.values()) q.reject(new Error(msg));
      _pending.clear();
    };
    /* v2.3.2948: the address, so `?trial=wheel&edgepieces` can bring back
       the edge pieces, put away (public/tools/world/core/ground.js) --
       v2.3.2955: and `?trial=wheel&blends` the blends, put away too */
    let search = pageAddress();   /* v2.3.5312: let: the Memory savers' row below adds to it */
    /* v2.3.3755: the lean ground builder (on unless `groundlean=0`, ground-
       worker.js) turned off in what the worker is told when the Test panel's
       Memory savers row turned it off, from this load (clientOff.js) */
    try { if (clientOffAtLoad('groundlean')) search = (search ? search + '&' : '?') + 'groundlean=0'; } catch (e) { /* as the address says */ }
    /* v2.3.3021: and whether the game draws the water moving here, so the
       worker takes the frozen web of light out of the water pictures
       (ground.js CALM WATER; setWheelWaterMoves, from wheelWater.js) */
    /* v2.3.3315: and which Wheel the room plays (caps.wheelsize): the long
       one five times the short one's every tier (plan.js wheelSized) */
    /* v2.3.3709: once the renderer has said what it draws (above) */
    const t0 = Date.now();
    rendererSaid(RENDERER_WAIT_MS).then(() => {
      if (_w !== w) return;   /* stopped while it waited */
      wheelSayStats.waited = Date.now() - t0;
      const size = wheelLong();
      noteWheelBuilt(size);
      /* v2.3.6744: the objects' manifest at its file's version (card KEEP PR
         3c), so /world/objects/ can be kept a year: a changed manifest is a
         new address.  Its own message, first (the worker's queue keeps the
         order); a worker that does not know it ignores it and asks at a
         fresh address, as before, as it does with no version (npm run dev) */
      w.postMessage({ type: 'objects', manifest: assetUrl('/world/objects/manifest.json') });
      if (WORLD_CUTOFF) w.postMessage({ type: 'init', search, worldCutoff: true, painted: PAINTED_WORLD, moving: _waterMoves, palette: _palette, size });
      else w.postMessage({ type: 'init', search, painted: PAINTED_WORLD, moving: _waterMoves, palette: _palette, size });
    });
  }
  _initP.catch((e) => { wheelStats.error = String((e && e.message) || e); });
  return _initP;
}

function onMessage(m, resolveInit, rejectInit) {
  if (!m) return;
  /* a failure with no request of its own is the plan build's */
  if (m.type === 'error' && m.id == null) { wheelStats.error = m.message; rejectInit(new Error(m.message)); return; }
  /* v2.3.3298: a block of the Wheel's walls, built for a piece or for 'where'
     (it can come before 'ready': kept all the same) */
  if (m.type === 'block') {
    const k = m.I + ',' + m.J;
    _blocks.delete(k);
    _blocks.set(k, { x: m.x, y: m.y, w: m.w, h: m.h, walk: m.walk, swim: m.swim, lands: m.lands || null });
    _landsVer++;   /* v2.3.3315: the minimap's lands round you (wheelLocalLands) */
    /* (the oldest go: a block is built again, and sent again, when it is wanted) */
    while (_blocks.size > BLOCK_KEEP) _blocks.delete(_blocks.keys().next().value);
    if (_rowsMade) for (let y = m.y; y < m.y + m.h; y++) _rowsMade.delete(y);
    return;
  }
  if (m.type === 'ready') {
    _info = m;
    /* v2.3.7060: in the stall town (`?stalltown`, game/stallTown.js) each
       building's door is the stall of the one who keeps it */
    if ((swHas('stalltown') || PAINTED_WORLD) && m.objects && m.objects.mayor) m.objects.doors = stallDoors(m.objects.mayor);
    _grid = lazyGrid(m.walk.cols, m.walk.rows, m.walk.block, wheelSwimOn(), m.rises || null);
    _overview = overviewCanvas(m.overview);
    _overviewLands = landsCanvas(m.overview, m.overviewLands);
    /* v2.3.7199: swap both 0.79 MB 2D canvases (-1.58 MB) to compressed PNG
       <img> once encoded, updating any Pixi source created before toBlob settles. */
    _shrinkOverview(_overview, (img) => { _overview = img; });
    _shrinkOverview(_overviewLands, (img) => { _overviewLands = img; });
    /* v2.3.3717: `?heaplean` -- the overview's pixels let go once both
       canvases are made from them (each copies them): nothing reads them
       after (the land ids are kept: wheelLocalLands).  ~1 MB of the page's
       buffers in the Wheel, held twice until now. */
    if (_heapLean) {
      m.overview = null;
      if (m.overviewLands) m.overviewLands = { w: m.overviewLands.w, h: m.overviewLands.h, ids: m.overviewLands.ids };
    }
    wheelStats.planMs = m.planMs;
    wheelStats.swatchMs = m.swatchMs;
    /* v2.3.3190: one byte a pixel when the worker sends colour numbers
       (its rows padded to 4 bytes), four when it sends colours */
    {
      const side = m.chunk.px + 2 * m.chunk.apronPx;
      wheelStats.pieceBytes = m.palette ? ((side + 3) & ~3) * side : side * side * 4;
    }
    resolveInit(m);
    return;
  }
  if (m.type === 'where') {
    _hereAsked = null;
    /* v2.3.2966: with the region and tier there, and in words (the map) */
    if (m.q != null) {
      _here = { q: m.q, x: m.id.x, y: m.id.y, region: m.reg || null, tier: m.tier || 0, words: m.words || null };
      _hereKept.put(_here);   /* v2.3.6720 */
    }
    return;
  }
  /* v2.3.4400: the ground's pictures are still arriving (the bytes so far):
     what lets the zone gate tell a slow way in from a hung one (worldTrial.js
     wheelEntryProgress; ground-worker.js THE WAY IN WAITS) */
  if (m.type === 'dl') { wheelStats.dlBytes = m.bytes || 0; return; }
  /* v2.3.5005: the worker squeezed the pictures no piece had used for 3 s
     (ground-worker.js THE GROUND AT REST): the counts as they are now, not as
     of the last piece -- what the memory check's stops read beside the
     worker's MB (mp-membudget groundDiet) */
  if (m.type === 'rest') {
    wheelStats.unpacked = m.unpacked || 0;
    if (m.diet) { wheelStats.diet = m.diet; wheelStats.cold = m.diet.cold || 0; }
    return;
  }
  /* v2.3.2959: a picture some piece went without has come ('id|version') */
  if (m.type === 'got') {
    for (const fn of _gotFns) { try { fn(m.k); } catch (e) { /* one listener's trouble */ } }
    return;
  }
  const p = _pending.get(m.id);
  if (!p) return;
  _pending.delete(m.id);
  if (m.type === 'error') { p.reject(new Error(m.message)); return; }
  p.resolve(m);
}

/* One piece of ground: { i, j, w, h, data (RGBA), ms, partial, lacking }.
   v2.3.2959: `partial` -- laid without some pictures still on their way,
   `lacking` their keys; wheelOnGot() says when each comes.  `relay` -- such
   a piece asked for again: the worker waits for nothing this time, and it
   counts as neither a piece laid nor a short one. */
export function wheelOnGot(fn) {
  _gotFns.add(fn);
  return () => { _gotFns.delete(fn); };
}
export function wheelChunk(i, j, relay, gate) {   /* v2.3.4400: + gate, the way in's fill this piece is of (wheelWarm) */
  const warm = relay ? null : _warm.get(i + ',' + j);
  if (warm) { _warm.delete(i + ',' + j); return Promise.resolve(warm); }
  /* v2.3.4094: one the zone gate is still laying is taken as it is -- the
     same job, not a second one (wheelWarm, THE GROUND THAT CAME EARLY) */
  const filling = relay ? null : _filling.get(i + ',' + j);
  if (filling) { _filling.delete(i + ',' + j); return filling; }
  if (!_w || !_info) return Promise.reject(new Error('not ready'));
  const id = ++_seq;
  return new Promise((resolve, reject) => {
    _pending.set(id, { resolve, reject });
    _w.postMessage({ type: 'chunk', id, i, j, relay: !!relay, gate: gate || 0 });
  }).then((m) => {
    /* v2.3.2967: what the feet are on there (a piece laid again replaces it:
       a picture that came may move where one ground gives way to another) */
    if (m.under) {
      const k = i + ',' + j;
      _under.delete(k);
      _under.set(k, m.under);
      if (_under.size > UNDER_KEEP) _under.delete(_under.keys().next().value);
    }
    if (!relay) {
      wheelStats.loads++;
      wheelStats.lastMs = m.ms;
      wheelStats.maxMs = Math.max(wheelStats.maxMs, m.ms);
      wheelStats.sumMs += m.ms;
      if (m.partial) wheelStats.partial++;
    }
    wheelStats.unpacked = m.unpacked;
    wheelStats.lastPieceAt = performance.now();   /* v2.3.5005: a relay too: either used the worker's pictures */
    wheelStats.unreadable = m.unreadable || 0;
    wheelStats.downloading = m.downloading || 0;
    wheelStats.dlFails = m.dlFails || 0;
    /* v2.3.3021: the water pictures calmed so far (ground.js CALM WATER) */
    if (m.calm) wheelStats.calm = m.calm;
    /* v2.3.3717: what the walk asked of the worker (ground-worker.js DIET) */
    if (m.diet) { wheelStats.diet = m.diet; wheelStats.cold = m.diet.cold || 0; }   /* v2.3.5005: + cold */
    /* v2.3.4400: and the downloads' numbers (ground-worker.js A SLOW LINE) */
    if (m.dl) wheelStats.dl = m.dl;
    /* ...and with `?groundsum` (QA), each piece's checksum, whole pieces only:
       the lean ground's proof (mp-groundlean) */
    if (m.sum != null && !m.partial) (wheelStats.sums || (wheelStats.sums = Object.create(null)))[i + ',' + j] = m.sum;
    return m;
  }, (e) => {
    /* 'stopped' is the worker being let go on the way out, not a failure */
    const msg = String((e && e.message) || e);
    if (msg !== 'stopped' && msg !== 'not ready') { wheelStats.failures++; wheelStats.lastFailure = msg; }
    throw e;
  });
}

/* The zone gate's half: lay every piece a phone screen round (x, y) needs
   -- `rx`, `ry` game px either way -- before the loading overlay lifts. */
export async function wheelWarm(x, y, rx, ry) {
  const info = _info;
  if (!info) return;
  const cs = info.chunk.gamePx;
  const i0 = Math.max(0, Math.floor((x - rx) / cs)), i1 = Math.min(info.chunk.cols - 1, Math.floor((x + rx) / cs));
  const j0 = Math.max(0, Math.floor((y - ry) / cs)), j1 = Math.min(info.chunk.rows - 1, Math.floor((y + ry) / cs));
  /* ═══ v2.3.4094: THE GROUND THAT CAME EARLY ═══
     The ground can be made, and draw, while this fill is still laying (on a
     slow box ten seconds of it: mp-zoomout's 0.64 view, about 5 runs in 8).
     Its first frame took the pieces laid so far, and any still being laid
     were neither laid ahead (wheelIsWarm) nor its own: each was counted a
     pop-in and asked of the worker a second time, queued behind the rest of
     the fill -- so it could come after the overlay lifted, the duplicate
     work for nothing (the fill's copy then waited out WARM_KEEP_MS).  So a
     piece being laid here is in _filling until it comes: the ground takes
     THAT job (wheelChunk), counts it laid ahead, and the overlay, which
     waits on this whole fill, still covers it until it is there. */
  const jobs = [];
  /* v2.3.4400: this fill's pieces share one wait for their pictures, behind
     the loading screen (ground-worker.js GATE_WAIT_MS) */
  const fill = ++_fills;
  /* v2.3.4400: nearest the arrival first (zoneGate.js fillOrder).  They were
     asked for row by row from the top, so when the gate's wait ran out on a
     slowed computer the rows not laid yet were whole strips of the view. */
  for (const [i, j] of fillOrder(i0, i1, j0, j1, x, y, cs)) {
    const k = i + ',' + j;
    if (_warm.has(k) || _filling.has(k)) continue;
    const p = wheelChunk(i, j, false, fill);
    _filling.set(k, p);
    /* taken while being laid: the ground holds it now, not _warm */
    jobs.push(p.then((m) => { if (_filling.get(k) === p) { _filling.delete(k); _warm.set(k, m); } },
      () => { if (_filling.get(k) === p) _filling.delete(k); }));
  }
  await Promise.all(jobs);
  _warmGen++;   /* v2.3.3823: a new fill -- the ground lets it go WARM_KEEP_MS from now */
}
/* v2.3.3823: which fill of laid-ahead pieces this is.  The ground dropped them
   once in its life, 3 s after it was made, so every later way in that laid
   pieces ahead while the same ground lived kept the ones it never took, for
   good (mp-heapdiff: about 14 pieces, 1.1 MB, a trip to a fight and back). */
let _warmGen = 0;
let _fills = 0;   /* v2.3.4400: the zone gate's fills, numbered (wheelWarm) */
export function wheelWarmGen() { return _warmGen; }
export function wheelIsWarm(i, j) { const k = i + ',' + j; return _warm.has(k) || _filling.has(k); }   /* v2.3.4094: + still being laid */
/* The readout's counts start again on each way in: they describe this visit. */
export function wheelResetCounts() {
  Object.assign(wheelStats, { loads: 0, lastMs: 0, maxMs: 0, sumMs: 0, popIns: 0, failures: 0, lastFailure: null, partial: 0, relaid: 0, mended: 0 });
}
/* Pieces laid ahead that were never shown (you walked in somewhere else). */
export function wheelDropWarm() { _warm.clear(); }

/* The swatch under your feet, for the readout: asks the worker when you have
   moved a cell, answers with the last reply. */
export function wheelHere(x, y) {
  const info = _info;
  if (!_w || !info) return null;
  const cell = info.worldW / info.walk.cols;
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  /* v2.3.6720 (card PRT): this cell's answer if it is the last one or one of
     the few kept (game/hereCells.js: the renderer asks about two places a
     fraction of a pixel apart in one frame, and where they are in two cells
     -- the arrival point is such a place -- one kept answer was a question
     to the worker every frame).  Only a cell not kept is asked for. */
  let at = hereFor(_here, null, cx, cy);
  if (!at && !sw('herecells')) at = hereFor(null, _hereKept, cx, cy);
  if (!at && !_hereAsked) {
    _hereAsked = { x: cx, y: cy };
    _w.postMessage({ type: 'where', id: _hereAsked, x, y });
  }
  const h = at || _here;   /* not answered yet: the last answer, not `fresh` */
  if (!h) return null;
  const c = info.catalog[h.q];
  /* v2.3.3064: `fresh` -- the answer is for the cell you are in, not the last
     one asked (the land music's first word on a visit, game/wheelMusic.js:
     the worker lingers after you leave, so its last answer can be where you
     died) */
  return c ? { id: c.id, name: c.name, water: h.q === info.water, made: info.made[c.id] || null,
    region: h.region, tier: h.tier, words: h.words, fresh: h.x === cx && h.y === cy } : null;
}

/* ═══ v2.3.2967: THE GROUND UNDER YOUR FEET, for the footstep sound ═══
   The swatch DRAWN at a game position -- read from the piece of ground laid
   there (the worker's `under`, a byte every 3 game px), so where two
   grounds meet or mix the sound changes exactly where the picture does,
   not at the plan's cell edge.  { id, name, step } from the worker's
   catalog, or null where no piece has been laid (the caller keeps the last
   sound).  Synchronous: it is read at every foot plant. */
export function wheelGroundAt(x, y) {
  const info = _info;
  if (!info || !info.chunk || !info.chunk.under) return null;
  const cs = info.chunk.gamePx, n = info.chunk.under;
  const i = Math.floor(x / cs), j = Math.floor(y / cs);
  const g = _under.get(i + ',' + j);
  if (!g) return null;
  const u = Math.min(n - 1, Math.max(0, Math.floor(((x - i * cs) / cs) * n)));
  const v = Math.min(n - 1, Math.max(0, Math.floor(((y - j * cs) / cs) * n)));
  return info.catalog[g[v * n + u]] || null;
}
/* ...and what it sounds like (public/tools/world/core/footsteps.js): a
   footstep sound's name, or null where nobody walks (water, lava) or
   nothing is laid yet. */
export function wheelStepAt(x, y) {
  const c = wheelGroundAt(x, y);
  return c ? c.step || null : null;
}

/* ═══ v2.3.2966: THE WHEEL'S MAP ═══
   What the minimap and the world map draw (public/tools/world/core/
   wheelmap.js, built by the worker from the blueprint): the lands and
   their stages with their levels, the town, the camps, passes, gates and
   landmarks, and the roads, the river and the railway as lines, in game
   px.  null until the worker is ready. */
export function wheelMapInfo() { return _info ? _info.map || null : null; }
/* v2.3.3319: the long Wheel's lands up close, in tiles (the worker's `detail`:
   src/ui/worldMapDetail.js) -- null on the short Wheel and without a bake */
export function wheelMapDetail() { return _info ? _info.detail || null : null; }

/* Stop the worker and let go of everything it gave. */
export function wheelStop() {
  /* v2.3.2975: the objects' sprite sheets first, while the index is there */
  for (const fn of _stopFns) { try { fn(); } catch (e) { /* one listener's trouble */ } }
  if (_w) { try { _w.terminate(); } catch (e) { /* gone */ } }
  _w = null;
  _initP = null;
  _info = null;
  _grid = null;
  _blocks.clear();
  _rowsMade = null;
  noteWheelBuilt(0);   /* v2.3.3315 */
  if (_local) { _local.canvas.width = _local.canvas.height = 0; _local = null; }
  _releaseOverview(_overview); _overview = null;
  _releaseOverview(_overviewLands); _overviewLands = null;
  for (const p of _pending.values()) p.reject(new Error('stopped'));
  _pending.clear();
  _warm.clear();
  _filling.clear();   /* v2.3.4094 */
  _under.clear();
  _here = null;
  _hereAsked = null;
  _hereKept.clear();   /* v2.3.6720: another worker, another Wheel: its answers go with it */
  _failP = null; _retryAt = 0; _retryWait = 0;   /* v2.3.4370: the next way in starts afresh */
}

/* ── the walk grid, a row at a time ── */

/* What isSolid(), nudgeSpawnToWalkable() and the trail's route finder read:
   `grid.length` rows, `grid[y][x]` false where you cannot walk.  A row is
   made from the bits when first read and the last ROW_KEEP kept -- every
   reader only ever looks at the rows round the player.

   v2.3.2999: `grid.atFeet` is true.  These are the GROUND's own cells (where
   the plan's water is), not where a body's centre may go, so a reader that
   tests a character reads them where its BOOTS are: S.player.y is the body's
   centre, playerGroundDy (52 px) above them.  Read at the centre, walking
   south put your boots ~45 px into the water before you stopped, and walking
   north stopped you 52 px short of a shore.  Town's grid bakes the same
   offset into its rim instead (spriteSheets.js townRimFor), so it has no flag
   and is read as it always was. */
/* v2.3.3003: `swim`, ground.js swimBits -- the water you may swim in is
   open to walk into like land (wheelSwim.js makes it swimming); the open
   sea stays shut.  false (`?noswim`): every drop of water a wall, as before.
   v2.3.3298: the bits come a block at a time (`B` cells a side, the worker's
   'block'), as the worker builds the blocks round the pieces it is asked
   for -- ahead of you, as the ground is.  A cell of a block not here yet is
   OPEN: the worker builds a block before any piece of ground on it, so it is
   one you cannot see yet, and walls that stopped you at the edge of what has
   been built would be walls nobody drew.  A row made before its block came
   is made again (`_rowsMade`, unmade by the block). */
/* v2.3.3994: `rises`, the ground worker's rises (`?climb=1`: core/rises.js
   riseMessage) -- their faces, rims, vines and chests are walls too, over
   whatever the block's bits say (the islet's sand under them); a top is the
   ground it is.  What lets a climber or a jump through them is
   game/climbActions.js riseSolidAt, asked by isSolid before this grid. */
function lazyGrid(cols, rows, B, swimOn, rises) {
  const made = new Map();
  _rowsMade = made;
  const rowAt = (y) => {
    let r = made.get(y);
    if (r) return r;
    /* v2.3.3315: a byte a cell, 1 open and 0 a wall -- its readers take 0 as
       they take false (isSolid, nudgeSpawnToWalkable, the trail's route).  A
       row of the Wheel five times longer is 7,264 cells: ~58 KB as an array
       of booleans on iPhone, 9 MB for the rows kept */
    r = new Uint8Array(cols).fill(1);
    const J = Math.floor(y / B);
    for (let I = 0, x0 = 0; x0 < cols; I++, x0 += B) {
      const b = _blocks.get(I + ',' + J);
      if (!b) continue;
      const bits = b.walk, swim = swimOn ? b.swim : null;
      for (let x = 0, k = (y - b.y) * b.w; x < b.w; x++, k++) {
        const m = 1 << (k & 7);
        r[b.x + x] = !(bits[k >> 3] & m) || !!(swim && (swim[k >> 3] & m)) ? 1 : 0;
      }
    }
    /* v2.3.3994: the rises' walls (their kinds 1-4: face, rim, climb, chest)
       v2.3.4483: kind 5, a ramp, is no wall: the grassy slope you walk up a face by */
    if (rises && rises.cells && y >= rises.y0 && y < rises.y0 + rises.h) {
      const o = (y - rises.y0) * rises.w;
      for (let x = 0; x < rises.w; x++) {
        const v = rises.cells[o + x];
        if (v && (v & 7) !== 0 && (v & 7) !== 5 && rises.x0 + x >= 0 && rises.x0 + x < cols) r[rises.x0 + x] = 0;
      }
    }
    made.set(y, r);
    if (made.size > ROW_KEEP) made.delete(made.keys().next().value);
    return r;
  };
  return new Proxy([], {
    get(t, key) {
      if (key === 'length') return rows;
      if (key === 'atFeet') return true;
      if (typeof key === 'string' && key !== '') {
        const y = +key;
        if (y >= 0 && y < rows && y === Math.floor(y)) return rowAt(y);
      }
      return undefined;
    },
  });
}

/* ═══ v2.3.3315: THE LANDS ROUND YOU, AT THE MINIMAP'S DETAIL ═══
   The long Wheel's whole-map picture is a pixel every 16 cells (worldblocks.js
   overviewCells): blurred to nothing on the minimap, which shows ~3,200 game
   px.  So each block the worker builds brings its lands a pixel every 4 cells
   (ground-worker.js blockLands), and this lays the held ones round (x, y),
   `R` blocks each way, into one small canvas in the flat land colours -- what
   the minimap and the world map draw over the coarse picture.  A block not
   here yet is left clear (the coarse picture shows through).  The short
   Wheel's picture is already this fine: null there. */
let _landsVer = 0;
let _local = null;
const SEA_RGB = [28, 70, 126];   /* ground.js WATER_RGB.deep, the overview's sea */
export function wheelLocalLands(x, y, R = 2) {
  if (!_info || wheelLong() === 1 || typeof document === 'undefined' || typeof x !== 'number' || typeof y !== 'number') return null;
  const B = _info.walk.block, cols = _info.walk.cols, rows = _info.walk.rows;
  if (!B || !cols) return null;
  const cg = _info.worldW / cols;                       /* game px a cell */
  const I = Math.floor(x / cg / B), J = Math.floor(y / cg / B);
  const key = I + ',' + J + '|' + _landsVer;
  if (_local && _local.key === key) return _local;
  let k = 0;
  for (const b of _blocks.values()) if (b.lands) { k = b.lands.k; break; }
  if (!k) return null;
  const side = Math.ceil(B / k), n = 2 * R + 1;
  const c = (_local && _local.canvas) || document.createElement('canvas');
  if (c.width !== side * n) { c.width = side * n; c.height = side * n; }
  const out = new Uint8ClampedArray(side * n * side * n * 4);
  const ids = (_info.overviewLands && _info.overviewLands.ids) || [];
  const rgbOf = ids.map((id) => { const l = landLook(id); return l ? hexRgb(l.color) : null; });
  for (let dj = 0; dj < n; dj++) for (let di = 0; di < n; di++) {
    const bI = I - R + di, bJ = J - R + dj;
    if (bI < 0 || bJ < 0 || bI * B >= cols || bJ * B >= rows) continue;
    const b = _blocks.get(bI + ',' + bJ);
    if (!b || !b.lands || b.lands.k !== k) continue;
    const L = b.lands;
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const v = L.data[ty * L.w + tx], rgb = v === 255 ? SEA_RGB : rgbOf[v];
      /* (ground in no land -- a realm past a gate -- is left clear: the whole
         map's picture draws it in its ground's colour, as landsCanvas does) */
      if (!rgb) continue;
      const o = ((dj * side + ty) * side * n + (di * side + tx)) * 4;
      out[o] = rgb[0]; out[o + 1] = rgb[1]; out[o + 2] = rgb[2]; out[o + 3] = 255;
    }
  }
  c.getContext('2d').putImageData(new ImageData(out, side * n, side * n), 0, 0);
  const span = B * cg;
  _local = { key, canvas: c, x: (I - R) * span, y: (J - R) * span, w: n * span, h: n * span, ver: _landsVer };
  return _local;
}

/* ═══ v2.3.3024: THE LANDS IN FLAT COLOURS ═══
   Owner: "There might need to be flat colors on the minimap to help orient
   you to what elemental zone you're in".  The worker's overview pixel by
   pixel, each LAND's pixel its land's one colour (src/data/wheelLands.js:
   ice blue Frost Ridge, flame Flame Fields ...; the commons and the town
   their own), the water as the overview draws it, anything else (a realm
   past a gate) as the overview draws it too. */
function landsCanvas(ov, lands) {
  if (typeof document === 'undefined' || !ov || !lands || !lands.data || lands.w !== ov.w || lands.h !== ov.h) return null;
  const rgbOf = (lands.ids || []).map((id) => { const l = landLook(id); return l ? hexRgb(l.color) : null; });
  const src = new Uint8ClampedArray(ov.data.buffer), out = new Uint8ClampedArray(src.length);
  for (let i = 0, n = ov.w * ov.h; i < n; i++) {
    const r = lands.data[i] === 255 ? null : rgbOf[lands.data[i]];
    const o = i * 4;
    if (r) { out[o] = r[0]; out[o + 1] = r[1]; out[o + 2] = r[2]; } else { out[o] = src[o]; out[o + 1] = src[o + 1]; out[o + 2] = src[o + 2]; }
    out[o + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = ov.w; c.height = ov.h;
  c.getContext('2d').putImageData(new ImageData(out, ov.w, ov.h), 0, 0);
  return c;
}
function overviewCanvas(ov) {
  if (typeof document === 'undefined' || !ov) return null;
  const c = document.createElement('canvas');
  c.width = ov.w; c.height = ov.h;
  const g = c.getContext('2d');
  g.putImageData(new ImageData(new Uint8ClampedArray(ov.data.buffer), ov.w, ov.h), 0, 0);
  return c;
}
/* v2.3.7199: swap an overview 2D canvas into a compressed PNG <img> so neither
   0.79 MB backing store stays in browser canvas memory (-1.58 MB canvases). */
function _releaseOverview(o) {
  if (!o) return;
  if (o.__btBlobUrl) {
    try { URL.revokeObjectURL(o.__btBlobUrl); } catch (e) { /* gone */ }
    o.__btBlobUrl = null;
  }
  if (o.__btSwap) o.__btSwap = null;
  if (typeof o.getContext === 'function') { o.width = 0; o.height = 0; }
}
export function watchOverviewCanvas(cv, fn) {
  if (!cv || typeof cv.toBlob !== 'function' || typeof fn !== 'function') return;
  if (cv.__btImg) { fn(cv.__btImg); return; }
  if (!cv.__btSwap) cv.__btSwap = [];
  cv.__btSwap.push(fn);
}
function _shrinkOverview(cv, setRef) {
  if (!cv || typeof cv.toBlob !== 'function' || typeof URL === 'undefined' || typeof Image === 'undefined') return;
  const w = cv.width, h = cv.height;
  if (!(w > 0 && h > 0)) return;
  try {
    cv.toBlob((blob) => {
      if (!blob || !cv.width || !cv.height) return;
      let url = null;
      try { url = URL.createObjectURL(blob); } catch (e) { return; }
      const img = new Image();
      img.onload = () => {
        if (!cv.width || !cv.height) { try { URL.revokeObjectURL(url); } catch (e) { /* stopped */ } return; }
        img.width = w; img.height = h; img.__btBlobUrl = url;
        cv.__btImg = img;
        setRef(img);
        const fns = cv.__btSwap;
        cv.__btSwap = null;
        if (fns) for (const fn of fns) { try { fn(img); } catch (e) { /* gone */ } }
        cv.width = 0; cv.height = 0;
      };
      img.onerror = () => { try { URL.revokeObjectURL(url); } catch (e) { /* gone */ } };
      img.src = url;
    }, 'image/png');
  } catch (e) { /* keep canvas fallback */ }
}
