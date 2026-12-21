/* v2.3.6996: exercise the real editor at phone dashboard sizes. Capture
   outgoing allocations in memory so this test runs without a worker.
   From the repo root, run node tools/qa/points-training.mjs.
   CHROMIUM selects the browser executable.
   Set POINT_SHOTS to capture each state at the dashboard's own dimensions.
   POINT_FONT optionally points to a local Source Sans 3 variable woff2.
   POINT_WIDTH selects one width for quick visual checks.
   POINT_DPR=2 captures at twice the CSS resolution. */
import assert from 'node:assert/strict';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const fixture = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import { PointsTraining } from './src/ui/mobile/sheet/PointsTraining.jsx';
  import { setProg3Enabled, setProg3XEnabled, setProg3ElemEnabled, setProg3RelEnabled,
    setProg3SharedEnabled, setStatCapFree, setSixPointsEnabled } from './src/data/prog3.js';
  import { setOneLevelEnabled } from './src/data/oneFormula.js';
  [setProg3Enabled, setProg3XEnabled, setProg3ElemEnabled, setProg3RelEnabled,
    setProg3SharedEnabled, setStatCapFree, setSixPointsEnabled, setOneLevelEnabled].forEach(enable => enable(true));
  const root = createRoot(document.querySelector('main'));
  let session = 0;
  window.start = ({ only=0, flex=0, shared=0, count=0, tab }) => {
    const R = { activeSlot:'melee', inventory:[], equipment:{}, level:1,
      weapon:{ type:'sword', name:'Sword', damage:10, level:1 },
      prog3:{ sk:{ sword:{level:only+flex ? 7 : 1}, bow:{level:1}, staff:{level:1} },
        pool:only, poolBy:{ sword:only, bow:0, staff:0 }, shared,
        free:flex, freeBy:{ sword:flex, bow:0, staff:0 },
        alloc:{ hp:count }, atk:{ sword:{dmg:count}, bow:{}, staff:{} } } };
    const S = { myId:'qa', rpg:R, player:{}, currentZone:'wheel', channel:{isLive:()=>true} };
    window.sent = [];
    const id = ++session;
    root.render(<div key={id} data-session={id}><PointsTraining R={R} S={S} requested={tab}
      onClose={() => root.render(null)} /></div>);
    return id;
  };
