/* ═══ v2.3.7320: THE STATUS FRAME CAPPED, AND ITS BOX KEPT FOR WHAT SITS UNDER IT (card HUDC, PR 1) ═══
 *
 * The owner, 2026-12-16, asked for the menu review (docs/design/
 * ui-review-2026-12-15/) to be built out.  Its row 75 measured the corner HUD
 * (the round portrait and the three gauges, game/topBar.js ringGroup) at
 * 384 x 132 on a sideways phone (844 x 390: a third of the screen's height)
 * and 418 x 144 on a tablet, and asked for about 240 x 84 and 300 x 104.
 * Gemini's critique (point 3) ranks it first: the frame is on screen all the
 * time, and five of the review's collisions (179, 180, 182, 185, 35) are cards
 * that open under or beside it.  So the group's scale is capped there; every
 * inner size (the portrait, the gauges, their icons and numbers) is the same
 * group's at that scale, so they shrink together.  "999/999" and
 * "1234/1234" still fit their gauges at full size (16 px on 129 px sideways).
 *
 * Unchanged: an upright phone (the joined HUD of v2.3.7244: the review's
 * upright rows are "Verify"), a computer (its 209 x 72), and the older looks
 * under their own switches (`?hudring=0` and the rest).  `?hudcap=0` (this
 * visit): today's size everywhere.
 *
 * THE FRAME'S BOX, KEPT: HudFrame.jsx tells this module the group's drawn size
 * whenever it draws a new one (its own numbers: nothing is measured, the
 * layout-reads law), and writes the same as `--bt-hudframe-h` on the page's
 * root, from which hudArt.css makes `--bt-hudframe-bottom` (the frame's top,
 * the notch's edge included, plus its height).  A card under the frame places
 * itself from that one value, or asks hudFrameBox() / onHudFrameBox(): it never
 * guesses 132.
 *
 * No imports: node tests it (server/test/hud-cap.test.mjs).
 */

/* the review's sizes (CSS px), a little slack on the width so the group's own
   half-pixel rounding lands inside: 242 x 83.5 sideways, 300 x 103.7 on a tablet */
export const HUD_CAP = Object.freeze({
  SIDE: Object.freeze({ w: 244, h: 84 }),
  TABLET: Object.freeze({ w: 304, h: 104 }),
  /* the ring group at scale 1: topBar.js ringGroup's height (72) and its width over
     barsGroup's short run (208.6 px a unit of scale, read off the function at 1.16) */
  RING: Object.freeze({ w: 209, h: 72 }),
  /* the minimize button's side: a finger's 44 (wheelMiniSize.js HUD_TOGGLE_PX) */
  TOGGLE: 44,
});

/** THE CAP: the most the corner group's scale may be on this device.
 *  `on` the switch (false: `?hudcap=0`), `fine` a mouse (deviceProfile.js
 *  fineInput), `phone` a phone's screen (deviceProfile.js phoneScreen), `short`
 *  a short window (the HUD's own max-height 480: sideways).
 *  { k, kind }: k Infinity where nothing is capped; kind 'side', 'tablet' or ''. */
export function hudCapK({ on = true, fine = false, phone = true, short = false } = {}) {
  if (!on || fine) return { k: Infinity, kind: '' };
  const C = phone ? (short ? HUD_CAP.SIDE : null) : HUD_CAP.TABLET;
  if (!C) return { k: Infinity, kind: '' };   /* an upright phone: the joined HUD, left alone */
  const k = Math.floor(Math.min(C.h / HUD_CAP.RING.h, C.w / HUD_CAP.RING.w) * 100 + 1e-9) / 100;
  return { k, kind: phone ? 'side' : 'tablet' };
}

/** The group's scale under the cap: the smaller of today's and the cap's. */
export function cappedK(k, cap) {
  const c = cap && cap.k > 0 ? cap.k : Infinity;
  return k > 0 ? Math.min(k, c) : k;
}

/** The minimize button's side (review row 75: it stays reachable).  Today's rule
 *  is half the group's height, 44 at most; under the cap the group is 84 tall,
 *  so half would be 41: the button keeps a finger's 44 there. */
export function hudToggleSide(h, capped) {
  if (capped) return HUD_CAP.TOGGLE;
  return Math.min(HUD_CAP.TOGGLE, Math.floor((h > 0 ? h : 72) / 2));
}

/* ═══ THE KEPT BOX: what HudFrame.jsx last drew (CSS px), and who wants to know ═══ */
const _box = { on: false, w: 0, h: 0, minimized: false, kind: '' };
const _subs = new Set();

/** HudFrame.jsx: the group's drawn size (or the minimized button's), told on a change. */
export function hudFrameBoxSet({ w = 0, h = 0, minimized = false, kind = '' } = {}) {
  const nw = Math.round((Number(w) || 0) * 100) / 100, nh = Math.round((Number(h) || 0) * 100) / 100;
  if (_box.on && _box.w === nw && _box.h === nh && _box.minimized === !!minimized && _box.kind === kind) return false;
  _box.on = true; _box.w = nw; _box.h = nh; _box.minimized = !!minimized; _box.kind = kind || '';
  _tell();
  return true;
}

/** The frame is gone (HudFrame unmounted): nothing to keep clear of. */
export function hudFrameBoxClear() {
  if (!_box.on) return false;
  _box.on = false; _box.w = 0; _box.h = 0; _box.minimized = false; _box.kind = '';
  _tell();
  return true;
}

/** The frame's last box: { on, w, h, minimized, kind } (a copy). */
export function hudFrameBox() { return { ..._box }; }

/** Called with the box at each change; returns the way to stop. */
export function onHudFrameBox(fn) {
  if (typeof fn !== 'function') return () => {};
  _subs.add(fn);
  return () => { _subs.delete(fn); };
}

function _tell() {
  const b = hudFrameBox();
  for (const fn of Array.from(_subs)) { try { fn(b); } catch (e) { /* one listener never stops the rest */ } }
}
