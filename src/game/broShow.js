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
 * before). The bro's stage is as tall as before.
 *
 * v2.3.7281 (was v2.3.7245, #2669): at minimum zoom, reserve the whole square
 * for the picture. Its level is always a corner badge, including on the
 * Points shortcuts (broShowLevels: kept for `?flatlevels=0`).
 *
 * v2.3.7282 (card UIF): three equally spaced cells, one frame per weapon
 * and level. Keep the horizontal art from v2.3.7281 and reserve room
 * inside each frame without changing the size of the row or the stage.
 * A row under 26 px tall puts the level beside the art.
 * `?flatlevels=0`: #2669.
 *
 * Pure numbers from the card's box (cw, bodyH: handed in, never measured).
 * Suite: server/test/bro-show.test.mjs. */
import { readerFor, sw } from './switches.js';

/** Wanted: not turned off by `?broshow=0` (on by default). */
export function broShowWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('broshow') : sw('broshow')); }
/** Illustrated weapon-level cards. `?flatlevels=0` restores #2669's badges. */
export function flatLevelsWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('flatlevels') : sw('flatlevels')); }

/* v2.3.7283: use the familiar equipped/item artwork at its original angle, not the
   narrow turned skill strips. Alpha bounds measured on the existing files (alpha > 40).
   Each entry: source, file side, left, top, right, bottom. No new textures. */
export const INFO_WEAPON_ART = Object.freeze({
  sword: Object.freeze(['/icons/items/sword-copper.webp', 128, 3, 0, 125, 128]),
  bow: Object.freeze(['/icons/ui/equip-bow.webp?v=2.3.3571', 256, 39, 28, 215, 228]),
  staff: Object.freeze(['/icons/items/staff.webp', 128, 10, 0, 118, 128]),
});
export const FLAT = Object.freeze({
  DIGITS: 3,          /* the widest level, 100 (PROG3.LEVEL_CAP) */
  DIGIT_PER_PX: 0.62, /* a bold tabular digit's width per px of its size (the wider of the two fonts; v2.3.7116's) */
  PAD: 1,             /* space on each side of a three-digit level */
  RIM: 2,             /* the cell's inset gold rim, both sides */
  FONT_MAX: 14,
  BAND: 0.50,         /* reserve at least half the stack for the art before sizing its level */
  BAND_MIN: 10,
  STACK_MIN: 26,      /* a row this tall stacks art over number; shorter, side by side */
  AIR: 1,             /* between the art and the plate */
  EDGE: 2,            /* side gutter, rim and a pixel of clearance */
  TOP: 1,             /* stacked art clears the top rim without wasting a second pixel */
  ART_MIN: 15,        /* beside: preserve room for the icon before the number can grow */
});

