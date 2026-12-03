import React, { useEffect, useState, startTransition } from 'react';
import { createPortal } from 'react-dom';
import { fishCardNow, fishCardListen, fishCardDrop, fishCardLeft } from '../../game/fishCard.js';
import { questDoneNow, questDoneListen } from '../../game/questDone.js';
import { swallowTapClick } from '../swallowTapClick.js';

/* ═══ v2.3.6958: A CATCH'S WEIGHT ON A CARD THAT STAYS (card OG part 37) ═══
 *
 * The rules (what it says, how long, one at a time, `?fishcard=0`) are
 * src/game/fishCard.js; this draws them IN THE QUEST CARD'S FORM: the same
 * box, rise and fade (game.css .bt-qdone, QuestDonePop.jsx), so the two
 * cards the owner reads are one kind of thing.  It sits over the bro (the
 * owner's "above character"): the place fishCard.js read from the bro's own
 * place at the catch; `.bt-fishcard`'s CSS place only when none could be
 * read.  `.bt-fishcard--short` is an ordinary catch's one line.
 *
 * Mounted once (BroTown, beside the quest card); while no card is up it
 * draws nothing and holds no timer (the stores tell it on a change:
 * mp-idlecensus's quiet page stays quiet).  Portaled to the body like the
 * quest card (TRAPS §20), at z 69, one under it.  The layer takes no touch;
 * the card alone does, and a tap puts it away (pointerup, so
 * swallowTapClick: TRAPS §247).  While a quest card shows too (the fish
 * that finished a quest's tasks), this one goes under the bro's feet so
 * neither covers the other (`data-under`: the CSS's own fallback). */
export function FishCatchPop() {
  const [card, setCard] = useState(() => fishCardNow());
  const [quest, setQuest] = useState(() => !!questDoneNow());
  useEffect(() => fishCardListen((c) => { startTransition(() => setCard(c)); }), []);
  useEffect(() => questDoneListen((c) => { startTransition(() => setQuest(!!c)); }), []);

  const seq = card ? card.seq : 0;
  useEffect(() => {
    if (!seq) return undefined;
    /* the time LEFT on the card, so a drawing mounted again never restarts it */
    const end = setTimeout(() => fishCardDrop(seq), fishCardLeft());
    return () => { clearTimeout(end); };
  }, [seq]);

  if (!card || typeof document === 'undefined') return null;
  /* over the bro (fishCard.js fishCardPlace, read at the catch); under his
     feet while a quest card shows at the top; else the CSS's place */
  const pl = card.place || null;
  const at = pl && quest && pl.below != null ? { top: pl.below + 'px' }
    : (pl && pl.above != null ? { top: 'auto', bottom: pl.above + 'px' }
      : (pl && pl.below != null ? { top: pl.below + 'px' } : null));
  return createPortal(
    <div className="bt-fishcard-layer" data-fish-card={card.big ? 'best' : 'catch'}
      style={{ position: 'fixed', inset: 0, zIndex: 69, pointerEvents: 'none' }}>
      <div className={'bt-qdone bt-fishcard' + (card.big ? '' : ' bt-fishcard--short')} key={seq}
        role="status" aria-live="polite" data-under={quest ? '1' : undefined} data-fish-sp={card.sp}
        style={Object.assign({ '--qd-out': Math.max(0, fishCardLeft() - 600) + 'ms' }, at || {})}
        onPointerUp={(e) => { e.stopPropagation(); swallowTapClick(e); fishCardDrop(seq); }}>
        {card.big ? <div className="bt-qdone-head">{card.head}</div> : null}
        <div className={card.big ? 'bt-qdone-title' : 'bt-fishcard-line'} data-fish-card-line="">{card.line}</div>
        {card.big && card.sub ? <div className="bt-fishcard-sub">{card.sub}</div> : null}
      </div>
    </div>,
    document.body);
}
