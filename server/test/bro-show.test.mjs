/* ═══ v2.3.7116: THE BRO TAB'S MIDDLE CARD AS THE OWNER'S SHOWCASE MOCKUP (card OG part 42) ═══
 *
 * The owner, 2026-12-11, with ChatGPT's mockups of the whole game: "I like how
 * this mockup looks" ("Enlarge the character by approximately 50%. Remove the
 * redundant character name and combat level. ... Move detailed attributes and
 * point allocation into Skills.").  src/game/broShow.js is the switch and the
 * geometry; src/game/oneBro.js the card's one state (its new pages); the card
 * dash/OneBroCard.jsx.  This suite imports nothing from server/src: it tests
 * the page's own rules and does not deploy.
 *
 *   1. THE SWITCH: on by default; `?broshow=0` off;
 *   2. THE BRO IS THE CENTREPIECE: on the measured phone's card he is drawn
 *      larger than the card of v2.3.7115 drew him (at least 1.15x, the
 *      figure's square), his head inside the card (the square rises no
 *      further than the pill's room), his feet on the stage (the square sinks
 *      no further than his feet's clear), never wider than the card; the
 *      stage, the heading and the row fill the body exactly; every box from a
 *      small phone to a computer whole and sane;
 *   3. THE SKILLS LIST: its five doors in the mockup's order, then Life skills;
 *      its rows fit the body, its pictures fit their rows; sideways the five
 *      squares fit the short band;
 *   4. WHERE BACK GOES: a weapon opened from the list stays on Skills and back
 *      returns to the list; Character and Life skills are pages of Skills; a
 *      life skill opened on the Life skills page goes back to it, then back to
 *      the list; a weapon from Info still opens on Info (the card before);
 *      the same page again changes nothing (the same object); every state frozen;
 *   5. ELO, ATK AND DEF ON INFO, AT THE BRO'S LEFT (the owner's next mockup,
 *      the same day: "Putting elo, attack, and def on the left hand side"):
 *      the column and the bro share the card's width without his body under a
 *      number, the bro as tall as with no column on the phone, the numbers
 *      large (the floor 11 px) and the three inside the stage; Info draws them
 *      (a word over a number upright, a row sideways) and lights what feeds
 *      them; Character's page keeps the body's stats and the shared Points;
 *      the words exist;
 *   6. THE WEAPONS' PICTURES LARGE (the owner, the same day: "Skip adding the
 *      "weapon levels" text to just enlargen the 3 primary weapon skill
 *      icons"): no heading, its room the row's; the bro as tall as before;
 *      v2.3.7281 (was v2.3.7245, #2669; `?flatlevels=0`): each picture
 *      fills the available square with a level badge on its corner, never
 *      under 11 px;
 *   7. THE WEAPONS LYING LEVEL, NO LINES (v2.3.7281, card UIF lane BDG; the
 *      owner, 2026-12-16, on #2669: "I want the change with tweaks: remove
 *      the visible separators and turn all of the icons horizontal so
 *      there's more room for the number"): on by default; the cells share
 *      the row with nothing between; the art's band and the number's plate
 *      never meet, both inside the cell; the number larger than #2669's on
 *      every device's row, the same size at levels 1 and 100; each art
 *      turned level and fitted inside its band; the card draws no line. */
import { readFileSync } from 'node:fs';
import { broShowWanted, broShowInfo, broShowLevels, broShowList, broShowStrip, BRO_SHOW, flatLevelsWanted, broShowFlat, broShowArt, FLAT, FLAT_ART } from '../../src/game/broShow.js';
import { sheetNum } from '../../src/game/sheetDraw.js';
import { oneBroTo, ONE_BRO_START } from '../../src/game/oneBro.js';
import { midCardBox } from '../../src/game/midCard.js';
import { SAY } from '../../src/data/say/oneBro.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const isWhole = (n) => Number.isInteger(n);

/* ── 1. the switch ── */
check('1a on by default', broShowWanted('') === true);
check('1b ?broshow=0 off', broShowWanted('?broshow=0') === false);
check('1c ?broshow=1 on', broShowWanted('?broshow=1') === true);

