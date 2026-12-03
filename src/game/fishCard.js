/* ═══ v2.3.6958: A CATCH'S WEIGHT, ON A CARD THAT STAYS (card OG part 37) ═══
 *
 * The owner, 2026-12-02: "Also thinking the size / weight of the fish you
 * catch is announced upon catching in a little pop up message above
 * character. Good idea? Pop up messages have been pretty hit and miss because
 * messages tend to flash and fade so it's hard to read".  Agreed at 16:13
 * UTC: every catch shows the fish's weight in the same longer-lasting card
 * form as the quest-ready card, big only when it is your personal best for
 * that fish.
 *
 * The worker weighs the fish AT THE CATCH (server/src/fishlog.js
 * _fishWeighAtCatch) and says so on `harvest_credit.fish`: `g` its grams,
 * `best` the species' best after it, `nb: 1` a personal best.  This file
 * turns that into a card; ui/panels/FishCatchPop.jsx draws it in the quest
 * card's form (game.css .bt-qdone, the same box, rise and fade):
 *
 *   an ordinary catch   one line, FISH_CARD_MS.short (4 s): "Trout · 1.8 kg"
 *   a personal best     the big card, FISH_CARD_MS.big (8 s, the quest
 *                       card's): "NEW PERSONAL BEST", "Trout · 2.4 kg",
 *                       "Your heaviest Trout yet!"
 *
 * An albino or a large fish says so in the card's name ("Albino Trout",
 * "LARGE Pike"): the floater words of v2.3.4036 fold into it.
 *
 * ONE CARD AT A TIME, never stacked: a new catch replaces the card showing
 * (and its time) -- except an ordinary catch never cuts a best's card short:
 * the best stays its 8 s (a tap puts it away sooner).  A tap on the card puts
 * it away.
 *
 * Only against a worker that weighs at the catch (caps.fishcatchweigh, read
 * by wsClient), and `?fishcard=0` turns it off on this phone: the old
 * floaters for an albino or a large one, nothing for a plain fish
 * (tools/guards/lib/switches.mjs).
 *
 * THE STORE is questDone.js's: listeners told on a change only, no clock
 * runs while nothing shows (the drawing's one timeout ends a card).
 *
 * Imports the switches' and the words' readers and the fish's names (none of
 * them the page's), so node tests it (server/test/fish-card.test.mjs).
 */
import { sw } from './switches.js';
import { say } from '../game/say.js';                  /* the words' one reader (node-safe; spelled from src/ for say.test) */
import { SAY } from '../data/say/fishCard.js';
import { fishKg, FISH_SPECIES } from '../data/fishVariants.js';

/** How long each card stays, from the raise: the short line long enough to
    read (the old floaters were about 1.5 s), the best the quest card's 8 s. */
export const FISH_CARD_MS = Object.freeze({ short: 4000, big: 8000 });

const NAME = Object.create(null);
for (const f of FISH_SPECIES) NAME[f.id] = f.name;

/** On unless this phone threw `?fishcard=0`. */
export function fishCardOn() {
  try { return !sw('fishcard'); } catch (e) { return true; }
}

/** The card for a catch, from `harvest_credit.fish` ({key, sp, v, g, best,
    nb}); null when it carries no weight (an older worker, the switch off on
    the worker) or is not one of the game's fish.  Never throws. */
export function fishCardOf(fish) {
  if (!fish || typeof fish !== 'object') return null;
  const g = Math.floor(Number(fish.g));
  if (!(g > 0)) return null;
  const sp = typeof fish.sp === 'string' ? fish.sp : '';
  const name = NAME[sp];
  if (!name) return null;
  const v = fish.v === 'albino' || fish.v === 'large' ? fish.v : null;
  const what = (v === 'albino' ? say(SAY, 'fishCard.albino', { name }) : v === 'large' ? say(SAY, 'fishCard.large', { name }) : say(SAY, 'fishCard.plain', { name }));
  const kg = fishKg(g);
  const big = fish.nb === 1 || fish.nb === true;
  return {
    key: typeof fish.key === 'string' ? fish.key : 'fish_' + sp,
    sp, v, g, big,
    line: say(SAY, 'fishCard.line', { what, kg }),
    head: big ? say(SAY, 'fishCard.bestHead') : '',
    sub: big ? say(SAY, 'fishCard.bestLine', { name }) : '',
  };
}

