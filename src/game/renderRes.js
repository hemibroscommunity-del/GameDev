/* ═══ v2.3.3339: HOW MANY CANVAS PIXELS A CSS PIXEL ═══
 *
 * The owner, 2026-10-18: "Not so sure about the performance. The framerate is
 * definitely not totally smooth. It appears to be around 30fps to 40ish fps".
 *
 * The game draws at the screen's full pixel ratio -- three canvas pixels a
 * CSS pixel each way on an iPhone, nine to the CSS pixel, about 2.9 million a
 * frame on the owner's phone with the dashboard folded -- and every pixel
 * costs the graphics chip each pass that touches it.  Whether that is what
 * holds the frame rate down can only be seen on the phone itself, so this is
 * the one place the canvas's pixel ratio is read, and it can be lowered:
 *
 *   ?res=2       (or 2.5, 1.5 ...) for the page: never above the screen's own;
 *   the speed test (game/speedTest.js) lowers it for a few seconds, live, and
 *   puts it back.
 *
 * Lowered, the canvas is drawn smoothly up to the screen ([data-res-soft] in
 * game.css): a 1.5x nearest-neighbour stretch would double every other pixel,
 * the uneven "gritty" look the owner has turned down before.  Nothing else
 * changes: the world is the same size on screen (worldViewport reads this),
 * text keeps rasterising at the screen's own ratio.
 *
 * The four places that turn the canvas's pixels into CSS pixels must agree, or
 * the canvas is resized every frame to the wrong size: BroTown's resize(),
 * pixiApp's init, pixiRenderer.update and worldViewport -- all call this.
 *
 * ═══ v2.3.5140: THE PIXEL BUDGET -- NO MORE PIXELS THAN THE ART CAN FILL ═══
 *
 * The owner, 2026-11-09: "It's just unoptimized for desktop."  A computer drew
 * at its screen's own ratio: 1.9 million canvas pixels at 1920 x 1080, ~8.3
 * million at 2560 x 1440 at 150%, ~14.7 million on a 5K screen, against the
 * 2.9 million of the iPhone the frame-rate work was measured on
 * (STATE-MACHINES A2, point 1).  But every screen sees the same AREA of world
 * (the view cap, viewCap.js: 850 x 1330 game px), and the art has 2 px a game
 * px (bible.js PIXEL.gamePxPerArtPx 0.5), so past (850 x 2) x (1330 x 2), ~4.52
 * million, a canvas is finer than any picture in it: pixels the chip pays for
 * in every pass and nobody can see.  So the ratio is also held to the one at
 * which the canvas's CSS pixels times the ratio squared meet that budget.
 *
 * TWO BUDGETS, by the device's class (deviceProfile.js phoneScreen):
 *   - A PHONE: the art's budget above.  Every phone is under it (the owner's
 *     iPhone ~2.9M): untouched.  (A third fewer pixels made no difference on
 *     the owner's iPhone: STATE-MACHINES "Smooth on every device".)
 *   - ANYTHING ELSE (a tablet, a computer): a 1920 x 1080 screen's worth,
 *     ~2.07 million, below the art's own 2 px a game px.  The owner, answering
 *     this PR's pictures (2026-11-14): "For your big screen picture budget you
 *     can probably decrease it much further this is a mediocre hd pixel art
 *     game."  The softer picture is accepted; a big screen may draw below one
 *     canvas pixel a CSS pixel.
 *   Both read from constants, never a number of their own, and at ?zoom=k grow
 *   as the view cap's reference does (0.77 / k each way).  A lowered canvas is
 *   stretched smoothly up ([data-res-soft]), as ?res= is.
 *
 *   - THE CANVAS'S CSS SIZE, NEVER THE WINDOW'S (TRAPS §214: on a computer the
 *     band takes part of the window).  BroTown's resize() tells this file the
 *     size it is about to give the canvas (noteCanvasCss), in one line before
 *     it reads renderDpr(); every call reads that one kept value and never
 *     measures the page (the four callers above must agree, and pixiRenderer
 *     asks inside a frame).  Until it is told, no budget (0 x 0).
 *   - THE CLASS IS KEPT WITH THE SIZE: worked out when resize() tells it, not
 *     at each call -- a touch laptop's mouse comes and goes, and a ratio that
 *     moved between two callers in one frame would resize the canvas.
 *   - A size or class that moves the ratio moves the renderer's resolution with
 *     it, as the speed test's does, or Pixi and resize() would size the canvas
 *     at two ratios and fight every frame.
 *   - On by default.  `?pixbudget=0` turns it off for one screen (the memory
 *     law's form); `?pixbudget=<pixels>` (e.g. 3000000, or 3e6) sets the
 *     budget for one screen, whatever its class, so the owner can try a value
 *     without a code change.  docs/specs/pixel-budget.md;
 *     server/test/render-res.test.mjs.
 *
 * ═══ v2.3.5225: THE PIXELS ARE A KNOB OF THE LADDER (card O PR 5) ═══
 *
 * The lanes' table (drawLanes.js, docs/LANES.md) has a `pixels` knob: 1 in
 * every lane's row, and the ladder's last two rungs take it to 0.75, then
 * 0.5 (v2.3.5225, the gatekeeper's sitting 12: an axis of their own, after
 * the chip's, taken only by a chip-bound phone and tried up last).  It is a share of the pixels ACTUALLY DRAWN -- the lowest of the
 * screen's own, ?res=, the speed test's and the budget above -- so a rung
 * takes a quarter, then half, of them on every device, a phone under its
 * budget included (the planning session's (b), 2026-11-14: a chip-bound phone
 * is the one a rung should help; the owner's iPhone, where a third fewer
 * pixels made no difference, is not chip-bound, so the governor's split never
 * takes it there).  Read through the lanes' one reader, laneKnob('pixels'),
 * and told when it changes (onKnob); the governor (framePacer.js) moves the
 * pixel rungs only behind a veil -- a loading screen, a tab's return -- and
 * this file follows the way the speed test's ratio does (the renderer's
 * resolution, the soft look, a resize so resize() agrees).  `?ladderpix=0`:
 * the pixel rungs off for one screen, every pixel the budget allows.
 *
 * ═══ v2.3.6503 (card PH PR 4): A PHONE DRAWS AT 1.5 ═══
 *
 * The owner, 2026-11-24, after `?res=1.5` and `?res=1` on their iPhone: "1.5
 * looks fine nothing below that"; then the Speed test at 1.5, everything on:
 * 60 a second, "nothing is holding the frame rate back here" (the card:
 * docs/plan/census/PH-phone.md).  So a phone (deviceProfile.js phoneScreen,
 * the class kept with the size) draws at PHONE_RES canvas pixels a CSS pixel
 * at most -- this one number, here -- in place of its screen's own 3: a
 * quarter of the pixels.  1.5 is below the art's own 2 px a game px, so the
 * canvas is stretched smoothly up ([data-res-soft]), the very picture
 * `?res=1.5` showed the owner (the same ratio, the same mark: render-res §7).
 *   - NEVER LOWER: on a phone, the ladder's pixel rungs do not take it below
 *     PHONE_RES ("nothing below that"); the speed test's own ratio and an
 *     explicit `?res=` still do (the owner's own trials).
 *   - An explicit `?res=` replaces it (`?res=3`, the screen's own, on one
 *     page); `?phoneres=0` brings the old look back on one phone (the
 *     screen's own ratio, the pixel rungs as before).  Tablets and computers
 *     as before (their budgets above).
 *   - The frames it gains are measured on the owner's phone by one Speed
 *     test card only (finish.md part 5 rule 4): its 1.5 row waits on the
 *     owner.
 *
 * ═══ v2.3.6931 (card OG part 10): A PHONE DRAWS AT 2 ═══
 *
 * The owner, 2026-12-01: "Also character looks a bit soft I might go back to
 * 2x from the current 1.5x. Try increasing resolution I'll see if performance
 * takes a hit"; after https://brotown.net/?res=2 on their phone: "Make 2x the
 * default".  So PHONE_RES is 2: the art's own 2 px a game px, 1.78 times the
 * 1.5's pixels (still 4/9 of an iPhone's own 3's).  Everything above holds
 * with 2 for 1.5:
 *   - the floor is 2: the ladder's pixel rungs never take a phone below it,
 *     so the 2x the owner sees is honestly 2x, and a cost in frames shows
 *     on the Speed test rather than hiding behind a rung;
 *   - the soft mark follows the ratio as before ([data-res-soft] when below
 *     the screen's own): on a 3x iPhone 2 is still a 1.5x stretch to the
 *     screen, so it is soft, the very picture `?res=2` showed the owner (a
 *     1.5x nearest-neighbour stretch is the "gritty" look v2.3.3339 mended);
 *     on a phone whose own ratio is 2 nothing is stretched and it is not set;
 *   - `?res=1.5` brings the old 1.5 look back on one phone; `?phoneres=0` the
 *     screen's own; tablets and computers as before.
 */
