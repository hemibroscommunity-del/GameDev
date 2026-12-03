/* ═══ v2.3.7090 (card ART, part 7): THE OWNER'S PAINTED MEADOW GRASS, IN THE WORLD ═══
 *
 * The owner, 2026-12-03, painted the commons' ground to judge the world's
 * look in the game beside today's: *"Here's the result"*.  Under
 * `?paintedground=1` the ground worker lays public/world/ground/
 * commons-painted-A.png in both of the commons' versions' place
 * (ground-worker.js PAINTED).  An upright phone (390 x 844, dpr 3) in the
 * Wheel's BroTown, twice -- without the switch and with it -- walks out of
 * the town to the nearest commons grass (worked out from the plan here,
 * never written down: the material map round the arrival) and looks by day
 * and by night (the night held by `__btTod`; `?lit=1`, the box's software
 * chip draws flat otherwise).  Asserted:
 *   1. without the switch the painted file is never asked for;
 *   2. with it, it is, and today's commons files are not;
 *   3. both players stand on the commons grass (the worker's own `where`).
 * Pictures: tools/qa/mp/out/paintedground-{today,painted}-{day,night}.png.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };

/* the nearest commons cell to the arrival, game px from it (the plan's material map) */
async function nearestCommons() {
  const G = await H.wheelGeom();
  const { materialMap } = await import(H.REPO + '/public/tools/world/core/ground.js');
  const R = 60, RIM = 8, cg = G.cellG, ax = G.arrival.x, ay = G.arrival.y;
  const bx0 = Math.floor(ax / cg) - R, by0 = Math.floor(ay / cg) - R;
  const bp = G.buildBlueprint(G.plan, { x: bx0, y: by0, w: 2 * R, h: 2 * R });
  const mm = materialMap(G.plan, bp);
  const ci = mm.ids.indexOf('commons');
  let best = null;
  /* a cell with commons all round it (RIM cells each way: the ground's edges are a blurred share, so the
     grass only wins clearly a few cells in), so the view is the grass, not its edge */
  for (let y = 1; y < 2 * R - 1; y++) for (let x = 1; x < 2 * R - 1; x++) {
    let all = true;
    for (let k = -RIM; k <= RIM && all; k++) for (let l = -RIM; l <= RIM && all; l++) {
      const yy = y + k, xx = x + l;
      if (yy < 0 || xx < 0 || yy >= 2 * R || xx >= 2 * R || mm.mat[yy * 2 * R + xx] !== ci) all = false;
    }
    if (!all) continue;
    const gx = (bx0 + x + 0.5) * cg, gy = (by0 + y + 0.5) * cg, d = Math.hypot(gx - ax, gy - ay);
    if (!best || d < best.d) best = { d, dx: gx - ax, dy: gy - ay };
  }
  return best;
}

