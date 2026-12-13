/* ═══ v2.3.1150: LIVE-OPS RAIL (spec: docs/specs/liveops.md; owner
 * guide: docs/OPERATIONS.md) ═══
 *
 * Config-over-deploy for a solo operator.  Until now every capability
 * was baked into the worker at deploy time and the owner had no voice
 * in-game.  This mixin adds three primitives on the admin rail
 * (auth/routing live in admin.js — these routes hook into _adminFetch):
 *
 *   FLAGS   `liveflags` storage map, set via /api/admin/flags.
 *           - `disable_<x>` kill switches checked server-side (jackpot,
 *             weapon drops, dungeons, threats) — turn a broken system
 *             OFF live, no deploy, no player disconnect.
 *           - value flags (`xp_mult` [1,4]) — the "2x weekend" primitive.
 *           - the whole map is ALSO spread over the state_sync caps
 *             literal (flags last, so `jackpot:false` overrides the
 *             baked `true`).  WARNING: overriding a cap to false means
 *             "server hasn't claimed the job" and can re-enable legacy
 *             client-side fallback paths for some systems — the
 *             `disable_*` server switches are the normal lever; cap
 *             overrides are the emergency lever (per-cap safety table
 *             in the spec).
 *   ANNOUNCE  POST /api/admin/announce → immediate `server_announce`
 *           broadcast (a PRIVILEGED type — riding the un-privileged
 *           'chat' relay would make official messages forgeable by any
 *           client).  `sticky:true` also stores `motd`, delivered on
 *           every join until deleted.  Use before worker deploys
 *           ("server restarting in 2 minutes").
 *   METRICS once-daily `metrics:<yyyymmdd>` economy snapshot (ring of
 *           30) written from the tick's housekeeping slot, a page at a
 *           time (v2.3.2438; every table paged since v2.3.3368);
 *           /api/admin/economy surfaces the last 7 with a day-over-day
 *           delta and an `alert` when |Δ totalGold| > 25% — the solo
 *           owner's dupe-exploit tripwire.
 *
 * Caching: `this._liveFlags` is a lazy read-through cache; admin writes
 * are write-through, so it never goes stale within a DO lifetime, and a
 * deploy (memory wipe) simply re-reads.  `_flagOn`/`_flagNum` are
 * SYNCHRONOUS — hot paths never touch storage.  v2.3.4376: GameRoom.fetch
 * warms the cache at its top, before any web route or socket (a cold room's
 * login door used to read every thrown switch as not thrown).
 *
 * STORAGE KEYS (registered in ARCHITECTURE-HANDOFF rule 2):
 *   liveflags            {name: boolean|number}
 *   motd                 {text, ts}
 *   metrics:<yyyymmdd>   {totalGold, playerBlobs, escrowedGold,
 *                         pendingEntries, ts, world?}  (v2.3.5093: `world`,
 *                         the world's one sum: WORLD below)
 *
 * v2.3.5080: the day's book (`daybook:<yyyymmdd>`, daybook.js) has its kill
 * switch here, `_daybookOff`; the book itself is daybook.js's.
 * v2.3.5123: and the field report's, `_reportOff` (report.js); v2.3.5124:
 * the room's own row's, `_roomRowOff` (roomrow.js); v2.3.5127: the Speed
 * test's card's, `_reportSpeedOff` (report.js).
 * v2.3.5221: and card O's lanes', `_reportLanesOff` (report.js): `reportlanes`.
 * v2.3.6500: and card PH's heat, board and ramps, `_reportHeatOff` (report.js): `reportheat`.  */

/* v2.3.2438: the daily metric walks the player table one page per tick
   slot (see _metricsMaybe).  A throw waits RETRY_MS before trying again
   instead of every slot. */
export const METRICS = {
  PAGE: 200,
  /* v2.3.3368: the mailboxes are paged too, fewer to a page: a box is a list
     of up to ~200 entries (gold and items merge past that, weapons do not --
     inbox.js _inboxAppend), where a player record is one */
  BOX_PAGE: 50,
  SLOT_MS: 3000,
  RETRY_MS: 3600000,
};

/* ═══ v2.3.5607: THE OWNER'S READS, A PAGE AT A TIME (card OPS PR 8) ═══
   Red team RT-2, F9: the owner's own Test panel reads listed a whole prefix
   in one request (the bot flags, the drawings, a name's AP, the economy):
   after a viral week ~20,000 rows of 1-2 KB, tens of MB read into the room
   beside the 45-80 MB a full room holds, against its 128 MB.  Each now lists
   at most OWNER_PAGE rows a request, resumed after `after` (the last id, or
   key, the page before gave as `next`); `next` is null on the last page.
   A request with no `after` reads the first page, so an older panel still
   gets an answer. */
export const OWNER_PAGE = 200;
/* v2.3.5607: /economy's tables, read in this order, one page a request:
   [prefix, its part of the answer, its page] */
