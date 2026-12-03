/* ═══ v2.3.6984: THE NUMBERS OF SIX POINTS A LEVEL (card PTS PR 5) ═══
 *
 * The owner, 2026-12-02: "each allocable skill should have a reason why it
 * could be the most preferred.  I don't want anything to just be inherently
 * better than another thing."  And "Go recommended build on the 6 points"
 * (about 11:17 UTC).  The design and its proof: docs/specs/six-points.md (d)
 * 2 to 7 and (g) 4; tools/balance/points-sim.mjs reads every number below
 * from here.
 *
 * FIVE NUMBERS, EACH WITH ITS OWN SWITCH (the live flags, lower case; off is
 * today's number, bit for bit: pts-numbers.test):
 *
 *   elemscale    Elemental's power counts as P x (your hit after Power /
 *                ELEM_HIT_DIV): flat, 5 points were four fifths of a level-5
 *                sword's damage a second and under a twentieth of a level-40
 *                one; now about a fifth at every level.  The burn, the root,
 *                the thorn and the collisions all price off it (elemental.js
 *                elemAttackStat's one seam), and a collision stays bounded by
 *                COLLISION_BURST_CAP x its own raw, as before.
 *   smoulder     a weapon hit that leaves no burn (no gem, or a gem whose
 *                status is not a burn) still burns: SMOULDER.PER_POWER x the
 *                power every half second, with no element (no matchup, no
 *                collision, no gem's own 5).  Without a gem Elemental is at
 *                four fifths there (its partner, partners.js).  Today
 *                Elemental with no gem did NOTHING.
 *   lucksize     Luck's crit size heads for x3.0 (1.5 + LUCK_DMG_MAX), not
 *                x3.5: Luck paid twice a point and beat Power everywhere.  The
 *                anticheat ceiling stays at today's larger size (the spec's
 *                "the ceiling may stay"): a page that has not learnt it is
 *                never refused.
 *   manarung     a Max Mana POINT counts MANA_POINT_WEIGHT on the mana
 *                ladder (a block every 10), Magic levels as before (every
 *                20): a bigger bar cost a bigger block, so 19 of 20 Max Mana
 *                points bought nothing.
 *   stamregen    stamina refills STAM_REGEN_SHARE of the bar a tick (7 for a
 *                new character's 100, as today): a flat 7 on a bigger bar made
 *                every roll cost more, so Stamina points made rolling worse.
 *   shortranged  the bow's arrow and the staff's bolt reach RANGED_PX (300)
 *                by default, and Range on those two lanes heads for
 *                +RANGED_RANGE_MAX (150 %): today's 675 was past an upright
 *                phone's side edge, so Range points bought a bow or staff
 *                nothing.  The REACH is the page's (it flies the arrow); the
 *                worker says so (caps.shortRanged) and keeps its honesty
 *                bounds wide enough for either rule (hitproof.js: the reach
 *                at the larger of the two, the arrow's speed at the faster),
 *                so neither an old page nor a new one is refused.
 *
 * Caps (join.js, each its own line; CAP_GATES): luckSize, manaRung,
 * shortRanged -- the three numbers the page works out for itself (the crit
 * size it prints, the bar's blocks between echoes, the reach it flies).  The
 * burn and stamina are the worker's alone (the page draws what it is sent), so
 * elemscale, smoulder and stamregen need no cap. */
import { PROG3 } from './prog3.js';
import { elemAttackStat } from './elemental.js';
import { weaponTierFactor, weaponQualityMult } from './data.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

export const PTS_NUMBERS = Object.freeze({
  /* Elemental's P counts as P x (the hit after Power / this) */
  ELEM_HIT_DIV: 80,
  /* Luck's crit size: 1.5 + this x the curve (today PROG3.ATK.luck.dmgMax, 2.0) */
  LUCK_DMG_MAX: 1.5,
  /* a Max Mana point on the mana ladder (a Magic level counts 1) */
  MANA_POINT_WEIGHT: 2,
  /* stamina a regen tick: this share of the bar (today a flat STAM_REGEN_WAS) */
  STAM_REGEN_SHARE: 0.07,
  STAM_REGEN_WAS: 7,
  /* the bow's arrow and the staff's bolt, game px (today RANGED_PX_WAS) */
  RANGED_PX: 300,
  RANGED_PX_WAS: 675,
  /* Range's top on the bow's and staff's lanes (the sword keeps PROG3.ATK.range.max) */
  RANGED_RANGE_MAX: 1.5,
});

/* the six switches: each thrown (false in the live flags) puts today's number back */
export const PTS_SWITCHES = Object.freeze(['elemscale', 'smoulder', 'lucksize', 'manarung', 'stamregen', 'shortranged']);

const LANE_SLOT = Object.freeze({ sword: 'weapon', bow: 'rangedWeapon', staff: 'staffWeapon' });
const LANE_TYPE = Object.freeze({ sword: 'greatsword', bow: 'bow', staff: 'staff' });
const laneOf = (cat) => ((cat === 'bow' || cat === 'staff') ? cat : 'sword');

