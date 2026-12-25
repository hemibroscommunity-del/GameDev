/* ═══ v2.3.1171 (P4 decomposition): MOVEMENT extracted from
 * index.js ═══
 *
 * Behavior-frozen hoist of the webSocketMessage `case 'move'` body --
 * the hottest path in the router -- into a named handler (the switch
 * case now delegates like every other system).  Three parts, all
 * verbatim: the anti-teleport speed cap (500 px/s + 80 px burst,
 * v2.3.229-era), the accept-gated position/facing/equip merge
 * (v2.3.840 / v2.3.1092 / v2.3.1107 postures preserved), and the
 * zone-change streaming block -- protocol-v2 merged zone_state vs the
 * legacy zone_monsters/nodes/loot trio, with the explicit empty flush
 * on safe-zone entry and the v2.3.1147 zone-entry grace stamp.
 * `pong` / `track` stay inline in the router (session-local, two
 * lines each). */

import { VALID_ZONE_IDS, DUNGEON_ZONE_RE } from './data.js';
import { WHEEL_ZONE } from './wheelzone.js'; /* v2.3.3325: the Wheel's way back (MOVE_BUDGET) */
import { traceMoveShadow } from './playtrace.js';   /* v2.3.6482: a test-mode move judged in shadow (card WHO PR 3; the orchestrator's yes) */
import { sitMove } from './sitting.js';   /* v2.3.6481: a judged move on the sitting's card (card WHO PR 2; the orchestrator's yes) */

/* ═══ v2.3.3292: A ROLL IS ONLY AS LONG AS THE ONE YOU PAID FOR ═══
   `dodging` on a move is the phone's word that it is mid-roll, and the two
   player-hit paths skip a blow while it is true (combat.js
   _resolvePvPAttack's rewind, pvpextras.js _strikePlayer).  It had no limit:
   one move saying `dodging: true` left the flag up until a later move said
   otherwise, so a phone that never said otherwise took no damage from any
   player -- No man's land loot, wagered duels, the arena.  Found by the
   architecture review (2026-10-17); measured on the real room code, five
   sword hits on a "rolling" player did nothing.

   The roll's stamina is already the worker's to charge (_handleAbilityUse:
   'dodge', 'lunge', 'retreat' -- the three moves the phone plays as a roll,
   game/dodge.js).  So the charge opens the window, and the claim counts
   only inside it.  MAX_MS: the longest roll a phone plays is 700 ms
   (dodgeWindowMs: 250 + up to 250 Endurance + up to 200 Reflexes); the rest
   is the lag-comp history's 300 ms, so a blow judged against a moment late
   in a real roll still finds it.  An honest roll is unchanged; a claim with
   no paid roll behind it buys nothing.  `rollwindow: false` in the live flags
   trusts the claim as before (liveops). */
export const ROLL = Object.freeze({
  MAX_MS: 1000,
  PAID: Object.freeze(['dodge', 'lunge', 'retreat']),
});

/* ═══ v2.3.3325: A SCRIPT MOVES NO FASTER THAN THE FASTEST HONEST PLAYER ═══
   The anti-bot review's fix 7 (docs/specs/antibot-review.md §4, "a script
   moves 6.6 times faster, or anywhere at once"; the owner: "Yes" to the bot
   farming holes).  Measured on the real room code (tools/qa/load/bot-lab.mjs):
     - the speed bound gave every move 500 px/s x the time since the move
       before PLUS 80 px of slack for a roll and network jitter -- and gave
       the 80 again with every message, so at the phone's own 30 moves a
       second a script went 2,909 px/s, and a bundle of 24 moves in one frame
       (the quiet phone's, v2.3.3254) 3,830;
     - a move naming a zone the worker refuses made the NEXT move a first
       move, judged against nothing: two messages, anywhere in the zone;
     - so did the sword's lunge (the worker puts you at contact, and the move
       after it skipped the bound), and so did a trip out of the Wheel and
       straight back in (a zone change is never judged): anywhere at all.
       (v2.3.4640: a change of place is judged now, zonejudge.js.)

   THE BUDGET.  The bound is a budget now (ps._mvBudget, px).  It refills at
   the bound's own speed -- 500 px/s x the speed potion, the move stat and a
   paid sprint, as before -- holds at most BURST_S of it plus SLACK_PX, and
   each move spends what it covers.  A gust the worker blew still pays on top
   (_gustAllowance).

   A MOVE PAST IT IS FOLLOWED, NEVER REFUSED.  The old bound refused a move it
   could not cover and kept the player where they were, and judged the next
   move from there too: a gap that opened stayed open until the player stood
   still long enough for one move to cover it (this file's notes call that a
   pin, three times over) -- and under a budget that cannot grow past its cap,
   a gap past the cap would never close at all.  So a move the budget cannot
   cover is taken AS FAR AS THE BUDGET REACHES, along the line to where the
   phone says it is.  The worker's copy follows at the bound's speed and
   catches up, however far behind it fell: an honest phone is never pinned,
   and a script gets the bound's speed, which it had already.  The move's
   shield, facing and the rest are taken too (a refusal dropped them, so a
   pinned player's guard did nothing).  And it does not wait for the phone's
   next move to catch up -- a phone standing still sends one a second after
   it stops, then one every 10 s -- the tick takes the copy on toward the
   phone's last place as the budget refills (_tickMoveFollow), so a gap
   closes at the bound's speed whatever the phone sends.

   WHY BURST_S IS 3 SECONDS.  The fastest honest stack walks ~441 px/s (the
   audit note in _handleMove) and a phone ~250, against the 500 refill, so a
   walking player's budget sits full.  What spends it is the fast honest
   moves: the sword's lunge, up to ~900 px at 1,560 px/s (game/abilities.js
   DASH_*), a roll, a gust, and a stalled connection's backlog arriving all
   at once.  3 s covers a full lunge with ~970 px to spare, and a 3.6 s stall
   at the fastest stack (6.3 s at a phone's walk) with nothing to catch up; a
   longer one is a few seconds of the worker's copy catching up.  A script
   gets the bound's 500 px/s and one jump of what it saved: 1,580 px at most,
   after 3 s spent standing.

   THE BYPASSES.  Since a move is followed rather than refused, nothing needs
   "the next move is a first move" any more:
     - a refused ZONE writes nothing, as before, and now leaves the bound
       alone: the move after it is judged from where the worker had them;
     - a SERVER-PLACED move (_moveServerPlaced: the sword's dash at a monster,
       the lunge at a player) is judged from where the worker put them;
     - back INTO THE WHEEL, a player who left it on this connection is judged
       from where they left it (ps._wheelBack).  Every honest way out of the
       Wheel comes back where it left -- a Wheel dungeon at its mouth
       (game/wheelDungeons.js), the farm at the door you left by
       (zoneTransitions.js) -- and the one that does not, a death, forgets it
       (_moveRespawned, called by the respawn).  Today's town, the dungeons
       and the farm keep their free entry: small places, the farming is in
       the Wheel, and the old lands are closed.
   A zone change never refills the budget, or flipping out and back in would
   buy a full one every time.

   STILL OPEN: a join may claim any place (join.js _sanitizeJoinData) and is
   a fresh player state, so a script that reconnects lands where it says --
   at most 20 sockets a minute an address (flood.js).  Starting a reconnect
   where the worker last had the player is the next step
   (docs/specs/move-budget.md).

   `movebudget: false` in the live flags is all of it as before: the
   per-message 80, refusals and the three bypasses. */
export const MOVE_BUDGET = Object.freeze({
  SPEED_PX: 500,
  SLACK_PX: 80,
  BURST_S: 3,
});

/* ═══ v2.3.5549: THE MOVE'S TOP, THE PLAYER'S OWN (grand plan 4.2, the move;
   card K PR 14; docs/specs/move-top.md) ═══
   MOVE_BUDGET.SPEED_PX (500) was set against the fastest legitimate stack
   of the old stats (~441 px a second); every player is held to it, so a
   new character walking 150 px a second may claim three times that (the
   claims bench's `move`: 2.56).  ON since v2.3.5551 (the owner, 2026-11-17:
   "Go recommended"; `movetop: false` is its kill switch), the bound is THIS player's top speed: the page's walk
   (BroTown.jsx: SPEED 2.5 a frame, 150 px a second, x calcMoveSpeed's
   agility and swiftness, the same numbers the worker stores), x the most
   an amulet adds (it is the page's: its largest, AMULET_MAX), x the path
   tile's lift (TILE_MAX), x a jump's flip (FLIP_MAX), x HEADROOM for a
   frame's wobble -- and then the
   multipliers every bound already reads (a buff the worker sold, the move
   stat, the ride; the sprint where it is billed).  Slower things (sand,
   water, a raised shield, a drawn bow) only slow. */
