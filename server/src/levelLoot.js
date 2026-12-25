/* v2.3.7384: Useful combat-level-tiered monster loot drops.
 *
 * Scales drop quality and utility with the slain monster's combat level using
 * real existing inventory keys (ores, smelted bars, timber, cooked healing
 * food, combat meals, and tonics). Runs server-authoritatively in
 * _spawnLootForKill and credits through bagGive in _handleLootPickup.
 *
 * Deliberately additive alongside the rare 1-in-N killroll table so existing
 * rare drop probabilities (iron greatsword, iron armor, rare gem, shard,
 * gold nugget) remain untouched. */

export const LEVEL_LOOT_BANDS = Object.freeze([
  Object.freeze({
    id: 'starter',
    minLvl: 1,
    maxLvl: 5,
    chance: 0.55,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_minnow', min: 1, max: 1, weight: 26 }),
      Object.freeze({ key: 'ore_copper_ore',     min: 1, max: 2, weight: 24 }),
      Object.freeze({ key: 'wood_pine_log',      min: 1, max: 2, weight: 22 }),
      Object.freeze({ key: 'meal_herb_bread',    min: 1, max: 1, weight: 16 }),
      Object.freeze({ key: 'staminaSalts',       min: 1, max: 1, weight: 12 }),
    ]),
  }),
  Object.freeze({
    id: 'early',
    minLvl: 6,
    maxLvl: 12,
    chance: 0.60,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_clownfish', min: 1, max: 1, weight: 24 }),
      Object.freeze({ key: 'ore_iron_ore',          min: 1, max: 2, weight: 24 }),
      Object.freeze({ key: 'wood_softwood',         min: 1, max: 2, weight: 18 }),
      Object.freeze({ key: 'bar_copper',            min: 1, max: 1, weight: 14 }),
      Object.freeze({ key: 'meal_root_stew',        min: 1, max: 1, weight: 12 }),
      Object.freeze({ key: 'zoomJuice',             min: 1, max: 1, weight: 8 }),
    ]),
  }),
  Object.freeze({
    id: 'mid_early',
    minLvl: 13,
    maxLvl: 22,
    chance: 0.64,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_trout',   min: 1, max: 1, weight: 22 }),
      Object.freeze({ key: 'ore_black_steel_ore', min: 1, max: 2, weight: 22 }),
      Object.freeze({ key: 'wood_hardwood',       min: 1, max: 2, weight: 18 }),
      Object.freeze({ key: 'bar_iron',            min: 1, max: 1, weight: 16 }),
      Object.freeze({ key: 'meal_garden_stew',    min: 1, max: 1, weight: 12 }),
      Object.freeze({ key: 'staminaSalts',        min: 1, max: 2, weight: 10 }),
    ]),
  }),
  Object.freeze({
    id: 'mid',
    minLvl: 23,
    maxLvl: 34,
    chance: 0.68,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_salmon', min: 1, max: 2, weight: 22 }),
      Object.freeze({ key: 'ore_titanium_ore',   min: 1, max: 2, weight: 22 }),
      Object.freeze({ key: 'wood_cedar_wood',    min: 1, max: 2, weight: 16 }),
      Object.freeze({ key: 'bar_black_steel',    min: 1, max: 1, weight: 16 }),
      Object.freeze({ key: 'whetstone',          min: 1, max: 1, weight: 12 }),
      Object.freeze({ key: 'manaShard',          min: 1, max: 1, weight: 12 }),
    ]),
  }),
  Object.freeze({
    id: 'high',
    minLvl: 35,
    maxLvl: 49,
    chance: 0.72,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_pike', min: 1, max: 2, weight: 22 }),
      Object.freeze({ key: 'ore_obsidian_ore', min: 1, max: 2, weight: 20 }),
      Object.freeze({ key: 'wood_maple_wood',  min: 1, max: 2, weight: 16 }),
      Object.freeze({ key: 'bar_black_steel',  min: 1, max: 2, weight: 14 }),
      Object.freeze({ key: 'meal_pumpkin_pie', min: 1, max: 1, weight: 12 }),
      Object.freeze({ key: 'swiftDraught',     min: 1, max: 1, weight: 8 }),
      Object.freeze({ key: 'whetstone',        min: 1, max: 1, weight: 8 }),
    ]),
  }),
  Object.freeze({
    id: 'endgame',
    minLvl: 50,
    maxLvl: Infinity,
    chance: 0.76,
    pool: Object.freeze([
      Object.freeze({ key: 'cooked_fish_pike', min: 2, max: 2, weight: 20 }),
      Object.freeze({ key: 'ore_mithril_ore',  min: 2, max: 3, weight: 18 }),
      Object.freeze({ key: 'ore_diamond_ore',  min: 1, max: 2, weight: 14 }),
      Object.freeze({ key: 'bar_black_steel',  min: 2, max: 2, weight: 14 }),
      Object.freeze({ key: 'wood_ironbark',    min: 2, max: 3, weight: 12 }),
      Object.freeze({ key: 'meal_pumpkin_pie', min: 1, max: 2, weight: 10 }),
      Object.freeze({ key: 'whetstone',        min: 1, max: 2, weight: 6 }),
      Object.freeze({ key: 'manaShard',        min: 1, max: 2, weight: 6 }),
    ]),
  }),
]);

export function levelLootBandFor(level) {
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  for (const b of LEVEL_LOOT_BANDS) {
    if (lvl >= b.minLvl && lvl <= b.maxLvl) return b;
  }
  return LEVEL_LOOT_BANDS[LEVEL_LOOT_BANDS.length - 1];
}

function pickWeighted(pool, rng) {
  let total = 0;
  for (const e of pool) total += e.weight;
  let roll = rng() * total;
  for (const e of pool) {
    roll -= e.weight;
    if (roll < 0) return e;
  }
  return pool[pool.length - 1];
}

function rollQty(entry, rng) {
  const lo = Math.max(1, entry.min || 1);
  const hi = Math.max(lo, entry.max || lo);
  if (hi <= lo) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** Roll combat-level-appropriate useful supplies for a monster kill.
 *  Returns [{ key, qty }, ...] or null when the roll misses. */
export function rollLevelSuppliesForKill(monster, scale = 1, rng = Math.random) {
  if (!monster) return null;
  const s = typeof scale === 'number' && Number.isFinite(scale) ? Math.max(0, Math.min(1, scale)) : 1;
  if (s <= 0) return null;
  const band = levelLootBandFor(monster.level);
  const isBoss = monster.arch === 'boss' || !!monster.isBoss;
  const isElite = !isBoss && (monster.arch === 'brute' || monster.arch === 'champion' || !!monster.isElite);
  const chance = Math.min(0.95, band.chance * (isBoss ? 1.5 : isElite ? 1.2 : 1) * s);
  if (rng() >= chance) return null;

  const first = pickWeighted(band.pool, rng);
  const out = [{ key: first.key, qty: rollQty(first, rng) }];

  /* Bosses (and 25% of elite kills) drop a second distinct useful supply stack. */
  if (isBoss || (isElite && rng() < 0.25)) {
    const others = band.pool.filter((e) => e.key !== first.key);
    if (others.length) {
      const second = pickWeighted(others, rng);
      out.push({ key: second.key, qty: rollQty(second, rng) });
    }
  }
  return out;
}
