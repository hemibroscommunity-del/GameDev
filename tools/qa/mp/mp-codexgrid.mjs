/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX, PLAYED (card OG part 18; dash/CodexGrid.jsx) ═══
 *
 * The owner, 2026-12-01, with the wireframe v9.5: "Modify the structures of
 * quest and codex to be like this wireframe mockup."  Plays the game's default
 * (`lookDefault`: the former look, `?ui2=0`):
 *   1. UPRIGHT (390 x 844, touch), seven monsters met and two not: five folder
 *      tabs; six tiles and a pager "1 / 2"; NOTHING SCROLLS (the root, the
 *      grid and the card: scrollHeight <= clientHeight) and every tile, chip
 *      and the pager lie inside the card or grid they belong to;
 *   2. a met monster's LOOT TABLE: four chips, its pager "1/2"; a chip opens
 *      the item on Items, Back returns to the monster; an item's source opens
 *      its monster; a monster not met: "???", no loot;
 *   3. Townsfolk, Gather, Items: each six tiles, a card, nothing scrolling;
 *   4. More opens today's monster page, its "‹ All" back to the grid;
 *   5. SIDEWAYS (844 x 390): the tabs and the grid drawn (the card may scroll);
 *   6. THROWN (`?cxgrid=0`): today's Codex, its nine cards, and no grid.
 * Pictures (deviceScaleFactor 1): tools/qa/out/codexgrid-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const UNMET = ['lurkling', 'dewdrop'];
const KINDS = ['snowling', 'gobling', 'mumling', 'pebbling', 'sparklet', 'finling', 'wisplet', 'lurkling', 'dewdrop'];

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'codexgrid-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const root = q('[data-codex-grid]');
  if (!root) return null;
  const card = q('[data-cx-card]');
  const left = q('[data-cx-left]');
  const scrolls = (el) => !!el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
  const inside = (box, els) => { if (!box) return false; const b = box.getBoundingClientRect(); return els.every((el) => { const r = el.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1; }); };
  const tiles = Array.from(document.querySelectorAll('[data-cx-tile]'));
  const chips = Array.from(document.querySelectorAll('[data-cx-chips] > button'));
  const r = root.getBoundingClientRect();
  return {
    tab: root.getAttribute('data-codex-grid'),
    tabs: Array.from(document.querySelectorAll('[data-cx-tab]')).map((el) => el.getAttribute('data-cx-tab')),
    tiles: tiles.length, pager: (q('[data-cx-pager]') || {}).getAttribute ? q('[data-cx-pager]').getAttribute('data-cx-pager') : null,
    card: card ? card.getAttribute('data-cx-card') : null, known: card ? card.getAttribute('data-cx-known') : null,
    name: (q('[data-cx-name]') || {}).textContent || '',
    chips: chips.length, chipPager: q('[data-cx-chip-pager]') ? q('[data-cx-chip-pager]').getAttribute('data-cx-chip-pager') : null,
    back: !!q('[data-cx-back]'),
    scroll: { root: scrolls(root), card: scrolls(card), left: scrolls(left) },
    fits: inside(left, tiles.concat(q('[data-cx-pager]') ? [q('[data-cx-pager]')] : [])) && inside(card, chips),
    onScreen: r.top >= 0 && r.bottom <= innerHeight + 1 && r.height > 120,
    h: Math.round(r.height),
  };
});

