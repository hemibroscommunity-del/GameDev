/* ═══ v2.3.6935: A TAP ON ATK OR DEF LIGHTS WHAT ADDS UP TO IT (card OG part 15) ═══
 *
 * The owner, 2026-12-01: "Make tapping on ATK and DEF instead highlight the
 * items and points contributing to that stat instead of taking to points
 * allocation screen."  So a tap on Bro's Info's ATK (or DEF) badge lights, IN
 * PLACE, the worn pieces and the build points that feed it; the rest of the
 * Equipped slots dim; a second tap on the same badge, or a tap anywhere else,
 * puts it out.
 *
 * WHAT FEEDS WHICH is read off the worker's own sheet (server/src/power.js
 * sheetOf: ATK is your side of a fight with the control, DEF the control's
 * side on you), never guessed:
 *   ATK  the weapon of that style (its hand: weapon, rangedWeapon,
 *        staffWeapon); the amulet only when it is a flame one and that weapon
 *        has an element (combat.js reads the amulet into the hit on exactly
 *        that); that weapon's lane points that enter the hit or its pace --
 *        Damage, Luck (crits), Speed, Special, and Elemental only with an
 *        element weapon (Range enters no blow); and the shared Mana (more
 *        mana, more specials in the burst: power.js sideOf).
 *   DEF  the chest and legs armour (combat.js _armorDrMult: those two only;
 *        the shield's block is a held action the sheet does not play, the
 *        cape and the gem add nothing to it); the shared HP, Defense and
 *        Dodge (prog3.js: the bar, the cut, the miss).
 * The worker sends no breakdown: ATK and DEF are a simulated fight, so how
 * much of the NUMBER each one is cannot be split honestly on the page.  What
 * the page shows as a piece's share is its OWN stat (the Gear cell's first
 * row: a weapon's damage, an armour's cut) and a point's share its count.
 *
 * One state, one transition (statTapTo), one store (statTapBus).  No imports:
 * node tests it (tools/guards/stat-tap.test.mjs). */

export const STAT_TAP_KINDS = Object.freeze(['atk', 'def']);
/** The page's start: nothing lit. */
export const STAT_TAP_OFF = null;

/** A weapon cell -> its hand on the rpg (gearCells.js HAND_FIELD, by cell). */
export const STAT_HAND = Object.freeze({ sword: 'weapon', bow: 'rangedWeapon', staff: 'staffWeapon' });
/** The lane points that enter ATK (prog3 PROG3.ATK's keys; `elem` only with an element weapon). */
export const ATK_LANE_STATS = Object.freeze(['dmg', 'luck', 'aspd', 'special', 'elem']);
/** The shared points that enter ATK (the mana bar: the specials of the burst). */
export const ATK_SHARED_STATS = Object.freeze(['mana']);
/** The shared points that enter DEF. */
export const DEF_SHARED_STATS = Object.freeze(['hp', 'def', 'dodge']);

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * The lit state's one transition.  `st` null (nothing lit) or { kind, cat };
 * `act`:
 *   { tap: 'atk' | 'def', cat }   a badge tapped: lit, or put out when the
 *                                 same one was lit (the second tap);
 *   { clear: true }               a tap elsewhere, a page or tab change, the
 *                                 card gone: nothing lit.
 * Anything else leaves the state as it is (the same object).
 */
export function statTapTo(st, act) {
  const s = st && STAT_TAP_KINDS.indexOf(st.kind) >= 0 ? st : STAT_TAP_OFF;
  if (!act || typeof act !== 'object') return s;
  if (act.clear) return STAT_TAP_OFF;
  if (typeof act.tap === 'string' && STAT_TAP_KINDS.indexOf(act.tap) >= 0) {
    const cat = own(STAT_HAND, act.cat) ? act.cat : 'sword';
    if (s && s.kind === act.tap && s.cat === cat) return STAT_TAP_OFF;
    return Object.freeze({ kind: act.tap, cat });
  }
  return s;
}

/** The store: one state, one way to change it, and its listeners. */
export function makeStatTapBus() {
  let state = STAT_TAP_OFF;
  const ls = new Set();
  return {
    get state() { return state; },
    go(act) {
      const n = statTapTo(state, act);
      if (n === state) return state;
      state = n;
      ls.forEach((fn) => { try { fn(state); } catch (e) { /* a listener's own fault */ } });
      return state;
    },
    subscribe(fn) { ls.add(fn); return () => ls.delete(fn); },
  };
}
export const statTapBus = makeStatTapBus();

/**
 * What feeds `kind` ('atk' | 'def') for the weapon of cell `cat`, from the
 * rpg the page holds:
 *   { kind, cat, cells: [cell, ...], points: [{ stat, pool, n }], lane }
 * `cells` the Equipped cells that light (only ones that hold a piece);
 * `points` each spent stat that feeds it (`pool` 'lane' | 'shared'), in the
 * Points window's order; `lane` the Points window's lane a tap on the points
 * opens ('sword' | 'bow' | 'staff', or 'shared' for DEF).
 */
export function statFeeds(R, kind, cat) {
  const r = R && typeof R === 'object' ? R : {};
  const c = own(STAT_HAND, cat) ? cat : 'sword';
  const p3 = r.prog3 && typeof r.prog3 === 'object' ? r.prog3 : null;
  const lanePts = p3 && p3.atk && typeof p3.atk === 'object' && own(p3.atk, c) && p3.atk[c] && typeof p3.atk[c] === 'object' ? p3.atk[c] : null;
  const shared = p3 && p3.alloc && typeof p3.alloc === 'object' ? p3.alloc : null;
  const cells = [];
  const points = [];
  const push = (pool, src, stat) => { const n = own(src, stat) ? whole(src[stat]) : 0; if (n > 0) points.push(Object.freeze({ stat, pool, n })); };
  if (kind === 'def') {
    if (r.armor && typeof r.armor === 'object') cells.push('chest');
    if (r.legsArmor && typeof r.legsArmor === 'object') cells.push('legs');
    for (const s of DEF_SHARED_STATS) push('shared', shared, s);
    return Object.freeze({ kind: 'def', cat: c, cells: Object.freeze(cells), points: Object.freeze(points), lane: 'shared' });
  }
  const w = r[STAT_HAND[c]];
  const wpn = w && typeof w === 'object' ? w : null;
  const elemental = !!(wpn && wpn.element1);
  if (wpn) cells.push(c);
  if (elemental && r.amulet && typeof r.amulet === 'object' && r.amulet.gem === 'flame') cells.push('amulet');
  for (const s of ATK_LANE_STATS) if (s !== 'elem' || elemental) push('lane', lanePts, s);
  for (const s of ATK_SHARED_STATS) push('shared', shared, s);
  return Object.freeze({ kind: 'atk', cat: c, cells: Object.freeze(cells), points: Object.freeze(points), lane: c });
}

/** The points' total, the lit row's one number. */
export function feedPointsTotal(f) {
  return f && Array.isArray(f.points) ? f.points.reduce((a, p) => a + whole(p && p.n), 0) : 0;
}

/**
 * How an Equipped cell looks while something is lit: 'lit' (it feeds the
 * stat), 'dim' (it does not), or null (nothing lit: as it always was).
 */
export function cellLight(st, feeds, cell) {
  if (!st || !feeds) return null;
  return feeds.cells.indexOf(cell) >= 0 ? 'lit' : 'dim';
}
