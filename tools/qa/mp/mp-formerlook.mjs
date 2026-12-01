/* ═══ v2.3.6920: THE FORMER DASHBOARD IS THE DEFAULT, PLAYED (card OG PR 1) ═══
 *
 * The owner, 2026-11-29: "I just want to restore the original dashboard (3
 * panel and shorter) with the navigation buttons on top."; "Only revert the
 * menu style to what you showed but keep new features like controller etc".
 * A phone with nothing remembered plays `?ui2=0` (src/game/switches.js FORMER_LOOK).
 *
 *   1. UPRIGHT (390 x 844, touch), nothing named (`lookDefault`: the harness
 *      pins every other scenario to the new frame), a phone that remembered
 *      the two-button controls: the old nav row on top, not the new frame's
 *      header; no new menus; the controller kept (its housings); the
 *      character HUD kept; the two buttons kept (mode 5); Gear opened: its
 *      three panels' picture;
 *   2. SIDEWAYS (844 x 390): the old row still;
 *   3. THE WAY BACK: `?ui2=1` the new frame, remembered (a visit naming none
 *      keeps it); `?ui2=0` the old frame again, the choice forgotten;
 *   4. A COMPUTER (1280 x 800, `wide: true`): the old row.
 *
 * Measured from OUTSIDE the game (this test's evaluate).  Pictures
 * (deviceScaleFactor 1): tools/qa/out/formerlook-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'formerlook-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 30000 }).catch(() => {});
  await P.page.waitForTimeout(2500);
  return true;
}
const look = (P) => P.page.evaluate(() => {
  const ls = (k) => { try { return localStorage.getItem(k); } catch (e) { return 'x'; } };
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return {
    rail: vis(document.querySelector('.bt-navrail')),
    navs: Array.from(document.querySelectorAll('.bt-navrail [data-nav]')).map((el) => el.getAttribute('data-nav')),
    frame: !!document.querySelector('[data-dash-frame]'),
    menus3: !!document.querySelector('[data-menus3-dock]') || document.documentElement.classList.contains('bt-menus3'),
    housing: !!document.querySelector('[data-padhousing]'),
    hud: !!document.querySelector('[data-hudart-face], [data-hudart-badge], [data-hudart-bar], [data-hudframe-face]'),   /* v2.3.6930: or the owner's frame (no top bar) */
    mode: window.__btManual ? window.__btManual.mode() : null,
    manualKept: ls('bt_manual'),
    bighud: ls('bt_bighud'), newLook: ls('bt_newlook'), ui2: ls('bt_ui2'),
  };
});

export async function run({ browser, wsPort, webPort, rec }) {
  /* the two-button controls remembered, as the owner's phone has them (once a tab) */
  const init = () => { try { if (!sessionStorage.getItem('og-seed')) { sessionStorage.setItem('og-seed', '1'); localStorage.setItem('bt_manual', '5'); } } catch (e) { /* none */ } };
  const P = await H.newPlayer(browser, { name: 'Oldlook', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: 'manual=default', init });
  try {
    if (await inWorld(P, rec, 'upright')) {
      const a = await look(P);
      rec.ok('upright: the old nav row on top, not the new frame', a.rail && !a.frame, a);
      rec.ok('upright: the row\'s buttons ' + JSON.stringify(a.navs), a.navs.length >= 5, a.navs);
      rec.ok('upright: no new menus', !a.menus3, a);
      rec.ok('upright: the controller kept (its housings)', a.housing, a);
      rec.ok('upright: the character HUD kept', a.hud, a);
      rec.ok('upright: the big sizes not turned off', a.bighud !== '0', a.bighud);
      rec.ok('upright: the two-button controls kept', a.mode === 5 && a.manualKept === '5', a);
      await shot(P, 'upright-rest');
      await H.unfoldBand(P);
      await P.page.evaluate(() => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
      await P.page.waitForTimeout(1200);
      await shot(P, 'upright-gear');

      /* ── 2. sideways ── */
      await P.page.setViewportSize({ width: 844, height: 390 });
      await P.page.waitForTimeout(2500);
      const b = await look(P);
      rec.ok('sideways: the old nav row still', b.rail && !b.frame, b);
      await shot(P, 'sideways');
      await P.page.setViewportSize({ width: 390, height: 844 });
      await P.page.waitForTimeout(1500);

      /* ── 3. the way back, remembered ── */
      const u = new URL(P.page.url());
      u.searchParams.set('ui2', '1');
      await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      await inWorld(P, rec, '=1');
      const c = await look(P);
      rec.ok('=1: the new frame, remembered', c.frame && !c.rail && c.newLook === 'ui2', c);
      u.searchParams.delete('ui2');
      await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      await inWorld(P, rec, 'kept');
      const d = await look(P);
      rec.ok('a visit naming none keeps the new frame', d.frame && !d.rail, d);
      rec.ok('and the two buttons still kept', d.mode === 5, d.mode);
      u.searchParams.set('ui2', '0');
      await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
      await inWorld(P, rec, '=0');
      const e = await look(P);
      rec.ok('=0: the old frame again, the choice forgotten', e.rail && !e.frame && e.newLook === null, e);
    }
  } finally { await P.ctx?.close?.().catch(() => {}); }

  /* ── 4. a computer ── */
  const C = await H.newPlayer(browser, { name: 'Olddesk', wsPort, webPort, world: 'wheel', viewport: { width: 1280, height: 800 }, wide: true, lookDefault: true });
  try {
    if (await inWorld(C, rec, 'computer')) {
      const a = await look(C);
      rec.ok('computer: the old nav row, not the new frame', a.rail && !a.frame && !a.menus3, a);
      await shot(C, 'computer');
    }
  } finally { await C.ctx?.close?.().catch(() => {}); }
}
