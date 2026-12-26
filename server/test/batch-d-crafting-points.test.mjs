/* Batch D (v2.3.7387):
 *   D1 — Smelt bars for all 19 metal types (Copper -> Worldbreaker) + full bar forging/hardening
 *   D2 — Hardened wood for all 20 wood tiers (Pine -> Worldbreaker) + higher-end woodworking bows & staves
 *   D3 — Restored earlier one-screen Owner's Points Grid in HeroExpanded (replacing PointsTraining wizard)
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GameRoom } from '../src/index.js';
import { BLACKSMITH_TIERS, WOODWORKING_TIERS } from '../src/data.js';
import { SMELT } from '../src/smelting.js';
import { HARDENED_WOOD } from '../src/hardenedwood.js';
import { HARDEN_BAR_BY_TIER, HARDEN_WOOD_BY_TIER, hardenMaterialFor } from '../src/hardening.js';
import { ARMOR_FORGE } from '../src/armorforge.js';
import { SMELT_RECIPES, SMELT_FIVE } from '../../src/data/items.js';
import { HARDENED_WOOD_RECIPES, HARDENED_WOOD_FIVE, hardenedWoodIcon } from '../../src/data/hardenedWood.js';
import { HARDEN_COSTS } from '../../src/data/hardenCosts.js';
import { benchStock, benchTiers } from '../../src/data/benchStock.js';

let passed = 0;
let failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS', name); }
  else { failed++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const root = new URL('../../', import.meta.url);
const pub = (u) => new URL('public' + u.split('?')[0], root);
const readSrc = (p) => readFileSync(new URL(p, root), 'utf8');

function makeState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
      list: async (opts) => {
        const out = new Map();
        for (const [k, v] of store) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, v);
        return out;
      },
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs() { return { sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} }; }

const room = new GameRoom(makeState(), mockEnv);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'BatchD', phrase: 'p-' + id, data: { x: 0, y: 0, z: 'town' } }));
}

const ws = fakeWs();
await join(ws, 'bp_batch_d');
const ps = () => room.playerState['bp_batch_d'];
const smelt = async (payload) => {
  ws.sent.length = 0;
  await room.webSocketMessage(ws, JSON.stringify({ type: 'smelt_bar', payload }));
  return ws.sent.find((m) => m.type === 'smelt_result') || null;
};
const makeHw = async (payload) => {
  ws.sent.length = 0;
  await room.webSocketMessage(ws, JSON.stringify({ type: 'make_hardened_wood', payload }));
  return ws.sent.find((m) => m.type === 'hardened_wood_result') || null;
};

// ── D1: All 19 metal bars ──
{
  const forgeMetals = Object.keys(BLACKSMITH_TIERS).filter((k) => BLACKSMITH_TIERS[k].forge !== false);
  check('D1.1 all 19 forgeable metals have a smeltable bar in SMELT.RECIPES & SMELT_RECIPES',
    forgeMetals.length === 19
      && Object.keys(SMELT.RECIPES).length === 19
      && Object.keys(SMELT_RECIPES).length === 19
      && Object.keys(SMELT.FIVE).length === 19
      && Object.keys(SMELT_FIVE).length === 19
      && forgeMetals.every((k) => {
        const b = BLACKSMITH_TIERS[k].bar;
        return b && Object.hasOwn(SMELT.RECIPES, b) && Object.hasOwn(SMELT_RECIPES, b)
          && SMELT.RECIPES[b].minLvl === BLACKSMITH_TIERS[k].minLvl;
      }));

  const invSrc = readSrc('src/ui/mobile/dash/InventoryPanel.jsx');
  const missingIcons = Object.keys(SMELT_RECIPES).filter((barKey) => {
    const m = invSrc.match(new RegExp(barKey + `:\\s*'([^']+)'`));
    return !m || !existsSync(pub(m[1]));
  });
  check('D1.2 every smeltable metal bar has a registered icon file on disk', missingIcons.length === 0, missingIcons);

  // Titanium (Lv 15) & Obsidian (Lv 20) from native ore
  ps().lifeSkills.blacksmithing = { level: 14, xp: 0 };
  ps().inventory.ore_titanium_ore = 5;
  check('D1.3 titanium bar refused below Smithing 15', (await smelt({ barKey: 'bar_titanium', count: 2 })) === null && ps().inventory.ore_titanium_ore === 5);
  ps().lifeSkills.blacksmithing = { level: 15, xp: 0 };
  const tiRes = await smelt({ barKey: 'bar_titanium', count: 5 });
  check('D1.4 smelting 5 titanium bars consumes 5 ore_titanium_ore and awards 5 x 200 XP',
    !!tiRes && tiRes.payload.count === 5 && tiRes.payload.xp === 1000 && ps().inventory.bar_titanium === 5 && !ps().inventory.ore_titanium_ore, tiRes && tiRes.payload);

  // Lv 25+ smelting via explicit obsidian ore alternate AND native ore
  ps().lifeSkills.blacksmithing = { level: 90, xp: 0 };
  ps().inventory.ore_obsidian_ore = 30;
  const quote = benchStock(true, ps().inventory, SMELT_RECIPES.bar_worldbreaker, SMELT_RECIPES.bar_worldbreaker.ore, 1);
  check('D1.5 benchStock quotes ore_obsidian_ore alternate for bar_worldbreaker when voidcrystal ore is absent',
    quote.resKey === 'ore_obsidian_ore' && quote.order.material === 'ore_obsidian_ore', quote);
  const badMat = await smelt({ barKey: 'bar_worldbreaker', count: 1, material: 'ore_copper_ore' });
  check('D1.6 smelting with wrong alternate material (ore_copper_ore) is refused', badMat === null && ps().inventory.ore_obsidian_ore === 30);
  const wbObs = await smelt({ barKey: 'bar_worldbreaker', count: 25, ...quote.order });
  check('D1.7 smelting 25 Worldbreaker Bars from ore_obsidian_ore succeeds and pays 25 x 800 XP',
    !!wbObs && wbObs.payload.count === 25 && wbObs.payload.xp === 20000
      && ps().inventory.bar_worldbreaker === 25 && ps().inventory.ore_obsidian_ore === 5, wbObs && wbObs.payload);

  ps().inventory.ore_voidcrystal_ore = 3;
  const wbNative = await smelt({ barKey: 'bar_worldbreaker', count: 3 });
  check('D1.8 smelting Worldbreaker Bars from native ore_voidcrystal_ore still works directly',
    !!wbNative && wbNative.payload.count === 3 && ps().inventory.bar_worldbreaker === 28 && !ps().inventory.ore_voidcrystal_ore);

  // Forge Worldbreaker Greatsword + Armor + Shield from smelted bar_worldbreaker
  for (const s of ['sword', 'bow', 'staff']) ps().prog3.sk[s] = { level: 100, xp: 0 };
  room._prog3Recompute(ps());
  ps().inventory.bar_worldbreaker = 100;
  ps().coins = 10000;
  await room.webSocketMessage(ws, JSON.stringify({
    type: 'forge_weapon',
    payload: { weaponType: 'greatsword', tierKey: 'worldbreaker', isWoodwork: false },
  }));
  check('D1.9 Worldbreaker Greatsword forges from 25 bar_worldbreaker',
    ps().weapon?.gearBase === 'worldbreaker' && ps().inventory.bar_worldbreaker === 75, { w: ps().weapon, inv: ps().inventory.bar_worldbreaker });

  const sh = room._handleForgeArmor({ id: 'bp_batch_d' }, { recipe: 'worldbreaker_shield' });
  check('D1.10 Worldbreaker Shield forges from 25 bar_worldbreaker',
    !!sh?.piece && sh.piece.gearBase === 'worldbreaker' && ps().inventory.bar_worldbreaker === 50);

  // Hardening uses the metal's own bar
  check('D1.11 HARDEN_BAR_BY_TIER covers all 20 BLACKSMITH_TIERS entries and matches client',
    HARDEN_BAR_BY_TIER.length === 20
      && JSON.stringify(HARDEN_BAR_BY_TIER) === JSON.stringify(HARDEN_COSTS.BAR_BY_TIER)
      && hardenMaterialFor(5, false) === 'bar_titanium'
      && hardenMaterialFor(20, false) === 'bar_worldbreaker');
  check('D1.12 all 57 ARMOR_FORGE recipes use smeltable bars',
    Object.values(ARMOR_FORGE.RECIPES).length === 57
      && Object.values(ARMOR_FORGE.RECIPES).every((r) => r.bar && Object.hasOwn(SMELT.RECIPES, r.bar)));
}

// ── D2: All 20 hardened woods & higher-end woodworking weapons ──
{
  const woodTiers = Object.keys(WOODWORKING_TIERS);
  check('D2.1 all 20 wood tiers have hardened wood recipes on server & client',
    woodTiers.length === 20
      && Object.keys(HARDENED_WOOD.RECIPES).length === 20
      && Object.keys(HARDENED_WOOD_RECIPES).length === 20
      && Object.keys(HARDENED_WOOD.FIVE).length === 20
      && Object.keys(HARDENED_WOOD_FIVE).length === 20
      && woodTiers.every((t) => {
        const hk = WOODWORKING_TIERS[t].hardened;
        return hk && Object.hasOwn(HARDENED_WOOD.RECIPES, hk) && Object.hasOwn(HARDENED_WOOD_RECIPES, hk)
          && HARDENED_WOOD.RECIPES[hk].minLvl === WOODWORKING_TIERS[t].minLvl;
      }));

  const missingHw = Object.keys(HARDENED_WOOD_RECIPES).filter((k) => !existsSync(pub(hardenedWoodIcon(k))));
  check('D2.2 all 20 hardened wood icons exist on disk', missingHw.length === 0, missingHw);

  // Ironbark (Lv 26) refused at 25, succeeds at 26 using wood_maple_wood alternate
  ps().lifeSkills.woodworking = { level: 25, xp: 0 };
  ps().inventory.wood_maple_wood = 40;
  const ibFail = await makeHw({ key: 'hardened_ironbark', count: 2, material: 'wood_maple_wood' });
  check('D2.3 hardened_ironbark refused at Woodworking 25', ibFail?.payload?.error === 'skill' && ps().inventory.wood_maple_wood === 40);

  ps().lifeSkills.woodworking = { level: 96, xp: 0 };
  const hwQuote = benchStock(true, ps().inventory, HARDENED_WOOD_RECIPES.hardened_worldbreaker, HARDENED_WOOD_RECIPES.hardened_worldbreaker.log, 1);
  check('D2.4 benchStock quotes wood_maple_wood alternate for hardened_worldbreaker when voidwood is absent',
    hwQuote.resKey === 'wood_maple_wood' && hwQuote.order.material === 'wood_maple_wood', hwQuote);

  const badHwMat = await makeHw({ key: 'hardened_worldbreaker', count: 1, material: 'wood_pine_log' });
  check('D2.5 invalid alternate log (wood_pine_log) is refused with nothing taken',
    badHwMat?.payload?.error === 'bad-key' && ps().inventory.wood_maple_wood === 40);

  const wbHw = await makeHw({ key: 'hardened_worldbreaker', count: 25, ...hwQuote.order });
  check('D2.6 making 25 Hardened Worldbreaker Wood from wood_maple_wood succeeds and awards 25 x 840 XP',
    !!wbHw && wbHw.payload.count === 25 && wbHw.payload.xp === 21000
      && ps().inventory.hardened_worldbreaker === 25 && ps().inventory.wood_maple_wood === 15, wbHw && wbHw.payload);

  ps().inventory.wood_voidwood = 2;
  const wbNativeHw = await makeHw({ key: 'hardened_worldbreaker', count: 2 });
  check('D2.7 making Hardened Worldbreaker Wood from native wood_voidwood works directly',
    !!wbNativeHw && wbNativeHw.payload.count === 2 && ps().inventory.hardened_worldbreaker === 27 && !ps().inventory.wood_voidwood);

  // Craft higher-end Bow & Staff from hardened wood
  ps().inventory.hardened_worldbreaker = 50;
  ps().coins = 10000;
  await room.webSocketMessage(ws, JSON.stringify({
    type: 'forge_weapon',
    payload: { weaponType: 'bow', tierKey: 'worldbreaker', isWoodwork: true },
  }));
  await room.webSocketMessage(ws, JSON.stringify({
    type: 'forge_weapon',
    payload: { weaponType: 'staff', tierKey: 'worldbreaker', isWoodwork: true },
  }));
  check('D2.8 Worldbreaker Bow & Staff craft from 25 hardened_worldbreaker each and equip with ww_worldbreaker',
    ps().rangedWeapon?.gearBase === 'ww_worldbreaker'
      && ps().staffWeapon?.gearBase === 'ww_worldbreaker'
      && !(ps().inventory.hardened_worldbreaker > 0),
    { bow: ps().rangedWeapon, staff: ps().staffWeapon, left: ps().inventory.hardened_worldbreaker });

  // Hardening bows & staves uses each wood tier's own hardened wood
  check('D2.9 HARDEN_WOOD_BY_TIER covers all 20 wood tiers and matches client',
    HARDEN_WOOD_BY_TIER.length === 20
      && JSON.stringify(HARDEN_WOOD_BY_TIER) === JSON.stringify(HARDEN_COSTS.WOOD_BY_TIER)
      && hardenMaterialFor(6, true) === 'hardened_ironbark'
      && hardenMaterialFor(20, true) === 'hardened_worldbreaker');

  // Woodworking menus expose all 20 tiers
  const fullWood = benchTiers(true, woodTiers, 1, (k) => WOODWORKING_TIERS[k].minLvl);
  check('D2.10 woodworking menus show all 20 tiers including higher-end weapons',
    fullWood.length === 20 && fullWood[0] === 'pine' && fullWood[19] === 'worldbreaker');
}

// ── D3: Restored earlier one-screen Points Grid & live allocation ──
{
  const heroSrc = readSrc('src/ui/mobile/sheet/HeroExpanded.jsx');
  check('D3.1 HeroExpanded no longer routes Build through PointsTraining wizard',
    !/<PointsTraining\b/.test(heroSrc) && /\{statGrid\(\)\}/.test(heroSrc));
  check('D3.2 HeroExpanded subscribes to heroSectionBus for instant Points lane switches',
    /heroSectionBus\.subscribe/.test(heroSrc));
  check('D3.3 restored Points Grid keeps weapon switcher, stat cells, +/- statWindow popup, and free Reset',
    /data-points-frame="weapons"/.test(heroSrc)
      && /data-points-frame="character"/.test(heroSrc)
      && /openStatInfo\(st, cat, spendFor\(st, cat\)\)/.test(heroSrc)
      && /showPointsReset\(S\)/.test(heroSrc));

  // Verify live server point allocation & reset round-trip
  const wsP = fakeWs();
  await join(wsP, 'bp_batch_d_pts');
  const p = () => room.playerState['bp_batch_d_pts'];
  p().prog3.poolBy = { sword: 5, bow: 3, staff: 2 };
  p().prog3.shared = 4;
  p().prog3.pool = 10;
  await room.webSocketMessage(wsP, JSON.stringify({ type: 'prog3_allocate', payload: { stat: 'dmg', cat: 'sword' } }));
  await room.webSocketMessage(wsP, JSON.stringify({ type: 'prog3_allocate', payload: { stat: 'dmg', cat: 'sword' } }));
  await room.webSocketMessage(wsP, JSON.stringify({ type: 'prog3_allocate', payload: { stat: 'hp', cat: 'sword' } }));
  check('D3.4 server prog3_allocate commits weapon and body points accurately',
    p().prog3.atk?.sword?.dmg === 2 && p().prog3.alloc?.hp === 1, p().prog3);
  await room.webSocketMessage(wsP, JSON.stringify({ type: 'points_reset', payload: {} }));
  check('D3.5 server points_reset refunds all allocated points back to pools',
    !(p().prog3.atk?.sword?.dmg > 0) && !(p().prog3.alloc?.hp > 0), p().prog3);
}

console.log(`\nbatch-d: ${passed} passed, ${failed} failed`);
assert.equal(failed, 0);
