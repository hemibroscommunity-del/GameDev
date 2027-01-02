import { WORLD_CUTOFF } from '../game/worldCutoff.js';
/* ═══ v2.3.7004: THE TOWN'S PLOTS, DRAWN (card FRM PR 4) ═══
 *
 * Farming anywhere in BroTown (docs/specs/farm-anywhere.md §7, §8): every
 * player's plots in the town, as the worker says they are (the page's copy,
 * ui/mobile/farmBus.js `town`), drawn the way your farm draws its beds
 * (farmWorld.js): the soil flat on `groundDetails`, what grows in it at its
 * stage standing in `entities` at its foot (the depth pass sorts it with
 * you), and over YOUR plots alone their timer and next step (§8: no timer,
 * no step and no name over another's).
 *
 * NOTHING EACH FRAME (TRAPS §343, §218).  A frame here is a few compares:
 *   - the sprites are made again only when the copy changes (its `rev`),
 *     when the view's middle has moved STEP game px from where they were
 *     last made (never by a cell: the player stands in two places a frame,
 *     TRAPS §343), or when the ONE stage timer says a crop in view has
 *     changed its picture.  Only the plots within a screen and a half are
 *     sprites; adding or removing one is the rare structural change;
 *   - a crop's stage never is looked at a frame: one setTimeout, to the
 *     soonest next stage among the plots in view (game/townPlots.js
 *     nextStageAt);
 *   - the words over your own plots are set once a second while one of them
 *     grows, and only when they say something new (game/drawOnChange.js).
 *
 * THE LOOK.  The page asks for the whole town (farm_look) when it comes
 * within sight of it with its copy stale: after every new socket (a new
 * state_sync's caps), and after being out of sight (where the worker tells
 * no change).  Judged with a margin either way (game/townPlots.js
 * townInSight), so the ring's edge never asks twice.
 *
 * THE FLOWERS UNDER A PLOT (spec §1 rule 3: the mask digs over what you
 * walk through) are hidden while the plot stands and come back on 'Fill
 * in': the plots' rectangles go to the Wheel's objects (wheelObjects.js
 * setWheelUnderPlots) when the copy changes, and that renderer leaves
 * whatever stands in them undrawn -- decided when a plot is added or
 * removed, never each frame.
 *
 * v2.3.7005 (card FRM PR 5): THE DIG SQUARE.  A faint square on the ground
 * at the cell your work is aimed at (S._nearPlot, game/townWork.js, with its
 * `square`): grass you may dig, or a plot of yours.  ONE Graphics, drawn once
 * and moved; shown or hidden only when the aimed cell changes (a rare
 * structural change in groundDetails, never a frame's: TRAPS §218).  And a
 * harvested plot (`rough`, still yours) is dug earth (farmWork.js
 * townSoilOf), and the words over a plot of yours not growing say which of
 * your plots it is: "Your plot (1 of 6)" (the owner's part 1).
 *
 * MEMORY (CLAUDE.md §7; docs/MEMORY-MAP.md "town plots").  The pictures are
 * the farm's own soils and crops' four stages, loaded behind the login
 * screen (preloadTownPlotArt, from preloadWorldAnimations: the preloading
 * law) as colour numbers (paletteLoad.js reads /world/farm/*.png so), at an
 * address of the town's own (`&town=1`) so leaving the farm, which lets its
 * copy go (farmWorld.js freeFarmArt), never takes the town's.  Kept for the
 * session: BroTown is where every player starts and comes back to.
 */
import { Sprite, Assets, Text, Graphics } from 'pixi.js';
import { FARM_ART } from '../data/farmArt.js';
import { farmArtUrl } from '../data/farmArtUrl.js';
import { FARM_BED_W, FARM_BED_H, FARM_CROP_FOOT_DY } from '../data/farmLayout.js';   /* v2.3.7005: + the bed's width (the dig square) */
import { NML_CENTRES } from '../data/noMansLandRings.js';
import { ZONES } from '../data/zones.js';
import { farmBus } from '../ui/mobile/farmBus.js';
import { bedNext, cropStageOf, townSoilOf, farmClock } from '../game/farmWork.js';
import { digCellCentre, digCellRect, digCellsNear, townInSight, nextStageAt, plotOrdinal } from '../game/townPlots.js';
import { FARM } from '../data/farmCrops.js';   /* v2.3.7005: SPOTS_FREE, the words' "of 6" */
import { SAY } from '../data/say/townPlot.js';
import { say } from '../game/say.js';
import { drawStore, drawNow } from '../game/drawOnChange.js';
import { wheelLong } from '../game/wheelSize.js';
import { whenPaletteDecided } from './p256.js';
import { timeLimit, laterRounds } from './retryLooks.js';
import { SHADE } from './formShade.js';
import { FONT } from './farmWorld.js';   /* the farm's labels' face */
import { setWheelUnderPlots, wheelUnderPlotsCount, wheelObjectsIn } from './wheelObjects.js';
import { WHEEL_DIG } from '../data/wheelDig.js';

