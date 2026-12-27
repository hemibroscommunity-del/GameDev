/* ═══ v2.3.3120: YOUR PETS, AS THE WORKER KEEPS THEM ═══
 * The pets record is the worker's (server/src/petbook.js, `pets:<pid>`); the
 * phone holds the last copy it was sent (pets_state -> S._petBook,
 * src/game/trapping.js onPetsState) and asks for every change.
 *
 * Against an OLD worker (no caps.petbook) there is no record: the pet out with
 * you is the old one, lifeSkills.pets[activePet], as before -- deploy-order
 * safety, rule 19. */
import { cleanPetName, STARTER_PET_KINDS } from '@/data/trapping.js';
import { act } from '@/game/actions.js';   /* v2.3.5188: the page's requests leave through the action door (card K PR 7) */

export function petbookOn(S) { return !!(S && S._serverCaps && S._serverCaps.petbook); }

/** Every pet you own, newest last: the record's (or the old list). */
export function petList(S) {
  if (petbookOn(S)) {
    const b = S._petBook;
    return b && Array.isArray(b.list) ? b.list : [];
  }
  const ls = S && S.rpg && S.rpg.lifeSkills;
  return ls && Array.isArray(ls.pets) ? ls.pets : [];
}

/** The pet out with you, or null. */
export function activePet(S) {
  if (petbookOn(S)) {
    const b = S._petBook;
    if (!b || !b.active || !Array.isArray(b.list)) return null;
    /* v2.3.3120: a pet still in the trap that caught it is not out yet
       (game/trapping.js onTrapResult) */
    const h = S._trap && S._trap.hidePet;
    if (h && h.id === b.active && Date.now() < h.until) return null;
    return b.list.find((p) => p && p.id === b.active) || null;
  }
  const ls = S && S.rpg && S.rpg.lifeSkills;
  const idx = ls ? ls.activePet : null;
  return (idx != null && ls && Array.isArray(ls.pets)) ? (ls.pets[idx] || null) : null;
}

function ask(S, type, payload) {
  if (!S || !S.channel || !petbookOn(S)) return false;
  try { act(type, payload); return true; } catch (e) { return false; }   /* v2.3.5188: through the action door (actions.js) */
}
/** This pet follows you (null: put yours away). */
export function sendPetActive(S, id) { return ask(S, 'pet_active', { id: id || null }); }
/** Name a pet -- refused here, unsent, when the worker would refuse it. */
export function sendPetName(S, id, name) {
  const clean = name === '' ? '' : cleanPetName(name);
  if (clean == null) return false;
  return ask(S, 'pet_name', { id, name: clean });
}
/** Release a pet for good (the page asks first; the worker wants `confirm`). */
export function sendPetRelease(S, id) { return ask(S, 'pet_release', { id, confirm: true }); }
/** v2.3.7386: whether this character can still claim their free Lv 1 starter pet. */
export function starterPetAvailable(S) {
  if (!petbookOn(S)) return false;
  const b = S && S._petBook;
  return !!(b && !b.unavailable && b.starterClaimed !== true);
}
/** v2.3.7386: claim one Lv 1 starter pet from the 8 starter elements. */
export function sendPetStarterClaim(S, kind) {
  if (typeof kind !== 'string' || !STARTER_PET_KINDS.includes(kind)) return false;
  return ask(S, 'pet_starter_claim', { kind });
}
/** v2.3.3123: 10 more places in the Pet House, at the price shown for the
 *  collection's size `cap` now (server petbook.js _handlePetHouseBuy refuses a
 *  stale size, so a double tap never buys twice).  Only against a worker that
 *  sells it (caps.pethouse). */
export function pethouseOn(S) { return !!(S && S._serverCaps && S._serverCaps.pethouse); }
export function sendPetHouseBuy(S, cap) {
  if (!pethouseOn(S)) return false;
  return ask(S, 'pet_house_buy', { cap: Math.floor(Number(cap) || 0), confirm: true });
}
