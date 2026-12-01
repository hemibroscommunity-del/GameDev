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

/** The hold's handlers for an element, and `held()`: true once after a hold
 *  opened the panel (the click that follows the release is not a tap). */
export function devHold() {
  let t = null, fired = false;
  const end = () => { if (t) { clearTimeout(t); t = null; } };
  return {
    onPointerDown: () => { end(); fired = false; t = setTimeout(() => { t = null; fired = true; openNow(); }, HOLD_MS); },
    onPointerUp: end,
    onPointerLeave: end,
    onPointerCancel: end,
    /* iOS Safari raises its callout on a long press: it would cover the panel */
    onContextMenu: (e) => e.preventDefault(),
    held: () => { const f = fired; fired = false; return f; },
    stop: end,
  };
}
