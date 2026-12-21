/* ═══ v2.3.3127: THE FARM'S STATE, OUTSIDE REACT ═══
 *
 * What the worker last said about this player's farm (server/src/farm.js),
 * for the Feed & Seed window to draw.  Outside the component tree for the
 * aceFlipBus reason: the thing that WRITES it is a WebSocket handler
 * (wsClient.js's direct 'farm_state' case), and the window may not even be
 * open.
 *
 * NOTHING HERE DECIDES ANYTHING.  `view` is only ever the worker's farm_state;
 * the window sends a request and draws the answer.  A bed is ripe when the
 * worker's clock says so, and the worker's clock is reconstructed here as
 * Date.now() + `offset`, the gap measured when its last message arrived --
 * so a phone whose own clock is minutes off still counts down to the moment
 * the worker will actually pay (a phone's clock is never the date). */

import { act, makeReqId } from '../../game/actions.js';   /* v2.3.5191: the action door (card K PR 7), its only import: it has none of its own, so node still reads this file */
import { plotFromRow } from '../../game/townPlots.js';   /* v2.3.7004: the town's plots' form (card FRM PR 4); no imports of its own either */
import { WHEEL_DIG } from '../../data/wheelDig.js';      /* v2.3.7004: the dig grid by the Wheel's length (data only) */

const listeners = new Set();
const emit = () => { for (const fn of listeners) fn(); };

/* How long a request may go unanswered before the window says so.  The
   worker drops a message it will not settle (a rate-limited script, a
   farmless old worker), so silence is an answer too. */
export const FARM_ANSWER_MS = 4000;
/* v2.3.3127: a BUY waits longer, and its silence is worded "check your bag".
   Every bed action is guarded by the bed (a resent one does nothing), but a
   buy is not: after 4 s of a busy room or a stalled phone the buttons woke up
   saying nothing, and a second tap bought again what the worker had already
   sold (review finding).  12 s is past the dead-pipe watch's 7 s after a
   settled send (wsClient SETTLED_SENDS lists the farm's), which rejoins a
   silent socket and brings the bag's truth back first. */
export const FARM_BUY_ANSWER_MS = 12000;
/* v2.3.7004: the least gap between two looks at the town's plots: a
   refusal ('rate') or an answer lost is asked again after it, never a look
   a frame (the worker's farm minute counts every look) */
export const TOWN_LOOK_GAP_MS = 8000;

const workshop = op => op === 'furnish' || op === 'arrange';
function validHouse(h) {
  return Array.isArray(h?.slots) && h.slots.length > 0 &&
    Array.isArray(h.designs) && h.designs.length > 0 &&
    h.designs.every(d => typeof d?.id === 'string' && Number.isInteger(d.cost) && d.cost > 0) &&
    Array.isArray(h.timber) && h.timber.length > 0 && h.timber.every(k => typeof k === 'string');
}

