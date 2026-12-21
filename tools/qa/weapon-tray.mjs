// v2.3.6652. Run with node tools/qa/weapon-tray.mjs. Set SHOTS to capture the tray.
// Mount the game's real touch stack. Only the server equipment updates,
// active-slot callback and the frame loop's Attack visibility are supplied here.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const app = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import './src/styles/game.css';
    import { TouchControls } from '@/ui/panels/TouchControls.jsx';
    import { ShieldButton } from '@/ui/panels/ShieldButton.jsx';
    import { SpecialButton } from '@/ui/panels/SpecialButton.jsx';
    import { WeaponPill } from '@/ui/panels/WeaponPill.jsx';
    import { nextWeaponSlot, prevWeaponSlot } from '@/game/weaponSlots.js';
    import { rideGround } from '@/game/rideGround.js';
    import { rideApply, rideCheck } from '@/game/ride.js';
    import { thumbTo } from '@/game/thumbSide.js';
    import { setAbilitiesEnabled } from '@/data/abilities.js';
    setAbilitiesEnabled(true);

    const [x, y] = rideGround().centre;
    const rpg = { hp: 50, mana: 100, weapon: { type: 'sword', name: 'Steel sword' }, activeSlot: 'melee' };
    const S = { currentZone: 'wheel', _serverCaps: { ride: true }, player: { x, y }, rpg };
    const props = { stateRef: { current: S }, isLandscape: innerWidth > innerHeight };
    const swaps = [];
    function cycle(dir) {
      rpg.activeSlot = (dir === -1 ? prevWeaponSlot : nextWeaponSlot)(rpg);
      swaps.push(rpg.activeSlot);
    }
    window.qa = { swaps, rpg, equip() {
      rpg.rangedWeapon = { type: 'bow' };
      rpg.staffWeapon = { type: 'staff' };
      rpg.shield = { type: 'shield' };
    }, ride() {
      rideApply(S, { on: true }, Date.now());
    }, town(inside) {
      const ground = rideGround(S);
      S.player.x = inside ? x : x + ground.safeR + 1;
      return rideCheck(S, Date.now(), ground);
    }, arm() {
      S.lastDamageTaken = Date.now();
      thumbTo(S, 'reach');
    }, charge() {
      thumbTo(S, 'threat');
      S.lockedTarget = { type: 'monster', ref: { x: x + 400, y, curHp: 100, alive: true } };
    } };
    createRoot(document.getElementById('root')).render(<>
      <TouchControls {...props} rWrapRef={e => { if (e) e.style.opacity = '1'; }} />
      <ShieldButton {...props} />
      <SpecialButton {...props} />
      <WeaponPill {...props} onCycle={cycle} />
    </>);
  ` },
  alias: { '@': resolve('src') },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false',
    'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
  bundle: true, write: false, outdir: 'unused', external: ['/ui/*', '/icons/*', '/intro/*'], logLevel: 'error',
});
const pub = resolve('public'), shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack?.slice(0, 500)); });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://local.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="root" style="--sheet-h:0px"></main>' });
    const file = resolve(pub, '.' + url.pathname);
    return file.startsWith(pub + sep) && existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  const touch = await page.context().newCDPSession(page);
  const slot = key => page.locator('[data-wpill-slot="' + key + '"]');
  const check = async (width, mode) => {
    const full = mode !== 'one';
    const town = mode === 'town' || mode === 'one';
    await page.locator('[data-ride]').waitFor({ state: town ? 'visible' : 'hidden' });
    if (full) await page.locator('[data-shield]').waitFor();
    if (mode === 'full') await page.locator('[data-special]').waitFor();
    if (mode === 'charge') await page.locator('[data-charge]').waitFor();
    await page.locator('[data-pad-well="w3"][data-wpill-owned="' + Number(full) + '"]').waitFor();
    await page.locator('[data-weapon-tray]').filter({ hasText: /equip/i }).waitFor();
    await page.locator('[data-wpill-on="1"] [data-equipped]').waitFor();
    // Chromium can keep :active's tap scale for a moment after touchend.
    await page.waitForFunction(() => !document.querySelector('.bt-wpill-well:active,.bt-wpill-well[data-pressed]'));
    await page.evaluate(() => Promise.all(Array.from(document.querySelectorAll('[data-pad-well] img, .bt-pad-face img'), i => i.decode())));
    if (shots) await page.locator('.bt-pad-shell').screenshot({ path: resolve(shots, width + '-' + mode + '.png') });
    const buttons = await page.locator('[data-pad-well]').evaluateAll(list => list.map(b => {
      const icon = b.querySelector('[data-pic^="icon-"]');
      const r = b.getBoundingClientRect();
      return { slot: b.dataset.wpillSlot, disabled: b.disabled, pic: icon?.dataset.pic,
        opacity: +getComputedStyle(b).opacity * +getComputedStyle(icon).opacity,
        reachable: document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)?.closest('button') === b };
    }));
    assert.deepEqual(buttons.map(b => b.slot), ['melee', 'ranged', 'staff']);
    assert.deepEqual(buttons.map(b => b.pic), ['icon-sword', 'icon-bow', 'icon-staff']);
    assert.deepEqual(buttons.map(b => b.disabled), [false, !full, !full]);
    for (const b of buttons) {
      assert.ok(b.reachable, b.slot + ' obstructed');
      assert.ok(b.disabled ? b.opacity > 0 && b.opacity < 1 : b.opacity === 1, 'wrong dimming on ' + b.slot);
    }
    const boxes = await page.evaluate(() => {
      const keys = ['jump', 'rbutton', 'ride', 'shield', 'special', 'charge'];
      const selector = keys.map(k => '[data-' + k + ']').concat(['[data-pad-well]', '[data-well-pic="stick"]']);
      return Object.fromEntries(Array.from(document.querySelectorAll(selector.join(',')), el => [
        el.dataset.wpillSlot || el.dataset.wellPic || keys.find(k => k in el.dataset),
        el.getBoundingClientRect().toJSON(),
      ]));
    });
    const rects = Object.values(boxes);
    for (const [i, r] of rects.entries()) {
      assert.ok(r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= width, 'undersized or offscreen ' + JSON.stringify(boxes));
      for (const q of rects.slice(i+1)) assert.ok(r.left >= q.right || q.left >= r.right || r.top >= q.bottom || q.top >= r.bottom,
        'overlapping touch targets ' + JSON.stringify(boxes));
    }
    if (town) {
      const { ride, jump } = boxes;
      const gap = jump.left - ride.right;
      assert.ok(gap >= 2 && gap < 14, 'Skate immediately left of Jump at ' + width);
      assert.ok(Math.abs(ride.y + ride.height/2 - jump.y - jump.height/2) <= 1, 'Skate on the Jump row');
      assert.ok(await page.locator('[data-ride]').evaluate(b => {
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
      }), 'Skate receives touches');
    }
    if (mode === 'charge') {
      // On narrow phones the charge face sits just over the label.
      const label = await page.locator('[data-weapon-tray] span').boundingBox();
      const face = await page.locator('[data-charge] .bt-pad-face img').first().boundingBox();
      assert.ok(label.x >= face.x + face.width || face.x >= label.x + label.width ||
        label.y + label.height/2 >= face.y + face.height + 3, 'Charge covers Equip');
    }
    for (const k of ['melee', 'ranged', 'staff']) assert.ok(boxes[k].left >= boxes.stick.right);
    return boxes;
  };
  for (const [width, height] of [[430,932], [390,844], [360,800], [320,568], [844,390]]) {
    await page.setViewportSize({ width, height });
    await page.goto('http://local.test/');
    await page.addStyleTag({ content: app.outputFiles.find(f => f.path.endsWith('.css')).text });
    await page.addScriptTag({ content: app.outputFiles.find(f => f.path.endsWith('.js')).text });
    const before = await check(width, 'one');
    const centre = box => ({ x: box.x + box.width/2, y: box.y + box.height/2 });
    const bow = centre(before.ranged), staff = centre(before.staff);
    await page.touchscreen.tap(bow.x, bow.y);
    await page.touchscreen.tap(staff.x, staff.y);
    assert.deepEqual(await page.evaluate(() => window.qa.swaps), []);
    assert.equal(await page.locator('[data-wpill-note]').count(), 0);
    // v2.3.6653. An equipped shield coexists with Skate in town. Crossing
    // the actual safe radius hides only the board, even before a fight.
    const stable = (a, b) => {
      for (const k of Object.keys(a)) {
        if (k === 'ride' && !b.ride) continue;
        assert.deepEqual(b[k], a[k], k + ' moved at ' + width);
      }
    };
    await page.evaluate(() => window.qa.equip());
    const town = await check(width, 'town');
    stable(before, town);
    await page.evaluate(() => window.qa.ride());
    await page.locator('[data-ride="on"]').waitFor();
    assert.equal(await page.evaluate(() => window.qa.town(false)), 'edge');
    stable(town, await check(width, 'edge'));
    await page.evaluate(() => window.qa.town(true));
    await page.locator('[data-ride="off"]').waitFor();
    await page.evaluate(() => window.qa.arm());
    const fight = await check(width, 'full');
    stable(town, fight);
    for (const [type, touchPoints] of [['touchStart', [bow]], ['touchMove', [staff]], ['touchEnd', []]]) {
      await touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    }
    assert.deepEqual(await page.evaluate(() => window.qa.swaps), []);
    for (const key of ['staff', 'ranged', 'melee']) {
      await slot(key).tap();
      await page.locator('[data-weapon-chip="' + key + '"] [data-pic="slot-on"]').waitFor();
    }
    assert.deepEqual(await page.evaluate(() => window.qa.swaps), ['staff', 'ranged', 'melee']);
    await page.evaluate(() => window.qa.charge());
    stable(fight, await check(width, 'charge'));
    // Dropping the sword doesn't change the list of owned slots. The
    // still-selectable melee slot should update to reflect bare hands.
    await page.evaluate(() => { window.qa.rpg.weapon = null; });
    await slot('melee').filter({ hasText: /fists/i }).waitFor();
    assert.ok(await slot('melee').isEnabled());
    console.log('Touch tray passed at', width, 'x', height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
