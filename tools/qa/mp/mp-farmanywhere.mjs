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
 *
 * PART 2 -- WORKING A PLOT WITH THE BUTTONS (v2.3.7005, card FRM PR 5).
 * Phone C upright with real touches, no test mode (the worker's reach is
 * asked), no shovel at first; phone D sideways; a computer E (`wide: true`)
 * with E.  The cells from the page's own probe (window.__btDigCells):
 *   2a  no shovel: on grass the button says Dig and that it needs one, and
 *       no square; a press says where to get one;
 *   2b  at the town's square and at the arrival: no square, no button;
 *   2c  the shovel in the bag: the square on the aimed cell, the Dig button;
 *       a tap digs, behind the tools' hold the first time ("Getting your
 *       tools"); the plot is C's, tilled;
 *   2d  plant, water, fertilize, each by its button; the plot as the worker
 *       says;
 *   2e  D at C's plot: no square, no button; a forged water is refused
 *       `theirs`;
 *   2f  ripened (farmripe): Harvest; the carrots in the bag;
 *   2g  harvested, the plot is C's rough soil: Dig and Fill in; Fill in
 *       gives it back to grass on both;
 *   2h  sideways, C digs again and a tap ON the plot plants it;
 *   2i  a computer: E digs, and its Fill in button fills.
 * `QA_FA_PART=1` or `=2` runs one part (both by default).
 * Screenshots: tools/qa/mp/out/farmanywhere-{C,D,E}-*.png.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };
/* v2.3.7006 (card FRM, the proof): the world's door waits up to 240 s, as
   mp-desksmooth, mp-loadlift and mp-sparelater do.  On a session's 4-vCPU box
   a fresh page entered the world at 179 s with a second Chromium beside it,
   and the harness's 90 s took that for a failure: part 2 never ran (FRM part
   8's notes, three tries).  A wait is not a check: the game's own load is
   measured by mp-coldload and mp-membudget. */
const ENTER_MS = 240000;

export async function run(ctx) {
  const part = process.env.QA_FA_PART || '';
  if (!part || part === '1') await part1(ctx);
  if (!part || part === '2') await part2(ctx);
}

