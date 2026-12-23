import React from 'react';
import { abilityStatus, maybeSwordDash, DASH_MAX_REACH_PX } from '@/game/abilities.js';
import { drawStore, drawNow } from '@/game/drawOnChange.js';
import { chargeLook } from '@/game/abilityLook.js';
import { updateTargeting } from '@/game/targeting.js';
import { twoButtonsLive } from '@/game/latch.js';
import { swordTouchMode } from '@/game/swordStick.js';
import { engageGap } from '@/game/thumbGlue.js';
import { meleeRangeMult } from '@/data/gameSystems.js';
import { chargeShown, playerFightHoldsLock } from '@/game/controlVisibility.js';
import { chargeLock, chargeBtnOn, reachRange } from '@/game/thumbSide.js';
import { thumbAnchor } from './thumbSpot.js';
import { padAnchor, usePadWidth, touchFreeLive } from './padSpot.js';   /* v2.3.6640: the controller's context socket (card PAD); v2.3.6659: corner dock on controllerless touch */
import { ctlBottom, rightCluster } from './ShieldButton.jsx';
import { Skin, SkinTag, WPN_PILL_ICONS, pressOn, pressOff, readyFlash } from './controlSkin.jsx';
import { padHeld, dashFacts } from '@/game/padHeld.js';   /* v2.3.6945: the controller's faces held down while active (card OG part 25) */

/* ═══ v2.3.6549: CHARGE, THE SWORD'S DASH AS ITS OWN BUTTON (card CT part 16) ═══
 * The owner, 2026-11-24: "I want to change the melee behavior so that it
 * doesn't jump to every monster. Instead you must press an attack charge
 * button to get that behavior."  And of a Charge button shown only while a
 * monster is in sight but too far for the sword: "do the recommended charge
 * button behavior".
 *
 * Default and two-button touch controls (`?chargebtn=0` hides it).  Shown while a
 * melee weapon is in hand and a monster is in sight (or locked) but not in
 * the sword's reach (controlVisibility.js chargeShown, thumbSide.js's phase);
 * it goes otherwise -- once the dash lands the monster is in reach, Charge
 * goes and the specials come.  A press locks the monster if none is locked
 * (the one in sight now: thumbSide.js chargeLock, no attack of its own), puts
 * the lock in place this moment (targeting.js updateTargeting, the one writer
 * of S.lockedTarget, which in this mode locks the latch's id) and dashes at it
 * (abilities.js maybeSwordDash: the sword's lunge, reach 900, cooldown 2500
 * ms; its body's move is BroTown's S._bashDash; the worker allows it as it
 * always has: nothing on the worker changes).  During the cooldown the button
 * is dimmed with the sweep, as Whirlwind is.  Its picture is the game's own
 * sword (the weapon pill's, warmed on the loading screen: controlsPreload.js)
 * with three bold speed lines drawn behind it (no new picture), and its word,
 * "Charge", in the skin's tag (as Special's AIM / ON).
 * Its spot is its own on the right thumb's arc (thumbArc.js: the outer ring,
 * up and left of Block); off the arc it hangs where Whirlwind's slot would.
 * No key on a computer: the two buttons are a touch screen's only (latch.js
 * twoButtonsLive), so Charge never shows with a mouse.
 */

let _presses = 0, _dashes = 0;   /* the probe's counts, this page's */

/** The press: true when the dash went.  `S` the game's state. */
export function chargePress(S) {
  if (!S || !S.rpg) return false;
  if (!chargeShowing(S)) return false;   /* v2.3.6640: the one ask, below */
  if (twoButtonsLive() && chargeLock(S) == null) return false;
  try { updateTargeting(S); } catch (e) { /* the lock comes next frame; the dash below refuses without it */ }
  if (!twoButtonsLive() && !heldCharge(S)) return false;
  try { return maybeSwordDash(S) === true; } catch (e) { return false; }
}

