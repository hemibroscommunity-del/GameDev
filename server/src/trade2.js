/* ═══ v2.3.1132: TWO-SIDED TRADE WINDOW (handoff backlog item H; spec
 * in docs/specs/trading.md addendum + this header) ═══
 *
 * The v2.3.1119 trade is a one-directional GIFT: sender stages, target
 * accepts, server settles.  This module adds the real trade window --
 * both players stage items + gold, both confirm, the server swaps both
 * sides ATOMICALLY -- built on the same validate-at-commit core and
 * deliberately NOT extending the gift handshake (handoff item H: the
 * gift wire stays as-is for old clients; this is a parallel, explicit
 * command surface).
 *
 * Session machine (in-memory, deploy voids it -- nothing escrowed):
 *   trade2_open {target}   Mutual-open handshake: A opens toward B
 *                          (B gets a trade2_invite); when B opens back
 *                          toward A the session goes live.  Symmetric,
 *                          so "click Trade on the incoming popup" is
 *                          the whole accept flow.
 *   trade2_set {offer}     Replace YOUR staged side wholesale
 *                          ({itemKey: qty, _gold: n}, the gift
 *                          sanitizer's shape).  ANY change resets BOTH
 *                          confirmations -- the classic anti-switch
 *                          rule: you can never confirm against a side
 *                          you haven't seen.
 *   trade2_confirm         Sets your flag.  When both are set the
 *                          commit runs inside the same webSocketMessage
 *                          event: validate BOTH sides (they may have
 *                          spent the goods since staging), debit both
 *                          synchronously, credit both via the PR2
 *                          _creditPlayer primitives (opId-idempotent).
 *                          Any shortfall cancels the session -- no
 *                          partial application is possible because
 *                          both debits happen before any credit and
 *                          the whole section is input-gated.
 *   trade2_cancel          Either side, any time before commit.
 *                          Disconnect cancels too (webSocketClose
 *                          hook), and a tick sweep expires idle
 *                          sessions.
 *
 * Every state change re-echoes the full session snapshot privately to
 * both parties as trade2_state (PRIVILEGED) -- the client window is a
 * pure renderer of server truth; there is nothing client-trusted to
 * forge.  Scope v1: inventory items + gold only (weapons trade through
 * the marketplace's escrowed listings -- deliberate; see spec). */

import { PETBOOK, petPublic } from './petbook.js';   /* v2.3.3122: the pet lane */
import { PACE } from './flood.js';   /* v2.3.3293: the weapon lane's pace */
import { bagTake } from './bag.js'; /* v2.3.4810: the bag door */
import { xferTradeWindow } from './xfer.js'; /* v2.3.5092: the transfer ledger */
import { stashGive, stashTake, stashSet } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2) */
import { LISTCAP } from './liveops.js';   /* v2.3.5960: a sweep's page (card V5) */
import { wordsNote } from './words.js';   /* v2.3.5197: the words rule -- the trade's mail sentence is a template and its parts */
import { lifeOf, LIFE } from './life.js';   /* v2.3.6022 (card RV): the dead take nothing (life.js _deadTakeOn; TRAPS §150) */

export const TRADE2 = {
  INVITE_TTL: 60000,    // open-toward-you offer lifetime
  SESSION_TTL: 300000,  // idle session lifetime (any action refreshes)
  MAX_GOLD: 999999,
  WEAPON_MAX: 4,        // v2.3.1213: max weapons staged per side
  /* v2.3.1754 (owner, quoting the RuneScape/WoW lineage): "any modification
     resets all acceptances, plus a 2-3 second delay before accepting is
     re-enabled — kills last-second swap scams."  Enforced on the SERVER, not
     just drawn on the client: a cooldown a client can skip is decoration, and
     the scam it exists to stop is run by a modified client. */
  ACCEPT_COOLDOWN_MS: 2500,
  /* v2.3.5624 (card MOD PR 4; the red team's RT-3 S5): one
     invite card per inviter per target per this long, party.js's
     INVITE_REPEAT_MS rule -- every trade2_open re-sent the card, 100 in 10 s
     at a victim, each a popup and a sound (t6-invites.mjs) */
  INVITE_REPEAT_MS: 5000,
  PACE_KEYS: 2000,      // v2.3.5624: the invite paces held at most (the oldest go first)
};

/* ═══ v2.3.5210: THE TRADE DOOR (card L PR 5; grand plan step 5.3b) ═══
   (docs/specs/trade-door.md; held by server/test/trade-door.test.mjs and the
   phase table's guard, tools/guards/phase-table.test.mjs)
   A trade session's phase is ONE field, `s.state`: born 'open' at the mutual
   open (_handleTrade2Open's literal), then 'done' (the swap,
   _handleTrade2Confirm) or 'cancelled' (_t2Cancel: a decline, a leave, the
   idle sweep, a check that failed at the commit).  Only _t2To writes it, by a
   way of TRADE_WAYS, and both ends are final: a finished trade never changes
   its end.  Step 1 changes nothing a player sees: both old lines wrote over
   'open' only (_t2Cancel's guard; the swap finds an open session and writes
   'done' in the same synchronous run).  `tradedoor: false` in the live flags
   lets _t2To write over a finished phase, as the two lines would have.
   An INVITE is not a session: a key of _t2Invites (from>to -> when) with its
   own TTL, as before; the table's row says so. */
export const TRADE_PHASES = Object.freeze(['open', 'done', 'cancelled']);
export const TRADE_WAYS = Object.freeze({ cancel: 'cancelled', swap: 'done' });

