/* ═══ v2.3.7060: THE STALL TOWN ON THE PAGE (`?stalltown`; card STL) ═══
 *
 * The page's side of the stall town's rule (game/stallTown.js, pure): whether
 * this page is the preview, and where a townsperson stands in it, so the big
 * files gain calls and no logic (finish.md part 5, rule 5): BroTown.jsx
 * _spawnWheelNpcs asks stallMayorAt and folkSpotAt; townsfolkDay.js's
 * folkWalkWanted is false here (they stand still at their stalls).
 */
import { PAINTED_WORLD } from './paintedWorld.js';
import { swHas } from './switches.js';
import { stallSpots, STALL_MAYOR_NAME, STALL_EDGE, hasStall } from './stallTown.js';

const ON = (() => { try { return swHas('stalltown') || PAINTED_WORLD; } catch (e) { return false; } })();

/** This page is the stall town (`?stalltown`, read once). */
export function stallTownOn() { return ON; }

/** Mayor Bro's spot: in the stall town the square's middle's own place for
 *  him (`mid`, the ground worker's `objects.mayor` there), else `mid` as it
 *  is (the live town's: beside the Town Hall's steps). */
export function stallMayorAt(mid, on = ON) {
  return on && mid ? stallSpots(mid).get(STALL_MAYOR_NAME) || mid : mid;
}

/** Where a WHEEL_TOWNSFOLK row `f` stands: in the stall town his stall
 *  (from the square's middle `mid`), else his door's foot (`doors`, the
 *  town's door list) plus his offset; null with neither (no door: skipped). */
export function folkSpotAt(f, doors, mid, on = ON) {
  if (on) return (mid && stallSpots(mid).get(f.name)) || null;
  const door = (doors || []).filter((d) => d.id === f.door)[0];
  return door ? { x: door.x + f.dx, y: door.y + f.dy } : null;
}

/** v2.3.7163 (card ART, part 13): whether the townsperson called `name` is
 *  drawn with a stall behind him (BroTown.jsx _spawnWheelNpcs' `stall`): only
 *  in the stall town, and not the five who keep no building (stallTown.js
 *  hasStall). */
export function folkHasStall(name, on = ON) {
  return !!on && hasStall(name);
}

/* v2.3.7064: the live market keeps the keepers and their door interactions,
   but not the tall placeholder buildings or tents. Keep the older explicit
   stall preview available for comparing the art. `stall` itself still means
   the NPC stands at the counter, including the talk/prompt clearance. */
export function folkShowsStructure(name, bare = PAINTED_WORLD) {
  return !bare || !STALL_EDGE.some((entry) => entry.keeper === name);
}
