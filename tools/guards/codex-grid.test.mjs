/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX'S RULES (card OG part 18) ═══
 *
 * src/game/codexGrid.js (six tiles a page, four chips a page, the pager, Back)
 * and the four tabs' entries (src/game/codexBook.js, dash/codexFolk.js), held
 * to the page's own tables -- the hard rule of the card: show only what the
 * page already holds, never a number of its own.
 *   G1  paging: every page exactly six (or four) slots, spare slots null,
 *       "1 / N" never "1 / 0", a page held inside the list, a step held too;
 *   G2  the chosen entry, and Back's stack (capped);
 *   M1  nine monsters; a met one's loot is the one drop table's rows (its
 *       chances lootRows's own words), a monster not met shows no loot, no
 *       name; no entry carries an HP, ATK, DEF, XP or weakness;
 *   R1  gather: one entry a grown tier (GATHER_REQ_LVL), its level and XP the
 *       mirrored tables';
 *   I1  items: each once; every monster source is a monster whose drop table
 *       has it;
 *   F1  townsfolk: the Mayor first, each once, every one in the world placed
 *       (WHEEL_TOWNSFOLK), each place the world plan's own name
 *       (public/tools/world/plan.js).  (Their names and quests are read from
 *       the big tables by codexFolk.js; mp-codexgrid plays them.)
 *
 * Run: node tools/guards/codex-grid.test.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pagesOf, pageSlice, gridPage, chipPage, pagerWords, stepPage, pageOfIndex, chosenOf, backPush, backPop, CODEX_BACK_CAP, codexAimEntry, codexOpenAt, takeCodexAt } from '../../src/game/codexGrid.js';
import { codexMonsters, codexGathers, codexItems, harvestKey } from '../../src/game/codexBook.js';
import { codexFolk, folkPlace } from '../../src/ui/mobile/dash/codexFolk.js';
import { codexDropsFor } from '../../src/data/codexDrops.js';
import { lootChance } from '../../src/game/lootRows.js';
import { GATHER_REQ_LVL, GATHER_TIER_XP } from '../../src/data/lifeSkills.js';
import { CODEX_KINDS } from '../../src/data/monsterCodex.js';
import { WHEEL_TOWNSFOLK, PLAYER_PLACE_NAMES } from '../../src/data/wheelBuildingDoors.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + String(detail).slice(0, 600))); }
}

/* G1 */
check('G1a an empty list is one page', pagesOf(0, 6) === 1 && pagerWords(gridPage([], 0)) === '1 / 1');
check('G1b six fill one page, seven two', pagesOf(6, 6) === 1 && pagesOf(7, 6) === 2);
const ten = Array.from({ length: 10 }, (_, i) => ({ id: 'e' + i }));
const p2 = gridPage(ten, 1);
check('G1c the last page is padded to six with spare slots', p2.slots.length === 6 && p2.slots.filter(Boolean).length === 4 && p2.slots[5] === null, JSON.stringify(p2));
check('G1d a page past the end is held to the last', gridPage(ten, 9).page === 1 && gridPage(ten, -3).page === 0);
check('G1e four chips a page', chipPage(ten, 0).slots.length === 4 && chipPage(ten, 2).slots.filter(Boolean).length === 2);
check('G1f a step is held inside the pages', stepPage(0, -1, 2) === 0 && stepPage(1, 1, 2) === 1 && stepPage(0, 1, 2) === 1);
check('G1g an index finds its page', pageOfIndex(5, 6) === 0 && pageOfIndex(6, 6) === 1);
check('G1h a page of any size never grows past its size', pageSlice(ten, 0, 3).slots.length === 3);

/* G2 */
check('G2a the chosen id when the list has it', chosenOf(ten, 'e7', 0).id === 'e7');
check('G2b else the page\'s first', chosenOf(ten, 'nope', 1).id === 'e6' && chosenOf([], 'x', 0) === null);
let st = [];
for (let i = 0; i < CODEX_BACK_CAP + 4; i++) st = backPush(st, { tab: 'items', id: 'k' + i });
check('G2c Back remembers at most its cap, the newest kept', st.length === CODEX_BACK_CAP && st[st.length - 1].id === 'k' + (CODEX_BACK_CAP + 3));
const bp = backPop([{ tab: 'monsters', id: 'gobling' }]);
check('G2d Back returns where the link left', bp.to && bp.to.id === 'gobling' && bp.stack.length === 0 && backPop([]).to === null);

/* M1 */
const counts = (k) => (k === 'mumling' || k === 'gobling' ? [3, 0] : [0, 0]);
const monsters = codexMonsters({ countsOf: counts, shared: true });
check('M1a the Codex\'s nine, in its order', monsters.length === CODEX_KINDS.length && monsters.every((m, i) => m.kind === CODEX_KINDS[i]));
const mum = monsters.find((m) => m.kind === 'mumling');
const table = codexDropsFor('mumling', { shared: true }).filter((d) => Number(d.chance) > 0);
check('M1b a met monster\'s loot is its drop table, each chance the table\'s own words',
  mum.met && mum.loot.length === table.length && mum.loot.every((l, i) => l.key === table[i].key && l.chance === lootChance(table[i].chance)),
  JSON.stringify(mum.loot.map((l) => l.key + ' ' + l.chance)));
const snow = monsters.find((m) => m.kind === 'snowling');
check('M1c a monster not met: "???", no loot, no chips', !snow.met && snow.name === '???' && snow.loot.length === 0 && snow.chips.length === 0);
const banned = /\b(hp|atk|def|weak|weakness|respawn|sell|price)\b/i;
check('M1d no entry carries a number the page does not hold', monsters.every((m) => !Object.keys(m).some((k) => banned.test(k)) && m.chips.every((c) => !banned.test(c.id))));