export const trade2Methods = {
  /* v2.3.5210: the trade door's kill switch (live flag `tradedoor: false`) */
  _t2DoorOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'tradedoor') && !f.tradedoor);
  },

  /* v2.3.5210: THE ONE WRITER of a trade session's phase.  `way` is a row of
     TRADE_WAYS and names the phase it goes to; a phase already finished stays
     (false), unless `tradedoor: false`.  True when it wrote. */
  _t2To(s, to, way) {
    if (!s || typeof s !== 'object') return false;
    if (!Object.prototype.hasOwnProperty.call(TRADE_WAYS, way) || TRADE_WAYS[way] !== to) return false;
    if (s.state !== 'open' && !this._t2DoorOff()) return false;
    s.state = to;
    return true;
  },

  _t2Send(playerId, type, payload) {
    const ws = this._wsBySessionId(playerId);
    if (!ws) return;
    try { this._send(ws, { type, payload }); } catch (e) {}
  },

  /* v2.3.4795: the weapons in the swap's one write (_handleTrade2Confirm).
     On unless the live flags say `tradeonewrite: false`, which puts back the
     old order -- each weapon paid in a write after the gold, its restart
     hole included.  The sweep finishes an owed record either way. */
  _t2OneWriteOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'tradeonewrite') && !f.tradeonewrite);
  },

  _t2SessionFor(playerId) {
    if (!this._trades2) return null;
    for (const s of this._trades2.values()) {
      if (s.state === 'open' && (s.a === playerId || s.b === playerId)) return s;
    }
    return null;
  },

  _t2Wire(s) {
    // v2.3.1213: staged weapons ride a parallel `weapons` snapshot (per
    // side, [{seq, weapon}]) -- the escrow-at-stage lane, distinct from
    // the wholesale `offers` (items/gold).  The client renders both.
    const wpn = (pid) => (s.weapons && s.weapons[pid]) ? s.weapons[pid].map((w) => ({ seq: w.seq, weapon: w.weapon })) : [];
    return {
      id: s.id, a: s.a, b: s.b,
      aName: s.aName, bName: s.bName,
      offers: s.offers, confirmed: s.confirmed,
      /* v2.3.1754 */
      ready: s.ready || {}, changedAt: s.changedAt || 0, changedBy: s.changedBy || null,
      stage: (s.ready && s.ready[s.a] && s.ready[s.b]) ? 'review' : 'offer',
      weapons: { [s.a]: wpn(s.a), [s.b]: wpn(s.b) },
      /* v2.3.3122: each side's staged pets, read off its owner's record now
         (petPublic: what a buyer is shown); one gone from it shows `missing`,
         and the commit refuses it. */
      pets: { [s.a]: this._t2PetsWire(s, s.a), [s.b]: this._t2PetsWire(s, s.b) },
      state: s.state,
    };
  },

  _t2PetsWire(s, pid) {
    const ids = (s.pets && Array.isArray(s.pets[pid])) ? s.pets[pid] : [];
    const book = this._petbookOf ? this._petbookOf(pid) : null;
    const list = (book && book.rec && Array.isArray(book.rec.list)) ? book.rec.list : [];
    return ids.map((id) => {
      const p = list.find((q) => q.id === id);
      return p ? petPublic(p) : { id, missing: true };
    });
  },

  _t2Broadcast(s, extra) {
    const wire = Object.assign(this._t2Wire(s), extra || {});
    this._t2Send(s.a, 'trade2_state', wire);
    this._t2Send(s.b, 'trade2_state', wire);
  },

  _t2Cancel(s, why) {
    if (!s || s.state !== 'open') return;
    this._t2To(s, 'cancelled', 'cancel');   /* v2.3.5210: the trade door */
    this._trades2.delete(s.id);
    // v2.3.1213: return any escrowed weapons to their owners (fire-and-
    // forget; opId-idempotent + swept as a backstop).  The state guard
    // above makes _t2Cancel single-shot, so this can't double-refund.
    this._t2RefundWeapons(s).catch(() => {});
    this._t2Broadcast(s, { reason: why || 'cancelled' });
  },

  _handleTrade2Open(session, payload) {
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead) return;
    const target = payload && payload.target;
    if (!target || typeof target !== 'string' || target === session.id) return;
    const targetPs = this.playerState[target];
    if (!targetPs || targetPs.dying || targetPs.disconnected) {
      return this._t2Send(session.id, 'trade2_state', { state: 'cancelled', reason: 'target-gone' });
    }
    if (!this._trades2) this._trades2 = new Map();
    if (!this._t2Invites) this._t2Invites = new Map(); // 'from>to' -> ts
    // One live session per player.
    if (this._t2SessionFor(session.id) || this._t2SessionFor(target)) {
      return this._t2Send(session.id, 'trade2_state', { state: 'cancelled', reason: 'busy' });
    }
    const now = Date.now();
    // Mutual open: if the TARGET already opened toward US, that's the
    // accept -- the session goes live.  (Same per-sender-session
    // validation posture as every handshake since PR1: each half is
    // recorded against the socket that sent it.)
    const inv = this._t2Invites.get(target + '>' + session.id);
    if (inv && now - inv < TRADE2.INVITE_TTL) {
      this._t2Invites.delete(target + '>' + session.id);
      this._t2Invites.delete(session.id + '>' + target);
      /* v2.3.5624: a trade that opened is no spam: the pair's card pace starts over */
      if (this._t2InviteCardAt) { this._t2InviteCardAt.delete(target + '>' + session.id); this._t2InviteCardAt.delete(session.id + '>' + target); }
      const s = {
        id: crypto.randomUUID(), a: target, b: session.id,
        aName: (targetPs.name || 'Trader'), bName: (ps.name || 'Trader'),
        offers: { [target]: {}, [session.id]: {} }, // proto-ok: player-keyed (target validated live); join gate v2.3.1202
        confirmed: { [target]: false, [session.id]: false },
        /* v2.3.1754: the two-stage handshake.  `ready` is the OFFER stage
           ("I am done editing"); `confirmed` is the REVIEW stage ("I accept
           what I was just shown").  They are separate flags because the whole
           anti-scam value of the second screen is that you accept a summary
           you have already seen — one flag cannot express that.
           `changedAt` stamps the last edit so the accept cooldown is enforced
           HERE and not merely drawn on the client. */
        ready: { [target]: false, [session.id]: false },
        changedAt: now, changedBy: null,
        state: 'open', ts: now,
      };
      this._trades2.set(s.id, s);
      this._t2Broadcast(s);
      return;
    }
    // First half: record + invite the target (their popup renders it;
    // clicking Trade back completes the mutual open above).
    /* v2.3.5624: one CARD per inviter per target per INVITE_REPEAT_MS, as
       party.js: the invite is recorded as ever (a mutual open, the rejoin's
       re-send), but a repeat card inside the window is not sent -- the
       target's popup and sound, the spam (t6-invites.mjs: 100 in 10 s).  A
       trade that opens starts the pair's pace over (above), so a real
       second trade is never held.  KILL SWITCH `invitepace: false`. */
    const _f = this._liveFlags;
    const _paceOn = !(_f && typeof _f === 'object' && Object.prototype.hasOwnProperty.call(_f, 'invitepace') && !_f.invitepace);
    let _card = true;
    if (_paceOn) {
      /* its own map, not _t2Invites: a cancel deletes the invite, and an
         open-cancel-open loop was exactly the 100 cards */
      if (!this._t2InviteCardAt) this._t2InviteCardAt = new Map();   /* 'from>to' -> ts: capped, oldest first */
      const _k = session.id + '>' + target;
      const _was = this._t2InviteCardAt.get(_k);
      if (_was && now - _was < TRADE2.INVITE_REPEAT_MS) _card = false;
      else {
        this._t2InviteCardAt.delete(_k);
        this._t2InviteCardAt.set(_k, now);
        while (this._t2InviteCardAt.size > TRADE2.PACE_KEYS) this._t2InviteCardAt.delete(this._t2InviteCardAt.keys().next().value);
      }
    }
    this._t2Invites.set(session.id + '>' + target, now);
    if (_card) this._t2Send(target, 'trade2_invite', { from: session.id, fromName: (ps.name || 'Someone') });
    this._t2Send(session.id, 'trade2_state', { state: 'invited', target });
  },

  _handleTrade2Set(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (!s) return;
    // Reuse the gift sanitizer's shape ({itemKey: qty, _gold: n}); an
    // empty stage is legal here (gold-for-items trades stage one empty
    // side deliberately) -- null just means {}.
    const offer = this._sanitizeTradeOffer(payload && payload.offer) || {};
    /* v2.3.7008: a tool stays with you (bank.js _keptTool): the stage is
       refused whole, the offer on the table unchanged, and the stager told */
    if (Object.keys(offer).some((k) => k !== '_gold' && this._keptTool(k))) {
      return this._t2Send(session.id, 'trade2_state', Object.assign(this._t2Wire(s), { reason: 'kept' }));
    }
    s.offers[session.id] = offer;
    // The anti-switch rule: any change unconfirms BOTH sides.
    // v2.3.1754: ...and un-READIES both, dropping the pair back to the offer
    // stage.  Resetting only `confirmed` would leave two players sitting on a
    // review screen describing a trade that no longer exists — which is the
    // exact misread the second screen exists to prevent.
    s.confirmed[s.a] = false;
    s.confirmed[s.b] = false;
    if (s.ready) { s.ready[s.a] = false; s.ready[s.b] = false; }
    s.changedAt = Date.now();
    s.changedBy = session.id;
    s.ts = Date.now();
    this._t2Broadcast(s);
  },

  /* ═══ v2.3.1754: STAGE ONE — "I am done editing" ═══
     Owner: "once both ready up, show a second, stripped-down screen ... Both
     must accept again.  This second screen is arguably the single best
     anti-scam feature ever added to a trade system."
     Ready is deliberately NOT confirm: it commits nothing, it only says the
     offer is final so the pair can be shown a summary of it. */
  _handleTrade2Ready(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (!s) return;
    if (!s.ready) s.ready = { [s.a]: false, [s.b]: false };
    /* payload.ready === false backs you out of the review screen without
       editing anything — the "Back" button on the summary. */
    s.ready[session.id] = !(payload && payload.ready === false);
    s.ts = Date.now();
    this._t2Broadcast(s);
  },

  async _handleTrade2Confirm(session) {
    const s = this._t2SessionFor(session.id);
    if (!s) return;
    /* ═══ v2.3.1754: A CONFIRM IS ONLY VALID ON THE REVIEW SCREEN ═══
       Gated here rather than in the UI because the UI is not the thing an
       attacker runs.  Both halves matter:
       - both sides must be READY, so a confirm can only ever apply to an
         offer that has been frozen and shown as a summary;
       - and it must be at least ACCEPT_COOLDOWN_MS since the last edit, which
         is the "2-3 second delay" that kills the last-second swap — a
         modified client that skips its own timer still gets refused. */
    if (!s.ready || !(s.ready[s.a] && s.ready[s.b])) return this._t2Broadcast(s, { reason: 'not-ready' });
    if (Date.now() - (s.changedAt || 0) < TRADE2.ACCEPT_COOLDOWN_MS) {
      return this._t2Broadcast(s, { reason: 'cooling' });
    }
    /* v2.3.3183: no trade while either side is in a fight with a player --
       a trade to a friend emptied a losing bag before the killer's pile
       (nomansland.js _bagLockedByFight).  The window stays open. */
    if (this._bagLockedByFight && (this._bagLockedByFight(s.a) || this._bagLockedByFight(s.b))) {
      return this._t2Broadcast(s, { reason: 'fight' });
    }
    s.confirmed[session.id] = true;
    s.ts = Date.now();
    if (!(s.confirmed[s.a] && s.confirmed[s.b])) {
      return this._t2Broadcast(s);
    }
    // Both confirmed -> COMMIT.  One input-gated critical section:
    // validate both sides, debit both, then credit both (the credits
    // await storage but input gates hold peers off the whole time).
    const psA = this.playerState[s.a], psB = this.playerState[s.b];
    if (!psA || !psB || psA.disconnected || psB.disconnected) return this._t2Cancel(s, 'party-gone');
    /* v2.3.6022 (card RV, TRAPS §150; `deadtake`, life.js): the Accept takes
       from both sides -- not from a body in its dying seconds (the opening
       checks it; the Accept only `disconnected`).  Cancelled as a side gone */
    if ((lifeOf(psA) !== LIFE.ALIVE || lifeOf(psB) !== LIFE.ALIVE) && this._deadTakeOn()) return this._t2Cancel(s, 'party-gone');
    const sides = [
      { id: s.a, ps: psA, gives: s.offers[s.a] || {}, getsFrom: s.b },
      { id: s.b, ps: psB, gives: s.offers[s.b] || {}, getsFrom: s.a },
    ];
    /* v2.3.1971: own-property counts (inbox.js `_invCount`).  This gate
       was `(inv[k] || 0) < v`, which is a NaN comparison -- and therefore
       false, and therefore a PASS -- for every Object.prototype member.
       Staging {constructor: 7} debited NaN out of the giver's saved blob
       and credited the taker a string where a count belongs.  The
       sanitizer now drops the key before it gets here; this is the second
       gate, deliberately. */
    for (const side of sides) {
      if ((side.gives._gold || 0) > (side.ps.coins || 0)) return this._t2Cancel(s, 'insufficient:' + side.id);
      for (const [k, v] of Object.entries(side.gives)) {
        if (k === '_gold') continue;
        if (this._invCount(side.ps, k) < v) return this._t2Cancel(s, 'insufficient:' + side.id);
        if (this._keptTool(k)) return this._t2Cancel(s, 'kept:' + side.id);   /* v2.3.7008: staged before the switch came on */
      }
    }
    /* v2.3.3122: the pets, checked again with everything else, before
       anything moves: still each side's to trade, and room on each side for
       what it receives less what it gives. */
    const petsOf = (pid) => (s.pets && Array.isArray(s.pets[pid])) ? s.pets[pid] : [];
    if (petsOf(s.a).length || petsOf(s.b).length) {
      const nowP = Date.now();
      for (const side of sides) {
        for (const id of petsOf(side.id)) {
          if (!this._petSellable(side.id, id, nowP).ok) return this._t2Cancel(s, 'pet-gone:' + side.id);
        }
      }
      for (const side of sides) {
        if (this._petbookRoom(side.id) + petsOf(side.id).length < petsOf(side.getsFrom).length) {
          return this._t2Cancel(s, 'pets-full:' + side.id);
        }
      }
    }
    // Debit BOTH synchronously before any credit -- atomicity.
    for (const side of sides) {
      if (side.gives._gold) this._goldTake(side.ps, side.gives._gold, 'trade_window'); /* v2.3.4670: the gold door */
      for (const [k, v] of Object.entries(side.gives)) {
        if (k === '_gold') continue;
        bagTake(side.ps.inventory, k, v, 'trade_window'); /* v2.3.4810: the bag door */
      }
    }
    /* v2.3.3122: ...and the pets move, all out then all in, in this same
       synchronous run (see the pet lane's note).  `late` holds one that
       could not go in -- impossible after the room check above, but never
       lost: it goes by mail below, opId-idempotent. */
    const late = [];
    if (petsOf(s.a).length || petsOf(s.b).length) {
      const moving = [];
      for (const side of sides) {
        for (const id of petsOf(side.id)) {
          const pet = this._petbookTake(side.id, id);
          if (pet) moving.push({ from: side.id, to: side.getsFrom, pet });
        }
      }
      for (const mv of moving) {
        if (!this._petbookGive(mv.to, mv.pet, mv.from)) late.push(mv);
      }
      s.petsMoved = moving.map((mv) => ({ from: mv.from, to: mv.to, pet: petPublic(mv.pet) }));
    }
    this._t2To(s, 'done', 'swap');   /* v2.3.5210: the trade door (the session was found open in this same run) */
    this._trades2.delete(s.id);
    // Credit each side what the OTHER staged (opId-idempotent; both
    // parties are online -- they just confirmed -- so these apply live).
    const credits = [];
    for (const side of sides) {
      const gets = s.offers[side.getsFrom] || {};
      const { note, noteT } = wordsNote('trade_with', { from: side.getsFrom === s.a ? s.aName : s.bName });   /* v2.3.5197: the words rule (words.js) */
      if (gets._gold) {
        credits.push({ pid: side.id, entry: { opId: 'trade2:' + s.id + ':' + side.id + ':gold', source: 'trade', kind: 'gold', payload: { amount: gets._gold }, note, noteT } });
      }
      for (const [k, v] of Object.entries(gets)) {
        if (k === '_gold') continue;
        credits.push({ pid: side.id, entry: { opId: 'trade2:' + s.id + ':' + side.id + ':' + k, source: 'trade', kind: 'item', payload: { invKey: k, count: v }, note, noteT } });
      }
    }
    /* ═══ v2.3.4795: THE WEAPONS IN THE SAME WRITE AS THE GOLD ═══
       The gold and goods moved in one write (below), but each staged weapon
       was paid in a write of its own AFTER it.  A restart between (every
       merge touching server/ restarts the room): the window is gone, the
       escrow record still stands with no deliver stamp, and the restart
       sweep hands the weapon BACK to its owner -- who also kept the other
       side's gold and goods.  One player paid and got nothing (the chaos
       tests, #1548: a restart before write 1 of 3).
       Now each weapon goes into the same synchronous run: credited to its
       recipient's live stash, its deliver opId stamped and its escrow record
       deleted, with both sides' debits and credits (_creditLiveTogether's
       `also`).  A recipient whose stash cannot take all it receives gets
       them by mail, a write that cannot join the run (the mailbox is read
       first): so the run rewrites each of those records as OWED to them
       (`to`), and the restart sweep finishes an owed record by delivering
       it, never by refunding it (_trade2WpnSweep).  A restart lands before
       the whole swap or after it.  Off with `tradeonewrite: false` (the old
       order, its hole included). */
    const wpnLive = [], wpnOwed = [];
    if (s.weapons && !this._t2OneWriteOff()) {
      for (const side of sides) {
        const incoming = s.weapons[side.getsFrom] || [];
        if (!incoming.length) continue;
        const { note, noteT } = wordsNote('trade_with', { from: side.getsFrom === s.a ? s.aName : s.bName });   /* v2.3.5197: the words rule (words.js) */
        const fits = this._weaponStashRoom(side.ps) >= incoming.length;
        for (const entry of incoming) {
          const credit = { pid: side.id, from: side.getsFrom, seq: entry.seq, entry: {
            opId: 'trade2:' + s.id + ':wpndeliver:' + side.getsFrom + ':' + entry.seq,
            source: 'trade', kind: 'weapon', payload: { weapon: entry.weapon }, note, noteT,
          } };
          if (fits) { wpnLive.push(credit); credits.push(credit); } else wpnOwed.push(credit);
        }
      }
    }
    const wpnRecords = () => {
      const w = [];
      for (const c of wpnLive) w.push(this.state.storage.delete('trade2wpn:' + c.from + ':' + c.seq));
      for (const c of wpnOwed) {
        w.push(this.state.storage.put('trade2wpn:' + c.from + ':' + c.seq, {
          pid: c.from, sid: s.id, seq: c.seq, weapon: c.entry.payload.weapon, ts: Date.now(), to: c.pid, note: c.entry.note,
        }));
      }
      return w;
    };
    /* v2.3.3294: both sides' debits, their pets and their credits in ONE
       write (inbox.js _creditLiveTogether).  The "one input-gated critical
       section" above kept other players out, but the two saves went first
       and each credit was awaited after them, so a restart in between took
       what each side gave and paid neither: the window lives in memory, and
       nothing comes back for it.  Not both in the room: as before. */
    const wpnInRun = wpnLive.length > 0 || wpnOwed.length > 0;
    /* v2.3.5092: the transfer ledger's row (xfer.js) rides the swap's own
       write, a restart taking both or neither (`xfer: false`: no row) */
    const inRun = () => { const w = wpnInRun ? wpnRecords() : []; const x = xferTradeWindow(this, s, session.id); if (x) w.push(x); return w; };
    const together = this._creditLiveTogether(credits, [s.a, s.b], inRun);
    if (together) {
      await together;
      /* v2.3.4795: the weapons are now delivered, or owed on file; an owed
         one goes by mail (its stamp in the mailbox's write), then its record */
      for (const c of wpnOwed) {
        /* v2.3.5809 (card RV, MS-6): the mail and the record's delete, one write (`leftoverheal`) */
        if (this._leftoverHealOn()) {
          await this._creditWith(c.pid, { ...c.entry, opId: 'trade2:' + s.id + ':wpndeliver:' + c.from + ':' + c.seq }, () => [this.state.storage.delete('trade2wpn:' + c.from + ':' + c.seq)]);
          continue;
        }
        await this._creditPlayer(c.pid, { ...c.entry, opId: 'trade2:' + s.id + ':wpndeliver:' + c.from + ':' + c.seq });
        await this.state.storage.delete('trade2wpn:' + c.from + ':' + c.seq);
      }
    } else {
      this._saveRpg(s.a, psA);
      this._saveRpg(s.b, psB);
      xferTradeWindow(this, s, session.id);   /* v2.3.5092: the row in the debits' run */
      this._queuePlayerStateFlush(s.a);
      this._queuePlayerStateFlush(s.b);
      for (const side of sides) {
        const gets = s.offers[side.getsFrom] || {};
        const { note, noteT } = wordsNote('trade_with', { from: side.getsFrom === s.a ? s.aName : s.bName });   /* v2.3.5197: the words rule (words.js) */
        if (gets._gold) {
          await this._creditPlayer(side.id, { opId: 'trade2:' + s.id + ':' + side.id + ':gold', source: 'trade', kind: 'gold', payload: { amount: gets._gold }, note, noteT });
        }
        for (const [k, v] of Object.entries(gets)) {
          if (k === '_gold') continue;
          await this._creditPlayer(side.id, { opId: 'trade2:' + s.id + ':' + side.id + ':' + k, source: 'trade', kind: 'item', payload: { invKey: k, count: v }, note, noteT });
        }
      }
    }
    // v2.3.1213: deliver each weapon the OTHER side escrowed at stage.
    // The weapon already LEFT its owner's stash at stage-time, so commit
    // only credits the recipient (cap-safe: _creditPlayer parks it in
    // the recipient's inbox if their stash is full, rule 3).  Delete the
    // escrow record AFTER the credit (rule 6, credit-before-delete); the
    // deliver opId is keyed by OWNER+seq so the sweep can tell a
    // delivered weapon from a refundable one.
    // v2.3.4795: only when they did not ride the one write above
    // (`tradeonewrite: false`, or the swap's credits went one by one).
    if (s.weapons && !(together && wpnInRun)) {
      for (const side of sides) {
        const { note, noteT } = wordsNote('trade_with', { from: side.getsFrom === s.a ? s.aName : s.bName });   /* v2.3.5197: the words rule (words.js) */
        for (const entry of (s.weapons[side.getsFrom] || [])) {
          await this._creditPlayer(side.id, {
            opId: 'trade2:' + s.id + ':wpndeliver:' + side.getsFrom + ':' + entry.seq,
            source: 'trade', kind: 'weapon', payload: { weapon: entry.weapon }, note, noteT,
          });
          await this.state.storage.delete('trade2wpn:' + side.getsFrom + ':' + entry.seq);
        }
      }
    }
    for (const mv of late) {
      await this._creditPlayer(mv.to, {
        opId: 'trade2:' + s.id + ':pet:' + mv.pet.id,
        source: 'trade', kind: 'pet', payload: { pet: mv.pet, from: mv.from },
        ...wordsNote('trade_with', { from: mv.from === s.a ? s.aName : s.bName }),   /* v2.3.5197: the words rule */
      });
    }
    this._t2Broadcast(s, { settled: true, petsMoved: s.petsMoved || [] });
  },

  /* ═══ v2.3.2289: A DECLINED INVITE HAS TO REACH THE INVITER ═══
   * Declining a trade invite cleared the invite and told NOBODY.  The
   * invitee's client did send trade2_cancel -- that half has always worked --
   * but the server answered by deleting the keys silently, so the player who
   * asked sat looking at "Trade request sent - waiting..." until they gave up
   * and reloaded.  The TTL sweep below had the same hole: an invite could
   * expire and neither end was told, so the drawer outlived the invite that
   * justified it.
   *
   * NO NEW WIRE TYPE, and that is the point.  trade2_state {state:'cancelled',
   * reason} is already privileged (index.js) and the client has mapped
   * 'declined' and 'expired' to their popups since v2.3.1132 -- it simply
   * never received one for an invite.  So this is deploy-order safe in both
   * directions with no caps flag: a new worker clears an old client's drawer,
   * and a new client against an old worker sees exactly today's behaviour.
   *
   * SENT PAST THE RELAY, VIA _t2Send.  These go straight down the socket
   * rather than through eventBuffer, so they cannot be confused with the
   * relayed broadcasts the wire-audit deny-list governs.
   *
   * TWO GUARDS EARNED THE HARD WAY.  A peer holding an OPEN session is
   * skipped: a stale invite key must never blank a trade window that actually
   * went live.  And `told` dedupes, because both directions of a handshake can
   * be present at once (A>B and B>A) and one tap must not fire two popups at
   * the same player. */
  _t2ClearInvites(playerId, reason) {
    if (!this._t2Invites) return;
    const told = new Set();
    for (const k of [...this._t2Invites.keys()]) {
      let peer = null;
      if (k.startsWith(playerId + '>')) peer = k.slice(playerId.length + 1);
      else if (k.endsWith('>' + playerId)) peer = k.slice(0, k.length - playerId.length - 1);
      if (peer === null) continue;
      this._t2Invites.delete(k);
      if (!peer || peer === playerId || told.has(peer)) continue;
      if (this._t2SessionFor(peer)) continue;
      told.add(peer);
      this._t2Send(peer, 'trade2_state', { state: 'cancelled', reason });
    }
  },

  _handleTrade2Cancel(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (s) this._t2Cancel(s, 'declined');
    /* v2.3.4382: a leave from a window showing a trade the worker no longer
       holds (it names the trade's id: tradeSlot.js t2Leave) is answered with
       the cancel the phone already reads, so it closes at once instead of
       after its own 3 s (V8b P2-1).  An invite's Decline names no id and is
       answered as before.  Off with `rejoinresend: false`. */
    else if (payload && typeof payload.id === 'string' && payload.id && !(this._rejoinResendOff && this._rejoinResendOff())) {
      this._t2Send(session.id, 'trade2_state', { state: 'cancelled', reason: 'gone', id: payload.id.slice(0, 64) });
    }
    // Also clear any outbound invite so a decline really declines -- and now
    // tells the other end, which is what makes it a decline rather than a
    // disappearance.
    this._t2ClearInvites(session.id, 'declined');
  },

  // Disconnect hook (webSocketClose) + tick sweep.
  _trade2OnDisconnect(playerId) {
    const s = this._t2SessionFor(playerId);
    if (s) this._t2Cancel(s, 'disconnected');
    /* v2.3.2289: closing the tab is the other silent decline. */
    this._t2ClearInvites(playerId, 'disconnected');
  },

  _tickTrades2(now) {
    if (this._t2Invites) {
      for (const [k, ts] of [...this._t2Invites]) {
        if (now - ts <= TRADE2.INVITE_TTL) continue;
        this._t2Invites.delete(k);
        /* v2.3.2289: tell BOTH ends -- the inviter's waiting drawer and the
           invitee's incoming card are both stale the moment this key dies.
           Correctness never rested on this tick (_handleTrade2Open already
           re-checks invite freshness), so a player who is gone by now simply
           misses a notice that no longer matters. */
        const gt = k.indexOf('>');
        if (gt <= 0) continue;
        const from = k.slice(0, gt), to = k.slice(gt + 1);
        for (const pid of [from, to]) {
          if (!pid || this._t2SessionFor(pid)) continue;
          this._t2Send(pid, 'trade2_state', { state: 'cancelled', reason: 'expired' });
        }
      }
    }
    if (this._trades2) {
      for (const s of [...this._trades2.values()]) {
        if (now - s.ts > TRADE2.SESSION_TTL) this._t2Cancel(s, 'expired');
      }
    }
  },

  /* ═══ v2.3.3122: THE PET LANE (pet trading, docs/PET-TRAPPING-PLAN.md) ═══
   *
   * trade2_pets {ids}: the pets YOU offer, wholesale (like trade2_set), at
   * most PETBOOK.TRADE_MAX.  Each must be yours to trade now
   * (petbook.js _petSellable: not out with you, not an old pet, a day past
   * its catch); one that is not refuses the whole set and says why.
   *
   * VALIDATE-AT-COMMIT, NOT ESCROW (handoff rule 7).  A staged pet stays in
   * its owner's record: it is named by an id that never changes, so there is
   * nothing to pin down the way a stash weapon's index is pinned by
   * trade2wpn:, and a deploy mid-trade loses nothing.  At the commit every
   * staged pet is checked again (released, set out with you, listed in the
   * meantime: the trade is cancelled), each side must have room for what it
   * receives less what it gives, and then the pets MOVE -- all out of their
   * records, then all into the others' -- in the same synchronous run as
   * the items' and the gold's debits, before the first await: one atomic
   * batch of writes (the plan: "A trade moves the pet between two records in
   * one synchronous run, with no await between the two writes").  A change
   * resets both readies and confirms, as every other edit does. */
  _handleTrade2Pets(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (!s) return;
    const raw = payload && Array.isArray(payload.ids) ? payload.ids : null;
    if (!raw) return;
    const ids = [];
    for (const id of raw.slice(0, 16)) if (typeof id === 'string' && id.length <= 64 && ids.indexOf(id) < 0) ids.push(id);
    const refuse = (reason) => this._t2Send(session.id, 'trade2_state', Object.assign(this._t2Wire(s), { reason }));
    if (ids.length > PETBOOK.TRADE_MAX) return refuse('pets-max');
    const now = Date.now();
    for (const id of ids) {
      const ok = this._petSellable(session.id, id, now);
      if (!ok.ok) return refuse('pet:' + ok.why);
    }
    if (!s.pets) s.pets = { [s.a]: [], [s.b]: [] }; // proto-ok: player-keyed (both validated live at open)
    s.pets[session.id] = ids;
    s.confirmed[s.a] = false;
    s.confirmed[s.b] = false;
    if (s.ready) { s.ready[s.a] = false; s.ready[s.b] = false; }
    s.changedAt = now;
    s.changedBy = session.id;
    s.ts = now;
    this._t2Broadcast(s);
  },

  /* v2.3.3186: a pet staged in `pid`'s open window was renamed (petbook.js
     _handlePetName).  The window shows each pet by its name, and every other
     change to an offer resets both readies and accepts -- a rename did not,
     so the other side could accept a trade showing one name and get the pet
     under another.  Now it is an edit like any: both back to the offer, and
     the accept cooldown starts again. */
  _t2PetRenamed(pid, petId) {
    const s = this._t2SessionFor(pid);
    if (!s || s.state !== 'open' || !s.pets || !Array.isArray(s.pets[pid]) || s.pets[pid].indexOf(petId) < 0) return;
    const now = Date.now();
    s.confirmed[s.a] = false;
    s.confirmed[s.b] = false;
    if (s.ready) { s.ready[s.a] = false; s.ready[s.b] = false; }
    s.changedAt = now;
    s.changedBy = pid;
    s.ts = now;
    this._t2Broadcast(s);
  },

  /* ═══ v2.3.1213: weapon lane (handoff item E) ═══
   *
   * v1 traded items + gold via validate-at-commit -- nothing escrowed, a
   * deploy voids the window harmlessly.  Weapons are opaque blobs at
   * REST in the stage, so they use escrow-at-stage (rule 7): staging
   * removes the weapon from the owner's server-held weaponStash into a
   * storage-backed record (trade2wpn:<pid>:<seq>, rule 11 -- must
   * survive a deploy/disconnect), commit delivers it to the other side,
   * and cancel/disconnect/idle-expiry/deploy all refund it.  Custody +
   * cap-safe delivery + refund mirror the marketplace listing lane
   * (market.js): _creditPlayer(kind:'weapon') pushes to the stash or
   * parks it in the inbox when full (rule 3 -- never destroy).  Every
   * leg is opId-idempotent and the deploy sweep checks the deliver stamp
   * before refunding (rule 6) so a committed weapon can't also refund. */

  // Escrow a stash weapon into MY side of the live session.
  async _handleTrade2StageWeapon(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (!s) return;
    /* ═══ v2.3.3293: PACED (flood.js PACE.T2WPN) ═══
       Staging and unstaging are durable writes -- the escrow record, the
       stash, the refund's stamp -- and must stay so (value at rest, rule 7).
       Unpaced, a window held open by a second account (a free guest) let one
       socket write ~2.5 rows a message: 100 messages, 250 rows, at up to the
       flood budget's 120 a second (the architecture review, 2026-10-17).  So
       the MESSAGES are paced, shared by both: past the burst, refused. */
    if (this._paceTake && !this._paceTake('t2wpn', session.id, PACE.T2WPN)) return;
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead) return;
    const stash = Array.isArray(ps.weaponStash) ? ps.weaponStash : [];   /* v2.3.5281: read here; only the stashes' door writes it */
    const idx = this._gidPlace(ps, payload && payload.stashIdx, payload && payload.gid);   /* v2.3.5196: by its id when sent (gidnames.js) */
    if (!Number.isInteger(idx) || idx < 0 || idx >= stash.length) return;
    // Stale-index guard: the client's stash view can lag a just-staged
    // weapon's removal, so an optional name check turns a stale tap into
    // a no-op instead of escrowing the wrong weapon (still take-by-index
    // from the SERVER's stash, rule 16 -- the name is only a tiebreak).
    if (typeof (payload && payload.expectName) === 'string'
      && stash[idx] && stash[idx].name !== payload.expectName) return;
    if (!s.weapons) s.weapons = { [s.a]: [], [s.b]: [] };
    const mine = s.weapons[session.id] || (s.weapons[session.id] = []);
    /* v2.3.4885: the staged-weapon cap -- the window offers no more, so its
       count was stale: the true window goes back (a bare return: the refusal
       door; _handleTrade2Pets' shape) */
    if (mine.length >= TRADE2.WEAPON_MAX) return this._t2Send(session.id, 'trade2_state', Object.assign(this._t2Wire(s), { reason: 'weapons-max' })); // staged-weapon cap
    // Take the weapon by INDEX from the SERVER's own stash (rule 16 --
    // never trust a client-supplied blob), sanitized (quality/hardness/
    // temper preserved, clamped -- the credit path re-sanitizes the same
    // way on delivery/refund).
    const weapon = this._sanitizeWeapon(stash[idx]);
    if (!weapon) return;
    if (weapon.shardLand === 'lesson') return this._t2Send(session.id, 'trade2_state', Object.assign(this._t2Wire(s), { reason: 'bound-shard' }));
    stashTake(ps, 'weaponStash', idx, 'trade_put');
    const seq = (this._t2WpnSeq = (this._t2WpnSeq || 0) + 1);
    /* v2.3.3294: the escrow record and the stash it left in ONE write.  The
       record was written and awaited first, the stash saved after: a
       restart between them left the weapon in the saved stash AND in
       escrow, and the restart sweep (_trade2WpnSweep) refunds escrow it
       finds -- two of it (the architecture review, 2026-10-17). */
    const escrowed = this.state.storage.put('trade2wpn:' + session.id + ':' + seq, {
      pid: session.id, sid: s.id, seq, weapon, ts: Date.now(),
    });
    mine.push({ seq, weapon });
    this._saveRpg(session.id, ps);
    this._queuePlayerStateFlush(session.id);
    await escrowed;
    // Anti-switch: staging is a change -> reset BOTH confirms.
    // v2.3.1754: and both readies, plus the change stamp (see _handleTrade2Set).
    s.confirmed[s.a] = false;
    s.confirmed[s.b] = false;
    if (s.ready) { s.ready[s.a] = false; s.ready[s.b] = false; }
    s.changedAt = Date.now();
    s.changedBy = session.id;
    s.ts = Date.now();
    this._t2Broadcast(s);
  },

  // Pull one of MY escrowed weapons back out (before commit).
  async _handleTrade2UnstageWeapon(session, payload) {
    const s = this._t2SessionFor(session.id);
    if (!s || !s.weapons) return;
    const seq = payload && payload.seq;
    const mine = s.weapons[session.id] || [];
    const at = mine.findIndex((w) => w.seq === seq);
    if (at < 0) return;
    /* v2.3.3293: the same pace as staging (above); refused here, the weapon
       simply stays staged -- a cancel still refunds every one */
    if (this._paceTake && !this._paceTake('t2wpn', session.id, PACE.T2WPN)) return;
    const [entry] = mine.splice(at, 1);
    await this._creditPlayer(session.id, {
      opId: 'trade2:' + s.id + ':wpnrefund:' + session.id + ':' + entry.seq,
      source: 'trade', kind: 'weapon', payload: { weapon: entry.weapon }, note: 'unstaged from trade',
    });
    await this.state.storage.delete('trade2wpn:' + session.id + ':' + entry.seq);
    s.confirmed[s.a] = false;
    s.confirmed[s.b] = false;
    /* v2.3.1754: unstaging is a change like any other (see _handleTrade2Set). */
    if (s.ready) { s.ready[s.a] = false; s.ready[s.b] = false; }
    s.changedAt = Date.now();
    s.changedBy = session.id;
    s.ts = Date.now();
    this._t2Broadcast(s);
  },

  // Refund all escrowed weapons in a (cancelled) session to their owners.
  async _t2RefundWeapons(s) {
    if (!s || !s.weapons) return;
    for (const pid of [s.a, s.b]) {
      const list = s.weapons[pid] || [];
      for (const entry of list) {
        // rule 6: a crash between commit-deliver and record-delete could
        // leave this entry -- never refund a weapon already delivered.
        if (await this._opSeen('trade2:' + s.id + ':wpndeliver:' + pid + ':' + entry.seq)) {
          await this.state.storage.delete('trade2wpn:' + pid + ':' + entry.seq);
          continue;
        }
        /* v2.3.5809 (card RV, MS-6): the refund and the record's delete, one write (`leftoverheal`) */
        if (this._leftoverHealOn()) {
          await this._creditWith(pid, {
            opId: 'trade2:' + s.id + ':wpnrefund:' + pid + ':' + entry.seq,
            source: 'trade', kind: 'weapon', payload: { weapon: entry.weapon }, note: 'trade cancelled',
          }, () => [this.state.storage.delete('trade2wpn:' + pid + ':' + entry.seq)]);
          continue;
        }
        await this._creditPlayer(pid, {
          opId: 'trade2:' + s.id + ':wpnrefund:' + pid + ':' + entry.seq,
          source: 'trade', kind: 'weapon', payload: { weapon: entry.weapon }, note: 'trade cancelled',
        });
        await this.state.storage.delete('trade2wpn:' + pid + ':' + entry.seq);
      }
      s.weapons[pid] = [];
    }
  },

  // Deploy orphan sweep (join-path, rate-limited -- the _duelEscrowSweep
  // pattern).  A deploy wipes the in-memory session while escrowed
  // weapons persist in storage; refund any record with no live session,
  // skipping ones already delivered (rule 6).
  /* v2.3.5960 (card V5; TRAPS §76): a page a call, its cursor in memory,
     the next page an event of its own (_duelEscrowSweep's walk) */
  async _trade2WpnSweep() {
    const now = Date.now();
    const j = this._t2WpnSweepWalk || (this._t2WpnSweepWalk = { after: null, busy: false, timer: null });
    if (j.busy) return;
    if (!j.after) {
      if (this._lastT2WpnSweep && now - this._lastT2WpnSweep < 300000) return;
      this._lastT2WpnSweep = now;
    }
    j.busy = true;
    try {
      const recs = await this._listPage('trade2wpn:', j, LISTCAP.SWEEP);
      for (const [k, rec] of recs) {
        if (!rec || !rec.pid) { await this.state.storage.delete(k); continue; }
        const live = this._t2SessionFor(rec.pid);
        if (live && live.id === rec.sid) continue; // still escrowed in a live window
        const deliverOp = 'trade2:' + rec.sid + ':wpndeliver:' + rec.pid + ':' + rec.seq;
        if (await this._opSeen(deliverOp)) {
          await this.state.storage.delete(k); // delivered, crash before delete
          continue;
        }
        /* v2.3.4795: OWED -- the trade committed in the write that marked it
           (`to`, _handleTrade2Confirm), and the restart came before its mail.
           It is the other side's now: delivered to them (the same opId, so
           never twice), never refunded to the owner who was paid for it.  A
           'dup' with no stamp on file is a delivery still running: leave the
           record to it. */
        if (typeof rec.to === 'string' && rec.to) {
          /* v2.3.5809 (card RV, MS-6): the delivery and the record's delete,
             one write (`leftoverheal`); a delivery still running answers
             'dup' with nothing written, and the record is left to it */
          if (this._leftoverHealOn()) {
            await this._creditWith(rec.to, {
              opId: 'trade2:' + rec.sid + ':wpndeliver:' + rec.pid + ':' + rec.seq, source: 'trade', kind: 'weapon', payload: { weapon: rec.weapon },
              note: typeof rec.note === 'string' ? rec.note.slice(0, 80) : 'trade',
            }, () => [this.state.storage.delete(k)]);
            continue;
          }
          const got = await this._creditPlayer(rec.to, {
            opId: 'trade2:' + rec.sid + ':wpndeliver:' + rec.pid + ':' + rec.seq, source: 'trade', kind: 'weapon', payload: { weapon: rec.weapon },
            note: typeof rec.note === 'string' ? rec.note.slice(0, 80) : 'trade',
          });
          if (got === 'dup' && !(await this._opSeen(deliverOp))) continue;
          await this.state.storage.delete(k);
          continue;
        }
        if (this._leftoverHealOn()) {   /* v2.3.5809: one write */
          await this._creditWith(rec.pid, {
            opId: 'trade2:' + rec.sid + ':wpnrefund:' + rec.pid + ':' + rec.seq,
            source: 'trade', kind: 'weapon', payload: { weapon: rec.weapon }, note: 'trade voided (server restart)',
          }, () => [this.state.storage.delete(k)]);
          continue;
        }
        await this._creditPlayer(rec.pid, {
          opId: 'trade2:' + rec.sid + ':wpnrefund:' + rec.pid + ':' + rec.seq,
          source: 'trade', kind: 'weapon', payload: { weapon: rec.weapon }, note: 'trade voided (server restart)',
        });
        await this.state.storage.delete(k);
      }
    } catch (e) { j.after = null; /* best-effort: the next walk starts again */ }
    finally { j.busy = false; }
    this._listNext(j, () => this._trade2WpnSweep());
  },
};
