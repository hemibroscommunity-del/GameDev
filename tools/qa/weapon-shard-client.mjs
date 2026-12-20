/* v2.3.7431. Exercise the actual client send, receipts, simulated worker
   hits and Pixi damage marks. A local transport and fixture only. */
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { resolve, sep } from 'node:path';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const pub = resolve('public');
const app = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { Assets, Container } from 'pixi.js';
    // Match pixiRenderer.js before the modules begin loading their art.
    Assets.setPreferences({ preferCreateImageBitmap: false });
    window.qa = Promise.all([
      import('./src/game/weaponGem.js'),
      import('./src/game/actions.js'),
      import('./src/networking/gameEvents.js'),
      import('./src/game/combatHelpers.js'),
      import('./src/game/projectiles.js'),
      import('./src/rendering/systems/effectsRenderer.js'),
    ]).then(parts => Object.assign({ Container, Assets }, ...parts));
  ` },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false',
    'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
  alias: { '@': resolve('src') }, bundle: true, write: false, outdir: 'unused', logLevel: 'silent',
});
const script = app.outputFiles.find(f => f.path.endsWith('.js')).text;
const wk = process.env.BROWSER === 'webkit';
const browser = wk ? await webkit.launch() : await chromium.launch({ executablePath: process.env.BT_CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack?.slice(0, 400)); });
  await page.route('http://local.test/**', async r => {
    const u = new URL(r.request().url());
    if (u.origin !== 'http://local.test' || r.request().method() !== 'GET') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
    const file = resolve(pub, '.' + u.pathname);
    if (!file.startsWith(pub + sep)) return r.abort();
    if (!existsSync(file)) return r.abort();
    return r.fulfill({ path: file });
  });
  await page.goto('http://local.test/');
  await page.addScriptTag({ content: script });
  const counts = await page.evaluate(async () => {
    const { Container, applyWeaponShard, applyWeaponGemResult, weaponGemBus, askWeaponGem,
      setActionTransport, processGameEvent, dmgIconForSlot, releasePeerDamage, updateArrows, EffectsRenderer, Assets } = await window.qa;
    const check = (ok, msg) => { if (!ok) throw new Error(msg); };
    const sent = [];
    const S = { player: { x: 200, y: 300 }, myId: 'local', currentZone: 'meadow', _serverMonsters: true,
      others: { peer: { x: 205, y: 290, z: 'meadow' } }, channel: {}, _serverCaps: { weapongem: true },
      rpg: { weapon: { gid: 'g1.1.abcd' }, rangedWeapon: { gid: 'g1.2.abcd' }, staffWeapon: {},
        inventory: { shard_ember: 1 }, activeSlot: 'staff' }, dmgNumbers: [] };
    setActionTransport({ send: msg => sent.push(msg) });
    check(!applyWeaponShard(S, 'weapon', 'ember'), 'requires shard support');
    S._serverCaps.weaponshard = 1;
    S._serverCaps.weapongem = false;
    check(!applyWeaponShard(S, 'weapon', 'ember'), 'requires weapon support');
    S._serverCaps.weapongem = true;
    check(!applyWeaponShard(S, 'weapon', 'mist') && !applyWeaponShard(S, 'weapon', '__proto__')
      && !applyWeaponShard(S, 'armor', 'ember'), 'invalid requests');
    check(!applyWeaponShard(S, 'staffWeapon', 'ember'), 'missing weapon ID');
    S.rpg.staffWeapon.gid = 'g1.3.abcd';
    check(!sent.length, 'nothing sent');
    for (const slot of ['weapon', 'rangedWeapon', 'staffWeapon']) {
      const w = S.rpg[slot];
      check(applyWeaponShard(S, slot, 'ember'), 'send ' + slot);
      check(!applyWeaponShard(S, slot, 'ember') && !askWeaponGem(S, slot, 'flame'), 'no duplicates');
      const msg = sent.shift();
      check(msg.type === 'weapon_gem' && msg.payload.slot === slot && msg.payload.shard === 'ember'
        && msg.payload.gid === w.gid && !('gem' in msg.payload), 'source and weapon id');
      check(weaponGemBus.pending()?.shard === 'ember' && !w.element1 && S.rpg.inventory.shard_ember === 1, 'wait for result');
      applyWeaponGemResult(S, { ok: false, slot, shard: 'ember', gid: 'g1.4.abcd', reason: 'changed' });
      check(weaponGemBus.pending()?.gid === w.gid, 'ignore a reply to a different weapon in that slot');
      applyWeaponGemResult(S, { ok: true, slot, shard: 'ember', gid: w.gid, gem: 'flame' });
      check(!weaponGemBus.pending() && weaponGemBus.get().shard === 'ember' && !S.rpg._questFlags.slottedGem,
        'shard did not award Gem Setter');
      check(!w.element1 && S.rpg.inventory.shard_ember === 1, 'wait for player_state');
    }
    applyWeaponShard(S, 'weapon', 'ember');
    applyWeaponGemResult(S, { ok: false, slot: 'weapon', shard: 'ember', gid: S.rpg.weapon.gid, reason: 'changed' });
    check(!weaponGemBus.pending() && weaponGemBus.get().reason === 'changed', 'stale weapon receipt');
    check(askWeaponGem(S, 'weapon', 'storm'), 'legacy gem still available');
    applyWeaponGemResult(S, { ok: true, slot: 'weapon', gem: 'storm' });
    check(S.rpg._questFlags.slottedGem, 'real gem still counts');
    const layer = { dmgTexts: [], dmgLayer: new Container() };
    // Let Pixi reclaim the previous mark and its text before the next hit.
    const expireMarks = () => {
      for (const d of S.dmgNumbers) d.ts = 0;
      EffectsRenderer.prototype._updateDamageNumbers.call(layer, S, Date.now());
      check(!S.dmgNumbers.length, 'previous damage marks expired');
    };
    const elements = ['flame', 'water', 'frost', 'flora', 'storm', 'venom', 'stone', 'wind', 'dark', 'light'];
    await Assets.load([...elements.map(e => '/icons/ui/elem-' + e + '.webp'), ...['sword', 'arrow', 'spell'].map(s => '/icons/popups/' + s + '.webp')]);
    const counts = { own: 0, peer: 0, pvp: 0 };
    releasePeerDamage(S, Date.now());
    for (const [slot, plain] of Object.entries({ melee: 'sword', ranged: 'arrow', staff: 'spell' })) {
      for (const el of [undefined, ...elements]) {
        const expected = el ? 'elem-' + el : plain;
        const hit = { el, slot, monsterId: 'monster', hpPct: .75, dmg: 25, isCrit: slot === 'staff' };
        for (const own of [true, false]) {
          S.monsters = [{ id: 'monster', x: 200, y: 240, curHp: 100, maxHp: 100, alive: true, type: 'slime' }];
          expireMarks();
          processGameEvent('monster_hit', { ...hit, attackerId: own ? 'local' : 'peer' }, S, {});
          if (!own) releasePeerDamage(S, Date.now() + (counts.peer + 1) * 100);
          const d = S.dmgNumbers[0];
          check(d?.iconKey === expected && d.crit === hit.isCrit && d.text === '-5', 'monster ' + slot + ' ' + expected);
          EffectsRenderer.prototype._updateDamageNumbers.call(layer, S, d.ts + 180);
          check(d._pixiIcon?.width > 0 && d._pixiIcon.x > d._pixiText.x, 'Pixi mark ' + expected);
          counts[own ? 'own' : 'peer']++;
        }
        expireMarks();
        processGameEvent('pvp_hit', { attacker: 'local', target: 'peer', slot, el, dmgTaken: 25, hp: 75 }, S, {});
        check(S.dmgNumbers[0]?.iconKey === expected, 'PvP ' + expected);
        counts.pvp++;
      }
    }
    check(dmgIconForSlot(S, { slot: 'ranged', elem: 'frost' }, true) === 'elem-frost', 'PvP legacy');
    for (const [status, el] of [['burn', 'flame'], ['root', 'venom'], ['thorn', 'flora']]) {
      check(dmgIconForSlot(S, { status }, true) === 'elem-' + el, status + ' tick');
    }
    check(dmgIconForSlot(S, { spark: 'origin' }, false) === 'elem-storm', 'chain lightning');
    check(!dmgIconForSlot(S, { status: 'smoulder' }, false), 'no weapon element for smoulder');
    check(dmgIconForSlot(S, { slot: 'ranged', el: 'constructor' }, true) === 'arrow', 'unknown element');
    check(!dmgIconForSlot(S, {}, false), 'no guessed peer weapon');
    // v2.3.7433. Launch, switch slots before contact and inspect the
    // actual monster_damage request and the local effect on its target.
    for (const [slot, swap, element, status, special] of [
      ['ranged', 'staff', 'flame', 'burn'], ['staff', 'ranged', 'frost', 'freeze'],
      ['staff', 'melee', 'frost', 'freeze'], ['ranged', 'melee', null, null],
      ['ranged', 'staff', 'water', 'soak', true], ['staff', 'ranged', 'storm', 'shock', true],
    ]) {
      const isStaff = slot === 'staff';
      const shot = { isStaff, ang: 0, dist: 14, life: 100, maxLife: 100, dmg: 10, hitIds: new Set(),
        ...(special ? { isSpecial: true, element } : { _releaseElem: element }) };
      const target = { id: 'swap', x: 380, y: 323, curHp: 100, maxHp: 100, alive: true, type: 'fodder' };
      const fight = { player: { x: 200, y: 300 }, myId: 'local', currentZone: 'wheel',
        _serverMonsters: true, channel: {}, monsters: [target], arrows: [shot], hitParticles: [], dmgNumbers: [],
        rpg: { activeSlot: slot, weapon: { type: 'sword', element1: 'stone' },
          rangedWeapon: { type: 'bow', element1: element === null ? null : 'flame', element2: 'water' },
          staffWeapon: { type: 'staff', element1: 'frost', element2: 'storm' } } };
      sent.length = 0;
      updateArrows(fight, {});
      check(shot._projElem === element && !shot.hitIds.size, 'in flight ' + slot);
      fight.rpg.activeSlot = swap;
      for (let i = 0; i < 40 && !shot.hitIds.size; i++) updateArrows(fight, {});
      const claim = sent.find(m => m.type === 'monster_damage')?.payload;
      check(claim?.slot === slot && claim.element === element && claim.special === !!special,
        slot + ' to ' + swap + ' claim ' + JSON.stringify(claim));
      check(Object.keys(target.statuses || {}).join() === (status || ''), slot + ' to ' + swap + ' effect');
      counts.swaps = (counts.swaps || 0) + 1;
    }
    return counts;
  });
  assert.deepEqual(errors, []);
  console.log('PASS', wk ? 'WebKit' : 'Chromium', 'shard requests, replies, plain and elemental hits', counts);
} finally { await browser.close(); }
