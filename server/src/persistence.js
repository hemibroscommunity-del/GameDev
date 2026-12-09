/* ═══ v2.3.1172 (P4 decomposition): PERSISTENCE CORE extracted from
 * index.js ═══
 *
 * Behavior-frozen move of the rpg-blob load/save pair and the
 * player_state emit path out of the GameRoom class body (same mixin
 * pattern as market.js).  These are the most-called methods in the
 * room -- every system persists through _saveRpg and echoes through
 * _sendPlayerState via `this` -- so the move changes no call site.
 *
 * Load-bearing invariants preserved verbatim:
 *   - _saveRpg writes the blob from a FIXED field list (handoff rule
 *     1): any field not listed is silently dropped on the next save.
 *     _v = RPG_SCHEMA_VERSION is the one blessed exception.
 *     v2.3.5083: and `_econ`, the second (migrations.js ECON).
 *   - _loadRpg runs the v2.3.1152 migration registry, re-putting a
 *     changed blob exactly once (fail-open).
 *   - _sendPlayerState is protocol-versioned: v2 sessions get a
 *     field-level delta against session.lastPlayerStateSent (skip on
 *     zero changes); v1 gets the full snapshot every time.
 * The identity pair (_phraseHash/_verifyJoinAuth) and the join
 * bootstrap stay in index.js -- they belong to the join slice. */

import { RPG_SCHEMA_VERSION, runRpgMigrations, healLifeSkills, econClean } from './migrations.js';
import { gearStashCap, gearStashKeepCap } from './gearstash.js';   /* v2.3.5703: + the cuts' cap */
import { cleanApOnce } from './inbox.js';   /* v2.3.3488: the once-a-character prize marks */
import { revealPublic, revealPublicList } from './revealbag.js';   /* v2.3.4012: a piece waiting in the bag goes out without its grade */
import { bagEconOwn } from './bag.js';   /* v2.3.5084: the bag door's counts reach the record they belong on */
import { econResetBook } from './econcard.js';   /* v2.3.5093: a restart booked for the owner's economy card */
import { GONE_KEY, GONE_V, goneAdd } from './worldsum.js';   /* v2.3.5285: a restart's character booked for the world's sum */
import { resetBookOn } from './playerrestore.js';   /* v2.3.5285: its switch, `resetbook` (v2.3.6000: ON by default, card CS) */
import { FIGHT_WORDS } from './fightlock.js';   /* v2.3.5719: the restart's fight refusal says what the other fight refusals say */

/* ═══ v2.3.5719 (card SEC PR 20): A CHARACTER RESTART STARTS FROM NOTHING ═══
   A restart left the market's listings and orders on file, so a player could
   list everything, restart and cancel: the goods came back to the new
   character.  Now a restart is REFUSED while the market holds something of
   the player's -- an order in the General Store's book (`mkt_order:`), a
   listing on the Auction House's shelf (`store_listing:`) they sell, or one
   they hold the top bid or an open offer on (its gold is escrowed, and a
   refund would pay the new character) -- with words that say why
   (RESET_REFUSED_WORDS); and the restart also deletes the daily rewards'
   row (`daily_rewards:`: the day's spin and its pot, the daily quests, the
   season's stars), in the restart's one delete, with its cached copy
   forgotten unwritten (dailyrewards.js _drForget).  The login streak itself
   lives in `cadence:login:` and is not this card's.
   Gatekeeper Z40's review: the first build asked playerrestore.js betweenOf,
   which reads one page (200) of each list, so on a busy market a player's
   own listing past the first page was missed; and the cached daily record,
   if dirty, was written back by the restart's own leave.  The hold now asks
   the room's own indexes (market.js _mktOrderCounts, store.js _stIndex),
   which hold every order and listing.  Other records held between players
   (a duel's wager, an arena stake, the weekly pool, a bounty) do not hold a
   restart: the card names listings and orders.  KILL SWITCH
   `resetclean: false`: none of it, as before. */
export const RESET_REFUSED_WORDS = Object.freeze({
  fight: FIGHT_WORDS,
  market: 'Not while you have something on the market: cancel your listings, orders and offers, or wait out your top bids',
});
/* v2.3.5719 (Z40's review): the phone shows a refusal's words only up to 120
   characters (wsClient.js character_reset_refused; past that it shows the
   fight's), so every one fits (resetclean.test pins it) */

/* v2.3.2523: one bound for the five gear stashes, applied at BOTH the
   save and the echo below.  Handoff rule 3's warning is why it is a
   function and not five inline slices: `_saveRpg` truncating a stash at
   cap is a silent item loss, so the cap lives in exactly one place and
   every writer that could push past it (adoption, and M3's escrow
   return path) checks the same constant. */
/* v2.3.5083: players whose join's `_econ` waits for their first save (_econAtJoin) */
const ECON_JOINED_MAX = 4096;

function capStash(v) {
  return Array.isArray(v) ? v.slice(0, gearStashCap()) : [];
}
/* v2.3.5703 (card SEC PR 4): the save's cut runs at the normal cap, whatever
   `disable_bigbags` says (gearstash.js gearStashKeepCap); the echo keeps the
   phone's copy at the lowered one (capStash) */
function keepStash(v) {
  return Array.isArray(v) ? v.slice(0, gearStashKeepCap()) : [];
}

/* v2.3.2058: ps._buffs is otherwise a pure {name: endsAt} map -- _pruneBuffs
   and _buffActive both read every value as a timestamp. These keys are the
   exception: a MAGNITUDE that rides alongside a timer, so a buff can state its
   own strength instead of every reader hardcoding one constant. Map is
   magnitude key -> the timer key that owns it. Anything added here must also
   be handled by whatever reads it (see combat.js's bounded damageMul read). */
const BUFF_MAGNITUDES = {
  damageMul: 'damage',   /* v2.3.2058: the Fury Tonic's x2 */
  spdMul: 'spd',         /* v2.3.2062: the Swift Draught's x1.5 */
  manaFlat: 'mana',      /* v2.3.2062: the Mana Draught's per-tick regen floor */
  xpMul: 'xp',           /* v2.3.3131: the Pumpkin Pie's +10% combat XP (prog3.js reads it, bounded; a 2a worker keeps it too, for a rollback) */
};

/* ═══ v2.3.7191: THE VITALS-ONLY FLUSH SEES ONLY THE POOLS (card PERF PR 12) ═══
 *
 * v2.3.7183 gave the regen tick a fast path: its player_state compares the
 * eight pools alone (2 us a player against 147 for the whole state with a
 * full weapon bag: this box, 2026-12-07).  Its note said "byte-identical";
 * it was not.  Before it, every regen flush compared ALL of a player's state,
 * so anything the worker had changed without a send of its own went out
 * within a regen tick (~670 ms) -- and one thing did ride that: a hit's
 * trained XP (prog3.js _prog3AwardXp queues a flush only on a level-up), the
 * number the XP bar fills from "as you earn it" (src/game/xpBar.js, the
 * owner's ask of 2026-10-28).  With the fast path the bar stood still until a
 * kill or a blow taken.  Found by running every suite with a probe that asked
 * the old path what it would have sent: `prog3` was the one field held back
 * (400 times in claims-gain, league and aggro-grid).
 *
 * So the fast path is held to what it can see:
 *   1. OWED.  A tick-path change to something player_state carries, with no
 *      flush of its own, says so (_playerStateOwed: `ps._echoOwed`, memory
 *      only, never in _saveRpg's list).  The next regen flush for that player
 *      is the whole compare, as it always was; the XP bar fills as you hit.
 *   2. THE CLOCK.  A session takes the fast path only within WHOLE_EVERY_MS
 *      of its last whole compare (`session._stateWholeAt`, a stamp): whatever
 *      nobody marked is told by the first regen flush 2.5 s after it, instead
 *      of never.  At the regen tick's pace three flushes in four still take
 *      the fast path, and a flush that comes after a quiet spell is whole.
 *      (A stamp and not a count of fast flushes: TRAPS section 202's census
 *      lists every counter a connection keeps, and its list only falls.)
 *   3. THE SWITCH.  `vitalsflush: false` in the live flags: every regen flush
 *      is the whole compare again, the worker of before v2.3.7183.
 * A v1 session takes the whole path, as v2.3.7183 had it.  So does a session
 * not yet sent its first state, which v2.3.7183 meant and missed: it asked
 * for `lastPlayerStateSent`, and the join makes that an empty object long
 * before its first whole send (join.js), so a regen flush landing in between
 * went out by the pools alone.  The stamp is put only by a whole send, and
 * the join takes it off where it empties the record.  Suite: perf-hotpaths §1. */
