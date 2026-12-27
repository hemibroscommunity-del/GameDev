/* ═══ v2.3.6923: THE HUD AS THE OWNER LAID IT OUT, UNDER THE FORMER LOOK -- ITS RULES (card OG, PR 2) ═══
 *
 * The owner, 2026-11-29 (about 12:50 UTC, in the orchestrator's session,
 * shown the former dashboard), on an iPhone: "Keep hud but move settings to
 * top left bar. Move stat resource bars below hud. Move player name below
 * hud. Instead of to right of it. Move weapon xp bar somewhere else. Make on
 * screen displays like party count, quests, fully removable by tapping (can
 * bring back in alerts button notification bell - put it below minimap)".
 *
 * Point by point (docs/plan/cards/OG.md, PR 2's boxes a to f), each the
 * default under the former look (`?ui2=0`, src/game/switches.js FORMER_LOOK)
 * with its own way back; the new frame (`?ui2=1`) keeps its own HUD and gear:
 *   (a) SETTINGS from a gear at the top bar's LEFT end (ZoneHeader.jsx), before
 *       the log-out door: `?topgear=0` none.  Under the new menus the gear by
 *       the minimap (Menus3Gear.jsx) is theirs, so this one is not drawn there.
 *   (b) THE HEALTH, MANA AND ENERGY BARS under the face (HudBelow.jsx): the
 *       Gear card's three (GearTab.jsx: HP on the display scale, MP and EN as
 *       they are, in its order), kept there too;
 *   (c) THE NAME under the face, over the bars (it stood to the face's right,
 *       over the weapon's bar);
 *   (d) THE WEAPON'S XP BAR leaves the HUD for the top bar's middle, where it
 *       already showed what you earn before the HUD (ZoneHeader.jsx, v2.3.3695:
 *       the owner's "an XP Popup and an Xp bar to appear with the icon of
 *       whatever primary combat skill you're earning Xp in ... Then disappears
 *       again"): the skill's picture, its level, the bar and "45 / 120", for
 *       its seconds after each gain, the logo back after.  Never both (the
 *       HUD's bar is gone).  (b), (c) and (d) are one switch, `?hudbelow=0`:
 *       the HUD as it was (the face, the name and the bar to its right).
 *   (e) THE DISPLAYS THAT TELL YOU THINGS (TAP_AWAY: the party's chip, the
 *       quest tracker; the World Chat feed already folds with one tap,
 *       notifBus) each wear a small x: a tap takes it away and it STAYS away
 *       on this phone (HIDDEN_KEY), whatever reloads;
 *   (f) THE BELL under the minimap (AlertsBell.jsx) brings them back: a tap
 *       opens a small window with each display (Show / Hide), the World Chat
 *       feed's own switch (notifBus.setShut, today's) and today's
 *       Notifications page (More -> Notifications), the unread count on the
 *       bell as it is on More.  (e) and (f) are one switch, `?tapaway=0`:
 *       no x and no bell, every display as before.
 *
 * No React and no read of the page's layout here: node tests it
 * (tools/guards/og-hud.test.mjs).  The drawing reads these numbers only.
 */
import { readerFor, sw } from './switches.js';
import { hudScale } from './bigHud.js';

/* ═══ THE SWITCHES: each on unless its `=0` (this visit; the former look's own memory is ?ui2's) ═══ */
/** (b) (c) (d): the name and the bars under the face, the weapon's bar on the top bar. */
export function hudBelowWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('hudbelow') : sw('hudbelow')); }
/** (a): the gear at the top bar's left end. */
export function topGearWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('topgear') : sw('topgear')); }
/** (e) (f): the x on each display and the bell under the minimap. */
export function tapAwayWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('tapaway') : sw('tapaway')); }

/** Each is drawn only under the former look (`frame` false: the new frame is
 *  off), and the gear only where the new menus' own gear is not. */
