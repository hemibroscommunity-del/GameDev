/* ═══ v2.3.6983: EVERY STAT HAS A PARTNER (card PTS PR 4) ═══
 *
 * The owner, 2026-12-02: "each allocable skill should have a reason why it
 * could be the most preferred ... It could reach full synergy potential with
 * certain items equipped or combinations of things and remain somewhat
 * underpowered until then though."  The design: docs/specs/six-points.md
 * (b), (c) and (g) 3; "Go recommended build on the 6 points" (about 11:17 UTC
 * 2026-12-02).
 *
 * THE RULE.  Each of the 13 stats has ONE partner: a thing worn, or one
 * pairing (STAT_PARTNERS below).  Without it the stat buys FOUR FIFTHS
 * (PARTNER_SHARE) of what it buys with it:
 *   - Power, Special, Range, Move Speed, Elemental: the bonus x 0.8;
 *   - Luck: both halves x 0.8 (the crit chance it adds and the crit size);
 *   - Max HP, Stamina, Max Mana: each point counts 0.8 (the bar, the blocks);
 *   - Defense, Dodge, Resist, and Speed: the hits it SAVES x 0.8
 *     (partnerCut: a 38 % cut reads 33 %, not 30 %), one helper for all four.
 *
 * WHAT IT READS.  Only what the worker already holds about the player: the
 * weapon of that lane (its rung, its hardness, its gems), the chest piece,
 * the greaves, the shield, the amulet, the meal's timer, the pet out (the
 * pet book), the mana bar's blocks.  NEVER a move's field or anything the
 * phone sends: a partner is a fact of the worker's own copy.  Nothing
 * written, nothing sent, no storage key: every answer is worked out when a
 * stat is turned into a number.
 *
 * ONLY EVER LOWER.  _statPartner returns 1 or PARTNER_SHARE, and every reader
 * multiplies a stat's own gain by it, so a partner never raises a number.
 * The anticheat ceilings and the honesty bounds (combat.js _maxWeaponDmg's
 * Power, crit and special terms; the move bound, movement.js; the reach and
 * the arrow's speed, hitproof.js and bowshot.js; the sword's and the bow's
 * allowances, swordswing.js and bowshot.js) read FULL strength (the readers'
 * `full` argument), so none of them moves: a phone that has not learnt the
 * partners yet (the page's showing is card PTS PR 6) is never refused for it.
 *
 * THE SWITCH.  `partners: false` in the live flags: every stat full, as before
 * this version, bit for bit (partners.test §9).  The cap `partners` says it
 * (join.js, its own line; CAP_GATES). */
import { ELEMENT_STATUS } from './elemental.js';
import { BLACKSMITH_TIERS, WOODWORKING_TIERS } from './data.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/** What a stat buys without its partner: four fifths. */
export const PARTNER_SHARE = 0.8;

export const PARTNERS = Object.freeze({
  SHARE: PARTNER_SHARE,
  /* Power's "weapon of your level": the best rung your skill may wear, but
     never past the top rung the forge can make today (obsidian / ironbark,
     index 5: the last with ore, trees and a recipe, GDD 5.2) */
  TOP_RUNG: 5,
  /* Special's pairing: a mana bar of this many blocks (Magic levels and Max
     Mana points, prog3.js _prog3Recompute's ladder) */
  SPECIAL_BLOCKS: 6,
});

/* the weapon slot of each lane (the worker's own copy of what is held) */
const LANE_SLOT = Object.freeze({ sword: 'weapon', bow: 'rangedWeapon', staff: 'staffWeapon' });
const laneOf = (cat) => ((cat === 'bow' || cat === 'staff') ? cat : 'sword');
const piece = (v) => !!v && typeof v === 'object';
const weaponOf = (ps, cat) => {
  const w = ps && ps[LANE_SLOT[laneOf(cat)]];
  return piece(w) ? w : null;
};
/* the gems set in a weapon: its two elements, each a real element or nothing */
const gemsOf = (w) => {
  const out = [];
  for (const k of ['element1', 'element2']) {
    const e = w && w[k];
    if (typeof e === 'string' && own(ELEMENT_STATUS, e)) out.push(e);
  }
  return out;
};

