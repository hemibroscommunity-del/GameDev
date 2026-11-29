/* ═══ v2.3.6874: THE COUNTER'S TRADE, DIEGO (card MN step 14) ═══
 *
 * src/game/menus3Trade.js (the selection, the review, the queue) played on
 * the module itself.  This suite imports nothing from server/src: it reads
 * worker and page files as TEXT only, to hold a mirrored number and today's
 * requests to the page.
 *
 *   1. THE ROWS: Sell is the bag's keys, those he buys first (his line, not
 *      full, no staple, tool or shield), at most one sale's 100; worn is
 *      never selectable; Buy back is today's shelf (tools and the shield
 *      first, the shield only when sold to you, staples, the pile with a
 *      count);
 *   2. THE SELECTION: a tap selects (a sale the stack, a buy one), a second
 *      focuses, a third lets go; nothing with no room; the picker 1..max;
 *      "All common" FILLS (no Rare, no worn) and sends nothing; prune and drop;
 *   3. THE PRICES: every number a quote by key, count and side; unpriced
 *      says so; a quote of nothing is refused with its reason, fewer is short;
 *   4. THE REVIEW: forced for a Rare, or over 1,000 gold (not at 1,000);
 *   5. THE QUEUE: one request a kind (pieces of 100), ONE in flight, each
 *      waits for the next answer; a refusal stops it with its words; a
 *      silence, a cut and a lost line stop it and nothing is sent again;
 *   6. THE WIRING: Diego's station is Trade under ?menus3 only; the gate is
 *      on shopBus once; the Counter sends only today's drawer's four
 *      requests, through act(); PER_TRADE is the worker's MAX_QTY_PER_OP.
 *
 * Mutants (every operator of every code line of the module flipped, one at a
 * time: 198): all killed but twelve EQUIVALENT ones, each the same behaviour
 * -- `return null` made `return null && null` (seven: lineFor twice,
 * quoteNeed, quotePump, quoteTake three times), `.concat(x)` made
 * `.concat([], x)` (three: an empty list adds nothing), queueSend's
 * `q.at >= q.plan.length` made `>` (the last answer turns the queue off, so
 * `at` never equals the length while it is on), and reviewArmed's `n >= t`
 * made `n > t` (at n === t the guard, over 0, refuses either way).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  TRADE_TABS, PER_TRADE, REVIEW_GOLD, REVIEW_GUARD_MS, TRADE_WAIT_MS, tradeRare, quotePump, reviewArmed, sellRows, buyRows,
  selNone, selTap, selCount, selFill, selPrune, selDrop, selSize, quoteId, quoteNeed, selTotal, quoteTake,
  reviewWhy, tradePlan, queueIdle, queueBegin, queueSend, queueHeard, queueSilent, queueCut,
} from '../../src/game/menus3Trade.js';
import { counterStation, COUNTER_STATIONS } from '../../src/game/menus3Counter.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const read = (rel) => readFileSync(fileURLToPath(new URL('../../' + rel, import.meta.url)), 'utf8');
const keysOf = (rows) => rows.map((r) => r.key).join();

/* his list as shop_state brings it */
const STOCK = [
  { key: 'whetstone', qty: null, staple: true, buy: 0, sell: 35 },
  { key: 'mining_pickaxe', qty: null, tool: true, buy: 0, sell: 100 },
  { key: 'pine_shield', qty: null, shield: true, name: 'Pine Shield', buy: 0, sell: 100 },
  { key: 'slime-remnants', qty: 40, buy: 4, sell: 18, full: false },
  { key: 'ore_copper_ore', qty: 0, buy: 20, sell: 40, full: false, quote: true },
  { key: 'bone_full', qty: 999, buy: 1, sell: 20, full: true },
  { key: 'essence_rare_iron', qty: 0, buy: 750, sell: 1500, quote: true },
  { key: 'empty_pile', qty: 0, buy: 5, sell: 9 },
];

