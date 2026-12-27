/* ═══ v2.3.7117: A PHONE ON ITS SIDE, THE BAND OPEN: TWO SIDE PANELS (card OG part 43) ═══
 *
 * The owner, 2026-12-11, with two ChatGPT mockups of the sideways screen
 * (drawn over this game's own sideways screenshot): "Make landscape look like
 * this".  On a phone on its side with the band open, the world above the band
 * is narrower than the screen (the world rule's 2.2 : 1, sheetGeometry
 * oneBandFootprint), and its two bars were the page's black.  The mockups put
 * them to work:
 *
 *   LEFT    the bro on his glow, the HP, MP and EN bars, ELO, Attack and
 *           Defense a row each (its picture, its word, its number), a thin
 *           line, the three weapons' pictures and levels: the Bro tab's Info
 *           card, standing up (dash/OneBroCard.jsx `side`; the Info | Skills
 *           pill kept, so Skills, Character and Life skills stay a tap away);
 *   RIGHT   "Quest" with its scroll and the bell, then the quest you follow
 *           with its giver's face (dash/SideQuestPanel.jsx);
 *   CENTRE  the world with nothing over it: the HUD's bars are the left
 *           panel's now, the bell the right panel's, and the coach's "Talk to
 *           Mayor Bro" card the right panel's quest line (game.css
 *           html.bt-side-panels);
 *   BAND    "Inventory" and "Equipped" share its width (no card between
 *           them: the card is the left panel), and the five buttons are its
 *           bottom row with the fold at their right; a bag item tapped shows
 *           as a bar in that row's place: its picture, its name, its stats
 *           against what you wear, Equip and the ✕ (dash/GearTab.jsx `side`).
 *
 * WHEN.  Only while the bars are wide enough for a panel's words (MIN_W, after
 * the iPhone's own side insets: the Island and the rounded corners), on a
 * phone on its side (bandSideways.js), with the band open and showing its
 * resting columns (GearTab mounted: a page open, or the band folded, and the
 * world has the screen's width again with the HUD back).  The minimap stays on
 * the world for now: it is drawn by the game's canvas, which covers the world
 * alone (a later piece).
 *
 * This file is the switch and the boxes, pure arithmetic the node suite reads
 * (server/test/side-panels.test.mjs), and the one place the page asks whether
 * the panels are showing (sidePanelsBus).  `?sidepanels=0`: the sideways band
 * as it was (three panels in the band, the HUD and the bell on the world). */
import { readerFor, sw } from './switches.js';
import { BRO_SHOW, broShowInfo } from './broShow.js';

/** Wanted: not turned off by `?sidepanels=0` (on by default). */
export function sidePanelsWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('sidepanels') : sw('sidepanels')); }

export const SIDE_PANELS = Object.freeze({
  MIN_W: 84,      /* the narrowest panel drawn (its outside): "Defense 99" at 12 px and three weapons of 22 px fit */
  MIN_H: 180,     /* the shortest: the pill, a bro, three bars, three rows and the weapons */
  EDGE: 4,        /* a panel's air from the bar's edges, the band and the screen's top */
  PAD: 5,         /* inside a panel */
  BELL: 40,       /* the bell's size (ogHud.js BELL.SIZE) */
  /* the left panel's Info, top to bottom (sideBroInfo) */
  BAR_THICK: 14,  /* HP, MP and EN, each (the short card's own bars) */
  BAR_GAP: 2,
  ROW_H: 17,      /* ELO, Attack and Defense, a row each */
  ROW_GAP: 1,
  ROW_FONT: 12,    /* the rows' words and numbers: 12 px, else 11 (the owner's floor), else the short words */
  ROW_PIC: 15,     /* a row's picture */
  WORD_PX: 0.5,    /* a bold letter's width per px of font (Source Sans 3: "Defense" 40 px at 12) */
  NUM_PX: 0.55,    /* a digit's (tabular) */
  ROW_CHROME: 16,  /* a row's gaps (2 x 4), its padding (2 x 3) and border (2 x 1) */
  LINE: 1,        /* the thin line over the weapons */
  LINE_AIR: 3,    /* above and below it */
  LEV_H: 30,      /* the three weapons' row */
  LEV_MIN: 22,
  GAP: 3,         /* between the blocks */
  STAGE_MIN: 44,  /* the bro's stage, at the least */
});

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

/**
 * The panels' boxes on a phone on its side, in the window's CSS pixels.
 *   vw, vh        the window           barW         one bar's width (sheetGeometry bandFootprint's barW)
 *   insL, insR    the side insets      sat, sab     the top and bottom insets
 *   dashH         the band's height (with sab)     colsH  its panels row's
 *   side          a phone on its side (bandSideways.js)   open  the band unfolded
 *   want          the switch (sidePanelsWanted)
 * `on`: the panels may show (GearTab draws them while it is the band's resting columns).  `bar` is the band's
 * bottom row (the five buttons, after the panels' swap): the item bar's place.
 */
