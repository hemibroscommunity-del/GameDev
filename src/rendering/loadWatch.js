/* ═══ v2.3.7220: WHAT THE LOADING SCREEN ASKS FOR, AND WHAT ARRIVES (card LDB PR 1) ═══
 *
 * The page's side of the loading bar (the rule is game/loadBar.js).  ONE
 * helper sees every file the loading screen downloads, whichever of the
 * game's ~40 loaders asks for it, so no loader keeps a second list of files:
 *
 *   - ASKED: while the screen is up, the door a picture leaves the page by
 *     -- an <img>'s `src` -- notes the address before passing it on
 *     unchanged (Pixi's own loader, with preferCreateImageBitmap off, is an
 *     <img>: pixiRenderer.js).  It is put back exactly as it was the moment
 *     the screen lifts (`stopLoadWatch`).  A file the page FETCHES (a sheet's
 *     JSON, a sound) is not wrapped (the action door, tools/guards/
 *     action-door.test.mjs, keeps `fetch` the page's own): it counts when it
 *     arrives, on both sides at once, so it is never "left", only "come".
 *   - ARRIVED: the browser's own account of each finished request (a
 *     PerformanceObserver of 'resource' entries): its bytes, and whether it
 *     came from the phone's cache (`transferSize` under its body: the
 *     year-long keep of card KEEP, or a 304) -- a kept file is done at once.
 *   - THE SIZES before a file arrives: the build's table (the build writes
 *     it beside the files' versions: tools/assets/keepVersions.mjs), one
 *     JSON file in /assets/ (kept a year), fetched when the screen comes up
 *     and dropped when it lifts.  With no table (`npm run dev`) a file is
 *     guessed at the screen's mean size until it arrives.
 *
 * Nothing here runs on a clock: the bar moves when an entry arrives or a
 * step ends (TRAPS §343).  Requests made inside the page's own workers (the
 * colour-number sheets, png8Worker.js; the bakes) are not seen by the page
 * and are not in the count: docs/specs/load-bar.md.
 *
 * `?loadbar=0` (the switch table): never started; the clip with its baked
 * bar, as before.
 */
import { makeLoadBar, addressOf } from '../game/loadBar.js';
import { sw } from '../game/switches.js';
import SIZES_URL from '../game/loadSizes.js';
import { whenMarked, noteFileIn, noteFrame } from '../game/loadTimes.js';   /* v2.3.6765: + each file's arrival and the frames behind the screen, for the readout */
import { onDrawn } from '../game/framePacer.js';   /* v2.3.6765: the game loop's own drawn frames (no loop of our own) */

export const LOADBAR_ON = typeof location === 'undefined' || !sw('loadbar');
export const loadBarOn = () => LOADBAR_ON;

/* v2.3.7172: the creator’s warm-up and the loading screen agree on a
   still for reduced motion. The legacy clip carries its own progress bar. */
export const stillIntro = () => LOADBAR_ON && typeof matchMedia === 'function'
  && matchMedia('(prefers-reduced-motion: reduce)').matches;

let _bar = null;
let _undo = [];
let _seen = null;      /* addresses that had arrived before the screen began: a later ask of one is kept */

function origin() { try { return location.origin; } catch (e) { return ''; } }
/* a relative address is the page's folder's: its origin and its path (no
   switch is read off the address here: the reader is game/switches.js) */
function base() { try { return location.origin + location.pathname; } catch (e) { return ''; } }
function addr(u) {
  if (u == null) return null;
  let s = typeof u === 'string' ? u : (u && typeof u.url === 'string' ? u.url : String(u));
  if (s && s[0] !== '/' && !/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    try { s = new URL(s, base()).href; } catch (e) { return null; }
  }
  return addressOf(s, origin());
}

function ask(u) {
  const b = _bar;
  if (!b) return;
  const a = addr(u);
  if (!a) return;
  b.ask(a);
  /* asked again after it had already come this visit (the welcome screen's
     own warm, prewarmBaseSheets): the browser answers from memory and says
     nothing, so it is counted as kept now */
  if (_seen && _seen.has(a)) b.arrive(a, 0, true);
}

