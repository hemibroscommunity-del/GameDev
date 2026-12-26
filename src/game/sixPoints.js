/* ═══ v2.3.6982: SIX POINTS A LEVEL, ONE POT -- THE PAGE'S RULES (card PTS PR 3) ═══
 *
 * The owner, 2026-12-02: "allow 6 points per combat level to allocate however
 * you want between character and the leveled up primary combat skill"
 * (docs/specs/six-points.md (a)).  The worker (server/src/prog3.js, PR 2)
 * mints six FREE points when a level-up raises your level, stamped to the
 * weapon that went up (`prog3.freeBy[cat]`); each buys that weapon's six stats
 * or the seven character stats.  The page reads them through
 * src/data/prog3.js prog3FreeBy / prog3Free (0 when the worker's block carries
 * none, so an older worker's window is today's two pots exactly; v2.3.6982:
 * read with `sixpoints: false` too, the dealt points stay spendable); here are the words and
 * the banner's gain, worked out once so no screen works them out itself.
 *
 * ONE POT, SHOWN AS ONE: a weapon's pot is counted in that weapon's lane AND
 * in the character's (it can go either way), and said as one line, "6 points:
 * Character or Melee", never as two numbers to add up.  The worker's event is
 * the truth: these only read what it sent (prog3_level, prog3_allocated, the
 * player_state's block).
 *
 * No imports: node's suite reads this (tools/guards/six-points-page.test.mjs). */

export const POT_WEAPONS = Object.freeze(['sword', 'bow', 'staff']);
const num = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(999, n) : 0; };
const own = (o, k) => o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/**
 * The pot's lines for a lane of the Points window: a weapon's lane its own pot
 * (another weapon's free points never buy its stats), the body's every
 * weapon's (in the weapons' order).  `free` { sword, bow, staff } now,
 * `left` the same after a draft (optional).  [{ cat, n, after }] with n > 0;
 * `after` null when the draft takes none of it.
 */
export function potLines(lane, free, left) {
  const cats = lane === 'body' ? POT_WEAPONS : POT_WEAPONS.indexOf(lane) >= 0 ? [lane] : [];
  const out = [];
  for (const c of cats) {
    const n = num(free && free[c]);
    if (n < 1) continue;
    const m = left && own(left, c) ? num(left[c]) : n;
    out.push(Object.freeze({ cat: c, n, after: m !== n ? m : null }));
  }
  return Object.freeze(out);
}

/**
 * v2.3.6995 (card PTS; the owner, 2026-12-08: "Do yes share points pot"): the
 * weapons whose free pot pays a CHARACTER stat, for the stat window's tab
 * ("Character or Melee"): each of POT_WEAPONS, in that order, holding a
 * whole point or more (`freeOf(cat)`, the page's prog3FreeBy).  Empty: no
 * weapon holds any, and the tab says "Unspent Points" as before.
 */
export function potTabCats(freeOf) {
  if (typeof freeOf !== 'function') return Object.freeze([]);
  return Object.freeze(POT_WEAPONS.filter((c) => { let n = 0; try { n = num(freeOf(c)); } catch (e) { n = 0; } return n >= 1; }));
}

/**
 * The Points window's header words for a lane (the old Points tab, Melee /
 * Bow / Magic and Character): the say key and its numbers, or null with no
 * pot.  "6 points: Character or Melee".
 */
export function potHead(cat, freeOfCat) {
  const n = num(freeOfCat);
  if (n < 1 || POT_WEAPONS.indexOf(cat) < 0) return null;
  return Object.freeze({ key: n === 1 ? 'sixPoints.headOne' : 'sixPoints.head', n, cat });
}

/**
 * What a level-up put in the pot, for the banner: the weapon's free points
 * after the worker's prog3_level less what the page held before it.  0 when
 * the cap is off (`on` false), the message carries no breakdown (an older
 * worker), or the level was below your best (it minted lane points, not free
 * ones).  Never read from `pool` or `shared`: under six points a best
 * weapon's level-up moves neither.
 */
export function levelPotGain(on, skill, beforeFreeBy, payload) {
  if (on !== true || POT_WEAPONS.indexOf(skill) < 0) return 0;
  const after = payload && payload.freeBy;
  if (!after || typeof after !== 'object' || !own(after, skill)) return 0;
  const was = beforeFreeBy && typeof beforeFreeBy === 'object' ? num(beforeFreeBy[skill]) : 0;
  return Math.max(0, num(after[skill]) - was);
}

/* v2.3.7241: publish the two actual gains together. A single award can
   cross the old high. No observer for this level can block the stamp. */
const listeners = new Set();
export function onPointsAward(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * The worker's pools stamped onto the page's block from prog3_level or
 * prog3_allocated (wsClient), each field only when the message carries it
 * (an older worker sends fewer; the player_state flush repairs them, rule
 * 19): pool, poolBy, shared, and the free points.  Returns the banner's gain
 * (levelPotGain), read BEFORE the stamp: after it the rise is always 0.
 * `on` caps.sixPoints.
 */
export function stampPoints(p3, msg, on, split = false) {
  if (!p3 || typeof p3 !== 'object' || !msg || typeof msg !== 'object') return 0;
  const gain = levelPotGain(on, msg.skill, p3.freeBy, msg);
  const body = split && POT_WEAPONS.includes(msg.skill) ? Math.max(0, num(msg.shared) - num(p3.shared)) : 0;
  const only = (on || split) && POT_WEAPONS.includes(msg.skill)
    ? Math.max(0, num(msg.poolBy?.[msg.skill]) - num(p3.poolBy?.[msg.skill])) : 0;
  if (typeof msg.shared === 'number') p3.shared = msg.shared;
  if (typeof msg.pool === 'number') p3.pool = msg.pool;
  if (msg.poolBy && typeof msg.poolBy === 'object') p3.poolBy = msg.poolBy;
  if (typeof msg.free === 'number') p3.free = msg.free;
  if (msg.freeBy && typeof msg.freeBy === 'object') p3.freeBy = msg.freeBy;
  if (only || gain || body) {
    const award = { cat: msg.skill, only, body, flex: gain, at: Date.now() };
    for (const fn of listeners) {
      try { fn(award); } catch { /* a closed page */ }
    }
  }
  return gain;
}

/** The banner's words for a gain: null at 0 (the banner as today). */
export function potGainWords(n) {
  const v = num(n);
  if (v < 1) return null;
  return Object.freeze({ key: v === 1 ? 'sixPoints.gainOne' : 'sixPoints.gain', n: v });
}
