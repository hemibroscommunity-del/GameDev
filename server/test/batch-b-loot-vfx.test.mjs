/* v2.3.7384: Batch B verification — elemental weapon visuals (B1),
 * lingering post-kill elemental effects (B2), and combat-level useful monster
 * loot drops (B3). */
import { WEAPON_MATTER, ELEMENT_HEX, attackElement, blade, flight } from '../../src/rendering/elementAttack.js';
import {
  AFTERMATH_MS, AFTERMATH_FADE_MS, KILL_AFTERMATH,
  aftermathElement, aftermathPose,
} from '../../src/rendering/killAftermath.js';
import { LEVEL_LOOT_BANDS, levelLootBandFor, rollLevelSuppliesForKill } from '../src/levelLoot.js';
import { linesFor, supplyLineInfo } from '../../src/game/dropLines.js';
import { GameRoom } from '../src/index.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (ok) console.log('PASS', name);
  else { failed++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 300) : ''); }
};

const ALL_TEN = ['flame', 'frost', 'water', 'venom', 'stone', 'wind', 'flora', 'storm', 'dark', 'light'];

/* ── B1: Elemental visuals per weapon per element ── */
check('B1: all 10 elements defined in WEAPON_MATTER and ELEMENT_HEX',
  ALL_TEN.every((e) => WEAPON_MATTER[e] && typeof ELEMENT_HEX[e] === 'number'));

check('B1: attackElement maps shard/gem element1 for basic and element2 for special',
  attackElement({ element1: 'water' }, false) === 'water'
  && attackElement({ element1: 'water', element2: 'flame' }, false) === 'water'
  && attackElement({ element1: 'water', element2: 'flame' }, true) === 'flame'
  && attackElement({ element1: null }, false) === null);

for (const elem of ALL_TEN) {
  const staffCalls = [];
  const staffFx = { place: (...a) => staffCalls.push(a) };
  flight(staffFx, WEAPON_MATTER[elem], { isStaff: true, _renderX: 100, _renderY: 100 }, 0.4, 1, 1000, elem);
  check(`B1 staff (${elem}): draws core orb, crest, satellites, and trailing wake`,
    staffCalls.length === 7 && staffCalls[0][0] === WEAPON_MATTER[elem].impact && staffCalls[0][4] >= 25,
    { n: staffCalls.length, coreW: staffCalls[0] && staffCalls[0][4] });

  const bowCalls = [];
  const bowFx = { place: (...a) => bowCalls.push(a) };
  flight(bowFx, WEAPON_MATTER[elem], { isStaff: false, _renderX: 100, _renderY: 100 }, 0.4, 1, 1000, elem);
  check(`B1 bow (${elem}): draws elemental tip wrap and streaming shaft wake`,
    bowCalls.length >= 5 && bowCalls[0][4] >= 20, { n: bowCalls.length });

  const swordCalls = [];
  const swordFx = { place: (...a) => swordCalls.push(a) };
  blade(swordFx, WEAPON_MATTER[elem], 100, 100, 0.4, 220, 400, 140, 56, 1, elem);
  check(`B1 sword (${elem}): draws dense elemental outer + inner arc ribbon`,
    swordCalls.length >= 10, { n: swordCalls.length });
}

/* ── B2: Lingering post-kill elemental effects ── */
check('B2: all 10 elements defined in KILL_AFTERMATH',
  ALL_TEN.every((e) => KILL_AFTERMATH[e] && KILL_AFTERMATH[e].pieces >= 5));

check('B2: aftermathElement resolves explicit element, home zone, monster look, and fallback',
  aftermathElement({ element: 'flame', type: 'blueSlime' }, 'meadow') === 'flame'
  && aftermathElement({ home: 'frost', type: 'skeleton' }, 'wheel') === 'frost'
  && aftermathElement({ type: 'blueSlime' }, 'wheel') === 'water'
  && aftermathElement({ variant: 'fireGoblin' }, 'wheel') === 'flame'
  && aftermathElement({ type: 'bogLurker' }, 'wheel') === 'venom'
  && aftermathElement({ type: 'snowman' }, 'wheel') === 'frost'
  && aftermathElement({ type: 'unknownThing' }, 'ember') === 'flame'
  && aftermathElement({ type: 'unknownThing' }, 'town') === 'stone');

for (const elem of ALL_TEN) {
  const spot = { x: 200, y: 240, elem, t0: 1000, seed: 7 };
  const mid = aftermathPose(spot, 1000 + 2500);
  const fading = aftermathPose(spot, 1000 + AFTERMATH_MS - AFTERMATH_FADE_MS / 2);
  const expired = aftermathPose(spot, 1000 + AFTERMATH_MS + 10);
  check(`B2 aftermath (${elem}): stays visible mid-life, fades near end, expires cleanly`,
    !!mid && mid.alpha > 0.9 && mid.pieces.length === KILL_AFTERMATH[elem].pieces
    && !!fading && fading.alpha > 0.4 && fading.alpha < 0.6
    && expired === null,
    { midA: mid && mid.alpha, fadeA: fading && fading.alpha, expired });
}

