/* ═══ v2.3.3253: "ATTACK <NAME>?" -- THE SMALL WINDOW ═══
 *
 * Owner, 2026-10-14: "... a one time window pops up asking if you want to
 * attack the player with a red skull appearing on the window and a tiny
 * information icon next to it.  I want the window itself to be small.  The
 * window can say attack, party, or ignore. ..."
 *
 * What raises it and what each button does is game/nmlAsk.js (its header has
 * the rules); this is the window.
 *
 * AT THE TOP, OUT OF THE THUMBS' WAY.  It first sat just above No man's land's
 * badge, and on a 390 px phone that put its Attack button exactly where a left
 * thumb comes down to steer, and its Ignore over the attack disc (mp-nmlask's
 * picture) -- a window asking "do you mean to attack?" must never be answered
 * by a thumb that meant to walk.  So it sits under the Wheel's minimap, centred
 * (cardPlace: the minimap's own rect, window.__btWheelMini), or beside it in
 * the strip to its left when there is room (a phone held sideways, a
 * computer), centred on the play area (.brotown-wrap's rect).  It is
 * PORTALLED to the body, at the prompt layer the party invite card uses
 * (Z_ABOVE_DASH_PROMPT), so every number is the screen's own: inside the
 * game's wrapper a fixed child is placed in whatever frame the layout makes
 * (sideways and a computer's shell are their own containing blocks), and on a
 * computer it landed on the minimap.  A party invite card already at the top
 * (PartyHUD) keeps its place: the window goes under it (clearOfTopCards).
 *
 * It is plainly about No man's land:
 *   - the red skull (the badge's own drawing) with a tiny (i) on its corner --
 *     one button, the badge's explainer (openNmlInfo): who can attack whom,
 *     the red skull, what a death costs;
 *   - "Attack <name>?" and their level;
 *   - Attack (Lantern Slate's destructive red), Party (secondary; only
 *     against a worker with parties, as on the player card) and Ignore
 *     (quiet).
 * It never covers the screen (no scrim: it can come up in the middle of a
 * fight with the monsters) and takes only its own taps.  Its own clock, as
 * NmlBadge: every 250 ms it lets go if the player can no longer be fought
 * (either of you out of No man's land, levels apart, a party, gone), or when
 * nmlAskMs() (10 s) has passed untouched -- held while the explainer is open,
 * and 4 s more after it closes.
 *
 * ═══ v2.3.3528: "HIT BACK <NAME>?" ═══
 * The one who attacked you is asked about too now (game/nmlAsk.js: the owner
 * wants the window's Attack before any blow, from either player).  Hitting
 * them back gives you no red skull (server nomansland.js _nmlOnHit), so for
 * them the window says "Hit back <name>?" and wears the WHITE skull you carry
 * (the badge's own white, WHITE_SKULL) -- the red one would warn of a skull
 * you will not get.  The buttons are the same three, Attack still Attack.
 * Read on its own clock as everything here (nmlHitBack): a window that came
 * up about a passer-by who then attacks you turns into "Hit back".
 *
 * ═══ v2.3.4988: A TAP'S WINDOW HAS TRADE ═══
 * The owner, 2026-11-12: "Also add trading to the character menu when you tap
 * another player."  Out of BroTown (No man's land begins just outside it) a
 * tap on another player opens THIS window, never the player card with its
 * Trade tile.  A TAP's window now reads Attack / Party / Trade / Ignore (nmlAskTrades: not
 * a stray shot's or a swing's window, which ask about a fight, and not "Hit
 * back").  The SAME width: 24 px more put a computer's window under the
 * minimap instead of beside it (mp-nmlask 5b), so its four buttons are 57 px
 * each (three are 78), still over Lantern Slate's 44.  Trade is the card's
 * own (game/nmlAsk.js nmlTradeOpen: trade2_open, caps.trade2).
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { hudFrameBox, hudCardSlot } from '@/game/hudCap.js';
import { hudFlushLive } from '@/game/hudCorner.js';
import { BELL } from '@/game/ogHud.js';
import { Z_ABOVE_DASH_PROMPT } from '@/ui/zLayers.js';
import { NML_RED, nmlHere, nmlCanAttack, nmlLockedOut } from '@/game/noMansLand.js';   /* v2.3.3770: + the lock */
import { nmlAskCurrent, nmlAskSubscribe, nmlAskAnswer, nmlAskClose, nmlAskMs, nmlHitBack } from '@/game/nmlAsk.js';
import { NmlSkull, openNmlInfo } from './NmlBadge.jsx';
import { infoPopupBus } from './infoPopupBus.js';
import { wheelMiniBox } from '@/ui/wheelMiniSize.js';   /* v2.3.3986: the minimap's side, twice as big on a computer */
import { SAY } from '@/data/say/nmlAsk.js';   /* v2.3.6346: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';

/* the small "i" on the skull's corner */
function InfoDot({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
      <circle cx="8" cy="8" r="7" fill="#10181D" stroke="#B9C1BF" strokeWidth="1.6" />
      <circle cx="8" cy="4.6" r="1.25" fill="#F7F2E7" />
      <rect x="6.9" y="6.8" width="2.2" height="5.6" rx="1" fill="#F7F2E7" />
    </svg>
  );
}

