/* Both the Wheel renderer and the worker use the spawn slot. A monster's
   AI archetype can change during a fight (notably mummy to skeleton).
   Neither that nor the order skins happen to load may change its species. */
const FIRST = Object.freeze({ verdant: 0, ember: 5, frost: 9, sky: 13,
  hollows: 17, thunder: 21, tidal: 25, mist: 29 });
const JOB = Object.freeze({ frost: 'tut_2', sky: 'tut_3', ember: 'tut_4' });

// Only cache the seed-based draw. The desktop and phone ask every frame,
// and changing Mayor jobs must still change a living creature immediately.
const draws = new WeakMap();

// A negative result retains the native actor and its normal attack.
export function fieldIndex(m, quests, land = m.home) {
  const id = m.id;
  if (!Object.hasOwn(FIRST, land) || typeof id !== 'string') return -1;
  const job = JOB[land];
  if (job && (quests?.[job] === 'active' || quests?.[job] === 'complete')) return -1;
  if (land === 'verdant' && (quests?.tut_1 !== 'turnedIn' || !/-t[0-9]+-/.test(id))) return 0;
  const prior = draws.get(m);
  if (prior && prior.land === land && prior.id === id) return prior.index;
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) >>> 0;
  const index = FIRST[land] + (seed % (land === 'verdant' ? 5 : 4));
  draws.set(m, { id, land, index });
  return index;
}

// A named job shows the original species to that player at every tier.
// Mummies / skeletons have a family page and quest item but no field ID.
export function fieldSpecies(m, player) {
  if (!m || m.boss || typeof m.id !== 'string' || !Object.hasOwn(FIRST, m.home)) return null;
  const prefix = 'wm-' + m.home + '-';
  if (!m.id.startsWith(prefix) || !/^(?:t\d+-)?\d+$/.test(m.id.slice(prefix.length))) return null;
  const n = fieldIndex(m, player?._quests);
  if (n >= 0) return 'M' + String(n).padStart(3, '0');
  return m.home === 'frost' ? 'M010' : m.home === 'ember' ? 'M008' : null;
}
