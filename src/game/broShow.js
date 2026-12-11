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
 *     "Weapon levels" between two thin lines, then the three weapons each its
 *     picture and its level, a thin upright line between them;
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
 * feet, over the heading's top, drawn above it): his head then starts at the
 * stage's top, his feet stand on its bottom, and he is as tall as the stage.
 * On a 390 x 844 phone the bro goes from 88 px to about 106 (x1.2 here;
 * against the first card the mockup was made from, where ELO, ATK and DEF
 * stood beside him at 45 px wide, about x1.5; the mockup's own bro is about
 * 104 px on that phone).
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
  HEAD_H: 13,        /* "Weapon levels" between its two lines (11 px words: the owner's floor) */
  ROW_H: 22,         /* the three weapons: an 18 px picture and its level */
  HEADROOM: 0.16,    /* how far the figure's square may rise over the stage: under the 17% clear above his head */
  FIG_W: 0.52,       /* CharacterView's crop window, as a fraction of its size */
  FEET: 0.04,        /* how far it may sink under the stage: inside the 4.5% clear under his feet */
  FIG_MIN: 24,
  /* the Skills list: its doors, in the mockup's order, then the ten */
  LIST: Object.freeze(['character', 'sword', 'bow', 'staff', 'life']),
  LIST_ROW_MAX: 32,
  LIST_ROW_MIN: 20,
  LIST_LINE: 1,      /* the thin line between two rows */
});

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

/**
 * The upright Info body, from its box.
 *   cw     the card's inner width     bodyH  the room under the pill
 * Returns whole numbers, never negative but the shadow's `bottom`:
 *   stage  the room above "Weapon levels" (the glow's box)
 *   size   the figure's square (CharacterView size)
 *   figW   its crop window's width (centred in the card)
 *   sink   how far its bottom sits under the stage's (his feet's clear, over the heading)
 *   lift   how far the square rises above the stage (under the pill)
 *   head, row, gap   "Weapon levels", the weapons' row, the gaps
 *   shadow { w, h, bottom }   the ellipse at his feet, from the stage's bottom
 */
export function broShowInfo(cw, bodyH) {
  const w = whole(cw), h = whole(bodyH);
  const { GAP, HEAD_H, ROW_H, HEADROOM, FIG_W, FEET, FIG_MIN } = BRO_SHOW;
  const stage = Math.max(0, h - HEAD_H - ROW_H - 2 * GAP);
  /* as tall as the stage once the square's clear top rises over it and its clear bottom sinks under it; no
     wider than the card */
  const byStage = Math.floor(stage / (1 - HEADROOM - FEET));
  const byWidth = Math.floor(w / FIG_W);
  const size = Math.max(Math.min(FIG_MIN, byWidth), Math.min(byStage, byWidth));
  const figW = Math.min(w, Math.round(size * FIG_W));
  const sink = Math.min(Math.floor(size * FEET), HEAD_H);
  const lift = Math.max(0, size - stage - sink);
  const shW = Math.min(Math.max(0, w - 6), Math.round(size * 0.62));
  const shH = Math.max(4, Math.round(size * 0.07));
  const shB = 1 - Math.round(shH / 2);   /* the ellipse's middle at his soles, on the stage's bottom (the one number that may be negative) */
  return { stage, size, figW, sink, lift, head: HEAD_H, row: ROW_H, gap: GAP, shadow: { w: shW, h: shH, bottom: shB } };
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
