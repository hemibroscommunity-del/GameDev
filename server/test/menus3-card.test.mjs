/* ═══ v2.3.6871: THE ONE CARD, ITS RULES (card MN step 3; src/game/menus3Card.js) ═══
 *
 * The owner's "one compact card with at most 2 buttons" (SPEC.md section 5),
 * its rules played on the module itself.  This suite imports nothing from
 * server/src: it tests the page's own rules (as menus3-roster.test does) and
 * does not deploy.
 *
 *   1. THE KINDS: the four this step moved, each a title, at most two
 *      answers, the quiet `no` first and the lead `yes` second, each with a
 *      label; an unknown, a forged or a '__proto__' kind is no card;
 *   2. TODAY'S WORDS: each kind's words are today's prompt's own (the same
 *      table rows), the name and the party's size put in;
 *   3. GOLD STAYS OUT: a duel with a wager is no card (today's window keeps
 *      it); without one it is; a forged wager string is read as a number;
 *   4. THE LEAD'S COLOUR: releasing a pet is danger (it cannot be undone),
 *      an invite commits; `no` always adjusts;
 *   5. AN ANSWER: only the card's own two ids answer; anything else is null;
 *   6. THE SWITCH: under `?menus3=0` (on=false) no prompt is the card's;
 *   7. THE LIST: every prompt the owner's document places on the card is
 *      listed with today's file, each 'card' row a kind this module draws,
 *      each 'today' row with its reason; the long forged arg is cut;
 *   8. THE DIM: the party invite floats (today's blocked nothing), every
 *      other kind waits behind the inert dim; Esc and Enter answer only a
 *      card behind its dim (a floating invite leaves them to the panel).
 */
import { CARD_KINDS, CARD_ANSWERS, CARD_MAX_ANSWERS, cardOf, cardTakes, cardAnswer } from '../../src/game/menus3Card.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/**
 * EVERY PROMPT THE OWNER'S DOCUMENT PLACES ON THE CARD (SPEC.md section 5
 * and its placement map), with today's file and where it is now: 'card'
 * (moved by this step) or 'today' (today's window, and why: the owner's to
 * decide, or a later step's).  The PR body lists the same.  (Kept here, not
 * in the module: they are notes for the owner, never words a player reads.)
 */
const CARD_TODAY = Object.freeze([
  { what: 'party invite', file: 'src/ui/panels/PartyHUD.jsx', home: 'card', kind: 'party.invite' },
  { what: 'duel challenge, no wager', file: 'src/ui/panels/DuelRequestPanel.jsx', home: 'card', kind: 'duel.invite' },
  { what: 'clan invite', file: 'src/ui/panels/ClanInviteCard.jsx', home: 'card', kind: 'clan.invite' },
  { what: 'release a pet', file: 'src/ui/mobile/dash/PetsPage.jsx', home: 'card', kind: 'pet.release' },
  { what: 'duel challenge with a wager', file: 'src/ui/panels/DuelRequestPanel.jsx', home: 'today', why: 'gold (the wager)' },
  { what: 'trade request', file: 'src/ui/panels/IncomingTradePanel.jsx', home: 'today', why: 'a list (what they offer) and gold' },
  { what: 'friend request', file: 'src/ui/menus3/Menus3Roster.jsx', home: 'today', why: 'no prompt today: a row in Requests (the incoming one only chimes)' },
  { what: '"Attack?" in no man\'s land', file: 'src/ui/mobile/NmlAskCard.jsx', home: 'today', why: 'up to four answers (Attack, Party, Trade, Ignore)' },
  { what: 'threat incoming', file: 'src/ui/panels/ThreatIncomingPanel.jsx', home: 'today', why: 'a countdown and its rules (not in the owner\'s list)' },
  { what: 'log out / switch bro', file: 'src/ui/mobile/dash/AccountPanel.jsx', home: 'today', why: 'a login step' },
  { what: 'leave a trade', file: 'src/ui/panels/TradeWindowPanel.jsx', home: 'today', why: 'inside the trade window (step 14, Counter · Trade)' },
  { what: 'restart the character', file: 'src/ui/mobile/dash/settingsParts.jsx', home: 'today', why: 'a screen with its sending, offline and refused states' },
  { what: 'drop / sell an item', file: 'src/ui/mobile/dash/ItemDetailPopup.jsx', home: 'today', why: 'a quantity picker (and a price)' },
  { what: 'buy pet house room', file: 'src/ui/mobile/dash/PetsPage.jsx', home: 'today', why: 'gold' },
  { what: 'create a clan', file: 'src/ui/panels/ClanPanel.jsx', home: 'today', why: 'gold' },
  { what: 'death', file: 'src/ui/mobile/DeathCard.jsx', home: 'today', why: 'no answers today: the way back is automatic' },
  { what: 'Hotel rest', file: 'src/ui/panels/buildings/WheelHallPanel.jsx', home: 'today', why: 'a row inside the hall\'s window (next card PR)' },
  { what: 'Land Office travel', file: 'src/ui/panels/buildings/LandOfficePanel.jsx', home: 'today', why: 'inside the building\'s window (next card PR)' },
  { what: 'dungeon entry', file: 'src/game/wheelDungeons.js', home: 'today', why: 'one interact button at the mouth (enterWheelDungeon), no prompt' },
  { what: 'dungeon exit', file: 'src/game/zoneTransitions.js', home: 'today', why: 'no prompt (a step on the way out); cleared: a countdown and the loot' },
  { what: 'townsfolk talk', file: 'src/ui/panels/NpcDialogue.jsx', home: 'today', why: 'pages of words (Next) and an action' },
  { what: 'quest offer', file: 'src/ui/panels/QuestOfferPanel.jsx', home: 'today', why: 'a list (the rewards)' },
  { what: 'quest reward', file: 'src/ui/panels/QuestOfferPanel.jsx', home: 'today', why: 'a list and a chooser' },
  { what: 'New monster', file: 'src/ui/panels/NewMonsterCard.jsx', home: 'today', why: 'no answers: the whole card is a tap, timed; under ?menus3 its tap opens World · Codex (step 8, v2.3.6867)' },
]);

