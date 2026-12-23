/* ═══ v2.3.6640: A CONTROL'S PLACE IN THE CONTROLLER (card PAD) ═══
 * One shell, each action in its own well (padSkin.js padLayout).
 * The controller's rules are game/padSkin.js's; this is the glue the
 * buttons call, as thumbSpot.js is the arc's: the play column's kept width
 * (playVw: no layout read; TRAPS 214) and the switch (`?padskin=0`, today's
 * look).  A button hands its anchor of today ({ size, right, bottomPx }) and
 * gets back the same shape, moved to its socket, with `face` (the socket's
 * size, what Skin draws), or today's anchor untouched when the controller is
 * off or the control has no socket (it keeps today's place).
 */
import { padOn, padLayout, padSpot, padWidthOf, specialSpot, clearOfTier, padArtSet } from '@/game/padSkin.js';
import { padTray } from '@/game/padTray.js';
import { padTierBus, padButtons } from './padTier.js';
import { sw, swHas } from '@/game/switches.js';
import { twoButtonsLive } from '@/game/latch.js';
import { touchFreeOn } from '@/game/tapJump.js';
import { stickCleanOn } from '@/game/stickShow.js';   /* v2.3.6927 */
import { fineInput } from '@/game/deviceProfile.js';
import { playVw } from '@/ui/mobile/playViewport.js';
import { canvasCssW, watchCanvasCssW } from '@/game/renderRes.js';
import { useState, useEffect, startTransition, useSyncExternalStore } from 'react';
import { bigHudOn, bigAttack, BIG_HUD, padFitOf } from '@/game/bigHud.js';   /* v2.3.6847: Attack about twice as big (card UI4); v2.3.6956 padFitOf: inside its plate */

/* v2.3.6659: bottom controller bar removed by default on mobile (?padskin=1
   opts back in for legacy QA); default touch uses direct gestures + near-hero Shield. */
export function padLive() {
  return swHas('padskin') && padOn(sw('padskin'), fineInput());
}

export function touchFreeLive() {
  return touchFreeOn(padLive(), fineInput(), twoButtonsLive());
}

/** v2.3.6927 (card OG part 39): the clean stick -- in the controller, the
 *  moving stick only under a thumb, at full strength, gone on the lift
 *  (game/stickShow.js; `?stickclean=0` yesterday's 2-s half-strength ghost) */
export function stickCleanLive() {
  return stickCleanOn(padLive(), sw('stickclean'));
}

/** the world's width: the canvas's as resize() last gave it, never wider
 *  than the column.  v2.3.6641 (part 4): it was playVw(), the window's
 *  column, and sideways at 844 under the one band the world is 752 between
 *  two 46 px bars, so the shell ran 92 px past the world's right edge and
 *  the right lobe's buttons (placed from that edge) sat 92 px left of the
 *  wells it drew.  Upright the two are the same width. */
export function padWidth() {
  return padWidthOf(playVw(), canvasCssW());
}

/** v2.3.6641 (part 4): a control in the controller redraws when the world's
 *  width moves (a band folded sideways, a turn): called once, unconditionally,
 *  at the top of each control that asks padNow or padAnchor.  The width is
 *  told, never measured (renderRes.js watchCanvasCssW). */
export function usePadWidth() {
  useSyncExternalStore(padButtons.subscribe, padButtons.get, padButtons.get);
  useSyncExternalStore(padTierBus.subscribe, padTierBus.get, padTierBus.get);
  const st = useState(canvasCssW), w = st[0], setW = st[1];
  useEffect(function () {
    /* told at the top of a frame (resize()): the redraw is a transition, never inside it (CLAUDE.md 7) */
    const told = function (nw) { startTransition(function () { setW(nw); }); };
    if (canvasCssW() !== w) told(canvasCssW());   /* moved between the render and this */
    return watchCanvasCssW(told);
  }, []);   /* subscribed once: `w` is only the first reading */
  return w;
}

/* QA only: the last grown Attack, for mp-bighud (window.__btBigHud, HudArt.jsx) */
let _lastGrow = null;
export function padGrowSeen() { return _lastGrow; }

/** the controller on this screen (padSkin padLayout), or null when off */
export function padNow(isLandscape) {
  if (!padLive()) return null;
  return padFor(isLandscape);
}

function referencePad(isLandscape) {
  const L = padLayout(!!isLandscape, padWidth());
  /* v2.3.6847 (card UI4): the owner, 2026-11-28, "Attack button and HUD need
     to be about twice as big": Attack's well grows towards twice, as far as
     it stays clear of its neighbours (game/bigHud.js bigAttack); every
     control that asks here (its socket, the shell, the coach) sees the same.
     `?bighud=0` today's layout untouched.
     v2.3.6956 (card OG part 36): the owner, 2026-12-02, "Reduce size of
     right controller button / joystick to fit in controller body frame":
     the grown well stays inside the leather of the plate in use (the tray,
     `?padart=0` the steel); `?padfit=0` the growth as before. */
  if (!bigHudOn()) return L;
  const G = bigAttack(L, BIG_HUD.WANT, padFitOf(padArtSet(!sw('padart')), !sw('padfit')));
  _lastGrow = G.grow || null;
  return G;
}

function padFor(isLandscape, mounting, shown = padTierBus.get()) {
  const G = referencePad(isLandscape);
  const visible = padButtons.get();
  return padTray(G, mounting && !visible[mounting] ? { ...visible, [mounting]: 1 } : visible, shown);
}

export function padAnchor(name, isLandscape, today) {
  const L = padLive() && padFor(isLandscape, name);
  const s = L && padSpot(name, L, today && today.size);
  if (!s) return today;
  // v2.3.6654. The height extends both sides of the original aim centre.
  return { size: s.size, height: L.wells[s.well].box.height, right: s.edge, bottomPx: s.bottom, face: s.face, pad: true, well: s.well, dy: s.dy };
}

/** v2.3.6642 (card PAD part 6): Whirlwind's or Shield Bash's place in the
 *  right lobe's tier (padSkin.js specialLayout), `shown` the pair the old
 *  rule shows now; null when the controller is off or that one is not shown
 *  (the caller keeps its old anchor).  { size, right, bottomPx, face, dy } */
export function padSpecialAnchor(kind, isLandscape, shown) {
  const L = padLive() && padFor(isLandscape, null, shown);
  const s = L && specialSpot(kind, L, shown);
  if (!s) return null;
  return { size: s.size, right: s.edge, bottomPx: s.bottom, face: s.face, dy: s.dy, pad: true };
}

/** v2.3.6642: a control with no well kept clear of the right lobe's tier
 *  (padSkin.js clearOfTier); today's anchor untouched with the controller off */
export function padClear(isLandscape, today) {
  const L = padNow(isLandscape);
  return L ? clearOfTier(L, today) : today;
}
