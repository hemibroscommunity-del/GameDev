/* THE ITEM CARD IN THE WINDOW SHELL (v2.3.7340, card SHL PR 1; card UIF, the owner's 2026-12-16 request)
 *
 * The menu review's screen 137: on an 844 x 390 sideways phone the auction's
 * price field ran from y 364 to 400 and Put it up and Back were below the
 * screen.  The card is in the window shell now (src/ui/kit/WindowShell.jsx,
 * src/game/shellLayout.js).  One phone, the Wheel's BroTown, five pine logs
 * granted:
 *
 *   1. sideways (844 x 390, touch): the card on its Sell sheet is two
 *      columns; the price field, Put it up and Back wholly on the screen,
 *      each at least 44 px tall and the topmost thing under its middle (no
 *      backdrop over it); how many on the left;
 *   2. the price field tapped (the keyboard's moment): the card is ONE bar at
 *      the top of the screen, inside the 150 px a keyboard leaves on a
 *      390 px phone (Gemini's worst case), with the field, Put it up and Back
 *      in it; the field KEPT its focus as the card turned into the bar (the
 *      same field, not a new one);
 *   3. a "7" typed, then Back in the bar answers (the sheet closes, the card
 *      stays, its own actions at its foot, Sell among them); Sell again opens
 *      an empty field (Back cleared the "7"), a price typed in the
 *      bar and Put it up pressed there: the listing is sent (the logs leave
 *      the bag, or the store's answer is on the card);
 *   4. upright (390 x 844): the card stacked, beside its tile, its price
 *      field and both actions on the screen, 44 px;
 *   5. a tap inside the card never closes it; no page errors;
 *   6. the off-ramp, `?shell=0`, on a second phone on its side: the card as it
 *      was (no shell, its own price sheet and buttons inside it).
 *
 * What this box cannot show: a real keyboard.  Headless Chromium brings none
 * up, so the bar's place is checked against the 150 px strip a keyboard
 * leaves, not against a keyboard (finish.md part 5, rule 4: "on the test box").
 *
 *   node tools/qa/mp/run.mjs shellcard
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

const SIDE = { width: 844, height: 390 };
const UP = { width: 390, height: 844 };
const KEYBOARD_LEAVES = 150;   /* Gemini: a 390 px phone with its keyboard up shows 150 to 180 px */

/* every rect of the card's decision, and what is on top at each middle */
const measure = (P) => P.page.evaluate(() => {
  const card = document.querySelector('[data-item-card]');
  if (!card) return null;
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), onTop: !!top && (top === el || el.contains(top)) };
  };
  return {
    mode: card.getAttribute('data-shell'),
    vw: window.innerWidth, vh: window.innerHeight,
    card: box(card),
    price: box(card.querySelector('[data-sell-price]')),
    put: box(card.querySelector('[data-sell-put]')),
    back: box(card.querySelector('[data-sell-back]')),
    qty: box(card.querySelector('[data-shell-a] button')),
    all: box([...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'All' && b.getClientRects().length > 0)),
    priceVal: (card.querySelector('[data-sell-price]') || {}).value,
    bFull: !!card.querySelector('[data-shell-b]') && card.querySelector('[data-shell-b]').children.length > 0,
    focused: document.activeElement === card.querySelector('[data-sell-price]'),
    qtyShown: [...card.querySelectorAll('button')].some((b) => b.textContent.trim() === '+' && b.getClientRects().length > 0),
    foot: [...card.querySelectorAll('[data-shell-foot] button')].map((b) => b.textContent.trim()),
    sell: !!card.querySelector('[data-shell-foot] [data-item-sell]'),
    err: (card.querySelector('[data-sell-err]') || {}).textContent || '',
  };
});
const onScreen = (b, m) => !!b && b.l >= 0 && b.t >= 0 && b.r <= m.vw && b.b <= m.vh;

