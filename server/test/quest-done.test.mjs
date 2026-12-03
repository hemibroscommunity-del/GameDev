/* ═══ v2.3.6953: A QUEST'S TASKS DONE: THE CARD THAT STAYS AND THE QUESTS BUTTON'S FLASH (card OG part 33) ═══
 *
 * The owner, 2026-12-02: "quest completion messages appear briefly on the
 * screen then disappear and it's not effective ... longer pop up message
 * maybe even include npc thumbnail icon in pop up) and flash the quests
 * button."  The rules are src/game/questDone.js; this suite holds:
 *   1. the card: the quest's name, "Return to <giver>", the giver's face by
 *      NAME from NPC_DATA (none for a giver with no row, no throw on odd
 *      input: '__proto__', a missing quest);
 *   2. it stays 8 s, longer than the floaters' 4.5 s and the banner's 5.2 s,
 *      counted from the raise (the card's, not the drawing's: a drawing
 *      mounted again finds the time left);
 *   3. the store: a raise tells the listener once; a second quest's card
 *      takes the place with a new seq; an older card's timer (its seq) never
 *      clears a newer card; a drop tells the listener;
 *   4. it goes when its quest is no longer ready (handed in, abandoned), and
 *      stays while it is;
 *   5. `?questdone=0` raises nothing (the floaters alone, as before);
 *   6. what flashes: the Quests button where it is drawn, else the folded
 *      dashboard's chips;
 *   7. the wiring: the watcher raises the card on its once-a-quest edge,
 *      after the floaters, and asks questDoneKeep on every look BEFORE its
 *      "nothing ready" return (else a handed-in quest's card would stay);
 *      (that BroTown mounts the drawing: mp-questdone, which sees it);
 *   8. the drawing: the face at npcArtUrl's address (the one loaded behind
 *      the loading screen), the layer takes no touch, the card's pointerup
 *      swallows its click, the redraw is a transition, every timer is
 *      cleared and every flash taken off when the card goes;
 *   9. the flash's CSS: opacity only (no filter, no transform in its frames),
 *      stopped under reduced motion; the card is touch-action manipulation.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QUEST_DONE_MS, QUEST_DONE_FLASH, questDoneOn, questDoneCard, questDoneFlashTargets,
  questDoneNow, questDoneRaise, questDoneDrop, questDoneKeep, questDoneListen, questDoneReset, questDoneLeft,
} from '../../src/game/questDone.js';   /* the page's rule: nothing of the worker's (the fast lane) */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + JSON.stringify(detail).slice(0, 600))); }
}

const ROWS = [
  { name: 'Mayor Bro', portrait: '/sprites/npc/mayor-bro-head.webp' },
  { name: 'Diego' },
];
const Q = { id: 'tut_1', npc: 'Mayor Bro', title: 'Into the Blue' };

/* 1 */
const c = questDoneCard(Q, ROWS);
check('1a. the card: id, name, words, the giver\'s face', c && c.id === 'tut_1' && c.title === 'Into the Blue'
  && c.line === 'Return to Mayor Bro' && c.npc === 'Mayor Bro' && c.face === '/sprites/npc/mayor-bro-head.webp', c);
check('1b. a giver with no portrait: no face, the words still', (() => {
  const d = questDoneCard({ id: 'x', npc: 'Diego', title: 'T' }, ROWS);
  return d && d.face === null && d.line === 'Return to Diego';
})());
check('1c. no giver named: "the quest giver", no face', (() => {
  const d = questDoneCard({ id: 'x', title: 'T' }, ROWS);
  return d && d.face === null && d.line === 'Return to the quest giver';
})());
check('1d. odd input never throws: no quest, no id, __proto__, no rows', (() => {
  try {
    return questDoneCard(null, ROWS) === null && questDoneCard({ npc: 'Mayor Bro' }, ROWS) === null
      && questDoneCard({ id: 'p', npc: '__proto__' }, ROWS).face === null
      && questDoneCard({ id: 'p', npc: 'Mayor Bro' }, null).face === null;
  } catch (e) { return false; }
})());

/* 2 */
check('2. it stays 8 s: longer than the floaters (4.5 s) and the hand-in banner (5.2 s)',
  QUEST_DONE_MS === 8000 && QUEST_DONE_MS > 5200);

check('2b. the time is the card\'s, from the raise: 8 s left at once, 3 s left 5 s on, none after', (() => {
  questDoneReset();
  questDoneRaise(questDoneCard(Q, ROWS), 1000);
  const ok = questDoneLeft(1000) === 8000 && questDoneLeft(6000) === 3000 && questDoneLeft(9500) === 0;
  questDoneReset();
  return ok && questDoneLeft(1000) === 0;
})());

/* 3 */
questDoneReset();
const told = [];
const un = questDoneListen((x) => told.push(x ? x.id + '#' + x.seq : null));
check('3a. on by default (no address)', questDoneOn() === true);
check('3b. a raise shows the card and tells the listener once', questDoneRaise(c) === true
  && questDoneNow() && questDoneNow().id === 'tut_1' && told.join('|') === 'tut_1#1', told);
const first = questDoneNow().seq;
questDoneRaise(questDoneCard({ id: 'q2', npc: 'Diego', title: 'Two' }, ROWS));
check('3c. a second quest ready: its card takes the place, a new seq', questDoneNow().id === 'q2' && questDoneNow().seq !== first);
check('3d. the first card\'s timer (its seq) never clears the newer card', questDoneDrop(first) === false && questDoneNow().id === 'q2');
check('3e. the card\'s own seq puts it away and tells the listener', questDoneDrop(questDoneNow().seq) === true && questDoneNow() === null
  && told[told.length - 1] === null, told);
