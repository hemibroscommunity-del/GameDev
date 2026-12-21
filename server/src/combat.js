/* ═══ v2.3.1191 (P4 decomposition): COMBAT extracted from index.js ═══
 *
 * The last large inline system in the GameRoom -- the combat/damage
 * core, moved behavior-frozen (same mixin pattern as market.js):
 *
 *   - _applyDamage -- the ONE place player hp goes down (zone-entry
 *     grace, agility+evasion dodge under the shared 30% cap, resist
 *     buff, Iron Skin, Second Wind), plus the melee-lifesteal pair
 *     _trackMonsterDamage / _applyMeleeLifesteal.
 *   - _maxWeaponDmg / _maxDmgForAttacker -- the weapon-aware
 *     anti-cheat ceilings (assume MAXED channels so legit builds are
 *     never rejected -- the v2.3.1133 pattern).
 *   - _computeAttackDamage -- the server-authoritative player->monster
 *     damage roll (client sends intent, server rolls; v2.3.912).
 *   - _handleMonsterDamage -- the monster_damage handler: hit-cadence
 *     floor (v2.3.1134), server-side elemental status + collision
 *     (v2.3.1114), resonance mana restore (v2.3.1139), sticky aggro,
 *     knockback.
 *   - _resolveMonsterKill -- GDD §7 contribution shares, loot pile
 *     spawn, combat XP + level-ups, Lifeblood, lifesteal settlement.
 *   - _resolvePvPAttack -- §16.12 attacker-favored lag-comp rollback
 *     PvP resolution behind the v2.3.1116 consent gate.
 *
 * Callers that stay in index.js reach these via the prototype, same
 * as every other mixin: _tickMonsters routes monster->player hits
 * through _applyDamage/_trackMonsterDamage and its thorns-reflect +
 * DoT kills through _resolveMonsterKill; the router switch delegates
 * monster_damage / pvp_attack.
 *
 * DELIBERATELY LEFT in index.js: the weapon build-CHANNEL helpers
 * (_wpnCat / _wpnDmgChannel / _wpnCritPts / _wpnCritDmgPts /
 * _attuneMult / _blockStaminaMult).  gear.js's header already
 * documents that boundary; they are read by this module AND the
 * block/stamina paths still in index.js, so they stay put rather
 * than move twice.  Guards: combat-lifecycle, anticheat, elemental2
 * suites (plus tick/persistence for the callers). */

/* v2.3.2212: "at least double the top end range of the weapon's damage"
   (owner).  Named because the client's DPS readout has to predict the same
   number -- see calcDisplayDps, which mirrors it. */
const CRIT_ANCHOR_MULT = 2;

/* ═══ v2.3.2481: BASIC STAFF BOLTS SPLASH ═══
   Owner ask: "50% splash on basic magic bolts."  Until now a staff bolt hit
   exactly ONE monster (projectiles.js returns on the first hit and the staff
   never pierces), and Detonation only widened that single-target hit radius.

   This HAS to live on the server.  The client sends one `monster_damage` per
   target and the worker rolls FULL damage for every one it receives, so a
   client that simply sent a second event for the neighbour would deal 100%
   to it, not 50% — a splash implemented client-side is an exploit, not a
   feature.  So the worker does its own radius scan off the impact point,
   the same shape the Element Burst uses (burst.js).

   RADIUS_PX 60 is the owner's figure, scaled by Detonation exactly the way
   the client scales the bolt's own hit radius (staffAoeMult: +1%/pt, capped
   at 100 pts → ×2.0), so the channel the player already spent points in
   keeps meaning the same thing.

   MAX_TARGETS 3 is WEAPON_TYPES.staff.aoeCap, a client constant that has
   been read nowhere since it was written — a bolt into a 12-monster pack
   must not turn one event into twelve.
   FRAC 0.5 is the "50%" and is taken off the PRIMARY's already-capped roll,
   so the splash is bounded by _maxDmgForAttacker by arithmetic rather than
   by a second clamp, and it visibly reads as half the number beside it. */
export const STAFF_SPLASH = { RADIUS_PX: 60, FRAC: 0.5, MAX_TARGETS: 3 };   /* v2.3.3264: exported -- a bolt that hits a player splashes by it too (pvpextras.js) */

/* ═══ v2.3.3264: THE KNOCKBACK AND THE LIFESTEAL, NAMED ═══
   Owner: "Yes the monster only extras should work on players too" -- a melee
   kill pays lifesteal whether the target is a monster or a player
   (pvpextras.js _pvpKillHeal), by LIFESTEAL_REFUND on both: the share of what
   the victim dealt you that a melee killing blow gives back
   (_applyMeleeLifesteal, unchanged).
   HIT_KNOCKBACK: px an ordinary hit shoves a MONSTER, x the zone's depth
   (_handleMonsterDamage's v2.3.222 numbers, unchanged), named so the fight
   simulator (tools/pvp-sim) can try it on players.  An ordinary hit on a
   player shoves nothing: not in what the owner said yes to, and measured it
   turns fights toward whoever keeps their distance (a monster walks a shove
   back, a kiting player keeps it) -- docs/specs/one-formula.md "Not on
   players yet". */
export const HIT_KNOCKBACK = Object.freeze({ normal: 30, crit: 45, special: 60 });
export const LIFESTEAL_REFUND = 0.9;

/* ═══ v2.3.2849: THE SPECIALS, REBALANCED ═══
   Owner, on the three specials: "the specials probably need rebalanced" --
   asked which weapon should do the most damage to a single monster: "staff,
   but with high variance (can have lowest damage hits)", and whether the
   sword keeps its wide swing: "Yes".  The archetypes are the owner's own,
   from the bow volley (v2.3.2848): "the archetype for bow will be speed and
   DPS as opposed to staff which is area damage and high damage variance".

   Measured through this handler for a fresh character on the starter kit
   (skill 1, Copper Great Sword / Pine Bow / Pine Staff, no points) before
   this change: the greatsword's special ~41 on every monster in its ring,
   the bow volley ~30 from its arrows + ~71 from its burn (~101, the most
   single-target damage, and the steadiest), the staff's big bolt ~99 on one
   monster (spread 49-163) and nothing on anything else.  So the staff was
   neither the hardest single hit nor an area weapon, and summing three
   rolls had made it SWING LESS than one orb (+-18 % against +-32 %).

   STAFF_BOLT -- the big bolt (orbs: 3, caps.bigorb) is ONE roll now, drawn
   from its own BAND instead of three draws from the basic bolt's 0.5-1.65:
   0.3-2.5 x the special's 2x x the three orbs it stands for.  Mean x1.4
   against the old x1.075 (+30 %), and the widest spread of any hit in the
   game: ~28 to ~231 for that fresh character, averaging ~129.  So the staff
   is the hardest single hit ON AVERAGE and also the weakest special there
   is on a bad roll -- below the greatsword's worst -- which is the owner's
   "can have lowest damage hits".  Capped at the special ceiling x the orbs
   it spent in the lane, the bound three separately-capped orbs always had,
   x CAP_K: that ceiling was sized for a roll that reaches the staff's own
   1.65 (VAR in _computeAttackDamage), so a draw that reaches 2.5 gets the
   same headroom scaled up, never less.  Measured at the loosest legitimate
   build (skill 100, luck/dmg/special maxed, top-tier volatile godly staff,
   mythic flame amulet, under the Fury Tonic): the bolt peaks at 63 % of its
   ceiling -- exactly the old orb's 63 % of one -- where without CAP_K it
   would sit at 96 %.  Retune BAND and CAP_K together; combat-lifecycle 6i
   rolls that build at the top of the band and fails if they drift.
   BLAST: it then explodes where it landed.  Every other monster within 90
   px (x Detonation, like the basic splash) takes a third of the bolt's
   capped roll -- ~43 on that character, about what the greatsword's special
   does to each monster in its ring, but rolled with the bolt: a lucky bolt
   blasts the pack, an unlucky one fizzles.  A third rather than the basic
   bolt's half so the greatsword keeps the reliable wide swing the owner kept
   for it.  MAX_TARGETS bounds the loop, as the basic splash's 3 does.

   BOW_VOLLEY_WORTH -- a volley arrow (`part: 3`) lands WORTH / part of the
   special roll: two-thirds each, the volley twice the old arrow's hit, where
   it was a third each.  The client halves the time the volley burns (4 s ->
   2.5 s, 7 ticks -> 4), so the total is unchanged (~100) and most of it now
   lands in the hit -- "speed and DPS", steady.  Still cheat-neutral: WORTH /
   part is under 1 for every part the worker honours (2-3), so a volley arrow
   is never worth more than a plain special, which is what an honest client
   leaving `part` off would send.

   TUNING KNOBS, one number each: BAND (the staff's spread and mean), BLAST
   (its area), BOW_VOLLEY_WORTH and the client's BOW_VOLLEY.BURN_MS (the
   bow's split).  The client mirrors BAND and WORTH for its own prediction
   (gameSystems.js STAFF_BIG_BOLT_BAND, bowVolley.js BOW_VOLLEY.WORTH) --
   display and duel dmgBase only; every monster number is rolled here.
   docs/specs/specials-rebalance.md has the before/after table. */
export const STAFF_BOLT = {
  BAND: [0.3, 2.5],
  CAP_K: 2.5 / 1.65,
  BLAST: { RADIUS_PX: 90, FRAC: 1 / 3, MAX_TARGETS: 6 },
};
export const BOW_VOLLEY_WORTH = 2;

import { fieldGuard } from './fieldcombos.js';
import { traceHitShadow } from './playtrace.js';   /* v2.3.6482: a test-mode hit judged in shadow (card WHO PR 3; the orchestrator's yes) */
import {
  ELEMENT_STATUS, applyElementStatus, resolveElementCollision, fractureDmgMult,
  applySmoulder, // v2.3.6984: the smoulder (the `elem` resolver is read through the room's _elemPower, ptsnumbers.js)
  elementUpMult, soakHitMult, SHOCK_SPARK, ELEM_UP, // v2.3.3518: every gem pulls its weight
} from './elemental.js';
import { AMULET_TIER_POWER, t2CounterRate, QUALITY_GRADES /* v2.3.1925 */, weaponTierFactor, weaponQualityMult /* v2.3.2664 */ } from './data.js';
import { ARMOR_FORGE } from './data.js';
import { PROV_MINTED } from './gearprov.js'; /* v2.3.2664: godly armour needs a ledger row */ // v2.3.1451: t2Accel/T2_UNITS reads replaced by the ps.t2Flat accumulator
import { BLOCK_COSTS_STAMINA } from './data.js'; // v2.3.1919: a blocked PvP hit costs stamina too (v2.3.6987: its price is blockhit.js _blockHitCost)
import { LIVEOPS } from './liveops.js';
import { PROG3 } from './prog3.js'; // v2.3.1659: the trained-skill combat rebuild config
import { WHEEL_ZONE, WHEEL } from './wheelzone.js'; /* v2.3.2978 */
import { ONE_FORMULA, specialMultFor } from './oneformula.js'; /* v2.3.3260: one formula for every fight */
import { FREE_SWING } from './freeswing.js'; /* v2.3.4520: the free-swing trial */
import { sitHit } from './sitting.js';   /* v2.3.6481: hits claimed and landed on the sitting's card (card WHO PR 2; the orchestrator's yes) */

