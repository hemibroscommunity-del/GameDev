/* v2.3.7168: node tools/qa/art/mannequin-copy.mjs from the repository root.
   The headless browser reads only local files. No game session. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = path.resolve('public', '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (url.origin !== 'http://localhost' || !file.startsWith(path.resolve('public') + path.sep) || !fs.existsSync(file)) {
      errors.push(url.pathname);
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
  await page.goto('http://localhost/tools/mannequin/#act-armour');
  page.setDefaultTimeout(12000);

  async function checkPicture(id, file) {
    const img = page.locator('#' + id);
    const figure = img.locator('..');
    assert.equal(await img.getAttribute('src'), file);
    assert.equal(await figure.locator('a[download]').getAttribute('href'), file);
    await figure.locator('[data-picture]').tap();
    await figure.locator('.copy-result').filter({ hasText: 'copied' }).waitFor();
    // Two directions can have identical dimensions. Compare the entire strip.
    const same = await img.evaluate(async source => {
      const [item] = await navigator.clipboard.read();
      const copy = await createImageBitmap(await item.getType('image/png'));
      const canvas = document.createElement('canvas');
      try {
        if (source.naturalWidth !== copy.width || source.naturalHeight !== copy.height) return false;
        canvas.width = copy.width; canvas.height = copy.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const pixels = image => {
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, copy.width, copy.height).data;
        };
        const a = pixels(source), b = pixels(copy);
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
        return true;
      } finally { copy.close(); canvas.width = canvas.height = 0; }
    });
    assert(same, file + ' copied at original size with matching content');
  }
  for (const motion of ['swing', 'hit', 'run']) {
    const run = motion === 'run', key = run ? 'run' : 'act';
    const card = page.locator('#' + key + '-armour');
    if (!run) await card.locator('[data-actmotion="' + motion + '"]').tap();
    for (const dir of ['south', 'southwest', 'east', 'northeast', 'north']) {
      await card.locator('[' + (run ? 'data-runarm' : 'data-actdir') + '="' + dir + '"]').tap();
      assert.equal(await card.locator('.copy-result').first().textContent(), '');
      await checkPicture(key + 'arm-strip', motion + '-strip-' + dir + '.jpg');
      if (dir === 'south') await checkPicture(key + 'arm-design', 'armour-design.jpg');
      const prompts = await card.locator('[data-copy]').all();
      assert.equal(prompts.length, 4);
      for (const btn of prompts) {
        const id = await btn.getAttribute('data-copy');
        const prompt = await page.locator('#' + id).textContent();
        assert(prompt.length > 70);
        await btn.tap();
        await page.waitForFunction(id => document.querySelector('[data-copy="' + id + '"]').textContent === 'Copied', id);
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
      }
      console.log('ok', motion, dir);
    }
  }
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
  await page.locator('[data-picture="actarm-strip"]').tap();
  const fig = page.locator('#actarm-strip').locator('..');
  assert.match(await fig.locator('.copy-result').textContent(), /Tap Save/);
  assert.equal(await fig.locator('a[download]').getAttribute('href'), 'hit-strip-north.jpg');
  for (const width of [320, 390, 844, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    assert(await page.evaluate(() => [...document.querySelectorAll('.refs .btn')].every(b => {
      const r = b.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.height >= 44;
    })));
  }
  assert.deepEqual(errors, []);
  console.log('ok Save fallback and phone through desktop button sizes');
} finally {
  await browser.close();
}