/* ── 2. the bro ── */
/* the card measured on a 390 x 844 phone (2026-12-11, the default look): 122 x 176, the pill 22 and a 2 px gap */
const CW = 122, CH = 176;
const bodyH = CH - BRO_SHOW.PILL_H - 2;
const m = broShowInfo(CW, bodyH);
/* the card of v2.3.7115 with no sheet (the bro the whole width) and with one (beside the column): its square */
const OLD_TABS = 20;
const oldNone = midCardBox(CW, CH - OLD_TABS - 2, false), oldCol = midCardBox(CW, CH - OLD_TABS - 2, true);
const oldSize = (b) => Math.floor(Math.min(b.top, b.fig / 0.52));
check('2a larger than the card before drew him (no sheet)', m.size >= 1.15 * oldSize(oldNone), { now: m.size, was: oldSize(oldNone) });
check('2b larger than the card before drew him (beside the column)', m.size >= 1.15 * oldSize(oldCol), { now: m.size, was: oldSize(oldCol) });
/* his head starts about 17% down the square: it must stay under the pill's top (the square rises at most
   HEADROOM of itself, inside the pill's room) */
check('2c the square rises over the stage no further than the pill and its gap', m.lift <= BRO_SHOW.PILL_H + 2, m);
check('2d his head (17% down the square) starts inside the stage', 0.17 * m.size >= m.lift - 1, m);
check('2e the square sinks no further than his feet\'s clear (4.5%)', m.sink <= 0.045 * m.size && m.sink <= BRO_SHOW.SINK_MAX, m);
check('2f never wider than the card', m.figW <= CW && Math.round(m.size * BRO_SHOW.FIG_W) <= CW, m);
check('2g the stage and the row fill the body (no heading)', m.stage + m.row + m.gap === bodyH && m.head === undefined, { m, bodyH });
check('2h the shadow under him, no wider than the card', m.shadow.w <= CW && m.shadow.w > m.figW * 0.9 && m.shadow.h >= 4, m.shadow);
for (const [w, h] of [[98, 120], [116, 150], [122, 152], [150, 170], [276, 160], [300, 260], [40, 30], [0, 0]]) {
  const b = broShowInfo(w, h);
  const nums = [b.stage, b.size, b.figW, b.lift, b.sink, b.row, b.gap, b.shadow.w, b.shadow.h];
  check(`2i ${w}x${h}: every number whole, none negative`, nums.every((n) => isWhole(n) && n >= 0) && isWhole(b.shadow.bottom), b);
  check(`2j ${w}x${h}: never wider than the card`, b.figW <= Math.max(w, BRO_SHOW.FIG_MIN), b);
  if (h >= 80) check(`2k ${w}x${h}: the head inside (lift within the 17% clear)`, b.lift <= Math.ceil(0.17 * b.size), b);
}
check('2l a wide card: the height holds him, not the width', broShowInfo(300, 160).size === Math.floor(broShowInfo(300, 160).stage / (1 - BRO_SHOW.HEADROOM - BRO_SHOW.FEET)));

/* ── 3. the list ── */
check('3a the doors in the mockup\'s order, then Life skills', JSON.stringify(BRO_SHOW.LIST) === JSON.stringify(['character', 'sword', 'bow', 'staff', 'life']));
for (const h of [60, 120, bodyH, 200, 300]) {
  const L = broShowList(h);
  const n = BRO_SHOW.LIST.length;
  if (h >= n * BRO_SHOW.LIST_ROW_MIN + (n - 1)) check(`3b ${h}: the rows fit the body`, n * L.rowH + (n - 1) * BRO_SHOW.LIST_LINE <= h, { h, L });
  check(`3c ${h}: a row no taller than the most`, L.rowH <= BRO_SHOW.LIST_ROW_MAX, L);
  check(`3d ${h}: the picture fits its row`, L.icon <= L.rowH && L.icon >= Math.min(12, L.rowH), L);
}
check('3e the phone\'s list: rows a thumb can take (24 px at least)', broShowList(bodyH).rowH >= 24, broShowList(bodyH));
for (const [w, h] of [[168, 34], [140, 30], [300, 40]]) {
  const f = broShowStrip(w, h);
  check(`3f sideways ${w}x${h}: the five squares fit`, f.side * 5 + f.gap * 4 <= w && f.side <= h && f.side > 0, f);
}

