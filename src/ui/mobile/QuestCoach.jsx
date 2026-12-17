import { readSharedValue, writeSharedValue } from '@/networking/rosterCookie.js'; /* v2.3.2765 */
import { coachMayShow, noteCoach, tutorialSkipped, plateUp, noteFirstSteps, noteInTutorial } from '@/ui/onboardingPace.js'; /* v2.3.2766; v2.3.2890 + the skip */
import React from 'react';
import { combatBandTopPx } from '@/ui/panels/ShieldButton.jsx'; /* v2.3.2564: how high the combat band reaches, from the same arithmetic the controls place themselves with */
import { coachClear } from '@/ui/tutorSpot.js';   /* v2.3.6791: the card clear of the controller (card UI3 PR 11; game/tutorClear.js) */
/* v2.3.1797: the special lesson has to know whether the ACTIVE slot holds a
   weapon, which is not "does the player own one" — specialAttack() refuses
   with "No weapon equipped!" when the active slot is empty, and a coach mark
   asking for a gesture the game will refuse is worse than no mark.  Imported
   rather than reimplemented: it is four lines, but they encode the
   ranged/staff fallback to `weapon` and a copy here would drift. */
import { getActiveWeapon } from '@/data/gameSystems.js';
import { prog3FreshLevel } from '@/data/prog3.js'; /* v2.3.3538: a new character's level (1 under one level) */
import { startDeskTeach } from '@/ui/deskTeach.js'; /* v2.3.4343: the first-time teaching a computer player missed */
import { startGuideArrow } from '@/ui/guideArrow.js'; /* v2.3.3925: the big arrow, the first time */
import { mayorScreenRect, canvasPlace } from '@/ui/mayorScreen.js';   /* v2.3.6280: canvasPlace, the canvas's remembered place (`?afterpaint`) */
import { beforeDraw } from '@/game/framePacer.js';   /* v2.3.6280: the coach measures at the top of the game's frame (card HB2 PR 1) */
import { AFTER_PAINT } from '@/ui/afterPaint.js';   /* v2.3.6280: `?afterpaint`, the switch's one reader */
import { onAfterFrame, onDevicePx } from '@/ui/afterFrame.js'; /* v2.3.4360: a mark on something in the world follows it every frame */
import { worldReady } from '@/ui/loadingGate.js'; /* v2.3.4136: no card while a loading screen is up */ /* v2.3.4106: the first steps' step 2 rings him */
import { pointsTipWanted, pointsTipDone, pointsTipWords, pointsWaiting, POINTS_TIP_SNOOZE_AFTER_MS, POINTS_TIP_SNOOZE_MS, POINTS_TIP_MAX_SNOOZES } from '@/game/pointsTips.js'; /* v2.3.3551: the first points, shown */
import { holdDisc, releaseDisc, discSideFor } from '@/game/controlVisibility.js'; /* v2.3.2246 */
import { coachMarkTooBig } from '@/game/coachMarkSize.js'; /* v2.3.4155: the size rule, pure (node tests it), and the minimap's exemption */
/* v2.3.2495: the two facts the dashboard lessons are about -- is the band
   folded, and is the dashboard the thing on screen.  Both are module-scope
   buses already (dashMinBus's own note explains why the fold is not component
   state), so reading them here is the same POLL-THE-STATE rule every other
   lesson in this file follows -- no hook is pushed into the fold button. */
import { dashMinBus } from './dashMinBus.js';
import { dashboardPanelBus } from './dashboardPanelBus.js';
import { oneBroLive, oneBroNavSel } from '../../game/oneBro.js';   /* v2.3.6932: Bro's button now (card OG part 12) */
import { playIsLandscape } from './playViewport.js';
import { fixedBox } from '@/ui/fixedBox.js'; /* v2.3.3470: the layer's own box -- a computer's is the game's column (TRAPS §232) */
import { deskWords } from '@/game/deskWords.js'; /* v2.3.3615: "tap" reads "click" on a computer */
import { deskBigActive } from '@/ui/deskWide.js'; /* v2.3.3687; v2.3.3793: no OPEN chip now, but the coach card's clear-of-the-quest-HUD layout (main) asks it; v2.3.4152: either computer layout */
import { fineInput } from '../../game/deviceProfile.js';   /* v2.3.4804: the device profile */
import { deskFoldStripW } from './sheet/sheetGeometry.js';   /* v2.3.7102: the folded strip (its arrow) or the sideways chip (OPEN) */
import { twoButtonsLive, holdAutoOn } from '@/game/latch.js';   /* v2.3.6544: the two buttons' words, by their one gate (card CT PR 5) */
import { SAY } from '@/data/say/questCoach.js';
import { SAY as GUIDE } from '@/data/say/dashGuide.js';   /* v2.3.6682: the words under the new frame (card UI2-frame PR 2) */
import { say } from '@/game/say.js';
import { bandGripOn } from './dash/bandGripSwitch.js';   /* v2.3.6697: the handle's words only while it is drawn (card UI2-grip) */
import { cornerBox, cornerSpan } from '@/game/hudCorner.js';   /* v2.3.6781: the character HUD and the quest line, one box to keep clear of (v2.3.6790: the HUD alone when the line is gone) */

/* ═══════════════════════════════════════════════════════════════════
   QUEST COACH — the controls are taught by the questline (v2.3.1796)
   ═══════════════════════════════════════════════════════════════════
   Owner: "the controls need to be taught in the quest line by
   highlighting (flashing) the sequence you should be learning for
   equipping items, double tap the left joystick for swapping weapons,
   double tap and hold (maybe text above the right joystick and hold
   for a certain number of seconds while you rotate in a 360 degree
   circle)."
   ...and then (v2.3.1797): "I think mayor bro ought to require you to
   perform your special attack too during the tutorial."

   FIVE lessons, in the order they become usable: gear up, special attack,
   raise the shield, then — once the turn-in pays the bow and the staff —
   three weapons, and cycling between them.

   WHY THIS IS NOT ControlsTutorial.jsx.  That one already exists and is
   a good thing: a five-step guided tour, opened on demand, that dims the
   world and walks you through the HUD with Back/Next.  It is a MANUAL,
   and a manual is read once, before you have anything to use it on — the
   sword and shield are handed over by tut_1, minutes after that tour is
   over.  What the owner is describing is the opposite shape: no dim, no
   buttons, nothing to dismiss, one lesson at a time, appearing at the
   moment the questline has just given you the thing the lesson is about.
   So this overlay never blocks (pointerEvents:'none' throughout, and it
   never covers the control it points at), and it teaches at most one
   gesture at a time.

   HOW A LESSON KNOWS IT IS DONE.  By WATCHING GAME STATE, not by having
   hooks pushed into the gesture handlers.  The double-tap classifier in
   BroTown is 80 lines of tap-vs-drag timing that three separate features
   already read from; threading a "and also tell the coach" callback
   through it would put the tutorial inside the load-bearing path of the
   control itself.  Every lesson here has a state fact that is true only
   after the gesture worked — every weapon slot has been active, S._shieldUp
   went true, S._hasUsedSwipe went true — so the coach polls, and a player who finds
   the gesture some other way (the desktop keys, say) gets credit for it
   just the same.

   Lessons are ordered and shown ONE at a time; a lesson whose target is
   not on screen (the joysticks are display:none on desktop) is SKIPPED
   rather than blocking the ones behind it.  Completion is remembered in
   localStorage — per BROWSER, not per character, which is the right grain:
   the thing being learned is a thumb gesture, and a player who already knows
   how to raise a shield does not need telling again on their second bro.

   z-index 31 puts it above the dashboard and the joystick discs (30).  It
   sits OUTSIDE .brotown-wrap (see the mount site in BroTown.jsx for why it
   has to), which also puts it above the in-wrap modals — so "don't cover the
   quest dialogue" is enforced by the reachability rule below rather than by
   the z-ladder.  */

/* v2.3.6932 (card OG part 12): Bro's button as the page draws it now (oneBro.js oneBroNavSel: the one tab's under
   the former look, else [data-nav="hero"], which the new frame's Menu wears), asked when a step looks for it */
const broNav = () => { let frame = false; try { frame = dashboardPanelBus.frameOn(); } catch (e) { frame = false; } return oneBroNavSel(oneBroLive(frame)); };
const LS_KEY = 'bt_coach_v1';

/* Lantern Slate: brass is focus/selection, and a coach mark IS focus. */
const BRASS = '#D8AA58';
const INK = 'rgba(13,21,26,.92)';

/* The block lesson's two conditions, both of which the owner named. */
/* v2.3.2130: the move lesson's finish line, and the jump it refuses to
   count as walking.  TELEPORT_PX is well above any real per-frame step
   (the bro covers a few px a frame) and well below a zone change, which
   moves him the width of a map. */
const MOVE_PX = 120;
const TELEPORT_PX = 48;

/* v2.3.2242: the block lesson used to demand a 2s hold swept through all 8
   sectors, because the double-tap-and-HOLD + drag-to-steer was the least
   discoverable gesture in the game.  The shield is a TOGGLE BUTTON now
   (ShieldButton.jsx) and points itself at the locked target, so there is
   nothing to sweep and nothing to hold: the lesson is "you found the
   button and raised it".  The old constants are kept as the probe's
   `needMs`/`needSectors` shape (0 / 1) so a reader of __btCoach still
   gets numbers, but only `raised` decides completion. */
const BLOCK_HOLD_MS = 0;
const BLOCK_SECTORS = 1;

function loadDone() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const o = raw ? JSON.parse(raw) : null;
    /* Object.create(null): keys are lesson ids and the file is
       player-writable, so a '__proto__' key must not reach a plain {}
       (CLAUDE.md rule 4). */
    const out = Object.create(null);
    if (o && typeof o === 'object') for (const k of Object.keys(o)) out[k] = !!o[k];
    /* v2.3.2765: plus whatever this player finished on another build's
       origin -- the per-deploy hostname gap (rosterCookie.js) used to re-teach
       every lesson on each fresh preview link */
    for (const k of sharedDone()) out[k] = true;
    return out;
  } catch (_e) { return Object.create(null); }
}
/* The shared copy is a comma list of lesson ids: ids are short words, so the
   whole list is ~150 bytes, and nothing but a-z/A-Z/0-9 is ever read back. */
const SHARED_KEY = 'bt_coach';
function sharedDone() {
  const v = readSharedValue(SHARED_KEY);
  if (!v) return [];
  return v.split(',').filter((k) => /^[A-Za-z0-9]{1,24}$/.test(k) && k !== '__proto__');
}
function saveDone(done) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(Object.assign({}, done))); } catch (_e) {}
  try { writeSharedValue(SHARED_KEY, Object.keys(done).filter((k) => done[k] && /^[A-Za-z0-9]{1,24}$/.test(k)).join(',')); } catch (_e) {}
}

/* ═══ v2.3.2495: NO MARK IS EVER BIGGER THAN A PLAUSIBLE CONTROL ═══
   Owner, of the first two minutes: a screen-sized oval appears after the
   weapon swap.  It was the `blockRanged` lesson measuring its FALLBACK anchor
   `[data-joyzone="R"]` -- the fixed right half of the screen, ~195x600 on a
   phone -- with shape:'circle', so border-radius 50% plus the pulse scale drew
   an oval taller than the viewport.  The fallback is gone (see that lesson),
   but a dropped anchor is not a fix on its own: ANY selector in this file can
   one day resolve to a full-screen layer, and the failure mode is a mark that
   covers the game rather than one that is missing.

   So the rule is stated about the ANSWER rather than about that one selector:
   a coach mark rings a CONTROL, and this UI's controls are small.  The biggest
   thing any lesson legitimately points at is a 108px disc (.bt-rjoy-base), an
   83/98px joystick box, a bag cell, a nav button or a More tile; the bro's own
   tap circle is ~104-130px.  Anything wildly outside that is a mis-measure,
   and a mis-measured mark is worth losing -- the lesson is skipped exactly as
   an unreachable one is (and, unlike v2.3.2306's silent skip, it is COUNTED:
   see `oversize` in the __btCoach probe, so a test can tell "refused because it
   was absurd" from "never lived").

   Circle marks are held to both a size cap and a squareness test, because
   every round control in this UI is square and the joyzone oval failed both.
   Rect marks get a looser cap -- a More tile is a full-width row -- but still
   cannot be a full-height layer.
   v2.3.4155: the numbers and the answer are game/coachMarkSize.js now, where
   node tests them, with the one lesson they never refuse (`noSizeRule`, the
   minimap's: the renderer's own box, never a measurement). */
/* Module scope rather than a ref: there is one coach on screen, and measure()
   is a free function the probe can still report from. */
let _oversize = { n: 0, id: null, w: 0, h: 0 };
/* v2.3.2577: where the finger went down on the coach card, for the tap-vs-drag
   test in _dismiss.  Module scope for the same reason _oversize is, and NOT a
   ref: the card renders after `if (!view) return null`, so a hook declared
   beside it would be a conditional hook.  One coach on screen, one press. */
let _cardPressAt = null;
const CARD_TAP_SLOP_PX = 12;
function _markTooBig(L, r) {
  const vw = (typeof window !== 'undefined' && window.innerWidth) || 390;
  const vh = (typeof window !== 'undefined' && window.innerHeight) || 844;
  const bad = coachMarkTooBig(L, r, vw, vh);   /* v2.3.4155: game/coachMarkSize.js */
  if (bad) _oversize = { n: _oversize.n + 1, id: (L && L.id) || null,
                         w: Math.round(r.width), h: Math.round(r.height) };
  return bad;
}

/* v2.3.3407: is this a mouse-driven browser (game.css's own test) -- asked
   every frame, so the query list is made once */
function _finePointer() { return fineInput(); }   /* v2.3.4804: the device profile */

/* ═══ v2.3.4360: A MARK ON SOMETHING IN THE WORLD FOLLOWS IT EVERY FRAME ═══
 *
 * The owner, 2026-11-10: "the reticle around mayor bro is pretty obnoxious
 * with movement (the frames are gritty)".
 *
 * The first steps ring Mayor Bro himself (lesson `mayor`, a `worldRect`), and
 * he is in the world: on the page he moves whenever the camera does, and he
 * strolls about on his own besides.  The ring and the card over his head are
 * placed by the walk that picks the lesson, ~12 times a second, each a React
 * render -- so they stuttered after him at 12 frames a second over a world
 * drawn at 60.  (The big arrow at him did the same at 4: ui/guideArrow.js.)
 *
 * The walk and its renders are as they were: they say WHERE THE RULES put
 * the ring and the card (`base`: the rect React last drew them for).  What is
 * new is in between: after every frame the game draws (ui/afterFrame.js: the
 * camera that frame was drawn with), both are MOVED by how far he now is from
 * `base`, on whole device pixels as the camera is.
 *   - the ring's HOLDER is moved, not the ring: the ring's own transform is
 *     its pulse (game.css bt-coach-pulse);
 *   - the card is moved by what its own rules would give for that much
 *     movement -- across, kept inside the world's span; up and down, held by
 *     the band's and the bro's clearance and the cap at the top, exactly as
 *     the render below works its `left` and `bottom` out (`k`, noted there)
 *     -- so the next render lands where the card already is;
 *   - nothing is written on a frame he did not move in (a style written
 *     every frame on a layer over the canvas is iPhone's sore spot,
 *     v2.3.1808 below).
 *
 * `f` is the component's record: L the lesson, base the rect React drew for
 * (window px), dx/dy the ring's move, cx/cy the card's, k the card's sums. */
function coachFollow(f, el, card, S) {
  if (!f || !f.L || !f.base || !el) return;
  let wr = null;
  try { wr = f.L.worldRect(S); } catch (_e) { wr = null; }
  if (!wr) return;   /* off the screen: the walk takes the mark down */
  const dx = onDevicePx(wr.left - f.base.left), dy = onDevicePx(wr.top - f.base.top);
  if (dx === f.dx && dy === f.dy) return;
  f.dx = dx; f.dy = dy; f.frames = (f.frames || 0) + 1;
  el.style.transform = (dx || dy) ? 'translate3d(' + dx + 'px,' + dy + 'px,0)' : '';
  const k = f.k;
  if (!card || !k) return;
  const clampX = function (v) { return Math.min(Math.max(k.lo, v), k.hi); };
  const cx = onDevicePx(clampX(k.ideal + dx) - clampX(k.ideal));
  /* above him the card hangs by its `bottom` (a bigger one is higher) */
  const bot = function (top) { return Math.min(Math.max(Math.max(6, k.boxH - (top - k.pad - 10)), k.clear), k.cap); };
  const cy = onDevicePx(k.above ? -(bot(k.top + dy) - bot(k.top)) : dy);
  if (cx === f.cx && cy === f.cy) return;
  f.cx = cx; f.cy = cy;
  card.style.transform = (cx || cy) ? 'translate3d(' + cx + 'px,' + cy + 'px,0)' : '';
}

