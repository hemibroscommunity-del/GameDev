import React from 'react';
import { jumpAnchor, ctlBottom, discRight, RBTN, LBTN } from './ShieldButton.jsx';
import { triggerJump } from '@/game/jumpActions.js';
import { jumpAirborne } from '@/game/jump.js';
import { isWheelSwimming } from '@/game/wheelSwim.js';
import { jumpButtonWanted, screenTapJumpOn } from '@/game/tapJump.js'; /* v2.3.3105; v2.3.6657: screen-tap jump replaces button on pad */
import { padHeld, jumpFacts } from '@/game/padHeld.js';   /* v2.3.6945: held down through the jump's cycle (card OG part 25) */
import { Skin, JumpGlyph, jumpGlyphKind, PaintedIcon, ICON_URL, pressOn, pressOff } from './controlSkin.jsx'; /* v2.3.3018: the owner's mockup; v2.3.3721: a plain jump mark */
import { fineInput } from '../../game/deviceProfile.js';   /* v2.3.4804: the device profile */
import { thumbAnchor } from './thumbSpot.js';   /* v2.3.6549: the two buttons' right thumb's arc (card CT part 16) */
import { padAnchor, padLive, usePadWidth, touchFreeLive } from './padSpot.js';   /* v2.3.6640: its socket in the controller (card PAD); v2.3.6659: hidden on controllerless touch */
import { winVw } from '@/ui/mobile/playViewport.js';   /* v2.3.6241: the window's width, kept (card HB PR 2) */

/* ═══ v2.3.3017: THE JUMP BUTTON, BENEATH THE ATTACK DISC ═══
 *
 * Owner, 2026-10-03: "start working on real jumping", the button "beneath
 * the right joystick" (jumpAnchor in ShieldButton.jsx says where and why).
 * game/jump.js has the rules, game/jumpActions.js takes off; this file only
 * draws the button and presses it.
 *
 * IT JUMPS ON THE PRESS, not the release: a jump is a reflex, and the sprint
 * button's tap test (a release near the press, in time) would put a tenth of
 * a second and a lifted thumb between wanting it and getting it.  Holding it
 * does nothing more; another press jumps again once you have landed.
 *
 * IT MUST SWALLOW ITS OWN TOUCHES.  It lies on [data-joyzone="R"], where a
 * touch begins an attack, an aim or a flick: every touch event is stopped
 * here, so a jump never swings.
 *
 * WHAT IT SHOWS: an arrow up and the word JUMP, the Lantern Slate rest look
 * (slate, brass rim) of the sprint and shield buttons, lit warm while you are
 * in the air.  (v2.3.3018: the owner's mockup's blue arrow on the gold ring,
 * and no word -- see the render below.)  Not drawn while you swim (you cannot
 * jump out of the water -- climb out first) or dead.  A keyboard jumps with X
 * (desktopControls.js), and this button hides with the other touch controls
 * (bt-desktop-hide). */

/* ═══ v2.3.3105: PUT AWAY -- A TAP ON THE RIGHT STICK JUMPS NOW ═══
 * Owner: "Do you think the right virtual joystick tap can be the jump button?
 * I think this would work well instead of the smaller dedicated jump button",
 * then "Try moving jump as tap on right joystick but prioritize other
 * contextual uses for the tap instead of jump first if any apply"
 * (game/tapJump.js, BroTown's rE).  The button is drawn only with `?jumpbtn`
 * in the address; its probe (__btJumpBtn) stays, and says `button`. */

/* ═══ v2.3.3681: BACK, FOR EVERYONE ═══
 * The owner, 2026-10-27: "Also while I'm thinking of it: I want a dedicated
 * button for jumping".  Drawn where v2.3.3017 put it, centred under the attack
 * disc (jumpAnchor; combatBandTopPx has counted its slot all along), unless
 * the address says `?jumpbtn=0`.  A tap on the stick still jumps as well, when
 * it has no other job.
 * v2.3.3712: no longer -- this button (and X) is the only jump; a free tap on
 * the stick attacks once (game/tapJump.js requestTapAttack).
 * v2.3.6657: Version 2 brushed-metal controller removes the Jump button again
 * (screenTapJumpOn(padLive())) so tapping the game screen jumps and Shield &
 * Active Weapon joysticks have extra breathing room. `?padskin=0` keeps this button. */