async function openSell(P, key, count) {
  await P.page.evaluate(({ key, count }) => {
    window._itemDetailBus.open({ kind: 'inventory', key, count, flow: 'sell' });
  }, { key, count });
  return P.page.waitForSelector('[data-item-card] [data-sell-price]', { state: 'attached', timeout: 15000 }).then(() => true).catch(() => false);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const shot = (P, name) => P.page.screenshot({ path: join(OUT, `shellcard-${name}.png`) }).catch(() => {});
  const errs = [];
  const A = await H.newPlayer(browser, { name: 'Shell', wsPort, webPort, world: 'wheel', viewport: SIDE, touch: true, dpr: 1 });
  A.page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200)));
  await H.enterWorld(A);
  const stop = H.keepAlive(A);
  let B = null;
  try {
    await H.waitFor(A, (S) => (S._zoneLoading ? null : S.currentZone), (z) => z === 'wheel', { label: 'the Wheel', timeout: 60000 }).catch(() => null);
    const me = await H.readState(A, (S) => S.myId);
    await H.grant(wsPort, me, 'item', { invKey: 'wood_pine_log', count: 5 });
    await H.grant(wsPort, me, 'item', { invKey: 'ore_copper_ore', count: 2 });
    const inv = await H.waitFor(A, (S) => (S.rpg && S.rpg.inventory) || {}, (i) => i.wood_pine_log >= 5 && i.ore_copper_ore >= 2, { label: 'the granted items' }).catch(() => null);
    const caps = await H.readState(A, (S) => !!(S._serverCaps && S._serverCaps.store));
    rec.ok('setup: in the Wheel, five logs and two ores in the bag, the worker runs the store', !!inv && caps, { caps, inv: inv && { logs: inv.wood_pine_log, ore: inv.ore_copper_ore } });
    if (!inv || !caps) return;

    /* ── 1. sideways ── */
    const opened = await openSell(A, 'wood_pine_log', 5);
    await A.page.waitForTimeout(700);
    let m = await measure(A);
    await shot(A, 'side');
    rec.ok('1a sideways: the card opens on its Sell sheet in the shell, two columns', opened && m && m.mode === 'columns', m && { mode: m.mode, card: m.card });
    rec.ok('1b sideways: the price field, Put it up and Back wholly on the screen (the review: the field ran to y 400 of 390)',
      !!m && onScreen(m.price, m) && onScreen(m.put, m) && onScreen(m.back, m) && onScreen(m.card, m), m && { price: m.price, put: m.put, back: m.back, card: m.card, vh: m.vh });
    rec.ok('1c sideways: the field and both actions 44 px tall, each the topmost thing under its middle',
      !!m && m.price && m.price.h >= 44 && m.put.h >= 44 && m.back.h >= 44 && m.price.onTop && m.put.onTop && m.back.onTop, m && { price: m.price, put: m.put, back: m.back });
    rec.ok('1d sideways: how many on the left (its steppers 44 px), the price on the right',
      !!m && !!m.qty && m.qty.h >= 44 && m.qty.r <= m.price.l, m && { qty: m.qty, price: m.price });
    /* v2.3.7340 (the audit): All was 31 x 44, under the floor; the card was
       540 x 313 with ~110 px blank above the actions (the review's ~210) */
    rec.ok('1e sideways: All at the 44 px floor both ways; the card no taller than 260 px',
      !!m && !!m.all && m.all.w >= 44 && m.all.h >= 44 && m.card.h <= 260, m && { all: m.all, card: m.card });

    /* ── 2. the price field tapped: the bar ── */
    await A.page.tap('[data-item-card] [data-sell-price]');
    await A.page.waitForTimeout(600);
    m = await measure(A);
    await shot(A, 'bar');
    rec.ok('2a typing: the card is the keyboard bar', !!m && m.mode === 'keyboard', m && m.mode);
    rec.ok(`2b the bar at the top, inside the ${KEYBOARD_LEAVES} px a keyboard leaves`,
      !!m && m.card && m.card.t >= 0 && m.card.b <= KEYBOARD_LEAVES, m && m.card);
    rec.ok('2c the bar holds the field, Put it up and Back, each 44 px and on top',
      !!m && m.price && m.put && m.back && [m.price, m.put, m.back].every((b) => b.h >= 44 && b.t >= m.card.t && b.b <= m.card.b && b.onTop), m && { price: m.price, put: m.put, back: m.back });
    rec.ok('2e the bar is ONE row (no "How many", no terms: at most a 44 px row, its frame and a refusal line)',
      !!m && m.card && m.card.h <= 44 + 12 + 2 + 18 && !m.qtyShown, m && { h: m.card && m.card.h, qtyShown: m.qtyShown });
    rec.ok('2d the field kept its focus as the card turned into the bar (the keyboard would stay up)', !!m && m.focused, m && m.focused);

    /* ── 3. a price typed, Back in the bar, then Sell, a price and Put it up in the bar ── */
    await A.page.keyboard.type('7');
    await A.page.waitForTimeout(300);
    await A.page.tap('[data-item-card] [data-sell-back]');
    await A.page.waitForTimeout(700);
    m = await measure(A);
    /* v2.3.7340 (the audit): columns only with something in the right slot;
       the plain card (nothing there) is stacked, beside its tile */
    rec.ok('3a Back in the bar: the sheet closes, the card stays, its own actions at its foot (Sell among them); columns only with something on the right',
      !!m && !m.price && m.mode === (m.bFull ? 'columns' : 'stacked') && m.sell, m && { mode: m.mode, bFull: m.bFull, foot: m.foot, card: m.card });
    await A.page.tap('[data-item-card] [data-shell-foot] [data-item-sell]').catch(() => {});
    await A.page.waitForSelector('[data-item-card] [data-sell-price]', { state: 'attached', timeout: 8000 }).catch(() => {});
    m = await measure(A);
    rec.ok('3a2 Back cleared the "7" typed before it (it once listed at 712): the field empty again', !!m && m.priceVal === '', m && m.priceVal);
    await A.page.tap('[data-item-card] [data-sell-price]');
    await A.page.waitForTimeout(400);
    await A.page.keyboard.type('12');
    await A.page.waitForTimeout(300);
    const before = await H.readState(A, (S) => ((S.rpg && S.rpg.inventory) || {}).wood_pine_log || 0);
    m = await measure(A);
    rec.ok('3b Sell from the foot opens the sheet again; the price typed in the bar', !!m && m.mode === 'keyboard' && m.focused, m && { mode: m.mode, focused: m.focused });
    await A.page.tap('[data-item-card] [data-sell-put]');
    const after = await H.waitFor(A, (S) => ({ logs: ((S.rpg && S.rpg.inventory) || {}).wood_pine_log || 0 }), (x) => x.logs < before, { label: 'the log listed', timeout: 15000 }).catch(() => null);
    const end = await measure(A);
    rec.ok('3c Put it up pressed in the bar sends the listing (a log leaves the bag, or the store\'s answer is on the card)',
      !!after || !!(end && end.err), { before, after, err: end && end.err, cardOpen: !!end });
    await A.page.evaluate(() => { try { window._itemDetailBus.close(); } catch (e) { /* none */ } });
    await A.page.waitForTimeout(300);

    /* ── 4. upright ── */
    await A.page.setViewportSize(UP);
    await A.page.waitForTimeout(1500);
    const opened2 = await openSell(A, 'ore_copper_ore', 2);
    await A.page.waitForTimeout(700);
    m = await measure(A);
    await shot(A, 'up');
    rec.ok('4a upright: the card stacked', opened2 && !!m && m.mode === 'stacked', m && m.mode);
    rec.ok('4b upright: the price field, Put it up and Back on the screen, 44 px, on top',
      !!m && [m.price, m.put, m.back].every((b) => onScreen(b, m) && b.h >= 44 && b.onTop), m && { price: m.price, put: m.put, back: m.back, vh: m.vh });

    /* ── 5. a tap inside never closes it ── */
    await A.page.tap('[data-item-card] [data-shell-title]').catch(() => {});
    await A.page.waitForTimeout(400);
    const still = await A.page.evaluate(() => !!(window._itemDetailBus && window._itemDetailBus.state.open));
    rec.ok('5a a tap on the card\'s own header keeps it open', still, still);
    rec.ok('5b no page errors', errs.length === 0, errs.slice(0, 5));
    await A.page.evaluate(() => { try { window._itemDetailBus.close(); } catch (e) { /* none */ } });

    /* ── 6. ?shell=0: the card as it was ── */
    B = await H.newPlayer(browser, { name: 'NoShell', wsPort, webPort, world: 'wheel', viewport: SIDE, touch: true, dpr: 1, guest: true, query: 'shell=0' });
    B.page.on('pageerror', (e) => errs.push('B: ' + String(e && e.message || e).slice(0, 200)));
    await H.enterWorld(B);
    const bId = await H.readState(B, (S) => S.myId);
    await H.grant(wsPort, bId, 'item', { invKey: 'wood_pine_log', count: 2 });
    await H.waitFor(B, (S) => ((S.rpg && S.rpg.inventory) || {}).wood_pine_log || 0, (n) => n >= 2, { label: 'B\'s logs' }).catch(() => null);
    await B.page.evaluate(() => { window._itemDetailBus.open({ kind: 'inventory', key: 'wood_pine_log', count: 2, flow: 'sell' }); });
    await B.page.waitForSelector('[data-item-card] input[type="number"]', { state: 'attached', timeout: 15000 }).catch(() => {});
    const old = await B.page.evaluate(() => {
      const card = document.querySelector('[data-item-card]');
      return card ? { shell: card.hasAttribute('data-shell'), field: !!card.querySelector('input[type="number"]'), x: !!card.querySelector('[data-key="Esc"][data-key-at="inline"]') } : null;
    });
    rec.ok('6a ?shell=0: the card as it was (no shell; its price field and its inline X inside the card)', !!old && !old.shell && old.field && old.x, old);
    rec.ok('6b no page errors on the second phone', errs.length === 0, errs.slice(0, 5));
  } finally {
    stop();
    if (B) await B.ctx.close().catch(() => {});
    await A.ctx.close().catch(() => {});
  }
}
