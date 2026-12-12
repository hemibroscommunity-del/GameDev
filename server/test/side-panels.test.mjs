/* ═══ v2.3.7117: A PHONE ON ITS SIDE, THE BAND OPEN: TWO SIDE PANELS (card OG part 43) ═══
 *
 * The owner, 2026-12-11, with two mockups of the sideways screen: "Make
 * landscape look like this".  src/game/sidePanels.js is the switch, the
 * panels' boxes and the left panel's Info; dash/SidePanels.jsx draws them,
 * dash/GearTab.jsx decides when and lays the band out, game.css swaps the
 * band's rows and puts the HUD aside.  This suite imports nothing from
 * server/src: it tests the page's own rules and does not deploy.
 *
 *   1. THE SWITCH: on by default; `?sidepanels=0` off;
 *   2. WHEN: on a phone on its side with the band open, at the sizes the
 *      phones have (a headless 844 x 390, an iPhone 14 in Safari with its
 *      side and bottom insets, an iPhone 15 Pro's wider Island); never folded
 *      (the bars are 46 px), upright, on a computer (`side` false), with the
 *      switch off, or where a panel would be narrower than MIN_W;
 *   3. WHERE: each panel inside its bar and inside the safe area, above the
 *      band, never on the world; the item bar is the band's bottom row, its
 *      width the band's; the bell in the right panel's head;
 *   4. THE LEFT PANEL'S INFO: its blocks fill the body exactly, the bro's
 *      stage at least STAGE_MIN on every phone above, the figure no wider than
 *      the panel, the words never under 11 px; a short panel gives up the line
 *      first, then the weapons' height;
 *   5. THE BUS: `live` only while GearTab draws them AND the boxes allow;
 *      the same boxes again tell nobody;
 *   6. THE PARTS ARE WIRED: resize() hands the boxes in; GearTab draws the
 *      panels and the bar only in side mode; the bell reads the right panel's
 *      box; game.css's rules sit under html.bt-side-panels; the mockup's words. */
import { readFileSync } from 'node:fs';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';
import { sidePanelsWanted, sidePanelsBox, sideBellBox, sideBroInfo, sideRowWords, sidePanelsBus, SIDE_PANELS } from '../../src/game/sidePanels.js';
import { SAY } from '../../src/data/say/sidePanels.js';
import { BRO_SHOW } from '../../src/game/broShow.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* ── 1. the switch ── */
check('1a on by default', sidePanelsWanted('') === true);
check('1b ?sidepanels=0 off', sidePanelsWanted('?sidepanels=0') === false);
check('1c ?sidepanels=1 on', sidePanelsWanted('?sidepanels=1') === true);

/* ── 2. when ──
   The band's numbers as sheetGeometry gives them (barHeight: min(the upright band, 243, a third); the world
   2.2 : 1 over it; barW one side's bar): */
