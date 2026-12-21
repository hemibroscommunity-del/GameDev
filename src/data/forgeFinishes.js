// v2.3.7470. Upper-tier metals share one swatch across the portrait,
// world, shield atlas and inventory icon generator. The default tint
// normalizes to white, so preserve the intended brightness of dark metals.
function finish(id, name, swatch) {
  const n = parseInt(swatch.slice(1), 16);
  const rgb = [n >> 16, (n >> 8) & 255, n & 255];
  return { id, name, swatch, rgb, level: Math.max(...rgb) / 255 };
}

export const FORGE_FINISHES = [
  finish('titanium', 'Titanium', '#9dd6d6'),
  finish('obsidian', 'Obsidian', '#4c54a4'),
  finish('mythril', 'Mythril', '#61bcff'),
  finish('diamond', 'Diamond', '#cefcff'),
  finish('abyssal', 'Abyssal', '#713aac'),
  finish('dragonbone', 'Dragonbone', '#f6d599'),
  finish('shadowsteel', 'Shadowsteel', '#7885af'),
  finish('bloodstone', 'Bloodstone', '#ed465c'),
  finish('runestone', 'Runestone', '#61d996'),
  finish('sunstone', 'Sunstone', '#ffba2c'),
  finish('demonite', 'Demonite', '#ac3415'),
  finish('spiritforge', 'Spiritforge', '#40ffdc'),
  finish('starforged', 'Starforged', '#9881ff'),
  finish('celestial', 'Celestial', '#fff6b2'),
  finish('antimatter', 'Antimatter', '#ff63bb'),
  finish('worldbreaker', 'Worldbreaker', '#cb42ff'),
];
