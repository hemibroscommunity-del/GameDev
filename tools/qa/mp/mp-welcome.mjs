/* v2.3.7172: first visit, before any trait changes. Hold the creator's
   lazy chunk back so the parent mounts without the portrait canvas.
   The roster is local test data. No key is submitted or account changed. */
import * as H from './harness.mjs';
export const lane = 'full';

/* v2.3.7500: observe every phase even if entry is instant on this device. */
function observe() {
  performance.setResourceTimingBufferSize(12000);
  window.splashPhases = [];
  /* v2.3.7501: simulate iOS permission APIs; the title must never call them. */
  window.splashPermissionCalls = [];
  for (const name of ['DeviceOrientationEvent', 'DeviceMotionEvent']) {
    const api = window[name] || function () {};
    Object.defineProperty(api, 'requestPermission', { configurable: true, value: () => {
      window.splashPermissionCalls.push(name);
      return Promise.resolve('denied');
    } });
    if (!window[name]) Object.defineProperty(window, name, { configurable: true, value: api });
  }
  new MutationObserver(records => {
    if (records.length) {
      const stage = document.querySelector('.bt-splash[data-phase]');
      if (stage && window.splashPhases.at(-1) !== stage.dataset.phase) window.splashPhases.push(stage.dataset.phase);
    }
  }).observe(document, { attributes: true, attributeFilter: ['data-phase'], childList: true, subtree: true });
}
async function layout(page, rec, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(() => {
    const c = document.querySelector('.bt-splash canvas[data-hero][data-feet]');
    return c && Math.abs(c.width / c.height - innerWidth / innerHeight) < .01;
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  const view = await page.evaluate(() => {
    const box = sel => document.querySelector(sel).getBoundingClientRect();
    const logo = box('.bt-login-logo'), key = box('[data-tut=login-key]'), create = box('[data-tut=login-create]');
    const note = box('.bt-login-note'), version = box('.bt-login-ver');
    const scene = document.querySelector('.bt-splash');
    const button = b => b.left >= 0 && b.right <= innerWidth + 1 && b.height >= 44 && b.bottom <= note.top + 1 &&
      !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('button:enabled');
    const feet = Number(scene.querySelector('canvas').dataset.feet);
    return {
      painting: scene.dataset.layers === '5' && scene.dataset.painted === 'true',
      visible: getComputedStyle(document.querySelector('.bt-login-shell')).opacity === '1',
      hero: feet > innerHeight * .35 && feet < key.top,
      corner: logo.left >= 0 && logo.left < 45 && logo.top >= 0 && logo.top < 65 && logo.right < innerWidth / 2,
      plates: button(key) && button(create) && (innerWidth > innerHeight
        ? key.right < create.left && Math.abs(create.top - key.top) < 2
        : key.bottom < create.top && Math.abs(key.left - create.left) < 2),
      footer: version.bottom <= innerHeight + 1,
    };
  });
  rec.ok(width + '×' + height + ' keeps hero, logo, both plates and footer in reach', Object.values(view).every(Boolean), view);
}

async function enter(page, rec, action, reduce = false) {
  const prompt = page.locator('[data-tut=splash-tap]');
  await prompt.waitFor();
  const logo = page.locator('.bt-login-logo');
  const first = await logo.boundingBox();
  const errors = await page.locator('.bt-splash img').evaluateAll(imgs => imgs.filter(i => !i.complete || !i.naturalWidth).length);
  rec.ok('five paintings decoded before the entry gesture', !errors && await page.locator('.bt-splash[data-layers="5"] img').count() === 5);
  rec.ok('title paint never requests motion access', !(await page.evaluate(() => window.splashPermissionCalls.length)));
  const alpha = await page.evaluate(async () => {
    const seeds = [[135,151],[215,174],[305,177],[653,145],[362,228],[235,256]];
    const read = async img => {
      await img.decode();
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const at = ([x,y]) => ctx.getImageData(Math.round(x*c.width/1200), Math.round(y*c.height/400), 1, 1).data[3];
      return { holes: seeds.map(at), solid: [[85,160],[600,220],[1100,150]].map(at) };
    };
    const mask = new Image(); mask.src = '/ui/welcome/splash/layer5-logo-mask.webp?v=2.3.7501';
    return [await read(document.querySelector('.bt-login-logo')), await read(mask)];
  });
  rec.ok('logo and sheen reveal all six formerly white gaps while gold stays opaque',
    alpha.every(a => a.holes.every(v => v < 12) && a.solid.every(v => v > 230)), alpha);
  if (action === 'tap' && process.env.BT_SPLASH_SHOTS) await page.screenshot({ path: process.env.BT_SPLASH_SHOTS + '/splash.png' });
  if (action === 'tap') await page.touchscreen.tap(30, 140);
  else await prompt.press(action);
  await page.locator('.bt-splash[data-phase=MainMenu]').waitFor();
  rec.ok('entry gesture never asks for motion access', !(await page.evaluate(() => window.splashPermissionCalls.length)));
  const phases = await page.evaluate(() => window.splashPhases);
  const after = await logo.boundingBox();
  rec.ok(action + ' goes through the door exactly once', phases.join() === 'SplashLoading,TapToStart,Transitioning,MainMenu'
    && Math.abs(after.width / first.width - .4) < .01, { phases, first, after });
  if (reduce) {
    const scene = page.locator('.bt-splash');
    const still = await scene.evaluate(s => s.getAnimations({ subtree: true }).length === 0);
    rec.ok('reduced motion has no looping animations', still);
  }
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Welcome', world: 'wheel', wsPort, webPort,
    viewport: { width: 430, height: 932 }, touch: true, dpr: 2,
    query: 'login=1&noresume=1&menus3=1', lookDefault: true,
    init: observe });
  const page = P.page;
  const tut = (name) => page.locator('[data-tut="' + name + '"]');
  const back = () => tut('char-back').tap();
  try {
    await enter(page, rec, 'tap');
    for (const [width, height] of [[430,932],[430,774],[320,568],[390,844],[568,320],[844,390],[820,1180],[1024,768]]) {
      await layout(page, rec, width, height);
    }
    const art = await page.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname));
    rec.ok('no retired intro art in the first paint', !art.some(p => /welcome\/(run\/|journey\.webp|bg\.webp)/.test(p)));
    await page.setViewportSize({width:430,height:932});
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enter(page, rec, 'Space', true);
    await layout(page, rec, 430, 932);
    await page.emulateMedia({ reducedMotion: null });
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
    await page.locator('.bt-splash[data-phase=MainMenu]').waitFor();
    rec.ok('creator Back opens Main Menu directly', await tut('splash-tap').count() === 0);
    await tut('login-key').tap();
    await tut('char-usekey').waitFor();
    rec.ok('an empty device offers a key without any placeholder characters', await tut('char-row').count() === 0);
    await back();
    await page.evaluate(() => {
      const list = Array.from({ length: 10 }, (_, i) => ({
        name: i === 9 ? 'LongCharacterNameForMobile' : 'Traveler' + i, phrase: 'welcome-offline-fixture-' + i, level: i + 1,
        at: Date.now(), looked: 2, look: { sk: 'default', hr: 'none' },
      }));
      localStorage.setItem('bt_chars', JSON.stringify({ v: 1, list }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await H.enterSplash(page);
    await page.locator('.bt-splash canvas[data-hero="saved"]').waitFor();
    await tut('login-create').tap();
    rec.ok('full roster keeps all ten bros and offers the picker', await tut('login-full-warn').isVisible());
    await tut('login-full-manage').tap();
    await tut('char-row').last().waitFor();
    rec.ok('Choose Your Bro remembers Classic', await selected('classic'));
    await style('default').tap();
    rec.ok('returning to Default keeps all ten characters', await selected('default') && await tut('char-row').count() === 10);
    for (const [width, height] of [[390, 844], [430, 932], [568, 320]]) {
      await page.setViewportSize({ width, height });
      if (width === 390 && process.env.BT_SPLASH_SHOTS) await page.screenshot({ path: process.env.BT_SPLASH_SHOTS + '/choose-your-bro.png' });
      const last = tut('char-menu').last();
      await last.scrollIntoViewIfNeeded();
      const checks = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect();
        const rows = [...document.querySelectorAll('[data-tut=char-row]')];
        const list = document.querySelector('.bt-picker-list');
        const separate = rows.every(el => {
          const more = box(el.nextElementSibling), play = box(el.querySelector('.bt-picker-cta'));
          const name = box(el.querySelector('.bt-picker-name'));
          return box(el).right <= more.left && more.width >= 44 && more.height >= 44 &&
            play.width >= 44 && play.height >= 44 && name.width > 35 && name.right <= play.left && play.right <= more.left &&
            el.querySelector('.bt-picker-cta').textContent.trim() === 'PLAY';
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
    viewport: { width: 1440, height: 900 }, wide: true, init: observe, query: 'login=1&noresume=1&menus3=1' });
  try {
    await enter(desktop.page, rec, 'Enter');
    await layout(desktop.page, rec, 1440, 900);
  } finally {
    await desktop.ctx.close();
  }
}