/* ═══ THE 13 ROWS (the spec's table (b)) ═══
   `what` is the player's words (the page shows them in PR 6); `has(room, ps,
   cat)` asks the worker's copy.  `pool: true` marks a stat whose number is a
   bar the recompute derives (Max HP, Stamina, Max Mana): its partner is read
   there, and re-read by the regen tick when it flips (a meal running out). */
export const STAT_PARTNERS = Object.freeze({
  dmg: Object.freeze({ name: 'Power', what: 'a weapon of your level (the best rung your skill can wear)',
    has: (room, ps, cat) => room._partnerWeaponAtLevel(ps, cat) }),
  luck: Object.freeze({ name: 'Luck', what: 'a hardened weapon (H1 or more, the Blacksmith)',
    has: (room, ps, cat) => { const w = weaponOf(ps, cat); return !!w && Number(w.hardness) >= 1; } }),
  special: Object.freeze({ name: 'Special', what: 'a mana bar of 6 blocks (Magic levels and Max Mana points)',
    has: (room, ps) => Number(ps.manaBlocks) >= PARTNERS.SPECIAL_BLOCKS }),
  elem: Object.freeze({ name: 'Elemental', what: 'a gem in the weapon (any)',
    has: (room, ps, cat) => gemsOf(weaponOf(ps, cat)).length > 0 }),
  aspd: Object.freeze({ name: 'Speed', what: 'a storm gem in the weapon',
    has: (room, ps, cat) => gemsOf(weaponOf(ps, cat)).includes('storm') }),
  range: Object.freeze({ name: 'Range', what: 'a wind gem in the weapon',
    has: (room, ps, cat) => gemsOf(weaponOf(ps, cat)).includes('wind') }),
  hp: Object.freeze({ name: 'Max HP', what: 'a meal eaten (its effect running)', pool: true,
    has: (room, ps) => typeof room._mealRunning === 'function' && room._mealRunning(ps) }),
  def: Object.freeze({ name: 'Defense', what: 'chest armour',
    has: (room, ps) => piece(ps.armor) }),
  dodge: Object.freeze({ name: 'Dodge', what: 'no shield (a free off hand)',
    has: (room, ps) => !piece(ps.shield) }),
  eres: Object.freeze({ name: 'Resist', what: 'a pet out with you',
    has: (room, ps) => room._partnerPetOut(ps) }),
  stam: Object.freeze({ name: 'Stamina', what: 'a shield', pool: true,
    has: (room, ps) => piece(ps.shield) }),
  mana: Object.freeze({ name: 'Max Mana', what: 'an amulet (any)', pool: true,
    has: (room, ps) => piece(ps.amulet) }),
  move: Object.freeze({ name: 'Move Speed', what: 'greaves (leg armour)',
    has: (room, ps) => piece(ps.legsArmor) }),
});

/** A cut (Defense, Dodge, Resist, Speed) at `share` of the hits it saves:
 *  with cut c a player survives 1 / (1 - c) hits for one, c / (1 - c) of them
 *  extra; `share` of those extra.  share 1 (or no cut) gives c itself, bit
 *  for bit. */
export function partnerCut(c, share) {
  if (!(share < 1) || !(c > 0)) return c;
  if (c >= 1) return c;
  return 1 - 1 / (1 + share * (c / (1 - c)));
}