const band = (vw, vh, sab, folded) => {
  const third = Math.min(243, Math.round(vh / 3));
  const colsH = folded ? 0 : third - 48;
  const dashH = (folded ? 48 : third) + sab;
  const playW = Math.min(vw, Math.round((vh - dashH) * 2.2));
  return { dashH, colsH, barW: Math.max(0, Math.floor((vw - playW) / 2)) };
};
const PHONES = [
  { name: 'headless 844x390', vw: 844, vh: 390, insL: 0, insR: 0, sat: 0, sab: 0 },
  { name: 'iPhone 14 Safari 844x390', vw: 844, vh: 390, insL: 47, insR: 47, sat: 0, sab: 21 },
  { name: 'iPhone 15 Pro 852x393', vw: 852, vh: 393, insL: 59, insR: 59, sat: 0, sab: 21 },
];
/* an iPhone SE on its side: its bars are 58 px, too narrow for a panel -- the band as before */
const SMALL = { name: 'small 667x375', vw: 667, vh: 375, insL: 0, insR: 0, sat: 0, sab: 0 };
const boxOf = (p, over) => {
  const b = band(p.vw, p.vh, p.sab, !!(over && over.folded));
  return sidePanelsBox({ ...p, ...b, side: true, open: !(over && over.folded), want: true, ...(over || null) });
};
for (const p of PHONES) {
  const b = band(p.vw, p.vh, p.sab, false);
  const box = boxOf(p);
  check(`2a ${p.name}: on (bars ${b.barW})`, box.on === true, { b, left: box.left, right: box.right });
  check(`2b ${p.name}: folded, off (the world has the screen's width again)`, boxOf(p, { folded: true }).on === false, boxOf(p, { folded: true }).left);
}
const p0 = PHONES[0];
check('2i a small phone (bars of 58 px): off, the band as before', boxOf(SMALL).on === false && boxOf(SMALL).fits === false, boxOf(SMALL).left);
check('2c not a phone on its side (upright, a computer): off', boxOf(p0, { side: false }).on === false);
check('2d the band folded: off', boxOf(p0, { open: false }).on === false);
check('2e the switch off: off', boxOf(p0, { want: false }).on === false);
check('2f bars narrower than MIN_W: off', sidePanelsBox({ vw: 844, vh: 390, barW: SIDE_PANELS.MIN_W + 2 * SIDE_PANELS.EDGE - 1, dashH: 130, colsH: 82, side: true, open: true }).on === false);
check('2g bars just wide enough: on', sidePanelsBox({ vw: 844, vh: 390, barW: SIDE_PANELS.MIN_W + 2 * SIDE_PANELS.EDGE, dashH: 130, colsH: 82, side: true, open: true }).on === true);
check('2h no numbers: off, and whole', sidePanelsBox(null).on === false && sidePanelsBox(undefined).left.w === 0);

/* ── 3. where ── */
for (const p of PHONES) {
  const b = band(p.vw, p.vh, p.sab, false);
  const box = boxOf(p);
  const L = box.left, R = box.right;
  check(`3a ${p.name}: the left panel inside its bar and the safe area`, L.x >= p.insL && L.x + L.w <= b.barW, { L, barW: b.barW });
  check(`3b ${p.name}: the right panel inside its bar and the safe area`, R.x >= p.vw - b.barW && R.x + R.w <= p.vw - p.insR, { R, barW: b.barW });
  check(`3c ${p.name}: both above the band and below the top inset`, [L, R].every((q) => q.y >= p.sat && q.y + q.h <= p.vh - b.dashH), { L, dashH: b.dashH });
  check(`3d ${p.name}: the two the same height, whole pixels`, L.h === R.h && [L.x, L.y, L.w, L.h, R.x, R.w].every(Number.isInteger));
  check(`3e ${p.name}: the item bar is the band's bottom row (its buttons' height, the band's width)`,
    box.bar.x === p.insL && box.bar.w === p.vw - p.insL - p.insR && box.bar.bottom === p.sab && box.bar.h === b.dashH - b.colsH - p.sab && box.bar.h >= 44, box.bar);
  const bell = sideBellBox(box);
  check(`3f ${p.name}: the bell in the right panel's head, at its right`,
    bell && bell.side === true && bell.left >= R.x && bell.left + bell.size <= R.x + R.w && bell.top >= R.y && bell.top + bell.size <= R.y + 2 * SIDE_PANELS.PAD + SIDE_PANELS.BELL, { bell, R });
}
check('3g no bell box while off', sideBellBox(boxOf(p0, { folded: true })) === null && sideBellBox(null) === null);

