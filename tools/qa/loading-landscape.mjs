// v2.3.7222. Hold the server gate and the static painting of Bro.
// The loading meter and retry message must work even before the art arrives.
// BT_CHROMIUM=/path/to/chromium node tools/qa/loading-landscape.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';

const pub = resolve(process.env.BT_PUBLIC || 'public');
const app = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { IntroVideo } from './src/ui/IntroVideo.jsx';
    import './src/styles/game.css';
    createRoot(document.getElementById('root')).render(<IntroVideo waitForServer={new Promise(() => {})} />);
  ` },
  alias: { '@': resolve('src') }, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false',
    'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
  bundle: true, write: false, outdir: 'unused', external: ['/ui/*', '/icons/*', '/intro/*'], logLevel: 'error',
});
const browser = process.env.BROWSER === 'webkit' ? await webkit.launch()
  : await chromium.launch({ executablePath: process.env.BT_CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [], images = [];
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const picture = '/ui/welcome/journey.webp';
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.origin !== 'http://local.test') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="root"></main>' });
    if (u.pathname.startsWith('/ui/welcome/')) images.push(u.pathname);
    if (u.pathname === picture) await pending;
    const file = resolve(pub, '.' + u.pathname);
    return file.startsWith(pub + sep) && existsSync(file) ? r.fulfill({ path: file }) : r.abort();
  });
  await page.goto('http://local.test/');
  await page.addStyleTag({ content: app.outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.evaluate(() => localStorage.setItem('bt_title_scene', 'run'));
  const painted = page.waitForResponse(r => new URL(r.url()).pathname === picture);
  await page.addScriptTag({ content: app.outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.getByRole('progressbar').waitFor();
  await page.locator('.bt-intro img').evaluate(img => img.decode());
  async function check(width, height, desktop = false) {
    await page.setViewportSize({ width, height });
    const view = await page.evaluate(wide => {
      document.documentElement.classList.toggle('bt-desk-wide', wide);
      const box = selector => document.querySelector(selector)?.getBoundingClientRect().toJSON();
      const art = document.querySelector('.bt-intro--journey .bt-intro-fallback');
      const logo = document.querySelector('.bt-intro img');
      return {
        logo: box('.bt-intro img'), ratio: logo.naturalWidth / logo.naturalHeight,
        bar: box('.bt-ldb'), status: box('.bt-intro-status'),
        bg: art && getComputedStyle(art).backgroundImage,
        still: !document.querySelector('.bt-intro canvas,.bt-intro video,.bt-title-switch')
          && art?.getAnimations().length === 0,
        bars: document.querySelectorAll('.bt-intro [role=progressbar]').length,
      };
    }, desktop);
    if (process.env.SNAPSHOT) await page.screenshot({ path: process.env.SNAPSHOT + '-' + width + '.png' });
    const { logo, bar, status } = view;
    const context = JSON.stringify({ width, height, ...view });
    assert.ok(view.bg?.includes(picture) && view.still && view.bars === 1, context);
    assert.ok(Math.abs(logo.width / logo.height - view.ratio) < .02, context);
    assert.ok(logo.top >= 0 && logo.bottom < bar.top && bar.bottom <= height && bar.width >= 160, context);
    if (status) assert.ok(status.top >= bar.bottom && status.bottom <= height, context);
    // Keep the right-hand illustration clear on wide screens, including
    // at exactly 4:3. Portrait and square layouts center the same controls.
    for (const rect of [logo, bar, status].filter(Boolean)) {
      assert.ok(rect.left >= 0 && rect.right <= width, context);
      if (width * 3 >= height * 4) assert.ok(rect.right <= width / 2 + 1, context);
      else assert.ok(Math.abs(rect.left + rect.width / 2 - width / 2) < 2, context);
    }
    console.log('PASS', width, height, status ? 'server wait' : 'loading');
  }
  await check(844, 390);
  release();
  const response = await painted;
  assert.ok(response.ok());
  await response.finished();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Exercise the longest retry message and rotate while the scene is held.
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 21000; });
  await page.getByText(/Still connecting/).waitFor();
  for (const [w, h] of [[568,320], [667,375], [932,430], [1024,768], [768,768], [390,844], [844,390]]) await check(w, h);
  await check(1440, 900, true);
  assert.equal(images.filter(p => p === picture).length, 1);
  assert.deepEqual(images.filter(p => /\/run\/|realms-|\/welcome\/bg\.webp$/.test(p)), []);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
