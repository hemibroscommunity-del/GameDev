/* ═══ v2.3.6955: A TOWNSPERSON WORKS ONLY AT THE THING HIS WORK NEEDS (card OG) ═══
 *
 * The owner, 2026-12-02: "the tasks NPCs currently do don't match. Fishing
 * in the ground. Hammering an anvil in thin air. Stuff like that."
 *
 * A work pose (townsfolkWalk.js FOLK_DAYS `work`) is the player's own figure,
 * drawn FACING SOUTH (folkPose.js), and it draws only the man and his tool:
 * the rod's line, the pickaxe's blow, the pan, the axe fall on whatever the
 * world has beside him -- or on nothing.  So each pose names here what must
 * be DRAWN beside him, where his tool lands, as an offset from his feet
 * (game px, +x east, +y south); a stop that has it not plays no such pose.
 * The rule is the thing beside him, never a coordinate: another town (a
 * smaller one of stalls, say) is held to it by the same check.
 *
 * `water`: points (from his feet) that must all be open water.
 * `objects`: world object ids (public/world/objects/manifest.json), one of
 *            which must stand within `r` of `at`.
 * `ground`:  ground ids (public/tools/world/core/ground.js materials) his
 *            feet must stand on.
 * A pose with no row needs nothing beside him (the pickup: a crouch and a
 * lift, empty hands).
 *
 * Held by tools/world/test-world-core.mjs (every work stop of every day,
 * against the LIVE Wheel's baked water, objects and ground) and
 * server/test/townsfolk-walk.test.mjs §2l (every pose has a row or is
 * known to need nothing).  No imports: node reads it.
 */

/* the rod's line (fish-south.png: the line hangs at the frame's west edge,
   down to the boots' level, ~52 px west of them: the player is SEATED 52 px
   east of a pond for the same reason, data/constants.js FISH_SEAT_DX) */
const LINE = Object.freeze([[-52, 0], [-52, 20], [-64, 10], [-40, 10]]);

/* (each row's `needs` is a one-word code a test prints; what it means, in
   words, is the comment beside it and docs/specs/townsfolk-work.md: no
   player reads these) */
export const FOLK_WORK_NEEDS = Object.freeze({
  /* open water where his line falls, at his west hand */
  fish: Object.freeze({ needs: 'water', water: LINE }),
  /* a rock (or an anvil) under his swing: the swing strikes the rock baked
     under the boots; the player's mining is seated with the ore there
     (data/constants.js MINE_SEAT_*).  Drawn nowhere for the blacksmith: the
     forge's anvil is on its porch, BEHIND a figure that faces south */
  mine: Object.freeze({ needs: 'rock', objects: Object.freeze(['stone', 'boulder', 'rubble', 'coal', 'crystal', 'basalt', 'obsidian', 'snowrock']), at: Object.freeze([0, 20]), r: 40 }),
  /* a fire or a stove in front of him: none is a world object today (the
     Cookhouse's oven is drawn on its porch, behind him) */
  cook: Object.freeze({ needs: 'fire', objects: Object.freeze([]), at: Object.freeze([0, 20]), r: 40 }),
  /* a stump, log or tree where his axe falls, WEST of him (chop-strip: the
     axe raised over his west shoulder, his west boot forward); the
     Woodworker's stump is drawn on its porch, behind him */
  chop: Object.freeze({ needs: 'log', objects: Object.freeze(['stump', 'oak', 'pine', 'birch', 'deadtree', 'charstump', 'driftwood']), at: Object.freeze([-40, 0]), r: 40 }),
  /* bare soil under his knees, his hoe, his can */
  farmkneel: Object.freeze({ needs: 'soil', ground: Object.freeze(['town-yard', 'commons']) }),
  farmhoe: Object.freeze({ needs: 'soil', ground: Object.freeze(['town-yard', 'commons']) }),
  farmwater: Object.freeze({ needs: 'soil', ground: Object.freeze(['town-yard', 'commons']) }),
});

/* the poses that need nothing beside them (townsfolk-walk.test §2l: every
   work pose is in one list or the other) */
export const FOLK_WORK_FREE = Object.freeze(['pickup']);

/** { pose: { needs, ... } } -- the rows, for a test. */
export function folkWorkPlaces() { return FOLK_WORK_NEEDS; }

/**
 * Does a stop with feet at (x, y) have what `pose` needs?  `world` answers
 * from whatever town it is: { isWater(x, y), objectsNear(x, y, r) -> [ids],
 * groundAt(x, y) -> id }.  Returns null when it fits, else a code: the
 * row's `needs` (what is not drawn there), or 'unnamed' (a pose with no row).
 */
export function folkWorkMisfit(pose, x, y, world) {
  if (!pose) return null;
  if (FOLK_WORK_FREE.includes(pose)) return null;
  const need = FOLK_WORK_NEEDS[pose];
  if (!need) return 'unnamed';
  if (need.water && !need.water.every(([dx, dy]) => world.isWater(x + dx, y + dy))) return need.needs;
  if (need.objects) {
    const near = world.objectsNear(x + need.at[0], y + need.at[1], need.r) || [];
    if (!near.some((id) => need.objects.includes(id))) return need.needs;
  }
  if (need.ground && !need.ground.includes(world.groundAt(x, y))) return need.needs;
  return null;
}