/* how far the view's middle moves before the sprites are made again, game
   px: well inside the screen-and-a-half margin, so a plot is made before it
   is on screen */
const STEP = 160;
/* the soils a town plot shows (a town plot is never the farm's staked grass) */
const SOILS = Object.freeze(['bed-dug', 'bed-wet', 'bed-fed', 'bed-wetfed']);
/* the fed soils near black, as on the farm (farmWorld.js SOIL_TINT, v2.3.3960) */
const SOIL_TINT = Object.freeze({ 'bed-fed': 0x4C4C4C, 'bed-wetfed': 0x404040 });
const SCALE_MIN = 0.25, SCALE_MAX = 4;

/* ── the pictures ── */

/** the town's address of a farm picture: its own copy (header) */
export function townArtUrl(name) { return farmArtUrl(name) + '&town=1'; }
/** every picture a town plot can show: the four soils, and every crop's
 *  every stage (a plot can turn to any of them while you stand there) */
export function townArtNames() {
  const out = SOILS.filter((n) => FARM_ART[n]);
  for (const n of Object.keys(FARM_ART)) if (/-(sprout|young|grown|ripe)$/.test(n)) out.push(n);
  return out;
}
const _tex = new Map();
let _loadP = null;
export const townPlotStats = { loaded: 0, failed: 0, ms: null };
/* a picture that will not load, or does not answer in LOAD_MS (TRAPS §257),
   is asked for again later while a plot wants it (retryLooks.js: 5 s, 10,
   20, 40, then each minute, ten rounds; `?retrylooks=0` never) */
const LOAD_MS = 20000;
const _later = laterRounds('retrylooks');   /* the shared switch alone: no switch of its own (the planning session's no-new-row rule) */
/* v2.3.7007 (card FRM, sitting 82's job 3): named for itself -- preload-census matches names across files,
   and three other files' `loadOne` (signposts, snowmen, building icons) are reached from the loading screen, so
   these pictures moved off it read as reached too */
function loadPlotPicture(n, round) {
  const url = townArtUrl(n) + (round ? '&g=' + round : '');
  const keep = (t) => { if (_tex.has(n)) Assets.unload(url).catch(() => {}); else { _tex.set(n, t); townPlotStats.loaded++; } };
  return timeLimit(Assets.load(url), LOAD_MS, keep).then(keep, () => {
    townPlotStats.failed++;
    _loadP = null;   /* the latch lets a failure go (TRAPS §268): the next ask loads what is missing */
    _later.gaveUp(n, (r) => { loadPlotPicture(n, r); });
  });
}
/** Behind the login screen (preloadAnimations.js preloadWorldAnimations):
 *  once the renderer has said whether pictures are drawn as colour numbers
 *  here (p256.js; paletteLoad.js then reads them so), every picture not in. */
import { marker } from './worldMarkers.js';
export function preloadTownPlotArt() {
  if (WORLD_CUTOFF) return Promise.resolve();
  if (_loadP) return _loadP;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const p = whenPaletteDecided().then(() => Promise.all(townArtNames().filter((n) => !_tex.has(n)).map((n) => loadPlotPicture(n, 0))))
    .then(() => { townPlotStats.ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0); });
  _loadP = p;
  return p;
}
/* a picture a plot wants and has not got: its next later round, if due */
function want(n) {
  if (WORLD_CUTOFF && !_tex.has(n)) {
    const a = FARM_ART[n];
    if (!a) return null;
    _tex.set(n, marker(n, a.w, a.h));
  }
  const t = _tex.get(n); if (!t) _later.due(n); return t || null; }

/* the Wheel the page draws: its length, its centre (mirror-audited,
   noMansLandRings.js) and its safe ground's radius (zones.js, from the
   worker's caps) -- one object, filled in place (nothing made a frame) */
const _here = { long: 0, centre: null, safeR: 0 };
function wheelHere() {
  _here.long = wheelLong();
  _here.centre = NML_CENTRES[_here.long] || null;
  _here.safeR = (ZONES.wheel && ZONES.wheel.safeR) || 0;
  return _here;
}

