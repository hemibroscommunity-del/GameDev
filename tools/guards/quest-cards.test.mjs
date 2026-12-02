/* ═══ v2.3.6937: THE QUESTS TAB AS A RAIL AND ONE CARD: ITS RULES (card OG part 17) ═══
 *
 * src/game/questCards.js (the drawing is src/ui/mobile/dash/QuestCards.jsx):
 *   1. the four tabs in the wireframe's order;
 *   2. the tab opens on your quests in hand, else on an offer, else on Done;
 *   3. a rail's badge: a tick when ready, "have/n" while it counts, none where
 *      the game holds no number, "!" on offer, a tick for one handed in;
 *      Daily has no rail;
 *   4. the card keeps the quest chosen while it is in the rail, else the first;
 *   5. the giver's line is the giver's own window's choice (start, progress,
 *      complete), '' when the quest has none;
 *   6. "giver · place", the giver not said twice;
 *   7. Gold Road only where the map can show it; Codex unless told none (§9); never a Turn In;
 *   8. the page draws it by default, `?questcards=0` today's pages (QuestsPanel's choice);
 *   9. v2.3.6939 (card OG part 19): the deep links: a quest's Codex aim from its own data (its
 *      bag key, else a gathering step; none: no Codex door), and a townsperson's quest (Active,
 *      else Untaken, else Done);
 *  10. v2.3.6951 (card OG part 31): the one list in place of the tabs (the owner, 2026-12-02: "They
 *      don't realize which one they're on"): in hand (tracked first), the daily as one entry, on
 *      offer, handed in; a kind each; it opens on the tracked one, else the first in hand, else
 *      on offer, else the daily, else done; the choice kept while it is in the list; the page draws
 *      it by default and `?questwords=0` gives the tabs back.
 * Lives in tools/guards (it reads the page's code: a file in server/test/ deploys the worker, TRAPS §277).
 * Run: node tools/guards/quest-cards.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QUEST_CARD_TABS, cardTabStart, cardTabOf, cardRail, cardPick, speechKey, speechLine, cardSubline, cardActions,
  questCodexAim, folkQuestPick, questWordList, questWordStart, questWordPick, DAILY_ENTRY,
} from '../../src/game/questCards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + JSON.stringify(detail).slice(0, 600))); }
}

const L = {
  active: [
    { id: 'a1', title: 'One', npc: 'Mayor Bro', ready: false, tracked: true },
    { id: 'a2', title: 'Two', npc: 'Diego', ready: true, tracked: false },
    { id: 'a3', title: 'Three', npc: 'Diego', ready: false, tracked: false },
  ],
  available: [{ id: 'o1', title: 'Offer', npc: 'Old Fisher', where: 'Creek' }],
  done: [{ id: 'd1', title: 'Done one', ap: 5 }],
};

check('1. the tabs: Active | Daily | Open | Done', QUEST_CARD_TABS.join(',') === 'active,daily,open,done');

check('2a. quests in hand: Active', cardTabStart(L) === 'active');
check('2b. none in hand, one on offer: Open', cardTabStart({ active: [], available: L.available, done: L.done }) === 'open');
check('2c. only handed in: Done', cardTabStart({ active: [], available: [], done: L.done }) === 'done');
check('2d. nothing: Active', cardTabStart({ active: [], available: [], done: [] }) === 'active' && cardTabStart(null) === 'active');
check('2e. a road names a quest: its tab', cardTabOf(L, 'a2') === 'active' && cardTabOf(L, 'o1') === 'open' && cardTabOf(L, 'd1') === 'done' && cardTabOf(L, 'zz') === null && cardTabOf(L, '__proto__') === null);

const counts = Object.create(null);
counts.a1 = { have: 6, n: 10 };
const act = cardRail(L, 'active', counts);
check('3a. Active keeps the journal\'s order', act.map((r) => r.id).join(',') === 'a1,a2,a3');
check('3b. counting: "6/10"', act[0].badge && act[0].badge.kind === 'count' && act[0].badge.text === '6/10', act[0]);
check('3c. ready: a tick', act[1].badge && act[1].badge.kind === 'ready' && act[1].badge.text === '✓');
check('3d. no number held: no badge (never invented)', act[2].badge === null);
check('3e. the star rides on the tracked one', act[0].tracked && !act[1].tracked);
const open = cardRail(L, 'open', counts);
check('3f. on offer: "!"', open.length === 1 && open[0].badge.kind === 'open' && open[0].badge.text === '!' && open[0].group === 'available');
const done = cardRail(L, 'done', counts);
check('3g. handed in: a tick of its own', done.length === 1 && done[0].badge.kind === 'done');
check('3h. Daily has no rail', cardRail(L, 'daily', counts).length === 0);
const protoCounts = Object.create(null);
check('3i. a count keyed __proto__ is not read from a prototype', cardRail({ active: [{ id: '__proto__', title: 'x' }] }, 'active', protoCounts)[0].badge === null);

check('4a. the chosen quest stays', cardPick(act, 'a3') === 'a3');
check('4b. a choice gone: the first', cardPick(act, 'zz') === 'a1' && cardPick(act, null) === 'a1');
check('4c. an empty rail: none', cardPick([], 'a1') === null);

check('5a. the giver\'s window\'s choice', speechKey('available') === 'start' && speechKey('active') === 'progress' && speechKey('ready') === 'complete' && speechKey('done') === 'complete');
const q = { dialogue: { start: ' Hello ', progress: 'Still need it', complete: 'Thanks' } };
check('5b. the line, trimmed', speechLine(q, 'available') === 'Hello' && speechLine(q, 'active') === 'Still need it' && speechLine(q, 'done') === 'Thanks');
check('5c. no dialogue: no bubble', speechLine({}, 'active') === '' && speechLine(null, 'active') === '' && speechLine({ dialogue: { progress: ['a'] } }, 'active') === '');

check('6a. giver · place', cardSubline('Farmer Bro', 'Goo Grotto') === 'Farmer Bro · Goo Grotto');
check('6b. a hand-in names the giver once', cardSubline('Mayor Bro', 'Mayor Bro, Town Hall') === 'Mayor Bro, Town Hall');
check('6c. no place: the giver', cardSubline('Mayor Bro', '') === 'Mayor Bro');

check('7a. the map can show it: Gold Road and Codex', cardActions({ where: { text: 'x', map: true } }).join(',') === 'road,codex');
check('7b. it cannot: Codex alone', cardActions({ where: { text: 'x', map: false } }).join(',') === 'codex' && cardActions({ where: null }).join(',') === 'codex');
check('7c. never a Turn In (handing in stays with the giver)', !cardActions({ status: 'ready', where: { map: true } }).includes('turnin'));

const panel = fs.readFileSync(path.join(ROOT, 'src/ui/mobile/dash/QuestsPanel.jsx'), 'utf8');
const cards = fs.readFileSync(path.join(ROOT, 'src/ui/mobile/dash/QuestCards.jsx'), 'utf8');
check('8a. QuestsPanel draws the cards before today\'s pages, without the frame', /ui2FrameOn\(\) \? <QuestsLanding[^:]*: QUEST_CARDS \? <QuestCards[^:]*: QUEST_PAGES \? <QuestPages/.test(panel));
check('8b. on by default, off by ?questcards=0, and only where today\'s pages are', /QUEST_PAGES && !sw\('questcards'\)/.test(cards));
check('8c. the old mark stays (quests-mount: today\'s tab carries data-quests-page)', cards.includes('data-quests-page="cards"') && !cards.includes('data-quests-ui2'));

/* 9. v2.3.6939: the deep links */
/* the quests' shapes as gameSystems.js QUEST_CHAINS holds them (tests-by-system: a suite names no big file;
   mp-questcards plays tut_1 for real) */
