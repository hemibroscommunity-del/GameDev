/* ═══ v2.3.3925: A BIG ARROW SHOWS WHERE TO GO, THE FIRST TIME ═══
 *
 * The owner, 2026-11-02: "The first time you get handed a weapon put an arrow
 * pointing to either the bag dashboard button or the weapon if the dashboard
 * is already open. The flashing light isn't obvious enough. Also the first
 * time you level up and have enough points to allocate between your weapon
 * and the character should have that same big arrow to guide you where to
 * go."  And: "Then I noticed the flashing inventory button and gold star but
 * it took a few beats."
 *
 * Three lessons (v2.3.4130: swap, below), each ONCE a character:
 *   weapon  the first time a weapon is handed to you (Mayor Bro's first quest
 *           gives the sword and the shield as you take it): the arrow points
 *           where the glow is (gearFlash.js gearFlashSelectors: the fold
 *           handle while the band is folded, the Gear button while the bag is
 *           off the screen, else the weapon's tile) and follows it as it
 *           changes, until the weapon is worn or WEAPON_MS have passed;
 *   points  the first time you level up with points to spend (pointsTips.js
 *           pointsTipWanted: a quiet moment, none ever placed): the Character
 *           ("Bro") button, then the Points section once that page is open,
 *           until a point is spent, or POINTS_MS of showing (a player keeping
 *           their points for later is not followed for ever).
 * Only the STABLE hooks are aimed at (data-nav, data-dash-fold, data-land-fold,
 * data-gear, data-section="Build"): the band's contents and buttons move under
 * other work, so the target is looked up again on every tick (TICK_MS) and the
 * arrow goes to wherever it is now; nothing on the screen, no arrow.
 *
 * Built like starCue.js: one body-level element, outside .brotown-wrap (TRAPS
 * §20), pointer-events none, no CSS filter (the iOS grain rule: the dark edge
 * is the SVG's own stroke), no transform on its target (it never touches the
 * target at all), bobbing toward the target by the browser's own animation
 * (Web Animations; still under prefers-reduced-motion).  The words beside it
 * say "click" on a computer (deskWords).  Remembered per character in
 * localStorage (inside try/catch), forgotten when the character starts again
 * (guideOwedAgain: the first quest never taken, no point ever earned).  `?guidearrow=0` turns it off for one tab.  QA:
 * window.__btGuideArrow.
 *
 * Mounted by QuestCoach.jsx (startGuideArrow), beside the coach it helps.
 */
import { gearFlashWants, gearFlashSelectors } from './mobile/gearFlash.js';
import { pointsTipWanted, pointsTipDone, pointsWaiting } from '../game/pointsTips.js';
import { deskWords, onComputer } from '../game/deskWords.js';
import { mcSwipes } from '../game/manualCombat.js';   /* v2.3.4396: a sword's or a bow's special is armed, then made */
import { ownedWeaponSlots } from '../game/weaponSlots.js';   /* v2.3.4130: the swap lesson */
import { mayorScreenRect } from './mayorScreen.js';   /* v2.3.4106: the first steps' Mayor */
import { harvestCoachWanted, gestureWanted, killedAny } from '../game/deskTeachState.js';   /* v2.3.4343 */
import { worldReady } from './loadingGate.js';   /* v2.3.4136: nothing while a loading screen is up */
import { onAfterFrame, framesRunning, onDevicePx } from './afterFrame.js';   /* v2.3.4360: the Mayor's arrow follows him every frame */
import { sw } from '../game/switches.js';   /* v2.3.5306: the page's one reader (card T) */
import { SAY as GUIDE } from '../data/say/dashGuide.js';   /* v2.3.6682: the words under the new frame (card UI2-frame PR 2) */
import { say } from '../game/say.js';
import { oneBroLive, oneBroNavSel } from '../game/oneBro.js';   /* v2.3.6932: Bro's button now (card OG part 12) */
import { beforeDraw } from '../game/framePacer.js';   /* v2.3.6286: the tick at the top of the game's frame (card HB2 PR 7) */
import { clearOf, fromTop } from '../game/tutorClear.js';
import { winVh } from './mobile/playViewport.js';
import { AFTER_PAINT } from './afterPaint.js';
import { foldFace } from './mobile/dash/foldArrowSwitch.js';   /* v2.3.6954: the fold chip's face, so CLOSE's lesson names what it shows (card OG part 34) */   /* v2.3.6286: `?afterpaint` */
/* v2.3.4106: the pacing referee's answers (onboardingPace.js: is a plate up,
   was the tutorial skipped) are handed in by the coach that starts this --
   that module imports through '@/', which node (the server's test) cannot */
let _pace = { plateUp: () => false, skipped: () => false };