let _live = null;

export class TownPlots {
  constructor(layers) {
    this.layers = layers;
    this.drawn = new Map();          /* c -> { soil, crop, label, soilName, cropName, st } */
    this._rev = -1;                  /* the copy's rev the sprites were made from */
    this._hidRev = -1;               /* ...and the flowers' rectangles */
    this._vx = NaN; this._vy = NaN;  /* the view's middle they were made round */
    this._dirty = true;
    this._caps = null;
    this._inSight = false;
    this._timer = 0;
    this._wordsAt = 0;               /* when the words over your plots are next set */
    this._growing = false;           /* one of your plots in view counts down */
    this._ws = 0;                    /* the world's scale the words were sized for */
    this._S = null;
    this._sq = null;                 /* v2.3.7005: the dig square (one Graphics) */
    this._sqAt = -1;                 /* ...the cell it stands on, -1 hidden */
    this.stats = { rebuilds: 0, words: 0, looks: 0, squares: 0 };
    _live = this;
  }

  update(S, cx, cy, viewW, viewH) {
    if (!S || S.currentZone !== 'wheel') return;
    this._S = S;
    /* a new socket: its caps are a new object (wsClient.js state_sync), and
       the copy may have missed a change while it was away */
    const caps = S._serverCaps;
    if (caps !== this._caps) { this._caps = caps; farmBus.townStale(true); }   /* v2.3.7007: a new socket asks again after an 'off' */
    const on = !!(caps && S._serverCaps.farmspots >= 1);   /* a COUNT (TRAPS §9): 1 the plots, 2 the shovel's sale too */
    const T = farmBus.town;
    const W = wheelHere();
    if (!on || !W.centre || T.long !== W.long) {
      if (this.drawn.size) this._clear();
      this._square(null, null, -1);
      if (this._hidRev !== -2) { this._hidRev = -2; setWheelUnderPlots(null); }
      if (!on || !W.centre) return;
    }
    /* the look: within sight of the town with a stale copy */
    if (S.player) {
      const was = this._inSight;
      this._inSight = townInSight(S.player.x, S.player.y, W.centre, W.safeR, was);
      if (was && !this._inSight) farmBus.townStale();   /* out of sight: the worker tells no change there */
      if (this._inSight && T.stale && farmBus.townLook()) this.stats.looks++;
    }
    if (T.long !== W.long) return;
    const dig = farmBus.townDig();
    if (!dig) return;
    if (T.rev !== this._hidRev) {
      this._hidRev = T.rev;
      const rects = [];
      for (const c of T.cells.keys()) rects.push(digCellRect(dig, W.centre, c));
      setWheelUnderPlots(rects);
    }
    const mx = cx + viewW / 2, my = cy + viewH / 2;
    if (this._dirty || T.rev !== this._rev || !(Math.abs(mx - this._vx) < STEP && Math.abs(my - this._vy) < STEP)) {
      this._rebuild(S, dig, W.centre, mx, my, viewW, viewH);
    }
    /* v2.3.7005: the dig square, where your work is aimed (only on a change) */
    const np = S._nearPlot;
    this._square(dig, W.centre, np && np.square && !S._farmWork ? np.c : -1);
    const ws = S._worldScaleX || 1;
    if (this._growing || ws !== this._ws) {
      const now = Date.now();
      if (ws !== this._ws || now >= this._wordsAt) this._words(S, ws, now);
    }
  }

  /* the sprites for the plots within a screen and a half of the view */
  _rebuild(S, dig, centre, mx, my, viewW, viewH) {
    this.stats.rebuilds++;
    const T = farmBus.town;
    this._rev = T.rev; this._vx = mx; this._vy = my; this._dirty = false;
    const hx = viewW * 0.75 + STEP + dig.cellW, hy = viewH * 0.75 + STEP + dig.cellH;
    const sNow = farmBus.serverNow();
    const want = [];
    for (const p of T.cells.values()) {
      const [x, y] = digCellCentre(dig, centre, p.c);
      if (Math.abs(x - mx) <= hx && Math.abs(y - my) <= hy) want.push([p, x, y]);
    }
    const keep = new Set(want.map((w) => w[0].c));
    for (const c of [...this.drawn.keys()]) if (!keep.has(c)) this._drop(c);
    const inView = [];
    for (const [p, x, y] of want) { this._plot(p, x, y, sNow); inView.push(p); }
    /* the ONE timer: the soonest stage among them (the worker's clock, but
       the same span on this phone's) */
    if (this._timer) { clearTimeout(this._timer); this._timer = 0; }
    const due = nextStageAt(inView, sNow);
    if (Number.isFinite(due)) this._timer = setTimeout(() => { this._timer = 0; this._dirty = true; }, Math.max(50, due - sNow + 30));
    this._ws = 0;   /* the words are set again, sized again */
  }