/* ── 4. where back goes ── */
let s = oneBroTo(ONE_BRO_START, { tab: 'skills' });
s = oneBroTo(s, { open: { kind: 'weapon', cat: 'bow', tab: 'skills' } });
check('4a a weapon from the list stays on Skills', s.tab === 'skills' && s.page && s.page.kind === 'weapon' && s.page.cat === 'bow', s);
s = oneBroTo(s, { back: true });
check('4b back: the list', s.tab === 'skills' && s.page === null, s);
s = oneBroTo(s, { open: { kind: 'character' } });
check('4c Character is a page of Skills', s.tab === 'skills' && s.page && s.page.kind === 'character', s);
check('4d the same page again: the same object', oneBroTo(s, { open: { kind: 'character' } }) === s);
s = oneBroTo(s, { back: true });
s = oneBroTo(s, { open: { kind: 'lifeskills' } });
check('4e Life skills is a page of Skills', s.tab === 'skills' && s.page && s.page.kind === 'lifeskills', s);
s = oneBroTo(s, { open: { kind: 'life', key: 'fishing' } });
check('4f a skill from it keeps it to go back to', s.page.kind === 'life' && s.page.key === 'fishing' && s.page.up && s.page.up.kind === 'lifeskills', s);
check('4g frozen', Object.isFrozen(s) && Object.isFrozen(s.page));
s = oneBroTo(s, { back: true });
check('4h back: the ten', s.tab === 'skills' && s.page && s.page.kind === 'lifeskills', s);
s = oneBroTo(s, { back: true });
check('4i back again: the list', s.tab === 'skills' && s.page === null, s);
let t = oneBroTo(ONE_BRO_START, { open: { kind: 'weapon', cat: 'staff' } });
check('4j a weapon from Info opens on Info (as before)', t.tab === 'info' && t.page.cat === 'staff');
t = oneBroTo(t, { back: true });
check('4k back: Info', t.tab === 'info' && t.page === null);
t = oneBroTo(ONE_BRO_START, { open: { kind: 'life', key: 'mining' } });
check('4l a life skill opened elsewhere has nothing to go back to but its tab', t.tab === 'skills' && !t.page.up && oneBroTo(t, { back: true }).page === null);
check('4m a weapon\'s tab that is no tab: Info', oneBroTo(ONE_BRO_START, { open: { kind: 'weapon', cat: 'bow', tab: 'zzz' } }).tab === 'info');
check('4n the pill takes you to the list from any page', oneBroTo(oneBroTo(s, { open: { kind: 'character' } }), { tab: 'skills' }).page === null);

/* ── 5. ELO, ATK and DEF at the bro's left ── */
const ms = broShowInfo(CW, bodyH, true);
check('5a the bro as tall beside the column as with none, on the phone', ms.size === m.size, { with: ms.size, without: m.size });
check('5b the column and the bro share the width: his body never under a number',
  ms.col + ms.gap <= ms.figLeft + Math.ceil(BRO_SHOW.CLEAR_SIDE * ms.figW) && ms.figLeft + ms.figW <= CW, ms);
/* the widest number at the column's size, in the fallback font (the wider), inside the column */
check('5c the widest number ("12.4K") fits the column', Math.ceil(BRO_SHOW.NUM_PER_PX * ms.font) + 2 <= ms.col && sheetNum(12400) === '12.4K', { col: ms.col, font: ms.font });
check('5d the numbers large on the phone (14 px or more)', ms.font >= 14, ms.font);
check('5e the three blocks fit the stage', 3 * (BRO_SHOW.LABEL_H + Math.ceil(ms.font * 1.05) + BRO_SHOW.COL_PAD - 1) <= ms.stage, ms);
for (const [w, h] of [[98, 120], [116, 140], [122, 152], [276, 160], [60, 80]]) {
  const b = broShowInfo(w, h, true);
  check(`5f ${w}x${h}: never under the floor, the bro inside the card`, b.font >= BRO_SHOW.FONT_MIN && b.figLeft + b.figW <= Math.max(w, b.figW) && b.figLeft >= 0, b);
  check(`5g ${w}x${h}: his body clear of the column`, b.figLeft + Math.ceil(BRO_SHOW.CLEAR_SIDE * b.figW) >= b.col + b.gap || b.figW >= w, b);
  check(`5h ${w}x${h}: the shadow under him, inside the card`, b.shadow.left >= 0 && b.shadow.left + b.shadow.w <= w, b.shadow);
}
check('5i no sheet: no column, the bro centred', broShowInfo(CW, bodyH, false).col === 0 && Math.abs(m.figLeft - (CW - m.figW) / 2) <= 1, m);
const CARD = src('src/ui/mobile/dash/OneBroCard.jsx');
const show = CARD.slice(CARD.indexOf('if (SHOW_ON) {'), CARD.indexOf("} else if (st.page && st.page.kind === 'weapon')"));
const infoPart = show.slice(show.indexOf("else if (short) {"));
check('5j Info draws the three (a column upright, a row sideways) and they light what feeds them',
  /<StatStack row=\{row\}[^>]*onTap=\{tapStat\}/.test(infoPart) && /<StatBadges row=\{row\} inline onTap=\{tapStat\}/.test(infoPart) && /<LitPoints /.test(infoPart));