/* How often the view is read (re-rendered only when it changes). */
const POLL_MS = 80;
/* A touch's mouse echo arrives within this of its touchend; not a press. */
const GHOST_MS = 700;
/* v2.3.3799: the doors' button over Jump's top, upright: 8 px of air and
   the 3 px its pulse swells by (promptPulse, scale 1.04) */
const JUMP_PROMPT_AIR = 12;
/* ...8 px clear of the move stick and the disc, and 150 px at most */
const PROMPT_SIDE_AIR = 8;
/* ...and the 3 px each side its pulse swells by (promptPulse, scale 1.04:
   on a 320 px phone it came 6 px from the disc at the swell's top) */
const PROMPT_SWELL = 3;
const PROMPT_MAX_W = 150;

/** What the button draws, as plain data (and its re-render key), or null
    when it is not drawn. */
export function jumpButtonView(S) {
  if (!S || !S.rpg || !S.player) return null;
  var R = S.rpg;
  if (typeof R.hp === 'number' && R.hp <= 0) return null;
  if (isWheelSwimming(S)) return null;
  var now = Date.now();
  var air = jumpAirborne(S, now);
  /* v2.3.6945 (card OG part 25): the face held down through the jump's cycle, to the landing's rest's end (padHeld.js) */
  var held = padHeld('jump', jumpFacts(S, now));
  return { air: air, held: held, key: (air ? 'air' : 'ground') + '|' + held };
}

