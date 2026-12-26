/* The armor forge -- bars into armor (v2.3.3092, server/src/armorforge.js).
 *
 * Asked "Should smelted bars make armour?", the owner said "Yes".
 *
 *   1. caps.armorforge is advertised, under a name the liveflags route takes.
 *   2. A copper torso: exactly five copper bars taken (v2.3.3141: four a
 *      piece, the owner's "chest, legs, and sword each take 4 bars"; v2.3.3525:
 *      five, as a bow or a staff takes five hardened wood -- "It should mirror
 *      the cost of making armor"), the piece minted into
 *      the ledger (src 'forge') with its id, metal, slot, step and a rolled
 *      grade -- and NO gearBase or type, which would move it off the armor
 *      ladder; the Smithing XP paid; forge_armor_result + player_state.
 *   3. Copper greaves: five bars too, the legs slot.
 *   4. Refusals leave everything as it was: a Smithing level short, bars
 *      short, a junk / inherited / unknown recipe, a dead player.
 *   5. Iron at Smithing 5, black steel at 10: their own bars, their own step.
 *   6. The piece is worn by its id (stats_update armorRef), as every minted
 *      piece is; black steel asks 5 Defense first (armorDefReq).
 *   7. The kill switch refuses and un-advertises.
 */
import { GameRoom } from '../src/index.js';
import { ARMOR_FORGE } from '../src/armorforge.js';
import assert from 'node:assert/strict';
import { BLACKSMITH_TIERS, WOODWORKING_TIERS, armorDefReq } from '../src/data.js';
import { shieldTierMult } from '../src/blockhit.js';
import { gearStashCap } from '../src/gearstash.js';
import { canEquipItem, getEquipReqLabel, getArmorDrPct, setGearQEnabled, setProg3Enabled } from '../../src/data/index.js';
import { setOneLevelEnabled, setGearOnLevel } from '../../src/data/oneFormula.js';
import { adoptHeldShields } from '../../src/game/shieldAdopt.js';
import { benchStock } from '../../src/data/benchStock.js';
import { SMELT } from '../src/smelting.js';
import { LIVEOPS } from '../src/liveops.js';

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

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const room = new GameRoom(makeState(), mockEnv);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, data: { x: 0, y: 0, z: 'town' } }));
}
const forge = async (ws, payload) => {
  ws.sent.length = 0;
  await room.webSocketMessage(ws, JSON.stringify({ type: 'forge_armor', payload }));
  return ws.sent.find((m) => m.type === 'forge_armor_result') || null;
};

const PID = 'bp_armorforge_a';
const ws = fakeWs();
await join(ws, PID);
const ps = () => room.playerState[PID];
const smith = () => (ps().lifeSkills && ps().lifeSkills.blacksmithing) || { level: 1, xp: 0 };
const setSmith = (level) => { ps().lifeSkills = ps().lifeSkills || {}; ps().lifeSkills.blacksmithing = { level, xp: 0 }; };
const rows = () => ((room._gearProvOf(PID) || { list: [] }).list || []);
/* what XP `xp` does to a skill at `level` -- the worker's own curve, so this
   suite holds whatever a level costs */
const after = (level, xp) => { const t = { lifeSkills: { s: { level, xp: 0 } } }; const r = room._addLifeSkillXp(t, 's', xp); return { level: t.lifeSkills.s.level, xp: t.lifeSkills.s.xp, leveled: r.leveled }; };

// ── 1. caps ──
{
  const sync = ws.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('caps.armorforge is advertised', !!sync && sync.caps.armorforge === true);
  check('...under a name the liveflags route accepts (lower case: a kill switch)', LIVEOPS.FLAG_NAME_RE.test('armorforge'));
  check('expanded metal recipes advertised', sync?.caps.armorforgefull === 1);
  check('every recipe uses a smeltable bar at the right level or the sword tier’s ore and cost',
    Object.values(ARMOR_FORGE.RECIPES).every((r) => {
      if (r.bar) return Object.hasOwn(SMELT.RECIPES, r.bar) && r.minLvl >= SMELT.RECIPES[r.bar].minLvl;
      const t = BLACKSMITH_TIERS[r.mat];
      return t && r.ore === 'ore_' + t.oreName + '_ore' && r.oreCost === t.oreCost && r.minLvl === t.minLvl;
    }));
}

