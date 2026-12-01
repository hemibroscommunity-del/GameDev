/* ═══ v2.3.6929: GREEN FOR WORN -- A SLOT THAT HOLDS AN ITEM IS MARKED GREEN (card OG part 8) ═══
 *
 * The owner, 2026-12-01, on an iPhone, of the one Bro tab's Equipped panel:
 * "I think a green border around each equipped item or a green background for
 * equipped items would be a better way of seeing at a glance what the menus
 * mean. Probably green outline but I'd need to see both".
 *
 * Two looks, one switch: `?wornlook=line` (the default: a green outline round
 * the slot) and `?wornlook=fill` (a green ground behind the item).  An empty
 * slot stays plain (its faded placeholder, no green).  The held weapon keeps
 * its gold ring and glow inside the green, so it still stands out; a piece's
 * grade (the rare blue, the elite orange: GearTab's rarityEdge) is kept: in
 * the line look as a thin ring just inside the green, in the fill look as the
 * border it always was.
 *
 * The green is the game's own "positive" colour (src/styles/game.css
 * --ui-positive; LANTERN-SLATE-SPEC's Positive), never a new one:
 * tools/guards/worn-look.test.mjs holds WORN_GREEN to the style sheet.
 *
 * Read once a page through the page's one reader of its switches.  No
 * imports but that reader: node tests it. */
import { swValue } from './switches.js';

export const WORN_GREEN = '#55B98A';            /* game.css --ui-positive */
export const WORN_FILL = 'rgba(85, 185, 138, 0.42)';   /* the same green, behind the picture */
export const WORN_LOOKS = Object.freeze(['line', 'fill']);

/** the look a word asks for: 'fill' only when written so; anything else is the default 'line' */
export function wornLookOf(v) {
  return String(v == null ? '' : v).trim().toLowerCase() === 'fill' ? 'fill' : 'line';
}

let _look = null;
/** 'line' (the default) or 'fill' */
export function wornLook() {
  if (_look === null) {
    let v = null;
    try { v = swValue('wornlook'); } catch (e) { v = null; }
    _look = wornLookOf(v);
  }
  return _look;
}
/** tests only: forget the read */
export function _resetWornLook() { _look = null; }

/**
 * The marks of one equipment slot, as style parts the cell spreads.
 *   worn   it holds an item (false: plain, no green)
 *   held   the weapon in your hand (its gold kept inside the green)
 *   grade  the piece's grade edge colour, or null for a plain one
 *   look   'line' | 'fill' (default: the page's)
 * Returns { border, background, insets } -- `border` the colour of the slot's
 * own border (null: leave it), `background` null to leave it, `insets` the
 * inner rings (box-shadow parts) the cell adds AFTER its own hand ring.
 */
export function wornMarks({ worn, held, grade, look } = {}) {
  if (!worn) return { border: null, background: null, insets: [] };
  const lk = look || wornLook();
  if (lk === 'fill') {
    /* the ground green, the border as before (the grade's, or the hand's gold) */
    return { border: null, background: WORN_FILL, insets: [] };
  }
  /* the line: the slot's border is green; the grade's colour a ring just
     inside it (inside the hand's gold ring, which the cell draws first, for
     the weapon in your hand) */
  const insets = [];
  if (grade) insets.push(held ? `inset 0 0 0 4px ${grade}` : `inset 0 0 0 2px ${grade}`);
  return { border: WORN_GREEN, background: null, insets };
}