  /* one plot's soil, crop and (yours) words, as the copy says */
  _plot(p, x, y, sNow) {
    let D = this.drawn.get(p.c);
    if (!D) { D = { soil: null, crop: null, label: null, soilName: '', cropName: '', st: null, mine: false, p }; this.drawn.set(p.c, D); }
    D.p = p;
    const soilName = townSoilOf(p);   /* v2.3.7005: a harvested plot (`rough`) is dug earth too */
    if (D.soilName !== soilName) {
      const t = want(soilName);
      if (t) {
        if (!D.soil || D.soil.destroyed) {
          D.soil = new Sprite(t);
          D.soil.label = 'townPlotSoil';
          D.soil.scale.set(0.5);
          this.layers.groundDetails.addChild(D.soil);
        } else D.soil.texture = t;
        const a = FARM_ART[soilName];
        D.soil.anchor.set(a ? a.foot[0] / a.w : 0.5, a ? a.foot[1] / a.h : 0.5);
        D.soil.x = x; D.soil.y = y;
        D.soil.tint = SOIL_TINT[soilName] || 0xFFFFFF;
        D.soilName = soilName;   /* remembered only once drawn: a late picture is tried again (farmWorld.js v2.3.3960's lesson) */
      }
    }
    const cropName = p.s === 'planted' && p.crop ? p.crop + '-' + cropStageOf(p, sNow) : '';
    if (D.cropName !== cropName) {
      const t = cropName ? want(cropName) : null;
      if (!t) {
        if (D.crop) { try { D.crop.destroy(); } catch (e) { /* gone */ } D.crop = null; }
        if (!cropName) D.cropName = '';
      } else {
        if (!D.crop || D.crop.destroyed) {
          D.crop = new Sprite(t);
          D.crop.label = 'townPlotCrop';
          D.crop.scale.set(0.5);
          D.crop._vShade = SHADE.prop;
          this.layers.entities.addChild(D.crop);
        } else D.crop.texture = t;
        const a = FARM_ART[cropName];
        D.crop.anchor.set(a ? a.foot[0] / a.w : 0.5, a ? a.foot[1] / a.h : 1);
        D.crop.x = x;
        D.crop.y = y - FARM_BED_H / 2 + FARM_CROP_FOOT_DY;
        D.cropName = cropName;
      }
    }
    /* the words: over your own plots only (spec §8) */
    const mine = !!p.mine;
    if (mine && (!D.label || D.label.destroyed)) {
      D.label = new Text({ text: '', style: { fontFamily: FONT, fontSize: 13, fontWeight: '800', fill: '#F4F0E7', align: 'center',
        stroke: { color: 0x0B1F2D, width: 4 } } });
      D.label.label = 'townPlotWords';
      D.label.anchor.set(0.5, 1);
      D.label.eventMode = 'none';
      D.st = drawStore();
      this.layers.worldUi.addChild(D.label);
    } else if (!mine && D.label) {
      try { D.label.destroy(); } catch (e) { /* gone */ }   /* a Text that is gone is destroyed, not hidden (TRAPS §192) */
      D.label = null; D.st = null;
    }
    if (D.label) {
      /* over the soil, or over what grows when it stands taller */
      const top = D.crop && !D.crop.destroyed ? D.crop.y - D.crop.height * D.crop.anchor.y : Infinity;
      D.label.x = x;
      D.label.y = Math.min(y - FARM_BED_H / 2, top) - 4;
    }
    D.mine = mine;
  }

