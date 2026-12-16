/* v2.3.7320 (card HUDC PR 1; the menu review's row 75, the owner's 2026-12-16 request): THE CORNER HUD CAPPED,
 * played in BroTown with the game's own look (src/game/hudCap.js; HudFrame.jsx).  Measured from outside the
 * game (this test's evaluate), on the test box's Chromium:
 *   1. A SIDEWAYS PHONE (844 x 390, touch): the frame about 240 x 84 (today 384 x 132), clear of the minimap;
 *      each gauge's reading whole inside its track, and a "999/999" at the same size fits too; the minimize
 *      button 44 px, on top under a finger, folding and restoring; --bt-hudframe-bottom (the one value the
 *      cards under it read) the frame's drawn bottom, and the minimized button's when folded;
 *   2. turned UPRIGHT (390 x 844): the joined HUD, uncapped (the review's upright rows are "Verify");
 *   3. A TABLET (820 x 1180, touch), then sideways (1180 x 820): about 300 x 104 (today 418 x 144);
 *   4. `?hudcap=0` sideways: today's size (132 tall).
 * Pictures: tools/qa/out/hudcap-*.png. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

const OUT = join(H.REPO, 'tools/qa/out');

async function enter(browser, wsPort, webPort, name, viewport, query = '') {
  const P = await H.newPlayer(browser, { name, wsPort, webPort, world: 'wheel', viewport, touch: true, lookDefault: true, query });
  await H.enterWorld(P, 180000);
  await H.waitFor(P, (s) => s.currentZone === 'wheel' && !s._zoneLoading, Boolean, { timeout: 180000, label: 'BroTown' });
  await P.page.waitForFunction(() => window.__btHudFrame && window.__btHudFrame() && document.querySelector('[data-hudframe]')
    && document.querySelectorAll('[data-hudframe-num]').length === 3, null, { timeout: 120000, polling: 250 });
  return P;
}

/* the frame, its probe, its readings (a text's own box through a Range), the button, the minimap, the kept bottom */
function look(page) {
  return page.evaluate(() => {
    const rr = (r) => (r ? { x: Math.round(r.left * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, b: Math.round(r.bottom * 10) / 10, r: Math.round(r.right * 10) / 10 } : null);
    const el = document.querySelector('[data-hudframe]');
    const fold = document.querySelector('[data-hud-fold]');
    const fb = fold ? fold.getBoundingClientRect() : null;
    const hit = fb ? document.elementFromPoint(fb.left + fb.width / 2, fb.top + fb.height / 2) : null;
    const textBox = (n) => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); };
    const nums = Array.from(document.querySelectorAll('[data-hudframe-num]')).map((n) => {
      const track = n.closest('[data-hudframe-vital]').getBoundingClientRect();
      const t = textBox(n);
      /* a "999/999" at the same size, in a copy beside it (the game's own node untouched) */
      const c = n.cloneNode(false); c.textContent = '999/999'; n.parentNode.appendChild(c);
      const t9 = textBox(c); c.remove();
      return { text: n.textContent, fs: parseFloat(getComputedStyle(n).fontSize), l: track.left, r: track.right, tl: t.left, tr: t.right, t9l: t9.left, t9r: t9.right };
    });
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;width:1px;height:1px;visibility:hidden;top:var(--bt-hudframe-bottom)';
    document.body.appendChild(probe);
    const kept = probe.getBoundingClientRect().top; probe.remove();
    const m = window.__btWheelMini;
    return { vw: innerWidth, vh: innerHeight, frame: rr(el && el.getBoundingClientRect()), fold: rr(fb), foldOnTop: !!(hit && fold && fold.contains(hit)),
      expanded: fold ? fold.getAttribute('aria-expanded') : null, joined: !!document.querySelector('[data-hud-joined]'),
      probe: window.__btHudFrame ? window.__btHudFrame() : null, nums, kept: Math.round(kept * 10) / 10,
      mini: m ? { left: m.left, top: m.top, w: m.w, h: m.h } : null };
  });
}

