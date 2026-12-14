/* ═══ v2.3.7116: THE BRO TAB'S MIDDLE CARD AS THE OWNER'S SHOWCASE MOCKUP (card OG part 42; `?broshow=0` as before) ═══
 *
 * The owner, 2026-12-11, with three ChatGPT mockups of the whole game (the
 * middle card, the band, the screen): "I like how this mockup looks"; the
 * mockup's own words, which the owner sent with it: "Enlarge the character by
 * approximately 50%. Remove the redundant character name and combat level.
 * Replace the three boxed weapon-level cards with one compact, illustrated
 * row. Give the character a subtle illuminated backdrop. Move detailed
 * attributes and point allocation into Skills. The character should be the
 * visual centerpiece of the dock."  So (dash/OneBroCard.jsx):
 *   - Info and Skills are ONE gold pill, two halves, the open one lit gold
 *     (the folder tabs' place and height);
 *   - Info is the bro, large, on a soft blue glow with a shadow at his feet;
 *     no ELO, ATK and DEF on it (they moved, below), no name line; under him
 *     the three weapons each its picture and its level, a thin upright line
 *     between them (no heading: below);
 *   - Skills is a LIST, a row a door: Character (your face), Sword, Bow,
 *     Staff (each "Lv N"), and Life skills (the ten picture tiles, a page of
 *     their own: the mockup's list has no room for them, and nothing the game
 *     had is dropped);
 *   - Character's page holds what left Info: ELO, ATK and DEF of the weapon
 *     in your hand (a tap still lights what feeds it), the body's stats, and
 *     Points for the shared lane.  A weapon's page is today's (its XP, its
 *     stats, Points).
 *
 * The bro's size.  The figure is CharacterView's 256 square drawn at `size`
 * (its crop window 52% as wide): standing, his head starts about 17% down the
 * square and his feet end about 4.5% above its bottom (measured on the game,
 * 2026-12-11: a 112 px square showed an 88 px bro).  So the square may rise
 * ABOVE the stage by HEADROOM of itself, under the pill (drawn above it, and
 * the figure takes no touch), and sink under it by FEET (the clear under his
 * feet, over the weapons' row, drawn above it): his head then starts at the
 * stage's top, his feet stand on its bottom, and he is as tall as the stage.
 * On a 390 x 844 phone the bro goes from 88 px to about 106 (x1.2 here;
 * against the first card the mockup was made from, where ELO, ATK and DEF
 * stood beside him at 45 px wide, about x1.5; the mockup's own bro is about
 * 104 px on that phone).
 *
 * v2.3.7116, the same day (the owner, with ChatGPT's next pair of mockups:
 * "I also like this addition; on the left. Putting elo, attack, and def on
 * the left hand side"): Info's ELO, ATK and DEF come back as a COLUMN at the
 * card's left, each its word over its number, large, the bro as tall as
 * before at its right (`stats`: broShowInfo's column).  Character's page
 * keeps the body's stats and the shared Points.
 *
 * v2.3.7116, the same day again (the owner: "Skip adding the "weapon levels"
 * text to just enlargen the 3 primary weapon skill icons"): no heading over
 * the weapons; its 13 px and its gap go to their row (22 -> 37 px), each
 * picture as large as its third of the card allows (35 px on the phone, 18
 * before), its level beside it where that fits, else a small tag on the
 * picture's lower right corner (broShowLevels).  The bro's stage is as tall
 * as before.
 *
 * Pure numbers from the card's box (cw, bodyH: handed in, never measured).
 * Suite: server/test/bro-show.test.mjs. */
import { readerFor, sw } from './switches.js';

/** Wanted: not turned off by `?broshow=0` (on by default). */
export function broShowWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('broshow') : sw('broshow')); }

