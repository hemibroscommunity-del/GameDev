/* ═══ v2.3.6949: THE OWNER'S ARROW ON THE FOLD BUTTON; `?foldarrow=0` THE WORDS (card OG part 29) ═══
   The owner, about 11:00 UTC 2026-12-02: "Use arrow in place of "open" button
   on dashboard. Flip it to face down for "close" in place of that button".
   So the band's fold chip (dash/BandGrip.jsx BandClose) shows the owner's
   steel arrow, pointing UP while the band is folded (open it) and the SAME
   picture turned top to bottom while it is open (close it).  ONE file
   (public/ui/dashboard/fold-arrow.png, cut by tools/art/cut-foldarrow.mjs),
   warmed on the loading screen (src/rendering/controlsPreload.js).
   On by default (CLAUDE.md §7); `?foldarrow=0` (its row in
   tools/guards/lib/switches.mjs) brings the OPEN / CLOSE words back.
   Held by tools/guards/band-grip.test.mjs. */
import { sw } from '../../../game/switches.js';     /* relative: node's suites import it */

/** The picture, one file: up = OPEN; CSS turns it down for CLOSE. */
export const FOLD_ARROW_URL = '/ui/dashboard/fold-arrow.png';

/** The arrow drawn on the fold chip (off with `?foldarrow=0`). */
export function foldArrowOn() {
  try { return !sw('foldarrow'); } catch (e) { return true; }   /* no switches: the owner's arrow */
}

/** How the arrow is turned: up while the band is folded (OPEN), down while it
    is open (CLOSE) -- the one picture flipped top to bottom, never a second. */
export function foldArrowTurn(min) {
  return min ? 'none' : 'scaleY(-1)';
}
