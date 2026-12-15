/* v2.3.7244: exercise the actual pixels. A round housing can touch the
   edge of the viewport and still leave a triangle of world exposed. */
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
    const safe = (top) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom: top ? 34 : 0 } });
    await safe(59);
    await H.enterWorld(P, 180000);
    await H.waitFor(P, (s) => s.currentZone === 'wheel' && !s._zoneLoading, Boolean, { timeout: 180000, label: 'BroTown' });
    stop = H.keepAlive(P);
    await page.waitForFunction(() => window.__btWheelMini?.place && document.querySelector('[data-map-place]') && document.querySelector('.bt-pad-grip'));
    for (const [mode, change] of [['min', H.foldBand], ['open', H.unfoldBand]]) {
      const state = await change(P, { timeout: 15000 });
      const box = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        const frame = rect('[data-hudframe]'), shell = rect('.bt-pad-shell'), grip = rect('.bt-pad-grip');
        const m = window.__btWheelMini, p = window.__btWheelPlate;
        const hits = (x, y, s) => !!document.elementFromPoint(x, y)?.closest(s);
        return { frame, m, p, grip, right: rect('.bt-pad-grip-right'), shell, seam: shell.bottom, band: rect('.bt-dashboard').top, dpr: devicePixelRatio,
          bro: hits(34, frame.top + 38, '[data-hudframe]'),
          map: hits(m.left + 60, m.top + 50, '[data-world-map-open]'),
          place: hits(p.left + p.width / 2, p.top + 10, '[data-map-place]') };
      });
      const { frame, m, p, grip, right, dpr } = box;
      rec.ok(mode + ' has one flush bar with matching top and bottom edges', state.now === mode &&
        frame.top === 59 && frame.left === 0 && frame.right === m.left && m.left + m.w === 430 &&
        frame.top === m.top && frame.height === m.h && m.h === 101 && m.w === 132, box);
      rec.ok(mode + ' keeps the location under the gauges and the map and Bro taps separate',
        p.left >= frame.left && p.left + p.width <= frame.right && p.top >= frame.top + 70 && p.top + p.height <= frame.bottom &&
        box.bro && box.map && box.place, box);
      const pic = H.decodePng(await page.screenshot({ path: join(out, 'corners-' + mode + '.png') }));
      const top = Math.round(frame.top * dpr), bottom = Math.round(frame.bottom * dpr);
      let holes = 0;
      for (let x = 0; x < pic.width; x++) {
        if (Math.max(...pic.at(x, top - 5)) > 40) holes++;
        for (const y of [top + dpr, bottom - 2 * dpr]) {
          const [r, g, b] = pic.at(x, y);
          if (!(b > g && g > r && r > 80)) holes++;
        }
      }
      rec.ok(mode + ' paints continuous steel rails and a dark status area', holes === 0, { holes });
      const seam = Math.round(box.seam * dpr);
      /* Border-image snaps the shell's left cut to a device pixel. Its
         grip can extend a fraction beyond x=0. Check every visible
         pixel at the edge, excluding the two bevels. */
      const side = [];
      for (const [x, edge] of [[0, grip], [pic.width - 1, right]]) {
        for (let y = Math.ceil((edge.top + 12) * dpr); y <= seam - 9 * dpr; y++) {
          const [r, g, b] = pic.at(x, y);
          if (r < 43 || r >= 80 || Math.abs(g - r) >= 6 || Math.abs(b - r) >= 8) side.push([x, y]);
        }
      }
      const tray = [3, pic.width - 4].map((i) => pic.at(i, seam + 6));
      rec.ok(mode + ' has straight metal grips down to the dashboard and no gap at either end',
        grip.left <= 0 && grip.left > -1 && Math.abs(grip.bottom - box.seam) < 0.5 && Math.abs(box.seam - box.band) < 0.5 &&
        right.right >= 430 && right.right < 431 && right.top === box.shell.top && right.bottom === box.seam && side.length === 0 &&
        tray.every(([r, g, b]) => b > g && g > r && b > 60), { grip, right, side: side.slice(0, 4), tray });
    }
    const toggle = page.locator('[data-hud-fold]');
    await page.touchscreen.tap(22, 59 + 85);
    await page.waitForFunction(() => !window.__btWheelMini && !document.querySelector('[data-hudframe], [data-world-map-open], [data-alerts-bell]'));
    const folded = await toggle.boundingBox();
    rec.ok('a minus tap leaves one 44 px restore button under the safe area', folded?.x === 0 && folded.y === 59 &&
      folded.width === 44 && folded.height === 44 && await toggle.getAttribute('aria-expanded') === 'false', folded);
    await page.screenshot({ path: join(out, 'corners-folded-hud.png') });
    await toggle.tap();
    await page.waitForFunction(() => window.__btWheelMini?.place && document.querySelector('[data-map-place]'));
    rec.ok('the plus brings back the gauges and the map', await page.locator('[data-hudframe-vital]').count() === 3 &&
      await toggle.getAttribute('aria-expanded') === 'true');
    await safe(0);
    await page.setViewportSize({ width: 320, height: 680 });
    await page.evaluate(() => { window.__btPlaceHold = { nml: 28, red: 0 }; });
    /* The safety button updates its kept rectangle on the next UI tick. */
    await page.waitForFunction(() => {
      const b = document.querySelector('[data-nml-badge="28"]')?.getBoundingClientRect();
      const p = window.__btWheelPlate;
      return window.__btWheelMini?.left === 188 && b && p && b.top === p.top && b.width === p.width;
    });
    const small = await page.evaluate(() => {
      const p = window.__btWheelPlate, tip = document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2);
      return { plate: window.__btMinimap.plate, risk: !!tip?.closest('[data-plate-tap]'),
        right: document.querySelector('[data-hudframe]').getBoundingClientRect().right };
    });
    rec.ok('320 px keeps the safety text and its own rules tap', small.right === 188 && small.risk &&
      small.plate.fits && small.plate.safety === 'pvp' && small.plate.sub.includes('28'), small);
    await toggle.tap();
    await page.waitForFunction(() => !window.__btWheelPlate && !document.querySelector('[data-plate-tap], [data-hudframe]'));
    await page.evaluate(() => { delete window.__btPlaceHold; });
    await page.setViewportSize({ width: 844, height: 390 });
    await H.foldBand(P, { timeout: 15000 });
    rec.ok('the HUD stays minimized through rotation and a dashboard change', await toggle.isVisible() &&
      await page.evaluate(() => !window.__btMinimap && !document.querySelector('[data-hudframe], [data-world-map-open], [data-plate-tap]')));
    await toggle.tap();
    await page.waitForFunction(() => window.__btWheelMini?.h === 132 && !document.querySelector('[data-hud-joined], [data-map-place]'));
    rec.ok('landscape restores the separate map and its plate', await page.evaluate(() =>
      window.__btWheelPlate.left >= window.__btWheelMini.left));
    await safe(59);
    await page.setViewportSize({ width: 430, height: 932 });
    await page.waitForFunction(() => window.__btWheelMini?.left === 298 && window.__btWheelMini?.top === 59 &&
      document.elementFromPoint(145, 145)?.closest('[data-map-place]'));
    await page.touchscreen.tap(145, 145);
    const opened = await page.waitForSelector('[data-world-map]', { timeout: 15000 }).then(() => true, () => false);
    rec.ok('the relocated label opens the full map after rotating back', opened);
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}