export function hudBelowLive(frame, search) { return !frame && hudBelowWanted(search); }
export function topGearLive(frame, menus3, search) { return !frame && !menus3 && topGearWanted(search); }
export function tapAwayLive(frame, search) { return !frame && tapAwayWanted(search); }

/* ═══ (b) (c): THE LAYOUT, in CSS px at scale 1 (the group's --ha-k times each) ═══
   The face and its badge are the owner's pictures as HudArt.jsx draws them
   (hudArt.js HUD_ART: the ring 48, the badge hanging to 52).  Under them, at
   the same left: the name (one line, 12 px), then the three bars, each 12
   tall with its picture, its letters and its numbers inside (VitalBar.jsx,
   the Gear card's), 3 px apart.  The group is the bars' width: 124. */
export const OG_HUD = Object.freeze({
  W: 124,
  FACE_H: 52,
  NAME_Y: 54, NAME_H: 15, NAME_SIZE: 12,
  BAR_Y: 71, BAR_H: 12, BAR_GAP: 3,
  /* the stack under the group (the status chips, the party chip): its gap */
  GAP: 4,
  /* the least scale sideways, where the room over the controller is short */
  MIN_K: 0.7,
  /* sideways, more air over the stick's lobe than bigHud's 8 (its lobe is an
     estimate from the controller's reference: at 844 x 390 the bars ended 2 px
     over the drawn lobe with 8 alone; measured on the test box, mp-oghud 3) */
  SIDE_AIR: 20,
});
/** The three bars' order: the Gear card's (GearTab.jsx vitals). */
export const OG_VITALS = Object.freeze(['hp', 'mana', 'stamina']);
/** The group's height at scale 1: the face, the name, the three bars. */
export const OG_HUD_H = OG_HUD.BAR_Y + OG_VITALS.length * OG_HUD.BAR_H + (OG_VITALS.length - 1) * OG_HUD.BAR_GAP;
/** Where each bar's top is, at scale 1. */
export function ogBarTop(i) { return OG_HUD.BAR_Y + i * (OG_HUD.BAR_H + OG_HUD.BAR_GAP); }
/** The stack under the group (game.css --bt-charhud-h), px, at scale `k`. */
export function ogHudStack(k) { return Math.round(OG_HUD_H * (k > 0 ? k : 1) + OG_HUD.GAP); }
/** Sideways the party chip stands beside the group: its left, px, at scale `k`. */
export function ogPartyLeft(k) { return Math.round(8 + OG_HUD.W * (k > 0 ? k : 1) + 8); }

/** THE GROUP'S SCALE.  The face grows as today's HUD does (bigHud.js
 *  hudScale: towards twice, as wide as the room left of the minimap allows
 *  for today's 184 px group, so the face is the size it was); sideways the
 *  room above the controller's stick is asked for THIS group's height, and
 *  where even today's size does not fit there it is drawn smaller (never
 *  under MIN_K), so the bars never reach the stick.  `on` false (`?bighud=0`,
 *  a computer): null, today's (1, sideways .92, by hudArt.css). */
export function ogHudScale({ worldW, worldL = 0, short = false, worldH = 0, on = true } = {}) {
  if (!on) return null;
  const s = hudScale({ worldW, worldL, short, worldH, on: true, hudH: OG_HUD_H + (short ? OG_HUD.SIDE_AIR : 0) });
  let k = s.k;
  if (short && s.tall < k) k = Math.max(OG_HUD.MIN_K, Math.floor(s.tall * 100 + 1e-9) / 100);
  return { k, today: s.today, w: Math.round(OG_HUD.W * k * 100) / 100, h: Math.round(OG_HUD_H * k * 100) / 100 };
}

/** THE BARS' NUMBERS (b): [{ kind, cur, max, frac }] in OG_VITALS' order, or
 *  null before the worker's record (no guessed "100/100").  `rpg` the
 *  character (S.rpg), `toDisplay` the HP display scale (gameSystems.js
 *  toDisplayHp, handed in so node needs no game tables): HP on it, MP and EN
 *  as they are, as the Gear card shows them. */
