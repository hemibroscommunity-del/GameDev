/* v2.3.7244: the boxes already touched the edges when terrain showed
   through. Check the painted pixels in BroTown, including the two places
   where the old 13px fill ended before the steel met the screen. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Corner', wsPort, webPort, world: 'wheel',
    viewport: { width: 430, height: 932 }, touch: true, dpr: 3, lookDefault: true });
  const { page } = P;
  const out = join(H.REPO, 'tools/qa/out');
  mkdirSync(out, { recursive: true });
  let stop;
  try {
    const cdp = await P.ctx.newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
    await H.enterWorld(P, 180000);
    await H.waitFor(P, (s) => s.currentZone === 'wheel' && !s._zoneLoading, Boolean, { timeout: 180000, label: 'BroTown' });
    stop = H.keepAlive(P);
    await page.waitForFunction(() => window.__btWheelMini && document.querySelector('[data-hud-ring]') && document.querySelector('.bt-pad-shell'));
    for (const [mode, change] of [['min', H.foldBand], ['open', H.unfoldBand]]) {
      const state = await change(P, { timeout: 15000 });
      const box = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        const frame = rect('[data-hudframe]'), shell = rect('.bt-pad-shell');
        const map = window.__btWheelMini;
        return { top: frame.top, left: frame.left, mapTop: map.top, right: map.left + map.w,
          seam: shell.bottom, band: rect('.bt-dashboard').top, scale: frame.height / 72, dpr: devicePixelRatio };
      });
      rec.ok(mode + ' has flush frames and a continuous controller seam', state.now === mode &&
        box.top === 59 && box.mapTop === box.top && box.left === 0 && box.right === 430 && Math.abs(box.seam - box.band) < 0.5, box);
      const pic = H.decodePng(await page.screenshot({ path: join(out, 'corners-' + mode + '.png') }));
      const y = Math.round(box.top * box.dpr), x = pic.width - 1;
      const a = Math.round(14 * box.scale * box.dpr);
      const hud = [pic.at(a, y), pic.at(0, y + a), pic.at(x - 5, y - 12)];
      const mini = [pic.at(x - 3, y + 3), pic.at(x, y)];
      const dark = (rgb) => Math.max(...rgb) < 40;
      rec.ok(mode + ' covers the status area, both ends of the HUD curve and the minimap corner', hud.every(dark) && mini.every(dark), { hud, mini });
      const seam = Math.round(box.seam * box.dpr);
      const ends = [3, x - 3].map((i) => pic.at(i, seam - 18));
      const tray = [3, x - 3].map((i) => pic.at(i, seam + 6));
      rec.ok(mode + ' closes both ends above and below the seam', ends.every(dark) &&
        tray.every(([r, g, b]) => b > g && g > r && b > 60), { ends, tray });
    }
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}
