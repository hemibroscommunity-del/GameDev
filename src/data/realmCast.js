/* v2.3.7460. Layout coordinates are in the painted head's axes. Each
   cut has a different amount of transparent space. Fit the actual brim
   between the temples, never a flat percentage of a PNG's outer box.
   [folder, name, left, top, width, height, optional colour treatment] */
const pieces = {
  kerchief: ['headwear', 'painted-bandana', -82, -70, 172, 183],
  ice: ['headwear', 'painted-wizard-hat', -120, -98, 248, 258],
  red: ['headwear', 'painted-bandana-2', -87, -58, 182, 174],
  blue: ['headwear', 'painted-bandana-blue', -87, -60, 182, 170],
  curls: ['hair', 'painted-afro', -106, -80, 228, 211],
  wave: ['hair', 'painted-wavy', -107, -73, 227, 207],
  split: ['hair', 'painted-split-hair', -98, -78, 207, 214],
  long: ['hair', 'painted-long', -94, -84, 208, 225],
  gold: ['hair', 'painted-blonde-hair', -102, -68, 220, 205],
  tousled: ['hair', 'painted-dirty-blonde', -106, -69, 220, 206],
  swept: ['hair', 'painted-slick-back-hair', -98, -75, 204, 213],
  frost: ['hair', 'painted-flat-top', -118, -102, 241, 255],
  irons: ['headwear', 'painted-barbarian-helmet', -93, -80, 192, 186],
  night: ['headwear', 'painted-evil-crown', -96, -103, 201, 201],
  coronet: ['headwear', 'painted-crown', -111, -84, 230, 219],
  horns: ['headwear', 'painted-devil-horns', -89, -85, 185, 195],
  nimbus: ['headwear', 'painted-halo', -100, -148, 205, 205],
  patch: ['eyewear', 'painted-eye-patch', -80, -2, 158, 139],
  shades: ['eyewear', 'painted-golden-glasses', -95, -55, 213, 247],
};

/* Twelve five-second appearances. The last four belong to the two
   strongest realms. Only this display changes, never a player's look. */
export const cast = [
  ['kerchief'], ['ice'], ['tousled', 'blue'], ['curls', 'shades'],
  ['long'], ['irons'], ['split', 'patch'], ['frost', 'red'],
  ['swept', 'night'], ['gold', 'nimbus'], ['wave', 'horns'], ['swept', 'coronet'],
].map(look => look.map(id => pieces[id]));