const TICK_MS = 250;
export const WEAPON_MS = 60000;
export const POINTS_MS = 180000;
export const SWAP_MS = 10000;
export const MAYOR_MS = 180000;   /* v2.3.4106 */
export const CLOSE_MS = 90000;    /* v2.3.4343: the CLOSE lesson */
export const COMBAT_MS = 14000;   /* v2.3.4343: the phone's special / shield lesson */
const SIZE = 56;                /* the arrow, CSS px */
const GAP = 6;                  /* between its point and the target's edge */
const WORDS_H = 26;             /* v2.3.6791: the words' box (13 px at 1.2, 3 px of padding, the 1.5 px border), never measured */
/* v2.3.6791: the controller's housings, handed in by ui/tutorSpot.js (tutorKeep), so this file imports no glue
   (node tests it); none until then */
let _keep = () => [];
export function guideArrowKeep(fn) { _keep = typeof fn === 'function' ? fn : () => []; }
const GOLD = '#F5CE3C', EDGE = '#3A2606';
const LS_PREFIX = 'bt_guideArrow:';

/* the arrow drawn pointing DOWN, its point at the bottom middle */
const ARROW_SVG = '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">'
  + '<path d="M18 3 H38 V26 H51 L28 53 L5 26 H18 Z" fill="' + GOLD + '" stroke="' + EDGE + '" stroke-width="3" stroke-linejoin="round"/>'
  + '<path d="M22 7 H34 V29 H43" fill="none" stroke="#FFF3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/></svg>';

function offByUrl() {
  return sw('guidearrow');   /* v2.3.5306: the one reader (was URLSearchParams .get('guidearrow') === '0') */
}
function calm() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}
/* on the screen, not merely in the page (gearFlash's rule: the band keeps the
   other orientation's chips mounted and hidden) */
function shownRect(el) {
  if (!el || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) return null;
  const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return null;
  try { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null; } catch (e) { /* drawn */ }
  if (scrolledAway(el, r)) return null;
  return r;
}
/* ═══ v2.3.4172: ON THE SCREEN MEANS NOT SCROLLED OUT OF ITS BOX ═══
   The Bro page scrolls (sheet/BroCard.jsx: its Points row is one of the
   doors, no longer a button stuck to the card's foot), and a row scrolled
   out of the page is still "in the window" -- above the band, under the world
   -- so the arrow pointed at nothing there.  A box that clips (overflow other
   than visible) and holds none of the element's middle hides it. */
function scrolledAway(el, r) {
  const mx = r.left + r.width / 2, my = r.top + r.height / 2;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    let cs = null;
    try { cs = getComputedStyle(p); } catch (e) { cs = null; }
    if (!cs || (cs.overflowY === 'visible' && cs.overflowX === 'visible')) continue;
    const b = p.getBoundingClientRect();
    if (my < b.top || my > b.bottom || mx < b.left || mx > b.right) return true;
  }
  return false;
}
function firstShown(sels) {
  for (const sel of sels) {
    let list = [];
    try { list = Array.from(document.querySelectorAll(sel)); } catch (e) { list = []; }
    for (const el of list) { const r = shownRect(el); if (r) return { sel, el, r }; }
  }
  return null;
}

/* ═══ v2.3.4166: NEVER OVER AN OPEN CARD ═══
   The owner, 2026-11-03, of the Mayor's quest offer: "Remove the arrow in
   the first screenshot" -- the arrow at Mayor Bro stood in the middle of the
   NEW QUEST card, pointing at him behind it.  So before it is drawn, the
   arrow asks whether its target is what a finger would hit at its middle
   (the coach's own reachability rule, QuestCoach.jsx reachable): a control
   must be on top there (it, or something inside it, or what holds it); a
   townsperson must have the world on top (the canvas or the touch zones).
   A dialogue, a quest offer, a building's window or any card over it: the
   arrow waits until it closes.  The coach's own card and ring, and the arrow
   itself (pointer-events none), are never in the way. */
function onTop(r, el) {
  if (typeof document === 'undefined' || !r) return false;
  let top = null;
  try { top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); } catch (e) { top = null; }
  if (!top) return false;
  try { if (top.closest('[data-coach], [data-guide-arrow]')) return true; } catch (e) { /* as below */ }
  if (el) return top === el || el.contains(top) || top.contains(el);
  try { return !!top.closest('canvas, [data-joyzone]'); } catch (e) { return false; }
}

/* ═══ v2.3.4130: THE THIRD LESSON -- SWAPPING WEAPONS, AT THE PILL ═══
 * The owner, 2026-11-03: "Weapon swap instruction from tutorial should only
 * become relevant after receiving new weapons from turning in first quest.
 * Instructions will need to change to accommodate the new pill design. I like
 * the big arrows to teach where things are on screen."  So the swap lesson is
 * this arrow's, pointing at the weapon pill (WeaponPill.jsx) with one line --
 * "Tap a weapon to switch" (a computer: "Click a weapon or press 1 2 3") --
 * and it is wanted only once Mayor Bro's first quest is turned in (tut_1: its
 * hand-in pays the bow and the staff) and a second weapon is yours: the
 * moment the worker's reward lands, never on a timer.  It ends at the first
 * switch (the slot in hand no longer the one it began on) or after SWAP_MS,
 * once a character.  It replaces SwapHint.jsx's callout (v2.3.3877), which
 * fired on two weapons alone. */

