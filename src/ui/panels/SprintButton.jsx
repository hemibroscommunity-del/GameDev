import React from 'react';
import { sprintAnchor, ctlBottom } from './ShieldButton.jsx';
import { usePadButtons } from './padTier.js';
import { padAnchor, usePadWidth, padLive, touchFreeLive } from './padSpot.js';   /* v2.3.6642: clear of the controller's tier (card PAD part 6) */
import { sprintSupported, sprintArmed, isSprinting, toggleSprint } from '@/game/sprint.js';
import { sprintFuel } from '@/game/sprintArc.js';   /* v2.3.7022: the rim and the fade read the sprint's pool when the worker has one */
import { isWheelSwimming } from '@/game/wheelSwim.js';
import { pushDmgPopup } from '@/game/combatHelpers.js';
import { cue } from '@/game/eventSounds.js'; /* v2.3.3462: the "denied" tick */
import { rimSprintLive } from '@/game/stickZones.js';   /* v2.3.6545: in the two buttons the stick's rim sprints, and this button is not drawn (card CT item 6) */
import { Skin, PaintedIcon, ICON_URL, pressOn, pressOff } from './controlSkin.jsx'; /* v2.3.3018: the owner's mockup */

/* ═══ v2.3.3006: THE SPRINT BUTTON, RIGHT OF THE MOVEMENT STICK ═══
 *
 * Owner, 2026-10-03: "Also adding a sprint button by the left joystick that
 * drains down stamina but makes you run about 33% faster until it drains out.
 * Maybe just to the right of the left joystick".
 *
 * A TAP turns it on; you then run at SPRINT_MULT of your walk while you move,
 * spending stamina, until the bar is empty, you tap it again, you stand still,
 * or you raise the shield, attack or go into the water (game/sprint.js has the
 * rules, server/src/sprint.js the bill).  This file only draws and turns it
 * on and off.
 *
 * WHERE: sprintAnchor (ShieldButton.jsx).  v2.3.3106: just north of the
 * ATTACK disc (the owner: "put the sprint button near the right joystick
 * instead of the left maybe just north of it"), Special and Whirlwind moving
 * up or aside for it in a fight -- it was right of the movement disc.
 *
 * WHAT IT SHOWS (v2.3.3018: in the owner's mockup's look -- see the note by
 * the render; the word went and the rim is the gold ring):
 *   - the winged boot (the game's own "move speed" picture, unused until now)
 *     and the word SPRINT under it, small, inside the rim;
 *   - a RIM that is the stamina you have: lit round the edge for what is
 *     left, dark for what is spent, running down as you sprint -- the
 *     owner's "until it drains out", on the button your thumb just left;
 *   - lit (warm fill, light brass rim) while it is on, the Lantern Slate rest
 *     look (slate, brass rim) while it is off -- the shield button's two
 *     looks, so the left side reads like the right;
 *   - faded under SPRINT_MIN_START stamina, when a tap would be refused.  A
 *     refused tap shakes the button and says "Not enough energy!" over your
 *     head, the abilities' own words: a control that silently does nothing
 *     reads as broken.
 * It is not drawn at all against a worker without caps.sprint (an old worker
 * would snap every sprint back), while you swim (no sprinting in the water,
 * like the special and shield buttons), or dead.
 *
 * IT MUST SWALLOW ITS OWN TOUCHES.  It sits on [data-joyzone="R"] (z6) since
 * v2.3.3106, where a touchstart aims and attacks and a tap may jump (it sat on
 * the "L" zone, where a touchstart begins a walk and a quick release dodges).  Every touch event
 * is stopped here, and it toggles on a real TAP -- a release near where it
 * began, soon enough -- so a thumb that lands on it while starting to walk
 * does not switch the sprint.  The weapon button under the stick works the
 * same way (WeaponSwapButton.jsx).
 *
 * On a keyboard, Shift is the sprint (held, not tapped: BroTown passes it to
 * updateSprint), and this button is hidden with the other touch controls
 * (bt-desktop-hide). */
/* v2.3.3018: one copy of the URL, in controlSkin.  v2.3.4130: the owner's
   "different icons for ... sprint": our own winged foot (ICON_URL.sprint),
   cream on the dark button, for the game's winged boot */
const ICON = ICON_URL.sprint;

/* A tap is a release within this far of the press, inside this long -- the
   weapon button's numbers; nothing else listens to this patch. */
