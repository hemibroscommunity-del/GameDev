/* ═══ v2.3.6940: THE RANKS DRUM'S RULES (card OG part 20) ═══
 *
 * src/game/ranksDrum.js, held to today's board list (LeaderboardPanel.jsx's
 * ids) -- the card's hard rule: every real board reachable, none faked.
 *   D1  groups: every id today's list can hold lands in one group, once;
 *       an id no row names is still kept (Fun, or Stats for a `pts_`);
 *       an empty group is left out;
 *   D2  the wheel's items: a head per group, then its boards; the snap
 *       never settles on a head, and stays inside the boards;
 *   D3  five rows a page over the fifty fetched (ten pages), "1/1" at none;
 *       your page, and the foot's two words;
 *   D4  the cue: #1 leader, a gap from the row above, none off the board or
 *       on a number that is not whole;
 *   D5  the one transition: a board resets the page, the directory's jump
 *       pulses, the sheet's Back keeps the board and page, a board gone settles.
 *
 * Run: node tools/guards/ranks-drum.test.mjs */
import { standingsFit, rankTileFit, drumGroups, drumItems, drumSnap, drumPages, drumSlice, drumPageOf, drumFind, drumNum, drumCue, drumStart, drumStep, drumGroupOf, drumUnit } from '../../src/game/ranksDrum.js';

let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + JSON.stringify(detail).slice(0, 600))); }
}

/* today's list's ids (LeaderboardPanel.jsx boardList: BATTLE, STAT_BOARDS, KILLS, AP_CAT, the records, SKILLS) */
const TODAY = ['power', 'melee', 'bow', 'magic', 'combat', 'pts_def', 'pts_hp', 'pts_dodge', 'pts_stam', 'pts_eres', 'pts_mana', 'pts_move', 'pts_dmg',
  'kills', 'ap', 'spin', 'flip', 'fish', 'woodcutting', 'fishing', 'mining', 'farming', 'cooking', 'blacksmithing', 'woodworking', 'gemCutting', 'enchanting', 'trapping'];

/* D1 */
{
  const g = drumGroups(TODAY);
  const all = g.flatMap((x) => x.boards);
  check('D1a every board of today\'s list is in one group, once', all.length === TODAY.length && TODAY.every((id) => all.filter((x) => x === id).length === 1), { all });
  check('D1b the groups in the wireframe\'s order', g.map((x) => x.id).join() === 'core,fun,stats,skills', g.map((x) => x.id));
  check('D1c Overall first on the wheel, Mining first of Skills', g[0].boards[0] === 'power' && g[3].boards[0] === 'mining', g);
  const extra = drumGroups(['melee', 'pts_new', 'newboard']);
  check('D1d an id no row names is kept (pts_ under Stats, the rest under Fun)', drumGroupOf('pts_new') === 'stats' && drumGroupOf('newboard') === 'fun'
    && extra.flatMap((x) => x.boards).length === 3, extra);
  check('D1e a group with no board is left out', drumGroups(['melee', 'mining']).map((x) => x.id).join() === 'core,skills');
  check('D1f units: Overall ELO, a weapon and a skill levels, the spin gold', drumUnit('power') === 'elo' && drumUnit('melee') === 'lv' && drumUnit('mining') === 'lv' && drumUnit('spin') === 'gold' && drumUnit('kills') === 'n');
  check('D1g nothing in, nothing out', drumGroups(null).length === 0 && drumGroups([]).length === 0);
}

/* D2 */
{
  const items = drumItems(drumGroups(TODAY));
  check('D2a a head before each group\'s boards', items[0].head === 'core' && items[1].id === 'power' && items.filter((i) => i.head).length === 4);
  const heads = items.map((it, i) => (it.head ? i : -1)).filter((i) => i >= 0);
  const bad = [];
  for (let f = -3; f < items.length + 3; f += 0.25) for (const d of [1, -1]) { const k = drumSnap(items, f, d); if (k < 0 || items[k].head) bad.push([f, d, k]); }
  check('D2b the snap never settles on a head, nor outside', bad.length === 0, bad.slice(0, 5));
  check('D2c past a head the snap goes the way it was going', !items[drumSnap(items, heads[1], 1)].head && drumSnap(items, heads[1], 1) === heads[1] + 1 && drumSnap(items, heads[1], -1) === heads[1] - 1);
  check('D2d no boards: -1', drumSnap([{ head: 'core' }], 0, 1) === -1);
}

/* D3 */
{
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: 'p' + i }));
  check('D3a fifty rows are ten pages of five', drumPages(50) === 10 && drumPages(51) === 10 && drumPages(0) === 1 && drumPages(6) === 2);
  const s = drumSlice(rows, 3);
  check('D3b page 3 holds ranks 11-15', s.page === 3 && s.first === 11 && s.rows.length === 5 && s.rows[0].id === 'p10');
  check('D3c a page past the end is held to the last', drumSlice(rows, 99).page === 10 && drumSlice(rows.slice(0, 7), 5).rows.length === 2);
  check('D3d your page', drumPageOf(1) === 1 && drumPageOf(5) === 1 && drumPageOf(6) === 2 && drumPageOf(50) === 10 && drumPageOf(0) === 0 && drumPageOf(51) === 0);
  check('D3e the foot: find your page, then back to the top', JSON.stringify(drumFind(1, 23)) === '{"to":5,"go":"find"}' && JSON.stringify(drumFind(5, 23)) === '{"to":1,"go":"top"}' && drumFind(1, 0) === null);
}

