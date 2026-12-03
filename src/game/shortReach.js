/* ═══ v2.3.6986: THE BOW'S AND STAFF'S SHORT DEFAULT, ON THE PAGE (card PTS PR 10) ═══
 *
 * The worker (server/src/ptsnumbers.js `shortranged`, card PTS PR 5) says
 * caps.shortRanged: a bow's arrow and a staff's bolt reach 300 px before
 * Range, and Range on those two lanes heads for +150 %
 * (docs/specs/six-points.md (d) 7).  The page flies the shot, so it learns
 * the rule here, once a state_sync (wsClient.js's one caps call, through
 * partnerFacts.js prog3PageCaps):
 *   - data/prog3.js setShortRangedEnabled: Range's top on the two lanes
 *     (prog3RangeTop), so bowRangeMult / staffRangeMult (the arrow's speed and
 *     reach multiple, the orb's life) are the worker's;
 *   - data/rangedReach.js rangedBasePx then reads 300: the arrow's plant
 *     (projectiles.js), the orb's life (staffOrbLife), the aiming line, the
 *     shot gates, a peer's arrow, the Stats tab's sim;
 *   - game/sight.js setSightShotPx: the aim sight, and with it the thumb
 *     buttons (thumbSide.js reachRange reads sightShotPx) and the latch.
 * Off or absent (an older worker, or `shortranged` thrown): all three are
 * today's (675 px, Range to +55 %), the page exactly as before.  The worker
 * bounds either rule (hitproof.js _hitReachPx at the larger, _hitRangeMult
 * at the faster), so neither page is refused.
 */
import { setShortRangedEnabled } from '../data/prog3.js';
import { rangedBasePx } from '../data/rangedReach.js';
import { setSightShotPx } from './sight.js';

/** caps.shortRanged at a state_sync (partnerFacts.js prog3PageCaps): the three readers at once. */
export function shortReachCap(on) {
  setShortRangedEnabled(!!on);
  setSightShotPx(rangedBasePx());
}