export function ogVitals(rpg, toDisplay) {
  if (!rpg || typeof rpg !== 'object' || !(Number(rpg.maxHp) > 0)) return null;
  const disp = typeof toDisplay === 'function' ? toDisplay : (n) => n;
  const one = (kind, cur, max) => {
    const c = Math.max(0, Number(cur) || 0), m = Math.max(1, Number(max) || 0);
    return { kind, cur: Math.ceil(c), max: Math.ceil(m), frac: Math.max(0, Math.min(1, c / m)) };
  };
  const by = {
    hp: () => one('hp', disp(rpg.hp || 0), disp(rpg.maxHp || 100)),
    mana: () => one('mana', rpg.mana || 0, rpg.maxMana || 100),
    stamina: () => one('stamina', rpg.stamina || 0, rpg.maxStamina || 100),
  };
  return OG_VITALS.map((kind) => by[kind]());
}
/** A key that changes only when what the bars show changes (the drawing redraws on it alone). */
export function ogVitalsKey(v) {
  return v ? v.map((b) => b.kind + b.cur + '/' + b.max).join(',') : '';
}

/* ═══ (e): THE DISPLAYS A TAP TAKES AWAY, AND THE PHONE'S MEMORY OF THEM ═══
   The World Chat feed is not here: it has folded with one tap since
   v2.3.2325 and remembers it (notifBus, bt_worldchat_shut); the bell shows
   its switch beside these.  Never here: a window that asks you something
   (a party invite, a trade, a duel), the coach's lessons, the status chips
   (the trap's button is one of them: a hidden one would hold you in it). */
export const TAP_AWAY = Object.freeze(['party', 'quests']);
export const HIDDEN_KEY = 'bt_hidden_displays';
const isDisplay = (id) => TAP_AWAY.indexOf(id) >= 0;
const store = (st) => {
  if (st !== undefined) return st;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};
/** The displays hidden on this phone: a list of TAP_AWAY's ids, in its order. */
export function hiddenDisplays(st) {
  const ls = store(st);
  let raw = '';
  try { raw = (ls && ls.getItem(HIDDEN_KEY)) || ''; } catch (e) { raw = ''; }
  const got = raw.split(',');
  return TAP_AWAY.filter((id) => got.indexOf(id) >= 0);
}
const listeners = new Set();
let _hidden = null;
/** The page's list (read once, then kept with every change). */
export function hiddenNow() {
  if (_hidden === null) _hidden = hiddenDisplays();
  return _hidden;
}
export function isHidden(id) { return hiddenNow().indexOf(id) >= 0; }
/** Hide (`hide` true) or bring back one display; remembered on the phone.
 *  An id that is not a display is refused (false). */
export function setDisplayHidden(id, hide, st) {
  if (!isDisplay(id)) return false;
  const now = st === undefined ? hiddenNow() : hiddenDisplays(st);
  const next = TAP_AWAY.filter((d) => (d === id ? !!hide : now.indexOf(d) >= 0));
  const ls = store(st);
  try { if (ls) { if (next.length) ls.setItem(HIDDEN_KEY, next.join(',')); else ls.removeItem(HIDDEN_KEY); } } catch (e) { /* private window: this visit only */ }
  if (st === undefined) {
    _hidden = next;
    for (const fn of listeners) { try { fn(); } catch (e) { /* a listener's own trouble */ } }
  }
  return true;
}
export function onHiddenChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/* ═══ (f): THE BELL, UNDER THE MINIMAP ═══ */
export const BELL = Object.freeze({ SIZE: 40, GAP: 6 });
/** The bell's box.  Upright (and on a computer): right-aligned with the
 *  minimap, GAP under its foot (the land's plate's when it reaches lower).
 *  Sideways (`short`, a screen 480 tall or less) there is no room under it
 *  (the controller's right lobe rises there: measured 844 x 390, the bell
 *  would cross it), so it stands just LEFT of the minimap, its foot level
 *  with the minimap's.  `mini` the minimap's kept box (wheelMinimap.js
 *  __btWheelMini: left, top, w, h), `plate` its plate's (__btWheelPlate: top,
 *  height), both kept fields, never measured.  Null without a minimap (a
 *  dungeon, the farm): no bell there. */
