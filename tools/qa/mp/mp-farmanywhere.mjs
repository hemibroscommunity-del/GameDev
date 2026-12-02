/* ═══ FARMING ANYWHERE IN BROTOWN, ON TWO PHONES (v2.3.7004, card FRM) ═══
 *
 * docs/specs/farm-anywhere.md §9; card FRM (docs/plan/cards/FRM.md).  The
 * parts are the card's PRs': part 1 here (PR 4, seeing the town's plots);
 * working a plot with the buttons is PR 5's part 2.
 *
 * PART 1 -- SEEING THE TOWN'S PLOTS.  Phone A upright, phone B sideways,
 * both in the world (`world: 'wheel'`) at the arrival.  A plot is put on
 * file for A through the worker's own message (A is a test-mode character,
 * whose reach is not asked, holding a shovel and a carrot seed: the page's
 * buttons come with PR 5), in the open cell nearest the arrival with a
 * flower under it, that the page's own QA probe names (window.__btDigCells:
 * the mask read off the page's grid and the Wheel's centre -- never a
 * written coordinate); both phones walk up to it:
 *   1a  both pages read the cap and have looked at the town (farm_look);
 *   1b  dug: drawn on both at its cell (the cell's centre), dug soil; A's
 *       says its next step, B's says nothing (spec §8);
 *   1c  planted and watered: a sprout in wet soil on both; A's shows its
 *       timer, B's none;
 *   1d  a stage passing (sprout -> young) shows on both WITHOUT a message
 *       (no farm_spots to B, no farm_state to A: the one stage timer);
 *   1e  what stands under the plot (the flowers the mask digs over) is
 *       undrawn while it stands;
 *   1f  filled in: gone from both.
 * Screenshots: tools/qa/mp/out/farmanywhere-{A,B}-*.png.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const A = await H.newPlayer(browser, { name: 'Plotter', wsPort, webPort, world: 'wheel', viewport: UPRIGHT, touch: true });
  const B = await H.newPlayer(browser, { name: 'Watcher', wsPort, webPort, world: 'wheel', viewport: SIDEWAYS, touch: true });
  const errors = [];
  if (process.env.QA_FA_FRAMES) A.page.on('websocket', (ws) => {   /* QA_FA_FRAMES=1: A's farm frames, both ways */
    ws.on('framereceived', (f) => { const t = String(f.payload); if (/farm_/.test(t)) console.log('  A IN  ' + t.slice(0, 200)); });
    ws.on('framesent', (f) => { const t = String(f.payload); if (/farm_/.test(t)) console.log('  A OUT ' + t.slice(0, 200)); });
  });
  for (const P of [A, B]) P.page.on('pageerror', (e) => errors.push(P.name + ': ' + String((e && e.message) || e).slice(0, 200)));
  /* a player who touches nothing goes idle and lets the socket go: a key now and then */
  const stops = [A, B].map((P) => H.keepAlive(P, 10000));
  const shot = (P, name) => P.page.screenshot({ path: join(OUT, `farmanywhere-${P === A ? 'A' : 'B'}-${name}.png`) }).catch(() => {});
  const plots = (P) => P.page.evaluate(() => (window.__btTownPlots ? window.__btTownPlots() : null));
  const drawnAt = (P, c) => P.page.evaluate((cc) => {
    const t = window.__btTownPlots && window.__btTownPlots();
    return t ? t.drawn.find((d) => d.c === cc) || null : null;
  }, c);

  await H.enterWorld(A);
  await H.enterWorld(B);
  for (const P of [A, B]) {
    const w = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
      (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: P.name + ' in the world' }).catch(() => null);
    rec.ok(P.name + ' is in the world (guard)', !!w, w);
    if (!w) return;
    await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
  }
  const idA = await H.readState(A, (S) => S.myId);
  await H.devOp(wsPort, 'testmode', idA, { on: true });
  await H.grant(wsPort, idA, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
  await H.grant(wsPort, idA, 'item', { invKey: 'seed_carrot', count: 2 }).catch(() => {});
  const inv = ((await H.adminPlayer(wsPort, idA)).rpg || {}).inventory || {};
  rec.ok('A holds a shovel and a carrot seed (guard)', inv.farming_shovel >= 1 && inv.seed_carrot >= 1, { shovel: inv.farming_shovel, seed: inv.seed_carrot });

  /* B counts every farm_spots it takes in, A every farm_state */
  await B.page.evaluate(() => {
    const fb = window.__btFarm; window.__spotsIn = 0;
    const orig = fb.applySpots.bind(fb);
    fb.applySpots = (p) => { window.__spotsIn += 1; return orig(p); };
  });
  await A.page.evaluate(() => {
    const fb = window.__btFarm; window.__stateIn = 0;
    const orig = fb.apply.bind(fb);
    fb.apply = (p) => { window.__stateIn += 1; return orig(p); };
  });

  /* ── 1a ── */
  const looked = [];
  for (const P of [A, B]) {
    const t = await H.waitFor(P, () => (window.__btTownPlots ? window.__btTownPlots() : null),
      (v) => v && v.on && v.inSight && v.looks >= 1 && !v.stale, { timeout: 30000, label: P.name + ' looked at the town' }).catch(() => null);
    looked.push(t ? { on: t.on, looks: t.looks, long: t.long } : await plots(P));
  }
  rec.ok('1a: both pages read the cap and looked at the town', looked.every((t) => t && t.on && t.looks >= 1), looked);
  if (!looked.every((t) => t && t.on)) return;

  const cells = await A.page.evaluate(() => window.__btDigCells(2400));
  /* the nearest with something dug over under it (the flowers: none is
     within a screen of the arrival), else the nearest; both phones walk
     up to it, A to its back (south: where a plot is worked from) */
  const cell = cells.find((n) => n.under > 0) || cells[0];
  rec.ok('1a\': the page names open cells near A (' + cells.length + ', ' + cells.filter((n) => n.under > 0).length + ' over flowers)', !!cell, cells.slice(0, 3));
  if (!cell) return;
  await H.hopTo(A, cell.x, cell.y + 110);
  await H.hopTo(B, cell.x + 230, cell.y + 30);
  await A.page.waitForTimeout(1500);
  const send = (op, crop) => A.page.evaluate(({ c, op, crop }) => {
    const S = window._gameState.current;
    const payload = { op, spots: [c], reqId: 'qa-' + op + '-' + Date.now().toString(36) };
    if (crop) payload.crop = crop;
    return { sent: S.channel.send({ type: 'farm_act', payload }), status: S._realtimeStatus || null };
  }, { c: cell.c, op, crop }).then(async (r) => { await A.page.waitForTimeout(700); return [r, await A.page.evaluate(() => window.__btFarm.last)]; })
    .then(([r, last]) => { console.log('  ' + op + ': ' + JSON.stringify(r) + ' ' + JSON.stringify(last).slice(0, 200)); return last; });

  /* ── 1b ── */
  await send('dig');
  const seen = async (P, test, label, timeout = 15000) => {
    const t0 = Date.now();
    let d = null;
    while (Date.now() - t0 < timeout) {
      d = await drawnAt(P, cell.c);
      if (d && test(d)) return d;
      await P.page.waitForTimeout(250);
    }
    console.log('  ' + label + ': last ' + JSON.stringify(d));
    return d && test(d) ? d : null;
  };
  const near = (d) => d && Math.abs(d.x - cell.x) < 1 && Math.abs(d.y - cell.y) < 1;
  const a1 = await seen(A, (d) => d.soil === 'bed-dug', 'A dug');
  const b1 = await seen(B, (d) => d.soil === 'bed-dug', 'B dug');
  rec.ok('1b: dug: drawn on both at its cell, dug soil', near(a1) && near(b1), { a1, b1, cell });
  rec.ok('1b\': A\'s says its next step, B\'s says nothing', !!(a1 && a1.mine && /Planting/.test(a1.words || '')) && !!(b1 && !b1.mine && b1.words === null), { a: a1 && a1.words, b: b1 && b1.words });
  await shot(A, 'dug'); await shot(B, 'dug');

  /* ── 1c ── */
  await send('plant', 'carrot');
  await A.page.waitForTimeout(600);
  await send('water');
  const a2 = await seen(A, (d) => d.soil === 'bed-wet' && d.crop === 'carrot-sprout' && /\d+[ms]/.test(d.words || ''), 'A planted');
  const b2 = await seen(B, (d) => d.soil === 'bed-wet' && d.crop === 'carrot-sprout', 'B planted');
  rec.ok('1c: planted and watered: a sprout in wet soil on both', !!(a2 && b2), { a2, b2 });
  rec.ok('1c\': A\'s shows its timer, B\'s none', !!(a2 && /\d+[ms]/.test(a2.words || '')) && !!(b2 && b2.words === null), { a: a2 && a2.words, b: b2 && b2.words });
  await shot(A, 'sprout'); await shot(B, 'sprout');

  /* ── 1d: the stage passes by the clock alone ── */
  if (a2 && b2) {
  const due = await A.page.evaluate((c) => {
    const fb = window.__btFarm, p = fb.town.cells.get(c);
    return p ? { left: p.plantedAt + (p.readyAt - p.plantedAt) / 3 - fb.serverNow() } : null;
  }, cell.c);
  const before = { spots: await B.page.evaluate(() => window.__spotsIn), state: await A.page.evaluate(() => window.__stateIn) };
  const wait = Math.max(0, (due && due.left) || 0) + 20000;
  const a3 = await seen(A, (d) => d.crop === 'carrot-young', 'A young', wait);
  const b3 = await seen(B, (d) => d.crop === 'carrot-young', 'B young', 20000);
  const after = { spots: await B.page.evaluate(() => window.__spotsIn), state: await A.page.evaluate(() => window.__stateIn) };
  rec.ok('1d: a stage passing shows on both (sprout -> young, ' + Math.round(((due && due.left) || 0) / 1000) + ' s)', !!(a3 && b3), { a3, b3 });
  rec.ok('1d\': ...without a message (no farm_spots to B, no farm_state to A)', after.spots === before.spots && after.state === before.state, { before, after });
  await shot(A, 'young'); await shot(B, 'young');
  }

  /* ── 1e ── */
  const pa = await plots(A), pb = await plots(B);
  const ua = pa && pa.under, ub = pb && pb.under;
  rec.ok('1e: what stands under the plot is undrawn while it stands (' + cell.under + ' in the cell; ' + (ua && ua.under) + ' undrawn on A, ' + (ub && ub.under) + ' on B)',
    !!ua && !!ub && ua.under === cell.under && ub.under === cell.under && ua.drawn === 0 && ub.drawn === 0, { cell: cell.under, a: ua, b: ub });

  /* ── 1f ── */
  await send('harvest');   /* not ripe: refused, and the crop stays */
  await A.page.waitForTimeout(500);
  await H.devOp(wsPort, 'farmripe', idA);
  await A.page.waitForTimeout(600);
  await send('harvest');
  await A.page.waitForTimeout(600);
  await send('fill');
  const gone = async (P) => {
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      if (!(await drawnAt(P, cell.c))) return true;
      await P.page.waitForTimeout(250);
    }
    return false;
  };
  const ga = await gone(A), gb = await gone(B);
  const pa2 = await plots(A);
  rec.ok('1f: filled in: gone from both, and what stood under it drawn again', ga && gb && pa2 && pa2.under.under === 0, { ga, gb, under: pa2 && pa2.under });

  rec.ok('no page errors', errors.length === 0, errors.slice(0, 5));
  for (const stop of stops) stop();
}
