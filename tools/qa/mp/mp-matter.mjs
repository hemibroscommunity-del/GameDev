/* ═══ v2.3.7140: THE MATTER TABLE, PLAYED (card MAT, PR 1) ═══
 *
 * The owner, 2026-12-03: one table for how things behave (hair, cloth,
 * leaf ...; src/game/matterTable.js, docs/ART-REMAKE-PLAN.md part 12).  Each
 * PR of card MAT proves its matter here on an upright phone in the world's
 * BroTown, moving by the table's rule (and, from PR 2, still with its switch
 * off).
 *
 * PR 1, CLOTH: the owner's look with the crimson cape worn on the page
 * (capeCatalog.js __btSetCape), standing south (the panels behind him, the
 * hood in front, neither tilted), then jogging east and west: the panels'
 * tilt read off the sprite each time is the cloth rule's for that facing
 * (east +0.75 rad, mirrored west -0.75: the shipped table, tables/look.js),
 * the hood's 0 (it rides the skull); and stopping, the tilt back to 0.  The
 * numbers are pinned against the old inline code by matter-table.test §3;
 * this is the drawn sprite agreeing on a real phone page.
 * Pictures: tools/qa/mp/out/matter-cape-{stand,east,west}.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';

export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const OWNER_LOOK = `try {
  localStorage.setItem('bt-species', 'monkey'); localStorage.setItem('bt-skin', 'red');
  localStorage.setItem('bt-hair', 'afro'); localStorage.setItem('bt-haircolor', 'white');
  localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none');
  localStorage.setItem('bt-pants', 'blue'); localStorage.setItem('bt-shoes', 'blue');
} catch (e) {}
/* this box can sit minutes on the loading screen untouched, and the page's idle logout then logs the bro out
   ("You were away") before the world is up: the test counts as input from the page's first moment */
setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 2000);`;

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'Matter', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', init: OWNER_LOOK });
  try {
    await H.enterWorld(P);
    const inWorld = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
      { timeout: 300000, label: 'into the world' }).catch(() => null);
    if (!inWorld) writeFileSync(join(OUT, 'matter-stuck.png'), await P.page.screenshot());
    if (!inWorld) console.log('    not in the world: ' + JSON.stringify(await H.readState(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, myId: S.myId })).catch((e) => String(e))));
    rec.ok('in the world (guard)', !!inWorld, inWorld);
    if (!inWorld) return;
    await P.page.waitForTimeout(5000);
    await H.closeNpcDialogue(P).catch(() => {});
    const worn = await P.page.evaluate(() => { if (!window.__btSetCape) return false; window.__btSetCape('crimson'); const S = window._gameState.current; S.monsters = []; return true; });
    rec.ok('the crimson cape worn on the page (guard)', worn, worn);
    await P.page.waitForTimeout(3000);
    const read = () => P.page.evaluate(() => {
      const R = window._pixiRenderer;
      const d = R && R.playerDisplayRaw ? R.playerDisplayRaw() : null;
      const one = (s) => (s && s.visible ? { rot: +s.rotation.toFixed(4), x: +s.x.toFixed(2) } : null);
      const S = window._gameState.current;
      return { front: d ? one(d._capeSprite) : null, back: d ? one(d._capeBackSprite) : null, pose: S._myPose || null, k: d && d._matterMemo && d._matterMemo.cape ? d._matterMemo.cape.k : null };
    });
    const stick = (x, y) => P.page.evaluate(([x, y]) => { const S = window._gameState.current; S.stickX = x; S.stickY = y; }, [x, y]);
    const shot = async (tag) => { writeFileSync(join(OUT, 'matter-cape-' + tag + '.png'), await P.page.screenshot()); };
    /* standing south */
    await stick(0, 1); await P.page.waitForTimeout(250); await stick(0, 0); await P.page.waitForTimeout(1500);
    const stand = await read();
    await shot('stand');
    console.log('    standing south: ' + JSON.stringify(stand));
    rec.ok('standing south: the panels behind and the hood in front, neither tilted (cloth\'s rule: no swing standing)',
      !!(stand.front && stand.back && stand.front.rot === 0 && stand.back.rot === 0), stand);
    rec.ok('the cape\'s strength read once from the table (1: today\'s swing)', stand.k === 1, stand.k);
    /* jogging east, then west: the tilt the table gives */
    const jog = async (x, tag) => {
      await stick(x, 0);
      const seen = [];
      for (let i = 0; i < 6; i++) { await P.page.waitForTimeout(300); seen.push(await read()); }
      await shot(tag);
      await stick(0, 0);
      await P.page.waitForTimeout(1500);
      return { seen, after: await read() };
    };
    const tiltOf = (r) => (r.back || r.front || {}).rot;
    const east = await jog(1, 'east');
    console.log('    jogging east: ' + JSON.stringify(east.seen.map(tiltOf)) + '; stopped ' + JSON.stringify(east.after));
    rec.ok('jogging east: the panels swing +0.75 rad by cloth\'s rule (the shipped east tilt)', east.seen.some((r) => Math.abs(tiltOf(r) - 0.75) < 1e-3), east.seen);
    rec.ok('jogging east: the hood rides the skull (tilt 0)', east.seen.every((r) => !r.back || !r.front || r.front.rot === 0), east.seen);
    rec.ok('stopped: the swing back to 0', tiltOf(east.after) === 0, east.after);
    const west = await jog(-1, 'west');
    console.log('    jogging west: ' + JSON.stringify(west.seen.map(tiltOf)));
    rec.ok('jogging west (mirrored east): the panels swing -0.75 rad', west.seen.some((r) => Math.abs(tiltOf(r) + 0.75) < 1e-3), west.seen);
  } finally {
    await P.ctx.close().catch(() => {});
  }
}
