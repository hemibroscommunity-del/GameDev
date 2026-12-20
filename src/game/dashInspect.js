/* ═══ v2.3.6926: ANOTHER PLAYER INSIDE THE DASHBOARD (card OG part 5; `?dashinspect=0` today's pop-up) ═══
 *
 * The owner, 2026-12-01, of a prototype: "I really like the system prototyped
 * here where "bro" is consolidated into one menu and "inspect" players just
 * changes the dashboard instead of a new overlay menu."  Then: "Build it".
 *
 * A tap on another player (in the world, or "inspect" from Friends) no longer
 * opens a window over the world: the band (opened if it was folded) shows
 * THEIR three panels in the one Bro tab's place:
 *   left    their three weapon levels (Sword, Bow, Staff: the one Bro tab's
 *           words and order), Trade, Party, Duel and Add friend (the pop-up's
 *           own handlers, run by it: InspectPlayerPanel is still the one
 *           place they live), "..." (today's whole pop-up for that player:
 *           Clan invite, Mute, Block, Report...) and "< Back to Bro";
 *   middle  their name and Lv, their bro full-body in what they wear (the
 *           look the world draws them from), and what fits of the pop-up's
 *           small facts (title, clan, AP); a worn piece's read-only card;
 *   right   "Equipped": the six pieces the phone knows of them (the pop-up's
 *           six, playerProfile.js profileFromPeer) at their own cells of the
 *           nine, the cells it does not know plain.
 * Back to Bro, a tab of the nav row, Close, or the player leaving the world
 * ends it.  Your own gold, bag and points are not drawn while it shows.
 *
 * Pure rules, no page imports (node tests them: server/test/dash-inspect.test.mjs).
 * The view's state is ONE field with ONE transition (`dashInspectTo`), kept
 * in a small store (`dashInspectBus`) the band subscribes to. */
import { readerFor, sw } from './switches.js';

/** Wanted: not turned off by `?dashinspect=0` (on by default). */
export function dashInspectWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('dashinspect') : sw('dashinspect')); }
/** Live: wanted, and the former look (the new frame keeps today's pop-up). */
export function dashInspectLive(frame, search) { return !frame && dashInspectWanted(search); }

/** Is this inspect a window over the world (today's pop-up)?  `ip` is
    BroTown's inspectPlayer; `live` dashInspectLive().  Your own card, the
    switch off, or "..." pressed: a window.  Otherwise the band shows it. */
export function inspectIsWindow(ip, live) {
  if (!ip) return false;
  return !live || !!ip.self || !!ip.popup;
}

/** The left panel's three, in the one Bro tab's order (their words are the
    Bro page's, broStats BRO_WEAPONS), from the profile's `combat`
    ({ melee, bow, staff } levels, or null before their blob lands). */
export const PEER_WEAPONS = Object.freeze([
  Object.freeze({ cat: 'sword', key: 'melee' }),
  Object.freeze({ cat: 'bow', key: 'bow' }),
  Object.freeze({ cat: 'staff', key: 'staff' }),
]);
export function peerWeaponLevels(combat) {
  const c = combat && typeof combat === 'object' ? combat : null;
  return PEER_WEAPONS.map((w) => {
    const n = c ? Number(c[w.key]) : NaN;
    return { cat: w.cat, lv: Number.isFinite(n) && n > 0 ? Math.floor(n) : null };
  });
}

/** The nine cells, in Gear's order (dash/itemCategory.js GEAR_CELLS). */
export const NINE = Object.freeze(['sword', 'bow', 'staff', 'chest', 'legs', 'cape', 'shield', 'amulet', 'gem']);
const BODY = Object.freeze({ shield: 'shield', chest: 'chest', legs: 'legs', cape: 'cape', amulet: 'amulet' });
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The cell a peer's weapon is (their `wpnType`, the wire's own word). */
export function peerWeaponCell(wpnType) {
  const t = String(wpnType || '').toLowerCase();
  if (/bow/.test(t)) return 'bow';
  if (/staff|wand/.test(t)) return 'staff';
  return 'sword';
}

/** The nine cells for a peer: each `{ cell, row }`, `row` the profile's
    equipment row worn there (profileFromPeer: { slot, label, iconSrc, ghost,
    name }) or null where the phone does not know it. */
export function peerGearGrid(equipment, wpnType) {
  const at = Object.create(null);
  for (const r of Array.isArray(equipment) ? equipment : []) {
    if (!r || r.ghost || typeof r.slot !== 'string') continue;
    const cell = r.slot === 'weapon' ? peerWeaponCell(wpnType) : own(BODY, r.slot) ? BODY[r.slot] : null;
    if (cell && !at[cell]) at[cell] = r;
  }
  return NINE.map((cell) => ({ cell, row: at[cell] || null }));
}

/** The view's start: nobody shown. */
export const DASH_INSPECT_NONE = Object.freeze({ id: null, item: null });