/* ── 4. the left panel's Info ── */
for (const p of PHONES) {
  const L = boxOf(p).left;
  /* the card's inside: the frame's padding and border, then the pill (22) and its gap (2) */
  const cw = L.w - 2 * SIDE_PANELS.PAD - 2, ch = L.h - 2 * SIDE_PANELS.PAD - 2;
  const bodyH = ch - BRO_SHOW.PILL_H - 2;
  const m = sideBroInfo(cw, bodyH);
  const sum = m.stage + m.bars + m.rows + m.line + m.lev + 4 * m.gap;
  check(`4a ${p.name}: the blocks fill the body exactly`, sum === bodyH, { sum, bodyH, m });
  check(`4b ${p.name}: the bro's stage at least ${SIDE_PANELS.STAGE_MIN}`, m.stage >= SIDE_PANELS.STAGE_MIN, m);
  check(`4c ${p.name}: the figure no wider than the panel, centred`, m.figW <= cw && m.figLeft >= 0 && m.figLeft + m.figW <= cw, m);
  check(`4d ${p.name}: the rows' words at least 11 px and inside their row`, m.font >= 11 && m.font <= m.rowH, m);
  check(`4e ${p.name}: the weapons' row at least ${SIDE_PANELS.LEV_MIN}`, m.lev >= SIDE_PANELS.LEV_MIN, m);
  /* the rows' words: "Defense 999" (or "DEF 999") at the font, a 15 px picture, the gaps */
  const letters = m.long ? 7 : 3;
  check(`4f ${p.name}: the row's words and a three-digit number fit`, SIDE_PANELS.ROW_PIC + Math.ceil(letters * SIDE_PANELS.WORD_PX * m.font) + Math.ceil(3 * SIDE_PANELS.NUM_PX * m.font) + SIDE_PANELS.ROW_CHROME <= cw, { cw, m });
}
check('4j the measured phone and the iPhone 14 read the mockup\'s "Attack" and "Defense"; the wider Island the short words',
  sideBroInfo(116, 216).long === true && sideBroInfo(116, 216).font === 12 && sideRowWords(92).long === true && sideRowWords(92).font === 11 && sideRowWords(82).long === false,
  [sideRowWords(116), sideRowWords(92), sideRowWords(82)]);
const tight = sideBroInfo(90, 188);
check('4g a short panel gives up the line first', tight.line === 0 && tight.lev === SIDE_PANELS.LEV_H, tight);
const tighter = sideBroInfo(90, 160);
check('4h shorter still, the weapons\' row shrinks (never under LEV_MIN)', tighter.line === 0 && tighter.lev < SIDE_PANELS.LEV_H && tighter.lev >= SIDE_PANELS.LEV_MIN, tighter);
check('4i every number whole', ['stage', 'size', 'figW', 'bars', 'rows', 'line', 'lev'].every((k) => Number.isInteger(sideBroInfo(97, 203)[k])));

/* ── 5. the bus ── */
let told = 0;
const off = sidePanelsBus.subscribe(() => { told++; });
const on = boxOf(p0);
sidePanelsBus.set(on);
check('5a the boxes alone: not live (GearTab not drawing them)', sidePanelsBus.live() === false && told === 1);
sidePanelsBus.show(true);
check('5b drawn and allowed: live', sidePanelsBus.live() === true && told === 2);
sidePanelsBus.set(boxOf(p0));
check('5c the same boxes again tell nobody', told === 2);
sidePanelsBus.set(boxOf(p0, { folded: true }));
check('5d folded: not live, though GearTab said shown', sidePanelsBus.live() === false && told === 3);
sidePanelsBus.show(false);
off();
sidePanelsBus.set(on);
check('5e unsubscribed: told no more', told === 4 && sidePanelsBus.live() === false, told);