export const BRO_SHOW = Object.freeze({
  PILL_H: 22,        /* the Info | Skills pill, upright (the folder tabs were 20) */
  PILL_H_SHORT: 16,  /* sideways: the folder tabs' own 16 */
  GAP: 2,
  ROW_H: 48,         /* v2.3.7283: deliberate weapon cards with a full painted icon and level badge.
                        The compact card stays at 37.
                        The three weapons, their pictures large: 22, then the heading's 13 and its gap given to it
                        (v2.3.7116, the owner: "Skip adding the "weapon levels" text to just enlargen the 3 primary
                        weapon skill icons") */
  SINK_MAX: 13,      /* the most the figure's square sinks under the stage (the heading's height, its old cap) */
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
export function broShowInfo(cw, bodyH, stats = false, fixedRow = null) {
  const w = whole(cw), h = whole(bodyH);
  const { GAP, ROW_H, SINK_MAX, HEADROOM, FIG_W, FEET, FIG_MIN } = BRO_SHOW;
  /* v2.3.7283: use spare stage room for larger art, but leave the narrow/short card alone. */
  const row = fixedRow == null ? Math.min(ROW_H, Math.max(37, h - 102)) : whole(fixedRow);
  const stage = Math.max(0, h - row - GAP);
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
  return { stage, size, figW, sink, lift, row, gap: GAP, shadow: { w: shW, h: shH, bottom: shB, left: shL }, col, font, figLeft };
}

/**
 * v2.3.7282: the three weapons divide the row evenly. Each cell includes its own frame and spacing.
 *   stack (a row STACK_MIN tall or more: the upright card, the left side panel, a tablet, a computer, the short
 *     sideways band at 844 x 390): the band
 *     across the top, EDGE clear at each side, the plate centred under it, AIR between; the number as large as
 *     the cell's width allows three digits and the near-square painted item fills the band;
 *   beside (a row under STACK_MIN: a short sideways band on a small phone): the band at the left, the plate at its right, the number
 *     as large as the row's height allows while the painted item retains its own room.
 * The size is the same at levels 1, 12 and 100 (the plate is sized for three digits), so a level-up to 100
 * never shrinks it.  Returns whole numbers:
 *   { mode, cell, font, plateW, plateH, bandW, bandH }  (plateW: three digits' plate)
 */
export function broShowFlat(rowW, rowH, n = 3) {
  const W = whole(rowW), H = whole(rowH), k = Math.max(1, whole(n));
  const { DIGITS, DIGIT_PER_PX, PAD, RIM, FONT_MAX, BAND, BAND_MIN, STACK_MIN, AIR, EDGE, TOP, ART_MIN } = FLAT;
  const cell = Math.floor(W / k);
  const plateOf = (f) => Math.ceil(DIGITS * DIGIT_PER_PX * f) + 2 * PAD + RIM;
  const byWidth = (w) => Math.floor((w - 2 * PAD - RIM) / (DIGITS * DIGIT_PER_PX));
  if (H >= STACK_MIN) {
    const band0 = Math.max(BAND_MIN, Math.round(H * BAND));
    const font = Math.max(BRO_SHOW.FONT_MIN, Math.min(FONT_MAX, H - band0 - AIR - 3, byWidth(cell - 2 * EDGE)));
    const plateH = font + 2;
    const room = Math.max(0, H - TOP - plateH - AIR);
    const bandW = Math.max(0, Math.min(cell - 2 * EDGE, room));
    return { mode: 'stack', cell, font, plateW: Math.min(cell - 2 * EDGE, plateOf(font)), plateH, bandW, bandH: room };
  }
  const font = Math.max(BRO_SHOW.FONT_MIN, Math.min(FONT_MAX, H - 3, byWidth(cell - 2 * EDGE - AIR - ART_MIN)));
  const plateW = plateOf(font);
  const bandW = Math.max(0, Math.min(cell - 2 * EDGE - AIR - plateW, H - 2));
  return { mode: 'beside', cell, font, plateW, plateH: Math.min(H, font + 2), bandW, bandH: Math.max(0, H - 2) };
}

/** Fit the original diagonal item's non-transparent artwork to the image region of a weapon-level card.
 *  Its distinct inset level plate is outside this region, so even 100 cannot cover the paint. */
export function broShowArt(cat, bandW, bandH) {
  const [src, file, x0, y0, x1, y1] = INFO_WEAPON_ART[cat] || INFO_WEAPON_ART.sword;
  const aw = x1 - x0, ah = y1 - y0;
  const s = Math.min(whole(bandW) / aw, whole(bandH) / ah);
  const w = Math.round(aw * s), h = Math.round(ah * s);
  return { src, w, h, size: Math.round(file * s), left: Math.round(-x0 * s), top: Math.round(-y0 * s) };
}

/** v2.3.7245: one square per skill, separated by 1 px rules. The badge
 * can use a little extra room on the right or below, but stays attached
 * to the picture even on a wide card. The level never shrinks the icon. */
export function broShowLevels(rowW, rowH, n = 3) {
  const W = whole(rowW), H = whole(rowH), k = Math.max(1, whole(n));
  const cell = Math.max(0, Math.floor((W - (k - 1)) / k));
  const pic = Math.min(H, cell);
  const font = Math.max(BRO_SHOW.FONT_MIN, Math.min(13, Math.round(pic * 0.36)));
  /* In the short landscape strip the badge can be as tall as the icon.
     Let it sit farther to the right and keep its 1 px rim inside the row. */
  const width = Math.min(cell, pic + (H < 24 ? 14 : 8));
  const height = Math.min(H, pic + 6);
  const badgeH = Math.max(0, Math.min(font + 3, height - 2));
  return { cell, pic, font, width, height, badgeH };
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
  const icon = broShowDoorSize(rowH);
  return { rowH: Math.max(0, rowH), icon };
}

/* v2.3.7283: painted content, rather than the transparent square, fills each Skills door.
   Static alpha bounds (alpha > 40) measured on the four existing 256 px files:
   melee, bow, magic and mining. No asset copies, runtime image scans, or new textures. */
export const DOOR_ART = Object.freeze({
  sword: Object.freeze([33, 30, 223, 226]),
  bow: Object.freeze([38, 30, 218, 225]),
  staff: Object.freeze([43, 30, 212, 225]),
  life: Object.freeze([48, 52, 208, 223]),
});
export function broShowDoorSize(rowH, narrow = false) {
  return Math.min(whole(rowH), Math.max(12, Math.min(narrow ? 22 : 30, whole(rowH) - 2)));
}
export function broShowDoorArt(id, side) {
  const box = DOOR_ART[id];
  const n = whole(side);
  if (!box) return { size: n, left: 0, top: 0 }; // live portrait has its own framing
  const [x0, y0, x1, y1] = box;
  const scale = Math.max(0, n - 2) / Math.max(x1 - x0, y1 - y0);
  return {
    size: Math.round(256 * scale),
    left: Math.round(n / 2 - (x0 + x1) * scale / 2),
    top: Math.round(n / 2 - (y0 + y1) * scale / 2),
  };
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
