/* ═══ v2.3.6927: THE BAND FOLLOWS A TURN OF THE PHONE (card OG part 6) ═══
 *
 * Card OG part 3, building the one Bro tab: "turning a phone sideways
 * mid-session leaves the former look's band with its row over the panels;
 * it happens with `?onebro=0` too, and a fresh sideways load is fine."
 * Plays the game's default look (`lookDefault`: the former look, the one band
 * at the bottom) on a touch phone (isMobile: Playwright's viewport change
 * sends the page what an iPhone does on a turn, a trusted `resize` and an
 * `orientationchange`):
 *   1. a FRESH upright load (390 x 844) and a FRESH sideways one (844 x 390)
 *      each measure the band in three states: open on the Bro tab, open on
 *      Quests, folded;
 *   2. a third phone, loaded upright, takes each state in turn, TURNS
 *      sideways and back, takes the state again after each turn (a phone on
 *      its side rests folded: bandSideways.js), and its band's boxes (the
 *      band, its nav row, the panels or page under the row) must be the fresh
 *      load's in that orientation, within 2 px, and the row must sit above
 *      the panels.
 * Pictures (deviceScaleFactor 1): tools/qa/out/turnband-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const UP = { width: 390, height: 844 };
const SIDE = { width: 844, height: 390 };
const STATES = ['bro', 'quests', 'folded'];
const TOL = 2;

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'turnband-' + name + '.png') }); } catch (e) { /* a picture only */ }
}

/* the band's boxes: the band, its nav row, and what sits under the row (the
   columns, or a page opened inside the band) */
const boxes = (P) => P.page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  const vis = (els) => Array.from(els).find((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; }) || null;
  const dash = document.querySelector('.bt-dashboard');
  const nav = vis(document.querySelectorAll('.bt-navrail'));
  const body = vis(document.querySelectorAll('[data-dash-page]')) || vis(document.querySelectorAll('[data-one-band-cols]'));
  const fold = document.querySelector('[data-dash-fold]');
  return {
    win: { w: window.innerWidth, h: window.innerHeight },
    fold: fold ? fold.getAttribute('data-dash-fold') : null,
    dash: r(dash), nav: r(nav), body: r(body),
    bodyKind: body ? (body.hasAttribute('data-dash-page') ? 'page' : 'cols') : null,
    dashH: getComputedStyle(document.documentElement).getPropertyValue('--dash-h').trim(),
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

async function toState(P, s) {
  if (s === 'folded') { await H.foldBand(P); await P.page.waitForTimeout(800); return; }
  await H.unfoldBand(P);
  await P.page.evaluate((id) => { try { window.__broDashPanelBus.open(id); } catch (e) { /* none */ } }, s === 'bro' ? 'dashboard' : 'quests');
  await P.page.waitForTimeout(1500);
}

async function turn(P, size) {
  await P.page.setViewportSize(size);
  await P.page.waitForTimeout(2500);
}

const near = (a, b, keys) => !!a && !!b && keys.every((k) => Math.abs(a[k] - b[k]) <= TOL);
function same(got, want) {
  if (got.fold !== want.fold || got.bodyKind !== want.bodyKind) return false;
  if (!near(got.dash, want.dash, ['top', 'h'])) return false;
  if (!!want.nav !== !!got.nav || (want.nav && !near(got.nav, want.nav, ['top', 'h', 'left', 'w']))) return false;
  if (!!want.body !== !!got.body || (want.body && !near(got.body, want.body, ['top', 'h']))) return false;
  return true;
}
/* the row above the panels: nothing of the row inside what is under it */
const rowAbove = (b) => !b.nav || !b.body || b.nav.bottom <= b.body.top + 1 || b.nav.top >= b.body.bottom - 1;

export async function run({ browser, wsPort, webPort, rec }) {
  /* ── 1. the fresh loads, each orientation ── */
  const fresh = {};
  for (const [who, vp] of [['Turnup', UP], ['Turnside', SIDE]]) {
    const key = vp === UP ? 'up' : 'side';
    fresh[key] = {};
    const P = await H.newPlayer(browser, { name: who, wsPort, webPort, world: 'wheel', viewport: vp, touch: true, lookDefault: true });
    try {
      if (!(await inWorld(P, rec, who))) return;
      for (const s of STATES) {
        await toState(P, s);
        const b = await boxes(P);
        fresh[key][s] = b;
        rec.ok(`fresh ${key}, ${s}: the row above the panels ` + JSON.stringify(b), rowAbove(b) && !!b.dash, b);
        await shot(P, `fresh-${key}-${s}`);
      }
    } finally { await P.ctx?.close?.().catch(() => {}); }
  }

  /* ── 2. one phone, loaded upright, turned each way in each state ── */
  const T = await H.newPlayer(browser, { name: 'Turner', wsPort, webPort, world: 'wheel', viewport: UP, touch: true, lookDefault: true });
  try {
    if (!(await inWorld(T, rec, 'Turner'))) return;
    for (const s of STATES) {
      await toState(T, s);
      await turn(T, SIDE);
      /* a phone on its side rests folded (bandSideways.js): the state is
         taken again after the turn, as a player would, then measured */
      console.log(`  · turned sideways from ${s}, as it arrived: ` + JSON.stringify(await boxes(T)));
      await toState(T, s);
      let b = await boxes(T);
      rec.ok(`turned sideways, ${s}: the band a fresh sideways load's ` + JSON.stringify({ got: b, want: fresh.side[s] }), same(b, fresh.side[s]) && rowAbove(b), { got: b, want: fresh.side[s] });
      await shot(T, `turned-side-${s}`);
      await turn(T, UP);
      await toState(T, s);
      b = await boxes(T);
      rec.ok(`turned upright, ${s}: the band a fresh upright load's ` + JSON.stringify({ got: b, want: fresh.up[s] }), same(b, fresh.up[s]) && rowAbove(b), { got: b, want: fresh.up[s] });
      await shot(T, `turned-up-${s}`);
    }
  } finally { await T.ctx?.close?.().catch(() => {}); }
}
