/* ═══ v2.3.7340: THE WINDOW SHELL'S RULES (card SHL PR 1; card UIF, the owner's 2026-12-16 request) ═══
 *
 * src/game/shellLayout.js decides how a window that asks for a decision lies
 * (stacked, two columns, or the keyboard bar), how big it is and where it
 * goes, so its actions are never off the screen.  The menu review of
 * 2026-12-15 measured the fault on screen 137: on an 844 x 390 sideways phone
 * the auction's price field ran from y 364 to 400, and Put it up and Back
 * were below the screen.  This suite imports only the module (nothing from
 * server/src: it does not deploy):
 *
 *   1. THE MODE: columns on a phone on its side (every sideways phone from
 *      568 x 320 to 932 x 430), stacked upright, on a tablet or a computer's
 *      window with room; the bar only while typing on a touch screen, in any
 *      shape; never the bar on a computer (no keyboard comes up); columns
 *      only when the right slot has something in it;
 *   2. THE SIZE: the footer holds one 44 px row; the columns are the review's
 *      540 px where the screen has them, never wider than the box; the cap
 *      keeps the whole shell (its pinned footer with it) inside the box;
 *   3. THE PLACE: sideways in the middle, wholly inside; upright beside its
 *      tile, moved only as far as keeps it inside (the review's case: a card
 *      anchored low on a sideways phone now ends above the screen's foot);
 *      typing, the top of the visible part, panned or not;
 *   4. THE BAR FITS what the keyboard leaves: Gemini's worst case, 150 px
 *      visible on a 390 px phone, holds the bar and its refusal line;
 *   5. THE MODULE: no imports, its numbers frozen, the touch floor 44. */
import { readFileSync } from 'node:fs';
import { SHELL, shellMode, footerHeight, shellSize, shellPlace, barHeight, barFits } from '../../src/game/shellLayout.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}

/* the sideways phones the review and the harness play (CSS px, the play box) */
const SIDEWAYS = [[568, 320], [667, 375], [740, 360], [800, 360], [844, 390], [852, 393], [932, 430]];
const UPRIGHT = [[320, 568], [360, 740], [375, 667], [390, 844], [430, 932]];
const ROOMY = [[768, 1024], [1024, 768], [1280, 800], [1366, 1024], [960, 1080]];

/* ── 1. the mode ── */
for (const [w, h] of SIDEWAYS) check(`1a ${w}x${h} sideways: columns`, shellMode({ w, h }) === 'columns', shellMode({ w, h }));
for (const [w, h] of UPRIGHT) check(`1b ${w}x${h} upright: stacked`, shellMode({ w, h }) === 'stacked', shellMode({ w, h }));
for (const [w, h] of ROOMY) check(`1c ${w}x${h} a tablet or a computer's window: stacked`, shellMode({ w, h }) === 'stacked', shellMode({ w, h }));
for (const [w, h] of [...SIDEWAYS, ...UPRIGHT, ...ROOMY]) {
  check(`1d ${w}x${h} typing on a touch screen: the bar`, shellMode({ w, h, typing: true, touch: true }) === 'keyboard');
  check(`1e ${w}x${h} typing with a mouse: no bar`, shellMode({ w, h, typing: true, touch: false }) !== 'keyboard');
}
check('1f a touch screen not typing: no bar', shellMode({ w: 844, h: 390, typing: false, touch: true }) === 'columns');
check('1g no box yet (0 x 0, or nonsense): stacked', shellMode({ w: 0, h: 0 }) === 'stacked' && shellMode({}) === 'stacked' && shellMode(null) === 'stacked'
  && shellMode({ w: NaN, h: 'x' }) === 'stacked');
check('1h a square box: stacked', shellMode({ w: 500, h: 500 }) === 'stacked');
/* v2.3.7340 (the audit of PR 1): columns only when the right slot has
   something in it (the axe's plain card sideways was 540 x 246, half empty);
   the bar still wins while typing, a split left out is the box's call */
for (const [w, h] of SIDEWAYS) {
  check(`1i ${w}x${h} sideways, nothing on the right: stacked`, shellMode({ w, h, split: false }) === 'stacked');
  check(`1j ${w}x${h} sideways, a sheet on the right: columns`, shellMode({ w, h, split: true }) === 'columns');
  check(`1k ${w}x${h} typing, nothing on the right: still the bar`, shellMode({ w, h, split: false, typing: true, touch: true }) === 'keyboard');
}

/* ── 2. the size ── */
check('2a the footer holds one 44 px row and its padding', footerHeight('stacked') >= SHELL.ACTION_MIN && footerHeight('columns') === footerHeight('stacked'), footerHeight('stacked'));
check('2b the bar has no footer row of its own', footerHeight('keyboard') === 0);
for (const [w, h] of SIDEWAYS) {
  const s = shellSize('columns', w, h);
  check(`2c ${w}x${h} columns: 540 wide where it fits, never past the box`, s.w === Math.min(540, w - 2 * SHELL.MARGIN) && s.w <= w - 2 * SHELL.MARGIN, s);
  check(`2d ${w}x${h} columns: capped inside the box`, s.maxH === h - 2 * SHELL.MARGIN, s);
  check(`2e ${w}x${h} columns: the cap holds a header, a 44 px field and the footer`, s.maxH >= SHELL.HEAD_H + SHELL.FIELD_MIN + footerHeight('columns'), s);
}
for (const [w, h] of UPRIGHT) {
  const s = shellSize('stacked', w, h, 240);
  check(`2f ${w}x${h} stacked: the window's own width (the item card's 240)`, s.w === 240 && s.maxH === h - 2 * SHELL.MARGIN, s);
}
check('2g a box narrower than the window: the box\'s width less the margins', shellSize('stacked', 200, 600, 240).w === 200 - 2 * SHELL.MARGIN);
check('2h the bar: the box\'s width less the margins, no cap', shellSize('keyboard', 844, 390).w === 844 - 2 * SHELL.MARGIN && shellSize('keyboard', 844, 390).maxH === null);
check('2i no box: nothing negative', shellSize('columns', 0, 0).w === 0 && shellSize('columns', -5, -5).maxH === 0);

