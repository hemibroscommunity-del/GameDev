/* ═══ v2.3.6929: GREEN FOR WORN -- A SLOT THAT HOLDS AN ITEM IS MARKED GREEN (card OG part 8) ═══
 *
 * The owner, 2026-12-01, on an iPhone, of the one Bro tab's Equipped panel:
 * "I think a green border around each equipped item or a green background for
 * equipped items would be a better way of seeing at a glance what the menus
 * mean. Probably green outline but I'd need to see both".
 *
 * v2.3.6935 (card OG part 15): the owner, 2026-12-01, asked which green
 * stays: "I like green background better."  So ONE look: a green ground
 * behind the item (the outline and its switch, `?wornlook`, are gone).  An
 * empty slot stays plain (its faded placeholder, no green).  The held weapon
 * keeps its gold ring and glow, and a piece's grade (the rare blue, the elite
 * orange: GearTab's rarityEdge) its border, as they always were.
 *
 * The green is the game's own "positive" colour (src/styles/game.css
 * --ui-positive; LANTERN-SLATE-SPEC's Positive), never a new one:
 * tools/guards/worn-look.test.mjs holds WORN_GREEN to the style sheet.
 *
 * No imports: node tests it. */

export const WORN_GREEN = '#55B98A';            /* game.css --ui-positive */
export const WORN_FILL = 'rgba(85, 185, 138, 0.42)';   /* the same green, behind the picture */
/**
 * The marks of one equipment slot, as style parts the cell spreads.
 *   worn   it holds an item (false: plain, no green)
 * Returns { border, background, insets } -- `border` null (the slot keeps its
 * own: the grade's, or the hand's gold), `background` the green ground or null
 * to leave it, `insets` no inner rings (kept in the shape, so a cell spreads it
 * as before).
 */
export function wornMarks({ worn } = {}) {
  if (!worn) return { border: null, background: null, insets: [] };
  return { border: null, background: WORN_FILL, insets: [] };
}
