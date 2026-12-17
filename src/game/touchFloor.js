/* ═══ v2.3.7380: THE TOUCH FLOOR (card TCH, card UIF's lane 5) ═══
 *
 * The owner, 2026-12-16, of the menu review (docs/design/ui-review-2026-12-15):
 * "I want you to begin building this out".  The review measured targets a
 * thumb cannot hit reliably: 22 px ink cells in the creator, a 22 px Default,
 * 28 px shoe patterns, a die whose box lay inside the name field's, and (PR
 * 7381) 18 px Info / Skills tabs, 24 px Kick and Leave, a 30 px Close.  Gemini's
 * second opinion made it one shared fix: "min 36-40 px tabs/close buttons".
 *
 * This file is the floor: how big each named target must be on each kind of
 * screen, which kind of screen a page is, and the two checks the phone test
 * (tools/qa/mp/mp-cctouch.mjs) and the suite (tools/guards/touch-floor.test.mjs)
 * share.  The CSS draws the sizes (game.css, "v2.3.7380"); a number here that
 * the CSS does not meet turns the phone test red, by the measured box, never
 * by the stylesheet's text.
 *
 * No imports: node tests it as it is.
 */

/* The steps of the floor.  32 is a sideways phone's, where a row taller than
   that costs the picker a row of options it has not got; 36 an upright
   phone's; 40 a target a player aims at often; 44 a tablet's, and anything
   whose mistake costs something (Apple's own minimum). */
export const FLOOR = Object.freeze({ sideways: 32, phone: 36, often: 40, costly: 44 });

/* Which kind of screen: a computer (a mouse) has no floor here -- the review
   rated its rows "Polish", and a mouse's point is not a thumb.  A tablet is a
   touch screen whose short side is 600 or more, either way round; a phone
   held sideways is wider than tall. */
export function touchView({ w, h, coarse }) {
  if (!coarse) return 'computer';
  if (Math.min(w, h) >= 600) return 'tablet';
  return w > h ? 'sideways' : 'phone';
}

/* The named targets.  `axis` says which side the floor holds: 'both' for a
   cell (its width and its height), 'h' for a row whose width is already
   generous (Default, Back).  The shoe patterns were 'h' (five across the
   card, the review's "five equal cells across the well, 40 px high"), and
   so 28 x 40 at 390 passed, no wider than the 28 x 28 they had been and
   under the floor where two cells meet (the audit of PR #2677): they are
   cells, three a row upright, as many 32 px columns as fit sideways. */
export const TARGETS = Object.freeze({
  /* PR 7380: the creator */
  'creator.inkCell': Object.freeze({ phone: FLOOR.phone, sideways: FLOOR.sideways, tablet: FLOOR.costly, axis: 'both' }),
  'creator.default': Object.freeze({ phone: FLOOR.phone, sideways: FLOOR.sideways, tablet: FLOOR.often, axis: 'h' }),
  'creator.pattern': Object.freeze({ phone: FLOOR.often, sideways: FLOOR.sideways, tablet: FLOOR.costly, axis: 'both' }),
  'creator.nameDie': Object.freeze({ phone: FLOOR.costly, sideways: FLOOR.costly, tablet: FLOOR.costly, axis: 'both' }),
  'creator.back': Object.freeze({ phone: FLOOR.costly, sideways: FLOOR.phone, tablet: FLOOR.costly, axis: 'h' }),
  'paint.flip': Object.freeze({ phone: FLOOR.costly, sideways: FLOOR.costly, tablet: FLOOR.costly, axis: 'both' }),
});

/* The floor a target has on a kind of screen, or null for none (a computer,
   or a name nobody wrote down -- the suite fails a target the phone test
   names that is not here). */
export function floorFor(target, view) {
  const t = TARGETS[target];
  if (!t || view === 'computer') return null;
  const n = t[view];
  return typeof n === 'number' ? n : null;
}

/* What a measured box is short of its floor: null when it meets it (or has
   none), else { need, w, h, axis }.  Half a pixel of slack: a box laid out
   at 35.996 by the browser's rounding is a 36 px box. */
export function shortOf(target, view, box) {
  const need = floorFor(target, view);
  if (need == null || !box) return null;
  const axis = TARGETS[target].axis;
  const tooNarrow = axis === 'both' && box.w < need - 0.5;
  const tooShort = box.h < need - 0.5;
  return (tooNarrow || tooShort) ? { need, w: box.w, h: box.h, axis } : null;
}

/* The area two boxes share ({ x, y, w, h }); 0 when they only touch.  The die
   and the name field, the Flip button and a body zone: two targets whose
   boxes overlap give a thumb on the seam to whichever is on top. */
export function overlapArea(a, b) {
  if (!a || !b) return 0;
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return (w > 0 && h > 0) ? w * h : 0;
}
