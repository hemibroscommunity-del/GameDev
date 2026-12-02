/* ═══ v2.3.6958: WHAT A CATCH SAYS ON THE PAGE (card OG part 37) ═══
 *
 * wsClient's harvest_credit hands every catch here (one call: the switch's
 * function keeps its line, four-lines).  Two ways, by what the worker sent:
 *
 *   - THE FISH CARD (caps.fishcatchweigh; server fishlog.js
 *     _fishWeighAtCatch): the fish's weight, `harvest_credit.fish.g`, on the
 *     card in the quest card's form (game/fishCard.js, panels/FishCatchPop.jsx),
 *     big for a personal best; an albino's or a large one's words folded into
 *     its name, with the collect chime (a best's too).  Placed over the bro
 *     from his place on the screen at the catch: the canvas's KEPT place and
 *     the window's kept height (docs/specs/layout-reads.md ways 1 and 2: no
 *     layout read here).
 *   - THE FLOATERS (v2.3.4036): "An albino Trout!", "A LARGE Salmon!" over the
 *     bro, against a worker that rolls them (caps.fishvariants) -- for a
 *     worker that sends no weight, `?fishcard=0`, or an ordinary catch that
 *     would cut a best's card short (fishCard.js: the best stays its 8 s).
 *
 * `popup` is wsClient's pushDmgPopup and `audio` its BT_AUDIO, handed in so
 * this file names nothing of the page's loop. */
import { fishCatchWords } from '../data/fishVariants.js';
import { fishCardOf, fishCardRaise, fishCardPlace } from './fishCard.js';
import { canvasPlace } from '../ui/mayorScreen.js';
import { winVh, playIsLandscape } from '../ui/mobile/playViewport.js';

/** The catch's words for `hc` (harvest_credit's payload).  Never throws. */
export function fishCatchShow(S, hc, popup, audio) {
  const fish = hc && hc.fish;
  if (!S || !fish) return;
  const chime = () => { try { audio.collect(); } catch (e) { /* sound only */ } };
  /* the caps read as S._serverCaps.<name> (caps-audit finds the page's reads so) */
  const card = S._serverCaps && S._serverCaps.fishcatchweigh ? fishCardOf(fish) : null;
  if (card) {
    try { card.place = fishCardPlace(canvasPlace(), S.camera, S._worldScaleY, S.player && S.player.y, winVh(), playIsLandscape(), card.big); } catch (e) { card.place = null; }
    if (fishCardRaise(card)) {
      if (card.big || card.v) chime();
      return;
    }
  }
  if (fish.v && S._serverCaps && S._serverCaps.fishvariants && S.player) {
    const words = fishCatchWords(fish.v, fish.sp);
    if (words) {
      try { popup(S, S.player.x, S.player.y - 62, words, fish.v === 'large' ? '#F2C14E' : '#F6D9E4'); } catch (e) { /* words only */ }
      chime();
    }
  }
}
