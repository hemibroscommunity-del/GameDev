/* ═══ v2.3.6953: A QUEST'S TASKS DONE: A POP-UP THAT STAYS, AND THE QUESTS BUTTON FLASHES (card OG part 33) ═══
 *
 * The owner, 2026-12-02: "Also quest completion messages appear briefly on
 * the screen then disappear and it's not effective. Some better indicators
 * after quest completion when you have all the tasks completed to finish a
 * quest should be shown (longer pop up message maybe even include npc
 * thumbnail icon in pop up) and flash the quests button."
 *
 * The moment is the page's own (questComplete.js checkQuestComplete: the
 * 2 Hz watcher, once a quest a session; nothing on the wire marks it).  Until
 * now it raised two gold floaters over the bro's head for 4.5 s, in the world
 * layer, exactly when your eyes are on the monster you just killed.  So, on
 * the same edge, the page also shows a CARD at the top of the screen:
 *
 *   QUEST COMPLETE
 *   <the quest's name>
 *   [the hand-in townsperson's face]  Return to <name>
 *
 * for QUEST_DONE_MS (8 s, against the floaters' 4.5), and while it shows the
 * Quests button pulses (QUEST_DONE_FLASH: the button where it is drawn, else
 * the chip that opens the folded dashboard, where a sideways phone keeps
 * it).  When the card goes the button keeps its dot as before (BottomDashboard
 * `dots.quests`).  A tap on the card puts it away; it never takes a touch
 * outside itself.  The card goes early too when its quest stops being ready
 * (handed in, abandoned): questDoneKeep, called by the same watcher.
 *
 * The floaters and the questReady sound stay: the card is at the top, they
 * are over the head, and the sound is the cue to look.
 *
 * One switch, `?questdone=0`, turns the card and the flash off on this phone:
 * the floaters alone, as before (tools/guards/lib/switches.mjs).
 *
 * THE STORE.  One card at a time: a second quest ready while one shows takes
 * its place and its 8 s (the newer news).  Listeners are told on a change
 * only (the card's drawing subscribes; no clock runs while nothing shows: the
 * drawing's one timeout ends it).
 *
 * Imports the switches' and the words' readers and its words' table (none of
 * them the page's), so node tests this file (server/test/quest-done.test.mjs).
 */
import { sw } from './switches.js';
import { say } from '../game/say.js';                  /* the words' one reader (node-safe; spelled from src/ for say.test) */
import { SAY } from '../data/say/questDone.js';

/** How long the card stays: the owner's "longer pop up" (the floaters 4.5 s,
    the hand-in banner 5.2 s), from the raise. */
export const QUEST_DONE_MS = 8000;

/** What pulses while the card shows, in order of preference: the Quests
    button (dash/NavRail.jsx's data-nav), else the folded dashboard's chips
    (upright and sideways: BottomDashboard's data-dash-fold / data-land-fold),
    the way to it when the rail is put away.  The ATTRIBUTE game.css draws. */
export const QUEST_DONE_FLASH = {
  button: '[data-nav="quests"]',
  folded: ['[data-dash-fold="min"]', '[data-land-fold="min"]'],
  attr: 'data-qflash',
};

/** On unless this phone threw `?questdone=0`. */
export function questDoneOn() {
  try { return !sw('questdone'); } catch (e) { return true; }
}

/** The card for a ready quest: its words and the hand-in townsperson's face
    (their row's `portrait`, the dialogue window's head, by NAME as
    questModel does).  `npcRows` NPC_DATA.  Never throws; null for no quest. */
export function questDoneCard(quest, npcRows) {
  if (!quest || !quest.id) return null;
  const npc = typeof quest.npc === 'string' && quest.npc ? quest.npc : '';
  let row = null;
  if (npc && Array.isArray(npcRows)) {
    for (const n of npcRows) if (n && n.name === npc) { row = n; break; }
  }
  const who = npc || say(SAY, 'questDone.giver');
  return {
    id: String(quest.id),
    title: typeof quest.title === 'string' && quest.title ? quest.title : (typeof quest.name === 'string' ? quest.name : ''),
    npc: npc,
    line: say(SAY, 'questDone.return', { npc: who }),
    face: row && typeof row.portrait === 'string' && row.portrait ? row.portrait : null,
  };
}

/** Which selectors to light: the button when it is on the page, else the
    folded chips.  `buttonShown` is the drawing's look at the page. */
export function questDoneFlashTargets(buttonShown) {
  return buttonShown ? [QUEST_DONE_FLASH.button] : QUEST_DONE_FLASH.folded.slice();
}

/* ── the store ── */
let _card = null;
let _seq = 0;
const _subs = new Set();

function _tell() {
  for (const fn of Array.from(_subs)) { try { fn(_card); } catch (e) { /* a drawing's throw is its own */ } }
}

/** The card showing now, or null.  `seq` changes each raise (the drawing's
    key: a second card restarts its 8 s). */
export function questDoneNow() { return _card; }

/** Raise the card (the watcher's edge).  False when the switch is off or
    there is no card. */
export function questDoneRaise(card, now) {
  if (!card || !questDoneOn()) return false;
  const t = typeof now === 'number' ? now : Date.now();
  /* `until` is the card's, not the drawing's: a drawing mounted again (the
     tree above it rebuilt) finds the time left, never a fresh 8 s (the phone
     test saw a card held 14.7 s on a slow box) */
  _card = Object.assign({}, card, { seq: ++_seq, until: t + QUEST_DONE_MS });
  _tell();
  return true;
}

/** Put it away (its time is up, a tap, its quest gone).  `seq` names the
    card meant: an older card's timer never clears a newer card. */
export function questDoneDrop(seq) {
  if (!_card) return false;
  if (seq != null && _card.seq !== seq) return false;
  _card = null;
  _tell();
  return true;
}

/** How long the card showing has left, in ms (0: none, or its time is up). */
export function questDoneLeft(now) {
  if (!_card) return 0;
  const t = typeof now === 'number' ? now : Date.now();
  return Math.max(0, _card.until - t);
}

/** The watcher's every look: the card stays only while its quest is still
    ready (`readyIds` the ready quests' ids). */
export function questDoneKeep(readyIds) {
  if (!_card) return false;
  const ids = readyIds instanceof Set ? readyIds : new Set(readyIds || []);
  if (ids.has(_card.id)) return false;
  return questDoneDrop(_card.seq);
}

/** The drawing's subscription; returns the unsubscribe. */
export function questDoneListen(fn) {
  _subs.add(fn);
  return () => { _subs.delete(fn); };
}

/** Tests: back to nothing. */
export function questDoneReset() { _card = null; _seq = 0; _subs.clear(); }
