/*
 * v2.3.7040: mp-townpines -- near BroTown a tree is a pine, and a pine can be cut (card TRE).
 *
 * The owner, 2026-12-02: "The trees close to Brotown can't be cut down and
 * get confusing to replace oak tree props in town with all pine trees".
 * Every oak the town's grounds and the commons put down is a tier-1 tree
 * node now (public/tools/world/core/placing.js nodeTrees,
 * tools/world/bake-wheel-spawns.mjs addNodeTrees).  On an upright iPhone in
 * the Wheel this:
 *   1. finds the pines standing on the TOWN's own ground (only the new ones
 *      can: the commons' first six are kept off it, the bake's clearTown) --
 *      read from the plan by H.wheelGeom(), never a coordinate;
 *   2. walks from the Town Hall's steps (where a login puts you) to the
 *      nearest of them, in hops the worker agrees with;
 *   3. taps it, lets the hits land, swipes the chop, and reads pine wood in
 *      the bag FROM THE WORKER;
 *   4. sees the cut pine as a stump (its node not alive) -- it grows back as
 *      every node does.
 * Picture: tools/qa/mp/out/townpines-cut.png.
 *
 *   node tools/qa/mp/run.mjs townpines
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const FOOT_DY = 27;   /* game/tierTrees.js: the trunk's foot, north of the node's point */

/* mp-tiertrees' walk (mp-harvestbar's): H.hopTo's 100 px a hop, checked against the worker */
async function travel(P, wsPort, myId, tx, ty, maxLegs = 200) {
  const worker = async () => ((await H.adminPlayer(wsPort, myId).catch(() => null)) || {}).live || {};
  const here = () => H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
  const apart = (L, c) => typeof L.x === 'number' && Math.hypot(L.x - c.x, L.y - c.y) > 60;
  for (let leg = 0; leg < maxLegs; leg++) {
    const L = await worker();
    const c = await here();
    if (apart(L, c)) {
      await P.page.waitForTimeout(900);
      const L2 = await worker();
      const c2 = await here();
      if (apart(L2, c2) && Math.hypot(L2.x - L.x, L2.y - L.y) < 2) {
        await P.page.evaluate(({ x, y }) => { const S = window._gameState.current; S.player.x = x; S.player.y = y; S.player.vx = 0; S.player.vy = 0; }, { x: L2.x, y: L2.y });
        await P.page.waitForTimeout(500);
      }
      continue;
    }
    if (Math.hypot(tx - c.x, ty - c.y) < 8) return true;
    await H.hopTo(P, tx, ty, { tries: 4 });
  }
  return false;
}

/* mp-tiertrees' tap: a finger on the trunk, a little over its foot */
async function tapTree(P, id, tries = 6) {
  for (let i = 0; i < tries; i++) {
    await P.page.evaluate(({ nid, up }) => {
      const S = window._gameState.current;
      const n = (S.gatherNodes || []).find((g) => g.id === nid);
      if (!n) return;
      const cv = document.querySelector('canvas');
      const rc = cv.getBoundingClientRect();
      const x = rc.left + (n.x - S.camera.x) * (S._worldScaleX || 1);
      const y = rc.top + (n.y - up - S.camera.y) * (S._worldScaleY || 1);
      const mk = (t) => new TouchEvent(t, { bubbles: true, cancelable: true,
        touches: t === 'touchend' ? [] : [new Touch({ identifier: 77, target: cv, clientX: x, clientY: y })],
        changedTouches: [new Touch({ identifier: 77, target: cv, clientX: x, clientY: y })] });
      cv.dispatchEvent(mk('touchstart'));
      cv.dispatchEvent(mk('touchend'));
    }, { nid: id, up: FOOT_DY + 30 });
    await P.page.waitForTimeout(300);
    if (await H.readState(P, (S) => !!S._extraction && S._extraction.skill === 'woodcutting')) return true;
  }
  return false;
}

/* mp-wheelnodes' swipe: pointer moves 16 ms apart in one run on the page's thread */
const swipeChop = (P, cue) => P.page.evaluate(([cx, cy]) => {
  const S = window._gameState.current;
  const ev = (t, x, y) => window.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: y,
    pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: true }));
  ev('pointerdown', cx, cy);
  const t0 = performance.now();
  let step = 0, lastProg = 0, next = t0;
  while (performance.now() - t0 < 12000) {
    while (performance.now() < next) { /* the phone's 16 ms */ }
    next += 16;
    const k = step % 12, v = k < 6 ? -26 + 52 * k / 6 : 26 - 52 * (k - 6) / 6;
    ev('pointermove', cx + v, cy + Math.sin(step) * 3);
    step++;
    const ex = S._extraction;
    if (ex) lastProg = ex.progress || 0;
    if (!ex || ex.status !== 'ready' || lastProg >= 1) break;
  }
  ev('pointerup', cx, cy);
  return { lastProg: +lastProg.toFixed(2), ms: Math.round(performance.now() - t0), moves: step };
}, [cue.x, cue.y]);

