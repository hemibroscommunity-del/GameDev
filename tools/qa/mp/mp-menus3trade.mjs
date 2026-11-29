/* ═══ v2.3.6874: THE COUNTER'S TRADE AT DIEGO, PLAYED (card MN step 14) ═══
 *
 * The owner's Counter (docs/design/menus3/; the card's Decided 6): Diego's
 * window opens the new panel as the Counter, in Trade; the header tabs Sell
 * and Buy back; a tap selects; "All common" only fills; one commit sends
 * today's requests one after another, the worker settling each; a Rare opens
 * the review first.
 *
 *   1. UPRIGHT (390 x 844, touch), a character with copper ore, slime
 *      remains and a Rare Iron Essence on the worker's file (the admin
 *      grant): his door's call (`shopBus.setOpen(true)`, what his tap and a
 *      quest's step call) opens the Counter, NOT his drawer; "Diego · Trade"
 *      with the gold; nothing chosen until a tap; "All common" fills the ore
 *      and the remains, not the Rare, and sells nothing; the picker on the
 *      ore (5 of 7); the worker's total; "Sell" sells both (the bag and the
 *      purse are the worker's, the purse moved by the total shown); the Rare
 *      alone opens the review (Back sells nothing; the review's commit sells
 *      it); Buy back lists his pile (what was just sold) and a purchase from
 *      it lands; every tappable thing 44+; the X closes it;
 *   2. SIDEWAYS (844 x 390): the drawer 40% on the right, the Counter in it,
 *      every tappable thing 44+;
 *   3. A COMPUTER (1280 x 800, `wide: true`): the drawer; Esc closes it;
 *      then `?menus3=0`: the same call opens TODAY's drawer.
 *
 * Measured from OUTSIDE the game (this test's evaluate).  Pictures
 * (deviceScaleFactor 1): tools/qa/out/menus3trade-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const ESS = 'essence_rare_iron';

const box = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null; }, sel);
const pstate = (P) => P.page.evaluate(() => { const s = window.__btMenus3.panelState(); return { open: s.open, menu: s.menu, section: s.section, station: s.station ? s.station.id : null }; });
const small = (P) => P.page.evaluate(() => Array.from(document.querySelectorAll('[data-menus3-panel] button, [data-menus3-panel] a')).map((el) => { const r = el.getBoundingClientRect(); return { t: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((b) => b.w > 0 && (b.w < 44 || b.h < 44)));
const bag = (P) => H.readState(P, (S) => { const R = S.rpg || {}; const I = R.inventory || {}; return { ore: I.ore_copper_ore || 0, slime: I['slime-remnants'] || 0, ess: I.essence_rare_iron || 0, coins: R.coins || 0 }; });
const attr = (P, sel, a) => P.page.evaluate(([s, n]) => { const el = document.querySelector(s); return el ? el.getAttribute(n) : null; }, [sel, a]);
const tile = (k) => `[data-menus3-trade-tile="${k}"]`;

async function tap(P, sel, touch) {
  await P.page.evaluate((s) => { const el = document.querySelector(s); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, sel).catch(() => {});
  await P.page.waitForTimeout(250);
  const b = await box(P, sel);
  if (!b) return false;
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  if (touch) await P.page.touchscreen.tap(x, y); else await P.page.mouse.click(x, y);
  await P.page.waitForTimeout(500);
  return true;
}
async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'menus3trade-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!(window.__btMenus3 && window.__btMenus3.on()), null, { timeout: 30000 }).catch(() => {});
  await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], [data-coach-ring] { visibility: hidden !important; }' }).catch(() => {});
  await P.page.waitForTimeout(1500);
  return true;
}
async function seed(P, wsPort, ore, slime, ess) {
  const me = await H.readState(P, (S) => S.myId);
  await H.devOp(wsPort, 'quests', me, {}).catch(() => null);
  await H.closeNpcDialogue(P).catch(() => {});
  if (ore) await H.grant(wsPort, me, 'item', { invKey: 'ore_copper_ore', count: ore });
  if (slime) await H.grant(wsPort, me, 'item', { invKey: 'slime-remnants', count: slime });
  if (ess) await H.grant(wsPort, me, 'item', { invKey: ESS, count: ess });
  await H.waitFor(P, (S) => { const I = (S.rpg && S.rpg.inventory) || {}; return [I.ore_copper_ore || 0, I['slime-remnants'] || 0, I.essence_rare_iron || 0]; }, (v) => v[0] >= ore && v[1] >= slime && v[2] >= ess, { timeout: 15000, label: 'the seed' }).catch(() => null);
  return me;
}
async function openDiego(P) {
  await P.page.evaluate(() => { window.__broShopBus.setOpen(true); });
  await P.page.waitForSelector('[data-menus3-trade]', { timeout: 10000 }).catch(() => {});
  await P.page.waitForTimeout(800);
  return pstate(P);
}
/* the foot's total, once every chosen thing is priced by the worker */
const priced = (P) => P.page.waitForFunction(() => { const f = document.querySelector('[data-menus3-trade-foot]'); return !!f && f.getAttribute('data-menus3-trade-total') !== ''; }, null, { timeout: 10000 }).then(() => true).catch(() => false);
const lineDone = (P) => P.page.waitForFunction(() => { const el = document.querySelector('[data-menus3-trade-line]'); return !!el && el.getAttribute('data-menus3-trade-line') !== 'working'; }, null, { timeout: 15000 }).catch(() => {});

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. upright ── */
  const P = await H.newPlayer(browser, { name: 'Tradephone', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, query: 'menus3=1' });
  try {
    if (await inWorld(P, rec, 'upright')) {
      const me = await seed(P, wsPort, 7, 10, 1);
      let ps = await openDiego(P);
      rec.ok('upright: Diego\'s door opens the Counter, in Trade', ps.open && ps.section === 'counter' && ps.station === 'diego' && ps.menu === null, ps);
      rec.ok('upright: ...and NOT his drawer', !(await box(P, '[data-shop-panel]')) && (await P.page.evaluate(() => window.__broShopBus.open)) === false, null);
      const title = await P.page.evaluate(() => (document.querySelector('[data-menus3-title]') || {}).textContent || '');
      const b0 = await bag(P);
      const gold = Number(await attr(P, '[data-menus3-gold]', 'data-menus3-gold'));
      rec.ok(`upright: the header says "${title}" with the gold (${gold})`, /Diego/.test(title) && /Trade/.test(title) && gold === b0.coins, { title, gold, b0 });
      const tabs = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-menus3-trade-tab]')).map((e) => e.getAttribute('data-menus3-trade-tab') + ':' + e.textContent).join());
      rec.ok(`upright: the header tabs (${tabs})`, tabs === 'sell:Sell,buyback:Buy back', tabs);
      await P.page.waitForSelector(tile('ore_copper_ore') + '[data-menus3-trade-lit="1"]', { timeout: 10000 }).catch(() => {});
      const lit = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-menus3-trade-tile][data-menus3-trade-lit="1"]')).map((e) => e.getAttribute('data-menus3-trade-tile')).sort().join());
      rec.ok(`upright: what he buys is lit from his own list (${lit})`, /essence_rare_iron/.test(lit) && /ore_copper_ore/.test(lit) && /slime-remnants/.test(lit), lit);
      rec.ok('upright: nothing is chosen until a tap (no quick-tap sale)', (await attr(P, '[data-menus3-trade-foot]', 'data-menus3-trade-foot')) === '0', null);
      /* All common: fills, never sells, never the Rare */
      await tap(P, '[data-menus3-trade-fill="common"]', true);
      await P.page.waitForTimeout(1200);
      const fill = { ore: Number(await attr(P, tile('ore_copper_ore'), 'data-menus3-trade-chosen')), slime: Number(await attr(P, tile('slime-remnants'), 'data-menus3-trade-chosen')), ess: Number(await attr(P, tile(ESS), 'data-menus3-trade-chosen')) };
      const bF = await bag(P);
      rec.ok('upright: "All common" fills the ore and the remains, each its stack, not the Rare, and sells nothing', fill.ore === 7 && fill.slime === 10 && fill.ess === 0 && bF.ore === b0.ore && bF.slime === b0.slime && bF.coins === b0.coins, { fill, bF });
      /* the ore into the picker (a second tap), 5 of 7 */
      await tap(P, tile('ore_copper_ore'), true);
      const cap = Number(await attr(P, '[data-menus3-qty-n]', 'data-menus3-qty-cap'));
      await tap(P, '[data-menus3-qty="minus"]', true);
      await tap(P, '[data-menus3-qty="minus"]', true);
      const n = Number(await attr(P, tile('ore_copper_ore'), 'data-menus3-trade-chosen'));
      rec.ok(`upright: the picker on the ore: cap ${cap}, minus twice ${n}`, cap === 7 && n === 5, { cap, n });
      const ok = await priced(P);
      const total = Number(await attr(P, '[data-menus3-trade-foot]', 'data-menus3-trade-total'));
      const go = await P.page.evaluate(() => (document.querySelector('[data-menus3-trade-go]') || {}).textContent || '');
      rec.ok(`upright: the worker's total (${total}), one commit "${go}"`, ok && total > 0 && go.indexOf('Sell 15 for ' + total.toLocaleString()) === 0, { total, go });
      const sm = await small(P);
      rec.ok('upright: every tappable thing 44 x 44 or more', sm.length === 0, sm);
      await shot(P, 'upright-sell');
      await tap(P, '[data-menus3-trade-go]', true);
      const b1 = await H.waitFor(P, (S) => { const I = (S.rpg && S.rpg.inventory) || {}; return { ore: I.ore_copper_ore || 0, slime: I['slime-remnants'] || 0, coins: (S.rpg || {}).coins || 0 }; }, (v) => v.ore === b0.ore - 5 && v.slime === b0.slime - 10, { timeout: 20000, label: 'sold both' }).catch(() => null);
      await lineDone(P);
      const line = await attr(P, '[data-menus3-trade-line]', 'data-menus3-trade-line');
      rec.ok('upright: one commit sold both, one after another (the worker\'s bag), the purse up by the total shown, "Sold 2 of 2"', !!b1 && b1.coins === b0.coins + total && line === 'done', { b0, b1, total, line });
      await shot(P, 'upright-sold');
      /* the Rare: the review first */
      await tap(P, tile(ESS), true);
      await priced(P);
      await tap(P, '[data-menus3-trade-go]', true);
      const why = await attr(P, '[data-menus3-trade-review]', 'data-menus3-trade-review');
      rec.ok(`upright: a Rare opens the review first (${why})`, !!why && why.split(',').indexOf('rare') >= 0, why);
      await shot(P, 'upright-review');
      await tap(P, '[data-menus3-trade-back]', true);
      await P.page.waitForTimeout(800);
      rec.ok('upright: Back sells nothing', (await bag(P)).ess === 1 && !(await box(P, '[data-menus3-trade-review]')), null);
      await tap(P, '[data-menus3-trade-go]', true);
      await tap(P, '[data-menus3-trade-confirm]', true);
      const b2 = await H.waitFor(P, (S) => ((S.rpg && S.rpg.inventory) || {}).essence_rare_iron || 0, (v) => v === 0, { timeout: 15000, label: 'the Rare sold' }).catch(() => null);
      rec.ok('upright: the review\'s commit sells it', b2 === 0, b2);
      /* v2.3.6874 (sitting 77's hold): a DOUBLE TAP on Sell with a Rare chosen opens the review and sells nothing */
      await lineDone(P);
      await H.grant(wsPort, me, 'item', { invKey: 'essence_rare_iron', count: 1 });
      await H.waitFor(P, (S) => ((S.rpg && S.rpg.inventory) || {}).essence_rare_iron || 0, (v) => v === 1, { timeout: 15000, label: 'a second Rare' }).catch(() => null);
      await P.page.waitForSelector(tile(ESS) + '[data-menus3-trade-lit="1"]', { timeout: 10000 }).catch(() => {});
      await tap(P, tile(ESS), true);
      await priced(P);
      const gb = await box(P, '[data-menus3-trade-go]');
      if (gb) { await P.page.touchscreen.tap(gb.x + gb.w / 2, gb.y + gb.h / 2); await P.page.waitForTimeout(90); await P.page.touchscreen.tap(gb.x + gb.w / 2, gb.y + gb.h / 2); }
      await P.page.waitForTimeout(1500);
      const dbl = { ess: (await bag(P)).ess, review: await attr(P, '[data-menus3-trade-review]', 'data-menus3-trade-review') };
      rec.ok('upright: a double tap on Sell with a Rare chosen opens the review and sells NOTHING', !!gb && dbl.ess === 1 && !!dbl.review, dbl);
      await tap(P, '[data-menus3-trade-confirm="1"]', true);
      const b2b = await H.waitFor(P, (S) => ((S.rpg && S.rpg.inventory) || {}).essence_rare_iron || 0, (v) => v === 0, { timeout: 15000, label: 'the second Rare sold' }).catch(() => null);
      rec.ok('upright: ...a separate tap on the armed commit sells it', b2b === 0, b2b);
      /* v2.3.6874 (sitting 77's hold): a SLOW quote while the picker moves: the total is the worker's for the count shown */
      await lineDone(P);
      await P.page.evaluate(() => {
        const bus = window.__broShopBus; window.__qaQuotes = [];
        bus.__qaSet = bus.setQuote;
        bus.setQuote = function (q) { window.__qaQuotes.push(q); setTimeout(() => bus.__qaSet.call(bus, q), 2500); };
      });
      const oreNow = (await bag(P)).ore;
      await tap(P, tile('ore_copper_ore'), true);
      await tap(P, '[data-menus3-qty="minus"]', true);
      const want = Number(await attr(P, tile('ore_copper_ore'), 'data-menus3-trade-chosen'));
      await P.page.waitForTimeout(7000);
      const slow = await P.page.evaluate((n) => {
        const f = document.querySelector('[data-menus3-trade-foot]');
        const a = (window.__qaQuotes || []).filter((q) => q && q.key === 'ore_copper_ore' && q.qty === n).pop();
        return { total: f ? f.getAttribute('data-menus3-trade-total') : null, theirs: a ? a.total : null, asked: (window.__qaQuotes || []).length, go: (document.querySelector('[data-menus3-trade-go]') || {}).textContent || '' };
      }, want);
      await P.page.evaluate(() => { const bus = window.__broShopBus; bus.setQuote = bus.__qaSet; delete bus.__qaSet; });
      rec.ok(`upright: a slow price while the picker moved (${oreNow} then ${want}): the total is the worker's answer for ${want}`, want === oreNow - 1 && slow.theirs !== null && String(slow.theirs) === slow.total && slow.go.indexOf('Sell ' + want + ' ') === 0, slow);
      const b5 = await bag(P);
      await tap(P, '[data-menus3-trade-go]', true);
      const b6 = await H.waitFor(P, (S) => { const R = S.rpg || {}; return { ore: (R.inventory || {}).ore_copper_ore || 0, coins: R.coins || 0 }; }, (v) => v.ore === b5.ore - want, { timeout: 15000, label: 'sold the count shown' }).catch(() => null);
      rec.ok('upright: ...and the commit sells that count for that total', !!b6 && b6.coins === b5.coins + Number(slow.total), { b5, b6, total: slow.total });
      /* Buy back: his pile holds what was sold; one ore bought back */
      await lineDone(P);
      await tap(P, '[data-menus3-trade-tab="buyback"]', true);
      await P.page.waitForSelector(tile('ore_copper_ore'), { timeout: 8000 }).catch(() => {});
      const shelf = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-menus3-trade-tile]')).map((e) => e.getAttribute('data-menus3-trade-tile')).join());
      rec.ok(`upright: Buy back is his shelf: the tools, then his pile (${shelf})`, /mining_pickaxe/.test(shelf) && /ore_copper_ore/.test(shelf) && shelf.indexOf('mining_pickaxe') < shelf.indexOf('ore_copper_ore'), shelf);
      const b3 = await bag(P);
      await tap(P, tile('ore_copper_ore'), true);
      const chosen = Number(await attr(P, tile('ore_copper_ore'), 'data-menus3-trade-chosen'));
      await priced(P);
      const price = Number(await attr(P, '[data-menus3-trade-foot]', 'data-menus3-trade-total'));
      rec.ok(`upright: a buy starts at one, priced by the worker (${price})`, chosen === 1 && price > 0, { chosen, price });
      await shot(P, 'upright-buyback');
      await tap(P, '[data-menus3-trade-go]', true);
      const b4 = await H.waitFor(P, (S) => { const R = S.rpg || {}; return { ore: (R.inventory || {}).ore_copper_ore || 0, coins: R.coins || 0 }; }, (v) => v.ore === b3.ore + 1, { timeout: 15000, label: 'bought one' }).catch(() => null);
      rec.ok('upright: the purchase lands, the purse down by its price', !!b4 && b4.coins === b3.coins - price, { b3, b4, price });
      const sm2 = await small(P);
      rec.ok('upright: Buy back, every tappable thing 44 x 44 or more', sm2.length === 0, sm2);
      await tap(P, '[data-menus3-x]', true);
      rec.ok('upright: the X closes the Counter', (await pstate(P)).open === false, null);
    }
  } finally { await P.page.context().close().catch(() => {}); }

  /* ── 2. sideways ── */
  const S2 = await H.newPlayer(browser, { name: 'Tradeside', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, query: 'menus3=1' });
  try {
    if (await inWorld(S2, rec, 'sideways')) {
      await seed(S2, wsPort, 3, 0, 0);
      const ps = await openDiego(S2);
      const pb = await box(S2, '[data-menus3-panel]');
      rec.ok('sideways: the drawer, 40% wide on the right, the Counter in it', ps.open && ps.station === 'diego' && !!pb && Math.abs(pb.w - Math.round(844 * 0.4)) <= 3 && Math.abs(pb.x + pb.w - 844) <= 3, { ps, pb });
      await S2.page.waitForSelector(tile('ore_copper_ore') + '[data-menus3-trade-lit="1"]', { timeout: 10000 }).catch(() => {});
      await tap(S2, tile('ore_copper_ore'), true);
      const sm = await small(S2);
      rec.ok('sideways: every tappable thing 44 x 44 or more', sm.length === 0, sm);
      await shot(S2, 'sideways');
    }
  } finally { await S2.page.context().close().catch(() => {}); }

  /* ── 3. a computer ── */
  const D = await H.newPlayer(browser, { name: 'Tradedesk', wsPort, webPort, world: 'wheel', viewport: { width: 1280, height: 800 }, wide: true, query: 'menus3=1' });
  try {
    if (await inWorld(D, rec, 'computer')) {
      const ps = await openDiego(D);
      rec.ok('computer: the drawer, the Counter in it', ps.open && ps.station === 'diego' && (await attr(D, '[data-menus3-panel]', 'data-menus3-panel')) === 'drawer', ps);
      await shot(D, 'computer');
      await D.page.keyboard.press('Escape');
      await D.page.waitForTimeout(500);
      rec.ok('computer: Esc closes it', (await pstate(D)).open === false, null);
      const u = new URL(D.page.url()); u.searchParams.set('menus3', '0');
      await D.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      await D.page.waitForFunction(() => !!(window.__broShopBus && window.__broDashPanelBus), null, { timeout: 60000 }).catch(() => {});
      await H.enterWorld(D).catch(() => {});
      await D.page.waitForTimeout(2500);
      await D.page.evaluate(() => { window.__broShopBus.setOpen(true); });
      const old = await D.page.waitForSelector('[data-shop-panel]', { timeout: 10000 }).then(() => true).catch(() => false);
      rec.ok('computer, ?menus3=0: the same call opens today\'s drawer', old && !(await box(D, '[data-menus3-panel]')), old);
    }
  } finally { await D.page.context().close().catch(() => {}); }
}