const fits = (L) => L.nums.length === 3 && L.nums.every((n) => n.tl >= n.l - 0.5 && n.tr <= n.r + 0.5 && n.t9l >= n.l - 0.5 && n.t9r <= n.r + 0.5 && /\//.test(n.text) && n.fs >= 12);
const nb = (L) => L.nums.map((n) => `${n.text} ${Math.round(n.tr - n.tl)}/${Math.round(n.r - n.l)}px@${n.fs}`).join('; ');

export async function run({ browser, wsPort, webPort, rec }) {
  mkdirSync(OUT, { recursive: true });
  /* ── 1. a sideways phone ── */
  let P = await enter(browser, wsPort, webPort, 'Capside', { width: 844, height: 390 });
  let stop = H.keepAlive(P);
  try {
    const { page } = P;
    const L = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-side.png') });
    rec.ok(`sideways: the frame ${L.frame && L.frame.w + ' x ' + L.frame.h} within about 240 x 84 (cap ${L.probe && L.probe.cap}, k ${L.probe && L.probe.k}; today's 384 x 132)`,
      !!L.frame && L.probe?.cap === 'side' && L.frame.w <= 244 && L.frame.w >= 230 && L.frame.h <= 84 && L.frame.h >= 80, { frame: L.frame, probe: L.probe && { k: L.probe.k, kIn: L.probe.kIn, capK: L.probe.capK } });
    rec.ok(`sideways: clear of the minimap (frame right ${L.frame && L.frame.r}, map left ${L.mini && L.mini.left})`, !!L.mini && L.frame.r <= L.mini.left, { frame: L.frame, mini: L.mini });
    rec.ok(`sideways: each reading whole in its gauge, "999/999" too (${nb(L)})`, fits(L), L.nums);
    rec.ok(`sideways: the kept bottom (--bt-hudframe-bottom ${L.kept}) is the frame's drawn bottom (${L.frame && L.frame.b})`, !!L.frame && Math.abs(L.kept - L.frame.b) <= 1, { kept: L.kept, frame: L.frame });
    rec.ok(`sideways: the minimize button ${L.fold && L.fold.w + ' x ' + L.fold.h}, on top under a finger, inside the frame's corner`,
      !!L.fold && L.fold.w === 44 && L.fold.h === 44 && L.foldOnTop && L.fold.b <= L.frame.b + 0.5 && L.fold.x <= L.frame.x + 0.5, { fold: L.fold, frame: L.frame });
    await page.touchscreen.tap(L.fold.x + 22, L.fold.y + 22);
    await page.waitForFunction(() => document.querySelector('[data-hud-fold]')?.getAttribute('aria-expanded') === 'false' && !document.querySelector('[data-hudframe]'), null, { timeout: 30000 });
    const F = await page.evaluate(() => {
      const b = document.querySelector('[data-hud-fold]').getBoundingClientRect();
      const p = document.createElement('div'); p.style.cssText = 'position:fixed;left:0;width:1px;height:1px;visibility:hidden;top:var(--bt-hudframe-bottom)';
      document.body.appendChild(p); const k = p.getBoundingClientRect().top; p.remove();
      return { b: b.bottom, w: b.width, kept: k };
    });
    rec.ok(`sideways: folded, one 44 px button and the kept bottom follows it (${F.kept} = ${F.b})`, F.w === 44 && Math.abs(F.kept - F.b) <= 1, F);
    await page.locator('[data-hud-fold]').tap();
    await page.waitForFunction(() => document.querySelectorAll('[data-hudframe-vital]').length === 3, null, { timeout: 30000 });
    rec.ok('sideways: the plus brings the frame back at the cap', (await look(page)).frame?.h <= 84);
    /* ── 2. turned upright: the joined HUD, uncapped ── */
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector('[data-hud-joined]'), null, { timeout: 60000, polling: 250 });
    const U = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-upright.png') });
    rec.ok(`upright: the joined HUD as it was (${U.frame && U.frame.w + ' x ' + U.frame.h}), no cap`, U.joined && !U.probe?.cap && U.frame && U.frame.h >= 95, { frame: U.frame, cap: U.probe && U.probe.cap });
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }

  /* ── 3. a tablet, upright then sideways ── */
  P = await enter(browser, wsPort, webPort, 'Captab', { width: 820, height: 1180 });
  stop = H.keepAlive(P);
  try {
    const { page } = P;
    const T = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-tablet.png') });
    rec.ok(`tablet: the frame ${T.frame && T.frame.w + ' x ' + T.frame.h} within about 300 x 104 (cap ${T.probe && T.probe.cap}; today's 418 x 144)`,
      !!T.frame && T.probe?.cap === 'tablet' && T.frame.w <= 304 && T.frame.w >= 290 && T.frame.h <= 104 && T.frame.h >= 100, { frame: T.frame, probe: T.probe && { k: T.probe.k, kIn: T.probe.kIn } });
    rec.ok(`tablet: each reading whole, "999/999" too (${nb(T)}); the kept bottom ${T.kept} = ${T.frame && T.frame.b}`, fits(T) && Math.abs(T.kept - T.frame.b) <= 1, { nums: T.nums, kept: T.kept });
    rec.ok('tablet: the minimize button 44 px and on top', T.fold?.w === 44 && T.foldOnTop, T.fold);
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.waitForFunction(() => { const o = window.__btHudFrame && window.__btHudFrame(); return o && innerWidth === 1180 && o.cap === 'tablet'; }, null, { timeout: 60000, polling: 250 });
    const S = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-tablet-side.png') });
    rec.ok(`tablet sideways: ${S.frame && S.frame.w + ' x ' + S.frame.h}, still within about 300 x 104`, !!S.frame && S.frame.h <= 104 && S.frame.w <= 304 && fits(S), { frame: S.frame, nums: S.nums });
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }

  /* ── 4. ?hudcap=0: today's size sideways ── */
  P = await enter(browser, wsPort, webPort, 'Capoff', { width: 844, height: 390 }, 'hudcap=0');
  try {
    const O = await look(P.page);
    rec.ok(`?hudcap=0: today's frame sideways (${O.frame && O.frame.w + ' x ' + O.frame.h})`, !!O.frame && !O.probe?.cap && O.frame.h >= 120, { frame: O.frame });
  } finally {
    await P.ctx.close();
  }
}
