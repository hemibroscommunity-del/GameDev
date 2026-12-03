/* ═══ v2.3.7090 (card ART, part 7, job 2): TUFTS OF GRASS UP TO THE FEET, A TRIAL ═══
 *
 * The owner on the painted meadow (?paintedground=1), 04:24 UTC 2026-12-03:
 * *"Fine but still looks flat. Real grass would have blades coming up to the
 * feet in a hair like fashion. Any wind would help too"*.
 *
 * Under `?grasstufts=1` (off by default) small tufts of grass stand up on the
 * meadow (the commons' ground) round you: purely for the look -- not in the
 * placing, the bakes or the worker, never in a walk's way.  Where one may
 * stand is the ground DRAWN there (wheelTrial.js wheelGroundAt, the footstep
 * sound's reader: the commons at the spot and a little round it, so none sits
 * on a yard's edge); whether one does, and which, by a hash of its cell, so
 * the same tufts are always in the same places.  Each is one sprite in the
 * entity layer, its foot at its ground point, so the depth pass sorts it with
 * the bro: a tuft south of him covers his feet, one north of him stands
 * behind.  They lean in the wind as the bushes do (worldLife.js gustAt, on the
 * same clock, lifeClock.js, and wind, timeOfDay.js windAt).
 *
 * THE ART is a stand-in (tools/art/grass-tufts-standin.py: six tufts drawn in
 * the greens of the owner's painted meadow, public/world/trial/
 * grass-tufts-standin.png, 48 colours) until his own painted tuft sheet
 * comes: the same cells, so his is a swap.  Loaded behind the Wheel's loading
 * screen (worldTrial.js preloadWheel) only under the switch; freed with the
 * Wheel.
 *
 * COST, A HARD COUNT: at most MAX tufts (the nearest to you), one shared
 * picture (384 x 56, 86 KB on the chip).  They are placed again only when you
 * have moved a STEP (a structural change then, never every frame); each frame
 * only their lean (skew) changes.  The depth pass walks them with the rest.
 *
 * Probe: `window.__btTufts.probe()`.
 */
import { Assets, Rectangle, Sprite, Texture } from 'pixi.js';
import { sw } from '../game/switches.js';
import { wheelGroundAt } from '../game/wheelTrial.js';
import { windAt } from '../game/timeOfDay.js';
import { gustAt } from './worldLife.js';
import { lifeClock } from './lifeClock.js';
import { destroyTextures } from './bulkTexDestroy.js';

const URL = '/world/trial/grass-tufts-standin.png';
const CELL_W = 64, CELL_H = 56, KINDS = 6;   /* the sheet's cells (the stand-in's and the owner's) */
const ART = 0.5;              /* game px an art px: the game's 2 px a game px */
const GRID = 24;              /* game px between the cells a tuft may stand in */
const KEEP = 0.55;            /* the share of cells that hold one */
const REACH = 380;            /* game px round you they are placed in */
const MAX = 120;              /* the hard count */
const STEP = 48;              /* game px walked before they are placed again */
const GROUNDS = ['commons'];   /* the grounds they grow on */
/* v2.3.7090 (PREVIEW 4; the owner, 06:15 UTC: "it doesn't cover any shoes
   for blades of grass"): THE BLADES AT THE FEET.  The figure's feet are drawn
   ~52 game px below its position (depthSort.js v2.3.2748; the renderer hands
   them in, figureFeetY), and the sparse field above left a shoe bare most of
   the time.  So round the FEET a dense bed of smaller tufts on a fine grid
   FIXED TO THE GROUND (every cell holds one): the ones whose foot is just
   south of the feet line draw over the shoes (the depth pass: in front), the
   ones north stand behind the legs; walking, you move through them rather
   than dragging them along.  Laid again each time the feet cross a cell (x, y
   and a picture: never a structural change unless the grass ends there). */
const NEAR_DX = 8, NEAR_DY = 5;       /* game px between the bed's cells, across and down */
const NEAR_W = 26;                   /* game px each side of the feet */
const NEAR_N = -12, NEAR_S = 9;      /* game px north (behind) and south (in front) of the feet line */
const NEAR_ART = 0.4;                /* their size: blades about 20 game px, over the shoe */
const NEAR_MAX = 36;                 /* the bed's hard count */
/* the lean, calmer (PREVIEW 4; the owner: "a bit too windy"): radians */
const FLUTTER = 0.025, LEAN_BASE = 0.02, LEAN_GUST = 0.12;

