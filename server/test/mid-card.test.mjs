/* ═══ v2.3.7113: THE BRO TAB'S MIDDLE CARD AS THE OWNER'S MOCKUP (src/game/midCard.js) ═══
 *
 * The owner, 2026-12-08, with a picture of the band: "Change layout of middle
 * lane to match this mockup".  This suite imports nothing from server/src: it
 * tests the page's own rules and does not deploy.
 *
 *   1. THE SWITCH: on by default; `?midcard=0` off; its row in the switches'
 *      table;
 *   2. THE BOX: on a 390 phone's card (116 x 132) the numbers are 14 px, the
 *      column leaves the bro at least FIG_MIN, the bro's own body clear of the
 *      column, the bro's height + the line + the weapons' row fits the room;
 *      v2.3.7115: on the owner's phone (117 x 154) the bro is as tall as the
 *      room, his box under the column by its clear quarter;
 *      a narrower card shrinks the numbers before the bro, never under the
 *      owner's 11 px floor; no ELO row: the bro takes the whole width; nonsense
 *      (NaN, negative, a string) is a box of whole, non-negative numbers;
 *   3. THE CARD draws it: upright Info with the switch on is the column, the
 *      bro and the weapons' row, with no name line in that branch; the column
 *      and the row keep the hooks the tests and statTap read; sideways and
 *      `?midcard=0` keep today's badges. */
import { readFileSync } from 'node:fs';
import { midCardWanted, midCardBox, midCardFont, MID_CARD } from '../../src/game/midCard.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const whole = (b) => Object.values(b).every((v) => Number.isInteger(v) && v >= 0);

/* ── 1. the switch ── */
check('1a on by default', midCardWanted('') === true && midCardWanted('?lane=full') === true);
check('1b ?midcard=0 off', midCardWanted('?midcard=0') === false);
check('1c its row in the switches\' table', /name: '\?midcard'/.test(src('tools/guards/lib/switches.mjs')));

/* ── 2. the box ── */
{
  const b = midCardBox(116, 132);
  check('2a a 390 phone: 14 px numbers', b.font === 14, b);
  /* v2.3.7115 (the owner, the live card beside the mockup): the bro as tall as the room, his own body clear */
  const body = (x, w) => x.fig > 0 && w - MID_CARD.BODY_SPAN * x.fig >= x.col + x.gap - 0.5;
  check('2b the bro\'s own body is clear of the column (his box under it by its clear quarter at most)', body(b, 116), b);
  const live = midCardBox(117, 154);
  check('2b2 the owner\'s phone (117 x 154): the bro as tall as the room (box = 52% of it), clear of the numbers',
    live.fig === Math.round(live.top * MID_CARD.FIG_ASPECT) && body(live, 117) && live.fig + live.col > 117, live);
  check('2c the bro keeps its floor', b.fig >= MID_CARD.FIG_MIN, b);
  check('2d the bro, the line and the row fit the room', b.top + b.gap + b.line + b.gap + b.row <= 132, b);
  check('2e the column is the measured width of its widest row at that size', b.col === MID_CARD.COL_AT[14], b);
  const n = midCardBox(100, 132);
  check('2f a narrower card shrinks the numbers first', n.font < 14 && n.font >= MID_CARD.FONT_MIN && n.fig >= MID_CARD.FIG_MIN && body(n, 100), n);
  const tiny = midCardBox(60, 40);
  check('2g never under the owner\'s 11 px floor', midCardFont(10) === 11 && tiny.font === 11 && whole(tiny), tiny);
  const none = midCardBox(116, 132, false);
  check('2h no ELO row: the bro takes the whole width', none.col === 0 && none.fig === 116, none);
  const wide = midCardBox(260, 200);
  check('2i a computer\'s wide card: the numbers stop at 14, the bro as tall as the room', wide.font === 14 && wide.fig === Math.round(wide.top * MID_CARD.FIG_ASPECT) && body(wide, 260), wide);
  const junk = [midCardBox(NaN, 'x'), midCardBox(-50, -9), midCardBox(undefined, undefined, true)];
  check('2j nonsense is a box of whole, non-negative numbers', junk.every(whole), junk);
  check('2k a 375 phone still 14 px', midCardBox(111, 130).font === 14, midCardBox(111, 130));
}

