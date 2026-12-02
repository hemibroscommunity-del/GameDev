/* ═══ v2.3.6960: LIT 2D, LOOKED AT (card LIT, PR 1) ═══
 *
 * The world's things lit as if they had depth (src/rendering/litShape.js):
 * an upright phone (390 x 844 at 3x) in the world's BroTown, photographed by
 * day lit, by night lit, and with `?lit=0` (today's picture).  This box draws
 * in software, where lit stays flat by default (TRAPS §225), so the lit
 * pictures ask `?lit=1`.  Read off the probe: lit on, shapes laid under the
 * pages that loaded, their MB.
 * Pictures: tools/qa/mp/out/litlook-{day,night,off}.png.
 * BT_QA_LIT_ONLY=day|night|off takes one picture.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const SHOTS = [
  { name: 'day', query: 'lit=1&tod=day', lit: true },
  /* the world is held at daylight (timeOfDay.js setAlwaysDay): the night's
     light held by hand -- no sun, the moon, a lantern at the player */
  { name: 'night', query: 'lit=1', lit: true, hold: { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] } },
  { name: 'off', query: 'lit=0&tod=day', lit: false },
  /* the woods (the commons' oaks and orchards): asked by BT_QA_LIT_ONLY=woods or woods-off only */
  { name: 'woods', query: 'lit=1', lit: true, woods: true, asked: true },
  { name: 'woods-off', query: 'lit=0', lit: false, woods: true, asked: true },
];

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const only = process.env.BT_QA_LIT_ONLY || '';
  for (const s of SHOTS) {
    if (only ? !only.split(',').includes(s.name) : s.asked) continue;
    const P = await H.newPlayer(browser, { name: 'Lit' + s.name, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query: s.query });
    try {
      await H.enterWorld(P);
      const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 90000, label: 'into the world (' + s.name + ')' }).catch(() => null);
      rec.ok(s.name + ': in the world (guard)', !!ok, ok);
      if (!ok) continue;
      if (s.woods) {
        const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
        const at = WHEEL_SPAWNS.verdant.points[0];
        await H.glideTo(P, at[0], at[1]);
      }
      if (s.hold) await P.page.evaluate((h) => window.__btLitHold && window.__btLitHold(h), s.hold);
      /* the town's pages in, a few frames drawn */
      await P.page.waitForTimeout(6000);
      const lit = await P.page.evaluate(() => (window.__btLit ? window.__btLit() : null));
      const here = await P.page.evaluate(() => {
        const t = document.body.innerText || '';
        return { brotown: /BroTown/.test(t), oldTown: /(^|\n)Town(\n|$)/.test(t) };
      });
      if (!s.woods) rec.ok(s.name + ': BroTown, not the old map', here.brotown && !here.oldTown, here);
      if (s.lit) {
        rec.ok(s.name + ': lit on, shapes laid under the pages', !!(lit && lit.on && lit.pages > 0), lit);
      } else {
        rec.ok(s.name + ': lit off, no shape fetched', !!(lit && !lit.on && lit.pages === 0 && lit.pictures === 0), lit);
      }
      await P.page.screenshot({ path: join(OUT, 'litlook-' + s.name + '.png') });

    } finally {
      await P.ctx.close().catch(() => {});
    }
  }
}