/* R1 */
const gathers = codexGathers({});
const grown = Object.entries(GATHER_REQ_LVL).reduce((n, [, row]) => n + Object.keys(row).length, 0);
check('R1a one entry a grown tier', gathers.length === grown, gathers.length + ' vs ' + grown);
check('R1b each level and XP the mirrored tables\'', gathers.every((g) => g.level === GATHER_REQ_LVL[g.node][g.tier] && g.chips[0].text === 'XP ' + GATHER_TIER_XP[g.tier]));
check('R1c a harvest key as the worker builds it', harvestKey('ore', 'Black Steel Ore') === 'ore_black_steel_ore' && harvestKey('wood', 'Pine Log') === 'wood_pine_log');

/* I1 */
const items = codexItems({ countsOf: counts, shared: true, monsters, gathers });
check('I1a each item once', new Set(items.map((i) => i.key)).size === items.length);
const bad = [];
for (const it of items) {
  for (const s of it.sources) {
    if (s.tab === 'monsters' && !(codexDropsFor(s.kind, { shared: true }) || []).some((d) => d.key === it.key && Number(d.chance) > 0)) bad.push(it.key + ' <- ' + s.kind);
    if (s.tab === 'gather' && !gathers.some((g) => g.id === s.id && g.key === it.key)) bad.push(it.key + ' <- ' + s.id);
  }
}
check('I1b every source drops or yields it', bad.length === 0, bad.join(', '));
check('I1c every item has a source', items.every((i) => i.sources.length > 0), items.filter((i) => !i.sources.length).map((i) => i.key).join(', '));

/* F1 */
const folk = codexFolk();
check('F1a the Mayor first, each once, everyone the world places', folk[0] && folk[0].id === 'mayor_bro' && new Set(folk.map((f) => f.id)).size === folk.length
  && WHEEL_TOWNSFOLK.every((w) => folk.some((f) => f.name === w.name)));
check('F1b a role, a place and a line each', folk.every((f) => f.role && f.place && f.line && typeof f.quests === 'boolean'));
const plan = fs.readFileSync(path.join(ROOT, 'public/tools/world/plan.js'), 'utf8');
const wrong = [];
for (const door of ['store', 'gambling', 'blacksmith', 'townhall', 'woodworker', 'feedseed', 'bank', 'saloon', 'cookhouse', 'gemcutter', 'post', 'landoffice', 'hotel', 'guildhall', 'sheriff', 'auction']) {
  const m = plan.match(new RegExp("id: '" + door + "', name: (\"[^\"]*\"|'[^']*')"));
  /* v2.3.7061: or the player's name where the page renames the plan's (the Tavern, wheelBuildingDoors.js PLAYER_PLACE_NAMES) */
  const name = Object.prototype.hasOwnProperty.call(PLAYER_PLACE_NAMES, door) ? PLAYER_PLACE_NAMES[door] : m ? m[1].slice(1, -1) : null;
  if (name !== folkPlace(door)) wrong.push(door + ': ' + folkPlace(door) + ' vs ' + name);
}
check('F1c each place the world plan\'s own name (or the page\'s rename of it)', wrong.length === 0, wrong.join('; '));

/* L. v2.3.6939 (card OG part 19): a quest card's Codex lands on what the quest names */
{
  const mons = codexMonsters({}), gath = codexGathers({});
  const L3 = { monsters: mons, gather: gath, items: codexItems({ monsters: mons, gathers: gath }) };
  /* each quest's aim (questCards.js questCodexAim, held by quest-cards.test §9) */
  const AIMS = { tut_1: { key: 'slime-remnants' }, tut_2: { key: 'snowman' }, tut_4: { key: 'fire-goblin-remnants' },
    smith_1: { key: 'ore_copper_ore' }, wood_1: { key: 'wood_pine_log' }, fish_1: { node: 'fishSpot' } };
  const at = (id) => { const e = codexAimEntry(AIMS[id], L3); return e ? e.tab + ':' + e.id : 'none'; };
  check('L1 a remains one monster drops: that monster', at('tut_2') === 'monsters:snowling' && at('tut_4') === 'monsters:gobling', [at('tut_2'), at('tut_4')]);
  check('L2 a remains several drop: its item card (which lists them)', at('tut_1') === 'items:slime-remnants', at('tut_1'));
  check('L3 an ore, a log, a fishing step: the gathering\'s first tier', at('smith_1') === 'gather:oreVein:1' && at('wood_1') === 'gather:tree:1' && at('fish_1') === 'gather:fishSpot:1', [at('smith_1'), at('wood_1'), at('fish_1')]);
  check('L4 nothing the lists hold: null', codexAimEntry({ key: 'no_such' }, L3) === null && codexAimEntry(null, L3) === null);
  codexOpenAt({ key: 'snowman' }, 'tut_2');
  const t1 = takeCodexAt(), t2 = takeCodexAt();
  check('L5 the handoff is taken once', !!t1 && t1.from === 'tut_2' && t1.aim.key === 'snowman' && t2 === null);
  const grid = fs.readFileSync(path.join(ROOT, 'src/ui/mobile/dash/CodexGrid.jsx'), 'utf8');
  check('L6 Back\'s first stop is the quest, and it returns to the Quests tab on it', /backPush\(\[\], \{ tab: 'quest', id: at\.from \}\)/.test(grid) && /r\.to\.tab === 'quest'\) \{ openQuestOnPages\(r\.to\.id\)/.test(grid));
  check('L7 a townsperson\'s Quests opens their quest (the rail and card only)', /if \(QUEST_CARDS\) \{[\s\S]{0,200}folkQuestPick\(/.test(grid));
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