// The default HUD uses the existing automatic lock. It has no latch sight phase.
// Reserve the skateboard socket only for a living monster outside sword reach.
function heldCharge(S, st) {
  if (!S || !S.player || twoButtonsLive() || !swordTouchMode() || !chargeBtnOn() || playerFightHoldsLock(S)) return false;
  const m = S.lockedTarget && S.lockedTarget.type === 'monster' && S.lockedTarget.ref;
  if (!m || m.alive === false || m.curHp <= 0 || !chargeMelee(S, st)) return false;
  const gap = engageGap(m, S.player);
  return gap > reachRange('melee', 1, meleeRangeMult(S.rpg)).in && gap <= DASH_MAX_REACH_PX;
}

/** v2.3.6640: is Charge on screen now (the controller's context socket:
 *  RideButton gives the socket up to it, padSkin.js ctxFor).  The resolver's
 *  one caller stays this file (sight.test 10). */
export function chargeShowing(S) {
  return !!S && !!S.rpg && (chargeShown(S, twoButtonsLive(), chargeMelee(S)) || heldCharge(S));
}

/** A melee weapon in hand, and the dash this character has. */
export function chargeMelee(S, status) {
  if (!S || !S.rpg) return false;
  const slot = S.rpg.activeSlot;
  if (slot === 'ranged' || slot === 'staff') return false;
  const st = status || abilityStatus(S, 'sworddash');
  return !!(st && st.visible && st.equipped !== false);
}

/* the three speed lines, bold and outlined dark as the painted icons are, so
   they read plainly at 44 points (the orchestrator, for the owner's "ease and
   clarity": Charge must not read as a second Attack) */