// ── 2. A copper torso ──
{
  setSmith(1);
  ps().inventory.bar_copper = 7;
  const rows0 = rows().length;
  const want = after(1, ARMOR_FORGE.RECIPES.copper_torso.xp);
  const r = await forge(ws, { recipe: 'copper_torso' });
  const p = r && r.payload && r.payload.piece;
  check('a copper torso takes exactly five copper bars (v2.3.3525)', ARMOR_FORGE.RECIPES.copper_torso.bars === 5 && ps().inventory.bar_copper === 2, ps().inventory);
  check('...and makes the piece the game already knows: Copper Torso, copper, the chest, step 1',
    !!p && p.name === 'Copper Torso' && p.mat === 'copper' && p.slot === 'armor' && p.tierMult === 1, p);
  check('...with a grade rolled as every piece\'s is', !!p && ['normal', 'rare', 'elite', 'godly'].indexOf(p.quality) >= 0, p && p.quality);
  check('...and NO gearBase or type (either would move it off the armor ladder)', !!p && !('gearBase' in p) && !('type' in p), p);
  const row = rows().find((x) => p && x.id === p.gid);
  check('...minted into the ledger with its id, from the forge', !!p && typeof p.gid === 'string' && p.prov === 'minted'
    && rows().length === rows0 + 1 && !!row && row.slot === 'armor' && row.src === 'forge', { gid: p && p.gid, row });
  check('...and pays the Smithing XP (' + ARMOR_FORGE.RECIPES.copper_torso.xp + ')', smith().level === want.level && smith().xp === want.xp, { smith: smith(), want });
  check('...announced in forge_armor_result', !!r && r.payload.recipe === 'copper_torso' && r.payload.xp === ARMOR_FORGE.RECIPES.copper_torso.xp
    && r.payload.fromLevel === 1 && r.payload.newLevel === want.level && r.payload.leveled === want.leveled, r && r.payload);
  check('...followed by a player_state', ws.sent.some((m) => m.type === 'player_state'));
}

// ── 3. Copper greaves ──
{
  setSmith(1);
  ps().inventory.bar_copper = 5;
  const r = await forge(ws, { recipe: 'copper_greaves' });
  const p = r && r.payload && r.payload.piece;
  check('copper greaves take five bars, for the legs slot', !(ps().inventory.bar_copper > 0) && !!p && p.slot === 'legsArmor' && p.name === 'Copper Greaves'
    && rows().some((x) => x.id === p.gid && x.slot === 'legsArmor'), { inv: ps().inventory, p });
}

// ── 4. Refusals ──
{
  const snap = () => JSON.stringify({ inv: ps().inventory, smith: smith(), rows: rows().length });
  setSmith(4);
  ps().inventory.bar_iron = 9;
  ps().inventory.bar_copper = 4;
  let s0 = snap();
  let r = await forge(ws, { recipe: 'iron_torso' });
  check('iron at Smithing 4: refused, nothing taken', r === null && snap() === s0);
  r = await forge(ws, { recipe: 'copper_torso' });
  check('four copper bars (the old price) for a torso: refused, nothing taken', r === null && snap() === s0);
  const junk = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'wood_torso', '', 5, null, { recipe: 'copper_torso' }];
  let bad = 0;
  for (const k of junk) { if (await forge(ws, { recipe: k })) bad++; }
  if (await forge(ws, null)) bad++;
  check('junk, inherited and unknown recipes forge nothing', bad === 0 && snap() === s0, { bad, after: snap() });
  ps().inventory.bar_copper = 9;
  setSmith(3);
  s0 = snap();
  ps().dead = true;
  r = await forge(ws, { recipe: 'copper_torso' });
  ps().dead = false;
  check('a dead player forges nothing', r === null && snap() === s0);
}

