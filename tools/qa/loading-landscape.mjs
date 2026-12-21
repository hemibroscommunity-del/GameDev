// v2.3.7221. Keep the real intro mounted at the server gate. Measure the
// runner's painted coordinates as well as the browser's text and logo boxes.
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
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin !== 'http://local.test') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="root"></main>' });
    const file = resolve(pub, '.' + u.pathname);
    return file.startsWith(pub + sep) && existsSync(file) ? r.fulfill({ path: file }) : r.abort();
  });
  await page.goto('http://local.test/');
  await page.addStyleTag({ content: app.outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.evaluate(() => {
    // Capture the true position of the head even though the canvas fills
    // the entire viewport. No game state or drawing instructions change.
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
      if (img.src?.endsWith('/run/cast.webp')) {
        const r = this.canvas.getBoundingClientRect(), m = this.getTransform();
        const centre = m.transformPoint({ x: args[4] + args[6] / 2, y: args[5] + args[7] / 2 });
        window.runner = { width: r.width, height: r.height, x: r.left + centre.x * r.width / this.canvas.width,
          y: r.top + centre.y * r.height / this.canvas.height };
      }
      return draw.call(this, img, ...args);
    };
  });
  await page.addScriptTag({ content: app.outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.waitForSelector('.bt-run-scene[data-ready="1"]');
  await page.locator('.bt-intro img').evaluate(img => img.decode());
  async function check(width, height) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const r = document.querySelector('.bt-intro').getBoundingClientRect();
      return window.runner?.width === r.width && window.runner?.height === r.height;
    });
    const { logo, bar, status, runner } = await page.evaluate(() => {
      const box = selector => document.querySelector(selector)?.getBoundingClientRect().toJSON();
      return { logo: box('.bt-intro img'), bar: box('.bt-ldb'), status: box('.bt-intro-status'), runner: window.runner };
    });
    if (process.env.SNAPSHOT) await page.screenshot({ path: process.env.SNAPSHOT + '-' + width + '.png' });
    const context = JSON.stringify({ width, height, logo, bar, status, runner });
    assert.ok(Math.abs(logo.width / logo.height - 732 / 298) < .02, context);
    assert.ok(logo.top >= 0 && logo.bottom < bar.top && bar.bottom <= height && bar.width >= 160, context);
    if (status) assert.ok(status.top >= bar.bottom && status.bottom <= height, context);
    if (width > height) {
      assert.ok(Math.max(logo.right, bar.right, status?.right || 0) < runner.x - height * .15, context);
    } else {
      assert.ok(runner.y > logo.bottom && runner.y < bar.top, context);
    }
    console.log('PASS', width, height, status ? 'server wait' : 'loading');
  }
  await check(844, 390);
  // Exercise the longest retry message and rotate while the scene is held.
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 21000; });
  await page.getByText(/Still connecting/).waitFor();
  for (const [w, h] of [[568,320], [667,375], [932,430], [1024,768], [390,844], [844,390]]) await check(w, h);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
