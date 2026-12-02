/* ═══ v2.3.6987: A BLOCK COSTS STAMINA BY THE HIT (card PTS, the PTS sessions' part 9) ═══
 *
 * The owner, 2026-12-02 UTC: Stamina is the "Shield fighter"'s stat (about
 * 18:50); "I've been toiling with what shield should provide since I don't
 * want it to provide extra defense.  Maybe like a total "shield hp" with a
 * "shield hp generation" per second?" (about 19:00); and, of the two ways put
 * to them, "One bar" (about 19:10): the stamina bar IS the shield's hp, no
 * second bar; a blocked hit drains the bar by HOW HARD it hits, not a flat
 * cost; a better shield loses less per point.  The shield still gives NO
 * defence: a blocked hit does 0 damage, as it has since v2.3.232.
 *
 * Until now every blocked blow cost a flat BLOCK_STAMINA_COST (10; data.js)
 * x the old Bulwark multiplier, at least 1 -- a slime's tap and a boss's slam
 * alike.  Now (`blockbyhit`, on by default):
 *
 *   cost = BASE x (the hit / an ordinary hit of your level)
 *               x the shield's multiplier x the Bulwark multiplier,
 *          rounded, at least FLOOR, at most MAX_BAR_SHARE of your bar.
 *
 *   the hit         what the blow WOULD have done before your own guards: a
 *                   monster's after a soak and its one-hit rail (hits.js
 *                   step 6's own arithmetic, before Dodge, Defense and
 *                   armour); a player's the worker's own roll of it, its crit
 *                   included (combat.js, pvpbalance.js _pvpRollFor), or the
 *                   raw an ability hands the door (pvpextras.js _strikePlayer).
 *   an ordinary hit what a dmgMult-1.0 monster of your character level hits
 *   of your level   (index.js _createMonster's own curve: MONSTER_DMG_CURVE
 *                   through _monsterStat, then the one formula's
 *                   _monsterHitK).  So a monster of your level, of an
 *                   ordinary kind, costs BASE (10): what every block cost
 *                   until now.  A swarm of your level costs 6, a brute 13,
 *                   its slam 26; a level-40 character blocking a meadow
 *                   slime pays the FLOOR.  The ratio, never a share of max
 *                   HP: a monster's hit outgrows the health bar with level
 *                   (an ordinary hit is 10% of a matching bar at level 1,
 *                   28% at 40), and Max HP points must not make blocking
 *                   cheaper (the stats keep one job each: six-points.md).
 *   the shield      `ps.shield`, the shield the worker knows is on the arm
 *                   (shieldwear.js): the tier's own tierMult from the
 *                   worker's tables by its gearBase (never the piece's
 *                   stored copy), drain x 1 / tierMult ^ SHIELD_EXP, never
 *                   below SHIELD_MIN.  The Pine Shield (wood, 1.00) -- the
 *                   only shield any honest road hands out today (quests.js,
 *                   shop.js) -- pays the full price; a legacy forged one on
 *                   file pays less (iron 11% less, black steel 15%, diamond
 *                   32%, at most half off).  Its gem is NOT read: the
 *                   shield gems' lines stay unused (TRAPS §305).
 *   Bulwark         _blockStaminaMult, as before (1 on every prog3 character).
 *   FLOOR           a blocked hit always costs something (the old floor of 1,
 *                   now 2: a weak hit is "clearly less", never free).
 *   MAX_BAR_SHARE   ONE blow never costs more than half the bar, so no single
 *                   hit breaks a FULL guard: a boss's slam takes half, the
 *                   next one breaks it.  The same rule as the health bar's
 *                   one-hit rail (TELEGRAPH.MAX_HIT_PCT, "no one-shots").
 *                   A bar under half can still be broken by one hit.
 *
 * What keeps its meaning: the parry (free, the refund, the stagger), the
 * hold's drain (5 a tick), a snowball's and a volley's free block (their
 * rows' cost 0), the guard break at 0 and its 3 s (`_guardTo`), the arc.
 *
 * THE SWITCH `blockbyhit: false` in the live flags is today's flat cost
 * exactly: max(1, round(BLOCK_STAMINA_COST x Bulwark)).  THE CAP
 * `caps.blockByHit` (join.js, its own line; CAP_GATES): the page shows the
 * shield's saving and prices the Points window's guard by the hit only
 * against a worker that says so.  The page's copy of BLOCK_HIT is
 * src/data/blockByHit.js (mirror-audit holds them together).
 *
 * Writes nothing new: a blocked hit's stamina rides the pools' coalesced save
 * as it always did (cost-guard.test). */