/* v2.3.6931: the phone's default canvas pixels a CSS pixel (the owner's 2x, "Make 2x the default"; was 1.5, v2.3.6503) */
export const PHONE_RES = 2;

import { VIEW_CAP } from './viewCap.js';   /* v2.3.5140: the reference area of world (no imports: node reads it too) */
import { phoneScreen } from './deviceProfile.js';   /* v2.3.5140: the budget's class */
import { laneKnob, onKnob, ladderPixOn as laneHasPix } from './drawLanes.js';   /* v2.3.5225: the pixels' knob (card O) */
import { beforeDraw } from './framePacer.js';
import { swValue, sw } from './switches.js';   /* v2.3.5232 (card O PR 12): `?pixbudget`, `?res`, `?zoom` through the page's one reader */   /* v2.3.5225: a knob's change carried out at the top of a frame */

/* v2.3.5140: game px per picture px (public/tools/style/bible.js
   PIXEL.gamePxPerArtPx; render-res.test holds the two together) */
export const GAME_PX_PER_ART_PX = 0.5;
/* v2.3.5140: a tablet's or a computer's budget at the default zoom: a
   1920 x 1080 screen's worth (the owner: "decrease it much further") */
export const SCREEN_BUDGET_W = 1920;
export const SCREEN_BUDGET_H = 1080;
/* the least ?pixbudget=<pixels> takes (below it, ignored) */
const URL_BUDGET_MIN = 100000;