export const PS_FLUSH = Object.freeze({ WHOLE_EVERY_MS: 2500 });

export const persistenceMethods = {
  /* v2.3.7191: `vitalsflush: false` (PS_FLUSH's header) */
  _vitalsFlushOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'vitalsflush') && !f.vitalsflush);
  },

  /* v2.3.7191: something player_state carries moved on `ps` and its mover
     queues no flush of its own: the next regen flush is the whole compare
     (PS_FLUSH's header, 1) */
  _playerStateOwed(ps) {
    if (ps) ps._echoOwed = true;
  },

  /* v2.3.3138: `opts.throwOnError` -- a join must tell a read that FAILED
     from a character that does not exist yet (join.js).  Every other
     caller keeps the old answer: null either way. */
  async _loadRpg(playerId, opts) {
    try {
      const stored = await this.state.storage.get('rpg:' + playerId);
      /* ═══ v2.3.3303: A SAVE FROM A NEWER WORKER IS NOT REWRITTEN ═══
         `_v` above RPG_SCHEMA_VERSION means a NEWER worker migrated this
         blob -- this one is a rollback.  Joined here, the character would be
         read by code that does not know its shape, and _saveRpg would write
         it back with this worker's field list and `_v`, so the newer worker
         would migrate it a second time once it returned.  The farm, the
         pets, the codex, the order board and the daily rewards all refuse a
         newer record (farm.js `FARM.V`); the character did not.  Now the
         JOIN refuses it, as it refuses a read that failed (join.js): the
         socket closes 1011 and the phone keeps trying, so the player is
         back the moment the newer worker is.  Every other reader (the
         offline mail's escrow) puts the blob back whole, so it may read it.
         `newersave: false` in the live flags lets the join through, saves
         keeping the newer `_v` (_rpgSaveV below). */
      const newer = !!stored && typeof stored._v === 'number' && stored._v > RPG_SCHEMA_VERSION;
      if (newer && opts && opts.throwOnError && !this._newerSaveOff()) {
        this._roomRowRefused('newer');   /* v2.3.5124: counted, as well as logged (roomrow.js) */
        const err = new Error('rpg:' + playerId + ' was saved by a newer worker (_v ' + stored._v + ' > ' + RPG_SCHEMA_VERSION + ')');
        err.code = 'newer';
        throw err;
      }
      // v2.3.1152: run-once migration registry replaces the every-load
      // _healLifeSkills branch.  Migrate-and-reput: a clean current
      // blob (_v === RPG_SCHEMA_VERSION) costs zero writes; a legacy
      // or restored-snapshot blob converges in ONE re-put and never
      // migrates again.  runRpgMigrations never throws (fail-open).
      /* v2.3.7200 (card ARW part 3): the switches a migration may wait on
         (migrations.js MIGRATION_WAIT: arrows-welcome waits while `arrows` is off) */
      const mig = stored ? runRpgMigrations(stored, { arrows: typeof this._arrowsOn === 'function' ? this._arrowsOn() : true }) : null;
      /* ═══ v2.3.3303: A MIGRATION THAT FAILED STAYS UNFINISHED ═══
         runRpgMigrations fails open -- a migration that throws stops there,
         stamps nothing past it and "retries on the next load" -- but this
         read the answer for `changed` alone, and the join that follows every
         load saves through _saveRpg, which stamped the CONSTANT
         RPG_SCHEMA_VERSION.  So a failed migration was marked done on the
         very join that failed it, silently, and never ran again (found by
         the architecture review: a blob at _v 16 whose v17 threw was stored
         as _v 17 after one join).  That is why every shape fix since
         v2.3.2592 has been a heal at the join instead of a migration
         (prog3.js: "a fail-open blob healed at join is stranded ... with no
         migration left to fix it").  Now the version a load really reached
         is what this player's saves stamp until a load gets further, and
         the failure is said in the log. */
      this._rpgSaveVNote(playerId, stored, mig, newer);
      /* v2.3.5083: the join's load (the one caller with throwOnError) hands
         the record's `_econ` to this player's next save (_econAdopt below) */
      if (opts && opts.throwOnError) this._econAtJoin(playerId, stored);
      if (mig && mig.changed) {
        try { await this.state.storage.put('rpg:' + playerId, stored); } catch (e) { /* best-effort */ }
      }
      return stored || null;
    } catch (e) {
      if (opts && opts.throwOnError) throw e;
      return null;
    }
  },

  /* v2.3.3303: the `_v` this player's saves stamp, when it is not the
     constant: the version a failed migration left the blob at, or a newer
     worker's (let through by `newersave: false`).  Kept per player, in
     memory, from each load to the next; a load that completes forgets it. */
  _rpgSaveVNote(playerId, stored, mig, newer) {
    if (!this._rpgSaveV) this._rpgSaveV = new Map();
    /* v2.3.5704 (card SEC PR 5): a newer worker's record, kept as it was
       read, so its saves here keep the fields this worker does not know
       (_rpgNewerKeep below); a load that is not newer forgets it */
    if (!this._rpgNewerKept) this._rpgNewerKept = new Map();
    if (newer && this._newerKeepOn()) this._rpgNewerKept.set(playerId, { ...stored });
    else this._rpgNewerKept.delete(playerId);
    if (newer) {
      this._rpgSaveV.set(playerId, stored._v);
    } else if (mig && mig.failed) {
      this._rpgSaveV.set(playerId, mig.version);
      console.error('[migrations] rpg:' + playerId + ' stopped at "' + mig.failed + '"; its saves keep _v ' + mig.version + ' so it runs again on the next load');
    } else if (mig && mig.waited) {
      /* v2.3.7200 (card ARW part 3): a migration waiting on its switch
         (migrations.js MIGRATION_WAIT): the saves keep the version reached,
         so it runs at the first load after the switch is back on */
      this._rpgSaveV.set(playerId, mig.version);
    } else {
      this._rpgSaveV.delete(playerId);
    }
    /* v2.3.7200 (card ARW part 4, sitting 88's advice b): who waited on the
       arrows' welcome, so a switch turned back on mid-session pays them
       (arrows.js _arrowsWelcomeWaited); any other load forgets it */
    if (!this._arrowsWaiting) this._arrowsWaiting = new Set();
    if (!newer && mig && mig.waited === 'arrows-welcome') this._arrowsWaiting.add(playerId);
    else this._arrowsWaiting.delete(playerId);
  },

  /* ═══ v2.3.5083: THE JOIN'S `_econ` REACHES THE NEXT SAVE ═══
     `_saveRpg` writes `_econ` from the live state, and the join builds that
     state field by field (join.js), which does not copy `_econ`.  So a
     record's counts were written over with a blank by its own worker's first
     save after the join (the gatekeeper's hold on PR 4: 500 and 900 became
     0), and a rollback from a worker that counts to this one would have
     erased every count.  The join's load keeps the stored `_econ` here, by
     player, and the player's next save adopts it when the live state has
     none: memory only, one small object a player between a join and its
     first save, at most ECON_JOINED_MAX (the oldest dropped). */
  _econAtJoin(playerId, stored) {
    if (!playerId) return;
    if (!this._econJoined) this._econJoined = new Map();
    this._econJoined.delete(playerId);
    this._econJoined.set(playerId, econClean(stored ? stored._econ : undefined));
    if (this._econJoined.size > ECON_JOINED_MAX) this._econJoined.delete(this._econJoined.keys().next().value);
  },
  /* Called by _saveRpg, synchronously, before its put: the live state's own
     `_econ` wins (it is newer); the join's copy is used once, then gone. */
  _econAdopt(playerId, ps) {
    const m = this._econJoined;
    if (!m || !m.has(playerId)) return;
    const loaded = m.get(playerId);
    m.delete(playerId);
    if (ps._econ === undefined) ps._econ = loaded;
  },

  _rpgSaveVFor(playerId) {
    const v = this._rpgSaveV && this._rpgSaveV.get(playerId);
    return typeof v === 'number' ? v : RPG_SCHEMA_VERSION;
  },

  /* ═══ v2.3.5704 (card SEC PR 5): A NEWER WORKER'S FIELDS, KEPT ═══
     With `newersave: false` (the rollback's step 2, docs/OPERATIONS.md) this
     older worker lets a newer worker's character in and saves it, keeping
     the newer `_v` (_rpgSaveVFor).  The save wrote the record from THIS
     worker's field list, so a field the newer version added was dropped,
     and the kept `_v` meant no migration ever put it back.  Now the record
     as it was read is kept, by player, and _saveRpg's put spreads it FIRST:
     every field this worker knows is written from the live state over it,
     as before, and the ones it does not know go through as they were read.
     Memory only, one record a newer character between its load and the
     next.  KILL SWITCH `newerkeep: false`: the old way (dropped). */
  _newerKeepOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'newerkeep') && !f.newerkeep);
  },
  _rpgNewerKeep(playerId) {
    const r = this._rpgNewerKept && this._newerKeepOn() ? this._rpgNewerKept.get(playerId) : null;
    return r && typeof r === 'object' ? r : null;
  },

  /* v2.3.3303: `newersave: false` in the live flags (liveops) */
  _newerSaveOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'newersave') && !f.newersave);
  },

  // v2.3.769: records bootstrapped from pre-fix clients carry lifeSkills
  // with ARRAYS object-spread into plain objects (pets: {0:..}) and null
  // into {} (activePet) -- the client-side merge bug that caused the
  // multiplayer corruption storm.  v2.3.1152: body moved to the pure
  // healLifeSkills in migrations.js (it's migration v1 AND the join
  // bootstrap's boundary heal); this wrapper stays for call-site
  // compatibility.
  _healLifeSkills(stored) {
    return healLifeSkills(stored);
  },

  // Prune expired buff entries from ps._buffs.  _buffActive treats
  // past timestamps as inactive, but unpruned entries would otherwise
  // accumulate forever (each persisted to storage).  Called from
  // _saveRpg so pruning lands every time we persist.
  _pruneBuffs(ps) {
    if (!ps || !ps._buffs) return;
    const now = Date.now();
    for (const k of Object.keys(ps._buffs)) {
      if (BUFF_MAGNITUDES[k]) continue;   /* v2.3.2058: not a timer -- see below */
      if (typeof ps._buffs[k] !== 'number' || ps._buffs[k] <= now) {
        delete ps._buffs[k];
      }
    }
    /* v2.3.2058: a magnitude is only meaningful while ITS timer is live, and
       the loop above cannot judge it -- `damageMul: 2` is a number, and it is
       very much <= now, so the original prune would have deleted it on the
       first _saveRpg after the purchase (which is the line right after the
       Fury Tonic sets it). The buff would have silently fallen back to the
       cooked-food 1.20 before the player_state echo even left the room.
       Prune it WITH its owner instead, which also keeps _buffs' invariant
       intact everywhere else: every OTHER key in here is an endsAt. */
    for (const mk of Object.keys(BUFF_MAGNITUDES)) {
      if (mk in ps._buffs && !(BUFF_MAGNITUDES[mk] in ps._buffs)) delete ps._buffs[mk];
    }
  },

  /* v2.3.1619b: POOL-ONLY SAVE.  Same coalescing deal as the regen tick,
     for the combat paths whose ONLY durable change is a stamina or mana
     number: the block-cost deduction, the ability-cost deduction, and
     the resonance mana refund.  Each of those used to write the whole
     ~1 KB rpg blob per event, and they fire on a monster-attack cadence
     (MONSTER_ATTACK_CD is 1500 ms per engaged monster), so a player
     standing in a fight was writing thousands of rows an hour to record
     a stamina number.
     Same reasoning as _tickPlayerRegen: stamina and mana are
     deterministic, regenerate from maxima, and losing ten seconds of
     drift to a DO restart is invisible.  The wire is untouched -- every
     caller still flushes player_state, so bars move identically.
     HP does not call this one directly -- it goes through
     _saveRpgVitals below, which adds the near-death carve-out. */
  _saveRpgPools(playerId, ps) {
    if (!playerId || !ps) return;
    const now = Date.now();
    if (!ps._regenSaveAt || now - ps._regenSaveAt >= this.REGEN_SAVE_MS) {
      this._saveRpg(playerId, ps); // stamps _regenSaveAt / clears _regenDirty
    } else {
      ps._regenDirty = true;
    }
  },

  /* v2.3.1623: HP JOINS THE DEAL, with a near-death carve-out (owner
     decision: "the free heal is worth the cost savings").
     v2.3.1619 deliberately left HP writing immediately, because HP moves
     DOWN from damage and cannot be recomputed from maxima the way the
     pools can -- so coalescing it means a DO restart inside the window
     gives every player in combat back up to REGEN_SAVE_MS of damage.
     Every merge touching server/** restarts the room, so that is a real
     event, not a theoretical one.  It is small, it is in the player's
     favour, and after v2.3.1619/1620 the HP write was the single largest
     remaining source of billed rows -- roughly 1,200 of a residual 1,367
     per active player-hour.  The owner took the trade.
     THE CARVE-OUT is what keeps it honest.  Coalescing is only ever
     applied while the player is comfortably alive; at or below
     HP_URGENT_SAVE_FRAC of max HP the write goes through IMMEDIATELY.
     So the states that actually matter -- nearly dead, one hit from
     losing your bag -- are never the ones sitting unsaved, and a restart
     can never rewind a player from "about to die" back to healthy.
     Death itself is untouched: _handlePlayerDeath saves immediately on
     its own path, as does respawn.
     Checked AFTER damage is applied, so crossing INTO the danger band is
     itself an immediate write -- there is no way to slip past the gate
     by taking one big hit. */
  _saveRpgVitals(playerId, ps) {
    if (!playerId || !ps) return;
    const maxHp = typeof ps.maxHp === 'number' && ps.maxHp > 0 ? ps.maxHp : 100;
    const hp = typeof ps.hp === 'number' ? ps.hp : maxHp;
    if (hp <= maxHp * this.HP_URGENT_SAVE_FRAC) {
      this._saveRpg(playerId, ps); // near death: persist now, no coalescing
      return;
    }
    this._saveRpgPools(playerId, ps);
  },

  async _saveRpg(playerId, ps) {
    if (!playerId || !ps) return;
    /* v2.3.3265: a sparring clone has no record and never gets one (spar.js) */
    if (ps._spar) return;
    /* v2.3.1619: regen-write bookkeeping, owned centrally HERE rather
       than at the regen tick's call site, because ANY durable write
       persists the pools too (this function rewrites the whole blob
       from its fixed field list).  So a coins/loot/forge save inside
       the throttle window also satisfies the regen tick -- it must not
       then write a second, redundant blob 200 ms later.
       _regenSaveAt: when the pools last reached storage.
       _regenDirty:  pools have moved since.  webSocketClose flushes it.
       Both are underscore-prefixed in-memory scratch and are NOT in the
       field list below, so nothing new is persisted and no storage-key
       registry entry is needed.  Stamped synchronously (before the
       await) so two regen ticks can't race a slow put into a double
       write; a failed put self-heals, since the next moving pool sets
       _regenDirty again.  See _tickPlayerRegen in index.js. */
    ps._regenSaveAt = Date.now();
    ps._regenDirty = false;
    if (this._guestQuietEnd) this._guestQuietEnd(playerId);   /* v2.3.5708: a guest's first save: no longer quiet (guestlazy.js) */
    this._pruneBuffs(ps);
    this._econAdopt(playerId, ps);   /* v2.3.5083: the join's `_econ`, before the put (never a blank over a stored one) */
    /* v2.3.5084: the bag's record is named (the bag door counts straight into
       it from now on), and what the door counted beside a bag no save had
       named yet is folded in -- in this put, with what it counts (bag.js) */
    if (ps.inventory && typeof ps.inventory === 'object') bagEconOwn(ps.inventory, ps);
    /* ═══ v2.3.3488: A ONCE-A-CHARACTER PRIZE'S MARK, WITH ITS POINTS ═══
       inbox.js pays the arena champion's points the first time only, and
       marks it (`ps._apOnceDirty`).  The mark is its own record (rule 1: no
       new field in this blob), put here, before the blob's own put and with
       no await between them, so the mark and the points it paid are one
       write. */
    if (ps._apOnceDirty) {
      ps._apOnceDirty = false;
      try {
        const w = this.state.storage.put('aponce:' + playerId, cleanApOnce(ps.apOnce));
        if (w && typeof w.catch === 'function') w.catch(() => {});
      } catch (e) {}
    }
    /* v2.3.5702 (card SEC PR 3): a vault whose put the storage refused is
       put again HERE, before the blob's own put and with no await between
       them (the aponce mark's way above): the two records land together or
       not at all (bank.js A VAULT OWED; `bankretry`) */
    if (this._bankOwed) { const _owed = this._bankOwed(playerId); if (_owed) this._bankRetryPut(playerId, _owed); }
    try {
      await this.state.storage.put('rpg:' + playerId, {
        /* v2.3.5704: a newer worker's record first, so the fields this
           worker does not know go through and every one below wins */
        ...this._rpgNewerKeep(playerId),
        coins: ps.coins || 0,
        inventory: ps.inventory || {},
        lifeSkills: ps.lifeSkills || {},
        // v2.3.1192 (amulet forge): the gold nugget/bar ledger -- the
        // forge ingredients, server-owned now (amulet.js).  Client-local
        // before this slice; join.js one-time-captures legacy counts.
        // Absent field on an old record deliberately reads as "not
        // captured yet" (typeof check in join.js), so no migration.
        goldNuggets: Math.max(0, Math.floor(ps.goldNuggets || 0)),
        goldBars: Math.max(0, Math.floor(ps.goldBars || 0)),
        // v2.3.1198 (gem income): one-time-capture stamp for the
        // previously client-local gems map (which itself lives inside
        // lifeSkills above).  Absent on a pre-slice record = "claim not
        // captured yet" (_gemsAdoptOnJoin, amulet.js); server-internal,
        // deliberately NOT echoed in _sendPlayerState below.
        gemsCaptured: !!ps.gemsCaptured,
        level: ps.level || 1,
        xp: ps.xp || 0,
        unspentT2: ps.unspentT2 || 0,
        buildPointsThisLvl: ps.buildPointsThisLvl || 0,
        hp: typeof ps.hp === 'number' ? ps.hp : 100,
        maxHp: typeof ps.maxHp === 'number' ? ps.maxHp : 100,
        stamina: typeof ps.stamina === 'number' ? ps.stamina : 100,
        maxStamina: typeof ps.maxStamina === 'number' ? ps.maxStamina : 100,
        mana: typeof ps.mana === 'number' ? ps.mana : 100,
        maxMana: typeof ps.maxMana === 'number' ? ps.maxMana : 100,
        // Raw stats (clamped to per-level cap by _handleStatsUpdate).
        // Persisted so reconnects don't bootstrap from a freshly-spoofed
        // join payload.  Cheater would need to re-cheat through the
        // clamp on every stats_update.
        power: ps.power || 0,
        vitality: ps.vitality || 0,
        endurance: ps.endurance || 0,
        agility: ps.agility || 0,
        mind: ps.mind || 0,
        // v2.3.1155: the five retired T2 stats are GONE from the save
        // (the strip-retired-t2 migration cleans stored blobs).  Their
        // successors live on the channel grids (BALANCE-PLAN §8).
        // Active food buff timers (endsAt timestamps).  Persisted so
        // they survive reconnect.  Expired entries get pruned lazily
        // by _buffActive checks; no need to clean on save.
        _buffs: ps._buffs || {},
        // Equipment slots.  Stored as opaque objects the client
        // provided; server doesn't compute weapon stats from these
        // yet (separate slice).  Validating ownership on sell /
        // marketplace flows is the immediate cheat closure.
        weapon: ps.weapon || null,
        rangedWeapon: ps.rangedWeapon || null,
        staffWeapon: ps.staffWeapon || null,
        activeSlot: ps.activeSlot || 'melee',
        armor: ps.armor || null,
        /* v2.3.1679: the LEGS slot.  Rule 1 — this list is fixed and both
           sites must carry it, or the piece survives until the next save and
           then silently vanishes. */
        legsArmor: ps.legsArmor || null,
        shield: ps.shield || null,
        amulet: ps.amulet || null,
        /* v2.3.5281: the save no longer cuts the weapon bag (handoff rule
           3: a give past the cap is refused at the stashes' door, stash.js;
           the join's cut, the phone's copy and the gear lists' cuts remain) */
        weaponStash: Array.isArray(ps.weaponStash) ? ps.weaponStash.slice() : [],
        /* v2.3.2523: THE GEAR STASHES (gearstash.js, spec
           docs/specs/gear-stash.md).  Armour, legs, shields, cosmetic
           gear and amulets were client-local -- the server held only the
           worn piece -- so none of them could be escrowed by the store
           (rule 16: the server can only take custody of its own copy).
           Added to the fixed list the way goldNuggets/goldBars were
           (v2.3.1192), NOT as ad-hoc ps fields (rule 1 / TRAPS #2), and
           capped here as well as at ingest so a list can never grow
           without bound in storage.  `gearStashCaptured` records that a
           real, complete capture has landed for this character; it rides
           the SAME put as the lists it describes, so no crash can leave
           one without the other.  v2.3.2527: it is a RECORD, not a gate
           -- adoption runs on every join regardless (the merge is
           idempotent), because gating on this stamp is what let a
           second device's empty browser close the capture over a
           wardrobe it had never seen.  See _gearStashAdoptOnJoin. */
        armorStash: keepStash(ps.armorStash),
        legsStash: keepStash(ps.legsStash),
        shieldStash: keepStash(ps.shieldStash),
        gearStash: keepStash(ps.gearStash),
        amuletStash: keepStash(ps.amuletStash),
        gearStashCaptured: !!ps.gearStashCaptured,
        // Quest state (slice 17).  Chain progression + flags +
        // kill counters.  Server validates accept/turn-in state
        // transitions but currently trusts the client's claim
        // that the underlying criteria are met -- see comments
        // on _handleQuestAccept / _handleQuestTurnIn.
        _quests: ps._quests || {},
        _questFlags: ps._questFlags || {},
        _questKills: ps._questKills || {},
        achievementPoints: ps.achievementPoints || 0,
        // Slice 18 rate-limit history.  Persisted so a cheater
        // can't reset the 60-second window by reconnecting (which
        // would otherwise let them claim 'perfect' indefinitely
        // by cycling the WS connection between batches).
        _perfectHistory: Array.isArray(ps._perfectHistory) ? ps._perfectHistory : [],
        // v2.3.1104: cook rate-limit history, same reconnect-cycling
        // rationale as _perfectHistory above.
        _cookHistory: Array.isArray(ps._cookHistory) ? ps._cookHistory : [],
        // v2.3.1021: weapon/defense skill track -- durable now (was localStorage-only).
        weaponSkills: ps.weaponSkills || {},
        weaponUnspent: ps.weaponUnspent || {},
        weaponSpecs: ps.weaponSpecs || {},
        defenseSkill: ps.defenseSkill || { level: 0, xp: 0 },
        defenseUnspent: ps.defenseUnspent || 0,
        defenseSpec: ps.defenseSpec || {},
        // v2.3.1154: HP/Endurance grid track.
        hpSpec: ps.hpSpec || {},
        hpUnspent: ps.hpUnspent || 0,
        enduranceSpec: ps.enduranceSpec || {},
        enduranceUnspent: ps.enduranceUnspent || 0,
        // v2.3.1451: the bench-locked T2 accumulator — the banked flat
        // value of every priced point (grids.js _t2BenchReprice; the
        // v9 migration replays it for pre-slice blobs).  Server-owned:
        // the client never supplies it, only receives it.
        t2Flat: ps.t2Flat || null,
        // v2.3.1659: prog3 trained-skill track (prog3.js) — the combat
        // rebuild's server-owned progression (trained sk levels/xp,
        // seven-stat alloc, point pool).  Never client-suppliable: it
        // feeds the damage roll AND the anticheat ceiling (the t2Flat
        // rule).
        prog3: ps.prog3 || null,
        // v2.3.1664: server-verified lifetime kills (combat.js
        // _resolveMonsterKill).  The only kill figure eligible for an
        // on-chain attestation -- see chainscore.js.
        svKills: ps.svKills || 0,
        // v2.3.1152: schema stamp -- the ONE field allowed beyond the
        // gameplay list (ARCHITECTURE-HANDOFF rule 1 exception).  The
        // CONSTANT, never ps._v: a blob written by current code is
        // current-shape by construction, so _loadRpg's migration pass
        // skips it entirely.
        // v2.3.3303: ...except where a migration FAILED on this player's
        // load: then it is not current-shape, and the version the load
        // really reached is stamped so the migration runs again
        // (_rpgSaveVFor; a newer worker's blob, let in by `newersave:
        // false`, keeps its own).
        _v: this._rpgSaveVFor(playerId),
        /* v2.3.5083: the SECOND exception to rule 1 (grand plan card E,
           PR 4): the character's running minted and burned (migrations.js
           ECON), written in the purse's own put so the world's sum reads
           what it counts with what it counts (the plan's rule 5).  Card Q's
           sitting card goes inside it, under a key of its own: a third
           field is refused (migrations.test §econ). */
        _econ: econClean(ps._econ),
      });
    } catch (e) {}
  },

  /* v2.3.1347: self-service character restart (owner playtest: "players
     should be given chance to restart their character ... begin at
     lvl 1").  Wire: client sends `character_reset {confirm:true}` after
     its confirmation screen; we parachute-snapshot the current blob
     (rpgsnap:<pid>:prereset-<ts> -- same registered prefix as the admin
     restore flow, recoverable via admin /restore), DELETE rpg:<pid>,
     ack with the privileged `character_reset_done`, and close the
     session (admin-freeze pattern: sessions.delete first so no later
     handler can _saveRpg the old in-memory state back over the wipe).
     The client wipes its own bt_* caches and reloads; the rejoin finds
     no stored blob and bootstraps a fresh level-1 character from the
     (now empty) join payload.  Identity is untouched: auth:<pid> keeps
     the first-join lock, so the player keeps their Login Key, name,
     friends, and clan -- only the CHARACTER restarts. */
  async _handleCharacterReset(session, payload) {
    const pid = session && session.id;
    if (!pid) return;
    if (!payload || payload.confirm !== true) return; // accidental sends are no-ops
    /* v2.3.4627: not during a fight with a player in No man's land (fightlock.js
       `fightlockreset`): the wipe would leave the killer nothing.  The restart had
       no refusal, so it has its own message now; a phone that does not know it
       reloads after its 8 s, on a character that is still there. */
    if (this._fightLockHolds && this._fightLockHolds(pid, 'fightlockreset')) {
      const ws = this._wsBySessionId(pid);
      if (ws) { try { this._send(ws, { type: 'character_reset_refused', payload: { reason: 'fight', message: RESET_REFUSED_WORDS.fight } }); } catch (e) { /* nothing was wiped */ } }
      return;
    }
    /* v2.3.5719 (resetclean, above): not while the market holds something of theirs */
    if (await this._resetMarketHold(pid)) {
      const ws = this._wsBySessionId(pid);
      if (ws) { try { this._send(ws, { type: 'character_reset_refused', payload: { reason: 'market', message: RESET_REFUSED_WORDS.market } }); } catch (e) { /* nothing was wiped */ } }
      return;
    }
    await this._resetCharacterData(pid);
  },

  /* v2.3.5719: `resetclean: false` in the live flags: off */
  _resetCleanOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'resetclean') && !f.resetclean);
  },
  /** v2.3.5719: how many of the market's orders and listings hold this
   *  player (0: none, or the switch off).  The room's own indexes, every
   *  order and listing (Z40: never one page of them); loading them is the
   *  read, and the heal, the first market request makes anyway. */
  async _resetMarketHold(pid) {
    if (!pid || !this._resetCleanOn()) return 0;
    let n = 0;
    try {
      await this._mktEnsureIndex();
      n += (this._mktOrderCounts && this._mktOrderCounts.get(pid)) || 0;
      await this._stEnsureIndex();
      if (this._stIndex) for (const rec of this._stIndex.values()) {
        if (rec && (rec.sellerId === pid || (rec.topBid && rec.topBid.bidderId === pid)
          || (rec.offers && typeof rec.offers === 'object' && Object.prototype.hasOwnProperty.call(rec.offers, pid)))) n++;   /* an offer escrows gold as a bid does (storeoffer.js) */
      }
    } catch (e) { /* a read that fails holds what it found (none: the restart as before) */ }
    return n;
  },

  /* v2.3.5285: `econ_gone` with this restart's character and vault booked
     in (worldsum.js goneAdd), or null: `resetbook` off, a newer worker's
     record (never rewritten), or anything that throws (a count must never
     stop a restart).  The character as the sum reads it: live when here. */
  async _resetGone(pid) {
    try {
      if (!resetBookOn(this)) return null;
      const live = this.playerState && this.playerState[pid];
      const rec = live && !live._spar ? live : await this.state.storage.get('rpg:' + pid);
      const cached = typeof this._bankMap === 'function' ? this._bankMap().get(pid) : null;
      const vault = cached || await this.state.storage.get('bank:' + pid);
      const was = await this.state.storage.get(GONE_KEY);
      if (was && typeof was === 'object' && typeof was.v === 'number' && was.v > GONE_V) return null;
      return goneAdd(was, [['rpg:' + pid, rec], ['bank:' + pid, vault]]);
    } catch (e) { return null; }
  },

  /* ═══ v2.3.2194: THE WIPE ITSELF, SHARED ═══
   * Split out of the handler above so a SECOND road can reach it: the
   * character picker restarts a bro the device is NOT currently playing, and
   * authenticates over HTTP with its Login Key instead of a live socket
   * (account.js _accountReset).  Both roads must do the identical thing --
   * snapshot, delete, and evict any live session -- and the eviction is the
   * part that is easy to get wrong from a new caller: a connected session's
   * next _saveRpg writes its in-memory state straight back over the wipe, so
   * the socket has to go before this returns.  Copying that would have been a
   * second chance to forget it. */
  async _resetCharacterData(pid) {
    if (!pid) return false;
    try {
      const current = await this.state.storage.get('rpg:' + pid);
      if (current) await this.state.storage.put('rpgsnap:' + pid + ':prereset-' + Date.now(), current);
    } catch (e) { /* snapshot is best-effort; the reset itself proceeds */ }
    const booked = await econResetBook(this, pid);   /* v2.3.5093: what goes with the character, booked for the owner's card (econcard.js; never throws) */
    /* ═══ v2.3.5285: AND THE WORLD'S SUM IS TOLD (card R PR 6; card K's hostile census) ═══
       The character and its vault leave the world with what they held, and
       the character's own count (`_econ`) goes with them: the world's sum
       read a restart as value gone with no burn written (gold -5000 in the
       census).  With `resetbook` on (v2.3.6000: ON by default, the owner's
       call, card CS; `resetbook: false` in the live flags turns it off: a
       new row and a read and a write a restart) both are
       booked into `econ_gone` (worldsum.js goneAdd: what they held, burned;
       the character's own count kept) and written in the SAME run as their
       deletes, nothing awaited between (handoff rule 5): a restart between
       can never book one without the other.  Off, everything is as before. */
    const gone = await this._resetGone(pid);
    /* ═══ v2.3.5709 (card SEC PR 10): THE RESTART IS ONE WRITE ═══
       The records that go with the character were sixteen separate awaited
       deletes: the room restarting between any two (a deploy, an eviction)
       left a new level-1 character holding the old vault, farm and pets.
       Now every key is gathered first (the quest stamps' one list is the
       only read), and the character's record and all of them go in ONE
       synchronous run with the econ book's puts, nothing awaited between
       (handoff rule 5): the old character on file whole, or none of it.
       The same rows as before, fewer awaits.  Why each goes (their own
       notes, kept): the vault, v2.3.3785; the quest stamps, v2.3.2421 (a
       restarted character walking the tutorial found its old stamp and
       dropped its bow in silence); the gear record, v2.3.2537 (an old gid
       came back provable, then sellable); the farm, v2.3.3127 (a Farming-10
       life's beds paid into a level-1 character); the prize marks,
       v2.3.3488; the pets, v2.3.3120; the codex, v2.3.3209; the fish log,
       v2.3.4036 (its rows on the biggest-fish boards stay); the
       achievements, v2.3.3527; test mode, v2.3.3430 (a new character starts
       with every honesty check on); a death's note, v2.3.4902.  Kept, as
       before: today's order board (`farmorders:`, v2.3.3134: its done flags
       are the day's limit).  No switch: the shape of a delete, not a way of
       the game (the card). */
    let stamps = [];
    try {
      const stale = await this._listAll('oplog:questitem:' + pid + ':');   /* v2.3.5961: a page an await; every stamp goes (card V5) */
      stamps = [...stale.keys()];
    } catch (e) { /* best-effort: the stamps only ever cause a re-grant to be skipped, never a double pay */ }
    /* ═══ v2.3.7002 (card FRM PR 2): AND THE TOWN'S PLOTS GO BACK TO GRASS ═══
       Their plots in BroTown (farmspots.js) were dug and sown with what the
       restart resets, as the farm's beds were: the room's own sector records
       are read first (the one await, once a room's life), then their sectors
       are put in the run below, with the deletes (spec §2).  A read that
       fails leaves the plots as they are (best-effort, as the stamps). */
    let hubRelease = null;
    try { if (this._farmHubForReset) hubRelease = await this._farmHubForReset(pid); } catch (e) { console.error('[farmspots] restart', pid, e && e.message); }
    const keys = ['rpg:' + pid, ...(gone ? [] : ['bank:' + pid]), ...stamps,
      'gear_prov:' + pid, 'farm:' + pid, 'aponce:' + pid, 'pets:' + pid, 'codex:' + pid,
      'fishlog:' + pid, 'achv:' + pid, 'testmode:' + pid, 'life:' + pid,
      ...(this._resetCleanOn() ? ['daily_rewards:' + pid] : [])];   /* v2.3.5719 (resetclean): the daily rewards' row goes too */
    try {
      booked.put();
      if (gone) { this.state.storage.put(GONE_KEY, gone); this.state.storage.delete('bank:' + pid); }
      if (hubRelease) hubRelease();   /* v2.3.7002: the town's plots, in this run */
      /* a delete a key, every one issued before anything is awaited: one run,
         so the runtime commits them together */
      await Promise.all(keys.map((k) => this.state.storage.delete(k)));
    } catch (e) {}   /* v2.3.5094: an empty room's book in the delete's own run (`econresetput`) */
    /* the caches, without a flush (a flush would write the old record
       straight back) */
    this._gearProvForget(pid);
    if (this._bankForget) this._bankForget(pid);
    this._petbookForget(pid);
    this._trapForget(pid);
    this._codexForget(pid);
    this._fishlogForget(pid);
    this._achvForget(pid);
    if (this._resetCleanOn() && this._drForget) this._drForget(pid);   /* v2.3.5719: unwritten, or the leave writes the old row back (Z40) */
    /* v2.3.3284: and the party, which lasts now (party.js): a restarted
       character has joined nothing.  Before the socket closes, so the rest
       of the party is told at once. */
    try { if (this._partyOnReset) await this._partyOnReset(pid); } catch (e) { /* best-effort, as above */ }
    /* ═══ v2.3.3375: THE OLD CHARACTER GOES FIRST, THEN THE PLAYER LEAVES ═══
       The in-memory state is dropped BEFORE the session goes, so nothing
       after this can save the old character back over the wipe: the leaving
       run's regen flush, the linger (a body to stay behind) and the last
       place all read playerState, and find nothing.  Then the player leaves
       the AFK sweep's way (tick.js, flood.js _floodClose; devicelock.js
       _authPutOut): the close, webSocketClose now, the session gone.  This
       deleted the session first, the admin freeze's old way, so the runtime's
       own close found nothing and the leaving never ran: nobody was told
       `player_leave` (the others saw the bro freeze until their ghost sweep),
       an open trade window or duel waited out its own timer, and the room's
       tick ran on with nobody in it (TRAPS §217's shape). */
    delete this.playerState[pid];
    /* v2.3.3327: a reset character starts again: no last place (lastplace.js) */
    if (this._placeForget) this._placeForget(pid);
    delete this.stateHistory[pid];
    this.dirtyPlayers.delete(pid);
    /* v2.3.4393: and its rows on the boards are RETIRED, not removed
       (boards.js _boardsGone): the owner's "stand-in (deleted character)
       rows", grey with their face and level.  After the state is gone and
       before the socket, so nothing of the old life is reported after it. */
    try { if (this._boardsGone) await this._boardsGone(pid); } catch (e) { /* best-effort, as above */ }
    /* v2.3.4545: and its accuracy (accuracy.js): the next life starts its own count */
    try { if (this._accGone) await this._accGone(pid); } catch (e) { /* a count, not a debt */ }
    const ws = this._wsBySessionId(pid);
    if (ws) {
      try { this._send(ws, { type: 'character_reset_done' }); } catch (e) {}
      try { ws.close(4005, 'character reset'); } catch (e) {}
      await this._playerLeaves(ws, 'reset');   /* v2.3.4830: the session door (leave.js) */
    }
    return true;
  },

  // Queue a player_state emit for the next tick flush.  Used by
  // tick-path mutators (regen, monster attack, respawn, combat XP)
  // to coalesce multiple per-tick mutations into one wire emit per
  // affected player.  Action handlers (eat / shop / forge / etc.)
  // still call _sendPlayerState directly for immediate response.
  // v2.3.7183: `kind === 'vitals'` marks a pools-only flush (regen), which
  // skips rebuilding stashes and stringifying the 47 other fields unless a
  // full caller also queued this player in the same tick.
  // v2.3.7191: or something is owed, or the last whole compare is too long ago (PS_FLUSH's header).
  _queuePlayerStateFlush(playerId, kind) {
    if (!playerId) return;
    this.pendingPlayerStateFlush.add(playerId);
    if (kind !== 'vitals') {
      (this._pendingFullFlush || (this._pendingFullFlush = new Set())).add(playerId);
    }
  },

  _flushPendingPlayerStates() {
    if (this.pendingPlayerStateFlush.size === 0) return;
    const full = this._pendingFullFlush;
    for (const id of this.pendingPlayerStateFlush) {
      const ws = this._wsBySessionId(id);
      if (!ws) continue;
      this._sendPlayerState(ws, id, !(full && full.has(id)));
    }
    this.pendingPlayerStateFlush.clear();
    if (full) full.clear();
  },

  _sendPlayerState(ws, playerId, vitalsOnly) {
    const ps = this.playerState[playerId];
    if (!ps || !ws) return;
    const session = this.sessions.get(ws);
    /* v2.3.7191: and only while nothing is owed, this session's last whole
       compare is within WHOLE_EVERY_MS (no stamp, or one from ahead of the
       clock, is no stamp) and the switch is not thrown (PS_FLUSH's header) */
    const _psNow = Date.now();
    const _sinceWhole = session && session._stateWholeAt ? _psNow - session._stateWholeAt : -1;
    const fastVitals = !!(vitalsOnly && session && session.protocolVersion === 2 && session.lastPlayerStateSent
      && !ps._echoOwed && _sinceWhole >= 0 && _sinceWhole < PS_FLUSH.WHOLE_EVERY_MS && !this._vitalsFlushOff());
    /* v2.3.6925: your own ATK, DEF and ELO, when your build moved (sheet.js): every handler that changes a build sends player_state, so this is the one place; it sends nothing when nothing changed */
    if (!fastVitals) {
      try { if (this._sheetOwnSend) this._sheetOwnSend(ws, playerId, ps); } catch (e) { /* a display, never the state */ }
    }
    try {
      /* v2.3.7183: regen-only fast path builds and compares only the 8 scalar
         vital pools against `session.lastPlayerStateSent`, skipping stash slices
         and the 47 other fields.  v2.3.7191: the same bytes as the whole
         compare for those eight; what else moved waits for the next whole one
         (PS_FLUSH's header says when that is). */
      const full = fastVitals ? {
        hp: typeof ps.hp === 'number' ? ps.hp : (ps.maxHp || 100),
        maxHp: typeof ps.maxHp === 'number' ? ps.maxHp : 100,
        stamina: typeof ps.stamina === 'number' ? ps.stamina : (ps.maxStamina || 100),
        maxStamina: typeof ps.maxStamina === 'number' ? ps.maxStamina : 100,
        mana: typeof ps.mana === 'number' ? ps.mana : (ps.maxMana || 100),
        maxMana: typeof ps.maxMana === 'number' ? ps.maxMana : 100,
        manaBlocks: typeof ps.manaBlocks === 'number' ? ps.manaBlocks : 5,
        stamBlocks: typeof ps.stamBlocks === 'number' ? ps.stamBlocks : 5,
      } : {
          /* v2.3.2027: the owner's OWN cape, from the ledger.  Without this the
             local player would have to take its cape from localStorage, which
             means anyone could wear the contest prize by editing a key. Old
             clients ignore the unknown field (deploy-order safe). */
          /* v2.3.2109: WORN, not merely owned -- the player can take it off
             now (_capeWornBy), and this field is what puts it on their back. */
          cape: (typeof this._capeWornBy === 'function' ? this._capeWornBy(playerId) : null) || null,
          coins: ps.coins || 0,
          inventory: ps.inventory || {},
          lifeSkills: ps.lifeSkills || {},
          // v2.3.1192 (amulet forge): nugget/bar ledger echo.  Old
          // clients ignore the unknown fields (deploy-order safe); new
          // clients adopt them present-gated in wsClient.js and use the
          // goldNuggets increase to fire the nugget-drop popup the
          // server no longer needs a private event for.
          goldNuggets: Math.max(0, Math.floor(ps.goldNuggets || 0)),
          goldBars: Math.max(0, Math.floor(ps.goldBars || 0)),
          level: ps.level || 1,
          xp: ps.xp || 0,
          /* v2.3.1624: the five T1 raw stats.  They were in _saveRpg's
             fixed field list since forever but NEVER in this echo, and
             no other channel carried them to the client -- so the
             server was the only holder of a value the client is the
             only reporter of.  On any client with no localStorage copy
             (new device, Login Key, cleared site data, private tab) the
             round trip zeroed the character: join restores the stored
             stats into ps (join.js RAW_STATS), the client never learns
             them, BroTown.jsx's stats_update effect emits
             `rpgState.power || 0` -> 0, and _handleStatsUpdate
             (grids.js) accepts the number with only an UPPER clamp and
             _saveRpg persists it.  Echoing them closes the loop: the
             client adopts these present-gated (wsClient.js) before its
             first stats_update, so it reports back what it was told.
             Old clients ignore the unknown fields (deploy-order safe);
             protocol-v2 delta handles them like every other field. */
          power: ps.power || 0,
          vitality: ps.vitality || 0,
          endurance: ps.endurance || 0,
          agility: ps.agility || 0,
          mind: ps.mind || 0,
          unspentT2: ps.unspentT2 || 0,
          buildPointsThisLvl: ps.buildPointsThisLvl || 0,
          hp: typeof ps.hp === 'number' ? ps.hp : (ps.maxHp || 100),
          maxHp: typeof ps.maxHp === 'number' ? ps.maxHp : 100,
          stamina: typeof ps.stamina === 'number' ? ps.stamina : (ps.maxStamina || 100),
          maxStamina: typeof ps.maxStamina === 'number' ? ps.maxStamina : 100,
          mana: typeof ps.mana === 'number' ? ps.mana : (ps.maxMana || 100),
          maxMana: typeof ps.maxMana === 'number' ? ps.maxMana : 100,
          /* v2.3.2302: the block counts ride the same echo as the pools they
             divide.  The client needs them to draw the right bar length AND to
             predict the right cost -- if it had the pool but not the count it
             would price a special at a fifth of a bar that holds ten. */
          manaBlocks: typeof ps.manaBlocks === 'number' ? ps.manaBlocks : 5,
          stamBlocks: typeof ps.stamBlocks === 'number' ? ps.stamBlocks : 5,
          // Active food buff timers.  Client renders the buff icons +
          // computes its own multipliers; server's view is authoritative
          // for the timer (cheater can't extend by writing _dmgBuff =
          // Infinity locally, since the next player_state clobbers).
          _buffs: ps._buffs || {},
          // Equipment slots.  Worker is authoritative for ownership;
          // client renders from these on player_state arrival.
          /* v2.3.4012: every piece below goes out through revealPublic
             (revealbag.js): a piece still waiting in the bag as a "?" goes
             without its grade, marked `unrevealed`.  A worn slot is never
             marked (wearing opens it); passing it through anyway costs one
             test and means no door is left to remember.  The v2 delta below
             compares these PUBLIC forms, so an opened piece counts as a
             change and goes out. */
          weapon: revealPublic(ps.weapon) || null,
          rangedWeapon: revealPublic(ps.rangedWeapon) || null,
          staffWeapon: revealPublic(ps.staffWeapon) || null,
          activeSlot: ps.activeSlot || 'melee',
          armor: revealPublic(ps.armor) || null,
          legsArmor: revealPublic(ps.legsArmor) || null,   /* v2.3.1679: echoed with armor */
          shield: ps.shield || null,
          amulet: ps.amulet || null,
          weaponStash: Array.isArray(ps.weaponStash) ? revealPublicList(ps.weaponStash.slice(0, this.WEAPON_STASH_CAP)) : [],
          /* v2.3.2523: the gear stashes echo beside the weapon one, so a
             client that has adopted them can render the server's copy
             instead of its localStorage one (a device switch or a
             cleared cache loses that copy -- the v2.3.1021 weapon-track
             argument, and the v2.3.1624 raw-stats one).  Today's client
             does not read them: its player_state handler assigns
             field-by-field behind `'x' in msg.payload` guards, so an
             unknown field is ignored, never merged -- which is what
             makes echoing them BEFORE any client reads them safe in
             both deploy directions (rule 19/20).  Nothing is taken away
             from the player's own stash by this echo. */
          armorStash: revealPublicList(capStash(ps.armorStash)),   /* v2.3.4012: see the slots above */
          legsStash: revealPublicList(capStash(ps.legsStash)),
          shieldStash: capStash(ps.shieldStash),
          gearStash: capStash(ps.gearStash),
          amuletStash: capStash(ps.amuletStash),
          // Quest state mirror (slice 17).
          _quests: ps._quests || {},
          _questFlags: ps._questFlags || {},
          _questKills: ps._questKills || {},
          achievementPoints: ps.achievementPoints || 0,
          // v2.3.1021: weapon/defense skill track echoed so a reconnecting
          // client restores its trained levels / points / channels instead
          // of falling back to the localStorage copy (which a device switch
          // or cache clear loses).
          weaponSkills: ps.weaponSkills || {},
          weaponUnspent: ps.weaponUnspent || {},
          weaponSpecs: ps.weaponSpecs || {},
          defenseSkill: ps.defenseSkill || { level: 0, xp: 0 },
          defenseUnspent: ps.defenseUnspent || 0,
          defenseSpec: ps.defenseSpec || {},
          // v2.3.1154: HP/Endurance grid track echoed for the same
          // reconnect-restore reason as the weapon/defense track above.
          hpSpec: ps.hpSpec || {},
          hpUnspent: ps.hpUnspent || 0,
          enduranceSpec: ps.enduranceSpec || {},
          enduranceUnspent: ps.enduranceUnspent || 0,
          // v2.3.1451: bench-locked accumulator echo — THE drift
          // corrector for the client's spend-time prediction (the
          // client adopts it wholesale, presence-gated, in wsClient).
          // Old clients ignore the unknown field (deploy-order safe);
          // protocol-v2 delta handles it like every other field.
          t2Flat: ps.t2Flat || null,
          // v2.3.1659: prog3 echo — trained levels / xp / alloc / pool
          // for the new Build UI (caps.prog3 client slice).  Old
          // clients ignore the unknown field (deploy-order safe);
          // protocol-v2 delta handles it like every other field.
          prog3: ps.prog3 || null,
          // v2.3.1664: server-verified kills, echoed so the client can show
          // the same number the chain attestation carries.
          svKills: ps.svKills || 0,
      };
      /* v2.3.7191: the whole state was built, so nothing is owed any more
         and the session's clock starts again.  Here, after the build: a
         build that threw leaves both as they were, and the next flush tries
         the whole compare again. */
      if (!fastVitals) { ps._echoOwed = false; if (session) session._stateWholeAt = _psNow; }
      let payload = full;
      if (session && session.protocolVersion === 2) {
        // Protocol v2 delta: send only fields changed since the last
        // emit on this session.  The client's player_state handler
        // already merges field-by-field (presence-gated), so a partial
        // payload lands cleanly.  Cache holds JSON-stringified field
        // values so nested objects (inventory / _buffs / equipment)
        // compare by content, not identity.  First emit after join
        // sends everything (cache starts empty); a reconnect gets a
        // fresh session object, so the bootstrap sync stays full.
        const cache = session.lastPlayerStateSent || (session.lastPlayerStateSent = {});
        payload = {};
        let changed = 0;
        for (const k of Object.keys(full)) {
          const v = full[k];
          const s = fastVitals ? (Number.isFinite(v) ? String(v) : 'null') : JSON.stringify(v);
          if (cache[k] !== s) {
            cache[k] = s;
            payload[k] = v;
            changed++;
          }
        }
        if (changed === 0) return; // nothing changed -- skip the emit
      }
      this._send(ws, { type: 'player_state', payload });
    } catch (e) {}
  },

  /* ═══ v2.3.3130: A REFUSAL'S ECHO HAS TO BE SENT ═══
   * A refused action changes nothing on the worker -- and the v2 delta above
   * sends only what changed, so the echo a refusal sends to snap a client's
   * prediction back (the dish it drew in the bag, the herbs it took out, the
   * XP it added) sent NOTHING to any live client: they all speak v2.  The
   * review proved it on the cook kill switch.  Forgetting what was last sent
   * for the named fields makes them go again, whatever the client drew. */
  _resendPlayerState(ws, playerId, fields) {
    const session = ws ? this.sessions.get(ws) : null;
    if (session && session.lastPlayerStateSent && Array.isArray(fields)) {
      for (const f of fields) delete session.lastPlayerStateSent[f];
    }
    this._sendPlayerState(ws, playerId);
  },

  /* ═══ v2.3.4880: A REFUSAL ANSWERS THE PHONE (the refusal door's lane) ═══
   * The refusal door (refusal-door.test) listed 54 refusals as `known`: the
   * worker said no with a bare `return`, and the phone kept what it drew --
   * a weapon forged, a stat point spent, a chest opened -- until the next
   * login (TRAPS §284).  This is the one-line answer for them: the fields
   * the phone may have drawn go again, true, whatever it guessed.  Nothing
   * is saved (cost-guard §14); one message, only on a refusal. */
  _refusalEcho(session, fields) {
    const id = session && session.id;
    const ws = id ? this._wsBySessionId(id) : null;
    if (ws) this._resendPlayerState(ws, id, fields);
  },
};