import { BLOCK_STAMINA_COST, MONSTER_DMG_CURVE, BLACKSMITH_TIERS, WOODWORKING_TIERS } from './data.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

export const BLOCK_HIT = Object.freeze({
  /* what an ordinary hit of your level costs: the old flat price */
  BASE: BLOCK_STAMINA_COST,
  /* the least a blocked hit costs */
  FLOOR: 2,
  /* the most ONE blocked hit costs, a share of the bar: never a break from full */
  MAX_BAR_SHARE: 0.5,
  /* a better shield: the drain x 1 / tierMult ^ SHIELD_EXP, never below SHIELD_MIN */
  SHIELD_EXP: 0.5,
  SHIELD_MIN: 0.5,
  /* ═══ v2.3.6988 (card PTS, part 10): STAMINA'S SECOND JOB ═══
     The owner, about 21:24 UTC 2026-12-02, to the three ways out of the
     referee's red (points-sim: Stamina never a best next point once a block
     cost by the hit): "Go your picks including A" -- (a), each Stamina point
     makes a blocked hit a little cheaper, so it is the shield fighter's stat
     twice over (a bigger bar AND less off it a blow).  The drain x
     (1 - STAM_SAVE_MAX x curve(points x its partner, STAM_SAVE_K)), the curve
     every cut reads (prog3.js prog3Curve), so the first points buy most;
     Stamina's partner is a shield (partners.js: 4/5 without).  With the
     shield's saving the two multiply, never below SAVE_MIN together: a block
     is never nearly free (and FLOOR still holds under it).  Switch
     `stamblock` (off: part 9's price exactly), cap `stamBlock`. */
  STAM_SAVE_MAX: 0.4,
  STAM_SAVE_K: 10,
  SAVE_MIN: 0.35,
});

/* The worker's monster-stat curve (index.js _monsterStat), here so a pure
   reader (the test, the page's mirror) needs no room. */
function curveStat(base, level, r1, r2, r3) {
  if (level <= 30) return Math.ceil(base * Math.pow(r1, level - 1));
  const at30 = Math.ceil(base * Math.pow(r1, 29));
  if (level <= 65) return Math.ceil(at30 * Math.pow(r2, level - 30));
  const at65 = Math.ceil(at30 * Math.pow(r2, 35));
  return Math.ceil(at65 * Math.pow(r3, level - 65));
}

/** An ordinary hit of `level`: a dmgMult-1.0 monster's `dmg` as
 *  _createMonster builds it, x `hitK` (the one formula's _monsterHitK). */
export function blockRefHit(level, hitK) {
  const L = Math.max(1, Math.min(100, Math.round(Number(level) || 1)));
  const C = MONSTER_DMG_CURVE;
  const base = curveStat(C.base, L, C.ramp, C.plateau, C.endgame);
  const k = Number(hitK) > 0 ? Number(hitK) : 1;
  return Math.max(1, Math.ceil(base * k));
}

/** A shield's tierMult from the worker's own tables (by its gearBase), 1 for
 *  anything it does not know. */
export function shieldTierMult(shield) {
  const gb = shield && typeof shield === 'object' && typeof shield.gearBase === 'string' ? shield.gearBase : '';
  if (!gb) return 1;
  const row = own(BLACKSMITH_TIERS, gb) ? BLACKSMITH_TIERS[gb]
    : (gb.startsWith('ww_') && own(WOODWORKING_TIERS, gb.slice(3))) ? WOODWORKING_TIERS[gb.slice(3)] : null;
  const t = row && Number(row.tierMult);
  return t > 0 ? t : 1;
}

/** What the shield does to a blocked hit's drain (1: the full price). */
export function shieldBlockMult(shield) {
  const t = Math.max(1, shieldTierMult(shield));
  return Math.max(BLOCK_HIT.SHIELD_MIN, 1 / Math.pow(t, BLOCK_HIT.SHIELD_EXP));
}