`;
const app = await build({
  stdin:{ resolveDir:process.cwd(), loader:'jsx', contents:fixture },
  bundle:true, minify:true, write:false, outfile:'points.js', alias:{ '@':resolve('src') },
  define:{ 'process.env.NODE_ENV':'"production"', 'import.meta.env.DEV':'false',
    'import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"', __WEBP_TWINS__:'[]' },
  plugins:[{name:'offline', setup(b) {
    b.onLoad({filter:/\/game\/actions\.js$/}, () => ({contents:'export const act=(...args)=>window.sent.push(args);'}));
  }}],
});
const root = resolve('public'), out = process.env.POINT_SHOTS;
if (out) mkdirSync(out, {recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
try {
  const page = await browser.newPage({
    hasTouch:true, serviceWorkers:'block', deviceScaleFactor:Number(process.env.POINT_DPR || 1),
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',error=>{ errors.push(error.message); console.error(error.stack?.slice(0,500)); });
  await page.route('**/*',route=>{
    const u = new URL(route.request().url());
    if (u.origin !== 'http://local.test') return route.abort();
    if (u.pathname === '/') return route.fulfill({contentType:'text/html',body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body><main class="bt-dashboard"></main></body>'});
    const file = resolve(root, '.' + u.pathname);
    return file.startsWith(root+sep) && existsSync(file) ? route.fulfill({path:file}) : route.abort();
  });
  await page.goto('http://local.test/');
  await page.addStyleTag({content:readFileSync('src/styles/game.css','utf8')});
  await page.addStyleTag({content:app.outputFiles.find(f=>f.path.endsWith('.css')).text});
  await page.addStyleTag({content:`main.bt-dashboard {
    position:fixed!important; inset:0!important; width:100%!important; height:100%!important;
    margin:0!important; padding:0!important; transform:none!important; --sab:0px;
  }`});
  if (process.env.POINT_FONT) {
    const font = readFileSync(process.env.POINT_FONT).toString('base64');
    await page.addStyleTag({ content:`@font-face{font-family:'Source Sans 3';font-weight:400 700;
      src:url(data:font/woff2;base64,${font}) format('woff2')}` });
    assert.ok(await page.evaluate(async () => (await document.fonts.load('700 16px "Source Sans 3"')).length));
  }
  await page.addScriptTag({content:app.outputFiles.find(f=>f.path.endsWith('.js')).text});
  const start = async state=>{
    const id = await page.evaluate(s=>window.start(s),state);
    await page.locator('[data-session="'+id+'"]').waitFor({state:'attached'});
    await page.locator('[data-point-training]').waitFor();
  };
  const dock = page.locator('[data-point-training]');
  const tap = selector => dock.locator(selector).tap();
  const back = () => tap('[data-esc]');
  const pick = tab => tap('[data-point-tab="' + tab + '"]');
  const stat = key => tap('[data-prog3-row="' + key + '"]');
  const plus = '[data-point-plus]', minus = '[data-point-minus]', confirm = '[data-point-confirm]';
  const editing = dock.locator([plus, minus, confirm].join(','));
  const sent = () => page.evaluate(() => window.sent);

  const sizes = [[390,230], [320,190], [430,250], [700,125], [568,105]];
  const viewport = process.env.POINT_WIDTH;
  const selected = sizes.filter(([width]) => !viewport || width === Number(viewport));
  assert.ok(selected.length, 'Unknown POINT_WIDTH');
  for (const [width, height] of selected) {
    await page.setViewportSize({width, height});
    const sample = async name => {
      const label = name + '-' + width;
      if (out) await page.screenshot({path:resolve(out, label + '.png')});
      // The guide and review list scroll by design. All editing controls must fit.
      const clipped = await dock.evaluate(d => {
        const sel = 'button,h2,.pt-example,.pt-lesson,.pt-source,.pt-hint,[data-pts],[data-point-available]';
        return [...d.querySelectorAll(sel)].filter(el => {
          const b = el.getBoundingClientRect();
          const r = (el.parentElement.closest('button') || d).getBoundingClientRect();
          if (el.closest('.pt-list,.pt-rules') || !b.width) return false;
          return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1 ||
            el.scrollWidth > el.clientWidth + 2 || (el.matches('button') && el.scrollHeight > el.clientHeight + 2);
        }).map(el => el.textContent);
      });
      if (clipped.length) errors.push({label, clipped});
    };
    const menu = async name => {
      await sample(name);
      assert.equal(await dock.locator('[data-point-tab]').count(), 4);
      assert.equal(await dock.locator('[data-prog3-row]').count(), 0);
    };
    const screen = async (name, view, tab, available, total) => {
      await sample(name);
      const attr = key => dock.locator('[' + key + ']').getAttribute(key);
      assert.ok(await dock.locator('[data-point-' + view + ']').isVisible(), name);
      assert.equal(await attr('data-point-tab'), tab, name);
      assert.equal(await dock.locator('[data-point-tab]').getAttribute('aria-pressed'), 'true', name);
      assert.equal(await attr('data-point-available'), String(available), name);
      const text = await dock.locator('[data-point-available]').innerText();
      assert.equal(text.match(/\d+/)?.[0], String(available), name + ' visible balance');
      assert.equal(await attr('data-point-balance'), String(total), name);
      if (tab === 'shared') assert.equal(await attr('data-body-available'), String(available), name);
      if (view === 'stats') {
        const rows = dock.locator('[data-prog3-row^="' + tab + '."]');
        assert.equal(await rows.count(), tab === 'shared' ? 7 : 6, name);
        assert.equal(await dock.locator(plus + ',' + minus).count(), 0, name);
      }
    };

    // A first visit starts with four choices. Back should take exactly one step.
    await start({});
    await menu('empty');
    assert.match(await dock.innerText(), /level up.*point/i);
    await tap('[data-point-rules]');
    await sample('guide');
    await back();
    await pick('sword');
    await screen('empty-stats', 'stats', 'sword', 0, 0);
    await stat('sword.dmg');
    await screen('empty-detail', 'detail', 'sword', 0, 0);
    assert.equal(await editing.count(), 0);
    assert.doesNotMatch(await dock.innerText(), /→/);
    await back();
    await screen('back', 'stats', 'sword', 0, 0);
    await back();
    await menu('choices');
    await back();
    await dock.waitFor({state:'detached'});
    assert.deepEqual(await sent(), []);

    // A direct shortcut opens its stats. Body-only funds cannot be spent on Bow.
    await start({shared:2, tab:'shared'});
    await screen('body-only', 'stats', 'shared', 2, 2);
    await tap('[data-point-rules]');
    await back();
    await stat('shared.eres');
    await screen('resist', 'detail', 'shared', 2, 2);
    await back();
    await back();
    await pick('bow');
    await stat('bow.dmg');
    await screen('bow', 'detail', 'bow', 0, 2);
    assert.equal(await editing.count(), 0);

    await start({only:3});
    await menu('ready');
    assert.match(await dock.innerText(), /3 points.*gold/i);
    await pick('sword');
    await screen('sword', 'stats', 'sword', 3, 3);
    await stat('sword.dmg');
    await screen('power', 'detail', 'sword', 3, 3);
    assert.match(await dock.locator(plus).innerText(), /add.*point/i);
    await tap(plus);
    await screen('draft', 'detail', 'sword', 2, 2);
    assert.match(await dock.locator(minus).innerText(), /undo/i);
    assert.match(await dock.locator(confirm).innerText(), /save/i);
    await tap('[data-point-demo-toggle]');
    await dock.locator('[data-points-demo]').waitFor();
    await sample('demo');
    assert.equal(await editing.count(), 0);
    await tap('[data-pt-hide]');
    await screen('resume', 'detail', 'sword', 2, 2);
    assert.deepEqual(await sent(), []);
    await tap(confirm);
    assert.deepEqual(await sent(), [['prog3_allocate', {stat:'dmg', cat:'sword'}]]);

    // Only one of four points can go to Body. Spending it leaves three for Sword.
    await start({only:3, flex:1});
    await menu('mixed');
    assert.equal(await dock.locator('[data-point-tab=sword]').getAttribute('data-funds'), '4');
    assert.equal(await dock.locator('[data-point-tab=shared]').getAttribute('data-funds'), '1');
    assert.equal(await dock.locator('[data-point-tab][data-ready=true]').count(), 2);
    await pick('shared');
    await screen('body', 'stats', 'shared', 1, 4);
    await stat('shared.hp');
    await tap(plus);
    await screen('spent', 'detail', 'shared', 0, 3);
    await back();
    await screen('pending', 'stats', 'shared', 0, 3);
    await back();
    await menu('pending-menu');
    await pick('sword');
    await screen('exclusive', 'stats', 'sword', 3, 3);
    await back();
    await pick('shared');
    await stat('shared.hp');
    await tap(minus);
    await screen('undo', 'detail', 'shared', 1, 4);
    assert.deepEqual(await sent(), []);

    // Three-digit balances and a draft spanning two screens need a final review.
    await start({only:100, flex:200, count:102});
    await menu('large');
    await pick('sword');
    await stat('sword.dmg');
    await tap(plus);
    await screen('large-draft', 'detail', 'sword', 299, 299);
    await back();
    await back();
    await pick('shared');
    await stat('shared.hp');
    await tap(plus);
    await screen('multi', 'detail', 'shared', 199, 298);
    await tap(confirm);
    await sample('review');
    assert.equal(await dock.locator('[data-point-review]').count(), 2);
    assert.deepEqual(await sent(), []);
    await tap('[data-pt-apply]');
    assert.deepEqual(await sent(), [
      ['prog3_allocate', {stat:'dmg', cat:'sword'}],
      ['prog3_allocate', {stat:'hp', cat:'sword'}],
    ]);
  }
  assert.deepEqual(errors, []);
  console.log('Points dashboard passed');
} finally { await browser.close(); }