// ── 5. Iron and black steel ──
{
  setSmith(5);
  ps().inventory.bar_iron = 5;
  let r = await forge(ws, { recipe: 'iron_torso' });
  let p = r && r.payload && r.payload.piece;
  check('iron at Smithing 5: an Iron Torso, step 2, from five iron bars', !!p && p.name === 'Iron Torso' && p.mat === 'iron' && p.tierMult === 2 && !(ps().inventory.bar_iron > 0), p);
  setSmith(9);
  ps().inventory.bar_black_steel = 6;
  r = await forge(ws, { recipe: 'blacksteel_greaves' });
  check('black steel at Smithing 9: refused', r === null && ps().inventory.bar_black_steel === 6);
  setSmith(10);
  r = await forge(ws, { recipe: 'blacksteel_greaves' });
  p = r && r.payload && r.payload.piece;
  check('...at 10: Black Steel Greaves, step 3, in the metal the art calls blacksteel', !!p && p.name === 'Black Steel Greaves' && p.mat === 'blacksteel'
    && p.tierMult === 3 && p.slot === 'legsArmor' && ps().inventory.bar_black_steel === 1, p);
}

// ── 6. Worn by its id ──
{
  const send = (payload) => room.webSocketMessage(ws, JSON.stringify({ type: 'stats_update', payload }));
  setSmith(10);
  ps().inventory.bar_copper = 5;
  const cu = (await forge(ws, { recipe: 'copper_torso' })).payload.piece;
  await send({ armorRef: cu.gid });
  check('a forged torso is worn by its id: the worker\'s own copy', !!ps().armor && ps().armor.gid === cu.gid && ps().armor.mat === 'copper' && ps().armor.prov === 'minted', ps().armor);
  ps().inventory.bar_black_steel = 5;
  const bs = (await forge(ws, { recipe: 'blacksteel_torso' })).payload.piece;
  const had = ps().armor && ps().armor.gid;
  await send({ armorRef: bs.gid });
  const def = room._prog3EquipOk ? room._prog3EquipOk(ps(), 'armor', bs) : null;
  /* v2.3.3544: it asks level 5 (gear-level.test; 5 Defense under `gearlevel: false`) */
  check('black steel asks level 5 first: at level 1, the copper stays on', def === false && !!ps().armor && ps().armor.gid === had, { def, worn: ps().armor && ps().armor.name });
}

