/* ═══ v2.3.6874: THE COUNTER'S TRADE -- THE SELECTION, THE REVIEW, THE QUEUE (card MN step 14) ═══
 *
 * The card's Decided 6, for selling and banking: "tap to select, a footer
 * with the count and the total, ONE commit button; a batch button ("All
 * common") only fills the selection; a forced review for a Rare or over
 * 1,000 gold; protected items are not selectable.  NO quick-tap sale, NO
 * Undo.  The commit sends the game's EXISTING requests one after another (a
 * queue; a refusal is shown and stops the queue)."  The SPEC's Quick-Tap and
 * Undo toast are overruled there.
 *
 * PROTECTED (the owner, about 21:58 UTC 2026-11-28, "Do recommended"): what
 * the bro WEARS right now, nothing else; the game has no lock button and
 * none is built.  A row carries it as `guard` (from its entry's `worn`).  At
 * Diego it can never be set: worn gear is not in the bag's map at all
 * (bagModel.js: "the bag holds what you are NOT wearing"), and he buys bag
 * keys only; the stations whose lists hold gear (Keep, the player trade)
 * pass it.
 *
 * Diego (the model station, its Counter src/ui/menus3/Menus3Trade.jsx):
 *   - SELL: the bag's keys, those he buys first (his own line in
 *     `shop_state`: a price, not full), the rest after, dimmed.  A count a
 *     row is at most what ONE `shop_sell` moves (the worker's
 *     SHOP.MAX_QTY_PER_OP, 100; the suite reads it there).
 *   - BUY BACK: his shelf as today's drawer shows it -- the lost tools and
 *     the shield first (one each, a replacement), then his staples (one at a
 *     time: an effect), then the public pile (a count, the pile's size).
 *   - THE TOTAL is the worker's: every number is a `shop_quote` answer, as
 *     today's drawer's (the decay makes a stack no unit price times N), kept
 *     here by key, count and side; a selection whose quotes have not all come
 *     says so instead of a number.
 *
 * Shared by the stations still to come (the card's step 14 list and Keep):
 * the selection verbs, the review's reasons and the queue know nothing of
 * Diego but the request a plan names.
 *
 * No imports: node's suite reads this (server/test/menus3-trade.test.mjs). */

export const TRADE_TABS = Object.freeze(['sell', 'buyback']);
/* the most one shop_sell / shop_buy moves (server/src/shop.js SHOP.MAX_QTY_PER_OP) */
export const PER_TRADE = 100;
/* the card's Decided 6: over this, the review is forced */
export const REVIEW_GOLD = 1000;
/* a send's answer not heard in this long stops the queue (the worker always answers shop_result) */
export const TRADE_WAIT_MS = 4000;
/* v2.3.6874 (sitting 77's hold): the review's commit is armed only this long after the review
   opened, so the tap (or a double tap, or Enter held) that raised it never also confirms it */
export const REVIEW_GUARD_MS = 700;

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

/** A bag key of a Rare grade or better: the key names the grade (the
 *  salvage essences `essence_rare_iron`, `essence_elite_`, `essence_godly_`)
 *  or is a rare one by name (`rare_gem`, `rarefish`).  Bag keys carry no
 *  quality of their own (only gear does). */
export function tradeRare(key) {
  if (typeof key !== 'string' || !key) return false;
  const k = key.toLowerCase();
  return /(^|[_-])(rare|elite|godly)([_-]|$)/.test(k) || /^rare/.test(k);
}

/* his line for a key, from shop_state's merged list */
function lineFor(stock, key) {
  if (!Array.isArray(stock)) return null;
  for (const i of stock) if (i && i.key === key) return i;
  return null;
}

/** SELL's rows: `keys` the bag's keys in the bag's order, `inv` the bag,
 *  `stock` his lines (shopBus.stock), `worn` the keys the bro wears (a set
 *  or a list; none at Diego).  Each { key, have, unit (his offer for one),
 *  full, rare, guard, max }; max 0 is not selectable.  Lit rows first. */