async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
const openCodex = async (P) => {
  await P.page.evaluate(() => { try { window.__broDashPanelBus.open('encyclopedia'); } catch (e) { /* none */ } });
  await P.page.waitForTimeout(1200);
};
const flat = (rec, who, v) => {
  rec.ok(`${who}: nothing scrolls ${JSON.stringify(v && v.scroll)}`, !!v && !v.scroll.root && !v.scroll.card && !v.scroll.left, v);
  rec.ok(`${who}: every tile, chip and the pager inside their box, the Codex on screen (${v && v.h} px)`, !!v && v.fits && v.onScreen, v);
};

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Codexgrid', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  try {
    if (!(await inWorld(P, rec, 'upright'))) return;
    const me = await H.readState(P, (S) => S.myId);
    for (const k of KINDS) if (!UNMET.includes(k)) await H.devOp(wsPort, 'codex', me, { kind: k, n: 3, n2: 0 }).catch(() => null);
    await P.page.waitForTimeout(1200);
    await H.unfoldBand(P);
    await openCodex(P);
    let v = await look(P);
    for (let t = 0; t < 8000 && !v; t += 500) { await P.page.waitForTimeout(500); v = await look(P); }   /* the panel is a lazy import */
    if (!v) { await shot(P, 'nogrid'); rec.ok('debug: what the band shows', false, await P.page.evaluate(() => ({ cx: !!document.querySelector('[data-cx-grid]'), panel: document.querySelector('[data-dash-panel]') && document.querySelector('[data-dash-panel]').getAttribute('data-dash-panel'), nav: (window.__broDashPanelBus.state || {}).stack }))); }
    rec.ok('the Codex is the zero-scroll grid ' + JSON.stringify(v && v.tabs), !!v && JSON.stringify(v.tabs) === '["monsters","bestiary","folk","gather","items"]', v);
    if (!v) return;
    rec.ok(`six tiles, the pager ${v.pager}, a met monster's card (${v.name})`, v.tiles === 6 && v.pager === '1 / 2' && v.known === '1', v);
    rec.ok(`its LOOT TABLE: four chips, its pager ${v.chipPager}`, v.chips === 4 && v.chipPager === '1', v);
    flat(rec, 'Monsters', v);
    await shot(P, 'monsters');
    await click(P, '[data-cx-tab="bestiary"]');
    await click(P, '[data-bestiary-card="M000"]');
    rec.ok('The Bestiary has a separate illustrated page for the first field monster',
      await P.page.locator('[data-bestiary-entry="M000"] .bt-be-art').isVisible());
    await click(P, '[data-cx-tab="monsters"]');
    /* a loot chip opens its item; Back returns */
    const from = v.card;
    await click(P, '[data-cx-drop]:nth-of-type(3)');
    await P.page.waitForTimeout(600);
    v = await look(P);
    rec.ok(`a loot chip opens its item on Items (${v && v.name}), Back shown`, !!v && v.tab === 'items' && v.back && v.chips > 0, v);
    flat(rec, 'Items', v);
    await shot(P, 'item');
    await click(P, '[data-cx-back]');
    await P.page.waitForTimeout(500);
    v = await look(P);
    rec.ok('Back: the monster again', !!v && v.tab === 'monsters' && v.card === from && !v.back, v);
    /* an item's source opens its monster */
    await click(P, '[data-cx-drop]:nth-of-type(1)');
    await P.page.waitForTimeout(500);
    await click(P, '[data-cx-source]');
    await P.page.waitForTimeout(500);
    v = await look(P);
    rec.ok(`an item's source opens its monster (${v && v.name})`, !!v && v.tab === 'monsters' && v.back, v);
    /* a monster not met: the second page */
    await click(P, '[data-cx-tab="items"]'); await click(P, '[data-cx-tab="monsters"]');
    await P.page.waitForTimeout(300);
    await click(P, '[data-cx-pager] button:last-of-type');
    await P.page.waitForTimeout(500);
    await click(P, '[data-cx-tile="lurkling"]');
    await P.page.waitForTimeout(500);
    v = await look(P);
    rec.ok(`a monster not met: "${v && v.name}", no loot`, !!v && v.known === '0' && v.name === '???' && v.chips === 0 && v.pager === '2 / 2', v);
    flat(rec, 'Monsters page 2', v);
    await shot(P, 'unmet');
    for (const t of ['folk', 'gather', 'items']) {
      await click(P, `[data-cx-tab="${t}"]`);
      await P.page.waitForTimeout(800);
      v = await look(P);
      rec.ok(`${t}: six tiles and a card (${v && v.name}, ${v && v.pager})`, !!v && v.tab === t && v.tiles === 6 && !!v.card, v);
      flat(rec, t, v);
      await shot(P, t);
      /* v2.3.6939 (card OG part 19): a townsperson's Quests opens the Quests tab ON their quest */
      if (t === 'folk' && await P.page.evaluate(() => !!document.querySelector('[data-cx-quests]'))) {
        const who = v.name;
        await click(P, '[data-cx-quests]');
        await P.page.waitForSelector('[data-quests-page="cards"] [data-quest-card]', { timeout: 8000 }).catch(() => {});
        const qo = await P.page.evaluate(() => { const r = document.querySelector('[data-quests-page]'); const sub = document.querySelector('[data-quest-card-sub]'); return { open: r && r.dataset.questOpen, view: r && r.dataset.questView, sub: sub ? sub.textContent.trim() : '' }; });
        rec.ok(`folk: ${who}'s Quests opens their quest (${qo.view} ${qo.open}, "${qo.sub}")`, !!qo.open && qo.sub.indexOf(who) === 0, qo);
        await shot(P, 'folk-quest');
        await openCodex(P);
        for (let w = 0; w < 6000 && !(await look(P)); w += 500) await P.page.waitForTimeout(500);
      }
    }
    /* More: today's monster page, its All back here */
    await click(P, '[data-cx-tab="monsters"]');
    await P.page.waitForTimeout(500);
    await click(P, '[data-cx-pager] button:first-of-type');   /* back to page 1: a met monster */
    await P.page.waitForTimeout(400);
    await click(P, '[data-cx-tile="snowling"]');
    await P.page.waitForTimeout(400);
    await click(P, '[data-cx-full-open]');
    await P.page.waitForTimeout(900);
    const full = await P.page.evaluate(() => { const r = document.querySelector('[data-codex-grid]'); return r ? r.getAttribute('data-codex-grid') : null; });
    rec.ok(`More opens today's whole monster page (${full})`, full === 'full', full);
    await shot(P, 'full');
    const drops = () => P.page.evaluate(() => {
      const page = document.querySelector('[data-cx-page]');
      const ids = [...page.querySelectorAll('[data-cx-drop]')].map((r) => r.dataset.cxDrop);
      return { ids, next: !!page.querySelector('[data-cx-drop-page] button:last-child:not(:disabled)'),
        chances: page.querySelectorAll('[data-cx-pct]').length, fits: page.scrollHeight <= page.clientHeight + 1 };
    });
    const first = await drops();
    rec.ok('The first four drops have their chances and fit', first.ids.length === 4 && first.chances === 4 && first.fits, first);
    if (first.next) {
      await click(P, '[data-cx-drop-page] button:last-child');
      const second = await drops();
      rec.ok('Next shows the next items', second.ids.length > 0 && !second.ids.some((id) => first.ids.includes(id)), second);
      await click(P, '[data-cx-drop]');
      await click(P, '[data-cx-item-close]');
      const back = await drops();
      rec.ok('Closing the item keeps the current page', back.ids.join() === second.ids.join(), back);
    }
    const all = await P.page.evaluate(() => { const b = Array.from(document.querySelectorAll('[data-codex-grid="full"] button')).find((x) => /All/.test(x.textContent || '') || /All/.test(x.getAttribute('aria-label') || '')); if (!b) return false; b.click(); return true; });
    await P.page.waitForTimeout(700);
    v = await look(P);
    rec.ok('its "All" comes back to the grid', all && !!v && v.tab === 'monsters', { all, v });
    /* sideways */
    await P.page.setViewportSize({ width: 844, height: 390 });
    await P.page.waitForTimeout(1800);
    await H.unfoldBand(P).catch(() => {});
    await openCodex(P);
    v = await look(P);
    rec.ok(`sideways: the tabs and six tiles drawn (${v && v.h} px)`, !!v && v.tabs.length === 5 && v.tiles === 6 && v.h > 60, v);
    await shot(P, 'sideways');
  } finally { await P.ctx?.close?.().catch(() => {}); }
  /* 6. the switch thrown: `?cxgrid=0` keeps today's Codex */
  const Q = await H.newPlayer(browser, { name: 'Codexold', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: 'cxgrid=0' });
  try {
    if (!(await inWorld(Q, rec, '?cxgrid=0'))) return;
    await H.unfoldBand(Q);
    await openCodex(Q);
    let old = null;
    for (let t = 0; t < 8000; t += 500) {
      old = await Q.page.evaluate(() => ({ was: !!document.querySelector('[data-cx-grid]'), grid: !!document.querySelector('[data-codex-grid]') }));
      if (old.was) break;
      await Q.page.waitForTimeout(500);
    }
    rec.ok('?cxgrid=0: today\'s Codex, no zero-scroll grid', !!old && old.was && !old.grid, old);
  } finally { await Q.ctx?.close?.().catch(() => {}); }
}
