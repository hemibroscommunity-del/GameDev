/* ═══ v2.3.7360: THE TALL READING SHEET ON A PHONE ON ITS SIDE, PLAYED (card SHT PR 1) ═══
 *
 * The owner, 2026-12-16: "I'm ok with allowing taller overlay on sideways
 * phone".  src/game/tallSheet.js is the rule; tallSheetWire.js and
 * BottomDashboard draw it.  Plays the game's default (`lookDefault`) on a
 * phone on its side (844 x 390, touch) in the Wheel's BroTown:
 *   1. THE CODEX opens as the tall sheet (about 70% of the screen, inside
 *      60..75%, far taller than the band's 130), the button row at its TOP,
 *      the world visible above it; the Codex's own full layout (not its short
 *      scrolling form): four tabs, six tiles, the pager IN VIEW;
 *   2. THE REVIEW'S ROUTE (screens 50, 51, 54): a monster, the pager forward,
 *      a drop opened (its sources), Back to the same monster, the pager in
 *      view at every step; rotated upright and back, the route again;
 *   3. LIFE SKILLS (48, 49) and MORE (55): tall; More's every tile its name
 *      under its icon, unclipped; Life Skills' ten tiles whole; a skill's
 *      Back 44 px tall;
 *   4. THE FIGHT PAGES KEEP THE BAND: the bag and Points open at the band's
 *      third; upright the Codex opens at the upright band;
 *   5. A TAP ON THE WORLD above the sheet folds it (the page shut, the band
 *      folded to its row, the controls back); so does a hit outside a safe
 *      place, and not one on safe ground;
 *   6. `?tallsheet=0`: the Codex sideways in the band's third, as before.
 * Pictures (deviceScaleFactor 1): tools/qa/out/tallsheet-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'tallsheet-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const busDo = (P, verb, id) => P.page.evaluate(([v, i]) => { try { window.__broDashPanelBus[v](i); return true; } catch (e) { return false; } }, [verb, id]);

/* the band, the nav row, the sheet's probe and the page's own box */
const band = (P) => P.page.evaluate(() => {
  const d = document.querySelector('.bt-dashboard');
  const nav = document.querySelector('[data-band-box="nav"]');
  const r = d ? d.getBoundingClientRect() : null;
  const n = nav ? nav.getBoundingClientRect() : null;
  const st = window.__broDashPanelBus ? window.__broDashPanelBus.state : null;
  return {
    h: r ? Math.round(r.height) : 0, top: r ? Math.round(r.top) : 0, vh: innerHeight,
    navTop: n ? Math.round(n.top) : -1, navH: n ? Math.round(n.height) : 0,
    tall: !!(d && d.getAttribute('data-tall')),
    cls: document.documentElement.classList.contains('bt-tall-sheet'),
    probe: window.__btTallSheet ? window.__btTallSheet() : null,
    side: window.__btBandSide ? window.__btBandSide() : null,
    mode: st ? st.mode : null, stack: st ? st.stack.slice() : [],
    scrim: !!document.querySelector('[data-tall-scrim]'),
  };
});
const codex = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const root = q('[data-codex-grid]');
  if (!root) return null;
  const pager = q('[data-cx-pager]');
  const pr = pager ? pager.getBoundingClientRect() : null;
  const rr = root.getBoundingClientRect();
  const card = q('[data-cx-card]');
  const scrolls = (el) => !!el && el.scrollHeight > el.clientHeight + 1;
  return {
    tab: root.getAttribute('data-codex-grid'), side: root.getAttribute('data-codex-side'),
    tiles: document.querySelectorAll('[data-cx-tile]').length,
    pager: pager ? pager.getAttribute('data-cx-pager') : null,
    pagerInView: !!pr && pr.top >= rr.top - 1 && pr.bottom <= rr.bottom + 1 && pr.bottom <= innerHeight + 1 && pr.height > 0,
    card: card ? card.getAttribute('data-cx-card') : null,
    name: (q('[data-cx-name]') || {}).textContent || '',
    back: !!q('[data-cx-back]'), drops: document.querySelectorAll('[data-cx-drop]').length,
    scroll: scrolls(root), h: Math.round(rr.height),
  };
});