/* ═══ v2.3.6280: WHAT THE CARD'S PLACE IS WORKED OUT FROM, READ OFF THE PAGE IN ONE PLACE (card HB2 PR 1) ═══
 * The render below placed the ring and the card from the page: the layer's box (fixedBox), the band's height and
 * the world's span (computed styles), the keys strip, the combat band's reach (playIsLandscape measures the shell),
 * the card's own height, the pinned quest card and the minimap's open-map button.  The coach is drawn again with
 * every redraw of the game's page (it is no memo), and each of those reads, coming right after React had changed
 * the page, laid the page out there (`QuestCoach` 37.4 ms on budget-android, docs/plan/census/HB-holds.md row
 * 10).  The same reads are made here, together.  Under `?afterpaint` the render takes them as they were read at the
 * top of the game's last frame (the walk, when it puts a card up, and the frame after every redraw: the
 * component's `askPage`), and is drawn again a frame later only when one of them has changed.
 * `?afterpaint=0`: read in the render, as before. */
function readCoachPage() {
  const p = { box: fixedBox(document.querySelector('[data-coach]')), sheet: 0, wx: 0, pw: 0, fine: false, kb: null,
    bandTop: 0, cardH: 0, qh: null, map: null, err: false };
  const rect = function (n) {
    const q = n && n.getBoundingClientRect();
    return q ? { left: q.left, top: q.top, right: q.right, bottom: q.bottom, width: q.width, height: q.height } : null;
  };
  try {
    const cs = getComputedStyle(document.documentElement);
    p.sheet = parseFloat(cs.getPropertyValue('--sheet-h')) || parseFloat(cs.getPropertyValue('--dash-h')) || 0;
    p.wx = parseFloat(cs.getPropertyValue('--world-x')) || 0;
    p.pw = parseFloat(cs.getPropertyValue('--play-w')) || window.innerWidth;
    p.fine = !!fineInput();
    if (p.fine) {
      const kb = document.querySelector('.bt-kb-hints');
      p.kb = kb && getComputedStyle(kb).display !== 'none' ? rect(kb) : null;
    } else p.bandTop = combatBandTopPx(playIsLandscape());
  } catch (_e) { p.err = true; p.pw = (typeof window !== 'undefined' && window.innerWidth) || 0; }
  try {
    const el = document.querySelector('[data-coach-card]');
    p.cardH = (el && el.offsetHeight) || 0;
    /* v2.3.6781: with the character HUD up, the HUD and the quest line are one box (game/charHud.js charHudSpan: no new read);
       v2.3.6790: without the line (game/hudCorner.js cornerBox) the HUD's own box, never a line that is not there */
    p.qh = cornerSpan(rect(document.querySelector(cornerBox())));
    p.map = rect(document.querySelector('[data-world-map-open]'));
  } catch (_e) { /* none to keep clear of */ }
  return p;
}
/* two readings the card would be placed the same from (half a pixel is no move) */
function samePage(a, b) {
  if (!a || !b) return false;
  const n = function (x, y) { return Math.abs((x || 0) - (y || 0)) < 0.5; };
  const r = function (x, y) {
    if (!x || !y) return !x === !y;
    return n(x.left, y.left) && n(x.top, y.top) && n(x.width, y.width) && n(x.height, y.height);
  };
  return n(a.box.x, b.box.x) && n(a.box.y, b.box.y) && n(a.box.w, b.box.w) && n(a.box.h, b.box.h)
    && n(a.sheet, b.sheet) && n(a.wx, b.wx) && n(a.pw, b.pw) && a.fine === b.fine && a.err === b.err
    && n(a.bandTop, b.bandTop) && n(a.cardH, b.cardH) && r(a.kb, b.kb) && r(a.qh, b.qh) && r(a.map, b.map);
}
/* v2.3.3812's step right of the quest card on a computer playing wide (the layout effect in the component, where
   its notes are), as a function: run in the commit with `?afterpaint=0`, else at the top of the next frame */
function deskStepRight() {
  const el = document.querySelector('[data-coach-card]');
  const qh = document.querySelector(cornerBox());   /* v2.3.6790: the quest card, the line, or the HUD alone (game/hudCorner.js) */
  if (!el || !qh) return;
  const cr = el.getBoundingClientRect(), qr = cornerSpan(qh.getBoundingClientRect());   /* v2.3.6781: the HUD's span */
  if (!(cr.width > 0) || !(qr.width > 0)) return;
  if (!(cr.left < qr.right && cr.right > qr.left && cr.top < qr.bottom && cr.bottom > qr.top)) return;
  const layer = document.querySelector('[data-coach]');
  const lb = layer ? fixedBox(layer) : { x: 0 };
  const cs = getComputedStyle(document.documentElement);
  const wx = parseFloat(cs.getPropertyValue('--world-x')) || 0;
  const pw = parseFloat(cs.getPropertyValue('--play-w')) || window.innerWidth;
  const left = qr.right - lb.x + 8;
  if (left + cr.width <= wx + pw - 8) el.style.left = left + 'px';
}

/* Measure a live control.  A zero-size or missing element yields null and
   its lesson is skipped for this tick — the same degrade-to-fewer-callouts
   rule ControlsTutorial has used since v2.3.1205, and the reason the
   joystick lessons simply do not appear on a desktop pointer. */
function measure(anchors, L, S) {
  /* ═══ v2.3.2306: A LESSON ABOUT SOMETHING THAT IS NOT IN THE DOM ═══
     Every other lesson rings a DOM control. This one rings the PLAYER, who is
     painted on the canvas -- so it brings its own rect instead of a selector.
     Strictly additive: a lesson without worldRect takes the loop below
     unchanged. */
  if (L && typeof L.worldRect === 'function') {
    let wr = null;
    try { wr = L.worldRect(S); } catch (_e) { wr = null; }
    if (wr) {
      /* Reachability is still asked, and still honestly: the touch zones are
         what a finger actually hits over the play field, so they are the
         reach. Without this the lesson would draw over an open modal. */
      const el = document.querySelector(L.reach || 'canvas');
      if (!el) return null;
      const okR = { left: wr.left, top: wr.top, width: wr.width, height: wr.height,
        bottom: wr.top + wr.height };
      if (okR.bottom < 0 || okR.top > window.innerHeight) return null;
      /* v2.3.4106: the minimap is drawn by the renderer, under whatever the
         page lays over its middle: it asks only that no window is up */
      /* v2.3.4106: ...and a body standing half under the minimap (Mayor Bro
         at a computer's spawn, the box being large there) is reached at his
         feet (`reachLow`, the bottom quarter) when his middle is covered */
      const lowR = { left: wr.left, top: wr.top + wr.height * 0.75, width: wr.width, height: wr.height * 0.25 };
      if (L.noReach ? windowUp() : !(reachable(el, okR, L.reach) || (L.reachLow && reachable(el, lowR, L.reach)))) return null;
      if (_markTooBig(L, wr)) return null;   /* v2.3.2495 */
      return { left: wr.left, top: wr.top, width: wr.width, height: wr.height, body: wr.body || (anchors[0] && anchors[0].body) };
    }
    /* v2.3.2306: an anchor-optional lesson degrades to a CARD, not to
       nothing -- ControlsTutorial records losing two steps that way. A null
       rect here means the bro is off screen or the camera is mid-transition,
       which is a frame, not a reason to drop the lesson. */
    if (L.anchorOptional) return { left: 0, top: 0, width: 0, height: 0, body: (anchors[0] && anchors[0].body) };
    return null;
  }
  for (const a of anchors) {
    /* v2.3.3407: on a computer the right button comes back only for a harvest
       (game.css `[data-harvest]`), where its lessons -- "Hold to attack", the
       special's swipe -- would ring a press that harvests.  They never showed
       on a computer before (the button measured 0, above), and still do not. */
    if (_finePointer() && discSideFor(a.sel) === 'R') continue;
    let el = null;
    try { el = document.querySelector(a.sel); } catch (_e) {}
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (!r || r.width < 8 || r.height < 8) continue;
    if (r.bottom < 0 || r.top > window.innerHeight) continue;
    if (!reachable(el, r, a.reach)) continue;
    /* v2.3.2495: `continue`, not `return null` -- an absurd rect is this
       ANCHOR being wrong, so the next one still deserves its turn. */
    if (_markTooBig(L, r)) continue;
    /* v2.3.3551: a body may be worked out when shown (the points lesson says
       how many points are waiting) */
    let body = a.body;
    if (typeof body === 'function') { try { body = body(S); } catch (_e) { body = ''; } }
    return { left: r.left, top: r.top, width: r.width, height: r.height, body: body };
  }
  return null;
}

/* ── CAN A FINGER ACTUALLY REACH IT? ──
   This is the one rule that keeps the coach from covering the game, and it
   replaces what would otherwise be a list of every modal class in the repo
   (a list that goes stale the first time someone adds a panel).

   Since v2.3.1796 the overlay sits OUTSIDE .brotown-wrap, which is what
   makes it visible over the dashboard at all — but that same move puts it
   above the in-wrap modals, and a coach mark stamped across an open quest
   dialogue would be a straight downgrade.  So instead of asking "is a modal
   open", ask the question that actually matters: hit-test the middle of the
   control, and only draw if what answers is the control itself.  Every
   overlay in this UI puts a scrim over the screen (the .bt-inspect panels
   and ItemDetailPopup both do), so every one of them takes the mark down
   automatically, including ones not written yet.

   `reach` exists for the joysticks.  Their discs are pointerEvents:'none'
   by design — the visual is a picture and the touch is caught by the
   full-height [data-joyzone] layer underneath (TouchControls) — so the
   honest answer to "what would a finger hit here" is the zone, not the
   disc, and that still means the control is reachable. */
/* ═══ v2.3.2312: THE HIT-TEST IGNORES THE COACH'S OWN CHROME ═══
   This function is what enforces "a lesson never draws unless the real
   control answers at the anchor point", and until now that property rested
   on the whole overlay being pointerEvents:'none' -- so nothing the coach
   drew could ever answer.  The card is interactive now (see the card), which
   would otherwise let a card overlapping an anchor hit-test as itself and
   silently retire the lesson it belongs to.  That is TRAPS 41 exactly: a
   lesson that measures unreachable is skipped in silence.

   So the question becomes "what answers here, NOT counting the coach", which
   elementsFromPoint can express and elementFromPoint cannot.  The coach root
   carries data-coach, so one closest() per candidate settles it.
   elementFromPoint stays as the fallback: if the plural form is missing the
   old behaviour is exactly what it was. */
function _topBelowCoach(x, y) {
  try {
    if (typeof document.elementsFromPoint === 'function') {
      const stack = document.elementsFromPoint(x, y) || [];
      for (const node of stack) {
        if (!node || (node.closest && node.closest('[data-coach]'))) continue;
        return node;
      }
      return null;
    }
  } catch (_e) { /* fall through to the single-element form */ }
  try { return document.elementFromPoint(x, y); } catch (_e) { return null; }
}

function reachable(el, r, reach) {
  const top = _topBelowCoach(r.left + r.width / 2, r.top + r.height / 2);
  if (!top) return false;
  /* v2.3.2306: `el` is guarded because a world-anchored lesson can call this
     with none. The try/catch above wraps only elementFromPoint, so
     `el.contains` on a null would be a TypeError -- and this function is
     shared by eight working lessons. */
  if (el && (top === el || el.contains(top))) return true;
  if (reach) { try { if (top.closest(reach)) return true; } catch (_e) {} }
  return false;
}

/* ── The questline gate ──
   Only while Mayor Bro's tutorial chain is underway.  Once tut_4 is
   turned in the chain is over ("That's the tour. Everything past here is
   yours to find.") and the coach retires with it. */
function inTutorial(rpg) {
  const q = (rpg && rpg._quests) || null;
  if (!q) return false;
  if (q.tut_4 === 'turnedIn') return false;
  for (const id of ['tut_1', 'tut_2', 'tut_3', 'tut_4']) {
    if (q[id] === 'active' || q[id] === 'turnedIn') return true;
  }
  return false;
}

/* ── Before Mayor Bro has said a word ──
   v2.3.2130.  inTutorial() above is the gate the coach has always used, and
   it answers false for the one player who needs teaching most: someone who
   has just spawned.  A brand-new bro has accepted nothing, so no tut quest
   is 'active', so the coach stayed dark through the entire first minute --
   the minute three of four demo reviewers described as not knowing what to
   do.  (The other two teachers do not cover it either: the §15 step machine
   has been switched off since v2.3.1593 on the owner's instruction, and
   ControlsTutorial only opens from a row in Settings labelled "replay the
   tutorial", which a first-time player has neither seen nor gone looking
   for.)

   So the coach also runs BEFORE the chain starts -- but only for someone it
   could plausibly be about.  Two conditions, and both matter:

     - no tut quest has any record at all.  Once tut_1 is accepted this goes
       false and inTutorial takes over, so the two gates hand off cleanly and
       never overlap; once tut_4 is turned in both are false forever.
     - level 3 or under.  Per-browser completion (LS_KEY) already means a
       returning player is not re-taught, but "returning" is per BROWSER: a
       veteran on a new phone, or after clearing site data, would otherwise
       be told how to walk.  The level is the fact that says who they really
       are. */
function preTutorial(rpg) {
  if (!rpg) return false;
  /* v2.3.3538: "3 or under" was a new character under the sum (1+1+1); a
     new character's level is prog3FreshLevel (1 under one level) */
  if ((rpg.level || 1) > prog3FreshLevel()) return false;
  const q = rpg._quests || null;
  if (!q) return true;
  for (const id of ['tut_1', 'tut_2', 'tut_3', 'tut_4']) if (q[id]) return false;
  return true;
}

/* ── IS THE DASHBOARD ACTUALLY ON SCREEN? ──
   v2.3.2495.  The finish line for both dashboard lessons below, and it has to
   be asked per ORIENTATION because the resting state means opposite things:
   in portrait `bar` mode IS the dashboard (the three-column band -- BAG /
   EQUIPPED / COMBAT -- is what rest draws, NavRail's `atRest` lights the
   Dashboard button for exactly that reason), while sideways rest is the WORLD
   with a single chip on it and the dashboard is a column you open
   (v2.3.2176: "minimized means minimized").  A single mode test would have
   credited every landscape player the instant the lesson armed. */
function _dashShowing() {
  try {
    if (dashMinBus.min) return false;
    const st = dashboardPanelBus.state || {};
    if (playIsLandscape()) {
      return st.mode === 'expanded' && dashboardPanelBus.root() === 'dashboard';
    }
    return st.mode === 'bar' || dashboardPanelBus.root() === 'dashboard';
  } catch (_e) { return false; }
}

/* ═══ v2.3.4106: THE FIRST STEPS -- FIVE, AND NOTHING MORE ═══
   The owner, 2026-11-03: "First sequence of events when first creating
   character should be welcome to Brotown, talk to mayor bro, equip weapons,
   see minimap with star marker and quest progress in top left pill. Don't
   include the non-essential stuff anymore like tap to talk etc".
   So a brand-new character's first minutes are exactly these, in order, each
   once:
     1. WELCOME, BroTown -- the plate (game/welcomeBanner.js);
     2. `mayor`     -- talk to Mayor Bro (and the big arrow, guideArrow.js);
     3. `equip`     -- the sword and shield on (the glow, gearFlash.js, and
                       the arrow);
     4. `minimap`   -- the map and its gold star;
     5. `questPill` -- the quest card at the top left.
   Every other lesson of the first minutes is RETIRED below (kept, with its
   history, but never walked): the fold-and-OPEN ring, drag to move, the
   reward's way to the bag, the bow and staff, swapping, the guard, attack,
   the special, and tap yourself to chat.  The first points (`points`, a
   level-up's) are a later moment and stay; the Login Key (`passkey`) waits
   until the five are done and the first quest is handed in.
   The five follow each other with a breath (FIRST_STEP_GAP_MS), not the
   20 s between other cards (onboardingPace.js, v2.3.2888): the player is
   doing each one, and a step that waited 20 s would leave them stood still.
   The two last are one line each and go by themselves (FIRST_INFO_MS) or on
   a tap. */
const FIRST_STEPS = ['mayor', 'equip', 'minimap', 'questPill'];
const RETIRED = new Set(['openDash', 'move', 'dashAfterTurnIn', 'equipAll', 'cycle', 'blockRanged', 'attack', 'special', 'chatTap']);
const FIRST_STEP_GAP_MS = 1500;
const FIRST_INFO_MS = 7000;
/* is the first quest's gear on (a weapon and the shield)? */
function firstGearOn(rpg) {
  return !!rpg && !!rpg.shield && !!(rpg.weapon || rpg.rangedWeapon || rpg.staffWeapon);
}
/* the Wheel's minimap box on the page (wheelMinimap.js publishes it), or null */
function minimapScreenRect() {
  try {
    const m = typeof window !== 'undefined' ? window.__btWheelMini : null;
    if (!m || !(m.w > 0) || !(m.h > 0)) return null;
    return { left: m.left, top: m.top, width: m.w, height: m.h };
  } catch (_e) { return null; }
}
/* a window over the world (a building, a dialogue, the quest offer, the
   world map): an info step waits for it to go */