export function sellRows(keys, inv, stock, worn) {
  const w = worn instanceof Set ? worn : new Set(Array.isArray(worn) ? worn : []);
  const lit = [], dim = [];
  const seen = new Set();
  for (const key of (Array.isArray(keys) ? keys : [])) {
    if (typeof key !== 'string' || !key || seen.has(key)) continue;
    seen.add(key);
    const have = whole(has(inv, key) ? inv[key] : 0);
    if (have <= 0) continue;
    const line = lineFor(stock, key);
    const full = !!(line && line.full);
    const guard = w.has(key);
    const buys = !!line && !line.staple && !line.tool && !line.shield && !full;
    const max = buys && !guard ? Math.min(have, PER_TRADE) : 0;
    const row = Object.freeze({ key, have, unit: line ? whole(line.buy) : 0, full, rare: tradeRare(key), guard, max, one: false });
    (max > 0 ? lit : dim).push(row);
  }
  return Object.freeze(lit.concat(dim));
}

/** BUY BACK's rows, today's shelf (ShopkeeperPanel's filter): the tools and
 *  the shield (the shield only when `o.shield`: a worker that sells it to
 *  someone who owns none), the staples, then the pile's lines with a count.
 *  Each { key, kind, unit (his price for one), pile (his count, or null),
 *  one, max }. */
export function buyRows(stock, o) {
  const x = o || {};
  const back = [], staples = [], pile = [];
  const seen = new Set();
  for (const i of (Array.isArray(stock) ? stock : [])) {
    if (!i || typeof i.key !== 'string' || seen.has(i.key)) continue;
    const kind = i.shield ? 'shield' : i.tool ? 'tool' : i.staple ? 'staple' : 'pile';
    if (kind === 'shield' && !x.shield) continue;
    const n = whole(i.qty);
    if (kind === 'pile' && n <= 0) continue;
    seen.add(i.key);
    const one = kind !== 'pile';
    const row = Object.freeze({ key: i.key, kind, unit: whole(i.sell), pile: one ? null : n, one, max: one ? 1 : Math.min(n, PER_TRADE), rare: tradeRare(i.key), guard: false, name: typeof i.name === 'string' ? i.name : null });
    (kind === 'shield' || kind === 'tool' ? back : kind === 'staple' ? staples : pile).push(row);
  }
  return Object.freeze(back.concat(staples, pile));
}

/* ── the selection: key -> count, in the order chosen ── */
const EMPTY = Object.freeze({ keys: Object.freeze([]), n: Object.freeze(Object.create(null)), focus: null });
export function selNone() { return EMPTY; }
function make(keys, n, focus) {
  return Object.freeze({ keys: Object.freeze(keys), n: Object.freeze(n), focus: keys.indexOf(focus) >= 0 ? focus : null });
}
function copyN(sel) { const n = Object.create(null); for (const k of sel.keys) n[k] = sel.n[k]; return n; }
/* a row's first count: a sale the whole stack he takes at once, a purchase one */
function firstCount(row, side) { return side === 'sell' ? row.max : 1; }

/** A tap on a row: not chosen -> chosen (its first count) and the one the
 *  picker shows; chosen, not the picker's -> the picker's; the picker's ->
 *  let go.  A row with no room (max 0: he will not take it, it is worn) is
 *  never chosen.  Never sends anything. */
export function selTap(sel, row, side) {
  const s = sel || EMPTY;
  if (!row || typeof row.key !== 'string') return s;
  const k = row.key;
  if (s.keys.indexOf(k) < 0) {
    if (!(row.max > 0) || row.guard) return s;
    const n = copyN(s); n[k] = firstCount(row, side);
    return make(s.keys.concat([k]), n, k);
  }
  if (s.focus !== k) return make(s.keys.slice(), copyN(s), k);
  const n = copyN(s); delete n[k];
  return make(s.keys.filter((x) => x !== k), n, null);
}

/** The picker's count for `key`, held to 1..max. */
export function selCount(sel, key, count, max) {
  const s = sel || EMPTY;
  if (s.keys.indexOf(key) < 0) return s;
  const m = whole(max);
  const v = Math.max(1, Math.min(m || 1, whole(count) || 1));
  const n = copyN(s); n[key] = v;
  return make(s.keys.slice(), n, s.focus);
}

/** The batch button ("All common"): FILLS the selection with every row it
 *  may hold that is not Rare (a Rare is chosen by hand) and not worn.  It
 *  sends nothing: the commit is still the one button. */