/* ── 3. the card ── */
{
  const card = src('src/ui/mobile/dash/OneBroCard.jsx');
  const i0 = card.indexOf('} else if (MID_CARD_ON) {');
  const i1 = card.indexOf('} else {', i0);
  const mid = i0 >= 0 && i1 > i0 ? card.slice(i0, i1) : '';
  check('3a the switch read once, the branch upright only (after the short one)', /const MID_CARD_ON = midCardWanted\(\);/.test(card)
    && card.indexOf('else if (short)') >= 0 && card.indexOf('else if (short)') < i0, { i0 });
  check('3b the branch: the column, the bro, the line, the weapons\' row or the lit points', /<StatColumn row=\{row\}/.test(mid)
    && /\{figure\(m\.fig, m\.top\)\}/.test(mid) && /background: COL\.divider/.test(mid) && /<LevelRow R=\{R\}/.test(mid) && /<LitPoints feeds=\{feeds\}/.test(mid));
  check('3c no name line in the mockup\'s branch', !/nameLine\(/.test(mid));
  check('3c2 the bro at the card\'s right edge, the column drawn above him (v2.3.7115)', /data-onebro-fig="1" style=\{\{ position: 'absolute', right: 0, bottom: 0, width: m\.fig, height: m\.top \}\}/.test(mid)
    && /position: 'relative', zIndex: 1, width: m\.col/.test(mid) && mid.indexOf('data-onebro-fig') < mid.indexOf('<StatColumn'));
  check('3d sizes from the box, never measured', /midCardBox\(cw, bodyH, !!row\)/.test(mid) && !/getBoundingClientRect|clientWidth|offsetWidth/.test(mid));
  const lr = card.slice(card.indexOf('function LevelRow'), card.indexOf('function WeaponPage'));
  check('3e the weapons\' row keeps the chips\' hooks and passes the tapped weapon', /data-onebro-chip=\{cat\}/.test(lr) && /data-lv=\{lvl\}/.test(lr)
    && /'data-xpbar': k\.p3cat/.test(lr) && /onClick=\{stop\(\(\) => openWeaponChip\(cat\)\)\}/.test(lr) && /data-onebro-dot=\{cat\}/.test(lr));
  const route = card.slice(card.indexOf('function openWeaponChip('), card.indexOf('function chipStates('));
  check('3e2 the tapped weapon opens its Points tab', /if \(pointsTraining\) openPoints\(cat\)/.test(route));
  check('3e3 ?pointstraining=0 keeps the weapon page', /else oneBroBus\.go\(\{ open: \{ kind: 'weapon', cat \} \}\)/.test(route));
  check('3f the weapons\' row draws no XP bar (the mockup)', !/<Thin /.test(lr));
  const badges = src('src/ui/mobile/dash/StatBadges.jsx');
  const col = badges.slice(badges.indexOf('function ColRow'), badges.indexOf('/* a point\'s picture and word'));
  check('3g the column keeps the badges\' hooks (statTap\'s "a tap elsewhere", the tests)', /'data-stat-badge': kind/.test(col)
    && /data-stat-badges=\{row\.style\}/.test(col) && /data-stat-column="1"/.test(col) && /onTap\(kind\)/.test(col));
  check('3h the column never opens Points itself', !/openPoints|heroSectionBus|dashboardPanelBus/.test(col));
  /* v2.3.7116 (card OG part 42): + the showcase's Info, sideways (ELO, ATK and DEF a row beside the bro) */
  check('3i sideways and ?midcard=0 keep today\'s badges', (card.match(/<StatBadges /g) || []).length === 3);
  check('3j the floor: nothing in the column under 11 px', !/fontSize: (?:[0-9]|10)\b/.test(col));
}

console.log(`mid-card: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
