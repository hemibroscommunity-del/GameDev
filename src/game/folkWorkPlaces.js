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
 * `drawnNowhere`: what the world draws nowhere a south-facing figure can
 *            reach it (the owner's list of art, docs/specs/townsfolk-work.md).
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

export const FOLK_WORK_NEEDS = Object.freeze({
  fish: Object.freeze({ needs: 'open water where his line falls, at his west hand', water: LINE }),
  /* the swing strikes the rock baked under the boots; the player's mining
     is seated with the ore there (data/constants.js MINE_SEAT_*) */
  mine: Object.freeze({ needs: 'a rock (or an anvil) under his swing', objects: Object.freeze(['stone', 'boulder', 'rubble', 'coal', 'crystal', 'basalt', 'obsidian', 'snowrock']), at: Object.freeze([0, 20]), r: 40,
    drawnNowhere: "an anvil in front of the blacksmith (the forge's is drawn on its porch, behind a figure that faces south)" }),
  cook: Object.freeze({ needs: 'a fire or a stove in front of him', objects: Object.freeze([]), at: Object.freeze([0, 20]), r: 40,
    drawnNowhere: "a cookfire or stove in front of the cook (the Cookhouse's oven is drawn on its porch, behind him)" }),
  /* the lumberjack's swing falls to his west (chop-strip: the axe is raised
     over his west shoulder, his west boot forward) */
  chop: Object.freeze({ needs: 'a stump, log or tree where his axe falls, west of him', objects: Object.freeze(['stump', 'oak', 'pine', 'birch', 'deadtree', 'charstump', 'driftwood']), at: Object.freeze([-40, 0]), r: 40,
    drawnNowhere: "a chopping block or log beside the woodworker (the Woodworker's stump is drawn on its porch, behind him)" }),
  farmkneel: Object.freeze({ needs: 'bare soil under his knees', ground: Object.freeze(['town-yard', 'commons']) }),
  farmhoe: Object.freeze({ needs: 'bare soil under his hoe', ground: Object.freeze(['town-yard', 'commons']) }),
  farmwater: Object.freeze({ needs: 'bare soil under his can', ground: Object.freeze(['town-yard', 'commons']) }),
});

/* the poses that need nothing beside them (townsfolk-walk.test §2l: every
   work pose is in one list or the other) */
export const FOLK_WORK_FREE = Object.freeze(['pickup']);

/** { pose: { needs, ... } } -- the rows, for a test's words. */
export function folkWorkPlaces() { return FOLK_WORK_NEEDS; }

/**
 * Does a stop with feet at (x, y) have what `pose` needs?  `world` answers
 * from whatever town it is: { isWater(x, y), objectsNear(x, y, r) -> [ids],
 * groundAt(x, y) -> id }.  Returns null when it fits, else the words of
 * what is missing.
 */
export function folkWorkMisfit(pose, x, y, world) {
  if (!pose) return null;
  if (FOLK_WORK_FREE.includes(pose)) return null;
  const need = FOLK_WORK_NEEDS[pose];
  if (!need) return `'${pose}' names nothing it needs (a row in folkWorkPlaces.js)`;
  if (need.water && !need.water.every(([dx, dy]) => world.isWater(x + dx, y + dy))) return `no water where it falls: ${need.needs}`;
  if (need.objects) {
    const near = world.objectsNear(x + need.at[0], y + need.at[1], need.r) || [];
    if (!near.some((id) => need.objects.includes(id))) return `nothing drawn there: ${need.needs}`;
  }
  if (need.ground && !need.ground.includes(world.groundAt(x, y))) return `not on its ground (${world.groundAt(x, y)}): ${need.needs}`;
  return null;
}