const LINES = [[12, 34, 38], [6, 50, 36], [12, 66, 38]];
function SpeedLines(props) {
  const s = props.size;
  const line = function (l, i, w, c) { return React.createElement('line', { key: i, x1: l[0], y1: l[1], x2: l[2], y2: l[1], stroke: c, strokeWidth: w, strokeLinecap: 'round' }); };
  return React.createElement('svg', { width: s, height: s, viewBox: '0 0 100 100', 'aria-hidden': 'true',
    style: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' } },
  LINES.map(function (l, i) { return line(l, 'o' + i, 14, '#141a1e'); }),
  LINES.map(function (l, i) { return line(l, 'f' + i, 8, props.grey ? '#9aa1a8' : '#ffd36a'); }));
}

/* v2.3.7194 (PERF): keep the flash clock even while the socket shows
   Ride. Hidden cooldowns need no renders. */
function readCharge(S, isLandscape, flashes) {
  const st = S && S.rpg ? abilityStatus(S, 'sworddash') : null;
  const now = Date.now();
  const flash = readyFlash(flashes, 'one', !!(st && st.cdLeft > 0), now);
  if (!st || (!chargeShown(S, twoButtonsLive(), chargeMelee(S, st)) && !heldCharge(S, st))) return null;
  const arc = thumbAnchor('charge', isLandscape);
  const col = arc ? null : rightCluster(isLandscape);
  /* v2.3.6640: in the controller, the context socket (padSpot.js); v2.3.6659: corner dock on controllerless touch */
  const at = touchFreeLive()
    ? { size: 48, right: 16, bottomPx: 14 }
    : padAnchor('charge', isLandscape, arc || { size: col.size, right: col.rightPx(1), bottomPx: col.bottomPx(1) });
  return chargeLook(st, at, padHeld('charge', dashFacts(S, 'sworddash', now)), flash);
}

export function ChargeButton(props) {
  usePadWidth();   /* v2.3.6641: redrawn when the world's width moves (padSpot.js; card PAD part 4) */
  const stateRef = props.stateRef;
  const isLandscape = props.isLandscape;
  const [, setTick] = React.useState(0);
  const flashes = React.useRef(null);
  const store = React.useRef(null);
  if (!flashes.current) flashes.current = Object.create(null);
  if (!store.current) store.current = drawStore();
  const view = readCharge(stateRef && stateRef.current, isLandscape, flashes.current);
  const shown = !!view;
  /* A resize or parent render can show a different state between polls. */
  React.useLayoutEffect(function () { store.current.key = view && view.key; });
  React.useEffect(function () {
    const id = setInterval(function () {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const state = stateRef && stateRef.current;
      if (!shown && (!state || !state.rpg)) return;
      const next = readCharge(state, isLandscape, flashes.current);
      if (drawNow(store.current, next && next.key, next && next.moving)) {
        React.startTransition(function () { setTick(v => v + 1); });
      }
    }, 200);
    return function () { clearInterval(id); };
  }, [stateRef, isLandscape, shown]);
  if (typeof window !== 'undefined') {
    /* QA probe, house style (__btShieldBtn, __btSpecialBtn): why it is or is not on screen */
    window.__btChargeBtn = function () {
      const s2 = stateRef && stateRef.current;
      if (!s2 || !s2.rpg) return { shown: false };
      const st2 = abilityStatus(s2, 'sworddash');
      return { shown: chargeShown(s2, twoButtonsLive(), chargeMelee(s2)) || heldCharge(s2), melee: chargeMelee(s2),
        phase: s2._thumbPhase || 'calm', sight: s2._sightPhase || 'none', latch: s2._latchPhase || 'idle',
        cdLeft: st2 ? st2.cdLeft : null, presses: _presses, dashes: _dashes };
    };
  }
  if (!shown || touchFreeLive()) return null;
  const { at, ready, skinState } = view;
  const size = at.size;
  const right = at.right;
  const bottomPx = at.bottomPx;
  const grey = skinState !== 'normal';
  const art = Math.round(size * 0.62);

  const press = function (e) {
    e.preventDefault();
    e.stopPropagation();
    pressOn(e);
    const s = stateRef && stateRef.current;
    if (!s) return;
    _presses++;   /* QA: the probe's counts (window.__btChargeBtn) */
    if (chargePress(s)) _dashes++;
  };
  return React.createElement('div', {
    className: 'bt-desktop-hide',
    'data-charge': ready ? 'ready' : 'cooling',
    'data-uisfx': 'off',
    role: 'button',
    'aria-label': 'Charge',
    onTouchStart: press,
    onTouchEnd: function (e) { e.preventDefault(); e.stopPropagation(); pressOff(e); },
    onTouchCancel: pressOff,
    onTouchMove: function (e) { e.stopPropagation(); },
    onMouseDown: press,
    onMouseUp: pressOff,
    onMouseLeave: pressOff,
    onContextMenu: function (e) { e.preventDefault(); },
    style: {
      position: 'fixed', right: right, bottom: ctlBottom(bottomPx),
      width: size, height: size, borderRadius: '50%',
      /* above the zones (z6) and the attack disc's box (z30), as its neighbours */
      zIndex: 31, pointerEvents: 'auto',
      /* TRAPS 229: manipulation (its touchstart's preventDefault already
         keeps a pan or a zoom from starting on it) */
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent', WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none',
    },
  }, React.createElement(Skin, { size: size, tone: 'slate', state: skinState, progress: view.progress, flash: view.flash,
    pad: at.pad ? 'charge' : null, face: at.face, dy: at.dy,   /* v2.3.6640: the painted face, no word (the mockup's) */
    held: view.held },   /* v2.3.6945 (card OG part 25): held down while the dash runs (padHeld.js) */
    React.createElement('span', { className: 'bt-skin-art', 'data-icon': 'charge', style: { position: 'relative', display: 'block', width: size, height: size } },
      React.createElement(SpeedLines, { size: size, grey: grey }),
      React.createElement('img', { src: grey ? WPN_PILL_ICONS.melee.off : WPN_PILL_ICONS.melee.on, alt: '', draggable: false, width: art, height: art,
        style: { position: 'absolute', left: '60%', top: '50%', width: art, height: art, transform: 'translate(-50%,-50%)', objectFit: 'contain', pointerEvents: 'none' } })),
    /* its word, as Special's state words (SkinTag): the right side's buttons carry words there */
    React.createElement(SkinTag, null, 'Charge')));
}

/* The idle census can identify this control in a production build. */
ChargeButton.displayName = 'ChargeButton';
