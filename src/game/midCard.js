/* ═══ v2.3.7113: THE BRO TAB'S MIDDLE CARD AS THE OWNER'S MOCKUP (card OG; `?midcard=0` as before) ═══
 *
 * The owner, 2026-12-08, with a picture of the band: "Change layout of middle
 * lane to match this mockup".  Upright, on Info (dash/OneBroCard.jsx):
 *   - ELO, ATK and DEF a COLUMN at the card's left, each its number large:
 *     "ELO" in small capitals then the number; the blade and its number; the
 *     shield and its number (dash/StatBadges.jsx StatColumn) -- no longer
 *     badges on the bro's corners;
 *   - the bro at the right of them, as tall as the room above the line;
 *   - no "<name> Lv N" line (the HUD and the name plate carry the name);
 *   - a thin line, then the three weapons in one row, each its picture and
 *     its level ("24"), no box, no XP bar (a tap still opens the weapon's
 *     page: its XP is there); the red dot while it has points to spend.
 * Sideways (the short band) and the Skills tab are unchanged.  A tap on ATK
 * or DEF lights what feeds it as before (src/game/statTap.js).
 *
 * This file is the switch and the geometry, pure numbers from the card's
 * box (cw, bodyH: handed in, never measured).  Suite: server/test/mid-card. */
import { readerFor, sw } from './switches.js';

/** Wanted: not turned off by `?midcard=0` (on by default). */
export function midCardWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('midcard') : sw('midcard')); }

export const MID_CARD = Object.freeze({
  GAP: 3,          /* between the column and the bro, and round the line */
  LINE: 1,         /* the thin line over the weapons */
  ROW_H: 30,       /* the weapons' row: a 20 px picture and its level */
  FIG_MIN: 36,     /* the bro never thinner than this: a narrower card shrinks the numbers first */
  TOP_MIN: 24,     /* nor shorter */
  FONT_MIN: 11,    /* the owner's floor for anything in the card */
  FONT_MAX: 14,
  /* how wide the column is at each size of its number: its widest row, "ELO" (11 px) and "12.4K"
     (sheetNum is whole to 9,999, then "12.4K") bold at that size with the 3 px gap, measured once in
     Chromium (2026-12-08), never on the page (no layout read): in the game's Source Sans 3 at 14 px
     18.9 + 3 + 35.0 = 56.9; in the fallback font a phone draws before Google's font arrives
     22.6 + 3 + 37.4 = 63.0.  The column is the wider of the two, plus the row's ring and padding
     (StatBadges.jsx ColRow: 2 + 2 px), plus a pixel. */
  COL_AT: Object.freeze({ 11: 60, 12: 63, 13: 66, 14: 68 }),
});

/** The numbers' size: the largest whose column leaves the bro at least FIG_MIN. */
export function midCardFont(cw) {
  const w = Math.max(0, Math.floor(Number(cw) || 0));
  for (let f = MID_CARD.FONT_MAX; f > MID_CARD.FONT_MIN; f--) {
    if (w - MID_CARD.COL_AT[f] - MID_CARD.GAP >= MID_CARD.FIG_MIN) return f;
  }
  return MID_CARD.FONT_MIN;
}

/**
 * The card's upright Info body, from its inner box.
 *   cw     the card's inner width     bodyH  the room under the folder tabs
 *   stats  false: no ELO row (no sheet yet, the cap off): the bro takes the whole width
 * Returns { font, col, fig, top, row, line, gap }: the column's width, the bro's box (fig x top),
 * the weapons' row height.  Every number whole and never negative.
 */
export function midCardBox(cw, bodyH, stats = true) {
  const w = Math.max(0, Math.floor(Number(cw) || 0));
  const h = Math.max(0, Math.floor(Number(bodyH) || 0));
  const { GAP, LINE, ROW_H, FIG_MIN, TOP_MIN } = MID_CARD;
  const font = midCardFont(w);
  const col = stats ? Math.min(MID_CARD.COL_AT[font], Math.max(0, w - FIG_MIN - GAP)) : 0;
  const fig = Math.max(0, stats ? w - col - GAP : w);
  const top = Math.max(Math.min(TOP_MIN, h), h - ROW_H - LINE - 2 * GAP);
  return { font, col, fig: Math.max(Math.min(FIG_MIN, w), fig), top, row: ROW_H, line: LINE, gap: GAP };
}