/* ── 1. the rows ── */
{
  const inv = { 'slime-remnants': 250, potion_x: 3, ore_copper_ore: 7, bone_full: 5, essence_rare_iron: 2, whetstone: 1, mining_pickaxe: 1, gone: 0 };
  const keys = ['potion_x', 'slime-remnants', 'gone', 'ore_copper_ore', 'bone_full', 'essence_rare_iron', 'whetstone', 'mining_pickaxe', 'ore_copper_ore'];
  const rows = sellRows(keys, inv, STOCK);
  check('1a Sell: what he buys first in the bag\'s order, the rest after, none twice, nothing at 0',
    keysOf(rows) === 'slime-remnants,ore_copper_ore,essence_rare_iron,potion_x,bone_full,whetstone,mining_pickaxe', keysOf(rows));
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  check('1b a stack over one sale\'s hold takes 100; under it, the stack', by['slime-remnants'].max === 100 && by.ore_copper_ore.max === 7 && by['slime-remnants'].have === 250);
  check('1c his offer for one is his line\'s', by['slime-remnants'].unit === 4 && by.ore_copper_ore.unit === 20 && by.potion_x.unit === 0);
  check('1d no line, a full pile, a staple, a tool: not selectable', by.potion_x.max === 0 && by.bone_full.max === 0 && by.bone_full.full && by.whetstone.max === 0 && by.mining_pickaxe.max === 0);
  check('1e a Rare by its name', by.essence_rare_iron.rare && !by.ore_copper_ore.rare);
  const worn = sellRows(['ore_copper_ore'], inv, STOCK, ['ore_copper_ore']);
  const wornSet = sellRows(['ore_copper_ore'], inv, STOCK, new Set(['ore_copper_ore']));
  check('1f what the bro wears is protected: never selectable (a list or a set)', worn[0].guard && worn[0].max === 0 && wornSet[0].guard && wornSet[0].max === 0 && !by.ore_copper_ore.guard);
  check('1g junk reads as nothing', sellRows(null, null, null).length === 0 && sellRows(['a', 5, ''], { a: 'x' }, STOCK).length === 0);
  const b = buyRows(STOCK, { shield: true });
  check('1h Buy back: the tools and the shield first, then the staples, then the pile with a count',
    keysOf(b) === 'mining_pickaxe,pine_shield,whetstone,slime-remnants,bone_full', keysOf(b));
  const bb = Object.fromEntries(b.map((r) => [r.key, r]));
  check('1i one at a time: a tool, the shield, a staple; the pile its count, at most 100',
    bb.mining_pickaxe.one && bb.mining_pickaxe.max === 1 && bb.pine_shield.max === 1 && bb.whetstone.max === 1 && bb['slime-remnants'].max === 40 && !bb['slime-remnants'].one
    && bb['slime-remnants'].pile === 40 && bb.whetstone.pile === null);
  check('1j his price for one, the shield\'s name, the kinds', bb.mining_pickaxe.unit === 100 && bb.whetstone.unit === 35 && bb.pine_shield.name === 'Pine Shield'
    && bb.pine_shield.kind === 'shield' && bb.mining_pickaxe.kind === 'tool' && bb.whetstone.kind === 'staple' && bb['slime-remnants'].kind === 'pile' && bb.whetstone.name === null);
  check('1k the shield only to someone it is sold to', keysOf(buyRows(STOCK, {})) === 'mining_pickaxe,whetstone,slime-remnants,bone_full');
  const big = buyRows([{ key: 'p', qty: 500, sell: 2 }, { key: 'p', qty: 9, sell: 2 }, null, { key: 5 }]);
  check('1l a big pile buys 100 at once; a key once', big.length === 1 && big[0].max === 100);
  check('1m Rare: the grades, the rare ones by name, nothing else', tradeRare('essence_rare_iron') && tradeRare('essence_elite_steel') && tradeRare('essence_godly_x')
    && tradeRare('rare_gem') && tradeRare('rarefish') && tradeRare('Fish-Elite') && !tradeRare('ore_copper_ore') && !tradeRare('flarefish') && !tradeRare('') && !tradeRare(null) && !tradeRare('gem_raw_fire'));
  check('1n the tabs, Sell then Buy back', TRADE_TABS.join() === 'sell,buyback');
  /* the mutants the first run let live (scratchpad mut.py over every line of the module) */
  check('1o a bag that is not there, a key that is not a string: nothing', sellRows(['a'], null, STOCK).length === 0
    && sellRows([5], { 5: 3 }, [{ key: 5, buy: 1 }]).length === 0);
  check('1p Rare answers a strict no', tradeRare(null) === false && tradeRare(5) === false && tradeRare('') === false);
  check('1q a sale row is never "one at a time"; a buy row is never worn', rows.every((r) => r.one === false) && b.every((r) => r.guard === false));
}

