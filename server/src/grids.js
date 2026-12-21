/* ═══ v2.3.1170 (P4 decomposition): GRIDS + PROGRESSION extracted
 * from index.js ═══
 *
 * Behavior-frozen move of the build/progression stack out of the
 * GameRoom class body (same mixin pattern as market.js): the combat
 * XP curve + build-point level-up, T2 stat allocation, the six-grid
 * channel sanitizers + the 1000-point combat ceiling
 * (_clampBuildTotal), the grid channel multipliers, the pool math
 * (_statCap, the _calcMax trio, _armorHp, _recomputeMaxes), and
 * _handleStatsUpdate (the v2.3.1158 mutation gate preserved
 * verbatim).  Persistence core (_saveRpg/_loadRpg/_pruneBuffs) and
 * the join bootstrap stay in index.js; combat reads
 * (_recoveryMult in second-wind, _evasionDodge in the dodge roll,
 * _recomputeMaxes on level-up) reach these via `this`.
 *
 * The static get members moved to module constants (see below) --
 * the only change that isn't a pure line move; nothing outside this
 * file referenced them via the class. */

import { computeCanonicalPools, computeBuildTotal } from './migrations.js';
import { wornGradeLetter } from './gearprov.js';   /* v2.3.3142: the worn grade everyone else sees */
import { lifeOf, LIFE } from './life.js';   /* v2.3.5920: the dead take nothing (life.js _deadTakeOn; TRAPS §150) */
import { pointsGive, pointsTake, pointsSet } from './skillpoints.js';   /* v2.3.5283: the skill points' door (the old grid's two counts) */
import { xpGive, xpSet } from './xp.js';   /* v2.3.5289: experience and levels' door (card R PR 10) */
import {
  t2CounterRate,
  // v2.3.1451: bench-locked T2 pricing (see the data.js block).
  // t2Accel/T2_UNITS dropped from this import — every flat read in
  // this file now goes through the ps.t2Flat accumulator.
  T2_BENCH_CANONICAL, emptyT2Flat, t2PointValue, t2BenchLevel, t2SpendLevel, t2ReplayFlat,
} from './data.js';

// v2.3.1170: these were `static get` members on GameRoom; as module
// constants the mixin methods can reference them without a circular
// import.  Values byte-identical; nothing outside this module read
// them via the class.
const WEAPON_SKILL_CATS = ['sword', 'bow', 'staff'];
const DEFENSE_CHANNEL_KEYS = ['bulwark', 'ironskin', 'thorns', 'secondwind', 'poise'];
// v2.3.1154: HP + Endurance grids (BALANCE-PLAN spec Phases 2/4) — the
// last two build skills get channels.  resilience/reflexes are stored
// but inert ("Soon"): resilience has nothing to consume (monsters
// don't crit), reflexes waits for server-owned dodge-roll timing.
const HP_CHANNEL_KEYS = ['vigor', 'recovery', 'lifeblood', 'resilience', 'laststand']; // v2.3.1314: laststand = the owner-named 5th Vitality category
const ENDURANCE_CHANNEL_KEYS = ['stamina', 'conditioning', 'swiftness', 'evasion', 'reflexes'];
// v2.3.1156: level clamps 99 -> 100 and every channel clamp -> the
// uniform 100 cap (owner design: one allocation max everywhere, every
// cap-value landing at exactly 100 points; coefficients rescaled at
// the consumption sites, formerly-50-cap points doubled by the
// uniform-t2-caps migration).
const T2_CHANNEL_CAP = 100;
// v2.3.1157: THE COMBAT CEILING — total ALLOCATED T2 points across
// all six grids cap at 1000 (owner design 2026-07-04: 30 channels ×
// 100 = 3000 slots, so a finished build completes exactly one third
// of the grid — permanent specialization, no maxing everything).
// The cap binds ALLOCATION, not earning, which keeps it order-free
// and deterministic: _clampBuildTotal walks the grids in canonical
// order and truncates whatever crosses the line, same rule on every
// ingest path.  Earning is per-skill: 2 points per level, 200
// lifetime per skill (6 × 200 = 1200 earnable > 1000 spendable — the
// last 200 are the specialization squeeze).
const COMBAT_BUILD_CEILING = 1000;
const WEAPON_CHANNEL_KEYS = {
  sword: ['edge', 'precision', 'executioner', 'tempo', 'cleave'],
  bow:   ['drawPower', 'marksmanship', 'headshot', 'piercing', 'longshot'],
  staff: ['spellPower', 'overload', 'detonation', 'attunement', 'focus'],
};

