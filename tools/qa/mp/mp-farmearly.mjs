/* ═══ v2.3.7011 (card FRM): `?farmearly=1`, THE FARMER'S MOVES MADE WHEN THE DIG SQUARE SHOWS ═══
 *
 * The first town dig of a session waited behind "Getting your tools…" while
 * the farmer's moves were made: 4.4 s from tap to plot on a session's box, a
 * later dig 2.0 s.  With the switch the making starts, unveiled, as soon as
 * the dig square first shows (game/farmTools.js farmEarlyOn,
 * game/farmTrip.js warmTownTools).  One phone, `?farmearly=1`:
 *
 *   1. the moves are made while you stand at the square, before any tap,
 *      with no veil and no hold; the graphics chip's MB before and after,
 *      in the report (the PR body's number);
 *   2. the first dig needs no hold, and its tap-to-plot is in the report
 *      beside a second dig's (the floor);
 *   3. off the town's safe ground the moves are let go of, as without it.
 *
 * Off (no switch), the first dig's hold is today's: mp-farmanywhere 2c'
 * (one hold), and the node pins of town-plots.test §9.
 */
import * as H from './harness.mjs';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };

export async function run({ browser, wsPort, webPort, rec }) {
  const A = await H.newPlayer(browser, { name: 'Early', wsPort, webPort, world: 'wheel', viewport: PHONE, touch: true, query: 'farmearly=1' });
  const stop = H.keepAlive(A, 10000);
  try {
    await H.enterWorld(A, 240000);
    const inW = await H.waitFor(A, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 300000, label: 'in the world' }).catch(() => null);
    rec.ok('the phone is in the world (guard)', !!inW, inW);
    if (!inW) return;
    const id = await H.readState(A, (S) => S.myId);
    await H.grant(wsPort, id, 'item', { invKey: 'farming_shovel', count: 1 });
    await A.page.waitForTimeout(3000);
    const farmState = () => A.page.evaluate(() => (window.__btStandIns ? window.__btStandIns().farm.state : null));
    const gpu = () => A.page.evaluate(() => { const m = window.__btGpuTex ? window.__btGpuTex(16) : null; return m && !m.err ? +m.mb.toFixed(1) : null; });
    const holds = () => A.page.evaluate(() => (window.__btTownToolHolds || []).length);
    const cells = (await A.page.evaluate(() => (window.__btDigCells ? window.__btDigCells(2400) : []))).filter((n) => n.under === 0);
    rec.ok('open cells named (guard)', cells.length >= 2, cells.length);
    if (cells.length < 2) return;
    const s0 = await farmState();
    const mb0 = await gpu();
    rec.ok('at the arrival, before any square: the moves not made (guard)', s0 !== 'ready', s0);

    /* stand where the game's aim lands on the cell (mp-farmanywhere's standAt) */
    const standAt = async (cell) => {
      for (const dy of [-56, -40, -72, -30, -90, 0]) {
        await H.hopTo(A, cell.x, cell.y + dy);
        await A.page.waitForTimeout(400);
        const w = await A.page.evaluate(() => (window.__btTownWork ? window.__btTownWork() : null));
        if (w && w.near && w.near.c === cell.c) return Date.now();
      }
      return 0;
    };
    const dig = async (cell) => {
      await A.page.waitForFunction(() => !!document.querySelector('[data-farm-step="dig"]'), null, { timeout: 30000 });
      const at = await A.page.evaluate(() => { const r = document.querySelector('[data-farm-step="dig"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const t0 = Date.now();
      await A.page.touchscreen.tap(at.x, at.y);
      let p = null;
      while (!p && Date.now() - t0 < 40000) {
        p = await A.page.evaluate((c) => { const q = window.__btFarm && window.__btFarm.town.cells.get(c); return q && q.mine ? q.s : null; }, cell.c);
        if (!p) await A.page.waitForTimeout(50);
      }
      return { ms: Date.now() - t0, s: p };
    };
    const fill = async () => {
      await A.page.waitForTimeout(2500);
      await A.page.evaluate(() => { const b = document.querySelector('[data-farm-step="fill"]'); if (b) b.click(); });
      await A.page.waitForTimeout(2000);
    };

    /* 1. at the square, before any tap */
    const c1 = cells[0];
    const arrived = await standAt(c1);
    let made = null, madeMs = null;
    for (const t1 = Date.now(); Date.now() - t1 < 30000;) {
      made = await farmState();
      if (made === 'ready') { madeMs = Date.now() - arrived; break; }
      await A.page.waitForTimeout(200);
    }
    const veil = await A.page.evaluate(() => !!document.querySelector('.bt-zone-loading'));
    const mb1 = await gpu();
    const h1 = await holds();
    rec.ok(`1: the moves made at the square before any tap (${madeMs} ms after arriving), no veil, no hold; the graphics chip ${mb0} -> ${mb1} MB`,
      !!arrived && made === 'ready' && !veil && h1 === 0, { arrived: !!arrived, made, madeMs, veil, h1, mb0, mb1 });

    /* 2. the first dig: no hold; then a second, the floor */
    const d1 = await dig(c1);
    const h2 = await holds();
    rec.ok(`2: the first dig needs no hold: tap to plot ${d1.ms} ms`, d1.s === 'tilled' && h2 === 0, { d1, h2 });
    await fill();
    const c2 = cells.find((n) => Math.hypot(n.x - c1.x, n.y - c1.y) > 500) || cells[1];
    await standAt(c2);
    await A.page.waitForTimeout(1500);
    const d2 = await dig(c2);
    rec.ok(`2': a second dig (the floor): tap to plot ${d2.ms} ms`, d2.s === 'tilled', d2);
    await fill();

    /* 3. off the safe ground the moves are let go of */
    /* just past the safe ground's edge, toward the Flame Fields' first
       monsters (mp-farmfree's way out, which glides there from BroTown; the
       hops toward a land's far tier never moved the player on the box) */
    /* a new character is kept on the safe ground until Mayor Bro is met
       (wheelHome.js wheelCommonsGate): the first quest taken, as the
       harness opens the lands (H.openLands) */
    await H.openLands(A, wsPort);
    await H.waitFor(A, (S) => !!(S.rpg && S.rpg._quests && S.rpg._quests.tut_1), (v) => v, { timeout: 15000, label: 'the first quest taken' }).catch(() => null);
    const { WHEEL_CENTRE, WHEEL_SAFE_R, WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const at = WHEEL_SPAWNS.ember.points[0];
    const ra = Math.max(1, Math.hypot(at[0] - WHEEL_CENTRE[0], at[1] - WHEEL_CENTRE[1]));
    const ko = (WHEEL_SAFE_R + 300) / ra;
    const out = { x: Math.round(WHEEL_CENTRE[0] + (at[0] - WHEEL_CENTRE[0]) * ko), y: Math.round(WHEEL_CENTRE[1] + (at[1] - WHEEL_CENTRE[1]) * ko) };
    await H.glideTo(A, out.x, out.y, { speed: 450, timeoutMs: 120000 });
    let gone = null;
    for (const t2 = Date.now(); Date.now() - t2 < 20000;) {
      gone = await farmState();
      if (gone !== 'ready' && gone !== 'loading') break;
      await A.page.waitForTimeout(300);
    }
    const mb2 = await gpu();
    const where = await A.page.evaluate((c) => { const S = window._gameState.current; return { z: S.currentZone, x: Math.round(S.player.x), y: Math.round(S.player.y), fromCentre: Math.round(Math.hypot(S.player.x - c[0], S.player.y - c[1])), tools: !!S._townTools }; }, WHEEL_CENTRE);
    rec.ok(`3: off the safe ground the moves are let go of (${gone}; the graphics chip ${mb2} MB)`, gone !== 'ready' && gone !== 'loading', { gone, mb2, where, out });
  } finally {
    stop();
  }
}
