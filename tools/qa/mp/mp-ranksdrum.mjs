/* v2.3.7240: keep exercising the previous layout. mp-ringranks covers the default. */
/* ═══ v2.3.6940: THE RANKS DRUM, PLAYED (card OG part 20; dash/RanksDrum.jsx) ═══
 *
 * The owner, about 01:15 UTC 2026-12-02, with the wireframe v9.8: "Build high
 * score mockup like this".  One upright phone (390 x 844, touch) in the
 * world, six more players in by socket, the Ranks tab under the former look:
 *   1. the drum, the five row slots, the pager and YOUR RANK; nothing scrolls,
 *      everything inside the band;
 *   2. a drag on the wheel settles a board on the crest (a board, never a head);
 *   3. ⊞ opens the directory (every board a chip), a chip jumps: that board,
 *      page 1, back on the wheel; ✕ closes it;
 *   4. the pager turns (seven players: two pages) and comes back;
 *   5. YOUR RANK: your place on the board, its tap shows the page that holds you;
 *   6. another player's row opens their sheet; ‹ Ranks returns to the same board
 *      and page.
 * v2.3.6944 (card OG part 24; the owner, 2026-12-02, upright on an iPhone: "The
 * ranks aren't appearing right the category Column labels are too small"):
 *   1c every label the drum draws is readable: a board's name at 13 CSS px or
 *      more as drawn (its font size times the drum's own scale), the group's
 *      heading at 11 or more, and none cut by the band's edge.  The numbers
 *      are printed (the PR's before and after).
 * Run: node tools/qa/mp/run.mjs ranksdrum  (after npm run build) */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'ranksdrum-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function bot(wsPort, room, { id, name }) {
  const ws = new WebSocket(`ws://127.0.0.1:${wsPort}/ws?room=${encodeURIComponent(room)}&rf=1`);
  let synced = null;
  const got = new Promise((res) => { synced = res; });
  ws.onmessage = (ev) => {
    if (typeof ev.data !== 'string' || ev.data.startsWith('{"type":"tick"')) return;
    let m = null;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === 'ping') { try { ws.send(JSON.stringify({ type: 'pong', ts: m.ts })); } catch { /* gone */ } return; }
    if (m.type === 'state_sync') synced(true);
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('bot socket failed')); });
  ws.send(JSON.stringify({ type: 'join', id, name, phrase: 'p-' + id, device: { id: 'dev' + id }, protocolVersion: 2, httpAuth: true, ws: [1, 5],
    data: { x: 1000, y: 1000, d: 'south', z: 'town', name } }));
  const ok = await Promise.race([got, new Promise((r) => setTimeout(() => r(false), 15000))]);
  return { ok, close: () => { try { ws.close(); } catch { /* gone */ } } };
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const root = q('[data-lb-page="drum"]');
  if (!root) return null;
  const scrolls = (el) => !!el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
  const r = root.getBoundingClientRect();
  const inside = (el) => { if (!el) return false; const b = el.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1 && b.left >= r.left - 1 && b.right <= r.right + 1; };
  const rows = Array.from(document.querySelectorAll('[data-drum-row]'));
  const slots = q('[data-drum-rows]') ? q('[data-drum-rows]').children.length : 0;
  const parts = ['[data-drum]', '[data-drum-dir-open]', '[data-drum-pager]', '[data-drum-you]', '[data-drum-head-line], [data-drum-fish]'].map(q);
  return {
    view: root.getAttribute('data-drum-view'), open: root.getAttribute('data-drum-open'),
    rows: rows.length, slots, mine: rows.some((x) => x.getAttribute('data-drum-mine') === '1'),
    page: q('[data-drum-page]') ? Number(q('[data-drum-page]').getAttribute('data-drum-page')) : 0,
    pageWord: (q('[data-drum-page]') || {}).textContent || '',
    you: q('[data-drum-you]') ? Number(q('[data-drum-you]').getAttribute('data-drum-you')) : -1,
    find: q('[data-drum-find]') ? q('[data-drum-find]').getAttribute('data-drum-find') : null,
    head: ((q('[data-drum-head-line]') || q('[data-drum-fish]') || {}).textContent || '').trim(),
    heads: document.querySelectorAll('[data-drum-head]').length, boards: document.querySelectorAll('[data-drum-board]').length,
    dir: !!q('[data-drum-dir]'), chips: document.querySelectorAll('[data-dir-chip]').length,
    here: q('[data-dir-here]') ? q('[data-dir-here]').parentElement.getAttribute('data-dir-chip') : null,
    sheet: !!q('[data-drum-sheet]'),
    scroll: { root: scrolls(root), rows: scrolls(q('[data-drum-rows]')), centre: scrolls(q('[data-drum-centre]')) },
    fits: parts.every(inside), onScreen: r.top >= 0 && r.bottom <= innerHeight + 1 && r.height > 150, h: Math.round(r.height),
    crest: (() => { const c = q('[data-drum-crest]'); if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })(),
  };
});
/* v2.3.6944: each label the drum draws, as drawn: its text box's height on the page
   (a 3D-turned item's projected box) and its glyph size (font size x that box over
   its own unturned height).  Read here, in the test page, never in the game's frame. */
