/* ═══ v2.3.6987: A BLOCK COSTS STAMINA BY THE HIT -- the page's copy (card PTS, part 9) ═══
 *
 * The owner, 2026-12-02: Stamina is the "Shield fighter"'s stat, and of the
 * shield, "One bar": the stamina bar IS the shield's hp, a blocked hit drains
 * it by how hard it hits, a better shield loses less per point, and the
 * shield gives no defence.  The worker prices every block
 * (server/src/blockhit.js); this is its copy, field for field
 * (server/test/mirror-audit.test.mjs holds them together), for the two places
 * the page says what a block costs before the worker does:
 *
 *   - the shield's card (dash/gearStats.js shieldRows, game/equipProject.js
 *     shieldNumbers -> the item page's comparison, sheet/equipModel.js): what
 *     an ordinary blocked hit of your level costs with this shield, and what
 *     it saves against the full price -- in place of the "Block %" and
 *     "Defence" numbers, which nothing in a fight has read since blocks
 *     became full negation (v2.3.232) and the worker took the hit maths
 *     (GDD-AS-BUILT 5.6);
 *   - the Points window's guard against a slime (sheet/statSim.js).
 *
 * Only against a worker that says so (caps.blockByHit, set at state_sync by
 * wsClient.js): with no cap every reader shows what it showed before, and the
 * worker's own `staminaDrain` on each blocked hit is what the bar shows either
 * way (gameEvents.js).  A shield's gem is not read: the shield gems' lines
 * stay unused (TRAPS §305).
 *
 * Pure: relative imports of src/data only, so node tests read it. */
import { MONSTER_DMG_CURVE, monsterStat, BLACKSMITH_TIERS, WOODWORKING_TIERS } from './gameSystems.js';
import { monsterHitK } from './oneFormula.js';
import { setBlockByHitEnabled, isBlockByHitOn, setStamBlockEnabled, isStamBlockOn, prog3Pts } from './prog3.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/* MIRROR server/src/blockhit.js BLOCK_HIT */
export const BLOCK_HIT = Object.freeze({
  BASE: 10,
  FLOOR: 2,
  MAX_BAR_SHARE: 0.5,
  SHIELD_EXP: 0.5,
  SHIELD_MIN: 0.5,
  /* v2.3.6988 (card PTS, part 10): Stamina's second job -- each point makes a
     blocked hit cheaper, on the cuts' curve, together with the shield's never
     below SAVE_MIN (behind caps.stamBlock) */
  STAM_SAVE_MAX: 0.4,
  STAM_SAVE_K: 10,
  SAVE_MIN: 0.35,
});

/* caps.blockByHit: the worker prices a block by the hit (the flag lives in
   prog3.js, set with the other display caps at state_sync) */
export { setBlockByHitEnabled, isBlockByHitOn, setStamBlockEnabled, isStamBlockOn };

/** An ordinary hit of `level` (a dmgMult-1.0 monster of that level). */
export function blockRefHit(level, hitK) {
  const L = Math.max(1, Math.min(100, Math.round(Number(level) || 1)));
  const C = MONSTER_DMG_CURVE;
  const base = monsterStat(C.base, L, C.ramp, C.plateau, C.endgame);
  const k = hitK === undefined ? monsterHitK(L) : (Number(hitK) > 0 ? Number(hitK) : 1);
  return Math.max(1, Math.ceil(base * k));
}

/** A shield's tierMult from the tier tables, by its gearBase (1: unknown). */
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

/** v2.3.6988: what character `R`'s Stamina points save on a blocked hit, in
 *  percent (0 against a worker without caps.stamBlock).  Its partner (a
 *  shield, 4/5 without) as the worker reads it: a shield the page knows. */
export function stamSavingPct(R) {
  if (!isStamBlockOn()) return 0;
  return Math.round((1 - stamBlockMult(prog3Pts(R, 'stam'), R && R.shield ? 1 : 0.8)) * 100);
}

/** One blocked hit's cost: { hit, refHit, shieldMult, bulwark, maxStamina }. */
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

/** What this shield charges for an ordinary blocked hit of your level (the
 *  same at every level, by the rule's design). */
export function shieldOrdinaryCost(shield) {
  return blockCostByHit({ hit: 1, refHit: 1, shieldMult: shieldBlockMult(shield) });
}

/** What this shield saves on every blocked hit, in percent of the full price
 *  (0 for the Pine Shield, the price every block is measured from). */
export function shieldSavingPct(shield) {
  return Math.round((1 - shieldBlockMult(shield)) * 100);
}

/** A blocked hit's cost on character `R` (the page's rpg record), against a
 *  blow of `hit`, priced as the worker prices it (prog3 characters: Bulwark
 *  x1).  `level` the character level. */
export function blockCostOn(R, hit, level) {
  const sm = shieldBlockMult(R && R.shield);
  return blockCostByHit({
    hit,
    refHit: blockRefHit(level),
    /* v2.3.6988: and the Stamina points, behind caps.stamBlock (the Points
       window's "Guard holds vs. a slime" moves with a Stamina point) */
    shieldMult: isStamBlockOn() ? blockSaveMult(sm, stamBlockMult(prog3Pts(R, 'stam'), R && R.shield ? 1 : 0.8)) : sm,
    bulwark: 1,
    maxStamina: R && R.maxStamina,
  });
}