/* D4 */
{
  const vals = ['1,482', '1,470', '1,401', '12.3k', '-'];
  const rows = vals.map((v) => ({ v }));
  const num = (r) => drumNum(r.v);
  check('D4a whole numbers only', drumNum('1,482') === 1482 && drumNum('46') === 46 && drumNum('12.3k') === null && drumNum('1.2 kg') === null && drumNum('-') === null && drumNum('') === null);
  check('D4b #1 is the leader', JSON.stringify(drumCue(rows, 1, num)) === '{"kind":"leader"}');
  check('D4c #3 needs 70 to pass #2', JSON.stringify(drumCue(rows, 3, num)) === '{"kind":"gap","n":70,"to":2}');
  check('D4d a tie still needs one', drumCue([{ v: '40' }, { v: '40' }], 2, num).n === 1);
  check('D4e no cue off the board or on a number that is not whole', drumCue(rows, 0, num) === null && drumCue(rows, 5, num) === null && drumCue(rows, 4, num) === null);
}

/* D5 */
{
  const ids = TODAY;
  let s = drumStart(ids, 'mining');
  check('D5a the start on the board last looked at', s.board === 'mining' && s.page === 1 && s.view === 'wheel');
  check('D5b a board not kept starts on Overall', drumStart(ids, 'gone').board === 'power');
  s = drumStep(s, { type: 'page', to: 4, pages: 10 }, ids);
  check('D5c a page', s.page === 4);
  check('D5d a page held to 1..pages', drumStep(s, { type: 'page', to: 40, pages: 10 }, ids).page === 10 && drumStep(s, { type: 'page', to: -2, pages: 10 }, ids).page === 1);
  const sheet = drumStep(s, { type: 'sheet', who: { id: 'bp_x' } }, ids);
  const back = drumStep(sheet, { type: 'back' }, ids);
  check('D5e the sheet\'s Back: the same board and page', sheet.view === 'sheet' && back.view === 'wheel' && back.board === 'mining' && back.page === 4 && back.who === null);
  const dir = drumStep(s, { type: 'dir' }, ids);
  const jump = drumStep(dir, { type: 'board', board: 'pts_hp' }, ids);
  check('D5f a chip jumps: the board, page 1, the wheel, the crest pulses', jump.board === 'pts_hp' && jump.page === 1 && jump.view === 'wheel' && jump.pulse === s.pulse + 1);
  check('D5g a wheel pick does not pulse', drumStep(s, { type: 'board', board: 'bow' }, ids).pulse === s.pulse);
  check('D5h a board not kept is refused', drumStep(s, { type: 'board', board: 'nope' }, ids) === s);
  check('D5i ✕ closes the directory only', drumStep(dir, { type: 'close' }, ids).view === 'wheel' && drumStep(s, { type: 'close' }, ids) === s);
  check('D5j the boards change: a board gone settles on the first', drumStep(s, { type: 'fit' }, ['melee', 'kills']).board === 'melee' && drumStep(s, { type: 'fit' }, ids) === s);
  check('D5k anything else: the same state', drumStep(s, { type: 'what' }, ids) === s && drumStep(s, null, ids) === s);
}

/* v2.3.7240: browse without navigating away, then choose or cancel. */
{
  const s = drumStep(drumStart(TODAY, 'mining'), { type: 'page', to: 4, pages: 10 }, TODAY);
  const dir = drumStep(s, { type: 'dir' }, TODAY);
  const tabs = drumStep(dir, { type: 'group', group: 'core' }, TODAY);
  const closed = drumStep(tabs, { type: 'close' }, TODAY);
  const picked = drumStep(tabs, { type: 'board', board: 'power' }, TODAY);
  check('D6a opens on the current group and changing tabs does not change the board',
    dir.group === 'skills' && tabs.group === 'core' && tabs.board === 'mining' && tabs.page === 4, tabs);
  check('D6b cancel keeps the page and reopening selects the board group',
    closed.page === 4 && closed.board === 'mining' && drumStep(closed, { type: 'dir' }, TODAY).group === 'skills', closed);
  check('D6c a new board resets to page one and unavailable groups are ignored',
    picked.board === 'power' && picked.page === 1 && picked.view === 'wheel' &&
    drumStep(dir, { type: 'group', group: 'fun' }, ['mining']) === dir && drumStep(s, { type: 'group', group: 'core' }, TODAY) === s);
  for (const [w, h] of [[320, 148], [390, 191], [430, 210], [844, 82], [1100, 245]]) {
    const room = { w, h };
    const short = standingsFit(room, 3), long = standingsFit(room, 50);
    check('D6d ' + w + ': no pager on one page, five slots on the long board, controls move up sideways',
      short.slots === 3 && !short.footer && long.slots === 5 && (long.wide ? !long.footer : long.footer >= 24), long);
    for (const n of [5, 8, 10]) {
      const f = rankTileFit(room, n);
      check('D6e ' + w + ': ' + n + ' choices fit in one or two rows',
        f.cols * f.rows === n && f.rows <= 2 && f.font >= 11 && f.icon >= 14, f);
    }
  }
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall green');
