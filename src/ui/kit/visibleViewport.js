/* ═══ v2.3.7340: THE VISIBLE PART OF THE PAGE, KEPT (card SHL PR 1) ═══
 *
 * The window shell's keyboard bar (src/game/shellLayout.js, 'keyboard') sits
 * at the top of what the player can still see while the keyboard is up.  On
 * iOS the keyboard does not resize the page: it shrinks the VISUAL viewport,
 * and Safari may pan it (its offsetTop) to show the field.  So the bar needs
 * two numbers: how far the visible part is panned down, and how tall it is.
 *
 * They are read in ONE place, `_vvRead`, and kept (docs/specs/layout-reads.md,
 * "The ways": a new kept measure, a row of the guard's APPROVED): it runs on
 * the visual viewport's own `resize` and `scroll` events, which the BROWSER
 * sends when the keyboard comes or goes or the page pans (never a script, and
 * never inside the game's frame), and once at the top of a frame
 * (framePacer.js `beforeDraw`) when the first listener arrives.  A render
 * reads the kept numbers; nothing here measures a box.
 *
 * Wired only while a listener is subscribed (a shell with a field open), and
 * unwired when the last one goes: nothing runs while no window types. */
import { beforeDraw } from '@/game/framePacer.js';

let _top = 0, _h = 0, _wired = false;
const _subs = new Set();

/* the one read: the visible part's offset and height, from the browser's
   own event (or the top of a frame); tells the listeners only on a change */
function _vvRead() {
  if (typeof window === 'undefined' || !window.visualViewport) return;
  const top = Math.max(0, Math.round(window.visualViewport.offsetTop || 0));
  const h = Math.max(0, Math.round(window.visualViewport.height || 0));
  if (top === _top && h === _h) return;
  _top = top; _h = h;
  for (const fn of Array.from(_subs)) { try { fn(); } catch (e) { /* its own */ } }
}

function _wire(on) {
  if (typeof window === 'undefined' || !window.visualViewport) return;
  const vv = window.visualViewport;
  try {
    if (on && !_wired) {
      vv.addEventListener('resize', _vvRead);
      vv.addEventListener('scroll', _vvRead);
      _wired = true;
      beforeDraw(_vvRead);   /* the first reading, at the top of the next frame */
    } else if (!on && _wired) {
      vv.removeEventListener('resize', _vvRead);
      vv.removeEventListener('scroll', _vvRead);
      _wired = false;
      _top = 0; _h = 0;   /* not kept while nobody listens: the next listener reads afresh */
    }
  } catch (e) { /* no visual viewport events: the bar sits at the top */ }
}

/** The visible part's top in the page (CSS px; 0 unless the browser panned). */
export function visibleTop() { return _top; }
/** The visible part's height (CSS px; 0 before the first reading). */
export function visibleHeight() { return _h; }

/** Be told when the visible part moves or changes size; returns the undo. */
export function subscribeVisible(fn) {
  _subs.add(fn);
  _wire(true);
  return () => {
    _subs.delete(fn);
    if (_subs.size === 0) _wire(false);
  };
}

/* QA (mp-shellcard): the kept numbers, and whether it is listening */
if (typeof window !== 'undefined') window.__btVisible = () => ({ top: _top, h: _h, wired: _wired, subs: _subs.size });
