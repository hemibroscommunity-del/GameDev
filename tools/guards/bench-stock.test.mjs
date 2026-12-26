/* v2.3.7468. Both client menus use these quotes for display, batches
   and sending. Test against the worker's independent tier data. */
import assert from 'node:assert/strict';
import { armorTiers, benchStock, benchTiers } from '../../src/data/benchStock.js';
import { ARMOR_FORGE_RECIPES as armor, BLACKSMITH_TIERS as smith, WOODWORKING_TIERS as wood } from '../../src/data/index.js';
import { SMELT_RECIPES } from '../../src/data/items.js';
import { HARDENED_WOOD_RECIPES } from '../../src/data/hardenedWood.js';
import { BLACKSMITH_TIERS as metal, WOODWORKING_TIERS as timber } from '../../server/src/data.js';
import { SMELT } from '../../server/src/smelting.js';
import { HARDENED_WOOD } from '../../server/src/hardenedwood.js';
import { forgeResource } from '../../server/src/forgeladder.js';
import { shieldSavingPct } from '../../src/data/blockByHit.js';

const first = armorTiers(false, armor, 1);
assert.deepEqual(first, ['copper_torso', 'copper_greaves', 'iron_torso', 'iron_greaves']);
assert.equal(armorTiers(false, armor, 100).length, 6);
for (const lvl of [1, 5, 10, 15, 20, 25, 50, 90, 100]) {
  const all = armorTiers(true, armor, lvl);
  assert.equal(new Set(all).size, 57);
  assert.equal(armor[all[0]].minLvl, Math.max(...Object.values(armor).map(t => t.minLvl).filter(n => n <= lvl)));
  assert.equal(armor[all[2]].slot, 'shield');
  assert.ok(shieldSavingPct(armor[all[2]]) > 0);
}
assert.equal(armorTiers(true, armor, 90)[2], 'worldbreaker_shield');
assert.equal(benchTiers(true, Object.keys(wood), 96, key => wood[key].minLvl)[0], 'worldbreaker');

for (const [table, worker] of [[smith, metal], [wood, timber], [armor, armor]]) {
  for (const [key, tier] of Object.entries(table)) {
    if (tier.forge === false) continue;
    const primary = forgeResource(worker[key], undefined, true);
    const cost = tier.bars || tier.oreCost || tier.hardenedCost || tier.woodCost;
    assert.ok(cost > 0, key);
    for (const full of [false, true]) {
      const quote = benchStock(full, { [primary]: cost - 1 }, tier, primary, cost);
      assert.equal(quote.resKey, primary, key);
      assert.deepEqual(quote.order, {}, key);
      const stocked = benchStock(full, { [primary]: cost }, tier, primary, cost);
      assert.deepEqual(stocked, { resKey: primary, order: {} });
    }
  }
}
for (const [table, worker, fallback, field, costField] of [
  [SMELT_RECIPES, SMELT.RECIPES, 'ore_obsidian_ore', 'ore', 'oreCost'],
  [HARDENED_WOOD_RECIPES, HARDENED_WOOD.RECIPES, 'wood_maple_wood', 'log', 'logCost'],
]) {
  for (const [key, r] of Object.entries(table)) {
    const primary = r[field];
    const cost = r[costField];
    const bag = { [fallback]: 99, [primary]: cost - 1 };
    for (const full of [false, true]) {
      const quote = benchStock(full, bag, r, primary, cost);
      assert.equal(quote.resKey, full && r.minLvl > 20 ? fallback : primary, key);
      assert.equal(forgeResource(worker[key], quote.order.material, full), quote.resKey, key);
      if (!full) assert.deepEqual(quote.order, {});
      const stocked = benchStock(full, { ...bag, [primary]: cost }, r, primary, cost);
      assert.deepEqual(stocked, { resKey: primary, order: {} });
    }
  }
}
console.log('All bench tiers agree on materials, best available tier and older worlds.');
