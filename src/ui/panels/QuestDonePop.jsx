import React, { useEffect, useState, startTransition } from 'react';
import { createPortal } from 'react-dom';
import {
  questDoneNow, questDoneListen, questDoneDrop, questDoneFlashTargets, questDoneLeft,
  QUEST_DONE_FLASH,
} from '../../game/questDone.js';
import { npcArtUrl } from '../../rendering/npcSprites.js';
import { LitHeadImg } from './useLitHead.js';   /* v2.3.7126: the face lit (card LIT, PR 24) */
import { swallowTapClick } from '../swallowTapClick.js';
import { say } from '../../game/say.js';
import { SAY } from '../../data/say/questDone.js';

/* ═══ v2.3.6953: THE QUEST-READY CARD, AND THE QUESTS BUTTON'S FLASH (card OG part 33) ═══
 *
 * The rules (when, how long, what flashes, the `?questdone=0` off-ramp) are
 * src/game/questDone.js; this draws them.  Mounted once (BroTown, beside the
 * quest banners); while no card is up it draws nothing and holds no timer
 * (the store tells it on a change: mp-idlecensus's quiet page stays quiet).
 *
 * THE CARD: "QUEST COMPLETE", the quest's name, and the hand-in townsperson's
 * face beside "Return to <name>".  The face is the dialogue window's head
 * (NPC_DATA `portrait`), asked at npcArtUrl's address: the one
 * loadNpcSprites fetched behind the loading screen (preloadWorldAnimations
 * `npcArt`; its decoded copy let go, the HTTP cache kept: v2.3.5246), so it
 * is on screen the frame the card is, never fetched on first sight.
 * PORTALED TO THE BODY like QuestBannerLayer (a fixed layer inside
 * .brotown-wrap could never be over a body-portalled scrim: TRAPS §20), at
 * z 70, one under the banners' 71: the hand-in's QUEST COMPLETED! wins if
 * both are up.  The layer takes no touch (pointer-events none); the card
 * alone does, and a tap on it puts it away (pointerup, so swallowTapClick:
 * the click the same tap still sends lands on nothing; TRAPS §247).
 *
 * THE FLASH: game.css's [data-qflash="1"] on the Quests button (NavRail's
 * [data-nav="quests"]) or, where the rail is put away (a sideways phone at
 * rest), the chip that opens the dashboard.  An attribute the rail never
 * sets, so its own renders never fight it (gearFlash.js's way); looked for
 * again every half second WHILE the card shows, as the rail comes and goes
 * when the player opens it, and taken off everywhere when the card goes.
 * querySelector only (one control a selector): nothing measures the page. */
const SEL_ALL = [QUEST_DONE_FLASH.button].concat(QUEST_DONE_FLASH.folded);

/* each selector names one control: querySelector, one at a time */
function unlightAll() {
  try {
    for (const sel of SEL_ALL) {
      const el = document.querySelector(sel);
      if (el && el.hasAttribute(QUEST_DONE_FLASH.attr)) el.removeAttribute(QUEST_DONE_FLASH.attr);
    }
  } catch (e) { /* no page */ }
}

function light() {
  try {
    const want = questDoneFlashTargets(!!document.querySelector(QUEST_DONE_FLASH.button));
    for (const sel of SEL_ALL) {
      const el = document.querySelector(sel);
      if (!el) continue;
      if (want.indexOf(sel) >= 0) { if (el.getAttribute(QUEST_DONE_FLASH.attr) !== '1') el.setAttribute(QUEST_DONE_FLASH.attr, '1'); }
      else if (el.hasAttribute(QUEST_DONE_FLASH.attr) && !want.some((w) => el.matches(w))) el.removeAttribute(QUEST_DONE_FLASH.attr);
    }
  } catch (e) { /* no page */ }
}

export function QuestDonePop() {
  const [card, setCard] = useState(() => questDoneNow());
  useEffect(() => questDoneListen((c) => {
    /* a redraw the watcher's or a timer's call starts: a transition (the
       page's one thread: never urgent work for a card) */
    startTransition(() => setCard(c));
  }), []);

  const seq = card ? card.seq : 0;
  useEffect(() => {
    if (!seq) return undefined;
    light();
    const re = setInterval(light, 500);
    /* the time LEFT on the card (questDoneLeft), so a drawing mounted again
       never restarts its 8 s */
    const end = setTimeout(() => questDoneDrop(seq), questDoneLeft());
    return () => { clearInterval(re); clearTimeout(end); unlightAll(); };
  }, [seq]);

  if (!card || typeof document === 'undefined') return null;
  const face = card.face ? npcArtUrl(card.face) : null;
  return createPortal(
    <div className="bt-qdone-layer" data-quest-done={card.id}
      style={{ position: 'fixed', inset: 0, zIndex: 70, pointerEvents: 'none' }}>
      <div className="bt-qdone" key={seq} role="status" aria-live="polite"
        style={{ '--qd-out': Math.max(0, questDoneLeft() - 600) + 'ms' }}
        onPointerUp={(e) => { e.stopPropagation(); swallowTapClick(e); questDoneDrop(seq); }}>
        <div className="bt-qdone-head">{say(SAY, 'questDone.head')}</div>
        {card.title ? <div className="bt-qdone-title">{card.title}</div> : null}
        <div className="bt-qdone-row">
          {face ? <LitHeadImg className="bt-qdone-face" src={face} alt="" draggable={false} /> : null}
          <span className="bt-qdone-line">{card.line}</span>
        </div>
      </div>
    </div>,
    document.body);
}
