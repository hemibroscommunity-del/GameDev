/* v2.3.7422: node tools/qa/account-logout.mjs from the repo root.
   Real Account controls inside their masked scroll panel. All navigation
   stays inside a disposable Chromium context, with no game server or key. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const stub = `
  export const getBtPassphrase = () => window.guest ? '' : 'one two three four five six seven eight';
  export const isNewKey = () => true, rosterCount = () => window.count;
  export const normalizeLoginKey = String, normalizeNewKey = String;
  export function checkAccountLogin() { throw Error('Unexpected account request'); }
  export const applyAccountLogin = checkAccountLogin, rememberChar = checkAccountLogin;
  export const dashboardPanelBus = {}, dashMinBus = { subscribe: () => () => {} };
`;
const ui = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { AccountPanel } from './src/ui/mobile/dash/AccountPanel.jsx';
    import { sw } from './src/game/switches.js';
    if (window.returned && sw('login') && sw('noresume')) document.body.dataset.returned = 'login';
    else createRoot(document.querySelector('main')).render(<AccountPanel alwaysLogout={window.settings}/>);
  ` },
  define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@': process.cwd() + '/src' },
  bundle: true, write: false, plugins: [{ name: 'offline', setup(b) {
    b.onResolve({filter: /networking\/(?:index|charRoster)\.js$|\/(?:dashboardPanelBus|dashMinBus)\.js$/},
      a => ({ path: a.path, namespace: 'fixture' }));
    b.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: stub}));
  }}],
});
const style = readFileSync('src/styles/game.css', 'utf8');
const browser = await chromium.launch({ headless: true });
try {
  for (const [width, height, band, flags, count, settings, expected] of [
    [390, 844, 180, '?newbro=1&play=1', 1, false, 'logout'],
    [430, 932, 215, '?guest=1&create=1', 1, false, 'logout'],
    [320, 568, 130, '', 1, false, 'logout'],
    [844, 390, 50, '?guest=1', 1, false, 'logout'],
    [932, 430, 50, '?noresume=1&login=1', 1, true, 'logout'],
    [768, 1024, 240, '?menus3=1', 2, true, 'logout'],
    [1440, 900, 195, '?topbar=1&ui2=0', 2, false, 'switch'],
  ]) {
    const page = await browser.newPage({ viewport: {width,height}, hasTouch: width < 1000, serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let loads = 0;
    await page.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin === 'http://localhost' && r.request().isNavigationRequest()) {
        return r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
          <body style="background:#364c5d"><main class="bt-dashboard" style="position:fixed;display:flex;flex-direction:column;bottom:0;left:0;right:0;height:${band}px"></main>
          <script>window.returned=${loads++ > 0};window.count=${count};window.settings=${settings};window.guest=${flags.includes('guest=1')};</script>
          <script src="/fixture.js"></script></body>`});
      }
      if (u.href === 'http://localhost/fixture.js') return r.fulfill({contentType:'application/javascript',body:ui.outputFiles[0].text});
      if (u.origin === 'http://localhost' && /^\/icons\/ui\/(?:toolbar-button-(?:inactive|danger)-3x\.webp|logout-door-icon\.svg)$/.test(u.pathname)) {
        return r.fulfill({path: 'public' + u.pathname});
      }
      return r.abort();
    });
    await page.goto('http://localhost/' + flags);
    await page.addStyleTag({content:style});
    const door = page.locator('[data-account-door]');
    const tap = target => width < 1000 ? target.tap() : target.click();
    assert.equal(await door.getAttribute('data-account-door'), expected);
    await tap(door);
    const confirm = page.locator('[data-account-confirm]');
    await confirm.waitFor();
    // A viewport-sized fixed child of a masked element can have a valid
    // bounding box while every pixel of its buttons is clipped.
    assert(await confirm.evaluate(el => el.parentNode === document.body));
    for (const btn of [confirm.locator('[data-esc]'), confirm.locator('[data-account-leave]')]) {
      const box = await btn.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height && box.height >= 44);
      assert(await btn.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
      }));
    }
    await tap(confirm.locator('[data-esc]'));
    await confirm.waitFor({state:'detached'});
    assert.equal(new URL(page.url()).search, flags);
    await tap(door);
    await page.mouse.click(5, 6);
    await confirm.waitFor({state:'detached'});
    await tap(door);
    const url = page.waitForEvent('framenavigated', f => f === page.mainFrame());
    await tap(confirm.locator('[data-account-leave]'));
    await url;
    await page.waitForLoadState();
    const dest = new URL(page.url());
    assert.equal(dest.searchParams.get('login'),'1');
    for (const [k,v] of new URLSearchParams(flags)) if (!['play','create'].includes(k)) assert.equal(dest.searchParams.get(k),v);
    for (const k of ['play','create']) assert(!dest.searchParams.has(k));
    assert.equal(dest.searchParams.get('noresume'),'1');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('bt_open_list')),expected === 'switch' ? '1' : null);
    await page.reload();
    assert.equal(await page.locator('body').getAttribute('data-returned'),'login');
    assert.deepEqual(errors,[]);
    console.log('PASS', width, height, expected);
    await page.close();
  }
} finally { await browser.close(); }