  /* the words over your plots in view: once a second while one counts
     down, set only when they say something new */
  _words(S, ws, now) {
    this.stats.words++;
    this._ws = ws;
    this._wordsAt = now + 1000 - (now % 1000);
    const sNow = farmBus.serverNow();
    const sc = Math.min(SCALE_MAX, Math.max(SCALE_MIN, 1 / ws));
    const res = Math.min(4, Math.max(1, ((typeof window !== 'undefined' && window.devicePixelRatio) || 1) * sc * ws));
    let growing = false;
    /* v2.3.7005: your plots' cells, for "Your plot (k of 6)" */
    const mine = [];
    for (const p of farmBus.town.cells.values()) if (p.mine) mine.push(p.c);
    for (const D of this.drawn.values()) {
      if (!D.label || D.label.destroyed) continue;
      const n = bedNext(D.p, sNow);
      if (n.left != null) growing = true;
      const words = n.left != null ? farmClock(n.left) + '\n' + (n.words || say(SAY, 'townPlot.growing'))
        : say(SAY, 'townPlot.yours', { k: plotOrdinal(mine, D.p.c), n: FARM.SPOTS_FREE }) + '\n' + n.words;
      if (drawNow(D.st, words, false)) D.label.text = words;
      if (D.label.scale.x !== sc) D.label.scale.set(sc);
      if (D.label.resolution !== res) D.label.resolution = res;
    }
    this._growing = growing;
  }

  _drop(c) {
    const D = this.drawn.get(c);
    this.drawn.delete(c);
    if (!D) return;
    for (const k of ['soil', 'crop', 'label']) if (D[k]) { try { D[k].destroy(); } catch (e) { /* gone */ } D[k] = null; }
  }
  _clear() { for (const c of [...this.drawn.keys()]) this._drop(c); this._rev = -1; this._growing = false; }

  /* v2.3.7005: the dig square at cell `c` (-1 hidden): made once, moved,
     shown or hidden only when its cell changes */
  _square(dig, centre, c) {
    if (c === this._sqAt) return;
    this._sqAt = c;
    this.stats.squares++;
    if (c < 0 || !dig || !centre) { if (this._sq && !this._sq.destroyed) this._sq.visible = false; return; }
    if (!this._sq || this._sq.destroyed) {
      /* the farm bed's size, centred in the cell where its soil will lie */
      const w = FARM_BED_W, h = FARM_BED_H;
      const g = new Graphics();
      g.roundRect(-w / 2, -h / 2, w, h, 8).fill({ color: 0xF4F0E7, alpha: 0.10 }).stroke({ color: 0xF4F0E7, alpha: 0.55, width: 2 });
      g.label = 'townDigSquare';
      g.eventMode = 'none';
      this._sq = g;
      this.layers.groundDetails.addChild(g);
    }
    const [x, y] = digCellCentre(dig, centre, c);
    this._sq.x = x; this._sq.y = y;
    this._sq.visible = true;
  }

  /** QA (mp-farmanywhere): what is drawn, read-only */
  probe() {
    const T = farmBus.town;
    return {
      on: !!(this._caps && this._caps.farmspots >= 1), inSight: this._inSight, long: T.long, plots: T.cells.size,
      stale: T.stale, err: T.err, looks: T.looks, timer: !!this._timer, under: wheelUnderPlotsCount(), ...this.stats,
      square: this._sqAt >= 0 && !!this._sq && !this._sq.destroyed && this._sq.visible ? this._sqAt : -1,   /* v2.3.7005 */
      drawn: [...this.drawn.entries()].map(([c, D]) => ({
        c, soil: D.soilName, crop: D.cropName, mine: D.mine,
        words: D.label && !D.label.destroyed ? D.label.text : null,
        x: D.soil ? D.soil.x : null, y: D.soil ? D.soil.y : null,
      })),
    };
  }

  destroy() {
    if (_live === this) _live = null;
    if (this._timer) { clearTimeout(this._timer); this._timer = 0; }
    this._clear();
    if (this._sq) { try { this._sq.destroy(); } catch (e) { /* gone */ } this._sq = null; }
    this._sqAt = -1;
    setWheelUnderPlots(null);
  }
}

if (typeof window !== 'undefined') {
  /* QA (mp-farmanywhere): the town's plots as drawn */
  window.__btTownPlots = () => (_live ? _live.probe() : null);
  /* QA: the open cells of the dig mask within `r` game px of you, nearest
     first ({ c, x, y, d, under }), read off the page's own grid and the Wheel's
     centre -- never a written coordinate (spec §9) */
  window.__btDigCells = (r = 600) => {
    const S = _live && _live._S;   /* the state the renderer was handed (never the open hand) */
    const W = wheelHere();
    if (!S || !S.player || !W.centre) return [];
    const dig = WHEEL_DIG[W.long] || null;
    /* each with how many of the Wheel's objects have their foot in it (the flowers a plot digs over) */
    return digCellsNear(dig, W.centre, S.player.x, S.player.y, r).map((n) => {
      const q = digCellRect(dig, W.centre, n.c);
      return { ...n, under: wheelObjectsIn(q[0], q[1], q[2], q[3]) };
    });
  };
}