/* ── 2. the selection ── */
{
  const rows = sellRows(['a', 'b', 'r', 'z'], { a: 5, b: 300, r: 2, z: 4 }, [
    { key: 'a', buy: 3 }, { key: 'b', buy: 2 }, { key: 'essence_rare_x', buy: 9 }, { key: 'r', buy: 9 },
  ]).map((r) => (r.key === 'r' ? Object.assign({}, r, { rare: true }) : r));
  const A = rows.find((r) => r.key === 'a'), B = rows.find((r) => r.key === 'b'), Z = rows.find((r) => r.key === 'z');
  let s = selTap(selNone(), A, 'sell');
  check('2a a tap selects a sale\'s whole stack, and it is the picker\'s', s.keys.join() === 'a' && s.n.a === 5 && s.focus === 'a');
  s = selTap(s, B, 'sell');
  check('2b a second row: its stack up to 100, the picker moves', s.keys.join() === 'a,b' && s.n.b === 100 && s.focus === 'b');
  s = selTap(s, A, 'sell');
  check('2c a tap on a chosen one not in the picker: the picker\'s, still chosen', s.keys.join() === 'a,b' && s.focus === 'a' && s.n.a === 5);
  s = selTap(s, A, 'sell');
  check('2d the picker\'s tapped: let go', s.keys.join() === 'b' && s.focus === null && s.n.a === undefined);
  check('2e a row with no room is never chosen', selTap(selNone(), Z, 'sell') === selNone() && selTap(selNone(), Object.assign({}, A, { guard: true }), 'sell') === selNone()
    && selTap(selNone(), null, 'sell') === selNone());
  check('2f a buy starts at one', selTap(selNone(), Object.assign({}, B, { max: 40 }), 'buy').n.b === 1);
  let c = selCount(s, 'b', 7, 100);
  check('2g the picker: 1..max, a key not chosen untouched', c.n.b === 7 && selCount(s, 'b', 0, 100).n.b === 1 && selCount(s, 'b', 500, 100).n.b === 100
    && selCount(s, 'b', 3, 0).n.b === 1 && selCount(s, 'q', 3, 9) === s && c.focus === s.focus);
  const f = selFill(selNone(), rows, 'sell');
  check('2h "All common" fills every lit row but a Rare, each its stack', f.keys.join() === 'a,b' && f.n.a === 5 && f.n.b === 100 && f.focus === null);
  const f2 = selFill(selCount(selTap(selNone(), A, 'sell'), 'a', 2, 5), rows, 'sell');
  check('2i ...keeping what is chosen as it was, and the picker', f2.n.a === 2 && f2.keys.join() === 'a,b' && f2.focus === 'a');
  check('2j ...never a worn one', selFill(selNone(), [Object.assign({}, A, { guard: true })], 'sell').keys.length === 0 && selFill(selNone(), null, 'sell').keys.length === 0);
  const pr = selPrune(f, [Object.assign({}, A, { max: 3 })]);
  check('2k prune: gone or no room goes, over its room comes down; nothing moved, the same', pr.keys.join() === 'a' && pr.n.a === 3 && selPrune(f, rows) === f
    && selPrune(f, [A, Object.assign({}, B, { guard: true })]).keys.join() === 'a' && selPrune(f, [A, Object.assign({}, B, { max: 0 })]).keys.join() === 'a');
  const pc = selPrune(f, [Object.assign({}, A, { max: 3 }), B]);
  check('2k2 prune: only a count came down, still a new selection', pc !== f && pc.n.a === 3 && pc.n.b === 100 && pc.keys.join() === 'a,b');
  const d = selDrop(s, 'b');
  check('2l drop one; its focus with it', d.keys.length === 0 && d.focus === null && selDrop(s, 'q') === s && selDrop(f2, 'b').focus === 'a');
  check('2m the size: kinds and things', selSize(f).kinds === 2 && selSize(f).items === 105 && selSize(selNone()).items === 0 && selSize(null).kinds === 0);
  check('2n the selection is frozen (a page never edits it in place)', Object.isFrozen(f) && Object.isFrozen(f.keys) && Object.isFrozen(f.n));
}

