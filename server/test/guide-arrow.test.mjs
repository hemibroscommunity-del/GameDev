/* A BIG ARROW SHOWS WHERE TO GO, THE FIRST TIME -- v2.3.3925 (src/ui/guideArrow.js).
 *
 * The owner, 2026-11-02: "The first time you get handed a weapon put an arrow
 * pointing to either the bag dashboard button or the weapon if the dashboard
 * is already open ... Also the first time you level up and have enough points
 * to allocate ... that same big arrow."  Its rules, run here in node:
 *   1. the weapon lesson: wanted while the first quest's sword or shield
 *      waits in the bag; done once worn or after WEAPON_MS shown;
 *   2. its targets are the glow's (gearFlash): the fold handle while folded,
 *      the Gear button while the bag is off the screen, else the tiles;
 *   3. the points lesson: wanted at the first points (pointsTipWanted); its
 *      targets the Points tab, then Character, then the fold handles; done
 *      once a point is placed or after POINTS_MS shown;
 *   4. the words: "Tap ..." on a phone, "Click ..." on a computer;
 *   5. a character that started again is owed each lesson once more;
 *   6. only the stable hooks are aimed at, and QuestCoach mounts it. */
import * as G from '../../src/ui/guideArrow.js';
import { readFileSync } from 'fs';

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const handed = { _quests: { tut_1: 'active' }, weaponStash: [{ type: 'sword' }], shieldStash: [{ name: 'Buckler' }], weapon: null, shield: null };
const worn = { _quests: { tut_1: 'active' }, weaponStash: [], shieldStash: [], weapon: { type: 'sword' }, shield: { name: 'Buckler' } };
const fresh = { _quests: {}, weaponStash: [], shieldStash: [] };

/* 1 */
check('1a no weapon handed over: not wanted', G.guideState('weapon', fresh, null, 0, 0).want === false);
check('1b the sword and shield in the bag: wanted, not done', G.guideState('weapon', handed, null, 0, 0).want === true && G.guideState('weapon', handed, null, 0, 0).done === false);
check('1c worn after it showed: done', G.guideState('weapon', worn, null, 500, 0).done === true);
check('1d still unworn after WEAPON_MS shown: done', G.WEAPON_MS === 60000 && G.guideState('weapon', handed, null, G.WEAPON_MS, 0).done === true);
check('1e the bow and the staff later are not its business', G.weaponWants({ _quests: { tut_1: 'turnedIn' }, weaponStash: [{ type: 'bow' }], weapon: { type: 'sword' }, shield: {} }).bow === false);

/* 2 */
const shownSet = (list) => (sel) => list.includes(sel);
check('2a folded: the fold handles', G.guideTargets('weapon', handed, shownSet(['[data-dash-fold="min"]'])).join() === '[data-dash-fold="min"],[data-land-fold="min"]');
check('2b open, bag off screen: the Gear (dashboard) button', G.guideTargets('weapon', handed, shownSet([])).join() === '[data-nav="dashboard"]');
check('2c open, tiles showing: the weapon\'s tiles', G.guideTargets('weapon', handed, shownSet(['[data-gear="sword"]'])).includes('[data-gear="sword"]'));

/* 3 */
const p3 = (pool, shared, alloc) => ({ _quests: { tut_1: 'active' }, prog3: { pool, shared, alloc: alloc || {} } });
check('3a points waiting, none placed, calm: wanted', G.guideState('points', p3(2, 1), { lastDamageTaken: 0, _dealtAt: 0 }, 0, Date.now()).want === true);
check('3b a point placed: done', G.guideState('points', p3(1, 1, { hp: 1 }), {}, 300, Date.now()).done === true);
check('3c2 inside the Points window (v2.3.4172: over the Bro card) no arrow', G.guideTargets('points', p3(1, 1), (s) => s === '[data-bro-popup="Build"]').length === 0);
check('3c the targets, the Points tab first', G.guideTargets('points', p3(1, 1), () => false)[0] === '[data-section="Build"]' && G.guideTargets('points', p3(1, 1), () => false)[1] === '[data-nav="dashboard"]' /* v2.3.6932: the one Bro tab's button (card OG part 12) */);
check('3d kept for later: done after POINTS_MS shown', G.guideState('points', p3(2, 1), {}, G.POINTS_MS, Date.now()).done === true);

