/* ═══ v2.3.7201: THE ARROWS' WORDS AND SOUNDS (card ARW PR 2) ═══
 * The glue between the pure rules (src/game/arrows.js, which take an `fx`
 * of { tell, pluck }) and the page: the words over your head
 * (pushDmgPopup, from src/data/say/arrows.js) and the cue the game already
 * has for a refusal ('denied', the dry pluck): no new sound. */
import { pushDmgPopup } from '@/game/combatHelpers.js';
import { cue } from '@/game/eventSounds.js';
import { say } from '@/game/say.js';
import { SAY } from '@/data/say/arrows.js';

const COLOR = { dry: '#E59A94', carved: '#E0B46A' };

/* one a page's state, made once: the held bow asks every frame */
const MADE = new WeakMap();
export function arrowsFx(S) {
  if (S && typeof S === 'object' && MADE.has(S)) return MADE.get(S);
  const fx = makeFx(S);
  if (S && typeof S === 'object') MADE.set(S, fx);
  return fx;
}
function makeFx(S) {
  const over = (text, color, dy) => {
    try { const P = S && S.player; if (P) pushDmgPopup(S, P.x, P.y - (dy || 40), text, color); } catch (e) { /* popup only */ }
  };
  return {
    /* v2.3.7201 (card ARW part 3): `key` is the say table's own key (game/arrows.js) */
    tell(key, parts) {
      if (key === 'arrows.carved') { over(say(SAY, 'arrows.carved', { n: (parts && parts.n) || 100 }), COLOR.carved, 40); return; }
      if (key === 'arrows.dry') { over(say(SAY, 'arrows.dry'), COLOR.dry, 52); return; }
      if (key === 'arrows.refusedNoLog') { over(say(SAY, 'arrows.refusedNoLog'), COLOR.dry, 40); return; }
      if (key === 'arrows.refusedBadLog') { over(say(SAY, 'arrows.refusedBadLog'), COLOR.dry, 40); return; }
      if (key === 'arrows.refusedOff') over(say(SAY, 'arrows.refusedOff'), COLOR.dry, 40);
    },
    pluck() { try { cue('denied'); } catch (e) { /* sound only */ } },
  };
}
