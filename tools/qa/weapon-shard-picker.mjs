// v2.3.7431. From the bag through confirmation and the server response.
// Run from the repo root. BROWSER=webkit selects WebKit.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { weaponGemMethods } from '../../server/src/weapongem.js';

// §240. Build the equipped swords off-page through the worker, including
// the two-slot base and Enchanting level needed for the mixed shard and gem.
function workerSword(gid, gearBase, ...requests) {
  const player = { weapon: { type: 'sword', gid, gearBase },
    inventory: { gem_frost: 1, shard_ember: 1, gem_storm: 1 }, lifeSkills: { enchanting: { level: 20 } } };
  const room = { ...weaponGemMethods, playerState: { qa: player },
    _threatGearLocked: () => false, _saveRpg() {}, _weaponGemSend() {} };
  for (const request of requests) {
    const result = room._handleWeaponGem({ id: 'qa' }, { slot: 'weapon', gid, ...request });
    assert.ok(result.ok, result.reason);
  }
  return player.weapon;
}

const app = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import './src/styles/game.css';
    import { Menus3Bag } from './src/ui/menus3/Menus3Bag.jsx';
    import { FirstShardLesson } from './src/ui/mobile/dash/ShardWeaponPicker.jsx';
    import { HardenOdds } from './src/ui/panels/buildings/BenchParts.jsx';
    import { GearTab } from './src/ui/mobile/dash/GearTab.jsx';
    import { weaponElements } from './src/ui/mobile/dash/gearCells.js';
    import { weaponDisplayName } from './src/ui/mobile/sheet/equipModel.js';
    import { ItemDetailPopup, resolveItemCard } from './src/ui/mobile/dash/ItemDetailPopup.jsx';
    import { itemDetailBus } from './src/ui/mobile/dash/itemDetailBus.js';
    import { applyWeaponGemResult, WEAPON_GEM_WAIT_MS } from '@/game/weaponGem.js';
    import { setActionTransport } from './src/game/actions.js';
    import { ZONE_SHARDS, shardWeaponElement } from './src/data/shards.js';
    const S = {
      channel: {}, _serverCaps: { weapongem: true, shardcrack: true, elemup: true, gemExtract: true },
      rpg: { weapon: { gid: 'g1.1.abcd', gearBase: 'copper', type: 'sword' },
        rangedWeapon: { gid: 'g1.2.abcd', gearBase: 'ww_pine', type: 'bow' },
        staffWeapon: { gid: 'g1.3.abcd', gearBase: 'ww_pine', type: 'staff' },
        inventory: { shard_ember: 2, shard_meadow: 1 } },
    };
    const sent = [];
    const target = key => ({ kind: 'inventory', key, count: S.rpg.inventory[key] || 0 });
    window._gameState = { current: S };
    const bag = createRoot(document.querySelector('aside'));
    window.qa = { S, sent, weaponElements, weaponDisplayName, WEAPON_GEM_WAIT_MS,
      showSmith: () => bag.render(<><FirstShardLesson S={S} /><HardenOdds S={S} w={S.rpg.weapon} h={4} /></>),
      showGear: () => bag.render(<GearTab R={S.rpg} />),
      showBag: show => bag.render(show ? <Menus3Bag R={S.rpg} getS={() => S}
        top={{ page: 'item', arg: 'item:shard_ember' }} /> : null),
      card: key => resolveItemCard(target(key)), open: key => itemDetailBus.open(target(key)),
      reply: answer => applyWeaponGemResult(S, answer),
      elements: Object.keys(ZONE_SHARDS).map(shardWeaponElement) };
    setActionTransport({ send: msg => { sent.push(msg); return true; } });
    createRoot(document.querySelector('main')).render(<ItemDetailPopup stateRef={window._gameState} />);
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
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack?.slice(0, 350)); });
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin !== 'http://local.test') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main></main><aside></aside>' });
    const file = resolve(pub, '.' + u.pathname);
    return file.startsWith(pub + sep) && existsSync(file) ? r.fulfill({ path: file }) : r.abort();
  });
  await page.goto('http://local.test/');
  await page.addStyleTag({ content: app.outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.addScriptTag({ content: app.outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.waitForFunction(() => window._itemDetailBus);
  assert.deepEqual(await page.evaluate(() => window.qa.elements.sort()),
    ['flame', 'flora', 'flora', 'frost', 'stone', 'storm', 'venom', 'water', 'wind']);
  assert.equal(await page.evaluate(() => window.qa.card('shard_ember').actions.applyShard), false);
  assert.equal(await page.evaluate(() => window.qa.card('shard_ember').name), 'Lava Shard');
  assert.equal(await page.evaluate(() => window.qa.card('shard_meadow').name), 'Floral Shard');
  await page.evaluate(() => { window.qa.S._serverCaps.weaponshard = true; });
  assert.equal(await page.evaluate(() => window.qa.card('shard_frost').actions.applyShard), false);
  const picker = page.locator('[data-shard-picker]');
  const confirm = page.locator('[data-shard-confirm]');
  const row = slot => page.locator('[data-shard-slot=' + slot + ']');
  const open = async (key = 'shard_ember') => {
    await page.evaluate(key => window.qa.open(key), key);
    await page.locator('[data-apply-shard]').click();
    await picker.waitFor();
    assert.equal(await confirm.isEnabled(), false);
  };
  await open('shard_meadow');
  assert.match(await picker.innerText(), /Flora attacks/);
  assert.doesNotMatch(await picker.innerText(), /Raw Flora Gem/);
  await row('weapon').click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await picker.waitFor({ state: 'hidden' });
  await page.evaluate(sword => {
    const R = window.qa.S.rpg;
    window.qa.plainSword = R.weapon;
    R.weapon = sword;
    window.qa.staff = R.staffWeapon;
    R.staffWeapon = null;
  }, workerSword('g1.5.abcd', 'copper', { gem: 'frost' }));
  await open();
  assert.match(await picker.innerText(), /10% chance of a Raw Flame Gem/);
  assert.equal(await row('weapon').isDisabled(), true);
  assert.match(await row('weapon').innerText(), /Frost · Clear at Gem Works/);
  assert.equal(await row('staffWeapon').isDisabled(), true);
  await row('rangedWeapon').click();
  assert.match(await picker.innerText(), /\+10% direct damage to monsters/);
  assert.match(await picker.innerText(), /\+25% total against Frost monsters/);
  if (process.env.SNAPSHOT) await page.screenshot({ path: process.env.SNAPSHOT });
  await page.evaluate(() => { window.qa.S.rpg.rangedWeapon.gid = 'g1.4.abcd'; });
  await confirm.click();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.evaluate(() => window.qa.sent.length), 0);
  await row('rangedWeapon').click();
  await confirm.click();
  // v2.3.7433. A late success for the previous bow does not confirm this bow.
  await page.evaluate(() => window.qa.reply({ slot: 'rangedWeapon', gid: 'g1.2.abcd', shard: 'ember', ok: true, gem: 'flame' }));
  assert.equal(await page.locator('[data-shard-applied]').count(), 0);
  assert.equal(await confirm.isDisabled(), true);
  await page.evaluate(() => window.qa.reply({ slot: 'rangedWeapon', gid: 'g1.4.abcd', shard: 'ember', ok: false, reason: 'no_shard' }));
  assert.match(await page.getByRole('alert').innerText(), /No shards/);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await picker.waitFor({ state: 'hidden' });
  await page.evaluate(() => {
    const R = window.qa.S.rpg;
    R.weapon = window.qa.plainSword;
    R.staffWeapon = window.qa.staff;
  });
  const slots = [
    ['weapon', 'g1.1.abcd', 390, 844], ['rangedWeapon', 'g1.4.abcd', 844, 390], ['staffWeapon', 'g1.3.abcd', 1280, 720],
  ];
  for (const [slot, gid, width, height] of slots) {
    await page.setViewportSize({ width, height });
    await open();
    await row(slot).click();
    const box = await confirm.boundingBox();
    assert.ok(box.height >= 44 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width);
    await confirm.evaluate(b => { b.click(); b.click(); });
    assert.equal(await confirm.isDisabled(), true);
    assert.deepEqual(await page.evaluate(() => window.qa.sent.at(-1)), {
      type: 'weapon_gem', payload: { slot, gid, shard: 'ember' },
    });
    assert.equal(await page.evaluate(() => window.qa.S.rpg.inventory.shard_ember), 2);
    assert.equal(await page.evaluate(slot => window.qa.S.rpg[slot].element1, slot), undefined);
    await page.evaluate(({ slot, gid }) => window.qa.reply({ ok: true, slot, gid, shard: 'ember', gem: 'flame' }), { slot, gid });
    await page.locator('[data-shard-applied=' + slot + ']').waitFor();
    await page.getByRole('button', { name: 'Done' }).click();
    await picker.waitFor({ state: 'hidden' });
  }
  assert.equal(await page.evaluate(() => window.qa.sent.length), 4);
  const mixed = workerSword('g1.6.abcd', 'diamond', { shard: 'ember' }, { gem: 'storm' });
  assert.deepEqual(await page.evaluate(w => {
    return [window.qa.weaponDisplayName(w), window.qa.weaponElements(w)];
  }, mixed), ['Diamond Flamestorm Shard Sword', ['Lava Shard', 'Storm Gem']]);
  await page.evaluate(() => window.qa.showBag(true));
  await page.locator('[data-m3-lead="applyShard"] [data-m3-act="applyShard"]').click();
  await row('staffWeapon').click();
  await confirm.click();
  // A delayed reply remains valid. The player can close the dialog while waiting.
  const wait = await page.evaluate(() => window.qa.WEAPON_GEM_WAIT_MS);
  await page.getByRole('alert').waitFor({ timeout: wait + 2000 });
  assert.match(await page.getByRole('alert').innerText(), /No answer/);
  assert.ok(await page.getByRole('button', { name: 'Done' }).isEnabled());
  assert.equal(await confirm.count(), 0);
  await page.evaluate(() => window.qa.reply({ ok: true, slot: 'staffWeapon', gid: 'g1.3.abcd', shard: 'ember', gem: 'flame' }));
  await page.locator('[data-shard-applied="staffWeapon"]').waitFor();
  await page.getByRole('button', { name: 'Done' }).click();
  await picker.waitFor({ state: 'hidden' });
  // v2.3.7433. Default dashboard, where the card shares the band with both grids.
  await page.setViewportSize({ width: 320, height: 650 });
  await page.evaluate(() => {
    document.querySelector('aside').style.cssText = 'position:absolute;bottom:20px;width:100%;height:185px';
    window.qa.S.rpg.lifeSkills = { gemCutting: { level: 60 } };
    delete window.qa.S.rpg.staffWeapon.gid;
    window.qa.showGear();
  });
  await page.locator('[data-bag-key="i-shard_ember"]').tap();
  const apply = page.locator('[data-gear-act="applyShard"]');
  await apply.waitFor();
  assert.equal(await apply.getAttribute('aria-label'), 'Apply to weapon');
  assert.ok(await apply.evaluate(b => b.scrollWidth <= b.clientWidth && b.offsetHeight >= 44 && b.offsetWidth >= 44));
  await apply.tap();
  await picker.waitFor();
  assert.match(await picker.innerText(), /20% chance of a Raw Flame Gem/);
  assert.equal(await row('staffWeapon').isDisabled(), true);
  await row('weapon').tap();
  await page.getByRole('button', { name: 'Cancel' }).tap();
  assert.equal(await page.evaluate(() => window.qa.sent.length), 5);
  // v2.3.5097: a lesson has the same picker, no crack option, no bag
  // requirement and its own request value. Also exercise the shared
  // hardening chip at the last two attempts on a narrow phone.
  await page.evaluate(() => {
    const { S, showSmith } = window.qa;
    S.rpg.lifeSkills.shardLesson = 'ready';
    S.rpg.weapon.temper = 38;
    S._serverCaps.hardenlimit = 1;
    showSmith();
  });
  await page.getByText('0.5% · 2 tries max').waitFor();
  const lesson = page.locator('[data-shard-lesson]');
  assert.equal(await lesson.count(), 0);
  await page.evaluate(() => {
    window.qa.S._serverCaps.shardlesson = 1;
    window.qa.S.rpg.weapon.temper = 39;
    window.qa.showSmith();
  });
  await page.getByText('100% · Guaranteed').waitFor();
  await lesson.tap();
  assert.match(await picker.innerText(), /Bound to you/);
  assert.doesNotMatch(await picker.innerText(), /Raw Flora Gem/);
  await row('weapon').tap();
  await confirm.tap();
  assert.deepEqual(await page.evaluate(() => window.qa.sent.at(-1).payload), { slot: 'weapon', gid: 'g1.1.abcd', shard: 'lesson' });
  await page.evaluate(() => {
    window.qa.reply({ ok: true, slot: 'weapon', gid: 'g1.1.abcd', shard: 'lesson', gem: 'flora' });
    window.qa.S.rpg.lifeSkills.shardLesson = 'spent';
    window.qa.showSmith();
  });
  await page.locator('[data-shard-applied="weapon"]').waitFor();
  await page.getByRole('button', { name: 'Done' }).tap();
  await lesson.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('OK · Gear, bag and card, nine shard keys, crack alternative, cancel, timeout, unavailable slots, stale weapon and reply, refusal, single-send and confirmation for all three weapons');
} finally {
  await browser.close();
}
