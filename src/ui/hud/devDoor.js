/* ═══ v2.3.6930: THE TEST PANEL'S DOOR, WITHOUT THE TOP BAR (card OG, part 9) ═══
 *
 * v2.3.2240 opened the owner's Test panel (src/ui/panels/DevPanel.jsx) on a
 * 1.2 s press of the top bar's title: "nobody press-and-holds a title by
 * accident".  With no top bar (game/topBar.js) the same 1.2 s hold is on YOUR
 * HUD (HudFrame.jsx: a tap still opens Bro), and NoTopBar.jsx draws the panel.
 * Every door wears `data-dev-door` (the bar's title too, under ?topbar=1): the
 * phone tests and the harness's warpToZone find it by that.
 * It is not a secret door: without the admin key the panel can do nothing.
 */
const HOLD_MS = 1200;
const listeners = new Set();
/** NoTopBar.jsx listens: the panel opens. */
export function onDevDoor(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function openNow() { listeners.forEach((fn) => { try { fn(); } catch (e) { /* one listener's fault */ } }); }

/* ═══ v2.3.6959: THE HOLD FOR A REAL FINGER (card OG part 38) ═══
 * The owner, 19:27 UTC 2026-12-02, on an iPhone: "I lost the ability to bring
 * the admin mode when top bar left."  The phone test's hold was a pointer
 * event fired straight at the HUD, so it never met what a finger meets on iOS
 * Safari: (1) a finger is never still: a few px of drift, or a few px past the
 * HUD's edge, raised pointerleave and the hold ended; (2) iOS may claim a long
 * press for its own gestures (a pan, the callout, the text loupe) and send
 * pointercancel while the finger is still down, and the hold ended there too.
 * Now a finger's hold ends only when it LIFTS (pointerup, touchend) or MOVES
 * more than DRIFT_PX from where it went down (pointermove, touchmove: iOS
 * still sends the touch's own events after it cancels the pointer); a mouse's
 * as before (up, leave, cancel).  touchcancel ends it (iOS's own gesture won:
 * Notification Center pulled from the corner the HUD sits in).  The HUD itself
 * claims the touch (hudArt.css: touch-action none, no callout, no selection),
 * and the phone test now holds with a real, hit-tested touch (mp-hudframe).
 * No iPhone tested this: the box has none. */
export const DRIFT_PX = 14;
const away = (x0, y0, x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - x0, y - y0) > DRIFT_PX;

/** The hold's handlers for an element, and `held()`: true once after a hold
 *  opened the panel (the click that follows the release is not a tap). */
export function devHold() {
  let t = null, fired = false, finger = false, x0 = 0, y0 = 0, pid = null;
  const end = () => { if (t) { clearTimeout(t); t = null; } };
  return {
    onPointerDown: (e) => {
      end(); fired = false;
      finger = !!e && e.pointerType !== 'mouse';
      x0 = e && Number.isFinite(e.clientX) ? e.clientX : 0; y0 = e && Number.isFinite(e.clientY) ? e.clientY : 0;
      pid = e ? e.pointerId : null;
      t = setTimeout(() => { t = null; fired = true; openNow(); }, HOLD_MS);
    },
    onPointerMove: (e) => { if (t && e && (pid == null || e.pointerId === pid) && away(x0, y0, e.clientX, e.clientY)) end(); },
    onPointerUp: end,
    onPointerLeave: () => { if (!finger) end(); },   /* a mouse that leaves lets go; a finger a few px past the edge has not */
    onPointerCancel: () => { if (!finger) end(); },   /* iOS's claim on a held finger: the touch's own end says when it lifts */
    onTouchMove: (e) => { const p = e && e.touches && e.touches[0]; if (t && p && away(x0, y0, p.clientX, p.clientY)) end(); },
    onTouchEnd: (e) => { if (!e || !e.touches || e.touches.length === 0) end(); },
    onTouchCancel: end,
    /* iOS Safari raises its callout on a long press: it would cover the panel */
    onContextMenu: (e) => e.preventDefault(),
    held: () => { const f = fired; fired = false; return f; },
    stop: end,
  };
}
