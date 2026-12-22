/* v2.3.7172: first visit, before any trait changes. Hold the creator's
   lazy chunk back so the parent mounts without the portrait canvas.
   The roster is local test data. No key is submitted or account changed. */
import * as H from './harness.mjs';
export const lane = 'full';

async function layout(page, rec, width, height) {
  await page.setViewportSize({ width, height });
  await page.locator('.bt-login-modal .bt-login-logo').evaluate(img => img.decode());
  const view = await page.evaluate(() => {
    const panel = document.querySelector('.bt-login-modal');
    const box = sel => panel.querySelector(sel).getBoundingClientRect();
    const logo = box('.bt-login-logo'), key = box('[data-tut=login-key]'), create = box('[data-tut=login-create]');
    const note = box('.bt-login-note'), version = box('.bt-login-ver');
    // v2.3.7479: a portrait with Safari's bars and one without. With the
    // footer holding the buttons down both plates used to pass centring.
    const phone = innerWidth === 430 && (innerHeight === 774 || innerHeight === 932);
    return {
      original: getComputedStyle(panel).backgroundImage.includes('/ui/welcome/bg.webp'),
      still: !panel.querySelector('video,canvas,.bt-title-switch'),
      centered: [logo, key, create].every(r => Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2),
      accessible: logo.top >= 0 && logo.bottom <= key.top && key.bottom <= create.top && create.bottom <= note.top && version.bottom <= innerHeight + 1,
      originalPlates: !phone || (Math.abs(key.width - 360) < 1 && Math.abs(key.height - 95.5) < 1
        && Math.abs(key.top + key.height / 2 - (innerHeight === 774 ? 423 : 437)) < 3
        && Math.abs(create.top - key.bottom - innerHeight * 0.016) < 1),
    };
  });
  rec.ok(width + '×' + height + ' keeps the original painting and centered controls',
    Object.values(view).every(Boolean) && await page.locator('[data-tut=login-key]').isEnabled() && await page.locator('[data-tut=login-create]').isEnabled(), view);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Welcome', world: 'wheel', wsPort, webPort,
    viewport: { width: 430, height: 932 }, touch: true, dpr: 2,
    query: 'login=1&noresume=1&menus3=1', lookDefault: true,
    init: () => performance.setResourceTimingBufferSize(12000) });
  const page = P.page;
  const tut = (name) => page.locator('[data-tut="' + name + '"]');
  const back = () => tut('char-back').tap();
  try {
    await tut('login-create').waitFor();
    await H.uncoverDoor(page);
    // v2.3.7222. Fresh installs and devices that had selected the runner
    // must both get the owner's original painting, including on rotation.
    const art = () => page.evaluate(() => performance.getEntriesByType('resource')
      .map(e => new URL(e.name).pathname).filter(p => p.startsWith('/ui/welcome/')));
    const originalArt = paths => paths.filter(p => p === '/ui/welcome/bg.webp').length === 1
      && !paths.some(p => /\/run\/|realms-|journey\.webp|market-workshop|\.mp4$/.test(p));
    await layout(page, rec, 430, 932);
    const first = await art();
    rec.ok('only the original kingdoms at login, no journey or creator art', originalArt(first), first);
    await page.evaluate(() => localStorage.setItem('bt_title_scene', 'run'));
    const requests = [];
    page.on('request', r => requests.push(new URL(r.url()).pathname));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await tut('login-create').waitFor();
    await H.uncoverDoor(page);
    const opened = Date.now();
    for (const [width, height] of [[430,774], [320,568], [568,320], [844,390], [820,1180], [1024,768]]) {
      await layout(page, rec, width, height);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await layout(page, rec, 430, 932);
    await page.emulateMedia({ reducedMotion: null });
    // Include the old 2.5 second prewarm, even if all the layouts were fast.
    await page.waitForTimeout(Math.max(0, 3000 - (Date.now() - opened)));
    const again = await art();
    rec.ok('an old run preference never warms runner art', originalArt(again)
      && !requests.some(p => p.startsWith('/ui/welcome/run/') || p === '/ui/welcome/journey.webp'), again);
    await page.route('**/NameModal-*.js*', async route => {
      await new Promise(resolve => setTimeout(resolve, 350));
      await route.continue();
    });
    const painted = () => page.waitForFunction(() => {
      const c = document.querySelector('.bt-cc-stage canvas');
      if (!c?.width || !c.height) return false;
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] >= 128 && ++opaque > 300) return true;
      }
      return false;
    }, null, { timeout: 12000, polling: 150 }).then(() => true, () => false);
    await tut('login-create').tap();
    rec.ok('the first character is visible before touching any trait', await painted());
    rec.ok('the creator replaces the title', await page.locator('.bt-login-modal').count() === 0);
    /* v2.3.7429: a fresh device starts painted. Switch on the creator
       itself, then confirm the same preference in the saved roster. */
    const style = (id) => page.locator('[data-bro-style="' + id + '"]');
    const selected = (id) => style(id).getAttribute('aria-pressed').then(v => v === 'true');
    rec.ok('the Trait Picker opens in Default', await selected('default'));
    const original = await page.locator('.bt-cc-stage canvas').evaluate(c => c.toDataURL());
    await style('classic').tap();
    const switched = await page.waitForFunction(src => {
      const c = document.querySelector('.bt-cc-stage canvas');
      return c && c.toDataURL() !== src;
    }, original, { timeout: 12000, polling: 150 }).then(() => true, () => false);
    rec.ok('Classic redraws the character immediately', switched && await selected('classic') && await painted());
    await page.locator('[data-appearance="shirt"]').tap();
    await page.locator('.bt-cc-strip button').nth(1).tap();
    await page.locator('.bt-cc-colors-row button').first().tap();
    const shirt = () => page.evaluate(() => [localStorage.getItem('bt-shirt'), localStorage.getItem('bt-shirtcolor')]);
    const picked = await shirt();
    await style('default').tap();
    rec.ok('Default keeps the Shirt tab, garment and dye', picked.every(v => v && v !== 'none' && v !== 'default')
      && (await shirt()).join() === picked.join() && await page.locator('[data-appearance="shirt"][aria-selected=true]').count() === 1);
    await style('classic').tap();
    await tut('cc-randomize').tap();
    rec.ok('a character is still drawn after randomizing', await painted());
    await page.locator('.bt-cc-back').tap();
    await tut('login-key').tap();
    await tut('char-usekey').waitFor();
    rec.ok('an empty device offers a key without any placeholder characters', await tut('char-row').count() === 0);
    await back();
    await page.evaluate(() => {
      const list = Array.from({ length: 10 }, (_, i) => ({
        name: 'Traveler' + i, phrase: 'welcome-offline-fixture-' + i, level: i + 1,
        at: Date.now(), looked: 2, look: { sk: 'default', hr: 'none' },
      }));
      localStorage.setItem('bt_chars', JSON.stringify({ v: 1, list }));
    });
    await tut('login-key').tap();
    await tut('char-row').last().waitFor();
    rec.ok('Choose Your Bro remembers Classic', await selected('classic'));
    await style('default').tap();
    rec.ok('returning to Default keeps all ten characters', await selected('default') && await tut('char-row').count() === 10);
    for (const [width, height] of [[430, 932], [568, 320]]) {
      await page.setViewportSize({ width, height });
      const last = tut('char-menu').last();
      await last.scrollIntoViewIfNeeded();
      const checks = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect();
        const rows = [...document.querySelectorAll('[data-tut=char-row]')];
        const list = document.querySelector('.bt-picker-list');
        const separate = rows.every(el => {
          const more = box(el.nextElementSibling);
          return box(el).right <= more.left && more.width >= 44 && more.height >= 44;
        });
        const inView = el => box(el).top >= 0 && box(el).bottom <= innerHeight + 0.5;
        return {
          full: rows.length === 10 && rows[0].dataset.charLevel === '10',
          scrolled: list.scrollTop > 0 && box(rows.at(-1)).bottom <= box(list).bottom + 1,
          separate, key: inView(document.querySelector('[data-tut=char-usekey]')),
          back: inView(document.querySelector('[data-tut=char-back]')),
        };
      });
      rec.ok(width + 'px: separate options, list scrolls, key and Back stay in reach',
        Object.values(checks).every(Boolean), checks);
      await last.tap();
      await tut('char-menu-delete').tap();
      rec.ok(width + 'px: removal needs confirmation', await tut('char-confirm-go').isDisabled());
      await tut('char-confirm-cancel').tap();
      await tut('char-menu-cancel').tap();
    }
    await tut('char-usekey').tap();
    await page.locator('.bt-picker-key input').waitFor();
    await back();
    await tut('login-key').waitFor();
    rec.ok('back from Login Key leaves all ten characters in place',
      await page.evaluate(() => JSON.parse(localStorage.getItem('bt_chars')).list.length === 10));
  } finally {
    await P.ctx.close();
  }

  const desktop = await H.newPlayer(browser, { name: 'DeskWelcome', world: 'wheel', wsPort, webPort,
    viewport: { width: 1440, height: 900 }, wide: true, query: 'login=1&noresume=1&menus3=1' });
  try {
    await desktop.page.locator('[data-tut=login-create]').waitFor();
    await H.uncoverDoor(desktop.page);
    await layout(desktop.page, rec, 1440, 900);
  } finally {
    await desktop.ctx.close();
  }
}