export const combatMethods = {
  /* v2.3.5540: the archer's lane's kill switch (below, in
     _handleMonsterDamage), read the lower-case way: `arrowlane: false` puts
     every arrow and bolt back on the plain 210 ms floor */
  _arrowLaneOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'arrowlane') && !f.arrowlane);
  },

  /* ═══ v2.3.2221: THE ONE DAMAGE-DENIAL GATE ═══
   * Until now `m.alive` was the ONLY thing that could stop a monster taking
   * damage, which is why the snowman's snow-pile phase could not be built:
   * "invulnerable" that a damage-over-time tick still chews through is worse
   * than no phase at all, and there are FIVE separate places that write
   * monster hp plus a pet that picks its own targets.
   *
   * So the phase is expressed as ONE timestamp and read through ONE
   * predicate. A timestamp, not a phase name, on purpose: it expires by
   * itself. If a state machine ever drops a transition -- the monster is
   * despawned mid-phase, a zone unloads, an exception skips the cleanup --
   * the worst case is a monster that shrugs off hits for the remainder of a
   * window it was already granted, never one that is invulnerable forever.
   * A `_phase === 'pile'` check has no such floor.
   *
   * Kill credit is unaffected: this denies the write, so dmgByPlayer is
   * never touched for a denied hit and every share already banked survives.
   *
   * Call sites (grep _monsterDamageable): _handleMonsterDamage and the
   * elemental-collision path here, _applyMonsterDot in index.js, the
   * block-thorns reflect in telegraph.js, _abilityStrikeMonster in
   * abilities.js, and pet target acquisition in pets.js. */
  _monsterDamageable(m, now) {
    if (!m || !m.alive || m.hp <= 0) return false;
    /* v2.3.3558: a splitting boss at its next mark is not hurt again until it
       has split (slimeboss.js: its tick starts the swell within a tick) */
    if (m._splitFloor > 0 && m.hp <= m._splitFloor) return false;
    return !(m._invulnUntil && (now || Date.now()) < m._invulnUntil);
  },

  /* ═══ v2.3.3558: THE LOWEST ONE HIT MAY TAKE A MONSTER ═══
     A splitting boss's next mark while it has a split left (slimeboss.js:
     the Goo Grotto's giant slime splits at 75%, 50% and 25%), else 0.  Every
     place a monster loses health clamps to it -- _handleMonsterDamage and its
     collision here, _abilityStrikeMonster (abilities.js), _applyMonsterDot
     (index.js), the thorns reflect (hits.js) -- so no hit, however big, skips
     a split or kills it early. */
  _monsterHpFloor(m) {
    return m && m._splitFloor > 0 ? m._splitFloor : 0;
  },

  /* v2.3.1734: Stone's Fracture, activated.  Thin prototype wrapper so
     every damage site reaches it the same way (`this._fractureDmgMult`)
     whether it lives in combat.js, index.js or burst.js — the module
     function itself is in elemental.js beside the table it reads. */
  _fractureDmgMult(m) { return fractureDmgMult(m); },

  /* ═══ v2.3.3518: EVERY GEM PULLS ITS WEIGHT (elemental.js has the story) ═══
     Three kill switches, one a part: `elemup`, `soakhit`, `shockspark` --
     `false` in the live flags puts that part back as it was. */
  _gemWeightOff(name) {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, name) && !f[name]);
  },
  /* UP: what a hit of `element` lands for on `m` -- ELEM_UP.MULT when the
     element beats the monster's, else 1 (never a penalty).  Beside fracture,
     after the attacker's ceiling: the worker's own gem against the monster's
     own element, nothing a claim can raise. */
  _elemUpMult(m, element) {
    if (!m || !m.element || !element || this._gemWeightOff('elemup')) return 1;
    return elementUpMult(element, m.element);
  },
  /* SOAK: how hard a monster's own blow lands (hits.js, the door's `soak`) */
  _soakHitMult(m) {
    return this._gemWeightOff('soakhit') ? 1 : soakHitMult(m);
  },
  /* SHOCK: a hit of `dmg` on `m`, which was shocked BEFORE the hit, sparks to
     the nearest other live monster within SHOCK_SPARK.R of where the hit
     landed (ox, oy: read before the hit's knockback, as the staff splash
     reads it) for SHOCK_SPARK.PCT of the hit -- one monster, no chain (a
     spark is no hit: it sparks nothing and sets no status).  The hitter's
     damage: through _applyMonsterDot (overkill clamp, credit, monster_hit,
     the kill), the target's fracture as the staff splash takes it, the
     target pulled onto the hitter as any hit pulls it, and the weapon's
     trained XP faded by the target's level.  `spark` on the event is the
     monster it came from, for the phone's arc (display only).  Returns the
     damage it did. */
  _shockSpark(zone, m, ox, oy, attackerId, attackerPs, dmg, slot) {
    if (this._gemWeightOff('shockspark')) return 0;
    if (!m || typeof ox !== 'number' || typeof oy !== 'number' || !(dmg > 0)) return 0;
    const monsters = this.monsters[zone] || [];
    const r2 = SHOCK_SPARK.R * SHOCK_SPARK.R;
    let best = null, bestD2 = Infinity;
    for (const o of monsters) {
      if (!o || o === m || o.id === m.id) continue;
      if (!this._monsterDamageable(o)) continue;
      if (typeof o.x !== 'number' || typeof o.y !== 'number') continue;
      const dx = o.x - ox, dy = o.y - oy, d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      if (d2 < bestD2 || (d2 === bestD2 && String(o.id) < String(best.id))) { best = o; bestD2 = d2; }
    }
    if (!best) return 0;
    best._aggroOverrideTarget = attackerId;
    best._aggroOverrideUntil = Date.now() + 10000;
    const spark = Math.max(1, Math.round(dmg * SHOCK_SPARK.PCT * this._fractureDmgMult(best)));
    const got = this._applyMonsterDot(zone, best, spark, attackerId, null, { spark: m.id, slot, el: 'storm' });
    if (got > 0 && attackerPs && attackerPs.prog3) {
      const cat = slot === 'ranged' ? 'bow' : slot === 'staff' ? 'staff' : 'sword';
      this._prog3AwardXp(attackerId, attackerPs, cat, got * this._combatXpDecay(attackerPs, cat, best.level));
    }
    return got;
  },

  /* ═══ v2.3.2361: THE STATUS HALF OF AN ELEMENTAL HIT, ON THE PROTOTYPE ═══
     The owner's answer ("Yes lunge damage should take effect") made a SECOND
     damage site need the weapon's element_1 status, and _abilityStrikeMonster
     — the one credit pipeline every server-rolled strike goes through — has
     never applied one.  Same shape and same reason as _fractureDmgMult above:
     a thin wrapper so a site in another mixin reaches it as `this._…` rather
     than importing elemental.js itself.  abilities.js in particular CANNOT
     import it — elemental.js imports prog3.js and prog3.js imports
     abilities.js, so the direct import would close the module cycle that
     file's header warns about (a TDZ ReferenceError at worker boot, green in
     whichever unit test happens to import the pair in the lucky order).

     The STATUS ONLY, deliberately.  _handleMonsterDamage inlines this and
     then resolves a COLLISION after it; collision damage is the one lane in
     the game that bypasses dmgCap (bounded only by COLLISION_BURST_CAP), and
     the client-authoritative lunge this mirrors calls plain applyStatus and
     never resolves one either.  A second, cheaper door onto that lane is not
     something the owner asked for.

     `element` is validated HERE, not by the caller: ELEMENT_STATUS is a plain
     object literal, so a bare truthiness test passes for 'constructor' and
     '__proto__' — both happen to die one line later on the STATUS_DEFS lookup,
     i.e. today it is safe by luck, and CLAUDE.md's rule 4 exists because that
     assumption keeps breaking (three incidents in one day).
     m.hp > 0 so a corpse never catches a burn, matching the guard on the
     inline copy below. */
  /* v2.3.2512: `cat` — which weapon's elemental power prices the DoT.
     Defaults to 'sword' because the one caller (the lunge, abilities.js) is
     melee-only by construction: it rolls off ps.weapon and only fires with
     melee equipped. */
  _applyWeaponElementStatus(m, element, sourceId, attackerPs, now, cat) {
    if (!m || !attackerPs || !(m.hp > 0)) return false;
    if (typeof element !== 'string') return false;
    if (!Object.prototype.hasOwnProperty.call(ELEMENT_STATUS, element)) return false;
    return applyElementStatus(m, element, sourceId, this._elemPower(attackerPs, cat || 'sword', m.level),  /* v2.3.2680: the edge; v2.3.6984: + its scale (ptsnumbers.js) */
      now || Date.now(), this._attuneMult(attackerPs));
  },
  /* v2.3.6984: the lunge's smoulder (ptsnumbers.js): its hit leaves no burn
     (no gem, or a gem whose status is not a burn), so Elemental's points
     smoulder instead -- abilities.js calls this beside the status above */
  _applyWeaponSmoulder(m, element, sourceId, attackerPs, now, cat) {
    if (!m || !attackerPs || !(m.hp > 0)) return false;
    const p = this._smoulderPower(attackerPs, element, cat || 'sword', m.level);
    return p > 0 ? applySmoulder(m, sourceId, p, now || Date.now(), this._attuneMult(attackerPs)) : false;
  },

  // ═══ HP store + damage application (server-authoritative) ═══
  //
  // Server owns current hp; clamps to [0, maxHp].  Damage flows through
  // Per docs/specs/t1-t2-stat-redesign-server.md:
  //   - Phase 1: `def` reduction retired -- armor folded into maxHp via
  //     _armorHp, no per-hit damage reduction.  Resist cooking buff
  //     still applies (separate mechanic).
  //     SUPERSEDED TWICE: v2.3.1679 gave armor real per-hit reduction
  //     (_armorDrMult below), and v2.3.1697 removed the maxHp fold that
  //     Phase 1 introduced (owner directive -- armor pays ONCE, as
  //     mitigation).  _armorHp is retired in place; see grids.js.
  //   - Phase 4: Agility rolls a per-hit passive dodge, capped at 30%.
  //     A successful roll zeros the hit; the caller emits a dodged: true
  //     event so the client can render the popup.
  //   - Phase 2: Full block invuln stays for the monster→player path
  //     (caller short-circuits when blocking) and is enforced here via
  //     isBlock=true (PvP partial-block path callers can opt in).
  //
  // Returns { dmgTaken, dodged } -- dmgTaken is 0 for both block and
  // dodge, dodged disambiguates so the caller can route to the right
  // popup.
  /* v2.3.1679: damage MULTIPLIER from worn armor (1 = no armor, 0.56 = both
     pieces at base tier).  Exported as its own method so the client mirror and
     the anticheat ceiling read one definition.

     Base: torso 30%, legs 20% (owner).  Tier scaling is ADDITIVE and modest —
     +5% / +3.5% per tier step — rather than multiplying the base, because
     multiplying 30% by an 8x tierMult lands at 240% and every value after
     that is a clamp doing the real work.  At the tierMult 8 ceiling this
     reaches 65% / 44.5%, i.e. 0.806 combined, which the cap then holds at
     0.75.  Cap is the LAST word: no combination of tiers makes a player
     immune. */
  /* ═══ v2.3.2664: A FIVE-TIER ARMOUR LADDER, AND THE GRADE RAISES THE CEILING ═══
     Owner: "I also want armor ... tier to really matter - especially
     differences between normal, rare, elite, and godly", then, on copper and
     iron: "Im planning for the next tier up to require a certain defense
     points ... Everything in the game is still flexible at this point,
     including the tier names and the number of them."

     ARMOUR TIERS ARE WHOLE STEPS (v2.3.1925b, docs/specs/monster-drops.md
     "Two ladders, one metal"): copper is tierMult 1.0, iron 2.0, and the next
     tier is 3.0 — NOT the blacksmith table's 1.12 / 1.25 / 1.40, which is the
     weapon ladder.  (This change was first written on the weapon scale by
     mistake and doubled the steps to +10 % / +7 %; on the real scale that
     pinned every normal set from the FOURTH tier up to the same 75 %.)

     +7.5 % chest / +5 % legs per tier makes a five-tier ladder, each tier
     about a fifth more survival than the last:
         tier      1 copper   2 iron   3        4        5
         chest       30 %     37.5 %   45 %     52.5 %   60 %
         legs        20 %     25 %     30 %     35 %     40 %
         set         44.0 %   53.1 %   61.5 %   69.1 %   75 % (the cap)
     Iron moves from 50.3 % to 53.1 %; copper is unchanged.

     THE GRADE RAISES THE CEILING.  The grade still multiplies the TIER
     (v2.3.1925 below), so a rare iron set is 58 %, elite 65 %.  But one flat
     75 % cap would make rare, elite and normal read the same at the top of
     the ladder, so each piece's grade lifts it (QUALITY_GRADES.armorLift):
     a full set's ceiling is 75 % normal, 80 % rare, 85 % elite, 95 % godly.
     A piece alone stops at the ceiling it would give on its own (75 % +
     its lift), so an item card and the wearer's total never disagree.
     Godly (1 in 2,000,000 per piece) is "basically game breaking good": a
     godly iron set is 92 % — a sixth of the damage a normal iron set lets
     through.  Nothing reaches immunity. */
  _armorDrMult(ps) {
    if (!ps) return 1;
    /* hasOwnProperty, not a bare lookup: a stored grade of '__proto__' would
       otherwise read Object.prototype and turn the whole product into NaN.
       ═══ GODLY NEEDS PROOF ═══
       The legacy lane (grids.js stats_update, gear-provenance.md) still
       wears a piece the client merely DESCRIBES, grade included — usable,
       not sellable, by the owner's v2.3.2534 decision — and iron carries no
       Defense requirement.  Before this change a described "godly iron"
       set bought 72 %; with the grade on the tier ×5 and its +10-point lift
       it would buy 92 % at level 1.  So the godly grade counts only on a
       piece the server minted and can prove (`prov` is derived server-side
       from the ledger and stripped from every claim); an unproven godly
       claim reads as ELITE.  A real godly piece is 1 in 2,000,000 and has
       been ledger-minted since v2.3.2534, so this costs no honest player
       anything real. */
    const grade = (a) => {
      if (!a || !Object.prototype.hasOwnProperty.call(QUALITY_GRADES, a.quality)) return QUALITY_GRADES.normal;
      if (a.quality === 'godly' && a.prov !== PROV_MINTED) return QUALITY_GRADES.elite;
      return QUALITY_GRADES[a.quality];
    };
    const MAX_DR = 0.75 + (ps.armor ? grade(ps.armor).armorLift : 0)
      + (ps.legsArmor ? grade(ps.legsArmor).armorLift : 0);
    const piece = (a, base, perTier) => {
      if (!a) return 0;
      /* ═══ v2.3.1925: QUALITY MULTIPLIES THE TIER, NOT THE REDUCTION ═══
         Owner extended the rarity ladder to armour.  Quality had to enter
         this formula somewhere, and where matters enormously: multiplying the
         REDUCTION would put a godly chest at 0.30 x 3 = 90%, i.e. straight
         into the 0.75 clamp with the clamp doing all the work — the exact
         failure the comment above records for multiplying the base by an 8x
         tierMult.  Multiplying the TIER instead lands a godly iron chest at
         tm 3.75 -> 43.75%, comfortably inside the ladder this formula was
         built for, and it keeps quality meaning the same thing it means on a
         weapon: the ITEM is exceptional, your character is unchanged.
         Clamped by the same [0,8] as before, so no grade can escape it. */
      const g = grade(a);
      const tm = Math.max(0, Math.min(8, ARMOR_FORGE.rating(a, g.mult)));
      return Math.min(0.75 + g.armorLift, base + perTier * (tm - 1));   /* v2.3.2664: a piece stops at its own ceiling */
    };
    const chest = piece(ps.armor, 0.30, 0.075);   /* v2.3.2664: +7.5 % per tier (was 5 %) */
    const legs = piece(ps.legsArmor, 0.20, 0.05); /* v2.3.2664: +5 % (was 3.5 %) */
    if (chest <= 0 && legs <= 0) return 1;
    const combined = 1 - (1 - chest) * (1 - legs);
    return 1 - Math.min(MAX_DR, combined);
  },

  /* v2.3.2512: `opts.elemental` marks damage the server minted through an
     ELEMENTAL source (the fire trail, the slime burst).  It is the only
     thing the new ELEM RESIST stat reads — declared by the CALLER rather
     than sniffed here, because "is this hit elemental" is knowledge the
     damage site has and this function does not.  Omitted everywhere else,
     so every untyped hit behaves exactly as before. */
  _applyDamage(ps, rawDmg, isBlock, opts) {
    if (!ps) return { dmgTaken: 0, dodged: false, graced: false };
    const r = Math.max(1, Math.round(rawDmg || 0));
    /* v2.3.4520: a free swing's share of the hit (freeswing.js; only its
       claim on a player passes one), applied at the end, after every cut */
    const _fsShare = (opts && opts.carry && opts.share >= 0 && opts.share < 1) ? opts.share : null;
    // Zone-entry damage immunity (replaces the prior monster-shove on
    // zone entry).  Short grace window after the player drops into a
    // combat zone so they can orient before hits land.  Returns
    // graced:true so the caller can still track the would-be damage
    // into dmgFromMonster -- otherwise the player kills the monster
    // before any hits register and lifesteal silently produces
    // reason:'no-this-mon' on the kill.
    if (ps._zoneEntryGraceUntil && Date.now() < ps._zoneEntryGraceUntil) {
      return { dmgTaken: 0, dodged: false, graced: true, dmgIntent: _fsShare === null ? r : r * _fsShare };   /* v2.3.4520 */
    }
    /* ═══ v2.3.2240: OPERATOR GOD MODE (server/src/devtools.js) ═══
       Deliberately the SAME shape as the zone-entry grace directly above,
       rather than a second immunity mechanism: one short-circuit, one place
       damage can be zeroed, and `graced` keeps damage tracking honest so
       lifesteal and kill credit behave exactly as they do during the entry
       window (the v2.3.1345-era reason that flag exists at all).

       In MEMORY ONLY -- `_godUntil` lives on playerState and never touches
       the persisted rpg blob (handoff rule 1) -- and it always expires, so
       it cannot be left on across a reconnect or a deploy, and it cannot end
       up in a save file. Set only through the ADMIN_KEY-gated HTTP surface;
       no websocket message can reach it. */
    if (ps._godUntil && Date.now() < ps._godUntil) {
      return { dmgTaken: 0, dodged: false, graced: true, dmgIntent: _fsShare === null ? r : r * _fsShare };   /* v2.3.4520 */
    }
    if (isBlock) {
      ps.lastDamageAt = Date.now();
      return { dmgTaken: 0, dodged: false };
    }
    // v2.3.1345 (counter skills): Agility keeps its dice roll (capped
    // 50%); the Evasion CHANNEL is a deterministic accumulator — "a
    // hit MISSES you every N hits", rate 0.005/pt (every 2nd at the
    // cap).  In-memory only (rule 11).  Mirrors client
    // passiveDodgeChance's expected value.
    // v2.3.1659 (prog3): respecced players roll the allocated `dodge`
    // stat instead (+0.4%/pt, 30% at the 75-pt cap — PROGRESSION-
    // REDESIGN §4); agility dies with T1 and the evasion accumulator
    // dies with the channel grid.
    const _p3 = ps.prog3;
    /* ═══ v2.3.2680: TWO CATEGORIES, AND THE EDGE ═══
       `opts.attackerLevel` is the hitting monster's level: Dodge, Defense and
       Resist read the curve + edge against it (prog3.js), full strength at or
       below your level and gone five levels above.  Omitted, the edge is 1.
       Owner, 2026-09-22: "there will be two categories of damage.  Base
       damage and elemental damage ... Monsters will apply both."  So each
       category has its own guard: Dodge and Defense stop BASE damage (and
       never multiply below PROG3.FLOOR, below); Resist stops ELEMENTAL
       damage, whose curve heads for 90 % and so always lets 10 % through on
       its own.  An elemental hit therefore cannot be dodged and is not cut
       by Defense — on the prog3 path only; a legacy blob keeps its rolls. */
    const _mlvl = opts && opts.attackerLevel;
    const _elemental = !!(opts && opts.elemental);
    const dodgePct = _p3 ? (_elemental ? 0 : this._prog3DodgePct(ps, _mlvl))
      : Math.min((ps.agility || 0) * 0.0008, 0.50);
    let dodged = Math.random() < dodgePct;
    if (!_p3) {
      const _evRate = t2CounterRate((ps.enduranceSpec && ps.enduranceSpec.evasion) || 0);
      if (!dodged && _evRate > 0) {
        ps._evadeAcc = (ps._evadeAcc || 0) + _evRate;
        if (ps._evadeAcc >= 1) { ps._evadeAcc -= 1; dodged = true; }
      }
    }
    if (dodged) {
      ps.lastDamageAt = Date.now();
      return { dmgTaken: 0, dodged: true };
    }
    /* v2.3.3776: a hit that lands puts a rider off the board (ride.js) */
    if (ps._ride && typeof this._rideEnd === 'function') this._rideEnd(ps, 'hit');
    let dmgTaken = Math.max(1, r);  // def reduction removed (Phase 1)
    // Resist buff (cooking recipe with buff:'resist', power 0.05 = 5%
    // reduction).  Cooking recipe power values are stored as the
    // fractional reduction; mirror the client's intent here.
    /* v2.3.3133: the Root Stew's resist is applied AFTER the percentage cuts
       below (Defense or Elem Resist, then armour) -- see there. */
    // v2.3.1659 (prog3): the allocated `defense` stat is the game's
    // first real mitigation dial — −0.4% damage taken per point, cap
    // −40% at 100 points (decision 9-B).  Applies to monster AND PvP
    // damage (this is the ONE place player hp goes down); floor 1 so
    // a maxed tank still takes chip damage.
    if (_p3) {
      if (_elemental) {
        /* v2.3.2512: ELEM RESIST — a percentage cut with the floor-1 clamp
           preserved, so a fully-resistant player still takes chip damage
           from a fire patch.  v2.3.2680: it is the ONLY stat an elemental hit
           meets (see the header above), and its own 90 % asymptote is the
           category's floor. */
        const _eMult = this._prog3ElemResistMult(ps, _mlvl);
        if (_eMult < 1) dmgTaken = Math.max(1, Math.round(dmgTaken * _eMult));
      } else {
        /* v2.3.2680: THE COMBINED FLOOR (owner: "Yes do combined floor").
           Dodge rolled above at full value; the Defense cut is held so the
           two together never let less than PROG3.FLOOR of a base hit
           through: expected through = (1 − dodge) × cut ≥ FLOOR.  Each stat
           still reaches for its own 90 % — ridiculous at ONE thing.  It reads
           the edge-scaled Dodge, so against a stronger monster the Defense
           it was holding back counts again.  Armour, the resist buff and the
           soaks sit outside it. */
        const _defMult = this._prog3DefMult(ps, _mlvl);
        const _cut = Math.max(_defMult, PROG3.FLOOR / Math.max(0.01, 1 - dodgePct));
        if (_cut < 1) dmgTaken = Math.max(1, Math.round(dmgTaken * _cut));
      }
    }
    /* ═══ v2.3.1679: WORN ARMOR IS REAL MITIGATION ═══
       Owner: "make the effect when worn (after getting awards from quest) 30%
       damage reduction on torso and 20% damage reduction on legs.  Higher
       tiers will go up from there."

       Until now armor did NOTHING per hit — Phase 1 (see the header) retired
       `def` reduction and folded armor into maxHp instead, so a chest piece
       was a bigger health bar and nothing else.  That is why the tutorial's
       armor reward felt like a number going up rather than a thing you put
       on.

       The two layers stack MULTIPLICATIVELY, which is the only stacking that
       cannot reach 100%: 30% + 20% additive is 50%, but 1-(0.7x0.8) is 44%,
       and the gap widens as tiers climb.  A hard cap on top of that is belt
       and braces against a tierMult that gets away from us.
       Ordering: after the flat resist/defense cuts and BEFORE the floor-1
       clamp below, so a fully armoured player still takes chip damage — an
       enemy that literally cannot hurt you is a bug, not a build. */
    const _armorDr = this._armorDrMult(ps);
    if (_armorDr < 1) dmgTaken = Math.max(1, Math.round(dmgTaken * _armorDr));

    /* ═══ v2.3.3133: THE ROOT STEW CUTS SMALL HITS TOO ═══
       It was ceil(dmg x 0.95) at the top of the chain, and a ceil gives back
       the whole 5% on any hit under 20: 19 x 0.95 = 18.05, ceil 19 -- the stew
       did nothing against most monsters and every PvP hit (halved by
       DMG_SCALE).  Now the fraction is a chance: 18.05 is 18, or 19 one time
       in twenty, so the hit loses exactly 5% on average, at any size.
       HERE, after the percentage cuts, not before (review): Defense and armour
       each round again, and a torso's x0.7 turned both 18 and 19 into 13 --
       the stew's 5% rounded away a second time for anyone wearing one.  Cuts
       that multiply give the same expected hit in any order; only the
       rounding moved.  Floor 1 as before; the flat soaks below still follow. */
    if (this._buffActive(ps, 'resist')) {
      const _cut = dmgTaken * (1 - 0.05);
      const _whole = Math.floor(_cut);
      dmgTaken = Math.max(1, _whole + (Math.random() < _cut - _whole ? 1 : 0));
    }

    // v2.3.1113: Iron Skin (defense channel, -0.5%/pt, cap -25%) -- mirror
    // of applyIronSkin in src/data/gameSystems.js.  ps.defenseSpec is
    // client-trained but server-clamped [0,50] via _sanitizeDefenseSpec,
    // so the cut is bounded.  Part of the defense-loop revival: the
    // channel existed since v2.3.1021 but was never consumed anywhere.
    const _ironskin = (ps.defenseSpec && ps.defenseSpec.ironskin) || 0;
    if (_ironskin > 0) {
      dmgTaken = Math.max(1, Math.round(dmgTaken - this._t2Flat(ps, 'defense', 'ironskin'))); // v2.3.1451: bench-locked banked soak (was t2Accel), floor 1
    }
    if (typeof ps.maxHp !== 'number') ps.maxHp = 100;
    if (typeof ps.hp !== 'number') this._hpSet(ps, ps.maxHp, 'hit_unset');
    /* v2.3.3263: v2.3.3260's one formula stopped every blow here at
       30% of this player's max HP.  A monster had no such cap, so one hit read
       two numbers; gone (oneformula.js, "No cap of its own"). */
    // v2.3.1314: RESILIENCE (HP grid) goes live — big-hit taming only:
    // hits above 20% of max HP are reduced 0.25%/pt (cap 25%), same
    // scale as Iron Skin but spike-selective so the two channels stay
    // distinct.  ps.hpSpec is server-clamped via _sanitizeGridSpec.
    const _resil = (ps.hpSpec && ps.hpSpec.resilience) || 0;
    if (_resil > 0 && dmgTaken > 0.20 * ps.maxHp) {
      dmgTaken = Math.max(1, Math.round(dmgTaken - this._t2Flat(ps, 'hp', 'resilience'))); // v2.3.1451: bench-locked banked soak on big hits (was t2Accel)
    }
    /* v2.3.4520: THE FREE-SWING TRIAL's share -- here, after every cut and
       each one's floor of 1, so a light swing lands its share of the hit a
       full one would and mashing never farms those floors; the fraction is
       carried on the attacker's own state to their next light hit */
    if (_fsShare !== null) dmgTaken = this._fsTake(opts.carry, 'c', dmgTaken, _fsShare);
    // v2.3.1314: LAST STAND (HP grid, owner-named 5th category) — a
    // killing blow leaves the player at exactly 1 HP instead, once per
    // internal cooldown (120s, -0.5s/pt, floor 70s).  Fires BEFORE the
    // hp write so the death flow never starts; Second Wind below may
    // then top up from 1 (they stack — both are defensive celebrations).
    // _lastStandReadyAt is in-memory only (rule 11): a deploy re-arms it.
    let lastStand = false;
    // v2.3.1659 (prog3): laststand is a dropped channel for respecced
    // players — the stored points must not keep saving them.
    const _ls = (!_p3 && ps.hpSpec && ps.hpSpec.laststand) || 0;
    if (_ls > 0 && dmgTaken >= ps.hp) {
      const _nowLs = Date.now();
      if (!ps._lastStandReadyAt || _nowLs >= ps._lastStandReadyAt) {
        dmgTaken = Math.max(0, ps.hp - 1);
        // v2.3.1343 (kid-simple reprice): -1s/pt, floor 20s at the cap.
        ps._lastStandReadyAt = _nowLs + Math.max(20000, 120000 - _ls * 1000);
        lastStand = true;
      }
    }
    this._hpSet(ps, Math.max(0, ps.hp - dmgTaken), 'hit'); /* v2.3.4820: the life door */
    ps.lastDamageAt = Date.now();
    // v2.3.1137: SECOND WIND — after SURVIVING an unblocked hit, heal
    // 1% of maxHp per point (cap 50% at the [0,50] defenseSpec clamp)
    // on a 10s internal cooldown.  1%/pt, not 0.5: the balance-sim DF-02
    // gate prices 50 pts vs a band-brute at ~+27% EHP, inside Iron
    // Skin's +33% yardstick band (0.5%/pt bought only +12%).  Never
    // fires on the lethal hit (hp 0 routes to the death flow untouched).
    // Applies to monster AND PvP damage — that's the channel's identity.
    // _secondWindReadyAt is in-memory only (rule 11): a DO restart just
    // re-arms it.
    let secondWind = 0;
    // v2.3.1659 (prog3): secondwind dropped too (its banked heal reads
    // 0 via _t2Flat's gate anyway; gating the trigger keeps it clear).
    const _sw = (!_p3 && ps.defenseSpec && ps.defenseSpec.secondwind) || 0;
    if (ps.hp > 0 && _sw > 0) {
      const _nowSw = Date.now();
      if (!ps._secondWindReadyAt || _nowSw >= ps._secondWindReadyAt) {
        // v2.3.1451: bench-locked banked heal (was t2Accel) plus
        // Recovery's banked per-heal bonus; Math.min(maxHp) bounds it.
        secondWind = this._t2Flat(ps, 'defense', 'secondwind') + this._recoveryFlat(ps);
        if (secondWind > 0) {
          this._hpSet(ps, Math.min(ps.maxHp, ps.hp + secondWind), 'second_wind');
          ps._secondWindReadyAt = _nowSw + 10000;
        }
      }
    }
    return { dmgTaken, dodged: false, secondWind, lastStand };
  },

  // ═══ Melee lifesteal (per docs/specs/lifesteal-server.md) ═══
  //
  // Track net damage each monster has dealt to a player; on a melee
  // kill, refund 90% of that accumulated amount as healing.  Only
  // melee kills qualify (ranged/staff use a separate vitality-progress
  // path, not health).  Ephemeral session state -- not persisted.
  _trackMonsterDamage(ps, monsterId, amount) {
    if (!ps || !monsterId || !(amount > 0)) return;
    if (!ps.dmgFromMonster) ps.dmgFromMonster = {};  // proto-ok: keyed by server-minted monster ids
    ps.dmgFromMonster[monsterId] = (ps.dmgFromMonster[monsterId] || 0) + amount;
  },

  // slotOverride: if the client passed an explicit slot in monster_damage
  // (the slot the killing hit was actually struck with), trust that
  // over ps.activeSlot.  ps.activeSlot only updates when the client
  // sends set_active_slot, which the desktop slot-select UI skips --
  // a stale 'ranged' value there silently kills lifesteal for what the
  // player sees as a melee swing.
  //
  // Returns { refund, reason }.  reason is one of:
  //   'ok'           — heal applied, refund > 0
  //   'no-ps'        — attackerPs missing (player disconnected mid-kill)
  //   'not-melee'    — slot resolved to ranged/staff (denied by design)
  //   'no-damage'    — dmgFromMonster map empty (player took no damage from any monster)
  //   'no-this-mon'  — player took damage but not from this specific monster
  // Caller can use reason to surface debug info in the lifesteal_credit
  // event so a "no heal" outcome is diagnosable.
  _applyMeleeLifesteal(ps, monsterId, slotOverride) {
    if (!ps || !monsterId) return { refund: 0, reason: 'no-ps' };
    const slot = slotOverride || ps.activeSlot || 'melee';
    if (slot !== 'melee') return { refund: 0, reason: 'not-melee' };
    if (!ps.dmgFromMonster) return { refund: 0, reason: 'no-damage' };
    const taken = ps.dmgFromMonster[monsterId] || 0;
    if (taken <= 0) return { refund: 0, reason: 'no-this-mon' };
    const refund = Math.ceil(taken * LIFESTEAL_REFUND);   /* v2.3.3264: the constant a player kill pays by too */
    const maxHp = ps.maxHp || 100;
    this._hpSet(ps, Math.min(maxHp, (ps.hp || 0) + refund), 'lifesteal_melee');
    delete ps.dmgFromMonster[monsterId];
    return { refund, reason: 'ok' };
  },

  // Process player damage to a monster
  // Weapon-aware damage cap.  Replaces the prior level-only cap
  // ((level+5)*100) with a tighter bound computed from the attacker's
  // actual equipped weapon + governing stat (all server-tracked
  // since slices 12 / stat-validation).  Closes the "claim huge
  // damage to one-shot tough monsters" cheat with much less false-
  // positive headroom -- a level 1 player with a wood weapon can no
  // longer claim 600 dmg, only ~350.
  //
  // Formula mirrors calcWeaponDmg in src/data/gameSystems.js:
  //   base = (effBase + stat × 0.1667) × 1.495 × weapon.tierMult
  // then _maxDmgForAttacker multiplies the crit ceiling and a generous
  // 5x "combo + status + amulet + lunge" boost to cover the legit
  // upper bound without rejecting real hits.
  _maxWeaponDmg(ps, isSpecial) {
    if (!ps) return 0;
    const candidates = [ps.weapon, ps.rangedWeapon, ps.staffWeapon].filter(Boolean);
    if (candidates.length === 0) return 6.25; // fists fallback (baseline-10: 30 ÷ 4.8)
    let max = 0;
    // Phase 4a of the T1/T2 spec: Mind scales special attacks; Power
    // still scales normal swings.  Coefficient baseline-10 rescaled
    // (0.8 ÷ 4.8 = 0.1667) so the cap tracks the new damage scale.
    // v2.3.1659 (prog3): the ceiling mirrors _computeAttackDamage's
    // prog3 branch IN LOCKSTEP — trained level × K per candidate
    // weapon's own skill (specials on Magic), computed per candidate
    // below.  prog3 is server-owned like t2Flat, so tracking the
    // exact term is safe (a client can't move its own cap).
    const _p3 = ps.prog3;
    const statBonus = isSpecial ? ((ps.mind || 0) * 0.1667) : ((ps.power || 0) * 0.1667);
    // v2.3.1451 (bench-locked T2): the ceiling reads the attacker's
    // ACTUAL banked damage flat per candidate weapon — the exact
    // number _computeAttackDamage adds, so the cap is lockstep BY
    // CONSTRUCTION (tighter than the old "assume maxed t2Accel"
    // v2.3.1133 pattern, and safe to tighten because the accumulator
    // is server-owned: the client never supplies it, so a cheater
    // can't shrink or inflate their own cap).  Specials stay
    // channel-free, matching _computeAttackDamage.  FORGETTING this
    // term rejects every legit invested-build hit (anticheat.test
    // pins it).
    for (const w of candidates) {
      // v2.3.1131: §4.4 effective base -- (raw + hardness×1.0417) ×
      // quality, BEFORE stat/channel/tierMult.  Identity for legacy
      // weapons (H0/Normal); keeps godly/hardened hits from being
      // rejected as cheats.
      let bonus = statBonus;
      if (_p3 && _p3.sk) {
      /* ═══ v2.3.1710: A SPECIAL BELONGS TO THE WEAPON THAT FIRED IT ═══
         Owner, after a full playthrough: "I thought at one point I was
         shooting a bow at a fire goblin and it levelled up my magic combat
         skill instead."  It did — deliberately, until now: §3 of
         progression-v3 made every special credit AND scale on Magic,
         whatever was in your hands.  Asked directly, the owner chose: "I
         want magic to keep its cross weapon purpose but also have specials
         belong to their weapon.  Within the magic stat allocation is the
         only way to grow your mana that's required for special attacks."
         So Magic's cross-weapon job is the MANA POOL — maxMana = 100 +
         magicLevel x 1.2 (§pools), and every special spends mana — and the
         special's damage and XP now follow the weapon, like a normal hit.
         All three coupled sites move together (this one, the damage in
         _computeAttackDamage, and the XP category at the hit site): if the
         ceiling kept the Magic term while damage used the weapon's, a
         bow-trained player's special would trip the anticheat. */
        const _cat = w.type === 'bow' ? 'bow' : w.type === 'staff' ? 'staff' : 'sword';
        const _skLvl = (_p3.sk[_cat] && _p3.sk[_cat].level) || 1;
        /* v2.3.2199: + the allocated flat-damage stat, per candidate's own
           lane — the exact term _computeAttackDamage adds, lockstep by
           construction (server-owned allocation, same as the skill term).
           v2.3.2680: Power is a MULTIPLIER now (below), not a term here. */
        bonus = _skLvl * PROG3.DMG_PER_LEVEL[_cat];
      }
      const channelFlat = isSpecial ? 0 : this._wpnDmgFlat(ps, w.type); // reads 0 under prog3 (_t2Flat gate)
      /* v2.3.2680: × the Power multiplier at EDGE 1 — the largest any monster
         level can grant (prog3Edge is ≤ 1 and the curve rises with its count),
         so this covers every legitimate roll by construction.  Same place in
         the sum as the roll puts it: pre-tierMult, on (base + skill).
         v2.3.2664: then the tier FACTOR (tierMult^1.5) and the weapon's grade,
         exactly where the roll applies them — lockstep by construction. */
      const _pw = (_p3 && _p3.sk) ? this._prog3PowerMult(ps, this._prog3CatFor(w.type), undefined, true) : 1;   /* v2.3.6983: full strength (partners.js: a ceiling never moves) */
      const base = (this._weaponEffBase(w.type, w) + bonus) * _pw * weaponTierFactor(w.tierMult || 1) * weaponQualityMult(w) + channelFlat;
      if (base > max) max = base;
    }
    return max;
  },

  /* ═══ v2.3.2212: A CRIT IS ANCHORED TO THE TOP OF THE RANGE ═══
   * Owner: "The crit damage amount should be doing at least double the top
   * end range of the weapon's damage.  Maybe that's the anchor.  Right now
   * it's very underwhelming."
   *
   * It was underwhelming for a structural reason, not a tuning one.  The
   * crit multiplier scaled the ROLLED value, so a crit on a low roll landed
   * under a lucky normal hit and read as nothing at all: a melee band is
   * 0.75-1.25, so a 0.75 roll crit at x1.5 = 1.125 base -- LESS than an
   * ordinary 1.25 roll.  The one hit that is supposed to feel special could
   * come out smaller than the hit before it.
   *
   * Anchoring to the top of the range fixes exactly that: whatever the dice
   * did, a crit pays at least double the biggest ordinary hit that weapon
   * can produce, so it always reads as a spike.  A FLOOR, not a
   * replacement -- an invested critDmg build that already beats the anchor
   * keeps its bigger number, so points spent there are never wasted.
   *
   * ANTICHEAT: checked, and it does NOT move.  The ceiling is
   * maxWpn x critMult x comboBoost(5) x specialMult, all off the
   * PRE-variance base.  The loosest new crit is base x VAR_max(1.65, staff)
   * x 2 = 3x base, against a ceiling of at least base x 1.5 x 5 = 7.5x
   * base.  The anchor cannot reach it, so no legit hit starts being
   * rejected -- the handoff's "ceilings move with any reprice" rule is
   * satisfied by the arithmetic rather than by a change.  anticheat.test
   * and prog3.test pin it either way. */
  _critAnchor(critDmg, rangeTop) {
    return Math.max(critDmg, rangeTop * CRIT_ANCHOR_MULT);
  },

  /* ═══ v2.3.3133: HOW HARD YOUR BREW MAKES YOU HIT ═══
   * Owner: "Farming needs a purpose. I think the best purpose it can serve
   * are temporary buffs (boss fights, PvP, dueling, etc)".
   *
   * The damage brew's multiplier, read in ONE place.  It was written inline in
   * _computeAttackDamage, so the monster roll was the only thing that heard of
   * it: a duel's hits are claimed by the client and only some of its claims
   * carried the brew (the swing and the plain shot did, the bow volley and the
   * staff special never), and the Element Burst clipped a Fury Tonic at the
   * ordinary ceiling.  Now the roll, the PvP lane (_resolvePvPAttack) and the
   * burst's ceiling (burst.js) all read this.
   *
   * 1.20 is the old cooked-food magnitude and stays the default; a buff with
   * its own number (the Firebloom Tea's 1.2, the Fury Tonic's 2.0) carries it
   * as `damageMul`.  Guarded and bounded because it is persisted state -- a
   * corrupted blob must not become a damage multiplier.  1 with no brew. */
  _brewMul(ps) {
    if (!ps || !this._buffActive(ps, 'damage')) return 1;
    const m = Number(ps._buffs && ps._buffs.damageMul);
    return (m >= 1 && m <= 4) ? m : 1.20;
  },

  /* v2.3.3133: the kill switch for the brew in PvP, read the meals' way:
     `pvpbrew: false` un-advertises caps.pvpbrew, so a new page claims its PvP
     hits with the brew folded in as before, and the worker stops multiplying
     the claims of a page that joined while it was on. */
  _pvpBrewOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'pvpbrew') && !f.pvpbrew);
  },

  _maxDmgForAttacker(ps, isSpecial) {
    if (!ps) return 21; // baseline-10: 100 ÷ 4.8
    const maxWpn = this._maxWeaponDmg(ps, isSpecial);
    // v2.3.1345: crit is power-mult + a FLAT accelerating bonus; the
    // ceiling assumes both MAXED (the v2.3.1133 pattern) — forgetting
    // either term rejects legit maxed-build hits.
    // v2.3.1659 (prog3): the roll's crit was a plain 1.5× plus the
    // allocated critDmg flat.  v2.3.2199: critDmg is a PERCENT on the
    // multiplier now (+1%/pt, ×2.5 at cap) — the ceiling takes the
    // LARGEST lane's multiplier for the same over-cover reason as the
    // flat below (the candidate loop doesn't report which weapon won;
    // loose rejects nothing, tight rejects legit maxed crits).
    /* v2.3.2592: critDmg folded into LUCK (prog3.js) — the multiplier half
       is `dmgPer`, read off the largest lane for the over-cover reason
       above.  _prog3CritMult is the roll's own reader; the ceiling takes
       the max across lanes because the candidate loop is lane-blind. */
    /* v2.3.2680: the curve's multiplier at EDGE 1 (no monster level passed),
       largest lane — the most any hit on any monster can use. */
    const critMult = ps.prog3
      ? Math.max(...PROG3.SKILLS.map((c) => this._prog3CritMult(ps, c, undefined, true)))   /* v2.3.6983: full strength */
      : 1.5 + (ps.power || 0) * 0.001;
    // v2.3.1451: the attacker's ACTUAL banked crit-dmg flat, max
    // across the three categories (the candidate loop in
    // _maxWeaponDmg doesn't know which weapon wins, so cover the
    // largest).  Server-owned accumulator — see _maxWeaponDmg note.
    /* v2.3.1668: crit damage is PER COMBAT TYPE now, and _maxWeaponDmg's
       candidate loop doesn't report which weapon won — so the ceiling
       takes the LARGEST of the three, exactly as the legacy branch below
       does across its three banked channels.  Over-covering here is safe
       (a loose ceiling rejects nothing); under-covering would reject a
       legitimate maxed hit, which is the failure that matters. */
    const critFlatCeil = ps.prog3
      ? 0 // v2.3.2199: no flat crit term under prog3 — critDmg rides critMult above
      : Math.max(
        this._t2Flat(ps, 'sword', 'executioner'),
        this._t2Flat(ps, 'bow', 'headshot'),
        this._t2Flat(ps, 'staff', 'focus'));
    const comboBoost = 5; // covers combo + status amplifier + amulet elemDmg + lunge mult
    // v2.3.1397: per-weapon special mult (client specialAtkMultFor) —
    // melee/bow 3.0, staff 2.0.  The cap covers the LARGEST so no legit
    // special is rejected.
    /* v2.3.2592: × the allocated SPECIAL stat (+1%/pt, PER TYPE), off the
       LARGEST lane — lockstep with _computeAttackDamage's `_prog3SpecialMult`
       term, same commit.  Explicit here rather than eaten out of comboBoost's
       headroom, so the 5× stays what it says it covers. */
    /* v2.3.3260: the LARGEST special multiplier there is -- a sword's 4.5 under
       the one formula (oneformula.js) -- lockstep with _computeAttackDamage */
    const specialMult = isSpecial
      ? Math.max(3.0, specialMultFor('greatsword', typeof this._oneFormulaOn === 'function' ? this._oneFormulaOn() : false)) * (ps.prog3
        ? Math.max(...PROG3.SKILLS.map((c) => this._prog3SpecialMult(ps, c, undefined, true)))  /* v2.3.2680: the curve at edge 1 */
        : 1)
      : 1.0;
    // Floor baseline-10 rescaled (100 ÷ 4.8 ≈ 21) so it doesn't sit ~10x
    // above a real hit.  Now a sanity backstop on the server's own roll
    // (monster damage is server-computed) AND the PvP dmgBase cap.
    return Math.max(21, Math.ceil((maxWpn * critMult + critFlatCeil) * comboBoost * specialMult));
  },

  // Server-authoritative player->monster damage roll.  Mirrors the
  // client's calcWeaponDmg / calcSpecialDmg (src/data/gameSystems.js)
  // plus calcCritChance / calcCritMult, on the baseline-10 (÷4.8) scale.
  // The client now sends an INTENT (which slot, special or not) instead
  // of a damage number -- the server rolls the actual value here so the
  // last client-trusted-damage cheat vector is closed.
  //
  // NOTE (scoped per the server-computed-damage spec): this roll covers
  // weapon base + governing stat + per-type variance + special (2x) +
  // volatile (1.3x) + cooked damage buff (1.2x) + crit.  It deliberately
  // omits amulet elemDmg / elementalMastery / curse / elemental-collision
  // combo damage -- those stay client-side for now and are a follow-up
  // slice (the server has no elemental-status model).  So an elemental
  // combo build's authoritative damage is weapon-only until then.
  /* v2.3.2680: `opts.targetLevel` — the level of the monster being hit, for
     the EDGE on Power, Luck and Special (prog3.js).  Every site that has the
     target in hand passes it; omitted, the edge is 1 (full value), which is
     also what the anticheat ceilings assume. */
  _computeAttackDamage(ps, slot, isSpecial, opts) {
    if (!ps) return { dmg: 1, isCrit: false };
    const _mlvl = opts && opts.targetLevel;
    // Trust the wire slot when it's a known value, else fall back to the
    // server's tracked activeSlot (mirrors the lifesteal slot resolution).
    const eff = (slot === 'melee' || slot === 'ranged' || slot === 'staff')
      ? slot : (ps.activeSlot || 'melee');
    const w = eff === 'ranged' ? ps.rangedWeapon
            : eff === 'staff'  ? ps.staffWeapon
            :                    ps.weapon;
    const type = (w && w.type) || 'greatsword';
    const tierMult = (w && w.tierMult) || 1;
    // Governing stat mirrors client EQUIP_STAT_MAP: melee (greatsword +
    // sword) = power, bow = agility, staff = mind.  All specials scale on
    // Mind regardless of weapon (client calcSpecialDmg).
    const stat = isSpecial ? (ps.mind || 0)
               : type === 'bow'   ? (ps.agility || 0)
               : type === 'staff' ? (ps.mind || 0)
               :                    (ps.power || 0);
    // v2.3.912: + weapon damage channel (edge/drawPower/spellPower) so spent
    // build points raise authoritative damage.  Specials stay channel-free
    // (mirrors client calcSpecialDmg).
    // v2.3.1153: repriced flat-in-tierMult -> multiplier (+49.5% at 99).
    // v2.3.1343 (kid-simple reprice): FLAT +DAMAGE_CHANNEL_FLAT/pt
    // again, added AFTER tier AND variance, before the crit/buff
    // multipliers — "+N damage on every swing", the same number the
    // panel promises, on every roll.  Mirrors client calcWeaponDmg.
    // v2.3.1451 (bench-locked T2): the damage channel's value is the
    // BANKED accumulator for the weapon's category (priced at each
    // point's spend time against that day's benchmark monster), no
    // longer a formula over point counts.  Specials stay channel-free.
    const dmgFlat = isSpecial ? 0 : this._wpnDmgFlat(ps, type);
    // v2.3.1131: _weaponBase -> _weaponEffBase (quality × hardness
    // layers, BALANCE-PLAN §4.4 order: pre-stat, pre-tier).  Reduces
    // exactly to the old formula at Hardness 0 / Normal quality --
    // tools/balance-sim.mjs asserts that equivalence.
    // v2.3.1659 (prog3): respecced players scale on their TRAINED
    // level instead of the dying T1 stat — +K damage per level in the
    // weapon's own skill (PROGRESSION-REDESIGN §7-A; K sim-tuned
    // first-guess).  Specials scale on Magic (§3: specials credit and
    // scale on the staff skill, succeeding the old Mind coupling).
    // dmgFlat above reads 0 for prog3 (the _t2Flat gate), and the
    // anticheat ceiling (_maxWeaponDmg) carries this same branch.
    const _p3 = ps.prog3;
    let statTerm = stat * 0.1667; // 0.8 ÷ 4.8
    if (_p3 && _p3.sk) {
      /* v2.3.1710: the special scales on the weapon that fired it — see the
         long note in _maxWeaponDmg.  Magic's cross-weapon value is the mana
         pool every special spends, not the special's damage. */
      const _cat = type === 'bow' ? 'bow' : type === 'staff' ? 'staff' : 'sword';
      const _skLvl = (_p3.sk[_cat] && _p3.sk[_cat].level) || 1;
      /* v2.3.2199: + the allocated flat-damage stat (ATK.dmg, +0.5/pt),
         inside the pre-tierMult sum ON PURPOSE — it scales with gear like
         skill damage and never goes dead, while its relative worth decays
         as the skill term grows (the balance shape that keeps it from
         dominating; see progression-v3.md).  _maxWeaponDmg carries the
         identical term — the lockstep rule. */
      statTerm = _skLvl * PROG3.DMG_PER_LEVEL[_cat];
    }
    /* v2.3.2680: POWER multiplies (weapon base + skill term), pre-tierMult —
       it was a flat +0.5/pt inside that sum.  The curve + the edge against
       this target; _maxWeaponDmg carries the same factor at edge 1.
       v2.3.2664: × the tier FACTOR (tierMult^1.5 — each forge tier ~+18 %) and
       × the weapon's GRADE on the whole hit (normal 1 / rare 1.3 / elite 1.75
       / godly 5), both from data.js; _maxWeaponDmg carries the same two. */
    const _powerMult = (_p3 && _p3.sk) ? this._prog3PowerMult(ps, this._prog3CatFor(type), _mlvl) : 1;
    let base = (this._weaponEffBase(type, w) + statTerm) * _powerMult * weaponTierFactor(tierMult) * weaponQualityMult(w);
    /* Per-type variance -- same rolls as the client.
       v2.3.2212: the band is a TABLE now, read twice: once to roll, and
       once for the crit anchor below.  Two literals would have drifted the
       first time anyone retuned a band, and the anchor would then be
       promising a "double the top of the range" that is not the range. */
    /* ═══ v2.3.2383: THE STAFF'S CEILING GOES UP, 1.5 -> 1.65 ═══
       Owner: "For magic it's a bit underpowered so make the base attacks have
       a higher upper damage range."

       They are right, and it is worse than "a bit" the more you invest.
       Measured live against a real worker on the starting kit, prog3 active,
       skill 1 -- Copper Great Sword 21.470 DPS, Pine Bow 22.255, Pine Staff
       16.898, so magic is 78.7% of melee.  But the gap WIDENS with every
       point spent, because the staff's premium and its penalty are not the
       same size: +1.8 damage per level over melee's +1.5 is x1.2, while the
       +300ms cadence against a 600ms swing is x1.5.

           skill   1   staff 78.9% of melee
           skill  10   74.9%
           skill  50   72.4%
           skill 100   72.0%      asymptote (1.8/0.9)/(1.68/0.6) = 71.4%

       And attack speed makes it worse again, because the +300 sits OUTSIDE
       the multiplier: at the prog3 aspd cap melee swings at 390ms and the
       staff at 690, so a maxed build reads staff 61.0% of melee.  That is
       the real shape of the complaint and the band cannot fix it -- see
       docs/specs/magic-damage-band.md, which writes the cadence finding down
       as the owner's next decision rather than quietly making it here.

       WHY 1.65 AND NOT MORE.  Two ceilings, both measured, and the tighter
       one wins by a wide margin:

         mp-orbline pins the owner's own "roughly 20% lower than melee"
         decision (v2.3.2259) at ratio 0.74-0.86.  New ratio is
         0.787 x (0.5 + X)/2, so X <= 1.685.  1.65 lands 0.846; 1.70 lands
         0.866 and turns that assertion red.

         The anticheat ceiling has room but not unlimited room.  200,000
         rolls at the worst legitimate build (skill 100, crit/critDmg/dmg at
         cap, tierMult 3.0 volatile flame staff, godly flame amulet) against
         _maxDmgForAttacker: 1.65 peaks at 90.5% of the cap even under the
         2.0x Fury Tonic, with zero truncated hits.  2.00 would reach 109.7%
         and silently truncate 3.66% of staff hits -- damage the player
         earned and never sees.

       So 1.65 is the largest raise that keeps a shipped owner decision green
       and the anticheat honest.  Mean goes 1.000 -> 1.075 (+7.5%), the
       ceiling +10%, and the FLOOR is untouched at 0.5: the staff stays the
       swingy weapon, which v2.3.2259 called its feel and deliberately kept.

       SIX COPIES MOVE TOGETHER.  This one (the authority), the client's two
       rolls and its displayed range in gameSystems.js, tools/balance-sim.mjs,
       and BAND_TOP in server/test/prog3.test.mjs.  A one-sided edit shows a
       card the roll cannot produce, or a client popup the server's
       monster_hit contradicts -- the class of bug v2.3.2220 and
       v2.3.2350-2352 each fixed once. */
    const VAR = type === 'staff' ? [0.5, 1.65]
              : type === 'bow'   ? [0.6, 0.8]
              :                    [0.75, 1.25];
    /* v2.3.2849: a caller may draw from a different band (the big staff
       bolt's STAFF_BOLT.BAND, see the top of this file).  The DRAW only:
       rangeTop below -- the crit anchor's "top of the displayed range" --
       stays the weapon's own band, so a crit still pays what it always did.
       Server-side callers only; nothing on the wire reaches it. */
    const _band = (opts && Array.isArray(opts.band) && opts.band.length === 2) ? opts.band : VAR;
    const v = _band[0] + Math.random() * (_band[1] - _band[0]);
    /* The top of the weapon's displayed damage range, built from the same
       pre-variance base the roll uses (mirrors calcDisplayDmgRange). */
    const rangeTop = base * VAR[1] + dmgFlat;
    base *= v;
    base += dmgFlat; // v2.3.1451: bench-locked banked flat (post-tier post-variance slot unchanged)
    // v2.3.1397 (owner): per-weapon special multiplier — melee (sword/
    // greatsword) and bow specials hit 3x, each staff orb 2x.  Mirrors
    // client specialAtkMultFor (src/data/gameSystems.js).
    /* v2.3.3260: ONE FORMULA -- every sword's special SWORD_SPECIAL (4.5x,
       was 3x) for everyone: one on one it was the weakest of the three, its
       reach being a ring of monsters a lone target does not have
       (oneformula.js specialMultFor; _maxDmgForAttacker below and the
       client's specialAtkMultFor move with it) */
    if (isSpecial) base *= specialMultFor(type, typeof this._oneFormulaOn === 'function' ? this._oneFormulaOn() : false);
    /* v2.3.2592: the allocated SPECIAL stat scales the special multiplier
       for the weapon's own lane (+1%/pt, +75% at cap).  Applied HERE, before
       the crit branch, so a special crit anchors off the scaled value the
       same way it anchored off the ×3/×2 — _maxDmgForAttacker's specialMult
       carries the same term (lockstep).  Mirrored by the client's
       specialAtkMultFor(type, rpg). */
    if (isSpecial && _p3) base *= this._prog3SpecialMult(ps, this._prog3CatFor(type), _mlvl);  /* v2.3.2680: + edge */
    if (w && w.isVolatile) base *= 1.30;               // §4.7 volatile weapon
    /* v2.3.2058: 1.20 is the COOKED-FOOD magnitude and stays the default;
       _buffs.damageMul is set by anything that buffs damage by its own amount
       (the Fury Tonic at 2.0). Guarded and bounded because it is persisted
       state -- a corrupted blob must not become a damage multiplier. */
    base *= this._brewMul(ps);   /* v2.3.3133: the one reader, shared with PvP and the burst */
    // Crit (calcCritChance + calcCritMult).
    // v2.3.1345 (counter skills): the crit CHANNEL is a deterministic
    // accumulator — "a LUCKY hit every N hits", never streaky.  Power's
    // baseline stays a dice roll; the channel adds rate 0.005/pt to the
    // per-player accumulator and GUARANTEES a lucky hit each time it
    // crosses 1 (every 2nd hit at the 100-pt cap).  In-memory only
    // (rule 11): a deploy just restarts the count.
    // v2.3.1659 (prog3): crit collapses to two allocated stats — a
    // plain dice roll at +0.4%/pt (30% at the 75-pt cap; power's
    // rational curve dies with T1, the lucky accumulator dies with the
    // per-weapon channels — _wpnCritPts reads 0 for prog3) and a
    // critDmg stat on the 1.5× multiplier.  v2.3.2199: critDmg went
    // from flat +2/pt to +1%/pt on the multiplier (×2.5 at cap) — the
    // owner-approved reversal of the §7 anti-compounding pick; see the
    // constant's note in prog3.js.
    let isCrit;
    if (_p3) {
      /* v2.3.1668: read the offense block for the weapon ACTUALLY being
         swung — investing in Bow's crit must do nothing for a staff. */
      const _atkCat = this._prog3CatFor(type);
      /* v2.3.2210: + the flat base (owner: "start at a flat 1% per damage
         type by default"). Added here, not folded into `per`, so an
         unallocated character can crit at all -- this roll was
         `Math.random() < 0` for every new player before it. */
      /* v2.3.2592: crit and critDmg are ONE stat now — LUCK — read through
         the two prog3.js helpers so the roll, the ceiling and the client
         mirror state one formula: chance = 1% + pts × 0.3%, multiplier
         = 1.5 + pts × 1% (×2.5 at the 100-pt cap).  v2.3.2199's percent-on-
         the-multiplier reasoning is unchanged; see the constant's note.
         Ceiling lockstep: _maxDmgForAttacker's critMult carries the same
         dmgPer term and its critFlatCeil stays 0. */
      isCrit = Math.random() < this._prog3CritChance(ps, _atkCat, _mlvl);  /* v2.3.2680: + edge */
      if (isCrit) base = this._critAnchor(base * this._prog3CritMult(ps, _atkCat, _mlvl), rangeTop);
    } else {
      const P = ps.power || 0;
      /* v2.3.2210: the legacy branch gets the same 1% floor, so "every
         character starts at 1%" is true of a pre-prog3 blob too (rule 19
         keeps this path alive for old workers). */
      const baseCrit = Math.max(0, Math.min(1,
        PROG3.ATK.luck.base + 40 * P / (P + 200) / 100)); /* v2.3.2592: the base lives on luck now */
      isCrit = Math.random() < baseCrit;
      const _critRate = t2CounterRate(this._wpnCritPts(ps, type));
      if (_critRate > 0) {
        ps._luckyAcc = (ps._luckyAcc || 0) + _critRate;
        if (ps._luckyAcc >= 1) { ps._luckyAcc -= 1; isCrit = true; }
      }
      // v2.3.1451: the crit-DMG channel adds its BANKED bench-locked
      // flat on lucky hits (after the power multiplier) — was t2Accel.
      /* v2.3.2212: the anchor floors the MULTIPLIED part and the banked flat
         rides ON TOP.  Folding the flat inside the max ate it whenever the
         floor bound -- 99 executioner points paid 1691 instead of their
         banked 1740 (caught by critDmg's own test), which would have made
         the anchor quietly cancel the stat it sits next to. */
      if (isCrit) base = this._critAnchor(base * (1.5 + P * 0.001), rangeTop) + this._wpnCritDmgFlat(ps, type);
    }
    // v2.3.1139 (item I): the two multipliers the v2.3.912 scope note
    // deliberately omitted, now server-side (the client applies both
    // locally and its numbers finally match the wire truth):
    //   - amulet elemDmg: FLAME-gem amulets boost ELEMENTAL weapons by
    //     1 + (3 + 2.5×tierPower)/100 (monsterCombat.js:76 verbatim;
    //     the _maxDmgForAttacker comboBoost explicitly reserves
    //     headroom for this).
    //   - hexer curse: -30% outgoing damage for 4s after a hexer's
    //     hit lands (ps._cursedUntil stamped in the monster-attack
    //     path).
    if (ps.amulet && ps.amulet.gem === 'flame' && w && w.element1) {
      const tierPower = AMULET_TIER_POWER[ps.amulet.tier] || 1.0;
      const elemDmgPct = Math.round((3 + 2.5 * tierPower) * 10) / 10;
      base *= 1 + elemDmgPct / 100;
    }
    if (ps._cursedUntil && Date.now() < ps._cursedUntil) base *= 0.7;
    return { dmg: Math.max(1, Math.round(base)), isCrit };
  },

  /* ═══ v2.3.3263: ONE HIT, WHOEVER TAKES IT ═══
     Owner, 2026-10-15: "change it so that the numbers for damage between PVP
     and PVE can be exactly the same for each combat skill type (melee, bow,
     staff) ... Everything is 1 version".  The monster path (_handleMonsterDamage)
     and the player path (pvpbalance.js _pvpRollFor) each rolled the hit their
     own way: the monster's took the level edge and its ceiling, the player's
     neither, and the volley was split before the ceiling on one and after on
     the other.  Both call this now, so a swing, an arrow or a bolt is the same
     number on a monster as on a player of that level -- what guards the one
     who takes it (a player's Dodge, Defense, armour and shield, in
     _applyDamage) is theirs, the same against any attacker.
       opts.targetLevel  the one hit's level: a monster's, or a player's as an
                         opponent (prog3.js _prog3OpponentLevel) -- the edge;
       opts.bigBolt      the wire said a staff special of more than one orb:
                         it draws from the bolt's own band (STAFF_BOLT);
       opts.orbs         what that bolt may be worth, 1..3 (the caller's lane
                         or window decides);
       opts.part         a bow volley arrow's share, 2..3.
     The ceiling (_maxDmgForAttacker) bounds this worker's own roll the same
     way on both paths; it only ever binds on a roll no honest build makes.
     Returns the hit unrounded (each caller rounds once, as before). */
  _rollHit(ps, slot, special, opts) {
    const o = opts || {};
    const eff = (slot === 'melee' || slot === 'ranged' || slot === 'staff')
      ? slot : ((ps && ps.activeSlot) || 'melee');
    const big = !!(special && eff === 'staff' && o.bigBolt);
    const orbs = big ? Math.max(1, Math.min(3, Math.floor(Number(o.orbs)) || 1)) : 1;
    const partN = Math.floor(Number(o.part));
    const part = (special && eff === 'ranged' && partN >= 2) ? Math.min(3, partN) : 1;
    const rolled = this._computeAttackDamage(ps, slot, special,
      big ? { targetLevel: o.targetLevel, band: STAFF_BOLT.BAND } : { targetLevel: o.targetLevel });
    const cap = this._maxDmgForAttacker(ps, special) * (big ? orbs * STAFF_BOLT.CAP_K : 1);
    let dmg = Number(rolled && rolled.dmg) || 0;
    /* the big bolt worth STAFF_BOLT_K of its orbs (oneformula.js), under that
       many special ceilings */
    if (big) dmg *= orbs * (typeof this._oneFormulaOn === 'function' && this._oneFormulaOn() ? ONE_FORMULA.STAFF_BOLT_K : 1);
    /* a volley arrow: capped first, then its share (BOW_VOLLEY_WORTH) */
    if (part > 1) dmg = Math.min(cap, dmg) * Math.min(1, BOW_VOLLEY_WORTH / part);
    return { dmg: Math.max(1, Math.min(cap, dmg)), isCrit: !!(rolled && rolled.isCrit), big, orbs, part };
  },

  _handleMonsterDamage(session, payload) {
    // Client damage number is no longer trusted -- ignore payload.dmg /
    // payload.isCrit; we keep only the intent (slot + special) + element.
    const { monsterId, zone, element, slot } = payload;
    if (!monsterId || !zone) return;
    const monsters = this.monsters[zone];
    if (!monsters) return;
    const m = monsters.find(x => x.id === monsterId);
    /* v2.3.2221: was `!m || !m.alive`.  Covers BOTH hp writes in this
       function -- the normal hit below and the elemental-collision damage
       further down -- because they share this entry. */
    if (!this._monsterDamageable(m)) return;

    // Apply damage. Clamp the credited amount to the monster's remaining
    // HP so the overkill on the final blow doesn't inflate the killer's
    // contribution share (GDD §7: DPS = damage / monster_max_hp).
    // Also clamp the incoming value to the per-level cap so a cheater
    // can't claim 99999 damage to one-shot tough monsters.
    const attackerPs = this.playerState[session.id];
    /* v2.3.3334: `let` -- a special nobody paid for rolls as an ordinary hit (hitproof.js) */
    let isSpecial = !!payload.special;

    /* ═══ v2.3.1628: attacker gates -- the ones every SIBLING handler
       already had and this one never did (gathering.js _handleNodeStrike,
       index.js _handleLootPickup).  The monster is resolved from the
       CLIENT-SUPPLIED `zone`, so without these a player standing in town
       could kill monsters in any zone -- including inside another
       player's live dungeon instance, draining its wave -- and a dead or
       disconnected player could keep swinging.
       Fail closed on a missing playerState: no attacker, no damage. */
    if (!attackerPs) return;
    sitHit(this, attackerPs, 'claim', Date.now());   /* v2.3.6481: a claim on the sitting's card, memory only; decides nothing (sitting.js) */
    /* Death: use the SERVER's own view, not ps.dead.  ps.dead is written
       straight from the client's `move` payload (movement.js
       `if (msg.dead !== undefined) ps.dead = !!msg.dead`), so gating on
       it lets a client whose LOCAL hp hit 0 -- while the server still
       has it at full, e.g. client-side dungeon-wave damage -- silently
       lose all PvE combat with no delta to correct it.  ps.dying and
       ps.respawnAt are set by _handlePlayerDeath, which is server-sole-
       writer, so they are the authoritative pair. */
    if (attackerPs.dying || attackerPs.disconnected) return;
    /* v2.3.4575: an out-of-step phone in the Wheel deals nothing (wheeltables.js _wheelSpectator) */
    if (this._wheelSpectator && this._wheelSpectator(attackerPs)) return;
    /* THE ACTUAL FIX: the attacker must be in the zone they claim.  The
       monster is resolved from the CLIENT-SUPPLIED `zone`, so without
       this a player standing in town kills monsters in any zone --
       including inside another player's live dungeon instance, draining
       its waves out from under them. */
    if (attackerPs.z !== zone) return;
    /* ═══ v2.3.3264: A PARRIED PLAYER IS STAGGERED, AND THORNS BITE ═══
       A player another player parried loses their attacks for
       PARRY_STAGGER_MS, as a parried monster loses its swing -- on anything
       (pvpextras.js _pvpStaggered).  And a player carrying a flora gem's
       thorn status takes its recoil when they attack, as a monster carrying
       it does when it attacks (_pvpThornRecoil).  Neither is ever set
       without the extras on, so both are inert with them off. */
    if (this._pvpStaggered && this._pvpStaggered(attackerPs)) return;
    if (this._pvpThornRecoil) this._pvpThornRecoil(session.id, attackerPs, Date.now());
    /* v2.3.1704: swinging ENDS your extraction, and with it the harvest
       shield.  A real client cannot get here mid-extraction (playerActions.js
       refuses both attack() and specialAttack() while S._extraction is set),
       so this changes nothing for an honest player — it closes the only thing
       the v2.3.1704 state-based shield would otherwise allow, which is parking
       on a gather node and tanking a pack for free while still attacking.
       v2.3.4385: ...but a stuck arrow's late chip from a volley fired before
       the harvest began is no swing: it keeps the node's record
       (gathering.js _volleyChipKeeps; `volleychip: false` undoes it). */
    this._endExtraction(session.id, this._volleyChipKeeps(session.id, payload));
    /* Slot resolution mirrors _computeAttackDamage's (and the volatile
       block further down): an unrecognised slot falls back to the
       server's own activeSlot rather than being trusted. */
    const _effSlot = (slot === 'melee' || slot === 'ranged' || slot === 'staff')
      ? slot : (attackerPs.activeSlot || 'melee');
    /* PROXIMITY: MELEE ONLY, and deliberately loose.
       v2.3.1629 -- the v2.3.1628 version of this gate reused
       PVP_TUNING.RANGE_CAP wholesale (950 for ranged/staff) and was
       WRONG in both directions for PvE:
         - Too tight for legitimate play.  A bow plants at
           675 * bowRangeMult (projectiles.js) and bowRangeMult caps at
           x2.0 (gameSystems.js, +1%/pt to 100), so a maxed Longshot
           build legitimately connects at 1350 px -- every hit between
           950 and 1350 was silently dropped, arrow visibly connecting
           and the local popup printing a number the server never
           settled.
         - Unfixable by raising the number.  The bow special STICKS in
           the monster and chips every 500 ms for 4 s (projectiles.js
           `stuckIn`, sent as ordinary monster_damage with noKb), and
           ground hazards tick the same way -- while the player kites
           away at up to 441 px/s.  The distance at TICK time is
           unbounded relative to the distance at FIRING time, so no
           static cap can separate that from a cheat.
       Ranged/staff therefore get no proximity gate at all.  That costs
       nothing real: the zone gate above is what closed the reported
       exploit, and at zone scale (32-40 tiles) any cap wide enough to
       be safe is "anywhere in this zone" anyway.  Melee keeps a bound
       because its geometry IS local -- but at 400 px, not 250: the
       swing's own reach is GS_OUTER_RADIUS 72 plus monster body plus
       client/server position lag on iPhone Safari over cellular, and
       the 250 px PvP figure left only ~46 px of slack, which is ~105 ms
       of movement at the legit max speed. */
    /* ═══ v2.3.2842: ONE BIG STAFF BOLT, THREE ORBS' WORTH ═══
       Owner: "Instead of the current special attack with 3 orbs I want to see
       what just one moderately larger bolt attack would look like."  So the
       staff special is one bolt now (client playerActions.js, behind
       caps.bigorb), and it declares how many of the old orbs it stands for:
       `orbs`.  The worker rolls that many special hits -- each its own
       variance, its own crit, its own cap -- and sums them into ONE
       monster_hit, so the player sees one big number where there used to be
       three.  Expected damage is exactly the three orbs'.
       BOUNDED BY THE LANE THAT BOUNDED THE ORBS.  Honoured only on a staff
       special, clamped to 1..3, and each orb spends a slot in the special
       lane below (3 per 1200 ms per monster) -- so a forged `orbs` can buy
       nothing that three separate special sends could not already buy.
       Absent (every older client, and every other hit) -> 1, which is the
       ordinary one-roll path, byte-identical.
       v2.3.2849: no longer three rolls summed -- ONE roll from the bolt's own
       wider band, worth the orbs, and then it explodes (STAFF_BOLT, top of
       this file).  The lane, the clamp and the "absent -> 1" are unchanged. */
    const _orbsWire = Math.floor(Number(payload.orbs));
    /* v2.3.3334: the weapon, the reach and the paid special (hitproof.js) --
       `hitproof: false` is everything below as it was */
    /* v2.3.3430: ...and none of it, nor the reaches and lanes below, for a
       test-mode character (testmode.js): its hit lands as its phone sends it,
       the zone and death gates above still hold, and the damage is still the
       worker's own roll */
    const _tm = this._testMode(attackerPs);
    const _hp = this._hitProofOn() && !_tm;
    const _hpNow = Date.now();
    if (_hp && !this._hitWeaponOk(attackerPs, _effSlot)) { this._hpTally('noWeapon', attackerPs); return; }
    if (_effSlot === 'melee' && !_tm
        && typeof attackerPs.x === 'number' && typeof attackerPs.y === 'number'
        && typeof m.x === 'number' && typeof m.y === 'number') {
      const _rdx = attackerPs.x - m.x;
      const _rdy = attackerPs.y - m.y;
      const _rr = this._swordReach();   /* v2.3.5548: REACH_PX with `swordswing: true` (swordswing.js), else PVE_MELEE_RANGE */
      if (_rdx * _rdx + _rdy * _rdy > _rr * _rr) return;
    }
    /* v2.3.3334: a bow's or a staff's own reach, in every zone, from the
       worker's own copy of the player (hitproof.js _hitReach) -- inside a paid
       volley's window the Wheel's 3,600, for the stuck arrows' chips */
    else if (_hp
        && typeof attackerPs.x === 'number' && typeof attackerPs.y === 'number'
        && typeof m.x === 'number' && typeof m.y === 'number') {
      const _reach = this._hitReach(attackerPs, _effSlot, _hpNow);
      const _hdx = attackerPs.x - m.x;
      const _hdy = attackerPs.y - m.y;
      if (_reach !== null && _hdx * _hdx + _hdy * _hdy > _reach * _reach) { this._hpTally('far', attackerPs); return; }
    }
    /* v2.3.2978: ...but the Wheel is forty zones across, so "anywhere in this
       zone" is no longer a cap at all.  A ranged or staff hit there must come
       from within WHEEL.RANGED_MAX of the monster -- wide enough for a maxed
       bow and its stuck arrow chipping while you kite (wheelzone.js). */
    else if (zone === WHEEL_ZONE && !_tm
        && typeof attackerPs.x === 'number' && typeof attackerPs.y === 'number'
        && typeof m.x === 'number' && typeof m.y === 'number') {
      const _wdx = attackerPs.x - m.x;
      const _wdy = attackerPs.y - m.y;
      if (_wdx * _wdx + _wdy * _wdy > WHEEL.RANGED_MAX * WHEEL.RANGED_MAX) return;
    }
    /* v2.3.3334: a special is a special only inside a window a paid swipe
       opened, one special's shape a window (hitproof.js); else it rolls as an
       ordinary hit, under the ordinary lane below -- never dropped */
    if (_hp && isSpecial) {
      if (this._pveSpecialTake(attackerPs, _effSlot, monsterId, _orbsWire, _hpNow)) this._hpTally('paid');
      else { isSpecial = false; this._hpTally('unpaid'); }
    }
    /* v2.3.3334: ...and a bow or staff lands no more hits a second, across
       every monster, than its shots carry (hitproof.js _hitRateTake) */
    /* v2.3.4801: THE BOW'S DRAW AND THE STAFF'S GATHER (drawgather.js): the
       shot this claim names, if the worker stamped it with a build (null:
       today's arrow or bolt).  Its claims spend their SHARE of the allowance
       below (a dropped shot's nothing: it lands nothing), are held to the
       210 ms lane by their WORTH (v2.3.4799, drawgather.js _dgLaneTake), and
       land their share. */
    const _dg = (!isSpecial && (_effSlot === 'ranged' || _effSlot === 'staff'))
      ? this._dgFind(attackerPs, _effSlot, payload.sw) : null;
    /* v2.3.6482 (card WHO PR 3; the orchestrator's yes): a test-mode hit,
       while its sitting records, run through the chain above and below in
       SHADOW (playtrace.js traceHitShadow): the verdict recorded, the hit
       landing as test mode lets it */
    if (_tm && attackerPs._trace) traceHitShadow(this, attackerPs, m, { slot: _effSlot, zone, now: _hpNow, special: isSpecial, cost: _dg ? (_dg.drop ? 0 : _dg.f) : 1, sw: payload.sw, id: monsterId, wheelMax: WHEEL.RANGED_MAX, free: this._freeSwingFor(session) });
    if (_hp && !isSpecial && !this._hitRateTake(attackerPs, _effSlot, _hpNow, _dg ? (_dg.drop ? 0 : _dg.f) : 1)) { this._hpTally('rate', attackerPs); return; }
    /* v2.3.5550 (card K, step 4.2): A BOW'S CLAIM IS AN ARROW SEEN
       (bowshot.js, an opt-in: `bowshot: true`) -- an ordinary `ranged` claim
       lands only on an arrow whose relay the worker counted; a paid
       special's window (its chips, its patch) and a test-mode character are
       left as they are */
    if (_effSlot === 'ranged' && !isSpecial && !_tm && this._bowShotDrop(attackerPs, payload.sw, monsterId, _hpNow)) { this._hpTally('shot', attackerPs); return; }
    /* v2.3.5548 (card K, step 4.2): THE SWORD'S SWING (swordswing.js, an
       opt-in: `swordswing: true`) -- one counted swing a player at the
       sword's own rate, its ring's targets together; a phone on the
       free-swing trial is prorated by time already, and a special swing and
       a test-mode character are left as they are */
    if (_effSlot === 'melee' && !isSpecial && !_tm && this._swordSwingOn() && !this._freeSwingFor(session)
        && !this._swordSwingTake(attackerPs, monsterId, _hpNow)) { this._hpTally('swing', attackerPs); return; }
    /* v2.3.2849: a big bolt is ONE roll from its own band that then explodes
       (STAFF_BOLT at the top of this file) -- `_bigBolt` is what the wire
       said, `_orbs` below is what the lane lets it be worth. */
    const _bigBolt = isSpecial && _effSlot === 'staff' && _orbsWire > 1;
    let _orbs = _bigBolt ? Math.min(3, _orbsWire) : 1;
    /* v2.3.4520: the free-swing trial (freeswing.js): a sword's swing from a
       phone that asked keeps its own floor and share below, not the 210 ms lane */
    const _fsOn = _effSlot === 'melee' && this._freeSwingFor(session);

    // v2.3.1134: HIT-CADENCE FLOOR.  Until now damage-per-hit was capped
    // but hit FREQUENCY was not -- a hacked client could spam
    // monster_damage far faster than any weapon swings.  Now that Tempo
    // makes cadence a build stat, give it a server backstop keyed per
    // (player, monster) so Cleave/pierce fan-out (many monsters, one
    // swing) can never false-positive.  Two classes:
    //  - normal hits: min gap = 600ms swing x the Tempo CAP (not live
    //    points -- needs no client sync) x ~0.7 lag headroom (mobile
    //    bunches sends).  v2.3.1343: Tempo cap -20% -> -50% (kid-simple
    //    reprice), so the floor resizes 335 -> 210ms IN LOCKSTEP with
    //    client swingCooldownMultFor — ship them together or legit
    //    fast swings get rejected.
    //  - specials: <=3 hits per 1200ms per monster.  The staff special is
    //    a 3-bolt cone that can land all 3 on one target within ~100ms,
    //    and the melee special bypasses the swing cooldown entirely
    //    (playerActions.js resets swingTimer), so specials can't share
    //    the normal floor.  Swipe itself has a 1500ms client cooldown.
    // Excess hits are silently dropped (no reject event -- a cheater
    // learns nothing, a laggy legit client just loses a ghost hit its
    // next authoritative tick corrects).  In-memory only (rule 11).
    // v2.3.3430: no lanes for a test-mode character (testmode.js).
    let _dgCad = null;   /* v2.3.4799: the lane a drawn or gathered claim is held to, by its worth */
    if (attackerPs && !_tm) {
      const nowTs = Date.now();
      if (!attackerPs._monHitCad) attackerPs._monHitCad = new Map();
      let cad = attackerPs._monHitCad.get(monsterId);
      if (!cad) { cad = { n: 0, s: [] }; attackerPs._monHitCad.set(monsterId, cad); }
      /* v2.3.3334: kept in the order of LAST use, so the trim below drops the
         lanes of monsters not hit for longest -- by first hit, a fight across
         more than 32 monsters wiped the lanes of the ones being hit now */
      else if (_hp) { attackerPs._monHitCad.delete(monsterId); attackerPs._monHitCad.set(monsterId, cad); }
      if (isSpecial) {
        cad.s = cad.s.filter(t => nowTs - t < 1200);
        if (cad.s.length >= 3) return;
        /* v2.3.2842: a big bolt spends one slot per orb it carries, and never
           more than the lane has left. */
        _orbs = Math.min(_orbs, 3 - cad.s.length);
        for (let k = 0; k < _orbs; k++) cad.s.push(nowTs);
      } else if (_dg) {
        _dgCad = cad;   /* v2.3.4799: held below, by its worth, once its worth is known */
      } else if (!_fsOn) {   /* v2.3.4520: the trial's own floor is below */
        /* ═══ v2.3.5540 (card K, step 4.2: the claims' bench found it): AN
           ARROW'S FLIGHT IS NOT A SWING ═══
           A claim is sent when its arrow LANDS, and an arrow's flight is its
           distance: an archer who steps in between two shots (or a monster
           that charges) lands the second one sooner after the first than the
           shots were apart -- inside this lane, so the worker dropped an
           honest hit (claims-gain.test's stepping archer: arrows lost with
           `arrowlane: false`, none with it on).  So for an arrow or a bolt the
           lane lets ONE claim in early, and the lane's time runs on from the
           claim it let in: two at once, then one a lane as before, so the
           most a lane takes a minute is today's.  Only while the lane is as
           a plain claim left it (`cad.o`): once a drawn arrow has moved it
           (drawgather.js _dgLaneTake writes `cad.n` itself) the next plain
           claim meets today's floor, so the mixed rhythms of
           draw-gather.test §9 take what they took.  Measured on the claims'
           bench: a liar sending at the lane's own pace (211 ms) kills 148,
           146 and 144 in four minutes (three seeds) with it on or off; the
           bench's liar, 200 ms apart, lost some to the plain floor and now
           takes that pace's (`bowlabel` 3.76 -> 3.91, inside its spread).
           `cad.n` stays "the lane is free from" for the
           drawn arrow's lane (drawgather.js _dgLaneTake), which it shares.
           A sword's blow keeps the plain floor.  `arrowlane: false`: every
           claim on the plain floor, as before. */
        if ((_effSlot === 'ranged' || _effSlot === 'staff') && cad.o === cad.n && !this._arrowLaneOff()) {
          if (nowTs < cad.n) return;
          cad.n = Math.max(cad.n + 210, nowTs);   /* v2.3.5540: two at once, then one a lane */
        } else {
          if (nowTs - cad.n < 210) return; // v2.3.1343: 335 -> 210 (Tempo cap -50%)
          cad.n = nowTs;
        }
        cad.o = cad.n;   /* v2.3.5540: the lane as a plain claim left it */
      }
      // Bound the map (fighting packs cycles monsters; oldest-in first-out).
      if (attackerPs._monHitCad.size > 32) {
        for (const k of attackerPs._monHitCad.keys()) {
          if (attackerPs._monHitCad.size <= 24) break;
          attackerPs._monHitCad.delete(k);
        }
      }
    }
    /* v2.3.4520: THE FREE-SWING TRIAL (freeswing.js) -- an ordinary swing's
       share of a full one (null: sooner than its floor, dropped quietly), a
       full one x FULL_SWING_BONUS for a phone that asked; a paid special
       swing is counted as a swing and rolls as it always has.  `_fsLight`: a
       swing under FULL_SWING_SHARE carries none of the extras below. */
    /* v2.3.4615: THE PERFECT STRIKE (freeswing.js): the bonus is a perfect
       strike's now, not any full swing's -- its share x FULL_SWING_BONUS, and
       its mana; a bow's arrow on the trial is judged by its shot (`sw`) */
    let _fsK = null;
    let _pf = false;
    if (_fsOn) {
      if (isSpecial) this._fsStamp(attackerPs, Date.now());
      else {
        const _f = this._fsSwing(attackerPs, payload.sw, 'm:' + monsterId, Date.now());
        if (_f === null) return;
        _pf = this._pfSword(attackerPs, session);
        _fsK = _pf ? _f * (1 + FREE_SWING.FULL_SWING_BONUS) : _f;
      }
    } else if (_dg) {
      /* v2.3.4801: a drawn arrow's or a gathered bolt's share of a full one
         (null: a shot that lands nothing, or a monster it took already); a
         perfect draw x FULL_SWING_BONUS, and its mana once a shot */
      /* v2.3.4799: ...held to this monster's 210 ms lane by its worth (a
         full one a whole lane, a light one its share; drawgather.js
         _dgLaneTake): before, it skipped the lane, and a field-less arrow
         between two drawn ones had the lane to itself (the review's F1) */
      const _t = this._dgTake(attackerPs, session, _dg, 'm:' + monsterId, true,
        _dgCad ? (k) => this._dgLaneTake(_dgCad, 'n', 210, k, Date.now()) : null);
      if (!_t) return;
      _fsK = _t.k;
      _pf = _t.pf;
    } else if (_effSlot === 'ranged' && !isSpecial && this._freeSwingFor(session)
        && this._pfBowClaim(attackerPs, session, payload.sw, 'm:' + monsterId, Date.now())) {
      _pf = true;
      _fsK = 1 + FREE_SWING.FULL_SWING_BONUS;
    }
    const _fsLight = _fsK !== null && _fsK < FREE_SWING.FULL_SWING_SHARE;

    // Server computes the actual damage from server-tracked stats +
    // weapon + the client's intent (slot/special).  _maxDmgForAttacker
    // stays as a cheap sanity clamp on our OWN roll (weapon-aware, slice
    // 16 / T1-T2): special hits get the 2x cap headroom.
    /* v2.3.2849: the big bolt draws from STAFF_BOLT.BAND and is worth the orbs
       it spent in the lane, under that many special ceilings -- the most three
       separately-capped orbs could ever sum to -- x CAP_K for its wider band.
       v2.3.3260: ONE FORMULA -- worth STAFF_BOLT_K of its orbs, for everyone
       (oneformula.js): still the hardest special on average and as wide a
       spread, no longer a kill of a monster of your level outright.
       ═══ v2.3.2848: THE BOW SPECIAL IS THREE ARROWS, A THIRD EACH ═══
       Owner: "the bow special should be 3 white hot arrows that follow each
       other closely.  One shot for all 3 arrows.  I think the archetype for
       bow will be speed and DPS as opposed to staff which is area damage and
       high damage variance" -- and, asked how hard each arrow should hit,
       "a third each".  Each arrow of the volley (playerActions.js, behind
       caps.bowvolley) says `part: 3`; this worker's own special roll, under
       its own ceiling, is split by it: CAPPED FIRST, THEN SPLIT, so three
       thirds of an over-cap roll never sum past what the one arrow could land.
       v2.3.2849: WORTH / part of it (BOW_VOLLEY_WORTH), never more than a
       plain special.  `part` can only make a hit SMALLER, so it needs no bound
       beyond its shape; honoured on a ranged special only, 2..3.
       ═══ v2.3.3263: ALL OF IT IS _rollHit NOW ═══
       The same roll a hit on a player takes (pvpbalance.js _pvpRollFor): the
       edge by this monster's level, the bolt, the volley, the ceiling.  One
       hit, whoever takes it -- see _rollHit above. */
    /* v2.3.3513: the element is the WORKER'S now (weapongem.js): the gem in its
       own copy of the weapon the hit was made with -- the first, or on a
       special the second when there is one -- never the claim's `element`,
       which a modified phone could fill with any element it liked, gem or no
       gem.  `isSpecial` is the one this hit was paid as (hitproof.js).
       `weapongem: false` in liveflags puts the claim back.
       v2.3.3518: worked out HERE, before the roll, as the damage reads it
       now (UP, below); the status and the collision further down read the
       same value. */
    const _gemEl = typeof this._weaponHitElement === 'function' ? this._weaponHitElement(attackerPs, _effSlot, isSpecial) : null;
    const _hitElement = (typeof this._weaponGemOff === 'function' && !this._weaponGemOff())
      ? (_gemEl ? _gemEl.element : null)
      : element;
    /* v2.3.3518: SHOCK -- was the monster shocked BEFORE this hit?  Asked
       before this hit's own status goes on (a storm hit sets it up; the next
       hit sparks) and before a collision can consume it. */
    const _wasShocked = !!(m.statuses && m.statuses.shock);
    const rolled = this._rollHit(attackerPs, slot, isSpecial,
      { targetLevel: m.level, bigBolt: _bigBolt, orbs: _orbs, part: payload.part });  /* v2.3.2680: the edge */
    /* v2.3.1734: FRACTURE applies here, AFTER the attacker ceiling and
       before the overkill clamp.  The order is the point: the ceiling bounds
       what the ATTACKER's build may produce, and fracture is a property
       the server itself stamped on the TARGET — folding it inside the cap
       would make a stone build's own debuff eat its own damage.  Same
       posture as collision damage, which has bypassed the ceiling since
       v2.3.1114 and carries COLLISION_BURST_CAP instead.  ×1.00 on every
       monster that is not fractured, which is every monster today. */
    /* v2.3.2842 summed a big bolt's orbs here, one roll each.  v2.3.2849: it is
       ONE roll now (above), and summing three draws is exactly what had evened
       the staff's swing out -- see STAFF_BOLT. */
    // The armoured side is fixed at the warning, before any player steps around it.
    const _cappedDmg = rolled.dmg * fieldGuard(m, attackerPs);
    /* v2.3.3518: UP (elemental.js): a gem that beats the monster's element
       lands ELEM_UP.MULT harder -- beside fracture, after the ceiling, for
       the same reason: the worker's own fact about the target (its own gem
       against the monster's own element), nothing a claim can raise.
       The worker's gem ONLY, never
       _hitElement's fallback to the claim under `weapongem: false`: there a
       modified phone could claim the winning element on every hit. */
    const _up = this._elemUpMult(m, _gemEl ? _gemEl.element : null);
    /* v2.3.7431: one bonus per direct impact. UP replaces the normal
       bonus. A lodged arrow's chip or follow-up volley arrow (noKb) gets
       no extra neutral bonus. Keep the original roll for staff splash.
       Round before sharing a free swing so the +1 minimum cannot be earned
       again on each fraction. Never change the roll shared with PvP. */
    const _base = _cappedDmg * this._fractureDmgMult(m);
    const _direct = _gemEl && !this._weaponShardOff() && !this._gemWeightOff('elemup')
      && !(_effSlot !== 'melee' && payload.noKb === true);
    const _fullDmg = _direct
      ? Math.max(Math.round(_base) + 1, Math.round(_base * (_up > 1 ? _up : ELEM_UP.DIRECT)))
      : Math.max(1, Math.round(_base * _up));
    /* v2.3.4520: a free swing's share of the full hit, the fraction carried
       (freeswing.js); a full one with no bonus is this line as it was */
    const rawDmg = (_fsK !== null && _fsK !== 1)
      ? this._fsTake(_fsOn ? attackerPs._fs : _dg ? attackerPs._dg /* v2.3.4801 */ : attackerPs._pfb /* v2.3.4615: an arrow's own carry */, 'c', _fullDmg, _fsK)
      : _fullDmg;
    /* v2.3.3558: ...and never past a splitting boss's next mark: it splits
       there (_monsterHpFloor, above; 0 for every other monster) */
    const actualDmg = Math.min(rawDmg, Math.max(0, m.hp - this._monsterHpFloor(m)));
    // Subtract actualDmg (capped at remaining hp) so m.hp doesn't go
    // negative on overkill -- otherwise the broadcast hpPct goes < 0
    // and any subsequent code reading m.hp sees a nonsensical value.
    m.hp -= actualDmg;
    /* v2.3.4545: an accepted hit, once a shot, for the player's accuracy (accuracy.js): `sn` is the shot's number
       on the phone; a special, a stuck arrow's chip and an older phone carry none */
    this._accHit(session.id, _effSlot, isSpecial, payload.sn);
    sitHit(this, attackerPs, 'landed');   /* v2.3.6481: ...and landed on the sitting's card (sitting.js), after the accuracy's count (accuracy.test 4f) */

    /* v2.3.2481: where the bolt actually landed, read BEFORE the knockback
       below moves the monster — the splash must go off at the impact point,
       not at wherever the shove put the target. */
    const _impactX = m.x;
    const _impactY = m.y;

    // Track per-player damage contribution for the kill-time share.
    // dmgByPlayer is created lazily so existing monster snapshots
    // without it stay compatible.
    if (!m.dmgByPlayer) m.dmgByPlayer = Object.create(null); // v2.3.1202: player-id-keyed
    m.dmgByPlayer[session.id] = (m.dmgByPlayer[session.id] || 0) + actualDmg;

    /* v2.3.1701: DAMAGE-DEALT STAMP — the other half of "in combat".
       `lastDamageAt` only ever meant damage TAKEN, so the spoke-zone
       out-of-combat regen (_tickPlayerRegen) would have ticked for a player
       who is standing over a monster hitting it and simply has not been hit
       back yet — every slow archetype (snowman, brute, mummy) leaves exactly
       that window.  In-memory only, like the stamp it sits beside: NOT in
       _saveRpg's fixed field list (handoff rule 1). */
    attackerPs._lastDealtAt = Date.now();

    // v2.3.1659 (prog3): server-authoritative trained XP (§9-A) — the
    // skill that swung earns damage-proportional XP at hit time, from
    // the CREDITED amount (overkill clamped above, so grinding a
    // low-hp monster's corpse can't inflate the rate).  Slot mapping
    // uses the server-resolved _effSlot, never the raw wire string.
    // v2.3.1710: specials credit their own weapon too.  Level-ups persist + notify inside
    // _prog3AwardXp; ordinary xp ticks ride the kill-path _saveRpg.
    if (attackerPs.prog3) {
      /* v2.3.1710: a special trains the weapon that fired it (owner
         decision — see _maxWeaponDmg).  `isSpecial` no longer forces
         'staff'; the slot decides, exactly as it does for a normal hit. */
      const _xpCat = _effSlot === 'ranged' ? 'bow'
        : _effSlot === 'staff' ? 'staff' : 'sword';
      /* v2.3.3251: faded when the monster is 5+ levels below that skill
         (xpdecay.js: a third at 5 below, 15% less each level past it) */
      this._prog3AwardXp(session.id, attackerPs, _xpCat, actualDmg * this._combatXpDecay(attackerPs, _xpCat, m.level));
    }

    // v2.3.1114: SERVER-AUTHORITATIVE ELEMENTAL.  The wire already carried
    // `element` (destructured above) but the server ignored it -- burns,
    // roots and collision detonations only ever mutated the client's local
    // hp prediction, which the next authoritative tick overwrote.  Mirror
    // of the client order (monsterCombat.js:1478/1548): the hit's own
    // status applies first, then a collision consumes the OLDEST
    // different-element status already on the monster.
    /* v2.3.3513: ...and the element is the WORKER'S now (weapongem.js) --
       _hitElement, worked out above the roll since v2.3.3518 (UP reads it). */
    if (m.hp > 0 && _hitElement && Object.prototype.hasOwnProperty.call(ELEMENT_STATUS, _hitElement) && attackerPs
        && !_fsLight /* v2.3.4520: a light free swing carries no status, collision or mana */) {
      const _now = Date.now();
      /* v2.3.2199: the snapshot prices the whole DoT (burn/root ticks and
         the thorn recoil read st.power) — prog3 players snapshot their
         allocated `elem` stat, legacy players their old power, one seam. */
      /* v2.3.2512: elemental power is per weapon now, so the snapshot is
         priced off the CATEGORY the server itself resolved (_effSlot), never
         the client's raw slot claim. */
      const _elCat = this._prog3CatFor(_effSlot === 'ranged' ? 'bow' : _effSlot);
      applyElementStatus(m, _hitElement, session.id, this._elemPower(attackerPs, _elCat, m.level), _now,  /* v2.3.2680: the edge; v2.3.3513: the worker's gem; v2.3.6984: + its scale */
        this._attuneMult(attackerPs));
      // Volatile mirrors _computeAttackDamage's slot resolution.
      const _eff = (slot === 'melee' || slot === 'ranged' || slot === 'staff')
        ? slot : (attackerPs.activeSlot || 'melee');
      const _w = _eff === 'ranged' ? attackerPs.rangedWeapon
               : _eff === 'staff' ? attackerPs.staffWeapon
               : attackerPs.weapon;
      const col = resolveElementCollision(m, _hitElement, attackerPs, !!(_w && _w.isVolatile), _now, _elCat, this._statPartner(attackerPs, 'elem', _elCat), this._elemScale(attackerPs, _elCat, m.level)); /* v2.3.2512; v2.3.3513: the worker's gem; v2.3.6984: + the scale */
      if (col) {
        const colDmg = Math.min(col.dmg, Math.max(0, m.hp - this._monsterHpFloor(m)));   /* v2.3.3558 */
        m.hp -= colDmg;
        m.dmgByPlayer[session.id] += colDmg;
        this.eventBuffer.push({
          type: 'monster_hit',
          payload: {
            monsterId: m.id, zone, dmg: colDmg, isCrit: false,
            /* v2.3.2481: same overkill story as the ordinary hit above — an
               elemental collision that finishes a monster printed the sliver
               it was allowed to credit, not the detonation it rolled. */
            ...(col.dmg > colDmg ? { rawDmg: col.dmg } : null),
            ...(_gemEl ? { el: _gemEl.element } : null),
            attackerId: session.id, collision: col.id, slot: _effSlot,   /* v2.3.2232 */
            hpPct: Math.max(0, m.hp / m.maxHp),
          },
        });
        /* v2.3.1139: the resonance streak's mana -- moved verbatim into
           _collisionResonance at v2.3.3264, which a collision on a player
           calls too (pvpextras.js): the mana is the attacker's either way. */
        if (attackerPs) this._collisionResonance(session.id, attackerPs, col, _now);
      }
    }
    /* v2.3.6984: THE SMOULDER (ptsnumbers.js, elemental.js applySmoulder): a
       hit that left no burn -- no gem, or a gem whose status is not a burn --
       still burns from Elemental's points, with no element.  The same gates
       as the gem's status above (a living monster, not a light free swing). */
    if (m.hp > 0 && attackerPs && !_fsLight) {
      const _smCat = this._prog3CatFor(_effSlot === 'ranged' ? 'bow' : _effSlot);
      const _smP = this._smoulderPower(attackerPs, _hitElement, _smCat, m.level);
      if (_smP > 0) applySmoulder(m, session.id, _smP, Date.now(), this._attuneMult(attackerPs));
    }

    // Sticky-aggro override -- being hit pulls the monster onto its
    // attacker regardless of proximity, so a player sniping with a bow
    // from outside MONSTER_AGGRO_RANGE doesn't just see the mummy
    // shrug it off and keep wandering.  Re-stamped on every hit, so
    // an active fight keeps the target locked even between proximity
    // checks.  _tickMonsters checks _aggroOverrideUntil first when
    // choosing a target.
    m._aggroOverrideTarget = session.id;
    m._aggroOverrideUntil = Date.now() + 10000;

    // Knockback (client v2.3.222+).  Push the monster directly away
    // from the attacker by kbForce px.  Force ramps with hit type:
    // 60 on special (was 180, reduced 66% per user request), 45 on
    // crit, 30 otherwise.  Clamped to zone bounds so a corner-shove
    // doesn't fling the monster off the map.
    //
    // No AI freeze: the 200 ms _kbUntil lockout used to prevent the
    // monster from chasing back, but combined with monster speed
    // (~22 px/sec) and the player swing cooldown (600 ms), the shove
    // pushed monsters out of the 45 px attack range and they never
    // landed hits between swings -- dmgFromMonster stayed at 0 and
    // lifesteal silently broke.  Monster now resumes chase
    // immediately; visual bounce is briefer but the damage economy
    // works.
    /* v2.3.1435 (owner: "arrow special causes knockback with each chip
       damage — only the first hit should knock back"): the stuck-arrow
       chip ticks declare noKb:true and get no shove.  Player-benefit
       only shrinks (knockback pushes monsters away), so honoring the
       client flag is cheat-neutral. */
    /* v2.3.1639 (owner: "the snow men are way too passive and barely try
       to do me any damage") — THE OTHER HALF OF THE v2.3.222 FIX.
       The note above got the diagnosis exactly right and then only fixed
       one side of it: it removed the 200ms AI freeze but LEFT the 30px
       shove, so the treadmill it describes never actually stopped.
       Do the arithmetic with the real numbers.  A snowman moves
       spd 0.4 px/tick (ARCHETYPES.snowman spdMult 0.8 x the 0.5 base,
       server/src/index.js) at TICK_RATE 22ms, so between two player
       swings (SWING_COOLDOWN 600ms = 27.3 ticks) it walks back
       0.4 * 27.3 = 10.9 px.  The shove is 30.  Net -19 px per swing,
       monotonic, for the entire fight: every hit ejects the monster
       further out of its own attack ring than it can possibly recover,
       so a player who simply keeps swinging is never hit back.  That is
       the whole "passive" report, and it applies to every slow archetype
       (brute 0.35, mummy 0.4), not just snowmen — snowmen just show it
       worst because hpMult 1.3 makes theirs the longest fight in the
       band, so they absorb the most shoves per kill.
       FIX: keep the full shove (it is the hit-impact feedback, and
       shrinking it would flatten every weapon's feel), but record it as
       a DEBT the monster walks off at extra pace while chasing — see
       _tickMonsters.  The player still gets their moment of space; the
       monster is no longer permanently exiled by landing in its face. */
    /* v2.3.4011: a monster BRACED for a move of its tier (monstermoves.js
       _moveBraced: winding it up or mid-combo) is not shoved: the ring it
       drew is where the blow lands, and a sword's shoves had pushed every
       combo out of reach of the player chasing it (measured: the first cut's
       tier 2 took LESS damage than tier 1) */
    /* v2.3.5548 (swordswing.js): with `swordswing: true` a sword's claim
       never opts out of its shove -- only a bow's chips and a volley's later
       arrows send `noKb` (projectiles.js); no page's sword does */
    const _noKb = payload.noKb === true && !(_effSlot === 'melee' && !_tm && this._swordSwingOn());
    if (attackerPs && !_noKb && !_fsLight /* v2.3.4520: nor a shove */ && !(this._moveBraced && this._moveBraced(m))) {
      /* v2.3.2790: x the zone's depth at the monster's feet -- a mummy drawn
         at 0.42 on Wind Dunes' north edge is shoved 0.42 as far, so the hit
         reads as the same shove on screen (1 on every other zone).  The
         debt cap below takes the same factor so the repay (index.js, also
         depth-scaled) still undoes exactly one swing. */
      const _kbK = 1;   /* v2.3.4851: depth.js is gone with the old map's dunes -- every live zone was flat (1) */
      const kbForce = (isSpecial ? HIT_KNOCKBACK.special : (rolled.isCrit ? HIT_KNOCKBACK.crit : HIT_KNOCKBACK.normal)) * _kbK;   /* v2.3.3264: the numbers, named (above); v2.3.3334: an unpaid special shoves as an ordinary hit */
      const kbAng = Math.atan2(m.y - attackerPs.y, m.x - attackerPs.x);
      m.x += Math.cos(kbAng) * kbForce;
      m.y += Math.sin(kbAng) * kbForce;
      /* Capped so a special (60) or a crit chain can't bank a debt the
         monster then sprints off — one swing's worth of catch-up is the
         most it can ever be owed. */
      m._kbDebt = Math.min((m._kbDebt || 0) + kbForce, 60 * _kbK);
      /* v2.3.3573: inside its zone's box -- a dungeon's arena too (dungeon.js
         _monsterBox: a shove put a slime in the Goo Grotto's wall, out of a
         sword's reach, and its wave never ended) */
      this._keepMonsterIn(zone, m);
    }

    this._markMonsterDirty(zone, m.id);

    // Push damage event for all clients to see
    /* v2.3.4520: a light free swing that took nothing this time (its share
       carried) sends no "-0" */
    if (_fsK === null || rawDmg > 0) this.eventBuffer.push({
      type: 'monster_hit',
      payload: {
        monsterId: m.id,
        zone,
        dmg: actualDmg,
        /* v2.3.4520: a free swing's share (freeswing.js), when it is not a
           plain full one: the phone sizes the number by it.  Display only */
        ...(_fsK !== null && _fsK !== 1 ? { pw: Math.round(_fsK * 100) / 100 } : null),
        ...(_pf ? { pf: 1 } : null),   /* v2.3.4615: a perfect strike (the phone's accent).  Display only */
        ...(_dg && _dg.kind === 'staff' ? { gs: _dg.st } : null),   /* v2.3.4801: a gathered bolt's stage (drawgather.js), for its blast.  Display only */
        /* ═══ v2.3.2481: THE KILLING BLOW SHOWS WHAT IT ACTUALLY HIT FOR ═══
           Owner ask: the last hit on a monster always printed a small
           number — 3 on a 40-damage swing — because `dmg` is the CREDITED
           amount, clamped to the monster's remaining HP a few lines above.
           The full roll existed only as the `rawDmg` local and never left
           the worker, so the client had nothing better to print.

           Sent ONLY when it differs (i.e. on an overkill hit), so ordinary
           hits cost no extra bytes and an old client — which reads `dmg`
           and ignores unknown fields — is unchanged either way.  Display
           only: contribution (dmgByPlayer), trained XP and the HP bar all
           keep using actualDmg above, because crediting the raw number
           would let a player inflate XP by grinding a corpse. */
        ...(rawDmg > actualDmg ? { rawDmg } : null),
        isCrit: rolled.isCrit,
        attackerId: session.id,
        /* ═══ v2.3.2232: WHICH WEAPON DEALT IT ═══
           Owner: "Monsters are showing melee damage from bow and melee and
           magic damage from magic."  The damage POPUP carries a weapon mark
           beside the number, and since v2.3.2220 this event is what paints
           that popup for every own hit in a server zone -- but it did not
           say which weapon, so the client had nothing to go on and printed
           the sword on every hit, bow and staff included.

           Display-only: nothing server-side reads it back, and it is the
           slot this room already RESOLVED (_effSlot, not the client's raw
           claim), so a forged slot cannot change what a peer sees.

           It also fixes the peer half, which the client could not fix on
           its own at any price: another player's weapon is not knowable
           locally, so peer numbers carried no mark at all. */
        slot: _effSlot,
        /* v2.3.7176: optional peer impact art, from the worker's weapon
           only. Never forward a client's claim, even with weapongem off. */
        ...(_gemEl ? { el: _gemEl.element } : null),
        /* v2.3.3518: the gem beat the monster's element (UP, above): the phone
           prints its "UP" from this, not from its own guess.  Display only. */
        ...(_up > 1 ? { up: 1 } : null),
        hpPct: Math.max(0, m.hp / m.maxHp),
      }
    });

    /* v2.3.3518: SHOCK -- a hit on a monster that was shocked before it sparks
       to the nearest other monster within reach, for a quarter of the hit as
       rolled (rawDmg, the number the hit was), from where it landed (the
       impact point, as the splash below); after the hit's own event, so the
       numbers arrive in the order they happened, and before the kill check
       (the splash's rule). */
    if (_wasShocked && !_fsLight /* v2.3.4520: nor a spark (its floor of 1 would farm) */) this._shockSpark(zone, m, _impactX, _impactY, session.id, attackerPs, rawDmg, _effSlot);

    /* v2.3.2481: THE SPLASH.  Basic staff bolts only — a special is already
       a three-bolt cone with its own cadence lane, and the owner's ask was
       explicitly about the basic bolt.  Runs after the primary's own
       monster_hit so the numbers arrive in the order they happened, and
       before the kill check so a splash that finishes a neighbour resolves
       inside the same event. */
    if (_effSlot === 'staff' && !isSpecial && _dg) {
      /* v2.3.4801: a gathered bolt's splash by its stage, its share of the
         basic one's, and its ring of force on the monsters it took
         (drawgather.js _dgBlast; a spark: none) */
      this._dgBlast(zone, m, _impactX, _impactY, session.id, attackerPs, _cappedDmg, _dg, _fsK);
    } else if (_effSlot === 'staff' && !isSpecial) {
      this._staffSplash(zone, m, _impactX, _impactY, session.id, attackerPs,
        _cappedDmg);   /* v2.3.3263: the capped roll, as before (_rollHit caps it) */
    } else if (_bigBolt) {
      /* v2.3.2849: THE BIG BOLT EXPLODES -- the same scan, off the same impact
         point, with the bolt's own radius and share (STAFF_BOLT.BLAST): a
         third of the bolt's capped roll on every other monster in reach, so
         the blast swings with the bolt.  The special's own cadence lane has
         already admitted the bolt, and a neighbour caught in the blast spends
         none of its own -- the basic splash's rule. */
      this._staffSplash(zone, m, _impactX, _impactY, session.id, attackerPs,
        _cappedDmg, STAFF_BOLT.BLAST);
    }

    // Kill check -- resolution moved VERBATIM to _resolveMonsterKill
    // (v2.3.1114) so the elemental DoT/collision path can share the same
    // contribution/loot/XP/lifesteal pipeline.
    if (m.hp <= 0) this._resolveMonsterKill(zone, m, session.id, attackerPs, slot);
  },

  /* ═══ v2.3.2481: staff-bolt splash (see STAFF_SPLASH at the top) ═══
   *
   * `primaryDmg` is the PRIMARY hit's roll AFTER _maxDmgForAttacker and
   * BEFORE the overkill clamp — half of a number that is already under the
   * attacker ceiling is still under it, so the splash needs no ceiling of
   * its own and can never out-damage the bolt that caused it.  The target's
   * own fracture multiplier applies per target, the same posture the primary
   * hit takes (fracture is a property the server stamped on the TARGET, so
   * it sits outside the attacker's cap).
   *
   * Damage goes through _applyMonsterDot — the shared pipeline (overkill
   * clamp, contribution credit, dirty mark, monster_hit, kill resolution) —
   * because a second copy of kill credit is exactly how credit silently
   * diverges (its own v2.3.1569 header says so).  No new event type: the
   * client paints the splash off the ordinary monster_hit events, which
   * means an old client shows the numbers and simply skips the new flash.
   *
   * Deliberately NOT here: element status.  The bolt's element is applied to
   * the monster the bolt hit; spraying burns onto three neighbours would
   * multiply the DoT, not the hit, and that is a much larger balance change
   * than the owner asked for. */
  /* v2.3.2849: `spec` -- the big bolt's blast is this same scan with its own
     radius, share and target bound (STAFF_BOLT.BLAST); omitted, the basic
     bolt's STAFF_SPLASH, exactly as before. */
  /* ═══ v2.3.3264: v2.3.1139's resonance-streak mana, for any collision ═══
     Moved verbatim out of _handleMonsterDamage so a collision on a player
     (pvpextras.js _pvpCollision) pays its attacker the same way.  Constants
     verbatim: 10s streak window, +10%/step capped +50%, restore 4% maxMana,
     throttled to once per 3s.  The client has always computed this locally
     (gameSystems.js §3.5/§5.7) but mana is server-authoritative, so the echo
     stomped it every flush -- this is the real one. */
  _collisionResonance(attackerId, attackerPs, col, _now) {
    if (!attackerPs || !col) return;
    if (col.resonating) {
      const streak = attackerPs._resonanceStreak || { count: 0, lastTs: 0 };
      streak.count = (_now - streak.lastTs <= 10000) ? Math.min(streak.count + 1, 5) : 1;
      streak.lastTs = _now;
      attackerPs._resonanceStreak = streak;
      if (!attackerPs._lastCollisionMana || _now - attackerPs._lastCollisionMana >= 3000) {
        attackerPs._lastCollisionMana = _now;
        const streakMult = 1 + Math.min(streak.count * 0.10, 0.50);
        // v2.3.1155: restoration mult deleted with the stat (×1.0
        // for every live player; client mirror deleted in lockstep).
        const restore = Math.round(0.04 * (attackerPs.maxMana || 100) * streakMult);
        if (restore > 0) {
          attackerPs.mana = Math.min(attackerPs.maxMana || 100, (attackerPs.mana || 0) + restore);
          // v2.3.1619b: mana only -> coalesced (see _saveRpgPools).
          this._saveRpgPools(attackerId, attackerPs);
          this._queuePlayerStateFlush(attackerId);
        }
      }
    } else if (attackerPs._resonanceStreak) {
      attackerPs._resonanceStreak.count = 0; // non-resonating collision breaks the streak
    }
  },

  /* v2.3.3264: `opts.exclude` -- a bolt that hit a PLAYER splashes from them
     (pvpextras.js _pvpSplashFromPlayer): `primary` is null then, every monster
     round the impact is a neighbour, and the struck player is the one the
     players' half leaves out.  After the monsters, the players the caster is
     already fighting get theirs, from what is left of MAX_TARGETS
     (_pvpSplashPlayers) -- one scan, one cap, whoever is in it. */
  _staffSplash(zone, primary, ox, oy, attackerId, attackerPs, primaryDmg, spec, opts) {
    const sp = spec || STAFF_SPLASH;
    if (typeof ox !== 'number' || typeof oy !== 'number') return 0;
    const monsters = this.monsters[zone] || [];
    /* v2.3.3264: the players' half, after the monsters' (see above) */
    const _players = (n) => (this._pvpSplashPlayers
      ? this._pvpSplashPlayers(attackerId, attackerPs, ox, oy, primaryDmg, sp, n,
        opts && opts.exclude, sp === STAFF_BOLT.BLAST ? 'blast' : 'splash') : 0);
    if (monsters.length < (primary ? 2 : 1)) { _players(0); return 0; }
    const r = sp.RADIUS_PX * this._staffSplashMult(attackerPs);
    const r2 = r * r;
    const base = Math.max(1, Math.round(primaryDmg * sp.FRAC));
    let hitCount = 0;
    let dealt = 0;
    let xpDealt = 0;   /* v2.3.3251: the same, each monster's faded by its level (xpdecay.js) */
    for (const m of monsters) {
      if (hitCount >= sp.MAX_TARGETS) break;
      if (!m || (primary && (m === primary || m.id === primary.id))) continue;
      if (!m.alive || m.hp <= 0) continue;
      if (typeof m.x !== 'number' || typeof m.y !== 'number') continue;
      const dx = m.x - ox;
      const dy = m.y - oy;
      if (dx * dx + dy * dy > r2) continue;
      hitCount++;
      /* Sticky aggro, copied from the primary hit above (and from the arrow
         blast, which needed the same line for the same reason):
         _applyMonsterDot is written for status ticks and does not stamp it,
         and splashing a pack without pulling any of it would be farming
         without consequence. */
      m._aggroOverrideTarget = attackerId;
      m._aggroOverrideUntil = Date.now() + 10000;
      const dmg = Math.max(1, Math.round(base * this._fractureDmgMult(m)));
      const got = this._applyMonsterDot(zone, m, dmg, attackerId, null,
        { splash: true, slot: 'staff' });
      dealt += got;
      xpDealt += got * this._combatXpDecay(attackerPs, 'staff', m.level);
    }
    /* Trained XP on the same rule every other damage source follows (§9-A):
       the weapon that dealt it earns it, priced off the CREDITED total, so
       overkill on a splashed neighbour cannot inflate the rate.
       v2.3.3251: each neighbour's share faded by its own level (xpDealt). */
    if (dealt > 0 && attackerPs && attackerPs.prog3) {
      this._prog3AwardXp(attackerId, attackerPs, 'staff', xpDealt);
    }
    _players(hitCount);
    return dealt;
  },

  /* v2.3.2481: Detonation's splash-radius multiplier — the server mirror of
     the client's staffAoeMult (gameSystems.js): +1%/pt of the staff `aoe`
     channel, capped at 100 pts.  Read off the SERVER's own weaponSpecs copy,
     which grids.js clamps to [0,99], so a forged client cannot widen it.
     Fresh prog3 characters have no weaponSpecs and get ×1.0. */
  _staffSplashMult(ps) {
    const pts = (ps && ps.weaponSpecs && ps.weaponSpecs.staff
      && ps.weaponSpecs.staff.detonation) || 0;
    return 1 + Math.min(100, Math.max(0, pts)) * 0.01;
  },

  // v2.3.1114: kill resolution -- moved verbatim from _handleMonsterDamage
  // (session.id -> killerId, attackerPs -> killerPs; behavior-frozen).
  // Shared by weapon kills and elemental DoT/collision kills.  DoT kills
  // pass slot 'dot' so melee lifesteal correctly denies ('not-melee').
  _resolveMonsterKill(zone, m, killerId, killerPs, slot) {
      /* ═══ v2.3.2224: SOME MONSTERS ANSWER DEATH WITH AN EXPLOSION ═══
         The blue slime swells and goes off instead of dropping. Intercepted
         HERE because this is the one place every way of killing a monster
         funnels through -- melee, a damage-over-time tick, an Element Burst,
         a stamina ability -- so it cannot end up as "it only explodes when
         you kill it with a sword".

         The kill is DEFERRED, not cancelled: _resolveSlimeBurst calls back
         into this function with the same killer once the blast lands, so
         credit, loot and XP are unchanged. `_burstDone` is what keeps that
         second call from deferring forever. */
      /* v2.3.3120: a trap's mark is judged at the KILLING BLOW (trapping.js),
         stamped before a slime's swell can defer the kill 1.6 s past it --
         and not again on the deferred call, which replays this blow. */
      if (!m._burstDone) m._trapJudgeAt = Date.now();
      if (!m._burstDone && this._startSlimeBurst(zone, m, killerId, slot, Date.now())) return;
      m.alive = false;
      /* ═══ v2.3.2026: THE GOLDEN TICKET ROLLS HERE ═══
       * On the SERVER, on a real kill, because the server is authoritative for
       * all loot and a client-decided prize is not a prize.
       * v2.3.2028: LIVE by default -- _capeEventOpen() is now
       * !disable_event_capes rather than an opt-in flag, so the drop runs the
       * moment this deploys.  The cap of three ends the event on its own; the
       * kill switch exists only to stop it early.
       * The claim itself is synchronous by design (eventcapes.js): "first
       * three" read across an await is how four people win. */
      if (killerId && killerPs && this._capeEventOpen && this._capeEventOpen()) {
        try {
          const tk = this._claimCapeTicket('crimson', killerId, killerPs);
          if (tk) {
            this._saveRpg(killerId, killerPs);
            const kws = this._wsBySessionId(killerId);
            if (kws) this._sendPlayerState(kws, killerId);
          }
        } catch (e) { /* a cosmetic must never break a kill */ }
      }
      // v2.3.1127: dungeon-instance monsters never respawn -- a cleared
      // wave must STAY cleared or _tickDungeons can't advance (the
      // respawn check requires respawnAt > 0, so 0 means "stay dead").
      /* v2.3.1983: the respawn clock is population-scaled
         (_monsterRespawnMs, spawnscale.js) — RESPAWN_TIME verbatim solo and
         in every unscalable zone, down to a 6s floor in a crowded one.  Of
         the two supply dials this is the one the owner tunes by feel
         (v2.3.1592 / v2.3.1739), so it is the one a crowd needs moved. */
      m.respawnAt = m.noRespawn ? 0 : Date.now() + this._monsterRespawnMs(zone);

      // GDD §7 — contribution-weighted XP/gold distribution.
      // DPS share = dmgByPlayer[id] / m.maxHp.  We also require the
      // recipient to be alive, connected, and still in the kill zone
      // (anyone who tagged the monster then walked away or died forfeits).
      const contributions = m.dmgByPlayer || {};
      const totalShareDenom = Object.values(contributions).reduce((a, b) => a + b, 0) || 1;
      const xpRecipients = [];
      const goldRecipients = [];
      const shares = {}; // proto-ok: player-keyed transient; join ids gate-hardened v2.3.1202
      for (const [pid, contributed] of Object.entries(contributions)) {
        const ps = this.playerState[pid];
        if (!ps || ps.dead || ps.disconnected || ps.z !== zone) continue;
        const share = contributed / totalShareDenom;
        shares[pid] = share;
        xpRecipients.push(pid);
        // GDD §7: gold cutoff at 0.05 contribution; below → no gold
        if (share >= 0.05) goldRecipients.push(pid);
      }
      // Fallback: if every contributor dropped out (dead/left zone),
      // fall back to last-hit credit so the loot doesn't vanish.
      if (xpRecipients.length === 0) {
        xpRecipients.push(killerId);
        goldRecipients.push(killerId);
        shares[killerId] = 1.0;
      }

      this.eventBuffer.push({
        type: 'monster_kill',
        payload: {
          monsterId: m.id,
          zone,
          killerId: killerId,
          xp: m.xp,
          gold: m.gold,
          level: m.level,
          arch: m.arch,
          element: m.element,
          x: m.x,
          y: m.y,
          // GDD §7 contribution-weighted recipients.  Each gets
          // xp_per_player = m.xp * shares[id], gold_per_player =
          // m.gold * shares[id] if their share >= 0.05.
          recipients: xpRecipients,
          goldRecipients,
          shares,
        }
      });

      // Server-authoritative loot drop.  The pile lives on the worker;
      // clients render it from the broadcast and request pickup via
      // loot_pickup.  Cheaters can't credit themselves coins/inventory
      // without a server-emitted loot_credit acknowledging a valid
      // pickup request (range + recipient + single-claim gates in
      // _handleLootPickup).  The client still applies the credit to
      // local rpg state -- moving that store to the worker is a
      // follow-up slice.
      /* ═══ v2.3.3209: ONE ROLL A KILL (killroll.js) ═══
         The owner: "Shouldn't these numbers not overlap each other? ... That
         way a player hunting for something can also be looking for a roll
         number within that range".  One number, 1 to 10,000, and every drop
         that is not on every kill owns its own run of them -- so the pile's
         drops below and the killing blow's two in the XP loop all read THIS
         roll, a kill dropping one of them at most, each at the chance it had.
         Told to every recipient on its combat_credit (`roll`, `rh`).  Null
         with `killroll: false`: each drop rolls on its own, as before. */
      const kr = this._killRollFor ? this._killRollFor(zone, m, killerId) : null;
      const pile = this._spawnLootForKill(zone, m, killerId, goldRecipients, shares, kr || undefined);
      if (pile) {
        this.eventBuffer.push({
          type: 'loot_drop',
          payload: { pile: this._serializePile(pile) },
        });
      }

      /* ═══ v2.3.3305: THE KILL'S HEALS COME FIRST, SO ONE SAVE CARRIES THEM ═══
         Lifeblood and melee lifesteal used to run AFTER the recipients loop
         below, so a melee kill that healed the killer saved their whole
         character twice -- the loop's save, then this one "to persist the
         post-heal hp" (the loop had already written the pre-heal one).
         Found by the architecture review (2026-10-17): in the cost audit
         every one of a fighter's melee kills healed, ~270 of their 1,030
         rows an hour.  The heals touch nothing the loop reads, and the loop
         touches nothing they read (a level-up there fills the bar either
         way), so they run first now and the loop's one save carries them;
         a killer the loop does not save (no XP of their own) is saved after
         it, as before.  Same HP, same events in the same order. */
      // v2.3.1154: LIFEBLOOD (HP grid) -- on-kill heal, 0.5%/pt of maxHp
      // (cap 25% at 50 pts), killing-blow attribution like lifesteal
      // below.  Applied BEFORE lifesteal so both heals ride the same
      // _saveRpg/player_state flush; deliberately NOT multiplied by
      // Recovery (a %-maxHp heal scaling with another %-heal channel
      // would double-dip the same grid's budget).  Skips dead killers.
      if (killerPs && killerPs.hp > 0) {
        // v2.3.1345: flat accelerating on-kill heal (+15,150 at cap).
        const _lbFlat = this._lifebloodFlat(killerPs);
        if (_lbFlat > 0) {
          const _lbMax = killerPs.maxHp || 100;
          this._hpSet(killerPs, Math.min(_lbMax, killerPs.hp + _lbFlat), 'kill_lifeblood');
        }
      }
      // Melee lifesteal -- refund 90% of net damage the killer took
      // from this monster, if the kill was struck with melee.  Heals
      // the killer (last-hit attribution); party members who tagged
      // but didn't land the kill get nothing.  Mirrors the client's
      // existing applyMeleeLifesteal (slated for removal once this
      // server path is the source of truth).
      // Pass the wire-sent slot through so a desktop slot-select user
      // whose server-side activeSlot didn't get the set_active_slot
      // update still gets the heal on a real melee swing.
      // (v2.3.1154: the 90% refund is deliberately NOT Recovery-boosted
      // -- see _recoveryMult's comment; >100% refunds mint sustain.)
      /* v2.3.3600: A SLIME'S BLAST ON ITS KILLER FORFEITS THE HEAL -- the owner:
         "If the slime death damage happens forfeit your heal on melee. I keep
         healing simultaneously as the damage and it just shows a heal
         message".  The blast lands just before this kill runs (telegraph.js
         _resolveSlimeBurst marks `_burstHitKiller`), so the refund came in
         the same moment and hid it.  What the slime dealt is forgotten. */
      let refund = 0, reason;
      if (m._burstHitKiller && killerPs) {
        if (killerPs.dmgFromMonster) delete killerPs.dmgFromMonster[m.id];
        reason = 'burst';
      } else {
        ({ refund, reason } = this._applyMeleeLifesteal(killerPs, m.id, slot));
      }
      /* v2.3.4403: this life is over, so is what it dealt.  The ledger is
         keyed by monster id, and a Wheel monster keeps its id for ever: a
         bow kill, or a friend's, left the entry for a sword kill of its NEXT
         life to pay back (the sweep's V7; lifesteal-server.md: a monster
         that never hit you heals nothing).  Every holder's entry goes. */
      for (const pid in this.playerState) {
        const lp = this.playerState[pid];
        if (lp && lp.dmgFromMonster && lp.dmgFromMonster[m.id]) delete lp.dmgFromMonster[m.id];
      }
      // Server-authoritative combat XP.  For every contribution-weighted
      // recipient (xpRecipients above), apply their share of m.xp to
      // playerState[id].xp + run the level-up loop.  Emit a private
      // combat_credit event so the picker's "+N XP" popup + level-up
      // SFX fire on receive; player_state then carries the new
      // authoritative totals so the client overwrites R.xp / R.level /
      // R.unspentT2.
      let killerSaved = false;
      for (const rid of xpRecipients) {
        const recipPs = this.playerState[rid];
        if (!recipPs) continue;
        // v2.3.1120: server-authoritative quest kill counters.  Every XP
        // recipient with an active kill-objective quest gets credit (the
        // client used to count EVERY active quest on ANY kill -- kills
        // were advancing trader_2, a gathering quest).  Quest-id keyed,
        // exactly the shape the client predicates read; the flush below
        // echoes it, so the progress UI updates on the same tick.
        /* v2.3.1665: pass the zone -- it was always in scope here and the
           credit loop simply never received it, which is why no kill quest
           could say WHERE.  The tutorial arc's zone-scoped objectives are
           the first consumer. */
        /* v2.3.2978: a Wheel monster counts for its home zone (wheelzone.js) */
        this._creditQuestObjective(rid, 'kill', m.arch, this._rewardZone(zone, m));
        /* v2.3.3140: and the daily quests count it, for every XP recipient
           as the story quests do -- a party's kill is everyone's
           (dailyrewards.js; `m.home` is the land a land quest asks for) */
        this._drSignal(rid, 'kill', m, 1);
        const share = shares[rid] || 0;
        // v2.3.1150: xp_mult live-ops flag -- the "2x weekend" lever.
        // Clamped [1,4] at read; monster_kill's payload.xp stays base
        // (client prediction is corrected by the player_state echo,
        // rule 20) while combat_credit carries the multiplied truth.
        const xpForRecipient = Math.round((m.xp || 0) * share * this._flagNum('xp_mult', 1, LIVEOPS.XP_MULT_MIN, LIVEOPS.XP_MULT_MAX));
        if (xpForRecipient <= 0) continue;
        const { leveled, levelsGained, newLevel } = this._addCombatXp(recipPs, xpForRecipient);
        /* v2.3.3121: a tenth of it to the pet out with them, up to their
           Trapping level (petbook.js _petbookAddXp: in memory, written at
           most once a minute or on a level-up).  Told to the phone on this
           kill's combat_credit below.  Inside a try: a pet must never break
           a kill. */
        let petGain = null;
        try { petGain = this._petbookAddXp(rid, recipPs, xpForRecipient, Date.now()); } catch (e) { petGain = null; }
        /* v2.3.3209: and the monster codex learns from it (codex.js): this kind's
           kills for this player, told on this kill's combat_credit below as
           `cx` -- counted here, past the XP gate, so every kill it counts is a
           kill the phone is told about.  Inside a try: a page of a book must
           never break a kill. */
        let codexBit = null;
        try { codexBit = this._codexOnKill(rid, m, Date.now()); } catch (e) { codexBit = null; }
        // Level-up restores all three pools to max (mirrors the client's
        // existing level-up restore at BroTown.jsx:8973 / 8504 / 9851).
        // Also recompute maxes since level bumps the maxHp formula
        // (each level adds 12 base HP).
        if (leveled) {
          this._recomputeMaxes(recipPs);
          if (typeof recipPs.maxHp === 'number') this._hpSet(recipPs, recipPs.maxHp, 'kill_level_up');
          if (typeof recipPs.maxStamina === 'number') recipPs.stamina = recipPs.maxStamina;
          if (typeof recipPs.maxMana === 'number') recipPs.mana = recipPs.maxMana;
        }
        // v2.3.1192 (amulet forge): gold-nugget drop roll, server-rolled
        // now that nuggets are the server-owned forge ingredient
        // (amulet.js).  Killer-only, mirroring the client's legacy roll
        // site (monsterCombat.js "GOLD NUGGET DROP", now gated off under
        // caps.amuletForge).  Rides this recipient's _saveRpg +
        // player_state flush below.
        /* v2.3.1664: SERVER-VERIFIED kill count.  This function is the one
           place a monster actually dies — it pays the XP and spawns the
           loot — so counting here is as authoritative as the kill itself.
           Distinct from the client-reported `_compStats.monstersKilled`
           that feeds the leaderboard's vanity columns: only this number is
           eligible to be attested on-chain (chainscore.js), because putting
           a client-reported figure on a permanent public ledger would make
           it LOOK verified while being no better than the client's word. */
        if (rid === killerId) recipPs.svKills = (recipPs.svKills || 0) + 1;
        if (rid === killerId && this._amuletNuggetOnKill(recipPs, kr ? kr.hit === 'nugget' : undefined) && kr) kr.minted = true;   /* v2.3.3209: the kill's roll */
        // v2.3.1198 (gem income): raw-gem drop roll, server-rolled now
        // that gems feed the server-settled Gem Cutter + amulet gem op
        // (amulet.js).  Killer-only, zone-element only, mirroring the
        // client's legacy roll site (monsterCombat.js "GEM DROP FROM
        // MONSTER KILL", now gated off under caps.gems).  Rides the
        // same _saveRpg + player_state flush as the nugget roll above.
        if (rid === killerId && this._gemRawOnKill(recipPs, this._rewardZone(zone, m), kr ? kr.hit === 'rawgem' : undefined) && kr) kr.minted = true;   /* v2.3.2978: its home's element; v2.3.3209: the kill's roll */
        /* v2.3.3527: and the achievements this kill settles (achievements.js:
           First Blood and Natural One for the killing blow, the codex's nine for
           everyone it counted) -- their points ride this save; nothing new is
           written on an ordinary kill.  Inside a try, as the codex. */
        try { this._achvOnKill(rid, recipPs, m, kr, rid === killerId); } catch (e) { /* never break a kill */ }
        this._saveRpg(rid, recipPs);
        if (rid === killerId) killerSaved = true;   /* v2.3.3305: the heals above ride this save */
        const recipWs = this._wsBySessionId(rid);
        if (recipWs) {
          try {
            this._send(recipWs, {
              type: 'combat_credit',
              payload: {
                monsterId: m.id,
                zone,
                xpAmt: xpForRecipient,
                leveled,
                levelsGained,
                newLevel,
                ...(petGain ? { pet: petGain } : {}),   /* v2.3.3121: {id, lv, xp, gain, leveled, cap} */
                ...(codexBit ? { cx: codexBit } : {}),   /* v2.3.3209: {k, n, n2} -- the monster codex (codex.js) */
                /* v2.3.3209: the kill's one roll, and the drop it landed on when
                   that drop is this player's to have (killroll.js) */
                ...(kr ? { roll: kr.roll } : {}),
                ...(kr && this._killRollTheirs(kr, rid, killerId, goldRecipients) ? { rh: kr.hit } : {}),
              },
            });
          } catch (e) {}
        }
        this._queuePlayerStateFlush(rid);
      }

      // Emit lifesteal_credit even when refund is 0 so the client can
      // log the reason and the user can tell whether the gate failed
      // (vs. the heal landing silently because they were already at
      // max hp).
      const killerWs = this._wsBySessionId(killerId);
      if (killerWs) {
        try {
          this._send(killerWs, {
            type: 'lifesteal_credit',
            payload: {
              playerId: killerId,
              monsterId: m.id,
              refund,
              reason,
              // Echo the resolved slot + activeSlot so a stale-state
              // debug session has the full picture.
              slot: slot || null,
              activeSlot: (killerPs && killerPs.activeSlot) || null,
            },
          });
        } catch (e) {}
        if (refund > 0) {
          // Persist the post-heal hp.  v2.3.3305: the heal ran before the
          // recipients loop, so the loop's save already holds it; only a
          // killer the loop did not save needs one here.
          if (!killerSaved) this._saveRpg(killerId, killerPs);
          // Push player_state synchronously so the bumped hp lands the
          // same tick instead of waiting for _flushPendingPlayerStates.
          this._sendPlayerState(killerWs, killerId);
          // v2.3.7183: already emitted synchronously above — drop the
          // duplicate end-of-tick flush queued by the recipients loop.
          this.pendingPlayerStateFlush.delete(killerId);
          if (this._pendingFullFlush) this._pendingFullFlush.delete(killerId);
        }
      }

      /* ═══ v2.3.3120: THE TRAPS SPRING (trapping.js) ═══
         After every payout above, which a capture never touches, and before
         the contributions are cleared: each player who armed this monster and
         did at least 5% of its damage (the gold rule's shares) rolls for
         themselves.  Inside a try: a trap must never break a kill. */
      try { this._trapRollOnKill(zone, m, shares); } catch (e) { /* see above */ }

      // Clear contribution tracking for the next life of this monster.
      m.dmgByPlayer = Object.create(null); // v2.3.1202: player-id-keyed
  },

  // §16.12 — Attacker-favored rollback PvP resolution
  //
  // v2.3.1302 PvP tuning (owner decision 2026-07-15, "Both"):
  //   - DMG_SCALE 0.5: PvE dmgBase numbers are balanced against monster
  //     HP pools (thousands); player pools are ~100-300, so a raw
  //     special+crit one-shot both duelists (owner's two-player report).
  //   - DEF mitigation 100/(100+def), PvP ONLY: Phase 1 retired def from
  //     the monster→player path (armor folds into maxHp) but ps.def is
  //     still tracked + clamped in grids.js (defCap = lvl*20+100), so
  //     PvP can consume it without touching PvE math.
  //   - Per-kind range: ranged/staff PvP hits are reported by the CLIENT
  //     at projectile impact (src/game/projectiles.js), which can be up
  //     to the 900px arrow travel limit away — the old flat 250 cap
  //     silently rejected every legitimate bow/magic duel hit (the
  //     "only melee hurts" bug).  kind absent = melee (legacy payload,
  //     byte-identical behavior).
  PVP_TUNING: {
    DMG_SCALE: 0.5,
    RANGE_CAP: { melee: 250, ranged: 950, staff: 950 },
    /* v2.3.1306 hardening (repo-review of v2.3.1302, findings I/II):
       DEF_CAP bounds the def value the mitigation formula will consume.
       ps.def is client-computed (equipment-derived, session-only): the
       grids.js stats_update clamp (lvl*20+100) was deliberately sized
       4x above legit max back when def was INERT (Phase 1 retired it
       from PvE damage), and the join path ingested it with no upper
       bound at all — v2.3.1302 unknowingly turned that into a wagered-
       duel advantage (spoofed def -> near-immunity -> pot by attrition).
       150 caps mitigation at 60%: legit low-level def (~50-75) keeps
       its intended bite, spoofed values gain nothing past the cap.
       CADENCE: _resolvePvPAttack had no hit-rate floor (the monster
       path has had lanes since v2.3.1134) — one socket loop could land
       capped hits every tick.  Same lane shape as monsters: normal
       hits >= 300ms apart per attacker->target pair; specials get a
       burst lane (the staff heavy is 3 bolts per cast) of 3 per 1200ms. */
    DEF_CAP: 150,
    CADENCE_MS: 300,
    SPECIAL_LANE_MAX: 3,
    SPECIAL_LANE_MS: 1200,
  },
  _resolvePvPAttack(attackerSession, payload) {
    const attackerId = attackerSession.id;
    const attackerPs = this.playerState[attackerId];
    if (!attackerPs) return;

    // Calculate rewind depth from attacker's RTT
    const halfRtt = attackerSession.rtt / 2;
    const rewindTicks = Math.min(Math.ceil(halfRtt / this.TICK_RATE), this.LAGCOMP_BUFFER_TICKS);

    // Gate: dead / dying / disconnected attackers can't keep firing
    // PvP hits.  Other handlers (ability_use, eat_request, etc.) all
    // gate on these flags; PvP was missing the check.
    if (attackerPs.dying || attackerPs.dead || attackerPs.disconnected) return;
    /* v2.3.3264: a parried player's blows are refused, and a thorned one's
       attack bites back -- the same two lines _handleMonsterDamage has
       (pvpextras.js), so a blow at a player and at a monster agree. */
    if (this._pvpStaggered && this._pvpStaggered(attackerPs)) return;
    if (this._pvpThornRecoil) this._pvpThornRecoil(attackerId, attackerPs, Date.now());
    /* v2.3.1704: swinging ends your extraction — same rule and same reason as
       the PvE path in _handleMonsterDamage.  A harvest shield that survived a
       PvP swing would be a duel/arena exploit rather than a quality-of-life
       fix. */
    this._endExtraction(attackerId);
    // Bound the client-supplied attack geometry so a cheater can't
    // claim a 99999-pixel range or full-circle arc to hit every player
    // in the room.  Realistic max: greatsword arc = PI*0.85 ≈ 2.67 rad;
    // melee reach tops out ~200.  v2.3.1302: ranged/staff hits are
    // reported at projectile impact, so their cap matches the 900px
    // arrow travel limit (projectiles.js) + lag slack.  Unknown kinds
    // fall back to the tight melee cap (fail closed).
    /* v2.3.1306: the projectile-scale cap is honored only when the
       server knows the attacker actually carries the matching weapon
       (join/stats ingest both run _sanitizeWeapon, so these fields are
       shape-validated).  A bare kind:'ranged' claim from a weaponless
       attacker falls back to the melee clamp — the widened cap was a
       zone-scale forgery surface in lawless zones otherwise (repo-review
       finding II: 950px x PI*1.1 arc covers most of a 1024px zone). */
    const kind = (payload.kind === 'ranged' && attackerPs.rangedWeapon) ? 'ranged'
      : (payload.kind === 'staff' && attackerPs.staffWeapon) ? 'staff'
      : 'melee';
    /* v2.3.3262: a dazed player's SWING lands nothing on a player -- "no
       swing" was the phone's alone (combatHelpers.dazeRefused); against a
       player it is the worker's too now, as the sword's lunge dazes players
       (pvplunge.js).  A swing's claims go out in its first 180 ms, so one sent
       in a daze is a swing started in it.  NOT a shot: an arrow's or a bolt's
       claim is sent when it LANDS (projectiles.js), so one loosed before the
       daze arrives inside it, and the worker cannot tell it from one loosed
       after -- it lands, as it does on the screen that drew it.  An unknown
       kind is a swing here too (fail closed, as the range cap above).  Off
       with `pvplunge: false`. */
    if (kind === 'melee' && this._pvpDazed && this._pvpDazed(attackerPs)) return;
    const rangeCap = this.PVP_TUNING.RANGE_CAP[kind];
    const range = Math.max(10, Math.min(rangeCap, payload.range || 40));
    /* v2.3.1306: optional single-target hint.  The new-client projectile
       path always aims at ONE intended player (duel opponent / tap-lock)
       and now says so — the server then skips every other player in the
       cone, closing the honest-fire bystander-collateral gap the client
       comment promised but only the client enforced.  Absent (old
       clients, melee) = cone behavior unchanged. */
    const onlyTarget = typeof payload.target === 'string' ? payload.target : null;
    /* v2.3.1343: arc clamp PI*1.1 -> PI*1.41 — it was sized to the
       greatsword's PI*0.85 base + the old +45° Cleave cap; the
       kid-simple reprice raises Cleave to +100° (253° ≈ PI*1.406). */
    const arc = Math.max(0.1, Math.min(Math.PI * 1.41, payload.arc || 1.2));
    /* v2.3.2445: FINITE, OR ZERO.  JSON.parse turns the literal 1e999 into
       Infinity, and `Infinity || 0` is Infinity.  The arc normalisation
       below used to be two `while` loops stepping by 2*PI, and neither
       terminates once the number is +/-Infinity -- or, less obviously, any
       finite value past ~2^50, where adding 6.28 to it is a no-op in a
       double.  One such frame from any client parked the DO's thread in
       that loop for good: every socket in the room went silent until the
       runtime killed the object (the 2026-09-10 stall hunt, wf_b7119833).
       Both client emitters send Math.atan2 output (monsterCombat.js,
       projectiles.js), so a radian value within one turn is the whole
       legitimate range; like range/arc/dmgBase/critChance above, anything
       outside what a client can honestly claim is not honoured. */
    const angle = (typeof payload.angle === 'number' && Number.isFinite(payload.angle)
      && Math.abs(payload.angle) <= Math.PI * 2 + 1e-6) ? payload.angle : 0;
    // Weapon-aware cap (slice 16) -- mirrors monster_damage cap above.
    // Server now owns the weapon table so the bound is tighter than
    // the previous level-only formula.  Pass payload.special if the
    // PvP attack is a swipe so the Mind-scaled cap applies.
    const dmgCap = this._maxDmgForAttacker(attackerPs, !!payload.special);
    /* ═══ v2.3.3133: THE BREW IS THE WORKER'S, IN A DUEL TOO ═══
       A page that sees caps.pvpbrew claims its hit WITHOUT its damage brew
       and says so with `nb: 1`; the worker multiplies the clamped claim by the
       brew IT holds (_brewMul).  So every attack the brew can make bigger --
       the swing, the shot, the bow volley, the staff special -- gets it, only
       while the worker's own timer runs, and AFTER the clamp, so a Fury Tonic
       is never clipped by a ceiling that was never sized for it.  An old page
       sends no `nb` and its claim (brew folded in, or not) is honoured as
       before; `pvpbrew: false` stops the multiplying (_pvpBrewOff). */
    const _brew = (payload.nb === 1 && !this._pvpBrewOff()) ? this._brewMul(attackerPs) : 1;
    const dmgBase = Math.max(1, Math.min(dmgCap, payload.dmgBase || 10)) * _brew;
    const critChance = Math.max(0, Math.min(100, payload.critChance || 0));
    /* ═══ v2.3.3260: THE WORKER'S OWN ROLL -- THE SAME AS A MONSTER TAKES ═══
       pvpbalance.js has the whole story.  Here: the worker rolls each hit
       (the claim's dmgBase/critChance above are the old path's only), a
       special counts only inside a window a paid swipe opened, a sword lands
       one hit per swing -- and nothing else: ONE FORMULA (oneformula.js), no
       number of its own for a fight between players.  The fight lasts because
       players have the health for it; the cap is _applyDamage's, for every
       hit.  Needs the one formula: with `oneformula: false` (old health) or
       `pvpbalance: false` this is the old path exactly. */
    const _bal = typeof this._pvpBalanceOff === 'function' && !this._pvpBalanceOff()
      && typeof this._oneFormulaOn === 'function' && this._oneFormulaOn();
    const _now0 = Date.now();
    const _special = _bal ? (!!payload.special && this._pvpSpecialOk(attackerPs, _now0)) : !!payload.special;
    let _specialLanded = false;
    /* v2.3.3264: the monster-only extras on players (pvpextras.js) -- only on
       the one formula's path, and off with `pvpextras: false` */
    const _xtra = _bal && typeof this._pvpExtrasOn === 'function' && this._pvpExtrasOn();
    /* v2.3.4520: the free-swing trial (freeswing.js), a sword's claim from a
       phone that asked */
    const _fsPvp = kind === 'melee' && this._freeSwingFor(attackerSession);
    /* v2.3.4801: a drawn arrow or a gathered bolt names its shot (drawgather.js):
       its share lands as a sword's does, no perfect, no mana */
    const _dgPvp = (!_special && (kind === 'ranged' || kind === 'staff'))
      ? this._dgFind(attackerPs, kind, payload.sw) : null;

    // Check all players in room for hits
    for (const [targetId, targetPs] of Object.entries(this.playerState)) {
      if (targetId === attackerId) continue;
      if (onlyTarget && targetId !== onlyTarget) continue; // v2.3.1306: declared single target
      if (targetPs.z !== attackerPs.z) continue; // different zone
      if (targetPs.dead || targetPs.disconnected) continue;
      // v2.3.1116: consent gate.  Damage lands only in lawless zones
      // (data.js ZONES flag) or between a consented pair (duel /
      // accepted threat).  Town and any unknown zone fail CLOSED --
      // town was never in ZONES, and before this gate that meant "no
      // rule at all": anyone could gank anyone in town with a full
      // death-pile drop.  Duels still work in town via the pair.
      if (!this._pvpAllowed(attackerId, targetId, attackerPs.z)) continue;

      // §16.12 — Look up target's historical state
      const history = this.stateHistory[targetId];
      let checkState = targetPs; // fallback: current state
      if (history && history.length > 0) {
        const idx = Math.max(0, history.length - 1 - rewindTicks);
        checkState = history[idx] || targetPs;
      }

      // Range check against historical position
      const dx = checkState.x - attackerPs.x;
      const dy = checkState.y - attackerPs.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > range) continue;

      // Arc check
      const targetAngle = Math.atan2(dy, dx);
      /* v2.3.2445: normalised to (-PI, PI] arithmetically -- there is no
         loop left to spin, whatever the inputs are (see `angle` above). */
      const angleDiff = Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle));
      if (Math.abs(angleDiff) > arc / 2) continue;

      /* v2.3.1306: per-(attacker,target) hit-cadence floor — mirrors
         the monster-damage lanes (v2.3.1134).  In-memory only (rule 11:
         a deploy wipe just re-opens the lane, loss costs nothing).
         Map, not {}, per the '__proto__' key rule — both ids are
         client-supplied. */
      if (!this._pvpHitLanes) this._pvpHitLanes = new Map();
      if (this._pvpHitLanes.size > 2000) this._pvpHitLanes.clear(); // stale-pair backstop
      let _dgLane = null;   /* v2.3.4799: the lane a named build shot is held to, by its worth */
      {
        const laneKey = attackerId + '>' + targetId;
        const now = Date.now();
        let lane = this._pvpHitLanes.get(laneKey);
        if (!lane) { lane = { lastTs: 0, spStart: 0, spCount: 0 }; this._pvpHitLanes.set(laneKey, lane); }
        /* v2.3.3260: a sword lands one hit a swing, its special swing too
           (pvpbalance.js _pvpMeleeLane); a bow's or staff's special keeps the
           three-a-1200-ms lane its volley needs */
        if (_bal && kind === 'melee') {
          if (!this._pvpMeleeLane(lane, payload, now, _special)) continue;
        } else if (_bal ? _special : payload.special) {
          if (now - lane.spStart > this.PVP_TUNING.SPECIAL_LANE_MS) { lane.spStart = now; lane.spCount = 0; }
          if (lane.spCount >= this.PVP_TUNING.SPECIAL_LANE_MAX) continue;
          lane.spCount++;
        } else {
          /* v2.3.4801: a named build shot is held by its own floor and bound;
             v2.3.4799: ...and by this lane, by its worth, below (_dgTake's
             gate): skipping it, a field-less arrow between two drawn ones had
             the lane to itself (1.8x today's in a duel: the review's F1) */
          if (_dgPvp) _dgLane = lane;
          else {
            if (now - lane.lastTs < this.PVP_TUNING.CADENCE_MS) continue;
            lane.lastTs = now;
          }
        }
      }
      /* v2.3.4520: THE FREE-SWING TRIAL -- after the lane, so a claim it
         drops costs nothing: the swing's share of a full one (null: sooner
         than the floor, dropped quietly).  No bonus against a player: damage
         a second stays the untried sword's, a fair fight either way.  A paid
         special swing is counted as a swing. */
      let _fsK = null;
      if (_fsPvp) {
        if (_special) this._fsStamp(attackerPs, Date.now());
        else {
          _fsK = this._fsSwing(attackerPs, payload.sw, 'p:' + targetId, Date.now());
          if (_fsK === null) continue;
        }
      }
      if (_dgPvp) {
        const _t = this._dgTake(attackerPs, attackerSession, _dgPvp, 'p:' + targetId, false,
          _dgLane ? (k) => this._dgLaneTake(_dgLane, 'lastTs', this.PVP_TUNING.CADENCE_MS, k, Date.now()) : null);
        if (!_t) continue;
        _fsK = _t.k;
      }
      const _fsShare = _fsK !== null && _fsK < 1;
      const _fsCarry = _dgPvp ? attackerPs._dg : attackerPs._fs;   /* v2.3.4801: its own carry */

      // §16.12 — Resolve dodge/block against historical state
      /* v2.3.3262: ...unless the worker has them dazed -- a dazed player cannot
         roll (the phone's combatHelpers.dazeRefused), so a roll claimed in a
         daze buys no i-frames against a player (pvplunge.js) */
      /* v2.3.3292: a history entry holds the roll as the worker allowed it
         (tick.js); the live state, the fallback, is asked the same question
         -- the phone's `dodging` alone, with no paid roll behind it, made a
         player immune to every blow (movement.js ROLL) */
      const _rolling = checkState === targetPs ? this._rollOn(targetPs, Date.now()) : !!checkState.dodging;
      if (_rolling && !(this._pvpDazed && this._pvpDazed(targetPs))) continue; // was in i-frames from attacker's perspective

      /* v2.3.1726: PvP block goes through the SAME directional arc as
         monster attacks (_blockArcCovers, ±BLOCK_ARC_HALF).  Until now this
         was a bare `if (checkState.blocking)` — omnidirectional — because
         the lag-comp history carried no shield facing; tick.js now snapshots
         `ba` per tick, so the arc is tested against the rewound facing at
         the moment the attacker saw the target.  checkState already has the
         {blocking, ba, x, y} shape _blockArcCovers reads.  Entries written
         before this deploy have no `ba` and keep the omni fail-open, same
         as an old client — the pinned compatibility behavior. */
      const blocked = this._blockArcCovers(checkState, attackerPs.x, attackerPs.y);
      /* v2.3.3263: what the block cost, for the hit's message -- a blocked
         player's hit reads as a blocked monster's ("Blocked!" and the ⚡ it
         cost), which carries `staminaDrain` the same way */
      let _blockDrain = 0;

      /* ═══ v2.3.1919: A BLOCKED PvP HIT COSTS STAMINA ═══
         Owner: "Just make the shield have stamina cost that would prohibit
         holding the shield up the whole time."
         A blocked hit is FULL invulnerability (see the note below), and in
         PvP it was also completely free — the monster path has charged
         BLOCK_STAMINA_COST since v2.3.1731 and this one never did.  So the
         answer to any duel was to raise the shield and wait.  Same constant
         and the same Bulwark efficiency multiplier as the monster site, so
         there is one price for absorbing a hit whoever threw it.
         Charged on the ABSORB, which is what the drain in _tickPlayerRegen
         cannot see: a defender who is actually being attacked runs the bar
         down far faster than one merely holding it up. */
      /* ═══ v2.3.3264: A PARRY WORKS ON A PLAYER'S BLOW TOO ═══
         A block in the first PARRY_WINDOW_MS of raising the shield is free,
         pays PARRY_STAMINA_REWARD and staggers whoever swung -- a monster's
         swing since v2.3.1731, a player's now (pvpextras.js _pvpParry). */
      const _parried = !!(blocked && _xtra && this._parryOpen(targetPs, Date.now()));
      if (_parried) this._pvpParry(attackerId, attackerPs, targetId, targetPs, Date.now());
      /* ═══ v2.3.6987: ...BY HOW HARD THE BLOW WOULD HAVE HIT (blockhit.js) ═══
         The owner, 2026-12-02: "One bar" -- the stamina bar is the shield's
         hp, and a blocked hit drains it by how hard it hits.  So the worker
         rolls the blow HERE, before its price (the roll is pure but for its
         dice, and the same roll is the one used below: one roll a blow), and
         prices the block by it, its crit and a fracture included.  The old
         path (`pvpbalance: false`) prices the claim as it lands below, before
         a crit.  `blockbyhit: false`: the flat cost again. */
      let _roll0 = null;
      if (blocked && !_parried && BLOCK_COSTS_STAMINA && typeof targetPs.stamina === 'number') {
        let _would;
        if (_bal) {
          _roll0 = this._pvpRollFor(attackerPs, kind, _special, payload, this._prog3OpponentLevel(targetPs));
          _would = _roll0.dmg * (_xtra ? this._pvpFractureMult(targetPs) : 1);
        } else {
          _would = dmgBase * this.PVP_TUNING.DMG_SCALE * (100 / (100 + Math.min(this.PVP_TUNING.DEF_CAP, Math.max(0, targetPs.def || 0))));
        }
        const _cost0 = this._blockHitCost(targetPs, _would);
        /* v2.3.4520: a free swing's share of it, the fraction carried */
        const _cost = _fsShare ? this._fsTake(_fsCarry, 'sc', _cost0, _fsK) : _cost0;
        targetPs.stamina = Math.max(0, targetPs.stamina - _cost);
        _blockDrain = _cost;
        if (targetPs.stamina <= 0) {
          /* Guard broken by the hit itself.  Latched the same way the hold
             drain latches it (movement.js), or the client's next packet
             would re-raise the shield a few milliseconds later. */
          this._guardTo(targetPs, 'break');   /* v2.3.5536: the guard door */
        }
        this._queuePlayerStateFlush(targetId);
      }

      // Crit roll
      /* v2.3.3260: on the new path the crit is the worker's roll's own
         (pvpbalance.js): the claim's critChance arrived as a fraction from a
         sword (0.01 read here as 0.01%) and as 0 from every projectile. */
      let isCrit = _bal ? false : Math.random() * 100 < critChance;

      // Apply HP damage server-side.  Per Phase 2 of the T1/T2 spec,
      // a blocked hit is full invuln (was 0.25× partial), so pass
      // isBlock=true straight through.  Phase 4 dodge rolls inside
      // _applyDamage independently of block.
      // v2.3.1302: PvP-only balance pass — 0.5× global scale plus
      // 100/(100+def) mitigation from the target's server-clamped def
      // stat (see PVP_TUNING above).  _applyDamage floors at 1 so a
      // maxed-def target still takes chip damage.
      /* v2.3.1306: DEF_CAP bounds the consumed def (see PVP_TUNING) —
         ps.def is client-derived and its ingest clamps were sized for
         the retired Phase-1 formula, not for use as a damage divisor. */
      const effDef = Math.min(this.PVP_TUNING.DEF_CAP, Math.max(0, targetPs.def || 0));
      const defMit = 100 / (100 + effDef);
      let rawDmg = dmgBase * (isCrit ? 1.5 : 1) * this.PVP_TUNING.DMG_SCALE * defMit;
      let _hitBase = dmgBase;
      if (_bal) {
        /* v2.3.3260: the worker's own roll, whole -- the hit a monster would
           take (pvpbalance.js _pvpRollFor); armour then cuts it in
           _applyDamage and the one cap bounds what is left.  `def` (the
           phone's old equipment number, 0 for everyone since Phase 1) no
           longer enters: armour is the mitigation. */
        /* v2.3.3263: the edge by the target's level as an opponent, as a
           monster's level is (prog3.js _prog3OpponentLevel) */
        const _roll = _roll0 || this._pvpRollFor(attackerPs, kind, _special, payload, this._prog3OpponentLevel(targetPs));   /* v2.3.6987: rolled once (above, when a block was priced) */
        isCrit = _roll.isCrit;
        _hitBase = _roll.dmg;
        rawDmg = _roll.dmg;
        /* v2.3.3264: a stone gem's fracture on the target amplifies this blow
           as it amplifies a weapon hit on a monster (pvpextras.js) */
        if (_xtra) rawDmg = rawDmg * this._pvpFractureMult(targetPs);
      }
      /* v2.3.2680 left PvP at edge 1 here on purpose -- "a PvP design call of
         its own".  v2.3.3263: the owner's call, "Everything is 1 version":
         the target's Dodge, Defense and Resist read the edge against the
         attacker's level as an opponent, as they read a monster's
         (oneformula.js "the level edge both ways").  The old path keeps 1. */
      const _adOpts = _bal ? { attackerLevel: this._prog3OpponentLevel(attackerPs) } : undefined;
      /* v2.3.4520: a free swing lands its share, after every cut (combat's _applyDamage) */
      const dmgResult = this._applyDamage(targetPs, rawDmg, blocked,
        _fsShare ? Object.assign(_adOpts || {}, { share: _fsK, carry: _fsCarry }) : _adOpts);
      const dmgTaken = dmgResult.dmgTaken;
      if (_bal && _special) _specialLanded = true;
      /* ═══ v2.3.3264: WHAT THE BLOW CARRIES, AS ON A MONSTER ═══
         The weapon's element (the claim's, read where a monster hit reads it:
         pvpextras.js _pvpClaimElement) and its collision, by pvpextras.js's
         shared back half.  A blocked or dodged blow carries none of it.
         NOT the knockback a monster takes from the same hit (HIT_KNOCKBACK):
         measured on the fight simulator it hands whoever keeps their
         distance the room every hit makes -- a monster walks its shove back,
         a kiting player keeps it -- and it was not in what the owner said
         yes to.  Their call: docs/specs/one-formula.md "Not on players yet". */
      let _xw = null, _xcol = null;
      if (_xtra) {
        const _el = this._pvpClaimElement(attackerPs, kind, payload, _special);   /* v2.3.3513: + the special it was taken as */
        const _ab = this._pvpAfterBlow(attackerId, attackerPs, targetId, targetPs, dmgResult, {
          slot: kind, cat: kind === 'ranged' ? 'bow' : kind === 'staff' ? 'staff' : 'sword',
          ...(_el ? { element: _el.element, volatile: !!_el.w.isVolatile } : null),
          smoulder: true,   /* v2.3.6984: a weapon's blow: the smoulder where it leaves no burn (pvpextras.js) */
          /* v2.3.4520: a light free swing carries no status, collision or mana */
          ...(_fsK !== null && _fsK < FREE_SWING.FULL_SWING_SHARE ? { noStatus: true } : null),
        }, Date.now());
        _xw = _ab.wire; _xcol = _ab.col;
        this._notePvpEngage(attackerId, targetId, Date.now());
      }
      /* v2.3.1701: the attacker is in combat too (see the twin stamp in
         _handleMonsterDamage) — otherwise a PvP aggressor in a lawless zone
         out-regenerates the fight they are winning. */
      attackerPs._lastDealtAt = Date.now();
      /* v2.3.3133: a fight between players, for the eating rule (cooking.js
         _pvpHealWait): both sides, on every exchange that sends a pvp_hit --
         the same event the page stamps its own copy from, so the two agree.
         On the room's clock, not on playerState (a rejoin rebuilds that). */
      if (this._notePvpExchange) this._notePvpExchange(attackerId, targetId, Date.now());
      /* v2.3.4545: ...and a hit on a player is a hit, once a shot (accuracy.js), as on a monster */
      this._accHit(attackerId, kind, _special, payload.sn);

      // Build hit event — server-authoritative hp now mirrors via
      // player_state below, but dmgTaken in the payload drives the
      // damage popup so it doesn't have to wait a round-trip.
      /* v2.3.7431: a fatal hit can carry a weapon mark without applying
         a status. Only the worker's own weapon can supply that mark. */
      const _mark = dmgTaken > 0 && !dmgResult.dodged && typeof this._weaponHitElement === 'function'
        ? this._weaponHitElement(attackerPs, kind, _special) : null;
      const hitEvent = {
        type: 'pvp_hit',
        payload: {
          attacker: attackerId,
          attackerName: attackerSession.name,
          target: targetId,
          /* v2.3.3263: the weapon that landed it, as monster_hit names it
             (`slot`): the attacker's popup wears that weapon's mark, as a hit
             on a monster does */
          slot: kind === 'ranged' ? 'ranged' : kind === 'staff' ? 'staff' : 'melee',
          ...(_mark ? { el: _mark.element } : null),
          /* v2.3.3263: what the block cost, as monster_attack says it */
          staminaDrain: _blockDrain > 0 ? _blockDrain : undefined,
          /* v2.3.3264: a parried blow (pvpextras.js) */
          ...(_parried ? { parried: true } : null),
          /* v2.3.4520: a free swing's share (freeswing.js), display only */
          ...(_fsShare ? { pw: Math.round(_fsK * 100) / 100 } : null),
          dmgBase: _hitBase,   /* v2.3.3260: the worker's roll on the new path */
          dmgTaken,
          isCrit: isCrit,
          blocked: blocked,
          dodged: dmgResult.dodged,
          // v2.3.1137: Second Wind fires in PvP too (channel identity);
          // undefined when 0 so the field stays off the wire.
          secondWind: dmgResult.secondWind || undefined,
          // v2.3.1314: Last Stand fires in PvP too.
          lastStand: dmgResult.lastStand || undefined,
          // v2.3.1306: authoritative death flag.  The target client's
          // "would die" prediction ran stale local hp against dmgTaken
          // and fed the attacker's pvpKills ledger via pvp_confirmed —
          // multi-bolt casts (3 pvp_hits before one player_state flush)
          // made both under-count (staggered kill) and phantom-kill
          // (Second Wind saved the target mid-window) routine.  New
          // clients prefer this flag; old clients ignore it.
          died: targetPs.hp <= 0,
          /* v2.3.1917: the target's REMAINING hp, so a duel opponent can
             carry a health bar the way a monster does (owner: "During
             duels make it so that the hp and combat resource bars appear
             (as if you're battling any other monster)").
             It has to ride THIS event and not the 2 s `track` relay that
             feeds S.others: track is a bare telemetry timer, so a bar fed
             from it would sit still through four or five exchanges and
             then jump.  pvp_hit fires on the hit itself, which is exactly
             when the number changed, and it is authoritative — dmgTaken
             alone would leave each client integrating its own running
             total and drifting from the server's. */
          hp: Math.max(0, Math.round(targetPs.hp)),
          maxHp: Math.max(1, Math.round(targetPs.maxHp || 1)),
          ts: Date.now(),
          rewindTicks: rewindTicks,
          /* v2.3.3264: what it did beyond its number -- the element's status,
             the shove (pvpextras.js), in monster_attack's own words */
          ...(_xw || null),
        }
      };
      this.eventBuffer.push(hitEvent);
      /* v2.3.3058: a hit under No man's land's rule (not a duel's or an
         arena's consent) skulls both (nomansland.js _nmlOnHit) */
      if (this._nmlAllowed && attackerPs.z === 'wheel' && this._nmlAllowed(attackerId, targetId)
          && !(this._pvpConsent && (this._pvpConsent.get(this._pvpPairKey(attackerId, targetId)) || 0) > Date.now())) {
        this._nmlOnHit(attackerId, targetId, Date.now());
      }

      // Echo authoritative hp + death check.
      this._saveRpgVitals(targetId, targetPs); // v2.3.1623: coalesced unless near death
      this._queuePlayerStateFlush(targetId);
      if (_xtra) {
        /* v2.3.3264: the collision the blow set off, its own blow (as its own
           monster_hit is on a monster) */
        if (_xcol && targetPs.hp > 0 && !targetPs.dying) {
          this._strikePlayer(attackerId, attackerPs, targetId, targetPs, _xcol.dmg, {
            slot: kind, ability: 'collision', collision: _xcol.id, elemental: true, noBlock: true, dot: true,
            killSlot: kind,
          });
        }
        /* v2.3.3264: a staff's bolt splashes (a basic one) or blasts (the big
           one) where it struck -- the monsters round them and the players the
           caster is fighting -- as it does off a monster, unless it went
           through them (dodged) */
        if (kind === 'staff' && !dmgResult.dodged) {
          const _big = !!(_special && Math.floor(Number(payload.orbs)) > 1);
          if (_dgPvp) {
            /* v2.3.4801: a gathered bolt's splash by its stage, its share of
               the basic one's; no ring (a bolt that struck a player) */
            const _sp = this._dgSplashSpec(_dgPvp.st);
            if (_sp) this._dgSplash(attackerPs.z, null, targetPs.x, targetPs.y, attackerId, attackerPs, _hitBase, _fsK, _sp, { exclude: targetId });
          } else if (!_special || _big) this._pvpSplashFromPlayer(attackerId, attackerPs, targetId, targetPs, _hitBase, _big);
        }
        /* v2.3.3264: NOT the bow volley's burn: its arrows stuck in a monster
           burn it four more ordinary hits (projectiles.js), but against a
           player a kiting archer gets all four free -- measured, it turns a
           skilled sword's fight with a skilled bow from 91% won to 6%.  The
           owner's call: docs/specs/one-formula.md "Not on players yet". */
      }
      if (targetPs.hp <= 0 && !targetPs.dying) {
        /* v2.3.3264: the kill pays its heal, as a monster's does (pvpextras.js) */
        if (_xtra) this._pvpKillHeal(attackerId, attackerPs, targetId, kind);
        this._handlePlayerDeath(targetPs, targetId, 'pvp:' + attackerId);
      }
    }
    /* v2.3.3260: a special claim that landed spends its share of the
       window: a sword's swing all of it, the big bolt its orbs, a volley
       arrow one (pvpbalance.js _pvpSpecialCost) */
    if (_specialLanded) this._pvpSpecialSpent(attackerPs, this._pvpSpecialCost(kind, payload));
  },
};
