/* ═══ v2.3.7165: ?newbro=1, THE NEW BRO'S RUN IN PLACE OF TODAY'S (card ART) ═══
 *
 * The proof of the character remake (docs/CHARACTER-REMAKE-PLAN.md part 5,
 * step 5; src/rendering/newBro.js).  On an upright phone opened with
 * ?newbro=1, in BroTown:
 *   1. his run's five sheets were fetched (public/sprites/newbro/);
 *   2. today's run was NOT (the memory law: never loaded beside it): no
 *      jog-<dir> body sheet, its colour numbers, its head overlays, the
 *      walking armour's jog sheets or the knight figure (the swing's legs,
 *      jog-<dir>-legs, are the swing's own: not counted);
 *   3. walking in each of the five facings he is on the run pose, its frame
 *      one of that facing's sheet's (src/rendering/newBroRun.js FRAMES:
 *      8 or 12 a drawn facing, 12 a rendered one), and moving;
 *   4. a picture of him running in each facing (for the owner), in
 *      test-results/newbro/, and one of him standing after it (stand-<dir>);
 *   5. in a hat (v2.3.7165, the owner: "East run still looks a little weird
 *      I think objects like hats sit a little small on it?"), the hat sits on
 *      his running head as it sits on his standing head, in every facing:
 *      the hat's size running over standing, against his head's (newBroRun.js
 *      HEAD_FIT, his figure's SCALE against tables/look.js BODY_DIR_SCALE
 *      .stand), within 3% (it was 13% small running right, 23% big running
 *      down-left: newBro.js traitPose, newBroHeadFit).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as H from './harness.mjs';
import { FRAMES, HEAD_FIT, SCALE } from '../../../src/rendering/newBroRun.js';   /* v2.3.7165: a facing's count (no imports) */
import { BODY_DIR_SCALE } from '../../../src/rendering/tables/look.js';   /* v2.3.7165: the standing figure's size (no imports) */
export const lane = 'full';

const WALK = [['south', ['s']], ['southwest', ['s', 'a']], ['east', ['d']], ['northeast', ['w', 'd']], ['north', ['w']]];
const OUT = path.resolve('test-results/newbro');
const HAT = 'cowboy-hat';   /* v2.3.7165: a hat of the common kind (0.87 of its standing fit running right, before) */
const INIT = `try { localStorage.setItem('bt-headwear', '${HAT}'); localStorage.setItem('bt-hatcolor', 'default'); } catch (e) {}`;

