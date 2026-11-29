/* ═══ v2.3.6874: THE COUNTER'S TRADE, DIEGO (card MN step 14) ═══
 *
 * Diego's window under ?menus3 (his tap or a quest's "shop" step: shopBus's
 * gate, menus3Wire.js menus3ShopGate): the new panel as the Counter, header
 * "Diego · Trade" with the gold and the X.  Under it the header tabs Sell and
 * Buy back (the card's Decided 6), and the bag because he trades with it.
 *
 *   SELL: the bag's things, those he buys first (each tile his offer for
 *   one), the rest dimmed after.  A tap SELECTS (the whole stack he takes at
 *   once, at most one sale's 100); a second tap on a chosen one puts it in
 *   the picker; a third lets it go.  "All common" FILLS the selection with
 *   everything he buys that is not Rare.  BUY BACK: his shelf as today's
 *   drawer shows it -- the lost tools and the shield (one each, a
 *   replacement), his staples (one at a time), the public pile.
 *
 *   THE FOOT: how many chosen, the worker's total (every number a
 *   `shop_quote` answer, as today's drawer's), the one quantity picker for
 *   the chosen one in focus, ONE commit.  A Rare or a total over 1,000 gold
 *   opens the review first.  No quick-tap sale, no Undo.
 *
 *   THE QUEUE: the commit is today's `shop_sell` / `shop_buy`, one a kind,
 *   one after another through act(), each waiting for the worker's answer
 *   (shopBus.answers): a refusal is shown in his words and stops the rest; a
 *   silence stops it too.  Leaving the page (the X, the dock, another station)
 *   sends nothing more; a dropped line comes back sending nothing again.
 *
 * The rules: src/game/menus3Trade.js (server/test/menus3-trade.test.mjs). */
import React from 'react';
import { act } from '@/game/actions.js';
import { shopBus } from '@/ui/mobile/shopBus.js';
import { thumbFor, ITEM_NAMES } from '@/ui/mobile/dash/InventoryPanel.jsx';
import { getBagEntries } from '@/ui/mobile/dash/bagModel.js';
import { frameTap } from '@/ui/mobile/dash/DashHeader.jsx';
import { Ui2Action } from '../kit/Action.jsx';
import { Menus3Qty } from './Menus3Qty.jsx';
import { SAY } from '@/data/say/menus3Counter.js';
import { SAY as SAY_SK } from '@/data/say/shopkeeper.js';
import { say } from '@/game/say.js';
import {
  TRADE_TABS, TRADE_WAIT_MS, REVIEW_GUARD_MS, reviewArmed, quotePump,
  sellRows, buyRows, selNone, selTap, selCount, selFill, selPrune, selDrop, selSize,
  quoteTake, selTotal, reviewWhy, tradePlan,
  queueIdle, queueBegin, queueSend, queueHeard, queueSilent, queueCut,
} from '@/game/menus3Trade.js';

/* today's drawer's shield picture (ShopkeeperPanel.jsx SHIELD_ROW_ICON: the bag's own, no new art) */
const SHIELD_ICON = '/icons/items/shield.webp?v=2.3.4222';