export function selFill(sel, rows, side) {
  const s = sel || EMPTY;
  const keys = s.keys.slice();
  const n = copyN(s);
  for (const r of (Array.isArray(rows) ? rows : [])) {
    if (!r || !(r.max > 0) || r.guard || r.rare || keys.indexOf(r.key) >= 0) continue;
    keys.push(r.key); n[r.key] = firstCount(r, side);
  }
  return make(keys, n, s.focus);
}

/** Against the rows as they are now (the bag changed, his pile filled): a key
 *  with no room goes, a count over its room comes down.  The same selection
 *  when nothing moved. */
export function selPrune(sel, rows) {
  const s = sel || EMPTY;
  const by = Object.create(null);
  for (const r of (Array.isArray(rows) ? rows : [])) if (r) by[r.key] = r;
  let moved = false;
  const keys = [], n = Object.create(null);
  for (const k of s.keys) {
    const r = by[k];
    if (!r || !(r.max > 0) || r.guard) { moved = true; continue; }
    const v = Math.min(s.n[k], r.max);
    if (v !== s.n[k]) moved = true;
    keys.push(k); n[k] = v;
  }
  return moved ? make(keys, n, s.focus) : s;
}

/** Let one key go (a quote said he will not deal in it after all). */
export function selDrop(sel, key) {
  const s = sel || EMPTY;
  if (s.keys.indexOf(key) < 0) return s;
  const n = copyN(s); delete n[key];
  return make(s.keys.filter((x) => x !== key), n, s.focus === key ? null : s.focus);
}

/** { kinds, items }: how many rows and how many things are chosen. */
export function selSize(sel) {
  const s = sel || EMPTY;
  let items = 0;
  for (const k of s.keys) items += s.n[k];
  return { kinds: s.keys.length, items };
}

/* ── the worker's prices, by key, count and side ── */
export function quoteId(key, n, side) { return side + '|' + key + '|' + n; }

/** The first chosen (key, count) with no answer in `quotes` (a Map of
 *  quoteId -> { qty, total, why }), or null: every one priced. */
export function quoteNeed(sel, quotes, side) {
  const s = sel || EMPTY;
  for (const k of s.keys) {
    const id = quoteId(k, s.n[k], side);
    if (!(quotes instanceof Map) || !quotes.has(id)) return { key: k, qty: s.n[k], id };
  }
  return null;
}

/** The selection's total from the worker's quotes: { total, priced (every
 *  one answered), refused: [{ key, why }] (a quote of nothing: he will not
 *  deal in it, a tool's or the shield's reason in `why`), short: [keys] (he
 *  takes fewer than chosen: his pile is nearly full) }. */
export function selTotal(sel, quotes, side) {
  const s = sel || EMPTY;
  let total = 0, priced = true;
  const refused = [], short = [];
  for (const k of s.keys) {
    const q = quotes instanceof Map ? quotes.get(quoteId(k, s.n[k], side)) : null;
    if (!q) { priced = false; continue; }
    const qty = whole(q.qty);
    if (qty <= 0) { refused.push({ key: k, why: typeof q.why === 'string' ? q.why : null }); continue; }
    if (qty < s.n[k]) short.push(k);
    total += whole(q.total);
  }
  return { total, priced, refused, short };
}

/** The next price to ask (v2.3.6874, sitting 77's hold: "a late quote is
 *  taken for a newer count"): `flight` the ask in flight, or null.  ONE ask
 *  at a time and never asked again while it is out: the worker's answer
 *  carries the key and side but not the count asked (it says the count he
 *  TAKES, which can be fewer), so an answer is only ever the one ask's.  An
 *  answer that never comes holds the foot on "…" (Sell waits) until the line
 *  comes back (the page clears the flight on a rejoin). */
export function quotePump(flight, sel, quotes, side) {
  if (flight) return null;
  return quoteNeed(sel, quotes, side);
}

/** An answer (`shop_quoted`'s payload) for the ask in flight `ask` ({ key,
 *  qty, id }): the entry to keep, or null when it answers another ask (a
 *  count over the one asked is never this ask's). */
export function quoteTake(ask, ans, side) {
  if (!ask || !ans || ans.ok === false || ans.key !== ask.key) return null;
  if (whole(ans.qty) > whole(ask.qty)) return null;
  const mode = ans.mode === 'buy' ? 'buy' : 'sell';
  if ((side === 'buy' ? 'buy' : 'sell') !== mode) return null;
  return Object.freeze({ qty: whole(ans.qty), total: whole(ans.total), why: typeof ans.why === 'string' ? ans.why : null });
}