/* ── 6. the parts are wired ── */
/* the screen's resize(), found by system, never by the big file's path (tools/guards/tests-by-system) */
const HANDS_IN = /sidePanelsBus\.set\(sidePanelsBox\(\{ vw: vw, vh: vhFull, barW: _fp\.barW \|\| 0, insL: _insL, insR: _insR, sat: _sat, sab: _sab, dashH: bar, colsH: colsH, side: bandSideways\(\), open: !dashMinBus\.min, want: sidePanelsWanted\(\) \}\)\)/;
check('6a resize() hands the boxes in, from its own numbers', findIn('ui', HANDS_IN).length === 1, findIn('ui', HANDS_IN).map((m) => m.file));
const GEAR = src('src/ui/mobile/dash/GearTab.jsx');
check('6b GearTab: side mode only in the short band, the boxes on, no other player shown', /const sideMode = !!\(ONE_BRO && short && sp\.box && sp\.box\.on && dashInspectBus\.state\.id == null\);/.test(GEAR));
check('6c GearTab: says when it draws them, and stops on leaving', /sidePanelsBus\.show\(sideMode\)/.test(GEAR) && /\(\) => \(\) => sidePanelsBus\.show\(false\)/.test(GEAR));
check('6d GearTab: the card leaves the band row in side mode; the panels and the bar drawn only then',
  /\{inventory\}\{sideMode \? null : broPane\}\{equipment\}/.test(GEAR) && /\{sideMode \? <SidePanels box=\{sp\.box\}/.test(GEAR) && /\{barOn && typeof document !== 'undefined' \? createPortal\(broPane, document\.body\) : null\}/.test(GEAR));
check('6e GearTab: the bar is a pick shown in side mode', /const barOn = sideMode && view === 'item';/.test(GEAR));
const BELL = src('src/ui/hud/TapAway.jsx');
check('6f the bell: the right panel\'s box while they show', /\(sp\.shown && sideBellBox\(sp\.box\)\) \|\| bellBox\(/.test(BELL));
const CSS = src('src/styles/game.css');
check('6g game.css: the HUD and the coach\'s mayor card aside', /html\.bt-side-panels :is\(\.bt-hudart, \.bt-charhud, \[data-coach-card="mayor"\]\)\{\s*visibility:hidden!important;\s*pointer-events:none!important;/.test(CSS));
check('6h game.css: the band\'s rows swapped, the fold at the right',
  /html\.bt-side-panels \.bt-dashboard \[data-band-box="nav"\]\{\s*bottom:var\(--sab,0px\)!important;/.test(CSS)
  && /html\.bt-side-panels \.bt-dashboard \[data-band-box="cols"\]\{\s*bottom:calc\(var\(--dash-h,145px\) - var\(--cols-h,93px\)\)!important;/.test(CSS)
  && /html\.bt-side-panels \.bt-dashboard \[data-band-box="nav"\] > \.bt-band-close\{order:2\}/.test(CSS)
  /* the Bro page open: its reservation for the buttons' row moves below it (the first phone run: the row over its cells) */
  && /html\.bt-side-panels \.bt-dashboard \[data-band-box="page"\]\{\s*margin-top:0!important;\s*margin-bottom:calc\(var\(--dash-h,145px\) - var\(--cols-h,93px\) - var\(--sab,0px\)\)!important;/.test(CSS));
const CARD = src('src/ui/mobile/dash/OneBroCard.jsx');
check('6i the card\'s side form: the stage, the bars, the rows, the line, the weapons', /const m = sideBroInfo\(cw, bodyH\);/.test(CARD) && /<StatRows row=\{row\}/.test(CARD) && /bars \? bars\(m\.barThick, cw, m\.barGap\) : null/.test(CARD));
check('6j the mockup\'s words', SAY['sidePanels.quest'] === 'Quest' && SAY['sidePanels.elo'] === 'ELO' && SAY['sidePanels.atk'] === 'Attack'
  && SAY['sidePanels.def'] === 'Defense' && SAY['sidePanels.inventory'] === 'Inventory' && SAY['sidePanels.equipped'] === 'Equipped');
const PANELS = src('src/ui/mobile/dash/SidePanels.jsx');
check('6l a brand-new bro: the panel sends him to the first quest\'s giver (the coach\'s card is aside)',
  /const first = QUEST_CHAINS\.tut_1;/.test(PANELS) && /rec\.tut_1 \|\| rec\.tut_2 \|\| rec\.tut_3 \|\| rec\.tut_4\) return null;/.test(PANELS)
  && SAY['sidePanels.first'] === 'He has your first quest');
check('6k the item bar: "worn → this", green up and red down', /\{' → ' \+ \(r\.now != null \? r\.now : r\.v\)\}/.test(GEAR) && /const tone = up \? '#7FD69B' : down \? '#E8817A' : COL\.text;/.test(GEAR));

console.log(`side-panels: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