check('3f. a drop with nothing up is nothing', questDoneDrop() === false && questDoneRaise(null) === false);
un();

/* 4 */
questDoneReset();
questDoneRaise(c);
check('4a. stays while its quest is still ready', questDoneKeep(['tut_1', 'q9']) === false && questDoneNow() !== null);
check('4b. stays on a Set too', questDoneKeep(new Set(['tut_1'])) === false && questDoneNow() !== null);
check('4c. goes when its quest is not ready (handed in)', questDoneKeep(['q9']) === true && questDoneNow() === null);
questDoneRaise(c);
check('4d. goes when nothing is ready', questDoneKeep([]) === true && questDoneNow() === null);

/* 5 */
questDoneReset();
globalThis.location = { search: '?questdone=0' };
check('5. ?questdone=0: off, nothing raised', questDoneOn() === false && questDoneRaise(c) === false && questDoneNow() === null);
globalThis.location = { search: '?questdone=1' };
check('5b. =1 (or nothing): on', questDoneOn() === true);
delete globalThis.location;
questDoneReset();

/* 6 */
check('6a. the button drawn: it flashes', questDoneFlashTargets(true).join() === '[data-nav="quests"]');
check('6b. the rail put away: the fold chips flash', questDoneFlashTargets(false).join() === '[data-dash-fold="min"],[data-land-fold="min"]');
check('6c. the attribute game.css draws', QUEST_DONE_FLASH.attr === 'data-qflash');

/* 7 */
const qc = read('src/game/questComplete.js');
const body = qc.slice(qc.indexOf('export function checkQuestComplete'), qc.indexOf('export function clearQuestCompleteSeen'));
const iKeep = body.indexOf('questDoneKeep(');
const iNone = body.indexOf('if (!ready.length) return;');
const iSeen = body.indexOf('S._qcSeen.add(quest.id)');
const iFloat = body.lastIndexOf("pushDmgPopup(");
const iRaise = body.indexOf('questDoneRaise(questDoneCard(quest, NPC_DATA))');
check('7a. the watcher asks questDoneKeep on every look, before its "nothing ready" return', iKeep > 0 && iNone > iKeep, { iKeep, iNone });
check('7b. the card is raised on the once-a-quest edge, after the floaters', iSeen > 0 && iRaise > iSeen && iRaise > iFloat, { iSeen, iFloat, iRaise });

/* 8 */
const pop = read('src/ui/panels/QuestDonePop.jsx');
check('8a. the face at npcArtUrl\'s address (the one loadNpcSprites warmed behind the loading screen)',
  /import \{ npcArtUrl \} from '\.\.\/\.\.\/rendering\/npcSprites\.js'/.test(pop) && pop.includes('npcArtUrl(card.face)'));
const ns = read('src/rendering/npcSprites.js');
check('8b. ...and every portrait IS loaded there (npcSpriteSources reads NPC_DATA\'s portrait)',
  /n\.portrait/.test(ns.slice(ns.indexOf('export function npcSpriteSources'), ns.indexOf('export function npcSpriteSources') + 1500))
  && read('src/rendering/preloadAnimations.js').includes('npcArt: loadNpcSprites()'));
check('8c. the layer takes no touch, the card does', /pointerEvents: 'none'/.test(pop) && /\.bt-qdone\{[^}]*pointer-events:auto/.test(read('src/styles/game.css')));
check('8d. a tap puts it away and swallows its click', /onPointerUp=\{\(e\) => \{[^}]*swallowTapClick\(e\);[^}]*questDoneDrop\(seq\)/.test(pop));
check('8e. the redraw is a transition', /startTransition\(\(\) => setCard\(c\)\)/.test(pop));
check('8f. the card\'s timers are cleared and every flash taken off when it goes',
  /return \(\) => \{ clearInterval\(re\); clearTimeout\(end\); unlightAll\(\); \};/.test(pop)
  && /if \(!seq\) return undefined;/.test(pop));
check('8h. the timer waits the time LEFT (a drawing mounted again never restarts the 8 s)', /setTimeout\(\(\) => questDoneDrop\(seq\), questDoneLeft\(\)\)/.test(pop));
check('8g. nothing measures the page', !/getBoundingClientRect|clientWidth|offsetWidth|offsetHeight|getComputedStyle/.test(pop));

/* 9 */
const css = read('src/styles/game.css');
const kf = (name) => { const i = css.indexOf('@keyframes ' + name + '{'); return i < 0 ? '' : css.slice(i, css.indexOf('}}', i) + 2); };
const f1 = kf('bt-qflash'), f2 = kf('bt-qflash-chip');
check('9a. the flash\'s frames: opacity only', f1 && f2 && !/filter|transform/.test(f1 + f2) && /opacity/.test(f1) && /opacity/.test(f2), { f1, f2 });
const flashRules = css.split('\n').filter((l) => l.includes('data-qflash')).join('\n');
check('9b. no filter anywhere on the flash', flashRules && !/filter/.test(flashRules));
check('9c. stopped under reduced motion', /@media \(prefers-reduced-motion: reduce\)\{\s*\.bt-qdone\{animation:none\}\s*\.bt-navrail \[data-nav\]\[data-qflash="1"\]::before,\[data-qflash="1"\]:not\(\[data-nav\]\)\{animation:none\}/.test(css));
check('9d. the card is touch-action manipulation', /\.bt-qdone\{[^}]*touch-action:manipulation/.test(css));
check('9e. the rail button\'s ring keeps its hit box (no pointer-events:none on the ::before)',
  !/\[data-qflash="1"\]::before\{[^}]*pointer-events:none/.test(css));

console.log(failed ? `\n${failed} FAILED` : '\nall green');
process.exit(failed ? 1 : 0);
