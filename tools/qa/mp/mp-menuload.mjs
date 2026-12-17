/* v2.3.7196 (PERF). Exercise the production split with the actual game.
   A slow panel request must not hold up play or reopen a dismissed menu.
   Run against the built site with node tools/qa/mp/run.mjs menuload. */
import * as H from './harness.mjs';

export const lane = 'full';

export async function run({ browser, wsPort, webPort, rec }) {
  // The harness normally pins ui2 on and menus3 off. Let the game choose
  // the frame and request menus3 so the frame's own default decides.
  const P = await H.newPlayer(browser, { name: 'Dockload', wsPort, webPort, world: 'wheel',
    viewport: { width: 390, height: 844 }, touch: true, lookDefault: true, query: 'menus3=1' });
  const { page } = P;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const requests = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const loaded = () => window.__btLazyCode.loaded().includes('Menus3Panel');
  const read = () => page.evaluate(() => ({
    on: !!window.__btMenus3?.on(), open: !!window.__btMenus3?.panelState().open,
    visible: !!document.querySelector('[data-menus3-panel]'),
    controlsHidden: document.documentElement.classList.contains('bt-menus3-hide-ctl'),
    loaded: window.__btLazyCode.loaded().filter(n => n === 'Menus3Panel').length,
  }));
  try {
    const initial = await read();
    const assets = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(e => /\/Menus3Panel-[^/]+\.(js|css)/.test(e.name)).map(e => e.name));
    rec.ok('the default dashboard starts without the alternate panel script and styles',
      !initial.on && !initial.loaded && !assets.length, { initial, assets });

    const url = new URL(page.url());
    url.searchParams.set('ui2', '1');
    await page.route(/\/assets\/Menus3Panel-[^/]+\.js/, async route => {
      requests.push(route.request().url());
      await gate;
      await route.continue().catch(() => {});
    });
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await H.enterWorld(P);
    await page.waitForSelector('[data-menus3-dock="bro"]', { timeout: 120000 });
    const pending = await read();
    rec.ok('the enabled layout requests the panel before the first open and remains playable while it loads',
      pending.on && !pending.open && !pending.loaded && requests.length === 1, { pending, requests });

    const toggle = () => page.evaluate(() => window.__btMenus3.go('dock.bro'));
    await toggle();
    await page.waitForFunction(() => window.__btMenus3.panelState().open);
    const during = await read();
    await toggle();
    release();
    await page.waitForFunction(loaded);
    const closed = await read();
    rec.ok('closing during the download restores controls and stays closed on arrival',
      during.open && !during.visible && !closed.open && !closed.visible && !closed.controlsHidden, { during, closed });

    await toggle();
    await page.waitForSelector('[data-menus3-panel][data-menus3-menu="bro"] .m3-bag');
    const shown = await read();
    rec.ok('the next open shows the Bag with a single request and a single load',
      shown.visible && shown.loaded === 1 && requests.length === 1, { shown, requests });

    url.searchParams.set('menus3', '0');
    url.searchParams.set('codelazy', '0');
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(loaded);
    const eager = await read();
    rec.ok('codelazy=0 fetches the code even with the alternate menus off, without opening them',
      !eager.on && eager.loaded === 1 && !eager.visible, eager);
    rec.ok('no page errors', errors.length === 0, errors);
  } finally {
    release();
    await P.ctx.close().catch(() => {});
  }
}