/* Lantern Slate's buttons (LANTERN-SLATE-SPEC "Buttons & components"); the
   font shorthand FIRST, or it resets the size and weight after it */
const BTN = {
  font: 'inherit', flex: 1, minWidth: 0, minHeight: 40, padding: '0 6px', borderRadius: 11,
  fontSize: 13, fontWeight: 700, cursor: 'pointer', touchAction: 'manipulation',
  WebkitTapHighlightColor: 'transparent', whiteSpace: 'nowrap',
};
const ATTACK = { background: '#7C3431', color: '#FFF1EE', border: '1px solid #C7655F' };
const SECONDARY = { background: 'linear-gradient(180deg,#34444B,#2B3940)', color: '#F7F2E7', border: '1px solid rgba(238,242,235,.14)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.08)' };
const QUIET = { background: 'transparent', color: '#B9C1BF', border: '1px solid rgba(238,242,235,.10)' };
export const NML_ASK_W = 264;
/* v2.3.4988: a tap's window offers Trade -- the window a TAP opens (not a
   stray shot's or a swing's, which ask about a fight), not "Hit back" (they
   are attacking you), and only against a worker with the two-sided trade
   (caps.trade2), the player card's own gate */
export function nmlAskTrades(S, ask) {
  return !!ask && ask.why === 'tap' && !ask.back && !ask.locked
    && !!(S && S.channel && S._serverCaps && S._serverCaps.trade2);
}
/* v2.3.3528: the white skull, the badge's own (NmlBadge.jsx) */
const WHITE_SKULL = '#F2F2F2';
/* its height, for the stacking test (the window measures 92) */
const CARD_H = 96;
/* the other small cards that sit at the top of the screen: the window goes
   under one rather than over it (mp-nmlask's computer showed it over the
   party invite card the raider's Party had just raised) */
const TOP_CARDS = ['[data-party-invite]', '[data-nml-badge]'];   /* v2.3.3629: + No man's land's badge, beside the minimap's name plate (v2.3.3765: in the top bar now, above this window's places) */

/* the play area on the screen (.brotown-wrap: the whole width on a phone held
   upright, the world's own window sideways and in a computer's shell) */
function frameRect() {
  try {
    const w = document.querySelector('.brotown-wrap');
    if (w) {
      const r = w.getBoundingClientRect();
      if (r.width > 0) return { left: r.left, top: r.top, width: r.width };
    }
  } catch (e) { /* the viewport */ }
  return { left: 0, top: 0, width: (typeof window !== 'undefined' && window.innerWidth) || 390 };
}

/** Where the window goes on the screen: beside the minimap if the strip of
 *  the play area to its left holds it, else under it, centred on the play
 *  area; with no minimap, near the top. */
