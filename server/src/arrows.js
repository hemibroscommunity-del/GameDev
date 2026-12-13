/* ═══ v2.3.7200: THE BOW NEEDS ARROWS (card ARW PR 1; docs/plan/cards/ARW.md) ═══
 *
 * The owner, about 12:00 UTC 2026-12-08: "Make it so bow now requires
 * arrows. Each wood log can be carved into 100 arrows (all 100 at once).
 * ... Quest from mayor bro awards 100 arrows now too".
 *
 * THE ITEM is the bag key `arrows` (ARROWS.KEY): NEVER a `wood_` key, which
 * firemaking, the shop's log price and the fire's stand-in all read as a log.
 * It stacks like any bag key, has no cap of its own (the owner: no play
 * caps), and has no shop price: no SHOP.BASE family matches it, so Diego
 * neither buys nor sells it (shop.js _shopBaseValue answers null).
 *
 * WHAT COSTS AN ARROW (the bag door's road `bow_shot`, one caller: _arrowSpend):
 *   - every arrow a bow looses, at its `player_projectile` relay, where the
 *     worker counts it (bowshot.js _bowShotSeen): an ordinary shot, each
 *     arrow of a special's volley (the page relays one an arrow:
 *     playerActions.js), and a paid retreat's arrow;
 *   - an ordinary claim on a monster whose arrow's relay never came (a
 *     dropped line, the relay's bucket, or a script that sends none): the
 *     arrow is paid where the claim lands from the allowance
 *     (bowshot.js _bowShotTake), so skipping the relay buys nothing --
 *     unless an arrow paid at its relay in the last ARROWS.PAID_MS is still
 *     unclaimed: an honest shot whose claim missed its reach or path lands
 *     there, and is never paid twice (_arrowsRelayCredit; part 3, sitting
 *     87's mend 3);
 *   - the same for a claim on a PLAYER with no arrow paid in the last
 *     ARROWS.PAID_MS (combat.js _resolvePvPAttack: a player hit never passed
 *     _bowShotDrop's gate, so it has this one).
 * Never a staff's bolt, a sword, or a sparring clone (spar.js: no bag).
 *
 * WITH NONE: the relay is refused here (index.js does not relay it: nobody
 * sees a dry arrow fly) and no shot is counted, so its claims are dropped by
 * bowshot's own gate; a special's volley claims land ONE AN ARROW PAID
 * (_arrowsVolleyTake; combat.js): loosed with 1 or 2 in the bag, it lands
 * 1 or 2, never 3 for 1 (part 3, sitting 87's mend 2).  Counted PER
 * TARGET (part 4, sitting 88's hold 1): a volley's arrows pierce, so each
 * paid arrow lands once on each monster or player it passes through (3
 * through 2 monsters land 6; 1 through 2 lands 2).  `arrows_out` is said ONCE per
 * running-out, at the first dry relay, never per attempt; a paid arrow
 * clears it.  The phone (PR 2) does not draw or relay at 0, so the message
 * is only for a phone whose count was wrong.
 *
 * WHAT IT WRITES: a shot writes nothing and sends nothing.  The count rides
 * the regen drain (`_regenDirty`: at most one put a REGEN_SAVE_MS while
 * shooting, cost-guard §26) and the player_state the phone already gets.
 *
 * CARVING (`carve_arrows {log}`): ONE log of any of the five woods
 * (TRAPPING.LOGS, the same five the Woodworker's traps take) becomes
 * ARROWS.PER_LOG arrows: the log taken and the arrows given in ONE
 * synchronous run (handoff rules 5 and 7), the record saved at the
 * player's pace (_saveRpgPaced, handoff rule 27) before the reply
 * `arrows_carved {log, n, arrows}` (rule 10).  Refused, nothing changed:
 * `carve_refused {why}` -- 'off' (the switch), 'bad-log' (not one of the
 * five: `arrows`, `fish_cod`, `__proto__`; the wire door refuses them
 * first), 'no-log' (none in the bag).  No skill, no XP (not asked).
 *
 * THE WELCOME: Mayor Bro's first quest (data.js tut_1) pays 100 arrows from
 * now on.  A character who handed it in before gets ARROWS.WELCOME once, so
 * no bow is left empty: the save migration `arrows-welcome` (migrations.js,
 * schema 23 to 24) fills the stack up to 100 at the record's first load by
 * this worker.  The record's `_v` is the mark: no new rpg field (handoff
 * rule 1) and no row of its own (the card's `arrowsWelcome` stamp, read
 * that way); a new character is saved at 24 and never comes there (its
 * quest pays); the load's own re-put saves it before any message.
 *
 * THE SWITCHES: cap `arrows` (join.js, its own line); the live flag
 * `arrows: false` is the kill switch -- the bow shoots free as before,
 * carving is refused, no welcome, no `arrows_out`.  Thrown live (it or
 * `bowshot`), every connected phone is told at once (`arrows_cap {on}`,
 * _arrowsFlagChanged; part 3, sitting 87's mend 4), so none stays gated
 * dry while the worker shoots free.  A worker rollback past schema 24
 * locks saves out (a save from a newer worker is refused): switch arrows
 * off with the flag, never roll the worker back.  It NEEDS `bowshot`
 * (bowshot.js): the "no arrow, no hit" for monsters is bowshot's gate, so
 * with `bowshot: false` this is off too (the switch table's rule 4).
 *
 * NOT NOW (card ARW part 9): arrows in a shop, arrow drops from monsters,
 * arrow tiers by wood, a quiver slot.
 */