const TAP_SLOP_PX = 14;
const TAP_MAX_MS = 600;
/* How often the view is read.  It re-renders only when what is drawn changes
   (the ring in whole stamina points), so a sprint costs ~11 renders a second
   and standing still costs none. */
const POLL_MS = 100;
/* A touch's mouse echo arrives within this of its touchend; it is not a
   second tap. */
const GHOST_MS = 700;

export const SPRINT_TIRED_NOTE = 'Not enough energy!';   /* abilities.js's own words */
const SPRINT_TIRED_COLOR = '#F2C14E';

/** What the button draws, as plain data (and the key it re-renders on), or
    null when it is not drawn. */
export function sprintButtonView(S) {
  if (!S || !S.rpg) return null;
  if (!sprintSupported(S)) return null;
  var R = S.rpg;
  if (typeof R.hp === 'number' && R.hp <= 0) return null;
  if (isWheelSwimming(S)) return null;
  var on = sprintArmed(S);
  var running = isSprinting(S);
  /* v2.3.7022 (card SPR part 3): against a worker with the sprint's own pool
     the rim is the POOL and the face fades only while it is spent (a tap
     would be refused); without it, the stamina, as before (game/sprintArc.js) */
  var fuel = sprintFuel(S, Date.now());
  var max = R.maxStamina > 0 ? R.maxStamina : 100;
  return {
    on: on,
    running: running,
    tired: fuel.tired,
    frac: fuel.frac,
    pool: fuel.pool,
    key: (on ? 1 : 0) + '|' + (running ? 1 : 0) + '|' + (fuel.tired ? 1 : 0) + '|' + fuel.pts + '|' + (fuel.pool ? 'pool' : max),
  };
}

/** v2.3.6545: a sprint refused for stamina, said as the button says it: the
 *  words over your head and the denied tick.  The button's tap and the
 *  stick's rim (game/stickZones.js rimSprint, once a push) share it. */
export function sprintTiredSay(s, now) {
  if (s.player) pushDmgPopup(s, s.player.x, s.player.y - 30, SPRINT_TIRED_NOTE, SPRINT_TIRED_COLOR, { ts: now });
  cue('denied');   /* v2.3.3462: a refusal is heard (the owner's "denied" tick) */
}

function fmt(n) { return (Math.round(n * 100) / 100).toFixed(2); }

// The poll must detect a switch back to Button. While the stick handles
// sprint, skip fuel updates for the hidden button and leave its well empty.
function visibleSprintView(S) {
  return (rimSprintLive() && !touchFreeLive()) ? null : sprintButtonView(S);
}