const QUEST_CHAINS = {
  tut_1: { id: 'tut_1', npc: 'Mayor Bro', need: { key: 'slime-remnants', n: 4 } },
  tut_2: { id: 'tut_2', npc: 'Mayor Bro', need: { key: 'snowman', n: 4 } },
  smith_1: { id: 'smith_1', npc: 'Blacksmith Bro', need: { key: 'ore_copper_ore', n: 2 }, steps: [{ label: 'x', node: 'oreVein' }] },
  smith_2: { id: 'smith_2', npc: 'Blacksmith Bro', way: 'door:blacksmith' },
  fish_1: { id: 'fish_1', npc: 'Diego', steps: [{ label: 'x', node: 'fishSpot' }, { label: 'y', node: 'tree' }, { label: 'z' }] },
  race_1: { id: 'race_1', npc: 'Lil Bro', need: { progress: true, n: 4 }, steps: [{ label: 'x', way: 'door:post' }] },
};
const aimOf = (id) => JSON.stringify(questCodexAim(QUEST_CHAINS[id]));
check('9a. a remains quest aims at its bag key', aimOf('tut_2') === '{"key":"snowman"}' && aimOf('tut_1') === '{"key":"slime-remnants"}', [aimOf('tut_2'), aimOf('tut_1')]);
check('9b. an ore or log quest at its bag key; a fish quest at its gathering step', aimOf('smith_1') === '{"key":"ore_copper_ore"}' && aimOf('fish_1') === '{"node":"fishSpot"}', [aimOf('smith_1'), aimOf('fish_1')]);
check('9c. a quest naming nothing the Codex holds: no aim', questCodexAim(QUEST_CHAINS.smith_2) === null && questCodexAim(QUEST_CHAINS.race_1) === null && questCodexAim(null) === null);
check('9d. no aim: no Codex door; the plain door kept when not asked', cardActions({ where: { map: true } }, false).join(',') === 'road' && cardActions({ where: null }, true).join(',') === 'codex');
const LF = { active: [{ id: 'a1', npc: 'Diego' }], available: [{ id: 'o1', npc: 'Diego' }, { id: 'o2', npc: 'Farmer Bro' }], done: [{ id: 'd1' }, { id: 'd2' }] };
const doneNpc = (id) => ({ d1: 'Mayor Bro', d2: 'Farmer Bro' })[id] || null;
check('9e. a townsperson\'s quest: held first, then on offer, then done; none: null',
  folkQuestPick(LF, 'Diego', doneNpc) === 'a1' && folkQuestPick(LF, 'Farmer Bro', doneNpc) === 'o2'
  && folkQuestPick(LF, 'Mayor Bro', doneNpc) === 'd1' && folkQuestPick(LF, 'Nobody', doneNpc) === null && folkQuestPick(null, 'Diego') === null);
