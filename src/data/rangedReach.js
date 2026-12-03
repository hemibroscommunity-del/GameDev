/* ═══ v2.3.6986: THE BOW'S AND STAFF'S DEFAULT REACH, AS THIS WORKER FLIES IT (card PTS PR 10) ═══
   The worker (server/src/ptsnumbers.js `shortranged`, PTS PR 5) says
   caps.shortRanged: the arrow and the bolt reach 300 px before Range, and
   Range on those two lanes heads for +150 % (prog3.js prog3RangeTop).  The
   owner, 06:33 UTC 12-02: 675 px was past an upright phone's side edge, so a
   shot already stopped at the screen and Range points bought a bow or staff
   nothing.  Against a worker without the cap (older, or `shortranged`
   thrown) this is BOW_RANGE_PX, today's page exactly.  ONE reader for every
   place the page flies or draws the reach: the arrow's plant (projectiles.js),
   the orb's life (gameSystems.js staffOrbLife), the aiming line, the shot
   gates, the sight and the thumb buttons (game/shortReach.js hands it to
   sight.js), a peer's arrow (gameEvents.js), the Stats tab's sim.
   BOW_RANGE_PX and STAFF_RANGE_PX stay today's 675: the worker's honesty
   floor (hitproof.js ARROW_PX) and mirror-audit's pin.  Its own file: the
   gameSystems.js lines (four-lines) are full. */
import { prog3RangedBasePx } from './prog3.js';
import { bowRangeMult, staffRangeMult } from './gameSystems.js';

/* the reach before Range, game px: 300 under caps.shortRanged, else 675 */
export const rangedBasePx = prog3RangedBasePx;
/* how far THIS character's arrow flies, game px (the plant cap x Range) */
export function bowReachPx(rpg) {
  return prog3RangedBasePx() * (bowRangeMult(rpg) || 1);
}
/* ...and the staff's bolt (its life x its 5 px a tick, unrounded) */
export function staffReachPx(rpg) {
  return prog3RangedBasePx() * (staffRangeMult(rpg) || 1);
}
