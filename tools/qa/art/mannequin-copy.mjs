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
  // v2.3.7170: step 12 starts on the roomier Getting hit reference.
  assert.equal(await page.locator('#actarm-strip').getAttribute('src'), 'hit-grid-south.jpg');
  assert.equal(await page.locator('[data-actmotion="hit"]').getAttribute('aria-pressed'), 'true');
  const directions = { south: 'facing the viewer', southwest: "viewer\'s left", east: 'in profile', northeast: 'up and to the right', north: 'his back to the viewer' };
  for (const motion of ['swing', 'hit', 'run']) {
    const run = motion === 'run', key = run ? 'run' : 'act';
    const card = page.locator('#' + key + '-armour');
    if (!run) await card.locator('[data-actmotion="' + motion + '"]').tap();
    for (const dir of ['south', 'southwest', 'east', 'northeast', 'north']) {
      await card.locator('[' + (run ? 'data-runarm' : 'data-actdir') + '="' + dir + '"]').tap();
      assert.equal(await card.locator('.copy-result').first().textContent(), '');
      const file = motion + (motion === 'hit' ? '-grid-' : '-strip-') + dir + '.jpg';
      await checkPicture(key + 'arm-strip', file);
      assert.equal(await card.locator('#' + key + 'arm-strip-save').getAttribute('download'), 'brotown-' + file);
      if (motion === 'hit') {
        const geometry = await page.locator('#actarm-strip').evaluate(img => {
          const cv = document.createElement('canvas');
          cv.width = img.naturalWidth; cv.height = img.naturalHeight;
          const ctx = cv.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          const cells = [];
          for (let i = 0; i < 6; i++) {
            const a = ctx.getImageData(i % 3 * 800, (i < 3 ? 0 : 1200), 800, 1200).data;
            let margin = 800, top = 1200, foot = 0, count = 0;
            for (let p = 0; p < a.length; p += 4) {
              if (Math.min(a[p], a[p + 1], a[p + 2]) > 110) continue;
              const x = (p / 4) % 800, y = Math.floor(p / 3200);
              margin = Math.min(margin, x, 799 - x);
              top = Math.min(top, y); foot = y; count++;
            }
            cells.push({ margin, top, foot, count });
          }
          const size = [cv.width, cv.height];
          cv.width = cv.height = 0;
          return { cells, size };
        });
        assert.deepEqual(geometry.size, [2400, 2400]);
        assert(geometry.cells.every(c => c.count > 20000 && c.margin >= 126 && c.top >= 100 && c.foot < 1100), JSON.stringify(geometry));
        assert(Math.max(...geometry.cells.map(c => c.foot)) - Math.min(...geometry.cells.map(c => c.foot)) <= 3);
      }
      if (dir === 'south') await checkPicture(key + 'arm-design', 'armour-design.jpg');
      const prompts = await card.locator('[data-copy]').all();
      assert.equal(prompts.length, 4);
      for (const btn of prompts) {
        const id = await btn.getAttribute('data-copy');
        const prompt = await page.locator('#' + id).textContent();
        assert(prompt.length > 70);
        if (motion === 'hit') {
          assert(prompt.includes(directions[dir]));
          assert.match(prompt, /3 columns and 2 rows/);
          assert.match(prompt, /Frames 1 to 3.*top row.*Frames 4 to 6.*bottom row/);
          assert.doesNotMatch(prompt, /one row|sword|magenta/i);
        } else assert.doesNotMatch(prompt, /3 columns and 2 rows/);
        await btn.tap();
        await page.waitForFunction(id => document.querySelector('[data-copy="' + id + '"]').textContent === 'Copied', id);
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
      }
      console.log('ok', motion, dir);
    }
  }
  // Step 8B uses the bow's own five source directions, including NW.
  assert.equal(await page.locator('[data-bow="east"]').getAttribute('aria-pressed'), 'true');
  await page.locator('#bow-gear > summary').tap();
  for (const dir of ['east', 'south', 'southwest', 'northwest', 'north']) {
    await page.locator('[data-bow="' + dir + '"]').tap();
    assert.equal(await page.locator('[data-bow][aria-pressed="true"]').getAttribute('data-bow'), dir);
    await checkPicture('bow-look', dir === 'northwest' ? 'bow-look-northwest.png' : 'hit-look-' + dir + '.png');
    await checkPicture('bow-guide', 'bow-guide-' + dir + '.png');
    if (dir === 'east') await checkPicture('bow-design', 'armour-design.jpg');
    const sizes = await page.locator('#bow-guide').evaluate(img => [img.naturalWidth, img.naturalHeight]);
    assert.deepEqual(sizes, [3072, 1024]);
    const buttons = await page.locator('#bow [data-copy]').all();
    assert.equal(buttons.length, 5);
    for (const btn of buttons) {
      const id = await btn.getAttribute('data-copy');
      const prompt = await page.locator('#' + id).textContent();
      assert(prompt.includes(dir.toUpperCase() + ','));
      if (id === 'p-bow') {
        assert.match(prompt, /1\. Ready.*2\. Full draw.*3\. Release/s);
        assert.match(prompt, /No arrow/);
        assert.match(prompt, /3072 × 1024/);
      } else assert.match(prompt, /original coordinates/);
      await btn.tap();
      await page.waitForFunction(id => document.querySelector('[data-copy="' + id + '"]').textContent === 'Copied', id);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
    }
    console.log('ok bow', dir);
  }
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
  await page.locator('[data-picture="actarm-strip"]').tap();
  const fig = page.locator('#actarm-strip').locator('..');
  assert.match(await fig.locator('.copy-result').textContent(), /Tap Save/);
  assert.equal(await fig.locator('a[download]').getAttribute('href'), 'hit-grid-north.jpg');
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
