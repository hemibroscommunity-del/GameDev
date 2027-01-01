/* ═══ v2.3.1169 (P4 decomposition): GEAR extracted from index.js ═══
 *
 * Behavior-frozen move of the equipment store out of the GameRoom
 * class body (same mixin pattern as market.js): weapon base table +
 * blob sanitizers (v2.3.1104 anti-forge posture preserved verbatim),
 * sell value + sell handler, the blacksmith/woodworker forge
 * (v2.3.1131 quality mint via this._rollWeaponQuality from
 * hardening.js), equip/unequip (threat gear-lock gates intact), and
 * _handleSetActiveSlot -- hoisted from the inline set_active_slot
 * switch case (the one router edit in this slice; the case now
 * delegates like every other gear case).
 *
 * DELIBERATELY LEFT in index.js: the weapon build-CHANNEL helpers
 * (_wpnCat / _wpnDmgChannel / _wpnCritPts / _wpnCritDmgPts /
 * _attuneMult / _blockStaminaMult).  They are combat-damage inputs
 * read by _computeAttackDamage and the block paths -- the combat
 * region is being reworked in a parallel session and owns them.
 *
 * BLACKSMITH_TIERS / WOODWORKING_TIERS / QUALITY_GRADES mirrors move
 * with their only consumers (mirror-audit still pins them). */

import { BLACKSMITH_TIERS, WOODWORKING_TIERS, QUALITY_GRADES, AMULET_TIER_POWER, AMULET_GEMS, armorDefReq, isArmourLadderPiece /* v2.3.2664 */ } from './data.js';
import { forgeLevelFor, forgeOffered, forgeResource } from './forgeladder.js'; /* v2.3.3524: the forge's ladder */
import { ELEMENT_STATUS } from './elemental.js'; /* v2.3.3513: a weapon's gems are checked on the way in */
import { isVolatilePair } from './weapongem.js'; /* v2.3.3513 */
import { bagTake } from './bag.js'; /* v2.3.4810: the bag door */
import { stashGive, stashTake, stashSet, weaponIdOk, weaponIdGive } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2); v2.3.5282: a weapon's own id */
import { WEAPON_STASH_CAP_NEW } from './gearstash.js';   /* v2.3.5703: the stored bag's cut, the normal cap */