const srvInv = async (wsPort, id) => {
  const a = await H.adminPlayer(wsPort, id).catch(() => ({}));
  return (a && (a.inventory || (a.rpg && a.rpg.inventory) || (a.live && a.live.inventory))) || {};
};

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const G = await H.wheelGeom();
  /* the town's own ground, by the plan (one blueprint cell) */
  const townIdx = G.F.regionIds.indexOf('town');
  const inTown = (x, y) => {
    const bp = G.buildBlueprint(G.plan, { x: Math.floor(x / G.cellG), y: Math.floor(y / G.cellG), w: 1, h: 1 });
    return bp.reg[0] === townIdx;
  };
  const P = await H.newPlayer(browser, { name: 'Pinebro', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel' });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  const stopAlive = H.keepAlive(P, 15000);
  try {
    await H.enterWorld(P);
    const myId = await H.readState(P, (S) => S.myId);
    const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, n: (S.gatherNodes || []).length }),
      (v) => v.zone === 'wheel' && !v.loading && v.n > 0, { timeout: 120000, label: 'into the Wheel, its nodes in' }).catch(() => null);
    rec.ok('in BroTown, with the resources in (guard)', !!inW, inW);
    if (!inW) return;
    const bar = await P.page.evaluate(() => (document.body.innerText || '').includes('BroTown'));
    rec.ok('the top bar says BroTown (the world, not the retired map)', bar === true);
    await P.page.addStyleTag({ content:
      '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
    await H.grant(wsPort, myId, 'item', { invKey: 'woodcutting_axe', count: 1 }).catch(() => {});
    await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 20 });
    await H.waitFor(P, (S) => ((S.rpg || {}).inventory || {}).woodcutting_axe > 0, (v) => v, { timeout: 20000, label: 'the axe' }).catch(() => null);

    /* the trees you cut, and which stand in the town */
    const trees = await P.page.evaluate(() => (window._gameState.current.gatherNodes || [])
      .filter((n) => n && n.nodeType === 'tree' && (n.gatherLvl || 1) === 1)
      .map((n) => ({ id: n.id, x: n.x, y: n.y, alive: n.alive !== false })));
    const town = trees.filter((t) => inTown(t.x, t.y));
    rec.ok(`pines stand inside the town now (${town.length} of the ${trees.length} tier-1 trees)`, town.length >= 6, { town: town.length, all: trees.length });
    if (!town.length) return;
    /* from the Town Hall's steps, the nearest */
    await travel(P, wsPort, myId, G.arrival.x, G.arrival.y, 40);
    const from = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
    town.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    const t = town[0];
    const far = Math.round(Math.hypot(t.x - from.x, t.y - from.y));
    console.log(`  the nearest town pine ${t.id}, ${far} px from the Town Hall's steps`);
    /* beside it, a little south and east of its trunk (its picture whole on the screen) */
    const there = await travel(P, wsPort, myId, t.x + 40, t.y + 20);
    rec.ok(`walked ${far} px from the Town Hall to it, the worker agreeing`, there === true, { there, t });
    await P.page.waitForTimeout(800);
    const look = await P.page.evaluate((nid) => {
      const n = (window._gameState.current.gatherNodes || []).find((g) => g.id === nid);
      return { node: !!n, alive: n ? n.alive !== false : null };
    }, t.id);
    rec.ok('the pine is there and standing (guard)', look.node && look.alive === true, look);
    await P.page.screenshot({ path: join(OUT, 'townpines-pine.png') });

    const invBefore = await srvInv(wsPort, myId);
    const started = await tapTree(P, t.id);
    rec.ok('tapping the town pine starts a chop', started === true);
    const ready = started ? await H.waitFor(P, (S) => (S._extraction ? S._extraction.status : null), (v) => v === 'ready',
      { timeout: 60000, label: 'the pine\'s hits land' }).catch(() => null) : null;
    const probe = ready ? await P.page.evaluate(() => (window.__btHarvest ? window.__btHarvest() : null)) : null;
    rec.ok('its hits land and the swipe opens (guard)', !!(probe && probe.status === 'ready' && probe.cue), probe);
    if (probe && probe.cue) {
      const sw = await swipeChop(P, probe.cue);
      const ended = await H.waitFor(P, (S) => !S._extraction, (v) => v === true, { timeout: 8000, label: 'the chop ends' }).catch(() => false);
      rec.ok('the swipe finishes the chop', ended === true && sw.lastProg >= 0.85, sw);
      let got = {};
      for (let i = 0; i < 20; i++) {
        await P.page.waitForTimeout(400);
        const after = await srvInv(wsPort, myId);
        got = {};
        for (const k of Object.keys(after)) { const d = (after[k] || 0) - (invBefore[k] || 0); if (d > 0) got[k] = d; }
        if (Object.keys(got).some((k) => k.startsWith('wood_'))) break;
      }
      console.log(`    the worker credited ${JSON.stringify(got)}`);
      rec.ok('a pine log is in the bag (read from the worker)', (got.wood_pine_log || 0) > 0, got);
      /* (the page's own read, the node's id handed in: a waitFor's function runs in the page) */
      let stump = null;
      for (let i = 0; i < 30 && stump !== false; i++) {
        stump = await P.page.evaluate((nid) => { const n = (window._gameState.current.gatherNodes || []).find((g) => g.id === nid); return n ? n.alive !== false : null; }, t.id);
        if (stump !== false) await P.page.waitForTimeout(500);
      }
      rec.ok('...and the pine is a stump, to grow back as every node does', stump === false, { stump });
      await P.page.waitForTimeout(600);
      await P.page.screenshot({ path: join(OUT, 'townpines-cut.png') });
    }
    rec.ok('no page errors', errors.length === 0, errors.slice(0, 5));
  } finally {
    stopAlive();
    await P.ctx.close().catch(() => {});
  }
}
