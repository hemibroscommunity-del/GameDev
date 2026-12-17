/* ═══ v2.3.2197: --sheet-h, ONE DEFINITION, UNDER THE WATCHDOG ═══
 *
 * Owner: "Upon first joining the game and first rotating to landscape
 * sometimes the joysticks are indeed missing."
 *
 * --sheet-h is the anchor every floating combat control hangs from: both
 * joystick discs, the charge pie, the ability buttons and the lock-on ring
 * all sit at `bottom: calc(var(--sheet-h) + Npx)`.  Get it wrong by the
 * height of a portrait band (243px) on a landscape viewport (390px) and the
 * discs are pushed clean off the top edge -- present in the DOM, invisible
 * to the player, "missing".
 *
 * WHY THIS FILE EXISTS.  It was stamped inside BottomDashboard, subscribed
 * only to dashboardPanelBus, which made it EDGE-TRIGGERED on an event the
 * browser is merely promising to send.  v2.3.2196 added resize listeners --
 * necessary, not sufficient, and the reason why is already written down in
 * this repo.  BroTown's own canvas watchdog (v2.3.1975) exists because that
 * exact bet lost three times on this exact geometry, and its note says the
 * quiet part out loud: "the failure mode is the browser not making that
 * call ... there is no list of those to complete; the list is everything we
 * have not seen yet."  The owner's screenshot in that note is this same
 * symptom -- "the world squashed into a band at the top, JOYSTICKS FLOATING
 * in the page background below it."
 *
 * The answer there was to stop trusting events and assert the invariant on a
 * timer.  --sheet-h is the one viewport-derived stamp that never came under
 * that heartbeat, and BroTown's resize() already says why it should:
 * "Stamped HERE and not in the dashboard because this function owns the
 * canvas."  So the formula moves here, where resize(), the watchdog and the
 * dashboard can all reach ONE copy of it.  Three callers, one arithmetic --
 * the same rule the watchdog's own comment gives for bandFootprint, and for
 * the same reason: the day two of them read different formulas, they fight.
 *
 * Every input is read LIVE at call time.  There is no cached viewport and no
 * cached mode, so calling this is always safe and always correct; the only
 * question a caller has to answer is "how often", never "with what".
 */
import { dashboardPanelBus } from './dashboardPanelBus.js';
import { dashMinBus } from './dashMinBus.js';
import { playVw, playVh } from './playViewport.js';
import { AFTER_PAINT } from '../afterPaint.js';   /* v2.3.6281: the inset kept (card HB2 PR 2) */
import { expandedSheetHeight, drillSheetHeight, bandFootprint } from './sheet/sheetGeometry.js'; /* v2.3.2255: barHeight is reached through bandFootprint now, so the fold cannot be forgotten */
import { oneBandActive } from '../oneBand.js';   /* v2.3.4072 */
import { tallSheetNow } from './sheet/tallSheetWire.js';   /* v2.3.7360: the tall reading sheet sideways (card SHT) */

/* Why the "has it changed?" test reads the DOM rather than a remembered
   value: a module-local memo would be asserting that this function is the
   only thing that ever writes --sheet-h, and a heartbeat whose whole job is
   to repair a wrong value must not assume it caused the wrong value.  The
   read is off the element's own inline style, not getComputedStyle, so it
   costs no layout flush -- which is what makes it cheap enough to run twice
   a second from the watchdog while still skipping the style invalidation
   when nothing moved. */

/** Write --sheet-h and data-bt-sheet from the CURRENT viewport and sheet
 *  state.  Idempotent: repeated calls with nothing changed do nothing. */
/* ═══ v2.3.6281: THE INSET KEPT TILL THE WINDOW MOVES (card HB2 PR 2; `?afterpaint`) ═══
   Opening a window or folding the band stamps this from inside the tap (dashboardPanelBus's listeners, the band's
   own resize), and the probe's computed style read there laid the page out after the tap had changed it
   (`onPointerUp > open > emit > stampSheetH`, 25 to 61 ms on budget-android at `windows`).  The home-indicator
   inset moves only with the window (a turn, an installed launch's first layout): kept from the first read with the
   probe there, and read again after a resize, a turn or a visual-viewport change the BROWSER sends (a script's,
   the band's own, cannot move it: playViewport.js's rule).  `?afterpaint=0`: read every time, as before. */
let _insetKept = -1;
if (AFTER_PAINT && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  try {
    const forget = (e) => { if (!(e && e.isTrusted === false)) _insetKept = -1; };
    window.addEventListener('resize', forget, true);
    window.addEventListener('orientationchange', forget, true);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', forget);
  } catch (e) { /* read every time instead */ }
}

/* v2.3.6647 (card PAD part 12): the px last stamped, kept (a kept size,
   docs/specs/layout-reads.md way 1): the left stick's reach going south
   ends at the band's top (stickZones.js stickFrom), read at a touch with
   no read of the page */