export const farmBus = {
  /* {beds, plots:[{s, crop?, plantedAt?, readyAt?, water?, feed?}]} or null
     before the first answer. */
  view: null,
  // v2.3.7471: only farm_open and a workshop answer contain a room.
  house: null,
  /* worker clock minus this phone's clock, ms. */
  offset: 0,
  /* v2.3.3134: today's order board (server farmorders.js) --
     {day, resetsAt, list: [{id, key, n, gold, xp, done, gone?}]} -- or null
     before the worker has sent one (or with the board switched off). */
  orders: null,
  /* v2.3.3134 (review): whether the worker has SAID what the board is -- a
     board, or none (switched off, or a newer worker's record).  With `orders`
     null the window tells "not asked yet" from "closed" by this; it used to
     show "…" for both, forever. */
  ordersSeen: false,
  /* {op, at, roomVisit?} while a request is out. */
  pending: null,
  /* The last answer: {did, err, op, at} (op: what it answered). */
  last: null,
  /* Bumped on every change; the window's useSyncExternalStore snapshot. */
  rev: 0,
  /* ═══ v2.3.7004: THE TOWN'S PLOTS, THE PAGE'S COPY (card FRM PR 4) ═══
     Everyone's plots in BroTown (docs/specs/farm-anywhere.md §4): the whole
     town from `farm_look`'s answer (`farm_spots` with `all`), kept current
     by the worker's changes (`farm_spots` without) while the page is within
     sight of the town, and your own from every farm_state's `spots`.  `long`
     the Wheel they are of (5 the live one); `cells` c -> { c, s, crop,
     plantedAt, readyAt, water, feed, mine } (game/townPlots.js plotFromRow);
     `rev` bumped on every change (the renderer redraws on it, never each
     frame); `stale` true while the copy may have missed a change (a new
     socket, out of sight): the renderer asks again (look) once in sight.
     A reconnect keeps the copy until the look's answer replaces it whole
     (no REJOIN_SLOTS row: nothing here is cleared at state_sync). */
  town: { long: 0, cells: new Map(), rev: 0, stale: true, askedAt: 0, looks: 0, err: null },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  getSnapshot() { return farmBus.rev; },
  serverNow() { return Date.now() + this.offset; },

  /* A farm_state from the worker. */
  apply(payload) {
    if (!payload || typeof payload !== 'object') return false;
    /* v2.3.7012: a late answer must not unlock Build, replace a newer
       room or dismiss its pending request. Older workers omit roomVisit. */
    const waiting = this.pending?.op;
    const did = payload.did?.op;
    if (payload.roomVisit != null && payload.roomVisit !== this.pending?.roomVisit) return false;
    if (workshop(did) && waiting !== did) return false;
    if (payload.house && !did && waiting !== 'open') return false;
    if (waiting === 'open' && did) return false;
    if (Array.isArray(payload.plots) && typeof payload.beds === 'number') {
      this.view = { beds: payload.beds, plots: payload.plots };
      if (Number.isFinite(payload.now)) this.offset = payload.now - Date.now();
    }
    /* v2.3.7004: a town act's answer carries your own plots, all of them */
    if (Array.isArray(payload.spots)) this._townMine(payload);
    const h = payload.house;
    if (!payload.login && validHouse(h)) this.house = h;
    else if (h || payload.err === 'off' || payload.err === 'newer' || waiting === 'open') this.house = null;
    /* v2.3.3134: the board rides farm_open's answer (null with it switched
       off) and every delivery's; a bed action's answer has no `orders` key
       and leaves it be. */
    if (Object.prototype.hasOwnProperty.call(payload, 'orders')) {
      const b = payload.orders;
      this.orders = b && typeof b === 'object' && Array.isArray(b.list) ? b : null;
      this.ordersSeen = true;
    }
    if (!payload.login) {
      const op = (payload.did && payload.did.op) || (this.pending && this.pending.op) || null;
      this.pending = null;
      this.last = { did: payload.did || null, err: payload.err || null, op, at: Date.now() };
    }
    this.rev += 1;
    emit();
    return true;
  },

  /* The three requests, each a literal send so precheck's shim-allowlist
     check can see every type the window sends.  False when there is nothing
     to send on or a request is already out (a double-tap is the normal way a
     phone presses once). */
  open(S) {
    if (this.pending) return false;
    this.house = null;
    const roomVisit = makeReqId();
    if (this._out(S, 'open', () => act('farm_open', { roomVisit }), roomVisit)) return true;
    this.last = { did: null, err: 'offline', op: 'open', at: Date.now() };
    this.rev += 1;
    emit();
    return false;
  },
  act(S, op, beds, crop) {
    const payload = crop ? { op, beds, crop } : { op, beds };
    return this._out(S, op, () => act('farm_act', payload));   /* v2.3.5191: through the action door (actions.js) */
  },
  /* v2.3.7005: a step on town plots (card FRM PR 5): the farm's own message
     with `spots` (cells of the dig grid) in place of `beds`
     (docs/specs/farm-anywhere.md §4); the answer is the farm's farm_state */
  actTown(S, op, spots, crop) {
    const payload = crop ? { op, spots, crop } : { op, spots };
    return this._out(S, op, () => act('farm_act', payload));   /* through the action door (actions.js) */
  },
  furnish(S, piece, slot, wood) {
    if (!this.house || !S?._serverCaps?.farm || !(S._serverCaps.furnish >= 1)) return false;
    const payload = wood ? { op: 'furnish', piece, slot, wood } : { op: 'arrange', piece, slot };
    return this._out(S, payload.op, () => act('farm_act', payload));
  },
  buy(S, item, count) {
    return this._out(S, 'buy', () => act('farm_buy', { item, count }));   /* v2.3.5191: through the action door (actions.js) */
  },
  /* v2.3.3134: deliver one of today's orders.  The day and id ride along as
     a check: a board that turned over at midnight under an open window is
     refused, not delivered from a different order (farmorders.js).  Safe to
     repeat: a delivered order is refused the second time. */
  order(S, slot) {
    const b = this.orders;
    const o = b && b.list && b.list[slot];
    if (!o || !o.id || o.done) return false;
    return this._out(S, 'order', () => act('farm_order', { slot, day: b.day, id: o.id }));   /* v2.3.5191: through the action door (actions.js) */
  },

  _out(S, op, fire, roomVisit) {
    if (!S || !S.channel || this.pending) return false;
    try { if (fire() === false) return false; } catch (e) { return false; }
    const request = { op, at: Date.now(), roomVisit };
    this.pending = request;
    this.rev += 1;
    emit();
    /* v2.3.3134 (review): a delivery waits as long as a buy, and its silence
       asks the worker for the board instead of waking Deliver: after 4 s a
       second tap went out, the late first answer said "Order delivered" and
       the second's then said "Already delivered" in red.  The board's answer
       says what is done (the worker's done flag never pays twice). */
    const slow = op === 'buy' || op === 'order';
    setTimeout(() => {
      if (this.pending === request) {
        this.pending = null;
        if (op === 'open' || workshop(op)) this.house = null;
        this.last = { did: null, err: op === 'buy' ? 'timeout-buy' : op === 'order' ? 'timeout-order' : 'timeout', op, at: Date.now() };
        this.rev += 1;
        emit();
        if (op === 'order') this.open(S);
      }
    }, slow ? FARM_BUY_ANSWER_MS : FARM_ANSWER_MS);
    return true;
  },

  /* Ripe beds, by the worker's clock. */
  ripeCount() {
    const v = this.view;
    if (!v) return 0;
    const now = this.serverNow();
    let n = 0;
    for (const p of v.plots) if (p && p.s === 'planted' && now >= p.readyAt) n += 1;
    return n;
  },

  /* ── v2.3.7004: the town's plots (card FRM PR 4) ── */

  /* wsClient's one case for both (four-lines): a farm_state to apply(), true
     (its moment follows: farmFeedback); a farm_spots to the town's copy,
     false (no moment of its own) */
  take(type, payload) {
    if (type === 'farm_spots') { this.applySpots(payload); return false; }
    return this.apply(payload);
  },

  /* the grid of the Wheel the copy is of, or null */
  townDig() { return WHEEL_DIG[this.town.long] || null; },

  /* A farm_spots from the worker (wsClient's direct switch): the whole town
     (`all`), a change, or a refusal (`err`: 'rate' past the farm's minute,
     'off' with the switch off).  A row out of form is dropped, never drawn. */
  applySpots(payload) {
    if (!payload || typeof payload !== 'object') return;
    const T = this.town;
    if (payload.err) {
      /* asked too soon, or switched off: the copy stays as it is, and a
         look is due again (the renderer waits its gap before asking) */
      T.err = String(payload.err).slice(0, 16);
      T.stale = true;
      return;
    }
    const long = payload.long;
    const dig = WHEEL_DIG[long];
    if (!dig || !Array.isArray(payload.spots)) return;
    if (Number.isFinite(payload.now)) this.offset = payload.now - Date.now();
    if (payload.all) {
      T.cells = new Map();
      T.long = long;
      T.stale = false;
      T.err = null;
    } else if (long !== T.long) return;   /* a change to a copy this page does not hold */
    for (const row of payload.spots) {
      const p = plotFromRow(dig, row);
      if (!p) continue;
      if (p.gone) T.cells.delete(p.c);
      /* a change to the others never says `mine` (farmspots.js _farmSpotsTell):
         a plot of yours keeps its flag */
      else { const was = T.cells.get(p.c); if (!payload.all && was && was.mine) p.mine = 1; T.cells.set(p.c, p); }
    }
    T.rev += 1;
  },

  /* farm_state's `spots`: your own plots, all of them.  One of yours not in
     the list is gone (filled in); a plot not yours keeps its row. */
  _townMine(payload) {
    const T = this.town;
    const long = Number.isFinite(payload.long) ? payload.long : T.long;
    const dig = WHEEL_DIG[long];
    if (!dig || (T.long && long !== T.long)) return;
    T.long = long;
    const now = new Set();
    for (const row of payload.spots) {
      const p = plotFromRow(dig, row);
      if (!p || p.gone) continue;
      p.mine = 1;
      now.add(p.c);
      T.cells.set(p.c, p);
    }
    for (const [c, p] of T.cells) if (p.mine && !now.has(c)) T.cells.delete(c);
    T.rev += 1;
  },

  /* Ask for the whole town (farm_look): the renderer, when the page comes
     within sight of the town with its copy stale.  At most once in
     TOWN_LOOK_GAP_MS (the worker's farm minute counts it too). */
  townLook() {
    const T = this.town, at = Date.now();
    /* v2.3.7007 (card FRM, sitting 82's job 5): switched off on the worker
       (`farm_spots {err:'off'}`): no more looks on this socket.  It asked
       again every TOWN_LOOK_GAP_MS while in sight of the town, and the
       worker said 'off' each time; the next socket asks again (townStale
       with `fresh`, the renderer's new caps) */
    if (T.err === 'off') return false;
    if (at - T.askedAt < TOWN_LOOK_GAP_MS) return false;
    T.askedAt = at;
    try { act('farm_look', {}); } catch (e) { return false; }   /* v2.3.7004: through the action door (actions.js) */
    T.looks += 1;
    return true;
  },
  /* the copy may have missed a change (a new socket, out of sight);
     v2.3.7007: a new socket (`fresh`) lets an 'off' go: the worker may have
     been switched on again since */
  townStale(fresh) { this.town.stale = true; if (fresh && this.town.err === 'off') this.town.err = null; },

  /* A new session (a re-login as someone else) starts with no farm. */
  reset() {
    this.view = null; this.house = null; this.offset = 0; this.pending = null; this.last = null; this.orders = null; this.ordersSeen = false;
    this.town = { long: 0, cells: new Map(), rev: this.town.rev + 1, stale: true, askedAt: 0, looks: 0, err: null };   /* v2.3.7004 */
    this.rev += 1;
    emit();
  },
};

if (typeof window !== 'undefined') window.__btFarm = farmBus;   /* QA: mp-farm reads the worker's farm through this */