async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus && !!window.__btTallSheet, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
/* the band's height moves by a 220 ms transition, and this box draws a few frames a second (TRAPS §200): a
   reading waits for the band's own animations to end, by the page's clock, never a fixed pause */
async function settle(P) {
  await P.page.waitForFunction(() => { const d = document.querySelector('.bt-dashboard'); return !!d && d.getAnimations().length === 0; }, null, { timeout: 10000, polling: 250 }).catch(() => {});
  await P.page.waitForTimeout(300);
}
/* a page opened as a player does: its nav button's tap where the row has one, else the bus (Life Skills, the bag) */
async function openPage(P, id) {
  const sel = `[data-nav="${id}"]`;
  const at = () => P.page.evaluate((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); return r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel);
  let tapped = await at();
  const cur = await P.page.evaluate(() => { const st = window.__broDashPanelBus.state; return st.mode === 'expanded' ? st.stack[0] : null; });
  /* another page open (Points' window lies over the row): shut it first, as a player's CLOSE would; the band
     folds sideways, so the row moves: its button is found again where it now stands */
  if (tapped && cur && cur !== id) { await busDo(P, 'toBar'); await P.page.waitForTimeout(400); await settle(P); tapped = await at(); }
  if (tapped && cur !== id) await P.page.touchscreen.tap(Math.round(tapped.x), Math.round(tapped.y));
  else await busDo(P, 'open', id);
  await P.page.waitForFunction((key) => {
    const st = window.__broDashPanelBus.state;
    return st.mode === 'expanded' && st.stack[0] === key;
  }, id, { timeout: 10000 });
  await P.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  await settle(P);
}
/* every change of the fold, with the page then, for a reading that finds the band folded under an open page */
const foldLog = (P) => P.page.evaluate(() => {
  if (!window.__shtFold) {
    window.__shtFold = [];
    let was = null;
    const look = (why) => { const s = window.__btBandSide ? window.__btBandSide() : {}; const st = window.__broDashPanelBus.state;
      if (s.min !== was) { was = s.min; window.__shtFold.push({ t: Math.round(performance.now()), why, min: s.min, mode: st.mode, top: st.stack[st.stack.length - 1] || null }); } };
    window.addEventListener('resize', () => look('resize'), true);
    window.__broDashPanelBus.subscribe && window.__broDashPanelBus.subscribe(() => look('bus'));
    look('start');
  }
  return window.__shtFold.slice(-12);
});
async function waitCodex(P) {
  let v = await codex(P);
  for (let t = 0; t < 8000 && !v; t += 500) { await P.page.waitForTimeout(500); v = await codex(P); }   /* a lazy import */
  return v;
}
const tallOk = (b) => !!b && b.tall && b.cls && b.probe && b.probe.px === b.h && b.h >= Math.round(b.vh * 0.6) - 1 && b.h <= Math.round(b.vh * 0.75) + 1 && b.top > 0;