export const gearMethods = {
  /* v2.3.4386: `gearresend: false` in the live flags is the way back to the
     level gate's silent refusal (_handleEquipRequest; gear-resend.test). */
  _gearResendOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'gearresend') && !f.gearresend);
  },

  // ═══ Equipment store (opaque blobs + equip_request) ═══
  //
  // Slots tracked on playerState:
  //   weapon         -- active melee weapon
  //   rangedWeapon   -- active ranged weapon (bow / crossbow)
  //   staffWeapon    -- active staff weapon
  //   activeSlot     -- 'melee' | 'ranged' | 'staff' (which is "in hand")
  //   armor          -- equipped armor
  //   shield         -- equipped shield (with off-hand)
  //   amulet         -- equipped amulet
  //   weaponStash    -- array of stored weapons (max WEAPON_STASH_MAX = 8)
  //
  // This slice stores equipment as opaque objects the client provided.
  // v2.3.1104: no longer fully opaque -- weapon blobs pass through
  // _sanitizeWeapon (tierMult clamp) at every entry point (first-connect
  // bootstrap, stored-record load), because server-computed damage
  // (v2.3.912) and sell value both multiply by tierMult.  Sales are
  // paid from the server-tracked stash entry, never a client-supplied
  // object.
  //
  // Mirror of WEAPON_TYPES base damage values from
  // src/data/gameSystems.js.  Used for sell-value math and (later)
  // server-computed weapon damage.  Keep in sync if new weapon types
  // ship to the client.
  _weaponBase(type) {
    // Baseline-10 rescale (÷4.8): greatsword 48->10 (stays hardest).
    // Mirrors WEAPON_TYPES base in src/data/gameSystems.js (the client
    // mirror divides the same table).  Shared by _computeAttackDamage,
    // the _maxWeaponDmg cap, and _weaponSellValue -- sell values scale
    // down 4.8x in lockstep with the client (coins are NOT rescaled).
    /* v2.3.2259 (owner: "Bump up the default weapon DPS of magic and bow.
       They should both start roughly 20% lower than the default melee weapon
       DPS"): bow 7.29 -> 12.80, staff 8.54 -> 13.44.  The full derivation --
       why the reference is the Copper Great Sword, and why the bow's number
       has to be higher than its DPS suggests (its 0.6-0.8 variance band means
       0.70) -- lives on WEAPON_TYPES.bow in src/data/gameSystems.js.  THIS
       TABLE IS THE AUTHORITATIVE ONE: _computeAttackDamage rolls from it, so
       a one-sided edit there would change the item card and nothing else.
       Sell value rides it too (_weaponSellValue): a pine bow goes 4 -> 7
       coins, a pine staff 5 -> 7. */
    const T = { greatsword: 10, sword: 6.67, bow: 12.80, staff: 13.44 };
    /* v2.3.1626: own-property lookup.  The comment below used to
       justify not validating `type` on the grounds that an unknown one
       "already falls back to the fists base" -- true for 'banana',
       FALSE for 'constructor'/'toString'/'valueOf', which resolve to
       truthy INHERITED members and were returned as the base damage.
       A function where a number belongs makes every downstream product
       NaN, and _sanitizeWeapon preserves `type` in both strict and
       default modes, so the poison reached _computeAttackDamage, the
       _maxWeaponDmg cap and _weaponSellValue -- and NaN damage lands in
       SHARED monster hp, so one crafted weapon is everyone's problem.
       Same class as the quests.js AP-farm hole handoff item H closed;
       this table was missed in that sweep (TRAPS #6). */
    return Object.prototype.hasOwnProperty.call(T, type) ? T[type] : 6.25;  // fists fallback (was 30)
  },

  // v2.3.1104: weapon-blob sanitizer (P2 of docs/OPTIMIZATION-ROADMAP.md).
  // Weapon objects enter server state from the client on first-connect
  // bootstrap (and legacy stored blobs predate any validation).  Since
  // v2.3.912 the server's own damage roll multiplies by tierMult, so a
  // forged { tierMult: 9999 } blob inflates AUTHORITATIVE damage and
  // sell value -- the old "opaque blobs are harmless" comment stopped
  // being true when server-computed damage shipped.
  //
  // Clamp tierMult to [0, 8] (max legit forge tier is worldbreaker at
  // 7.84; mirrors the armor clamp in _handleStatsUpdate).  Deliberately
  // does NOT reject unknown weapon types: they already fall back to the
  // fists base (6.25) in _weaponBase, and nulling them would destroy
  // legit items if the client ships a new type before this table learns
  // about it.
  // v2.3.1131: the sanitizer now KNOWS the quality/hardness/temper
  // fields (BALANCE-PLAN's "sanitizers must learn the new fields"
  // warning).  Two postures:
  //   - default (stored blob / server-held stash): CLAMP -- quality to
  //     the enum, hardness to [0,5], temper to [0,9999].  The server
  //     wrote these; keep them.
  //   - strict (client-supplied join bootstrap): STRIP -- quality and
  //     hardness multiply the anti-cheat damage ceiling, so a forged
  //     "godly H5" blob from a fresh client would raise its own cap.
  //     v2.3.1141: drops are server-minted now, so every legit weapon
  //     with quality was minted HERE (forge or drop) and persists via
  //     _saveRpg -- a join blob carrying quality is by definition not
  //     ours.  Strict stays strip.
  _sanitizeWeapon(w, strict) {
    if (!w || typeof w !== 'object') return null;
    /* v2.3.3160: a piece of gear is not a weapon (see _isGearNotWeapon).
       Every caller reads a weapon slot or the weapon bag -- join's load, the
       weapon credit, the market, the auction house and the trade window's
       weapon lane -- so an armour piece that crossed into one through the
       old equip_request (before v2.3.3160) is dropped here: it leaves the
       bag on the next join and can be listed, staged or delivered nowhere. */
    if (this._isGearNotWeapon(w)) return null;
    const out = { ...w };
    /* v2.3.5294 (card R PR 14): THE TOLERANT READER.  Card R PR 3 (tag
       5282) gives every weapon its own `gid`, minted by the worker.  This
       worker comes first, so that a roll-back from that one to this one
       keeps such a weapon, its id included, on every road it reads: the
       mail, a market sell order, an auction listing, a trade window's
       weapon, the join's load.  A phone's claim (strict) never names an id,
       and a malformed one is dropped (gear stays gear: _isGearNotWeapon) */
    if (strict || !weaponIdOk(out)) delete out.gid;   /* v2.3.5282: stash.js weaponIdOk (GID_RE) */
    out.tierMult = (typeof out.tierMult === 'number' && out.tierMult > 0)
      ? Math.min(8, out.tierMult) : 1;
    if (strict) {
      delete out.quality;
      delete out.hardness;
      delete out.temper;
      /* v2.3.4012: a weapon a phone describes was never ours to mark: only
         the worker writes the reveal mark (revealbag.js), on its own copy */
      delete out.unrevealed;
    } else {
      if (out.quality !== undefined && !QUALITY_GRADES[out.quality]) delete out.quality;
      if (out.hardness !== undefined) {
        out.hardness = (typeof out.hardness === 'number' && out.hardness > 0)
          ? Math.min(5, Math.floor(out.hardness)) : 0;
      }
      if (out.temper !== undefined) {
        out.temper = (typeof out.temper === 'number' && out.temper > 0)
          ? Math.min(9999, Math.floor(out.temper)) : 0;
      }
    }
    /* ═══ v2.3.3513: A WEAPON'S GEMS ARE WORKER STATE NOW (weapongem.js) ═══
       The fight reads them from this copy instead of the claim, as the burst
       and the flame amulet always did, and Take out pays a polished gem for
       each.  So each is an element the status table has -- an own key (TRAPS
       #6: '__proto__' and 'constructor' are nothing) -- or none; a second
       with no first moves up (the worker only ever fills the first first);
       the same element twice is one; and `isVolatile`, which makes every
       collision hit 1.3x, is the PAIR's answer, never a stored flag's.
       Nothing else changes: a weapon's gems from before this version (an old
       server drop's, a claim the first join took before v2.3.3138) stay. */
    const el = (e) => (typeof e === 'string' && Object.prototype.hasOwnProperty.call(ELEMENT_STATUS, e) ? e : null);
    let e1 = el(out.element1);
    let e2 = el(out.element2);
    if (!e1 && e2) { e1 = e2; e2 = null; }
    if (e1 && e2 === e1) e2 = null;
    if ('element1' in out || e1) out.element1 = e1;
    if ('element2' in out || e2) out.element2 = e2;
    if ('isVolatile' in out || e2) out.isVolatile = !!(e1 && e2 && isVolatilePair(e1, e2));
    return out;
  },

  _sanitizeWeaponList(arr, strict) {
    if (!Array.isArray(arr)) return [];
    /* v2.3.5703 (card SEC PR 4): a STORED bag (not strict: the join's own
       record) is cut at the normal cap whatever `disable_bigbags` says -- at
       the lowered 8 a player's 140 weapons became 8 on file at their next
       login.  A first join's claim (strict) fills to the room's cap, as a
       give does.  No kill switch (handoff rule 3's reason). */
    return arr.slice(0, strict ? this.WEAPON_STASH_CAP : WEAPON_STASH_CAP_NEW)
      .map((w) => this._sanitizeWeapon(w, strict))
      .filter(Boolean);
  },

  // v2.3.1180: amulet-blob sanitizer.  Amulets are a client-crafted
  // blob (there is no server amulet forge -- see
  // docs/specs/elemental-completion.md), so ps.amulet arrives at join
  // wholly untrusted from BOTH the bootstrap payload and a stored
  // record (which was itself an unvalidated bootstrap before this
  // slice).  Since v2.3.1139 _computeAttackDamage reads amulet.gem +
  // amulet.tier into the AUTHORITATIVE damage roll (AMULET_TIER_POWER),
  // so a forged blob was a free damage boost.  Whitelist strictly:
  //   - tier MUST be a known AMULET_TIERS key; an unknown tier means we
  //     can't trust the blob -> drop the whole amulet (a forged
  //     'godtier' can't ride the `|| 1.0` fallback while keeping the
  //     rest of the object).
  //   - gem must be one of the nine real elements, else nulled (no
  //     elemDmg bonus; the amulet stays equipped cosmetically).
  //   - keep only the legit {tier, gem, name} shape (name bounded);
  //     strip every other client-supplied field.
  // Applied at both join load sites, so a legacy forged amulet heals on
  // the next reconnect (the v2.3.1104 weapon heal-on-load posture).
  // The residual forgery ceiling is a legit mythic flame amulet
  // (+10.5%) -- accepted until a server amulet-forge handler exists.
  _sanitizeAmulet(a) {
    if (!a || typeof a !== 'object') return null;
    /* v2.3.1626: own-property gate -- what the comment above already
       PROMISED ("we can't trust the blob -> drop the whole amulet", so a
       forged tier "can't ride the || 1.0 fallback").  Truthiness broke
       that promise: AMULET_TIER_POWER['constructor'] is a truthy
       inherited member, so the amulet was KEPT with tier:'constructor'
       and rode into the authoritative damage roll as NaN.  Also heals
       an already-poisoned stored blob on the next reconnect, per the
       v2.3.1104 sanitize-on-load posture (TRAPS #6). */
    if (!Object.prototype.hasOwnProperty.call(AMULET_TIER_POWER, a.tier)) return null;
    const gem = (typeof a.gem === 'string' && AMULET_GEMS.has(a.gem)) ? a.gem : null;
    const out = { tier: a.tier, gem };
    if (typeof a.name === 'string') out.name = a.name.slice(0, 40);
    return out;
  },

  // Sell value mirrors the client at BroTown.jsx ~26613:
  //   ceil((tierMult || 1) * (WEAPON_TYPES[type].base || 30) * 0.5)
  // v2.3.1104: tierMult bounded via _sanitizeWeapon at every entry
  // point; clamp again here so a stale stored blob can't overpay.
  _weaponSellValue(weapon) {
    if (!weapon) return 0;
    const tierMult = (typeof weapon.tierMult === 'number' && weapon.tierMult > 0)
      ? Math.min(8, weapon.tierMult) : 1;
    const base = this._weaponBase(weapon.type);
    return Math.max(1, Math.ceil(tierMult * base * 0.5));
  },

  _handleSellWeapon(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    const stashIdx = this._gidPlace(ps, payload && payload.stashIdx, payload && payload.gid);   /* v2.3.5196: by its id when sent (gidnames.js) */
    if (!Number.isInteger(stashIdx) || stashIdx < 0) return;
    /* v2.3.4883: a sale refused (no weapon at that place, a piece of gear)
       sends the weapon bag and the coins back: the phone takes the weapon
       off its bag when it asks, and a bare return left it gone until the
       next join (the refusal door, TRAPS §284) */
    const refuse = () => this._refusalEcho(session, ['coins', 'weapon', 'rangedWeapon', 'staffWeapon', 'weaponStash', 'activeSlot']);
    if (!Array.isArray(ps.weaponStash) || stashIdx >= ps.weaponStash.length) return refuse();
    const weapon = ps.weaponStash[stashIdx];
    if (!weapon) return refuse();
    /* v2.3.3160: a piece of gear that crossed into the bag before the equip
       fix is not a weapon and is not bought as one (_isGearNotWeapon). */
    if (this._isGearNotWeapon(weapon)) return refuse();
    const sellVal = this._weaponSellValue(weapon);
    stashTake(ps, 'weaponStash', stashIdx, 'weapon_sell');   /* v2.3.5281: the stashes' door */
    this._goldGive(ps, sellVal, 'weapon_sell'); /* v2.3.4670: the gold door */
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  // equip_request swaps a stash entry with an active equipment slot.
  // Server validates stashIdx is in range + slot name is known.
  // (WEAPON_STASH_CAP set in constructor; mirrors WEAPON_STASH_MAX
  // in src/data/gameSystems.js.)
  _isValidEquipSlot(slot) {
    return slot === 'weapon' || slot === 'rangedWeapon' || slot === 'staffWeapon'
        || slot === 'armor' || slot === 'shield' || slot === 'amulet';
  },

  /* ═══ v2.3.3160: THE WEAPON BAG HOLDS WEAPONS, AND A WEAPON FITS ONE SLOT ═══
     equip_request swapped a bag entry with ANY slot _isValidEquipSlot knows,
     armour, shield and amulet included, and never asked whether the entry
     fit the slot.  Two things followed, both reproduced on main:
       - the worn ARMOUR crossed into the weapon bag.  The armour slot can
         hold a DESCRIBED piece (the legacy lane, grids.js stats_update,
         tierMult clamped and nothing else), so a hand-built description of
         a "Godly Iron Greatsword" became a bag entry, then a weapon in the
         hand (tierMult 8, x5 quality: ~160x a wooden sword's damage) or a
         salvage worth 2 iron bars and a Godly essence, which Diego buys for
         125,000.  Repeatable with one 8-gold wooden sword a turn.
       - a sword sat in the STAFF slot, where hardening took the staff's
         hardened wood instead of the sword's bars (hardening.js names the
         material by slot).
     The game's own screens never do either: they send equip_request for the
     three weapon slots only, the slot from the weapon's type
     (ItemDetailPopup.jsx slotFor, InventoryPanel.jsx).  So the worker now
     asks the same: a weapon slot, the slot that weapon's type goes in, and
     a bag entry that is a weapon at all.  Armour, shields and amulets are
     worn through their own routes (stats_update / armorRef, shield_wear,
     the amulet forge), none of which touch the weapon bag. */
  _isWeaponSlot(slot) {
    return slot === 'weapon' || slot === 'rangedWeapon' || slot === 'staffWeapon';
  },
  /* The slot a weapon of this type is worn in -- the client's slotFor: a bow
     the ranged slot, a staff the staff slot, anything else (sword,
     greatsword, an unknown type) the melee slot. */
  _weaponSlotFor(w) {
    const t = w && typeof w === 'object' ? w.type : null;
    if (t === 'bow') return 'rangedWeapon';
    if (t === 'staff') return 'staffWeapon';
    return 'weapon';
  },
  /* A piece of GEAR, not a weapon: the provenance ledger's `gid` and `prov`
     (gearprov.js) are stamped on armour, legs, shields and amulets only --
     GEAR_PROV_SLOTS has no weapon slot, and no weapon path mints either.
     So a weapon-bag or weapon-slot entry carrying one came there through the
     hole above. */
  _isGearNotWeapon(w) {
    /* v2.3.5294 (card R PR 14): a gid alone no longer says gear.  Card R PR 3
       (tag 5282) gives every weapon its own, and a worker rolled back past
       it read every such weapon as gear and dropped it (the gatekeeper's
       sitting 23: the mail consumed, a sell order's or a listing's weapon
       lost, the join's load emptying hand and bag).  A piece of gear the
       worker minted carries `prov` beside its gid, always (_gearProvRecord),
       and a weapon never does; a gid the minter did not write is not a
       weapon's either.  So gear is `prov`, or a gid not well-formed. */
    return !!(w && typeof w === 'object' && ('prov' in w || ('gid' in w && !weaponIdOk(w))));   /* v2.3.5282: stash.js weaponIdOk (GID_RE) */
  },

  // ═══ v2.3.1661: THE server equip gate (PROGRESSION-REDESIGN §6) ═══
  //
  // The tier gate was CLIENT-ONLY until now (canEquipItem /
  // meetsStatReq in gameSystems.js) — a modified client could equip
  // any tier at level 1 and the worker's damage roll would happily
  // multiply the forged tierMult.  Resolution order mirrors the
  // client's meetsStatReq: a known gearBase resolves its exact tier
  // index; anything else estimates from tierMult (the same ×6 curve).
  // Weapons gate on the matching trained skill, armor + shield on
  // allocated defense points, amulets on Magic — requirement =
  // tierIndex × 5.  Applies to prog3 players only (_prog3GearOk
  // passes legacy blobs; their client-side gates stay as they were).
  /* ═══ v2.3.1765: THE LADDER STARTS AT THE TIER THE GAME HANDS YOU ═══
   *
   * Owner, on the auto-unequip report: "Copper counts as rung zero."
   *
   * The requirement is the tier's POSITION times five, and both tier tables
   * open with rungs the game no longer starts anyone on.  BLACKSMITH_TIERS
   * begins `wood, copper, iron, …` and WOODWORKING_TIERS begins
   * `wood, softwood, hardwood, pine, …` — while v2.3.1760 made copper the
   * first metal weapon and v2.3.1763 made pine the first wooden one, and
   * tut_1 hands out exactly those three.  So the tutorial's own reward
   * demanded trained sword level 5, and its bow demanded bow level 15, from
   * a character who is level 1 in everything: the sword you are given in the
   * first five minutes cannot be equipped, and the quest text telling you to
   * switch to the bow describes something you cannot do.
   *
   * Measuring from the first tier the game actually starts you on restores
   * the ladder's original SHAPE — copper is rung 0 as iron used to be, iron
   * is rung 1, and each rung above keeps its five-level step.  Everything
   * above the starter slides down by exactly the number of rungs that were
   * inserted below it, which is the owner's call, made explicitly.
   *
   * Mirror: canEquipItem in src/data/gameSystems.js reaches the same numbers
   * by a different road (statReq / 2, where statReq is tierIndex × 10), so
   * the same subtraction has to happen there — pinned by a test. */
  _prog3BaseTier(isWw) {
    return isWw ? 'pine' : 'copper';
  },
  _prog3BaseIdx(table, isWw) {
    const i = Object.keys(table).indexOf(this._prog3BaseTier(isWw));
    return i > 0 ? i : 0;
  },
  /* ═══ v2.3.2124: IRON CARRIES NO REQUIREMENT ═══
   * Owner: "There should not be a 30 defense requirement on iron chest plate.
   * Maybe an early build.  Remove any defense requirement for all iron."
   *
   * The 30 came from the fallback below rather than from any table.  A
   * MONSTER_ARMOR_DROPS piece is minted as `{name, tierMult, slot, mat}` with
   * no `gearBase` (v2.3.1924), so the tier lookup misses and the tierMult
   * curve fires: round((2.0 - 1) x 6) = rung 6, x5 = 30.  Through the TABLE
   * the same metal is rung 2 against copper's rung 1, i.e. 5.  So the drop was
   * asking six times what a forged iron piece asks, purely for lacking a field
   * -- and the client never gated it at all (canEquipItem returns true for
   * anything without a gearBase), so the player equipped it, the worker
   * refused, and until v2.3.2122 the refusal destroyed the piece.
   *
   * The owner's answer is simpler than reconciling those two roads, and it
   * applies to the metal rather than to the drop: iron is free.  Matched on
   * `mat` AND `gearBase` because a dropped piece names its metal in the first
   * and a forged one in the second, and half a fix here reads as the rule
   * working for loot and not for craft. */
  _isIronGear(item) {
    if (!item || typeof item !== 'object') return false;
    return item.mat === 'iron' || item.material === 'iron' || item.gearBase === 'iron';
  },
  /* ═══ v2.3.3525: SOFTWOOD IS THE WOOD'S IRON ═══
     Owner, for the tour's Woodworker Bro, who trades a pine bow or staff for a
     softwood one: "The tier after pine should still be wearable at lvl 1
     magic/staff and lvl 1 bow".  Iron, the metal after copper, has been free
     to wear since v2.3.2124; softwood is the wood after pine, and is free the
     same way, in every slot.  The ladder above it still gates.  MIRROR:
     src/data/gameSystems.js isFreeTierGear (mirror-audit sweeps the two). */
  _isFreeTierGear(item) {
    return this._isIronGear(item) || (!!item && typeof item === 'object' && item.gearBase === 'ww_softwood');
  },
  /* ═══ v2.3.3544: ARMOUR, SHIELDS AND AMULETS ASK YOUR LEVEL ═══
     The owner, of one level (v2.3.3538): "I'm thinking of gating armor and
     weapons on combat level instead of primary combat skill level and defense
     level."  Taken for what a player WEARS: armour and shields asked
     allocated Defense POINTS -- spend your shared points on Defense or never
     wear heavier armour -- and amulets the Magic (staff) level, so a sword
     player could never wear a better amulet.  Now all three ask the
     CHARACTER level (_prog3CharLevel: under one level, the best weapon's
     level), at the very numbers they asked before (armorDefReq's 5 a tier
     past iron, the table's tier x 5): a Black Steel Torso is "Level 5 to
     wear", where it was "Defense 5".  WEAPONS KEEP THEIR OWN SKILL: a
     weapon's XP comes from the damage it deals, so a top blade at Melee 1
     would train Melee by the tier, and three weapons are three ladders.
     Only with one level (a sum-of-three level reads 3 for a new character,
     so "level 5" would mean little); `gearlevel: false` in the live flags --
     or `onelevel: false` -- is Defense points and Magic again.
     MIRROR: src/data/gameSystems.js canEquipItem / getEquipReqLabel /
     prog3GearReq, against caps.gearlevel (this, at the join). */
  _gearOnLevel() {
    const f = this._liveFlags;
    if (f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'gearlevel') && !f.gearlevel) return false;
    return typeof this._oneLevelOn === 'function' ? this._oneLevelOn() : false;
  },
  _prog3EquipOk(ps, slot, item) {
    if (!ps || !ps.prog3 || !item || typeof item !== 'object') return true;
    /* ═══ v2.3.2125: EVERY SLOT, NOT JUST THE DEFENCE ONES ═══
       v2.3.2124 read "remove any DEFENSE requirement for all iron" narrowly
       and exempted armour and shields alone, on the reasoning that an iron
       greatsword is gated on the SWORD ladder and had not been asked about.
       The owner then said it directly: "Allow iron weapons to be equipped at
       any level.  Exempt iron weapons from requirement too."  So the metal is
       free in every slot, and prog3.test.mjs's "iron still asks for something"
       was pinning a decision that has since been made the other way -- it is
       updated in the same change rather than worked around.
       The ladder itself is untouched above iron: steel and everything past it
       still gate, which drops.test.mjs and prog3.test.mjs both pin so that
       "make iron work" cannot quietly become "delete the gate". */
    /* ═══ v2.3.2664: BODY ARMOUR IS PRICED ON ITS OWN LADDER ═══
       Owner: "Yeah I'll go with your defense requirements for next tiers" —
       nothing for copper and iron, then 5 Defense per tier: 5, 10, 15
       (data.js armorDefReq).  Asked BEFORE the iron exemption below, and on
       purpose: real iron (tierMult 2.0, or 1.25 on a v2.3.1924 piece) is
       tier 2 and asks nothing either way, so the owner's "no requirement on
       any iron" still holds — but a DESCRIBED piece (the legacy lane in
       grids.js, gear-provenance.md) that merely calls itself iron at
       tierMult 8 used to walk past every gate on its label, and is now
       priced as the tier-8 piece it claims to be.  Weapons and forged
       pieces are not armour-ladder pieces and keep the gate below. */
    /* v2.3.3544: what armour, shields and amulets are measured against --
       the character level (_gearOnLevel), else Defense points and Magic */
    const wearOnLevel = this._gearOnLevel();
    if (slot === 'armor' && isArmourLadderPiece(item)) {
      return this._prog3GearOk(ps, wearOnLevel ? 'level' : 'defense', armorDefReq(item));
    }
    if (this._isFreeTierGear(item)) return true;   /* v2.3.3525: iron, and softwood */
    let tierIdx = -1;
    let baseIdx = 0;
    if (typeof item.gearBase === 'string') {
      const isWw = item.gearBase.startsWith('ww_');
      const key = isWw ? item.gearBase.slice(3) : item.gearBase;
      const table = isWw ? this._WOODWORKING_TIERS_DATA() : this._BLACKSMITH_TIERS_DATA();
      if (Object.prototype.hasOwnProperty.call(table, key)) {
        tierIdx = Object.keys(table).indexOf(key);
        baseIdx = this._prog3BaseIdx(table, isWw);
      }
    }
    if (tierIdx < 0) {
      const tm = (typeof item.tierMult === 'number' && item.tierMult > 0) ? item.tierMult : 1;
      // Capped at index 19 (20-tier tables): the raw ×6 curve reads
      // 30 at tierMult 6, which would demand trained level 150 on a
      // 100-cap skill — the top tier must stay reachable (req 95).
      tierIdx = Math.max(0, Math.min(19, Math.round((tm - 1) * 6)));
    }
    /* v2.3.1765: rungs above the starting tier, never below zero.  The
       tierMult fallback above keeps baseIdx 0 on purpose — it only fires for
       an item whose gearBase names no tier at all, where there is no table to
       measure a starting rung in, and guessing one would be harsher or looser
       than the table path at random. */
    const req = Math.max(0, tierIdx - baseIdx) * 5;
    if (slot === 'armor' || slot === 'shield') return this._prog3GearOk(ps, wearOnLevel ? 'level' : 'defense', req);
    if (slot === 'amulet') return this._prog3GearOk(ps, wearOnLevel ? 'level' : 'magic', req);
    const cat = item.type === 'bow' ? 'bow' : item.type === 'staff' ? 'staff' : 'sword';
    return this._prog3GearOk(ps, cat, req);
  },

  // ═══ Weapon crafting (blacksmith + woodworker) ═══
  //
  // Mirrors BLACKSMITH_TIERS + WOODWORKING_TIERS from src/data/
  // gameSystems.js (20 tiers each).  Only the fields the worker
  // needs are mirrored (minLvl / tierMult / statReq / *Cost +
  // wood resource key for ww).  Display fields (label / color /
  // desc) stay client-only since the worker doesn't render UI.
  //
  // Client sends forge_weapon { weaponType, tierKey, isWoodwork }.
  // Server validates:
  //   - tierKey exists in the matching tier table
  //   - ps.lifeSkills.[blacksmithing|woodworking].level >= minLvl
  //   - ps[required stat] >= statReq (per EQUIP_STAT_MAP)
  //   - ps.inventory has required ore/wood
  //   - ps.coins >= goldCost
  // Then consumes ingredients + coins, mints the new weapon
  // (matches the client weapon shape exactly), swaps old active
  // weapon to stash (rejected if stash full), applies crafting XP,
  // and emits player_state.  Closes the "forge max-tier weapon for
  // free" cheat: a cheater bypassing the local resource consume
  // still gets stomped because the worker re-validates + applies.
  _BLACKSMITH_TIERS_DATA() {
    // 20 tiers from BLACKSMITH_TIERS.  Keep in sync if the client
    // ships new tiers (greatsword/sword forge use these via
    // gearBase = tier key).
    return BLACKSMITH_TIERS;
  },

  _WOODWORKING_TIERS_DATA() {
    return WOODWORKING_TIERS;
  },

  // EQUIP_STAT_MAP mirror.  Used for the forge statReq gate.
  _equipStatFor(weaponType) {
    if (weaponType === 'greatsword') return 'power';
    if (weaponType === 'sword') return 'agility';
    if (weaponType === 'bow') return 'agility';
    if (weaponType === 'staff') return 'mind';
    return 'power';
  },

  _handleForgeWeapon(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    // v2.3.1129: forging mints INTO the active slot -- that's a gear
    // change, so the guard lock covers it (see threat.js).
    if (this._threatGearLocked(session.id, ps)) return;
    const { tierKey, isWoodwork, material } = payload || {};
    let { weaponType } = payload || {};
    if (weaponType !== 'greatsword' && weaponType !== 'sword' && weaponType !== 'bow' && weaponType !== 'staff') return;
    /* v2.3.3895: the one-handed sword is retired (swordconvert.js; the owner:
       "Yes turn old swords into greatswords").  An older page that still asks
       the Forge for one is given a greatsword of that metal, the weapon the
       Forge makes, so no new sword is ever minted.  `swordconvert: false`
       hands it back its sword. */
    if (weaponType === 'sword' && !(this._swordConvertOff && this._swordConvertOff())) weaponType = 'greatsword';
    if (typeof tierKey !== 'string') return;

    // Validate woodwork-vs-blacksmith match with weapon type.
    // Blacksmith forges melee (greatsword/sword); woodworking
    // forges ranged (bow/staff).  Reject mismatches.
    const wantWw = (weaponType === 'bow' || weaponType === 'staff');
    if (wantWw !== !!isWoodwork) return;

    const table = wantWw ? this._WOODWORKING_TIERS_DATA() : this._BLACKSMITH_TIERS_DATA();
    /* v2.3.1626: own-property gate.  With a truthiness check a tierKey
       of 'constructor' resolved to a truthy inherited member, and then
       EVERY gate below compared against undefined and passed:
         skillLvl < tier.minLvl        -> n < undefined -> false
         ps[reqStat] < (tier.statReq||0) -> n < 0       -> false
         (ps.coins||0) < tier.goldCost -> n < undefined -> false
       i.e. a free, unlimited weapon mint with no level, stat, coin or
       resource cost, plus the unconditional crafting XP.  Identical to
       the hole handoff item H closed in quests.js / amulet.js:139 --
       the forge was missed there (TRAPS #6). */
    if (!Object.prototype.hasOwnProperty.call(table, tierKey)) return;
    const tier = table[tierKey];
    if (!tier) return;
    /* v2.3.4880: a forge it refuses from here on (the ladder, the level, the
       stat, the gold, the bars or a full stash) answers the phone with what
       the bench reads, so a stale count on the panel is put right; it was a
       bare return, the panel waiting out its 3.5 s (refusal door, TRAPS §284) */
    const refuse = () => this._refusalEcho(session, ['coins', 'inventory', 'lifeSkills', 'prog3', 'weapon', 'rangedWeapon', 'staffWeapon', 'weaponStash']);
    /* v2.3.3524: THE FORGE'S LADDER (forgeladder.js) -- the owner: "'wood
       greatsword' is not an actual weapon in the game.  Make the beginning
       weapon a copper greatsword (requiring smithing lvl 1)", and "Copper 1,
       iron 5, black steel 10 for smithing lvl req".  At the Blacksmith the
       wood tier is not forged, the Smithing level is the table's new one, and
       the Melee gate is what WEARING the blade asks (below).  `forgeladder:
       false` in liveflags puts the three back as they were. */
    const ladderOld = !wantWw && this._forgeLadderOff();
    if (!wantWw && !forgeOffered(tierKey, ladderOld)) return refuse();

    // Skill level gate
    const skillName = wantWw ? 'woodworking' : 'blacksmithing';
    const skillLvl = (ps.lifeSkills && ps.lifeSkills[skillName] && ps.lifeSkills[skillName].level) || 1;
    if (skillLvl < (wantWw ? tier.minLvl : forgeLevelFor(tierKey, ladderOld))) return refuse();

    // Stat gate (per EQUIP_STAT_MAP)
    // v2.3.1661 (prog3): the rebuild gates on the matching TRAINED
    // skill at tierIndex × 5 (§6) — this is also where the standing
    // sword mismatch dies (agility vs power: both are Melee now).
    // Client mirror: getGearStatReq/meetsGearReq (gameSystems.js).
    /* v2.3.3524: at the Blacksmith, against the ladder, the gate is the WEAR
       gate -- _prog3EquipOk on the very blade the forge would mint (copper and
       iron nothing, black steel Melee 10, five more a tier), where tierIndex
       x 5 asked Melee 5 of the copper greatsword a new character is meant to
       forge first.  The game's copy: src/data/forgeLadder.js forgeStatReq. */
    if (ps.prog3 && (wantWw || !ladderOld)) {
      /* ═══ v2.3.3525: THE FORGE ASKS WHAT WEARING IT ASKS ═══
         This was `tierIndex x 5` on its own: a copper sword (the table's
         second row, after the vestigial wood) asked Melee 5 to MAKE while
         wearing it asks nothing (v2.3.1765, "copper counts as rung zero"),
         and iron asked Melee 10 to make and nothing to wear (v2.3.2125).  So
         the tour's "make your own weapon or armor" from five copper bars was
         armour only for a new player.  Now the forge asks _prog3EquipOk's own
         question of the piece it is about to make -- copper and pine 0, iron
         and softwood free, every rung above them what wearing it asks. */
      const slotFor = weaponType === 'bow' ? 'rangedWeapon' : weaponType === 'staff' ? 'staffWeapon' : 'weapon';
      if (!this._prog3EquipOk(ps, slotFor, { type: weaponType, gearBase: wantWw ? ('ww_' + tierKey) : tierKey, tierMult: tier.tierMult })) return refuse();
    } else if (ps.prog3) {
      const tierIdx = Object.keys(table).indexOf(tierKey);
      const cat = weaponType === 'bow' ? 'bow' : weaponType === 'staff' ? 'staff' : 'sword';
      if (!this._prog3GearOk(ps, cat, tierIdx * 5)) return refuse();
    } else {
      const reqStat = this._equipStatFor(weaponType);
      if ((ps[reqStat] || 0) < (tier.statReq || 0)) return refuse();
    }

    // Coin + resource validation.
    if ((ps.coins || 0) < tier.goldCost) return refuse();
    if (!ps.inventory) ps.inventory = {};
    /* v2.3.2123: `tier.wood` decides, not `wantWw`.  The blacksmith's first
       tier is a WOODEN weapon and carries a `wood` field now (see
       BLACKSMITH_TIERS.wood) -- keying off which BENCH you are at sent it
       looking for `ore_wood_ore`, which nothing produces. */
    /* v2.3.3141: and `tier.bar` before both -- copper, iron and black steel
       are forged from four of their bars now (data.js BLACKSMITH_TIERS,
       salvage.js). */
    /* v2.3.3525: and the bows and staffs of the woods with a hardened wood
       from five of it (data.js WOODWORKING_TIERS `hardened`), as a sword
       from five bars (four of each until the owner's "It should mirror the
       cost of making armor"). */
    const resourceKey = forgeResource(tier, material, this._armorForgeFullOn());
    if (!resourceKey) return refuse();
    const have = ps.inventory[resourceKey] || 0;
    const cost = tier.bar ? tier.bars : tier.hardened ? tier.hardenedCost : wantWw ? tier.woodCost : tier.oreCost;
    if (have < cost) return refuse();

    // Active slot for the new weapon (matches client logic).
    const slot = (weaponType === 'bow') ? 'rangedWeapon'
               : (weaponType === 'staff') ? 'staffWeapon'
               : 'weapon';

    // Stash full check -- if existing active weapon would need to
    // be stashed but stash is full, reject (matches client where
    // stash.push silently no-ops at cap).  Future: auto-sell oldest.
    const current = ps[slot];
    if (current && Array.isArray(ps.weaponStash) && ps.weaponStash.length >= this.WEAPON_STASH_CAP) return refuse();   /* v2.3.5281: the door makes the bag */

    // Apply: consume resources, mint new weapon, swap old to stash.
    bagTake(ps.inventory, resourceKey, cost, 'weapon_forge'); /* v2.3.4810: the bag door */
    this._goldTake(ps, tier.goldCost, 'weapon_forge'); /* v2.3.4670: the gold door */

    if (current) stashGive(ps, 'weaponStash', current, 'forge_swap', this);   /* v2.3.5281: room checked above, before the cost */
    ps[slot] = {
      type: weaponType,
      tier: 'common',
      tierMult: tier.tierMult,
      element1: null,
      element2: null,
      isVolatile: false,
      // Name is built client-side from display label; server stores
      // gearBase so the client can reconstruct.
      name: tierKey + ' ' + weaponType,
      gearBase: wantWw ? ('ww_' + tierKey) : tierKey,
      reforgeBonus: null,
      hardenBonus: null,
      // v2.3.1131: §4.6b quality rolled ONCE at mint, immutable
      // (90.1/9/0.9% + godly 1-in-400k); §4.6c hardness starts 0.
      quality: this._rollWeaponQuality(),
      hardness: 0,
      temper: 0,
    };
    weaponIdGive(ps[slot]);   /* v2.3.5282: a weapon just made, its own id */

    // Crafting XP -- mirrors client at the forge sites:
    //   blacksmithing: tier.minLvl * 5
    //   woodworking:   tier.minLvl * 5  (same formula)
    // v2.3.3141: a tier forged from bars pays its own `xp`, the armour forge's
    // rate for the same bars (data.js BLACKSMITH_TIERS; five since v2.3.3525).
    /* v2.3.3524: and every blacksmith tier past black steel carries its old
       `minLvl x 5` as `xp`, so the ladder's lower levels pay what they paid. */
    this._addLifeSkillXp(ps, skillName, tier.xp || (tier.minLvl || 1) * 5);
    /* v2.3.3525: a piece made counts for the tour's smith_2 and wood_2
       (quests.js `craft`); saved with the piece below */
    try { this._creditQuestObjective(session.id, 'craft', wantWw ? 'wood' : 'smith'); } catch (e) { /* a quest must never undo the forge */ }

    /* v2.3.3527: an Elite or Godly blade is an achievement (achievements.js),
       riding this save */
    try { if (this._achvOnPiece) this._achvOnPiece(session.id, ps, ps[slot], 'forge'); } catch (e) { /* never break a forge */ }
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  // Unequip an active equipment slot. Weapons, armour and shields
  // return to their respective bags when there is room.
  // Closes the cheat where a client unequips locally
  // and gets "lost" gear that server still thinks is equipped --
  // future damage/def math would diverge from client view otherwise.
  _handleUnequipRequest(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    // v2.3.1129: guard gear lock (see threat.js).
    if (this._threatGearLocked(session.id, ps)) return;
    const { slot } = payload || {};
    if (!this._isValidEquipSlot(slot)) return;
    const current = ps[slot];
    if (!current) return;
    /* v2.3.4626: a piece of armour, the legs, the shield or the amulet taken off
       during a fight with a player in No man's land (fightlock.js
       `fightlockarmor`): it goes nowhere the worker holds (only a weapon has a
       stash here), so it left the worker's view -- and a red skull loses what
       they wear to the killer.  Refused, the slot sent back.  A weapon taken
       off goes into the stash the loss takes anyway, and stays open. */
    if (slot !== 'weapon' && slot !== 'rangedWeapon' && slot !== 'staffWeapon'
        && this._fightLockHolds && this._fightLockHolds(session.id, 'fightlockarmor')) {
      const w = this._wsBySessionId(session.id);
      if (w) this._resendPlayerState(w, session.id, [slot]);
      return;
    }
    // v2.3.7472: the legacy request must also keep a piece worn if
    // the worker has nowhere to put it.
    if (slot === 'shield' && !this._stowShield(ps)) return this._refusalEcho(session, ['shield', 'shieldStash']);
    if (slot === 'armor' && this._gearSwapAtCap(ps, slot, null) === 'full') {
      return this._refusalEcho(session, ['armor', 'armorStash']);
    }
    if (slot === 'weapon' || slot === 'rangedWeapon' || slot === 'staffWeapon') {
      /* v2.3.4883: stash full -- the phone took the weapon off its hand when it
         asked, so the hand and the bag go back (a bare return: the refusal door).
         v2.3.5281: the stashes' door refuses a full bag (false) */
      if (!stashGive(ps, 'weaponStash', current, 'unequip_weapon', this)) return this._refusalEcho(session, ['weapon', 'rangedWeapon', 'staffWeapon', 'weaponStash', 'activeSlot']); // stash full -- reject
    }
    /* v2.3.4840: armour or legs taken off go to the bag: the worker's armour
       stash too (gearstash.js _gearStashLiveAdd) */
    if ((slot === 'armor' || slot === 'legsArmor') && this._gearStashLiveAdd) this._gearStashLiveAdd(ps, slot, current, 'gear_unequip');
    ps[slot] = null;
    // v2.3.1159: active-slot repair.  Unequipping the weapon the
    // activeSlot points at used to leave the pointer dangling — the
    // live playtest bug where a player unequips their bow yet the
    // character keeps swinging it: _computeAttackDamage resolved the
    // empty slot's weapon as null and fell back to a default type
    // while ps.activeSlot stayed 'ranged'.  Reset to 'melee' (the
    // fists fallback) so server damage resolution and the client's
    // in-hand display agree.  'weapon' needs no repair: an empty
    // melee slot IS the fists fallback.
    if ((slot === 'rangedWeapon' && ps.activeSlot === 'ranged')
        || (slot === 'staffWeapon' && ps.activeSlot === 'staff')) {
      ps.activeSlot = 'melee';
    }
    // v2.3.1697: armor no longer folds into maxHp (the _armorHp term left
    // _recomputeMaxes this version — armor pays out as damage reduction
    // now, _armorDrMult).  The recompute is KEPT anyway: it is cheap, it
    // is the one place the pools are re-derived after any equipment
    // mutation, and dropping it would leave a stale maxHp behind the day
    // some future armor piece does carry a pool stat.
    /* v2.3.6983: ...and a shield or an amulet now changes the bars (Stamina's
       and Max Mana's partners, partners.js) */
    if (slot === 'armor' || slot === 'shield' || slot === 'amulet') this._recomputeMaxes(ps);
    this._saveRpgPaced(session.id, ps);   /* v2.3.3274: at the player's pace (flood.js) */
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  _handleEquipRequest(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    // v2.3.1129: guard gear lock (see threat.js).
    if (this._threatGearLocked(session.id, ps)) return;
    const { slot } = payload || {};
    const stashIdx = this._gidPlace(ps, payload && payload.stashIdx, payload && payload.gid);   /* v2.3.5196: by its id when sent (gidnames.js) */
    /* v2.3.3160: a WEAPON slot only -- see _isWeaponSlot.  The armour,
       shield and amulet slots never swap with the weapon bag. */
    if (!this._isWeaponSlot(slot)) return;
    if (!Number.isInteger(stashIdx) || stashIdx < 0) return;
    /* v2.3.3160: ...and refused OUT LOUD.  The game moves the weapon on its
       own screen before the worker answers (ItemDetailPopup), putting the old
       one at the END of the bag where the worker swaps in place -- so a
       second equip tapped before the first answer names an index that holds a
       different weapon here, and these checks refuse it.  Silent, the screen
       kept its guess until the next join; resending the weapon fields puts it
       back to what the worker holds (the cooking refusals' shape).
       v2.3.4883: defined up here so an index past the bag's end, or an empty
       place, answers the same (they were bare returns: the refusal door). */
    const refuseWeapons = () => {
      const w = this._wsBySessionId(session.id);
      if (w) this._resendPlayerState(w, session.id, ['weapon', 'rangedWeapon', 'staffWeapon', 'weaponStash', 'activeSlot']);
    };
    if (!Array.isArray(ps.weaponStash) || stashIdx >= ps.weaponStash.length) return refuseWeapons();   /* v2.3.5281: no bag, nothing to take up */
    // Swap stash entry with current active slot.  If active slot
    // empty, the stash item moves in and the stash entry becomes
    // null (which we then splice out so stash stays compact).
    const stashItem = ps.weaponStash[stashIdx];
    // Guard against a stash entry that is null/undefined (could
    // happen from a corrupted stored blob from before the
    // splice-on-empty logic existed).  Without this, a cheater
    // could equip a "null" stash entry to wipe the active slot.
    if (!stashItem) return refuseWeapons();
    /* v2.3.3160: ...a weapon (never a piece of gear that crossed before this
       fix), into the one slot its type is worn in. */
    /* v2.3.3160: refused out loud (refuseWeapons, above) */
    if (this._isGearNotWeapon(stashItem)) return refuseWeapons();
    if (slot !== this._weaponSlotFor(stashItem)) return refuseWeapons();
    // v2.3.1661 (prog3): the tier gate, server-enforced at last —
    // see _prog3EquipOk above.  Silent reject (the stat_allocate
    // posture); the client's own gate shows the requirement.
    /* v2.3.4386: ...which only the old town panel asked: the card's and the
       picker's Equip put a weapon above your trained level in your hand and
       this refusal left it there until the next join, while the worker swung
       the old one (the state-machine sweep, V9b S7-12).  Answered now with
       the weapon fields, as the mismatch above is; the phone asks the same
       gate first since this version, so this is for an older phone.
       `gearresend: false` brings back the silent refusal (gear-resend.test). */
    if (!this._prog3EquipOk(ps, slot, stashItem)) return this._gearResendOff() ? undefined : refuseWeapons();
    /* v2.3.4012: a blade still a "?" is opened as it goes on, with its
       ceremony (revealbag.js): a wielded grade is in every hit's numbers */
    this._revealBagOnWear(session.id, ps, slot, stashItem);
    const activeItem = ps[slot] || null;
    ps[slot] = stashItem;
    /* v2.3.5281: the stashes' door.  The old cut to the cap here is gone: a
       swap never grows the bag, and a bag over its cap (a cap lowered) keeps
       every weapon until the next join cuts it (rule 3: the join's cut
       remains) -- the door refuses a give past it */
    if (activeItem) stashSet(ps, 'weaponStash', activeItem, 'equip_swap', stashIdx);
    else stashTake(ps, 'weaponStash', stashIdx, 'equip_take');
    // v2.3.1697: armor no longer changes maxHp (see _handleUnequipRequest
    // above and grids.js _recomputeMaxes) — the recompute stays as the
    // single post-equipment re-derive of the pools.
    if (slot === 'armor') this._recomputeMaxes(ps);
    this._saveRpgPaced(session.id, ps);   /* v2.3.3274: at the player's pace (flood.js) */
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  // Persist the player's chosen weapon slot (set_active_slot).
  // Without this, any subsequent player_state (loot / kill / credit
  // event) would carry the worker's stale activeSlot and revert the
  // client's local cycle.  No broadcast back -- the client already
  // updated locally, and the next server-driven player_state will
  // carry the now-fresh persisted value.  (v2.3.1169: hoisted from
  // the inline switch case, byte-identical body.)
  _handleSetActiveSlot(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    const slot = payload && payload.slot;
    if (slot === 'melee' || slot === 'ranged' || slot === 'staff') {
      /* v2.3.3274: the same slot again is nothing to write, and a change is
         saved at the player's pace (flood.js) -- it wrote a row a message */
      if (ps.activeSlot === slot) return;
      ps.activeSlot = slot;
      /* v2.3.7191: this sends nothing of its own; the hand is told with the
         next regen flush, as it was before v2.3.7183's fast path
         (persistence.js PS_FLUSH; suite perf-hotpaths 1k) */
      if (this._playerStateOwed) this._playerStateOwed(ps);
      this._saveRpgPaced(session.id, ps);
      // v2.3.7529: owner-only visual receipt. A coalesced v2 delta can omit the entire round trip.
      // Only the still-current owner may receive the accepted hand.
      if (this.env?.BRONZE_SLOT_ECHO === '1' && session.protocolVersion === 2) {
        const owner = this._wsBySessionId(session.id);
        if (owner && this.sessions.get(owner) === session) {
          this._resendPlayerState(owner, session.id, ['activeSlot']);
        }
      }
    }
  },
};