export const BRO_SHOW = Object.freeze({
  PILL_H: 22,        /* the Info | Skills pill, upright (the folder tabs were 20) */
  PILL_H_SHORT: 16,  /* sideways: the folder tabs' own 16 */
  GAP: 2,
  ROW_H: 37,         /* the three weapons, their pictures large: 22, then the heading's 13 and its gap given to it
                        (v2.3.7116, the owner: "Skip adding the "weapon levels" text to just enlargen the 3 primary
                        weapon skill icons") */
  SINK_MAX: 13,      /* the most the figure's square sinks under the stage (the heading's height, its old cap) */
  /* the weapons' levels: beside the picture, or a tag on its corner (broShowLevels) */
  LEVEL_FONT: 14,
  TAG_FONT: 12,      /* over the owner's floor of 11 */
  DIGIT_PER_PX: 0.62,  /* a bold digit's width per px of its size (tabular figures; the wider of the two fonts) */
  PIC_MIN: 14,
  HEADROOM: 0.16,    /* how far the figure's square may rise over the stage: under the 17% clear above his head */
  FIG_W: 0.52,       /* CharacterView's crop window, as a fraction of its size */
  FEET: 0.04,        /* how far it may sink under the stage: inside the 4.5% clear under his feet */
  FIG_MIN: 24,
  /* the Skills list: its doors, in the mockup's order, then the ten */
  LIST: Object.freeze(['character', 'sword', 'bow', 'staff', 'life']),
  LIST_ROW_MAX: 32,
  LIST_ROW_MIN: 20,
  LIST_LINE: 1,      /* the thin line between two rows */
  /* the column of ELO, ATK and DEF (v2.3.7116, the left mockup): a word over its number */
  FONT_MAX: 16,
  FONT_MIN: 11,      /* the owner's floor */
  LABEL_H: 13,       /* "ELO" at 11 px */
  COL_PAD: 5,        /* a block's ring and padding (2 + 2) and a pixel */
  /* the widest number, "12.4K" (sheetNum: whole to 9,999, then short) bold, per px of its size: measured once in
     Chromium (2026-12-08, midCard.js COL_AT's numbers): 35.0 px at 14 in Source Sans 3, 37.4 in the fallback font
     a phone draws before Google's font arrives; the wider */
  NUM_PER_PX: 37.4 / 14,
  /* the bro's window is 52% of his square, his body 43.8% of it (CharacterView): the window's clear side is about
     8% of its width, the most the column may lie over it */
  CLEAR_SIDE: 0.08,
});

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

/**
 * The upright Info body, from its box.
 *   cw     the card's inner width     bodyH  the room under the pill
 *   stats  (v2.3.7116) true: ELO, ATK and DEF a column at the left (`col` wide, numbers `font` px), the bro at
 *          its right (`figLeft`); false (no sheet yet): no column, the bro centred
 * Returns whole numbers, never negative but the shadow's `bottom`:
 *   stage  the room above the weapons' row (the glow's box)
 *   size   the figure's square (CharacterView size)
 *   figW   its crop window's width (centred in the card)
 *   sink   how far its bottom sits under the stage's (his feet's clear, over the row's top: drawn above it,
 *          clear pixels, no touch)
 *   lift   how far the square rises above the stage (under the pill)
 *   row, gap   the weapons' row, the gap over it
 *   shadow { w, h, bottom, left }   the ellipse at his feet (from the stage's bottom and left)
 *   col, font, figLeft   the column's width and its numbers' size (0 with no column), the bro's box's left
 */
export function broShowInfo(cw, bodyH, stats = false) {
  const w = whole(cw), h = whole(bodyH);
  const { GAP, ROW_H, SINK_MAX, HEADROOM, FIG_W, FEET, FIG_MIN } = BRO_SHOW;
  const stage = Math.max(0, h - ROW_H - GAP);
  /* as tall as the stage once the square's clear top rises over it and its clear bottom sinks under it; no
     wider than the card */
  const byStage = Math.floor(stage / (1 - HEADROOM - FEET));
  const byWidth = Math.floor(w / FIG_W);
  let size = Math.max(Math.min(FIG_MIN, byWidth), Math.min(byStage, byWidth));
  /* v2.3.7116: the column at the left.  Its numbers as large as the stage's height and the card's width allow
     beside the bro at full height (his window's clear side may lie under it); a card too narrow even at the
     floor gives the bro less height instead */
  let col = 0, font = 0;
  if (stats) {
    const { FONT_MAX, FONT_MIN, LABEL_H, COL_PAD, NUM_PER_PX, CLEAR_SIDE } = BRO_SHOW;
    const colOf = (f) => Math.ceil(NUM_PER_PX * f) + COL_PAD;
    const tallest = Math.floor(((stage - 2 * 3) / 3 - LABEL_H - COL_PAD + 1) / 1.05);
    const figNeed = Math.round(size * FIG_W) * (1 - CLEAR_SIDE);
    font = FONT_MIN;
    for (let f = Math.min(FONT_MAX, Math.max(FONT_MIN, tallest)); f > FONT_MIN; f--) {
      if (colOf(f) + GAP + figNeed <= w) { font = f; break; }
    }
    col = colOf(font);
    const room = Math.max(0, w - col - GAP);
    if (Math.round(size * FIG_W) * (1 - CLEAR_SIDE) > room) size = Math.max(Math.min(FIG_MIN, byWidth), Math.floor(room / (1 - CLEAR_SIDE) / FIG_W));
  }
  const figW = Math.min(w, Math.round(size * FIG_W));
  /* the bro's box: centred with no column; beside it, centred in what is left, or at the right edge when he
     needs the column's clear side */
  const left = Math.max(0, w - col - GAP);
  const figLeft = !stats ? Math.max(0, Math.round((w - figW) / 2))
    : figW <= left ? col + GAP + Math.floor((left - figW) / 2) : Math.max(0, w - figW);
  const sink = Math.min(Math.floor(size * FEET), SINK_MAX);
  const lift = Math.max(0, size - stage - sink);
  const shW = Math.min(Math.max(0, w - 6), Math.round(size * 0.62));
  const shH = Math.max(4, Math.round(size * 0.07));
  const shB = 1 - Math.round(shH / 2);   /* the ellipse's middle at his soles, on the stage's bottom (the one number that may be negative) */
  const shL = Math.max(0, Math.min(w - shW, Math.round(figLeft + figW / 2 - shW / 2)));
  return { stage, size, figW, sink, lift, row: ROW_H, gap: GAP, shadow: { w: shW, h: shH, bottom: shB, left: shL }, col, font, figLeft };
}