export const MOVE_TOP = Object.freeze({
  WALK_PX: 150,       /* SPEED (2.5, gameSystems.js) x 60 frames a second */
  AMULET_MAX: 1.065,  /* the fastest amulet's move bonus (the 500's own audit note) */
  TILE_MAX: 1.1,      /* the path tile (BroTown.jsx terrainMult) */
  FLIP_MAX: 1.45,     /* a jump's flip, its air time (game/jump.js 1 + FLIP_BOOST_MAX) */
  HEADROOM: 1.15,
});
/* the page's calcMoveSpeed(agility, swiftness) / 5 (gameSystems.js), from the
   worker's own stored stats */
export function moveTopStatK(ps) {
  const agi = Math.max(0, Number(ps && ps.agility) || 0);
  const sw = Math.max(0, Number(ps && ps.enduranceSpec && ps.enduranceSpec.swiftness) || 0);
  return (5.0 * (1 + Math.min(agi * 0.0012, 0.60)) + Math.min(2.0, sw * 0.02)) / 5.0;
}

/* v2.3.4454: the zone-entry grace is given at most once in this long
   (_entryGraceGive below) -- no honest walk changes place twice in it */
export const ENTRY_GRACE_GAP_MS = 10000;

/* ═══ v2.3.5213: THE COOK DOOR -- THE ACTIVITY CLAIM'S ONE WRITER (card L PR 5) ═══
   (docs/specs/cook-door.md; held by server/test/cook-door.test.mjs and the
   phase table's guard, tools/guards/phase-table.test.mjs)
   A cook's only phase on the worker is the phone's claim on its moves,
   `ps.ex` ('cook'; gathering.js _extractionShielded reads it): no record is
   held to a cook on purpose (gathering.js).  The same claim says 'fire',
   'mine', 'chop', 'fish' and a farm step ('farm:<step>:<n>',
   farmWork.js farmExCode), relayed to the others on the tick so they see the
   work.  So the cook's door is the claim's: ONE field, `ps.ex`, written only
   by _exTo, by a way of EX_WAYS -- `move` (the phone's claim, the move
   handler's `ex`), `linger` and `take` (a body nobody holds: nothing) --
   with its edge stamps (_exAt, _exX, _exY: where and when an activity began,
   on the nothing->something edge only, as the move handler wrote them).
   A CLAIM, NOT A PHASE (CLAUDE.md §5: a move's field is a request): what it
   buys is judged where it is read, as before.  The door's one rule is its
   shape: a claim is a short string (EX_MAX) or nothing, as every claim the
   game sends is; `exdoor: false` in the live flags takes any value the old
   line took (`msg.ex || null`).  The fire's note (ps._fireLit, moveclaims.js)
   and the cook's plan (ps._cookHits, gathering.js) are notes, not phases. */
export const EX_WAYS = Object.freeze({ move: 'claim', linger: 'none', take: 'none' });
export const EX_MAX = 32;

/* ═══ v2.3.5723 (card K2 PR 4; the second red team): A MOVE'S FIELDS HELD TO
   THEIR FORM ═══
   A move's `d`, `f`, `eqc`, `eql`, `eqs`, `vx` and `vy` were stored as sent
   and ticked to everyone near: a 10 KB string or an object in `eqc`, or
   `vx: 1e308`, went to every phone around the sender with every tick.  Each
   is now held to what the page sends (BroTown.jsx's move, wsClient.js's
   shim; the wire table's `move` row: d, f `claim`; eqc, eql, eqs `look`):
     d, f       the facing ('down', 'northeast', ...): a string of at most
                TEXT_MAX characters, or a finite number (v2.3.1107 kept the
                door open to a numeric facing); `f` may be null (no facing yet);
     eqc, eql, eqs  a worn piece's id (gearCatalog.js getEquip: 'none' or an
                id of some 15 characters): a string of at most TEXT_MAX, or
                null;
     vx, vy     the velocity x 100, rounded (at most about 600 in a dodge): a
                finite number within V_MAX.
   A field out of its form is DROPPED -- the move still goes, as if the phone
   had not sent that field (a facing or a piece kept as it was, a velocity 0,
   today's rule for a missing one).  `movefields: false` in the live flags:
   stored as sent, as before. */
export const MOVE_FIELDS = Object.freeze({
  TEXT_MAX: 48,
  V_MAX: 10000,
});
const _mfText = (v) => typeof v === 'string' && v.length <= MOVE_FIELDS.TEXT_MAX;
const _mfFacing = (v) => _mfText(v) || (typeof v === 'number' && Number.isFinite(v));
const _mfPiece = (v) => v === null || _mfText(v);
const _mfVel = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MOVE_FIELDS.V_MAX ? v : 0);

