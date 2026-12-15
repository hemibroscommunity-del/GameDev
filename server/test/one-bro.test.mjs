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
 *   4. THE CHIPS are the game's three weapons in its order; the ten life
 *      skills are PICTURE TILES (v2.3.6928, card OG part 7): each its own
 *      picture, a file that exists and that the loading screen warms (the
 *      level-up burst's), the largest square that fits the card, no word;
 *   5. NOTHING NEW ON AN ITEM'S CARD: no "% of" line in the card's file;
 *   6. (v2.3.6932, card OG part 12) BRO'S BUTTON IS ONE RULE: oneBroNavSel, and the coach, the points arrow and
 *      the points' bubbles ask it (none types [data-nav="hero"] as a target again);
 *   7. (v2.3.6932) WHERE POINTS' x RETURNS TO is one field: chip, Points, leave by a rail tab, Points from the
 *      page, x: back to Bro, the band still open;
 *   8. (v2.3.6932) BRO'S PAGE LIGHTS THE ONE TAB'S BUTTON on the rail. */
import { readFileSync } from 'node:fs';
import { oneBroWanted, oneBroLive, oneBroRail, oneBroRailId, oneBroTo, makeOneBroBus, ONE_BRO_START, ONE_BRO_CHIPS,
  skillTileFit, ONE_BRO_MORE, xpFrac, oneBroNavId, oneBroNavSel, pointsBackTo, makePointsBack } from '../../src/game/oneBro.js';
import { pointsFlySels } from '../../src/game/questFly.js';   /* v2.3.6932 */
import { LIFE_SKILLS } from '../../src/data/lifeSkills.js';
import { lifeTiles } from '../../src/game/lifeProfile.js';
import { LEVELUP_ICON_URLS } from '../../src/ui/levelUpIcons.js';
import { existsSync } from 'node:fs';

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
/* v2.3.6928: the ten as picture tiles.  The picture a tile shows is lifeTiles' `art` (the roster's iconSrc) */
const TILES = lifeTiles({}, null, []);
check('4b a tile a life skill', TILES.length === LIFE_SKILLS.length && LIFE_SKILLS.every((k) => TILES.some((t) => t.key === k)), TILES.map((t) => t.key));
const ARTS = new Set();
for (const t of TILES) {
  const file = String(t.art || '').split('?')[0];
  check('4c ' + t.key + ' has a picture', /^\/icons\/.+\.(webp|png)$/.test(file), t.art);
  check('4d ' + t.key + '\'s picture exists', !!file && existsSync(new URL('../../public' + file, import.meta.url)), file);
  check('4e ' + t.key + '\'s picture is warmed behind the loading screen (the same URL)', LEVELUP_ICON_URLS.indexOf(t.art) >= 0, t.art);
  ARTS.add(t.art);
}
check('4f ten different pictures', ARTS.size === TILES.length, [...ARTS]);
/* the fit: the largest square, no scrolling (rows x side within the box) */
const fits = (f, w, h, g = 3) => f.cols * f.rows >= 10 && f.cols * f.tile + (f.cols - 1) * g <= w && f.rows * f.tile + (f.rows - 1) * g <= h;
for (const [w, h] of [[120, 150], [150, 130], [260, 60], [300, 48], [200, 200]]) {
  const f = skillTileFit(w, h, 10, 3);
  check(`4g ${w}x${h} fits ` + JSON.stringify(f), fits(f, w, h) && f.tile > 0, f);
  for (let c = 1; c <= 10; c++) {
    const r = Math.ceil(10 / c);
    const t = Math.floor(Math.min((w - 3 * (c - 1)) / c, (h - 3 * (r - 1)) / r));
    check(`4h ${w}x${h}: ${c} across is no larger`, t <= f.tile, { c, t, f });
  }
}
check('4i a tall box stacks, a wide one lies flat', skillTileFit(120, 400).cols <= 3 && skillTileFit(500, 60).rows <= 2, [skillTileFit(120, 400), skillTileFit(500, 60)]);
check('4j a box of nothing draws nothing', skillTileFit(0, 0).tile === 0);
/* no word on a tile: the grid's file draws no name in the tile (the name is its title and label) */
const GRID = src('src/ui/mobile/dash/OneBroCard.jsx');
const gridFn = GRID.slice(GRID.indexOf('function SkillsGrid'), GRID.indexOf('function LifePage'));
check('4k the tile wears its name as title and label', /title=\{t\.name\}/.test(gridFn) && /aria-label=/.test(gridFn));
check('4l no word drawn on the tile', !/\{t\.name\}<|lifeShort/.test(gridFn));
check('4d More takes Achievements and Homestead', ONE_BRO_MORE.indexOf('achievements') >= 0 && ONE_BRO_MORE.indexOf('homestead') >= 0);
check('4e the XP bar\'s fill', xpFrac({ prog: 5, thresh: 10 }) === 0.5 && xpFrac(null) === 1 && xpFrac({ prog: 99, thresh: 10 }) === 1 && xpFrac({ prog: 1, thresh: 0 }) === 0);

/* ── 5. nothing new on an item's card ── */
const card = src('src/ui/mobile/dash/OneBroCard.jsx');
check('5a no "% of" line in the one tab', !/% of/.test(card));
check('5b a back arrow wears data-esc', /data-esc="" data-onebro-back/.test(card));
check('5c the switch has its row', /name: '\?onebro'/.test(src('tools/guards/lib/switches.mjs')));

/* ── 6. v2.3.6932: Bro's button is one rule ── */
check('6a the one tab live: Gear\'s button, named Bro', oneBroNavId(true) === 'dashboard' && oneBroNavSel(true) === '[data-nav="dashboard"]');
check('6b two tabs (or the frame\'s Menu): Bro\'s own', oneBroNavId(false) === 'hero' && oneBroNavSel(false) === '[data-nav="hero"]');
check('6c the rule is the row\'s (the button oneBroRail keeps)', oneBroRail(['hero', 'quests'], true).concat('dashboard').indexOf(oneBroNavId(true)) >= 0
  && oneBroRail(['hero', 'quests'], false).indexOf(oneBroNavId(false)) >= 0);
check('6d the points\' bubbles fly to it', pointsFlySels(true)[2] === oneBroNavSel(true) && pointsFlySels(false)[2] === oneBroNavSel(false));
const noHeroTarget = (txt) => !/['"]\[data-nav="hero"\]['"]/.test(txt.split('\n').filter((l) => !/^\s*(\/\*|\*|\/\/)/.test(l)).join('\n').replace(/\/\*[\s\S]*?\*\//g, ''));
for (const f of ['src/ui/mobile/QuestCoach.jsx', 'src/ui/guideArrow.js', 'src/game/questFly.js'])
  check('6e ' + f + ' types no [data-nav="hero"] target', noHeroTarget(src(f)));
const coachSrc = src('src/ui/mobile/QuestCoach.jsx');
check('6f the coach asks the rule, frame and all', /oneBroNavSel\(oneBroLive\(frame\)\)/.test(coachSrc) && (coachSrc.match(/get sel\(\) \{ return broNav\(\); \}/g) || []).length === 2);
check('6g the arrow and the bubbles ask it', /oneBroNavSel\(oneBroLive\(false\)\)/.test(src('src/ui/guideArrow.js')) && /broLive = oneBroLive\(ui2FrameOn\(\)\)/.test(src('src/ui/pointsFly.js')));
check('6h the harness asks it', /oneBroNavSel/.test(src('tools/qa/mp/harness.mjs')));

/* ── 7. v2.3.6932: where Points' x returns to ── */
{
  const B = makePointsBack();
  /* chip, Points, its x: the band to rest */
  B.go({ open: 'onebro' });
  check('7a chip then x: back to rest', B.go({ close: true }) === 'onebro' && B.state === null);
  /* chip, Points, leave by a rail tab (HeroExpanded drops it), Points from the page, x */
  B.go({ open: 'onebro' });
  B.go({ left: true });
  check('7b left by a rail tab: nothing kept', B.state === null);
  check('7c Points from the page, x: back to Bro, the band still open', B.go({ close: true }) === null);
  B.go({ open: 'onebro' }); B.go({ open: 'page' });
  check('7d a page open overrides', B.state === null);
  check('7e nonsense keeps it', pointsBackTo('onebro', null) === 'onebro' && pointsBackTo('onebro', { x: 1 }) === 'onebro' && pointsBackTo('zz', {}) === null);
  const hx = src('src/ui/mobile/sheet/HeroExpanded.jsx');
  check('7f the page drops it when Points is left by any road', /section === 'Build' \? \(\) => \{ pointsBack\.go\(\{ left: true \}\); \}/.test(hx));
  check('7g the x consumes it', /setSection\('Card'\); if \(section === 'Build'\) oneBroPointsBack\(\);/.test(hx)
    && /pointsBack\.go\(\{ close: true \}\) !== 'onebro'/.test(card) && /pointsBack\.go\(\{ open: 'onebro' \}\)/.test(src('src/ui/mobile/sheet/pointsRoute.js')));
  check('7h no flag left', !/_pointsFromOneBro/.test(card) && !/_pointsFromOneBro/.test(src('src/state/ui.js')));
}

/* ── 8. v2.3.6932: Bro's page lights the one tab's button ── */
check('8a the rail lights through the rule', /const litId = litRoot && oneBroRailId\(litRoot, ONE_BRO_ROW\);/.test(src('src/ui/mobile/BottomDashboard.jsx')));
check('8b the page \'hero\' lights the one tab\'s button, a button on the row its own', oneBroRailId('hero', true) === 'dashboard' && oneBroRailId('quests', true) === 'quests' && oneBroRailId('dashboard', true) === 'dashboard');

console.log(`one-bro: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