let _url = null;    /* the page's ?res=, read once; 0 = none */
let _live = 0;      /* the speed test's, for a few seconds; 0 = none */
let _cssW = 0;      /* v2.3.5140: the canvas's CSS size, as resize() last gave it; 0 = not told */
let _cssH = 0;
let _budgetOn = null; /* v2.3.5140: ?pixbudget=0 off, read once */
let _urlBudget = null; /* v2.3.5140: ?pixbudget=<pixels>, read once; 0 = none */
let _phone = false;   /* v2.3.5140: the class, kept with the size (noteCanvasCss) */
let _viewOut = null;  /* v2.3.5140: ?zoom=, read once, as worldViewport's VIEW_OUT */
let _pixF = 1;        /* v2.3.5225: the ladder's share of the pixels drawn (laneKnob('pixels')) */
let _pixOff = null;   /* v2.3.5225: ?ladderpix=0, read once */

/* v2.3.6503: a phone at PHONE_RES, unless ?phoneres=0.  Read through the page's one
   reader each time (it keeps its own copy per address), never a copy of our own here: a
   new module row is a row in the state ledger (state-ledger 4), and a test's reset kept it */
function phoneResOn() {
  try { return !sw('phoneres'); } catch (e) { return true; }
}

/* v2.3.5232: each value as written, through the page's one reader; the
   old tests' patterns now held to the whole value (what `=...(&|$)` read) */
function budgetOn() {
  if (_budgetOn === null) _budgetOn = swValue('pixbudget') !== '0';
  return _budgetOn;
}

/* ?pixbudget=<pixels>: a count (3000000 or 3e6); 0 = none */
function urlBudget() {
  if (_urlBudget !== null) return _urlBudget;
  _urlBudget = 0;
  try {
    const m = /^([0-9]+(?:\.[0-9]+)?(?:e[0-9]+)?)$/i.exec(swValue('pixbudget') || '');
    const v = m ? Number(m[1]) : NaN;
    if (Number.isFinite(v) && v >= URL_BUDGET_MIN) _urlBudget = v;
  } catch (e) { /* none */ }
  return _urlBudget;
}

const ZOOM_STORAGE_KEY = 'bt_view_zoom';

/* worldViewport.js readViewOut, the same clamp (render-res.test compares them):
   that file imports this one, so it cannot be imported back here */
function viewOut() {
  if (_viewOut !== null) return _viewOut;
  _viewOut = VIEW_CAP.VIEW_OUT_DEFAULT;   /* v2.3.7389: default zoom is 1.0 (was 0.79 in v2.3.6580, 0.77 before) */
  try {
    const m = /^([0-9.]+)$/.exec(swValue('zoom') || '');
    const k = m ? Number(m[1]) : NaN;
    if (Number.isFinite(k) && k > 0) {
      _viewOut = Math.max(0.4, Math.min(1.5, k));
      return _viewOut;
    }
  } catch (e) { /* no URL override */ }
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(ZOOM_STORAGE_KEY) : null;
    const sk = saved ? Number(saved) : NaN;
    if (Number.isFinite(sk) && sk >= 0.4 && sk <= 1.5) _viewOut = sk;
  } catch (e) { /* storage blocked */ }
  return _viewOut;
}