let _frames = null;           /* the sheet's KINDS textures, once loaded */
let _sheet = null;
let _live = null;
const _stats = { loaded: false, placed: 0, near: 0, pool: 0, places: 0, lastMs: 0, why: null };

/** `?grasstufts=1`: the trial is asked for (the page's one reader) */
export function grassTuftsAsked() {
  try { return !!sw('grasstufts'); } catch (e) { return false; }
}

/** Behind the Wheel's loading screen, only under the switch. */
export async function preloadGrassTufts() {
  if (_frames || !grassTuftsAsked()) return !!_frames;
  try {
    const tex = await Assets.load(URL);
    const src = tex.source;
    try { src.scaleMode = 'nearest'; } catch (e) { /* older pixi */ }
    _sheet = tex;
    _frames = [];
    for (let k = 0; k < KINDS; k++) _frames.push(new Texture({ source: src, frame: new Rectangle(k * CELL_W, 0, CELL_W, CELL_H) }));
    _stats.loaded = true;
  } catch (e) { _stats.why = String((e && e.message) || e).slice(0, 200); }
  return !!_frames;
}

function h2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function grassAt(x, y) {
  const g = wheelGroundAt(x, y);
  return !!(g && GROUNDS.indexOf(g.id) >= 0);
}

export class GrassTufts {
  constructor(layer) {
    this.layer = layer;
    this.pool = [];      /* sprites made so far, at most MAX, added to the layer once */
    this.near = [];      /* the bed at the feet, at most NEAR_MAX */
    this.nearUsed = 0;
    this.nearAt = null;  /* the feet's cell it was laid round */
    this.used = 0;
    this.at = null;      /* where they were last placed round */
    this.tryAt = 0;
    this.dead = false;
    _live = this;
  }

  static on() { return grassTuftsAsked() && !!_frames; }

  _sprite(k, pool = this.pool) {
    let s = pool[k];
    if (!s) {
      s = new Sprite(_frames[0]);
      s.anchor.set(0.5, 1);
      s.label = 'grassTuft';
      s.visible = false;
      this.layer.addChild(s);
      pool[k] = s;
      _stats.pool = this.pool.length + this.near.length;
    }
    return s;
  }

  /* the bed at the feet (fx, fy): every cell of the fine grid round them that is grass */
  _placeNear(fx, fy) {
    let n = 0;
    const c0x = Math.floor((fx - NEAR_W) / NEAR_DX), c1x = Math.floor((fx + NEAR_W) / NEAR_DX);
    const c0y = Math.floor((fy + NEAR_N) / NEAR_DY), c1y = Math.floor((fy + NEAR_S) / NEAR_DY);
    for (let cy = c0y; cy <= c1y && n < NEAR_MAX; cy++) {
      for (let cx = c0x; cx <= c1x && n < NEAR_MAX; cx++) {
        const tx = (cx + 0.2 + 0.6 * h2(cx, cy, 12)) * NEAR_DX, ty = (cy + 0.2 + 0.6 * h2(cx, cy, 13)) * NEAR_DY;
        if (!grassAt(tx, ty)) continue;
        const s = this._sprite(n++, this.near);
        const k = Math.floor(h2(cx, cy, 14) * KINDS) % KINDS;
        if (s.texture !== _frames[k]) s.texture = _frames[k];
        s.x = tx; s.y = ty;
        const flip = h2(cx, cy, 15) < 0.5;
        s.scale.set(flip ? -NEAR_ART : NEAR_ART, NEAR_ART);
        s._tuftPh = h2(cx, cy, 16) * 6.283;
        if (!s.visible) s.visible = true;
      }
    }
    for (let k = n; k < this.nearUsed; k++) if (this.near[k] && this.near[k].visible) this.near[k].visible = false;
    this.nearUsed = n;
    _stats.near = n;
  }