async function part1({ browser, wsPort, webPort, rec }) {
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

  await H.enterWorld(A, ENTER_MS);
  await H.enterWorld(B, ENTER_MS);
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

/* ── PART 2: the buttons (v2.3.7005, card FRM PR 5) ── */
async function part2({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const C = await H.newPlayer(browser, { name: 'Digger', wsPort, webPort, world: 'wheel', viewport: UPRIGHT, touch: true });
  const D = await H.newPlayer(browser, { name: 'Neighbour', wsPort, webPort, world: 'wheel', viewport: SIDEWAYS, touch: true });
  const errors = [];
  for (const P of [C, D]) P.page.on('pageerror', (e) => errors.push(P.name + ': ' + String((e && e.message) || e).slice(0, 200)));
  const stops = [C, D].map((P) => H.keepAlive(P, 10000));
  const shot = (P, name) => P.page.screenshot({ path: join(OUT, `farmanywhere-${P.name === 'Digger' ? 'C' : P.name === 'Neighbour' ? 'D' : 'E'}-${name}.png`) }).catch(() => {});
  const work = (P) => P.page.evaluate(() => (window.__btTownWork ? window.__btTownWork() : null));
  const square = (P) => P.page.evaluate(() => { const t = window.__btTownPlots && window.__btTownPlots(); return t ? t.square : null; });
  const plotOf = (P, c) => P.page.evaluate((cc) => { const p = window.__btFarm.town.cells.get(cc); return p ? { ...p } : null; }, c);
  const bag = async (id, key) => Number((((await H.adminPlayer(wsPort, id)).rpg || {}).inventory || {})[key]) || 0;
  const said = (P) => P.page.evaluate(() => (window.__btTownSaid || []).map((x) => x.text));
  const until = async (P, fn, arg, pred, timeout, label) => {
    const t0 = Date.now();
    let v = null;
    while (Date.now() - t0 < timeout) {
      v = await P.page.evaluate(fn, arg).catch(() => null);
      if (pred(v)) return v;
      await P.page.waitForTimeout(250);
    }
    console.log('  ' + label + ': last ' + JSON.stringify(v).slice(0, 300));
    return null;
  };
  const nearIs = (P, c, pred, label, timeout = 15000) => until(P, () => (window.__btTownWork ? window.__btTownWork() : null), null,
    (w) => !!w && !!w.near && w.near.c === c && pred(w), timeout, label);
  const plotIs = (P, c, pred, label, timeout = 20000) => until(P, (cc) => { const p = window.__btFarm.town.cells.get(cc); return p ? { ...p } : 'grass'; }, c, pred, timeout, label);
  /* stand at a cell's back, boots a little inside its top edge, so the cell
     your work is aimed at (a half cell in front of your boots) is it */
  const standAt = async (P, cell) => {
    for (const dy of [-56, -40, -72, -30, -90, 0]) {   /* boots in the cell's top half aim at it (the middle of that band first) */
      await H.hopTo(P, cell.x, cell.y + dy);
      await P.page.waitForTimeout(400);
      const w = await work(P);
      if (w && w.near && w.near.c === cell.c) return true;
    }
    return false;
  };
  /* a real touch at the button's middle, once it is the element on top there
     (Playwright's own tap waits for frames, and two phones' pages behind each
     other draw few: it timed out on a button standing still) */
  const tapSel = async (P, sel) => {
    /* the prompt draws on its own 150 ms look (FarmBedPrompt.jsx): wait for it */
    await P.page.waitForSelector(sel, { timeout: 4000 }).catch(() => {});
    const at = await P.page.evaluate((q) => {
      const b = document.querySelector(q);
      if (!b) return null;
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return { x, y, onTop: !!top && (top === b || b.contains(top)) };
    }, sel).catch(() => null);
    if (!at || !at.onTop) { console.log('  tap ' + sel + ': ' + JSON.stringify(at)); return false; }
    await P.page.touchscreen.tap(at.x, at.y);
    return true;
  };

  await H.enterWorld(C, ENTER_MS);
  await H.enterWorld(D, ENTER_MS);
  for (const P of [C, D]) {
    const w = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
      (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: P.name + ' in the world' }).catch(() => null);
    rec.ok('2: ' + P.name + ' is in the world (guard)', !!w, w);
    if (!w) return;
    await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
  }
  const idC = await H.readState(C, (S) => S.myId);
  const idD = await H.readState(D, (S) => S.myId);
  await H.grant(wsPort, idC, 'item', { invKey: 'seed_carrot', count: 2 }).catch(() => {});
  await H.grant(wsPort, idC, 'item', { invKey: 'compost', count: 1 }).catch(() => {});
  const looked = await H.waitFor(C, () => (window.__btTownPlots ? window.__btTownPlots() : null),
    (v) => v && v.on && v.looks >= 1 && !v.stale, { timeout: 30000, label: 'C looked at the town' }).catch(() => null);
  rec.ok('2: C reads the cap and looked at the town (guard)', !!looked, looked);
  if (!looked) return;
  const G = await H.wheelGeom();
  const cells = await C.page.evaluate(() => window.__btDigCells(2400));
  const cell = cells.find((n) => n.under === 0) || cells[0];
  const far = cells.find((n) => Math.hypot(n.x - cell.x, n.y - cell.y) > 400) || null;
  rec.ok('2: the page names open cells (' + cells.length + ') (guard)', !!cell && !!far, { cell, far });
  if (!cell || !far) return;

  /* ── 2a: no shovel ── */
  rec.ok('2a: C holds no shovel (guard)', (await bag(idC, 'farming_shovel')) === 0);
  const okAt = await standAt(C, cell);
  const w0 = await nearIs(C, cell.c, (w) => w.near.step === 'dig' && w.near.why === 'shovel', 'C no shovel');
  const btn0 = await C.page.locator('[data-farm-step="dig"]').first().textContent().catch(() => null);
  /* v2.3.7300 (card PRM): the button's words are "Need a shovel" now (the menu review's 150) */
  rec.ok('2a: no shovel: the button says Dig and that it needs one; no square', okAt && !!w0 && /[Nn]eeds? a shovel/.test(btn0 || '') && (await square(C)) === -1, { okAt, near: w0 && w0.near, btn0, square: await square(C) });
  await tapSel(C, '[data-farm-step="dig"]');
  await C.page.waitForTimeout(400);
  const s0 = await said(C);
  rec.ok('2a\': a press says where to get one', s0.some((t) => /Farmer Bro gives one, the Feed & Seed sells one/.test(t)) && !(await work(C)).work, s0.slice(-2));
  await shot(C, 'noshovel');

  if (process.env.QA_FA_STOP === '2a') { for (const stop of stops) stop(); return; }
  /* ── 2b: the town's square and the arrival ── */
  const bare = [];
  for (const [nm, x, y] of [['the square', G.cx, G.cy], ['the arrival', G.arrival.x, G.arrival.y]]) {
    await H.hopTo(C, x, y);
    await C.page.waitForTimeout(700);
    const w = await work(C);
    bare.push({ nm, near: w && w.near, square: await square(C), btn: await C.page.locator('[data-town-plot]').count() });
  }
  rec.ok('2b: at the town\'s square and the arrival: no square, no button', bare.every((b) => !b.near && b.square === -1 && b.btn === 0), bare);

  /* ── 2c: the shovel, a dig ── */
  await H.grant(wsPort, idC, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
  await standAt(C, cell);
  const w1 = await nearIs(C, cell.c, (w) => w.near.step === 'dig' && !w.near.why, 'C with a shovel');
  const sq1 = await square(C);
  rec.ok('2c: with the shovel: the square on the aimed cell and the Dig button', !!w1 && sq1 === cell.c && (await C.page.locator('[data-farm-step="dig"]').count()) === 1, { near: w1 && w1.near, sq1 });
  await shot(C, 'square');
  await tapSel(C, '[data-farm-step="dig"]');
  const held = await until(C, () => ({ hold: !!(window._gameState.current._farmArtHold), holds: (window.__btTownToolHolds || []).length }), null, (v) => v && (v.hold || v.holds > 0), 8000, 'C tools hold');
  const p1 = await plotIs(C, cell.c, (p) => p && p.mine === 1 && p.s === 'tilled', 'C dug', 40000);
  const holds = await C.page.evaluate(() => window.__btTownToolHolds || []);
  rec.ok('2c\': a tap digs, behind the tools\' hold the first time: C\'s plot, tilled', !!held && !!p1 && holds.length === 1, { held, p1, holds });
  /* v2.3.7010 (card FRM): the farmer's three moves were recoloured on the body bake's worker (farmBake.js) */
  const bodyC = await C.page.evaluate(() => window.__btFarmBody || null);
  rec.ok('2c\'\'\': the farmer\'s three moves baked on the worker, not the page', !!bodyC && bodyC.worker === 3, bodyC);
  const w2 = await nearIs(C, cell.c, (w) => w.near.step === 'plant' && w.near.fill, 'C plant');
  rec.ok('2c\'\': next: Plant and Fill in', !!w2 && (await C.page.locator('[data-farm-step="fill"]').count()) === 1, w2 && w2.near);
  await shot(C, 'dug');

  if (process.env.QA_FA_STOP === '2c') { for (const stop of stops) stop(); return; }
  /* ── 2d: plant, water, fertilize ── */
  const steps = [];
  for (const [step, pred] of [['plant', (p) => p && p.s === 'planted' && p.crop === 'carrot'], ['water', (p) => p && p.water === 1], ['feed', (p) => p && p.feed === 1]]) {
    await nearIs(C, cell.c, (w) => w.near.step === step, 'C ' + step);
    await tapSel(C, `[data-farm-step="${step}"]`);
    steps.push([step, !!(await plotIs(C, cell.c, pred, 'C ' + step + 'ed'))]);
  }
  rec.ok('2d: plant, water and fertilize by their buttons', steps.every((x) => x[1]), steps);
  await shot(C, 'growing');

  /* ── 2e: D at C's plot ── */
  await standAt(D, cell);
  await D.page.waitForTimeout(800);
  const wd = await work(D);
  const dIn = await plotOf(D, cell.c);
  const forged = await D.page.evaluate((c) => {
    const S = window._gameState.current;
    S.channel.send({ type: 'farm_act', payload: { op: 'water', spots: [c] } });
    return true;
  }, cell.c);
  const dLast = forged ? await until(D, () => window.__btFarm.last, null, (l) => !!l && !!l.err, 8000, 'D refused') : null;
  rec.ok('2e: D sees C\'s plot, has no square and no button there, and a forged water is refused theirs',
    !!dIn && !dIn.mine && (!wd || !wd.near || wd.near.c !== cell.c) && (await square(D)) !== cell.c && !!dLast && dLast.err === 'theirs', { dIn, near: wd && wd.near, dLast });
  await shot(D, 'theirs');

  /* ── 2f: ripe, harvest ── */
  const carrots0 = await bag(idC, 'crop_carrot');
  await H.devOp(wsPort, 'farmripe', idC);
  const wr = await nearIs(C, cell.c, (w) => w.near.step === 'harvest', 'C ripe', 20000);
  await tapSel(C, '[data-farm-step="harvest"]');
  const p2 = await plotIs(C, cell.c, (p) => p && p.s === 'rough' && p.mine === 1, 'C harvested');
  await C.page.waitForTimeout(800);
  const carrots1 = await bag(idC, 'crop_carrot');
  rec.ok('2f: ripened, Harvest: the carrots in the bag, the plot C\'s rough soil', !!wr && !!p2 && carrots1 > carrots0, { carrots0, carrots1, p2 });
  const drawn = await C.page.evaluate((c) => { const t = window.__btTownPlots(); const d = t.drawn.find((q) => q.c === c); return d || null; }, cell.c);
  rec.ok('2f\': a harvested plot is drawn as dug earth with its words', !!drawn && drawn.soil === 'bed-dug' && /Your plot \(1 of 6\)/.test(drawn.words || ''), drawn);

  /* ── 2g: Fill in ── */
  const wf = await nearIs(C, cell.c, (w) => w.near.step === 'dig' && w.near.fill, 'C fill offered');
  await tapSel(C, '[data-farm-step="fill"]');
  const gC = await plotIs(C, cell.c, (p) => p === 'grass', 'C filled');
  const gD = await plotIs(D, cell.c, (p) => p === 'grass', 'D filled');
  rec.ok('2g: Fill in gives the plot back to grass, on both phones', !!wf && !!gC && !!gD, { gC, gD });

  /* ── 2h: sideways, a tap on the plot ── */
  await C.page.setViewportSize(SIDEWAYS);
  await C.page.waitForTimeout(1500);
  await standAt(C, far);
  await nearIs(C, far.c, (w) => w.near.step === 'dig', 'C sideways dig');
  await tapSel(C, '[data-farm-step="dig"]');
  const p3 = await plotIs(C, far.c, (p) => p && p.s === 'tilled', 'C dug sideways', 30000);
  await H.foldBand(C).catch(() => {});   /* sideways the band covers the plot: folded, the ground is the canvas */
  await C.page.waitForTimeout(600);
  const pos = await C.page.evaluate((c) => {
    const S = window._gameState.current, t = window.__btTownPlots().drawn.find((q) => q.c === c);
    if (!t) return null;
    /* the game's canvas (the one BroTown's taps measure, as the harness's
       _npcOnPage reads it) */
    const cv = document.querySelector('canvas.brotown-canvas');
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    /* a point of the plot where the ground is on top: the canvas, or on a
       phone the two touch zones over it (TouchControls `[data-joyzone]`,
       which hand a tap to the canvas: BroTown.jsx v2.3.2305's note) --
       never its button or the band.  v2.3.7005 (FRM part 8): it asked for the
       canvas alone, which a phone never has on top (pos: null) */
    const tops = [];
    for (const [dx, dy] of [[0, 0], [40, 10], [-40, 10], [40, -20], [-40, -20], [0, 25]]) {
      const x = r.left + (t.x + dx - S.camera.x) * (S._worldScaleX || 1), y = r.top + (t.y + dy - S.camera.y) * (S._worldScaleY || 1);
      const top = document.elementFromPoint(x, y);
      if (top === cv || (top && top.closest('[data-joyzone]'))) return { x, y };
      tops.push(top ? top.tagName + (typeof top.className === 'string' && top.className ? '.' + top.className.split(' ')[0] : '') : null);
    }
    return { miss: tops };
  }, far.c);
  if (pos && !pos.miss) { await C.page.bringToFront().catch(() => {}); await C.page.touchscreen.tap(pos.x, pos.y); }
  const tapped = await until(C, () => window.__btPlotTap || null, null, (v) => !!v && v.used, 5000, 'C plot tap');
  const p4 = await plotIs(C, far.c, (p) => p && p.s === 'planted', 'C planted by a tap', 20000);
  rec.ok('2h: sideways: a dig by the button, then a tap on the plot plants it', !!p3 && !!tapped && !!p4, { p3, pos, tapped, p4 });
  await shot(C, 'sideways');

  /* ── 2i: a computer, with E ── */
  /* v2.3.7010 (card FRM): the computer bakes the farmer's moves on the page
     (`?farmworker=0`), the phones on the body bake's worker: 2i plays the
     page's road, 2c' the worker's */
  const E = await H.newPlayer(browser, { name: 'Clicker', wsPort, webPort, world: 'wheel', viewport: { width: 1280, height: 800 }, wide: true, query: 'farmworker=0' });
  E.page.on('pageerror', (e) => errors.push('E: ' + String((e && e.message) || e).slice(0, 200)));
  const stopE = H.keepAlive(E, 10000);
  await H.enterWorld(E, ENTER_MS);
  const we = await H.waitFor(E, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: 'E in the world' }).catch(() => null);
  if (we) {
    const idE = await H.readState(E, (S) => S.myId);
    await H.grant(wsPort, idE, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
    await H.waitFor(E, () => (window.__btTownPlots ? window.__btTownPlots() : null), (v) => v && v.on && v.looks >= 1 && !v.stale, { timeout: 30000, label: 'E looked' }).catch(() => null);
    const third = cells.find((n) => Math.hypot(n.x - cell.x, n.y - cell.y) > 400 && Math.hypot(n.x - far.x, n.y - far.y) > 400) || null;
    if (third) {
      await standAt(E, third);
      await nearIs(E, third.c, (w) => w.near.step === 'dig' && !w.near.why, 'E dig');
      const key = await E.page.locator('[data-farm-step="dig"]').first().getAttribute('data-key').catch(() => null);
      await E.page.bringToFront().catch(() => {});
      await E.page.keyboard.press('e');
      const pe = await plotIs(E, third.c, (p) => p && p.s === 'tilled' && p.mine === 1, 'E dug', 30000);
      await nearIs(E, third.c, (w) => w.near.fill, 'E fill');
      await E.page.click('[data-farm-step="fill"]').catch(() => {});
      const ge = await plotIs(E, third.c, (p) => p === 'grass', 'E filled');
      rec.ok('2i: a computer: E digs (the button wears E), and its Fill in fills', key === 'E' && !!pe && !!ge, { key, pe, ge });
      const bodyE = await E.page.evaluate(() => window.__btFarmBody || null);
      rec.ok('2i\': ...with `?farmworker=0` its moves baked on the page, as before v2.3.7010', !!bodyE && bodyE.worker === 0, bodyE);
      await shot(E, 'desk');
    } else rec.ok('2i: a third open cell (guard)', false, cells.length);
  } else rec.ok('2i: E is in the world (guard)', false, we);
  stopE();

  rec.ok('2: no page errors', errors.length === 0, errors.slice(0, 5));
  for (const stop of stops) stop();
  void idD;
}