/* ── which lesson, and where (pure: server/test/guide-arrow.test.mjs) ── */

/** The weapon lesson's wants: the first quest's sword and shield only (the
 *  bow and the staff come later; their glow is enough). */
export function weaponWants(rpg) {
  const w = gearFlashWants(rpg);
  return { melee: w.melee, shield: w.shield, bow: false, staff: false };
}

/** The selectors the arrow tries, most specific first, for lesson `id`, given
 *  `shown(sel)` (is anything for it on the screen?).  [] for none. */
export function guideTargets(id, rpg, shown) {
  if (id === 'weapon') {
    const w = weaponWants(rpg);
    const folded = shown('[data-dash-fold="min"]') || shown('[data-land-fold="min"]');
    const tiles = gearFlashSelectors(w, false, true);
    const tileOnScreen = tiles.some(shown);
    return gearFlashSelectors(w, folded, tileOnScreen);
  }
  if (id === 'points') {
    /* v2.3.4172: inside the Points window (over the Bro card) there is
       nowhere left to go: no arrow (the coach's words say what the rows are) */
    if (shown('[data-bro-popup="Build"]')) return [];
    /* v2.3.6682 (card UI2-frame PR 2): under the new frame Bro is a tile on the
       Menu's root ([data-dest="hero"]) and the old hook [data-nav="hero"] is
       worn by the Menu button ([data-dash-ctl="menu"]): the tile first, then
       the Menu, each with its own words; asked only while the frame is drawn
       (a [data-dash-ctl] on screen), so under ?ui2=0 the list is today's */
    if (shown('[data-dash-ctl]')) return ['[data-section="Build"]', '[data-dest="hero"]', '[data-dash-ctl="menu"]', '[data-dash-fold="min"]', '[data-land-fold="min"]'];
    /* v2.3.6932 (card OG part 12): no frame drawn: Bro's button is the one tab's while it is live (oneBroNavSel),
       or the arrow pointed at a button gone from the row and fell to the handle */
    return ['[data-section="Build"]', oneBroNavSel(oneBroLive(false)), '[data-dash-fold="min"]', '[data-land-fold="min"]'];
  }
  if (id === 'forge') {
    /* v2.3.4196: only while the Smithy is open on another tab; on the Forge tab: nothing */
    /* v2.3.4303 (owner: "during the forge quest make the arrow point at the armor menu instead of the
       'forge' menu because your character already starts out with the copper sword"): the ARMOR tab
       when the Smithy has one (it needs the worker's armorforge cap), gone once you are on it;
       the Forge tab as before where there is none */
    if (shown('[data-smithy-tab="armor"]')) {
      if (shown('[data-smithy-tab="armor"][data-on="1"]')) return [];
      return ['[data-smithy-tab="armor"]'];
    }
    if (shown('[data-smithy-tab="forge"][data-on="1"]')) return [];
    return ['[data-smithy-tab="forge"]'];
  }
  if (id === 'swap') {
    // On touch the pill spans the whole controller. Point to a usable
    // alternative, preferring the raised staff so the arrow clears the bow.
    if (!shown('[data-weapon-pill][data-pad]')) return ['[data-weapon-pill]'];
    const other = '[data-pad-well][data-wpill-owned="1"][data-wpill-on="0"]';
    return [other + '[data-wpill-slot="staff"]', other];
  }
  /* v2.3.4343: CLOSE (the open band's fold button) / the harvest's gesture pad / the phone's special and shield buttons */
  if (id === 'close') return ['[data-dash-close="open"]', '[data-land-fold="open"]'];   /* the CLOSE word (BandGrip.jsx), not the grip's [data-dash-fold] bar over it */
  if (id === 'harvest') return ['[data-gather-surface]', '.bt-rjoy-base'];
  if (id === 'combat') return ['[data-special]', '[data-shield]'];
  return [];
}

/** The words beside the arrow, for what it points at (said "click" on a computer). */
/* v2.3.4396: with the game's swipe combat a sword's or a bow's special button ARMS the next attack; a
   staff's (and the old combat's) fires it */
