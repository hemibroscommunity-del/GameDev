/* ═══ v2.3.1174 (P4 decomposition): TICK LOOP extracted from
 * index.js ═══
 *
 * The roadmap's explicit "do this slice LAST" item -- the 45Hz
 * (TICK_RATE=22ms) heartbeat that runs the whole world: lag-comp
 * state-history snapshots, every _tick*() system call (monsters,
 * nodes, loot, extractions, respawn, duels, clan wars, arena,
 * dungeons, threats, cadence, trades), the regen and keepalive-ping
 * dividers, the pending player_state flush, and the batched tick
 * delta (dirty players + capped event buffer + protocol-versioned
 * monster/node deltas -- v1 full dirty-zone lists, v2 per-entity).
 * Hoisted verbatim as one method; the interval body stays an inline
 * closure exactly as before (test/tick.test.mjs §10 drives it live
 * via startTickLoop and pins the v2.3.1163 overflow behavior).
 * Start/stop call sites (webSocketConnect first-join, webSocketClose
 * last-leave) stay in index.js untouched. */

import { WHEEL_ZONE } from './wheelzone.js';   /* v2.3.2978: the Wheel's monsters go out by interest */
import { armourGradeWire } from './gearprov.js';   /* v2.3.3142: the worn armour's grade, seen by others */
import { eventHeardBy } from './eventplace.js';   /* v2.3.3245: events by place */
import { FLOOD } from './flood.js';   /* v2.3.3274: a socket that never joined is closed after its window */
import { PRESENCE2 } from './presence2.js';   /* v2.3.3250: far players only while your world map is open */
import { monsterSnapWire } from './spawnscale.js';   /* v2.3.3318: a monster whole, for a phone that first meets it (wheelnear.js) */

/* v2.3.2062: server ticks between regen passes. Exported because the Mana
   Draught sizes its per-tick floor against this cadence (server/src/data.js
   manaSurgePerTick), and a cadence that lives as a literal in one file and an
   assumption in another drifts the first time someone tunes it. */
/* v2.3.2438: cadence of the incremental housekeeping jobs (see the slot in startTickLoop). */
const HOUSEKEEP_SLOT_MS = 3000;

export const REGEN_TICKS = 30;

/* ═══ v2.3.3197: FAR PLAYERS LESS OFTEN, POSITIONS IN WHOLE PIXELS ═══
   Owner, 2026-10-13, on the load test's next steps (docs/specs/load-test.md):
   "Send far away players less often and using shorter position numbers make
   sense go ahead with it".

   In the Wheel every phone was sent every moving player's position on every
   tick, wherever they were -- about 30 updates a second for each of them, the
   download growing with the square of the crowd.  Now a v2 session in the
   Wheel gets the players within NEAR_R of it on every tick, as before, and
   the ones further off at most every EVERY_MS, each time at the latest place
   they reached (nothing is lost, only the steps between).

   NEAR_R is the monsters' own reach (wheelzone.js WHEEL.INTEREST_R): the
   minimap is 3,200 game px across (wheelMinimap.js WHEEL_WINDOW), so everyone
   on it is within ~2,263 px, and a phone's screen is smaller still.  So a
   player sent less often is off your screen and off your minimap; only the
   world map, opened, shows them, moving four times a second.  The client
   already carries a peer between updates on their last velocity
   (visualSystems.js, the dead reckoning) and keeps a silent peer for 10 s
   (wsClient.js ghost sweep), with the 1 Hz presence roster underneath.

   Positions and velocities go out as whole numbers (`rp` below).  The phones
   already send positions to a tenth of a pixel and velocities as whole
   numbers (BroTown.jsx's move broadcast), so this saves the ".n" of each
   position: a few percent of a player's entry, invisible on screen (half a
   game px at most).  It also bounds what any other client can put on
   everyone's wire.

   Kill switches, live flags (no deploy): `farplayers: false` sends everyone
   every tick again, `roundpos: false` sends positions as the phones sent
   them.  Deploy-order safe both ways: an old client reads the same fields
   and already handles a peer updated less often (the 1 Hz roster).

   ═══ v2.3.3243: FAR PLAYERS ONCE A SECOND, WITH THE ROSTER ═══
   Found by the owner's "stress test to see what can be optimized": the far
   send above went to every phone in the Wheel four times a second, and it
   carried EVERY player who had moved -- in a town crowd, all the near ones
   the phone was already being sent on every tick, again.  At 120 players
   that was about a third of what a phone in BroTown was sent.  The presence
   roster (PRESENCE_REFRESH_TICKS, about once a second) already carries
   everyone to everyone, where they are now; a player past NEAR_R is on
   neither your screen nor your minimap, so the roster is enough for them.
   EVERY_MS is now 0: no far send, the far players go with the roster.
   Measured (docs/specs/far-players.md "Once a second"): at 120 players the
   room ~5 points less busy (78-80% -> 73-76%), at 150 two more ticks a
   second (35 -> 37), each phone's download 15-18% less, and the near
   players' moves arriving sooner (less to do).  What shows: on the world
   map, zoomed in on a part of the Wheel more than 2,400 px away, other
   players' dots get an update once a second, and are carried along their
   last speed in between (src/game/peerDot.js).
   `far_ms` in the live flags (a number, 100-5000) brings back a far send
   that often, without a deploy: 250 is v2.3.3197's. */
export const FAR_PLAYERS = Object.freeze({
  NEAR_R: 2400,
  EVERY_MS: 0,
});

/* ═══ v2.3.3246: THE ROSTER'S FAR PLAYERS, SLIM (the split plan's Phase 0b) ═══
   Owner, 2026-10-13: "Go recommended but I want you to stress test to see
   what can be optimized."  About once a second (PRESENCE_REFRESH_TICKS) every
   phone is sent EVERY connected player's whole entry: the presence roster,
   which keeps the client's ghost sweep from dropping a player who stands
   still, carries far players to the world map (FAR_PLAYERS), and heals a join
   a suspended tab missed.  At 120 players that is ~150 bytes x 120 a second to
   each phone; at 1,000, ~150 KB a second.

   Now, in the Wheel, a v2 phone's roster is its own (rosterPlanFor below):
     - a player NEAR it (same zone, within FAR_PLAYERS.NEAR_R -- everyone on
       its screen and minimap) is sent whole, as before;
     - a FAR player only {x, y, d, z, vx, vy}: where they are for the world
       map, which way they face, their zone and their speed -- the fields the
       client writes whether or not they are there (wsClient.js, `dir` and
       `zone`), so a slim entry never blanks them.  The rest it leaves as it
       was, or reads as "none" (sprint, skull, pet, the armour's grade) for a
       player it does not draw: the first whole entry puts them back, long
       before they are on screen (a mover coming into reach is sent whole on
       that tick; a standing one in the next roster);
     - a far player who has not changed since the last roster is sent again
       only once FAR_STILL_MS has passed, which keeps the client's 10 s ghost
       sweep fed (at most FAR_STILL_MS + one roster apart: 4 + 1.1 s, or
       8.5 s with the room down to 10 ticks a second).
   v1 phones and every other zone get the whole roster, as before.  No caps
   flag: an old client reads the same fields.  `slimroster: false` in the live
   flags sends everyone the whole roster again. */
export const ROSTER = Object.freeze({
  FAR_STILL_MS: 4000,
});

/* a property name JSON.stringify would move to the front of an object
   (an array index: "0", "17", ... below 2^32 - 1) */
function indexLikeKey(k) {
  return /^(?:0|[1-9][0-9]{0,9})$/.test(k) && Number(k) < 4294967295;
}