let failures = 0, passes = 0;
function check(name, ok, info) {
  if (ok) { passes++; console.log('  ok   ' + name); } else { failures++; console.log('  FAIL ' + name + (info !== undefined ? ' -- ' + JSON.stringify(info) : '')); }
}

console.log('1. the kinds');
check('1a. four kinds, in the order moved', CARD_KINDS.join() === 'party.invite,duel.invite,clan.invite,pet.release', CARD_KINDS);
check('1b. the two answers are no then yes; at most two', CARD_ANSWERS.join() === 'no,yes' && CARD_MAX_ANSWERS === 2);
for (const k of CARD_KINDS) {
  const c = cardOf(k, { fromName: 'Mira', name: 'Rex', clanTag: 'AB', clanName: 'Abbey' });
  check(`1c. ${k}: a title, two answers no then yes, each labelled`, !!c && !!c.title && c.answers.length === 2 && c.answers[0].id === 'no' && c.answers[1].id === 'yes' && c.answers.every((a) => typeof a.label === 'string' && a.label.length > 0), c);
}
check('1d. an unknown kind is no card', cardOf('trade.request', {}) === null && cardOf('', {}) === null && cardOf(null) === null && cardOf(5) === null);
check('1e. a prototype key is no card', cardOf('__proto__', {}) === null && cardOf('toString', {}) === null && cardOf('constructor', {}) === null);

console.log('2. today\'s words');
const p = cardOf('party.invite', { fromName: 'Mira', partySize: 3 });
check('2a. the party invite: today\'s title, "Mira invites you (3 in party)", Decline / Join', p.title === 'Party Invite' && p.line === 'Mira invites you (3 in party)' && p.answers[0].label === 'Decline' && p.answers[1].label === 'Join', p);
const p1 = cardOf('party.invite', { fromName: 'Mira', partySize: 1 });
check('2b. a party of one says no size, as today', p1.line === 'Mira invites you', p1.line);
const d = cardOf('duel.invite', { fromName: 'Kael', wager: 0 });
check('2c. the duel: today\'s title, challenge line and no-wager rules, Decline / Accept', d.title === 'Duel Challenge' && d.line === 'Kael challenges you!' && /No wager/.test(d.fine) && d.answers[0].label === 'Decline' && d.answers[1].label === 'Accept', d);
const c = cardOf('clan.invite', { fromName: 'Sol', clanTag: 'AB', clanName: 'Abbey' });
check('2d. the clan invite: "Sol invites you to join [AB] Abbey.", two minutes, Not now / Accept', c.title === 'Clan invite' && c.line === 'Sol invites you to join [AB] Abbey.' && /two minutes/.test(c.fine) && c.answers[0].label === 'Not now' && c.answers[1].label === 'Accept', c);
const r = cardOf('pet.release', { name: 'Rex' });
check('2e. release: "Release Rex for good?", Keep / Release, no line', r.title === 'Release Rex for good?' && r.line === '' && r.answers[0].label === 'Keep' && r.answers[1].label === 'Release', r);