export const partnerMethods = {
  _partnersOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'partners') && !f.partners);
  },
  _partnersOn() { return !this._partnersOff(); },

  /** 1 when `ps` holds the partner of `stat` (on the lane `cat` for a weapon
   *  stat), else PARTNER_SHARE; 1 for everyone with `partners: false`, for a
   *  character without prog3, and for a name that is not one of the 13. */
  _statPartner(ps, stat, cat) {
    if (!ps || !ps.prog3 || this._partnersOff()) return 1;
    if (typeof stat !== 'string' || !own(STAT_PARTNERS, stat)) return 1;
    return STAT_PARTNERS[stat].has(this, ps, cat) ? 1 : PARTNER_SHARE;
  },

  /* Power's partner: the weapon in that lane is at least the best rung the
     skill may wear (the very gate gear.js _prog3EquipOk asks), up to
     PARTNERS.TOP_RUNG.  Measured on the tier ladder's tierMult, which a
     forged weapon carries from its table and a drop names itself. */
  _partnerWeaponAtLevel(ps, cat) {
    const w = weaponOf(ps, cat);
    if (!w) return false;
    const lane = laneOf(cat);
    /* the rung a weapon's gate asks of a lane depends on that lane's level
       alone (gear.js _prog3EquipOk): kept by lane and level, a fresh list
       whenever the live flags change (the power index rolls a few thousand
       hits a score: a gate probed each time was a seventh of its cost) */
    const sk = ps.prog3 && ps.prog3.sk && ps.prog3.sk[lane];
    const lvl = Math.max(1, Math.min(100, Math.floor(Number(sk && sk.level) || 1)));
    if (!this._pwRung || this._pwRung.flags !== this._liveFlags) this._pwRung = { flags: this._liveFlags, sword: [], bow: [], staff: [] };
    const rungs = this._pwRung[lane];
    let want = rungs[lvl];
    if (want === undefined) {
      const wood = lane !== 'sword';
      const table = wood ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
      const keys = Object.keys(table);
      want = table[keys[0]].tierMult;
      for (let i = Math.min(PARTNERS.TOP_RUNG, keys.length - 1); i >= 0; i--) {
        const probe = { type: lane === 'sword' ? 'sword' : lane, gearBase: (wood ? 'ww_' : '') + keys[i], tierMult: table[keys[i]].tierMult };
        if (typeof this._prog3EquipOk !== 'function' || this._prog3EquipOk(ps, LANE_SLOT[lane], probe)) { want = table[keys[i]].tierMult; break; }
      }
      rungs[lvl] = want;   /* at most 100 a lane */
    }
    const tm = Number(w.tierMult);
    return (Number.isFinite(tm) ? tm : 1) >= want - 1e-9;
  },

  /* Resist's partner: a pet out (the pet book's active pet, petbook.js) */
  _partnerPetOut(ps) {
    if (typeof this._petbookActive !== 'function') return false;
    const pid = this._partnerPid(ps);
    return !!(pid && this._petbookActive(pid));
  },
  /* the session id the worker holds `ps` under: the pet book is kept by it.
     A remembered answer is checked against playerState before it is used
     (a body kept across a rejoin is the same object under the same id). */
  _partnerPid(ps) {
    if (!ps || typeof ps !== 'object' || !this.playerState) return null;
    if (!this._psPidMap) this._psPidMap = new WeakMap();
    const known = this._psPidMap.get(ps);
    if (known && this.playerState[known] === ps) return known;
    for (const id of Object.keys(this.playerState)) {
      if (this.playerState[id] === ps) { this._psPidMap.set(ps, id); return id; }
    }
    return null;
  },

  /* the three bars' partners in one word, stamped by the recompute
     (`ps._p3Bars`, memory only: never the rpg blob's, never the wire's) */
  _partnerBarsKey(ps) {
    return ['hp', 'stam', 'mana'].map((s) => (this._statPartner(ps, s) < 1 ? '0' : '1')).join('');
  },
  /* Called by the regen tick (index.js _tickPlayerRegen) for each player:
     when a bar's partner has flipped since the last recompute -- a meal run
     out, the one partner with a clock -- the bars are derived again and the
     player told by the player_state the regen already sends (returns true:
     the caller's `changed`).  Nothing is written. */
  _partnerBarsCheck(ps) {
    if (!ps || !ps.prog3 || typeof ps._p3Bars !== 'string') return false;
    if (this._partnerBarsKey(ps) === ps._p3Bars) return false;
    this._prog3Recompute(ps);
    return true;
  },
};
