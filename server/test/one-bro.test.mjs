/* ═══ v2.3.6924: ONE BRO TAB (card OG part 3; src/game/oneBro.js; `?onebro=0` the two tabs) ═══
 *
 * The owner, 2026-12-01: "I really like the system prototyped here where
 * "bro" is consolidated into one menu ... Also the tab to change views to life
 * skills. The 3 primary skills beneath the character are also good."
 * This suite imports nothing from server/src: it tests the page's own rules
 * and does not deploy.
 *
 *   1. THE SWITCH: on by default; `?onebro=0` off; never under the new frame;
 *   2. THE ROW: Bro's own button leaves, Gear's ('dashboard') stays first;
 *      off, the row as it was;
 *   3. THE CARD'S ONE STATE: the folder tabs, a chip's page (on Info), a life
 *      skill's page (on Skills), back keeps the tab, nonsense changes nothing
 *      (the same object), the store tells its listeners once a change;
 *   4. THE CHIPS are the game's three weapons in its order, the grid the ten
 *      life skills, two by five, each with a short name;
 *   5. NOTHING NEW ON AN ITEM'S CARD: no "% of" line in the card's file. */
import { readFileSync } from 'node:fs';
import { oneBroWanted, oneBroLive, oneBroRail, oneBroRailId, oneBroTo, makeOneBroBus, ONE_BRO_START, ONE_BRO_CHIPS,
  ONE_BRO_GRID, ONE_BRO_MORE, lifeShort, xpFrac } from '../../src/game/oneBro.js';
import { LIFE_SKILLS } from '../../src/data/lifeSkills.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* ── 1. the switch ── */
check('1a on by default', oneBroWanted('') === true);
check('1b ?onebro=0 off', oneBroWanted('?onebro=0') === false);
check('1c ?onebro=1 on', oneBroWanted('?onebro=1') === true);
check('1d live under the former look', oneBroLive(false, '') === true);
check('1e never under the new frame', oneBroLive(true, '') === false);

/* ── 2. the row ── */
const ROW = ['hero', 'quests', 'leaderboard', 'encyclopedia', 'more'];
check('2a Bro\'s own button leaves', JSON.stringify(oneBroRail(ROW, true)) === JSON.stringify(['quests', 'leaderboard', 'encyclopedia', 'more']), oneBroRail(ROW, true));
check('2b off: the row as it was', JSON.stringify(oneBroRail(ROW, false)) === JSON.stringify(ROW));
check('2c Bro\'s pages light the one tab', oneBroRailId('hero', true) === 'dashboard' && oneBroRailId('hero', false) === 'hero' && oneBroRailId('quests', true) === 'quests');
const bd = src('src/ui/mobile/BottomDashboard.jsx');
check('2d the band builds its row through oneBroRail, Gear\'s id kept', /oneBroRail\(RAIL_ORDER, ONE_BRO_ROW\)/.test(bd) && /id: 'dashboard', label: say\(SAY, 'bottomDashboard\.navBro'\)/.test(bd));

/* ── 3. the card's one state ── */
let s = ONE_BRO_START;
check('3a starts on Info, no page', s.tab === 'info' && s.page === null);
s = oneBroTo(s, { tab: 'skills' });
check('3b Skills', s.tab === 'skills' && s.page === null);
const s2 = oneBroTo(s, { tab: 'skills' });
check('3c the same tab again: the same object', s2 === s);
s = oneBroTo(s, { open: { kind: 'weapon', cat: 'bow' } });
check('3d a chip opens its page on Info', s.tab === 'info' && s.page && s.page.kind === 'weapon' && s.page.cat === 'bow', s);
check('3e an unknown weapon changes nothing', oneBroTo(s, { open: { kind: 'weapon', cat: 'axe' } }) === s);
s = oneBroTo(s, { back: true });
check('3f back keeps the tab', s.tab === 'info' && s.page === null);
check('3g back with no page: the same object', oneBroTo(s, { back: true }) === s);
s = oneBroTo(s, { open: { kind: 'life', key: 'fishing' } });
check('3h a life skill opens on Skills', s.tab === 'skills' && s.page && s.page.key === 'fishing');
s = oneBroTo(s, { tab: 'info' });
check('3i a folder tab closes the page', s.tab === 'info' && s.page === null);
check('3j nonsense changes nothing', oneBroTo(s, { tab: 'gear' }) === s && oneBroTo(s, null) === s && oneBroTo(s, { open: { kind: 'x' } }) === s);
check('3k a bad state reads as the start', oneBroTo({ tab: 'zzz' }, {}) === ONE_BRO_START);
check('3l reset', oneBroTo(s, { reset: true }) === ONE_BRO_START);
check('3m the state is frozen', Object.isFrozen(oneBroTo(ONE_BRO_START, { open: { kind: 'weapon', cat: 'sword' } })));
const bus = makeOneBroBus();
let told = 0;
const off = bus.subscribe(() => { told++; });
bus.go({ tab: 'skills' }); bus.go({ tab: 'skills' }); bus.go({ open: { kind: 'life', key: 'mining' } });
check('3n the store tells once a change', told === 2 && bus.state.page.key === 'mining', { told, st: bus.state });
off(); bus.go({ back: true });
check('3o unsubscribed: told no more', told === 2 && bus.state.page === null);

/* ── 4. the chips and the grid ── */
check('4a the chips: Sword, Bow, Staff (the game\'s order)', JSON.stringify(ONE_BRO_CHIPS) === JSON.stringify(['sword', 'bow', 'staff']));
check('4b the grid holds the ten', ONE_BRO_GRID.cols * ONE_BRO_GRID.rows === LIFE_SKILLS.length && ONE_BRO_GRID.cols === 2);
for (const k of LIFE_SKILLS) check('4c a short name for ' + k, lifeShort(k).length > 0 && lifeShort(k).length <= 8, lifeShort(k));
check('4d More takes Achievements and Homestead', ONE_BRO_MORE.indexOf('achievements') >= 0 && ONE_BRO_MORE.indexOf('homestead') >= 0);
check('4e the XP bar\'s fill', xpFrac({ prog: 5, thresh: 10 }) === 0.5 && xpFrac(null) === 1 && xpFrac({ prog: 99, thresh: 10 }) === 1 && xpFrac({ prog: 1, thresh: 0 }) === 0);

/* ── 5. nothing new on an item's card ── */
const card = src('src/ui/mobile/dash/OneBroCard.jsx');
check('5a no "% of" line in the one tab', !/% of/.test(card));
check('5b a back arrow wears data-esc', /data-esc="" data-onebro-back/.test(card));
check('5c the switch has its row', /name: '\?onebro'/.test(src('tools/guards/lib/switches.mjs')));

console.log(`one-bro: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