/* ── 3. the prices ── */
{
  let s = selTap(selNone(), { key: 'a', max: 5 }, 'sell');
  s = selTap(s, { key: 'b', max: 2 }, 'sell');
  const Q = new Map();
  check('3a the id is side, key and count', quoteId('a', 5, 'sell') === 'sell|a|5' && quoteId('a', 5, 'buy') !== quoteId('a', 5, 'sell') && quoteId('a', 4, 'sell') !== quoteId('a', 5, 'sell'));
  check('3b the first unpriced is asked first', JSON.stringify(quoteNeed(s, Q, 'sell')) === JSON.stringify({ key: 'a', qty: 5, id: 'sell|a|5' }) && quoteNeed(s, null, 'sell').key === 'a');
  let t = selTotal(s, Q, 'sell');
  check('3c no quotes: not priced, no number', !t.priced && t.total === 0);
  const ask = { key: 'a', qty: 5, id: 'sell|a|5' };
  const got = quoteTake(ask, { ok: true, key: 'a', qty: 5, mode: 'sell', total: 41 }, 'sell');
  check('3d an answer for the ask in flight is kept', got && got.qty === 5 && got.total === 41 && got.why === null);
  check('3e another key\'s, another side\'s, a failed one: not this ask\'s', quoteTake(ask, { ok: true, key: 'b', qty: 5, mode: 'sell', total: 1 }, 'sell') === null
    && quoteTake(ask, { ok: true, key: 'a', qty: 5, mode: 'buy', total: 1 }, 'sell') === null && quoteTake(ask, { ok: false, key: 'a' }, 'sell') === null
    && quoteTake(null, { ok: true, key: 'a' }, 'sell') === null && quoteTake(ask, null, 'sell') === null
    && quoteTake({ key: 'a', qty: 1 }, { ok: true, key: 'a', qty: 1, total: 3 }, 'sell').total === 3 && quoteTake({ key: 'a', qty: 1 }, { ok: true, key: 'a', qty: 1, mode: 'buy', total: 3 }, 'buy').total === 3);
  Q.set('sell|a|5', got);
  check('3f the next unpriced', quoteNeed(s, Q, 'sell').key === 'b');
  Q.set('sell|b|2', { qty: 1, total: 9, why: null });
  t = selTotal(s, Q, 'sell');
  check('3g every one priced: the worker\'s sum; fewer than chosen is short', t.priced && t.total === 50 && t.short.join() === 'b' && t.refused.length === 0 && quoteNeed(s, Q, 'sell') === null);
  Q.set('sell|b|2', { qty: 0, total: 0, why: 'have' });
  t = selTotal(s, Q, 'sell');
  check('3h a quote of nothing is refused with its reason, and counts no gold', t.priced && t.total === 41 && t.refused.length === 1 && t.refused[0].key === 'b' && t.refused[0].why === 'have' && t.short.length === 0);
  /* v2.3.6874 (sitting 77's hold, "a late quote is taken for a newer count"): red on bcdafe34 */
  check('3j an answer for MORE than was asked is never this ask\'s (the worker says what he takes, never more than asked)',
    quoteTake({ key: 'a', qty: 5 }, { ok: true, key: 'a', qty: 100, mode: 'sell', total: 2000 }, 'sell') === null
    && quoteTake({ key: 'a', qty: 100 }, { ok: true, key: 'a', qty: 5, mode: 'sell', total: 90 }, 'sell').qty === 5);
  const s5 = selTap(selNone(), { key: 'a', max: 100 }, 'sell');
  check('3k ONE ask in flight: nothing more is asked while it is out, not even for a newer count',
    quotePump({ key: 'a', qty: 5, id: 'sell|a|5' }, selCount(s5, 'a', 100, 100), new Map(), 'sell') === null
    && quotePump(null, s5, new Map(), 'sell').id === 'sell|a|100' && quotePump(null, s5, new Map([['sell|a|100', { qty: 100, total: 1 }]]), 'sell') === null);
  check('3i a quote\'s reason in its words', quoteTake({ key: 'x', qty: 1 }, { ok: true, key: 'x', qty: 0, mode: 'buy', total: 0, why: 'quest' }, 'buy').why === 'quest');
}