/**
 * The view's one transition.  `act`:
 *   { show: id }     that player's panels (a new player: no item open);
 *   { item: cell }   a worn piece's card in the middle (the same cell again: closed);
 *   { itemBack: 1 }  the card closed, the bro again;
 *   { leave: 1 }     nobody (Back to Bro, a tab, Close, the player gone);
 *   { gone: id }     that player left the world: nobody, if they were shown.
 * Anything else leaves the state as it is (the same object).
 */
export function dashInspectTo(st, act) {
  const s = st && typeof st === 'object' && 'id' in st ? st : DASH_INSPECT_NONE;
  if (!act || typeof act !== 'object') return s;
  if (act.leave) return s.id == null ? s : DASH_INSPECT_NONE;
  if (act.gone != null) return s.id != null && String(s.id) === String(act.gone) ? DASH_INSPECT_NONE : s;
  if (act.show != null && act.show !== '') {
    const id = String(act.show);
    return s.id === id ? s : Object.freeze({ id, item: null });
  }
  if (s.id == null) return s;
  if (act.itemBack) return s.item ? Object.freeze({ id: s.id, item: null }) : s;
  if (typeof act.item === 'string') {
    if (NINE.indexOf(act.item) < 0) return s;
    return Object.freeze({ id: s.id, item: s.item === act.item ? null : act.item });
  }
  return s;
}

/** The store: one state, one way to change it, its listeners, and the
    pop-up's handlers while it serves the band (`api`, a ref the pop-up keeps
    current: party, trade, duel, friend, more, close). */
export function makeDashInspectBus() {
  let state = DASH_INSPECT_NONE;
  let view = null;     /* what the pop-up hands over: { ip, rel, partyCap } */
  let api = null;
  let seen = null;     /* the shown peer's parts last drawn (touch) */
  const ls = new Set();
  const emit = () => ls.forEach((fn) => { try { fn(state); } catch (e) { /* a listener's own fault */ } });
  const bus = {
    get state() { return state; },
    get view() { return view; },
    go(act) {
      const n = dashInspectTo(state, act);
      if (n === state) return state;
      const left = n.id == null && state.id != null;
      state = n;
      if (left) { view = null; seen = null; }
      emit();
      if (left && api && typeof api.current === 'object' && api.current && typeof api.current.close === 'function') {
        const a = api; api = null;
        try { a.current.close(); } catch (e) { /* the pop-up went */ }
      }
      return state;
    },
    /** The pop-up serves the band: its view and its handlers' ref. */
    serve(v, ref) {
      view = v || null; api = ref || null;
      if (v && v.ip && v.ip.id != null) {
        const id = String(v.ip.id);
        if (state.id !== id) { state = Object.freeze({ id, item: null }); seen = null; }
        emit();
      }
    },
    /** The pop-up stops serving (it closed): nobody, without calling it back. */
    unserve(ref) {
      if (ref && api && api !== ref) return;
      api = null; view = null; seen = null;
      if (state.id == null) return;
      state = DASH_INSPECT_NONE;
      emit();
    },
    /** One of the pop-up's handlers, by name ('party', 'trade', ...). */
    call(name) {
      const a = api && api.current;
      const fn = a && typeof a[name] === 'function' ? a[name] : null;
      if (!fn) return false;
      fn();
      return true;
    },
    /** What the band draws of them changed (their blob landed, a new look): drawn again once. */
    touch(parts) {
      const p = Array.isArray(parts) ? parts : [];
      if (seen && seen.length === p.length && p.every((x, i) => x === seen[i])) return false;
      const first = seen == null;
      seen = p;
      if (!first && state.id != null) emit();
      return !first;
    },
    subscribe(fn) { ls.add(fn); return () => ls.delete(fn); },
  };
  return bus;
}
export const dashInspectBus = makeDashInspectBus();

/** The player shown has left the world (BroTown's half-second tick asks,
    with the live peers `others`): the band goes back to Bro. */
export function dashInspectCheck(others, bus) {
  const b = bus || dashInspectBus;
  const id = b.state.id;
  if (id == null || !others || typeof others !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(others, id) && others[id]) {
    const o = others[id];
    b.touch([id, o.rpgLv, o.rpgData, o.equip, o.wpnType, o.wpnMat, o.skin, o.shirt, o.cape, o.allyTag, o.clanTag,
      o.hair, o.hairColor, o.facialhair, o.facialHairColor, o.headwear, o.hatColor, o.eyewear, o.eyewearColor,
      o.eyeStyle, o.eyeColor, o.species, o.shirtColor, o.pants, o.shoes, o.shirtArtFront, o.shirtPattern,
      o.pantsArt, o.pantsPattern, o.tattooArt, o.faceTattooArt, o.armTattooArt]);
    return false;
  }
  b.go({ gone: id });
  return true;
}