/* 4 */
check('4a a phone reads Tap, a computer Click', /^Tap/.test(G.guideWords('weapon', '[data-dash-fold="min"]', false)) && /^Click/.test(G.guideWords('weapon', '[data-dash-fold="min"]', true)));
check('4b the Points tab and Character have their own words', G.guideWords('points', '[data-section="Build"]', false) === 'Tap Points' /* v2.3.4172: the Bro card's Points row */ && /Bro/.test(G.guideWords('points', '[data-nav="hero"]', false)) && /Bro/.test(G.guideWords('points', '[data-nav="dashboard"]', false)) /* v2.3.6932 */);

/* 5 */
check('5a a character that never took the first quest is owed the weapon lesson again', G.guideOwedAgain(fresh).includes('weapon'));
check('5b ...and one with no points ever, the points lesson', G.guideOwedAgain({ _quests: { tut_1: 'active' }, prog3: { pool: 0, shared: 0, alloc: {} } }).filter((x) => x !== 'swap' && x !== 'forge' && x !== 'combat').join() === 'points');   /* v2.3.4130: and swap, the first quest not handed in */
check('5b2 saving all six flexible points never resets the first lesson',
  !G.guideOwedAgain({ prog3: { pool: 0, shared: 0, free: 6, freeBy: { bow: 6 }, alloc: {} } }).includes('points'));
check('5c a character with points waiting or placed is owed nothing', G.guideOwedAgain(p3(2, 1)).filter((x) => x !== 'swap' && x !== 'forge' && x !== 'combat').length === 0 && G.guideOwedAgain(p3(0, 0, { hp: 1 })).filter((x) => x !== 'swap' && x !== 'forge' && x !== 'combat').length === 0);   /* v2.3.4130: swap is owed by the first quest alone */

/* 7: v2.3.4130 -- the swap lesson, at the weapon pill, only after the first
   quest's hand-in and a second weapon in hand */
const twoBefore = { _quests: { tut_1: 'active' }, weapon: { type: 'sword' }, rangedWeapon: { type: 'bow' } };
const oneAfter = { _quests: { tut_1: 'turnedIn' }, weapon: { type: 'sword' }, weaponStash: [{ type: 'bow' }, { type: 'staff' }] };
const twoAfter = { _quests: { tut_1: 'turnedIn' }, weapon: { type: 'sword' }, rangedWeapon: { type: 'bow' }, activeSlot: 'melee' };
check('7a two weapons before the hand-in: not wanted', G.guideState('swap', twoBefore, null, 0, 0).want === false);
check('7b handed in, the new weapons still in the bag: not wanted (an empty well is nothing to switch to)', G.guideState('swap', oneAfter, null, 0, 0).want === false);
check('7c handed in and a second weapon in hand: wanted, not done', G.guideState('swap', twoAfter, null, 0, 0, null).want === true && G.guideState('swap', twoAfter, null, 0, 0, null).done === false);
check('7d switched once since it showed: done', G.guideState('swap', Object.assign({}, twoAfter, { activeSlot: 'ranged' }), null, 400, 0, 'melee').done === true
  && G.guideState('swap', twoAfter, null, 400, 0, 'melee').done === false);
check('7e left alone: done after SWAP_MS shown', G.SWAP_MS === 10000 && G.guideState('swap', twoAfter, null, G.SWAP_MS, 0, 'melee').done === true);
check('7f desktop and floating controls keep the compact weapon pill', G.guideTargets('swap', twoAfter, shownSet(['[data-weapon-pill]'])).join() === '[data-weapon-pill]');
const padSwap = G.guideTargets('swap', twoAfter, shownSet(['[data-weapon-pill][data-pad]']));
check('7f2 the controller targets only usable alternatives, giving the upper staff priority',
  padSwap.length === 2 && padSwap[0] === padSwap[1] + '[data-wpill-slot="staff"]'
    && padSwap[1] === '[data-pad-well][data-wpill-owned="1"][data-wpill-on="0"]', padSwap);
