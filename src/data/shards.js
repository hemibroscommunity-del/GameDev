/* ═══ ELEMENTAL SHARDS — one per zone ═══
 *
 * Each spawning zone owns a unique shard.  Shards drop from monster
 * kills at 10 % per kill and from successful harvest gathers (ore /
 * fish / wood) at 33 %.  When present, the shard icon renders on top
 * of the ground-loot pile and the player's inventory receives the
 * `shard_<zone>` key on walkover.
 *
 * Adding a new zone: append an entry below, run
 * tools/shards/build_shards.py to (re)generate the PNG, and the
 * InventoryPanel thumbnail will pick it up via the shard_* fallback
 * in thumbFor().  Colors should track the zone palette so the player
 * can read which shard belongs to which zone at a glance. */
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

/* Colors match the artwork in /icons/shards/<key>.webp so the floating
   "+ <Shard>" pickup popup reads the same hue as the gem the player
   just saw on the loot pile.  Thunder reads gold (not the violet
   storm-zone palette) and sky reads seafoam (not the pale-blue wind
   palette) because the source PNGs were rendered that way. */
/* v2.3.4222: the owner: shards are ELEMENT shards, named by element (Ice, Floral, Lightning, Water, Poison, Rock, Lava, Wind), not by land.
   Only the words players read changed; the stored keys shard_<zone> are as they were.  Meadow AND verdant both read Floral and wear the
   one green leaf; popup colours follow the new art. */
export const ZONE_SHARDS = {
  meadow:  { key: 'shard_meadow',  color: '#7ddc55', label: 'Floral Shard'  },
  ember:   { key: 'shard_ember',   color: '#ff7733', label: 'Lava Shard'    },
  mist:    { key: 'shard_mist',    color: '#b46ad8', label: 'Poison Shard'     },
  frost:   { key: 'shard_frost',   color: '#7ec8ff', label: 'Ice Shard'    },
  thunder: { key: 'shard_thunder', color: '#f5c542', label: 'Lightning Shard'  },
  hollows: { key: 'shard_hollows', color: '#b8946a', label: 'Rock Shard'    },
  sky:     { key: 'shard_sky',     color: '#6fd6ea', label: 'Wind Shard'     },
  tidal:   { key: 'shard_tidal',   color: '#3a8acc', label: 'Water Shard'    },
  /* v2.3.1571 (owner: "add it to the slime drop"): Verdant Wilds had NO
     entry here, but the server has always rolled 'shard_' + zoneId on a
     kill — so verdant slimes were already dropping a shard the client
     could not name, colour or draw.  This closes that as much as it adds
     Flora's shard.  NOTE the meadow shard is confusingly already labelled
     "Verdant Shard"; renaming it would change an item players already
     hold, so Flora's takes the Flora name and meadow's is left alone. */
  verdant: { key: 'shard_verdant', color: '#7ddc55', label: 'Floral Shard'   },
};

const KEY_TO_DESC = Object.fromEntries(
  Object.values(ZONE_SHARDS).map((s) => [s.key, s])
);

export function shardForZone(zoneId) {
  return ZONE_SHARDS[zoneId] || null;
}

export function shardByKey(shardKey) {
  return (shardKey && KEY_TO_DESC[shardKey]) || null;
}

/* 10 % roll for a monster-kill shard.  Returns the shard key or null
   so call sites can spread the field conditionally:
     var _shard = rollMonsterShard(S.currentZone);
     groundLoot.push({ ..., ...( _shard ? { shard: _shard } : {} ) });
   Zones without a registered shard (town, dungeons) return
   null and the kill drops nothing extra. */
export function rollMonsterShard(zoneId) {
  if (Math.random() >= 0.10) return null;
  const s = ZONE_SHARDS[zoneId];
  return s ? s.key : null;
}

/* 33 % roll for a harvest-node shard (ore / fish / wood).  Mirrors
   rollMonsterShard.  The shard is added straight to inventory
   alongside the resource since harvest rewards are direct, not
   ground-loot-mediated. */
export function rollHarvestShard(zoneId) {
  if (Math.random() >= 0.33) return null;
  const s = ZONE_SHARDS[zoneId];
  return s ? s.key : null;
}

/* Public asset path for a shard key.  Matches the layout produced by
   tools/shards/build_shards.py. */
export function shardIconPath(shardKey) {
  return shardKey ? assetUrl(`/icons/shards/${shardKey}.webp`)  /* v2.3.4222: new shard art; v2.3.6743: its file's version, not the hand key */ : null;
}

/* ═══ v2.3.3516: A SHARD MAY HOLD ITS LAND'S RAW GEM (the worker's
   server/src/shardcrack.js) ═══
   The owner, 2026-10-19: "a fun method would be for the shards to have a
   certain percent chance of containing that elements raw gem.  Like maybe a
   10% chance.  Then after collecting a certain number of raw gems they can be
   combined into an elemental gem."  And on docs/GEM-PLAN.md: "All of that
   sounds good".  The Gem Works' "Shards to gems" tab cracks a land's shards
   (the worker rolls each one) and combines three raw gems into a gem.  These
   are the worker's own rules, which the tab shows before it asks -- held equal
   to shardcrack.js SHARD_CRACK by server/test/mirror-audit.test.mjs. */

/* each land's shard and the element of the raw gem it may hold -- the land's
   own element.  The meadow's "Verdant Shard" has no element: it holds none.
   (SHARD_CRACK.LANDS) */
export const SHARD_GEM_ELEMENT = Object.freeze({
  frost: 'frost', ember: 'flame', sky: 'wind', hollows: 'stone',
  thunder: 'storm', tidal: 'water', mist: 'venom', verdant: 'flora',
});

/* v2.3.7431: both green leaf drops bind Flora. Only Verdant cracks for
   gems, so keep that route and its chance table independent. */
export function shardWeaponElement(land) {
  if (land === 'meadow') return 'flora';
  return typeof land === 'string' && Object.prototype.hasOwnProperty.call(SHARD_GEM_ELEMENT, land)
    ? SHARD_GEM_ELEMENT[land] : null;
}

/* the chance a shard holds its raw gem, in percent, by Gem Cutting level
   (SHARD_CRACK.CHANCE: the cut's own four steps, GEM_CUT_TIERS) */
export const SHARD_CRACK_CHANCE = Object.freeze([
  Object.freeze({ minLvl: 1, pct: 10 }),
  Object.freeze({ minLvl: 15, pct: 12 }),
  Object.freeze({ minLvl: 35, pct: 15 }),
  Object.freeze({ minLvl: 60, pct: 20 }),
]);
export const SHARD_CRACK_SIDES = 100;   /* each crack rolls 1-100; at or under the chance holds a gem */
export const SHARD_CRACK_MAX = 50;      /* the most one Crack all sends */
export const RAW_PER_GEM = 3;           /* raw gems for one elemental gem; a combine never fails */
export const SHARD_CRACK_XP = 40;       /* Gem Cutting XP a crack, found or not */
export const GEM_COMBINE_XP = 200;      /* Gem Cutting XP a combine */

/** The chance (percent) a shard holds a gem at Gem Cutting `level`. */
export function shardCrackChance(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  let pct = SHARD_CRACK_CHANCE[0].pct;
  for (const step of SHARD_CRACK_CHANCE) if (lv >= step.minLvl) pct = step.pct;
  return pct;
}

/** The next step up from `level`: {minLvl, pct}, or null at the top. */
export function shardCrackNextStep(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  for (const step of SHARD_CRACK_CHANCE) if (step.minLvl > lv) return step;
  return null;
}
