/* v2.3.7384: Display metadata table for combat-level useful monster loot drops
 * (server/src/levelLoot.js). Lives in src/data/ so player-facing item names
 * remain in a data table rather than inline page strings. */

export const SUPPLY_META = Object.freeze({
  cooked_fish_minnow:    { name: 'Cooked Minnow',    icon: '/icons/items/cooked-minnow.webp',    chance: 0.4 },
  cooked_fish_clownfish: { name: 'Cooked Clownfish', icon: '/icons/items/cooked-clownfish.webp', chance: 0.4 },
  cooked_fish_trout:     { name: 'Cooked Trout',     icon: '/icons/items/cooked-trout.webp',     chance: 0.4 },
  cooked_fish_salmon:    { name: 'Cooked Salmon',    icon: '/icons/items/cooked-salmon.webp',    chance: 0.12 },
  cooked_fish_pike:      { name: 'Cooked Pike',      icon: '/icons/items/cooked-pike.webp',      chance: 0.12 },
  ore_copper_ore:        { name: 'Copper Ore',       icon: '/icons/items/ore-copper.webp',       chance: 0.4 },
  ore_iron_ore:          { name: 'Iron Ore',         icon: '/icons/items/ore-iron.webp',         chance: 0.4 },
  ore_black_steel_ore:   { name: 'Black Steel Ore',  icon: '/icons/items/ore-black-steel.webp',  chance: 0.15 },
  ore_titanium_ore:      { name: 'Titanium Ore',     icon: '/icons/items/ore-titanium.webp',     chance: 0.15 },
  ore_obsidian_ore:      { name: 'Obsidian Ore',     icon: '/icons/items/ore-obsidian.webp',     chance: 0.12 },
  ore_mithril_ore:       { name: 'Mithril Ore',      icon: '/icons/items/ore-titanium.webp',     chance: 0.10 },
  ore_diamond_ore:       { name: 'Diamond Ore',      icon: '/icons/items/ore-obsidian.webp',     chance: 0.08 },
  bar_copper:            { name: 'Copper Bar',       icon: '/icons/items/bar-copper.webp',       chance: 0.12 },
  bar_iron:              { name: 'Iron Bar',         icon: '/icons/items/bar-iron.webp',         chance: 0.12 },
  bar_black_steel:       { name: 'Black Steel Bar',  icon: '/icons/items/bar-blacksteel.webp',   chance: 0.10 },
  wood_pine_log:         { name: 'Pine Log',         icon: '/icons/items/wood-log.webp',         chance: 0.4 },
  wood_softwood:         { name: 'Softwood',         icon: '/icons/items/wood-softwood.webp',    chance: 0.4 },
  wood_hardwood:         { name: 'Hardwood',         icon: '/icons/items/wood-hardwood.webp',    chance: 0.15 },
  wood_cedar_wood:       { name: 'Cedar Wood',       icon: '/icons/items/wood-cedar.webp',       chance: 0.15 },
  wood_maple_wood:       { name: 'Maple Wood',       icon: '/icons/items/wood-maple.webp',       chance: 0.12 },
  wood_ironbark:         { name: 'Ironbark',         icon: '/icons/items/wood-hardwood.webp',    chance: 0.10 },
  meal_herb_bread:       { name: 'Herb Bread',       icon: '/icons/items/herb-bread.webp',       chance: 0.3 },
  meal_root_stew:        { name: 'Root Stew',        icon: '/icons/items/root-stew.webp',        chance: 0.15 },
  meal_garden_stew:      { name: 'Garden Stew',      icon: '/icons/items/garden-stew.webp',      chance: 0.12 },
  meal_pumpkin_pie:      { name: 'Pumpkin Pie',      icon: '/icons/items/pumpkin-pie.webp',      chance: 0.10 },
  staminaSalts:          { name: 'Stamina Tonic',    icon: '/icons/items/potion-stamina.webp',   chance: 0.15 },
  zoomJuice:             { name: 'Zoom Juice',       icon: '/icons/items/potion-zoom.webp',      chance: 0.12 },
  whetstone:             { name: 'Fury Tonic',       icon: '/icons/items/potion-fury.webp',      chance: 0.10 },
  manaShard:             { name: 'Mana Draught',     icon: '/icons/items/potion-mana.webp',      chance: 0.10 },
  swiftDraught:          { name: 'Swift Draught',    icon: '/icons/items/potion-zoom.webp',      chance: 0.10 },
});

export function supplyLineInfo(key) {
  if (typeof key !== 'string' || !key) return null;
  if (Object.prototype.hasOwnProperty.call(SUPPLY_META, key)) return SUPPLY_META[key];
  const label = key
    .replace(/^cooked_fish_/, 'Cooked ')
    .replace(/^(ore|wood|bar|meal)_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return { name: label, icon: null, chance: 0.3 };
}
