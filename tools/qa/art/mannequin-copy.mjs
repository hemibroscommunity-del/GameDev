/* v2.3.7168: node tools/qa/art/mannequin-copy.mjs from the repository root.
   The headless browser reads only local files. No game session. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pinned = process.env.BT_CHROMIUM || '/opt/pw-browsers/chromium';
const browser = await chromium.launch(fs.existsSync(pinned) ? { executablePath: pinned } : {});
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
  page.setDefaultTimeout(30000);

  async function checkPicture(id, file) {
    const img = page.locator('#' + id);
    const figure = page.locator('figure').filter({ has: img });
    assert.equal(await img.getAttribute('src'), file);
    assert.equal(await figure.locator('a[download]').getAttribute('href'), file);
    await figure.locator('[data-picture]').tap();
    const status = figure.locator('.copy-result');
    await status.filter({ hasText: /copied|Tap Save/ }).waitFor();
    assert.match(await status.textContent(), /copied/, file);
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
          ctx.clearRect(0, 0, copy.width, copy.height);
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
  // v2.3.7174: the studio now reuses one workspace for all four armor tasks.
  async function openTask(hash, task = hash) {
    await page.goto('http://localhost/tools/mannequin/#' + hash);
    await page.locator('#tasks a[aria-current="page"][href="#' + task + '"]').waitFor({ state: 'attached' });
  }
  async function checkPrompt(id) {
    const text = await page.locator('#' + id).textContent();
    assert(text.length > 70);
    await page.locator('[data-copy="' + id + '"]').tap();
    await page.waitForFunction(id => document.querySelector('[data-copy="' + id + '"]').textContent === 'Copied', id);
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text);
    return text;
  }
  async function checkButtons(selector, minHeight) {
    for (const width of [320, 390, 844, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const buttons = page.locator(selector);
      assert.equal(await buttons.count(), 4);
      assert(await buttons.evaluateAll((items, min) => items.every(b => {
        const r = b.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.height >= min;
      }), minHeight), selector + ' at ' + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }

  await openTask('act-armour', 'hit-armor');
  assert.equal(await page.locator('#ref-img-1').getAttribute('src'), 'hit-grid-south.jpg');
  const directions = { south: 'facing the viewer', southwest: "viewer's left", east: 'in profile', northeast: 'up and to the right', north: 'his back to the viewer' };
  const bowDirs = ['east', 'south', 'southwest', 'northwest', 'north'];
  const base = { hit: 'hit-grid-', sword: 'swing-strip-', run: 'run-strip-', bow: 'bow-shot-' };
  const ref = page.locator('#ref-img-1');
  const save = page.locator('#ref-save-1');
  for (const [motion, prefix] of Object.entries(base)) {
    const bow = motion === 'bow';
    await openTask(motion + '-armor');
    const dirs = bow ? bowDirs : Object.keys(directions);
    assert.deepEqual(await page.locator('#directions button').evaluateAll(items => items.map(b => b.dataset.dir)), dirs);
    for (const dir of dirs) {
      await page.locator('[data-dir="' + dir + '"]').tap();
      assert.equal(await page.locator('#directions [aria-pressed=true]').getAttribute('data-dir'), dir);
      assert.equal(await page.locator('#ref-1 .copy-result').textContent(), '');
      const file = prefix + dir + '.jpg';
      await checkPicture('ref-img-1', file);
      assert.equal(await save.getAttribute('download'), 'brotown-' + file);
      if (dir === dirs[0]) await checkPicture('ref-img-2', 'armour-design.jpg');
      if (motion === 'hit') {
        const geometry = await page.locator('#ref-img-1').evaluate(img => {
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
      const prompts = new Set();
      let local;
      for (const letter of 'ABCD') {
        const pass = page.locator('#passes [aria-label^="' + letter + ' "]');
        await pass.tap();
        assert.equal(await pass.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#copy-gear').textContent(), 'Copy prompt ' + letter);
        assert.equal(await page.locator('#ref-2').isVisible(), letter === 'A');
        if (letter === 'A' || letter === 'D') {
          assert.equal(await ref.getAttribute('src'), file);
          assert.equal(await save.getAttribute('href'), file);
        } else if (bow) {
          // B and C share a user-selected result A only within this direction.
          if (letter === 'B') {
            assert.equal(await ref.getAttribute('src'), null);
            await page.locator('#local-image').setInputFiles('public/tools/mannequin/bow-guide-' + dir + '.png');
            await ref.waitFor();
            local = await ref.getAttribute('src');
            assert.match(local, /^blob:/);
          }
          assert.equal(await ref.getAttribute('src'), local);
          assert.equal(await save.getAttribute('href'), local);
          assert.equal(await save.getAttribute('download'), 'bow-guide-' + dir + '.png');
        } else {
          assert(await page.locator('#ref-1').isHidden());
        }
        const prompt = await checkPrompt('p-gear');
        prompts.add(prompt);
        if (motion === 'hit') {
          assert(prompt.includes(directions[dir]));
          assert.match(prompt, /3 columns and 2 rows/);
          assert.match(prompt, /Frames 1 to 3.*top row.*Frames 4 to 6.*bottom row/);
          assert.doesNotMatch(prompt, /one row|sword|magenta/i);
        } else assert.doesNotMatch(prompt, /3 columns and 2 rows/);
        if (bow) {
          assert(prompt.includes(dir.toUpperCase() + ','));
          assert.match(prompt, /original coordinates/);
        }
      }
      assert.equal(prompts.size, 4);
      console.log('ok', motion, dir, 'armor A–D');
    }
  }
  await openTask('bow/east', 'bow');
  assert.equal(await page.locator('[data-bow="east"]').getAttribute('aria-pressed'), 'true');
  for (const dir of bowDirs) {
    await page.locator('[data-bow="' + dir + '"]').tap();
    assert.equal(await page.locator('[data-bow][aria-pressed="true"]').getAttribute('data-bow'), dir);
    await checkPicture('bow-look', dir === 'northwest' ? 'bow-look-northwest.png' : 'hit-look-' + dir + '.png');
    await checkPicture('bow-guide', 'bow-guide-' + dir + '.png');
    const sizes = await page.locator('#bow-guide').evaluate(img => [img.naturalWidth, img.naturalHeight]);
    assert.deepEqual(sizes, [3072, 1024]);
    const prompt = await checkPrompt('p-bow');
    assert.match(prompt, new RegExp('\\b' + dir.toUpperCase() + '\\b'));
    assert.match(prompt, /1\. Ready.*2\. Full draw.*3\. Release/is);
    assert.match(prompt, /No arrow/);
    assert.match(prompt, /3072 × 1024/);
    assert.equal(await page.locator('#dress-bow').getAttribute('href'), '#bow-armor/' + dir);
    console.log('ok bow', dir);
  }
  await checkButtons('#bow-refs .btn', 44);
  await openTask('hit-armor/north', 'hit-armor');
  await page.locator('#passes [aria-label="A Full steel"]').tap();
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
  await page.locator('[data-picture="ref-img-1"]').tap();
  assert.match(await page.locator('#ref-1 .copy-result').textContent(), /Tap Save/);
  assert.equal(await save.getAttribute('href'), 'hit-grid-north.jpg');
  await checkButtons('#gear .actions .btn', 42);
  assert.deepEqual(errors, []);
  console.log('ok Save fallback and phone through desktop button sizes');
} finally {
  await browser.close();
}
