/* ═══ v2.3.7201: THE ARROWS' WORDS AND SOUNDS (card ARW PR 2) ═══
 * The glue between the pure rules (src/game/arrows.js, which take an `fx`
 * of { say, pluck }) and the page: the words over your head
 * (pushDmgPopup, from src/data/say/arrows.js) and two cues the game already
 * has ('denied' a dry pluck, 'woodwork' the knife at a carve's tap): no new
 * sound. */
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
    say(kind, parts) {
      if (kind === 'carved') { over(say(SAY, 'arrows.carved', parts || {}), COLOR.carved, 40); return; }
      if (kind === 'dry') { over(say(SAY, 'arrows.dry'), COLOR.dry, 52); return; }
      if (typeof kind === 'string' && kind.indexOf('refused-') === 0) over(say(SAY, 'arrows.' + kind), COLOR.dry, 40);
    },
    pluck() { try { cue('denied'); } catch (e) { /* sound only */ } },
    /* the knife on the log, at the tap (the Woodworker's own carve) */
    carve() { try { cue('woodwork'); } catch (e) { /* sound only */ } },
  };
}