const ECON_PARTS = Object.freeze([['rpg:', 'players', OWNER_PAGE], ['mkt_order:', 'market', OWNER_PAGE], ['inbox:', 'inbox', METRICS.BOX_PAGE]]);
/** A cursor from a request: a short string, or null (from the first row). */
export function ownerCursor(v) {
  return typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null;
}

/* ═══ v2.3.3368: THE GOLD A MARKET ORDER HOLDS ═══
   An order carries `type` ('buy' or 'sell'), `price` and `item` (market.js
   _mktPlaceOrder): a buy takes its price from the buyer when it is placed
   and holds it until it fills, is cancelled or expires; a sell holds a
   weapon, no gold.  The daily record and /economy read `o.side` and
   `o.qty`, which no order has, so their escrowedGold was 0 every day since
   it was written (found by the architecture review).  Gold held anywhere
   else (a duel's wager, an arena entry, an auction-house offer) is not
   counted here, as before. */
export function orderEscrowGold(o) {
  if (!o || o.type !== 'buy') return 0;
  const p = Number(o.price);
  return Number.isFinite(p) && p > 0 ? p : 0;
}

/* v2.3.3368: the entries waiting in one `inbox:` value */
function boxEntries(box) {
  return Array.isArray(box) ? box.length : 0;
}

import { setGearStashCap, GEAR_STASH_CAP, GEAR_STASH_CAP_LEGACY, WEAPON_STASH_CAP_NEW, WEAPON_STASH_CAP_LEGACY } from './gearstash.js';   /* v2.3.4224 */
import { setBagOneSum, setBagBook, setBagEcon } from './bag.js';   /* v2.3.4900: the bag door's step 2 switch; v2.3.5085: + its book */
import { bookAdd, bookSoFar, bookDay } from './daybook.js';   /* v2.3.5085; v2.3.5093: + a day as it stands */
import { worldCtx, worldAdd } from './worldsum.js';   /* v2.3.5093: the world's one sum, in the day's snapshot */
import { sitFlagSet } from './sitting.js';   /* v2.3.6484: `sitting: false` set, the cards the joins took count no more (card WHO; sitting 60) */
import { STORAGE_MARKS } from './storagemarks.js';   /* v2.3.5093: which records hold gold */

/* ═══ v2.3.5093: THE WORLD'S SUM IN THE DAY'S SNAPSHOT (grand plan step 10.4, card E PR 12) ═══
   The owner's card (EconCard.jsx) shows unexplained gold and the share of new
   gold reaching the richest; both need what the world HOLDS against what its
   characters MADE, read from storage once a day.  The snapshot's walk below
   already reads every character, mailbox and General Store order a page at a
   time; each page now also feeds the world's one sum (worldsum.js), and one
   more stage pages the other records the registry marks as holding gold
   (WORLD_PREFIXES).  The day's record grows by `world` -- no new row, no new
   put (the planning session's limit).  `econ: false` (gold.js _econOff)
   walks none of it. */
export const WORLD = Object.freeze({
  V: 1,
  RICHEST: 10,
  /* the gold-holding records the walk's own stages do not already read */
  PREFIXES: Object.freeze(Object.keys(STORAGE_MARKS).filter((p) => (STORAGE_MARKS[p].value === 'gold' || STORAGE_MARKS[p].value === 'both')
    && p !== 'rpg:' && p !== 'inbox:' && p !== 'mkt_order:').sort()),
});
const econNumOf = (rec) => { const e = rec && rec._econ; const m = e && e.g ? Number(e.g.m) : 0; return Number.isFinite(m) ? m : 0; };
function worldJob() { return { ctx: worldCtx(), minted: 0, richest: [], i: 0, after: null }; }
/* the ten richest by the purse on file: [pid, coins, minted to date] */
function worldRich(w, key, rec) {
  const coins = Math.max(0, Math.floor(Number(rec && rec.coins) || 0));
  const m = econNumOf(rec);
  w.minted += m;
  const r = w.richest;
  if (r.length < WORLD.RICHEST || coins > r[r.length - 1][1]) {
    r.push([key.slice(4), coins, m]);
    r.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (r.length > WORLD.RICHEST) r.length = WORLD.RICHEST;
  }
}