let _sheetPxKept = 0;
/** The band's height this file last stamped as --sheet-h, CSS px (0 before
 *  the first stamp). */
export function sheetPx() { return _sheetPxKept; }
export function stampSheetH() {
  if (typeof document === 'undefined') return;
  const mode = dashboardPanelBus.state.mode;
  const vw = playVw(), vh = playVh();
  /* v2.3.2157: sideways there is no taller sheet -- the destination opens
     BESIDE the world, so everything docked above the band keys off the
     identity row's own height in every mode.  bandFootprint, not a literal,
     so this and the canvas can never disagree about what the band costs.
     v2.3.1311e: in portrait a drill panel (stack depth > 1) is taller. */
  /* ═══ v2.3.2254: THE HOME INDICATOR BELONGS TO THIS NUMBER TOO ═══
     Owner, on an installed launch: the shield/bash controls sit "behind the
     dashboard right now (portrait)".  Measured on a simulated standalone
     iPhone 13 they do -- the shield button's bottom 22px are under the band
     (mp-btnlayout) -- and the arithmetic says why.

     --dash-h counts the home-indicator inset (v2.3.2178: the band paints
     `height:var(--dash-h)` with the inset as padding, so the inset is INSIDE
     the band's height).  --sheet-h, which is what every floating control
     actually hangs from, did not.  In a browser tab both are the same number
     and nothing shows; added to the home screen env(safe-area-inset-bottom)
     becomes ~34px, the band grows by it, the controls do not move, and the
     whole stack loses one inset of clearance from the bottom up.  The shield
     sits lowest (+12px), so it is the one that goes under.

     v2.3.2178 fixed this same disagreement for the band's OWN rows and could
     not have covered these: they are not in the band, they float above it.
     One term, added in the one place --sheet-h is computed.

     Read off the probe LIVE, like every other input here (the file's rule),
     and NOT off the --sab stamp: resize() calls this BEFORE it stamps --sab,
     so the stamp is one frame stale on the pass that matters.  The probe is
     read and never created here -- DebugOverlay's precedent -- so a call
     before resize() has built it simply sees 0, which is the right answer in
     a browser tab and is repaired by the next watchdog beat regardless.

     AND THE FOLD, which the first cut of this left alone as "a gap, not an
     occlusion".  That was wrong.  --dash-h honours dashMinBus.min and this did
     not, so a MINIMISED band left --sheet-h a whole columns row (205px at
     430pt) taller than the band it describes -- and TouchControls sizes the
     two joystick ZONES as `calc(100% - var(--sheet-h))`, so that overshoot is
     not empty space above the controls, it is a strip of visible world at the
     bottom of the screen that takes no touch input at all.  Ask bandFootprint,
     which is what --dash-h asks, and the two can no longer disagree in any
     portrait state.  Unfolded it returns barHeight and nothing moves. */
  let inset = AFTER_PAINT ? _insetKept : -1;
  if (inset < 0) {
    inset = 0;
    try {
      const probe = document.getElementById('bt-sab-probe');
      if (probe) { inset = parseFloat(getComputedStyle(probe).paddingBottom) || 0; if (AFTER_PAINT) _insetKept = inset; }
    } catch (e) { /* no probe yet: 0 is correct in a tab, and the watchdog re-runs */ }
  }
  const px = (vw > vh && !oneBandActive())   /* v2.3.4072: the one band is upright on every shape */
    /* Landscape already IS the inset -- bandFootprint returns it as the whole
       band height there (v2.3.2168), so adding it again would double it. */
    ? bandFootprint(vw, vh, dashMinBus.min, false, inset).dashH
    : (mode === 'expanded'
      /* v2.3.7360 (card SHT; the owner, 2026-12-16: "I'm ok with allowing taller overlay on sideways phone"): a
         reading page on a phone on its side is the tall sheet, and what hangs over the band clears it the same */
      ? inset + (tallSheetNow() || (dashboardPanelBus.state.stack.length > 1 ? drillSheetHeight(vw, vh) : expandedSheetHeight(vw, vh)))
      : bandFootprint(vw, vh, dashMinBus.min, false, inset).dashH);
  const root = document.documentElement;
  if (root.dataset.btSheet !== mode) root.dataset.btSheet = mode;
  _sheetPxKept = px;
  const want = px + 'px';
  if (root.style.getPropertyValue('--sheet-h') !== want) {
    root.style.setProperty('--sheet-h', want);
  }
}

/** Remove the stamp — for BottomDashboard's unmount, which owns it. */
export function unstampSheetH() {
  if (typeof document === 'undefined') return;
  delete document.documentElement.dataset.btSheet;
  document.documentElement.style.removeProperty('--sheet-h');
}