const charPage = CARD.slice(CARD.indexOf('function CharacterPage'), CARD.indexOf('function LifeSkillsPage'));
check('5k Character\'s page: the body\'s stats, not the three again', /BODY_ROWS/.test(charPage) && !/StatColumn|StatStack|StatBadges/.test(charPage));
check('5l Character\'s Points opens the shared lane', /openPoints\(SHARED_LANE_KEY\)/.test(charPage));
for (const k of ['oneBro.character', 'oneBro.lifeSkills', 'oneBro.characterAria', 'oneBro.lifeSkillsAria', 'oneBro.lifeSkillsAriaNew', 'oneBro.points']) {
  check('5m the words: ' + k, typeof SAY[k] === 'string' && SAY[k].length > 0);
}
check('6h no "Weapon levels" heading (the owner: "Skip adding the "weapon levels" text")', !('oneBro.weaponLevels' in SAY) && !/WeaponHead|weaponLevels/.test(CARD));

/* ── 6. the weapons' pictures large (the owner: "just enlargen the 3 primary weapon skill icons") ── */
check('6a the row takes the heading\'s room: 22 + 13 + 2', BRO_SHOW.ROW_H === 37, BRO_SHOW.ROW_H);
check('6b the bro as tall as with the heading (the stage unchanged)', m.stage === bodyH - 13 - 22 - 2 * 2, { stage: m.stage, bodyH });
const lv = broShowLevels(CW, m.row, 3);
check('6c the phone: the picture gets the full 37 px of the row', lv.pic === 37 && lv.font >= 12, lv);
for (const [w, h] of [[122, 37], [135, 33], [132, 30], [98, 37], [76, 22], [300, 37], [60, 20], [40, 14], [152, 14], [0, 0]]) {
  const L = broShowLevels(w, h, 3);
  const cell = Math.max(0, Math.floor((w - 2) / 3));
  check(`6d ${w}x${h}: the picture fills its square, the level never under 11 px`,
    L.pic === Math.min(h, cell) && L.font >= BRO_SHOW.FONT_MIN && Object.values(L).every(isWhole), L);
  check(`6e ${w}x${h}: the picture and badge share a frame inside the button`,
    L.width >= L.pic && L.width <= cell && L.height >= L.pic && L.height <= h && L.badgeH <= Math.max(0, L.height - 2), L);
}
const wide = broShowLevels(300, 37);
check('6f a wide row: the corner badge still overlaps the picture', wide.width - wide.pic < wide.font, wide);
check('6g the card draws the row at the card\'s width, upright and sideways', /<ShowLevels R=\{R\} h=\{m\.row\} w=\{cw\} \/>/.test(CARD) && /<ShowLevels R=\{R\} h=\{rowH\} w=\{Math\.max\(0, cw - fw - 6\)\} \/>/.test(CARD));

/* ── 7. v2.3.7281: the weapons lying level, no lines (the owner: "remove the visible separators and turn all of
   the icons horizontal so there's more room for the number") ── */
check('7a on by default', flatLevelsWanted('') === true);
check('7b ?flatlevels=0 brings #2669 back', flatLevelsWanted('?flatlevels=0') === false);
/* the rows the five devices draw (measured 2026-12-16 at the default look): upright phone, 320 phone, the
   sideways left panel (30 + its line's 7 and gap's 3), a narrow left panel, tablet, desktop, laptop, the
   short sideways band, a shorter one, nothing */