export const LIVEOPS = {
  XP_MULT_MIN: 1,
  XP_MULT_MAX: 4,
  ANNOUNCE_MAX_LEN: 200,
  FLAG_NAME_RE: /^[a-z0-9_]{1,32}$/,
  /* ═══ v2.3.3295: FIVE KILL SWITCHES NOBODY COULD THROW ═══
     Each of these caps says in its own comment (join.js) that writing
     `<name>: false` into the live flags turns it off, and four of them are
     read by the worker too (storegear.js _stGearOff, dailychest.js _chestOff,
     depth.js _depthK, abilities.js _abilWindupOff; broCount only un-advertises
     itself to the phone).  But the one route to the flags, POST /flags below,
     refused every name outside FLAG_NAME_RE -- lower case only -- so in an
     emergency all five answered 400 (TRAPS §117 found it in v2.3.2848 and
     fixed the rule for NEW names; these were already shipped, or came after).
     Renaming a cap is not the way out: the phone reads it by this name, and a
     worker that stopped saying `storeGear` would read to every phone in the
     world as one without the auction house's gear.  Widening FLAG_NAME_RE is
     not either: every camelCase cap would become settable, `weaponDrops`
     among them, whose `false` brings back weapons the phone mints itself
     (docs/specs/liveops.md "Caps override").  So these five, by name, and no
     other: a new kill switch still takes a lower-case name, and
     liveops.test §8 fails for one that does not. */
  CAMEL_SWITCHES: Object.freeze(['storeGear', 'dailyChest', 'whirlWindup', 'broCount']),
  FLAGS_MAX: 64,
  METRICS_KEEP: 30,
  ALERT_PCT: 25,
};

/* v2.3.3295: a name POST /flags will store -- FLAG_NAME_RE's, or one of the
   five camelCase switches above. */
export function flagNameOk(name) {
  return typeof name === 'string' && (LIVEOPS.FLAG_NAME_RE.test(name) || LIVEOPS.CAMEL_SWITCHES.includes(name));
}

/* ═══ v2.3.5960: STORAGE LISTS WITH A LIMIT (card V5 PR 1; TRAPS §76) ═══
   A `storage.list()` with no limit reads a whole prefix in one await, and a
   storage await holds the room's input gate for all of it (handoff rule 9):
   nobody is answered, the join that started it included, until it ends.  The
   prefixes grow with players; the code was written when they were small.  So
   every list on the join's path reads a page:
     - a SWEEP (an orphan's refund, a stale record's delete) walks its prefix
       a page an event: `_listPage` reads the page after the walk's cursor
       (kept in memory, `{ after }`), and `_listNext` runs the next page as an
       event of its own, NEXT_MS on, so the room answers everyone between two
       pages and a join never waits on more than one;
     - a REGISTRY the room holds whole in memory (the clans, the silences)
       is read by `_listAll`, a page an await until the prefix ends: each read
       is bounded, and the set is the one the room keeps anyway.
   `listcap: false` in the live flags reads every prefix whole in one list,
   as before (a sweep is then one page: its walk ends at once). */
export const LISTCAP = Object.freeze({
  PAGE: 128,        /* the keys a page (the runtime's delete takes 128 keys a call) */
  SWEEP: 32,        /* a page of a sweep whose every key awaits its own reads and writes (a refund) */
  NEXT_MS: 10,      /* a walk's next page, an event of its own this long after */
  OWNER: 2048,      /* v2.3.5961: the most an owner's page reads of a prefix (its answer says `more` past it) */
});