/* an item's name, as today's drawer makes it (players read "Remains") */
function nameOf(row) {
  if (row && row.name) return row.name;
  const k = row ? row.key : '';
  if (ITEM_NAMES[k]) return ITEM_NAMES[k];
  return String(k || '').replace(/[_-]+/g, ' ')
    .replace(/\bremnants\b/i, say(SAY_SK, 'shopkeeper.remains'))
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
/* the shield row, as today's drawer: a worker that sells it, to someone who owns none */
function shieldShown(S, R) {
  try {
    if (!S || !S._serverCaps || !S._serverCaps.shieldshop) return false;
    return !R.shield && !(Array.isArray(R.shieldStash) && R.shieldStash.length > 0);
  } catch (e) { return false; }
}
/* a picture with no file of its own: a drawn sack (an icon is drawn, never a glyph) */
const Sack = () => (
  <svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden="true">
    <path d="M9 3h6l-1.5 3h-3zM7 8h10c2 2 3 5 3 8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5c0-3 1-6 3-8z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

function Tile({ row, side, chosen, focus, onTap }) {
  const pic = row.kind === 'shield' ? SHIELD_ICON : thumbFor(row.key);
  const lit = row.max > 0;
  const count = side === 'sell' ? row.have : row.pile;
  return (
    <button type="button" className={'m3-trade-tile' + (chosen ? ' is-chosen' : '') + (focus ? ' is-focus' : '') + (lit ? '' : ' is-dim') + (row.rare ? ' is-rare' : '')}
      aria-pressed={!!chosen} aria-label={nameOf(row)} title={nameOf(row)}
      data-menus3-trade-tile={row.key} data-menus3-trade-chosen={chosen || 0} data-menus3-trade-lit={lit ? '1' : '0'}
      {...frameTap(onTap)}>
      <span className="m3-trade-pic">{pic ? <img src={pic} alt="" draggable={false} /> : <Sack />}</span>
      {count > 1 ? <i className="m3-trade-have">{count}</i> : null}
      {chosen ? <i className="m3-trade-take">{chosen}</i> : null}
      <span className="m3-trade-price">{row.unit > 0 ? say(SAY_SK, 'shopkeeper.price', { price: row.unit }) : ''}</span>
    </button>
  );
}

/* ── the worker's prices for what is chosen: one ask at a time ── */
/* v2.3.6874 (sitting 77's hold, "a late quote is taken for a newer count"): ONE ask in flight,
   never asked again while it is out (quotePump); an answer is taken once (the bus's quote object
   seen once) and only as the ask in flight's (quoteTake: its key, its side, no more than its
   count); a flight made stale (his pile moved) is let go by its own answer, unstored; a rejoin
   drops it (the old line's answers never come).  No answer: the foot says "…" and Sell waits. */
function useQuotes(sel, side, joins) {
  const [, bump] = React.useState(0);
  const quotes = React.useRef(new Map());
  const flight = React.useRef(null);
  const seen = React.useRef(shopBus.quote);
  const stockSeen = React.useRef(shopBus.stock);
  const pump = React.useCallback(() => {
    const need = quotePump(flight.current, sel, quotes.current, side);
    if (!need) return;
    flight.current = { key: need.key, qty: need.qty, id: need.id, side, stale: false };
    try { act('shop_quote', { key: need.key, qty: need.qty, mode: side }); } catch (e) { flight.current = null; }
  }, [sel, side]);
  React.useEffect(() => shopBus.subscribe(() => {
    if (shopBus.stock !== stockSeen.current) {
      stockSeen.current = shopBus.stock;
      quotes.current = new Map();
      if (flight.current) flight.current.stale = true;   /* its answer prices the old pile: let go, unstored */
      bump((n) => n + 1);
    }
    if (shopBus.quote === seen.current) return;
    seen.current = shopBus.quote;
    const a = flight.current;
    const got = a ? quoteTake(a, shopBus.quote, a.side) : null;
    if (!got) return;
    flight.current = null;
    if (!a.stale && a.side === side) quotes.current.set(a.id, got);
    bump((n) => n + 1);
  }), [side]);
  React.useEffect(() => { quotes.current = new Map(); if (flight.current) flight.current.stale = true; bump((n) => n + 1); }, [side]);
  React.useEffect(() => { flight.current = null; quotes.current = new Map(); bump((n) => n + 1); }, [joins]);
  React.useEffect(() => {
    pump();
    const id = setInterval(pump, 300);
    return () => clearInterval(id);
  }, [pump, joins]);
  return quotes.current;
}

export function Menus3Trade({ R, getS }) {
  const S = getS() || {};
  const Rr = R || {};
  const inv = Rr.inventory || {};
  const coins = Math.floor(Number(Rr.coins) || 0);
  const [, force] = React.useState(0);
  React.useEffect(() => shopBus.subscribe(() => force((n) => n + 1)), []);
  const [tab, setTab] = React.useState(TRADE_TABS[0]);
  const side = tab === 'sell' ? 'sell' : 'buy';
  const [sel0, setSel] = React.useState(selNone);
  /* v2.3.6874 (sitting 77's hold, "a double tap on Sell skips the forced review"): the review is
     the time it opened; its commit is armed only REVIEW_GUARD_MS later (reviewArmed), so the tap,
     the double tap or the Enter that raised it never confirms it */
  const [reviewAt, setReviewAt] = React.useState(0);
  const review = reviewAt > 0;
  const setReview = (on) => setReviewAt(on ? Date.now() : 0);
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    if (!reviewAt) return undefined;
    const t = setTimeout(() => tick((n) => n + 1), REVIEW_GUARD_MS + 30);
    return () => clearTimeout(t);
  }, [reviewAt]);
  const joins = shopBus.joins;

  /* his list, asked with every key you carry (today's drawer's ask), again when the bag's keys
     move, after an answer, and after a dropped line came back */
  const bagKeys = getBagEntries(Rr).filter((e) => e && e.kind === 'item').map((e) => e.key);
  const sig = bagKeys.slice().sort().join('|');
  const answers = shopBus.answers;
  React.useEffect(() => {
    try { if (S.channel) act('shop_list', { keys: sig ? sig.split('|') : [] }); } catch (e) { /* the next change asks */ }
  }, [sig, answers, joins]);

  const rows = side === 'sell' ? sellRows(bagKeys, inv, shopBus.stock) : buyRows(shopBus.stock, { shield: shieldShown(S, Rr) });
  const sel = selPrune(sel0, rows);
  const quotes = useQuotes(sel, side, joins);
  const tot = selTotal(sel, quotes, side);
  /* a quote of nothing (a tool you hold, a pile now full) lets that one go, its reason kept for the line */
  const [why, setWhy] = React.useState(null);
  React.useEffect(() => {
    if (!tot.refused.length) return;
    let s = sel;
    for (const r of tot.refused) s = selDrop(s, r.key);
    setSel(s);
    setWhy(tot.refused[0]);
  }, [tot.refused.map((r) => r.key).join('|')]);
  const size = selSize(sel);

  /* ── the queue ── */
  const [q, setQ] = React.useState(queueIdle);
  const qRef = React.useRef(q);
  const job = React.useRef(null);
  const timer = React.useRef(0);
  const put = (x) => { qRef.current = x; setQ(x); };
  /* v2.3.6874 (sitting 77): an answer owed to a run stopped by its silence (the answers counted
     then): the next run waits for it, or for the line to come back, so it is never taken as theirs */
  const owe = React.useRef(null);
  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = 0; } };
  const sendNext = (cur) => {
    if (!S.channel) { put(queueSilent(cur)); return; }
    const r = queueSend(cur, shopBus.answers);
    if (!r.send) { put(r.q); return; }
    put(r.q);
    try { act(r.send.type, { key: r.send.key, qty: r.send.qty }); } catch (e) { put(queueSilent(r.q)); return; }
    clear();
    timer.current = setTimeout(() => {
      timer.current = 0;
      if (!(qRef.current.on && qRef.current.waiting)) return;
      owe.current = shopBus.answers;   /* its answer may still come: it is never the next run's */
      put(queueSilent(qRef.current));
    }, TRADE_WAIT_MS);
  };
  React.useEffect(() => shopBus.subscribe(() => {
    if (owe.current !== null && shopBus.answers !== owe.current) { owe.current = null; force((n) => n + 1); }
    const cur = qRef.current;
    if (!cur.on || !cur.waiting) return;
    const r = queueHeard(cur, shopBus.answers, shopBus.noteOk, shopBus.note);
    if (r.then === 'wait') return;
    clear();
    if (r.then === 'next') sendNext(r.q); else put(r.q);
  }), []);
  /* a dropped line came back: nothing is sent again (the bag the join echoes says what landed) */
  const joinsSeen = React.useRef(joins);
  React.useEffect(() => {
    if (joins === joinsSeen.current) return;
    joinsSeen.current = joins;
    owe.current = null;
    clear();
    if (qRef.current.on) put(queueCut(qRef.current, 'lost'));
  }, [joins]);
  /* leaving the Counter (the X, the dock, another station): nothing more is sent */
  React.useEffect(() => () => { clear(); qRef.current = queueCut(qRef.current, 'cut'); }, []);
  const busy = q.on;

  const owing = owe.current !== null && shopBus.answers === owe.current;
  const go = () => {
    if (qRef.current.on || owing || !S.channel || !size.kinds || !tot.priced) return;
    if (reviewWhy(sel, rows, tot.total).length && !reviewArmed(reviewAt, Date.now())) return;   /* only the review's armed commit */
    const plan = tradePlan(sel, side === 'sell' ? 'shop_sell' : 'shop_buy');
    job.current = { side, kinds: plan.length, coins };
    setReview(false); setWhy(null); setSel(selNone());
    sendNext(queueBegin(plan));
  };
  const commit = () => {
    if (busy || !size.kinds || !tot.priced) return;
    if (reviewWhy(sel, rows, tot.total).length && !review) { setReview(true); return; }
    go();
  };
  const tooPoor = side === 'buy' && tot.priced && tot.total > coins;
  const canGo = !busy && !owing && size.kinds > 0 && tot.priced && !tooPoor;
  const armed = reviewArmed(reviewAt, Date.now());

  /* the run's line, in plain words; the gold moved read off the purse */
  let line = null;
  const j = job.current;
  if (j && (q.on || q.stop)) {
    const delta = coins - j.coins;
    const args = { n: q.done, of: j.kinds, gold: Math.abs(delta).toLocaleString() };
    const sold = j.side === 'sell';
    if (q.on) line = say(SAY, sold ? 'menus3Counter.selling' : 'menus3Counter.buying', args);
    else if (q.stop === 'done') line = say(SAY, sold ? 'menus3Counter.sold' : 'menus3Counter.bought', args);
    else if (q.stop === 'refused') line = say(SAY, 'menus3Counter.tradeRefused', { ...args, why: q.why || say(SAY, 'menus3Counter.tradeNo') });
    else if (q.stop === 'silent') line = say(SAY, 'menus3Counter.tradeSilent', args);
    else if (q.stop === 'lost') line = say(SAY, 'menus3Counter.tradeLost', args);
  }
  const whyLine = why ? (why.why === 'have' ? say(SAY_SK, 'shopkeeper.toolHave') : why.why === 'quest' ? say(SAY_SK, 'shopkeeper.toolQuest')
    : side === 'sell' ? say(SAY_SK, 'shopkeeper.wontBuy') : say(SAY_SK, 'shopkeeper.notForSale')) : null;

  const focusRow = sel.focus ? rows.find((r) => r.key === sel.focus) : null;
  const tap = (row) => { if (busy) return; setReview(false); setWhy(null); setSel(selTap(sel, row, side)); };
  const lit = rows.filter((r) => r.max > 0);
  const dim = rows.filter((r) => !(r.max > 0));
  const reasons = review ? reviewWhy(sel, rows, tot.total) : [];
  const goWords = side === 'sell' ? say(SAY, 'menus3Counter.sellGo', { n: size.items, gold: tot.priced ? tot.total.toLocaleString() : '…' })
    : say(SAY, 'menus3Counter.buyGo', { n: size.items, gold: tot.priced ? tot.total.toLocaleString() : '…' });

  return (
    <div className="m3-page m3-trade" data-menus3-trade={tab}>
      <div className="m3-rail" role="tablist" aria-label={say(SAY, 'menus3Counter.tradeTabsAria')}>
        {TRADE_TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} disabled={busy}
            className={'u2-raised u2-ctl m3-pill m3-trade-tab' + (t === tab ? ' is-selected' : '')}
            data-menus3-trade-tab={t} data-on={t === tab ? '1' : '0'}
            {...frameTap(() => { if (busy || t === tab) return; setTab(t); setSel(selNone()); setReview(false); setWhy(null); })}>
            <span>{say(SAY, t === 'sell' ? 'menus3Counter.tabSell' : 'menus3Counter.tabBuyBack')}</span>
          </button>
        ))}
      </div>
      {line ? <div className="m3-line" data-menus3-trade-line={q.on ? 'working' : q.stop} aria-live="polite">{line}</div> : null}
      {whyLine && !line ? <div className="m3-line" data-menus3-trade-why={why.key}>{nameOf({ key: why.key })}: {whyLine}</div> : null}
      {side === 'sell' && lit.length ? (
        <div className="m3-trade-batch">
          <button type="button" className="u2-raised u2-ctl m3-pill" data-menus3-trade-fill="common" disabled={busy}
            {...frameTap(() => { if (!busy) { setReview(false); setSel(selFill(sel, rows, side)); } })}>
            <span>{say(SAY, 'menus3Counter.allCommon')}</span>
          </button>
        </div>
      ) : null}
      <div className="m3-trade-grid" data-menus3-trade-grid={side}>
        {lit.map((r) => <Tile key={r.key} row={r} side={side} chosen={sel.n[r.key] || 0} focus={sel.focus === r.key} onTap={() => tap(r)} />)}
      </div>
      {!lit.length ? <div className="m3-why" data-menus3-trade-empty="">{say(SAY, side === 'sell' ? 'menus3Counter.sellNone' : 'menus3Counter.buyNone')}</div> : null}
      {dim.length ? (
        <>
          <div className="m3-make-head">{say(SAY, 'menus3Counter.wontBuyHead')}</div>
          <div className="m3-trade-grid">
            {dim.map((r) => <Tile key={r.key} row={r} side={side} chosen={0} focus={false} onTap={() => {}} />)}
          </div>
        </>
      ) : null}
      <div className="m3-foot m3-trade-foot" data-menus3-trade-foot={size.kinds} data-menus3-trade-total={tot.priced ? tot.total : ''}>
        {review ? (
          <div className="m3-trade-review" data-menus3-trade-review={reasons.join(',')}>
            <div className="m3-make-head">{say(SAY, side === 'sell' ? 'menus3Counter.reviewSell' : 'menus3Counter.reviewBuy')}</div>
            {sel.keys.map((k) => {
              const r = rows.find((x) => x.key === k);
              return (
                <div key={k} className="m3-trade-rline" data-menus3-trade-rline={k}>
                  <span>{say(SAY, 'menus3Counter.reviewLine', { n: sel.n[k], name: nameOf(r || { key: k }) })}</span>
                  {r && r.rare ? <b className="m3-trade-rare">{say(SAY, 'menus3Counter.rare')}</b> : null}
                </div>
              );
            })}
            {reasons.indexOf('gold') >= 0 ? <div className="m3-why">{say(SAY, 'menus3Counter.reviewGold')}</div> : null}
            <div className="m3-make-go">
              <Ui2Action intent="adjust" style={{ flex: '1 1 40%', minHeight: 44 }} label={say(SAY, 'menus3Counter.reviewBack')}
                data-menus3-trade-back="" onClick={() => setReview(false)} />
              <Ui2Action intent="commit" style={{ flex: '1 1 60%', minHeight: 44 }} label={goWords} disabled={!canGo || !armed}
                data-enter="" data-menus3-trade-confirm={armed ? '1' : '0'} onClick={go} />
            </div>
          </div>
        ) : size.kinds ? (
          <>
            <div className="m3-trade-sum">
              <span data-menus3-trade-count={size.items}>{say(SAY, 'menus3Counter.chosen', { kinds: size.kinds, n: size.items })}</span>
              <b>{tot.priced ? say(SAY, side === 'sell' ? 'menus3Counter.youGet' : 'menus3Counter.youPay', { gold: tot.total.toLocaleString() }) : '…'}</b>
            </div>
            {tooPoor ? <div className="m3-why">{say(SAY_SK, 'shopkeeper.tooPoor')}</div> : null}
            {tot.short.length ? <div className="m3-why">{say(SAY, 'menus3Counter.short')}</div> : null}
            <div className="m3-make-go">
              {focusRow && focusRow.max > 1 ? (
                <>
                  <span className="m3-trade-fname">{nameOf(focusRow)}</span>
                  <Menus3Qty n={sel.n[focusRow.key]} max={focusRow.max} off={busy} onChange={(v) => setSel(selCount(sel, focusRow.key, v, focusRow.max))} />
                </>
              ) : null}
              <Ui2Action intent="commit" style={{ flex: '1 1 auto', minHeight: 44 }} disabled={!canGo} pending={busy}
                label={goWords} data-menus3-trade-go={side} onClick={commit} />
            </div>
          </>
        ) : <div className="m3-why">{say(SAY, side === 'sell' ? 'menus3Counter.sellPick' : 'menus3Counter.buyPick')}</div>}
      </div>
    </div>
  );
}