/* this box's first join of a cold local worker sometimes never answers ("Still connecting"): once more */
async function look(...a) {
  try { return await lookOnce(...a); } catch (e) {
    if (!/into the Wheel/.test(String(e && e.message))) throw e;
    console.log('    the way in timed out on this box: once more');
    return lookOnce(...a);
  }
}
async function lookOnce(browser, wsPort, webPort, query, label, to, OUT, rec) {
  /* the game logs out after 2 minutes without input (BroTown.jsx IDLE_LOGOUT_MS), which this box's way in
     can take: the input clock kept fresh from the page's start while the test stands and looks */
  const init = () => { setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 1000); };
  const P = await H.newPlayer(browser, { name: label, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query, init });
  const asked = [];
  const note = (r) => { const u = r.url(); if (/\/world\/ground\/commons-/.test(u)) asked.push(u.replace(/^.*\/world\/ground\//, '').replace(/\?.*$/, '')); };
  P.page.on('request', note);
  P.page.on('worker', (w) => { try { w.on && w.on('request', note); } catch (e) { /* older playwright */ } });
  P.ctx.on('request', note);
  const errs = [];
  P.page.on('console', (m) => { if (m.type() === 'error' || /ground|worker/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
  P.page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  try {
    await H.enterWorld(P);
    await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
      { timeout: 240000, label: 'into the Wheel' }).catch(async (e) => {
      const st = await P.page.evaluate(() => { try { const w = window.__btWorldTrial && window.__btWorldTrial.stats; return w ? { error: w.error, loads: w.loads, failures: w.failures, partial: w.partial } : null; } catch (x) { return String(x); } }).catch(() => null);
      console.log('    ' + label + ': not in the world; the ground ' + JSON.stringify(st) + '; errors ' + JSON.stringify(errs.slice(0, 8)) + '; asked ' + JSON.stringify(asked));
      await P.page.screenshot({ path: join(OUT, `paintedground-${label}-stuck.png`) }).catch(() => {});
      throw e;
    });
    const myId = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 15 }).catch(() => null);
    /* the game logs out after 2 minutes without input (BroTown.jsx IDLE_LOGOUT_MS), which a slow box's
       way in can take: the input clock kept fresh while the test stands and looks */
    const home = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
    console.log(`    ${label}: in the world at ${Math.round(home.x)}, ${Math.round(home.y)}`);
    await H.glideTo(P, home.x + to.dx, home.y + to.dy);
    await P.page.waitForTimeout(8000);   /* the pieces round laid (a slow box) */
    const top = await P.page.evaluate(() => document.body.innerText.includes('BroTown'));
    const at = await H.readState(P, (S) => ({ x: Math.round(S.player.x), y: Math.round(S.player.y) }));
    const off = Math.hypot(at.x - (home.x + to.dx), at.y - (home.y + to.dy));
    rec.ok(label + `: the world (BroTown on the screen), standing on the commons' grass (${Math.round(off)} game px from the spot)`, top && off < 48, { at, home });
    await P.page.screenshot({ path: join(OUT, `paintedground-${label}-day.png`) });
    /* v2.3.7090 (job 2): `?grasswind=1` -- the wind's quads over the grass, and three moments of it */
    if (/grasswind=1/.test(query)) {
      const wp = await P.page.evaluate(() => (window.__btWind ? window.__btWind.probe() : null));
      console.log('    ' + label + ': the wind ' + JSON.stringify(wp));
      rec.ok(label + ': the wind over the grass is drawn (its program built, a quad on each grass piece in view)', !!(wp && wp.ok === true && wp.live && wp.meshes > 0), wp);
      for (const [n, sec] of [['a', 40.2], ['b', 40.9], ['c', 41.6]]) {
        await P.page.evaluate((x) => window.__btWind.hold(x), sec);
        await P.page.waitForTimeout(1500);
        await P.page.screenshot({ path: join(OUT, `paintedground-${label}-gust-${n}.png`) });
      }
      await P.page.evaluate(() => window.__btWind.hold(null));
    }
    /* v2.3.7090 (job 2): `?grasstufts=1` -- tufts on the grass round you, a hard count */
    if (/grasstufts=1/.test(query)) {
      const tp = await P.page.evaluate(() => (window.__btTufts ? window.__btTufts.probe() : null));
      console.log('    ' + label + ': the tufts ' + JSON.stringify(tp));
      rec.ok(label + ': tufts stand on the grass round you, no more than the hard count', !!(tp && tp.loaded && tp.live && tp.placed > 0 && tp.placed <= tp.max), tp);
      await P.page.screenshot({ path: join(OUT, `paintedground-${label}-tufts.png`) });
      /* PREVIEW 4 (the owner: "it doesn't cover any shoes"): the bed at the feet -- tufts drawn over the shoes
         (the depth pass's front layer) while he stands, and at every look while he walks across the grass */
      const front = async () => P.page.evaluate(() => (window.__btTufts.bed() || []).filter((t) => t.layer === 'gatherNodesFront').length);
      const standing = await front();
      rec.ok(label + `: standing, ${standing} tufts of the bed drawn in front of his feet`, standing > 0, { standing });
      const here = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
      const walk = H.glideTo(P, here.x + 90, here.y + 30, { speed: 110 });
      const seen = [];
      for (let k = 0; k < 6; k++) { await P.page.waitForTimeout(250); seen.push(await front()); }
      await walk;
      rec.ok(label + `: walking, tufts in front of his feet at every look (${seen.join(', ')})`, seen.every((n) => n > 0), { seen });
      await P.page.waitForTimeout(1500);
      await P.page.screenshot({ path: join(OUT, `paintedground-${label}-feet.png`) });
    }
    /* the worker's idle sweep may have logged a slow way in out (its banner): the ground stays drawn */
    await P.page.evaluate(() => { window.__btTod = 'night'; });
    await P.page.waitForTimeout(5000);
    await P.page.screenshot({ path: join(OUT, `paintedground-${label}-night.png`) });
    return [...new Set(asked)];
  } finally {
    await P.ctx.close().catch(() => {});
  }
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const to = await nearestCommons();
  rec.ok('the plan has commons grass near the arrival (guard)', !!to, to);
  if (!to) return;
  console.log(`    the nearest commons grass: ${Math.round(to.d)} game px from the arrival (${Math.round(to.dx)}, ${Math.round(to.dy)})`);
  /* v2.3.7090 (job 2): the tufts' look (`BT_QA_PG_ONLY=tufts` alone) */
  if (process.env.BT_QA_PG_ONLY === 'tufts' || !process.env.BT_QA_PG_ONLY) {
    await look(browser, wsPort, webPort, 'lit=1&thawjudge=0&paintedground=1&grasstufts=1', 'tufts', to, OUT, rec);
    if (process.env.BT_QA_PG_ONLY === 'tufts') return;
  }
  /* v2.3.7090 (job 2): the wind's look (`BT_QA_PG_ONLY=wind` runs it alone: this box is slow) */
  if (process.env.BT_QA_PG_ONLY !== 'ground') {
    await look(browser, wsPort, webPort, 'lit=1&thawjudge=0&paintedground=1&grasswind=1', 'wind', to, OUT, rec);
    if (process.env.BT_QA_PG_ONLY === 'wind') return;
  }
  /* the painted look first (BT_QA_PG_ORDER=today-first the other way): each on a fresh box's worth of time */
  let today, painted;
  if (process.env.BT_QA_PG_ORDER === 'today-first') {
    today = await look(browser, wsPort, webPort, 'lit=1&thawjudge=0', 'today', to, OUT, rec);
    painted = await look(browser, wsPort, webPort, 'lit=1&thawjudge=0&paintedground=1', 'painted', to, OUT, rec);
  } else {
    painted = await look(browser, wsPort, webPort, 'lit=1&thawjudge=0&paintedground=1', 'painted', to, OUT, rec);
    today = await look(browser, wsPort, webPort, 'lit=1&thawjudge=0', 'today', to, OUT, rec);
  }
  console.log('    asked for: today ' + JSON.stringify(today) + '; painted ' + JSON.stringify(painted));
  rec.ok('without the switch the painted picture is never asked for, today\'s are', !today.includes('commons-painted-A.png') && today.some((u) => /commons-[AB]\.png/.test(u)), today);
  rec.ok('with the switch the painted picture is asked for, and today\'s commons pictures are not', painted.includes('commons-painted-A.png') && !painted.some((u) => /commons-[AB]\.png/.test(u)), painted);
}