export const liveopsMethods = {
  async _liveFlagsEnsure() {
    if (this._liveFlags) return this._liveFlags;
    this._liveFlags = (await this.state.storage.get('liveflags')) || {};
    this._syncBagCaps();
    return this._liveFlags;
  },

  /* v2.3.4224: the bag limits (weapons 140, each gear list 48; gearstash.js)
     follow the live flag `disable_bigbags`, which puts 8 / 32 back.  Called
     whenever the flags load or change; state_sync.caps (join.js) advertises
     the result so the phone's own copy follows. */
  _bagWeaponsNow() { return this.WEAPON_STASH_CAP; },
  _syncBagCaps() {
    const old = !!(this._liveFlags && this._liveFlags.disable_bigbags);
    this.WEAPON_STASH_CAP = old ? WEAPON_STASH_CAP_LEGACY : WEAPON_STASH_CAP_NEW;
    setGearStashCap(old ? GEAR_STASH_CAP_LEGACY : GEAR_STASH_CAP);
    /* v2.3.4900: the bag door's one sum (bag.js), on unless `bagonesum: false` --
       handed down here because bag.js's plain functions cannot see the flags */
    const f = this._liveFlags;
    setBagOneSum(!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'bagonesum') && !f.bagonesum));
    /* v2.3.5085: and the day's book's door, for the `econ` part (bag.js
       setBagBook: what a road mints and burns of each key, as it runs) */
    setBagBook((cls, k, n) => bookAdd(this, 'econ', { i: { [cls]: { [k]: n } } }));
    /* v2.3.5085 (the gatekeeper's sitting 8): and the counting's kill switch,
       `econ: false` (gold.js _econOff) */
    setBagEcon(!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'econ') && !f.econ));
  },

  /* v2.3.5080: the day's book's kill switch (daybook.js), read the lower-case
     way (TRAPS §117): `daybook: false` in the live flags adds, writes and
     prunes nothing; what is stored stays, and the reader says it is off */
  _daybookOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'daybook') && !f.daybook);
  },

  /* v2.3.5960: the lists' limit's kill switch (LISTCAP above), the lower-case
     way: `listcap: false` reads every prefix whole again */
  _listCapOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'listcap') && !f.listcap);
  },

  /** v2.3.5960: one page of `prefix`, after the walk's cursor `cur.after`
   *  (`cur` null: the first page).  `cur.after` is left at the page's last
   *  key while more may follow, null once the prefix has ended.  With
   *  `listcap: false`, the whole prefix in one read. */
  async _listPage(prefix, cur, limit) {
    const opts = { prefix };
    if (!this._listCapOff()) {
      opts.limit = limit || LISTCAP.PAGE;
      if (cur && cur.after) opts.startAfter = cur.after;
    }
    const page = await this.state.storage.list(opts);
    let last = null;
    for (const k of page.keys()) last = k;
    const more = !!(opts.limit && last && page.size >= opts.limit);
    if (cur) cur.after = more ? last : null;
    return page;
  },

  /** v2.3.5960: a whole prefix, a page an await (a registry the room keeps
   *  whole in memory: each read bounded, the set the one it holds anyway).
   *  v2.3.5961: `max` stops it after the page that reaches `max` keys (an
   *  owner's page: LISTCAP.OWNER), `info.more` then true. */
  async _listAll(prefix, max, info) {
    const out = new Map();
    const cur = { after: null };
    do {
      for (const [k, v] of await this._listPage(prefix, cur)) out.set(k, v);
      if (max && out.size >= max && cur.after) { if (info) info.more = true; break; }
    } while (cur.after);
    return out;
  },

  /** v2.3.5960: a sweep's next page, an event of its own (the room answers
   *  between pages), while its walk `j` has more (its cursor, unless the
   *  caller says); one timer a walk. */
  _listNext(j, run, more) {
    if (!j || !(more === undefined ? j.after : more) || j.timer) return;
    j.timer = setTimeout(() => {
      j.timer = null;
      Promise.resolve().then(run).catch(() => { /* the walk's own catch ends it */ });
    }, LISTCAP.NEXT_MS);
  },

  /* v2.3.5123: the field report's kill switch (report.js), the same way:
     `report: false` in the live flags un-advertises caps.report, so no phone
     sends one, and drops any that still comes */
  _reportOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'report') && !f.report);
  },

  /* v2.3.5127 (sitting 4's review: the Speed test's card had no switch of
     its own): `reportspeed: false` takes the card no more -- caps.report
     back to 1, so no phone sends one, and one that still comes is dropped;
     the smoothness reports carry on (report.js _reportCap) */
  _reportSpeedOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'reportspeed') && !f.reportspeed);
  },

  /* v2.3.5184: the wire door's kill switch (wire/door.js), the same way:
     `wiredoor: false` checks nothing at the router or the room's routes and
     counts nothing -- every message and body reaches its handler as before
     (and chatmod.js takes a mute of any id again) */
  _wireDoorOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'wiredoor') && !f.wiredoor);
  },

  /* v2.3.6443 (card DG PR 4): the wire door's forms (wire/door.js
     WIRE_FORM): `wireform: 'count'` counts a field out of form and lets it
     in; `wireform: false` (or any falsy value) reads no form, the door of
     v2.3.5184; absent or anything else, a field out of form is refused */
  _wireFormMode() {
    const f = this._liveFlags;
    if (!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'wireform'))) return 'on';
    if (f.wireform === 'count') return 'count';
    return f.wireform ? 'on' : 'off';
  },

  /* v2.3.5543 (RT-1 N10): the relay's byte bounds (relay.js
     _relayBytesDrop), the same way: `relaybytes: false` lets every relay
     into the queue whatever its size, as before */
  _relayBytesOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'relaybytes') && !f.relaybytes);
  },

  /* v2.3.5124: the room's own row's (roomrow.js), the same way: `roomrow:
     false` adds nothing of the room's into the day's book */
  _roomRowOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'roomrow') && !f.roomrow);
  },

  /* v2.3.5286 (card R PR 7): the owner's paged export (admin.js
     exportPage), ON (the owner, 2026-11-14: "Just go recommended": it costs
     only when the owner runs it, behind the admin key); `roomexport: false`
     turns it off, the same way */
  _roomExportOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'roomexport') && !f.roomexport);
  },

  /* v2.3.5422: a cape taken off kept on its ledger (eventcapes.js
     _capeOffNow); `capeoffkept: false`: the old way, in memory only */
  _capeOffKeptOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'capeoffkept') && !f.capeoffkept);
  },

  /* v2.3.5900 (card K4 PR 1, step 4.2): THE HARVEST'S GRADE, JUDGED
     (harvestgrade.js): holds a perfect to the time an honest gesture takes
     and to 15 in any 20 strikes.  v2.3.5906 (card K4 PR 7): ON by default
     (the owner, 2026-11-18: "Go recommended for anything waiting on me");
     `harvestgrade: false` is its kill switch: every perfect believed as
     before (the perfect rate and botfp's checks only). */
  _harvestGradeOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'harvestgrade') && !f.harvestgrade);
  },

  // Synchronous by design (hot paths).  v2.3.4376: the cache is loaded
  // at the top of GameRoom.fetch, so every request reads it loaded; only a
  // failed storage read leaves it cold (fail-open, as before).  The old
  // "every gated path requires a joined player" was untrue for the web
  // routes (docs/specs/liveops.md "Loaded before any request").
  _flagOn(name) {
    return !!(this._liveFlags && this._liveFlags[name]);
  },

  // Clamped at READ time as the wall (storage could be hand-edited);
  // the admin write path clamps too, belt-and-braces.
  _flagNum(name, dflt, lo, hi) {
    const v = this._liveFlags && this._liveFlags[name];
    if (typeof v !== 'number' || !Number.isFinite(v)) return dflt;
    return Math.max(lo, Math.min(hi, v));
  },

  /* ═══ v2.3.2438: THE SNAPSHOT THAT FROZE THE ROOM EVERY MINUTE ═══
   *
   * _economySnapshot listed EVERY `rpg:` blob -- values included, one per
   * id that ever joined, guests and throwaways too, never pruned -- in one
   * storage.list().  _metricsMaybe ran it once a day... and on every join,
   * and every 60s from the tick, and again every 60s after a throw, because
   * _lastMetricsDay was only set on success.  A room whose player table
   * had grown past what one list() returns comfortably therefore held its
   * input gate for the length of that list, every minute, forever, and
   * every join paid it too.  See inbox.js _opPruneMaybe for the day that
   * found this; this was the second gate-holder on the same join.
   *
   * The daily metric is now an incremental JOB driven from the tick slot:
   * one bounded page of `rpg:` per slot, totals carried in memory, the
   * record written when the last page comes back short.  No event holds
   * the gate for more than one small list().  The join path no longer
   * touches it (join.js) -- a join starts the tick, and the slot follows
   * within a minute, which is all the "lazy on join" clause of rule 12
   * ever needed here.
   *
   * The owner's /economy endpoint reads the same tables a page a request
   * (v2.3.5607, _economyPart: it walked every page in one request). */
  /* v2.3.5093 (sitting 10, M1): today's restarts so far, as the day's book
     holds them (econcard.js econResetBook): the card adds back the restarts
     between two counts, so each count says how many of its day's it saw */
  async _worldGone(now) {
    const day = bookDay(now);
    try {
      const r = (await bookSoFar(this, day)).econ;
      const g = r && r.r && typeof r.r === 'object' ? r.r : {};
      return { day, g: Number(g.g) || 0, n: Number(g.n) || 0, m: Number(g.m) || 0 };   /* v2.3.5094: + their minted to date (F2) */
    } catch (e) { return { day, g: 0, n: 0, m: 0, unread: true }; }
  },

  async _economyPage(after, onRec) {
    const opts = { prefix: 'rpg:', limit: METRICS.PAGE };
    if (after) opts.startAfter = after;
    const blobs = await this.state.storage.list(opts);
    let gold = 0, last = null;
    const players = [];
    for (const [k, b] of blobs) {
      last = k;
      if (onRec) onRec(k, b);   /* v2.3.5093: the world's sum, a record at a time */
      const coins = (b && b.coins) || 0;
      gold += coins;
      players.push({ id: k.slice(4), coins, level: (b && b.level) || 1 });
    }
    return { gold, players, count: blobs.size, last, done: blobs.size < METRICS.PAGE || !last };
  },

  /* ═══ v2.3.3368: EVERY TABLE ONE PAGE AT A TIME ═══
     v2.3.2438 paged the player records, and left the two tails -- the
     mailboxes (`inbox:`) and the market's resting orders (`mkt_order:`) --
     as one list each, every value in memory at once.  A box is drained only
     when its player joins, so the mail of a player who never comes back (a
     market or auction-house sale, a refund after a deploy) stays for ever,
     and that list grew with every one of them: one more input-gate hold a
     day that only got longer, and every box in memory with it (the
     architecture review's rule-9 finding).  One bounded page of any prefix,
     values included, resumed after `after`. */
  async _metricsList(prefix, limit, after) {
    const opts = { prefix, limit };
    if (after) opts.startAfter = after;
    const page = await this.state.storage.list(opts);
    let last = null;
    for (const k of page.keys()) last = k;
    return { page, last, done: page.size < limit || !last };
  },

  /* v2.3.5607: one page (at most OWNER_PAGE, or `limit`) of `prefix`, after the id
     `after`: { page, next }, `next` the last id listed when the page was
     full (there may be more), else null. */
  async _ownerPage(prefix, after, limit) {
    const n = Math.max(1, Math.min(OWNER_PAGE, Math.floor(Number(limit)) || OWNER_PAGE));   /* fewer for heavy rows (the drawings) */
    const pg = await this._metricsList(prefix, n, after ? prefix + after : null);
    return { page: pg.page, next: pg.done ? null : pg.last.slice(prefix.length) };
  },

  /* ═══ v2.3.5607: /economy, ONE PAGE A REQUEST (card OPS PR 8) ═══
     It walked every `rpg:`, `mkt_order:` and `inbox:` page in one request
     (red team RT-2 F9: its memory was bounded, its time held the room).  Now
     one page of one table a request, in that order: `cursor` is the `next`
     the page before gave (the last key read, or the next table's prefix);
     none starts at the first.  Each answer counts ITS page only, in the
     fields /economy always had (`part` says which: players' playerBlobs,
     totalGold, top10; market; inbox); the reader adds the pages up.  The
     daily record (`metrics:`) is still the whole sum, made by the tick's
     job a page a slot. */
  async _economyPart(cursorIn) {
    const cur = ownerCursor(cursorIn) || ECON_PARTS[0][0];
    const i = ECON_PARTS.findIndex(([p]) => cur.startsWith(p));
    if (i < 0) return { ok: false, error: 'cursor', words: 'cursor: the `next` an earlier page of /economy gave.' };
    const [prefix, part, limit] = ECON_PARTS[i];
    const pg = await this._metricsList(prefix, limit, cur === prefix ? null : cur);
    const out = { ok: true, part };
    if (part === 'players') {
      let gold = 0;
      const players = [];
      for (const [k, b] of pg.page) {
        const coins = (b && b.coins) || 0;
        gold += coins;
        players.push({ id: k.slice(4), coins, level: (b && b.level) || 1 });
      }
      out.playerBlobs = pg.page.size;
      out.totalGold = gold;
      out.top10 = players.sort((a, b) => b.coins - a.coins).slice(0, 10);
    } else if (part === 'market') {
      let escrowedGold = 0;
      for (const o of pg.page.values()) escrowedGold += orderEscrowGold(o);
      out.market = { openOrders: pg.page.size, escrowedGold };
    } else {
      let pendingEntries = 0;
      for (const box of pg.page.values()) pendingEntries += boxEntries(box);
      out.inbox = { inboxes: pg.page.size, pendingEntries };
    }
    out.next = !pg.done ? pg.last : (ECON_PARTS[i + 1] ? ECON_PARTS[i + 1][0] : null);
    if (cur === ECON_PARTS[0][0]) {
      /* the first page carries the two small reads, once */
      const h5log = (await this.state.storage.get('harden_h5_log')) || [];
      const jackpot = (await this.state.storage.get('jackpot:draw')) || null;
      out.hardenH5Mints = h5log.length;
      out.jackpot = jackpot ? { period: jackpot.period, pool: jackpot.pool, entrants: Object.keys(jackpot.entries || {}).length } : null;
    }
    out.ts = Date.now();
    return out;
  },

  /* Once-daily economy snapshot, a page at a time.  Key-existence
     idempotent (the cheap wall); this._lastMetricsDay is the fast path.
     Never throws out of a tick.  Returns true while there is more to do.

     v2.3.3368: three tables, one after the other -- the player records (the
     gold), the mailboxes (the mail waiting), the market's orders (the gold
     its buy orders hold) -- and a call reads AT MOST ONE PAGE OF EACH: it
     stops at the first page that comes back full (more of that table next
     slot) and writes the record on the call whose pages all came back short.
     So a call never reads more than one full page, as v2.3.2438 meant, and a
     quiet room with few of each still writes its record in one call. */
  async _metricsMaybe(now) {
    try {
      now = now || Date.now();
      const ymd = this._cadencePeriodDaily(now);
      if (this._lastMetricsDay === ymd) return false;
      let job = this._metricsJob;
      if (!job || job.ymd !== ymd) {
        // A throw backs off for a while rather than retrying every slot.
        if (this._metricsRetryAt && now < this._metricsRetryAt) return false;
        const key = 'metrics:' + ymd;
        if (await this.state.storage.get(key)) { this._lastMetricsDay = ymd; this._metricsJob = null; return false; }
        job = this._metricsJob = { ymd, table: 'rpg', after: null, totalGold: 0, playerBlobs: 0,
          pendingEntries: 0, escrowedGold: 0, pages: 0,
          world: (typeof this._econOff === 'function' && this._econOff()) ? null : worldJob() };   /* v2.3.5093: `econ: false` walks none of it */
      }
      const w = job.world;
      if (job.table === 'rpg') {
        const pg = await this._economyPage(job.after, w ? (k, b) => { worldAdd(w.ctx, k, b); worldRich(w, k, b); } : null);
        job.totalGold += pg.gold; job.playerBlobs += pg.count; job.pages++;
        if (!pg.done) { job.after = pg.last; return true; }
        job.table = 'inbox'; job.after = null;
      }
      if (job.table === 'inbox') {
        const pg = await this._metricsList('inbox:', METRICS.BOX_PAGE, job.after);
        for (const [k, box] of pg.page) { job.pendingEntries += boxEntries(box); if (w) worldAdd(w.ctx, k, box); }
        job.pages++;
        if (!pg.done) { job.after = pg.last; return true; }
        job.table = 'orders'; job.after = null;
      }
      if (job.table === 'orders') {
        const pg = await this._metricsList('mkt_order:', METRICS.PAGE, job.after);
        for (const [k, o] of pg.page) { job.escrowedGold += orderEscrowGold(o); if (w) worldAdd(w.ctx, k, o); }
        job.pages++;
        if (!pg.done) { job.after = pg.last; return true; }
        job.table = 'world'; job.after = null;
      }
      /* v2.3.5093: the other records that hold gold, a page at a time, a
         prefix after another (WORLD.PREFIXES) */
      while (w && w.i < WORLD.PREFIXES.length) {
        const pg = await this._metricsList(WORLD.PREFIXES[w.i], METRICS.PAGE, w.after);
        for (const [k, v] of pg.page) worldAdd(w.ctx, k, v);
        job.pages++;
        if (!pg.done) { w.after = pg.last; return true; }   /* a FULL page: the rest next slot (v2.3.3368's rule) */
        w.i++; w.after = null;
      }
      await this.state.storage.put('metrics:' + ymd, {
        totalGold: job.totalGold,
        playerBlobs: job.playerBlobs,
        escrowedGold: job.escrowedGold,
        pendingEntries: job.pendingEntries,
        ts: now,
        /* v2.3.5093: what the world holds against what its characters made (worldsum.js) */
        ...(w ? { world: { v: WORLD.V, held: w.ctx.gold, net: w.ctx.net.gold, minted: w.minted, richest: w.richest, gone: await this._worldGone(now) } } : {}),
      });
      this._lastMetricsDay = ymd;
      this._metricsJob = null;
      // Prune the ring.  yyyymmdd keys sort lexicographically =
      // chronologically, so dropping the smallest keys is dropping the
      // oldest days.
      /* v2.3.5961 (card V5; TRAPS §76): the newest METRICS_KEEP + a page,
         one read (the accuracy days' way): past a full page, the older go
         on the days after.  `listcap: false`: every day, as before. */
      const mopts = { prefix: 'metrics:' };
      if (!this._listCapOff()) { mopts.reverse = true; mopts.limit = LIVEOPS.METRICS_KEEP + LISTCAP.PAGE; }
      const all = await this.state.storage.list(mopts);
      if (all.size > LIVEOPS.METRICS_KEEP) {
        const keys = [...all.keys()].sort();
        await this.state.storage.delete(keys.slice(0, all.size - LIVEOPS.METRICS_KEEP));
      }
      return false;
    } catch (e) {
      /* metrics must never block a tick -- and must not spin one either. */
      this._metricsJob = null;
      this._metricsRetryAt = (now || Date.now()) + METRICS.RETRY_MS;
      return false;
    }
  },

  async _announce(text, sticky) {
    const t = String(text || '').trim().slice(0, LIVEOPS.ANNOUNCE_MAX_LEN);
    if (!t) return false;
    // Direct broadcast, NOT eventBuffer -- the buffer only drains while
    // the tick loop runs, and an announcement must reach a quiet room.
    this.broadcastAll({ type: 'server_announce', payload: { text: t, ts: Date.now() } });
    if (sticky) await this.state.storage.put('motd', { text: t, ts: Date.now() });
    return true;
  },

  // Admin sub-routes.  Called by _adminFetch AFTER auth, just before
  // its final 404; returns a Response or null (not ours).
  async _liveopsRoutes(request, url, path, json) {
    if (request.method === 'GET' && path === '/flags') {
      return json({ ok: true, flags: await this._liveFlagsEnsure() });
    }
    if (request.method === 'POST' && path === '/flags') {
      const body = await request.json();
      const { name } = body || {};
      let { value } = body || {};
      if (!flagNameOk(name)) {
        return json({ ok: false, error: 'flag name must match ' + LIVEOPS.FLAG_NAME_RE + ' or be one of ' + LIVEOPS.CAMEL_SWITCHES.join(', ') }, 400);
      }
      if (typeof value !== 'boolean' && !(typeof value === 'number' && Number.isFinite(value))) {
        return json({ ok: false, error: 'value must be a boolean or finite number' }, 400);
      }
      if (name === 'xp_mult' && typeof value === 'number') {
        value = Math.max(LIVEOPS.XP_MULT_MIN, Math.min(LIVEOPS.XP_MULT_MAX, value));
      }
      const flags = await this._liveFlagsEnsure();
      if (!(name in flags) && Object.keys(flags).length >= LIVEOPS.FLAGS_MAX) {
        return json({ ok: false, error: 'flag budget exhausted (' + LIVEOPS.FLAGS_MAX + ')' }, 400);
      }
      flags[name] = value; // write-through: cache IS the stored object
      await this.state.storage.put('liveflags', flags);
      await this._adminLog({ op: 'flag_set', name, value });
      /* v2.3.3260: the one formula's switch re-sizes every bar and every live
         monster's hit at once (oneformula.js _oneFormulaFlagChanged) */
      if ((name === 'oneformula' || name === 'onelevel' /* v2.3.3538: the level, so the bar, changes */) && typeof this._oneFormulaFlagChanged === 'function') this._oneFormulaFlagChanged();
      /* v2.3.3732: the message diet's two switches reach every phone at once (movepath.js) */
      if ((name === 'movepath' || name === 'pathall') && typeof this._movePathFlagChanged === 'function') this._movePathFlagChanged();
      if (name === 'monstermoves' && typeof this._monsterMovesFlagChanged === 'function') this._monsterMovesFlagChanged();   /* v2.3.4011: the tiers' stat step on or off every live monster (monstermoves.js) */
      /* v2.3.3755: a memory saver turned off or on for every phone (clientoff.js) */
      if (name.startsWith('off_') && typeof this._clientOffChanged === 'function') this._clientOffChanged();
      if (name === 'disable_bigbags' || name === 'bagonesum' || name === 'econ') this._syncBagCaps();   /* v2.3.4224; v2.3.4900: + the bag door's one sum; v2.3.5085: + the counting's switch */
      if (name === 'freeswing' && typeof this._freeSwingFlagChanged === 'function') this._freeSwingFlagChanged();   /* v2.3.4520: the free-swing trial, every phone told (freeswing.js) */
      if (name === 'sitting') sitFlagSet(this);   /* v2.3.6484: thrown off, no card goes on counting on the same socket (sitting.js) */
      if ((name === 'bowdraw' || name === 'staffgather') && typeof this._drawGatherFlagChanged === 'function') this._drawGatherFlagChanged();   /* v2.3.4799: the bow's draw and the staff's gather, every phone told (drawgather.js) */
      if ((name === 'arrows' || name === 'bowshot') && typeof this._arrowsFlagChanged === 'function') this._arrowsFlagChanged();   /* v2.3.7200 (card ARW part 3): the arrows' switch, every phone told (arrows.js) */
      return json({ ok: true, flags });
    }
    if (request.method === 'DELETE' && path === '/flags') {
      const name = url.searchParams.get('name');
      const flags = await this._liveFlagsEnsure();
      if (name && name in flags) {
        delete flags[name];
        await this.state.storage.put('liveflags', flags);
        await this._adminLog({ op: 'flag_clear', name });
        if ((name === 'oneformula' || name === 'onelevel') && typeof this._oneFormulaFlagChanged === 'function') this._oneFormulaFlagChanged();   /* v2.3.3260; v2.3.3538: + onelevel */
        if ((name === 'movepath' || name === 'pathall') && typeof this._movePathFlagChanged === 'function') this._movePathFlagChanged();   /* v2.3.3732 */
        if (name === 'monstermoves' && typeof this._monsterMovesFlagChanged === 'function') this._monsterMovesFlagChanged();   /* v2.3.4011 */
        if (name.startsWith('off_') && typeof this._clientOffChanged === 'function') this._clientOffChanged();   /* v2.3.3755 */
        if (name === 'disable_bigbags' || name === 'bagonesum' || name === 'econ') this._syncBagCaps();   /* v2.3.4224; v2.3.4900; v2.3.5085: + `econ` */
        if (name === 'freeswing' && typeof this._freeSwingFlagChanged === 'function') this._freeSwingFlagChanged();   /* v2.3.4520 */
        if ((name === 'bowdraw' || name === 'staffgather') && typeof this._drawGatherFlagChanged === 'function') this._drawGatherFlagChanged();   /* v2.3.4799 */
        if ((name === 'arrows' || name === 'bowshot') && typeof this._arrowsFlagChanged === 'function') this._arrowsFlagChanged();   /* v2.3.7200 (card ARW part 3) */
      }
      return json({ ok: true, flags });
    }
    if (request.method === 'POST' && path === '/announce') {
      const body = await request.json();
      const ok = await this._announce(body && body.text, body && body.sticky);
      if (!ok) return json({ ok: false, error: 'text required' }, 400);
      await this._adminLog({ op: 'announce', text: String(body.text).slice(0, 80), sticky: !!(body && body.sticky) });
      return json({ ok: true, sticky: !!(body && body.sticky) });
    }
    if (request.method === 'DELETE' && path === '/announce') {
      await this.state.storage.delete('motd');
      await this._adminLog({ op: 'motd_clear' });
      return json({ ok: true });
    }
    return null;
  },
};