const fetched = (P) => P.page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name.replace(/^https?:\/\/[^/]+/, '').split('?')[0]));
const figure = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer;
  const d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  const h = d && d._headwearSprite;
  return d ? { pose: d._animPose, dir: d._animDir, frame: d._animFrame != null ? d._animFrame : null, hat: h && h.visible ? Math.abs(h.scale.y) : null } : null;
});
/* a picture round HIM (the camera does not hold him in the middle) */
async function shoot(P, file) {
  const at = await P.page.evaluate(() => {
    const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
    const c = document.querySelector('canvas');
    if (!d || !c) return null;
    const g = d.getGlobalPosition(), r = c.getBoundingClientRect();
    const k = r.width / (R.app && R.app.screen ? R.app.screen.width : r.width);
    return { x: r.left + g.x * k, y: r.top + g.y * k };
  }).catch(() => null);
  const vp = P.page.viewportSize();
  const cx = at ? at.x : vp.width / 2, cy = at ? at.y : vp.height / 2;
  await P.page.screenshot({ path: path.join(OUT, file), clip: { x: Math.max(0, cx - 75), y: Math.max(0, cy - 110), width: 150, height: 150 } }).catch(() => {});
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Newbro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, dpr: 2, query: 'newbro=1', init: INIT });
  try {
    await H.enterWorld(P);
    const inW = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (guard)', !!inW, inW);
    if (!inW) return;
    await P.page.waitForTimeout(7000);   /* the WELCOME banner gone */
    fs.mkdirSync(OUT, { recursive: true });
    const seen = [];
    for (const [dir, keys] of WALK) {
      for (const k of keys) await P.page.keyboard.down(k);
      await P.page.waitForTimeout(900);
      const a = await figure(P);
      await P.page.waitForTimeout(250);
      const b = await figure(P);
      await shoot(P, `run-${dir}.png`);
      /* v2.3.7165: a diagonal's keys let go in one go (desktopControls onKeyUp reads e.key), so no frame
         sees one held alone and he stands facing the way he ran; then Playwright's own, already up */
      await P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});
      for (const k of keys) await P.page.keyboard.up(k);
      await P.page.waitForTimeout(900);
      const c = await figure(P);   /* v2.3.7165: standing, the same facing */
      await shoot(P, `stand-${dir}.png`);
      seen.push({ dir, a, b, c });
    }
    const got = await fetched(P);
    const runs = got.filter((u) => /^\/sprites\/newbro\/run-[a-z]+\.png$/.test(u));
    rec.ok(`1. his run's sheets fetched (${runs.length} of 5)`, new Set(runs).size === 5, runs);
    const old = got.filter((u) => /\/jog-[a-z]+(-head)?\.(png|webp)$/.test(u) || /\/look\/(bodyheads\/)?jog-/.test(u) || /\/gearwalk\/.*-jog-/.test(u) || /\/fullset\//.test(u) || /\/gear\/[^?]*\/jog-/.test(u));
    rec.ok(`2. today's run not fetched (${old.length} of its sheets)`, old.length === 0, old.slice(0, 12));
    const moving = seen.filter((s) => s.a && s.a.pose === 'jog' && s.b && s.b.pose === 'jog');
    rec.ok(`3. on the run in every facing (${moving.map((s) => s.a.dir).join(', ')})`, moving.length === WALK.length, seen);
    const frames = seen.flatMap((s) => [s.a && s.a.frame, s.b && s.b.frame]).filter((n) => n != null);
    /* v2.3.7165: a facing's own count (a drawn strip has its own); a mirrored facing reads the most */
    const most = (d) => (typeof FRAMES === 'number' ? FRAMES : (FRAMES[d] || Math.max(...Object.values(FRAMES))));
    const inSheet = seen.every((s) => [s.a, s.b].every((f) => !f || f.frame == null || (f.frame >= 0 && f.frame < most(f.dir))));
    rec.ok(`3. the frames are their facing's sheet's and they move (${frames.join(' ')})`, frames.length > 0 && inSheet && new Set(frames).size > 2, seen.map((s) => [s.dir, s.a && s.a.frame, s.b && s.b.frame]));
    rec.ok(`4. pictures of him running and standing in ${OUT}`, fs.readdirSync(OUT).filter((f) => /^(run|stand)-[a-z]+\.png$/.test(f)).length === 2 * WALK.length);
    /* v2.3.7165: the hat's size running over standing, over his head's: 1 is the hat sitting on his running head as standing */
    const fit = seen.map((s) => {
      const run = s.b && s.b.pose === 'jog' ? s.b.hat : null, stand = s.c && s.c.pose === 'stand' ? s.c.hat : null;
      const head = (HEAD_FIT[s.dir] || 1) * SCALE / ((BODY_DIR_SCALE.stand && BODY_DIR_SCALE.stand[s.dir]) || 1);
      return { dir: s.dir, standing: s.c && s.c.dir, run, stand, fit: run && stand ? +(run / stand / head).toFixed(3) : null };
    });
    rec.ok(`5. a ${HAT} sits on his running head as standing (${fit.map((f) => f.dir + ' ' + f.fit).join(', ')})`, fit.every((f) => f.standing === f.dir && f.fit != null && Math.abs(f.fit - 1) <= 0.03), fit);
  } finally { await P.ctx.close().catch(() => {}); }
}