export const movementMethods = {
  /* v2.3.5723: `movefields: false` in the live flags and a move's fields are
     stored as sent, as before (on unless its own falsy value) */
  _moveFieldsOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'movefields') && !f.movefields);
  },

  /* v2.3.5213: the cook door's kill switch (live flag `exdoor: false`) */
  _exDoorOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'exdoor') && !f.exdoor);
  },

  /* v2.3.5213: THE ONE WRITER of the activity claim.  `ex` is the claim (the
     move's), ignored for the ways to nothing.  True when it wrote. */
  _exTo(ps, ex, way) {
    if (!ps || typeof ps !== 'object' || !Object.prototype.hasOwnProperty.call(EX_WAYS, way)) return false;
    let next = null;
    if (EX_WAYS[way] === 'claim') {
      next = this._exDoorOff() ? (ex || null) : ((typeof ex === 'string' && ex.length > 0 && ex.length <= EX_MAX) ? ex : null);
    }
    const was = ps.ex || null;
    ps.ex = next;
    if (next && !was) {
      ps._exAt = Date.now();
      ps._exX = ps.x || 0; ps._exY = ps.y || 0;
    } else if (!next) {
      ps._exAt = 0;
    }
    return true;
  },

  /* v2.3.3325: the kill switch (MOVE_BUDGET above) */
  _moveBudgetOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'movebudget') && !f.movebudget);
  },

  /* v2.3.3325: the overview's counts (_moveBudgetInfo) */
  _mvTally(k) {
    const c = this._mvCount || (this._mvCount = { judged: 0, followed: 0, wayBack: 0, arrival: 0 });
    c[k] = (c[k] || 0) + 1;
  },

  /* v2.3.5549: the budget's cap.  With `movetop: true` the REFILL is the
     player's own top, but the burst it holds is never smaller than the old
     bound's (SPEED_PX's 3 s): a lunge (~900 px at 1,560 px a second), a
     roll, a gust and a stalled line's backlog spend it as before.  A script
     still gets one jump of what it saved, and then the player's own top. */
  _moveCapFor(rate) {
    const c = rate * MOVE_BUDGET.BURST_S + MOVE_BUDGET.SLACK_PX;
    return this._moveTopOn() ? Math.max(c, MOVE_BUDGET.SPEED_PX * MOVE_BUDGET.BURST_S + MOVE_BUDGET.SLACK_PX) : c;
  },

  /* v2.3.3325: the budget at `now`, refilled at `rate` px/s since it was last
     stamped and held to its cap; full on a new connection's first judged
     move (a join is a fresh player state) */
  _moveBudgetNow(ps, rate, now) {
    const cap = this._moveCapFor(rate);
    const b = ps._mvBudget;
    if (typeof b !== 'number' || !Number.isFinite(b) || typeof ps._mvBudgetAt !== 'number') return cap;
    const dt = Math.max(0, (now - ps._mvBudgetAt) / 1000);
    return Math.min(cap, b + rate * dt);
  },

  /* v2.3.3325: the worker just put the player somewhere itself (abilities.js
     the sword's dash, pvplunge.js).  With the budget, the next move is judged
     from there like any other; without it, it is a first move, as before --
     the per-message bound would refuse an arrival a few dozen px off the
     worker's contact point. */
  _moveServerPlaced(ps) {
    if (!this._moveBudgetOn()) ps.lastMoveAt = undefined;
    ps._mvFollow = undefined;   /* it is where the worker put it, not on its way to an old place */
  },

  /* v2.3.3325: the respawn sent the player to town (index.js
     _tickPlayerRespawn) with no place there.  The next move is the first in
     that map -- judged against the Wheel spot they died at, it would be
     followed across the world -- and the Wheel's way back is forgotten: they
     come back in at its arrival. */
  _moveRespawned(ps) {
    if (!ps || !this._moveBudgetOn()) return;
    ps.lastMoveAt = undefined;
    ps._wheelBack = undefined;
    ps._mvFollow = undefined;
    /* v2.3.3327: ...and that arrival is where the next way in is judged
       from (lastplace.js): a death comes back down the stairs to it, never
       to a dungeon's mouth (respawn.js) */
    ps._wheelArrive = (typeof this._lastPlaceOn === 'function' && this._lastPlaceOn()) ? true : undefined;
  },

  /* v2.3.3327: the walk bound's two multipliers, the worker's own: a speed
     buff it sold, the move stat it stored.  The move handler's bound and the
     join's judge (lastplace.js) read the same numbers. */
  _moveSpeedK(ps, opts) {
    /* ═══ v2.3.2062: THE CAP WIDENS FOR A BUFF THE SERVER ITSELF SOLD ═══
       Owner: "a speed potion that lets you run 1.5x speed 3 mins."

       The 500 px/sec bound above was set against the fastest LEGITIMATE
       stack, which the audit note puts at ~441 px/sec (240 agility x 1.5
       swiftness x 1.15 food x 1.065 amulet). Multiply that by the Swift
       Draught's 1.5 and it is ~662 -- comfortably over the bound. Shipping
       the potion without this line would have meant the server rejecting
       the moves of a player using the item the server charged them for:
       they would run at normal speed and rubber-band, which reads as
       terrible lag rather than as a broken potion.

       RAISED FOR THIS PLAYER ONLY, and only while the buff the SERVER
       stamped is live -- not a blanket raise of the constant. A client
       cannot grant itself this: _buffs.spd is set in _handleShopPurchase
       after coins are taken, and the magnitude is bounded on read exactly
       as the damage and mana ones are, so a tampered save cannot widen it
       either. When the timer lapses the cap returns to 500 on its own. */
    let _spdCap = 1;
    if (this._buffActive && this._buffActive(ps, 'spd')) {
      const _m = Number(ps._buffs && ps._buffs.spdMul);
      _spdCap = (_m >= 1 && _m <= 2) ? _m : 1.15;   /* 1.15 = the cooked-food buff */
    }
    /* ═══ v2.3.2592: ...AND FOR THE MOVE SPEED STAT THE SERVER ITSELF STORED ═══
       The seventh shared stat (prog3.js PROG3.BODY.move, +0.4%/pt, +30% at
       the 75-pt cap) is client-consumed like attack speed: BroTown.jsx
       multiplies the walk speed by prog3MoveMult.  The bound widens by the
       SAME multiplier, read from the server's own allocation (never the
       wire), so the headroom the 500 was sized with is preserved instead
       of spent — a maxed stat on the fastest legitimate stack is ~358 px/s
       against 650, not against 500.  A client cannot grant itself this:
       the allocation is server-validated at spend time
       (_handleProg3Allocate) and re-clamped on every read (_prog3Pts).
       prog3.test.mjs pins the arithmetic against the client's constants. */
    const _moveMult = (ps.prog3 && typeof this._prog3MoveMult === 'function') ? this._prog3MoveMult(ps, true) : 1;   /* v2.3.6983: the bound at full strength (partners.js) */
    /* ═══ v2.3.3776: ...AND FOR A RIDE THE WORKER ITSELF ACCEPTED ═══
       The skateboard (ride.js): RIDE.MULT while the worker has you on the
       board, folded in HERE so every bound that reads this -- the move
       budget, the follow, the glide's cap (movepath.js), the join's judge
       (lastplace.js) -- agrees by construction (lane D's review).  Read from
       the worker's own `ps._ride`, never a move's field; 1 dead, off the
       board or with the kill switch thrown (_rideK). */
    const _rideK = typeof this._rideK === 'function' ? this._rideK(ps) : 1;
    /* v2.3.5549: with `movetop: true`, the 500 is this player's own top (MOVE_TOP above): folded into the
       multiplier every MOVE bound reads (the budget, the follow, the glide, the join's judge); a bow's
       or a staff's reach (hitproof.js, `reach: true`) keeps its run as it was */
    const _topK = this._moveTopOn() && !(opts && opts.reach) ? (MOVE_TOP.WALK_PX * moveTopStatK(ps) * MOVE_TOP.AMULET_MAX * MOVE_TOP.TILE_MAX * MOVE_TOP.FLIP_MAX * MOVE_TOP.HEADROOM) / MOVE_BUDGET.SPEED_PX : 1;
    return { spdCap: _spdCap, moveMult: _moveMult * _rideK * _topK };
  },

  /* v2.3.5551: ON (the owner, 2026-11-17: "Go recommended"); `movetop: false` is its kill switch */
  _moveTopOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'movetop') && !f.movetop);
  },

  /* v2.3.3325: a move the budget could not cover goes on being followed
     between the phone's moves (MOVE_BUDGET above): each tick takes the
     worker's copy on toward the phone's last place, as far as the budget has
     refilled since, until it is there.  At the walk's own bound (the potion
     and the move stat, never a sprint the worker is not billing).  Almost
     always an empty Set. */
  _tickMoveFollow(now) {
    const set = this._mvFollowing;
    if (!set || set.size === 0) return;
    const on = this._moveBudgetOn();
    for (const id of set) {
      const ps = this.playerState[id];
      const f = ps && ps._mvFollow;
      if (!on || !f || ps.z !== f.z || ps.dead || ps.dying
          || typeof ps.x !== 'number' || typeof ps.y !== 'number'
          || this._testMode(ps)) {   /* v2.3.3430: nothing to follow in test mode (testmode.js) */
        if (ps) ps._mvFollow = undefined;
        set.delete(id);
        continue;
      }
      const dx = f.x - ps.x, dy = f.y - ps.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const budget = this._moveBudgetNow(ps, f.rate, now);
      if (dist <= budget) {
        ps.x = f.x; ps.y = f.y;
        ps._mvBudget = budget - dist;
        ps._mvFollow = undefined;
        set.delete(id);
      } else {
        const k = budget / dist;
        ps.x += dx * k; ps.y += dy * k;
        ps._mvBudget = 0;
      }
      ps._mvBudgetAt = now;
      this.dirtyPlayers.add(id);
    }
  },

  /* v2.3.3325: for /api/admin/overview -- how many moves the budget judged,
     how many it had to follow (an honest phone's are a stall's backlog or a
     teleport of its own; a large share is worth a look), how many came back
     into the Wheel judged from where they left it, and who is being followed
     now */
  _moveBudgetInfo() {
    const c = this._mvCount || {};
    return {
      on: this._moveBudgetOn(),
      judged: c.judged || 0,
      followed: c.followed || 0,
      wayBack: c.wayBack || 0,
      arrival: c.arrival || 0,   /* v2.3.3327: ways in judged from the arrival (lastplace.js) */
      following: this._mvFollowing ? this._mvFollowing.size : 0,
    };
  },

  /* v2.3.3292: the window a paid roll opens (see ROLL above).
     v2.3.3300: ...and which of the three it was (`kind`), for _rollIFrames */
  _rollStamp(ps, now, kind) {
    if (!ps) return;
    ps._rollUntil = (now || Date.now()) + ROLL.MAX_MS;
    ps._rollKind = typeof kind === 'string' ? kind : null;
  },

  /* v2.3.3292: is this player rolling, as far as a blow from a player is
     concerned -- the phone says so AND it paid for a roll that is not over */
  _rollOn(ps, now) {
    if (!ps || !ps.dodging) return false;
    /* v2.3.3430: ...and a test-mode character's claim is believed, as before
       the window (testmode.js) */
    if (this._rollWindowOff() || this._testMode(ps)) return true;
    return (now || Date.now()) < (ps._rollUntil || 0);
  },

  /* ═══ v2.3.3300: A ROLL SLIPS A MONSTER'S BLOW ═══
     The owner, on the hit door's table (docs/specs/hit-door.md decision 4):
     a roll dodges the monster blows you can see coming.  The same window as
     a player's blow (_rollOn) -- the phone says so and it paid for it --
     but only for a roll that HAS i-frames: the dodge, and the lunge, which
     reuses the dodge's (game/dodge.js).  The retreat shot has none by its
     own design, "the shot is the tradeoff for safety" (§5.8.3, dodge.js
     `noIFrames`), though the phone reports it as `dodging` too.  Whether it
     keeps the i-frames a PLAYER's blow has always given it is still the
     owner's call (roll-window.md).
     Always the paid window, never the bare claim: `rollwindow: false` is the
     players' way back to trusting the claim, and for a monster the way back
     is no roll at all -- `monsterroll: false` in the live flags, as before
     v2.3.3300. */
  _rollIFrames(ps, now) {
    if (!ps || !ps.dodging || ps._rollKind === 'retreat') return false;
    const f = this._liveFlags;
    if (f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'monsterroll') && !f.monsterroll) return false;
    return (now || Date.now()) < (ps._rollUntil || 0);
  },

  _rollWindowOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'rollwindow') && !f.rollwindow);
  },

  /* ═══ v2.3.4373: "DEAD" IS THE SERVER'S WORD, NEVER THE PHONE'S ═══
     The owner (2026-11-10): "The server stops believing a phone that says
     'I'm dead', behind a kill switch."  Every move carried the phone's
     `dead` straight into ps.dead, and the target gates ask ps.dead: the
     monsters' list (index.js), the player-hit loop (combat.js), No man's
     land, the telegraphs, the burns.  So a page saying `dead: true` while
     the worker had it alive was hit by nothing while its own blows landed
     (god mode; in No man's land it took bags), and a corpse whose move
     still said alive went back on the monsters' list (TRAPS §233).
     Every worker write of ps.dead pairs it with ps.dying (the death and
     the respawn in index.js, spar.js's knockout and revive, devtools' heal,
     the join's fresh record), so with the move's write gone ps.dead is the
     worker's own death and nothing else; the phone's `dead` is only ever
     its copy of the hp the worker sent it.  Not test mode's to skip: it
     protects other players.  `serverdead: false` in the live flags brings
     back the move's write (docs/specs/server-dead.md). */
  _serverDeadOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'serverdead') && !f.serverdead);
  },

  /* ═══ v2.3.4454: THE ZONE-ENTRY HALF SECOND IS NOT A SHIELD ═══
     Every change into a non-hub zone stamps ZONE_ENTRY_GRACE_MS of no
     damage (_applyDamage).  v2.3.4423 refused it for invented dungeon ids,
     but a modified phone could still hop between two REAL places it may
     enter (the Wheel and town, again and again) and never be hurt: not by a
     monster, not by the other player in No man's land (state-machine sweep
     V1, S3-15; PR #1499's first question).  So the grace is given on an
     honest entry exactly as before, and NOT
       (a) while the player is in a fight with another player, by the
           linger's own test (linger.js _lingerFightRecent: the last hit
           between players, 10 s) -- a fight is not a place to orient in;
       (b) again within ENTRY_GRACE_GAP_MS of the last grace given -- the
           hop's whole trick.
     Nothing else about changing place changes.  Memory only (rule 11): a
     fresh join starts with no grace on record.  Protects the OTHER player
     (and the monsters' bite): never asks _testMode.  `entrygrace: false` in
     the live flags gives the grace on every entry again. */
  _entryGraceOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'entrygrace') && !f.entrygrace);
  },

  _entryGraceGive(id, ps, now) {
    if (this._entryGraceOff()) return true;
    if (this._lingerFightRecent && this._lingerFightRecent(id, now)) return false;
    return !(ps._entryGraceAt && now - ps._entryGraceAt < ENTRY_GRACE_GAP_MS);
  },

  /* v2.3.1625: the ONE zone gate.  Every path that lets a client choose
   * ps.z must run this -- `move` and `join` today.  Membership, not
   * shape: an unlisted string never reaches the zone-keyed maps
   * (this.monsters / nodes / loot), which is what turned z:'__proto__'
   * into a room-wide monster-AI outage (see data.js VALID_ZONE_IDS).
   *
   * DUNGEON ZONES ARE ACCEPTED BY SHAPE, NOT BY LIVENESS.
   * v2.3.1631 -- requiring a live instance FROZE real players.  DO
   * memory is wiped by every deploy (rule 11) and `this._dungeons` is
   * in-memory by design, so a player mid-dungeon when any server/**
   * merge lands reconnects claiming z:'dungeon:<id>' for an instance
   * that no longer exists.  The join path dropped the zone (falling
   * back to town) while their client went on believing it was in the
   * dungeon, so every subsequent `move` carried the dead id -- and the
   * v2.3.1629 "unlisted zone is a whole-message no-op" rule then made
   * each one do nothing at all.  Reproduced against the real GameRoom:
   * position never advanced. That is a hard freeze after every deploy,
   * which is far worse than the exploit the gate was closing.
   * The shape check still carries the weight that matters: the regex
   * bounds charset and length, so '__proto__' and friends cannot get
   * through and the room-wide monster-AI outage stays closed.  Cost of
   * accepting a dead id: a client could mint distinct 'dungeon:xxx'
   * keys in the zone-keyed maps.  Bounded per message, cheap
   * (_ensureZoneMonsters stores an empty array for an unknown zone),
   * and strictly preferable to freezing a paying player.
   * v2.3.4423: still the shape here; but the move refuses a CHANGE into
   * a dead id, and no list is kept for one (dungeon.js _dungeonIdDead) --
   * a phone already in a dead id names no change, so nobody freezes.
   *
   * NOT OWNERSHIP either -- instances carry only {id, zone, ownerId,
   * cfg, ...} with no member list, because they are SHARED by design:
   * _dungeonPullPartyMembers (v2.3.1218) re-sends dungeon_started to
   * co-located party members and their normal entry path takes it from
   * there, and rewards + boss HP already scale to everyone present.
   * Gating on ownerId would strand every non-leader party member at the
   * entrance.  (Review notes that instance ids are broadcast in the 1 Hz
   * roster, so a stranger can walk into someone's dungeon -- true, and
   * PRE-EXISTING: shared instances are the documented design.  Written
   * up in the audit doc rather than changed here.) */
  _validZone(z) {
    if (typeof z !== 'string' || z.length === 0 || z.length > 40) return false;
    if (VALID_ZONE_IDS.has(z)) return true;
    return DUNGEON_ZONE_RE.test(z);
  },


  _handleMove(session, ws, msg) {
    if (!session.id || !this.playerState[session.id]) return;
    const ps = this.playerState[session.id];
    /* v2.3.4455: a body taken over waits for its phone to stand at it: until
       then a move moves nothing (bodytake.js) */
    if (ps._bodyWait && this._bodyTakeMove(session, ps, msg)) return;
    const oldZone = ps.z;
    /* v2.3.1631: an unlisted zone id drops the ZONE, never the whole
       message.
       Three shapes of this were wrong before this one, each looking
       correct in isolation:
         v2.3.1625 kept ps.z and fell through, so the move was judged as
         a SAME-zone one and the cap ran between two different maps'
         coordinates -- always rejecting, and lastMoveAt refreshes on
         every processed move so dt never grew: a permanent pin.
         v2.3.1629 returned early instead: no pin, but a client that
         keeps sending a rejected zone stops moving entirely.
         The first version of THIS fix accepted msg.x/msg.y while
         keeping ps.z -- which writes another map's coordinates into the
         current zone, i.e. hands the client exactly the intra-zone
         teleport the cap exists to refuse, and can strand them far from
         anywhere they can legitimately walk back from.
       What ships: drop the zone, do NOT write the position (those
       coordinates belong to a map the server does not agree the player
       is on), and clear lastMoveAt so the next move is treated as a
       first move and skips the cap.

       BE HONEST ABOUT WHAT THIS DOES NOT SOLVE.  A client that sends a
       rejected zone ONCE resynchronises fine.  A client that sends it
       PERSISTENTLY still has its position frozen server-side, because
       every such message returns before the write -- peers see it at a
       stale coordinate and combat.js's zone gate denies its attacks.
       The realistic trigger for that (a dungeon instance wiped by a
       deploy) is closed by accepting dungeon ids on shape, so what
       remains needs a zone shipped client-side that the server does not
       know -- and zones.test.mjs §7 fails CI on exactly that drift, now
       that server-ci.yml also watches src/data/** (v2.3.1634; filtered
       on server/** alone the tripwire could not fire on the client-only
       PR that would cause it).
       The real fix is server-placed zone entry: the server already
       knows the destination and the exit edge, so having it WRITE the
       position removes both this and the C-6 bypass with no heuristic.
       Four attempts at heuristics here produced three different
       freezes; the next person should build that instead.  The v2.3.1629 early-return was itself a freeze (see
       _validZone above): any client that keeps sending a zone the server
       rejects stops moving entirely.  Instead we keep the server's zone
       and still accept the position, with the cap bypassed for this
       message -- the coordinates belong to a different map, so judging
       them against the current one is meaningless and would reject
       forever (the v2.3.1625 pin).  The player stays mobile in the zone
       the server believes they are in, which is the state their next
       legitimate transition corrects. */
    /* v2.3.1817: a LOCKED zone is rejected exactly like an invalid one, and
       that reuse is the point — this path already keeps the player in the
       zone the server believes they are in while leaving them mobile, which
       is precisely the right behaviour for walking into a portal you have not
       unlocked.  Inventing a second rejection shape here is what produced
       three freezes the last time someone tried (see the note above). */
    /* v2.3.1817: the lock applies to a zone CHANGE only — `msg.z !== ps.z`
       is load-bearing, not tidiness.  A client re-sends its current zone on
       EVERY move packet, so gating on the zone alone drops every move a
       player standing in a locked zone makes: they freeze in place with no
       way out, which is the exact failure this file's own comments warn
       about three times over.  Someone can legitimately be inside a locked
       zone — they entered before the gate existed, or their quest was
       abandoned — and the honest answer is to let them walk (and leave),
       not to trap them there. */
    /* v2.3.4423: ...and so is a CHANGE into a dungeon nobody opened
       (dungeon.js _dungeonIdDead): no grace stamped, no lists made.  A
       change only, for the same load-bearing reason as the lock's. */
    /* v2.3.4640: ...and so is a CHANGE the worker has no reason for: into a
       run without the pass its dungeon_started gave, or out of the Wheel off
       its safe ground (zonejudge.js) -- a losing fight in No man's land is
       not left by naming another place.  A change only, as above. */
    const _zoneRejected = (msg.z !== undefined && msg.z !== null
      && (!this._validZone(msg.z)
          || (msg.z !== ps.z && this._dungeonIdDead(msg.z))
          || (msg.z !== ps.z && this._zoneJudgeRefuses(session.id, ps, msg.z, Date.now()))));
    const newZone = (msg.z === undefined || msg.z === null || _zoneRejected) ? ps.z : msg.z;

    // ═══ Movement validation (anti-teleport) ═══
    //
    // Worker used to trust msg.x / msg.y blindly.  A cheater
    // could write into the move event and warp anywhere -- which
    // bypassed the range checks in _handleLootPickup,
    // _handleNodeStrike, _resolvePvPAttack, and the monster aggro
    // distance (all of those compare against ps.x/y after the
    // overwrite).  Now we cap the per-event position delta to a
    // speed * elapsed-time bound.
    //
    // Client max walk speed (calcMoveSpeed in gameSystems.js):
    //   baseSpd = calcMoveSpeed(agility, swiftness)/5.0 * SPEED
    //           = (1 + min(agility*0.0012, 0.60)) * (1 + swiftness
    //             cap 0.50) * 2.5 px/frame
    //   v2.3.1343 audit (Swiftness cap +10% -> +50%): worst legit
    //   stack = 240 (agility cap) × 1.5 (swiftness) × 1.15 (food
    //   buff) × 1.065 (mythic storm amulet) ≈ 441 px/sec — still
    //   under the 500 sustained bound below, burst slack untouched.
    //
    // Cap: 500 px/sec sustained + 80 px burst slack (covers
    // dodge/lunge + a bit of network jitter).  Far below the
    // egregious "teleport across the room" cheat (1024+ px),
    // generous enough for legit lag-recovery jumps.
    // v2.3.3325: the slack was given again with every message; it is
    // a budget that refills now, and a move past it is followed rather
    // than refused (MOVE_BUDGET at the top of this file).
    //
    // Zone changes legitimately move the player to a new zone's
    // spawn coords -- bypass the check on z-change.  Also bypass
    // on the FIRST move event (no prior position to delta from).
    if (typeof msg.x !== 'number' || typeof msg.y !== 'number') return;
    const _now = Date.now();
    const zoneChanged = newZone !== oldZone;
    const firstMove = typeof ps.lastMoveAt !== 'number';
    let accept = true;
    const _budgetOn = this._moveBudgetOn();
    /* v2.3.3430: a test-mode character's move is taken where the phone says,
       with no budget, no per-message bound and no way back judged
       (testmode.js) -- the zone checks above still hold */
    const _tm = this._testMode(ps);
    if (_zoneRejected) {
      /* No position write.  v2.3.3325: and, with the budget (MOVE_BUDGET
         above), nothing else -- the next move in the worker's own zone is
         judged from where it last had the player, and followed there if it
         is far.  Before, this armed the next move to skip the bound: a bogus
         zone, then anywhere in the zone, in two messages.  The kill switch
         puts that back. */
      if (!_budgetOn) ps.lastMoveAt = undefined;
      return;
    }
    /* v2.3.3006: is this move a sprint step the worker pays for (sprint.js)?
       Asked of every move, so a zone change or a first move never leaves an
       earlier step's mark to be billed. */
    /* v2.3.3776: a move that leaves the safe ground or the Wheel ends a ride
       BEFORE it is judged, so it is judged at the walk -- not with the
       board's doubled budget (lane D's probe: 3,080 px out of town in one
       move, then a follow at the board's 1,000 px/s) */
    if (ps._ride && typeof this._rideEnd === 'function'
      && (newZone !== WHEEL_ZONE || typeof msg.x !== 'number' || typeof msg.y !== 'number' || !this._wheelSafeAt(msg.x, msg.y))) {
      this._rideEnd(ps, 'edge', session.id);
    }
    const _sprintK = typeof this._sprintK === 'function' ? this._sprintK(ps, msg, _now, session.id) : 1;   /* v2.3.7020: + who, for the pool's correction (sprintpool.js _poolSay) */
    let _needSprint = false;   /* v2.3.5541: the move needed the sprint's wide bound (set where it is judged; sprint.js _sprintPay) */
    let _k = _sprintK;         /* v2.3.5541: the multiplier the move is judged at: with the sprint mark, MULT only for a move it bills (below) */
    /* v2.3.3325: where this move is judged from -- the worker's own place in
       this zone, or, coming back into the Wheel, where the player left it
       (MOVE_BUDGET above, "THE BYPASSES") -- and where it puts them */
    /* v2.3.3732: a glided copy goes back to the last move's place first, so
       this move is judged, billed and raced from move to move (movepath.js) */
    if (ps._mp) this._movePathRewind(ps);
    let _fromX = ps.x, _fromY = ps.y;
    let _bounded = !_tm && !zoneChanged && !firstMove && typeof ps.x === 'number' && typeof ps.y === 'number';
    /* v2.3.6482 (card WHO PR 3; the orchestrator's yes): a test-mode move,
       while its sitting records, judged in SHADOW on a budget of the
       recording's own (playtrace.js traceMoveShadow); play is untouched */
    if (_tm && ps._trace) traceMoveShadow(this, ps, msg, _now, !zoneChanged && !firstMove, _sprintK);
    /* v2.3.3327: ...or from its ARRIVAL, after a login or a death
       (lastplace.js), whichever of the two is nearer where the phone says */
    const _in = (_budgetOn && !_tm && zoneChanged && newZone === WHEEL_ZONE) ? this._wheelEntryFrom(ps, msg.x, msg.y) : null;
    if (_in) {
      _fromX = _in.x; _fromY = _in.y; _bounded = true;
      this._mvTally(_in.arrival ? 'arrival' : 'wayBack');
    }
    if (zoneChanged) {
      /* a follow belongs to the zone it began in: a zone change ends it */
      ps._mvFollow = undefined;
      if (!_budgetOn) { ps._wheelBack = undefined; ps._wheelArrive = undefined; }
      else if (oldZone === WHEEL_ZONE) {
        ps._wheelBack = (typeof ps.x === 'number' && typeof ps.y === 'number') ? { x: ps.x, y: ps.y } : undefined;
        ps._wheelArrive = undefined;   /* v2.3.3327: a trip comes back where it left */
      } else if (newZone === WHEEL_ZONE) { ps._wheelBack = undefined; ps._wheelArrive = undefined; }
    }
    let _toX = msg.x, _toY = msg.y;
    if (_bounded) {
      const dt = typeof ps.lastMoveAt === 'number' ? Math.max(0.001, (_now - ps.lastMoveAt) / 1000) : 1;
      /* v2.3.2062 / v2.3.2592: the bound widens for a speed buff the worker
         sold and the move stat it stored (_moveSpeedK, below the respawn) --
         v2.3.3327: one helper, as the join's judge reads them too (lastplace.js) */
      const { spdCap: _spdCap, moveMult: _moveMult } = this._moveSpeedK(ps);
      /* ═══ v2.3.2996: ...AND FOR A GUST THE SERVER ITSELF BLEW ═══
         A mummy's landed hit shoves you GUST.PX away (monsterstatus.js), and
         the client carries the shove out on top of your walk.  The 80 px of
         burst slack below would cover one on its own today, but that slack is
         sized for a roll and network jitter, not for a shove stacked on both,
         so the bound widens by what is left of the gusts the WORKER granted
         -- spent as it is used, gone after GUST.ALLOW_MS.  Nothing on the
         wire can raise it. */
      const _gust = typeof this._gustAllowance === 'function' ? this._gustAllowance(ps, _now) : 0;
      /* ═══ v2.3.3006: ...AND FOR A SPRINT THE WORKER IS PAYING FOR ═══
         Owner: "a sprint button ... that drains down stamina but makes you
         run about 33% faster until it drains out".  _sprintK above is
         SPRINT.MULT only for a move marked `sp: 1` that sprint.js allows
         (stamina left, not blocking, not switched off) -- whose stamina it
         then bills below -- and for GRACE_MS after the last one, so a client
         running a beat past the worker's zero is not rubber-banded.  Nothing
         else on the wire can raise it. */
      const dx = msg.x - _fromX;
      const dy = msg.y - _fromY;
      /* v2.3.5541: THE SPRINT MARK (`sprintmark: true`, an opt-in): a budget
         of the WALK's own, refilled at the walk's rate and spent by every
         move, so a move on the sprint's wide bound knows whether it needed
         it -- a run past the walk's speed for longer than the walk's burst
         (sprint.js _sprintPay).  Its own: the budget below refills at the
         sprint's rate inside the grace, and the per-message bound's slack
         hides a step.  Kept only while the mark is on. */
      if (typeof this._sprintMarkOn === 'function' && this._sprintMarkOn()) {
        const _d = Math.sqrt(dx * dx + dy * dy);
        const _wr = MOVE_BUDGET.SPEED_PX * _spdCap * _moveMult, _wcap = this._moveCapFor(_wr);   /* v2.3.5549: the burst's size kept (movetop) */
        const _w = ps._mvWalk || (ps._mvWalk = { b: _wcap, at: _now });
        _w.b = Math.min(_wcap, _w.b + _wr * Math.max(0, (_now - _w.at) / 1000)); _w.at = _now;
        _needSprint = _sprintK > 1 && _d > _w.b + _gust;
        _w.b = Math.max(0, _w.b - _d);
        /* v2.3.5541 (the claims' bench: the move liar took 156,205 px in 4
           minutes with the mark on, exactly what it took with it off, though
           billed for 197 s of it): ...AND THE SPRINT'S BOUND ONLY FOR WHAT IS
           BILLED.  The bill alone never slowed it.  Its stamina ran out every
           3 s, but the grace's wide bound held on for 1.5 s after the last
           paid step, the regen put MIN_START back before the grace ran out,
           and the few moves at the walk were paid for by the budget below,
           which had refilled at the sprint's rate all through the grace.  So
           with the mark the budget refills at the sprint's rate only over a
           gap the worker bills (sprint.js _sprintBilled): a sprint step in a
           run under way, or a carried move.  A run's first step, a move on
           the grace's bound that is not carried, one with no stamina to pay:
           all are judged at the walk.  An honest phone's budget is never the
           worse for it: it walks under the walk's rate and sprints under the
           sprint's, both refilling, so its budget sits full.
           A run's first step bills nothing (standing still is never billed)
           and is judged at the walk -- unless the walk's own bound cannot
           cover it: then it is billed its own gap, since the move before, as
           if its run were under way (a liar marking only the steps the walk
           cannot cover, each one a run's first, paid for none). */
        if (ps._sprintStep === true && !ps._sprintPrevPaid && typeof ps.lastMoveAt === 'number'
          && _d > (_budgetOn ? this._moveBudgetNow(ps, _wr, _now) : _wr * dt + MOVE_BUDGET.SLACK_PX) + _gust) {
          ps._sprintPrevPaid = 'first'; ps._sprintBilledAt = ps.lastMoveAt;
        }
        /* review-z18 (the gatekeeper, sitting 18): ...and a move that goes
           nowhere (0.5 px or less) is judged at the walk too.  _sprintPay
           bills nothing under 0.5 px and ends the run, so with the sprint's
           bound its gap refilled the budget at the sprint's rate, and the
           next marked move spent that bank free (658 px a second, no
           stamina; sprint.test §11) */
        if (!(_d > 0.5) || !this._sprintBilled(ps, _needSprint)) {
          _k = 1;
          _needSprint = false;   /* not carried: the run ends (sprint.js _sprintPay) */
        }
      }
      /* v2.3.7383 (owner): 3x dodge distance. Widen the movement budget ONLY
         inside the server-stamped paid roll window (ps._rollUntil) so normal
         walking and anti-teleport bounds stay untouched. */
      const _rollPaid = _now < (ps._rollUntil || 0) + 220;
      const _dodgeMult = _rollPaid ? 3 : 1;
      const _dodgeSlack = _rollPaid ? 180 : 0;
      if (_budgetOn) {
        /* v2.3.3325: the budget (MOVE_BUDGET above), refilled since the last
           judged move at this move's own bound and spent by what it covers;
           past it, the move is taken as far as it reaches, toward where the
           phone says it is, and the worker's copy catches up on the moves
           after */
        const rate = MOVE_BUDGET.SPEED_PX * _spdCap * _moveMult * _k * _dodgeMult;
        const budget = this._moveBudgetNow(ps, rate, _now);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const reach = budget + _gust + _dodgeSlack;
        this._mvTally('judged');
        if (dist <= reach) {
          const over = Math.max(0, dist - budget);   /* the part a gust the worker blew pays */
          ps._mvBudget = budget - (dist - over);
          if (over > 0) this._spendGust(ps, over);
          ps._mvFollow = undefined;   /* there: nothing left to follow */
          sitMove(this, ps, _now, false);   /* v2.3.6481: counted on the sitting's card, memory only; decides nothing (sitting.js) */
        } else {
          const k = reach / dist;
          _toX = _fromX + dx * k; _toY = _fromY + dy * k;
          ps._mvBudget = 0;
          sitMove(this, ps, _now, true);   /* v2.3.6481: ...and over the budget */
          if (_gust > 0) this._spendGust(ps, _gust);
          /* ...and on between the phone's moves (_tickMoveFollow), at the
             walk's bound: a sprint is billed by its moves, not by the tick */
          ps._mvFollow = { x: msg.x, y: msg.y, z: newZone, rate: MOVE_BUDGET.SPEED_PX * _spdCap * _moveMult * _dodgeMult };
          if (!this._mvFollowing) this._mvFollowing = new Set();
          this._mvFollowing.add(session.id);
          this._mvTally('followed');
        }
        ps._mvBudgetAt = _now;
      } else {
        const maxDist = 500 * _spdCap * _moveMult * _k * _dodgeMult * dt + 80 + _gust + _dodgeSlack;
        if (dx * dx + dy * dy > maxDist * maxDist) {
          // Reject: do not update ps.x/y.  Still update lastMoveAt
          // so spam-bursts don't compound dt.  dropped silently --
          // client's next legit move will snap back to server view
          // via the broadcast tick.
          accept = false;
        } else if (_gust > 0) {
          this._spendGust(ps, Math.sqrt(dx * dx + dy * dy) - (maxDist - _gust));
        }
      }
    }
    /* ═══ v2.3.1629: THE ZONE-FLIP BYPASS IS *NOT* CLOSED HERE ═══
     *
     * v2.3.3325: closed for THE WHEEL -- the world, where the farming is
     * -- by the way back above (MOVE_BUDGET, "THE BYPASSES"), and not by
     * the per-zone re-entry budget this note warns against.  A re-entry
     * is judged from where the player LEFT the Wheel, every honest way
     * out of it comes back there, and a re-entry that is far is FOLLOWED,
     * never refused: nobody is held in the zone they came from, which is
     * what froze v2.3.1625's players.  The other zones (today's town, the
     * dungeons, the farm, the closed old lands) keep the free entry
     * described here.
     *
     * The cap above is skipped on z-change for a real reason -- a
     * transition genuinely teleports you to the destination's entry
     * point -- and nothing re-validates on the way BACK, so two
     * messages (out to any zone at the target coords, then straight
     * back) still write an arbitrary position into the origin zone.
     * Audit C-6, docs/AUDIT-2026-08-03.md.
     *
     * v2.3.1625 tried to close it with a per-zone re-entry speed
     * budget: remember where the player stood in each zone, and hold a
     * re-entry within 5 s to the same 500 px/s bound. Adversarial review
     * of that change found it REJECTS ORDINARY PLAY, twice over:
     *   - the town <-> worldview hub bounce covers 528-720 px in
     *     0.5-1.0 s (the map deliberately places those markers apart)
     *     against a 330-580 px budget, so a player who steps into the
     *     world view and straight back is held in the previous hub;
     *   - leaving a dungeon re-enters the origin zone at a fixed exit
     *     tile that has no relation to where the player stood when they
     *     entered, so the budget fires there too -- and while ps.z is
     *     held back, the new monster_damage zone gate denies every
     *     attack for up to the window, with no feedback.
     * Freezing a real player is strictly worse than the exploit it
     * prevents, and the repo's own posture on this is explicit (a
     * flaky BLOCKING gate is worse than none -- handoff item F).
     *
     * So the budget is REMOVED rather than tuned: a bound generous
     * enough for the hub geometry is ~1200 px, which inside a 32-40
     * tile zone permits essentially the whole map and buys nothing.
     * The zone-VALIDATION half of C-6 stays (above) -- that is what
     * closes the '__proto__' room-wide outage and bounds the zone-keyed
     * maps, and it is sound.
     *
     * THE REAL FIX, when someone picks this up: make zone entry
     * server-placed. The server already knows the destination and the
     * exit edge; having it WRITE the entry position instead of
     * accepting msg.x/msg.y removes the bypass entirely and needs no
     * heuristic. That is a bigger change than an audit follow-up should
     * smuggle in, so it is written down instead of guessed at. */
    /* v2.3.6481: a test-mode move is judged by nothing above, so it is counted
       here, as activity on the sitting's card (never over a budget it has
       not got): the owner's sittings read their own active seconds
       (sitting.js; the orchestrator's yes, 2026-11-24).  Memory only. */
    if (_tm) sitMove(this, ps, _now, false);
    ps.lastMoveAt = _now;

    // Position + velocity + flags update only on accept -- and ps.z is
    // INSIDE this block, so a rejected move never changes zone either.
    // We drop EVERYTHING on reject so a cheater can't flip
    // blocking/dodging/dead while teleporting.
    // v2.3.1625: the old note here said zone changes "always set
    // accept=true".  That is no longer so -- a re-entry that fails the
    // budget above is rejected like any other teleport, and the player
    // stays put in the zone they were already in.
    if (accept) {
      /* v2.3.3006: how far this move took the player, for the sprint's bill */
      const _stepPx = (!zoneChanged && typeof ps.x === 'number' && typeof ps.y === 'number')
        ? Math.sqrt((_toX - ps.x) * (_toX - ps.x) + (_toY - ps.y) * (_toY - ps.y)) : 0;
      /* v2.3.3525: where they stood before this move, for Lil Bro's race
         (race.js: the flags are tested along the step, not at its end) */
      const _raceFromX = ps.x, _raceFromY = ps.y;
      /* v2.3.3325: where the bound put them -- the phone's place, or as far
         toward it as the budget reached */
      ps.x = _toX; ps.y = _toY;
      if (ps._sprintStep && typeof this._sprintPay === 'function') this._sprintPay(ps, _stepPx, _now, session.id, _needSprint);
      /* v2.3.1107: accept any DEFINED d/f, not just truthy -- today
         both are non-empty strings so `||` worked, but a future
         numeric encoding (0 = north) would silently stop relaying.
         null/undefined still mean "no update" (client sends f: null
         when it has no facing yet). */
      /* v2.3.5723: each field to its form (MOVE_FIELDS above; `movefields`) */
      const _mf = this._moveFieldsOn();
      if (msg.d !== undefined && msg.d !== null && (!_mf || _mfFacing(msg.d))) ps.d = msg.d;
      this._zoneTo(ps, newZone, 'move');   /* v2.3.5537: the zone door (zonejudge.js) */
      /* v2.3.4371: a duel split across zones starts the away clock (duel.js) */
      if (zoneChanged) this._duelZoneMoved(session.id);
      /* v2.3.4640: a run's pass is used by the step in (zonejudge.js) */
      if (zoneChanged) this._zonePassUse(session.id, newZone);
      ps.vx = _mf ? _mfVel(msg.vx) : (msg.vx || 0); ps.vy = _mf ? _mfVel(msg.vy) : (msg.vy || 0);
      /* v2.3.840: persist the sender's 8-way facing + live equip so
         the tick can relay them -- peers render the correct jog
         direction and live armour on/off. */
      if (msg.f !== undefined && msg.f !== null && (!_mf || _mfFacing(msg.f))) ps.f = msg.f;
      if (msg.eqc !== undefined && (!_mf || _mfPiece(msg.eqc))) ps.eqc = msg.eqc;
      if (msg.eql !== undefined && (!_mf || _mfPiece(msg.eql))) ps.eql = msg.eql;
      if (msg.eqs !== undefined && (!_mf || _mfPiece(msg.eqs))) ps.eqs = msg.eqs;
      /* v2.3.1092: harvest activity code (mine|chop|fish|cook|fire, or
         null). Pure presentation state relayed to peers so they can see
         this player gathering; not authoritative over loot/XP. */
      if (msg.ex !== undefined) {
        /* v2.3.1765: stamp WHEN the activity started and WHERE the player
           stood when it did, on the null->active edge only.  Both are read by
           _extractionShielded's cook/fire branch, which has no server node to
           anchor on and so anchors on this instead.  Edge-only for the same
           reason the parry stamp below is edge-only: the client re-sends `ex`
           on a 500ms heartbeat while it holds, and re-stamping on every one of
           those would slide the ceiling forward forever — the shield would
           never expire for anybody, honest or not.
           Stamped from ps.x/ps.y, which this handler has just written from the
           validated move, rather than from anything the ex message carries. */
        this._exTo(ps, msg.ex, 'move');   /* v2.3.5213: the cook door (the claim and its edge stamps) */
      }
      if (msg.dodging !== undefined) ps.dodging = !!msg.dodging;
      if (msg.blocking !== undefined) {
        /* v2.3.1731: stamp the RAISE, server-side, for the parry window.
           The timing is observed here rather than claimed by the client —
           a "I parried!" flag on the wire would be the purest possible
           self-report, and TRAPS #13's rule is that a handler is audited by
           what it WRITES.  The client never sends a parry; the server
           notices that a hit arrived within PARRY_WINDOW_MS of the shield
           going up.  Only a false->true transition re-arms it, so holding
           the shield does not keep the window open. */
        /* ═══ v2.3.1919: A BROKEN GUARD STAYS BROKEN ═══
           Owner: "Just make the shield have stamina cost that would prohibit
           holding the shield up the whole time."

           The stamina drain and the auto-release at zero both already
           existed (index.js _tickPlayerRegen) and neither did anything,
           because `blocking` is re-asserted by the CLIENT on every move
           packet — at 22ms while active.  The tick would set
           ps.blocking = false on the break and the next packet, milliseconds
           later, set it straight back to true.  Measured in a real duel
           (tools/qa/mp/mp-duelfeel.mjs): a defender held block for the full
           40-second round taking 1.5 damage a swing, against 11.8 unguarded.

           So the break gets a LATCH the client cannot clear.  While it is
           live no incoming packet may raise the shield, which is the whole
           difference between a guard break and a suggestion. */
        const _wasBlocking = !!ps.blocking;
        const _guardBroken = ps._guardBrokenUntil && Date.now() < ps._guardBrokenUntil;
        /* v2.3.4605: ...and a raise parries only after PARRY_REARM_MS with
           the guard down on the worker -- a quicker one blocks, unstamped
           (moveclaims.js `parryrearm`; a down-up bundle parried every blow).
           v2.3.5536: written through the guard door (moveclaims.js
           _guardTo); a guard held up is not written again. */
        const _raiseAt = Date.now();
        if (!_guardBroken && msg.blocking) { if (!_wasBlocking) this._guardTo(ps, 'raise', this._parryRearmed(ps, _raiseAt) ? _raiseAt : 0); }
        else this._guardTo(ps, 'lower');
        this._guardDownNote(ps, _raiseAt);
      }
      /* v2.3.1705: the shield's facing angle, for the directional block
         (owner: "yes blocking should be directional").  Sanitised to a finite
         number or null — it is client-supplied and feeds a trig test, and an
         Infinity/NaN would make every comparison false, i.e. silently turn the
         shield off rather than throwing anywhere visible.  Absent field on an
         older client leaves ps.ba undefined, which _blockArcCovers reads as
         "no facing known" and answers omnidirectionally: an old client keeps
         exactly the block it has today. */
      if (msg.ba !== undefined) {
        ps.ba = (typeof msg.ba === 'number' && Number.isFinite(msg.ba)) ? msg.ba : null;
      }
      /* v2.3.4373: `dead` is the worker's word (_serverDeadOff below) */
      if (msg.dead !== undefined && this._serverDeadOff()) this._lifeDeadClaim(ps, msg.dead);   /* v2.3.4820: the life door's one claim road */
      /* v2.3.3392: a held pose ends when the player really moves (poses.js):
         the worker's own word, so a walker is never drawn sitting */
      if (ps.po && this._poseEndsOn(ps, _stepPx, zoneChanged, msg)) this._poseTo(ps, null, 'move');   /* v2.3.5216: the pose door */
      /* v2.3.3525: a race under way judges the step the worker just took
         (race.js) -- one property read when there is none */
      /* v2.3.3776: off the board past the safe ground's edge, out of the
         Wheel or into a fight (ride.js) -- one property read when not riding */
      if (ps._ride && typeof this._rideOnMove === 'function') this._rideOnMove(session.id, ps, zoneChanged);
      if (ps._race && typeof this._raceOnMove === 'function') {
        this._raceOnMove(session.id, ps, zoneChanged ? ps.x : _raceFromX, zoneChanged ? ps.y : _raceFromY);
      }
      this.dirtyPlayers.add(session.id);
      /* v2.3.3732: and moved on along its speed until the next move, if its
         phone asks (movepath.js) */
      this._movePathNote(session.id, ps, msg, _now, _k);   /* v2.3.5541: _k, so a move judged at the walk glides at it */
    }

    // Zone change handling.
    if (ps.z !== oldZone) {
      // Lifesteal damage tracking is per-zone; clear so a kill
      // in the new zone can't refund off old-zone monster IDs.
      ps.dmgFromMonster = {};
      /* v2.3.3276: a near-join phone is sent, on its next tick, the look and
         place of everyone around where it arrived (nearjoin.js) */
      if (session.nearJoin) session._nearArrive = true;
      if (ps.z !== 'town' && ps.z !== 'farm_home') {
        // Combat zone -- send the new zone's monster + gather +
        // loot state so the client can render them.
        this._ensureZoneMonsters(ps.z);
        // Zone-entry damage immunity: replaces the prior
        // ENTRY_SAFE_RADIUS monster-shove (visually janky
        // teleport) with a grace window where incoming
        // (v2.3.4640: ZONE_ENTRY_GRACE_MS, 500 ms since index.js's
        // cut -- this note said 1500, the sweep's S3-15)
        // damage to the player is zeroed.  _applyDamage reads
        // ps._zoneEntryGraceUntil and short-circuits to 0 dmg /
        // 0 dodge while it's in the future, so monsters can
        // walk/swing as normal but the player has a moment to
        // orient before hits land.
        /* v2.3.4454: ...not mid-fight, nor twice in 10 s (_entryGraceGive) */
        const _gNow = Date.now();
        if (this._entryGraceGive(session.id, ps, _gNow)) {
          ps._zoneEntryGraceUntil = _gNow + this.ZONE_ENTRY_GRACE_MS;
          ps._entryGraceAt = _gNow;
        }
        this._ensureZoneNodes(ps.z);
        /* One shared definition of a zone snapshot (spawnscale.js), read
           back fresh.  v2.3.3318: into the Wheel, a phone that takes
           it is sent only the monsters around it (wheelnear.js) */
        const _near = this._wheelNearArrival(session, ps);
        if (!_near) session._wheelWhole = null;   /* a whole list: nothing to send whole later */
        const _zsnap = this._zoneSnapshotWire(ps.z, _near ? (all) => this._wheelNearPick(session, ps, all) : undefined, session.id);   /* v2.3.3473: + their own drops (itemdrop.js) */
        const zoneMonstersWire = _zsnap.monsters;
        const zoneNodesWire = _zsnap.nodes;
        const zoneLootWire = _zsnap.loot;
        if (session.protocolVersion === 2) {
          // Protocol v2: one merged snapshot instead of three messages.
          this._send(ws, {
            type: 'zone_state', zone: ps.z,
            monsters: zoneMonstersWire, nodes: zoneNodesWire, loot: zoneLootWire,
            ...(_near ? { mnear: 1 } : {}),
          });
        } else {
          this._send(ws, {
            type: 'zone_monsters', zone: ps.z, monsters: zoneMonstersWire,
          });
          this._send(ws, {
            type: 'zone_nodes', zone: ps.z, nodes: zoneNodesWire,
          });
          this._send(ws, {
            type: 'zone_loot', zone: ps.z, loot: zoneLootWire,
          });
        }
        /* v2.3.2238: ...and any ground the fire goblin has already set
           alight (server/src/firetrail.js).  This is NOT cosmetic polish:
           the patches burn on arrival whether or not they were drawn, and
           a hazard that damages you off invisible ground is exactly the
           "mystery damage with no visible attacker" the client's own range
           filter was written to stop.  Sent as ordinary fire_trail events
           on BOTH protocol versions rather than a new zone_state field, so
           the snapshot's wire shape is untouched and an old client ignores
           these the same way it ignores the live ones (rule 19). */
        this._sendFireTrailSnapshot(ps.z, ws);
      } else {
        // Safe zone (town / farm_home) -- explicitly send empty
        // state for all three so the client clears stale entries
        // from the previous combat zone.  Without this, ember
        // monsters / nodes / loot piles persist in the client's
        // S.monsters / S.gatherNodes / S.groundLoot after the
        // player crosses to town, and render on the town map.
        if (session.protocolVersion === 2) {
          this._send(ws, {
            type: 'zone_state', zone: ps.z, monsters: [], nodes: [], loot: [],
          });
        } else {
          this._send(ws, {
            type: 'zone_monsters', zone: ps.z, monsters: [],
          });
          this._send(ws, {
            type: 'zone_nodes', zone: ps.z, nodes: [],
          });
          this._send(ws, {
            type: 'zone_loot', zone: ps.z, loot: [],
          });
        }
      }
    }
  },
};