export function JumpButton(props) {
  usePadWidth();   /* v2.3.6641: redrawn when the world's width moves (padSpot.js; card PAD part 4) */
  var stateRef = props.stateRef;
  var isLandscape = props.isLandscape;
  var _t = React.useState(0);
  var setTick = _t[1];
  var keyRef = React.useRef('');
  var lastTouchEndRef = React.useRef(0);

  React.useEffect(function () {
    var id = setInterval(function () {
      var v = jumpButtonView(stateRef && stateRef.current);
      var k = v ? v.key : '';
      if (k !== keyRef.current) {
        keyRef.current = k;
        setTick(function (x) { return (x + 1) % 1000000; });
      }
    }, POLL_MS);
    return function () { clearInterval(id); };
  }, [stateRef]);

  /* ═══ v2.3.3799: THE DOORS' BUTTON STANDS ABOVE JUMP ═══
     Jump went south-west of the disc on its ring (jumpAnchor), into the strip
     just over the band where the doors' "Enter" button (.bt-interact-prompt,
     +24) stands.  While Jump is drawn upright on a touch screen, the page
     says where a prompt may stand -- over Jump's top (--bt-jump-clear: its
     top and the air), between the move stick's right edge and the disc's
     left, each with 8 px of air: its centre (--bt-prompt-cx) and its widest
     (--bt-prompt-w, 150 px at most; on a 320 px phone the room is ~90 px,
     and the prompt draws small, without its picture: data-jump-clear="narrow")
     -- and game.css stands the prompts with no place of their own there.
     Jump gone (dead, swimming, ?jumpbtn=0, or v2 controller), sideways, or on
     a computer (no Jump button): the prompt is where it always was. */
  var jumpClearRef = React.useRef(null);
  React.useEffect(function () {
    var root = typeof document !== 'undefined' && document.documentElement;
    if (!root) return;
    var fine = fineInput();   /* v2.3.4804: the device profile */
    var btnOn = !screenTapJumpOn(padLive(), touchFreeLive()) && jumpButtonWanted();
    var on = !isLandscape && !fine && !!jumpButtonView(stateRef && stateRef.current) && btnOn;
    if (!on) {
      if (jumpClearRef.current !== 'off') {
        jumpClearRef.current = 'off';
        root.removeAttribute('data-jump-clear');
      }
      return;
    }
    var a = thumbAnchor('jump', false) || jumpAnchor(false);   /* v2.3.6549: the prompt clears Jump where it stands (the thumb's arc in the two buttons) */
    var vw = winVw() || 390;   /* v2.3.6241: kept till the window moves (playViewport.js winVw) */
    var lo = LBTN.left + LBTN.w + PROMPT_SIDE_AIR + PROMPT_SWELL;
    var hi = vw - discRight(false) - RBTN.w - PROMPT_SIDE_AIR - PROMPT_SWELL;
    var w = Math.max(0, Math.min(PROMPT_MAX_W, hi - lo));
    var cx = Math.max(lo + w / 2, Math.min(vw / 2 - 10, hi - w / 2));
    var clearPx = (a.bottomPx + a.size + JUMP_PROMPT_AIR) + 'px';
    var cxPx = Math.round(cx) + 'px';
    var wPx = Math.floor(w) + 'px';
    var attr = w < PROMPT_MAX_W ? 'narrow' : '1';
    var sig = clearPx + '|' + cxPx + '|' + wPx + '|' + attr;
    /* v2.3.7182: only write root CSS vars / attribute when values actually change */
    if (jumpClearRef.current === sig) return;
    jumpClearRef.current = sig;
    root.style.setProperty('--bt-jump-clear', clearPx);
    root.style.setProperty('--bt-prompt-cx', cxPx);
    root.style.setProperty('--bt-prompt-w', wPx);
    root.setAttribute('data-jump-clear', attr);
  });
  React.useEffect(function () {
    return function () {
      var root = typeof document !== 'undefined' && document.documentElement;
      if (root) root.removeAttribute('data-jump-clear');
    };
  }, []);
  /* ...and read again when the screen changes size, or the address (QA) */
  React.useEffect(function () {
    var again = function () { setTick(function (x) { return (x + 1) % 1000000; }); };
    window.addEventListener('resize', again);
    return function () { window.removeEventListener('resize', again); };
  }, []);

  /* QA probe (house style: __btSprintBtn): what the button and the jump
     think, which a screenshot cannot say. */
  if (typeof window !== 'undefined') {
    window.__btJumpBtn = function () {
      var s2 = stateRef && stateRef.current;
      var v = jumpButtonView(s2);
      var j = s2 && s2._jump;
      var screenTap = screenTapJumpOn(padLive(), touchFreeLive());
      var btnWanted = !screenTap && jumpButtonWanted();
      return { shown: !!v && btnWanted, button: btnWanted, screenTap: screenTap, air: !!(v && v.air), count: (s2 && s2._jumpCount) || 0, tapAttacks: (s2 && s2._tapAttacks) || 0 /* v2.3.3712: was tapJumps (v2.3.3105), the stick's taps that jumped */, why: s2 ? s2._jumpWhy || null : null,
        jump: j ? { t0: j.t0, dur: j.dur, peak: j.peak, dx: j.dx, dy: j.dy } : null, landAt: (s2 && s2._jumpLandAt) || 0 };
    };
  }
  var S = stateRef && stateRef.current;
  var view = jumpButtonView(S);
  if (!view || screenTapJumpOn(padLive(), touchFreeLive()) || !jumpButtonWanted()) return null;   /* v2.3.6659: right-screen tap jumps on controllerless touch */

  var anchor = thumbAnchor('jump', isLandscape) || jumpAnchor(isLandscape);   /* v2.3.6549: beside Attack on the thumb's arc in the two buttons */
  anchor = padAnchor('jump', isLandscape, anchor);
  var size = anchor.size;

  var press = function () {
    var s = stateRef && stateRef.current;
    if (!s) return;
    triggerJump(s);
    keyRef.current = '';
    setTick(function (x) { return (x + 1) % 1000000; });
  };
  var onTouchStart = function (e) {
    e.preventDefault(); e.stopPropagation();
    pressOn(e);   /* v2.3.3018: the sheet's Pressed */
    press();
  };
  var stop = function (e) { e.stopPropagation(); };
  var onTouchEnd = function (e) {
    e.preventDefault(); e.stopPropagation();
    pressOff(e);
    lastTouchEndRef.current = Date.now();
  };
  /* A mouse (a touch laptop, a desktop browser in a phone-sized window): a
     press is a press, but not the echo of a touch that already was one. */
  var onMouseDown = function (e) {
    e.preventDefault(); e.stopPropagation();
    if (Date.now() - lastTouchEndRef.current < GHOST_MS) return;
    press();
  };

  var air = view.air;
  /* v2.3.3721: no longer the mockup's blue arrow: the Lantern Slate rest look
     of Sprint and Block (slate face, gold ring) with a plain jump mark, lit
     warm in the air as before */
  /* ═══ v2.3.3018: THE MOCKUP'S JUMP ═══
     The owner's mockup draws this button as a bold blue arrow on a gold-ringed
     button, and no word (controlSkin, as every control): Normal on the ground,
     the sheet's Ready / Charged on the warm face while you are in the air. */
  return React.createElement('div', {
    className: 'bt-desktop-hide bt-jump-btn',
    'data-column': anchor.pad && anchor.height ? 'jump' : undefined,   /* v2.3.6654: the whole key is live */
    'data-jump': air ? 'air' : 'ground',
    'data-uisfx': 'off',   /* the menu click is not this control's sound */
    role: 'button',
    'aria-label': 'Jump',
    onTouchStart: onTouchStart,
    onTouchMove: stop,
    onTouchEnd: onTouchEnd,
    onTouchCancel: function (e) { e.stopPropagation(); pressOff(e); },
    onMouseDown: function (e) { pressOn(e); onMouseDown(e); },
    onMouseUp: function (e) { e.preventDefault(); e.stopPropagation(); pressOff(e); },
    onMouseLeave: pressOff,
    onContextMenu: function (e) { e.preventDefault(); },
    style: {
      position: 'fixed',
      right: anchor.right,
      bottom: ctlBottom(anchor.bottomPx - (anchor.pad && anchor.height ? (anchor.height - size) / 2 : 0)),
      width: size, height: anchor.pad && anchor.height || size,
      /* v2.3.3799: touched by its circle, not its box: on the ring south-west
         of the disc, the box's corner reached into the disc's circle, and a
         touch there jumped (a browser takes a touch by the rounded shape) */
      borderRadius: '50%',
      zIndex: 31,
      touchAction: 'none',
      WebkitTapHighlightColor: 'transparent',
      WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none',
    },
  },
  React.createElement(Skin, { size: size, tone: air ? 'warm' : 'slate', state: air ? 'on' : 'normal', pad: anchor.pad ? 'jump' : null, face: anchor.face, dy: anchor.dy, held: view.held },
    /* v2.3.3526: the owner's round jump (card 11), the button's face.
       v2.3.3721: a plain arrow over the ground instead (the owner's pick of
       four: "I like option B for jump better") -- the owner: "the
       icon now for jump looks like a special ability" (controlSkin JumpGlyph) */
    /* v2.3.3920: a figure mid-leap over its arc (controlSkin JUMP_MARKS.leap).
       v2.3.4130: the owner's "different icons for jump": our own drawing of
       their leaping figure (ICON_URL.jump, a picture warmed on the loading
       screen); ?jumpicon=leap|arrow|... still wears a drawn mark for a tab */
    jumpGlyphKind() ? React.createElement(JumpGlyph, { size: Math.round(size * 0.68), kind: jumpGlyphKind() })
      : React.createElement(PaintedIcon, { src: ICON_URL.jump, name: 'jump', size: Math.round(size * 0.74) })));
}
