// node tools/qa/bestiary.mjs  (BROWSER=webkit also exercises the WebKit layout)
// Render the game's real dashboard and old desktop Codex components locally.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { BESTIARY } from '../../src/data/bestiary.js';
import { codexDropsFor } from '../../src/data/codexDrops.js';

const app = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import './src/styles/game.css';
    import './src/ui/menus3/menus3.css';
    import { EncyclopediaPanel } from './src/ui/mobile/dash/EncyclopediaPanel.jsx';
    import { EncyclopediaPanel as Desktop } from './src/ui/panels/EncyclopediaPanel.jsx';
    import { CodexPage } from './src/ui/mobile/dash/CodexPage.jsx';
    import { Menus3Codex } from './src/ui/menus3/Menus3Codex.jsx';
    import { NewMonsterCard } from './src/ui/panels/NewMonsterCard.jsx';
    import { onCodexState, onCodexKill } from './src/game/monsterCodex.js';
    import { markGateWorldIn } from './src/ui/loadingGate.js';
    const S = { rpg: {}, _serverCaps: { killroll: true, shardcrack: true, codex: true } };
    onCodexState(S, { v: 1, k: { snowling: [5, 0] } });
    markGateWorldIn();
    window.kill = cx => onCodexKill(S, cx);
    window._gameState = { current: S };
    const getS = () => S;
    const view = new URLSearchParams(location.search).get('view');
    createRoot(document.querySelector('main')).render(<>
      <NewMonsterCard stateRef={window._gameState} />
      {view === 'desktop' ? <Desktop encyclopediaTab="bestiary" /> :
      view === 'panel' ? <Menus3Codex getS={getS} R={S.rpg} top={{page:'root'}} /> :
      view === 'ui2' ? <CodexPage getS={getS} /> : <EncyclopediaPanel />}</>);
  ` },
  alias: { '@': resolve('src') },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false',
    'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
  bundle: true, write: false, outdir: 'unused', external: ['/ui/*', '/icons/*', '/intro/*'], logLevel: 'error',
});
const pub = resolve('public');
const browser = process.env.BROWSER === 'webkit' ? await webkit.launch()
  : await chromium.launch({ executablePath: process.env.CHROMIUM || process.env.BT_CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.setDefaultTimeout(15000);
  const errors = [], spriteLoads = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack?.slice(0, 350)); });
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin !== 'http://local.test') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main style="width:100%;height:192px;display:flex;flex-direction:column;background:#102032;color:white;font-family:Arial,sans-serif"></main>' });
    if (/^\/sprites\/(field|bestiary)\//.test(u.pathname)) spriteLoads.push(u.pathname);
    const file = resolve(pub, '.' + u.pathname);
    return file.startsWith(pub + sep) && existsSync(file) ? r.fulfill({ path: file }) : r.abort();
  });
  const tap = selector => page.locator(selector).tap();
  const guide = page.locator('[data-bestiary]');
  const shot = async name => {
    if (process.env.QA_BESTIARY_SHOTS) await page.locator('main').screenshot({ path: resolve(process.env.QA_BESTIARY_SHOTS, name + '.png') });
  };
  for (const [view, width, height] of [['grid', 390, 191], ['small', 320, 160], ['panel', 430, 384], ['ui2', 360, 252],
    ['legacy', 375, 184], ['desktop', 1024, 480], ['wide', 620, 312], ['side', 690, 100]]) {
    await page.setViewportSize({ width, height: view === 'side' ? 390 : 844 });
    await page.goto('http://local.test/?view=' + view + (view === 'legacy' ? '&cxgrid=0' : ''));
    await page.addStyleTag({ content: app.outputFiles.find(f => f.path.endsWith('.css')).text });
    await page.locator('main').evaluate((root, px) => { root.style.height = px + 'px'; }, height);
    await page.addScriptTag({ content: app.outputFiles.find(f => f.path.endsWith('.js')).text });
    const grid = ['grid', 'wide', 'small', 'side'].includes(view);
    if (view !== 'desktop') await tap(grid ? '[data-cx-tab="bestiary"]' : '[data-bestiary-open]');
    await guide.waitFor();
    await page.waitForFunction(() => [...document.images].filter(img => img.src.includes('/elem-')).every(img => img.complete && img.naturalWidth));
    if (view === 'grid') {
      const sheet = await guide.locator('.bt-be-art').first().evaluate(async el => {
        const img = new Image();
        img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      });
      assert.deepEqual(sheet, [576, 576]);
    }
    await shot(view + '-index');
    const card = id => '[data-bestiary-card="' + id + '"]';
    assert.equal(await page.locator('[data-bestiary-card]').count(), 6);
    if (view === 'side') {
      await tap(card('M005'));
      await page.locator('[data-bestiary-entry="M005"]').waitFor();
      await tap('[data-bestiary-index]');
    }
    if (view === 'small') {
      const names = [];
      for (;;) {
        const items = await page.locator('[data-bestiary-card]').evaluateAll(cards => cards.map(el => ({
          name: el.innerText, clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
        })));
        assert.deepEqual(items.filter(item => item.clipped), []);
        names.push(...items.map(item => item.name));
        if (await page.locator('[data-bestiary-next]').isDisabled()) break;
        await tap('[data-bestiary-next]');
      }
      assert.deepEqual(names, BESTIARY.map(e => e.name));
      while (await page.locator('[data-bestiary-prev]').isEnabled()) await tap('[data-bestiary-prev]');
    }
    await tap(card('M000'));
    const portrait = page.locator('[data-bestiary-entry] .bt-be-art');
    const seen = new Set();
    for (const [i, entry] of BESTIARY.entries()) {
      await page.locator('[data-bestiary-entry="' + entry.id + '"]').waitFor();
      assert.equal(await guide.locator('h3').textContent(), entry.name);
      const overflow = await guide.evaluate((el, side) => [...el.querySelectorAll('.bt-be-copy, .bt-be-bar, .bt-be-specimen'), ...(side ? [] : [el])]
        .filter(node => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)
        .map(node => node.className), view === 'side');
      assert.deepEqual(overflow, [], view + ' ' + entry.name + ' overflows ' + overflow.join(', '));
      const text = await guide.innerText();
      for (const field of [entry.attack, entry.cue, entry.counter]) assert.ok(text.includes(field), entry.id + ' ' + field);
      const pos = await portrait.evaluate(el => getComputedStyle(el).backgroundPosition);
      assert.equal(pos, (i % 6) * 20 + '% ' + Math.floor(i / 6) * 20 + '%');
      seen.add(pos);
      if (i === 0) await shot(view + '-detail');
      if ((view !== 'grid' && view !== 'small') || i === BESTIARY.length - 1) break;
      await tap('[data-bestiary-next]');
    }
    const last = view === 'grid' || view === 'small' ? BESTIARY.at(-1) : BESTIARY[0];
    if (view === 'grid' || view === 'small') assert.equal(seen.size, 33);
    if (await guide.locator('[data-bestiary-notes]').isVisible()) await tap('[data-bestiary-notes]');
    assert.ok((await guide.innerText()).includes(last.description));
    await tap('[data-bestiary-drops]');
    const rates = [];
    for (;;) {
      const rows = await guide.locator('[data-bestiary-drop]').evaluateAll(rows => rows.map(row => ({
        text: row.textContent, clipped: row.scrollHeight > row.clientHeight + 1 || row.scrollWidth > row.clientWidth + 1,
      })));
      assert.deepEqual(rows.filter(r => r.clipped), [], view + ' clipped drop');
      rates.push(...rows.map(r => r.text));
      if (rates.length === 4) await shot(view + '-drops');
      if (await page.locator('[data-bestiary-loot-next]').isDisabled()) break;
      await tap('[data-bestiary-loot-next]');
    }
    assert.deepEqual(rates, codexDropsFor(last.id, { shared: true, crack: true }).map(r => r.name + r.pct));
    await tap('[data-bestiary-drops]');
    await tap('[data-bestiary-index]');
    await page.locator(card(last.id)).waitFor();
    await page.selectOption('[data-bestiary-land]', 'mist');
    assert.deepEqual(await page.locator('[data-bestiary-card]').evaluateAll(items => items.map(x => x.dataset.bestiaryCard)),
      BESTIARY.filter(e => e.land === 'mist').map(e => e.id));
    if (view !== 'desktop') {
      await tap(grid ? '[data-cx-tab="monsters"]' : '[data-bestiary-close]');
      await guide.waitFor({ state: 'detached' });
    }
    if (grid && view !== 'side') {
      // After closing the guide the compact layout has already been measured.
      // Check the pager itself too, since a protruding button can scroll the rail.
      for (const tab of ['monsters', 'folk', 'gather', 'items']) {
        await tap('[data-cx-tab="' + tab + '"]');
        const flat = async () => {
          const overflow = await page.locator('[data-codex-grid="' + tab + '"]').evaluate(root =>
            ['[data-cx-left]', '[data-cx-pager]', '[data-cx-card]', '[data-codex-grid]'].filter(selector => {
              const box = root.matches(selector) ? root : root.querySelector(selector);
              return !box || box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
            }));
          assert.deepEqual(overflow, [], view + ' ' + tab + ' scrolls ' + overflow.join(', '));
        };
        await flat();
        if (tab === 'monsters') {
          await tap('[data-cx-pager] button:last-child');
          await page.locator('[data-cx-pager="2 / 2"]').waitFor();
          await flat();
        }
      }
    }
    if (view === 'grid') {
      // An already-known family can teach a new species. Tap the real
      // discovery card, its drop, and the item's link back to the owl.
      // The banner slides for its entire lifetime. Trigger the click as
      // soon as it mounts, rather than waiting for a motionless frame.
      await page.evaluate(() => {
        const watch = new MutationObserver(() => {
          const card = document.querySelector('[data-new-monster="M009"]');
          if (card) { watch.disconnect(); card.click(); }
        });
        watch.observe(document.body, { childList: true, subtree: true });
        window.kill({ k: 'snowling', n: 6, n2: 0, field: 'M009', kills: 1 });
      });
      await page.locator('[data-bestiary-entry="M009"] [data-bestiary-kills="1"]').waitFor({ timeout: 40000 });
      await tap('[data-bestiary-drops]');
      await page.locator('[data-bestiary-drop="remnant"] img').evaluate(img => img.decode());
      await shot('discovered-owl');
      await tap('[data-bestiary-drop="remnant"]');
      assert.equal(await page.locator('[data-cx-name]').textContent(), 'Rime Owl Remains');
      await tap('[data-cx-source="bestiary:M009"]');
      await page.locator('[data-bestiary-entry="M009"] [data-bestiary-drop="remnant"]').waitFor();
      await page.evaluate(() => window.kill({ k: 'snowling', n: 7, n2: 0, field: 'M009', kills: 2 }));
      await page.locator('[data-bestiary-kills="2"]').waitFor();
      assert.equal(await page.locator('[data-new-monster]').count(), 0);
    }
    console.log('Bestiary', view, width, 'passed');
  }
  assert.deepEqual([...new Set(spriteLoads)], ['/sprites/bestiary/portraits.png']);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
