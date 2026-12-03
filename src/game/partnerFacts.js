/* ═══ v2.3.6985: THE TWO PARTNERS THE PAGE KEEPS BESIDE THE CHARACTER (card PTS PR 6) ═══
 *
 * Max HP's partner is a meal running and Resist's a pet out with you
 * (server/src/partners.js STAT_PARTNERS).  Neither lives on the character the
 * page's readers are handed (`rpg`): the meal's timers are the worker's
 * `_buffs`, mirrored onto S (wsClient.js: S._regenBuff for the bread's rest,
 * S._resistBuff, S._xpBuff), and the pet out is the pet book's (petBook.js
 * activePet).  So the page hands data/partners.js a reader of S, once, at the
 * state_sync that says caps.partners; the worker's cooking.js _mealRunning
 * asks the same four timers (rest, regen, resist, xp). */
import { setPartnerWorld } from '../data/partners.js';
import { setProg3DisplayCaps } from '../data/prog3.js';
import { activePet } from './petBook.js';
import { shortReachCap } from './shortReach.js';   /* v2.3.6986: caps.shortRanged (card PTS PR 10) */
import '../data/partnerRung.js';   /* Power's rung: registers itself (partnerRung.js) */

const running = (v, now) => typeof v === 'number' && now < v;

/** { meal, pet } of the game state S, now. */
export function partnerFactsOf(S) {
  if (!S) return { meal: false, pet: false };
  const now = Date.now();
  let pet = false;
  try { pet = !!activePet(S); } catch (e) { pet = false; }
  return { meal: running(S._regenBuff, now) || running(S._resistBuff, now) || running(S._xpBuff, now), pet };
}
/** The page's partners read S's meal and pet from now on (wsClient.js, state_sync). */
export function watchPartnerFacts(getS) {
  setPartnerWorld(() => partnerFactsOf(typeof getS === 'function' ? getS() : getS));
}

/** The state_sync's display-only caps in one call (wsClient.js: one
 *  statement there, its handler at its line): caps.milestonesRetired,
 *  caps.luckSize, caps.manaRung (v2.3.6984) and caps.partners, with S's meal
 *  and pet handed to the partners; v2.3.6986: and caps.shortRanged (last, after
 *  stateRef: game/shortReach.js); v2.3.6987: and caps.blockByHit (last, a
 *  block priced by the hit: data/blockByHit.js); v2.3.6988: and caps.stamBlock
 *  (last, Stamina's points making a block cheaper). */
export function prog3PageCaps(milestonesRetired, luckSize, manaRung, partners, stateRef, shortRanged, blockByHit, stamBlock) {
  setProg3DisplayCaps(!!milestonesRetired, !!luckSize, !!manaRung, !!partners, !!blockByHit, !!stamBlock);   /* v2.3.6987: + caps.blockByHit (card PTS, part 9); v2.3.6988: + caps.stamBlock (part 10); met here at PTS part 11 */
  shortReachCap(!!shortRanged);   /* v2.3.6986: and caps.shortRanged, the bow's and staff's short default (game/shortReach.js) */
  watchPartnerFacts(() => (stateRef ? stateRef.current : null));
}
