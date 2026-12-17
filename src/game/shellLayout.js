/* ═══ v2.3.7340: ONE WINDOW SHELL, ITS RULES (card SHL PR 1; card UIF, the owner's 2026-12-16 request) ═══
 *
 * The menu review of 2026-12-15 (docs/design/ui-review-2026-12-15/, screens
 * 137, 152 to 163, 173, 175, 26) found one fault in many windows: on a
 * 390 px-tall sideways phone they stack the picture and the paragraphs on top
 * of the decision, so the decision falls off the screen (the auction's price
 * field ran from y 364 to 400 of 390; Gem Works showed 14 of its buttons'
 * 44 px).  Gemini's second opinion: build one shell, not a layout a screen.
 *
 * So a window is three parts, the same tree in every shape: a header (the
 * title, the close), a body of two slots (what it is; what to do), and a
 * footer the actions are pinned to.  This file says which of three ways the
 * parts lie, from the play box and whether the player is typing:
 *
 *   'stacked'   upright (and any box tall enough): one column, the footer at
 *               the foot, the body between;
 *   'columns'   a short box on its side (a sideways phone): the two slots
 *               side by side, what it is on the left, what to do on the
 *               right, the footer under the right;
 *   'keyboard'  typing on a touch screen: ONE compact bar pinned to the top
 *               of the visible part of the page (the keyboard takes 200 px
 *               and more of a 390 px phone; Gemini's point 4): the name, the
 *               field, the two actions.  Not a second layout: the same parts,
 *               the rest hidden, so the field keeps its focus (and the
 *               keyboard stays up) as the card turns into the bar.
 *
 * No imports, no page: node tests it (server/test/shell-layout.test.mjs).
 * The React half is src/ui/kit/WindowShell.jsx; the visible part's top, kept
 * from the browser's own events, src/ui/kit/visibleViewport.js.  `?shell=0`:
 * every window as it was. */

export const SHELL = Object.freeze({
  /* the touch floor of an action and of a field (the review: "Use a 44 px
     field and 44 px buttons"; Apple's 44 pt) */
  ACTION_MIN: 44,
  FIELD_MIN: 44,
  /* the gap kept between the shell and the play box's edges */
  MARGIN: 8,
  /* the footer: one row of actions and its padding above and below */
  FOOT_PAD: 6,
  /* the header's row (the title, the 44 px press of the close) */
  HEAD_H: 30,
  /* widths: a stacked card as the item card always was; the two columns as
     the review's layout study 03 drew them (540 x 210) */
  STACK_W: 240,
  COLUMNS_W: 540,
  /* a box wider than tall and shorter than this lays its slots side by side
     (a sideways phone is 320 to 430 tall; a tablet or a computer's window
     on its side has room to stack) */
  COLUMNS_BELOW_H: 600,
  /* the keyboard bar: one 44 px row in a 6 px frame */
  BAR_PAD: 6,
});

const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

/** Which way the shell lies.  `w`, `h`: the play box (CSS px); `typing`: a
 *  field of the shell has the focus; `touch`: the main pointer is a finger
 *  (a computer's field brings up no keyboard, so it never folds to the bar).
 *  `split`: the right slot (`b`, what to do) has something in it.
 *  v2.3.7340 (the audit of PR 1): a sideways card with nothing to the right
 *  of its picture was a 540 x 246 box half empty (the axe's plain card); so
 *  `split: false` keeps it stacked, beside its tile, as it always was.  Left
 *  out (a window that always fills both), the box alone decides. */
export function shellMode(opts) {
  const o = opts || {};
  if (o.typing && o.touch) return 'keyboard';
  if (o.split === false) return 'stacked';
  const w = num(o.w, 0), h = num(o.h, 0);
  if (w > h && h > 0 && h < SHELL.COLUMNS_BELOW_H) return 'columns';
  return 'stacked';
}

/** The footer's height: one row of 44 px actions and its padding (0 in the
 *  bar, where the actions sit in the row itself). */
export function footerHeight(mode) {
  if (mode === 'keyboard') return 0;
  return SHELL.ACTION_MIN + 2 * SHELL.FOOT_PAD;
}

/** The shell's size in the play box: { w, maxH } (CSS px).  `stackW`: a
 *  window's own stacked width (the item card's 240).  The shell never runs
 *  past the box, so the pinned footer is always on screen. */
export function shellSize(mode, boxW, boxH, stackW) {
  const bw = Math.max(0, num(boxW, 0)), bh = Math.max(0, num(boxH, 0));
  const room = Math.max(0, bw - 2 * SHELL.MARGIN);
  const roomH = Math.max(0, bh - 2 * SHELL.MARGIN);
  if (mode === 'keyboard') return { w: room, maxH: null };
  if (mode === 'columns') return { w: Math.min(SHELL.COLUMNS_W, room), maxH: roomH };
  return { w: Math.min(num(stackW, SHELL.STACK_W), room), maxH: roomH };
}

/** Where the shell goes in the play box: { left, top }.
 *  - keyboard: the top of the visible part (`visTop`, the visual viewport's
 *    offset in the box: 0 unless the browser panned the page), full width;
 *  - columns: the middle of the box (the decision in the middle of the
 *    screen, not beside a tile it might be far from);
 *  - stacked: where the window put it (`at`, the item card's spot beside its
 *    tile), moved up or down only as far as keeps it wholly in the box. */
export function shellPlace(mode, size, boxW, boxH, at, visTop) {
  const M = SHELL.MARGIN;
  const bw = Math.max(0, num(boxW, 0)), bh = Math.max(0, num(boxH, 0));
  const w = Math.max(0, num(size && size.w, 0)), h = Math.max(0, num(size && size.h, 0));
  if (mode === 'keyboard') return { left: M, top: Math.max(0, num(visTop, 0)) + M };
  if (mode === 'columns') {
    return { left: Math.max(M, Math.round((bw - w) / 2)), top: Math.max(M, Math.round((bh - h) / 2)) };
  }
  let left = num(at && at.left, Math.round((bw - w) / 2));
  let top = num(at && at.top, Math.round((bh - h) / 2));
  if (left + w > bw - M) left = bw - M - w;
  if (left < M) left = M;
  if (top + h > bh - M) top = bh - M - h;
  if (top < M) top = M;
  return { left, top };
}

/** The keyboard bar's height: one row of 44 px and its frame (and a line
 *  under it for a refusal, `withLine`). */
export function barHeight(withLine) {
  return SHELL.ACTION_MIN + 2 * SHELL.BAR_PAD + (withLine ? 18 : 0);
}

/** Wholly inside the visible part: the bar's top and bottom in a visible
 *  strip of `visH` px from `visTop` (the phone test's question, asked here
 *  so the suite holds the same arithmetic). */
export function barFits(place, visTop, visH, withLine) {
  const t = num(place && place.top, -1);
  const top = num(visTop, 0), vh = num(visH, 0);
  return t >= top && t + barHeight(withLine) <= top + vh;
}