const labels = (P) => P.page.evaluate(() => {
  const drum = document.querySelector('[data-drum]');
  if (!drum) return null;
  const D = drum.getBoundingClientRect();
  const out = [];
  for (const it of drum.querySelectorAll('[data-drum-i]')) {
    const cs = getComputedStyle(it);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) continue;
    const span = it.querySelector('[data-drum-word]') || it.querySelector('span:last-child') || it;
    const b = span.getBoundingClientRect();
    if (b.bottom <= D.top || b.top >= D.bottom || b.height < 0.5) continue;
    const fs = parseFloat(getComputedStyle(span).fontSize) || 0;
    const own = span.offsetHeight || b.height;
    out.push({ word: (span.textContent || '').trim(), head: !!it.getAttribute('data-drum-head'), sel: it.getAttribute('aria-selected') === 'true',
      h: Math.round(b.height * 10) / 10, px: Math.round((fs * b.height / own) * 10) / 10,
      cut: b.top < D.top - 0.5 || b.bottom > D.bottom + 0.5, top: Math.round(b.top - D.top) });
  }
  return { drumH: Math.round(D.height), drumW: Math.round(D.width), out };
});
const settle = async (P, pred, ms = 8000) => {
  let v = await look(P);
  for (let t = 0; t < ms && !(v && pred(v)); t += 400) { await P.page.waitForTimeout(400); v = await look(P); }
  return v;
};

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Drumbro', wsPort, webPort, world: 'wheel', query: 'ui2=0&ranktiles=0', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  const bots = [];
  let stop = null;
  try {
    await H.enterWorld(P);
    const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (BroTown)', !!w, w);
    if (!w) return;
    stop = H.keepAlive(P);
    await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
    const api = `http://127.0.0.1:${wsPort}`;
    const room = await fetch(api + '/api/lobby').then((r) => r.json()).then((j) => (j && j.room) || 'brotown-1').catch(() => 'brotown-1');
    const stamp = Date.now().toString(36);
    for (const name of ['Glorb', 'Waffle', 'Muffin', 'Deed', 'Pickle', 'Turnip']) bots.push(await bot(wsPort, room, { id: 'bp_rd_' + name.toLowerCase() + '_' + stamp, name }));
    rec.ok('six more players are in (guard)', bots.every((b) => b.ok), bots.map((b) => b.ok));
    await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
    await P.page.waitForTimeout(1500);
    await H.unfoldBand(P).catch(() => {});
    await H.dashOpen(P, 'leaderboard').catch(() => {});

    /* ── 1 ── the tab */
    let v = await settle(P, (x) => x.view === 'wheel' && x.boards > 10);
    if (!v) { await shot(P, 'nodrum'); rec.ok('debug: no drum', false, await P.page.evaluate(() => ({ lb: (document.querySelector('[data-lb-page]') || {}).outerHTML ? document.querySelector('[data-lb-page]').getAttribute('data-lb-page') : null }))); return; }
    rec.ok(`1a the drum: ${v.heads} group heads and ${v.boards} boards, open on ${v.open}`, v.heads === 4 && v.boards >= 20 && !!v.open, v);
    rec.ok(`1b nothing scrolls ${JSON.stringify(v.scroll)}, the wheel, ⊞, the head, the pager and YOUR RANK inside the band (${v.h} px)`,
      !v.scroll.root && !v.scroll.rows && !v.scroll.centre && v.fits && v.onScreen, v);
    await shot(P, 'wheel');
    {
      const L = await labels(P);
      const words = (L && L.out) || [];
      const sel = words.find((x) => x.sel);
      const bad = words.filter((x) => x.cut || x.px < (x.head ? 11 : 13) || (!x.head && sel && !x.sel && x.px < sel.px * 0.85 - 0.05));
      console.log('[ranksdrum] labels (drum ' + (L && L.drumW) + ' x ' + (L && L.drumH) + ' px): '
        + words.map((x) => `${x.word}${x.sel ? '*' : ''} ${x.px}px/h${x.h}${x.cut ? ' CUT' : ''}`).join(', '));
      rec.ok(`1c every drum label readable: ${words.length} drawn, none under the floor (13 px, a heading 11; a neighbour 85% of the chosen) or cut by the band${bad.length ? ' — ' + bad.map((x) => x.word + ' ' + x.px + 'px' + (x.cut ? ' cut' : '')).join(', ') : ''}`,
        words.length >= 4 && !!sel && !bad.length, L);
    }

    /* ── 2 ── a drag on the wheel */
    const from = v.open;
    const c = v.crest;
    await P.page.mouse.move(c.x, c.y + 4);
    await P.page.mouse.down();
    for (let i = 1; i <= 8; i++) { await P.page.mouse.move(c.x, c.y + 4 - i * 9); await P.page.waitForTimeout(30); }
    await P.page.mouse.up();
    v = await settle(P, (x) => x.open !== from, 3000);
    rec.ok(`2 a drag settles another board on the crest (${from} -> ${v && v.open}), never a head`, !!v && v.open !== from && v.view === 'wheel', v);

    /* ── 3 ── the directory, a chip's jump, ✕ */
    await click(P, '[data-drum-dir-open]');
    v = await settle(P, (x) => x.dir, 3000);
    rec.ok(`3a ⊞ opens the directory: ${v && v.chips} chips, the board showing marked (${v && v.here})`, !!v && v.dir && v.chips === v.boards && v.here === v.open, v);
    await shot(P, 'directory');
    await click(P, '[data-dir-chip="combat"]');
    v = await settle(P, (x) => !x.dir && x.open === 'combat', 3000);
    rec.ok(`3b a chip jumps: Level on the wheel, page 1 ("${v && v.head}")`, !!v && !v.dir && v.open === 'combat' && v.page === 1 && /LEVEL|Level/.test(v.head), v);
    await click(P, '[data-drum-dir-open]');
    await settle(P, (x) => x.dir, 3000);
    await click(P, '[data-dir-close]');
    v = await settle(P, (x) => !x.dir, 3000);
    rec.ok('3c ✕ closes it, the board kept', !!v && !v.dir && v.open === 'combat', v);

    /* ── 4 ── the pager */
    v = await settle(P, (x) => x.rows === 5 && /\/2|\/[3-9]/.test(x.pageWord), 30000);
    rec.ok(`4a seven players: five rows, the pager "${v && v.pageWord}"`, !!v && v.rows === 5 && v.slots === 5 && v.page === 1, v);
    await click(P, '[data-drum-next]');
    v = await settle(P, (x) => x.page === 2, 3000);
    rec.ok(`4b › turns to page 2 (${v && v.rows} rows)`, !!v && v.page === 2 && v.rows >= 1 && v.slots === 5, v);
    await click(P, '[data-drum-prev]');
    v = await settle(P, (x) => x.page === 1, 3000);
    rec.ok('4c ‹ comes back to page 1', !!v && v.page === 1, v);

    /* ── 5 ── YOUR RANK */
    rec.ok(`5a YOUR RANK: #${v && v.you} on Level, the foot "${v && v.find}"`, !!v && v.you >= 1 && !!v.find, v);
    await click(P, '[data-drum-you]');
    v = await settle(P, (x) => x.mine, 3000);
    rec.ok(`5b its tap shows the page that holds you (page ${v && v.page})`, !!v && v.mine && v.page === Math.ceil(v.you / 5), v);
    await shot(P, 'you');

    /* ── 6 ── another player's sheet, and back */
    const at = v ? v.page : 1;
    const other = await P.page.evaluate(() => { const r = Array.from(document.querySelectorAll('[data-drum-row]')).find((x) => x.getAttribute('data-drum-mine') !== '1'); if (!r) return false; r.click(); return true; });
    if (other) {
      v = await settle(P, (x) => x.sheet || x.view === 'sheet', 3000);
      rec.ok('6a another player\'s row opens their sheet', !!v && v.view === 'sheet', v);
      await shot(P, 'sheet');
      await click(P, '[data-drum-back]');
      /* v2.3.6944: the board's rows load again on the way back (page 1 of 1 until they
         come): wait for the rows, not only the wheel */
      v = await settle(P, (x) => x.view === 'wheel' && x.rows > 0 && x.page === at, 8000);
      rec.ok(`6b ‹ Ranks returns to the same board and page (${v && v.open}, page ${v && v.page})`, !!v && v.open === 'combat' && v.page === at, v);
    } else rec.ok('6 another player on the page (guard)', false, v);
  } finally {
    if (stop) stop();
    for (const b of bots) b.close();
    await P.ctx?.close?.().catch(() => {});
  }
}
