/* v2.3.6227. One body for the hit, break and landing. The same AI can
   inhabit a beetle, a newt or a ram, so key these by the drawing on screen.
   fx is hitMaterialFx's recipe, sound is a HIT_VOICES key. */
function matter(kind, fx, sound, tint, light, weight) {
  return { kind, fx, sound, tint, light, weight };
}

export const MONSTER_MATTER = {
  M000: matter('slime', 'bone', 'goo', 0x1799ca, 0x8affff, .68),
  M001: matter('husk', 'wood', 'wood', 0xa76232, 0xeabc61, 1.13),
  M002: matter('wing', 'leaf', 'leaf', 0xffb642, 0xffef8b, .62),
  M003: matter('bloom', 'leaf', 'leaf', 0xee6283, 0xffacd3, .84),
  M004: matter('timber', 'wood', 'wood', 0x845238, 0xc2eb68, 1.47),
  M005: matter('kiln', 'stone', 'stone', 0x536790, 0x28ceff, 1.26),
  M006: matter('cinder', 'ember', 'ember', 0xff7528, 0xffcb41, .77),
  M007: matter('basalt', 'stone', 'stone', 0xaa4431, 0xff6819, 1.53),
  M009: matter('plume', 'snow', 'snow', 0x8fcef0, 0xcefbff, .72),
  M011: matter('glacier', 'snow', 'snow', 0x56cadd, 0xaafffa, 1.44),
  M012: matter('mirror', 'ice', 'snow', 0xa2b1e9, 0xddcdff, .79),
  M013: matter('gust', 'ash', 'wind', 0xe7996d, 0xffdeb8, .7),
  M014: matter('coil', 'ash', 'wind', 0x98d8ec, 0xa2faff, .78),
  M015: matter('vortex', 'ash', 'wind', 0xc7aa80, 0xffdfaf, .65),
  M016: matter('plume', 'ash', 'wind', 0x85abcb, 0xaae3ff, .94),
  M017: matter('drill', 'stone', 'stone', 0xb97949, 0xffbf72, 1.22),
  M018: matter('granite', 'stone', 'stone', 0x817063, 0xdab284, 1.67),
  M019: matter('geode', 'crystal', 'stone', 0xb963dd, 0xf292ff, .73),
  M021: matter('arc', 'ash', 'storm', 0xffc431, 0xffe373, .7),
  M023: matter('current', 'goo', 'storm', 0x218dce, 0x5bf2ff, .87),
  M024: matter('thunder', 'ash', 'storm', 0x968de7, 0xb7acff, 1.03),
  M025: matter('skiff', 'wood', 'wet', 0x499d92, 0x89fff7, 1.2),
  M026: matter('puffer', 'bone', 'wet', 0x42b8d8, 0xc6ffff, .77),
  M027: matter('claw', 'stone', 'wet', 0xc66e50, 0x8df5ff, 1.23),
  M028: matter('ink', 'bone', 'wet', 0x5851aa, 0x78edff, .88),
  M029: matter('blister', 'goo', 'goo', 0x92be36, 0xd6ff53, .91),
  M030: matter('moth', 'leaf', 'leaf', 0x9171c9, 0xe6baff, .61),
  M031: matter('glass', 'crystal', 'mud', 0xc44bbd, 0xff9afd, 1.09),
  M032: matter('maw', 'leaf', 'leaf', 0xb6c638, 0xe6ff54, 1.04),
};