function windowUp() {
  try { return !!document.querySelector('[data-building-panel], .bt-npcdlg-name, .bt-qoffer, [data-world-map], .bt-inspect-card'); }
  catch (_e) { return false; }
}

/* ── The lessons ──
   `live(rpg)`  — is there anything to teach right now?
   `done(rpg)`  — has the player done it? (checked before `live`, so a
                  player who already knows the gesture is never nagged)
   `anchors`    — live-DOM targets, first REACHABLE one wins, each with the
                  wording that fits what it is pointing at. */
/* ═══ v2.3.6544: THE TWO BUTTONS' WORDS (`?manual=5`, card CT PR 5) ═══
   On a touch screen in the two buttons the stick turns before it walks,
   Attack is a latch and the specials are buttons that come with the sight:
   the move, attack and special lessons say so; every other device and mode
   reads the words it always did. */
const MOVE_BODY = function () { return twoButtonsLive() ? say(SAY, 'questCoach.moveTwo') : 'Drag to move.'; };
const ATTACK_BODY = function () { return twoButtonsLive() ? say(SAY, holdAutoOn() ? 'questCoach.attackHold' : 'questCoach.attackTwo') : 'Hold to attack the nearest enemy.'; };   /* v2.3.6548: tap and hold (card CT part 15) */
const SPECIAL_BODY = function () { return twoButtonsLive() ? say(SAY, 'questCoach.specialTwo') : 'A quick swipe on the Attack button.'; };