export function bellBox(mini, plate, short) {
  if (!mini || !(mini.w > 0) || !(mini.h > 0)) return null;
  let foot = mini.top + mini.h;
  if (plate && plate.height > 0) foot = Math.max(foot, plate.top + plate.height);
  if (short) return { left: Math.round(mini.left - BELL.SIZE - BELL.GAP), top: Math.round(foot - BELL.SIZE), size: BELL.SIZE, side: true };
  return { left: Math.round(mini.left + mini.w - BELL.SIZE), top: Math.round(foot + BELL.GAP), size: BELL.SIZE, side: false };
}
/** Its window: `w` wide, at most `h` tall (it scrolls past that).  Under the
 *  bell, right-aligned with it; beside a bell that stands beside the
 *  minimap, to its left, as high as fits the window (`winH`, a kept size). */
export const BELL_WIN = Object.freeze({ W: 248, H: 280, EDGE: 8 });
export function bellWindowAt(box, winH) {
  if (!box) return null;
  const W = BELL_WIN.W, E = BELL_WIN.EDGE;
  const H = Math.max(120, Math.min(BELL_WIN.H, (Number(winH) || 0) - 2 * E || BELL_WIN.H));
  if (box.side) {
    const top = Math.max(E, Math.min(box.top, (Number(winH) || 0) - H - E));
    return { left: Math.max(E, box.left - BELL.GAP - W), top, w: W, maxH: H };
  }
  const top = box.top + box.size + BELL.GAP;
  return { left: Math.max(E, box.left + box.size - W), top, w: W, maxH: Math.max(120, Math.min(H, (Number(winH) || 0) - top - E || H)) };
}
/** The number on the bell: the unread chat lines (today's More count), 0 for none. */
export function bellMark(unread) {
  return Math.max(0, Math.floor(Number(unread) || 0));
}

/* ═══ v2.3.7391: TINY +/- ZOOM TOGGLE BENEATH THE COMPASS / MINIMAP ═══ */
export const ZOOM_BTN = Object.freeze({ SIZE: 44, GAP: 6 });
/** Placement of the view preset button right beneath the
 *  minimap/compass, cleanly to the left of the notification bell so they
 *  never collide in portrait or landscape. */
export function zoomBtnBox(mini, plate, short, bellOverride) {
  if (!mini || !(mini.w > 0) || !(mini.h > 0)) return null;
  const bell = bellOverride || bellBox(mini, plate, short);
  if (bell) {
    return {
      left: Math.max(6, Math.round(bell.left - ZOOM_BTN.SIZE - ZOOM_BTN.GAP)),
      top: Math.round(bell.top + (bell.size - ZOOM_BTN.SIZE) / 2),
      size: ZOOM_BTN.SIZE,
    };
  }
  let foot = mini.top + mini.h;
  if (plate && plate.height > 0) foot = Math.max(foot, plate.top + plate.height);
  return {
    left: Math.round(mini.left + mini.w - ZOOM_BTN.SIZE),
    top: Math.round(foot + ZOOM_BTN.GAP),
    size: ZOOM_BTN.SIZE,
  };
}

/** v2.3.7528: three 44 px preset targets, beside the trigger in short
 * windows and below it in upright windows (in fixed viewport coordinates). */
export function zoomMenuBox(box, winW, winH, short) {
  const w = 176, h = 54, edge = 6;
  const left = Math.max(edge, Math.min(winW - w - edge, short ? box.left - w - edge : box.left + box.size - w));
  const top = Math.max(edge, Math.min(winH - h - edge, short ? box.top : box.top + box.size + edge));
  return { left, top, w, h };
}
