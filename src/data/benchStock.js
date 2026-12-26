/* v2.3.7468. Choose one complete stack. The menu quotes and submits
   the same material even if a batch changes the contents of the bag.
   Older workers only accept the original ingredient and six recipes. */
import { forgeAlternate } from './forgeMaterials.js';

export function benchStock(full, inventory, tier, primary, need) {
  const alt = full && (inventory[primary] || 0) < need && forgeAlternate(tier);
  return alt && alt !== primary
    ? { resKey: alt, order: { material: alt } }
    : { resKey: primary, order: {} };
}

// Keep the original view on older worlds. On new ones show the full
// ladder, with the best available tier first and related pieces together.
export function benchTiers(full, keys, level, gate) {
  const ready = keys.filter(k => gate(k) <= level);
  const future = keys.filter(k => gate(k) > level);
  if (!full) return ready.concat(future.filter(k => gate(k) === gate(future[0])));
  return ready.sort((a, b) => gate(b) - gate(a)).concat(future);
}

export function armorTiers(full, recipes, level) {
  const keys = Object.keys(recipes).filter(k => full || (recipes[k].bar && recipes[k].minLvl <= 10 && recipes[k].slot !== 'shield'));
  return benchTiers(full, keys, level, k => recipes[k].minLvl);
}