function _armsSpecial() {
  try { return mcSwipes(typeof window !== 'undefined' && window._gameState ? window._gameState.current : null); } catch (e) { return false; }
}
export function guideWords(id, sel, computer) {
  /* v2.3.4130: the swap lesson names the keys on a computer */
  if (id === 'swap') return (computer === undefined ? onComputer() : !!computer) ? 'Click a weapon or press 1 2 3' : 'Tap a weapon to switch';
  // The old side column still shows CLOSE. The main dashboard has a red down arrow.
  if (id === 'close') {
    const face = /data-land-fold/.test(sel || '') ? 'words' : foldFace();
    return deskWords(face === 'plusminus' ? 'Tap the minus to see more of the world'
      : face === 'arrow' ? 'Tap the red down arrow to see more of the world' : 'Tap CLOSE to see more of the world', computer);
  }
  if (id === 'harvest') return 'Press E to collect, or drag here';
  if (id === 'combat') return /data-shield/.test(sel) ? deskWords('Tap to raise your shield', computer) : deskWords(_armsSpecial() ? 'Tap, then attack: your special' : 'Tap for a special attack', computer);
  let s = 'Tap here';
  if (/data-smithy-tab/.test(sel)) s = say(GUIDE, sel === '[data-smithy-tab="armor"]' ? 'dashGuide.arrowArmor' : 'dashGuide.arrowForge');
  else if (/data-dash-fold|data-land-fold/.test(sel)) s = 'Tap to open';
  else if (/data-nav="hero"/.test(sel) || (id === 'points' && sel === oneBroNavSel(true))) s = 'Tap Bro: points to spend';   /* v2.3.6932: the one tab's button is Bro's (card OG part 12) */
  else if (/data-nav="dashboard"/.test(sel)) s = 'Tap Gear';
  else if (/data-gear/.test(sel)) s = 'Tap to equip';
  else if (/data-dest="hero"/.test(sel)) s = say(GUIDE, 'dashGuide.arrowBro');   /* v2.3.6682: Bro's tile on the Menu's root */
  else if (/data-dash-ctl="menu"/.test(sel)) s = say(GUIDE, 'dashGuide.arrowMenuBro');   /* v2.3.6682: the Menu button, the road to Bro */
  else if (/data-section="Build"/.test(sel)) s = 'Tap Points';   /* v2.3.4172: the Bro card's Points row */
  return deskWords(s, computer);
}

/** v2.3.4130: the swap lesson's moment: the first quest turned in (its
 *  hand-in pays the bow and the staff) and more than one weapon yours. */
export function swapWanted(rpg) {
  const q = rpg && rpg._quests && typeof rpg._quests === 'object' ? rpg._quests : {};
  return q.tut_1 === 'turnedIn' && ownedWeaponSlots(rpg).length >= 2;
}

/* ═══ v2.3.4106: THE FIRST STEPS' MAYOR ═══
   The owner, 2026-11-03: "First sequence of events when first creating
   character should be welcome to Brotown, talk to mayor bro, equip weapons
   ...".  Step 2: the arrow points at Mayor Bro (ui/mayorScreen.js, the
   coach's own ring's rect) once the WELCOME plate has gone, until his
   dialogue is open or the first quest has a record. */
function mayorTalking() {
  try { const nm = document.querySelector('.bt-npcdlg-name'); return !!nm && /Mayor Bro/.test(nm.textContent || ''); } catch (e) { return false; }
}

/* ═══ v2.3.4196: THE FORGE QUEST'S TAB ═══
   The owner, watching their kid: "the quest where you need to forge something
   once you're in the menu put another one of the big arrows pointing you to
   the right blacksmith tab".  smith_2 (forge a greatsword, chest plate or
   greaves): the Smithy opens on Smelt, and the forge is the next tab over.
   The arrow points at it while the quest is active and unforged, and is done
   once the Forge tab has been opened (or after FORGE_MS), once a character. */
export const FORGE_MS = 120000;
export function forgeWanted(rpg) {
  const q = rpg && rpg._quests && typeof rpg._quests === 'object' ? rpg._quests : {};
  const k = rpg && rpg._questKills;
  return q.smith_2 === 'active' && !((k && Number(k.smith_2)) >= 1);
}
function forgeTabOpen() {
  /* v2.3.4303: the Armor tab opened counts too (the arrow aims at it where the Smithy has one) */
  try { return !!document.querySelector('[data-smithy-tab="forge"][data-on="1"], [data-smithy-tab="armor"][data-on="1"]'); } catch (e) { return false; }
}

/** Is lesson `id` wanted now, and is it finished?  `seen` the ms it has shown;
 *  `from` (the swap lesson, v2.3.4130) the slot in hand when it first showed. */