/** Why the review is forced before the commit (the card's Decided 6): 'rare'
 *  (a Rare is chosen), 'gold' (the total is over 1,000).  [] when none. */
export function reviewWhy(sel, rows, total) {
  const s = sel || EMPTY;
  const out = [];
  const by = Object.create(null);
  for (const r of (Array.isArray(rows) ? rows : [])) if (r) by[r.key] = r;
  if (s.keys.some((k) => by[k] && by[k].rare)) out.push('rare');
  if (whole(total) > REVIEW_GOLD) out.push('gold');
  return Object.freeze(out);
}

/** Is the review's commit armed?  `openedAt` when the review opened, `now`
 *  the clock: only a separate, later press confirms (REVIEW_GUARD_MS). */
export function reviewArmed(openedAt, now) {
  const t = Number(openedAt), n = Number(now);
  if (!(t > 0) || !(n >= t)) return false;
  return n - t >= REVIEW_GUARD_MS;
}

/* ── the queue: the selection's requests, one after another ── */
/** The sends for a selection: `type` the station's existing request, one a
 *  key, a count over one request's hold in pieces of PER_TRADE. */
export function tradePlan(sel, type) {
  const s = sel || EMPTY;
  const out = [];
  if (typeof type !== 'string' || !type) return Object.freeze(out);
  for (const k of s.keys) {
    for (let left = whole(s.n[k]); left > 0; left -= PER_TRADE) out.push(Object.freeze({ type, key: k, qty: Math.min(PER_TRADE, left) }));
  }
  return Object.freeze(out);
}

const IDLE = Object.freeze({ on: false, plan: Object.freeze([]), at: 0, done: 0, waiting: false, seen: null, stop: null, why: null });
export function queueIdle() { return IDLE; }
/** Start: nothing sent yet. */
export function queueBegin(plan) {
  const p = Array.isArray(plan) ? plan.filter((x) => x && x.qty > 0) : [];
  if (!p.length) return IDLE;
  return Object.freeze({ on: true, plan: Object.freeze(p.slice()), at: 0, done: 0, waiting: false, seen: null, stop: null, why: null });
}
/** The next send: { q, send } (send null: nothing to send -- done, stopped,
 *  or one already in flight; ONE at a time).  `seen` the answers heard so
 *  far (the station's counter): the send's answer is the next one. */
export function queueSend(q, seen) {
  if (!q || !q.on || q.waiting || q.at >= q.plan.length) return { q: q || IDLE, send: null };
  return { q: Object.freeze(Object.assign({}, q, { waiting: true, seen })), send: q.plan[q.at] };
}
/** An answer: `seen` the counter now, `ok` the worker's, `why` its words.
 *  The same counter: still waiting.  ok: the next may go (`then` 'next'),
 *  or 'done'; not ok: the queue stops there ('refused'), what landed stays. */
export function queueHeard(q, seen, ok, why) {
  if (!q || !q.on || !q.waiting || seen === q.seen) return { q: q || IDLE, then: 'wait' };
  if (!ok) return { q: Object.freeze(Object.assign({}, q, { on: false, waiting: false, stop: 'refused', why: typeof why === 'string' ? why : null })), then: 'refused' };
  const at = q.at + 1;
  const done = at >= q.plan.length;
  return { q: Object.freeze(Object.assign({}, q, { at, done: q.done + 1, waiting: false, seen: null, on: !done, stop: done ? 'done' : null })), then: done ? 'done' : 'next' };
}
/** No answer in time: stopped, nothing more sent ('silent'). */
export function queueSilent(q) {
  if (!q || !q.on) return q || IDLE;
  return Object.freeze(Object.assign({}, q, { on: false, waiting: false, stop: 'silent' }));
}
/** Cut: the page shut, another station, the dock ('cut'), or the line came
 *  back after a drop ('lost'): nothing more is sent, nothing is sent again
 *  (the send in flight is the worker's; the bag the join echoes says it). */
export function queueCut(q, why) {
  if (!q || !q.on) return q || IDLE;
  return Object.freeze(Object.assign({}, q, { on: false, waiting: false, stop: why === 'lost' ? 'lost' : 'cut' }));
}