export function SprintButton(props) {
  usePadWidth();   /* v2.3.6642: redrawn when the world's width moves (padSpot.js) */
  var stateRef = props.stateRef;
  var isLandscape = props.isLandscape;
  var _t = React.useState(0);
  var setTick = _t[1];
  /* re-keys the face so the shake restarts on every refused tap */
  var _n = React.useState(0);
  var nope = _n[0], setNope = _n[1];
  const view = visibleSprintView(stateRef && stateRef.current);
  var keyRef = React.useRef(view ? view.key : '');
  var touchRef = React.useRef(null);
  var lastTouchEndRef = React.useRef(0);
  var mouseDownRef = React.useRef(false);

  React.useEffect(function () {
    /* the picture is in the cache before the button first shows */
    try { var im = new Image(); im.src = ICON; } catch (e) { /* no DOM */ }
    var id = setInterval(function () {
      var v = visibleSprintView(stateRef && stateRef.current);
      var k = v ? v.key : '';
      if (k !== keyRef.current) {
        keyRef.current = k;
        setTick(function (x) { return (x + 1) % 1000000; });
      }
    }, POLL_MS);
    return function () { clearInterval(id); };
  }, [stateRef]);

  /* QA probe (house style: __btShieldBtn): what the button thinks, which a
     screenshot cannot say. */
  if (typeof window !== 'undefined') {
    window.__btSprintBtn = function () {
      var s2 = stateRef && stateRef.current;
      var v = sprintButtonView(s2);
      var sp = s2 && s2._sprint;
      return { shown: !!v && (!rimSprintLive() || touchFreeLive()), rim: rimSprintLive(), view: v, supported: sprintSupported(s2), armed: sprintArmed(s2), running: isSprinting(s2),
        how: sp ? sp.how : null, why: sp ? sp.why : null, n: sp ? sp.n : 0,
        stamina: s2 && s2.rpg ? s2.rpg.stamina : null };
    };
  }
  usePadButtons(view && padLive() ? 'sprint' : null);
  if (!view) return null;
  var freeTouch = touchFreeLive();
  var anchor = freeTouch
    ? { size: 48, left: 16, bottomPx: 14 }
    : padAnchor('sprint', isLandscape, sprintAnchor(isLandscape));
  var size = anchor.size;

  var tap = function () {
    var s = stateRef && stateRef.current;
    if (!s) return;
    var now = Date.now();
    var ok = toggleSprint(s, now);
    if (!ok && s._sprint && s._sprint.why === 'tired' && s._sprint.refusedAt === now) {
      sprintTiredSay(s, now);   /* v2.3.6545: the words and the tick, shared with the stick's rim */
      setNope(function (x) { return x + 1; });
    }
    keyRef.current = '';
    setTick(function (x) { return (x + 1) % 1000000; });
  };
  var onTouchStart = function (e) {
    e.preventDefault(); e.stopPropagation();
    pressOn(e);   /* v2.3.3018: the sheet's Pressed */
    var t = e.changedTouches && e.changedTouches[0];
    touchRef.current = t ? { x: t.clientX, y: t.clientY, at: Date.now(), id: t.identifier } : null;
  };
  var onTouchMove = function (e) { e.stopPropagation(); };
  var onTouchEnd = function (e) {
    e.preventDefault(); e.stopPropagation();
    pressOff(e);
    lastTouchEndRef.current = Date.now();
    var st = touchRef.current;
    touchRef.current = null;
    if (!st) return;
    var t = null;
    var list = e.changedTouches || [];
    for (var i = 0; i < list.length; i++) if (list[i].identifier === st.id) t = list[i];
    if (!t) return;
    var dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (dx * dx + dy * dy <= TAP_SLOP_PX * TAP_SLOP_PX && Date.now() - st.at <= TAP_MAX_MS) tap();
  };
  var onTouchCancel = function (e) { e.stopPropagation(); pressOff(e); touchRef.current = null; };
  /* A mouse (a touch laptop, a desktop browser in a phone-sized window): a
     click is a tap, but not the echo of a touch that was already one. */
  var onMouseDown = function (e) { e.preventDefault(); e.stopPropagation(); pressOn(e); mouseDownRef.current = true; };
  var onMouseUp = function (e) {
    e.preventDefault(); e.stopPropagation();
    pressOff(e);
    var pressed = mouseDownRef.current;
    mouseDownRef.current = false;
    /* pressed here, and not a touch's echo */
    if (!pressed || Date.now() - lastTouchEndRef.current < GHOST_MS) return;
    tap();
  };

  var on = view.on;
  /* THE RIM IS THE STAMINA.  A ring round the edge, lit for the stamina you
     have and dark for what is spent: the owner's "until it drains out", drawn
     as the button's own edge running down.
     ═══ v2.3.3018: THE MOCKUP'S BOOT, ON THE MOCKUP'S BUTTON ═══
     The owner's mockup draws Sprint as the winged boot alone on a gold-ringed
     button.  So the word SPRINT is gone, the boot is bigger, and the rim is
     the skin's GOLD ring itself running down (controlSkin's `meter`: the spent
     share goes dark) -- the same meter, now on the ring the mockup gives every
     control.
       off       Normal
       on        the sheet's Ready / Charged on the warm face -- lit, glowing:
                 the latched state, as the shield's UP
       tired     Disabled (it was a 0.45 fade) -- a tap is refused, shakes
                 and says "Not enough energy!" */
  var lit = Math.max(0, Math.min(1, view.frac));
  var skinState = on ? 'on' : (view.tired ? 'disabled' : 'normal');
  var icon = Math.round(size * 0.7);
  /* ═══ v2.3.3920: ON GLOWS, THE STAMINA IS AN ARC, TIRED IS UNMISTAKABLE ═══
     The owner: "The boot with the wing button is tapped once to make the
     character sprint until their energy runs out (or until the button is
     tapped again)", and from the design review they adopted: "keep the artwork
     concept but improve the state feedback.  When sprinting is active, give
     its border a strong glow and perhaps a circular energy indicator.  When
     stamina is depleted, show an unmistakable exhausted state."
       on     a strong gold glow ring round the button (box-shadows, never a
              CSS filter over the game: the iOS grain), pulsing slowly
              (opacity only, bt-sprint-glow)
       all    a clear 3 px stamina arc just outside the button, gold, running
              down clockwise from the top as you run (the skin's dark meter on
              the ring stays out: one meter, not two)
       tired  the grey face (the skin's Disabled), the boot dimmed, the arc
              empty and its track red; a tap still shakes and says "Not
              enough energy!"
     data-sprint-state on | off | tired, for the tests (data-sprint keeps its
     four values, running included). */
  var sState = on ? 'on' : (view.tired ? 'tired' : 'off');
  var ARC_W = 3;
  var arcR = size / 2 + 1 + ARC_W / 2;   /* 1 px of air off the ring */
  var box = size + 2 * (arcR + ARC_W / 2 - size / 2);
  var circ = 2 * Math.PI * arcR;
  var arcSvg = React.createElement('svg', {
    'aria-hidden': 'true', 'data-sprint-arc': fmt(view.tired ? 0 : lit),
    width: box, height: box, viewBox: '0 0 ' + fmt(box) + ' ' + fmt(box),
    style: { position: 'absolute', left: (size - box) / 2, top: (size - box) / 2, pointerEvents: 'none', overflow: 'visible' },
  },
  React.createElement('circle', {
    cx: box / 2, cy: box / 2, r: arcR, fill: 'none', strokeWidth: ARC_W,
    stroke: view.tired ? 'rgba(226,74,58,.92)' : 'rgba(12,16,20,.62)',
  }),
  !view.tired && lit > 0.001 ? React.createElement('circle', {
    cx: box / 2, cy: box / 2, r: arcR, fill: 'none', strokeWidth: ARC_W, strokeLinecap: 'butt',
    stroke: on ? '#FFD66B' : '#E6AE52',
    strokeDasharray: fmt(lit * circ) + ' ' + fmt(circ),
    transform: 'rotate(-90 ' + fmt(box / 2) + ' ' + fmt(box / 2) + ')',
  }) : null);
  var glow = on ? React.createElement('span', {
    key: 'glow', className: 'bt-sprint-glow', 'aria-hidden': 'true',
    style: {
      position: 'absolute', inset: -2, borderRadius: '50%', pointerEvents: 'none',
      boxShadow: '0 0 0 2px rgba(255,214,107,.95), 0 0 12px 5px rgba(255,190,70,.75)',
    },
  }) : null;

  return React.createElement('div', {
    className: 'bt-desktop-hide bt-sprint-btn',
    'data-sprint': on ? (view.running ? 'running' : 'on') : (view.tired ? 'tired' : 'off'),
    'data-sprint-state': sState,   /* v2.3.3920: on | off | tired */
    'data-uisfx': 'off',   /* the menu click is not this control's sound */
    role: 'button',
    'aria-label': on ? 'Sprint on' : 'Sprint',
    'aria-pressed': on ? 'true' : 'false',
    onTouchStart: onTouchStart,
    onTouchMove: onTouchMove,
    onTouchEnd: onTouchEnd,
    onTouchCancel: onTouchCancel,
    onMouseDown: onMouseDown,
    onMouseUp: onMouseUp,
    onContextMenu: function (e) { e.preventDefault(); },
    style: {
      position: 'fixed',
      left: anchor.left,
      right: anchor.right,   /* v2.3.3106: over the attack disc; v2.3.7383: left side in touchFreeLive */
      bottom: ctlBottom(anchor.bottomPx),
      width: size, height: size,
      zIndex: 31,
      touchAction: 'none',
      WebkitTapHighlightColor: 'transparent',
      WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none',
    },
  },
  React.createElement('div', {
    key: 'face' + nope,
    className: nope ? 'bt-sprint-nope' : undefined,
    'data-rim': fmt(lit),   /* the stamina the rim shows, for anything reading the page */
    style: { position: 'absolute', inset: 0, borderRadius: '50%', pointerEvents: 'none' },
  },
  /* No filter at any time (the iOS grain over the canvas, CLAUDE.md); the
     skin's meter keeps the charge pie's fixed-point dasharray (the v2.3.10
     incident). */
  glow,
  React.createElement(Skin, {
    size: size, tone: on ? 'warm' : 'slate', state: skinState,
  }, React.createElement(PaintedIcon, { src: ICON, name: 'boot', size: icon, dim: view.tired })),
  arcSvg));
}