export function cardPlace(avoidFrame = false) {
  const f = frameRect();
  const w = Math.max(200, Math.min(NML_ASK_W, Math.round(f.width) - 32));
  let m = null;
  try { m = window.__btWheelMini || null; } catch (e) { m = null; }
  if (m && typeof m.left === 'number' && typeof m.top === 'number') {
    if (avoidFrame) {
      const hud = hudFrameBox();
      const options = { bell: BELL.SIZE + BELL.GAP, flush: hudFlushLive() };
      const gap = hudCardSlot(hud, f, m, w, options);
      if (gap) {
        /* A leftward dodge of the player's head must also clear the
           portrait. In that case use the space below the left frame. */
        const slot = clearOfYou(gap, f);
        const below = slot.offYou && slot.left < f.left + hud.w + 16;
        return clearOfTopCards(below ? hudCardSlot(hud, f, m, w, { ...options, below }) : slot);
      }
    }
    const room = m.left - f.left;
    if (room - 16 >= w) return clearOfTopCards(clearOfYou({ top: Math.round(m.top), left: Math.round(f.left + (room - w) / 2), w, at: 'beside' }, f));
    return clearOfTopCards({ top: Math.round(m.top + (m.h || wheelMiniBox()) + 8), left: Math.round(f.left + (f.width - w) / 2), w, at: 'below' });
  }
  return clearOfTopCards({ top: Math.round(f.top + 96), left: Math.round(f.left + (f.width - w) / 2), w, at: 'top' });
}
/* ═══ v2.3.3830: CLEAR OF YOU, SIDEWAYS ═══
   Held sideways (844 x 390) the window beside the minimap ends a few px
   above your head, and the top bar's growth (v2.3.3765 --bt-bar-grow) put
   it 2 px INTO the space over you in one run of mp-nmlask's step 9 -- the
   camera's lead (BroTown.jsx _camLead, up to ~12 screen px as you walk
   south) moves you that much anyway.  No room above (the top bar) and no
   height to give (its buttons are already under Lantern Slate's 44 px), so
   when it would come down that low it slides LEFT, off the middle of the
   world where you stand, its right edge 36 px left of you (your 15 px half
   width, the lead, a gap).  A tall world (a phone upright, a computer)
   never comes near: the window is far above you there. */
function clearOfYou(p, f) {
  let c = null;
  try {
    const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('.brotown-wrap canvas');
    c = cv ? cv.getBoundingClientRect() : null;
  } catch (e) { c = null; }
  if (!c || !(c.width > 0 && c.height > 0)) return p;
  const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  if (p.top + CARD_H <= cy - 70) return p;          /* your head ~50 px, the lead ~12, a gap */
  if (p.left >= cx + 36 || p.left + p.w <= cx - 36) return p;
  const left = Math.round(cx - 36 - p.w);
  if (left < f.left + 8) return p;                   /* no room: as before */
  return Object.assign({}, p, { left, offYou: true });
}
/* ...moved down under any of TOP_CARDS it would cover */
function clearOfTopCards(p) {
  let top = p.top, stacked = false;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const sel of TOP_CARDS) {
      let q = null;
      try { const n = document.querySelector(sel); q = n ? n.getBoundingClientRect() : null; } catch (e) { q = null; }
      if (!q || !(q.width > 0 && q.height > 0)) continue;
      if (!(q.right <= p.left || q.left >= p.left + p.w || q.bottom <= top || q.top >= top + CARD_H)) {
        top = Math.round(q.bottom + 8);
        moved = stacked = true;
      }
    }
    if (!moved) break;
  }
  return stacked ? Object.assign({}, p, { top, stacked: true }) : p;
}
const samePlace = (a, b) => !!a && !!b && a.top === b.top && a.left === b.left && a.w === b.w;

