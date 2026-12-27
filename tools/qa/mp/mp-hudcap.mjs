/* v2.3.7320 (card HUDC PR 1; the menu review's row 75, the owner's 2026-12-16 request): THE CORNER HUD CAPPED,
 * played in BroTown with the game's own look (src/game/hudCap.js; HudFrame.jsx).  Measured from outside the
 * game (this test's evaluate), on the test box's Chromium:
 *   1. A SIDEWAYS PHONE (844 x 390, touch): the frame about 240 x 84 (today 384 x 132), clear of the minimap;
 *      each gauge's reading whole inside its track, and a "999/999" at the same size fits too; the minimize
 *      button a 44 px tab hanging UNDER the frame's lower-left corner (the audit of PR 1: inside the corner it
 *      covered the face's centre, and a tap on the bro folded the HUD), on top under a finger, covering at
 *      most 10% of the portrait (sampled every px), the face's centre the frame's, a real tap on the face
 *      opening Bro; folding and restoring; --bt-hudframe-bottom (the one value the cards under it read) the
 *      tab's bottom, and the minimized button's when folded;
 *   2. turned UPRIGHT (390 x 844): the detached HUD, uncapped (the review's upright rows are "Verify"); folded
 *      there and turned back sideways, still folded; the plus brings back the capped frame and its tab;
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
  // A new character may still be behind the welcome/tutorial overlay when
  // the HUD first mounts. Exercise the HUD's real hit targets, not that overlay.
  await P.page.waitForFunction(() => {
    document.querySelector('[data-skip-tutorial]')?.click();
    const face = document.querySelector('[data-hudframe-face]');
    const box = face?.getBoundingClientRect();
    const hit = box && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return hit && face.closest('[data-hudframe]')?.contains(hit) &&
      !window.__btPace?.()?.welcomePending && !document.querySelector('[data-quest-banner="welcome"]');
  }, null, { timeout: 30000, polling: 250 });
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
    /* who takes a tap on the portrait: its disc sampled every px, and its centre */
    const face = document.querySelector('[data-hudframe-face]');
    let disc = 0, foldHit = 0, centre = null;
    if (face) {
      const f = face.getBoundingClientRect(); const cx = f.left + f.width / 2, cy = f.top + f.height / 2, rad = f.width / 2;
      for (let x = Math.ceil(cx - rad); x <= cx + rad; x++) for (let y = Math.ceil(cy - rad); y <= cy + rad; y++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > rad * rad) continue;
        disc++; const e = document.elementFromPoint(x, y); if (fold && e && fold.contains(e)) foldHit++;
      }
      const ce = document.elementFromPoint(cx, cy);
      centre = { x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10, who: fold && ce && fold.contains(ce) ? 'fold' : (el && ce && el.contains(ce) ? 'frame' : (ce ? ce.tagName : null)) };
    }
    const tabImg = document.querySelector('[data-hud-fold-tab] img');
    return { face: rr(face && face.getBoundingClientRect()), foldShare: disc ? Math.round(foldHit / disc * 1000) / 1000 : null, centre,
      tab: !!(fold && fold.hasAttribute('data-hud-fold-tab')), tabImg: rr(tabImg && tabImg.getBoundingClientRect()), vw: innerWidth, vh: innerHeight, frame: rr(el && el.getBoundingClientRect()), fold: rr(fb), foldOnTop: !!(hit && fold && fold.contains(hit)),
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
    rec.ok(`sideways: the minimize button ${L.fold && L.fold.w + ' x ' + L.fold.h}, a tab under the frame's lower-left corner (top ${L.fold && L.fold.y}, below the face ${L.face && L.face.b}; bottom ${L.fold && L.fold.b} under the frame's ${L.frame && L.frame.b}), on top under a finger, its minus ${L.tabImg && L.tabImg.w} px`,
      !!L.fold && L.tab && L.fold.w === 44 && L.fold.h === 44 && L.foldOnTop && L.fold.y >= L.face.b - 0.5 && L.fold.b > L.frame.b + 30
        && Math.abs(L.fold.x - L.frame.x) <= 0.5 && !!L.tabImg && L.tabImg.w >= 13 && L.tabImg.w <= 18 && L.tabImg.y >= L.frame.b - 2, { fold: L.fold, frame: L.frame, face: L.face, img: L.tabImg });
    rec.ok(`sideways: the button covers ${L.foldShare === null ? '?' : (L.foldShare * 100).toFixed(1)}% of the portrait (at most 10%; the first cut 29.6%), and the face's centre is the frame's (${L.centre && L.centre.who})`,
      L.foldShare !== null && L.foldShare <= 0.1 && L.centre?.who === 'frame', { share: L.foldShare, centre: L.centre });
    rec.ok(`sideways: the kept bottom (--bt-hudframe-bottom ${L.kept}) is the tab's bottom (${L.fold && L.fold.b}; the frame's ${L.frame && L.frame.b}), and the box says so (over ${L.probe && L.probe.tab && L.probe.tab.over})`,
      !!L.frame && !!L.fold && Math.abs(L.kept - Math.max(L.frame.b, L.fold.b)) <= 1, { kept: L.kept, frame: L.frame, fold: L.fold });
    /* a real finger on the bro's face: Bro's page, never the fold (the open page is the dashboard bus's: its
       stack's root 'hero' and the band out of its 'bar'; the harness's closeDest reads the same) */
    const dash = () => page.evaluate(() => { const b = window.__broDashPanelBus; return b ? { mode: b.state.mode, root: b.state.stack[0] } : null; });
    const before = await dash();
    await page.touchscreen.tap(L.centre.x, L.centre.y);
    const bro = await page.waitForFunction(() => { const b = window.__broDashPanelBus; return b && b.state.mode !== 'bar' && b.state.stack[0] === 'hero'; }, null, { timeout: 15000, polling: 200 }).then(() => true, () => false)
      && !(before && before.mode !== 'bar' && before.root === 'hero');
    const stillOpen = await page.evaluate(() => document.querySelector('[data-hud-fold]')?.getAttribute('aria-expanded') === 'true' && !!document.querySelector('[data-hudframe]'));
    await page.screenshot({ path: join(OUT, 'hudcap-side-facetap.png') });
    rec.ok(`sideways: a real tap on the face's centre opens Bro (${bro}) and leaves the HUD unfolded (${stillOpen})`, bro && stillOpen, { bro, stillOpen });
    await H.closeDest(P).catch(() => {});
    await page.waitForFunction(() => { const b = window.__broDashPanelBus; return !b || b.state.mode === 'bar'; }, null, { timeout: 15000, polling: 250 }).catch(() => {});
    await page.waitForTimeout(600);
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
    const B = await look(page);
    rec.ok('sideways: the plus brings the frame back at the cap, the minus a tab under it again', B.frame?.h <= 84 && B.tab && B.fold?.y >= B.face?.b - 0.5, { frame: B.frame, fold: B.fold });
    /* ── 2. turned upright: the detached HUD, uncapped ── */
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const frame = document.querySelector('[data-hudframe]')?.getBoundingClientRect();
      return innerWidth === 390 && window.__btWheelMini?.h === 132 &&
        !document.querySelector('[data-hud-joined]') && frame && frame.right <= window.__btWheelMini.left;
    }, null, { timeout: 60000, polling: 250 });
    const U = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-upright.png') });
    rec.ok(`upright: separate HUD and minimap (${U.frame && U.frame.w + ' x ' + U.frame.h}), no cap, no tab`, !U.joined && !U.probe?.cap && !U.tab && U.frame && U.frame.w <= 390 - 132, { frame: U.frame, cap: U.probe && U.probe.cap });
    const view = page.locator('[data-zoom-toggle]');
    const choice = page.locator('[data-zoom-preset-menu]');
    const baseline = await view.boundingBox();
    rec.ok('View is a 44 px target', baseline?.width === 44 && baseline?.height === 44, baseline);
    await view.tap();
    await choice.waitFor({ state: 'visible' });
    const menuBoxes = await choice.locator('button').evaluateAll((nodes) => nodes.map((n) => {
      const b = n.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height };
    }));
    rec.ok('three visible camera presets have >=44 px targets', menuBoxes.length === 3 && menuBoxes.every((b) => b.w >= 44 && b.h >= 44 && b.x >= 0 && b.x + b.w <= 390), menuBoxes);
    await page.screenshot({ path: join(OUT, 'view-presets-upright.png') });
    const heights = [];
    for (const target of ['0.8', '0.9', '1']) {
      if (!(await choice.isVisible())) await view.tap();
      await choice.locator('[data-zoom-preset="' + target + '"]').tap();
      await page.waitForFunction((z) => document.querySelector('[data-zoom-toggle]')?.dataset.zoomVal === z &&
        localStorage.getItem('bt_view_zoom') === z && !document.querySelector('[data-zoom-preset-menu]') &&
        window.__btWorldView?.('wheel')?.viewOut === Number(z), target);
      heights.push(await page.evaluate(() => window.__btWorldView('wheel').H));
      await page.screenshot({ path: join(OUT, 'view-preset-' + target + '.png') });
      rec.ok('one tap selects and saves ' + target, true);
    }
    rec.ok('Wide, Normal, Close step through decreasing visible world height', heights[0] > heights[1] && heights[1] > heights[2], heights);
    // The reduced-motion preference skips interpolation. Read the real
    // camera on the same task as keyboard-style activation, before any RAF.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await view.tap();
    const reduced = await page.evaluate(() => {
      document.querySelector('[data-zoom-preset="0.8"]').click();
      return window.__btWorldView('wheel').viewOut;
    });
    rec.ok('reduced motion takes the selected world zoom immediately', reduced === 0.8, reduced);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await view.tap();
    await choice.locator('[data-zoom-preset="1"]').tap();
    await page.waitForFunction(() => window.__btWorldView?.('wheel')?.viewOut === 1);
    await page.setViewportSize({ width: 430, height: 932 });
    await page.waitForFunction(() => {
      const f = document.querySelector('[data-hudframe]')?.getBoundingClientRect();
      return innerWidth === 430 && window.__btWheelMini?.left === 298 &&
        window.__btWheelMini?.h === 132 && f && f.right <= 298;
    });
    await view.tap();
    const at430 = await choice.boundingBox();
    rec.ok('430px phone keeps separate HUD, minimap and accessible View menu', at430?.x >= 0 && at430.x + at430.width <= 430 && at430.y + at430.height < 932 / 2, at430);
    await page.screenshot({ path: join(OUT, 'view-presets-430.png') });
    await page.keyboard.press('Escape');
    await choice.waitFor({ state: 'hidden' });

    /* minimize upright, turn back sideways: still folded; the plus brings back the capped frame and its tab */
    await page.locator('[data-hud-fold]').tap();
    await page.waitForFunction(() => document.querySelector('[data-hud-fold]')?.getAttribute('aria-expanded') === 'false' && !document.querySelector('[data-hudframe]'), null, { timeout: 30000 });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => innerWidth === 844 && !document.querySelector('[data-hud-joined]'), null, { timeout: 60000, polling: 250 });
    await page.waitForTimeout(800);
    const turned = await page.evaluate(() => { const f = document.querySelector('[data-hud-fold]'); const b = f && f.getBoundingClientRect();
      return { folded: f?.getAttribute('aria-expanded') === 'false', frame: !!document.querySelector('[data-hudframe]'), w: b && b.width, h: b && b.height }; });
    rec.ok(`turned: minimized upright stays minimized sideways (one ${turned.w} x ${turned.h} button)`, turned.folded && !turned.frame && turned.w === 44 && turned.h === 44, turned);
    await page.locator('[data-hud-fold]').tap();
    await page.waitForFunction(() => document.querySelectorAll('[data-hudframe-vital]').length === 3 && document.querySelector('[data-hud-fold-tab]'), null, { timeout: 30000 });
    const R = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-side-back.png') });
    rec.ok(`turned back: the capped frame (${R.frame && R.frame.w + ' x ' + R.frame.h}) and its tab, the face's centre the frame's (${R.centre && R.centre.who}), ${R.foldShare === null ? '?' : (R.foldShare * 100).toFixed(1)}% covered`,
      R.frame?.h <= 84 && R.tab && R.centre?.who === 'frame' && R.foldShare <= 0.1, { frame: R.frame, fold: R.fold, centre: R.centre });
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
    rec.ok(`tablet: each reading whole, "999/999" too (${nb(T)}); the kept bottom ${T.kept} = the tab's ${T.fold && T.fold.b}`, fits(T) && !!T.fold && Math.abs(T.kept - Math.max(T.frame.b, T.fold.b)) <= 1, { nums: T.nums, kept: T.kept });
    rec.ok(`tablet: the minimize button a 44 px tab under the frame, on top; ${T.foldShare === null ? '?' : (T.foldShare * 100).toFixed(1)}% of the portrait (the first cut 15.2%), its centre the ${T.centre && T.centre.who}'s`,
      T.fold?.w === 44 && T.tab && T.foldOnTop && T.fold.y >= T.face.b - 0.5 && T.foldShare <= 0.1 && T.centre?.who === 'frame', { fold: T.fold, face: T.face, share: T.foldShare, centre: T.centre });
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.waitForFunction(() => { const o = window.__btHudFrame && window.__btHudFrame(); return o && innerWidth === 1180 && o.cap === 'tablet'; }, null, { timeout: 60000, polling: 250 });
    const S = await look(page);
    await page.screenshot({ path: join(OUT, 'hudcap-tablet-side.png') });
    rec.ok(`tablet sideways: ${S.frame && S.frame.w + ' x ' + S.frame.h}, still within about 300 x 104`, !!S.frame && S.frame.h <= 104 && S.frame.w <= 304 && fits(S), { frame: S.frame, nums: S.nums });
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }

  /* ── 3b. ?bighud=0 sideways (0.92, under the cap): nothing capped, so the old look and its 33 px button (the
     audit's finding 3: "a cap exists here" had made it 44) ── */
  P = await enter(browser, wsPort, webPort, 'Capbig', { width: 844, height: 390 }, 'bighud=0');
  try {
    const O = await look(P.page);
    rec.ok(`?bighud=0 sideways: not capped (k ${O.probe && O.probe.k}, capped ${O.probe && O.probe.capped}), the button ${O.fold && O.fold.w} px inside the corner, no tab`,
      !!O.probe && O.probe.capped === false && !O.tab && O.fold?.w === Math.min(44, Math.floor(O.frame.h / 2)) && O.fold.w < 44, { probe: O.probe && { k: O.probe.k, capped: O.probe.capped, toggle: O.probe.toggle }, fold: O.fold, frame: O.frame });
  } finally {
    await P.ctx.close();
  }

  /* ── 4. ?hudcap=0: today's size sideways ── */
  P = await enter(browser, wsPort, webPort, 'Capoff', { width: 844, height: 390 }, 'hudcap=0');
  try {
    const O = await look(P.page);
    rec.ok(`?hudcap=0: today's frame sideways (${O.frame && O.frame.w + ' x ' + O.frame.h}), the button inside its corner as before`, !!O.frame && !O.probe?.cap && O.frame.h >= 120 && !O.tab, { frame: O.frame });
  } finally {
    await P.ctx.close();
  }
}