/** Current live world zoom multiplier (1.0 close, 0.8 wide, or ?zoom= override). */
export function currentViewOut() {
  return viewOut();
}

/** Update live world zoom multiplier and persist preference across sessions. */
export function setViewOut(k, persist = true) {
  const n = Number(k);
  if (!Number.isFinite(n) || n <= 0) return viewOut();
  _viewOut = Math.max(0.4, Math.min(1.5, n));
  try {
    if (persist && typeof localStorage !== 'undefined') localStorage.setItem(ZOOM_STORAGE_KEY, String(_viewOut));
  } catch (e) { /* storage blocked */ }
  return _viewOut;
}

/** Toggle world zoom between close (1.0) and wide (0.8). */
export function toggleViewZoom() {
  const next = viewOut() > 0.9 ? VIEW_CAP.ZOOM_OUT : VIEW_CAP.ZOOM_IN;
  return setViewOut(next);
}

/** The budget in canvas pixels for a class (`phone`; by default the one
 *  kept with the canvas's size): ?pixbudget=<pixels> if set; a phone's, the
 *  view cap's reference area at the art's pixels each way; anything else's, a
 *  1920 x 1080 screen's.  Both grow with ?zoom= as the view cap's reference. */
export function pixelBudget(phone) {
  const u = urlBudget();
  if (u) return u;
  const k = VIEW_CAP.VIEW_OUT_REF / viewOut();
  if (!(phone === undefined ? _phone : phone)) return SCREEN_BUDGET_W * SCREEN_BUDGET_H * k * k;
  const perGame = 1 / GAME_PX_PER_ART_PX;
  return (VIEW_CAP.REF_W * k * perGame) * (VIEW_CAP.REF_H * k * perGame);
}

/** The ratio at which the canvas meets the budget; 0 = no budget (off, or
 *  the canvas's size not told yet). */
function budgetRatio() {
  if (!(_cssW > 0 && _cssH > 0) || !budgetOn()) return 0;
  return Math.sqrt(pixelBudget() / (_cssW * _cssH));
}

