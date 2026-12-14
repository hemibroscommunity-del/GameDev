/* ═══ v2.3.3407: A COMPUTER'S KEYS, AND THE LETTERS THAT SHOW THEM ═══
   The owner: "For computer usage if there's a key that makes sense to use for
   a certain action just put the letter next to the icon or action in a
   tasteful way."

   ONE TABLE, READ BY BOTH SIDES.  desktopControls.js binds each key, and the
   button that does the same thing wears its letter -- `data-key` on the
   button, drawn by game.css only under a mouse (`@media (pointer:fine)`), so a
   phone never shows one and a letter can never promise one thing while its
   key does another.  The letter is CSS's generated content, never a text
   node: quest scenarios read the cards' words (QuestOfferPanel's note), and a
   letter in the DOM would have put "J" into them.

   THE LETTERS.  The ones PC games give these places, kept clear of every key
   the game already uses (WASD, Q E R F G T V X C H B, Tab, 1-3, Space, Shift,
   Esc): I the bag (the inventory, at the dashboard's rest), P your character,
   J the quest journal, L life skills, K the codex (between those two on the
   home row), O more (options); M the world map.  B was the bag here until main
   gave B to the emotes (v2.3.3391, "B for Bro"), so the bag is I, as many PC
   games have it; the chat box's smiley, the emotes' button, wears the B.  Each opens its page, and pressed again
   closes it, as games do.  Enter presses a dialogue's own button (Next,
   Accept Quest) -- `data-enter`; Esc a window's ✕ -- `data-esc`.

   NEVER WITH Ctrl, Cmd OR Alt: those are the browser's (Ctrl+P prints, Cmd+L
   is the address bar, Ctrl+J the downloads).  Nothing here imports React:
   NavRail reads NAV_KEYS. */
import { pointsShortcut, openPoints } from '@/ui/mobile/sheet/pointsRoute.js';
import { dashboardPanelBus } from '@/ui/mobile/dashboardPanelBus.js';
import { dashMinBus } from '@/ui/mobile/dashMinBus.js';
import { playIsLandscape } from '@/ui/mobile/playViewport.js';
import { menus3Active, menus3Go, menus3Key, menus3ShutToday } from '@/ui/menus3/menus3Wire.js';   /* v2.3.6879: the shut road drops the ways back too */
import { menus3KeyRoad } from './menus3Router.js';   /* v2.3.6865: a page key's road under ?menus3 */   /* v2.3.6863: J opens World Quests in the new panel (card MN step 7); v2.3.6865: I, P, L Bro's three (step 6) */

/** The dashboard's buttons (BottomDashboard RAIL_ITEMS ids) -> a letter.
    v2.3.4172: five buttons (Gear, Bro, Quests, Codex, More); `skills` keeps
    its L, which opens the Life Skills page under Bro (the owner: "Lifeskills
    move inside Bro"), worn by the Bro card's Life Skills row (data-key). */
/* v2.3.4393: U the Leaderboards (the sixth button): free, and beside I, O
   and P on the top row, where the other pages' letters are. */
export const NAV_KEYS = Object.freeze({
  dashboard: 'I', hero: 'P', quests: 'J', skills: 'L', encyclopedia: 'K', more: 'O', leaderboard: 'U',
});
/** The world map (WorldMapOverlay.jsx), from the Wheel's minimap. */
export const MAP_KEY = 'M';
/** v2.3.3776: the skateboard (ui/panels/RideButton.jsx): on and off, in
    BroTown's safe ground.  Z, free on the bottom row beside X (the jump;
    the roll since v2.3.3844). */
export const RIDE_KEY = 'Z';
/** v2.3.7005: E, the use key (desktopControls runInteract), worn by the
    town plot's step button (FarmBedPrompt.jsx: card FRM PR 5). */
export const USE_KEY = 'E';
/** v2.3.4151: the three weapons (desktopControls.js Digit1-3), worn by the
    computer's weapon bar (WeaponBar.jsx): activeSlot -> its key. */
export const WEAPON_KEYS = Object.freeze({ melee: '1', ranged: '2', staff: '3' });

const NAV_BY_CODE = Object.create(null);
Object.keys(NAV_KEYS).forEach(function (id) { NAV_BY_CODE['Key' + NAV_KEYS[id]] = id; });

/** KeyboardEvent.code -> the dashboard destination its key opens, or null. */
export function navIdForCode(code) {
  return (typeof code === 'string' && NAV_BY_CODE[code]) || null;
}

/** A browser's own shortcut (Ctrl, Cmd or Alt held): never the game's. */
export function browserChord(e) {
  return !!(e && (e.ctrlKey || e.metaKey || e.altKey));
}