function onEntries(list) {
  const b = _bar;
  for (const e of list) {
    const it = e.initiatorType;
    if (it === 'video' || it === 'audio' || it === 'navigation') continue;
    const a = addr(e.name);
    if (!a) continue;
    noteFileIn(a, e.responseEnd);   /* v2.3.6765: when it came in (the browser's own clock, since the page began) */
    if (!b) { if (_seen && _seen.size < SEEN_CAP) _seen.add(a); continue; }
    const body = Number(e.encodedBodySize) || 0;
    const tx = e.transferSize;
    /* from the cache: nothing came over the wire, or only the headers of
       a 304 (a fresh download is its body and its headers) */
    const kept = typeof tx === 'number' && body > 0 && (tx === 0 || tx < body);
    b.arrive(a, body, kept);
  }
}

/* the observer is made when this module is first read (the app's start), so
   the files of the screens before the loading screen are known as seen */
let _obs = null;
const SEEN_CAP = 4000;   /* the game ships ~3,600 files: a cap, never a leak */
try {
  if (LOADBAR_ON && typeof PerformanceObserver === 'function') {
    _seen = new Set();
    _obs = new PerformanceObserver((l) => onEntries(l.getEntriesByType('resource')));
    _obs.observe({ type: 'resource', buffered: true });
  }
} catch (e) { _obs = null; }
/* a road in with no loading screen (BroTown.jsx: a resume, ?debug=1): the
   world is in (onboardingPace.js markWorldIn) and nothing is watched after */
try { whenMarked('world').then(() => { if (!_bar) stopLoadWatch(); }); } catch (e) { /* no marks */ }
/* v2.3.6765: the frames drawn while the loading screen is up, counted by the
   load timer (game/loadTimes.js noteFrame), let go once the world is in */
try { onDrawn(noteFrame); whenMarked('world').then(() => onDrawn(null)); } catch (e) { /* not counted */ }

function wrapImg() {
  if (typeof HTMLImageElement === 'undefined') return;
  const proto = HTMLImageElement.prototype;
  const d = Object.getOwnPropertyDescriptor(proto, 'src');
  if (!d || typeof d.set !== 'function' || !d.configurable) return;
  Object.defineProperty(proto, 'src', {
    configurable: true, enumerable: d.enumerable, get: d.get,
    set(v) { try { ask(v); } catch (e) { /* the count's own trouble */ } return d.set.call(this, v); },
  });
  _undo.push(() => { try { Object.defineProperty(proto, 'src', d); } catch (e) { /* as it was */ } });
}

function loadSizes(bar) {
  if (!SIZES_URL) return;
  let gone = false;
  _undo.push(() => { gone = true; });
  /* asked before the <img> door opens: the table is the count's, not one
     of the screen's files */
  let asked;
  try { asked = fetch(SIZES_URL); } catch (e) { return; }
  Promise.resolve(asked)
    .then((r) => (r && r.ok ? r.json() : null))
    .then((t) => {
      if (gone || !t || typeof t !== 'object') return;
      const m = new Map(Object.entries(t));
      bar.sizes((a) => m.get(a) || null);
    })
    .catch(() => { /* no table: the guesses stand */ });
}

/** The loading screen came up (IntroVideo.jsx): the bar begins.  Returns it
 *  (null with the switch thrown, or twice). */
export function startLoadWatch() {
  if (!LOADBAR_ON || _bar) return null;
  const bar = makeLoadBar();
  loadSizes(bar);
  _bar = bar;
  wrapImg();
  /* what had already arrived before the screen counts once it is asked */
  return bar;
}

/** The bar of the screen that is up, or null. */
export function loadBar() { return _bar; }

/** A step of the bar ended (pixiRenderer.js _preStep; IntroVideo.jsx the
 *  world and the server).  `loads` and `world` are the gates the downloads
 *  are for: a file still waited for then is not the screen's (a request the
 *  browser never reports), so it stops being "left to download". */
export function loadBarStep(name) {
  const b = _bar;
  if (!b) return;
  if (name === 'loads' || name === 'world') b.settle();
  b.step(name);
}

/** The screen lifts: 100%, the doors put back, the table and the counts let
 *  go (nothing of it is held in play). */
export function stopLoadWatch() {
  const b = _bar;
  if (b) b.lift();
  for (const u of _undo.splice(0)) { try { u(); } catch (e) { /* as it was */ } }
  _bar = null;
  _seen = null;
  if (_obs) { try { _obs.disconnect(); } catch (e) { /* gone */ } _obs = null; }
}