/* ── where it goes: over the bro ──
   The bro stands mid-screen, and how far down depends on the band and the
   turn (the first phone run drew a fixed 31% card right over him), so the
   card is placed from the bro's own place on the screen AT THE CATCH (he
   stands still while he fishes): its bottom just over his head; when the
   room over his head is too little (sideways, under the HUD), just under
   his feet.  `below` is kept too, for while a quest card shows at the top.
   `box` the canvas's place (mayorScreen.js canvasPlace, a kept reading),
   `cam` S.camera, `sy` S._worldScaleY, `footY` the bro's world y, `vh` the
   window's height (winVh), `landscape` playIsLandscape().  Returns
   `{above, below}` in CSS px (`above` a `bottom`, `below` a `top`; either
   null where the card would not fit), or null when nothing can be read: the
   CSS's place then. */
export const FISH_CARD_H = Object.freeze({ big: 92, short: 42, bigSide: 70, shortSide: 36 });
const BODY_H = 102;   /* the bro's height over his feet, in world px (mayorScreen.js's 116 less 14) */
const TOP_ROOM = Object.freeze({ up: 100, side: 56 });   /* the HUD's top rows: never under them */
export function fishCardPlace(box, cam, sy, footY, vh, landscape, big) {
  const s = Number(sy) || 1;
  if (!box || !cam || typeof footY !== 'number' || !(vh > 0) || typeof box.top !== 'number' || typeof cam.y !== 'number') return null;
  const feet = box.top + (footY - cam.y) * s;
  const head = feet - BODY_H * s;
  if (!Number.isFinite(feet) || feet < 0 || feet > vh) return null;
  const h = landscape ? (big ? FISH_CARD_H.bigSide : FISH_CARD_H.shortSide) : (big ? FISH_CARD_H.big : FISH_CARD_H.short);
  const gap = 8;
  const above = head - gap - h >= (landscape ? TOP_ROOM.side : TOP_ROOM.up) ? Math.round(vh - (head - gap)) : null;
  const below = feet + gap + h <= vh - 8 ? Math.round(feet + gap) : null;
  return { above, below: above === null || below !== null ? below : null };
}

/* ── the store ── */
let _card = null;
let _seq = 0;
const _subs = new Set();

function _tell() {
  for (const fn of Array.from(_subs)) { try { fn(_card); } catch (e) { /* a drawing's throw is its own */ } }
}

/** The card showing now, or null.  `seq` changes each raise. */
export function fishCardNow() { return _card; }

/** How long the card showing has left, in ms (0: none, or its time is up). */
export function fishCardLeft(now) {
  if (!_card) return 0;
  const t = typeof now === 'number' ? now : Date.now();
  return Math.max(0, _card.until - t);
}

/** Raise the card for a catch.  False when the switch is off, there is no
    card, or an ordinary catch would cut a best's card short. */
export function fishCardRaise(card, now) {
  if (!card || !fishCardOn()) return false;
  const t = typeof now === 'number' ? now : Date.now();
  if (!card.big && _card && _card.big && _card.until > t) return false;
  _card = Object.assign({}, card, { seq: ++_seq, until: t + (card.big ? FISH_CARD_MS.big : FISH_CARD_MS.short) });
  if (typeof window !== 'undefined') {
    try {
      const q = window.__btFishCard || (window.__btFishCard = { n: 0, last: null });
      q.n++;
      q.last = { line: _card.line, big: _card.big, g: _card.g, sp: _card.sp, v: _card.v, ms: _card.until - t };
    } catch (e) { /* the probe only */ }
  }
  _tell();
  return true;
}

/** Put it away (its time is up, a tap).  `seq` names the card meant: an
    older card's timer never clears a newer card. */
export function fishCardDrop(seq) {
  if (!_card) return false;
  if (seq != null && _card.seq !== seq) return false;
  _card = null;
  _tell();
  return true;
}

/** The drawing's subscription; returns the unsubscribe. */
export function fishCardListen(fn) {
  _subs.add(fn);
  return () => { _subs.delete(fn); };
}

/** Tests: back to nothing. */
export function fishCardReset() { _card = null; _seq = 0; _subs.clear(); }