// v2.3.7468. Quote with the live menu's selector, settle with the
// worker's real handlers and check the resulting lists and gates.
{
  const id = 'bp_forge_ladder';
  const socket = fakeWs();
  await join(socket, id);
  const who = { id }, p = room.playerState[id], bag = p.inventory;
  const smith = p.lifeSkills.blacksmithing = { level: 100, xp: 0 };
  const ore = room._harvestInvKey('ore', 21), wood = room._harvestInvKey('tree', 21);
  assert.equal(ore, 'ore_obsidian_ore');
  assert.equal(wood, 'wood_maple_wood');
  const pieces = new Map();
  for (const [recipe, r] of Object.entries(ARMOR_FORGE.RECIPES)) {
    const primary = r.bar || r.ore, cost = r.bars || r.oreCost;
    const { resKey, order } = benchStock(true, bag, r, primary, cost);
    assert.equal(resKey, primary);
    // Verify the bar itself can be smelted from harvested ore (or obsidian ore past Lv 20)
    const sm = SMELT.RECIPES[resKey];
    const smStock = benchStock(true, bag, sm, sm.ore, 1);
    assert.equal(smStock.resKey, sm.minLvl > 20 ? ore : sm.ore);
    bag[smStock.resKey] = cost;
    const smelted = room._handleSmeltBar(who, { barKey: resKey, count: cost, ...smStock.order });
    assert.equal(smelted?.count, cost);
    assert.ok(!bag[smStock.resKey]);
    const piece = room._handleForgeArmor(who, { recipe, ...order }).piece;
    assert.ok(!bag[resKey]);
    const field = { shield: 'shieldStash', armor: 'armorStash', legsArmor: 'legsStash' }[r.slot];
    assert.deepEqual(p[field].find(g => g.gid === piece.gid), piece);
    assert.deepEqual(room._gearProvPieceByRef(id, r.slot, piece.gid), piece);
    if (r.slot === 'shield') {
      assert.equal(shieldTierMult(piece), r.tierMult);
      assert.equal(piece.gearBase, r.mat === 'blacksteel' ? 'steel' : r.mat);
      const phone = {};
      assert.equal(adoptHeldShields(phone, [piece]), 1);
      assert.equal(adoptHeldShields(phone, [piece]), 0);
    } else {
      assert.equal(armorDefReq(piece), Math.max(0, r.tierMult - 2) * 5);
      assert.ok(!piece.gearBase && !piece.type);
    }
    pieces.set(recipe, piece);
  }
  assert.equal(pieces.size, 57);
  assert.deepEqual([p.shieldStash.length, p.armorStash.length, p.legsStash.length], [19, 19, 19]);
  check('57 metal recipes smelt & reach the right stash at the quoted cost, retaining grade, tier and id', true);

  setGearQEnabled(true);
  for (const [quality, cap] of [['normal', .75], ['rare', .80], ['elite', .85], ['godly', .95]]) {
    let last = 0;
    for (const key of Object.keys(BLACKSMITH_TIERS).slice(1)) {
      const mat = key === 'steel' ? 'blacksteel' : key;
      const set = { armor: { ...pieces.get(mat + '_torso'), quality },
        legsArmor: { ...pieces.get(mat + '_greaves'), quality } };
      const dr = 1 - room._armorDrMult(set);
      assert.ok(dr >= last && dr <= cap + 1e-10 && Math.abs(dr - getArmorDrPct(set)) < 1e-10, mat + quality);
      if (quality !== 'godly') assert.ok(dr > last, mat + quality);
      last = dr;
    }
    // The existing effective rating ceiling of eight keeps Godly below
    // its theoretical 95% set limit, including on the new pieces.
    assert.ok(Math.abs(last - (quality === 'godly' ? .92125 : cap)) < 1e-10, quality + ' ' + last);
  }
  check('all grades match the item card through Worldbreaker, preserving reduction ceilings', true);

  const chest = pieces.get('worldbreaker_torso'), shield = pieces.get('worldbreaker_shield');
  // A bench can draw as soon as it knows the recipes. Before skill state
  // arrives its shield line must not display the old Endurance number.
  assert.equal(getEquipReqLabel(ARMOR_FORGE.RECIPES.worldbreaker_shield, 'shield', {})?.req, 90);
  const caps = socket.sent.find(m => m.type === 'state_sync' && m.caps).caps;
  assert.ok(caps.prog3 && caps.gearlevel && caps.onelevel);
  setOneLevelEnabled(caps.onelevel);
  setProg3Enabled(caps.prog3);
  for (const levelGate of [false, true]) {
    setGearOnLevel(levelGate);
    room._liveFlags = { gearlevel: levelGate };
    for (const piece of pieces.values()) {
      const slot = piece.slot === 'shield' ? 'shield' : 'armor';
      const req = getEquipReqLabel(piece, slot, p);
      const n = req?.req || 0;
      assert.ok(n <= 90);
      if (n) assert.equal(req.stat, levelGate ? 'level' : 'defensePts');
      for (const lv of [Math.max(1, n - 1), Math.max(1, n)]) {
        const player = { prog3: { ...p.prog3, alloc: { def: levelGate ? 0 : lv },
          sk: { ...p.prog3.sk, sword: { level: levelGate ? lv : 1 } } } };
        assert.equal(room._prog3EquipOk(player, slot, piece), lv >= n, piece.name);
        assert.equal(canEquipItem(player, piece, slot), lv >= n, piece.name);
      }
    }
  }
  assert.equal(getEquipReqLabel(shield, 'shield', p).req, 90);
  assert.equal(getEquipReqLabel(chest, 'armor', p).req, 85);
  check('live join levels and alternate Defense gates agree with every shield and armour card', true);
  const wear = gid => room._handleShieldWear(who, { gid });
  assert.equal(wear(pieces.get('copper_shield').gid), 'worn');
  socket.sent.length = 0;
  assert.equal(wear(shield.gid), null);
  assert.ok(socket.sent.some(m => m.type === 'player_state' && m.payload.shield?.gearBase === 'copper' &&
    m.payload.shieldStash?.some(g => g.gid === shield.gid)), 'refused wear echoes the arm and bag');
  assert.equal(p.shield.gearBase, 'copper');
  assert.ok(p.shieldStash.includes(shield));
  assert.equal(room._prog3EquipOk(p, 'armor', chest), false);
  for (const s of ['sword', 'bow', 'staff']) p.prog3.sk[s] = { level: 100, xp: 0 };
  room._prog3Recompute(p);
  assert.equal(wear(shield.gid), 'worn');
  assert.equal(p.shield.gearBase, 'worldbreaker');
  assert.equal(room._gridsApplyArmor(who, p, 'armor', chest), true);
  assert.equal(p.armor.tierMult, 19);
  assert.equal(room._gridsApplyArmor(who, p, 'armor', null), true);
  assert.equal(p.armorStash.find(g => g.gid === chest.gid).tierMult, 19);
  check('wear checks before withdrawal and a tier 19 piece keeps its rung after unequip', true);

  const recipe = 'worldbreaker_shield', make = material => room._handleForgeArmor(who, { recipe, material });
  bag.bar_worldbreaker = 25;
  smith.level = 89;
  assert.equal(make(), null);
  smith.level = 90;
  for (const k of ['__proto__', 'bar_copper', wood, ore, 42, null]) assert.equal(make(k), null);
  bag.bar_worldbreaker = 24;
  bag[ore] = 24;
  assert.equal(make(), null);
  bag.bar_worldbreaker++;
  assert.ok(make()?.piece.gid);
  assert.ok(!bag.bar_worldbreaker);
  assert.equal(bag[ore], 24);
  bag.bar_worldbreaker = 25;
  room._liveFlags = { forgeladder: false };
  socket.sent.length = 0;
  assert.equal(make(), null);
  assert.ok(socket.sent.some(m => m.type === 'player_state' && m.payload.inventory?.bar_worldbreaker === 25),
    'the bench echoes its inventory after a rollback');
  room._liveFlags = {};
  const stash = p.shieldStash;
  p.shieldStash = new Array(gearStashCap()).fill(shield);
  assert.equal(make(), null);
  assert.equal(bag.bar_worldbreaker, 25);
  p.shieldStash = stash;
  delete bag.bar_worldbreaker;
  delete bag[ore];
  check('refusals cost nothing, no mixed or automatic payments, bar route enforced', true);

  p.lifeSkills.woodworking = { level: 100, xp: 0 };
  p.lifeSkills.blacksmithing.level = 100;
  for (const weaponType of ['greatsword', 'bow', 'staff']) {
    const isWoodwork = weaponType !== 'greatsword';
    const table = isWoodwork ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
    const slot = isWoodwork ? weaponType === 'bow' ? 'rangedWeapon' : 'staffWeapon' : 'weapon';
    for (const [tierKey, t] of Object.entries(table)) {
      if (t.forge === false) continue;
      const normal = t.bar || t.hardened || (t.wood ? 'wood_' + t.wood : 'ore_' + t.oreName + '_ore');
      const cost = t.bars || t.hardenedCost || t.woodCost || t.oreCost;
      const { resKey, order } = benchStock(true, {}, t, normal, cost);
      assert.equal(resKey, normal);
      p.coins = t.goldCost;
      bag[resKey] = cost;
      const request = { tierKey, weaponType, isWoodwork };
      room._handleForgeWeapon(who, { ...request, material: isWoodwork ? ore : wood });
      assert.equal(p.coins, t.goldCost);
      room._handleForgeWeapon(who, { ...request, ...order });
      assert.equal(p[slot]?.gearBase, (isWoodwork ? 'ww_' : '') + tierKey, weaponType + ' ' + tierKey);
      assert.ok(room._weaponSellValue(p[slot]) <= t.goldCost, 'no profitable sell-back ' + tierKey);
      if (tierKey === 'worldbreaker') {
        const gate = getEquipReqLabel(p[slot], 'weapon', p);
        assert.equal(gate.req, isWoodwork ? 95 : 90);
        assert.ok(gate.met && canEquipItem(p, p[slot], 'weapon'));
      }
      assert.ok(!bag[resKey] && !p.coins);
    }
  }
  check('the live benches can produce all 19 greatswords, 20 bows and 20 staffs at full gold and bar/hardened-wood costs', true);
}