/* ── B3: Useful combat-level loot drops ── */
check('B3: 6 level bands cover Lv 1 through endgame cleanly',
  LEVEL_LOOT_BANDS.length === 6
  && levelLootBandFor(1).id === 'starter'
  && levelLootBandFor(8).id === 'early'
  && levelLootBandFor(18).id === 'mid_early'
  && levelLootBandFor(28).id === 'mid'
  && levelLootBandFor(42).id === 'high'
  && levelLootBandFor(65).id === 'endgame');

{
  const lowItems = new Set(levelLootBandFor(2).pool.map((e) => e.key));
  const midItems = new Set(levelLootBandFor(28).pool.map((e) => e.key));
  const highItems = new Set(levelLootBandFor(60).pool.map((e) => e.key));
  check('B3: loot tiers upgrade meaningfully with monster combat level',
    lowItems.has('ore_copper_ore') && lowItems.has('cooked_fish_minnow')
    && midItems.has('ore_titanium_ore') && midItems.has('bar_black_steel') && midItems.has('whetstone')
    && highItems.has('ore_mithril_ore') && highItems.has('cooked_fish_pike'));
}

check('B3: boss drops 2 distinct useful stacks when roll hits',
  (() => {
    const res = rollLevelSuppliesForKill({ level: 30, arch: 'boss' }, 1, () => 0.1);
    return Array.isArray(res) && res.length === 2 && res[0].key !== res[1].key && res[0].qty >= 1;
  })());

check('B3: roll returns null on miss or scale=0',
  rollLevelSuppliesForKill({ level: 10 }, 1, () => 0.99) === null
  && rollLevelSuppliesForKill({ level: 10 }, 0, () => 0.0) === null);

/* Every supply item has display info and produces clean dropLines */
for (const band of LEVEL_LOOT_BANDS) {
  for (const entry of band.pool) {
    const info = supplyLineInfo(entry.key);
    check(`B3 dropLine metadata for ${entry.key}`,
      !!info && typeof info.name === 'string' && info.name.length > 0 && typeof info.icon === 'string' && info.icon.startsWith('/icons/'),
      info);
  }
}

{
  const lines = linesFor('snowling', { coins: 15, skull: 'snowman', supplies: [{ key: 'ore_iron_ore', qty: 2 }] }, null);
  const supLine = lines.find((l) => l.id === 'supply_ore_iron_ore');
  check('B3: linesFor emits rising supply drop line with icon and quantity',
    !!supLine && supLine.text === 'Iron Ore x2' && supLine.icon === '/icons/items/ore-iron.webp', supLine);
}

/* Server GameRoom integration: spawn -> serialize -> first pickup credits -> second pickup gets none */
{
  const store = new Map();
  const state = {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
      list: async () => new Map(),
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
  const env = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
  const room = new GameRoom(state, env);
  room.playerState = {
    p1: { x: 100, y: 100, z: 'frost', hp: 100, maxHp: 100, inventory: {}, coins: 0, dead: false },
    p2: { x: 100, y: 100, z: 'frost', hp: 100, maxHp: 100, inventory: {}, coins: 0, dead: false },
  };
  room.loot = {};
  room.eventBuffer = [];
  const sent = [];
  room._wsBySessionId = (id) => ({ _id: id });
  room._send = (ws, msg) => sent.push({ to: ws._id, msg });
  room._sendPlayerState = () => {};
  room._rollShardForKill = () => null;
  room._rollIronWeaponForKill = () => null;
  room._rollArmorDropsForKill = () => null;
  room._rollRareGemForKill = () => null;

  const realRand = Math.random;
  Math.random = () => 0.1;
  let pile;
  try {
    pile = room._spawnLootForKill('frost', { id: 'm1', arch: 'sentinel', level: 26, x: 100, y: 100, gold: 20, xp: 50 }, 'p1', ['p1', 'p2'], { p1: 0.5, p2: 0.5 });
  } finally { Math.random = realRand; }

  const wire = room._serializePile(pile);
  check('B3 server: pile spawns & serializes level-26 supplies',
    !!pile && Array.isArray(pile.supplies) && pile.supplies.length >= 1
    && Array.isArray(wire.supplies) && wire.supplies[0].key === pile.supplies[0].key,
    { pileSup: pile && pile.supplies, wireSup: wire && wire.supplies });

  const supKey = pile.supplies[0].key;
  const supQty = pile.supplies[0].qty;
  room._handleLootPickup({ id: 'p1', name: 'P1' }, { lootId: pile.lootId, zone: 'frost' });
  room._handleLootPickup({ id: 'p2', name: 'P2' }, { lootId: pile.lootId, zone: 'frost' });
  const p1Credit = sent.find((s) => s.to === 'p1' && s.msg.type === 'loot_credit');
  const p2Credit = sent.find((s) => s.to === 'p2' && s.msg.type === 'loot_credit');
  check('B3 server: first picker receives supplies in authoritative inventory & loot_credit, second picker gets none',
    room.playerState.p1.inventory[supKey] === supQty
    && room.playerState.p2.inventory[supKey] === undefined
    && Array.isArray(p1Credit?.msg?.payload?.supplies) && p1Credit.msg.payload.supplies[0].key === supKey
    && !p2Credit?.msg?.payload?.supplies,
    { p1Inv: room.playerState.p1.inventory, p2Inv: room.playerState.p2.inventory });
}

if (failed) { console.log(`batch-b-loot-vfx: ${failed} FAILED`); process.exit(1); }
console.log('batch-b-loot-vfx: all passed');