/**
 * What a destination's key does: what a tap on its button does (NavRail),
 * and pressed with its page already open, closes it (a toggle, as the keys
 * of a game's windows are).  I is the bag: with a page open it goes back to
 * the band at rest -- where the bag is -- and at rest it folds the band away
 * or brings it back (the CLOSE / OPEN pill's job).  Sideways the bag is the
 * side column's 'dashboard' page (NavRail's v2.3.2158 rule).
 */
export function navKey(id) {
  const bus = dashboardPanelBus;
  /* v2.3.6863 (card MN step 7): under ?menus3 J is the World button's key (its dock button wears it):
     the new panel on Quests, J again closes it, as the button does */
  if (id === 'quests' && menus3Active() && menus3Go('dock.world')) return;
  /* v2.3.6865 (card MN step 6): and I, P, L Bro's Bag, Power and Skills (the Bag and Power steps left
     I and P on today's screens); any other page key opens today's page with the new panel shut first,
     one menu at a time (menus3Router.js menus3KeyRoad) */
  if (menus3Active()) {
    const r = menus3KeyRoad(id);
    if (r.road === 'panel' && menus3Key(r.section)) return;
    if (r.shut) menus3ShutToday();   /* v2.3.6879: and the picker's way back with it (O, sitting 76) */
  }
  /* v2.3.6681: under the new frame (card UI2-frame's reading 7) I is Gear, O
     the Menu (resumed), and P, J, U, K, L open their pages as today; each
     pressed with its own up closes the dashboard (dashNav.js dashNavKey) */
  if (bus.frameOn && bus.frameOn()) { bus.key(id); return; }
  const open = bus.state.mode === 'expanded';
  if (id === 'hero' && pointsShortcut && !(open && bus.root() === id)) { openPoints(); return; }
  if (id === 'dashboard') {
    if (playIsLandscape()) {
      if (open && bus.root() === 'dashboard') bus.toBar();
      else bus.open('dashboard');
      return;
    }
    if (open) { bus.toBar(); dashMinBus.set(false); return; }
    dashMinBus.set(!dashMinBus.min);
    return;
  }
  /* v2.3.4172: L opens the Life Skills page under Bro (the bus puts 'skills'
     there), and pressed with that page showing closes it, as every page key
     does */
  if (id === 'skills') {
    if (open && bus.current() === 'skills') bus.toBar();
    else bus.open('skills');
    return;
  }
  if (open && bus.root() === id) bus.toBar();
  else bus.open(id);
}

/**
 * The control IN FRONT that matches `sel`: on the screen, and a press at its
 * middle reaches it -- nothing drawn over it (a window over a window hides the
 * one behind's ✕ under its scrim).  The last such in the page's order, which
 * paints over the ones before it.  null when there is none.
 * v2.3.6681 (card UI2-frame, part 3): the INNERMOST first.  The frame's Close
 * (the kit's header, `data-esc-outer`) shuts the whole dashboard, and it can
 * come after a page's own ✕ in the page's order (the Ranks picker's: Esc
 * with the picker up shut the dashboard, the picker with it).  An outer ✕ is
 * pressed only when no other is in front: a picker, a menu or a popup inside
 * a page closes first, then the page's Close.  A hidden, covered or removed
 * inner ✕ is not in front, so it never keeps the Close from its press.
 * (tools/guards/esc-front.test.mjs)
 */
export function frontControl(sel, doc) {
  doc = doc || (typeof document !== 'undefined' ? document : null);
  if (!doc || !doc.querySelectorAll) return null;
  const vw = typeof innerWidth === 'number' ? innerWidth : 0;
  const vh = typeof innerHeight === 'number' ? innerHeight : 0;
  let front = null, outer = null;
  const list = doc.querySelectorAll(sel);
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
    const at = doc.elementFromPoint(x, y);
    if (!(at && (at === el || el.contains(at)))) continue;
    if (el.hasAttribute && el.hasAttribute('data-esc-outer')) outer = el;
    else front = el;
  }
  return front || outer;
}

/**
 * Press `el` as a mouse would.  A click, unless it says `data-esc="up"`: the
 * two ✕s that act on pointerup (ItemDetailPopup, InfoPopup -- a click there
 * does nothing) get the pointer's press and release instead.
 */
export function pressControl(el) {
  if (!el) return false;
  if (el.getAttribute && el.getAttribute('data-esc') === 'up' && typeof PointerEvent === 'function') {
    const o = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0 };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
    return true;
  }
  if (typeof el.click === 'function') { el.click(); return true; }
  return false;
}

/** What Esc presses: a window's ✕ (or its "Not now"). */
export const ESC_SEL = '[data-esc], .bt-inspect-close';
/** What Enter presses: a dialogue's own button. */
export const ENTER_SEL = '[data-enter]';