import { bagGive, bagTake, bagCount } from './bag.js';
import { TRAPPING } from './trapping.js';
import { HIT_PROOF } from './hitproof.js';
import { RPG_SCHEMA_VERSION, ARROWS_WELCOME_V, arrowsWelcomeOwed, arrowsWelcomePay } from './migrations.js';   /* v2.3.7200 (part 4): the waited welcome */

export const ARROWS = Object.freeze({
  KEY: 'arrows',
  /* one log, every tier, becomes this many: all at once (the owner) */
  PER_LOG: 100,
  /* the logs a carve takes: the Woodworker's five (one table, never a twin) */
  LOGS: TRAPPING.LOGS,
  /* a character who handed tut_1 in before this: filled up to this, once
     (migrations.js arrows-welcome) */
  WELCOME: 100,
  /* a claim on a player lands on an arrow paid this recently (an arrow's
     flight: 150 frames at 60, 2.5 s; a peer's copy 4 s) */
  PAID_MS: 4000,
  /* a special's volley claims land on its arrows paid within its window */
  VOLLEY_MS: HIT_PROOF.SPECIAL_WINDOW_MS,
});

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

export const arrowsMethods = {
  /* `arrows: false` in the live flags is the kill switch (on unless its own
     falsy value); it needs `bowshot` (off with it) */
  _arrowsOn() {
    const f = this._liveFlags;
    if (typeof this._bowShotOn === 'function' && !this._bowShotOn()) return false;
    return !(f && typeof f === 'object' && own(f, 'arrows') && !f.arrows);
  },
  /* caps.arrows (join.js): 1 while on, else absent */
  _arrowsCap() { return this._arrowsOn() ? 1 : undefined; },
  /* v2.3.7200 (card ARW part 3, sitting 87's mend 4): the switch thrown
     live (`arrows` or `bowshot`, liveops.js) reaches every phone already
     playing, as `bowdraw` does (drawgather.js): caps.arrows as a join would
     now advertise it.  Before, a connected phone kept its gate until a
     rejoin -- a bow left dry at 0 while the worker shot free */
  _arrowsFlagChanged() {
    this.broadcastAll({ type: 'arrows_cap', on: this._arrowsOn() ? 1 : 0 });
    if (this._arrowsOn()) this._arrowsWelcomeWaited();
  },
  /* v2.3.7200 (card ARW part 4, sitting 88's advice b): the switch back on
     MID-SESSION pays the welcome a player online waited for at their join
     (persistence.js _rpgSaveVNote keeps who): their record sits at 23, and
     a kept-body takeover never loads it again, so without this their bow
     stayed dry until a full rejoin.  Per player ONE run of writes: the
     arrows (the migration's own fill, migrations.js arrowsWelcomePay: the
     road `arrow_welcome`), the stamp (their saves stamp 24 from now) and
     the put (_saveRpg issues it before its first await), then the state
     they see.  Offline, or no longer owed: forgotten here, and their next
     load runs the migration as ever. */
  _arrowsWelcomeWaited() {
    const w = this._arrowsWaiting;
    if (!(w instanceof Set) || !w.size) return;
    for (const pid of [...w]) {
      w.delete(pid);
      const ps = this.playerState[pid];
      if (!ps || ps._spar || !this._rpgSaveV || this._rpgSaveV.get(pid) !== ARROWS_WELCOME_V - 1) continue;
      if (arrowsWelcomeOwed(ps)) arrowsWelcomePay(ps);
      if (ARROWS_WELCOME_V >= RPG_SCHEMA_VERSION) this._rpgSaveV.delete(pid);   /* the constant */
      else this._rpgSaveV.set(pid, ARROWS_WELCOME_V);   /* a later migration still runs at their next load */
      this._saveRpg(pid, ps);
      const ws = this._wsBySessionId(pid);
      if (ws) this._sendPlayerState(ws, pid);
    }
  },
  _arrowsHeld(ps) {
    return ps && ps.inventory && typeof ps.inventory === 'object' ? bagCount(ps.inventory, ARROWS.KEY) : 0;
  },
  /* memory only, on the player state: when an arrow was last paid, a
     volley's, and whether `arrows_out` was said since */
  _arrowsMem(ps) {
    return ps._arw || (ps._arw = { paidAt: 0, volAt: 0, vol: 0, said: false });
  },
  /* THE ONE TAKE of an arrow (the road `bow_shot`): the caller has seen one
     in the bag.  Rides the regen drain: no put, no message here. */
  _arrowSpend(ps, now) {
    bagTake(ps.inventory, 'arrows', 1, 'bow_shot'); /* v2.3.7200: the bag door */
    ps._regenDirty = true;
    const a = this._arrowsMem(ps);
    a.paidAt = now;
    a.said = false;
  },
  /* `arrows_out`, once per running-out (cleared by a paid arrow) */
  _arrowsOutSay(session, ps) {
    const a = this._arrowsMem(ps);
    if (a.said) return;
    a.said = true;
    const ws = session && session.id ? this._wsBySessionId(session.id) : null;
    if (ws) { try { this._send(ws, { type: 'arrows_out', payload: { arrows: 0 } }); } catch (e) { /* a dead socket */ } }
  },
  /* A `player_projectile` relay (bowshot.js _bowShotSeen, before it counts
     the shot): true when it may go on (paid, a staff's bolt, or the switch
     off), false when the bow is dry (index.js then relays nothing). */
  _arrowPay(session, ps, payload, now) {
    if (!ps || !payload || typeof payload !== 'object' || payload.isStaff || !this._arrowsOn()) return true;
    /* a dying or dead archer looses nothing: pays nothing, relays nothing
       (TRAPS §150: a take reads the life phase on the way) */
    if (ps.dying || ps.dead) return false;
    if (this._arrowsHeld(ps) < 1) { this._arrowsOutSay(session, ps); return false; }
    this._arrowSpend(ps, now);
    /* v2.3.7200 (card ARW part 3, sitting 87's mend 2): a volley's arrows
       COUNTED, one claim an arrow paid (_arrowsVolleyTake): with 1 or 2 in
       the bag, a volley of three lands 1 or 2, never 3 for 1 */
    if (payload.isSpecial) {
      const a = this._arrowsMem(ps);
      if (!a.volAt || now - a.volAt > ARROWS.VOLLEY_MS) { a.vol = 0; a.volHit = null; }
      a.volAt = now;
      a.vol = (a.vol || 0) + 1;
    }
    return true;
  },
  /* A claim whose arrow was never seen (bowshot.js _bowShotTake's lost
     path, a player claim's): an arrow from the bag, or no claim.  Not an
     honesty check (test-mode §8): a test-mode character's shadow
     (playtrace.js) asks this too, and spends a lost relay's arrow like
     anyone's. */
  _arrowLostPay(ps, now) {
    if (!this._arrowsOn()) return true;
    if (!ps || ps.dying || ps.dead || this._arrowsHeld(ps) < 1) return false;
    this._arrowSpend(ps, now);
    return true;
  },
  /* v2.3.7200 (card ARW part 3, sitting 87's mend 3): bowshot.js's lost
     path asks this before it pays an arrow from the bag: an arrow PAID at
     its relay (`paid`, bowshot.js _bowShotSeen) within ARROWS.PAID_MS that
     no claim has taken yet nor covered a lost one, or null.  The caller
     marks it `credited` (its own target kept for a monster it reaches:
     bow-reach §3), so each paid arrow covers at most one lost claim, and an
     honest shot whose claim missed its reach or path is never paid twice */
  _arrowsRelayCredit(ps, q, now) {
    if (!this._arrowsOn() || !Array.isArray(q)) return null;
    for (let i = 0; i < q.length; i++) {
      const x = q[i];
      if (x && x.paid && !x.credited && !(x.ids && x.ids.size) && now - x.at <= ARROWS.PAID_MS) return x;
    }
    return null;
  },
  /* May a bow special's claim land?  Only once its volley's arrows were
     paid at their relays (one an arrow), within the special's window */
  _arrowsVolleyPaid(ps, now) {
    if (!this._arrowsOn() || !ps) return true;
    const a = ps._arw;
    return !!(a && a.volAt && now - a.volAt <= ARROWS.VOLLEY_MS);
  },
  /* v2.3.7200 (card ARW part 3, sitting 87's mend 2): a bow SPECIAL's claim
     (combat.js, on a monster; _arrowsPvpDry, on a player) lands only on its
     volley's paid arrows.  _arrowsVolleyPaid above stays the window's
     question for the ordinary claims a paid volley lets through (its chips,
     its planted arrows: bowshot.js _bowShotDrop).
     Part 4 (sitting 88's hold 1): COUNTED PER TARGET, never per claim.  A
     volley's arrows pierce with no limit (src/game/playerActions.js), so an
     honest volley through two monsters sends two claims an arrow; counting
     claims let ONE land an arrow and dropped the rest (3 of 6 through two,
     3 of 9 through three).  Now each paid arrow hits each target at most
     once: a claim on `key` ('m:<id>' or 'p:<id>') lands while that target's
     count in this window is below the arrows paid (3 arrows x 2 monsters
     land 6; 1 arrow x 2 lands 2, never 3).  The extras are never rolled as
     ordinary hits (that was 3 for 1).  A Map: the ids are a claim's */
  _arrowsVolleyTake(ps, now, key) {
    if (!this._arrowsOn() || !ps) return true;
    if (!this._arrowsVolleyPaid(ps, now)) return false;
    const a = ps._arw;
    if (!(a.vol > 0)) return false;
    if (!(a.volHit instanceof Map)) a.volHit = new Map();
    const k = String(key);
    const n = a.volHit.get(k) || 0;
    if (n >= a.vol) return false;
    a.volHit.set(k, n + 1);
    return true;
  },
  /* combat.js _resolvePvPAttack: true when this bow claim on a player is
     dropped -- no arrow paid lately and none in the bag.  A special asks
     twice: before the loop with no `targetId` (its volley's window paid at
     all: nothing taken), then for each player it reaches (that player's
     count, _arrowsVolleyTake: part 4, hold 1).  A sparring clone never uses
     arrows. */
  _arrowsPvpDry(ps, special, now, targetId) {
    if (!ps || ps._spar || !this._arrowsOn()) return false;
    if (special) return targetId === undefined ? !this._arrowsVolleyPaid(ps, now) : !this._arrowsVolleyTake(ps, now, 'p:' + targetId);
    const a = ps._arw;
    if (a && a.paidAt && now - a.paidAt <= ARROWS.PAID_MS) return false;
    return !this._arrowLostPay(ps, now);
  },

  /* ═══ carve_arrows {log} ═══
     Every refusal before anything is taken; the log and the arrows in one
     synchronous run; saved at the player's pace before the reply. */
  _handleCarveArrows(session, payload) {
    if (!session || !session.id) return;
    const ws = this._wsBySessionId(session.id);
    const refuse = (why) => { if (ws) { try { this._send(ws, { type: 'carve_refused', payload: { why } }); } catch (e) { /* a dead socket */ } } };
    if (!this._arrowsOn()) return refuse('off');
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead || ps.disconnected) return;
    const log = payload && typeof payload.log === 'string' ? payload.log : '';
    if (!own(ARROWS.LOGS, log)) return refuse('bad-log');
    if (!ps.inventory || typeof ps.inventory !== 'object' || bagCount(ps.inventory, log) < 1) return refuse('no-log');

    bagTake(ps.inventory, log, 1, 'arrow_logs'); /* v2.3.7200: the bag door */
    const arrows = bagGive(ps.inventory, 'arrows', ARROWS.PER_LOG, 'arrow_made');
    this._arrowsMem(ps).said = false;

    this._saveRpgPaced(session.id, ps);
    if (ws) {
      try { this._send(ws, { type: 'arrows_carved', payload: { log, n: ARROWS.PER_LOG, arrows } }); } catch (e) { /* a dead socket */ }
      this._sendPlayerState(ws, session.id);
    }
  },
};