/* ── 3. the place ── */
const inside = (p, w, h, bw, bh) => p.left >= SHELL.MARGIN && p.top >= SHELL.MARGIN && p.left + w <= bw - SHELL.MARGIN + 0.5 && p.top + h <= bh - SHELL.MARGIN + 0.5;
for (const [w, h] of SIDEWAYS) {
  const s = shellSize('columns', w, h);
  for (const ch of [120, 210, 260, s.maxH]) {
    const p = shellPlace('columns', { w: s.w, h: ch }, w, h, { left: 9999, top: 9999 });
    check(`3a ${w}x${h} columns, a card ${ch} tall: wholly inside, its footer too`, inside(p, s.w, ch, w, h), p);
    check(`3b ${w}x${h} columns, ${ch} tall: in the middle (not beside a far tile)`, Math.abs(p.left - (w - s.w) / 2) <= 1 && (ch === s.maxH || Math.abs(p.top - (h - ch) / 2) <= 1), p);
  }
}
/* the review's 137: the card anchored low on an 844 x 390 phone; its foot ran to y 400 */
{
  const p = shellPlace('columns', { w: 540, h: 210 }, 844, 390, { left: 600, top: 190 });
  check('3c the review\'s 137 (844 x 390, 540 x 210): the card\'s foot (Put it up, Back) above the screen\'s foot', p.top + 210 <= 390 - SHELL.MARGIN && p.top === 90, p);
}
for (const [w, h] of UPRIGHT) {
  const at = { left: 30, top: 120 };
  const p = shellPlace('stacked', { w: 240, h: 300 }, w, h, at);
  check(`3d ${w}x${h} stacked: stays where the window put it when it fits`, p.left === 30 && p.top === 120, p);
  const low = shellPlace('stacked', { w: 240, h: 300 }, w, h, { left: w - 100, top: h - 120 });
  check(`3e ${w}x${h} stacked, anchored low and right: moved just inside`, inside(low, 240, 300, w, h) && low.top === h - SHELL.MARGIN - 300 && low.left === w - SHELL.MARGIN - 240, low);
}
check('3f stacked with no spot: the middle', (() => { const p = shellPlace('stacked', { w: 240, h: 200 }, 390, 844, null); return p.left === 75 && p.top === 322; })());
check('3g stacked taller than the box: the top kept (the cap is shellSize\'s)', shellPlace('stacked', { w: 240, h: 2000 }, 390, 844, { left: 10, top: 300 }).top === SHELL.MARGIN);
check('3h the bar: at the top of the visible part, panned or not',
  shellPlace('keyboard', { w: 828, h: 56 }, 844, 390, null, 0).top === SHELL.MARGIN
  && shellPlace('keyboard', { w: 828, h: 56 }, 844, 390, null, 120).top === 120 + SHELL.MARGIN
  && shellPlace('keyboard', { w: 828, h: 56 }, 844, 390, null, -40).top === SHELL.MARGIN
  && shellPlace('keyboard', { w: 828, h: 56 }, 844, 390).left === SHELL.MARGIN);

/* ── 4. the bar fits what the keyboard leaves ── */
check('4a the bar is one 44 px row in its frame', barHeight() === SHELL.ACTION_MIN + 2 * SHELL.BAR_PAD && barHeight(true) > barHeight());
for (const [visTop, visH] of [[0, 150], [0, 180], [210, 150], [0, 400]]) {
  const p = shellPlace('keyboard', { w: 828, h: barHeight() }, 844, 390, null, visTop);
  check(`4b ${visH} px visible from ${visTop}: the bar and its refusal line inside`, barFits(p, visTop, visH) && barFits(p, visTop, visH, true), { p, visTop, visH });
}
check('4c a bar below the visible part does not fit', !barFits({ top: 160 }, 0, 150) && !barFits(null, 0, 150) && !barFits({ top: 4 }, 10, 150));

/* ── 5. the module ── */
const SRC = readFileSync(new URL('../../src/game/shellLayout.js', import.meta.url), 'utf8');
check('5a no imports (node tests it; the page draws it)', !/^\s*import\s/m.test(SRC));
check('5b its numbers are frozen', Object.isFrozen(SHELL));
check('5c the touch floor: 44 px actions and fields', SHELL.ACTION_MIN === 44 && SHELL.FIELD_MIN === 44);
check('5d the columns are the review\'s 540 px', SHELL.COLUMNS_W === 540);

console.log(`shell-layout: ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