export function guideState(id, rpg, S, seen, now, from) {
  if (id === 'mayor') {
    const q = (rpg && rpg._quests) || {};
    const talked = !!q.tut_1 || mayorTalking();
    /* v2.3.4106: given up after MAYOR_MS of showing, as the others are */
    return { want: !talked && !q.tut_1, done: seen > 0 && (talked || seen >= MAYOR_MS) };
  }
  if (id === 'weapon') {
    const w = weaponWants(rpg);
    const want = w.melee || w.shield;
    return { want, done: seen > 0 && (!want || seen >= WEAPON_MS) };
  }
  if (id === 'forge') {
    const want = forgeWanted(rpg);
    return { want, done: seen > 0 && (!want || forgeTabOpen() || seen >= FORGE_MS) };
  }
  if (id === 'swap') {
    const swapped = seen > 0 && from != null && ((rpg && rpg.activeSlot) || 'melee') !== from;
    return { want: swapWanted(rpg), done: seen > 0 && (swapped || seen >= SWAP_MS) };
  }
  /* v2.3.4343: the owner's computer player "played almost the whole time with the dashboard up": during the
     first quest's steps in the world (taken, not handed in, the weapons on), the big arrow points at CLOSE */
  if (id === 'close') {
    const q = (rpg && rpg._quests) || {};
    const w = weaponWants(rpg);
    /* v2.3.6288 (card HB2 PR 9): "the weapons on" was read as "none waiting in the bag" alone, so in the moment
       after the first quest turned active and before the Mayor's sword reached the bag (the quest's state and the
       bag come in their own messages) nothing was waiting AND nothing was on: CLOSE showed before the weapon arrow
       (card RR's find on a phone, mp-firststeps part 6).  Now a weapon must be on, as the rule above says. */
    const want = q.tut_1 === 'active' && !!(rpg && rpg.weapon) && !(w.melee || w.shield);
    return { want, done: seen > 0 && (!want || seen >= CLOSE_MS || q.tut_1 === 'turnedIn') };
  }
  /* the harvest's window is open on a computer: the arrow points at the gesture pad (the big E key by the
     character is ui/deskTeach.js's); ends when three harvests are done */
  if (id === 'harvest') {
    const owed = harvestCoachWanted(S && S.myId);
    return { want: onComputer() && owed && gestureWanted(S), done: seen > 0 && !owed };
  }
  /* after the first kill, a phone's big arrow at the special / shield buttons (a computer gets deskTeach's tips card) */
  if (id === 'combat') {
    return { want: !onComputer() && killedAny(rpg), done: seen > 0 && seen >= COMBAT_MS };
  }
  if (id === 'points') {
    const placed = pointsTipDone(rpg);
    return { want: !placed && pointsTipWanted(rpg, S, now), done: seen > 0 && (placed || seen >= POINTS_MS) };
  }
  return { want: false, done: true };
}

/** Lessons a character that started again is owed once more: the weapon
 *  lesson while the Mayor's first quest was never taken, the points lesson
 *  while no point was ever earned or placed.  (A lesson can only have been
 *  marked done past those, so a mark is never cleared and set in turn.) */
export function guideOwedAgain(rpg) {
  const out = [];
  if (!rpg) return out;
  const q = rpg._quests && typeof rpg._quests === 'object' ? rpg._quests : {};
  if (!q.tut_1) out.push('weapon', 'mayor');
  if (q.tut_1 !== 'turnedIn') out.push('swap');
  if (!killedAny(rpg)) out.push('combat');   /* v2.3.4343 */
  if (q.smith_2 !== 'turnedIn') out.push('forge');   /* v2.3.4196 */   /* v2.3.4130 */
  const p3 = rpg.prog3;
  /* v2.3.7241: six flexible points also count. A player saving them has
     already earned a level, so don't keep restarting the first lesson. */
  if (p3 && typeof p3 === 'object' && !pointsTipDone(rpg) && !pointsWaiting(rpg).total) out.push('points');
  return out;
}