const LESSONS = [
  {
    /* ═══ v2.3.2495: THE FIRST JOIN STARTS WITH THE WORLD, NOT THE BAND ═══
       Owner: on the first join after making a character the dashboard should
       start FOLDED, with an attention ring on the fold chip, and the tutorial
       then resumes.

       Two halves, and only one of them is here.  The FOLD itself is a one-shot
       in the frame loop below (it needs `rpg`, which a lesson's `live` gets but
       cannot act on).  This is the ring: the chip is the only control left on
       the band when it is folded, and a band that folded itself without saying
       how to get it back would be the exact trap dashMinBus's own note guards
       against -- "navigation cannot hide with the thing it escapes".

       FIRST IN THE ARRAY because the marks show one at a time in order, so
       position is what makes the rest of the tutorial wait: `move` and
       everything behind it resume the moment this one is answered.  It cannot
       strand anybody -- a lesson that fails to measure is SKIPPED rather than
       blocking (the file's degrade rule), and this one stops measuring the
       instant the band is open because the selector carries the folded state.

       THE SELECTOR CARRIES THE STATE ON PURPOSE.  `[data-dash-fold="min"]`
       matches only while folded; the same chip is `="open"` once it is not.
       So the mark cannot survive the tap that answers it even for the 80ms
       until the tracker notices, and the two anchors are simply the portrait
       chip (a word pill reading OPEN, v2.3.2266) and the landscape one (the
       34px chip, v2.3.2171).  Untransformed, both -- TRAPS 65 does not bite
       here. */
    id: 'openDash',
    shape: 'rect',
    anchors: [
      { sel: '[data-dash-fold="min"]', reach: '[data-dash-fold]',
        /* v2.3.6697: the handle is gone (card UI2-grip; `?bandgrip=1` brings it back):
           its words only while it is drawn, else the sideways lesson's own "Open your dashboard" */
        body: function () { return bandGripOn() ? 'Your bag, your gear and your stats live down here. Tap the handle.' : 'Your bag, your gear and your stats live down here. Open your dashboard.'; } },   /* v2.3.4172: the grip replaced OPEN */
      { sel: '[data-land-fold="min"]', reach: '[data-land-fold], [data-desk-foldstrip]',
        /* v2.3.3793: an arrow both ways now -- a phone on its side its chip,
           a computer the folded strip's arrow (BottomDashboard; the owner
           took OPEN off a computer: "the arrow takes the place of that").
           The arrow lets a click through to its strip (pointer-events none,
           the strip is the button), so on a computer the reach check finds
           the STRIP under the arrow's middle: every lesson ringing the fold
           reaches it too ([data-desk-foldstrip]), or TRAPS 41 skips the
           lesson in silence (the 2026-10-29 review) */
        /* v2.3.7102 (card OG): the words name the face it rings -- a computer
           playing wide, the folded strip's drawn arrow ("Click the arrow.",
           deskWords); a phone on its side, the chip that has read OPEN since
           v2.3.4172, which said "Tap the arrow." beside it (sitting 81) */
        body: function () { return 'Your bag, your gear and your stats live in here. ' + (deskFoldStripW() ? 'Tap the arrow.' : 'Tap OPEN.'); } },
    ],
    label: 'Your dashboard',
    live: function (rpg) { return preTutorial(rpg); },
    done: null,     /* watched live -- see the fold tracker below */
  },
  {
    /* ═══ v2.3.2130: DRAG TO MOVE ═══
       The most basic control in the game, and until now it was taught in
       exactly one place: ControlsTutorial's first step, behind Settings.
       It goes first because it is first -- a player who cannot move cannot
       reach Mayor Bro, and every lesson below assumes they got to him.

       ═══ LIVE ONLY BEFORE THE CHAIN, AND THAT IS LOAD-BEARING ═══
       The first cut had `live` return true unconditionally -- there is no
       state that makes walking unavailable, so there seemed to be no gate
       to write.  That was wrong, and mp-questcoach caught it with 23
       failures: lessons are shown ONE at a time in order, and an unfinished
       lesson at the head of the queue blocks every lesson behind it.  A
       `move` mark that had not yet been satisfied sat on top of the gear
       lesson, the special, the block and the cycle -- the entire questline
       curriculum, held hostage by a hint about walking.

       (The file's own degrade rule normally prevents exactly this: a lesson
       whose anchor cannot be measured is SKIPPED rather than blocking, which
       is why the joystick lessons cause no trouble on desktop.  But this
       one's anchor measures fine on a phone.  It was on screen, so it
       blocked.)

       Scoping it to preTutorial fixes that at the root instead of adding a
       "non-blocking" flag for one lesson: this exists to cover the walk from
       the spawn point to Mayor Bro, so accepting his first quest IS the
       lesson being over -- you demonstrably got there.  From that moment
       preTutorial is false forever, the mark can never return, and the
       questline lessons own the queue exactly as they did before.

       On desktop the joystick is display:none, measure() returns null, and
       the degrade rule skips this one as well.

       Anchored on the same zone the cycle lesson uses, with the same
       `reach` escape: the disc is pointerEvents:'none' and the finger is
       caught by the full-height [data-joyzone] layer underneath. */
    id: 'move',
    shape: 'circle',
    anchors: [{ sel: '.bt-joystick-zone', reach: '[data-joyzone="L"]',
                body: MOVE_BODY }],
    label: 'Move',
    live: function (rpg) { return preTutorial(rpg); },
    done: null,     /* watched live -- see the walked tracker below */
  },
  {
    /* ═══ v2.3.4106: THE FIRST STEPS, STEP 2 -- TALK TO MAYOR BRO ═══
       The owner, 2026-11-03: "First sequence of events when first creating
       character should be welcome to Brotown, talk to mayor bro, equip
       weapons, see minimap with star marker and quest progress in top left
       pill. Don't include the non-essential stuff anymore like tap to talk
       etc".  FIRST_STEPS below is that sequence; this is its second step,
       after the WELCOME plate (game/welcomeBanner.js).  It rings Mayor Bro
       himself (a world rect, as chatTap rang the bro), and the big arrow
       points at him too (ui/guideArrow.js, its `mayor` lesson).  Done the
       moment his dialogue is open (the tracker below), or once the first
       quest has any record (he was talked to on another device). */
    id: 'mayor',
    shape: 'rect',
    firstStep: true,
    anchors: [{ body: 'He has your first quest.' }],
    worldRect: function (S) { return mayorScreenRect(S); },
    /* a finger over the play field lands on the touch zones; a mouse on the
       canvas -- either is the honest reach (no modal over him) */
    reach: '[data-joyzone], canvas',
    reachLow: true,
    label: 'Talk to Mayor Bro',
    live: function (rpg, S) { return preTutorial(rpg) && !!mayorScreenRect(S); },
    done: function (rpg) { const q = (rpg && rpg._quests) || {}; return !!q.tut_1; },
  },
  {
    id: 'equip',
    shape: 'rect',
    /* Two anchors, and the copy follows whichever one is on screen — on a
       phone the bag grid is already sitting on the dashboard, so the usual
       answer is the ITEM, and telling a player to "open your bag" while the
       item is visible in front of them is worse than saying nothing.
       (Those two selectors were also what ControlsTutorial's own bag step
       pointed at, and neither is in the DOM — nothing passes BottomDashboard's
       `tut` prop, and the nav moved to .bt-navrail.  Its five-step tour had
       been running as three.  Fixed in v2.3.1803 and pinned by
       tools/qa/mp/mp-ctltut.mjs; noted here because this is where it was
       found, and because the dead names are still tempting.) */
    anchors: [
      /* v2.3.3481: the 2026-10-19 UI review -- "Tap it" named one item while
         the first quest's sword AND shield both glow (gearFlash.js), and this
         lesson ends only when a weapon and a shield are both worn: "each". */
      { sel: '[data-tut="coach-gear"]', body: 'Tap each glowing item, then Equip.' },
      /* ═══ v2.3.2495: THE FALLBACK POINTED AT A BUTTON THAT NO LONGER EXISTS ═══
         `.bt-navrail [aria-label="Bag"]` has matched nothing since v2.3.1654
         took Bag out of the rail (the rail is Dashboard / Character / Quests /
         Skills / More), so whenever the bag cell was not on screen this lesson
         measured nothing and was skipped in silence -- the dead-name trap this
         file's own comment two lines up warns about, still live two lines
         down.  It matters more now that a first join starts FOLDED: with the
         band folded the cell is not rendered at all, so the fallback IS the
         path.  The fold chip is the honest answer -- it is what reveals the
         bag -- and its selector carries the folded state, so it only ever
         measures when that is really the problem. */
      { sel: '[data-dash-fold="min"]', reach: '[data-dash-fold]',
        body: 'Open your dashboard and equip your gear.' },
      { sel: '[data-land-fold="min"]', reach: '[data-land-fold], [data-desk-foldstrip]',
        body: 'Open your dashboard and equip your gear.' },
    ],
    label: 'Gear up',
    /* tut_1 hands over a Copper Great Sword and a Pine Shield.  They land
       in the STASHES, not in your hands — which is the whole reason this
       lesson exists: a player who never opens the bag fights the starting
       quest bare-handed and has no idea why. */
    live: function (rpg) {
      return (rpg.weaponStash || []).length > 0 || (rpg.shieldStash || []).length > 0;
    },
    done: function (rpg) {
      return !!rpg.shield && !!(rpg.weapon || rpg.rangedWeapon || rpg.staffWeapon);
    },
  },
  {
    /* ═══ v2.3.4106: THE FIRST STEPS, STEP 4 -- THE MINIMAP AND ITS STAR ═══
       Right after the gear is on (step 3, `equip`): the box at the top
       right, and the gold star on it that marks where the quest leads (the
       big star of ui/starCue.js has already flown onto it).  The box is
       drawn by the renderer, so it brings its own rect: the minimap
       publishes its place as window.__btWheelMini.  One line, then it goes:
       a tap on the card, or FIRST_INFO_MS on screen (the tracker below). */
    id: 'minimap',
    shape: 'rect',
    firstStep: true,
    info: true,
    anchors: [{ body: 'Your map. The gold star is where your quest leads.' }],
    worldRect: function () { return minimapScreenRect(); },
    noReach: true,
    /* ═══ v2.3.4155: NEVER REFUSED FOR ITS SIZE ═══
       The v2.3.2495 rule (game/coachMarkSize.js) refuses a mark taller than
       0.35 of the window, as a selector gone wrong.  This box is no selector:
       the renderer publishes it.  But 264 px (a computer's side column,
       `oneband=0`) is more than that on a window 754 px tall or less (a
       1366 x 768 laptop's, less the browser's bars), and 132 (everywhere
       else) at 377 or less, a phone on its side in Safari, so this card was
       refused on every tick and the quest card and the Login Key, which wait
       for it, never came (the state-machine sweep, V15 M1-1).  This lesson
       alone: the Mayor's world rect is worked out from the camera, and keeps
       the rule. */
    noSizeRule: true,
    label: 'Your map',
    live: function (rpg) { return inTutorial(rpg) && firstGearOn(rpg); },
    done: null,     /* shown, then timed -- see the info tracker below */
  },
  {
    /* ═══ v2.3.4106: THE FIRST STEPS, STEP 5 -- THE QUEST CARD ═══
       The card at the top left (ui/QuestCard.jsx, [data-quest-hud]): the
       quest and how far along it is.  The last of the five; nothing of the
       first sequence comes after it.  One line, then it goes, as the map's. */
    id: 'questPill',
    shape: 'rect',
    firstStep: true,
    info: true,
    anchors: [{ sel: '[data-quest-hud]', reach: '[data-quest-hud]',
                body: 'Your quest, and how far along you are.' },
              /* v2.3.6790 (card UI3 PR 10): with the character HUD alone in the top left (no quest card drawn: game/hudCorner.js)
                 the Menu button, where the Quests door and its ready dot are; never unreachable, so the Login Key still comes */
              /* v2.3.6932 (card OG part 12): Bro's button as it is now (the one tab's, or the Menu under the frame) */
              { get sel() { return broNav(); }, get reach() { return broNav(); }, body: say(SAY, 'questCoach.questsMenu') }],
    label: 'Your quest',
    live: function (rpg) { return inTutorial(rpg) && firstGearOn(rpg); },
    done: null,     /* shown, then timed -- see the info tracker below */
  },
  {
    /* ═══ v2.3.2495: AFTER THE TURN-IN, SAY WHERE THE REWARD WENT ═══
       Owner: once tut_1 is turned in, highlight the Dashboard nav button -- or
       the fold chip if the dashboard is folded.

       The reward for tut_1 is a bow and a staff, and they land in the STASHES
       rather than in your hands (quest_reward_stashed).  The lesson right
       behind this one, `equipAll`, rings the bag CELL -- which is only on
       screen if the player is already looking at the dashboard.  So this is
       the step before it: get them to the screen the reward is on, then the
       next mark points at the reward.

       THE ANCHOR ORDER IS THE OWNER'S "or".  `[data-dash-fold="min"]` matches
       only while the band is folded, so a folded dashboard rings the chip that
       opens it and an open one falls through to the rail's Dashboard button
       (`[data-nav="dashboard"]`, NavRail) -- one lesson, and the DOM decides
       which control is the right thing to point at.

       ARMED, not evaluated as a `done()`.  A `done()` runs for every lesson on
       every tick regardless of `live`, so it would have written this one
       finished-forever the first time anybody glanced at the dashboard, hours
       before the turn-in it is about -- v2.3.1809's cycle bug exactly.  It is
       armed when it first goes LIVE and credited from that moment on (see the
       tracker below), which also means a player who already has the dashboard
       in front of them is credited instantly and never shown a mark pointing
       at what they are looking at. */
    id: 'dashAfterTurnIn',
    shape: 'rect',
    anchors: [
      { sel: '[data-dash-fold="min"]', reach: '[data-dash-fold]',
        body: function () { return bandGripOn() ? 'Mayor Bro paid you in gear. Tap the handle to find it.' : 'Mayor Bro paid you in gear. Open the dashboard to find it.'; } },   /* v2.3.4172; v2.3.6697: the handle's words only while it is drawn */
      { sel: '[data-land-fold="min"]', reach: '[data-land-fold], [data-desk-foldstrip]',
        body: 'Mayor Bro paid you in gear. Open the dashboard to find it.' },
      /* v2.3.6682 (card UI2-frame PR 2): under the new frame, the control that leads to Gear (its button, or the Menu root's "‹ Gear") */
      { sel: '[data-dash-ctl][data-nav="dashboard"]', reach: '[data-dash-ctl][data-nav="dashboard"]',
        body: function () { return say(GUIDE, 'dashGuide.rewardGear'); } },
      { sel: '[data-nav="dashboard"]', reach: '[data-nav="dashboard"]',
        body: 'Mayor Bro paid you in gear. Tap Dashboard to find it.' },
    ],
    label: 'Your reward',
    /* The same `tut_1 === 'turnedIn'` gate equipAll uses, and the same stash
       test, so the two cannot disagree about when the weapons arrived -- and
       once they are equipped there is nothing to go and look at. */
    live: function (rpg) {
      const q = rpg._quests || {};
      if (q.tut_1 !== 'turnedIn') return false;
      return (rpg.weaponStash || []).length > 0;
    },
    done: null,     /* watched live -- see the dashboard tracker below */
  },
  {
    /* ═══ v2.3.1801: THE TURN-IN HANDS YOU TWO MORE WEAPONS ═══
       Owner: "When player turns in quest and receives bow and staff there
       should be a tutorial requiring you equip them all and double tap the
       left joystick to swap through the weapons and just a little message to
       use what you like best."
       Two lessons, because it is two things: put them ON, then learn the
       gesture that moves between them.  This is the first half. */
    id: 'equipAll',
    shape: 'rect',
    anchors: [
      { sel: '[data-tut="coach-gear"]', body: 'Equip the bow and the staff too.' },
      /* v2.3.2495: same dead `aria-label="Bag"` fallback as the gear lesson,
         replaced the same way -- see the note there. */
      { sel: '[data-dash-fold="min"]', reach: '[data-dash-fold]',
        body: 'Open your dashboard — equip the bow and the staff.' },
      { sel: '[data-land-fold="min"]', reach: '[data-land-fold], [data-desk-foldstrip]',
        body: 'Open your dashboard — equip the bow and the staff.' },
    ],
    label: 'Three weapons',
    /* Only after the turn-in that pays them.  Before that a leftover in the
       stash is just a spare, and "equip them all" would be nonsense. */
    live: function (rpg) {
      const q = rpg._quests || {};
      if (q.tut_1 !== 'turnedIn') return false;
      return (rpg.weaponStash || []).length > 0;
    },
    done: function (rpg) {
      return !!rpg.weapon && !!rpg.rangedWeapon && !!rpg.staffWeapon;
    },
  },
  {
    /* The second half: the gesture, and the point of it.
       This REPLACES v2.3.1796's `swap`, which finished on a single change of
       slot.  One swap teaches that the gesture exists; the owner is asking for
       something else — that the player go round all three and pick.  So it is
       not done until every slot has been active, and the copy says why you
       would bother. */
    id: 'cycle',
    shape: 'circle',
    anchors: [{ sel: '.bt-joystick-zone', reach: '[data-joyzone="L"]',
                body: 'Double-tap to cycle. Use whichever you like best.' }],
    label: 'Swap weapons',
    /* Nothing to cycle BETWEEN until the second weapon is in hand, which is
       the beat Mayor Bro hands the bow over on.  He USED to add "Double-tap
       the LEFT joystick to switch weapons" there; v2.3.1831 removed it as
       duplicate teaching, so this mark is now the only place the gesture is
       taught and its copy has to carry it alone. */
    live: function (rpg) {
      return !!rpg.weapon && !!(rpg.rangedWeapon || rpg.staffWeapon);
    },
    done: null,     /* watched live — see the activeSlot tracker below */
  },
  /* ═══ v2.3.2269: THE GUARD LESSON MOVES TO THE WEAPONS BEAT ═══
     Owner: "Move the tutorial bit about raising the shield and alter it so
     that it talks about the new controls (BOW and STAFF only).  It would make
     perfect sense to have this portion right after turning in the first quest
     to be seated with the bow and staff."

     It sat after `special` and taught the melee ShieldButton.  It teaches the
     new bow/staff double-tap now (BroTown handleRBtnPress, v2.3.2269), so it
     has to come after the player HAS a bow or a staff -- otherwise it is a mark
     for a gesture the game would refuse, which this file already holds is worse
     than no mark at all (see the `attack` lesson's gate).

     PLACED HERE RATHER THAN GATED LATER.  Lessons show one at a time in array
     order among those that are live, so position and gate together decide when
     it appears: sitting after `cycle` it cannot jump ahead of the weapons, and
     `attack`/`special` -- live from the first sword, long before the turn-in --
     have already had their turn by then.  The result is exactly the beat asked
     for: turn in tut_1, equip the bow and staff, learn to cycle, learn to
     guard.

     THE ID CHANGED, and that is the point of changing it.  Completion is
     remembered per browser under `bt_coach_v1`, so anyone who finished the old
     melee `block` lesson would never be shown this one -- and this is a
     different gesture on a different weapon, not a rewording.  A new id is the
     cheapest way to say so; bumping LS_KEY was the alternative and it would
     have re-taught every lesson in the game to every existing player. */
  {
    id: 'blockRanged',
    shape: 'circle',
    /* ═══ v2.3.2576: THE LESSON TAUGHT A GESTURE THAT NO LONGER EXISTS ═══
       This said "double-tap Attack to raise your shield" and rang the ATTACK
       disc for it, from v2.3.2269 until now.  It has been wrong since
       v2.3.2472, which gave bow and staff the shield BUTTON back (owner
       decision D8) and retired the double-tap-and-HOLD guard it replaced; the
       owner then took the freed double tap off the right control entirely at
       v2.3.2542 ("weapon swapping goes back to the LEFT joystick only").  So
       for 100+ versions a brand-new player on a phone was being told to make a
       pair of taps that this build classifies as nothing at all -- two ordinary
       swings -- while the mark pointed at the wrong control to make them on.

       THE COPY AND THE ANCHOR MOVE TOGETHER, because either one alone still
       lies: naming the Block button while ringing the attack disc is the same
       bug with better words.  Both now name the control that actually raises
       the guard (ShieldButton.jsx, `[data-shield]`, one tap -- shieldToggle's
       `shieldButtonLive` has had no `activeSlot` read since v2.3.2472, so the
       button is there for bow and staff exactly as it is for melee).

       NO POSITION IN THE COPY, DELIBERATELY.  The button has moved three times
       in a month (under the disc, level with its centre at D9, diagonal
       bottom-left at v2.3.2562) and is being moved again as this ships.  "The
       Block button" survives a layout change; "bottom-left" does not.

       AND THIS IS NOT THE GESTURE COMING BACK.  TRAPS §78 is explicit that the
       right control's unbound pair of taps must stay unbound -- the fix is the
       tutorial learning what the game does, not the game re-growing the
       gesture.  Nothing in BroTown.jsx is touched by this change.

       ONE CONSEQUENCE WORTH KNOWING: `[data-shield]` is only on screen when
       there is something to block, so in an empty town this lesson measures
       null and the walk skips it (`if (!rect) continue` below) until the first
       fight -- which is the beat it is about.  That is the file's existing
       "degrade to fewer callouts rather than wrong ones" rule (v2.3.1205)
       doing its job, not a regression. */
    /* ═══ v2.3.2495: THE FALLBACK WAS THE SCREEN-SIZED OVAL ═══
       The comment above has said "needs no fallback" since v2.3.2269 and the
       array carried one anyway: `[data-joyzone="R"]`, the fixed right HALF of
       the screen (position:fixed; right:0; top:0; width:50%; height:100% -
       sheet).  Measured with shape:'circle' that is a ~195x600 rect at
       border-radius 50%, plus the pulse's scale -- the oval the owner sees
       across the play field right after the weapon swap.

       It was reached, not hypothetical: measure() runs BEFORE the disc hold is
       reconciled (the hold block below is at the end of the walk), so on the
       tick this lesson first goes live the disc is still pointerEvents:'none',
       elementsFromPoint answers the zone underneath, anchor #1 fails
       reachable(), and anchor #2 -- the zone -- measures perfectly.

       Dropping it costs nothing the hold does not already cover: v2.3.2246
       takes the disc hold the moment a lesson is found LIVE, so the disc is
       pressable (and so anchor #1 is reachable) from the very next tick, and a
       lesson that measures null for one tick is skipped for one tick.  The
       size guard at the top of this file is the belt to this braces: even if
       some future anchor resolves to a layer this size, it can no longer be
       drawn. */
    anchors: [{ sel: '[data-shield]', reach: '[data-shield]',
                body: 'With the bow or staff out, tap the Block button to raise your shield.' }],
    label: 'Guard with the bow',
    /* Bow or staff IN HAND, a shield to raise, and the turn-in that paid them
       -- the same `tut_1 === 'turnedIn'` gate equipAll uses, so the two cannot
       disagree about when the weapons arrived. */
    live: function (rpg) {
      if (!rpg.shield) return false;
      const q = rpg._quests || {};
      if (q.tut_1 !== 'turnedIn') return false;
      return !!(rpg.rangedWeapon || rpg.staffWeapon);
    },
    done: null,     /* watched live — see the block tracker below */
  },
  {
    /* ═══ v2.3.2130: DRAG TO ATTACK ═══
       The other control nothing teaches.  The coach has taught the SPECIAL
       (a quick swipe) since v2.3.1797 and the BLOCK since v2.3.1796, and
       both sit on the right joystick -- so the ordinary attack, the plainest
       thing that stick does, was the one gesture a player could reach the
       end of the tutorial without ever being shown.  Ordered before the
       special for that reason: swipe-then-hold are variations on a drag, and
       teaching a variation before the thing it varies is backwards.

       GATED ON A WEAPON, and not merely for tidiness: swingAttack() returns
       at `if (!S.rpg.weapon) return` (v2.3.1682, after the owner reported
       "the character can still make an initial swing without a sword"), so
       before the gear lesson is finished this would be asking for a gesture
       the game refuses -- which this file already holds to be worse than no
       mark at all.  getActiveWeapon rather than rpg.weapon so the ranged and
       staff slots count, matching the special's gate exactly. */
    id: 'attack',
    shape: 'circle',
    /* v2.3.2242: the stick is a BUTTON -- hold it, do not drag it. */
    anchors: [{ sel: '.bt-rjoy-base', reach: '.bt-rjoy-base',
                body: ATTACK_BODY },
              { sel: '.bt-rjoy-zone', reach: '.bt-rjoy-base',
                body: ATTACK_BODY }],
    label: 'Attack',
    live: function (rpg) { return !!getActiveWeapon(rpg); },
    done: null,     /* watched live -- see the isSwinging tracker below */
  },
  {
    id: 'special',
    shape: 'circle',
    /* v2.3.2242: same gesture, on the Attack BUTTON now. */
    anchors: [{ sel: '.bt-rjoy-base', reach: '.bt-rjoy-base',
                body: SPECIAL_BODY },
              { sel: '.bt-rjoy-zone', reach: '.bt-rjoy-base',
                body: SPECIAL_BODY }],
    label: 'Special attack',
    /* ═══ v2.3.1797: THE SPECIAL IS PART OF THE TUTORIAL ═══
       Owner: "I think mayor bro ought to require you to perform your special
       attack too during the tutorial."
       It belongs here for the same reason the block does: Mayor Bro's tut_1
       dialogue already teaches it in words ("A quick swipe on the right
       joystick triggers a special attack"), and the words were not enough.
       Ordered BEFORE the block to match the order he says them in, which is
       also the order they become usable — the swipe needs only a weapon in
       hand, so it is available the moment the gear lesson is finished.
       WORDING IS FIXED BY INCIDENT.  v2.3.1681 corrected the dialogue from
       "flick it and let go" after the owner reported it as wrong: the handler
       measures release SPEED, so "a quick swipe" is the gesture.  This line
       says the same thing in the same words on purpose — one string, one
       meaning, in the two places a player meets it. */
    live: function (rpg) { return !!getActiveWeapon(rpg); },
    done: null,     /* watched live — see the _hasUsedSwipe tracker below */
  },
  /* ═══ v2.3.2147: THE TWO THINGS NOBODY IS EVER TOLD ═══
     Owner: "During the first onboarding tutorial maybe after the shield
     rotation help orient players to their pass key. Also that tapping on your
     character (on screen) is how you open the chat menu."

     Both sit AFTER the shield deliberately, in the order asked for: the
     lessons above are how to survive the next minute, and these two are how
     to keep the character and how to talk to anyone -- important, and not
     urgent, which is exactly why they belong last rather than in the middle of
     a fight lesson. */
  {
    /* ═══ v2.3.3551: YOUR FIRST POINTS ═══
       The owner, 2026-10-21: "Leave tips for first natural level up ... Go
       with your guided level up."  At the first level-up a player earns, the
       way to the Points grid, one step at a time -- OPEN, then Character, then
       its Points tab -- and on the grid what the two rows are (the words and
       the rules: game/pointsTips.js).  Done for good when a point is placed.

       ANYTIME: the only lesson that runs past the Mayor's tutorial (the gate
       below), since a first level usually comes around his third quest and
       can come after his fourth.  Out of the tutorial it is the only one
       considered, so no other lesson comes back with it.

       BEFORE chatTap and passkey, which are "important, and not urgent": the
       level-up is the moment.  A tip left on one step for
       POINTS_TIP_SNOOZE_AFTER_MS steps aside for POINTS_TIP_SNOOZE_MS (the
       snooze below), so a player keeping their points for later never holds
       the Login Key lesson back for good.

       Most specific anchor first: the grid's top row (its head cell: the
       whole row is wider than a ring may be), the Points tab, the Character
       button, then the fold chips.  A tap on the card puts it away for good,
       as every lesson's does. */
    id: 'points',
    shape: 'rect',
    anytime: true,
    anchors: [
      { sel: '[data-prog3-band="lane"] [data-prog3-lane]', reach: '[data-prog3-band]',
        body: function (S) { return pointsTipWords('grid', S && S.rpg); } },
      { sel: '[data-section="Build"]', reach: '[data-section="Build"]',
        body: function (S) { return pointsTipWords('tab', S && S.rpg); } },
      /* v2.3.6682 (card UI2-frame PR 2): under the new frame, Bro's tile on the
         Menu's root, then the Menu button (it wears [data-nav="hero"] there) */
      { sel: '[data-dest="hero"]', reach: '[data-dest="hero"]',
        body: function (S) { return say(GUIDE, 'dashGuide.pointsBro', { n: pointsWaiting(S && S.rpg).total }); } },
      { sel: '[data-dash-ctl="menu"]', reach: '[data-dash-ctl="menu"]',
        body: function (S) { return say(GUIDE, 'dashGuide.pointsMenu', { n: pointsWaiting(S && S.rpg).total }); } },
      { get sel() { return broNav(); }, get reach() { return broNav(); },   /* v2.3.6932: Bro's button now */
        body: function (S) { return pointsTipWords('nav', S && S.rpg); } },
      { sel: '[data-dash-fold="min"]', reach: '[data-dash-fold]',
        body: function (S) { return pointsTipWords(bandGripOn() ? 'fold' : 'side', S && S.rpg); } },   /* v2.3.6697: 'fold' says "Tap the handle": only while it is drawn */
      { sel: '[data-land-fold="min"]', reach: '[data-land-fold], [data-desk-foldstrip]',
        body: function (S) { return pointsTipWords('side', S && S.rpg); } },
    ],
    label: 'Level up!',
    /* v2.3.7241: the inline demo and the editor teach this step themselves. */
    live: function (rpg, S) { return !document.querySelector('[data-point-training]') && pointsTipWanted(rpg, S); },
    done: function (rpg) { return pointsTipDone(rpg); },
  },
  {
    /* ═══ v2.3.2306: THE LESSON THAT NEVER DREW ═══
       Owner, twice: "During the tutorial mention that tapping on your
       character allows you to chat with others in the room this is a
       multiplayer server! Show a circle on your character that grows and
       shrinks during that notification."

       The second ask is the tell. A `chat` lesson has existed since v2.3.2147
       and has never appeared on a phone: its anchor was the CANVAS, and
       measure() hit-tests the middle of its anchor -- where a full-height
       [data-joyzone] sits on top. So elementFromPoint answered the zone,
       closest('canvas') was null, and the lesson was silently skipped by the
       degrade-to-nothing rule. It measured only on DESKTOP, where the gesture
       it teaches does not exist at all (openSelfChat is called from the two
       zone releases and nowhere else). That is TRAPS #41, exactly.

       So it rings the bro himself now, via worldRect, and its reach is the
       touch zone -- which is the honest answer to "what would a finger hit
       here" over the play field, and also the honest platform test: no zones,
       no gesture, no lesson.

       Re-id'd from `chat` so the tightened tracker below starts fresh, WITHOUT
       bumping LS_KEY (that would re-teach every lesson to everyone). */
    id: 'chatTap',
    shape: 'circle',
    anchors: [{ body: 'Everyone here is a real player. Tap yourself to say something.' }],
    /* The bro's live screen circle, using the SAME arithmetic isSelfTouch uses
       to decide the tap, inverted. The radius is 52 WORLD px scaled by
       _worldScaleX ON PURPOSE: the ring's size IS the tap target, so pinning
       it to a fixed CSS radius would make the ring lie about where you can
       actually tap. (v2.3.2255's screen-space rule, read the right way round:
       a mark that MEANS a world distance stays in world units.) */
    worldRect: function (S) {
      const P = S && S.player, cam = S && S.camera;
      if (!P || !cam) return null;
      /* v2.3.6280: under `?afterpaint` the canvas's place as mayorScreen.js remembers it (measured again at the
         top of a frame), not measured here: this is asked after every frame the game draws (coachFollow) and in
         the coach's render (broClear) */
      let cr = null;
      if (AFTER_PAINT) cr = canvasPlace();
      else {
        const c = document.querySelector('canvas');
        if (!c) return null;
        cr = c.getBoundingClientRect();
      }
      if (!cr) return null;
      const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
      const cxp = cr.left + (P.x - cam.x) * sx;
      const cyp = cr.top + (P.y - 24 - cam.y) * sy;
      const rad = 52 * sx;
      if (!isFinite(cxp) || !isFinite(cyp) || rad < 4) return null;
      return { left: cxp - rad, top: cyp - rad, width: rad * 2, height: rad * 2 };
    },
    /* The zones are the reach AND the platform test -- see the note above. */
    reach: '[data-joyzone]',
    anchorOptional: true,
    label: 'This is a live server',
    live: function (rpg) { return !!rpg.shield; },
    done: null,     /* watched live -- see the chat tracker below */
  },
  {
    id: 'passkey',
    shape: 'rect',
    /* v2.3.4106: past the first steps and the first hand-in (the walk's gate),
       so `anytime`: it may come after the Mayor's tutorial too */
    anytime: true,
    /* The rail's More button, because it is on screen whatever panel you are
       on; the tile itself is the better ring once More is open, so it is
       listed first and the rail is the fallback -- the same anchor-then-
       fallback shape every step here uses. */
    anchors: [{ sel: '[data-more-tile="account"]', reach: '[data-more-tile="account"]',
                body: 'Your Login Key is the ONLY way back to this character. Open it and save it somewhere.' },
              { sel: '.bt-navrail [aria-label="More"]', reach: '.bt-navrail [aria-label="More"]',
                /* v2.3.4172: the tile is Account now, the key on its page */
                body: 'More > Account. Your Login Key is the only way back to this character — save it somewhere.' },
              /* v2.3.6682 (card UI2-frame PR 2): under the new frame More is gone: Account is a tile
                 under Settings (the hub), Settings a door on the Menu's root, the Menu a button */
              { sel: '[data-dest="account"]', reach: '[data-dest="account"]', body: function () { return say(GUIDE, 'dashGuide.keyAccount'); } },
              { sel: '[data-dest="settings"]', reach: '[data-dest="settings"]', body: function () { return say(GUIDE, 'dashGuide.keySettings'); } },
              { sel: '[data-dash-ctl="menu"]', reach: '[data-dash-ctl="menu"]', body: function () { return say(GUIDE, 'dashGuide.keyMenu'); } }],
    label: 'Save your Login Key',
    /* Gated on having got through the fight lessons: a key is meaningless to
       someone who has not yet decided they want to keep the character, and the
       owner asked for it after the shield. */
    live: function (rpg) { return !!rpg.shield; },
    done: null,     /* watched live — see the passkey tracker below */
  },
];