console.log('3. gold stays out');
check('3a. a duel with a wager is no card', cardOf('duel.invite', { fromName: 'Kael', wager: 50 }) === null);
check('3b. a wager given as a string still counts', cardOf('duel.invite', { fromName: 'Kael', wager: '25' }) === null);
check('3c. no wager, or a forged one that is no number, is the card', !!cardOf('duel.invite', { fromName: 'Kael' }) && !!cardOf('duel.invite', { fromName: 'Kael', wager: 'x' }));

console.log('4. the lead\'s colour');
check('4a. release is danger', r.answers[1].role === 'danger');
check('4b. every invite commits', ['party.invite', 'duel.invite', 'clan.invite'].every((k) => cardOf(k, { fromName: 'A' }).answers[1].role === 'commit'));
check('4c. no always adjusts', CARD_KINDS.every((k) => cardOf(k, { fromName: 'A', name: 'B' }).answers[0].role === 'adjust'));

console.log('5. an answer');
check('5a. the card\'s own ids answer', cardAnswer(p, 'yes') === 'yes' && cardAnswer(p, 'no') === 'no');
check('5b. anything else is nothing', cardAnswer(p, 'maybe') === null && cardAnswer(p, '__proto__') === null && cardAnswer(null, 'yes') === null && cardAnswer({}, 'yes') === null);

console.log('6. the switch');
check('6a. on: the card takes its kinds', cardTakes('party.invite', {}, true) && cardTakes('duel.invite', { wager: 0 }, true));
check('6b. off (?menus3=0): nothing is the card\'s', !cardTakes('party.invite', {}, false) && !cardTakes('pet.release', {}, false));
check('6c. on, a wager still stays in today\'s window', !cardTakes('duel.invite', { wager: 10 }, true));

console.log('7. the list');
const want = ['party invite', 'duel challenge, no wager', 'clan invite', 'release a pet', 'duel challenge with a wager', 'trade request', 'friend request', 'log out / switch bro', 'death', 'Hotel rest', 'Land Office travel', 'dungeon entry', 'dungeon exit', 'townsfolk talk', 'quest offer', 'quest reward', 'New monster'];
const whats = CARD_TODAY.map((x) => x.what);
check('7a. every prompt the document places on the card is listed', want.every((w) => whats.includes(w)), want.filter((w) => !whats.includes(w)));
check('7b. each \'card\' row is a kind this module draws; every kind has its row', CARD_TODAY.filter((x) => x.home === 'card').every((x) => CARD_KINDS.includes(x.kind)) && CARD_KINDS.every((k) => CARD_TODAY.some((x) => x.kind === k)));
check('7c. each \'today\' row says why', CARD_TODAY.filter((x) => x.home === 'today').every((x) => typeof x.why === 'string' && x.why.length > 3));
check('7d. every file named exists', CARD_TODAY.every((x) => existsSync(path.join(ROOT, x.file))), CARD_TODAY.filter((x) => !existsSync(path.join(ROOT, x.file))).map((x) => x.file));
const long = cardOf('party.invite', { fromName: 'x'.repeat(500) });
check('7e. a forged long name is cut', long.line.length < 80, long.line.length);
check('7f. an object for a name is no name', cardOf('party.invite', { fromName: { toString: () => 'evil' } }).line === ' invites you');

console.log('8. the dim');
check('8a. the party invite floats with no dim (today\'s blocked nothing)', cardOf('party.invite', { fromName: 'A' }).dim === false);
check('8b. every other kind waits behind the inert dim', ['duel.invite', 'clan.invite', 'pet.release'].every((k) => cardOf(k, { fromName: 'A', name: 'B' }).dim === true));

check('8c. Esc and Enter answer only a card that holds the screen: never the floating invite', cardOf('party.invite', { fromName: 'A' }).keys === false && ['duel.invite', 'clan.invite', 'pet.release'].every((k) => cardOf(k, { fromName: 'A', name: 'B' }).keys === true));

console.log(`\nmenus3-card: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