/* ── 4. the review ── */
{
  const rows = [{ key: 'a', rare: false }, { key: 'r', rare: true }];
  const a = selTap(selNone(), { key: 'a', max: 1 }, 'sell');
  const r = selTap(a, { key: 'r', max: 1 }, 'sell');
  check('4a nothing to check under 1,000 with no Rare', reviewWhy(a, rows, 999).length === 0 && reviewWhy(a, rows, REVIEW_GOLD).length === 0 && REVIEW_GOLD === 1000);
  check('4b over 1,000 gold', reviewWhy(a, rows, 1001).join() === 'gold');
  check('4c a Rare chosen', reviewWhy(r, rows, 10).join() === 'rare' && reviewWhy(r, rows, 5000).join() === 'rare,gold');
  check('4d junk is nothing', reviewWhy(null, null, 'x').length === 0);
  /* v2.3.6874 (sitting 77's hold, "a double tap on Sell skips the forced review"): red on bcdafe34 */
  check('4e the review\'s commit is armed only a guard after it opened (the tap that raised it never confirms it)',
    reviewArmed(1000, 1000) === false && reviewArmed(1000, 1000 + REVIEW_GUARD_MS - 1) === false && reviewArmed(1000, 1000 + REVIEW_GUARD_MS) === true
    && reviewArmed(0, 5000) === false && reviewArmed(1000, 900) === false && reviewArmed(null, 5000) === false && reviewArmed(1000, 'x') === false);
}