  /* the tufts nearest (x, y), on the grass, by the cells' hash */
  _place(x, y) {
    const t0 = performance.now();
    const c0x = Math.floor((x - REACH) / GRID), c1x = Math.floor((x + REACH) / GRID);
    const c0y = Math.floor((y - REACH) / GRID), c1y = Math.floor((y + REACH) / GRID);
    const cand = [];
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        if (h2(cx, cy, 1) > KEEP) continue;
        const tx = (cx + 0.15 + 0.7 * h2(cx, cy, 2)) * GRID, ty = (cy + 0.15 + 0.7 * h2(cx, cy, 3)) * GRID;
        const d = (tx - x) * (tx - x) + (ty - y) * (ty - y);
        if (d > REACH * REACH) continue;
        cand.push({ tx, ty, d, k: Math.floor(h2(cx, cy, 4) * KINDS) % KINDS, flip: h2(cx, cy, 5) < 0.5, ph: h2(cx, cy, 6) * 6.283 });
      }
    }
    cand.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const c of cand) {
      if (n >= MAX) break;
      /* on the grass, and a little round it: never on a yard's edge */
      if (!grassAt(c.tx, c.ty) || !grassAt(c.tx - 8, c.ty) || !grassAt(c.tx + 8, c.ty) || !grassAt(c.tx, c.ty - 6)) continue;
      const s = this._sprite(n++);
      if (s.texture !== _frames[c.k]) s.texture = _frames[c.k];
      s.x = c.tx; s.y = c.ty;
      s.scale.set(c.flip ? -ART : ART, ART);
      s._tuftPh = c.ph;
      if (!s.visible) s.visible = true;
    }
    for (let k = n; k < this.used; k++) if (this.pool[k] && this.pool[k].visible) this.pool[k].visible = false;
    this.used = n;
    _stats.placed = n; _stats.places++; _stats.lastMs = +(performance.now() - t0).toFixed(2);
  }

  /** Once a frame, before the depth pass.  `feet`: where the figure's feet
   *  are drawn ({ x, y }, the renderer's figureFeetY), else its position. */
  update(S, now, feet) {
    if (this.dead || !_frames) return;
    const p = S && S.player;
    if (!p) return;
    const fx = feet && Number.isFinite(feet.x) ? feet.x : p.x, fy = feet && Number.isFinite(feet.y) ? feet.y : p.y;
    const moved = !this.at || Math.abs(fx - this.at.x) > STEP || Math.abs(fy - this.at.y) > STEP;
    /* the ground under them may still be on its way: until MAX are placed,
       try again now and then where you stand */
    if (moved || (this.used < MAX && now - this.tryAt > 1500)) {
      this.at = { x: fx, y: fy };
      this.tryAt = now;
      this._place(fx, fy);
    }
    /* the bed at the feet: laid again when the feet cross one of its cells */
    const ncx = Math.floor(fx / NEAR_DX), ncy = Math.floor(fy / NEAR_DY);
    if (!this.nearAt || this.nearAt.x !== ncx || this.nearAt.y !== ncy || (this.nearUsed < NEAR_MAX && moved)) {
      this.nearAt = { x: ncx, y: ncy };
      this._placeNear(fx, fy);
    }
    if (!this.used && !this.nearUsed) return;
    const lt = lifeClock();
    const t = lt != null ? lt : now / 1000;
    const wind = windAt(now);
    const dir = Math.cos(wind.ang) >= 0 ? 1 : -1;
    const lean = (s) => {
      const g = gustAt(s.x, s.y, t, wind);
      /* a breeze's flutter, and the gust laying them over downwind */
      const a = FLUTTER * Math.sin(t * 2.3 + s._tuftPh) + dir * (LEAN_BASE + LEAN_GUST * g);
      s.skew.x = s.scale.x < 0 ? a : -a;
    };
    for (let k = 0; k < this.used; k++) lean(this.pool[k]);
    for (let k = 0; k < this.nearUsed; k++) lean(this.near[k]);
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    for (const s of this.pool.concat(this.near)) { try { s.destroy(); } catch (e) { /* gone */ } }
    this.pool = []; this.near = [];
    this.used = 0; this.nearUsed = 0;
    if (_live === this) _live = null;
    _stats.placed = 0; _stats.pool = 0;
  }
}

/** The Wheel left: its picture let go (the ZONE-ASSET rule). */
export function freeGrassTufts() {
  if (_live) _live.destroy();
  if (_frames) { destroyTextures(_frames); _frames = null; }
  if (_sheet) { try { Assets.unload(URL); } catch (e) { /* gone */ } _sheet = null; }
  _stats.loaded = false;
}

/* QA (mp-paintedground) */
if (typeof window !== 'undefined') {
  window.__btTufts = {
    probe: () => ({ ..._stats, asked: grassTuftsAsked(), live: !!(_live && !_live.dead), max: MAX, nearMax: NEAR_MAX }),
    /* where the bed's tufts stand, and the layer each was drawn in after the depth pass (mp-paintedground) */
    bed: () => (_live ? _live.near.slice(0, _live.nearUsed).map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), layer: s.parent ? s.parent.label || '' : '' })) : []),
  };
}