/**
 * The weapons' row (v2.3.7116, the owner: "just enlargen the 3 primary weapon skill icons"): each third's picture
 * as large as its cell allows; its level beside it when the picture loses little for it, else a tag on the
 * picture's lower right corner (a third of the phone's card is 40 px: a 35 px picture leaves no room beside).
 *   rowW, rowH  the row's box     n  its cells (a 1 px line between two)     digits  the widest level's (2: to 99)
 * Returns { cell, pic, font, tag } (tag true: the level on the picture's corner).
 */
export function broShowLevels(rowW, rowH, n = 3, digits = 2, preferBeside = false) {
  const W = whole(rowW), H = whole(rowH), k = Math.max(1, whole(n)), d = Math.max(1, whole(digits));
  const { LEVEL_FONT, TAG_FONT, DIGIT_PER_PX, PIC_MIN } = BRO_SHOW;
  const cell = Math.max(0, Math.floor((W - (k - 1)) / k));
  const numW = Math.ceil(d * DIGIT_PER_PX * LEVEL_FONT) + 2;
  const fit = (p) => Math.max(0, Math.min(H, cell, Math.max(Math.min(PIC_MIN, H, cell), p)));
  const beside = fit(Math.min(H - 4, cell - numW - 4));
  const onIt = fit(Math.min(H - 2, cell - 4));
  const besideFits = beside + 2 + numW <= cell;
  /* v2.3.7241: two separate silhouettes on a phone. Leave room for a level tag at very narrow widths. */
  if (preferBeside && cell >= 34) {
    const font = Math.min(LEVEL_FONT, Math.max(BRO_SHOW.FONT_MIN, Math.floor(cell * .31)));
    /* ShowLevels uses a 2 px flex gap and no horizontal padding. */
    const pic = Math.min(H - 2, cell - Math.ceil(d * DIGIT_PER_PX * font) - 2);
    if (pic >= PIC_MIN) return { cell, pic, font, tag: false };
  }
  return besideFits && beside >= 0.85 * onIt ? { cell, pic: beside, font: LEVEL_FONT, tag: false } : { cell, pic: onIt, font: TAG_FONT, tag: true };
}

/**
 * The upright Skills list, from its box: `n` rows sharing the height, a thin line between two.
 *   Returns { rowH, icon } (icon: the row's picture, square).
 */
export function broShowList(bodyH, n = BRO_SHOW.LIST.length) {
  const h = whole(bodyH), k = Math.max(1, whole(n));
  const { LIST_ROW_MAX, LIST_ROW_MIN, LIST_LINE } = BRO_SHOW;
  const fit = Math.floor((h - (k - 1) * LIST_LINE) / k);
  const rowH = Math.max(Math.min(LIST_ROW_MIN, fit), Math.min(LIST_ROW_MAX, fit));
  const icon = Math.min(Math.max(0, rowH), Math.max(12, Math.min(24, rowH - 6)));   /* never taller than its row */
  return { rowH: Math.max(0, rowH), icon };
}

/**
 * The sideways Skills strip (the short band: 168 x 34 on a 390 x 844 phone held sideways): the five doors in
 * one row of squares, each its picture and a small level.  Returns { side, gap }.
 */
export function broShowStrip(w, h, n = BRO_SHOW.LIST.length) {
  const W = whole(w), H = whole(h), k = Math.max(1, whole(n));
  const gap = 3;
  const side = Math.max(0, Math.min(H, Math.floor((W - (k - 1) * gap) / k)));
  return { side, gap };
}