/* ── 5. the queue ── */
{
  let s = selTap(selNone(), { key: 'a', max: 250 }, 'sell');
  s = selCount(s, 'a', 250, 250);
  s = selTap(s, { key: 'b', max: 3 }, 'sell');
  const plan = tradePlan(s, 'shop_sell');
  check('5a one request a kind, a count over one\'s hold in pieces of 100', plan.map((p) => p.type + ':' + p.key + ':' + p.qty).join() === 'shop_sell:a:100,shop_sell:a:100,shop_sell:a:50,shop_sell:b:3', plan);
  check('5b no request named, no plan; nothing chosen, nothing', tradePlan(s, '').length === 0 && tradePlan(selNone(), 'shop_sell').length === 0 && PER_TRADE === 100);
  let q = queueBegin(plan);
  check('5c begun, nothing sent', q.on && !q.waiting && q.at === 0 && q.done === 0 && queueBegin([]) === queueIdle() && queueBegin(null) === queueIdle());
  let r = queueSend(q, 7);
  check('5d the first send, waiting on the answer after #7', r.send === plan[0] && r.q.waiting && r.q.seen === 7);
  q = r.q;
  check('5e ONE in flight: no second send while it waits', queueSend(q, 7).send === null && queueSend(q, 8).send === null);
  check('5f the same answer count: still waiting', queueHeard(q, 7, true).then === 'wait');
  r = queueHeard(q, 8, true);
  check('5g the answer: the next may go', r.then === 'next' && r.q.at === 1 && r.q.done === 1 && !r.q.waiting && r.q.on);
  q = queueSend(r.q, 8).q;
  r = queueHeard(q, 9, false, 'He\'s full of those');
  check('5h a refusal stops it, in his words; what landed stays', r.then === 'refused' && !r.q.on && r.q.stop === 'refused' && r.q.why === 'He\'s full of those' && r.q.done === 1);
  check('5i stopped: nothing more is sent, nothing heard', queueSend(r.q, 9).send === null && queueHeard(r.q, 10, true).then === 'wait');
  check('5j a refusal with no words', queueHeard(queueSend(queueBegin(plan), 1).q, 2, false).q.why === null);
  let d = queueBegin(plan.slice(3));
  d = queueSend(d, 0).q;
  const end = queueHeard(d, 1, true);
  check('5k the last answer: done', end.then === 'done' && end.q.stop === 'done' && !end.q.on && end.q.done === 1);
  const w = queueSend(queueBegin(plan), 0).q;
  const si = queueSilent(w);
  check('5l a silence stops it; nothing sent again', !si.on && si.stop === 'silent' && queueSend(si, 0).send === null && queueSilent(queueIdle()) === queueIdle());
  check('5m a cut and a lost line stop it, and nothing is sent again', queueCut(w).stop === 'cut' && queueCut(w, 'lost').stop === 'lost' && queueSend(queueCut(w, 'lost'), 5).send === null
    && queueCut(si) === si && queueCut(null) === queueIdle());
  check('5n not begun: nothing to send, nothing heard', queueSend(queueIdle(), 0).send === null && queueHeard(queueIdle(), 1, true).then === 'wait' && queueHeard(null, 1, true).then === 'wait'
    && queueSend(null, 0).send === null);
  check('5p exactly one hold: one piece', tradePlan(selCount(selTap(selNone(), { key: 'a', max: 100 }, 'sell'), 'a', 100, 100), 'shop_sell').length === 1);
  check('5q idle is off; a plan of nothing or holes is idle', queueIdle().on === false && queueIdle().waiting === false && queueBegin([null, { qty: 0 }]) === queueIdle()
    && queueBegin([null, { type: 't', key: 'k', qty: 2 }]).plan.length === 1);
  const stopped = r.q;
  check('5r a stopped queue answers as itself (nothing changes it)', queueSend(stopped, 9).q === stopped && queueHeard(stopped, 10, true).q === stopped
    && queueSilent(stopped) === stopped && queueHeard(w, 0, true).q === w);
  check('5t begun and nothing sent: an answer is not this queue\'s', queueHeard(queueBegin(plan), 1, true).then === 'wait');
  check('5s every stop leaves nothing waiting', stopped.waiting === false && si.waiting === false && queueCut(w).waiting === false && queueCut(w).on === false);
  check('5o the waits', TRADE_WAIT_MS >= 3000 && REVIEW_GUARD_MS >= 500);
}