export function QuestCoach(props) {
  const stateRef = props.stateRef;
  const [view, setView] = React.useState(null);
  /* A ref MIRROR of `view`.  The rAF loop is mounted once and must stay
     mounted, so it cannot read the state variable — its closure would
     hold the first render's `null` forever and re-set the same mark
     twelve times a second. */
  const viewRef = React.useRef(null);
  /* v2.3.2246: which discs this coach is currently holding on screen, so the
     set can be reconciled each tick rather than leaked.  See the hold note in
     the selection loop, and TRAPS §41 for why the hold has to be taken before
     the anchor is measured. */
  const discHoldRef = React.useRef({ id: null, sides: [] });
  /* v2.3.6280: read once, at the mount.  `React.useRef(loadDone())` read localStorage and the shared cookie at EVERY
     render to make a value the ref then threw away (it keeps its first): the coach is drawn again with every redraw
     of the game's page, `QuestCoach > loadDone > sharedDone` 56 ms twice on budget-android (card HB2 PR 1) */
  const doneRef = React.useRef(null);
  if (doneRef.current === null) doneRef.current = loadDone();
  const ringRef = React.useRef(null);
  const arcRef = React.useRef(null);
  /* v2.3.4360: the ring's holder, the card, and what the follow keeps (above) */
  const followElRef = React.useRef(null);
  const cardRef = React.useRef(null);
  const followRef = React.useRef({ L: null, base: null, dx: 0, dy: 0, cx: 0, cy: 0, k: null, frames: 0 });
  /* Gesture trackers.  Refs, not state: they tick every frame and only
     their CROSSING of the finish line is worth a render. */
  /* Object.create(null): keyed by slot name, which is player-influenced data
     (CLAUDE.md rule 4). */
  const seenSlots = React.useRef(Object.create(null));
  /* v2.3.1809: false until the cycle mark is actually on screen.  See the
     tracker — equipping a weapon changes activeSlot, so counting from session
     start credited the player for the previous lesson's equips. */
  const cycleArmed = React.useRef(false);
  /* v2.3.2306: WHEN the chat lesson was first shown, so its tracker can tell a
     tap that answers it from one that happened at any point beforehand. */
  const chatArmed = React.useRef(0);
  /* v2.3.2495: the two dashboard lessons' arm stamps, and the first-join fold.
     `fold` is the one-shot that closed the band -- a REF, so it can only ever
     happen once per mount however many frames run, and a player who opens the
     band straight back up is never folded again. */
  const dashArmed = React.useRef({ open: 0, nav: 0, fold: false });
  const blockRef = React.useRef({ ms: 0, sectors: 0, last: 0 });
  /* v2.3.3551: the points lesson's snooze -- which step it is on, since when,
     and until when it steps aside (POINTS_TIP_SNOOZE_*, game/pointsTips.js) */
  const pointsRef = React.useRef({ body: null, since: 0, until: 0, snoozes: 0 });
  /* v2.3.2130: how far the bro has actually walked, in world px.  A ref for
     the same reason as the others -- it ticks every frame and only its
     crossing of the finish line is worth a render. */
  const walkRef = React.useRef({ x: null, y: null, px: 0 });
  /* v2.3.4106: which info step (the map, the quest card) is up, and since when */
  const infoRef = React.useRef({ id: null, at: 0 });
  /* v2.3.6280: the page as read at the top of the last frame (readCoachPage), whether a reading is asked for, and
     the count that draws the card again when the reading changed (`?afterpaint`) */
  const pageRef = React.useRef(null);
  const pageAskRef = React.useRef(false);
  const [, setPageTurn] = React.useState(0);

  /* v2.3.3925: the big arrow, the first time a weapon is handed over and at
     the first points (ui/guideArrow.js): beside the coach it helps */
  React.useEffect(function () {
    return startDeskTeach(function () { const S = stateRef && stateRef.current; return S && S._rpgFromServer ? S : null; });
  }, []);
  React.useEffect(function () {
    return startGuideArrow(function () { const S = stateRef && stateRef.current; return S && S._rpgFromServer ? S : null; },
      { plateUp: plateUp, skipped: tutorialSkipped });   /* v2.3.4106: the Mayor's arrow after the welcome, never past Skip tutorial */
  }, []);

  React.useEffect(function () {
    let raf = 0, sleepId = 0, tick = 0, stop = false, walkAsked = false;   /* v2.3.6280: walkAsked, the walk waiting for the frame's top; v2.3.7198: sleepId, 500ms idle poll when tutorial is inactive */
    /* The mark's own pulse is time-driven rather than a CSS animation so
       the ring and the progress arc stay in step with one frame's read of
       the game state — see the arc write below. */
    const schedule = function (rpg) {
      if (stop) return;
      if (rpg && !viewRef.current && !discHoldRef.current.sides.length) {
        const skipped = tutorialSkipped();
        const tutNow = !skipped && (inTutorial(rpg) || preTutorial(rpg));
        if (!tutNow) {
          let anyLive = false;
          if (!skipped) {
            const done = doneRef.current;
            const S0 = stateRef && stateRef.current;
            for (const L of LESSONS) {
              if (!L.anytime || done[L.id]) continue;
              if (L.done && L.done(rpg)) continue;
              if (L.live(rpg, S0)) { anyLive = true; break; }
            }
          }
          if (!anyLive) {
            sleepId = setTimeout(step, 500);
            return;
          }
        }
      }
      raf = requestAnimationFrame(step);
    };
    const step = function () {
      if (stop) return;
      raf = 0; sleepId = 0;
      const S = stateRef && stateRef.current;
      const _schedRpg = (S && S._rpgFromServer && S.rpg) || null;
      schedule(_schedRpg);
      /* v2.3.2765: no character until the worker has sent it.  Before the
         first player_state S.rpg is a cache or a blank level-1 default, and
         the blank passes preTutorial -- which folded a returning player's
         dashboard and re-taught them to walk (wsClient _rpgFromServer). */
      const rpg = (S && S._rpgFromServer && S.rpg) || null;
      const now = Date.now();
      const done = doneRef.current;

      /* ── watch for the gestures, every frame, regardless of what is on
         screen: credit is for DOING it, not for doing it while being
         asked to. ── */
      if (rpg) {
        /* v2.3.1801: every slot the player has been in, not "has it changed".
           The owner asked for a cycle THROUGH the weapons, so the lesson is
           not finished until all of the ones they own have been active.
           Counted against what they OWN rather than a flat three: a player
           who somehow reaches this with two weapons can still finish it, and
           nobody is asked to select a slot that is empty. */
        /* ═══ v2.3.1809: ONLY COUNT SLOTS ONCE THE LESSON HAS ASKED ═══
           Owner: "The tutorial after completing the quest guides you through
           equipping the sword and staff but it needs to guide you to double
           tap the left joystick to show you how to swap weapons."
           The lesson existed (v2.3.1801) and was completing itself before it
           could ever appear.  EQUIPPING sets the slot: ItemDetailPopup's
           onEquipStashWeapon does `R.activeSlot = slot` so the bro swings what
           you just put on.  So putting on the sword, the bow and the staff
           marks melee, ranged and staff all "seen" — and the cycle lesson,
           which finishes when every owned slot has been active, was already
           satisfied the instant the previous lesson finished.
           Nothing was wrong with the finish RULE; the counting started too
           early.  It now starts when the mark goes up (cycleArmed, set in the
           selection loop below), seeded with wherever the player is standing,
           so what counts is cycling AFTER being asked to. */
        const slot = rpg.activeSlot || 'melee';
        if (cycleArmed.current) seenSlots.current[slot] = true;
        if (!done.cycle && cycleArmed.current) {
          const need = ['melee'];
          if (rpg.rangedWeapon) need.push('ranged');
          if (rpg.staffWeapon) need.push('staff');
          if (need.length > 1 && need.every((k) => seenSlots.current[k])) {
            done.cycle = true; saveDone(done);
          }
        }
      }
      /* ═══ v2.3.2495: THE FIRST JOIN STARTS FOLDED ═══
         Owner: on the first join after making a character the dashboard should
         start folded, with the ring on the fold chip, and the tutorial then
         resumes.

         `preTutorial(rpg)` IS the first-join fact and no new flag is invented
         for it: no tut quest has any record and the bro is level 3 or under,
         which is the same test the `move` lesson has used since v2.3.2130.
         Paired with the lesson's own per-browser completion record, the two
         together mean "a brand-new bro who has not yet been shown this", so a
         veteran on a new phone is folded at most once and a player who has
         already answered the lesson is never folded again.

         THROUGH THE BUS, not by writing localStorage or touching the band.
         dashMinBus.set is the one road: it stamps the preference, tells both
         subscribers, and pokes the window `resize` that BroTown's canvas
         geometry already listens for.  Setting the key by hand would fold the
         band without resizing the world and leave a black strip where the
         columns row was -- the exact failure that bus note describes.

         GUARDED BY A REF so it is a ONE-SHOT.  This runs every frame; without
         it, a player who folded... unfolded... would be re-folded 60 times a
         second and the band would be unclosable.  (It is also why this does
         not re-run when `done.openDash` flips: the ref is already spent.) */
      /* v2.3.4106: retired with the openDash lesson (RETIRED): a first join
         keeps the band as it is, and the first steps start at the Mayor */
      if (!RETIRED.has('openDash') && rpg && !done.openDash && !dashArmed.current.fold && preTutorial(rpg)) {
        dashArmed.current.fold = true;
        try { dashMinBus.set(true); } catch (_e) { /* a lesson must never break the frame */ }
      }
      /* v2.3.2495: and the answer to it -- the band is open again.  Armed
         (`open` is stamped when the mark first measures) for the reason
         v2.3.1809 records: the band is open by default, so an unarmed test
         would have written this lesson finished before it was ever shown. */
      if (!done.openDash && dashArmed.current.open) {
        try { if (!dashMinBus.min) { done.openDash = true; saveDone(done); } }
        catch (_e) { /* as above */ }
      }
      /* The special sets a permanent flag the moment one actually FIRES —
         specialAttack() writes it only after every refusal gate (dead,
         mid-harvest, cooldown, no weapon, no mana) has passed, so it cannot
         credit a swipe the game turned down. */
      if (S && S._hasUsedSwipe && !done.special) { done.special = true; saveDone(done); }
      /* ═══ v2.3.4106: THE FIRST STEPS' FINISH LINES ═══
         `mayor`: his dialogue is open (the step is "talk to him", so the
         window opening IS it done, card or no card).  `minimap` and
         `questPill`: shown for FIRST_INFO_MS (a tap on the card ends them
         sooner, as every card's), counted only while shown. */
      if (!done.mayor && rpg && !tutorialSkipped() && (inTutorial(rpg) || preTutorial(rpg))) {
        try {
          const nm = document.querySelector('.bt-npcdlg-name');
          if (nm && /Mayor Bro/.test(nm.textContent || '')) { done.mayor = true; saveDone(done); }
        } catch (_e) { /* a lesson must never break the frame */ }
      }
      {
        const v0 = viewRef.current;
        const ia = infoRef.current;
        if (v0 && (v0.id === 'minimap' || v0.id === 'questPill') && !done[v0.id]) {
          if (ia.id !== v0.id) { ia.id = v0.id; ia.at = now; }
          else if (now - ia.at >= FIRST_INFO_MS) { done[v0.id] = true; saveDone(done); ia.id = null; }
        }
      }
      /* ═══ v2.3.2147: THE TWO NEW LESSONS, WATCHED THE SAME WAY ═══
         By POLLING a fact the game already keeps, never by a hook pushed into
         the control -- the design note at the top of this file explains why,
         and neither of these is worth breaking that rule for.

         The key counts as learned when the panel that SHOWS it is open, not
         when More is tapped: opening More and closing it again teaches nobody
         their key. The chat lesson counts when the composer is actually open,
         which is only reachable by the tap being taught (or the rail), so it
         cannot be credited by accident. */
      if (!done.passkey) {
        try {
          const _pb = window.__broDashPanelBus;
          if (_pb && typeof _pb.current === 'function' && _pb.current() === 'account') {
            done.passkey = true; saveDone(done);
          }
        } catch (e) { /* a lesson tracker must never break the frame */ }
      }
      /* ═══ v2.3.2306: ARMED, LIKE THE CYCLE COUNTER ═══
         This used to credit the lesson whenever the chat bubble was open --
         and the trackers run ABOVE the coach's own gate, so ANY incidental
         self-tap at any point in a browser's life, long after the tutorial
         finished, wrote it done. That is v2.3.1809's cycle bug verbatim, and
         the answer is already in this file: arm when the mark is first shown
         and compare against the armed-at stamp, not against truthiness.
         It also watches the TAP rather than the bubble: openSelfChat stamps
         _chatBySelfTap, which is the gesture being taught. Opening chat any
         other way is not this lesson. (A state stamp, not a callback pushed
         into the control -- the design rule at the top of this file.) */
      if (!done.chatTap && chatArmed.current) {
        try {
          const _st = S && S._chatBySelfTap;
          if (_st && _st >= chatArmed.current) { done.chatTap = true; saveDone(done); }
        } catch (e) { /* as above */ }
      }
      /* ═══ v2.3.2130: DID THEY WALK, AND DID THEY SWING? ═══
         Both watched the way every other lesson here is -- by polling a state
         fact, never by a hook pushed into the control (the design note at the
         top of this file says why, and the double-tap classifier it is
         protecting has only grown since).

         WALKING is measured as distance COVERED rather than "is the stick
         deflected", because the honest question is whether the player got the
         bro to go somewhere.  Per-frame steps over TELEPORT_PX are discarded:
         a zone change relocates the player across the map in one frame and
         would otherwise finish this lesson for them -- which matters, since
         the pre-tutorial gate means this can be on screen while somebody
         wanders through a door.  120px is a few steps, far enough to be a
         deliberate walk and short enough that the mark is gone before it
         nags. */
      if (S && S.player && !done.move) {
        const w = walkRef.current;
        if (w.x != null) {
          const step = Math.hypot(S.player.x - w.x, S.player.y - w.y);
          if (step < TELEPORT_PX) w.px += step;
        }
        w.x = S.player.x; w.y = S.player.y;
        if (w.px >= MOVE_PX) { done.move = true; saveDone(done); }
      }
      /* SWINGING is a live flag rather than a permanent one, so it is caught
         on the frame it is true.  Both paths that set it count: playerActions'
         manual swing and the auto-attack arm in monsterCombat -- a bow player
         who drags the stick and looses an arrow has done what was asked, and
         refusing them credit for holding the wrong weapon would be pedantry.

         AND THE AUTO-ATTACK ARM IS NOT A LOOPHOLE, which is worth writing
         down because it reads like one.  That arm is gated on S.autoAttack,
         and the only two things that set it are BroTown's right-joystick drag
         handler (beside S._aiming and the right-stick trail) and the desktop
         left-click.  It is off until the player aims.  So there is no path
         where the game swings for somebody who has not made this gesture,
         and the flag means the thing the lesson is asking about.

         The refusal gates are upstream of the flag too (it is set AFTER
         swingAttack's no-weapon return), so a swing the game turned down
         cannot credit it -- the same property that makes _hasUsedSwipe
         trustworthy above. */
      if (S && S.isSwinging && !done.attack) { done.attack = true; saveDone(done); }
      if (S) {
        /* v2.3.2242: raised once = learned.  The old hold-and-sweep tracker
           measured a gesture that no longer exists (see BLOCK_HOLD_MS). */
        /* v2.3.2269: only a raise made WITH THE BOW OR STAFF counts.  The
           lesson is about a gesture that exists on those weapons alone, and
           `_shieldUp` is raised by the melee ShieldButton too -- so the old
           bare test would have marked this learned for a player who tapped a
           button they were never being taught, and they would never see it.
           The slot is read at the moment the guard is up, which is the moment
           the gesture would have been made. */
        const b = blockRef.current;
        const _sl = S.rpg && S.rpg.activeSlot;
        if (S._shieldUp && (_sl === 'ranged' || _sl === 'staff')) {
          b.sectors = 1; b.ms = Math.max(b.ms, 1);
        }
        if (!done.blockRanged && b.sectors === 1) { done.blockRanged = true; saveDone(done); }
      }

      /* ── pick and place the mark, ~12x a second ── */
      if ((tick++ % 5) !== 0) return;
      /* ═══ v2.3.6280: THE WALK MEASURES AT THE TOP OF THE GAME'S NEXT FRAME (card HB2 PR 1; `?afterpaint`) ═══
         The walk below measures the page: every anchor's rect and what answers at its middle (measure,
         reachable's elementsFromPoint), the shell (_dashShowing), Mayor Bro's place (live > canvasBox).  This
         loop runs after the game's own in the same frame, once the frame's writes (the marks moved after it was
         drawn, React's commits) have made the page's layout stale, so each read laid the whole page out there
         (`step > measure`, `step > live > canvasBox`: 17.0 and 15.4 ms on the slow profiles,
         docs/plan/census/HB-holds.md row 32).  Under `?afterpaint` (ON) the walk is asked for here and run at
         the top of the game's next frame (framePacer.js beforeDraw), where the page the browser has just drawn
         is laid out: a mark moves or comes up a frame later than before, on the same ~12-a-second beat.  The
         gesture watchers above still run here, every frame.  `?afterpaint=0`: the walk runs here, as before. */
      if (AFTER_PAINT) {
        if (!walkAsked) { walkAsked = true; beforeDraw(function () { walkAsked = false; if (!stop) walk(); }); }
        return;
      }
      walk();
    };
    const walk = function () {
      const S = stateRef && stateRef.current;
      const rpg = (S && S._rpgFromServer && S.rpg) || null;
      const now = Date.now();
      const done = doneRef.current;
      /* ═══ v2.3.2495: THIS ONE TRACKER IS THROTTLED, AND ON PURPOSE ═══
         Every watcher above runs at frame rate because they read plain object
         fields, which is free.  This one does not: _dashShowing() asks
         playIsLandscape(), which measures the shell element -- a LAYOUT read,
         in a rAF loop, on the platform whose compositor this file already has
         an incident about (see the pulse note below).  The fact it watches is
         a UI mode change, so 12Hz is not merely enough, it is more resolution
         than the thing being watched has.
         Armed when the lesson goes LIVE rather than when its mark is shown, so
         a player already looking at the dashboard is credited on that same
         tick and never sees a mark pointing at what is in front of them. */
      if (!done.dashAfterTurnIn && dashArmed.current.nav && _dashShowing()) {
        done.dashAfterTurnIn = true; saveDone(done);
      }
      /* v2.3.2890: skipping the tutorial retires the coach like finishing it
         does -- a card already up goes, and no new one is armed */
      /* ═══ v2.3.3551: AND AN ANYTIME LESSON PAST THE TUTORIAL ═══
         The coach retires after the Mayor's fourth quest -- except for a
         lesson marked `anytime` (the first points) that is wanted now, and
         then only that lesson is walked (`tut` below), so nothing else comes
         back with it. */
      const tut = !!rpg && (inTutorial(rpg) || preTutorial(rpg));
      /* v2.3.4106: the install card waits while a first step is still to come */
      noteFirstSteps(tut && !tutorialSkipped() && FIRST_STEPS.some(function (id) { return !done[id]; }));
      if (rpg) noteInTutorial(tut && !tutorialSkipped());   /* v2.3.4295: the login wheel waits for the whole tutorial */
      let anyTimeWanted = false;
      if (rpg && !tut && !tutorialSkipped()) {
        const S0 = stateRef && stateRef.current;
        for (const L of LESSONS) {
          if (!L.anytime || done[L.id]) continue;
          if (L.done && L.done(rpg)) { done[L.id] = true; saveDone(done); continue; }
          if (L.live(rpg, S0)) { anyTimeWanted = true; break; }
        }
      }
      if (!rpg || tutorialSkipped() || (!tut && !anyTimeWanted)) {
        if (viewRef.current) { viewRef.current = null; setView(null); }
        /* v2.3.4155: ...and tell the referee, as the loading screen's branch
           below does: a card up at this instant (the points card, put away by
           the first point placed past the tutorial) left onboardingPace's
           _coachUp true, and the iPhone's PLAY FULL SCREEN card waited on it
           for the rest of the session (V15 M1-1) */
        noteCoach(false, now);
        /* v2.3.2246: the coach retired — let go of the discs. */
        if (discHoldRef.current.sides.length) {
          for (const sd of discHoldRef.current.sides) releaseDisc(sd, 'coach');
          discHoldRef.current = { id: null, sides: [] };
        }
        return;
      }
      /* ═══ v2.3.4136: NOT WHILE A LOADING SCREEN IS UP ═══
         The owner: "Before the loading screen is finished I'm seeing pop up
         messages meant for the main screen area ... Needs to wait until it's
         done."  No card while the clip or a zone's veil is up, nor in the
         breath after it (ui/loadingGate.js): a card up when a veil comes goes,
         and the walk takes it up again, in its order, once the world is back */
      if (!worldReady(now)) {
        if (viewRef.current) { viewRef.current = null; setView(null); }
        noteCoach(false, now);
        return;
      }
      let next = null;
      /* ═══ v2.3.2766: PACED, NOT STACKED ═══
         Owner: "The tutorial onboarding is too heavy on window pop ups right
         after you join the game."  A NEW card waits for the referee
         (onboardingPace.js): not over the welcome / quest plate, and not
         straight after the previous card.  Checked here, BEFORE the walk
         arms anything, so a held card is not also a card the tracker thinks
         was shown.  A card already up is never pulled. */
      const holdNew = !viewRef.current && !coachMayShow(now);
      /* ═══ v2.3.2246: THE HOLD HAS TO COME BEFORE THE MEASURE ═══
         v2.3.2246 hides the right button unless a press would do something
         (owner: "Just show the right contextual button when there's input
         that can be interacted with"), and hiding it means switching the
         disc's pointerEvents off -- it is the touch target, and an
         opacity-0 element still takes taps.

         That closes a loop on this file.  reachable() hit-tests the middle
         of the anchor with elementFromPoint; with the disc declining taps,
         the answer is the [data-joyzone="R"] layer underneath, which is not
         inside `.bt-rjoy-base`, so measure() returns null, so the `attack`
         and `special` marks are skipped, so nothing ever asks for the
         button to be shown, so it stays hidden.  The lesson would have
         vanished in silence -- and this file's own rule is that a skipped
         mark is a mark nobody can see is missing.

         So the hold is taken the moment a lesson is found LIVE, before its
         anchors are measured at all: the disc comes up on this tick and the
         mark measures on the next (~80ms later, the 5-frame stride).  Only
         the FIRST live lesson holds, because that is the only one that can
         be shown -- holding for every live lesson would pin both discs on
         screen for the whole of onboarding, which is the thing the owner
         asked to stop.
         The LEFT disc has no such loop: its anchors carry
         reach:'[data-joyzone="L"]' and the disc has been pointerEvents:'none'
         since v2.3.816, so the zone answers the hit-test whether the disc is
         painted or not. */
      const wantSides = [];
      for (const L of LESSONS) {
        if (RETIRED.has(L.id)) continue;   /* v2.3.4106: the first steps are five (FIRST_STEPS) */
        if (done[L.id]) continue;
        if (L.done && L.done(rpg)) { done[L.id] = true; saveDone(done); continue; }
        if (!tut && !L.anytime) continue;   /* v2.3.3551: past the tutorial, the anytime lessons alone */
        /* v2.3.4106: the first steps in their order -- one waits for the one
           before it, whether or not that one could be drawn just now */
        if (L.firstStep && FIRST_STEPS.slice(0, FIRST_STEPS.indexOf(L.id)).some(function (id) { return !done[id]; })) continue;
        if (!L.live(rpg, stateRef && stateRef.current)) continue;
        if (L.id === 'points' && now < pointsRef.current.until) continue;   /* v2.3.3551: snoozed */
        /* v2.3.4106: the Login Key after the first steps and the first hand-in */
        if (L.id === 'passkey' && (FIRST_STEPS.some(function (id) { return !done[id]; }) || ((rpg._quests || {}).tut_1 !== 'turnedIn'))) continue;
        /* Collected for EVERY live lesson the walk reaches, not just the
           first: the walk stops at the first one that MEASURES, and a lesson
           can be live and fail to measure for exactly the reason this hold
           exists.  So the set is "the lessons that were considered", which
           ends at the shown one -- bounded, and it cannot miss the lesson
           actually on screen the way holding only for the first live one
           could (gear is live and unmeasurable in a phone's bag layout;
           attack is the one displayed). */
        for (const a of L.anchors) {
          const sd = discSideFor(a.sel);
          if (sd && wantSides.indexOf(sd) < 0) wantSides.push(sd);
        }
        /* v2.3.2495: the post-turn-in lesson arms on LIVE, not on shown -- see
           its note.  The walk reaches every live lesson up to the one that
           measures, and this one sits ahead of the mark it leads into
           (equipAll), so it is always reached while it matters. */
        if (L.id === 'dashAfterTurnIn' && !dashArmed.current.nav) dashArmed.current.nav = now;
        /* v2.3.2306: the lesson and the live state go in too -- a
           world-anchored lesson (chatTap) brings its own rect. */
        const rect = measure(L.anchors, L, stateRef && stateRef.current);
        if (!rect) continue;          /* off screen / covered / desktop — skip, don't block */
        /* v2.3.2766: its turn, but not yet; v2.3.4106: a first step after a
           breath (FIRST_STEP_GAP_MS), not the 20 s the other cards wait */
        if (L.firstStep ? (!viewRef.current && !coachMayShow(now, FIRST_STEP_GAP_MS)) : holdNew) break;
        next = { id: L.id, label: L.label, body: rect.body, shape: L.shape, rect: rect };
        /* Arm the cycle counter the first time its mark is chosen, seeded with
           the slot the player is on so that one does not count as a swap. */
        if (L.id === 'chatTap' && !chatArmed.current) chatArmed.current = Date.now();
        /* v2.3.2495: the fold lesson arms when it is SHOWN, because "the band
           is open" is its finish line and the band is open by default. */
        if (L.id === 'openDash' && !dashArmed.current.open) dashArmed.current.open = Date.now();
        if (L.id === 'cycle' && !cycleArmed.current) {
          seenSlots.current = Object.create(null);
          if (rpg) seenSlots.current[rpg.activeSlot || 'melee'] = true;
          cycleArmed.current = true;
        }
        break;
      }
      /* v2.3.2246: reconcile the hold set against what the walk wanted.
         Recomputed every tick rather than edge-gated, so a lesson finishing
         (or the whole coach retiring) cannot leave a disc pinned on screen
         for the rest of the session, and so a hold lost to a remount comes
         back on its own.  holdDisc is a Set add -- re-asking is free. */
      {
        const prev = discHoldRef.current.sides;
        for (const sd of prev) if (wantSides.indexOf(sd) < 0) releaseDisc(sd, 'coach');
        for (const sd of wantSides) holdDisc(sd, 'coach');
        discHoldRef.current = { id: null, sides: wantSides };
      }
      const cur = viewRef.current;
      /* v2.3.2766: one card ending and the next beginning are two events with
         a breath between them, never a swap in place -- the swap is what made
         the lessons after the gear one land as a single rapid volley. */
      /* v2.3.3551: the points lesson left on one step for
         POINTS_TIP_SNOOZE_AFTER_MS steps aside for POINTS_TIP_SNOOZE_MS --
         the player is keeping the points for later, and the Login Key lesson
         behind it must still get its turn.  A new step (a new body: OPEN ->
         Character -> the tab -> the grid, or a count that changed) starts the
         clock again.  After POINTS_TIP_MAX_SNOOZES it is put away for good, as
         a tap on the card would: a tip is a tip, never a nag. */
      if (next && next.id === 'points') {
        const pr = pointsRef.current;
        if (pr.body !== next.body) { pr.body = next.body; pr.since = now; }
        else if (now - pr.since > POINTS_TIP_SNOOZE_AFTER_MS) {
          pr.until = now + POINTS_TIP_SNOOZE_MS; pr.body = null; next = null;
          pr.snoozes = (pr.snoozes || 0) + 1;
          if (pr.snoozes >= POINTS_TIP_MAX_SNOOZES) { done.points = true; saveDone(done); }
        }
      }
      if (cur && next && next.id !== cur.id) next = null;
      noteCoach(!!next, now);
      const same = (!next && !cur) || (next && cur && next.id === cur.id
        && next.body === cur.body
        && Math.abs(next.rect.left - cur.rect.left) < 2
        && Math.abs(next.rect.top - cur.rect.top) < 2
        && Math.abs(next.rect.width - cur.rect.width) < 2
        && Math.abs(next.rect.height - cur.rect.height) < 2);
      if (!same) {
        /* v2.3.6280: the walk is at the top of a frame (`?afterpaint`): the reading the card is placed from, fresh */
        if (AFTER_PAINT && next) { try { pageRef.current = readCoachPage(); } catch (_e) { pageRef.current = null; } }
        viewRef.current = next; setView(next);
      }
      paint();
    };
    /* ═══ v2.3.1808: THE FLASH IS CSS, AND THIS RUNS 12x A SECOND ═══
       It was right that re-rendering React 60 times a second to animate an
       opacity would jank — and then this did the same damage a different way:
       it wrote el.style.opacity EVERY frame, on a fixed overlay sitting above
       the WebGL canvas, which is precisely the composite path CLAUDE.md
       already records as the sore spot on iPhone (the charge-pie drop-shadow
       incident).  A style write per frame on that layer forces a composite per
       frame whether or not the mark changed.
       The pulse is a CSS keyframe now (.bt-coach-ring in game.css), so the
       compositor owns it and this loop touches no style at all in the common
       case.  What is left runs on the same 1-in-5 tick as the measurement:
       only the block lesson's progress bar, and only while it is on screen.
       (The gesture watchers above still run every frame — they read plain
       object fields, which is free, and the shield sweep needs the
       resolution.) */
    const paint = function () {
      const arc = arcRef.current;
      if (arc) {
        const b = blockRef.current;
        /* v2.3.2242: a one-step lesson has a one-step bar. */
        arc.style.width = (b.sectors === 1 ? 100 : 0) + '%';
      }
    };
    /* Dev probe, in the house style (__btWorldProps, __btStandInSkin): the
       two halves of the block gesture are invisible from the outside, and a
       test that could only see "the mark is gone" could not tell a lesson
       that completed from one that was never shown. */
    try {
      window.__btCoach = function () {
        const b = blockRef.current;
        /* v2.3.6544: the move, attack and special lessons' words as shown now (mp-twobuttons part 4) */
        const words = Object.create(null);
        for (const L of LESSONS) if (L.id === 'move' || L.id === 'attack' || L.id === 'special') words[L.id] = L.anchors.map((a) => (typeof a.body === 'function' ? a.body(stateRef && stateRef.current) : a.body));
        return { words, done: Object.assign({}, doneRef.current), heldMs: Math.round(b.ms),
                 /* v2.3.4106: the first steps in order, which are done, and the retired lessons */
                 firstSteps: FIRST_STEPS.slice(), retired: Array.from(RETIRED),
                 showing: viewRef.current ? viewRef.current.id : null,
                 /* v2.3.4360: a world mark's follow -- how far its ring's
                    holder (dx, dy) and its card (cx, cy) are moved from where
                    React drew them, and the frames they were moved in */
                 follow: (function () { const f = followRef.current; return { id: f.L ? f.L.id : null, dx: f.dx, dy: f.dy, cx: f.cx, cy: f.cy, frames: f.frames || 0 }; })(),
                 raised: b.sectors === 1,   /* v2.3.2242 */
                 sectors: b.sectors, needMs: BLOCK_HOLD_MS, needSectors: BLOCK_SECTORS,
                 slots: Object.assign({}, seenSlots.current),
                 cycleArmed: cycleArmed.current,
                 /* v2.3.2306: the chat lesson's two halves. `chatArmed` is when
                    its mark first went up and `chatBySelfTap` is when the
                    taught gesture last happened -- a test that could only see
                    `done` could not tell a lesson that was ANSWERED from one
                    credited by an incidental tap made before it was ever
                    shown, which is the bug this arming fixes. */
                 chatArmed: chatArmed.current,
                 chatBySelfTap: (stateRef && stateRef.current && stateRef.current._chatBySelfTap) || 0,
                 /* v2.3.2130: the move lesson's progress, and which gate is
                    holding the coach open.  Both are invisible from outside --
                    a test that could only see "no mark" could not tell a coach
                    that finished from one that never opened, which is exactly
                    the failure the pre-tutorial gate is fixing. */
                 walkedPx: Math.round(walkRef.current.px), needPx: MOVE_PX,
                 /* ═══ v2.3.2495: THE REFUSALS ARE COUNTED ═══
                    A mark refused for being absurdly large looks, from outside,
                    exactly like a lesson that never went live -- TRAPS 41's
                    silent skip.  So the guard reports: `oversize.n` is how many
                    times it has fired this session and the rest is the last
                    one's lesson and rect, which is what a test asserts on. */
                 oversize: Object.assign({}, _oversize),
                 /* The dashboard lessons' two halves, same shape as chatArmed:
                    when each armed, whether the first-join fold has been spent,
                    and whether the finish line is true right now. */
                 dash: { openArmed: dashArmed.current.open,
                         navArmed: dashArmed.current.nav,
                         folded: (function () { try { return !!dashMinBus.min; } catch (_e) { return null; } })(),
                         foldSpent: !!dashArmed.current.fold,
                         showing: _dashShowing() },
                 gate: (function () {
                   const r = (stateRef && stateRef.current && stateRef.current.rpg) || null;
                   if (!r) return 'none';
                   if (inTutorial(r)) return 'tutorial';
                   if (preTutorial(r)) return 'pre';
                   return 'closed';
                 })(),
                 /* v2.3.3551: the points lesson -- wanted now (points waiting,
                    none placed, a quiet moment), its step, and its snooze */
                 points: (function () {
                   const S0 = stateRef && stateRef.current;
                   const r = (S0 && S0.rpg) || null;
                   const pr = pointsRef.current;
                   return { wanted: !!r && pointsTipWanted(r, S0), done: !!r && pointsTipDone(r),
                            body: pr.body, since: pr.since, snoozedUntil: pr.until, snoozes: pr.snoozes,
                            put: !!(doneRef.current && doneRef.current.points) };
                 })() };
      };
    } catch (_e) {}
    raf = requestAnimationFrame(step);
    return function () {
      stop = true; cancelAnimationFrame(raf); clearTimeout(sleepId);
      /* v2.3.2246: unmount releases too, so a remount cannot double-hold. */
      for (const sd of discHoldRef.current.sides) releaseDisc(sd, 'coach');
      discHoldRef.current = { id: null, sides: [] };
    };
  }, [stateRef]);

  /* ═══ v2.3.3812: NO CARD ON THE QUEST CARD, MEASURED ═══
     v2.3.3782 kept GEAR UP off the pinned quest card by a guess at the card's
     height (two lines, about 70 px), and lane A's judge pass on a computer
     (1440 x 900 and 1280 x 720) still saw "SAVE YOUR LOGIN KEY" and "YOUR
     REWARD" -- taller cards -- drawn over it, text on text.  So after every
     draw, before the paint, the card as drawn is measured against the quest
     card: crossing it, it steps right of it while the world has the room (a
     style written here; React writes `left` again only when its own value
     changes, and this runs again after).  Two rects a draw, only while a
     card is up and only on a computer playing wide (deskWideActive): a phone
     never meets the case and does no layout work for it. */
  React.useLayoutEffect(function () {
    /* a computer playing wide only: a phone never meets the case, so it
       does no layout work for it (the coach draws up to ~12 times a second
       while a world-anchored lesson's ring follows you) */
    if (!deskBigActive()) return;   /* v2.3.4152: the band on a computer too */
    /* v2.3.6280: under `?afterpaint` at the top of the next frame (askPage, below): the step right lands a frame
       later */
    if (AFTER_PAINT) return;
    deskStepRight();
  });

  /* ═══ v2.3.6280: AFTER EVERY DRAW, THE PAGE IS READ AGAIN AT THE TOP OF THE NEXT FRAME (card HB2 PR 1) ═══
     Under `?afterpaint` the render places the card from the reading taken at the top of the last frame
     (readCoachPage, top of the file).  After every draw of a card the page is read again there, once a frame
     however many draws: a band opened, a window turned or the card's own height changed draws it again from
     the new reading, a frame later (nothing is drawn again when nothing changed).  The step right of the quest
     card on a computer playing wide (deskStepRight, the layout effect above) runs there too. */
  React.useEffect(function () {
    if (!AFTER_PAINT || !viewRef.current || pageAskRef.current) return;
    pageAskRef.current = true;
    beforeDraw(function () {
      pageAskRef.current = false;
      if (!viewRef.current) return;
      let p = null;
      try { p = readCoachPage(); } catch (_e) { p = null; }
      if (p && !samePage(pageRef.current, p)) { pageRef.current = p; setPageTurn(function (t) { return t + 1; }); }
      try { if (deskBigActive()) deskStepRight(); } catch (_e) { /* the card stays where it was drawn */ }
    });
  });

  /* v2.3.4360: a world mark's ring and card are moved after every frame the game draws */
  React.useEffect(function () {
    return onAfterFrame(function (S) { coachFollow(followRef.current, followElRef.current, cardRef.current, S || (stateRef && stateRef.current)); });
  }, []);
  /* ...from where React has just drawn them: both back to nothing, the new
     `base`, and at once the move for where he is now -- all before the
     paint, so neither shows a frame at a stale place.  v2.3.6280: his place
     here measured the page in the commit (`coachFollow > worldRect >
     mayorScreenRect`, docs/plan/census/HB-holds.md row 12): under
     `?afterpaint` it reads the canvas's place and the window's size as
     mayorScreen.js keeps them (measured again at the top of a frame), and
     the chatTap ring the same (canvasPlace), so nothing here measures */
  React.useLayoutEffect(function () {
    const f = followRef.current, el = followElRef.current, card = cardRef.current;
    const L = view ? LESSONS.find(function (l) { return l.id === view.id; }) : null;
    if (el) el.style.transform = '';
    if (card) card.style.transform = '';
    f.dx = 0; f.dy = 0; f.cx = 0; f.cy = 0;
    if (!view || !L || typeof L.worldRect !== 'function' || !(view.rect.width > 0)) { f.L = null; f.base = null; return; }
    f.L = L; f.base = view.rect;
    coachFollow(f, el, card, stateRef && stateRef.current);
  }, [view]);

  if (!view) return null;
  /* ═══ v2.3.3470: THE RING IS DRAWN IN THE LAYER'S BOX, NOT THE WINDOW'S ═══
     measure() reads every control (and the bro, worldRect) in the WINDOW's
     numbers, getBoundingClientRect's, and the ring and card below are absolute
     in a `position: fixed; inset: 0` layer.  On a phone those are one corner.
     On a computer `fixed` measures from the game's column (#root's
     contain:paint), so everything was drawn the column's left edge too far
     right: on a 1280 x 800 window a new bro's "Tap OPEN" ring was at x 840
     with the OPEN button at 426 -- past the column's right edge, where its
     paint box cut it off -- and the card was pushed to the column's far side
     (mp-deskcoach).  So the rect is taken into the layer's own box first
     (`fixedBox`), and its bottom is the layer's bottom, not the window's.  A
     phone's box is the window's: nothing there moves.  TRAPS §232. */
  /* v2.3.6280: every page read below is the reading `pg` (readCoachPage, top of the file): under `?afterpaint` the
     one taken at the top of the last frame, else read here, as before */
  let pg = AFTER_PAINT ? pageRef.current : null;
  if (!pg) pg = readCoachPage();
  const box = pg.box;
  const r = { left: view.rect.left - box.x, top: view.rect.top - box.y,
              width: view.rect.width, height: view.rect.height };
  const boxH = box.h;
  const pad = view.shape === 'circle' ? 6 : 5;
  const round = view.shape === 'circle' ? '50%' : 12;
  /* The card goes ABOVE the target when there is room and below when
     there is not — the right joystick sits at the bottom of the screen,
     which is precisely the "text above the right joystick" the owner
     asked for, and the bag button is down there too. */
  const above = r.top > 108;
  /* ═══ v2.3.2564: THE CARD KEEPS OFF THE COMBAT BAND ═══
   *
   * Owner, deciding the question v2.3.2562's spec §12.8 wrote down and left
   * open: "Coach card move off the combat band (doesn't seem like a big deal
   * either way)."  So the CARD moves, not the buttons.
   *
   * WHAT WAS WRONG.  A lesson anchored to the bottom dashboard or nav rail
   * gets `above` = true and hangs its card just over that anchor -- which puts
   * it in the strip between the dashboard and the discs, and that strip is
   * where every combat control lives.  Measured during the tutorial: the card
   * covered the Block button COMPLETELY at 360px wide and 76% at 390, centre
   * unreachable.  The card is pointerEvents:'auto' since v2.3.2312 (so it can
   * be tapped away), so it does not merely sit on top -- it EATS the press.
   *
   * WHY THAT MATTERED ENOUGH TO MOVE IT.  The overlap was not new: the same
   * card covered the Special button before v2.3.2562 put Block there.  But
   * Special has a second trigger (the attack-disc flick the onboarding itself
   * teaches) and Block has NONE on a phone -- `toggleShield` has exactly one
   * caller in the client, this button, and the double tap that used to raise
   * the shield was retired at TRAPS §78 and deliberately not restored.  So a
   * covered Block button is a player who cannot raise their shield at all,
   * which is the report mp-duelblock exists for: "I think I was unable to
   * block".
   *
   * THE WHOLE BAND, NOT JUST BLOCK.  These controls move -- four times in four
   * days, at the last count -- so the card clears the union of whatever is
   * live, found by attribute rather than by position.  A control added to this
   * cluster later is covered by the same rule without anyone remembering to
   * come back here.
   *
   * IT STILL POINTS AT WHAT IT TEACHES.  The spotlight RING is a separate
   * element anchored to the target rect (just above); only the CARD moves.  So
   * the lesson still gestures at its control and only the words slide up.
   * Clamped so the card cannot be pushed off the top of the screen: if the two
   * ever genuinely cannot both fit, the card stays put and readable rather
   * than vanishing, because a lesson you cannot read is worse than one sitting
   * near a button. */
  const bandClear = (() => {
    try {
      if (pg.err) return 0;   /* v2.3.6280: a reading that threw: as the read here did */
      const band = pg.sheet;   /* --sheet-h, else --dash-h */
      /* ═══ v2.3.3407: A COMPUTER HAS NO COMBAT BAND ═══
         Every control in it is .bt-desktop-hide (game.css, pointer:fine), so
         the lift carried the card up past nothing to the 120 px cap at the
         top -- onto the minimap's box, under its invisible "open map" button
         (z 45, a body portal), where a click on the card's ✕ opened the
         world map instead (the UI review's laptop view, 1366 x 768, the bag
         open).  On a computer what stands over the band is the keys strip,
         so the card clears that, or the band alone when it is put away.
         TRAPS §220; mp-deskreach 4. */
      if (pg.fine) {   /* v2.3.4804: the device profile */
        const kr = pg.kb;   /* .bt-kb-hints, when shown */
        return Math.max(band + 12, kr && kr.height > 0 ? (box.y + boxH) - kr.top + 8 : 0);
      }
      /* Measured from the viewport's BOTTOM, which is the unit `bottom` below
         wants, so the two can be compared directly. */
      return band + pg.bandTop + 12;   /* combatBandTopPx(playIsLandscape()) */
    } catch (_e) { return 0; /* a card that cannot measure simply does not dodge */ }
  })();
  /* ═══ v2.3.3481: ...AND OFF THE BRO HIMSELF ═══
   * The 2026-10-19 UI review: "GEAR UP covers the character's lower body".
   * Upright with the band folded, the band's lift leaves a bottom-anchored
   * card (GEAR UP, Tap OPEN, Your reward) at y 392-455 on a 390 x 844 phone,
   * x 8-228 -- and the camera keeps your bro in the middle, his head at ~367:
   * only his head showed, beside the card.  So when the card would lie on him
   * (his ring, the chatTap lesson's own screen math, up to the name plate
   * over his head, S._selfBandTopY) it goes up to stop 8 px over the plate.
   * Only when it then still fits -- under the 120 px cap, under the pinned
   * quest card (`[data-quest-hud]`, when the page marks it) and off the
   * minimap's open-map button -- else it stays where it was: over his body
   * beats over the quest, the map's button or off the top.  Like
   * the band's lift, only the CARD moves; the ring stays on its control.
   * Sideways the band's lift is already at the cap, so nothing there moves.
   * The card's left is worked out as the card's own `left` below works it
   * out when that cap is not in force -- the only case this can lift in. */
  const broClear = (() => {
    if (!above) return 0;
    try {
      const S = stateRef && stateRef.current;
      const P = S && S.player;
      const chat = LESSONS.find(function (l) { return l.id === 'chatTap'; });
      const ring = P && chat && chat.worldRect(S);
      if (!ring) return 0;
      const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
      const cyp = ring.top + ring.height / 2;   /* the ring's centre is P.y - 24 */
      const plateTop = Number.isFinite(S._selfBandTopY) ? cyp + (S._selfBandTopY - (P.y - 24)) * sy : ring.top;
      const broTop = Math.min(ring.top, plateTop) - box.y;
      const broBot = ring.top + ring.height - box.y;
      const broX = ring.left + ring.width / 2 - box.x;
      const broHalf = Math.max(ring.width / 2, (S._selfBandHalfW || 0) * sx);
      const wx = pg.wx, pw = pg.pw;   /* --world-x, --play-w */
      const cardL = Math.min(Math.max(wx + 8, r.left + r.width / 2 - 110), Math.max(wx + 8, wx + pw - 228));
      if (cardL + 220 <= broX - broHalf || cardL >= broX + broHalf) return 0;   /* beside him */
      const cur = Math.max(Math.max(6, boxH - (r.top - pad - 10)), bandClear);
      const cardH = pg.cardH || 72;   /* last paint's, else two lines' worth */
      const cardBot = boxH - cur;
      if (cardBot <= broTop || cardBot - cardH >= broBot) return 0;   /* over or under him already */
      const lift = boxH - (broTop - 8);
      if (lift > boxH - 120) return 0;
      /* ...nor onto the minimap's invisible "open map" button (z 45, over the
         coach), where a tap on the card would open the world map instead --
         TRAPS §220's trap, reachable on a short phone */
      const top = (boxH - lift) - cardH, bot = boxH - lift;
      const clash = (q) => {   /* v2.3.6280: a rect of the reading */
        if (!q || !(q.width > 0)) return false;
        const ql = q.left - box.x, qt = q.top - box.y;
        return cardL < ql + q.width + 8 && cardL + 220 > ql - 8 && top < qt + q.height + 8 && bot > qt - 8;
      };
      if (clash(pg.qh) || clash(pg.map)) return 0;   /* [data-quest-hud], [data-world-map-open] */
      return lift;
    } catch (_e) { return 0; }
  })();
  /* v2.3.4360: the card's sums for coachFollow (top of the file) -- the SAME
     numbers its `left` and `bottom` below are worked out from, so the card
     moved between two renders lands where the next render puts it: `ideal`
     its left before the world's span holds it (`lo`..`hi`), and above him its
     `bottom` held by the band's and the bro's clearance (`clear`) and the cap
     at the top (`cap`).  (The step right of the quest card is not followed:
     it is a place the card jumps to, and the next render makes the jump.) */
  {
    const _wx = pg.wx, _pw = pg.pw;   /* v2.3.6280: the reading's --world-x, --play-w */
    followRef.current.k = {
      ideal: r.left + r.width / 2 - 110, lo: _wx + 8, hi: Math.max(_wx + 8, _wx + _pw - 228),
      above: above, top: r.top, pad: pad, boxH: boxH,
      clear: Math.max(bandClear, broClear), cap: Math.max(6, boxH - 120),
    };
  }
  /* v2.3.2312: ONE dismiss, worn by the X and by the card body alike.  Both
     mark the lesson done in the same localStorage record the gesture would
     have -- a card you have explicitly put down, which then returns on the
     next zone change, is the same complaint again.  stopPropagation matters
     now that two nested elements carry this: the X sits inside the card, so
     without it a tap on the X would run the handler twice. */
  /* ═══ v2.3.2577: A DRAG ACROSS THE CARD IS NOT "PUT THIS DOWN" ═══
   *
   * The card is pointerEvents:'auto' (v2.3.2312, the owner's third ask for
   * "allow the user to just tap on the messages to dismiss it"), and it floats
   * over `[data-joyzone="L"]` -- the full-height layer that actually takes the
   * movement thumb, since the joystick DISC itself is pointerEvents:'none'.
   * Measured at the pre-tutorial lessons: the card spans 8..228 x 462..543 and
   * the zone is 0..195 x 0..792, so they overlap by 187x81 at 390 wide and
   * 172x81 at 360.  A press inside that band is answered by the card.
   *
   * WHAT THAT COST, MEASURED WITH A REAL FINGER (CDP touch, which hit-tests --
   * TRAPS §67).  Pressing and dragging inside the overlap walked the bro 0px
   * AND retired the lesson for good.  The eaten press is the smaller half: a
   * drag is a player reaching for a control, and answering it with "lesson
   * learned, never show this again" credits them with something they did not
   * do and cannot get back (the record is permanent, per browser).
   *
   * WHAT IS **NOT** BROKEN, because it reads like it should be.  The lesson
   * still works by its own instructions: the ring points at the visible
   * joystick disc, and a drag starting there walks the bro 170px with the card
   * up.  So does anywhere else in the left half outside the card (158px).  The
   * dead area is the card's own rectangle and nothing more.
   *
   * SO THE FIX IS THE NARROW ONE.  Dismiss on a TAP, not on any pointerup: if
   * the finger travelled more than TAP_SLOP_PX it was going somewhere, and the
   * card stays up.  A tap still puts it down, which is the behaviour the owner
   * asked for three times (v2.3.2123 -> 2284 -> 2312) and which must not be
   * traded away to fix this.
   *
   * WHAT THIS DELIBERATELY DOES NOT DO: make that drag reach the joystick.  It
   * cannot without giving up tap-to-dismiss -- the card has to take the press
   * to answer a tap at all -- and that trade is the owner's to make, not this
   * change's.  The dead rectangle is therefore smaller (a drag no longer costs
   * the lesson) but still there.  See the PR note. */
  const _press = function (e) {
    _cardPressAt = (e && typeof e.clientX === 'number')
      ? { x: e.clientX, y: e.clientY } : null;
  };
  const _dismiss = function (e) {
    if (e && e.stopPropagation) e.stopPropagation();
    /* Fail OPEN: an up with no recorded down (a pointer that began on the X
       and ended on the body, a synthetic event, a remount mid-press) dismisses
       as it always did.  A card that will not close is a worse bug than one
       that closes too easily -- three demo reviewers said so. */
    const d0 = _cardPressAt;
    _cardPressAt = null;
    if (d0 && e && typeof e.clientX === 'number') {
      const dx = e.clientX - d0.x, dy = e.clientY - d0.y;
      if ((dx * dx + dy * dy) > (CARD_TAP_SLOP_PX * CARD_TAP_SLOP_PX)) return;
    }
    try {
      const d = doneRef.current;
      d[view.id] = true;
      saveDone(d);
    } catch (_e) { /* the card must still close */ }
    viewRef.current = null;
    setView(null);
  };
  return React.createElement('div', {
    'data-coach': view.id,
    style: {
      position: 'fixed', inset: 0, zIndex: 31, pointerEvents: 'none',
    },
  },
    /* the flashing ring -- v2.3.4360: in a holder of no size, which is what
       moves when the ring is on something in the world (coachFollow); the
       ring's own transform is its pulse */
    React.createElement('div', {
      ref: followElRef,
      'data-coach-follow': view.id,
      style: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none' },
    },
    React.createElement('div', {
      ref: ringRef,
      'data-coach-ring': view.id,
      className: 'bt-coach-ring',
      style: {
        position: 'absolute',
        left: r.left - pad, top: r.top - pad,
        width: r.width + pad * 2, height: r.height + pad * 2,
        border: '3px solid ' + BRASS,
        borderRadius: round,
        /* DARK ON BOTH SIDES OF THE BRASS.  A plain brass ring was nearly
           invisible in the first screenshots: the left joystick's disc art
           is tan and the town ground it sits on is sand, so brass-on-brass
           for most of the circle.  The two 2px near-black rings (one inset,
           one outset) give the ring its own edge whatever it lands on,
           which is the same reason the joystick sprites carry their own rim.
           No CSS `filter` here — a filter compositing over the WebGL canvas
           is the documented cause of the iOS "static" (CLAUDE.md), and this
           overlay sits on top of the world by definition. */
        boxShadow: '0 0 0 2px rgba(5,10,13,.55), inset 0 0 0 2px rgba(5,10,13,.45),'
          + ' 0 0 22px rgba(216,170,88,.55)',
        pointerEvents: 'none',
      },
    })),
    /* the line that says what to do with it */
    React.createElement('div', {
      ref: cardRef,
      'data-coach-card': view.id,
      'data-tutor': 'coach',
      /* v2.3.6791 (card UI3 PR 11): the place worked out below, then kept clear of the controller's housings
         (tutorSpot.js coachClear: a card hung BELOW its target lay on the right lobe sideways) */
      style: coachClear(box, pg, {
        position: 'absolute',
        /* v2.3.2174: clamped to the WORLD's span, not the screen's.  The
           landscape dashboard can take the left edge now, and a card clamped
           to `window.innerWidth` happily slid underneath it -- measured at
           x=175 with the panel occupying 0..220.  --world-x / --play-w are
           0 / innerWidth in portrait, so the arithmetic is unchanged there. */
        left: (() => {
          const _wx = pg.wx, _pw = pg.pw;   /* v2.3.6280: the reading's --world-x, --play-w */
          let _l = Math.min(
            Math.max(_wx + 8, r.left + r.width / 2 - 110),
            Math.max(_wx + 8, _wx + _pw - 228));
          /* v2.3.3481: the 2026-10-19 UI review -- SIDEWAYS THE CARD SAT ON
             THE PINNED QUEST CARD ("GEAR UP" over "Cold Reception").  Sideways
             the combat band's lift always reaches the 120 px cap on `bottom`
             below, so the card ends 120 px from the top, right across the
             quest card's row (top 56, BroTown.jsx `data-quest-hud`).  Lower is
             no answer: the left cluster's Quick-eat and Burst slots start at y
             128 and 158, and the card clears them even before they are drawn.
             So while that cap is in force the card steps RIGHT of the quest
             card instead, still inside the world's span.  Upright the cap
             never applies (the band's lift is far below it), so nothing there
             moves. */
          if (above && bandClear > boxH - 120) {
            const qr = pg.qh;   /* [data-quest-hud] */
            if (qr && qr.width > 0) {
              _l = Math.min(Math.max(_l, qr.right - box.x + 8),
                Math.max(_wx + 8, _wx + _pw - 228));
            }
          }
          /* ═══ v2.3.3782: ANYWHERE IT WOULD CROSS THE QUEST CARD ═══
             A computer playing wide (the QA play-through of the judges'
             path): GEAR UP hung below the fold chip ("OPEN", the top-left
             corner), and its next step ("Click each glowing item") stood
             above a bag tile at the cap (120 px from the top, `bottom`
             below) -- both across the pinned quest card's body line, where
             v2.3.3481's rule (above, the band's cap) did not reach.  Where
             the card will stand -- below its control, or above it with
             `bottom` as set below -- crossing the quest card, it steps right
             of it, still inside the world's span (its height is not
             knowable here: two lines of copy, about 70 px).  Upright the
             card never meets the quest card, so nothing there moves. */
          {
            const qr = pg.qh;   /* [data-quest-hud] */
            if (qr && qr.width > 0) {
              const cTop = above
                ? boxH - Math.min(Math.max(Math.max(6, boxH - (r.top - pad - 10)), bandClear, broClear), Math.max(6, boxH - 120)) - 70
                : r.top + r.height + pad + 10;
              if (cTop < qr.bottom - box.y && cTop + 70 > qr.top - box.y
                && _l < qr.right - box.x && _l + 220 > qr.left - box.x) {
                _l = Math.min(Math.max(_l, qr.right - box.x + 8),
                  Math.max(_wx + 8, _wx + _pw - 228));
              }
            }
          }
          return _l;
        })(),
        /* Anchored by its BOTTOM when it sits above the control, because the
           card's height is not knowable here — it is one, two or three lines
           of wrapped copy plus an optional progress bar.  The first cut used
           a guessed 62px top offset and the three-line block card overlapped
           the very joystick it was pointing at. */
        top: above ? undefined : r.top + r.height + pad + 10,
        /* v2.3.2564: ...and then lifted clear of the combat band.  `bottom` is
           measured from the viewport's bottom, so a LARGER value sits higher:
           taking the max raises the card and never lowers it.  The 12px is the
           same breathing room the anchor gap above uses.  Capped at
           innerHeight - 120 so a very tall band cannot push the card off the
           top edge -- see the note on `bandTop`.
           v2.3.3481: ...and clear of the bro when it can be (`broClear`). */
        bottom: above
          ? Math.min(
            Math.max(
              Math.max(6, boxH - (r.top - pad - 10)),
              bandClear, broClear),
            Math.max(6, boxH - 120))
          : undefined,
        width: 220,
        background: INK,
        border: '1px solid rgba(216,170,88,.45)',
        borderRadius: 12,
        padding: '7px 10px 8px',
        /* v2.3.2123: the dismiss X below is absolutely positioned against this
           card, which needs the card to be its containing block -- and it
           already is, from the `position: 'absolute'` at the top of this
           object.  A second one was added here and CI caught it as a duplicate
           key (no-dupe-keys); the note is kept because the X depends on that
           line and a future tidy-up that removes it would send the button to
           the screen's corner. */
        boxShadow: '0 10px 24px rgba(3,8,10,.45)',
        /* ═══ v2.3.2312: TAP THE MESSAGE ITSELF ═══
           Owner: "the save your login key pop up needs to be layered in front
           so I can tap it to dismiss.  Right now it just swings the weapon
           attack by activating the right joystick."

           Both halves of that are exact.  The card floats where it is told to
           -- the passkey lesson anchors to the bottom nav rail, so its card
           lands in the lower half of the screen, which is where the right
           touch zone lives -- and the card was pointerEvents:'none', so a
           finger aimed at it went THROUGH to the zone underneath and started
           a swing.  Worse than a card that ignores you: one that does
           something else instead.

           This is the third time the ask has been made.  v2.3.2123 added a
           22px dismiss; v2.3.2284 grew it to 44 after three demo reviewers
           said the tips "just won't go away no matter what I do".  Both kept
           the CARD inert because reachable() hit-tested straight through this
           overlay, and an interactive card would have hidden the control a
           lesson points at and retired the lesson in silence (TRAPS 41).
           That constraint is gone: reachable() now skips anything under
           [data-coach], so what the coach draws cannot answer its own
           hit-test.  With the reason removed, the answer is the one he asked
           for the first time -- tap the message, the message goes away.

           The X stays.  It is what a card SAYS is tappable, and it is the
           only affordance a player who has not tried tapping the body will
           see. */
        pointerEvents: 'auto',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent',
        fontFamily: 'Source Sans 3,sans-serif',
      }),
      onPointerDown: _press,
      onPointerUp: _dismiss,
    },
      /* ═══ v2.3.2123: A WAY OUT OF THE LESSON ═══
         Demo feedback, three reviewers.  Excalibur: the tips and the chat
         "just won't go away no matter what I do."  Tee: "I suggest adding a
         collapse option for the chat screen and tips, so they don't take up
         the entire screen ... It is obstructing the view of the game", with
         the shield card circled.  Alix: "The message above the attack stick
         mask the screen and not go down easily."

         The header of this file says a lesson has "nothing to dismiss" and
         ends by WATCHING GAME STATE, which is the right instinct and was too
         literal: the block lesson ends only when you double-tap, hold, and
         turn all the way around for two seconds.  A player who cannot make
         that gesture -- or does not want to right now -- has no way to put the
         card down, and it is parked over the world until they manage it.

         So: one X, and only the X is interactive.  The overlay, the ring and
         the card stay pointerEvents:'none', so the "never blocks" property the
         header describes is intact everywhere except a 22px target that exists
         to be pressed.  Dismissing marks the lesson done in the same
         localStorage record the gesture would have -- per browser, the grain
         the file already chose -- because a card you have explicitly put down
         and which returns on the next zone change is the same complaint
         again. */
      React.createElement('button', {
        'data-coach-dismiss': view.id,
        onPointerDown: _press,
        onPointerUp: _dismiss,
        'aria-label': 'Dismiss tip',
        /* ═══ v2.3.2284: HALF A TOUCH TARGET IS WHY IT "WOULD NOT GO AWAY" ═══
           Owner: "allow the user to just tap on the messages to dismiss it" --
           and his own demo reviewers said it plainer: "just won't go away no
           matter what I do", "the message above the attack stick mask the
           screen and not go down easily" (quoted above). A dismiss DID exist
           since v2.3.2123; it was 22x22, half the 44pt minimum the rest of the
           UI holds itself to, on the one element in this overlay that takes a
           touch at all.
           The CARD stays pointerEvents:'none' and must -- reachable() refuses
           to draw a mark if anything but the control answers a hit-test at its
           centre, so "never covers the control it points at" is built on this
           overlay being invisible to hit-testing, and the equip lesson's card
           sits right over the bag grid. Growing the ONE element that is
           already 'auto' touches none of that.
           Kept INSIDE the card's own bounds: a negative offset would put a
           hit-test blocker outside the card footprint, possibly over the very
           control being ringed. */
        style: {
          position: 'absolute', top: 0, right: 0,
          width: 44, height: 44, textAlign: 'center',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 0, borderRadius: 8,
          background: 'transparent', border: 0,
          color: 'rgba(244,240,231,.55)', fontSize: 15, fontWeight: 700,
          fontFamily: 'inherit',
          pointerEvents: 'auto',   /* the ONE thing here that takes a touch */
          WebkitTapHighlightColor: 'transparent',
        },
      }, '×'),
      React.createElement('div', {
        style: {
          fontSize: 11, fontWeight: 800, letterSpacing: '.1em',
          textTransform: 'uppercase', color: BRASS, marginBottom: 2,
          /* room for the X, so a long label cannot run under it
             (v2.3.2284: 20 -> 40, following the button to 44pt) */
          paddingRight: 40,
        },
      }, view.label),
      React.createElement('div', {
        style: { fontSize: 12.5, fontWeight: 600, lineHeight: 1.3, color: '#F4F0E7' },
      }, deskWords(view.body)),
      /* Only the block lesson has something to fill: the other two are a
         single action, and a progress bar that jumps 0 -> 100 tells the
         player nothing they did not already see happen. */
      view.id === 'blockRanged' && React.createElement('div', {
        style: {
          marginTop: 6, height: 4, borderRadius: 2,
          background: 'rgba(244,240,231,.14)', overflow: 'hidden',
        },
      }, React.createElement('div', {
        ref: arcRef,
        'data-coach-progress': '1',
        style: { width: '0%', height: '100%', background: BRASS, borderRadius: 2 },
      }))
    )
  );
}

export default QuestCoach;