export const gridMethods = {
  /* v2.3.4380: `skillfreeze: false` in the live flags is the way back to
     storing a prog3 character's reported skill tracks and full-restoring on
     their rise (the freeze is in _handleStatsUpdate; the rollwindow style,
     movement.js _rollWindowOff). */
  _skillFreezeOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'skillfreeze') && !f.skillfreeze);
  },

  /* ═══ v2.3.2535: ONE GATE FOR BOTH EQUIP LANES ═══
     `stats_update` can now say what you are wearing in two ways -- by
     NAMING a recorded piece (`armorRef`) or by DESCRIBING one (`armor`,
     the legacy shape).  Both end here, so the gates cannot drift apart:
     copying them would be exactly the bug where a new lane quietly skips
     the defence-point check nobody thought to re-read.

     `next` is the already-resolved piece (or null to unequip).  Returns
     true when the slot actually changed, so the caller can flip
     statsChanged.  A refusal is silent by design: the player_state echo
     that follows snaps the client's own local list back, which is the
     self-correction both gates below have always relied on.

       - identical re-send: no-op (JSON compare, so no spurious recompute
         + flush on the 2 s cadence);
       - v2.3.1129 threat gear-lock: the guard has you; keep what is worn;
       - v2.3.1661 prog3: armour tiers gate on allocated DEFENSE POINTS
         (§6) and armour swaps ride stats_update rather than
         equip_request, so the gate has to sit here.  Unequip (null)
         always passes and already-worn armour is grandfathered -- only
         swaps are gated. */
  _gridsApplyArmor(session, ps, slot, next) {
    const oldSig = ps[slot] ? JSON.stringify(ps[slot]) : 'null';
    const newSig = next ? JSON.stringify(next) : 'null';
    if (oldSig === newSig) return false;
    /* v2.3.4642: these two refusals were bare returns (the sweep, V9b "bare-return
       refusal (level gate ... armour gate)"): a refused swap changes nothing,
       so no echo followed and the phone kept wearing the piece the worker
       refused.  The worn slots are sent back, as a refused weapon's are
       (gear.js, v2.3.4386); `gearresend: false` brings back the silence. */
    const _armourBack = () => {
      if (this._gearResendOff && this._gearResendOff()) return;
      const w = this._wsBySessionId(session.id);
      if (w) this._resendPlayerState(w, session.id, ['armor', 'legsArmor']);
    };
    if (this._threatGearLocked(session.id, ps)) { _armourBack(); return false; }
    /* v2.3.5920 (card V3, TRAPS §150; `deadtake`, life.js): no armour on or
       off in the dying seconds -- the swap moves the worker's armour stash
       (a take and a give), and the death's loss reads that stash.  The worn
       pieces go back, as the gear lock's refusal sends them. */
    if (lifeOf(ps) !== LIFE.ALIVE && this._deadTakeOn()) { _armourBack(); return false; }
    /* v2.3.4626: NOT DURING A FIGHT WITH A PLAYER IN NO MAN'S LAND (fightlock.js
       `fightlockarmor`; STATE-MACHINES.md "what is left" after #1523).  The loss
       takes the spare armour and legs and leaves what you wear: putting your
       best spare on mid-fight made it the piece you wear (kept), and the piece
       it replaced went to the phone's bag, which the worker learns only at the
       next join (gearstash.js) -- so neither was taken.  Refused, and the worn
       pieces sent back: this path's other refusals rely on an echo that a
       refused swap never triggers (nothing changed), and the phone puts the
       piece it showed back in the bag when told what is worn
       (wsClient.js _rescueDisplacedArmor). */
    if (this._fightLockHolds && this._fightLockHolds(session.id, 'fightlockarmor')) {
      const w = this._wsBySessionId(session.id);
      if (w) this._resendPlayerState(w, session.id, ['armor', 'legsArmor']);
      return false;
    }
    /* _prog3EquipOk's 'armor' slot covers BOTH body pieces (gear.js). */
    if (next && !this._prog3EquipOk(ps, 'armor', next)) { _armourBack(); return false; }
    /* v2.3.4012: a piece still a "?" is opened as it goes on, with its
       ceremony (revealbag.js): a worn grade shows on your body (`eqg`) and
       counts in every hit, so nothing worn is a secret */
    if (next && next.unrevealed && this._revealBagOnWear) next = this._revealBagOnWear(session && session.id, ps, slot, next);
    const wasGrade = wornGradeLetter(ps[slot]);
    /* v2.3.4840: the worker's armour stash follows the swap: the piece put on
       leaves it, the piece taken off goes in (gearstash.js _gearStashLiveAdd) */
    const exchange = this._gearSwapAtCap(ps, slot, next);
    if (exchange === 'full') { _armourBack(); return false; }
    if (exchange === 'room' && this._gearStashLiveAdd) {
      if (next) this._gearStashLiveTake(ps, slot, next, 'gear_swap_on');   /* v2.3.5281: their roads */
      if (ps[slot]) this._gearStashLiveAdd(ps, slot, ps[slot], 'gear_swap_off');
    }
    ps[slot] = next;
    /* v2.3.3142: a swap that changes the grade everyone else sees (tick.js
       `eqg`) goes out with the next tick -- an elite torso for a plain one of
       the same metal changes no look the client relays, so nothing else would
       mark you until your next step */
    if (wornGradeLetter(next) !== wasGrade && session && session.id) this.dirtyPlayers.add(session.id);
    return true;
  },

  // ═══ Combat XP + level (server-authoritative) ═══
  //
  // Mirrors xpRequired() in src/data/gameSystems.js so the worker
  // computes the same level-up threshold the client used to.  Three
  // segments (lvl <= 30, <= 65, <= 100) plus a post-100 prestige
  // ramp -- keep this byte-identical with the client if you ever
  // tune the curve.
  _xpRequiredForLevel(level) {
    const L = level || 1;
    if (L <= 30) return Math.ceil(500 * Math.pow(1.10, L - 1));
    const at30 = Math.ceil(500 * Math.pow(1.10, 29));
    if (L <= 65) return Math.ceil(at30 * Math.pow(1.07, L - 30));
    const at65 = Math.ceil(at30 * Math.pow(1.07, 35));
    if (L <= 100) return Math.ceil(at65 * Math.pow(1.04, L - 65));
    const at100 = Math.ceil(at65 * Math.pow(1.04, 35));
    return Math.ceil(at100 * Math.pow(1.08, L - 100));
  },

  // Accumulate combat XP for the bar / analytics only.  Per
  // docs/specs/build-points-gate-server.md, combat level-up is now
  // gated purely on build points (5 BP = 1 level, fired by the
  // build_point_earned event), not on XP thresholds.  killXp still
  // accumulates on ps.xp so the XP bar can repurpose into a BP bar
  // or analytics without losing the running total.
  _addCombatXp(ps, xpAmt) {
    if (!ps) return { leveled: false, levelsGained: 0, newLevel: 1 };
    xpSet(ps, 'level', ps.level || 1, 'grid_level_heal');   /* v2.3.5289: the experience door */
    xpGive(ps, xpAmt, 'grid_xp');
    return { leveled: false, levelsGained: 0, newLevel: ps.level };
  },

  // Drain build points into combat levels: every 5 BP = +1 level +
  // 5 unspentT2 + full pool restore.  Carries excess (10 BP → +2
  // levels).  Returns { leveled, levelsGained, newLevel } matching
  // the old _addCombatXp shape so combat_credit consumers keep
  // working unchanged.
  _tryLevelUpFromBuildPoints(ps) {
    if (!ps) return { leveled: false, levelsGained: 0, newLevel: 1 };
    xpSet(ps, 'level', ps.level || 1, 'bp_level_heal');   /* v2.3.5289: the experience door */
    pointsSet(ps, ps.unspentT2 || 0, 'bp_level_heal_t2');   /* v2.3.5283: the skill points' door */
    pointsSet(ps, ps.buildPointsThisLvl || 0, 'bp_level_heal_bp');
    let levelsGained = 0;
    const LEVEL_CAP = 100;
    while (ps.level < LEVEL_CAP && ps.buildPointsThisLvl >= 5) {
      pointsTake(ps, 5, 'bp_level_bp');   /* v2.3.5283: the skill points' door */
      xpSet(ps, 'level', ps.level + 1, 'bp_level');   /* v2.3.5289 */
      pointsGive(ps, 5, 'bp_level_t2');
      levelsGained += 1;
    }
    if (levelsGained > 0) {
      this._recomputeMaxes(ps);
      if (typeof ps.maxHp === 'number') this._hpSet(ps, ps.maxHp, 'bp_level_up');
      if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
      if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
    }
    return { leveled: levelsGained > 0, levelsGained, newLevel: ps.level };
  },

  _handleBuildPointEarned(session) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    // v2.3.910: a build-skill stat went up on the client.  Combat level is now
    // derived from the stat sum, so recompute maxes (which re-derives level)
    // and, on a level gain, top off the pools.  The exact stat values arrive
    // via stats_update; this is a best-effort early recompute, and the
    // authoritative new level reaches the client via the player_state flush.
    const prevLevel = ps.level || 1;
    /* v2.3.3274: saved only when the recompute changed something -- the
       message is the client's word that a stat went up, and sent again and
       again it wrote a row a message (flood.js) -- and then at the player's
       pace */
    const _was = JSON.stringify([ps.level, ps.maxHp, ps.maxStamina, ps.maxMana]);
    this._recomputeMaxes(ps);
    if ((ps.level || 1) > prevLevel) {
      if (typeof ps.maxHp === 'number') this._hpSet(ps, ps.maxHp, 'bp_earned_level_up');
      if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
      if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
    }
    if (JSON.stringify([ps.level, ps.maxHp, ps.maxStamina, ps.maxMana]) !== _was) this._saveRpgPaced(session.id, ps);
    this._queuePlayerStateFlush(session.id);
  },

  // ═══ T2 stat allocation (server-validated) ═══
  //
  // Client sends stat_allocate { stat }; worker validates that
  // ps.unspentT2 > 0 and the stat name is in the 10-stat list,
  // decrements unspentT2 by 1, persists, and emits a private
  // stat_allocated event so the client applies R[stat]++ + recalc.
  // Closes the "spend more T2 points than you have" cheat -- the
  // client can no longer mint phantom unspentT2 via localStorage
  // because the server is the source of truth for the counter.
  //
  // What's NOT closed: directly writing R.power = 999 in DevTools.
  // T1 use-trained increments also still flow client-side.  Closing
  // those needs server-tracked stat VALUES (with T1 mutations also
  // server-mediated); a bigger slice -- this one just enforces the
  // T2 spend gate.
  // v2.3.1155: T1-only — the five retired T2 stats (ferocity /
  // elementalMastery / fortification / restoration / influence) are no
  // longer allocatable (BALANCE-PLAN §8; pinned 0 for every live player
  // since v2.3.910, deleted from the save/wire this slice).
  _isValidStat(stat) {
    return stat === 'power' || stat === 'vitality' || stat === 'endurance'
        || stat === 'agility' || stat === 'mind';
  },

  _handleStatAllocate(session, payload) {
    if (!session || !session.id) return;
    const { stat } = payload || {};
    if (!this._isValidStat(stat)) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    /* v2.3.4881: no point left -- the stats and the pool go back to the phone
       (it was a bare return: the refusal door, TRAPS §284) */
    if ((ps.unspentT2 || 0) <= 0) return this._refusalEcho(session, ['unspentT2', 'buildPointsThisLvl', 'power', 'vitality', 'endurance', 'agility', 'mind']);
    pointsTake(ps, 1, 'stat_allocate');   /* v2.3.5283: the skill points' door */
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) {
      try {
        this._send(ws, {
          type: 'stat_allocated',
          payload: { stat, newUnspentT2: ps.unspentT2 },
        });
      } catch (e) {}
      this._sendPlayerState(ws, session.id);
    }
  },

  // v2.3.1021: weapon/defense SKILL-TRACK persistence (level / xp / unspent
  // points / channel allocations).  Previously these lived ONLY in the
  // browser's localStorage -- never saved server-side, loaded on join, or
  // echoed in player_state -- so a reconnect, device switch, or cache clear
  // reset a player's trained weapon-skill levels to 0.  Now the server is
  // the durable store: the client trains (awardWeaponXp) + spends locally and
  // reports via stats_update / the join payload; the server clamps + stores +
  // echoes.  Pure store-and-echo -- the only field that affects combat is
  // weaponSpecs, which keeps its own authoritative [0,99] clamp in
  // _handleStatsUpdate / _computeAttackDamage, so trusting client level/xp
  // here opens no damage exploit beyond what weaponSpecs already allows.
  _clampBuildTotal(ps) {
    if (!ps) return 0;
    let total = 0;
    const walk = (spec, keys) => {
      if (!spec || typeof spec !== 'object') return;
      for (const k of keys) {
        if (typeof spec[k] !== 'number') continue;
        let v = spec[k];
        if (total + v > COMBAT_BUILD_CEILING) {
          v = Math.max(0, COMBAT_BUILD_CEILING - total);
          spec[k] = v;
        }
        total += v;
      }
    };
    const WCH = WEAPON_CHANNEL_KEYS;
    for (const cat of WEAPON_SKILL_CATS) walk(ps.weaponSpecs && ps.weaponSpecs[cat], WCH[cat]);
    walk(ps.defenseSpec, DEFENSE_CHANNEL_KEYS);
    walk(ps.hpSpec, HP_CHANNEL_KEYS);
    walk(ps.enduranceSpec, ENDURANCE_CHANNEL_KEYS);
    return total;
  },
  /* ═══ v2.3.2373: MONOTONIC IN `level`, AND THAT IS A RATE LIMIT ═══
     `prev` is the stored track this payload is replacing, and every reported
     level is floored at what is already banked.  Without it these two
     sanitizers were the third writer on the stamina pool and the widest one:
     _handleStatsUpdate FULL-RESTORES hp, stamina AND mana whenever a reported
     weapon or defense skill level exceeds the stored one (the v2.3.1414
     "restore on level up of any combat skill" rule), and both sanitizers
     clamped to [0,100] while refusing nothing -- DECREASES INCLUDED.  So
     alternating the reported level up, down, up was an unbounded, unrated,
     on-demand full refill of all three pools, which removes the pool as a rate
     limit on everything that spends it (as of v2.3.2361 that includes the
     contextual lunge's damage leg).  Pinned in grids.test.mjs.

     OMISSION IS A DECREASE TOO, so `prev` is carried forward for a category
     the payload leaves out.  Before this, a payload naming only `sword`
     dropped bow and staff from ps.weaponSkills outright, and the next payload
     that mentioned bow at level 1 read as 0 -> 1 and re-armed the restore --
     the same refill through a side door, which a level-only floor would not
     have closed.

     LEVEL ONLY.  xp legitimately falls (awardWeaponXp subtracts the
     requirement on a level-up and zeroes it at the cap), so flooring it would
     freeze every capped track at its last pre-cap value.

     This is the rule the T1 stat loop below has enforced since v2.3.1634
     (`if (payload[s] < (ps[s] || 0)) continue;` -- "T1 stats only grow"), and
     the join paths call these with no `prev` on purpose: stored-wins already
     ran there, and a first connect has nothing to be monotonic against. */
  _sanitizeWeaponSkills(src, prev) {
    const out = {};
    const _p = (prev && typeof prev === 'object') ? prev : null;
    const _src = (src && typeof src === 'object') ? src : null;
    if (!_src && !_p) return out;
    for (const cat of WEAPON_SKILL_CATS) {
      const was = _p && _p[cat];
      const floor = (was && typeof was === 'object')
        ? Math.max(0, Math.min(100, Math.floor(Number(was.level) || 0))) : 0;
      const s = _src && _src[cat];
      if (!s || typeof s !== 'object') {
        if (was && typeof was === 'object') {
          out[cat] = { level: floor, xp: Math.max(0, Math.min(1e8, Number(was.xp) || 0)) };
        }
        continue;
      }
      out[cat] = {
        level: Math.max(floor, Math.max(0, Math.min(100, Math.floor(Number(s.level) || 0)))),
        xp: Math.max(0, Math.min(1e8, Number(s.xp) || 0)),
      };
    }
    return out;
  },
  _sanitizeWeaponUnspent(src) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const cat of WEAPON_SKILL_CATS) {
      if (typeof src[cat] === 'number') out[cat] = Math.max(0, Math.min(999, Math.floor(src[cat])));
    }
    return out;
  },
  /* v2.3.2373: monotonic in `level`, the same door and the same argument as
     _sanitizeWeaponSkills above -- a reported defense-level DECREASE re-arms
     the same full pool restore. */
  _sanitizeDefenseSkill(src, prev) {
    const was = (prev && typeof prev === 'object') ? prev : null;
    const floor = was ? Math.max(0, Math.min(100, Math.floor(Number(was.level) || 0))) : 0;
    if (!src || typeof src !== 'object') {
      return { level: floor, xp: was ? Math.max(0, Math.min(1e8, Number(was.xp) || 0)) : 0 };
    }
    return {
      level: Math.max(floor, Math.max(0, Math.min(100, Math.floor(Number(src.level) || 0)))),
      xp: Math.max(0, Math.min(1e8, Number(src.xp) || 0)),
    };
  },
  _sanitizeDefenseSpec(src) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const k of DEFENSE_CHANNEL_KEYS) {
      if (typeof src[k] === 'number') out[k] = Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(src[k])));
    }
    return out;
  },
  // v2.3.1154: HP/Endurance grid sanitizer — [0,50] per channel like the
  // defense grid, PLUS a budget clamp the weapon grids never had:
  // sum(spec) <= the governing stat (points accrue 1/stat-level, and
  // vitality/endurance are server-clamped via _statCap, so INV-26 is
  // ENFORCEABLE here at zero extra trust).  Overspend is truncated in
  // canonical key order, deterministically on both sides.
  _sanitizeGridSpec(src, keys, budget) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    const cap = (typeof budget === 'number') ? Math.max(0, Math.floor(budget)) : Infinity;
    let sum = 0;
    for (const k of keys) {
      if (typeof src[k] !== 'number') continue;
      let v = Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(src[k])));
      if (sum + v > cap) v = Math.max(0, cap - sum);
      out[k] = v;
      sum += v;
    }
    return out;
  },
  // v2.3.1156: grid budget doubled in lockstep with the point-doubling
  // migration (coefficients halved, so 2 pts now buy what 1 did) and
  // capped at the per-skill 200 lifetime pool of the uniform economy.
  _sanitizeHpSpec(src, ps) {
    return this._sanitizeGridSpec(src, HP_CHANNEL_KEYS, ps ? Math.min(200, 2 * (ps.vitality || 0)) : undefined);
  },
  _sanitizeEnduranceSpec(src, ps) {
    return this._sanitizeGridSpec(src, ENDURANCE_CHANNEL_KEYS, ps ? Math.min(200, 2 * (ps.endurance || 0)) : undefined);
  },
  // ═══ v2.3.1451: BENCH-LOCKED T2 — the server-owned accumulator ═══
  //
  // ps.t2Flat holds one permanent flat number per bench-priced channel
  // (the 10 T2_UNITS roles), banked AT SPEND TIME from the benchmark
  // monster of the buyer's level (t2PointValue, data.js).  It is
  // priced HERE, from post-clamp spec diffs, and NOWHERE else:
  // payload.t2Flat is never read — the accumulator feeds the
  // authoritative damage roll AND the anticheat ceiling, so a
  // client-supplied value would raise its own cap (the v2.3.1131
  // forged-godly lesson).  The client predicts with the same helpers
  // and is corrected by every player_state echo.

  // Safe read for every consumption site (combat.js, index.js,
  // _recomputeMaxes below).  Missing shapes read as 0 — never throw.
  // v2.3.1659 (prog3): reads 0 for respecced players — this is THE
  // choke point that retires every banked channel (ironskin,
  // secondwind, thorns, vigor, stamina, recovery, lifeblood, the
  // weapon damage/crit flats) under the combat rebuild.  The doc's
  // "t2Flat ratchet zeroed" invariant is enforced HERE rather than by
  // zeroing storage, so a rollback recovers the real accumulator
  // instead of a replay estimate.  The prog3 anticheat-ceiling branch
  // (combat.js) moves in lockstep by construction: it never reads the
  // accumulator.
  _t2Flat(ps, grid, key) {
    if (ps && ps.prog3) return 0;
    return (ps && ps.t2Flat && ps.t2Flat[grid] && typeof ps.t2Flat[grid][key] === 'number')
      ? ps.t2Flat[grid][key] : 0;
  },
  // Shape-normalize a SERVER-stored accumulator (join adoption of a
  // migrated/live blob; admin-restored snapshots flow through here
  // too).  Merges onto the zeroed shape so every key exists and is a
  // bounded non-negative integer.  10M cap = far above the legit
  // ceiling (100 pts × 86/pt max) but bounds a corrupt snapshot.
  _sanitizeT2Flat(src) {
    const out = emptyT2Flat();
    if (!src || typeof src !== 'object') return out;
    for (const grid of Object.keys(out)) {
      const g = src[grid];
      if (!g || typeof g !== 'object') continue;
      for (const k of Object.keys(out[grid])) {
        const n = Number(g[k]);
        if (Number.isFinite(n) && n > 0) out[grid][k] = Math.min(10000000, Math.round(n));
      }
    }
    return out;
  },
  _t2SpecOf(ps, grid) {
    if (grid === 'sword' || grid === 'bow' || grid === 'staff') return ps.weaponSpecs && ps.weaponSpecs[grid];
    if (grid === 'defense') return ps.defenseSpec;
    if (grid === 'hp') return ps.hpSpec;
    return ps.enduranceSpec;
  },
  // All 30 channel counts in THE canonical order (_clampBuildTotal's
  // walk == T2_BENCH_CANONICAL — one order everywhere or the batch
  // pricing below diverges from the client's prediction).
  _t2SnapshotCounts(ps) {
    const counts = [];
    for (const ch of T2_BENCH_CANONICAL) {
      const spec = this._t2SpecOf(ps, ch.grid);
      const v = (spec && typeof spec[ch.key] === 'number') ? spec[ch.key] : 0;
      counts.push(Math.max(0, Math.min(100, Math.floor(v))));
    }
    return counts;
  },
  // The diff-and-price walk.  oldCounts = the pre-mutation snapshot;
  // ps now carries the POST-sanitize POST-_clampBuildTotal counts, so
  // a point truncated by the budget or the 1000 ceiling never banks
  // value.  Each ADDED point prices at the level it was bought:
  // level = 1 + points placed so far (t2SpendLevel), which ticks +1
  // per point — a batch straddling a 10-point boundary prices its
  // tail at the higher benchmark, exactly like buying one at a time.
  // DECREASES (stale echo, clamp shrinkage — there is no player
  // respec) scale the banked value proportionally: deterministic,
  // and the client applies the same rule to its prediction.
  _t2BenchReprice(ps, oldCounts) {
    if (!ps || !Array.isArray(oldCounts)) return false;
    if (!ps.t2Flat || typeof ps.t2Flat !== 'object') ps.t2Flat = emptyT2Flat();
    const newCounts = this._t2SnapshotCounts(ps);
    let placed = 0;
    for (const c of oldCounts) placed += (c || 0);
    let changed = false;
    for (let i = 0; i < T2_BENCH_CANONICAL.length; i++) {
      const ch = T2_BENCH_CANONICAL[i];
      const oldPts = oldCounts[i] || 0;
      const newPts = newCounts[i] || 0;
      const added = newPts - oldPts;
      if (added > 0) {
        if (ch.role) {
          if (!ps.t2Flat[ch.grid]) ps.t2Flat[ch.grid] = {};
          let v = this._t2Flat(ps, ch.grid, ch.key);
          for (let j = 0; j < added; j++) {
            v += t2PointValue(ch.role, t2BenchLevel(t2SpendLevel(placed)));
            placed++;
          }
          ps.t2Flat[ch.grid][ch.key] = v;
          changed = true;
        } else {
          placed += added; // mechanical points still occupy level slots
        }
      } else if (added < 0) {
        if (ch.role && oldPts > 0) {
          const cur = this._t2Flat(ps, ch.grid, ch.key);
          const next = newPts <= 0 ? 0 : Math.round(cur * newPts / oldPts);
          if (next !== cur) {
            if (!ps.t2Flat[ch.grid]) ps.t2Flat[ch.grid] = {};
            ps.t2Flat[ch.grid][ch.key] = next;
            changed = true;
          }
        }
        placed += added;
      }
    }
    return changed;
  },

  // Grid channel multipliers, mirrored in src/data/gameSystems.js.
  // v2.3.1345 (owner round 2): ACCELERATING FLATS — cumulative value
  // UNIT·p·(p+1) via the shared t2Accel (data.js; the client mirrors in
  // gameSystems.js).  Recovery is a flat per-heal bonus, deliberately
  // still NOT on the melee-lifesteal refund; Evasion's counter rate
  // lives in combat.js's accumulator (t2CounterRate).
  // v2.3.1451: the four FLAT pool helpers now read the bench-locked
  // accumulator instead of t2Accel — same call sites, new source of
  // truth.  Conditioning (mechanical) and Evasion (counter) are
  // deliberately unchanged.
  _vigorFlat(ps) {
    return this._t2Flat(ps, 'hp', 'vigor');
  },
  _recoveryFlat(ps) {
    return this._t2Flat(ps, 'hp', 'recovery');
  },
  _recoveryMult() { return 1; }, // legacy shape for stale readers
  _staminaFlat(ps) {
    return this._t2Flat(ps, 'endurance', 'stamina');
  },
  _conditioningFlat(ps) {
    if (ps && ps.prog3) return 0; // v2.3.1659: channel dropped under prog3
    return Math.floor(Math.min(100, ((ps && ps.enduranceSpec && ps.enduranceSpec.conditioning) || 0)) / 2);
  },
  _evasionDodge(ps) {
    if (ps && ps.prog3) return 0; // v2.3.1659: dodge is the allocated stat now
    return t2CounterRate((ps && ps.enduranceSpec && ps.enduranceSpec.evasion) || 0);
  },
  _lifebloodFlat(ps) {
    return this._t2Flat(ps, 'hp', 'lifeblood');
  },
  // Mirror of the WCH clamp in _handleStatsUpdate, factored out so the join /
  // migration paths apply the SAME [0,99] channel clamp (weaponSpecs feeds the
  // authoritative damage roll, so it can't be stored raw from a join payload).
  _sanitizeWeaponSpecs(src) {
    const WCH = {
      sword: ['edge', 'precision', 'executioner', 'tempo', 'cleave'],
      bow:   ['drawPower', 'marksmanship', 'headshot', 'piercing', 'longshot'],
      staff: ['spellPower', 'overload', 'detonation', 'attunement', 'focus'],
    };
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const cat of Object.keys(WCH)) {
      const s = src[cat];
      if (!s || typeof s !== 'object') continue;
      out[cat] = {};
      for (const k of WCH[cat]) {
        if (typeof s[k] === 'number') out[cat][k] = Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(s[k])));
      }
    }
    return out;
  },

  // Apply stats_update payload to playerState.  Client sends after
  // every recalcDerived (BroTown.jsx mutation sites listed in the plan).
  // Clamps current hp to the new maxHp so re-derives that shrink the
  // pool don't leave hp > maxHp.
  // ═══ Stat validation (clamp raw stats to per-level cap) ═══
  //
  // Without this, a client could push stats_update { maxHp: 99999 } and
  // the worker would believe it -- effectively giving themselves an
  // infinite HP bar.  We close this by tracking the 10 raw stats
  // (vit / end / mind / power / etc.) ourselves, clamping each to a
  // per-level cap, and computing maxHp / maxStamina / maxMana from the
  // formulas in src/data/gameSystems.js (calcMaxHp / Stam / Mana).
  //
  // Cap formula: level * 10 + 20.  Each level grants 5 T2 stat points
  // (one stat could legitimately reach level*5+1 just from T2), plus
  // T1 use-trained increments, plus amulet stat bonuses.  level*10+20
  // is ~2x the realistic per-stat ceiling -- generous enough for legit
  // play (preserves T1 + amulet contributions), tight enough to block
  // R.vit = 99999 cheats.
  //
  // Client's pushed maxHp / maxStamina / maxMana are IGNORED -- the
  // worker computes its own from the clamped raw stats.
  _statCap(level) {
    return Math.max(20, (level || 1) * 10 + 20);
  },

  _clampStat(value, level) {
    const cap = this._statCap(level);
    return Math.max(0, Math.min(cap, Math.floor(value || 0)));
  },

  _calcMaxHp(level, vitality) {
    // v2.3.910: flat per-combat-level HP 12 -> 2.5 (mirrors the client
    // HP_PER_COMBAT_LEVEL in gameSystems.js) because combat level now climbs
    // ~5x faster -- it is the sum of the build-skill levels.
    return Math.floor(100 + ((level || 1) - 1) * 2.5 + (vitality || 0) * 10);
  },

  // RETIRED v2.3.1697 -- nothing calls this any more.
  //
  // Owner: "It shouldn't add max hp contribution anymore, just surface real
  // damage mitigation -- that was an earlier build where armor increased hp,
  // it doesn't anymore."  v2.3.1679 gave worn armor genuine per-hit damage
  // reduction (_armorDrMult, combat.js), which made the Phase-1 flat-HP fold
  // a SECOND, invisible payout for the same item: a chest piece was both a
  // bigger health bar and a mitigation stat, and the health bar half is what
  // made "armor" read as a number going up instead of a thing you put on.
  // The fold is gone from _recomputeMaxes (and from _prog3Recompute, and from
  // the client's recalcDerived) -- existing players LOSE that HP, which is
  // the intended correction, not a regression.
  //
  // Left defined rather than deleted so the old formula stays legible next to
  // the mirror that replaced it (src/data/gameSystems.js getArmorDrPct) and
  // so a future audit of an old rpg blob's maxHp can reproduce what it used
  // to be.  Do NOT re-wire it into a pool: mitigation is armor's whole job now.
  //
  // Historical note: mirrored getArmorHp() in src/data/gameSystems.js per
  // docs/specs/t1-t2-stat-redesign-server.md.  Phase 1 moved armor from
  // damage-reduction (def) to flat-HP; tierMult was clamped to a defensive
  // ceiling (8) so a forged-shape armor with `tierMult: 999` couldn't
  // inflate maxHp out of bounds.
  _armorHp(armor, vitality) {
    if (!armor) return 0;
    const ARMOR_HP_BASE = 20;
    const ARMOR_TIER_MULT_CAP = 8;  // legit armor tops out around 6×
    const tmRaw = (typeof armor.tierMult === 'number' && armor.tierMult > 0) ? armor.tierMult : 1.0;
    const tm = Math.min(ARMOR_TIER_MULT_CAP, tmRaw);
    return Math.floor(ARMOR_HP_BASE * tm * (1 + (vitality || 0) * 0.01));
  },

  _calcMaxStamina(endurance) {
    return Math.floor(100 + (endurance || 0) * 3);
  },

  _calcMaxMana(mind) {
    return Math.floor(100 + (mind || 0) * 3.5);
  },

  _recomputeMaxes(ps) {
    if (!ps) return;
    // v2.3.1659 (prog3): respecced players derive level + every pool
    // from the trained-skill track (prog3.js _prog3Recompute — level =
    // Σ trained levels cap 300, hp/stamina from the allocated stats,
    // mana from Magic level).  The legacy math below keeps serving any
    // blob the prog3 adoption couldn't produce (fail-open safety).
    if (ps.prog3) return this._prog3Recompute(ps);
    // v2.3.910: combat level was DERIVED as the sum of the use-trained
    // build-skill levels, clamped to 500 (replacing the old
    // 5-build-point gate; v2.3.1138 added defenseSkill as the 6th).
    // v2.3.1342: level = total T2 points PLACED, cap 1000 (owner
    // directive 2026-07-16: every point spent = +1 combat level, so
    // every level-up is a bought power gain; max level 1000 =
    // COMBAT_BUILD_CEILING).  computeBuildTotal (migrations.js) is the
    // one summation, shared with migration v8 'level-is-build' and
    // mirrored by recalcDerived on the client behind caps.t2simple.
    // Trust posture unchanged: specs are client-reported-but-clamped
    // ([0,100]/channel + the 1000 ceiling via the sanitizers), the
    // same known-loose class as weaponSkills — a forged claim buys
    // bounded level, tightens when training moves fully server-side.
    // The +1: fresh characters are level 1 (RPG floor), and the FIRST
    // point spent must be +1 level like every other — level = points
    // alone made point #1 a dud (1 -> 1), caught by the QA rig.  The
    // cap instead lands on point #1000 (build complete, level already
    // maxed) — the far lesser dud.
    xpSet(ps, 'level', Math.min(1000, 1 + computeBuildTotal(ps)), 'build_level');   /* v2.3.5289: the experience door */
    const lvl = ps.level;
    const oldMaxHp = ps.maxHp || 100;
    const oldMaxStam = ps.maxStamina || 100;
    const oldMaxMana = ps.maxMana || 100;
    // v2.3.1154: HP-grid Vigor and Endurance-grid Stamina adjust the
    // pools.  Mirrors recalcDerived on the client.
    // v2.3.1343: Vigor is FLAT +10 HP/pt (kid-simple reprice) — it no
    // longer multiplies armor HP (deliberate simplification).
    // v2.3.1697: ...and armor no longer contributes HP AT ALL (owner
    // directive).  Since v2.3.1679 worn armor is real per-hit damage
    // reduction (_armorDrMult); paying it out as maxHp as well was the
    // earlier build's mechanic left running underneath the new one.
    // Client mirror: recalcDerived in src/data/gameSystems.js dropped the
    // same term in the same version.  Deploy order is safe either way —
    // maxHp is server-computed and echoed in player_state, and the echo is
    // the tiebreaker (handoff rule 20), so no caps flag is needed.
    ps.maxHp = Math.floor(this._calcMaxHp(lvl, ps.vitality || 0) + this._vigorFlat(ps));
    ps.maxStamina = Math.floor(this._calcMaxStamina(ps.endurance || 0) + this._staminaFlat(ps)); // v2.3.1345: flat
    ps.maxMana = this._calcMaxMana(ps.mind || 0);
    // Clamp current values into the new ranges.
    if (typeof ps.hp !== 'number') this._hpSet(ps, ps.maxHp, 'maxes_unset');
    this._hpSet(ps, Math.min(ps.hp, ps.maxHp), 'maxes_clamp'); /* v2.3.4820: the life door */
    if (typeof ps.stamina !== 'number') ps.stamina = ps.maxStamina;
    ps.stamina = Math.min(ps.stamina, ps.maxStamina);
    if (typeof ps.mana !== 'number') ps.mana = ps.maxMana;
    ps.mana = Math.min(ps.mana, ps.maxMana);
  },

  _handleStatsUpdate(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    const lvl = ps.level || 1;
    // v2.3.1158: mutation gate.  This handler used to _saveRpg AND echo
    // player_state unconditionally, so a client re-sending identical
    // stats (or a stale pre-1156 client disagreeing about derived
    // values) turned every stats_update into a storage put + a full
    // echo — the amplification behind the live "coins flashing / panels
    // thrashing" playtest report.  Snapshot every field this handler
    // can store; persist + echo at the tail ONLY when one changed.
    // v2.3.1451: bench-locked pricing — capture the PRE-mutation
    // channel counts before any sanitizer touches ps; the reprice
    // walk after _clampBuildTotal diffs against these, so only
    // points that SURVIVED every clamp bank value.  A missing
    // accumulator (blob whose v9 migration fail-opened, or a state
    // built by an exotic path) heals here from the still-old specs
    // — replaying AFTER ingestion would mis-price the incoming
    // points at replay estimates instead of today's benchmark.
    if (!ps.t2Flat || typeof ps.t2Flat !== 'object') ps.t2Flat = t2ReplayFlat(ps);
    const _t2Old = this._t2SnapshotCounts(ps);
    const relevantSig = () => JSON.stringify([
      ps.power, ps.vitality, ps.endurance, ps.agility, ps.mind,
      ps.weaponSpecs, ps.weaponSkills, ps.weaponUnspent,
      ps.defenseSkill, ps.defenseUnspent, ps.defenseSpec,
      ps.hpSpec, ps.hpUnspent, ps.enduranceSpec, ps.enduranceUnspent,
      ps.armor, ps.legsArmor, /* v2.3.1701: a legs-only swap must persist + echo */
      ps.def, ps.amuletHpRegen, ps.amuletStaminaRegen,
      ps.t2Flat, // v2.3.1451: accumulator mutations must persist + echo
    ]);
    const preSig = relevantSig();
    // Raw stats: accept client value, clamp to bounds.  T1 stats use
    // the per-level cap (max(20, level*10+20)) since they grow via
    // use-training.  Server computes its own pool maxes from these and
    // ignores any maxHp / maxStamina / maxMana the client tries to push.
    // v2.3.1155: the retired T2 stats are IGNORED, not rejected — old
    // clients keep sending the five keys in every stats_update, and
    // dropping the message would break their T1 syncs too.  They are
    // simply never stored (the strip-retired-t2 migration cleaned the
    // blobs; nothing re-injects them).
    const T1_STATS = ['power', 'vitality', 'endurance', 'agility', 'mind'];
    let statsChanged = false;
    /* v2.3.1659 (prog3): the T1 stats are dead inputs for respecced
       players (every consumer branches to the trained/allocated track)
       but they stay STORED for rollback — and this loop would now
       CORRUPT them: _statCap reads ps.level, which prog3 shrinks from
       the 1..1000 points-placed scale to 3..300, so the next client
       re-report of a legitimately-large stored stat would clamp it
       down and _saveRpg the loss.  Freeze them instead: skip the whole
       loop under prog3. */
    for (const s of (ps.prog3 ? [] : T1_STATS)) {
      if (typeof payload[s] === 'number') {
        const clamped = this._clampStat(payload[s], lvl);
        /* v2.3.1624: a reported 0 against a stored non-zero is the
           "I don't know this value" signal from a client that has no
           copy -- NOT a real stat change.  T1 stats only grow (use-
           training); nothing in the game lowers one to 0.  The real
           character restart deletes playerState outright
           (persistence.js _handleCharacterReset), so this handler
           early-returns on !ps there and can never block a legitimate
           reset.
           This guards the deploy window rule 19/20 leaves open: the
           worker echoing these stats (v2.3.1624, persistence.js) only
           helps a client that has SHIPPED the matching adopt block, and
           Pages/worker deploy independently -- an old cached client
           meeting a new worker would still report 0 and wipe the
           character without this.  Deletable once every client in
           production adopts the echo; until then it is the belt to the
           echo's braces.

           v2.3.1634: widened from "reported 0" to "reported BELOW the
           stored value", because 0 was never the only harmful number.
           A client with no copy starts at 0 and use-trains from there
           (combatHelpers.js `R[stat] = (R[stat]||0)+1` is ungated), so
           its FIRST trained point reports 1 against a stored 47 -- the
           zero-guard waves that through and 46 points are gone. Same
           wipe, one tick later. This is what the comment above already
           asserts as invariant ("T1 stats only grow"), now actually
           enforced.
           Compared against the RAW reported value, not the clamped one,
           on purpose: if the per-level cap ever falls below a stored
           stat, `clamped` is legitimately lower than `ps[s]` and that
           clamp must still land. Only a client CLAIMING less than the
           server holds is refused. */
        if (payload[s] < (ps[s] || 0)) continue;
        if (ps[s] !== clamped) {
          ps[s] = clamped;
          statsChanged = true;
        }
      }
    }
    // v2.3.912: per-weapon-category build channels.  Client-trusted-but-clamped
    // (same posture as the T1 stats above): copy the known channel keys per
    // category, each clamped to [0,99] (mirror WEAPON_CHANNEL_CAP), so the
    // damage + crit channels in _computeAttackDamage are server-authoritative.
    if (payload.weaponSpecs && typeof payload.weaponSpecs === 'object') {
      const WCH = {
        sword: ['edge', 'precision', 'executioner', 'tempo', 'cleave'],
        bow:   ['drawPower', 'marksmanship', 'headshot', 'piercing', 'longshot'],
        staff: ['spellPower', 'overload', 'detonation', 'attunement', 'focus'],
      };
      if (!ps.weaponSpecs) ps.weaponSpecs = {};
      for (const cat of Object.keys(WCH)) {
        const src = payload.weaponSpecs[cat];
        if (!src || typeof src !== 'object') continue;
        if (!ps.weaponSpecs[cat]) ps.weaponSpecs[cat] = {};
        for (const k of WCH[cat]) {
          if (typeof src[k] === 'number') {
            const c = Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(src[k]))); // v2.3.1156: 99 -> 100
            if (ps.weaponSpecs[cat][k] !== c) { ps.weaponSpecs[cat][k] = c; statsChanged = true; }
          }
        }
      }
    }
    // v2.3.1021: weapon/defense SKILL TRACK (level / xp / unspent points and
    // the defense channels).  Pure persistence -- client-trained, the server
    // just stores the reported value (sanitized) so it survives reconnect.
    // These don't feed _recomputeMaxes, so they don't toggle statsChanged
    // (no pool refill); _saveRpg below persists them regardless.
    /* v2.3.1414 (owner: "make all combat resources restore on level up
       of any combat skill").  The skill tracks are client-trained; the
       server LEARNS of a level-up right here, when the reported level
       exceeds its stored one.  Full-restore hp/stamina/mana on any
       increase — the client does the same locally at award time
       (awardWeaponXp/awardDefenseXp), so the bars fill instantly and
       this makes it authoritative.  Level DECREASES (sanitizer clamps,
       stale reconnect echoes) never trigger it, and the restore itself
       is capped at the maxes, so the forgeable-report class stays as
       harmless as the skill fields themselves (v2.3.1021 posture).

       v2.3.2373: THAT LAST SENTENCE WAS FALSE, AND IT IS THE REASON THE
       STAMINA POOL WAS NOT A RATE LIMIT.  A decrease did not trigger the
       restore, but nothing REFUSED one either -- both sanitizers clamped
       to [0,100] and stored whatever arrived, downwards included -- so
       reporting level 40, then 39, then 40 fired this block on every
       third message.  That is an on-demand full refill of hp, stamina
       AND mana, with no cost and no rate limit, which takes the pool out
       as a bound on everything that spends it (the stamina abilities,
       and as of v2.3.2361 the contextual lunge's damage leg).  Both
       sanitizers are MONOTONIC in `level` now, so a decrease cannot land
       and therefore cannot be re-reported as an increase.  The restore
       itself is unchanged.  Pinned in grids.test.mjs. */
    /* v2.3.4380: UNDER PROG3 THESE TWO TRACKS ARE FROZEN, AND THEIR RISE IS
       NO LONGER A FULL HEAL.  The honest page stopped training them at
       v2.3.1660 (awardWeaponXp and awardDefenseXp return early under
       prog3Live: XP is the worker's own, _prog3AwardXp), so on a prog3
       character -- every live one -- a reported weapon or defence level one
       higher is always forged.  It still filled hp, stamina and mana here,
       at a moment the page chose: up to about 400 free full heals a
       character (100 levels each of sword, bow, staff and defence), in the
       middle of a duel or of No man's land.  v2.3.2373 closed the up-down
       form; this is the climb.  Found by the state-machine sweep
       (2026-11-03, S3-24).
       The reported LEVEL is ignored too, not just its heal ("frozen for
       rollback", as the T1 stats above since v2.3.1659): nothing live reads
       these tracks under prog3, but a rolled-back worker reads them as the
       character's power, and prog3FromLegacy (join.js boundary heal) mints
       trained levels and points from them.  A forged climb stored here
       would wait for either.  An honest prog3 page re-sends what the
       worker echoed, so it notices nothing.  Not a _testMode check: the
       heal mid-duel is a check that protects OTHER players (CLAUDE.md
       section 5), and the Test panel's level buttons set prog3 levels on
       the worker, never these tracks.  `skillfreeze: false` in the live
       flags stores the reports and restores on a rise, as before. */
    const _skillFrozen = !!ps.prog3 && !this._skillFreezeOff();
    let _skillLeveledUp = false;
    if (!_skillFrozen && payload.weaponSkills && typeof payload.weaponSkills === 'object') {
      const _oldWs = ps.weaponSkills || {};
      /* v2.3.2373: the stored track is the FLOOR -- see the sanitizer.  Without
         it a reported decrease landed, and the very next report of the original
         level read as a level-up and full-restored all three pools. */
      ps.weaponSkills = this._sanitizeWeaponSkills(payload.weaponSkills, _oldWs);
      for (const cat of Object.keys(ps.weaponSkills)) {
        const nl = (ps.weaponSkills[cat] && ps.weaponSkills[cat].level) || 0;
        const ol = (_oldWs[cat] && _oldWs[cat].level) || 0;
        if (nl > ol) _skillLeveledUp = true;
      }
    }
    if (payload.weaponUnspent && typeof payload.weaponUnspent === 'object') {
      ps.weaponUnspent = this._sanitizeWeaponUnspent(payload.weaponUnspent);
    }
    if (!_skillFrozen && payload.defenseSkill && typeof payload.defenseSkill === 'object') {
      const _oldDl = (ps.defenseSkill && ps.defenseSkill.level) || 0;
      ps.defenseSkill = this._sanitizeDefenseSkill(payload.defenseSkill, ps.defenseSkill); // v2.3.2373: monotonic
      if (((ps.defenseSkill && ps.defenseSkill.level) || 0) > _oldDl) _skillLeveledUp = true;
    }
    if (_skillLeveledUp) {
      if (typeof ps.maxHp === 'number') this._hpSet(ps, ps.maxHp, 'skill_level_up');
      if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
      if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
      this._queuePlayerStateFlush(session.id);
    }
    if (typeof payload.defenseUnspent === 'number') {
      ps.defenseUnspent = Math.max(0, Math.min(999, Math.floor(payload.defenseUnspent)));
    }
    if (payload.defenseSpec && typeof payload.defenseSpec === 'object') {
      ps.defenseSpec = this._sanitizeDefenseSpec(payload.defenseSpec);
    }
    // v2.3.1154: HP/Endurance grid track.  Same client-trained-but-
    // clamped posture as weaponSpecs, plus the grid budget clamp
    // (sum <= governing stat; see _sanitizeGridSpec).  UNLIKE the
    // v2.3.1021 store-and-echo fields these FLIP statsChanged: vigor
    // and stamina feed _recomputeMaxes, so a spend must recompute the
    // pools the same tick it lands.
    if (payload.hpSpec && typeof payload.hpSpec === 'object') {
      const next = this._sanitizeHpSpec(payload.hpSpec, ps);
      if (JSON.stringify(next) !== JSON.stringify(ps.hpSpec || {})) {
        ps.hpSpec = next;
        statsChanged = true;
      }
    }
    if (typeof payload.hpUnspent === 'number') {
      ps.hpUnspent = Math.max(0, Math.min(999, Math.floor(payload.hpUnspent)));
    }
    if (payload.enduranceSpec && typeof payload.enduranceSpec === 'object') {
      const next = this._sanitizeEnduranceSpec(payload.enduranceSpec, ps);
      if (JSON.stringify(next) !== JSON.stringify(ps.enduranceSpec || {})) {
        ps.enduranceSpec = next;
        statsChanged = true;
      }
    }
    if (typeof payload.enduranceUnspent === 'number') {
      ps.enduranceUnspent = Math.max(0, Math.min(999, Math.floor(payload.enduranceUnspent)));
    }
    // v2.3.1157: the 1000-point combat ceiling — after every per-grid
    // clamp above, truncate whatever pushes the TOTAL allocation past
    // the line (canonical grid order; see _clampBuildTotal).
    // v2.3.1158: whenever any spec/skill input arrived, recompute every
    // unspent pool to the canonical earned-minus-spent (the migration-v7
    // formula, shared via computeCanonicalPools).  Before this, points
    // truncated by the grid-budget clamp or the ceiling above simply
    // VANISHED until the next reconnect re-ran v7 — mid-session the
    // client displayed pools the server no longer agreed with (the
    // "points aren't updating" playtest report).  This also makes the
    // client-reported *Unspent stores above advisory: pools are derived
    // state, and the server derives them.
    if (payload.weaponSpecs || payload.defenseSpec || payload.hpSpec || payload.enduranceSpec) {
      this._clampBuildTotal(ps);
      // v2.3.1451: price the surviving diff.  Strictly AFTER the
      // ceiling clamp above — a point _clampBuildTotal truncated
      // never happened, so it must never bank value.  Flips
      // statsChanged because vigor/stamina flats feed
      // _recomputeMaxes below.
      if (this._t2BenchReprice(ps, _t2Old)) statsChanged = true;
    }
    if (payload.weaponSpecs || payload.weaponSkills || payload.defenseSpec || payload.defenseSkill
        || payload.hpSpec || payload.enduranceSpec || statsChanged) {
      computeCanonicalPools(ps);
    }
    // Armor swap routes through stats_update (not equip_request) because
    // the armorStash the popup swaps against is the CLIENT's and it
    // mutates it locally before pushing.  (v2.3.2523 gave the server its
    // own armorStash -- gearstash.js -- but only as a holder of record
    // for the store; the client still owns the equip flow below, and
    // nothing here reads or writes the server's copy.)  Worker accepts
    // the new armor object (or
    // null on unequip), clamps tierMult defensively, recomputes maxHp.
    // Without this, the worker's ps.armor stays stale, its echoed
    // player_state re-applies the old armor on the client, and the
    // local unequip silently undoes itself.
    /* ═══ v2.3.2535: NAMING A PIECE BEATS DESCRIBING ONE ═══
       `armorRef` is a bare id (or null to unequip).  Nothing else travels
       with it, so there is no blob on the wire to inflate: the piece that
       gets equipped is the server's OWN copy of what it minted
       (gearprov.js _gearProvPieceByRef).  An id that names nothing this
       player owns in this slot is a REFUSAL -- the currently worn piece
       stays -- and deliberately NOT a fall-through to whatever else was in
       the payload, which would make the whole path decorative.

       The describe path below is untouched and still runs for everything
       the server cannot prove, which is every piece minted before
       v2.3.2534.  Gated the other way round from usual: the SERVER accepts
       both shapes whichever client it is talking to, and the CLIENT sends
       the ref only when `caps.gearRef` says the worker understands it
       (rule 19).  Old client + new worker: the object arrives and is
       handled exactly as before.  New client + old worker: the flag is
       absent, the client keeps sending the object, and `armorRef` never
       leaves the browser. */
    let _armorHandled = false;
    if ('armorRef' in payload) {
      _armorHandled = true;
      const _ref = payload.armorRef;
      if (_ref === null) {
        this._gridsApplyArmor(session, ps, 'armor', null) && (statsChanged = true);
      } else {
        const _piece = this._gearProvPieceByRef(session.id, 'armor', _ref);
        /* A miss keeps the current piece.  The echo that follows snaps the
           client's own list back, which is the same self-correction the
           threat gear-lock and the defence-point gate already rely on. */
        if (_piece && this._gridsApplyArmor(session, ps, 'armor', _piece)) statsChanged = true;
      }
    }
    if (!_armorHandled && 'armor' in payload) {
      const incoming = payload.armor;
      let newArmor = null;
      if (incoming && typeof incoming === 'object' && incoming.name !== 'Leather Armor') {
        // Shallow copy + clamp tierMult to 8.  v2.3.1697: the cap used to
        // mirror _armorHp's (stop a forged tierMult: 999 inflating maxHp);
        // now that armor pays out as mitigation instead, it mirrors
        // _armorDrMult's identical ×8 clamp — same ceiling, and the DR cap
        // (75%) still sits above it as the last word.  Keep the two in step.
        // Leather Armor rejected outright per v2.3.249 removal.
        /* ═══ v2.3.2534: THE EQUIP CLAIM IS RESOLVED, NOT COPIED ═══
           This is the inbound path that actually feeds the damage-reduction
           maths, so it is the one that matters -- and it is the shape of
           #643's `_sv` finding: a mark stripped from the selector and not
           from the path that counted.  _gearProvResolve strips BOTH `gid`
           and `prov` from the claim before anything reads them, then either
           rebuilds the piece from the ledger row that id names (rule 16 --
           the server's own copy, so a forged gid on an inflated plate hands
           back the modest plate that was actually minted) or marks the
           claim `legacy` and keeps the existing clamp.
           The clamp is unchanged and still runs on everything that is not a
           ledger hit; a ledger row was clamped when it was minted.
           PR 2 of this lane retires the describe-a-piece form entirely in
           favour of naming one -- this version only labels it. */
        newArmor = this._gearProvResolve(session.id, 'armor', incoming, (g) => {
          const o = { ...g };
          if (typeof o.tierMult === 'number') o.tierMult = Math.max(0, Math.min(8, o.tierMult));
          return o;
        });
      }
      /* v2.3.2535: the compare + the two gates + the assign now live in
         _gridsApplyArmor, shared with the ref lane above.  Hoisted rather
         than copied so the describe path and the name path cannot drift
         into gating differently -- which is the bug shape that would let
         the new lane skip the defence-point check nobody re-read. */
      /* v2.3.5715 (gearheld, gearstash.js): a described piece the worker
         does not hold is not worn; what is worn stays, sent back */
      if (newArmor && this._gearHeldOn && this._gearHeldOn() && !this._gearHeld(ps, 'armor', newArmor)) this._gearHeldRefuse(session);
      else if (this._gridsApplyArmor(session, ps, 'armor', newArmor)) statsChanged = true;
    }
    /* ═══ v2.3.1701: THE LEGS SLOT RIDES THE SAME LANE ═══
       `ps.legsArmor` has existed since v2.3.1679 (it is half of
       _armorDrMult) and had NO client→server route at all: the worker could
       only ever grant it, never learn that the player equipped one.  So a
       quest greave sitting in the bag could never become a worn greave that
       actually reduced damage.  Same shape as the armor block above,
       deliberately — same ×8 tierMult clamp (the DR cap is still the last
       word), same defense-point gate (_prog3EquipOk's 'armor' slot covers
       both body pieces, gear.js), same threat gear-lock, and the same
       "reject = keep the old piece, the echo snaps the client back".
       ABSENT means "no opinion", never "take it off": the field is only sent
       by the legs flows (equipActions.js syncArmorChange opts.legs), so a
       client that has not learned its legs piece cannot wipe it. */
    /* v2.3.2535: the legs slot gets the same ref lane, same rules. */
    let _legsHandled = false;
    if ('legsArmorRef' in payload) {
      _legsHandled = true;
      const _refL = payload.legsArmorRef;
      if (_refL === null) {
        this._gridsApplyArmor(session, ps, 'legsArmor', null) && (statsChanged = true);
      } else {
        const _pieceL = this._gearProvPieceByRef(session.id, 'legsArmor', _refL);
        if (_pieceL && this._gridsApplyArmor(session, ps, 'legsArmor', _pieceL)) statsChanged = true;
      }
    }
    if (!_legsHandled && 'legsArmor' in payload) {
      const incomingL = payload.legsArmor;
      let newLegs = null;
      if (incomingL && typeof incomingL === 'object') {
        /* v2.3.2534: same resolve as the chest piece above, same reasons. */
        newLegs = this._gearProvResolve(session.id, 'legsArmor', incomingL, (g) => {
          const o = { ...g };
          if (typeof o.tierMult === 'number') o.tierMult = Math.max(0, Math.min(8, o.tierMult));
          return o;
        });
      }
      /* v2.3.5715: the same gate (gearheld) */
      if (newLegs && this._gearHeldOn && this._gearHeldOn() && !this._gearHeld(ps, 'legsArmor', newLegs)) this._gearHeldRefuse(session);
      else if (this._gridsApplyArmor(session, ps, 'legsArmor', newLegs)) statsChanged = true;
    }
    if (statsChanged) {
      // v2.3.910: stats grew -> derived combat level may have risen; refill
      // pools on a gain so a level-up restores HP/stamina/mana as before.
      const prevLevel = ps.level || 1;
      this._recomputeMaxes(ps);
      if ((ps.level || 1) > prevLevel) {
        if (typeof ps.maxHp === 'number') this._hpSet(ps, ps.maxHp, 'stats_level_up');
        if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
        if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
      }
    }
    // Session-only equipment-derived values flow from client but are
    // capped to per-level bounds.  Without a cap, a cheater can push
    // def: 999999 and take 1 damage forever (since _applyDamage's
    // `max(1, ceil(r - def * 0.3))` floors at 1).  Same risk for
    // amulet regen mults (60k HP/regen tick).
    //
    // def cap: max armor tier mult is 5 + endurance contribution. At
    // level N, max endurance = level*10+20, contributing 0.5x.  Max
    // armor.tierMult = 5, contributing 3x.  So legit max def = (level*10+20)*0.5 + 15.
    // Cap at 4x that to leave headroom for unknown equipment additions.
    const defCap = lvl * 20 + 100;
    if (typeof payload.def === 'number') {
      ps.def = Math.max(0, Math.min(defCap, payload.def));
    }
    // Amulet regen mults are percentages.  Real amulets cap around 30%
    // per tier; 100% is double, well above any realistic stack.
    // v2.3.3536: the phone's claims, read by the regen tick only under
    // `amuletregen: false` (staminaregen.js works the bonus out from the
    // amulet the worker holds).
    if (typeof payload.amuletHpRegen === 'number') {
      ps.amuletHpRegen = Math.max(0, Math.min(100, payload.amuletHpRegen));
    }
    if (typeof payload.amuletStaminaRegen === 'number') {
      ps.amuletStaminaRegen = Math.max(0, Math.min(100, payload.amuletStaminaRegen));
    }
    // v2.3.1158: persist + echo ONLY on real mutation (see preSig at the
    // top).  A no-op stats_update — identical re-send, stale-client
    // disagreement about server-derived values — gets silence, not a
    // full player_state echo, so client/server skew can no longer
    // self-amplify into a visible sync storm.
    if (statsChanged || relevantSig() !== preSig) {
      /* v2.3.3274: at the player's pace (flood.js _saveRpgPaced) -- a defence
         of 10, 11, 10, 11 ... wrote a row a message */
      this._saveRpgPaced(session.id, ps);
      const ws = this._wsBySessionId(session.id);
      if (ws) this._sendPlayerState(ws, session.id);
    }
  },
};