export const tickMethods = {
  /* v2.3.3195: `tickshare: false` in the live flags builds every tick message
     whole again (buildFor), the way it was before the shared parts */
  _tickShareOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'tickshare') && !f.tickshare);
  },
  /* v2.3.3197: `farplayers: false` / `roundpos: false` (FAR_PLAYERS above) */
  _farPlayersOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'farplayers') && !f.farplayers);
  },
  /* v2.3.3243: how often the far players go out on their own (FAR_PLAYERS);
     0 is "with the presence roster only".  `far_ms` in the live flags
     overrides it, kept to 100-5000 ms. */
  _farEveryMs() {
    return this._flagNum ? this._flagNum('far_ms', FAR_PLAYERS.EVERY_MS, 100, 5000) : FAR_PLAYERS.EVERY_MS;
  },
  /* v2.3.3246: `slimroster: false` (ROSTER above) */
  _slimRosterOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'slimroster') && !f.slimroster);
  },
  _roundPosOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'roundpos') && !f.roundpos);
  },

  /* v2.3.1913: RTT ping + AFK eviction, hoisted out of the tick loop
     (body unchanged apart from the close code below) so it can be
     called directly from a test without starting the real 22 ms
     interval.  Called once per ~3 s from startTickLoop. */
  _tickPingAndAfk(nowMs) {
    const pingMsg = JSON.stringify({ type: 'ping', ts: nowMs });
    for (const [ws, session] of this.sessions) {
      /* v2.3.3274: a socket that never joined is closed after its window
         (flood.js FLOOD.JOIN_WINDOW_MS) -- it held a place for as long as it
         said anything at all, and said nothing the room could use. */
      if (this._floodNoJoin && this._floodNoJoin(session, nowMs)) {
        this._floodClose(ws, FLOOD.CLOSE_JOIN, 'no join');
        continue;
      }
      if (nowMs - session.lastRecv > this.IDLE_TIMEOUT_MS) {
        /* v2.3.1621: EVICTING MEANS REMOVING IT.  This used to call
           ws.close() and nothing else, delegating all cleanup to
           webSocketClose -- but this repo's own note at index.js:568
           says that handler "only fires on TCP close", and the whole
           point of the AFK sweep is the case where the peer has
           STOPPED ANSWERING (crashed tab, slept phone, half-open
           TCP).  Exactly then the close handshake never completes,
           so the session stayed in the map forever and:
             - sessions.size never reached 0, so the tick's
               setInterval was never cleared (index.js webSocketClose)
               -- and a DO with a live interval cannot hibernate, so
               it bills wall-clock GB-s indefinitely with nobody
               playing.  That is the most expensive shape available
               on this axis: 0.125 GB x 86,400 s = 10,800 GB-s/day.
             - this branch re-ran every ~3 s forever, re-closing the
               same dead socket (measured: 50,940 redundant close()
               calls against 60 sockets over 30 simulated minutes).
             - the MAX_PLAYERS admission gate kept counting the
               corpse, so real players got "Room full" 503s.
             - playerState[id] was never released, and peers never
               got player_leave.
           The v2.3.702 reconnect eviction (join.js:136) already does
           exactly this -- sessions.delete BEFORE close -- so the
           convention exists; this path just never adopted it.
           webSocketClose does the real work (playerState, duel/party/
           trade disconnect, botfp flush, player_leave) and is
           idempotent: if the runtime DOES later fire it on TCP close,
           the second call finds no session and returns immediately.
           So this is correct under either runtime behavior, which is
           why it is worth doing without settling which one holds.
           Unawaited, matching webSocketError (index.js) -- with the
           rejection swallowed, since we are inside setInterval. */
        /* v2.3.1913: close code 4006, not a bare 1000.  The client
           auto-reconnects on any close it doesn't recognise, so an
           abandoned tab used to rejoin ~1 s after every eviction and
           put the ghost straight back -- the sweep and the reconnect
           would have simply traded the same corpse forever.  4006
           tells wsClient's onclose "you were idle": it stops, shows
           the resume banner, and waits for a human.  An older client
           that doesn't know the code still reconnects (status quo,
           not worse), so this is deploy-order safe in both
           directions. */
        try { ws.close(4006, 'idle timeout'); } catch {}
        this._playerLeaves(ws, 'afk');   // v2.3.4830: the session door (leave.js): out of the map at once, the saves after
        continue;
      }
      session.lastPing = nowMs;
      try { this._send(ws, pingMsg, 'ping'); } catch {}   // v2.3.5193: the send door
    }
  },

  /* ═══ v2.3.4653: EVERY PART OF THE TICK IS GUARDED ═══
     v2.3.1562's `guard` put each system of the tick in its own try, so one
     that throws no longer stops the others.  Four were left outside it
     (the state-machine sweep VA, S3-1): the parties' housekeeping, the
     health regen, the player-state flush and the ping / AFK sweep.  A throw
     in any of them aborted the rest of the tick, the broadcast with it, and
     if it threw again, every tick after: a silent room, players frozen in
     place, with the message handlers still answering.  They are guarded
     now, and a throw that still gets out (the snapshot before the guards)
     is caught at the tick's top as 'body'.  Counted by name, logged once
     (at 45 a second a log line each tick would be its own outage);
     tick-guard.test. */
  _tickGuardErr(label, e) {
    this._tickErrs = this._tickErrs || Object.create(null);
    this._tickErrs[label] = (this._tickErrs[label] || 0) + 1;
    if (this._tickErrs[label] === 1) {
      try { console.error('[tick] ' + label + ' threw:', e && e.message); } catch {}
    }
  },

  startTickLoop() {
    let pingCounter = 0;
    let regenCounter = 0;

    /* v2.3.3202: the tick is paced (tickpace.js): `tick` measures how far
       apart the ticks start, runs the world (`body`), and sets the interval
       again when the gap between ticks has to change.  A fresh pacer for a
       fresh loop. */
    this._tickPace = null;
    const tick = () => {
      const _now = Date.now();
      this._tickPaceStart(_now);
      this._roomRowTick(_now);   /* v2.3.5124: the gap between ticks, and the room's row into the day's book (roomrow.js) */
      this._seatRosterTick(_now);   /* v2.3.5606: who is in, for a restart's held seats, at most every 15 s (seathold.js; `seathold: true` only) */
      /* v2.3.4653: a throw that still escapes the guards below (the snapshot
         before them) is counted like theirs, once in the log, instead of an
         uncaught error every 22 ms (state-machine sweep VA, S3-1) */
      try { body(); } catch (e) { this._tickGuardErr('body', e); } finally { this._tickPaceEnd(tick); }
    };
    this.tickInterval = setInterval(tick, this.TICK_RATE);

    const body = () => {
      // §16.12 — Snapshot player states to history buffer
      /* v2.3.3195: the snapshot that falls off the end is written over and
         put back, instead of a new object for every player every tick (and
         an Object.entries array of the whole room) -- the same fields, the
         same values, the same order in the array.  The one reader
         (combat.js _resolvePvPAttack's rewind) uses an entry inside its own
         synchronous handler and keeps no reference, so reusing one a tick
         later cannot change what it saw.  playerState is null-prototype
         (index.js), so for...in walks exactly its own ids. */
      /* v2.3.3732: a player whose phone sends a steady walk as a path is
         moved along it first (movepath.js), so the history below, the
         monsters' chase and every hit read where they are now */
      try { this._tickMovePath(Date.now()); } catch (e) {
        this._tickErrs = this._tickErrs || Object.create(null);
        this._tickErrs.movePath = (this._tickErrs.movePath || 0) + 1;
      }
      const _hist = this.stateHistory, _lim = this.LAGCOMP_BUFFER_TICKS;
      const _rollNow = Date.now();   /* v2.3.3292: one clock for the roll window below */
      for (const id in this.playerState) {
        const ps = this.playerState[id];
        let h = _hist[id];
        if (!h) h = _hist[id] = [];
        const e = (h.length && h.length >= _lim) ? h.shift() : Object.create(null);   /* fixed field names only, but no prototype to trip on */
        e.x = ps.x; e.y = ps.y; e.d = ps.d; e.z = ps.z;
        /* v2.3.3292: the roll AS THE WORKER ALLOWS IT -- the phone's `dodging`
           only inside the window a paid roll opened (movement.js ROLL); the
           rewound blow in _resolvePvPAttack reads this */
        e.dodging = this._rollOn(ps, _rollNow);
        e.blocking = ps.blocking || false;
        /* v2.3.1726: shield facing rides the history so the PvP block
           check can be directional against the REWOUND shield, not the
           current one.  Null (not false) when absent — _blockArcCovers
           reads a non-number as "old client, keep omni block", and that
           fail-open must survive the rewind for pre-fix entries too. */
        e.ba = (typeof ps.ba === 'number' && Number.isFinite(ps.ba)) ? ps.ba : null;
        e.dead = ps.dead || false;
        e.tick = this.tickSeq;
        h.push(e);
        if (h.length > _lim) h.shift();   /* only reachable with a limit under 1: the old rule, kept */
      }

      /* v2.3.1562 (owner: "I just died and it didn't return me to town —
         stuck at 0 HP, could still mine next to me").

         Every subsystem below used to run as ONE unguarded sequence, and
         the order is load-bearing: _tickPlayerRespawn sits DOWNSTREAM of
         _tickMonsters.  Monster AI is also where player death is
         triggered (_handlePlayerDeath, via the monster→player damage
         path), so a throw anywhere in monster AI — including inside the
         death flow it just started — aborts the rest of THAT tick, and
         if the condition repeats it aborts every tick after it.  The
         player is left marked dying with respawnAt set and nothing ever
         reaches the code that clears it.  That is exactly the reported
         shape: dead forever, world otherwise responsive (mining runs off
         the message handler, which is a different code path entirely and
         keeps working while the tick is broken).

         `guard` isolates each system: one failing subsystem no longer
         takes the other twelve down with it, and respawn in particular
         can no longer be starved by anything upstream.  Failures are
         counted rather than logged per-tick — at 45Hz a logging loop
         would be its own outage. */
      const guard = (label, fn) => {
        try { fn(); } catch (e) { this._tickGuardErr(label, e); }
      };


      /* v2.3.3325: a move the budget could not cover is followed on between
         the phone's moves (movement.js), before the monsters look for whom
         to chase.  An empty Set almost every tick. */
      guard('moveFollow', () => this._tickMoveFollow(Date.now()));

      // Monster AI tick
      guard('monsters', () => this._tickMonsters());

      /* v2.3.2996: a fire goblin's burn ticks on its own clock, after the
         monsters' hits of this tick have set it (monsterstatus.js). */
      guard('burns', () => this._tickMonsterBurns(Date.now()));

      /* v2.3.3264: a player's weapon statuses on players tick by the monster
         table's own clock (pvpextras.js) */
      guard('pvpStatuses', () => this._tickPvpStatuses(Date.now()));

      /* v2.3.2824: windup abilities (whirlwind) strike when their ring ends. */
      guard('abilWindups', () => this._tickAbilityWindups(Date.now()));

      /* v2.3.3265: the test panel's sparring clones move and fight (spar.js),
         before the player-state flush below sends what their blows did */
      guard('spar', () => this._tickSpar(Date.now()));

      // Gather-node respawn tick (cheap; iterates Object.keys(this.nodes))
      guard('nodes', () => this._tickNodes());

      // Loot pile expiry tick -- piles older than LOOT_EXPIRY_MS get
      // despawned with a broadcast event so clients drop them too.
      guard('loot', () => this._tickLoot());

      // Extraction state sweep -- walk-away cancel is silent on the
      // client so any extraction_start without a matching node_strike
      // sits in this.extractions until cleaned here.
      guard('extractions', () => this._sweepStaleExtractions(Date.now()));

      // Player respawn tick — flip dying=>alive when respawnAt elapses.
      // Cheap; iterates active player entries.
      guard('respawn', () => this._tickPlayerRespawn());

      // v2.3.3260: a body left in a fight goes when its time is up, or once
      // it has died and come back (linger.js).  Cheap: an empty Map most ticks.
      guard('linger', () => this._lingerSweep(Date.now()));
      guard('bodytake', () => this._bodyTakeSweep(Date.now()));   /* v2.3.4455 */

      // v2.3.1121: duel housekeeping — expire stale challenges, enforce
      // the 15s reconnect-grace forfeit.  Cheap map walks.
      guard('duels', () => this._tickDuels(Date.now()));

      // v2.3.1125: clan-war endings (30-min timer; also resolved lazily
      // on wake for wars that end in an empty room).
      guard('clanWars', () => this._tickClanWars(Date.now()));
      // v2.3.3313: alliance wars' endings (alliance.js; also lazily on wake)
      guard('allyWars', () => this._tickAllyWars(Date.now()));

      // v2.3.1622: expire pending clan invites + trade offers.  Both
      // maps had a TTL that was only ever used to reject a late accept;
      // nothing deleted the entries, so they grew for the life of the
      // DO.  Cheap map walks, same slot shape as trades2/party below.
      guard('clanInvites', () => this._tickClanInvites(Date.now()));
      guard('tradeOffers', () => this._tickTradeOffers(Date.now()));

      // v2.3.1126: arena housekeeping -- gather timer, deferred match
      // activation, post-completion cleanup.
      guard('arena', () => this._tickArena(Date.now()));

      // v2.3.1127: dungeon instances -- wave advancement on all-dead,
      // boss spawn, completion settlement, empty-instance sweep.
      guard('dungeons', () => this._tickDungeons(Date.now()));

      // v2.3.1129: unanswered threat countdowns expire as "ignored"
      // (consent pair granted, both sides notified).
      guard('threats', () => this._tickThreats(Date.now()));
      /* v2.3.3058: No man's land's skulls count down in the game's time */
      guard('nml', () => this._tickNml(Date.now()));

      // v2.3.1149: global cadence settlement -- rate-limited to one
      // storage read per ~60s per DO lifetime (the _opPruneMaybe
      // pattern).  Joins and deposits also resolve lazily, so this
      // slot only matters for a room that stays occupied across a
      // week boundary.  v2.3.1150: the daily metrics snapshot rides
      // the same slot (same reasoning: covers a room occupied across
      // midnight with no joins).
      {
        const nowJp = Date.now();
        if (!this._lastJackpotCheck || nowJp - this._lastJackpotCheck > 60000) {
          this._lastJackpotCheck = nowJp;
          this._jackpotMaybeResolve(nowJp).catch(() => {});
        }
        /* ═══ v2.3.2438: HOUSEKEEPING, ONE PAGE AT A TIME ═══
           The oplog prune (inbox.js) and the daily metric (liveops.js) used
           to be single calls that listed a whole prefix and held the input
           gate until they finished -- on the JOIN path.  They are jobs now:
           each call does one bounded page and returns.  This slot is their
           only driver; a join never waits on either.  They run only while
           the room is occupied, which is the only time anyone can notice a
           stall and the only time the tick runs at all (rule 12). */
        if (!this._lastHousekeep || nowJp - this._lastHousekeep > HOUSEKEEP_SLOT_MS) {
          this._lastHousekeep = nowJp;
          /* v2.3.4505: the prune waits while the General Store has a sale a
             restart caught half done (market.js _mktSettleWait): the stamps
             it would delete are what says which legs were paid */
          /* v2.3.4842: and while the Auction House's shelf has not been
             rebuilt since the restart (store.js _stSettleWait): both are
             asked, so both heals start in the same slot */
          const _mktWait = !!(this._mktSettleWait && this._mktSettleWait());
          const _stWait = !!(this._stSettleWait && this._stSettleWait());
          const _arWait = !!(this._arenaSettleWait && this._arenaSettleWait());   /* v2.3.5089: and an arena match's plan (gladiator.js) */
          if (!_mktWait && !_stWait && !_arWait) this._opPruneMaybe(nowJp).catch(() => {});
          this._metricsMaybe(nowJp).catch(() => {});
        }
        /* v2.3.3140: the daily quests' counted progress is written here at
           most every 30 s, and a room busy across midnight (UTC) turns its
           players' day over (dailyrewards.js; self-gated to every 10 s, and
           it touches only the records of players online) */
        try { this._drTick(nowJp); } catch (e) { /* never the tick's problem */ }
      }

      // v2.3.1132: expire idle two-sided trade sessions + invites.
      guard('trades2', () => this._tickTrades2(Date.now()));

      // v2.3.1185: party housekeeping -- expire invites, sweep members
      // past the offline grace, re-echo rosters at the vitals cadence
      // (cross-zone HP bars).  Cheap map walks; rooms rarely hold more
      // than a handful of parties.
      guard('parties', () => this._tickParties(Date.now()));   /* v2.3.4653: guarded (S3-1, below) */

      // HP regen tick — every REGEN_TICKS server ticks (~660 ms at TICK_RATE=22).
      // v2.3.2062: the interval is NAMED now because the Mana Draught's regen
      // floor is derived from it (cooking.js) -- a per-tick amount computed
      // against a cadence written as a bare 30 in one file and assumed in
      // another is a drift waiting to happen.
      // Skip when no one needs healing to avoid wasted iteration.
      regenCounter++;
      if (regenCounter >= REGEN_TICKS) {
        regenCounter = 0;
        guard('regen', () => this._tickPlayerRegen());   /* v2.3.4653 */
      }

      // §16.8 aggregated player_state flush.  Tick-path mutations
      // (monster attacks, regen, respawn, combat XP) queue here
      // instead of emitting per-mutation, so multiple per-tick
      // updates to the same player collapse to one wire emit.
      guard('flush', () => this._flushPendingPlayerStates());   /* v2.3.4653 */

      /* Periodic ping for RTT estimation + idle-session eviction
         (every ~3s at 30Hz).  Body hoisted to _tickPingAndAfk
         (v2.3.1913) so the AFK sweep can be exercised directly by
         test/afk.test.mjs -- this suite never starts the real 22 ms
         interval (the tick.test.mjs convention). */
      pingCounter++;
      if (pingCounter >= 90) {
        pingCounter = 0;
        guard('pingAfk', () => this._tickPingAndAfk(Date.now()));   /* v2.3.4653 */
      }

      /* ═══ v2.3.1575: INTEREST MANAGEMENT ═══
       *
       * The tick used to fan EVERY dirty zone's entities out to EVERY
       * socket in the room, and the client threw almost all of it away
       * -- wsClient.js reads only `msg.monsters[myZone]`, and
       * entityRenderer.js skips any peer whose zone differs.  Measured
       * on the real GameRoom (7 zones x 25 monsters): monsters were
       * 66% of all egress with only 14% of that the receiver's own
       * zone, players another 31% room-wide, events just 1%.  ~85% of
       * every byte sent was unusable by the receiver, which is why a
       * player standing ALONE in a zone still pulled 204 KB/s
       * (~1.5 Mbit/s) -- brutal on the primary platform, iPhone Safari
       * on cellular.  CPU was never the problem (load-tick.mjs: 1 ms of
       * a 22 ms budget at 120 players), so every prior optimization
       * tuned the CONTENTS of the broadcast and none tuned its
       * AUDIENCE.  This does the latter.
       *
       * Scoped: monsters + nodes, to the receiver's own zone.  This also
       * stops dungeon instances leaking their contents to the whole room.
       * NOT scoped: `events` -- they measured at 1% of egress, and the
       * buffer mixes zone-local combat with room-wide social relays
       * (chat/emote/clan), so filtering them buys ~nothing and risks
       * silently dropping social traffic.  Left exactly as it was.
       *
       * Players: same-zone peers keep full 45Hz fidelity.  Out-of-zone
       * peers ride a 1 Hz PRESENCE ROSTER instead of the per-tick dirty
       * list -- they cannot be rendered (the renderer skips them), but
       * the client's ghost-sweep DELETES any peer silent for 10 s and
       * derives the online count from that map, so dropping them
       * outright would collapse the roster to your own zone.  1 Hz
       * gives that sweep 10x margin.  The roster is unconditional (all
       * players, not just dirty) so an idle peer can never age out.
       *
       * Deploy-order safe with NO caps flag (rule 19): an old client
       * already ignores other-zone entities and already tolerates a
       * 1 Hz peer refresh, so nothing is claimed and nothing changes
       * for it.  Serialization stays "build once, send many" -- now
       * once per (zone, protocolVersion) group rather than once per
       * protocol version. */
      const presenceTick = (this.tickSeq % this.PRESENCE_REFRESH_TICKS) === 0;

      const hasDirty = this.dirtyPlayers.size > 0;
      const hasEvents = this.eventBuffer.length > 0;
      const hasMonsters = this.dirtyMonsters.size > 0;
      const hasNodes = this.dirtyNodes.size > 0;
      /* v2.3.3197: far players held back (FAR_PLAYERS) keep a quiet tick
         going until they are sent, so the last of a walk is never stuck */
      const farOn = !this._farPlayersOff();
      /* v2.3.3243: 0 -- no far send, the far players go with the roster */
      const farEvery = farOn ? this._farEveryMs() : 0;
      if (!farOn && this._farPending) this._farPending = null;
      const farWaiting = farEvery > 0 && !!this._farPending && this._farPending.size > 0
        && Date.now() - (this._farLastAt || 0) >= farEvery;
      if (!hasDirty && !hasEvents && !hasMonsters && !hasNodes && !presenceTick && !farWaiting) { this.tickSeq++; return; }

      const seq = this.tickSeq++;
      const ts = Date.now();

      /* v2.3.3123: the others' pets (petbook.js _petWireRefresh), unless
         `petshow: false` -- read once a tick, not once a player */
      const petShow = !(this._petShowOff && this._petShowOff());
      /* v2.3.3197: positions and velocities in whole numbers (FAR_PLAYERS
         note), unless `roundpos: false` */
      const rp = this._roundPosOff() ? (v) => v : (v) => (typeof v === 'number' ? Math.round(v) : v);
      /* v2.3.7183: memoize playerWire per player per tick -- previously rebuilt
         up to 3-4x per tick across _steadyHold, _steadySent, roster, playersPart,
         and playerEntryOf; returned objects are read-only. */
      const playerWireCache = new Map();
      const playerWire = (ps) => {
        let w = playerWireCache.get(ps);
        if (w !== undefined) return w;
        const eqg = armourGradeWire(ps);
        w = {
        x: rp(ps.x), y: rp(ps.y), d: ps.d, z: ps.z, vx: rp(ps.vx), vy: rp(ps.vy),
        f: ps.f, eqc: ps.eqc, eql: ps.eql, eqs: ps.eqs, ex: ps.ex,
        /* v2.3.1576: verified Hemi Bro token id, or undefined.  SERVER-OWNED
           (broverify.js is the only writer) and absent from
           TRACK_COSMETIC_KEYS, so a client cannot set it by sending it. */
        bro: ps.bro,
        /* v2.3.3255: how many Hemi Bros their linked wallet holds
           (broverify.js, server-owned like `bro`): the checkmark at 1 or
           more, the number on their profile.  Absent at 0, so everyone
           else's wire is unchanged. */
        ...(ps.broN > 0 ? { brn: ps.broN } : {}),
        /* v2.3.3015: sprinting -- a step this worker paid for in the last
           SPRINT.WIRE_MS (sprint.js _sprintWire), so the others draw their
           legs at its pace.  Absent when walking: their wire is unchanged.
           `spr`, not the move's `sp`: in a PLAYER's data `sp` is the shirt
           pattern (join, the track relay, state_sync's players), and a peer
           update read through peerCosmetics.js would take a 1 for one. */
        ...(this._sprintWire(ps, ts) ? { spr: 1 } : {}),
        /* v2.3.3776: on the skateboard (ride.js), the worker's own word;
           absent on foot, so everyone else's wire is unchanged */
        ...(this._rideWire(ps) ? { brd: 1 } : {}),
        /* v2.3.3058: No man's land's skull, 'r' or 'w' (nomansland.js);
           absent with none, so everyone else's wire is unchanged */
        ...(ps._nml && (ps._nml.red > 0 || ps._nml.white > 0) ? { sk: ps._nml.red > 0 ? 'r' : 'w' } : {}),
        /* v2.3.3123: the pet out with them, 'kind.stage.gold.size.lv'
           (petbook.js petWireOf), so everyone else draws it beside them;
           absent with none, so a player with no pet's wire is unchanged.
           `pw`, NOT `pt` -- in a PLAYER's data `pt` is the pants (join, the
           track relay, peerCosmetics.js), the same trap `spr` avoids with
           `sp` -- and not `pet`, the old client-relayed one the profile card
           reads. */
        ...(petShow && ps._petWire ? { pw: ps._petWire } : {}),
        /* v2.3.3142: the worn torso's and greaves' grades, 'rn' etc.
           (gearprov.js armourGradeWire); absent in plain armour, so everyone
           else's wire is unchanged */
        ...(eqg ? { eqg } : {}),
        /* v2.3.3392: a held pose -- sit, sleep, flop, a dance (poses.js) --
           so a phone that comes near later draws them sitting; absent when
           not posing, so everyone else's wire is unchanged */
        ...(ps.po ? { po: ps.po } : {}),
      };
        playerWireCache.set(ps, w);
        return w;
      };

      /* v2.3.3246: a far player in a phone's roster (ROSTER): the first six
         fields of their whole entry, in its order */
      const slimWire = (ps) => ({ x: rp(ps.x), y: rp(ps.y), d: ps.d, z: ps.z, vx: rp(ps.vx), vy: rp(ps.vy) });

      // Dirty players bucketed by the zone they are standing in, so a
      // group only pays for the peers its members can actually see.
      const dirtyByZone = new Map();
      /* v2.3.3203: a Wheel player walking steadily -- along the line their
         last update drew them on every phone -- is held for the next tick
         (steadymovers.js); presence ticks hold nobody */
      const steadyOn = !this._steadyOff();
      const steady = steadyOn && !presenceTick;
      let held = null;
      /* v2.3.3246: who changed since the last roster (ROSTER) */
      const slimOn = !this._slimRosterOff();
      /* v2.3.3250: presence v2 (presence2.js) rides on the slim roster */
      const pres2On = slimOn && !this._presence2Off();
      const rosterMoved = slimOn ? (this._rosterMoved || (this._rosterMoved = new Set())) : null;
      for (const id of this.dirtyPlayers) {
        const ps = this.playerState[id];
        if (!ps) continue;
        if (rosterMoved) rosterMoved.add(id);
        if (steady && ps.z === WHEEL_ZONE && this._steadyHold(id, playerWire(ps), ts, this._movePathAt(ps))   /* v2.3.3732: a glide's own time (movepath.js) */) {
          (held || (held = [])).push(id);
          continue;
        }
        let arr = dirtyByZone.get(ps.z);
        if (!arr) dirtyByZone.set(ps.z, arr = []);
        arr.push([id, ps]);
      }
      this.dirtyPlayers.clear();
      if (held) for (const id of held) this.dirtyPlayers.add(id);
      if (presenceTick) this._steadyPrune();

      /* v2.3.3197: FAR PLAYERS (the note at FAR_PLAYERS).  Everyone who moved
         in the Wheel since the last far send waits in _farPending, in the order
         they first moved; when EVERY_MS has passed, every v2 session there is
         sent all of them at once, at where they are now (farList, the same list
         for everyone).  A presence tick's roster already carries everyone. */
      const wheelDirty = farOn ? (dirtyByZone.get(WHEEL_ZONE) || null) : null;
      /* v2.3.3243: only kept for a far send of their own (`far_ms`); with the
         roster alone nobody waits */
      if (wheelDirty && farEvery > 0) {
        if (!this._farPending) this._farPending = new Set();
        for (const [id] of wheelDirty) this._farPending.add(id);
      }
      const farDue = farEvery > 0 && !!this._farPending && this._farPending.size > 0
        && ts - (this._farLastAt || 0) >= farEvery;
      const farFlush = farOn && (presenceTick || farDue);
      let farList = null;
      if (farDue && !presenceTick) {
        farList = [];
        for (const id of this._farPending) {
          const ps = this.playerState[id];
          if (ps && ps.z === WHEEL_ZONE) {
            farList.push([id, ps]);
            /* v2.3.3203: every phone in the Wheel gets this list, so it is
               what went out for these players (steadymovers.js) */
            if (steady) this._steadySent(id, playerWire(ps), ts, this._movePathAt(ps));
          }
        }
      }
      /* What of the Wheel's players one v2 session there is sent, when it is
         not simply the zone's shared list (null): on a far send, farList; on
         any other tick but the roster's, only this tick's movers within
         NEAR_R of it -- itself included, as before.  null too when every
         mover is near it, so a crowd in town still shares one string. */
      const NEAR2 = FAR_PLAYERS.NEAR_R * FAR_PLAYERS.NEAR_R;
      const playersPlanFor = (rps, s) => {
        if (presenceTick) return rosterPlanFor(rps, s);   /* v2.3.3246 */
        if (!farOn) return null;
        /* v2.3.3250: a pres-2 phone whose world map is shut is sent no far
           player: on a far send it takes this tick's near movers instead */
        const blind = pres2On && !!(s && s.pres2) && !(s._mapWatchUntil > ts);
        if (farList && !blind) return { list: farList, far: true };
        if (!wheelDirty) return null;
        const x = rps.x, y = rps.y;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        let near = null;
        for (let i = 0; i < wheelDirty.length; i++) {
          const q = wheelDirty[i][1];
          const dx = q.x - x, dy = q.y - y;
          if (dx * dx + dy * dy <= NEAR2) { if (near) near.push(wheelDirty[i]); }
          else if (!near) near = wheelDirty.slice(0, i);   /* the first far one: keep the near ones before it */
        }
        return near ? { list: near, far: false } : null;
      };

      // 1 Hz presence roster -- EVERY connected player, dirty or not
      // (see the ghost-sweep note above; an idle peer is never dirty).
      let roster = null;
      /* v2.3.3246: the roster's players in its order, and the far ones whose
         slim entry is due (ROSTER): changed since the last roster, or not
         sent for FAR_STILL_MS */
      let rosterPairs = null, rosterDue = null;
      if (presenceTick) {
        roster = Object.create(null);
        rosterPairs = [];
        for (const id in this.playerState) {
          const ps = this.playerState[id];
          if (ps) {
            roster[id] = playerWire(ps);
            rosterPairs.push([id, ps]);
            /* v2.3.3203: the roster is what went out for everyone in it */
            if (steadyOn && ps.z === WHEEL_ZONE) this._steadySent(id, roster[id], ts, this._movePathAt(ps));
          }
        }
        if (slimOn) {
          const at = this._rosterSlimAt || (this._rosterSlimAt = new Map());
          rosterDue = new Set();
          for (const [id] of rosterPairs) {
            const was = at.get(id);
            if (rosterMoved.has(id) || was === undefined || !(ts - was < ROSTER.FAR_STILL_MS)) rosterDue.add(id);
          }
        }
      }
      /* v2.3.3246: one v2 Wheel phone's roster -- the players near it whole,
         the far ones slim and only when due (ROSTER), in the roster's order;
         null (the zone's whole roster) with the slim roster off */
      const rosterPlanFor = (rps, s) => {
        if (!rosterDue) return null;
        const x = rps.x, y = rps.y;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        /* v2.3.3250: a pres-2 phone (presence2.js) is told its party whole,
           wherever they are, and far players only while its world map is
           open -- every one of them on the first roster of a watch */
        const p2 = pres2On && !!(s && s.pres2);
        const watching = p2 && s._mapWatchUntil > ts;
        const fresh = watching && !!s._mapWatchFresh;
        const party = p2 ? this._presence2Party(s.id) : null;
        const list = [];
        for (const e of rosterPairs) {
          const q = e[1];
          const dx = q.x - x, dy = q.y - y;
          if (q.z === rps.z && dx * dx + dy * dy <= NEAR2) list.push(e);
          else if (party && party.has(e[0])) list.push(e);
          else if (!p2 || watching) { if (fresh || rosterDue.has(e[0])) list.push([e[0], q, true]); }
        }
        if (fresh) s._mapWatchFresh = false;
        return { list, far: false };
      };

      /* Batched game events (capped).  v2.3.1163: overflow used to be
         dropped (slice-then-wipe threw away everything past the cap);
         splice keeps the remainder queued so a burst tick delays
         events instead of losing them (handoff item L).

         v2.3.1618: that cap counts ENTRIES, never bytes -- 500 events of
         unbounded size was a legal tick payload, and this array is
         re-stringified once per (zone, protocolVersion) group below, so
         an oversized frame is paid for repeatedly on the single DO
         thread.  A byte ceiling now runs alongside the count.  The
         v2.3.1163 property is preserved exactly: whatever does not fit
         STAYS QUEUED for the next tick rather than being discarded, so
         this delays a burst, it does not lose it.  At least one event
         always goes through, so a single oversized entry can never wedge
         the queue behind it. */
      let events = null;
      /* v2.3.3245: the strings measured here are each event's JSON for the
         tick's messages too (eventsPart below) */
      let eventJson = null;
      if (hasEvents) {
        const cap = Math.min(this.eventBuffer.length, this.EVENTS_PER_TICK_CAP);
        let take = 0, bytes = 0;
        eventJson = [];
        while (take < cap) {
          const j = JSON.stringify(this.eventBuffer[take]);
          if (take > 0 && bytes + j.length > this.EVENT_BYTES_PER_TICK) break;
          bytes += j.length; eventJson.push(j); take++;
        }
        events = this.eventBuffer.splice(0, take);
        /* v2.3.5543 (RT-1 N10): the relays sent leave the queue's byte count (relay.js) */
        if (this._relayQueued) this._relayDrained(events);
      }
      /* v2.3.3245: where each event happened (eventplace.js), or null when
         none of this tick's has a place -- then every phone is sent every
         event, exactly as before */
      const places = events ? this._eventPlaces(events) : null;

      /* ═══ v2.3.1981: A MUTED LINE IS NEVER SENT ═══
         Room chat and emotes are the one relay family that is deliberately
         NOT zone-scoped, and they ride this shared `events` array -- one
         push, fanned to every socket.  A mute therefore cannot be applied
         where the message is produced; it has to be applied HERE, per
         recipient, or the muted text is on the muter's wire and "mute" is
         only a rendering choice their client happens to make (chatmod.js
         header, point 2).
         Cost on a normal tick: one pass over the batch that finds no
         mutable type and returns null, after which every session takes
         the untouched fast path below. */
      const chatSpeakers = events ? this._chatModSpeakers(events) : null;

      /* v2.3.1735: `st` = _stunUntil, and it has to be here or the stun is
         an INVISIBLE mechanic in every server zone.  Shield Bash stamps
         m._stunUntil (abilities.js) and the tick already honours it fully —
         ccMoveMult goes to 0, so a stunned monster cannot chase, swing,
         throw or start a telegraph.  But this projection has only ever
         carried id/x/y/hp/alive, so the CLIENT was never told: the monster
         simply stood still for 800ms with no stars, no countdown, nothing to
         explain why.  The owner asked for the stun to read on screen, and
         the readout it feeds (entityRenderer's stun timer + the star ring)
         cannot exist without the field.
         Sent as an ABSOLUTE epoch ms, matching how the client already stores
         _stunUntil for its own local-AI stuns (monsterCombat.js), and
         omitted entirely once expired so a dead stun costs zero bytes on
         every subsequent tick. */
      const monsterWire = (m) => {
        const w = {
          id: m.id, x: Math.round(m.x), y: Math.round(m.y),
          hp: m.hp, alive: m.alive,
        };
        if (m._stunUntil && m._stunUntil > ts) w.st = m._stunUntil;
        /* v2.3.2221: the burrow phase, following w.st's precedent exactly —
           a conditional field, absent on the overwhelming majority of ticks.
           Without it a client that joins or resyncs mid-pile renders an
           ordinary snowman that shrugs off every hit, which reads as a bug
           rather than a mechanic. Old clients ignore the key. */
        if (m._burPhase) w.ph = m._burPhase;
        /* v2.3.2224: a slime mid-swell, for the same reason w.ph exists —
           joining next to one and seeing an ordinary slime standing at 0 hp
           gives no warning at all before it goes off. */
        if (m._burstUntil && m._burstUntil > ts) w.bu = m._burstUntil;
        /* ═══ v2.3.2295: WHO THIS MONSTER IS CHASING ═══
           Owner: "on the monsters when they notice you put a brief exclamation
           point over their head to cue you in that you're being targeted."

           The client has had `_aggroed`/`_aggroTs` and a 600ms flash since the
           local-AI days, and both are DEAD in production: monsterCombat.js
           skips all local AI when server monsters are active, so nothing has
           written those fields in a server zone for a long time and the cue
           has never fired for a real player. The server has always known --
           m.targetId, set in the chase branch of index.js -- it just never
           said so. It does now, and the flash comes back to life.

           The PLAYER ID, not a boolean "targeting you". `buildFor` serialises
           ONE payload per (zone, protocolVersion) and shares it across every
           recipient in that zone, so a recipient-relative field would either
           be wrong for everyone but the first or force a per-session
           serialisation of the hottest message in the game. An id is the same
           for all of them; the client compares it to its own.

           Conditional, exactly like w.st/w.ph/w.bu above: a wandering monster
           (the overwhelming majority, most ticks) sends nothing. Old clients
           ignore the key, and a v1 session gets it in its full list on the
           same terms -- so this is deploy-order safe in both directions. */
        if (m.targetId) w.tg = m.targetId;
        /* ...and for a short window after it DROPS one, an explicit null. The
           cue is an edge, so a client that only ever hears "chasing X" holds
           that forever: the same monster re-acquiring you later would look like
           no change at all and never flash again. Two seconds is many ticks --
           the monster is dirty on the tick it loses aggro (it stops) and on the
           ones after (it wanders) -- so the null lands even if a frame is
           dropped, and then costs nothing again. index.js stamps _tgLost at
           both places a target is cleared. */
        else if (m._tgLost && ts - m._tgLost < 2000) w.tg = null;
        return w;
      };
      // Gather-node deltas carry only state-change fields (alive /
      // respawnAt).  The full node payload (type / x / y / tierLvl) is
      // sent once at state_sync or zone change; the client already has
      // the position.
      const nodeWire = (n) => ({ id: n.id, alive: n.alive, respawnAt: n.respawnAt });

      /* Monster + node deltas stay protocol-versioned: v1 sessions get
         every entity in the zone (legacy behavior); v2 sessions get
         only the entities marked dirty this tick (client merges by id,
         so unsent entries keep their last-known state). */
      /* v2.3.1981: `muted` is the recipient's mute Set, or null for the
         (overwhelmingly common) unmuted case.  Sessions whose mutes do not
         intersect this tick's speakers pass null and keep sharing the
         plain per-(zone, protocolVersion) serialization. */
      /* v2.3.2978: `interest` -- for a v2 session in the Wheel, the monsters
         it hears about ({seen, entered}, wheelzone.js _wheelInterest); null
         everywhere else, which is the unchanged shared path. */
      /* v2.3.3197: `plan` -- playersPlanFor's answer for a v2 session in the
         Wheel (never on a presence tick); null is the zone's list, as before */
      /* v2.3.3245: `sel` -- the events this phone is sent (eventsFor below) */
      const buildFor = (zone, pv, muted, interest, plan, sel) => {
        const d = { type: 'tick', seq, ts };
        let any = false;

        const players = Object.create(null);
        let hasPlayers = false;
        if (plan) {
          /* v2.3.3246: a roster plan's far player is slim (ROSTER) */
          for (const [id, ps, slim] of plan.list) { players[id] = slim ? slimWire(ps) : playerWire(ps); hasPlayers = true; }
        } else {
          if (roster) {
            for (const id of Object.keys(roster)) { players[id] = roster[id]; hasPlayers = true; }
          }
          const dz = dirtyByZone.get(zone);
          if (dz) {
            for (const [id, ps] of dz) { players[id] = playerWire(ps); hasPlayers = true; }
          }
        }
        if (hasPlayers) { d.players = players; any = true; }

        if (events) {
          /* v2.3.1981: drop the muted speakers' chat/emote out of THIS
             recipient's frame.  Everything else they do still relays --
             mute is a chat control, not an invisible interaction block
             (MUTABLE_RELAY_TYPES, chatmod.js).  An empty result leaves
             `any` alone, so a tick whose only content was a muted line
             produces no frame at all rather than an empty one. */
          const list = sel.idx ? sel.idx.map((i) => events[i]) : events;
          const ev = muted
            ? list.filter((e) => { const sp = this._chatModSpeakerOf(e); return !(sp && muted.has(sp)); })
            : list;
          if (ev.length) { d.events = ev; any = true; }
        }

        // Zone-scoped entities.  A session with no resolved zone (still
        // pre-join) simply gets none -- its state_sync carries the world.
        if (zone) {
          if (this.dirtyMonsters.has(zone) || (interest && interest.entered.size > 0)) {
            const monsters = this.monsters[zone];
            if (monsters) {
              let list = null;
              if (interest) {
                /* the Wheel: the dirty ones in reach, and every one that just
                   came into reach, whole */
                const ids = this.dirtyMonsterIds[zone];
                const changed = monsters.filter((m) => interest.seen.has(m.id)
                  && (interest.entered.has(m.id) || (ids && ids.has(m.id))));
                if (changed.length > 0) list = changed;
              } else if (pv === 2) {
                const ids = this.dirtyMonsterIds[zone];
                if (ids) {
                  const changed = monsters.filter((m) => ids.has(m.id));
                  if (changed.length > 0) list = changed;
                }
              } else {
                list = monsters;
              }
              if (list) {
                const mData = Object.create(null);
                mData[zone] = list.map(monsterWire);
                d.monsters = mData;
                any = true;
              }
            }
          }
          if (this.dirtyNodes.has(zone)) {
            const nodes = this.nodes[zone];
            if (nodes) {
              let list = null;
              if (pv === 2) {
                const ids = this.dirtyNodeIds[zone];
                if (ids) {
                  const changed = nodes.filter((n) => ids.has(n.id));
                  if (changed.length > 0) list = changed;
                }
              } else {
                list = nodes;
              }
              if (list) {
                const nData = Object.create(null);
                nData[zone] = list.map(nodeWire);
                d.nodes = nData;
                any = true;
              }
            }
          }
        }

        return any ? JSON.stringify(d) : null;
      };

      /* ═══ v2.3.3195: THE SHARED PARTS OF A TICK ARE SERIALISED ONCE ═══
         The bot load test (docs/specs/load-test.md) found the Wheel paying
         for its own interest rule: every v2 Wheel session gets its own key
         above (it hears only the monsters near it), so buildFor ran once PER
         PLAYER, and each run re-built and re-stringified EVERY moving
         player in the Wheel -- the same players object, N times a tick.  At
         100 players that was 43% of the room's own CPU (a profile of
         load-wheel.mjs), and since the next tick waits for this one to end,
         a slower tick is also a slower world: monsters step a fixed amount a
         tick.

         buildShared sends the SAME BYTES: the parts every recipient shares
         -- the players for a zone, the events for a mute key, a zone's
         nodes, a non-interest zone's monsters -- are stringified once a tick
         and kept, a monster's wire once a tick however many players hear
         it, and each message is put together from those strings in
         JSON.stringify's own key order (type, seq, ts, players, events,
         monsters, nodes).  Only the Wheel's per-player monster list is still
         built per player.  Tests set `_tickShareVerify` and every message is
         built both ways and compared byte for byte (tick-share.test.mjs);
         `tickshare: false` in the live flags puts buildFor back.  So a
         change to what a tick carries goes in BOTH builders -- buildFor and
         the parts below -- and tick-share.test.mjs fails until they agree. */
      const tickHead = '{"type":"tick","seq":' + JSON.stringify(seq) + ',"ts":' + JSON.stringify(ts);
      const playersByZoneJson = new Map();
      const eventsByMuteJson = new Map();
      const monstersSharedJson = new Map();
      const nodesSharedJson = new Map();
      const monsterJson = new Map();
      const monsterJsonOf = (m) => {
        let j = monsterJson.get(m);
        if (j === undefined) { j = JSON.stringify(monsterWire(m)); monsterJson.set(m, j); }
        return j;
      };
      const zoneListJson = (zone, list) => '{' + JSON.stringify(zone) + ':[' + list.map(monsterJsonOf).join(',') + ']}';
      /* v2.3.3318: a monster as the zone snapshot says it, for a phone that
         first meets it in this tick (wheelnear.js `mw`), made once a tick */
      const wholeJson = new Map();
      const wholeJsonOf = (m) => {
        let j = wholeJson.get(m);
        if (j === undefined) { j = JSON.stringify(monsterSnapWire(m)); wholeJson.set(m, j); }
        return j;
      };
      const playersPart = (zone) => {
        if (playersByZoneJson.has(zone)) return playersByZoneJson.get(zone);
        const players = Object.create(null);
        let hasPlayers = false;
        if (roster) {
          for (const id of Object.keys(roster)) { players[id] = roster[id]; hasPlayers = true; }
        }
        const dz = dirtyByZone.get(zone);
        if (dz) {
          for (const [id, ps] of dz) { players[id] = playerWire(ps); hasPlayers = true; }
        }
        const out = hasPlayers ? JSON.stringify(players) : null;
        playersByZoneJson.set(zone, out);
        return out;
      };
      /* v2.3.3197: a plan's players (playersPlanFor), each player's entry
         stringified once a tick however many sessions get it, and farList's
         whole list once.  An id JSON.stringify would move to the front of an
         object (an array index) is put in an object instead, so the bytes stay
         buildFor's in every case. */
      const playerEntryJson = new Map();
      const playerEntryOf = (id, ps) => {
        let j = playerEntryJson.get(id);
        if (j === undefined) { j = JSON.stringify(id) + ':' + JSON.stringify(playerWire(ps)); playerEntryJson.set(id, j); }
        return j;
      };
      /* v2.3.3246: and a far player's slim roster entry (ROSTER) */
      const slimEntryJson = new Map();
      const slimEntryOf = (id, ps) => {
        let j = slimEntryJson.get(id);
        if (j === undefined) { j = JSON.stringify(id) + ':' + JSON.stringify(slimWire(ps)); slimEntryJson.set(id, j); }
        return j;
      };
      let indexIds;
      const anyIndexId = () => {
        if (indexIds === undefined) {
          indexIds = false;
          for (const l of [wheelDirty, farList, rosterPairs]) if (l) for (const [id] of l) if (indexLikeKey(id)) { indexIds = true; break; }
        }
        return indexIds;
      };
      let farListJson;
      const planPart = (plan) => {
        if (plan.far && farListJson !== undefined) return farListJson;
        let out = null;
        if (plan.list.length > 0) {
          if (anyIndexId()) {
            const players = Object.create(null);
            for (const [id, ps, slim] of plan.list) players[id] = slim ? slimWire(ps) : playerWire(ps);
            out = JSON.stringify(players);
          } else {
            out = '{' + plan.list.map(([id, ps, slim]) => (slim ? slimEntryOf(id, ps) : playerEntryOf(id, ps))).join(',') + '}';
          }
        }
        if (plan.far) farListJson = out;
        return out;
      };
      /* v2.3.3245: a phone's events put together from each event's JSON,
         made once a tick where the batch was measured (above) -- the bytes
         JSON.stringify gives the list (an event is a plain object), whichever
         events it is sent */
      const eventsPart = (muteKey, muted, sel) => {
        if (!events) return null;
        const k = sel.sig + muteKey;
        if (eventsByMuteJson.has(k)) return eventsByMuteJson.get(k);
        const parts = [];
        const n = sel.idx ? sel.idx.length : events.length;
        for (let a = 0; a < n; a++) {
          const i = sel.idx ? sel.idx[a] : a;
          if (muted) { const sp = this._chatModSpeakerOf(events[i]); if (sp && muted.has(sp)) continue; }
          parts.push(eventJson[i]);
        }
        const out = parts.length ? '[' + parts.join(',') + ']' : null;
        eventsByMuteJson.set(k, out);
        return out;
      };
      /* ═══ v2.3.3245: THE EVENTS A PHONE IS SENT (eventplace.js) ═══
         Every event without a place, and each placed one this phone hears
         (eventHeardBy: the players it is about, else the phone's zone, and in
         the Wheel its surroundings when `near`).  The same answer object for
         every phone that hears the same events, so the shared parts stay
         shared: `sig` goes into the message's cache key, '' when the phone is
         sent them all (every tick with no placed event) -- the key it had
         before.  `sig` is '#' and the indices, so it never runs into the zone
         before it or the mute key ('|m:...') after it. */
      const ALL_EVENTS = { sig: '', idx: null };
      const selByIdx = new Map();
      const eventsFor = (sid, ps, near) => {
        if (!places) return ALL_EVENTS;
        let idx = null;
        for (let i = 0; i < events.length; i++) {
          const pl = places[i];
          if (!pl || eventHeardBy(pl, sid, ps, near)) { if (idx) idx.push(i); }
          else if (!idx) { idx = []; for (let j = 0; j < i; j++) idx.push(j); }
        }
        if (!idx) return ALL_EVENTS;
        const k = idx.join(',');
        let sel = selByIdx.get(k);
        if (!sel) { sel = { sig: '#' + k, idx }; selByIdx.set(k, sel); }
        return sel;
      };
      const monstersPart = (zone, pv, interest) => {
        if (!(this.dirtyMonsters.has(zone) || (interest && interest.entered.size > 0))) return null;
        const monsters = this.monsters[zone];
        if (!monsters) return null;
        if (interest) {
          const ids = this.dirtyMonsterIds[zone];
          /* the ones in reach, already in the monsters' order (wheelzone.js
             _wheelInterest `list`), not all 384 again */
          const changed = (interest.list || monsters).filter((m) => interest.seen.has(m.id)
            && (interest.entered.has(m.id) || (ids && ids.has(m.id))));
          return changed.length > 0 ? zoneListJson(zone, changed) : null;
        }
        const k = pv + '|' + zone;
        if (monstersSharedJson.has(k)) return monstersSharedJson.get(k);
        let list = null;
        if (pv === 2) {
          const ids = this.dirtyMonsterIds[zone];
          if (ids) {
            const changed = monsters.filter((m) => ids.has(m.id));
            if (changed.length > 0) list = changed;
          }
        } else {
          list = monsters;
        }
        const out = list ? zoneListJson(zone, list) : null;
        monstersSharedJson.set(k, out);
        return out;
      };
      const nodesPart = (zone, pv) => {
        if (!this.dirtyNodes.has(zone)) return null;
        const k = pv + '|' + zone;
        if (nodesSharedJson.has(k)) return nodesSharedJson.get(k);
        const nodes = this.nodes[zone];
        let out = null;
        if (nodes) {
          let list = null;
          if (pv === 2) {
            const ids = this.dirtyNodeIds[zone];
            if (ids && ids.size > 0) {
              /* v2.3.7183: O(ids.size) lookup via cached per-zone index when
                 only a few nodes changed, preserving exact `nodes` array order. */
              const nCache = this._nodeIdxByZone || (this._nodeIdxByZone = new Map());
              let rec = nCache.get(zone);
              if (!rec || rec.list !== nodes || rec.len !== nodes.length) {
                const byId = new Map();
                for (let i = 0; i < nodes.length; i++) if (nodes[i]) byId.set(nodes[i].id, i);
                rec = { list: nodes, len: nodes.length, byId, unique: byId.size === nodes.length };
                nCache.set(zone, rec);
              }
              if (rec.unique && ids.size * 4 < nodes.length) {
                if (ids.size === 1) {
                  for (const id of ids) {
                    const idx = rec.byId.get(id);
                    if (idx !== undefined) list = [nodes[idx]];
                  }
                } else {
                  const idxs = [];
                  for (const id of ids) {
                    const idx = rec.byId.get(id);
                    if (idx !== undefined) idxs.push(idx);
                  }
                  if (idxs.length > 0) {
                    idxs.sort((a, b) => a - b);
                    list = idxs.map((idx) => nodes[idx]);
                  }
                }
              } else {
                const changed = nodes.filter((n) => ids.has(n.id));
                if (changed.length > 0) list = changed;
              }
            }
          } else {
            list = nodes;
          }
          if (list) {
            const nData = Object.create(null);
            nData[zone] = list.map(nodeWire);
            out = JSON.stringify(nData);
          }
        }
        nodesSharedJson.set(k, out);
        return out;
      };
      const buildShared = (zone, pv, muteKey, muted, interest, plan, sel) => {
        const p = plan ? planPart(plan) : playersPart(zone);
        const e = eventsPart(muteKey, muted, sel);
        const mo = zone ? monstersPart(zone, pv, interest) : null;
        const no = zone ? nodesPart(zone, pv) : null;
        if (p === null && e === null && mo === null && no === null) return null;
        let out = tickHead;
        if (p !== null) out += ',"players":' + p;
        if (e !== null) out += ',"events":' + e;
        if (mo !== null) out += ',"monsters":' + mo;
        if (no !== null) out += ',"nodes":' + no;
        return out + '}';
      };
      const share = !this._tickShareOff();
      const verify = share && this._tickShareVerify;
      /* v2.3.3195: the Wheel's monsters on a grid, built at most once a tick
         for the first Wheel player's _wheelInterest, so each player walks
         only the squares in its reach (wheelzone.js _wheelMonsterGrid) */
      let wheelGridMemo;
      const wheelGrid = () => (wheelGridMemo !== undefined ? wheelGridMemo
        : (wheelGridMemo = this._wheelMonsterGrid(this.monsters[WHEEL_ZONE] || [])));

      // One serialization per (zone, protocolVersion) group, reused
      // across every socket in that group.
      const groupCache = new Map();
      /* v2.3.3250: everyone in the room and their zone, for a pres-2
         phone's `on` (presence2.js), made at most once a tick and only when
         one is due */
      let onJson;
      /* v2.3.3276: player id -> session, for a near-join phone's `pl`
         (nearjoin.js), made at most once a tick and only when one is needed */
      let bySessMap = null;
      const bySess = () => {
        if (!bySessMap) { bySessMap = new Map(); for (const [, x] of this.sessions) if (x.id) bySessMap.set(x.id, x); }
        return bySessMap;
      };
      for (const [ws, s] of this.sessions) {
        const ps = s.id ? this.playerState[s.id] : null;
        const zone = ps ? ps.z : null;
        const pv = s.protocolVersion === 2 ? 2 : 1;
        /* v2.3.1981: '' for everyone who mutes nobody who spoke this tick,
           so the cache key is byte-identical to what it was and the
           "serialize once per group, send many" property is untouched.
           A muter's key names exactly the intersection, so two players who
           mute the same flooder still share ONE serialization. */
        const muteKey = chatSpeakers ? this._chatModMuteKey(s.id, chatSpeakers) : '';
        /* v2.3.3245: a v2 phone with a place in the Wheel hears the events
           around it; any other the events of its zone (eventsFor above) */
        const near = zone === WHEEL_ZONE && pv === 2 && !!ps && typeof ps.x === 'number' && typeof ps.y === 'number';
        const sel = eventsFor(s.id, ps, near);
        let key = pv + '|' + zone + sel.sig + muteKey;
        /* v2.3.2978: a v2 session in the Wheel hears its own part of it
           (wheelzone.js INTEREST_R), so it serialises on its own; leaving the
           Wheel forgets what it had heard, so a return re-sends all in reach */
        let interest = null;
        let plan = null;
        if (near) {
          interest = this._wheelInterest(s, ps, this.monsters[zone] || [], share ? wheelGrid() : null);
          plan = playersPlanFor(ps, s);   /* v2.3.3197: far players less often; v2.3.3250: + the session (presence v2) */
          /* v2.3.7183: when a Wheel session has no monster delta in reach and no
             per-session player list (town / quiet wilds / shared farList), share
             one serialized frame across all matching sessions instead of keying
             by s.id. */
          const noMonDelta = interest.entered.size === 0
            && (!this.dirtyMonsters.has(zone) || interest.list.length === 0);
          if (noMonDelta && (!plan || plan.far)) key += plan ? '|*f' : '|*n';
          else key += '|u:' + s.id;
        } else if (s._wheelSeen) s._wheelSeen = null;
        /* v2.3.3318: out of the Wheel, the monsters it was sent whole are
           forgotten with its copies (wheelnear.js); a way back in sends its own */
        if (zone !== WHEEL_ZONE && s._wheelWhole) s._wheelWhole = null;
        let msg = groupCache.get(key);
        if (msg === undefined) {
          const muted = muteKey ? this._chatModMuteSet(s.id) : null;
          msg = share ? buildShared(zone, pv, muteKey, muted, interest, plan, sel) : buildFor(zone, pv, muted, interest, plan, sel);
          if (verify) {
            /* tests only (v2.3.3195): the message the old way, byte for byte */
            const ref = buildFor(zone, pv, muted, interest, plan, sel);
            verify.checked++;
            if (ref !== msg) { verify.mismatched++; if (!verify.first) verify.first = { zone, pv, ref, got: msg }; }
          }
          groupCache.set(key, msg);
        } else if (verify) {
          /* v2.3.7191, tests only: A FRAME TAKEN FROM THE CACHE IS COMPARED TOO,
             with the old build for the phone that takes it.  Until v2.3.7183
             every v2 phone in the Wheel had a key of its own, so each one was
             built and compared above.  Since then the ones with nothing of
             their own in a tick take one frame between them (`|*n`, `|*f`), and
             only the first of them was compared: a part that is one phone's own
             (the monsters in its reach, the players near it) put under a shared
             key by a later change to the key's rule would have gone to the
             others with every comparison green (the review of 2026-12-07).
             `taken` counts these apart from `checked`, so a test can say that
             frames WERE shared (tick-share.test section 6).  The room in play
             never comes in here: nothing but a test sets `_tickShareVerify`, and
             without it this is one look at a local that is not set. */
          const ref = buildFor(zone, pv, muteKey ? this._chatModMuteSet(s.id) : null, interest, plan, sel);
          verify.taken = (verify.taken || 0) + 1;
          if (ref !== msg) { verify.mismatched++; if (!verify.first) verify.first = { zone, pv, took: s.id, key, ref, got: msg }; }
        }
        /* v2.3.3318: a phone that came into the Wheel with only the monsters
           around it (wheelnear.js) is sent, with this tick, each monster this
           tick brings into its reach whole, the first time (`mw`, read before
           the tick's monsters).  Added to this phone's copy only: the cached
           message stays as it was (tick-share.test.mjs compares those). */
        if (interest && s._wheelWhole) {
          const mw = this._wheelNearWholeJson(s, zone, interest, wholeJsonOf);
          if (mw) msg = (msg ? msg.slice(0, -1) : tickHead) + ',"mw":' + mw + '}';
        }
        /* v2.3.3276: a near-join phone (nearjoin.js) is sent, with this tick,
           the whole look of every player this tick sends it whole who is
           around it and whose look it does not hold -- and, on the tick after
           it arrived somewhere, of everyone around it, standing still or not.
           Added to this phone's copy only: the cached message stays as it was
           (tick-share.test.mjs compares those). */
        if (s.nearJoin && s._looks && ps) {
          if (presenceTick) this._nearJoinPrune(s);   /* once a roster: only the last minute's looks */
          let extra = null;
          if (s._nearArrive) { s._nearArrive = false; extra = this._nearJoinArrivalIds(s, ps); }
          const pl = this._nearJoinLooksJson(s, ps, plan, plan ? null : roster, plan ? null : dirtyByZone.get(zone), extra, bySess);
          if (pl) msg = (msg ? msg.slice(0, -1) : tickHead) + ',"pl":' + pl + '}';
        }
        /* v2.3.3250: a pres-2 phone's roster in the Wheel says so (`nr`):
           every player near it is in it, whole (rosterPlanFor), so one
           missing from it is far or elsewhere, and the phone parks its copy
           out of sight (src/game/presence2.js) -- a far player's last copy
           would otherwise stand frozen where they were last seen, a ghost on
           the screen of anyone who walked that way.  Never while the map is
           open: the far players not due this second are missing then too,
           and the map draws them.  Added to this phone's copy only. */
        if (presenceTick && plan && msg && pres2On && s.pres2 && !(s._mapWatchUntil > ts)) msg = msg.slice(0, -1) + ',"nr":1}';
        /* v2.3.3250: a pres-2 phone's online list, every ONLINE_EVERY_MS and
           on its first tick -- it forgets a player missing from it, in place
           of the 10 s silence that far players' quiet would now trip -- with
           each one's zone, which a far player's copy no longer hears of.
           Added to this phone's copy only: the cached message stays as it
           was. */
        if (pres2On && s.pres2 && pv === 2 && !(ts - (s._onlineAt || 0) < PRESENCE2.ONLINE_EVERY_MS)) {
          if (onJson === undefined) {
            const zones = Object.create(null);
            for (const id of Object.keys(this.playerState)) { const q = this.playerState[id]; zones[id] = (q && typeof q.z === 'string') ? q.z : null; }
            onJson = JSON.stringify(zones);
          }
          msg = (msg ? msg.slice(0, -1) : tickHead) + ',"on":' + onJson + '}';
          s._onlineAt = ts;
        }
        if (msg) { try { this._send(ws, msg, 'tick'); } catch {} }   // v2.3.5193: the send door
      }

      /* v2.3.3246: the due far players went out (ROSTER); a player gone from
         the room is forgotten */
      if (rosterDue) {
        const at = this._rosterSlimAt;
        for (const id of rosterDue) at.set(id, ts);
        if (at.size > rosterPairs.length) for (const id of at.keys()) if (!this.playerState[id]) at.delete(id);
        this._rosterMoved.clear();
      } else if (presenceTick && !slimOn) {
        this._rosterMoved = null;
        this._rosterSlimAt = null;
      }

      /* v2.3.3197: the far players went out (farList, or the roster) */
      if (farFlush) {
        if (this._farPending) this._farPending.clear();
        this._farLastAt = ts;
      }

      // Cleared AFTER the send loop -- buildFor reads them lazily.
      this.dirtyMonsters.clear();
      this.dirtyNodes.clear();
      /* v2.3.1625: null-proto on RESET too -- these are rebuilt every
         tick, so a plain {} here would quietly undo the constructor's
         null-proto guarantee one tick later (TRAPS #6). */
      this.dirtyMonsterIds = Object.create(null);
      this.dirtyNodeIds = Object.create(null);
    };
  },
};