export default function NmlAskCard({ stateRef }) {
  const [ask, setAsk] = useState(() => nmlAskCurrent());
  const [place, setPlace] = useState(null);
  /* v2.3.3528: hitting back (see the header) -- read live by the clock below,
     for THIS window only (a new window starts from its own `back`, so one of
     the other kind never shows for a frame) */
  const [liveBack, setLiveBack] = useState(null);   /* { ask, v } */
  useEffect(() => nmlAskSubscribe(() => setAsk(nmlAskCurrent())), []);
  useEffect(() => {
    if (!ask) return undefined;
    let until = Date.now() + nmlAskMs();
    let at = cardPlace(true);
    setPlace(at);
    const t = setInterval(() => {
      const S = stateRef && stateRef.current;
      const now = Date.now();
      if (infoPopupBus.isOpen()) until = Math.max(until, now + 4000);
      let ok = false;
      /* v2.3.3770: a locked window stays while the rest of the rule holds */
      try { ok = ask.locked ? nmlCanAttack(S, ask.id, true) : nmlCanAttack(S, ask.id); } catch (e) { ok = false; }
      if (ask.demo) { ok = true; until = now + 60000; }   /* v2.3.4988: the UI review's held stand-in (__btNmlAsk.hold) */
      /* v2.3.3316: with the game's state, so an unanswered window may ask again later */
      if (!ok || now >= until) { nmlAskClose(S); return; }
      /* v2.3.3528: they attacked you while it was up, or your white skull ran out */
      let b = false;
      try { b = nmlHitBack(S, ask.id, now); } catch (e) { b = false; }
      setLiveBack((cur) => (cur && cur.ask === ask && cur.v === b ? cur : { ask, v: b }));
      /* the minimap or the screen moved (a turn of the phone, the band) */
      const nx = cardPlace(true);
      if (!samePlace(nx, at)) { at = nx; setPlace(nx); }
    }, 250);
    return () => clearInterval(t);
  }, [ask, stateRef]);
  if (!ask) return null;
  const S = stateRef && stateRef.current;
  const trades = nmlAskTrades(S, ask);   /* v2.3.4988 */
  const pl = place || cardPlace(true);
  const hasParty = !!(S && S._serverCaps && S._serverCaps.party);
  /* the game's own taps never reach the world from here */
  const stop = (e) => { e.stopPropagation(); };
  const answer = (choice) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    nmlAskAnswer(stateRef && stateRef.current, choice);
  };
  const info = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const St = stateRef && stateRef.current;
    let lvl = 0;
    try { lvl = nmlHere(St); } catch (er) { lvl = 0; }
    openNmlInfo(St, lvl || 1);
  };
  /* v2.3.3528: hitting back says so, with the white skull you carry */
  const back = liveBack && liveBack.ask === ask ? liveBack.v : !!ask.back;
  /* ═══ v2.3.3770: LOCKED OUT FROM THEM ═══  They beat you (nomansland.js
     _nmlLockSet): the window says why and for how long, and its one button
     pops the sword clash with a "?" over your head for them alone, once a
     minute -- nothing else of yours reaches them */
  let lockMin = 0;
  if (ask.locked) { try { lockMin = Math.ceil(nmlLockedOut(S, ask.id) / 60000); } catch (e) { lockMin = 0; } }
  if (ask.locked && lockMin > 0) {
    return createPortal(
      <div data-nml-ask="locked" data-nml-ask-id={ask.id} data-nml-ask-at={pl.at} role="dialog" aria-label={say(SAY, 'nmlAsk.beatYou', { name: ask.name })}
        onPointerDown={stop} onTouchStart={stop} onMouseDown={stop} onClick={stop}
        style={{
          position: 'fixed', left: pl.left, top: pl.top, zIndex: Z_ABOVE_DASH_PROMPT,
          width: pl.w, boxSizing: 'border-box', padding: '8px 8px 8px 10px',
          borderRadius: 12, background: 'rgba(17,25,29,.94)', border: '1px solid rgba(238,242,235,.24)',
          boxShadow: '0 14px 30px rgba(4,7,9,.38)', color: '#F7F2E7', textAlign: 'left',
        }}>
        <div data-nml-ask-name="" style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {say(SAY, 'nmlAsk.beatYouLine', { name: ask.name })}
        </div>
        <div data-nml-ask-locked="" style={{ fontSize: 12, color: '#B9C1BF', marginTop: 2, lineHeight: 1.35 }}>
          {say(SAY, 'nmlAsk.lockedFor', { n: lockMin })}
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <button type="button" data-nml-ask-rematch="" onClick={answer('rematch')} style={Object.assign({}, BTN, SECONDARY)}>{say(SAY, 'nmlAsk.rematch')}</button>
        </div>
      </div>,
      document.body
    );
  }
  const title = say(SAY, back ? 'nmlAsk.hitBack' : 'nmlAsk.attackName', { name: ask.name });
  return createPortal(
    <div data-nml-ask={ask.why} data-nml-ask-id={ask.id} data-nml-ask-at={pl.at} data-nml-ask-stacked={pl.stacked ? '1' : undefined}
      data-nml-ask-back={back ? '1' : undefined} role="dialog" aria-label={title}
      onPointerDown={stop} onTouchStart={stop} onMouseDown={stop} onClick={stop}
      style={{
        position: 'fixed', left: pl.left, top: pl.top, zIndex: Z_ABOVE_DASH_PROMPT,
        width: pl.w, boxSizing: 'border-box', padding: '4px 8px 8px 4px',
        borderRadius: 12, background: 'rgba(17,25,29,.94)', border: '1px solid rgba(238,242,235,.24)',
        boxShadow: '0 14px 30px rgba(4,7,9,.38)', color: '#F7F2E7', textAlign: 'left',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 36 }}>
        <button type="button" data-nml-ask-info="" onClick={info}
          aria-label={back
            ? say(SAY, 'nmlAsk.infoBack')
            : say(SAY, 'nmlAsk.info')}
          style={{
            position: 'relative', flex: 'none', width: 40, height: 36, padding: 0, margin: 0,
            background: 'transparent', border: 0, cursor: 'pointer', touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          <NmlSkull size={22} color={back ? WHITE_SKULL : NML_RED} />
          <span style={{ position: 'absolute', right: 3, top: 2 }}><InfoDot size={13} /></span>
        </button>
        <div data-nml-ask-name="" style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title}
        </div>
        <div style={{ flex: 'none', marginLeft: 6, fontSize: 10, fontWeight: 600, color: '#B9C1BF', fontVariantNumeric: 'tabular-nums' }}>{say(SAY, 'nmlAsk.level', { lv: ask.lv })}</div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 2, paddingLeft: 4 }}>
        <button type="button" data-nml-ask-attack="" onClick={answer('attack')} style={Object.assign({}, BTN, ATTACK)}>{say(SAY, 'nmlAsk.attack')}</button>
        {hasParty && <button type="button" data-nml-ask-party="" onClick={answer('party')} style={Object.assign({}, BTN, SECONDARY)}>{say(SAY, 'nmlAsk.party')}</button>}
        {/* v2.3.4988: the player card's Trade (game/nmlAsk.js nmlTradeOpen) -- on a tap's window, and gone if they turn out to be attacking you */}
        {trades && !back && <button type="button" data-nml-ask-trade="" onClick={answer('trade')} style={Object.assign({}, BTN, SECONDARY)}>{say(SAY, 'nmlAsk.trade')}</button>}
        <button type="button" data-nml-ask-ignore="" onClick={answer('ignore')} style={Object.assign({}, BTN, QUIET)}>{say(SAY, 'nmlAsk.ignore')}</button>
      </div>
      {/* v2.3.3770: you beat them, and they are locked out from you: let them have another go */}
      {ask.lockedIn && (
        <div style={{ display: 'flex', marginTop: 6, paddingLeft: 4 }}>
          <button type="button" data-nml-ask-allow="" onClick={answer('allow')} style={Object.assign({}, BTN, SECONDARY, { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' })}>{say(SAY, 'nmlAsk.allow', { name: ask.name })}</button>
        </div>
      )}
    </div>,
    document.body
  );
}
