/* ═══ v2.3.6933: ELO, ATK AND DEF ON THE SCREEN (card OG part 13; src/game/sheetDraw.js) ═══
 *
 * The owner, 2026-12-01: "I like the concept of ATK and DEF and ELO"; "yes make elo be your strength number".
 * This suite imports nothing from server/src: it tests the page's own rules and does not deploy.
 *
 *   1. YOUR OWN: the three of the weapon in hand (a swap changes all three); no sheet, the cap off, or no weapon of
 *      that style: no row (never zeros);
 *   2. A PEER: their best style (the one whose ELO is their power; the first on a tie); a refusal, nothing, or
 *      another player's sheet: no row;
 *   3. A NUMBER: whole with commas, short past 9,999 ("12.4K");
 *   4. THE SCREENS: the card draws the row only from ownRow (no zeros), follows subscribeSheet, ATK and DEF light
 *      what feeds them in place (v2.3.6935, card OG part 15: no Points from a badge; the lit points open it), and no
 *      "% of" line; the inspect asks once an open;
 *   5. THE WORD: Ranks says "ELO" for the number. */
import { readFileSync } from 'node:fs';
import { heldStyle, bestStyle, sheetRow, ownRow, peerRow, sheetNum, eloFrac, STYLE_CAT, STYLE_LANE } from '../../src/game/sheetDraw.js';
import { SAY as LB } from '../../src/data/say/leaderboard.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const SHEET = { v: 1, power: 3100, melee: { atk: 482, def: 1800, elo: 3000 }, bow: { atk: 15, def: 25, elo: 300 }, magic: { atk: 0, def: 0, elo: 0 } };

/* 1. your own */
check('1a the hand -> its style', heldStyle('melee') === 'melee' && heldStyle('ranged') === 'bow' && heldStyle('staff') === 'magic'
  && heldStyle(undefined) === 'melee' && heldStyle('__proto__') === 'melee');
const m = ownRow(SHEET, 'melee', true), b = ownRow(SHEET, 'ranged', true);
check('1b the held weapon\'s three, together', m && m.atk === 482 && m.def === 1800 && m.elo === 3000 && m.cat === 'sword', m);
check('1c a swap changes all three', b && b.atk === 15 && b.def === 25 && b.elo === 300 && b.cat === 'bow', b);
check('1d no weapon of that style: no row (never zeros)', ownRow(SHEET, 'staff', true) === null);
check('1e no sheet, or the cap off: no row', ownRow(null, 'melee', true) === null && ownRow(SHEET, 'melee', false) === null);
check('1f the lanes ATK opens', STYLE_LANE.melee === 'sword' && STYLE_LANE.bow === 'bow' && STYLE_LANE.magic === 'staff' && STYLE_CAT.magic === 'staff');

/* 2. a peer */
const P = { id: 'bp_x', name: 'X', ...SHEET, melee: { atk: 9, def: 9, elo: 900 }, magic: { atk: 7, def: 70, elo: 2900 } };
check('2a their best style', bestStyle(P) === 'magic' && peerRow(P, 'bp_x').elo === 2900 && peerRow(P, 'bp_x').cat === 'staff');
check('2b a tie keeps the first', bestStyle({ melee: { elo: 5 }, bow: { elo: 5 }, magic: { elo: 1 } }) === 'melee');
check('2c a refusal, nothing, another player: no row', peerRow({ id: 'bp_x', refused: 'busy' }, 'bp_x') === null
  && peerRow(null, 'bp_x') === null && peerRow(P, 'bp_y') === null && bestStyle({ melee: { elo: 0 } }) === null);
check('2d nonsense: no row', sheetRow(P, '__proto__') === null && sheetRow(P, 'toString') === null && sheetRow('x', 'melee') === null);

/* 3. a number */
check('3a whole, with commas, short past 9,999', sheetNum(482) === '482' && sheetNum(1800) === '1,800' && sheetNum(9999) === '9,999'
  && sheetNum(12400) === '12.4K' && sheetNum(255000) === '255K' && sheetNum(-3) === '0' && sheetNum('x') === '0',
[sheetNum(1800), sheetNum(12400), sheetNum(255000)]);
check('3b the ELO line fills by its scale', eloFrac(3000) === 0.5 && eloFrac(0) === 0 && eloFrac(99999) === 1);

/* 4. the screens */
const card = src('src/ui/mobile/dash/OneBroCard.jsx');
check('4a the card draws its row from ownRow, follows the sheet on a change', /ownRow\(/.test(card) && /subscribeSheet\(/.test(card) && !/setInterval/.test(card));
/* v2.3.6935 (card OG part 15), the owner: "Make tapping on ATK and DEF instead highlight the items and points
   contributing to that stat instead of taking to points allocation screen" */
const badges = src('src/ui/mobile/dash/StatBadges.jsx');
check('4b ATK and DEF are badges that light in place; Points from the lit points only', /<StatBadges /.test(card) && /onTap=\{tapStat\}/.test(card)
  && /statTapBus\.go\(\{ tap: kind/.test(card) && /data-stat-badge/.test(badges) && /<LitPoints /.test(card)
  && /openLit = \(lane\) => \{ statTapBus\.go\(\{ clear: true \}\); openPoints\(lane\); \}/.test(card)
  /* v2.3.7116 (card OG part 42): + the showcase's Character page, its Points for the shared lane (the mockup:
     "Move detailed attributes and point allocation into Skills"); the badges still open nothing themselves */
  && (card.match(/openPoints\(/g) || []).length === 4);
check('4c no "% of" line', !/%\s*of/i.test(card));
const ins = src('src/ui/mobile/dash/DashInspect.jsx');
check('4d the inspect asks once an open (an effect keyed by the player), follows the sheet', /askSheet\(/.test(ins) && /subscribeSheet\(/.test(ins) && !/setInterval/.test(ins));
check('4e the inspect shows their best style, all nine from the sheet, no "% of"', /peerRow\(/.test(ins) && /sheetGearGrid\(/.test(ins) && !/%\s*of/i.test(ins));

/* 5. the word */
check('5a Ranks says ELO for the number', LB['leaderboard.powerHead'] === 'ELO' && LB['leaderboard.overallFull'] === 'Overall ELO'
  && /ELO/.test(LB['leaderboard.powerHintLine']) && /ELO/.test(LB['leaderboard.powerHintButton']));

console.log(`sheet-draw: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
