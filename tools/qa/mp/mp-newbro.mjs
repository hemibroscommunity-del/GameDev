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
 *      8 a drawn facing, 12 a rendered one), and moving;
 *   4. a picture of him running in each facing (for the owner), in
 *      test-results/newbro/.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as H from './harness.mjs';
import { FRAMES } from '../../../src/rendering/newBroRun.js';   /* v2.3.7165: a facing's count (no imports) */
export const lane = 'full';

const WALK = [['south', ['s']], ['southwest', ['s', 'a']], ['east', ['d']], ['northeast', ['w', 'd']], ['north', ['w']]];
const OUT = path.resolve('test-results/newbro');

const fetched = (P) => P.page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name.replace(/^https?:\/\/[^/]+/, '').split('?')[0]));
const figure = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer;
  const d = R && R.playerDisplayRaw && R.playerDisplayRaw();
  return d ? { pose: d._animPose, dir: d._animDir, frame: d._animFrame != null ? d._animFrame : null } : null;
});

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Newbro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, dpr: 2, query: 'newbro=1' });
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
      /* the picture round HIM (the camera does not hold him in the middle) */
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
      await P.page.screenshot({ path: path.join(OUT, `run-${dir}.png`), clip: { x: Math.max(0, cx - 75), y: Math.max(0, cy - 110), width: 150, height: 150 } }).catch(() => {});
      for (const k of keys) await P.page.keyboard.up(k);
      await P.page.waitForTimeout(400);
      seen.push({ dir, a, b });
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
    rec.ok(`4. pictures of him running in ${OUT}`, fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).length === WALK.length);
  } finally { await P.ctx.close().catch(() => {}); }
}
