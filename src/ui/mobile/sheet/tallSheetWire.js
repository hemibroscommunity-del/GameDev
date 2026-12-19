/* ═══ v2.3.7360: THE TALL READING SHEET, THE PAGE'S SIDE (card SHT PR 1) ═══
 *
 * The owner, 2026-12-16: "I'm ok with allowing taller overlay on sideways
 * phone".  The rule is src/game/tallSheet.js (which pages, how tall); this
 * file asks it with what the page knows, and keeps what it needs:
 *
 *   - THE SWITCH.  On by default; `?tallsheet=0` gives back the band's third
 *     exactly (its row in tools/guards/lib/switches.mjs).
 *   - THE STATUS FRAME'S FOOT, kept (docs/specs/layout-reads.md way 5: read in
 *     a ResizeObserver's callback, right after the browser's own layout, and
 *     the kept number read everywhere else).  The sheet's top stays under it
 *     where that still leaves 60% (card HUDC caps the frame sideways; this
 *     reads whatever it measures, nothing typed in).
 *   - THE HEIGHT NOW (tallSheetNow): BottomDashboard draws the band at it and
 *     sheetStamp.js stamps --sheet-h from it, so what hangs over the band
 *     clears the sheet, as it clears the band.
 *   - A HIT FOLDS IT (tallHitTick, from the band's own 200 ms beat: one
 *     compare of the hurt stamp S.lastDamageTaken, the one menus3's rule
 *     reads; no wire, no new timer).  Outside a safe place the page closes
 *     and the band folds to its row, so the controls are back: no fight is
 *     fought blind.
 *   - The html class `bt-tall-sheet` while it is up (tallSheet.css) and the
 *     probe `window.__btTallSheet()` (mp-tallsheet). */
import { sw } from '../../../game/switches.js';
import { tallSheetPx, tallHitStep } from '../../../game/tallSheet.js';
import { onSafeGround } from '../../../game/trapping.js';
import { ZONES } from '../../../data/zones.js';
import { heroSectionBus } from './heroSectionBus.js';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { bandSideways } from '../bandSideways.js';
import { winVh } from '../playViewport.js';

let _on = null;
/** The tall sheet wanted (`?tallsheet=0` the band's third). */
export function tallSheetOn() {
  if (_on === null) { try { _on = !sw('tallsheet'); } catch (e) { _on = true; } }
  return _on;
}

/* ── the status frame's foot, kept ── */
let _foot = 0;
let _hudEl = null;
let _ro = null;
const _subs = new Set();
export function tallSheetChanged() { _subs.forEach((fn) => { try { fn(); } catch (e) { /* its own */ } }); }
/** Hear when the kept foot moves (BottomDashboard draws again). */
export function tallSheetSubscribe(fn) { _subs.add(fn); return () => _subs.delete(fn); }

function watchHud() {
  if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined') return;
  if (_hudEl && _hudEl.isConnected) return;   /* found once, kept while it stands (way 7) */
  const el = document.querySelector('[data-hudframe]');
  if (!el) return;
  try { if (_ro) _ro.disconnect(); } catch (e) { /* gone */ }
  _hudEl = el;
  try {
    _ro = new ResizeObserver(() => {
      let foot = 0;
      try { foot = Math.round(el.getBoundingClientRect().bottom); } catch (e) { foot = 0; }
      if (foot !== _foot) { _foot = foot; tallSheetChanged(); }
    });
    _ro.observe(el);
  } catch (e) { _ro = null; }
}

/** The tall sheet's height for what is open now, CSS px; 0 keeps the band. */
export function tallSheetNow() {
  if (!tallSheetOn()) return 0;
  const side = bandSideways();
  if (!side) return 0;
  const st = dashboardPanelBus.state;
  const stack = (st && st.stack) || [];
  const open = !!st && st.mode === 'expanded';
  if (!open || !stack.length) return 0;
  watchHud();
  const top = stack[stack.length - 1];
  const heroSection = top === 'hero' ? (heroSectionBus.peek()?.section || heroSectionBus.shown) : null;
  return tallSheetPx({ on: true, side, open, top, root: stack[0], heroSection, vh: winVh(), hudBottom: _foot });
}

/* ── a hit taken while it is up ── */
let _seen = 0;
function safeHere(S) {
  try {
    if (S.currentZone === 'wheel') return !!(S.player && onSafeGround(S.player.x, S.player.y));
    const z = ZONES[S.currentZone];
    return !!(z && z.safe);
  } catch (e) { return true; }
}
/** The band's beat: one compare; a new hit outside a safe place with the tall
 *  sheet up closes the page (bandSideways folds the band as a page shuts). */
export function tallHitTick(S) {
  if (!S) return;
  const t = Number(S.lastDamageTaken) || 0;
  if (!(t > _seen)) return;   /* the common beat: one compare */
  const tall = tallSheetNow() > 0;
  const r = tallHitStep(_seen, t, tall, tall ? safeHere(S) : true);
  _seen = r.seen;
  if (r.fold) { try { dashboardPanelBus.toBar(); } catch (e) { /* no dashboard */ } }
}

/* ── the class and the probe ── */
let _shown = 0;
/** BottomDashboard's effect: the height drawn now (0 the band). */
export function tallSheetShown(px) {
  _shown = px > 0 ? px : 0;
  try { document.documentElement.classList.toggle('bt-tall-sheet', _shown > 0); } catch (e) { /* no page */ }
}
if (typeof window !== 'undefined') {
  window.__btTallSheet = () => ({ on: tallSheetOn(), side: bandSideways(), px: _shown, foot: _foot, vh: winVh(), seen: _seen });
}