function deviceRatio() {
  return (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
}

function urlRes() {
  if (_url !== null) return _url;
  _url = 0;
  try {
    const m = /^([0-9]+(?:\.[0-9]+)?)\b/.exec(swValue('res') || '');
    if (m) {
      const v = parseFloat(m[1]);
      if (v >= 1 && v <= 4) _url = v;
    }
  } catch (e) { /* none */ }
  return _url;
}

/* v2.3.5225: the ladder's pixel rungs, on unless ?ladderpix=0 (read in
   drawLanes.js, which also takes them out of the governor's reach) */
function ladderPixOn() {
  if (_pixOff === null) _pixOff = !laneHasPix();
  return !_pixOff;
}
/* v2.3.5225: the share of the pixels drawn the ladder keeps (1, 0.75, 0.5) */
function pixFactor() {
  return ladderPixOn() ? _pixF : 1;
}
function readPixels() {
  try { const v = Number(laneKnob('pixels')); _pixF = v > 0 && v <= 1 ? v : 1; } catch (e) { _pixF = 1; }
}

/** The canvas's pixels per CSS px: the screen's own, unless lowered -- the
 *  lowest of the screen's, ?res=, the speed test's and the pixel budget's;
 *  v2.3.5225, then the ladder's share of those pixels (each way its root). */
export function renderDpr() {
  let r = deviceRatio();
  const u = urlRes();
  /* v2.3.6503: a phone's PHONE_RES (v2.3.6931: 2, was 1.5), unless the address names a ratio of its own */
  const phone = !u && _phone && phoneResOn();
  if (u) r = Math.min(r, u);
  else if (phone) r = Math.min(r, PHONE_RES);
  const floor = phone ? r : 0;   /* v2.3.6503: "nothing below that": the pixel rungs keep a phone at it */
  if (_live) r = Math.min(r, _live);
  const b = budgetRatio();
  if (b) r = Math.min(r, b);
  const f = pixFactor();
  if (f < 1) r = Math.max(r * Math.sqrt(f), Math.min(r, floor));
  return r;
}

/** Is it lowered below the screen's own? */
export function renderResLowered() {
  return renderDpr() < deviceRatio() - 1e-6;
}

function markSoft() {
  try {
    if (typeof document === 'undefined') return;
    if (renderResLowered()) document.documentElement.setAttribute('data-res-soft', '');
    else document.documentElement.removeAttribute('data-res-soft');
  } catch (e) { /* the look only */ }
}
markSoft();

/* the renderer's own resolution follows a change of ratio, as the speed
   test's does (pixiRenderer.update resizes it from the canvas next frame) */
function followRenderer(res) {
  try {
    const R = typeof window !== 'undefined' && window._pixiRenderer && window._pixiRenderer.app && window._pixiRenderer.app.renderer;
    if (R && Math.abs(R.resolution - res) > 1e-6) R.resolution = res;
  } catch (e) { /* the next resize settles it */ }
}

/** v2.3.5140: BroTown's resize() -- the CSS size it is about to give the
 *  canvas, told before it reads renderDpr().  Never measures the page. */
export function noteCanvasCss(w, h) {
  w = w > 0 ? w : 0; h = h > 0 ? h : 0;
  const phone = phoneScreen();
  if (w === _cssW && h === _cssH && phone === _phone) return;
  const was = renderDpr();
  const moved = w !== _cssW;
  _cssW = w; _cssH = h; _phone = phone;
  if (moved) for (const fn of Array.from(_cssWatch)) { try { fn(w); } catch (e) { /* a watcher's own */ } }   /* v2.3.6641 */
  const res = renderDpr();
  if (Math.abs(res - was) > 1e-9) { followRenderer(res); markSoft(); }
}

/** v2.3.6641: the world's width as resize() last gave the canvas (0 = not
 *  told yet).  The controller's shell spans the WORLD, not the window: a
 *  sideways phone under the one band keeps its world between two bars
 *  (sheetGeometry oneBandFootprint: 844 x 390 folded, 752 wide), and
 *  playVw() is the window's column there (card PAD part 4).  Kept, never
 *  measured (docs/specs/layout-reads.md way 1). */
export function canvasCssW() { return _cssW; }
/** v2.3.6847 (card UI4): ...and its height, the same way (bigHud.js: the room
 *  over the controller sideways).  Kept, never measured. */
export function canvasCssH() { return _cssH; }
/* ...and who wants to hear when it moves: resize() gives the canvas its
   width at the top of the frame AFTER a band fold's render (BroTown.jsx,
   v2.3.6281), so a control laid out in that render kept the old width till
   something else redrew it.  A watcher is told once per change. */
const _cssWatch = new Set();
export function watchCanvasCssW(fn) {
  _cssWatch.add(fn);
  return function () { _cssWatch.delete(fn); };
}

/** The speed test: lower it now (r), or put it back (0).  The renderer's own
 *  resolution resizes the canvas; the game's resize() is told so the two agree
 *  (it reads renderDpr too). */
export function setRenderResLive(r) {
  _live = r > 0 ? r : 0;
  const res = renderDpr();
  followRenderer(res);
  markSoft();
  try { window.dispatchEvent(new Event('resize')); } catch (e) { /* none */ }
  return res;
}

/* v2.3.5225: the ladder moved the pixels (the governor, behind a veil): the
   renderer and resize() follow, as they follow the speed test's ratio */
readPixels();
try {
  /* v2.3.5225 (the gatekeeper's sitting 12): carried out at the TOP of the
     next frame (framePacer.js beforeDraw), never inside the frame that moved
     the rung -- BroTown's resize() reads clientWidth and getComputedStyle,
     and the governor moves a rung in the loop's take() (CLAUDE.md §7: nothing
     measures the page inside a frame) */
  onKnob('pixels', () => {
    beforeDraw(() => {
      const was = renderDpr();
      readPixels();
      const res = renderDpr();
      if (Math.abs(res - was) < 1e-9) return;
      followRenderer(res);
      markSoft();
      try { window.dispatchEvent(new Event('resize')); } catch (e) { /* the next resize settles it */ }
    });
  });
} catch (e) { /* the row's pixels, always */ }

/** v2.3.5140: for the test only -- forget the kept size and the read address. */
export function _resetRenderRes() {
  _url = null; _live = 0; _cssW = 0; _cssH = 0; _budgetOn = null; _viewOut = null; _urlBudget = null; _phone = false;
  _pixOff = null; readPixels();   /* v2.3.5225 */
}