export function sidePanelsBox(g) {
  const o = g || {};
  const { EDGE, MIN_W, MIN_H } = SIDE_PANELS;
  const vw = whole(o.vw), vh = whole(o.vh), barW = whole(o.barW);
  const insL = whole(o.insL), insR = whole(o.insR), sat = whole(o.sat), sab = whole(o.sab);
  const dashH = whole(o.dashH), colsH = whole(o.colsH);
  const top = sat + EDGE;
  const h = Math.max(0, vh - dashH - EDGE - top);
  /* each panel inside its bar and inside the safe area: the Island's side loses its inset */
  const lx = insL + EDGE;
  const lw = Math.max(0, barW - EDGE - lx);
  const rx = Math.max(vw - barW + EDGE, 0);
  const rw = Math.max(0, vw - insR - EDGE - rx);
  const fits = lw >= MIN_W && rw >= MIN_W && h >= MIN_H;
  const on = !!(o.want !== false && o.side && o.open && fits);
  const navH = Math.max(0, dashH - colsH - sab);
  return Object.freeze({
    on, fits,
    left: Object.freeze({ x: lx, y: top, w: lw, h }),
    right: Object.freeze({ x: rx, y: top, w: rw, h }),
    bar: Object.freeze({ x: insL, w: Math.max(0, vw - insL - insR), bottom: sab, h: navH }),
  });
}

/** The bell in the right panel's head, at its right (AlertsBell's box: `side` opens its window to its left). */
export function sideBellBox(box) {
  if (!box || !box.on) return null;
  const { PAD, BELL } = SIDE_PANELS;
  const r = box.right;
  return { left: Math.round(r.x + r.w - PAD - BELL), top: Math.round(r.y + PAD), size: BELL, side: true };
}

/** The rows' words: "Attack" and "Defense" (the mockup's) at 12 px where a row holds "Defense 999", else at
 *  11 px, else the short words ("ATK", "DEF") at 12.  { font, long } */
export function sideRowWords(cw) {
  const S = SIDE_PANELS;
  const need = (f) => S.ROW_PIC + Math.ceil(7 * S.WORD_PX * f) + Math.ceil(3 * S.NUM_PX * f) + S.ROW_CHROME;
  const w = whole(cw);
  if (need(S.ROW_FONT) <= w) return { font: S.ROW_FONT, long: true };
  if (need(11) <= w) return { font: 11, long: true };
  return { font: S.ROW_FONT, long: false };
}

/**
 * The left panel's Info, top to bottom, inside the card's body (the pill above it): the bro's stage, the three
 * bars, the three rows, the line, the weapons.  The stage takes what the rest leave; a short panel first gives
 * up the line, then shrinks the weapons' row, before the stage goes under STAGE_MIN.
 *   cw, bodyH  the body's box
 * Returns the blocks' heights and the stage's geometry (broShow.js broShowInfo's, no column).
 */
export function sideBroInfo(cw, bodyH) {
  const S = SIDE_PANELS;
  const w = whole(cw), h = whole(bodyH);
  const bars = 3 * S.BAR_THICK + 2 * S.BAR_GAP;
  const rows = 3 * S.ROW_H + 2 * S.ROW_GAP;
  let line = S.LINE + 2 * S.LINE_AIR;
  let lev = S.LEV_H;
  const rest = () => bars + rows + line + lev + 4 * S.GAP;
  if (h - rest() < S.STAGE_MIN) line = 0;
  if (h - rest() < S.STAGE_MIN) lev = Math.max(S.LEV_MIN, lev - (S.STAGE_MIN - (h - rest())));
  const stage = Math.max(0, h - rest());
  /* broShowInfo's stage is its body less the weapons' row and a gap: hand it that much more */
  /* v2.3.7283: sideways already apportions its own weapon row and stage. Keep that box exact. */
  const m = broShowInfo(w, stage + BRO_SHOW.ROW_H + BRO_SHOW.GAP, false, BRO_SHOW.ROW_H);
  const words = sideRowWords(w);
  return Object.freeze({
    ...m, stage, bars, rows, line, lev, gap: S.GAP,
    barThick: S.BAR_THICK, barGap: S.BAR_GAP, rowH: S.ROW_H, rowGap: S.ROW_GAP, font: words.font, long: words.long,
  });
}

/* ── the page's one question: are the panels showing? ──
   resize() (BroTown.jsx) hands the boxes in at every resize; GearTab says when it draws them (`shown`).  The
   class html.bt-side-panels is stamped from the two together: game.css's rules (the HUD away, the band's rows
   swapped, the coach's mayor card away) and the bell (TapAway.jsx AlertsBell) follow it. */
const CLASS = 'bt-side-panels';
const subs = new Set();
const same = (a, b) => !!a && !!b && a.on === b.on && ['left', 'right', 'bar'].every((k) => Object.keys(a[k]).every((f) => a[k][f] === b[k][f]));
export const sidePanelsBus = {
  state: { box: sidePanelsBox(null), shown: false },
  /** the boxes, from resize() */
  set(box) {
    if (same(this.state.box, box)) return;
    this.state = { ...this.state, box };
    this._emit();
  },
  /** GearTab: drawn (true) or not */
  show(flag) {
    const v = !!flag;
    if (this.state.shown === v) return;
    this.state = { ...this.state, shown: v };
    this._emit();
  },
  /** drawn now: GearTab draws them and the boxes allow them */
  live() { return !!(this.state.shown && this.state.box && this.state.box.on); },
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  _emit() {
    try { if (typeof document !== 'undefined') document.documentElement.classList.toggle(CLASS, this.live()); } catch (e) { /* no page */ }
    for (const fn of Array.from(subs)) { try { fn(this.state); } catch (e) { /* one listener's fault */ } }
  },
};

/* the QA probe (mp-sidepanels) */
if (typeof window !== 'undefined') {
  try { window.__btSidePanels = () => ({ live: sidePanelsBus.live(), shown: sidePanelsBus.state.shown, box: sidePanelsBus.state.box }); } catch (e) { /* QA only */ }
}
