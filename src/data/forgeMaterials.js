/* v2.3.7468. Pure, shared by the worker and the menus. Each builds from
 * its own tier table. Only the worker takes materials and creates gear. */
export function forgeAlternate(tier) {
  if (!(tier?.minLvl > 20) || tier.bar || tier.hardened) return null;
  if (tier.wood || tier.log) return 'wood_maple_wood';
  return tier.ore || tier.oreName ? 'ore_obsidian_ore' : null;
}

// Gathering currently ends at Obsidian and Maple. An explicit choice may use
// that raw resource at the recipe's full cost. Never pick another stack based
// on a player's balance or accept a client-set price.
export function forgeResource(tier, selected, full) {
  const normal = tier.bar || tier.hardened || tier.ore || tier.log ||
    (tier.wood ? 'wood_' + tier.wood : 'ore_' + tier.oreName + '_ore');
  if (selected === undefined || selected === normal) return normal;
  return full && typeof selected === 'string' && selected === forgeAlternate(tier) ? selected : null;
}

export function makeArmorForge(tiers, labels) {
  const recipes = Object.create(null);
  const metals = Object.keys(tiers).filter(key => key !== 'wood');
  for (const [i, key] of metals.entries()) {
    const t = tiers[key];
    const mat = key === 'steel' ? 'blacksteel' : key;
    const label = labels ? labels[key] : t.label;
    const cost = t.bar ? { bar: t.bar, bars: t.bars }
      : { ore: 'ore_' + t.oreName + '_ore', oreCost: t.oreCost };
    const base = { ...cost, mat, minLvl: t.minLvl, xp: t.xp };
    // Body armour uses whole steps. A shield pays block stamina by its
    // actual blacksmith key and uses the weapon multiplier for gem stats.
    recipes[mat + '_torso'] = Object.freeze({ ...base, slot: 'armor', tierMult: i + 1, name: label + ' Torso' });
    recipes[mat + '_greaves'] = Object.freeze({ ...base, slot: 'legsArmor', tierMult: i + 1, name: label + ' Greaves' });
    recipes[mat + '_shield'] = Object.freeze({ ...base, slot: 'shield', gearBase: key, tierMult: t.tierMult, name: label + ' Shield' });
  }
  // Only a matching new material and whole step can exceed the legacy
  // eight-step clamp. A described "iron, tier 999" still caps at eight.
  function extended(item) {
    const n = item?.tierMult;
    return n > 3 && n <= metals.length && Number.isInteger(n) && metals[n - 1] === item.mat &&
      (item.slot === 'armor' || item.slot === 'legsArmor') && !item.gearBase && !item.type;
  }
  function rung(item) {
    if (extended(item)) return item.tierMult;
    const n = Number(item?.tierMult);
    return Math.round(Math.max(1, Math.min(8, Number.isFinite(n) ? n : 1)));
  }
  function rating(item, quality) {
    if (!extended(item)) return (Number(item.tierMult) || 1) * quality;
    // Whole steps would reach the full-set reduction caps by Obsidian.
    // Interpolate from Black Steel to the first rating reaching each
    // existing set cap (75%, 80%, 85%). Godly already caps at Black Steel.
    const start = 3 * quality;
    const end = quality === 1 ? 4.85 : quality === 1.3 ? 5.64 : quality === 1.75 ? 6.52 : start;
    return start + (end - start) * (item.tierMult - 3) / (metals.length - 3);
  }
  return Object.freeze({ RECIPES: Object.freeze(recipes), rung, rating, extended });
}