check('9f. the card hands the aim to the Codex, and `?cxgrid=0` keeps the plain door', /codexOpenAt\(aim, page\.id\)/.test(cards) && /cxGrid \? !!aim : true/.test(cards));

/* 10. v2.3.6951: the one list */
const LW = {
  active: [{ id: 'a1', title: 'One', npc: 'Mayor Bro', ready: false, tracked: false }, { id: 'a2', title: 'Two', npc: 'Diego', ready: true, tracked: true }],
  available: [{ id: 'o1', title: 'Offer', npc: 'Old Fisher' }],
  done: [{ id: 'd1', title: 'Done one' }],
};
const W = questWordList(LW, counts, true);
check('10a. the order: in hand (tracked first), the daily once, on offer, handed in',
  W.map((r) => r.id + ':' + r.kind).join(',') === 'a2:active,a1:active,' + DAILY_ENTRY + ':daily,o1:open,d1:done', W.map((r) => r.id + ':' + r.kind));
check('10b. each row keeps its rail\'s badge and group (the page\'s hooks)', W[0].badge && W[0].badge.kind === 'ready' && W[3].group === 'available' && W[4].group === 'done' && W[2].group === 'daily');
check('10c. the daily rewards off: no daily entry', !questWordList(LW, counts, false).some((r) => r.kind === 'daily'));
check('10d. no journal: the daily alone, or nothing', questWordList(null, null, true).length === 1 && questWordList(null, null, false).length === 0);
check('10e. it opens on the tracked quest', questWordStart(W) === 'a2');
const noTrack = questWordList({ ...LW, active: [LW.active[0]] }, counts, true);
check('10f. else the first in hand', questWordStart(noTrack) === 'a1');
check('10g. else the first on offer, else the daily, else the first done, else none',
  questWordStart(questWordList({ active: [], available: LW.available, done: LW.done }, null, true)) === 'o1'
  && questWordStart(questWordList({ active: [], available: [], done: LW.done }, null, true)) === DAILY_ENTRY
  && questWordStart(questWordList({ active: [], available: [], done: LW.done }, null, false)) === 'd1'
  && questWordStart([]) === null);
check('10h. the choice stays while it is in the list (a quest handed in stays chosen, now Done)',
  questWordPick(W, 'd1') === 'd1' && questWordPick(W, 'zz') === 'a2' && questWordPick(W, null) === 'a2' && questWordPick([], 'a1') === null);
check('10i. no quest id is the daily\'s', !W.filter((r) => r.kind !== 'daily').some((r) => r.id === DAILY_ENTRY) && DAILY_ENTRY.charAt(0) === ':');
check('10j. the page draws the list by default, `?questwords=0` the tabs; each entry wears its kind and word',
  /QUEST_WORDS = \(function \(\) \{ try \{ return !sw\('questwords'\)/.test(cards) && cards.includes('data-quest-kind={r.kind}')
  && cards.includes('data-quest-word={r.kind}') && cards.includes('data-quest-card-kind={item.kind}') && /const tabs = list \? null :/.test(cards));

console.log(failed ? `\n${failed} FAILED` : '\nall green');
process.exit(failed ? 1 : 0);