/* the review's whole route: a monster, the pager forward, a drop, its sources, Back to the same monster */
async function route(P, rec, who) {
  let v = await waitCodex(P);
  rec.ok(`${who}: the Codex's full layout (not the short scrolling one): four tabs, six tiles, the pager ${v && v.pager} in view`,
    !!v && v.side === '0' && v.tiles === 6 && v.pagerInView && !v.scroll, v);
  if (!v) return;
  await click(P, '[data-cx-tab="monsters"]');
  await P.page.waitForTimeout(400);
  await click(P, '[data-cx-pager] button:last-of-type');
  await P.page.waitForTimeout(600);
  v = await codex(P);
  rec.ok(`${who}: the pager forward: ${v && v.pager}, still in view`, !!v && /^2 \//.test(v.pager || '') && v.pagerInView, v);
  await click(P, '[data-cx-pager] button:first-of-type');
  await P.page.waitForTimeout(500);
  const tiles = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-cx-tile]')).map((e) => e.getAttribute('data-cx-tile')));
  const pick = tiles[1] || tiles[0];
  await click(P, `[data-cx-tile="${pick}"]`);
  await P.page.waitForTimeout(600);
  v = await codex(P);
  const monster = v && v.card;
  rec.ok(`${who}: a monster (${v && v.name}) with its drops, the pager in view`, !!v && !!monster && v.drops > 0 && v.pagerInView, v);
  await shot(P, who + '-monster');
  await click(P, '[data-cx-drop]');
  await P.page.waitForTimeout(700);
  v = await codex(P);
  rec.ok(`${who}: a drop opens its item (${v && v.name}), its sources and Back, the pager in view`, !!v && v.tab === 'items' && v.back && v.pagerInView, v);
  await shot(P, who + '-item');
  await click(P, '[data-cx-back]');
  await P.page.waitForTimeout(600);
  v = await codex(P);
  rec.ok(`${who}: Back returns to the same monster (${v && v.name})`, !!v && v.tab === 'monsters' && v.card === monster && v.pagerInView, { v, monster });
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Tallsheet', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, lookDefault: true });
  try {
    if (!(await inWorld(P, rec, 'sideways'))) return;
    const me = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'codex', me, { all: true, n: 3 }).catch(() => null);
    await P.page.waitForTimeout(1200);
    await foldLog(P);
    let b = await band(P);
    rec.ok('sideways: the band rests folded, no tall sheet', !!b.side && b.side.side && b.side.min && !b.tall, b);

    /* 1. the Codex, tall */
    await openPage(P, 'encyclopedia');
    b = await band(P);
    rec.ok(`the Codex opens as the tall sheet: ${b.h} of ${b.vh} px (60..75%; the band's third is ${Math.round(b.vh / 3)})`, tallOk(b) && b.h > Math.round(b.vh / 3) + 80, b);
    rec.ok(`its button row at its top (${b.navTop} vs ${b.top}), 44 px buttons in a ${b.navH} px row`, Math.abs(b.navTop - b.top) <= 1 && b.navH >= 44, b);
    rec.ok('the band unfolded under the open page (the controls away, CLOSE says close)', !!b.side && !b.side.min && b.side.open, { side: b.side, fold: await foldLog(P) });
    rec.ok('the world visible above it, a tap there caught (not the canvas)', b.top >= 60 && b.scrim, b);
    await shot(P, 'codex');
    /* 2. the route, then rotated and again */
    await route(P, rec, 'sideways');
    /* the Townsfolk and Gather tabs (the review's 52, 53): whole, nothing scrolling, the pager in view */
    for (const t of ['folk', 'gather']) {
      await click(P, `[data-cx-tab="${t}"]`);
      await P.page.waitForTimeout(700);
      const v = await codex(P);
      rec.ok(`sideways ${t}: six tiles and a card, the pager in view, nothing scrolling`, !!v && v.tab === t && v.tiles === 6 && !!v.card && v.pagerInView && !v.scroll, v);
      await shot(P, 'codex-' + t);
    }
    await P.page.setViewportSize({ width: 390, height: 844 });
    await P.page.waitForTimeout(1800);
    await settle(P);
    b = await band(P);
    rec.ok('upright: no tall sheet (the turn shut the page, as before)', !b.tall, b);
    await openPage(P, 'encyclopedia');
    b = await band(P);
    rec.ok(`upright: the Codex at the upright band (${b.h} px), not tall`, !b.tall && b.h < 300, b);
    await busDo(P, 'toBar');
    await P.page.setViewportSize({ width: 844, height: 390 });
    await P.page.waitForTimeout(1800);
    await settle(P);
    await openPage(P, 'encyclopedia');
    b = await band(P);
    rec.ok('rotated back: the Codex tall again', tallOk(b), b);
    await route(P, rec, 'rotated');

    /* 3. More and Life Skills */
    await openPage(P, 'more');
    b = await band(P);
    rec.ok(`More: tall (${b.h} px)`, tallOk(b), b);
    const more = await P.page.evaluate(() => Array.from(document.querySelectorAll('[data-more-tile]')).map((t) => {
      const r = t.getBoundingClientRect();
      const words = Array.from(t.querySelectorAll('span')).filter((s) => (s.textContent || '').trim().length > 1 && !s.hasAttribute('data-more-badge'));
      const w = words[words.length - 1];
      const wr = w ? w.getBoundingClientRect() : null;
      return { id: t.getAttribute('data-more-tile'), h: Math.round(r.height), word: w ? w.textContent.trim() : '',
        shown: !!wr && wr.height >= 9 && wr.bottom <= r.bottom + 1 && wr.top >= r.top - 1 && w.scrollWidth <= w.clientWidth + 1, inView: r.bottom <= innerHeight + 1 && r.top >= 0 };
    }));
    rec.ok(`More: ${more.length} tiles, each its name shown whole under its icon, ${Math.min(...more.map((m) => m.h))} px or taller`,
      more.length >= 12 && more.every((m) => m.shown && m.inView && m.h >= 44), more.filter((m) => !m.shown || !m.inView || m.h < 44));
    await shot(P, 'more');
    await openPage(P, 'skills');
    b = await band(P);
    rec.ok(`Life Skills: tall (${b.h} px)`, tallOk(b), b);
    const life = await P.page.evaluate(() => {
      const tiles = Array.from(document.querySelectorAll('[data-skill-tile], [data-life-door]'));
      const box = document.querySelector('[data-band-box="page"]');
      const br = box ? box.getBoundingClientRect() : null;
      return { n: tiles.length, whole: tiles.every((t) => { const r = t.getBoundingClientRect(); return !!br && r.top >= br.top - 1 && r.bottom <= br.bottom + 1 && r.bottom <= innerHeight + 1; }) };
    });
    rec.ok(`Life Skills: ten tiles, every one whole in view (${life.n})`, life.n === 10 && life.whole, life);
    await shot(P, 'skills');
    /* a skill's page (the review's 49): one 44 px Back; the skill and its XP beside what it unlocks next */
    const mining = await P.page.evaluate(() => { const b = document.querySelector('[data-skill="mining"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (mining) {
      await P.page.touchscreen.tap(Math.round(mining.x), Math.round(mining.y));
      await P.page.waitForSelector('[data-skill-detail="mining"] [data-skill-head]', { state: 'visible' });
      await settle(P);
      const det = await P.page.evaluate(() => {
        const d = document.querySelector('[data-skill-detail]');
        if (!d) return null;
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; };
        const next = Array.from(d.querySelectorAll('[data-skill-how] *')).find((el) => el.children.length === 0 && /next unlock/i.test(el.textContent || ''));
        const backs = Array.from(document.querySelectorAll('[data-dash-back], [data-skill-detail] .bt-back-link')).filter((el) => el.getBoundingClientRect().height > 0).length;
        return { back: r(d.querySelector('.bt-back-link')), head: r(d.querySelector('[data-skill-head]')), how: r(d.querySelector('[data-skill-how]')), next: r(next), backs, vh: innerHeight };
      });
      rec.ok(`a skill's page: ONE Back, "All skills", 44 px (${det && det.back && det.back.h} px; ${det && det.backs} shown)`, !!det && !!det.back && det.back.h >= 44 && det.back.w >= 44 && det.backs === 1, det);
      rec.ok(`a skill's page: the skill and its XP beside what it gives, both in view`, !!det && !!det.head && !!det.how && det.how.l >= det.head.r - 1 && det.how.t < det.vh - 40 && det.head.b <= det.vh + 1, det);
      rec.ok(`a skill's page: its next unlock in view beside the skill (${det && det.next ? det.next.b : 'none'})`, !!det && (!det.next || det.next.b <= det.vh + 1), det);
      await shot(P, 'skill-detail');
    } else rec.ok(`a skill's page: the Mining tile found`, false, null);

    /* 4. the fight pages keep the band */
    await openPage(P, 'bag');
    b = await band(P);
    rec.ok(`the bag keeps the band's third (${b.h} px)`, !b.tall && !b.cls && b.h <= Math.round(b.vh / 3) + 2, b);
    await openPage(P, 'hero');
    b = await band(P);
    rec.ok(`Points (hero) keeps the band's third (${b.h} px)`, !b.tall && !b.cls && b.h <= Math.round(b.vh / 3) + 2, b);

    /* 5. a tap on the world folds it; a hit outside a safe place too, not one on safe ground */
    await openPage(P, 'encyclopedia');
    b = await band(P);
    if (tallOk(b)) {
      await P.page.touchscreen.tap(Math.round(844 / 2) + 120, Math.max(10, Math.round(b.top / 2)));
      await P.page.waitForTimeout(800);
      await settle(P);
      b = await band(P);
      rec.ok('a tap on the world above it folds it: the page shut, the band at its row', !b.tall && b.mode === 'bar' && !!b.side && b.side.min, b);
    } else rec.ok('the Codex tall before the world tap', false, b);
    await openPage(P, 'encyclopedia');
    await H.readState(P, (S) => { S.lastDamageTaken = Date.now(); return 1; });
    await P.page.waitForTimeout(1200);
    b = await band(P);
    rec.ok('a hit on safe ground leaves it open', b.tall && b.mode === 'expanded', b);
    /* Move with ordinary hops. A one-frame teleport can be corrected by the
       server before the dashboard's 200 ms beat, leaving the test in town. */
    await busDo(P, 'toBar');
    await H.openLands(P, wsPort);
    const { cx, cy } = await H.wheelGeom();
    const { WHEEL_SAFE_R } = await import('../../../server/src/wheelspawns.js');
    const reached = await H.hopTo(P, cx, cy + WHEEL_SAFE_R + 160);
    await openPage(P, 'encyclopedia');
    /* Sample the real position, open state and new damage in the same
       page turn. A sheet already closed by a monster cannot pass this. */
    const hit = await P.page.evaluate(({ x, y, radius }) => {
      const S = window._gameState.current;
      const distance = Math.hypot(S.player.x - x, S.player.y - y);
      const probe = window.__btTallSheet();
      const open = probe.px > 0 && window.__broDashPanelBus.state.mode === 'expanded';
      const outside = S.currentZone === 'wheel' && distance > radius;
      const stamp = Date.now();
      if (!open || !outside || stamp <= probe.seen) return { open, outside, distance, stamp: 0 };
      S.lastDamageTaken = stamp;
      return { open, outside, distance, stamp };
    }, { x: cx, y: cy, radius: WHEEL_SAFE_R });
    rec.ok('a new hit with the Codex open beyond the safe circle', reached && hit.stamp > 0, hit);
    if (hit.stamp) {
      await P.page.waitForFunction((stamp) => window.__btTallSheet().seen >= stamp &&
        window.__broDashPanelBus.state.mode === 'bar', hit.stamp, { timeout: 10000 }).catch(() => {});
      await settle(P);
    }
    b = await band(P);
    const folded = hit.stamp > 0 && b.probe && b.probe.seen >= hit.stamp && !b.tall && b.mode === 'bar';
    rec.ok('a hit outside a safe place folds it (the band at its row, the controls back)', folded && !!b.side && b.side.min, b);
  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* 6. `?tallsheet=0`: the band's third */
  const Q = await H.newPlayer(browser, { name: 'Tallsheetoff', wsPort, webPort, world: 'wheel', viewport: { width: 844, height: 390 }, touch: true, lookDefault: true, query: 'tallsheet=0' });
  try {
    if (!(await inWorld(Q, rec, '?tallsheet=0'))) return;
    await foldLog(Q);
    await openPage(Q, 'encyclopedia');
    const b = await band(Q);
    rec.ok(`?tallsheet=0: the Codex in the band's third (${b.h} px), as before`, !b.tall && b.h > 100 && b.h <= Math.round(b.vh / 3) + 2 && !b.scrim, { b, fold: await foldLog(Q) });
    await shot(Q, 'off');
  } finally { await Q.ctx?.close?.().catch(() => {}); }
}