check('7g its words: a phone taps, a computer clicks or presses 1 2 3',
  G.guideWords('swap', '[data-weapon-pill]', false) === 'Tap a weapon to switch' && G.guideWords('swap', '[data-weapon-pill]', true) === 'Click a weapon or press 1 2 3');
check('7h owed again while the first quest is not handed in, never after', G.guideOwedAgain(twoBefore).includes('swap') && !G.guideOwedAgain(twoAfter).includes('swap'));
check('7i the swap lesson comes after the weapon lesson, before the points (the Mayor last, v2.3.4106; v2.3.4343: the harvest pad first, CLOSE and the combat tip before him)', /for \(const id of \['harvest', 'weapon', 'swap', 'forge', 'points', 'combat', 'close', 'mayor'\]\)/.test(readFileSync(new URL('../../src/ui/guideArrow.js', import.meta.url), 'utf8')));

/* 6 */
const src = readFileSync(new URL('../../src/ui/guideArrow.js', import.meta.url), 'utf8');
const coach = readFileSync(new URL('../../src/ui/mobile/QuestCoach.jsx', import.meta.url), 'utf8');
/* v2.3.4196: the forge quest's tab */
check('8a forge: wanted while smith_2 is active and unforged, not after', G.forgeWanted({ _quests: { smith_2: 'active' } }) === true && G.forgeWanted({ _quests: { smith_2: 'active' }, _questKills: { smith_2: 1 } }) === false && G.forgeWanted({ _quests: { smith_2: 'turnedIn' } }) === false);
check('8b forge: points at the Forge tab, nothing when it is the open tab', G.guideTargets('forge', {}, () => false)[0] === '[data-smithy-tab="forge"]' && G.guideTargets('forge', {}, (s) => /data-on/.test(s)).length === 0);
for (const tab of ['Armor', 'Forge']) {
  const sel = '[data-smithy-tab="' + tab.toLowerCase() + '"]';
  const target = G.guideTargets('forge', {}, shownSet([sel]))[0];
  check('8c the hint names the ' + tab + ' tab it points at on both devices',
    target === sel && G.guideWords('forge', target, false) === 'Tap ' + tab
      && G.guideWords('forge', target, true) === 'Click ' + tab
      && G.guideTargets('forge', {}, shownSet([sel, sel + '[data-on="1"]'])).length === 0);
}
check('6a body-level, no pointer events, no CSS filter, ?guidearrow=0, the per-character key in try/catch',
  /document\.body\.appendChild\(el\)/.test(src) && /pointerEvents = 'none'/.test(src) && !/\.filter\s*=/.test(src)
    && /sw\('guidearrow'\)/.test(src) && /'bt_guideArrow:'/.test(src) && /try \{ const v = JSON\.parse\(localStorage\.getItem/.test(src));
check('6b QuestCoach mounts it', /return startGuideArrow\(/.test(coach));

// The downward SVG's ray must still meet the button after clamping, or
// Mayor Bro after the controller or camera moves the arrow away from him.
for (const [side, x, y, left, top] of [['above', 16, 574, 2, 512], ['below', 418, 56, 372, 62], ['left', 150, 275, 88, 222]]) {
  const r = { left: side === 'left' ? x : x - 14, top: y - (side === 'left' ? 14 : side === 'below' ? 28 : 0), width: 28, height: 28 };
  const a = G.guideAim(r, side, left, top);
  const dx = x - (left + 28), dy = y - (top + 28), distance = Math.hypot(dx, dy);
  check('9 ' + side + ' aims at its target after placement', a.x === x && a.y === y
    && Math.abs(-Math.sin(a.angle) * distance - dx) < 1e-6 && Math.abs(Math.cos(a.angle) * distance - dy) < 1e-6, a);
}

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('all passed');