// v2.3.7472: a full stash used to drop the piece taken off. Exercise
// the real metal forge, per-slot limits and exchanges after a cap change.
{
  const id = 'bp_forge_capacity', who = { id }, socket = fakeWs();
  await join(socket, id);
  const p = room.playerState[id];
  p.inventory.bar_copper = 1000;
  const cap = gearStashCap();
  for (const [recipe, slot, field] of [
    ['copper_shield', 'shield', 'shieldStash'],
    ['copper_torso', 'armor', 'armorStash'],
    ['copper_greaves', 'legsArmor', 'legsStash'],
  ]) {
    const make = () => room._handleForgeArmor(who, { recipe }).piece;
    const wear = piece => slot === 'shield'
      ? room._handleShieldWear(who, piece ? { gid: piece.gid } : { none: true })
      : room._handleStatsUpdate(who, { [slot + 'Ref']: piece?.gid || null });
    const worn = make();
    wear(worn);
    const spares = Array.from({ length: cap }, make);
    const ids = [worn, ...spares].map(g => g.gid).sort();
    const kept = piece => {
      assert.equal(p[slot]?.gid, piece.gid);
      assert.deepEqual([p[slot], ...p[field]].map(g => g.gid).sort(), ids);
    };
    socket.sent.length = 0;
    wear(null);
    kept(worn);
    assert.ok(socket.sent.some(m => m.type === 'player_state' && m.payload[slot]?.gid === worn.gid));
    if (slot !== 'legsArmor') {
      room._handleUnequipRequest(who, { slot });
      kept(worn);
    }
    wear(spares[0]);
    kept(spares[0]);
    room._liveFlags.disable_bigbags = true;
    room._syncBagCaps();
    try {
      assert.ok(gearStashCap() < cap);
      wear(null);
      kept(spares[0]);
      wear(spares[1]);
      kept(spares[1]);
    } finally {
      delete room._liveFlags.disable_bigbags;
      room._syncBagCaps();
    }
    check(slot + ' keeps all ids on a refused unequip or a full-bag swap, even under a lowered cap', true);
    socket.sent.length = 0;
  }
}

// ── 7. Kill switch ──
{
  room._liveFlags = { ...(room._liveFlags || {}), armorforge: false };
  setSmith(10);
  ps().inventory.bar_copper = 10;
  const r = await forge(ws, { recipe: 'copper_torso' });
  check('switched off: nothing forges', r === null && ps().inventory.bar_copper === 10);
  const ws2 = fakeWs();
  await join(ws2, 'bp_armorforge_b');
  const sync = ws2.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('...and the next join is told the forge is shut', !!sync && sync.caps.armorforge === false && !sync.caps.armorforgefull);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nall armor forge checks passed');
process.exit(failures ? 1 : 0);