export const ptsNumberMethods = {
  /* the six switches, each on unless thrown (false in the live flags), each
     read by its own name (the switch table's scanner finds them,
     tools/guards/lib/switchScan.mjs) */
  _elemScaleOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'elemscale') && !f.elemscale); },
  _smoulderOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'smoulder') && !f.smoulder); },
  _luckSizeOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'lucksize') && !f.lucksize); },
  _manaRungOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'manarung') && !f.manarung); },
  _stamRegenOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'stamregen') && !f.stamregen); },
  _shortRangedOn() { const f = this._liveFlags; return !(f && typeof f === 'object' && own(f, 'shortranged') && !f.shortranged); },
  /* ...and by name, for a test (PTS_SWITCHES): an unknown name reads on */
  _ptsOn(name) {
    const read = { elemscale: '_elemScaleOn', smoulder: '_smoulderOn', lucksize: '_luckSizeOn', manarung: '_manaRungOn', stamregen: '_stamRegenOn', shortranged: '_shortRangedOn' };
    return own(read, name) ? this[read[name]]() : true;
  },

  /* ── Elemental ── the lane's hit after Power, before its roll: the very
     product combat.js _computeAttackDamage builds (the weapon's base and the
     skill term, x Power with its edge and partner, x the tier factor and the
     grade), divided by ELEM_HIT_DIV.  1 for a character not on prog3 and
     with `elemscale: false`. */
  _elemScale(ps, cat, mlvl) {
    if (!ps || !ps.prog3 || !this._elemScaleOn()) return 1;
    const c = laneOf(cat);
    const w0 = ps[LANE_SLOT[c]];
    const w = (w0 && typeof w0 === 'object') ? w0 : null;
    const type = (w && typeof w.type === 'string') ? w.type : LANE_TYPE[c];
    const sk = ps.prog3.sk && ps.prog3.sk[c];
    const lvl = (sk && Number(sk.level)) || 1;
    const effBase = typeof this._weaponEffBase === 'function' ? this._weaponEffBase(type, w) : 0;
    const hit = (effBase + lvl * PROG3.DMG_PER_LEVEL[c]) * this._prog3PowerMult(ps, c, mlvl)
      * weaponTierFactor((w && w.tierMult) || 1) * weaponQualityMult(w);
    return (Number.isFinite(hit) && hit > 0) ? hit / PTS_NUMBERS.ELEM_HIT_DIV : 1;
  },
  /* Elemental's power for a status or a burn: the stat (its edge and its
     partner) x the scale.  Every applyElementStatus of a weapon, a lunge, a
     burst and a player's weapon prices through here. */
  _elemPower(ps, cat, mlvl) {
    const c = laneOf(cat);
    const share = typeof this._statPartner === 'function' ? this._statPartner(ps, 'elem', c) : 1;
    return elemAttackStat(ps, 'power', c, mlvl, share) * this._elemScale(ps, c, mlvl);
  },

  /* ── the smoulder ── does a weapon hit of `element` on the lane `cat` leave
     a smoulder?  Only a character on prog3 with Elemental points in that lane,
     and only when the hit's own status is not a burn (a flame gem burns). */
  _smoulderPower(ps, element, cat, mlvl) {
    if (!ps || !ps.prog3 || !this._smoulderOn()) return 0;
    if (element === 'flame') return 0;
    const p = this._elemPower(ps, cat, mlvl);
    return (Number.isFinite(p) && p > 0) ? p : 0;
  },

  /* ── Luck ── the crit size's top.  `full` (the anticheat ceiling) reads the
     larger of the two, today's: the ceiling stays where it was. */
  _luckDmgMax(full) {
    if (full === true) return Math.max(PROG3.ATK.luck.dmgMax, PTS_NUMBERS.LUCK_DMG_MAX);
    return this._luckSizeOn() ? PTS_NUMBERS.LUCK_DMG_MAX : PROG3.ATK.luck.dmgMax;
  },

  /* ── the mana ladder ── what a Max Mana point counts */
  _manaPointWeight() {
    return this._manaRungOn() ? PTS_NUMBERS.MANA_POINT_WEIGHT : 1;
  },

  /* ── stamina ── a regen tick's refill before its multipliers (index.js
     _tickPlayerRegen): 7 % of the bar, worked out in hundredths so a bar of
     100 gives exactly 7 (0.07 x 100 is 7.000000000000001 in floating point,
     and the tick's ceil would make it 8) */
  _staminaRegenBase(ps) {
    if (!this._stamRegenOn()) return PTS_NUMBERS.STAM_REGEN_WAS;
    const max = Number(ps && ps.maxStamina);
    if (!(max > 0)) return PTS_NUMBERS.STAM_REGEN_WAS;
    return max * Math.round(PTS_NUMBERS.STAM_REGEN_SHARE * 100) / 100;
  },

  /* ── the ranged default ── Range's top on the lane `cat` */
  _rangeTop(cat) {
    return (cat === 'bow' || cat === 'staff') && this._shortRangedOn()
      ? PTS_NUMBERS.RANGED_RANGE_MAX : PROG3.ATK.range.max;
  },
  /* the reach a bow's arrow or a staff's bolt flies (game px) at its Range
     multiple, by the rule the page is told (caps.shortRanged) */
  _rangedReachPx(ps, cat, full) {
    const px = this._shortRangedOn() ? PTS_NUMBERS.RANGED_PX : PTS_NUMBERS.RANGED_PX_WAS;
    return px * this._prog3RangeMult(ps, cat, full);
  },
};