/* ── remembered per character ── */
function loadDone(id) {
  try { const v = JSON.parse(localStorage.getItem(LS_PREFIX + id) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}
function saveDone(id, v) {
  try { if (v && Object.keys(v).length) localStorage.setItem(LS_PREFIX + id, JSON.stringify(v)); else localStorage.removeItem(LS_PREFIX + id); } catch (e) { /* private window: shown again next time */ }
}

/* ── the arrow ── */
let _timer = null, _el = null, _bob = null, _label = null, _side = null;
const _seen = { mayor: 0, weapon: 0, swap: 0, points: 0, forge: 0, close: 0, harvest: 0, combat: 0 };
let _swapFrom = null;   /* v2.3.4130: the slot in hand when the swap lesson first showed */
let _lastTick = 0, _who = null, _done = {};
const qa = { lesson: null, sel: null, side: null, rect: null, target: null, n: 0, off: false, done: {} };

/* never two: any arrow on the page that is not this one goes (a stale copy
   was seen left at the fold handle's spot once in mp-guidearrow's runs) */
function sweepStrays() {
  try { document.querySelectorAll('[data-guide-arrow]').forEach((e) => { if (e !== _el) e.remove(); }); } catch (e) { /* none */ }
}
function ensureEl() {
  sweepStrays();
  if (_el && _el.parentNode) return _el;
  const el = document.createElement('div');
  el.setAttribute('data-guide-arrow', '');
  el.setAttribute('aria-hidden', 'true');
  const s = el.style;
  s.position = 'fixed'; s.left = '0px'; s.top = '0px'; s.width = SIZE + 'px'; s.height = SIZE + 'px';
  s.pointerEvents = 'none'; s.zIndex = '9050';
  /* no glide yet: it comes up where it points (place() turns the glide on
     after its first spot, so it never flies in from the corner) */
  const bob = document.createElement('div');
  bob.style.width = SIZE + 'px'; bob.style.height = SIZE + 'px';
  bob.innerHTML = ARROW_SVG;
  // Rotate the holder and move the SVG along its own axis. The bounce
  // then follows the actual bearing even when the arrow is near a corner.
  const art = bob.firstElementChild;
  if (art) {
    art.style.display = 'block';
    if (!calm() && art.animate) {
      try { art.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(10px)' }, { transform: 'translateY(0)' }], { duration: 900, iterations: Infinity, easing: 'ease-in-out' }); } catch (e) { /* still */ }
    }
  }
  el.appendChild(bob);
  const label = document.createElement('div');
  const ls = label.style;
  label.setAttribute('data-guide-arrow-words', '');   /* v2.3.6791: its words, placed clear of the controller (place) */
  label.setAttribute('data-tutor', 'arrow');
  ls.position = 'absolute'; ls.left = '0px'; ls.whiteSpace = 'nowrap';
  ls.font = '700 13px/1.2 system-ui, -apple-system, sans-serif'; ls.color = '#FFF6D6';
  ls.background = 'rgba(17,25,29,.92)'; ls.border = '1.5px solid ' + GOLD; ls.borderRadius = '8px'; ls.padding = '3px 8px';
  el.appendChild(label);
  document.body.appendChild(el);
  _el = el; _bob = bob; _label = label; _side = null;
  return el;
}
function hide() {
  const hadEl = !!_el;
  if (_el) { try { _el.remove(); } catch (e) { /* gone */ } }
  _el = null; _bob = null; _label = null; _side = null;
  if (hadEl || !qa._swept) { qa._swept = true; sweepStrays(); }
  qa.lesson = null; qa.sel = null; qa.side = null; qa.rect = null; qa.target = null;
}
/* where the arrow's corner goes to point at r from `side` (CSS px) */
function spotOf(r, side) {
  const cx = r.left + r.width / 2;
  const vw = window.innerWidth || 0;
  return {
    left: side === 'left' ? r.left - GAP - SIZE : Math.max(2, Math.min(vw - SIZE - 2, cx - SIZE / 2)),
    top: side === 'left' ? r.top + r.height / 2 - SIZE / 2 : side === 'above' ? r.top - GAP - SIZE : r.top + r.height + GAP,
  };
}
// The holder may be clamped inside the screen or moved clear of the
// controller. Aim its downward-authored SVG from the final position.
export function guideAim(r, side, left, top) {
  const x = side === 'left' ? r.left : r.left + r.width / 2;
  const y = side === 'left' ? r.top + r.height / 2 : side === 'above' ? r.top : r.top + r.height;
  return { x, y, angle: Math.atan2(left + SIZE / 2 - x, y - top - SIZE / 2) };
}
function aimAt(r, side, left, top) {
  const { x, y, angle } = guideAim(r, side, left, top);
  if (qa.angle !== angle || !qa.target) _bob.style.transform = 'rotate(' + angle + 'rad)';
  qa.angle = angle;
  qa.target = { x: Math.round(x), y: Math.round(y), left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
}
/* ═══ v2.3.4360: THE MAYOR'S ARROW IS ON HIM EVERY FRAME ═══
   The owner: "the reticle around mayor bro is pretty obnoxious with movement
   (the frames are gritty)".  Mayor Bro stands in the WORLD, so on the page he
   moves whenever the camera does; the arrow found him on its 250 ms tick and
   glided for 200 ms to where he had been, a stutter after him all the way
   there.  The tick still decides everything (is the lesson owed, is he on
   top, which side to point from); between ticks the arrow is put where he is
   after each frame is drawn (ui/afterFrame.js), on whole device pixels as
   the camera is, with no glide -- and nothing is written on a frame he did
   not move in. */
let _followS = null;      /* the game state's getter, while the arrow points at him */
let _followAt = { left: NaN, top: NaN };
function followFrame() {
  if (!_followS || !_el || !_side || qa.lesson !== 'mayor') return;
  let S = null;
  try { S = _followS(); } catch (e) { S = null; }
  const mr = S ? mayorScreenRect(S) : null;
  if (!mr) return;   /* off the screen: the tick takes the arrow down */
  const at = spotOf(mr, _side);
  const left = onDevicePx(at.left), top = onDevicePx(at.top);
  aimAt(mr, _side, left, top);
  if (left === _followAt.left && top === _followAt.top) return;
  _followAt.left = left; _followAt.top = top;
  _el.style.left = left + 'px'; _el.style.top = top + 'px';
  qa.rect = { left, top, w: SIZE, h: SIZE };
  qa.frames = (qa.frames || 0) + 1;
}
let _stopFollow = null;

/* point at rect r from above (down), or from below (up) when there is no room
   above; v2.3.4106: or from its LEFT (pointing right) when `fromLeft` and
   there is room -- the Mayor's step, whose coach card stands over his head.
   v2.3.4360: `follow` -- r is something in the world, placed again after
   every frame (followFrame): no glide, whole device pixels */
function place(r, words, fromLeft, follow, pointsButton = false) {
  ensureEl();
  /* (only while the game is drawing frames: on a page where it is not, the
     tick alone moves the arrow, gliding as it always did) */
  follow = !!follow && framesRunning();
  /* v2.3.4106: above unless there is no room -- or the minimap's box is
     there (Mayor Bro at a computer's spawn stands half under it) */
  let side = r.top >= SIZE + GAP + 4 ? 'above' : 'below';
  if (side === 'above') {
    const m = typeof window !== 'undefined' ? window.__btWheelMini : null;
    const ax = r.left + r.width / 2, at = r.top - GAP - SIZE;
    if (m && m.w > 0 && ax + SIZE / 2 > m.left && ax - SIZE / 2 < m.left + m.w && at < m.top + m.h && r.top > m.top) side = 'below';
  }
  if (fromLeft && r.left >= SIZE + GAP + 4) side = 'left';
  /* v2.3.7241: the controller is right above the Points shortcut. Come
     up from the bag when it fits so the tip lands on the button. */
  if (pointsButton && r.bottom + GAP + SIZE + WORDS_H + 8 <= winVh()) side = 'below';
  const vw = window.innerWidth || 0;
  const sp = spotOf(r, side);
  const left = follow ? onDevicePx(sp.left) : Math.round(sp.left);
  let top = follow ? onDevicePx(sp.top) : Math.round(sp.top);
  const first = !_el.style.transition;
  const glide = follow ? 'none' : 'left .2s ease-out, top .2s ease-out';
  if (!first && _el.style.transition !== glide) _el.style.transition = glide;
  _el.style.left = left + 'px'; _el.style.top = top + 'px';
  _followAt.left = follow ? left : NaN; _followAt.top = follow ? top : NaN;
  if (_side !== side) {
    _side = side;
    const ls = _label.style;
    if (side === 'above') { ls.top = ''; ls.bottom = (SIZE + 2) + 'px'; } else { ls.bottom = ''; ls.top = (SIZE + 2) + 'px'; }
  }
  if (_label.textContent !== words) _label.textContent = words;
  _label.style.display = words ? '' : 'none';   /* v2.3.4106: no words, no box (the Mayor's card names him) */
  /* the words over the arrow's middle, but kept 4 px inside the screen (an
     arrow at the band's left end would put half of them off it) */
  const lw = _label.offsetWidth || 0;
  const want = left + SIZE / 2 - lw / 2;
  const at = Math.max(4, Math.min(vw - 4 - lw, want));
  _label.style.left = Math.round(at - left) + 'px';
  /* ═══ v2.3.6791: ITS WORDS NEVER ON THE CONTROLLER (card UI3 PR 11) ═══
     The owner, 2026-11-27: "Needs to fix tutorial messages over new
     controller area."  Sideways, pointing down at Gear (under the shell),
     "Tap to open" stood on the rail and the stick's lobe.  The arrow may
     touch what it points past; its WORDS may not: where they would meet a
     housing, the arrow goes up by what the rule (game/tutorClear.js) lifts
     them, still pointing down at its target.  Only from above or the left
     (from below the words would cover the target). */
  if (words && side !== 'below' && _sheetPx >= 0) {
    const keep = _keep();
    if (keep.length) {
      const bandTop = (winVh() || 0) - Math.max(0, _sheetPx);
      const wTop = side === 'above' ? top - 2 - WORDS_H : top + SIZE + 2;
      const got = clearOf(fromTop(wTop, WORDS_H, at, lw, bandTop), keep);
      const dy = got.moved ? Math.ceil(bandTop - got.hi - wTop) : 0;
      if (dy < 0) {
        const nt = follow ? onDevicePx(top + dy) : Math.round(top + dy);
        _el.style.top = nt + 'px';
        if (follow) _followAt.top = nt;
        top = nt;
        qa.lifted = -dy;
      } else qa.lifted = 0;
    }
  }
  /* v2.3.6791: the glide is switched on only now, after the words' lift: on
     its first placing the arrow appears where it stands, never gliding up
     off the controller from where it would have been */
  if (first) { void _el.offsetWidth; _el.style.transition = glide; }
  qa.side = side;
  qa.rect = { left, top, w: SIZE, h: SIZE };
  aimAt(r, side, left, top);
}

/* v2.3.6791: the band's height (--sheet-h), read in tick() only when an arrow
   with words is actually placed (zero getComputedStyle when hidden or idle). */
let _sheetPx = -1;
function tick(getS) {
  _sheetPx = -1;
  const now = Date.now();
  const dt = _lastTick ? Math.min(1000, now - _lastTick) : 0;
  _lastTick = now;
  if (offByUrl()) { qa.off = true; hide(); return; }
  let S = null;
  try { S = getS && getS(); } catch (e) { S = null; }
  const rpg = S && S.rpg;
  /* v2.3.4136: and never while a loading screen is up (ui/loadingGate.js) */
  if (!S || !rpg || !S.__introLiftedAt || S._zoneLoading || !worldReady(now)) { hide(); return; }
  const who = S.myId || null;
  if (!who) { hide(); return; }
  if (who !== _who) { _who = who; _done = loadDone(who); _seen.mayor = 0; _seen.weapon = 0; _seen.swap = 0; _seen.points = 0; _seen.forge = 0; _seen.close = 0; _seen.harvest = 0; _seen.combat = 0; _swapFrom = null; }
  for (const id of guideOwedAgain(rpg)) if (_done[id]) { delete _done[id]; _seen[id] = 0; saveDone(who, _done); }
  qa.done = Object.assign({}, _done);
  /* v2.3.4106: the Mayor's last -- a lesson that is wanted beats him (a
     character with points who never took his quest is shown the points).
     v2.3.4130: swap after the weapon lesson, before the points */
  for (const id of ['harvest', 'weapon', 'swap', 'forge', 'points', 'combat', 'close', 'mayor']) {
    if (_done[id]) continue;
    const st = guideState(id, rpg, S, _seen[id], now, id === 'swap' ? _swapFrom : null);
    if (st.done) { _done[id] = 1; saveDone(who, _done); qa.done = Object.assign({}, _done); continue; }
    if (!st.want) continue;
    if (id === 'mayor') {
      /* v2.3.4106: after the welcome plate, never past Skip tutorial, and
         at him on the page (a world rect, not a DOM element) */
      if (_pace.skipped() || _pace.plateUp(now)) continue;
      const mr = mayorScreenRect(S);
      if (!mr || !onTop(mr, null)) continue;   /* v2.3.4166: not over an open card */
      if (_seen[id] === 0) qa.n++;
      _seen[id] += Math.max(1, dt);
      qa.lesson = id; qa.sel = 'mayor';
      place({ left: mr.left, top: mr.top, width: mr.width, height: mr.height, right: mr.left + mr.width, bottom: mr.top + mr.height }, '', true, true);
      return;
    }
    const shown = (sel) => { try { return Array.from(document.querySelectorAll(sel)).some((el) => !!shownRect(el)); } catch (e) { return false; } };
    const hit = firstShown(guideTargets(id, rpg, shown));
    if (!hit || !onTop(hit.r, hit.el)) continue;   /* v2.3.4166: not over an open card */
    const pointsButton = id === 'points' && hit.el.hasAttribute('data-points-nav');
    if (pointsButton && (_pace.skipped() || _pace.plateUp(now) || shown('[data-point-award]'))) continue;
    if (_seen[id] === 0) { qa.n++; if (id === 'swap') _swapFrom = rpg.activeSlot || 'melee'; }
    _seen[id] += Math.max(1, dt);
    qa.lesson = id; qa.sel = hit.sel;
    const words = guideWords(id, hit.sel);
    if (words) {
      try { const cs = getComputedStyle(document.documentElement); const v = parseFloat(cs.getPropertyValue('--sheet-h')); _sheetPx = v >= 0 ? v : (parseFloat(cs.getPropertyValue('--dash-h')) || 0); } catch (e) { _sheetPx = -1; }
    }
    if (pointsButton) place(hit.r, words, false, false, true);
    else place(hit.r, words);
    return;
  }
  hide();
}

/** Start the arrow (QuestCoach mounts it once); returns the stop. */
export function startGuideArrow(getS, pace) {
  if (pace && typeof pace.plateUp === 'function' && typeof pace.skipped === 'function') _pace = pace;
  if (_timer || typeof document === 'undefined') return stopGuideArrow;
  /* ═══ v2.3.6286: THE TICK AT THE TOP OF THE GAME'S NEXT FRAME (card HB2 PR 7; `?afterpaint`) ═══
     Each tick measures the page: what answers over the target (onTop's elementFromPoint), every candidate's rect
     (`shown`), the Mayor's place, the label's width.  From a timer's turn the page's layout is whatever the frames
     and React left it, so the first read laid the whole page out there (`wrapped > tick$1 > onTop >
     elementFromPoint`, `shown > querySelectorAll`: 22 to 32 ms on budget-android, docs/plan/census/HB-holds.md
     row 18).  Under `?afterpaint` (ON) the timer asks for the tick and it runs at the top of the game's next frame
     (framePacer.js beforeDraw), where the page the browser has just drawn is laid out: the arrow moves a frame
     later, on the same quarter-second beat.  `?afterpaint=0`: on the timer, as before. */
  let asked = false;
  _timer = setInterval(() => {
    if (!AFTER_PAINT) { tick(getS); return; }
    if (asked) return;
    asked = true;
    beforeDraw(() => { asked = false; if (_timer) tick(getS); });
  }, TICK_MS);
  /* v2.3.4360: ...and after every frame, while it points at Mayor Bro */
  _followS = getS;
  _stopFollow = onAfterFrame(followFrame);
  tick(getS);
  return stopGuideArrow;
}
export function stopGuideArrow() {
  if (_timer) { clearInterval(_timer); _timer = null; }
  if (_stopFollow) { _stopFollow(); _stopFollow = null; }
  _followS = null;
  _lastTick = 0;
  hide();
}

/* QA (mp-questcoach, mp-pointstips, the UI review's guide-arrow): what it
   shows and where, and a way to forget this character's lessons */
try {
  if (typeof window !== 'undefined') {
    qa.forget = () => { if (_who) saveDone(_who, {}); _done = {}; _seen.mayor = 0; _seen.weapon = 0; _seen.swap = 0; _seen.points = 0; _seen.forge = 0; _seen.close = 0; _seen.harvest = 0; _seen.combat = 0; _swapFrom = null; };
    window.__btGuideArrow = qa;
  }
} catch (e) { /* no page */ }