const ROWS = [[122, 37], [96, 37], [114, 40], [84, 40], [255, 37], [261, 37], [162, 37], [180, 28], [150, 18], [0, 0]];
for (const [w, h] of ROWS) {
  const L = broShowFlat(w, h, 3);
  const cell = Math.floor(w / 3);
  check(`7c ${w}x${h}: three cells share the row, nothing between`, L.cell === cell && 3 * L.cell <= w && w - 3 * L.cell < 3, L);
  check(`7d ${w}x${h}: every number whole, the level never under 11 px`, Object.values(L).filter((v) => typeof v === 'number').every(isWhole) && L.font >= BRO_SHOW.FONT_MIN, L);
  if (!w) continue;
  if (L.mode === 'stack') {
    check(`7e ${w}x${h}: stacked, the band over the plate, the two apart, inside the cell`,
      h >= FLAT.STACK_MIN && L.bandH + FLAT.AIR + L.plateH <= h && L.bandW <= cell - 2 * FLAT.EDGE && L.plateW <= cell, L);
  } else {
    check(`7e ${w}x${h}: side by side, the band left of the plate, the two apart, inside the cell`,
      h < FLAT.STACK_MIN && L.bandW + FLAT.AIR + L.plateW + 2 * FLAT.EDGE <= cell && L.bandH <= h && L.plateH <= h, L);
  }
  /* "100" in the plate: three digits fit at this size (the plate is sized for them, so 1 and 12 are as large) */
  check(`7f ${w}x${h}: "100" fits its plate at the one size`, Math.ceil(3 * FLAT.DIGIT_PER_PX * L.font) + 2 * FLAT.PAD + FLAT.RIM <= L.plateW || L.font === BRO_SHOW.FONT_MIN, L);
  for (const cat of ['sword', 'bow', 'staff']) {
    const a = broShowArt(cat, L.bandW, L.bandH);
    check(`7g ${w}x${h} ${cat}: the turned art inside its band`, a.w <= L.bandW && a.h <= L.bandH && [a.w, a.h, a.size, a.left, a.top].every(isWhole), { L, a });
  }
}
/* more room for the number: larger than #2669's badge on every row it drew */
/* [the row's width, its height now, its height under #2669] (the side panel's row was 30 under its line) */
for (const [w, h, oldH] of [[122, 37, 37], [114, 40, 30], [255, 37, 37], [261, 37, 37], [162, 37, 37]]) {
  const now = broShowFlat(w, h).font, before = broShowLevels(w, oldH).font;
  check(`7h ${w}x${h}: the number larger than #2669's (${before} px)`, now > before, { now, before });
}
const ph = broShowFlat(122, 37);
check('7i the phone: 18 px numbers, a 36 px sword lying level, its band 16 px', ph.mode === 'stack' && ph.font === 18 && broShowArt('sword', ph.bandW, ph.bandH).w === 36 && ph.bandH === 16, ph);
/* the band is the sword's: the near-square bow never outgrows it, the staff never outlengths it */
for (const [w, h] of [[96, 37], [255, 37]]) {
  const L = broShowFlat(w, h), sw = broShowArt('sword', L.bandW, L.bandH);
  check(`7j ${w}x${h}: the bow no taller than the band the sword sets, the staff no longer than the sword`,
    broShowArt('bow', L.bandW, L.bandH).h <= sw.h + 1 && broShowArt('staff', L.bandW, L.bandH).w <= sw.w, { L, sw });
}
/* each file is drawn on the diagonal, point to the upper right: turned, its drawn part lies level (wider than
   tall), the bow's near square (its arc across the arrow) */
check('7k the sword and the staff lie level once turned', FLAT_ART.sword[0] > 2 * FLAT_ART.sword[1] && FLAT_ART.staff[0] > 3 * FLAT_ART.staff[1]);
const FL = CARD.slice(CARD.indexOf('function FlatLevels'), CARD.indexOf('function ShowLevels'));
check('7l the card turns each file 45 degrees, no new art', /transform: 'rotate\(45deg\)'/.test(FL) && /src=\{s\.iconSrc\}/.test(FL));
check('7m nothing drawn between the cells (no line element, no border)', !/SHOW\.line|width: 1,|borderLeft|borderRight/.test(FL));
check('7n the whole cell one button to its Points', /<button key=\{cat\}/.test(FL) && /onClick=\{stop\(\(\) => openWeaponChip\(cat\)\)\}/.test(FL) && (FL.match(/<button/g) || []).length === 1);
check('7o the sideways panel draws no line over the weapons, its room the weapons\'', /m\.line && !FLAT_ON \?/.test(CARD) && /const levH = FLAT_ON && m\.line \? m\.lev \+ m\.line \+ m\.gap : m\.lev;/.test(CARD));
check('7p ShowLevels hands over to FlatLevels while on', /if \(FLAT_ON\) return <FlatLevels R=\{R\} h=\{h\} w=\{w\} \/>;/.test(CARD));

console.log(`bro-show: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