/** v2.3.6988: what `pts` Stamina points (x `share`, its partner) do to a
 *  blocked hit's drain (1: nothing). */
export function stamBlockMult(pts, share) {
  const q = Math.max(0, Number(pts) || 0) * (Number(share) > 0 ? Number(share) : 1);
  const curve = q > 0 ? q / (q + BLOCK_HIT.STAM_SAVE_K) : 0;
  return 1 - BLOCK_HIT.STAM_SAVE_MAX * curve;
}

/** v2.3.6988: the shield's and Stamina's savings together, never below SAVE_MIN. */
export function blockSaveMult(shieldMult, stamMult) {
  return Math.max(BLOCK_HIT.SAVE_MIN, (Number(shieldMult) || 1) * (Number(stamMult) || 1));
}

/** The cost of one blocked hit, by the hit.  `o`: { hit, refHit, shieldMult,
 *  bulwark, maxStamina }. */
export function blockCostByHit(o) {
  const hit = Math.max(0, Number(o && o.hit) || 0);
  const ref = Math.max(1, Number(o && o.refHit) || 1);
  const sm = Number.isFinite(Number(o && o.shieldMult)) ? Number(o.shieldMult) : 1;
  const bw = Number.isFinite(Number(o && o.bulwark)) ? Number(o.bulwark) : 1;
  const raw = Math.round(BLOCK_HIT.BASE * (hit / ref) * sm * bw);
  const bar = Math.max(0, Number(o && o.maxStamina) || 0);
  const top = bar > 0 ? Math.max(BLOCK_HIT.FLOOR, Math.floor(bar * BLOCK_HIT.MAX_BAR_SHARE)) : Infinity;
  return Math.min(top, Math.max(BLOCK_HIT.FLOOR, raw));
}

export const blockHitMethods = {
  /* the switch, read the lower-case way: only an explicit false turns it off */
  _blockByHitOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'blockbyhit') && !f.blockbyhit);
  },

  /* THE ONE PRICE of a blocked hit (hits.js _hitStopped, combat.js's duel,
     pvpextras.js _strikePlayer).  `hit` is what the blow would have done;
     `flat` the row's own flat cost (BLOCK_STAMINA_COST; 0 = a free block,
     the snowball's and the volley's, which stays free).  Off: today's flat
     cost exactly. */
  _blockHitCost(ps, hit, flat) {
    const c0 = flat === undefined ? BLOCK_STAMINA_COST : Number(flat) || 0;
    if (!(c0 > 0)) return 0;
    const bw = this._blockStaminaMult(ps);
    if (!this._blockByHitOn()) return Math.max(1, Math.round(c0 * bw));
    const sm = shieldBlockMult(ps && ps.shield);
    return blockCostByHit({
      hit,
      refHit: this._blockRefHit(ps),
      /* v2.3.6988: and Stamina's points (`stamblock: false`: the shield's alone, part 9's price) */
      shieldMult: this._stamBlockOn() ? blockSaveMult(sm, this._stamBlockMult(ps)) : sm,
      bulwark: bw,
      maxStamina: ps && ps.maxStamina,
    });
  },

  /* v2.3.6988: Stamina's second job's switch, the lower-case way */
  _stamBlockOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'stamblock') && !f.stamblock);
  },
  /* what this player's Stamina points (with their partner, a shield) do to a
     blocked hit (prog3.js _prog3Pts, partners.js _statPartner) */
  _stamBlockMult(ps) {
    const pts = typeof this._prog3Pts === 'function' ? this._prog3Pts(ps, 'stam') : 0;
    const share = typeof this._statPartner === 'function' ? this._statPartner(ps, 'stam') : 1;
    return stamBlockMult(pts, share);
  },

  /* an ordinary hit of this player's character level (prog3.js
     _prog3CharLevel), in the formula in force (oneformula.js) */
  _blockRefHit(ps) {
    const lvl = typeof this._prog3CharLevel === 'function' ? this._prog3CharLevel(ps) : (Number(ps && ps.level) || 1);
    const k = typeof this._monsterHitK === 'function' ? this._monsterHitK(lvl) : 1;
    return blockRefHit(lvl, k);
  },
};