/* ── 6. the wiring ── */
{
  const st = counterStation('diego', true, null);
  check('6a Diego\'s station: Trade, under ?menus3 only', !!st && st.mode === 'trade' && st.bench === 'diego' && counterStation('diego', false, null) === null
    && COUNTER_STATIONS.diego.built === true);
  const shop = read('server/src/shop.js');
  check('6b one sale\'s hold is the worker\'s', new RegExp('MAX_QTY_PER_OP: ' + PER_TRADE + ',').test(shop));
  const wire = read('src/ui/menus3/menus3Wire.js');
  check('6c the gate is on shopBus, once', (wire.match(/shopBus\.setGate\(menus3ShopGate\)/g) || []).length === 1 && /counterStation\('diego', _on/.test(wire));
  const bus = read('src/ui/mobile/shopBus.js');
  check('6d the bus: its gate shuts the drawer, every answer is counted, a rejoin counted shut',
    /if \(took\) \{ if \(this\.open\) this\.setOpen\(false\); return; \}/.test(bus) && /this\.answers = \(this\.answers \+ 1\)/.test(bus)
    && /this\.joins = \(this\.joins \+ 1\) % 1000000;\s*if \(!this\.open\) \{ emit\(\); return; \}/.test(bus));
  const mine = read('src/ui/menus3/Menus3Trade.jsx');
  const today = read('src/ui/panels/ShopkeeperPanel.jsx');
  const reqs = (t) => new Set([...t.matchAll(/'(shop_[a-z]+)'/g)].map((m) => m[1]));
  const a = [...reqs(mine)].sort().join(), b = [...reqs(today)].sort().join();
  check('6e the Counter sends today\'s drawer\'s requests and no other', a === b && a === 'shop_buy,shop_list,shop_quote,shop_sell', { a, b });
  check('6f every send through the action door: the list, the quote, the queue\'s one', /from '@\/game\/actions\.js'/.test(mine) && !/channel\.send|\.postMessage|sendMessage\(/.test(mine)
    && (mine.match(/\bact\('shop_|\bact\(r\.send\.type/g) || []).length === 3);
  check('6g today\'s payloads: a sale and a buy { key, qty }, a quote { key, qty, mode }, the list { keys }',
    /act\(r\.send\.type, \{ key: r\.send\.key, qty: r\.send\.qty \}\)/.test(mine) && /act\('shop_quote', \{ key: need\.key, qty: need\.qty, mode: side \}\)/.test(mine)
    && /act\('shop_list', \{ keys:/.test(mine) && /send\(selSide === 'bro' \? 'shop_buy' : 'shop_sell', \{ key: selKey, qty: clamped \}\)/.test(today));
  check('6h no quick-tap, no Undo: a tile only selects, one commit', !/undo/i.test(mine.replace(/no Undo/gi, '')) && (mine.match(/data-menus3-trade-go=/g) || []).length === 1
    && /onTap=\{\(\) => tap\(r\)\}/.test(mine) && !/onTap=\{\(\) => (go|commit)/.test(mine));
  check('6j the page: one quote in flight (quotePump), each answer taken once; the commit refuses an unarmed review; the review\'s button armed by the guard; a silenced run\'s answer owed',
    /quotePump\(flight\.current, sel, quotes\.current, side\)/.test(mine) && /if \(shopBus\.quote === seen\.current\) return;/.test(mine)
    && /if \(reviewWhy\(sel, rows, tot\.total\)\.length && !reviewArmed\(reviewAt, Date\.now\(\)\)\) return;/.test(mine)
    && /disabled=\{!canGo \|\| !armed\}/.test(mine) && /owe\.current = shopBus\.answers;/.test(mine) && /const canGo = !busy && !owing/.test(mine));
  const panel = read('src/ui/menus3/Menus3Panel.jsx');
  check('6i the header: "Diego · Trade"', /s\.bench === 'diego' \? say\(SAY_C, 'menus3Counter\.stationDiego'\)/.test(panel) && /s\.mode === 'trade' \? say\(SAY_C, 'menus3Counter\.trade'\)/.test(panel));
}

console.log(`menus3-trade: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
