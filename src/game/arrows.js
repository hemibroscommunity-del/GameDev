/* ═══ v2.3.7201: THE BOW NEEDS ARROWS, THE PAGE'S RULES (card ARW PR 2) ═══
 *
 * The owner, about 12:00 UTC 2026-12-08: "Make it so bow now requires
 * arrows. Each wood log can be carved into 100 arrows (all 100 at once).
 * Maybe reuse firemaking or cooking animation but log cuts showing.  Quest
 * from mayor bro awards 100 arrows now too".  The worker's half is
 * server/src/arrows.js (card ARW PR 1): it takes an arrow at each bow
 * shot's relay, carves a log into 100, refuses a dry bow.  This file is the
 * page's: pure rules, no imports, so node tests them
 * (server/test/arrows-page.test.mjs).  Every rule asks the cap first
 * (`S._serverCaps.arrows`): a worker without it shoots free, and the page
 * draws nothing new.
 *
 *   - THE COUNT is the bag's `arrows` stack (S.rpg.inventory): the worker's
 *     player_state is the truth; the page takes one off locally as each
 *     arrow leaves (arrowsSpend), a prediction the next player_state
 *     corrects.  No message a shot (cost-guard).
 *   - THE EMPTY BOW: at 0 the bow does not draw or relay (arrowsDry, asked
 *     by monsterCombat's held loop and the volley); it says ONCE per
 *     running-out "No arrows: tap a log in your bag, then Details, to carve 100" (say.js
 *     makes "tap" "click" on a computer) and plucks dry, at most a pluck a
 *     DRY_PLUCK_MS.
 *   - CARVING: a log's card (one of the Woodworker's five, CARVE_LOGS) has
 *     "Carve arrows" (canCarve); the tap sends `carve_arrows {log}` through
 *     the action door with the knife's sound; the receipt `arrows_carved`
 *     starts the crouch (carveStart: S._carving, drawn by effectsRenderer's
 *     firemaking figure without its fire, with shavings) and "+100 Arrows"
 *     comes at its end (carveEnd); a refusal says why (onArrowsWire).
 *   - THE BADGE on the bow's well (WeaponPill): the count, 999 and under
 *     whole, then "1.2K", red at 0 (arrowBadge).
 */

export const ARROWS = Object.freeze({
  KEY: 'arrows',
  PER_LOG: 100,
  /* the worker's ARROWS.LOGS (TRAPPING.LOGS): the five a carve takes;
     mirror-audit holds the two together */
  CARVE_LOGS: Object.freeze(['wood_pine_log', 'wood_softwood', 'wood_hardwood', 'wood_cedar_wood', 'wood_maple_wood']),
  /* the crouch's length: the shavings fly this long */
  CARVE_MS: 1200,
  /* a held bow at 0 plucks dry at most this often */
  DRY_PLUCK_MS: 900,
});

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** Does this worker take arrows?  Read straight off the caps (the caps
 *  audit sees the gate). */
export function arrowsOn(S) {
  return !!(S && S._serverCaps && S._serverCaps.arrows);
}

/** The arrows in the bag (0 for none or a bad count). */
export function arrowsHeld(S) {
  const inv = S && S.rpg && S.rpg.inventory;
  const n = inv && own(inv, ARROWS.KEY) ? Number(inv[ARROWS.KEY]) : 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** The badge's words: 999 and under whole, then "1.2K", "12K", "1.2M". */
export function arrowBadge(n) {
  const v = Number.isFinite(Number(n)) && n > 0 ? Math.floor(n) : 0;
  if (v <= 999) return String(v);
  const big = (x, u) => {
    const t = x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x);
    return String(t).replace(/\.0$/, '') + u;
  };
  return v < 1e6 ? big(v / 1e3, 'K') : big(v / 1e6, 'M');
}

/** The bow's well's badge, or null (no cap, or no bow): { text, empty }. */
export function bowBadgeView(S) {
  if (!arrowsOn(S) || !(S.rpg && S.rpg.rangedWeapon)) return null;
  const n = arrowsHeld(S);
  return { text: arrowBadge(n), empty: n < 1 };
}

/** Is `key` a log a carve takes? */
export function isCarveLog(key) {
  return typeof key === 'string' && ARROWS.CARVE_LOGS.indexOf(key) >= 0;
}

/** May the item card offer "Carve arrows" for `key` (count in the bag)? */
export function canCarve(S, key, count) {
  return arrowsOn(S) && isCarveLog(key) && Number(count) > 0 && !(S && S._carving);
}

/** The crouch starts where you stand, at the worker's receipt (the tap only
 *  asks: itemActions sends `carve_arrows {log}`), its "+n" kept for its end.
 *  False when there is none to play (the words then come at once). */
export function carveStart(S, key, now, n) {
  if (!S || !S.player || !arrowsOn(S) || !isCarveLog(key) || S._carving) return false;
  const t = Number.isFinite(now) ? now : Date.now();
  S._carving = { log: key, n: n > 0 ? Math.floor(n) : ARROWS.PER_LOG, startedAt: t, doneAt: t + ARROWS.CARVE_MS, x: S.player.x, y: S.player.y + 6, zone: S.currentZone };
  return true;
}

/** The crouch is over on its clock: "+100" comes now, at its end (`fx`:
 *  { tell }).  True when it ended. */
export function carveEnd(S, now, fx) {
  const c = S && S._carving;
  if (!c) return false;
  if (now !== undefined && now < c.doneAt) return false;
  S._carving = null;
  try { if (fx && fx.tell) fx.tell('arrows.carved', { n: c.n }); } catch (e) { /* words only */ }
  return true;
}

/** Is the bow dry (the cap on, a bow in hand, none in the bag)?  A pure
 *  question: arrowsDryShot is the held loop's, with its words. */
export function arrowsDry(S) {
  return arrowsOn(S) && !!(S.rpg && S.rpg.rangedWeapon) && arrowsHeld(S) < 1;
}

/** The held bow's gate: true when it must not shoot.  Says the words once a
 *  running-out (S._arrowsSaid; a carve or new arrows clear it) and asks for
 *  a dry pluck at most a DRY_PLUCK_MS.  `fx`: { tell(kind), pluck() }. */
export function arrowsDryShot(S, now, fx) {
  if (!arrowsDry(S)) { if (S && S._arrowsSaid && arrowsHeld(S) > 0) S._arrowsSaid = false; return false; }
  const t = Number.isFinite(now) ? now : Date.now();
  if (!S._arrowsSaid) {
    S._arrowsSaid = true;
    try { if (fx && fx.tell) fx.tell('arrows.dry'); } catch (e) { /* words only */ }
  }
  if (!(t - (S._arrowsPluckAt || 0) < ARROWS.DRY_PLUCK_MS)) {
    S._arrowsPluckAt = t;
    try { if (fx && fx.pluck) fx.pluck(); } catch (e) { /* sound only */ }
  }
  return true;
}

/** v2.3.7201 (card ARW part 3, sitting 87's mend 2): how many arrows a bow
 *  special's volley of `n` looses -- no more than the bag holds (the worker
 *  pays one a relay and lands one claim an arrow paid), so a volley loosed
 *  with 1 or 2 flies and relays 1 or 2, and stops at 0.  `n` itself with no
 *  cap (a worker that takes no arrows). */
export function arrowsVolleyN(S, n) {
  const want = Math.max(0, Math.floor(Number(n) || 0));
  return arrowsOn(S) ? Math.min(want, arrowsHeld(S)) : want;
}

/** An arrow (or `n`) left the bow: the local count falls, never under 0.
 *  The worker's player_state brings the truth. */
export function arrowsSpend(S, n) {
  if (!arrowsOn(S) || !(S.rpg && S.rpg.inventory)) return 0;
  const have = arrowsHeld(S);
  const take = Math.min(have, Math.max(1, Math.floor(Number(n) || 1)));
  const left = have - take;
  if (left > 0) S.rpg.inventory[ARROWS.KEY] = left;
  else delete S.rpg.inventory[ARROWS.KEY];
  return take;
}

/* v2.3.7201 (card ARW part 3): what `fx.tell` is told is the say table's
   own key (src/data/say/arrows.js: 'arrows.dry', 'arrows.carved',
   'arrows.refused*'), never a word of its own: the words live in the table
   (docs/specs/player-words.md; sitting 87's fifth) */

/** The worker's three: `arrows_carved {log, n, arrows}`, `carve_refused
 *  {why}`, `arrows_out {arrows}`.  `fx`: { tell(kind, parts) }.  Returns
 *  what it did, for the tests and QA. */
export function onArrowsWire(S, type, p, fx) {
  if (!S || !arrowsOn(S)) return null;
  const tell = (kind, parts) => { try { if (fx && fx.tell) fx.tell(kind, parts || null); } catch (e) { /* words only */ } };
  const q = p && typeof p === 'object' ? p : {};
  if (type === 'arrows_carved') {
    const total = Number(q.arrows);
    if (S.rpg && S.rpg.inventory && Number.isFinite(total) && total >= 0) {
      if (total > 0) S.rpg.inventory[ARROWS.KEY] = Math.floor(total);
      else delete S.rpg.inventory[ARROWS.KEY];
    }
    S._arrowsSaid = false;
    const n = Number(q.n) > 0 ? Math.floor(q.n) : ARROWS.PER_LOG;
    /* the crouch, then "+n" at its end (carveEnd); none to play: at once */
    if (!carveStart(S, q.log, Date.now(), n)) tell('arrows.carved', { n });
    return 'carved';
  }
  if (type === 'carve_refused') {
    S._carving = null;
    tell(q.why === 'no-log' ? 'arrows.refusedNoLog' : q.why === 'bad-log' ? 'arrows.refusedBadLog' : 'arrows.refusedOff');
    return 'refused';
  }
  if (type === 'arrows_out') {
    if (S.rpg && S.rpg.inventory) delete S.rpg.inventory[ARROWS.KEY];
    if (!S._arrowsSaid) { S._arrowsSaid = true; tell('arrows.dry'); }
    return 'out';
  }
  return null;
}
