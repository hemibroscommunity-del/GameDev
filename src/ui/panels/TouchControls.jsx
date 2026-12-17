import React from 'react';
import { RBTN, LBTN, discRight, discBottom } from './ShieldButton.jsx'; /* v2.3.2472: LBTN -- the left disc's geometry, shared with SpecialButton */
import { SprintButton } from './SprintButton.jsx'; /* v2.3.3006 */
import { SprintArc } from './SprintArc.jsx';   /* v2.3.7022: the sprint's pool round the stick (card SPR part 3) */
import { RideButton } from './RideButton.jsx'; /* v2.3.3776: the skateboard */
import { QuickEatButton } from './QuickEatButton.jsx'; /* v2.3.3260 */
import { JumpButton } from './JumpButton.jsx'; /* v2.3.3017 */
import { ChargeButton } from './ChargeButton.jsx'; /* v2.3.6549: card CT part 16 */
import { Skin, RDISC_ICONS, AimReticle, WPN_PILL_ICONS } from './controlSkin.jsx'; /* v2.3.3018: the owner's mockup -- one skin for every control; v2.3.6546: the plain sword, the two buttons' Attack */
import { thumbAnchor } from './thumbSpot.js';   /* v2.3.6549: the two buttons' right thumb's arc (card CT part 16) */
import { padAnchor, padNow, usePadWidth, stickCleanLive } from './padSpot.js';   /* v2.3.6640: the controller (card PAD) */
import { PadHousings } from './PadHousings.jsx';
import { padArtUrl, padArtOn } from './controlSkin.jsx';
import { twoButtonsLive } from '@/game/latch.js'; /* v2.3.6541: the two buttons' turn ring (card CT PR 2); v2.3.6542: through the one gate */
import { turnRingRadius, rimSprintOn, rimSprinting } from '@/game/stickZones.js'; /* v2.3.6541: the turn ring's radius, CSS px (the turn's share of the disc's drawn radius; stick-zones 7b reads this call); v2.3.6545: the rim's sprint lights it */

/* ═══ v2.3.6545: THE TURN RING SAYS "SPRINTING" (card CT item 6) ═══
 * In the two buttons the thumb pushed past the disc's rim sprints
 * (game/stickZones.js rimSprint), and the sprint button is not drawn.  So
 * the turn ring is lit in the sprint's own colour, solid and warm, while a
 * sprint the rim started runs: no new art, no new sound.  Mounted only in
 * the ring (mode 5) with the rim on; it asks the state every RIM_POLL_MS
 * and redraws only on a change, the redraw a transition (a redraw on a
 * timer never holds a frame). */
const RIM_POLL_MS = 100;
export const RIM_SPRINT_COLOR = 'rgba(255,186,73,.95)';
function RimGlow(props) {
  var stateRef = props.stateRef;
  var _s = React.useState(false), on = _s[0], setOn = _s[1];
  React.useEffect(function () {
    var was = false;
    var id = setInterval(function () {
      var now = rimSprinting(stateRef && stateRef.current);
      if (now === was) return;
      was = now;
      React.startTransition(function () { setOn(now); });
    }, RIM_POLL_MS);
    return function () { clearInterval(id); };
  }, [stateRef]);
  /* drawn always and shown by its opacity: the poll runs for the ring's life
     either way (TRAPS 299: no `return null` with a live poll beside it) */
  return React.createElement('div', {
    'data-rimsprint': on ? 'on' : 'off', 'aria-hidden': 'true',
    style: { position: 'absolute', inset: -1.5, borderRadius: '50%', border: '2.5px solid ' + RIM_SPRINT_COLOR,
      boxShadow: '0 0 6px ' + RIM_SPRINT_COLOR, boxSizing: 'border-box', pointerEvents: 'none', opacity: on ? 1 : 0 },
  });
}

/* ═══ v2.3.3018: THE ATTACK DISC IS A GOLD-RINGED BUTTON WITH A PICTURE ═══
 * Owner: "Make the on screen buttons look more like the improved mockup."
 * The mockup's attack control is a round button, a thick gold ring round a
 * warm brown face, a SWORD in the middle and no word.  So:
 *
 *   - the painted metal (base.webp) and the dome knob (knob.webp) are gone
 *     for controlSkin's ring and face ("ember" tone);
 *   - the picture says what a press does, stamped per frame by BroTown's
 *     resolver beside the label it already stamps (`data-ricon` on the disc):
 *     the weapon in your hand's own Character-sheet picture (sword, bow,
 *     staff) to attack, the skill's picture to harvest (pickaxe on ore, axe
 *     on a log, rod, pan) -- and nothing while a harvest runs, when the mini
 *     tool of the gesture cue is the picture (v2.3.2760: "a second, bigger
 *     tool animating behind it was the same object twice");
 *   - the LABEL stays in the DOM with the same words (ATTACK, HARVEST, CHOP,
 *     REEL ...): it is the control's name to anything reading the page, and
 *     it is shown only as a small caption while a gesture is asked for (WAIT /
 *     PUMP / CHOP / REEL / FLIP), where the word is an instruction rather than
 *     a name -- `data-show` on it, BroTown's to stamp;
 *   - the picture rides the KNOB, so a drag to aim moves the sword the way the
 *     dome used to move (RKNOB_TRAVEL keeps it inside the ring).
 *
 * THE FOUR STATES THE RESOLVER ALREADY HAD, IN THE MOCKUP'S WORDS
 * (`data-rstate`, game.css):
 *   idle   painted for a moment after input, nothing to press -- the sheet's
 *          Disabled (grey), at the 0.5 the joystick socket always wore;
 *   lit    something to press (a resource, a plain swing) -- Normal;
 *   hot    a monster in play -- Ready / Charged: the ring lit and glowing and
 *          the face gone warm, which is the owner's own v2.3.2264 ask ("only
 *          during combat it changes color (like to orange) keeping its
 *          transparency") in the mockup's language -- the FACE still fades to
 *          0.45 so you see the monster through it (v2.3.2263), the ring and
 *          the picture stay at full strength;
 *   ghost  a monster under it -- the face nearly gone (0.08), the ring and a
 *          faded picture left as the outline (v2.3.2472).
 * Pressed is the thumb on it (`data-pressed`), whatever the state.
 *
 * The v2.3.2264 note below is kept as the record of why the disc goes warm;
 * the WASH it describes (an amber gradient layered over base.webp) went with
 * the sprite, and the two strings BroTown swapped went with it. */
export const RKNOB_TRAVEL = 0.6;

/* ═══ v2.3.2264: THE DISC SAYS "HOT", IT DOES NOT SAY "OFF" ═══
 * Owner, on v2.3.2263's see-through button: "the disc that holds the attack
 * button isn't [reading as active].  The problem is implying the button is
 * inactive when it's partially transparent.  Maybe only during combat it
 * changes color (like to orange) keeping its transparency."
 *
 * Exactly right, and it is the oldest convention in UI: a faded control means
 * DISABLED.  v2.3.2263 borrowed that appearance to stop the button covering
 * monsters, and so made it say the opposite of what it meant -- the button is
 * never more live than in the frames it had just started looking dead in.
 *
 * The transparency stays and the COLOUR carries the state instead.  A warm wash
 * over the grey metal, so the see-through disc reads as lit rather than greyed
 * out: the same pixels, warm instead of drained.
 *
 * ONE ELEMENT, TWO BACKGROUND LAYERS, rather than a tint node of its own.  CSS
 * paints the first background-image in the list ON TOP, which is the only way
 * to get colour over the sprite: a background-COLOUR paints underneath the
 * image, and base.webp is opaque edge to edge -- the v2.3.2251 note on this
 * very disc is about exactly that.  The resolver swaps between these two
 * strings and touches nothing else.
 *
 * #D68A3C is the amber the renderer already uses for a warm world mark, so this
 * is the palette's orange rather than a new one -- and it stays clear of both
 * marks in the combat language, where brass #D8A85F means "in reach" and red
 * #FF3C3C means "attacking".  The disc is neither: it is the button those two
 * are about. */
/* (v2.3.3018: the wash was `linear-gradient(rgba(214,138,60,0.62) ...)` over
   base.webp -- #D68A3C, the renderer's warm world mark.  The hot face in
   game.css is drawn round the same amber.)
   ...AND THE KNOB WAS PART OF THE SAME FACE.  Rendered from base.webp's dark
   well, the knob was a SEPARATE 42px sprite at zIndex 1, so v2.3.2263's fade
   reached the metal ring and stopped at the dome in the middle of it.  That
   lesson carries over to the new knob, which is the PICTURE: it takes the
   ghost fade with the face (BroTown's resolver), or "the button is
   see-through now" would stop at the sword. */

/* v2.3.3105: v2.3.3018's ORBIT -- two faint arcs round the attack button,
   broken where Block, Whirl and Spec sit, from the owner's mockup -- is gone.
   The owner, seeing them beside the see-through JUMP arrow: "remove the
   strange lines to the left and right of the button". */

/* === TouchControls — the left joystick + the contextual right BUTTON === */
/* v2.3.890: extracted verbatim from the floating-joystick sibling run
   in BroTown.jsx.  Render-only: the DOM refs are the SAME ref objects
   BroTown's touch effects bind to, passed through as props. */
/* ═══ v2.3.2242: THE RIGHT STICK IS A BUTTON ═══
   Owner: "The right thumbstick no longer acts as independent rotation
   angle. It becomes a slightly larger contextual button. ... The contextual
   button will say 'attack' on it."

   What went: the rod + knob sprites and the deflection math that fed them
   (handleRJoyMove), the shield-preview overlay the first tap of the old
   double-tap showed, and the legacy hidden shield joystick element
   (shieldJoyRef) that BroTown's dead sS/sM/sE handlers were bound to.

   What stayed, on purpose:
   - the class names (.bt-rjoy-zone / .bt-rjoy-base): the coach marks, the
     controls tutorial, the expanded-sheet dim rule in game.css and the QA
     rect probes all anchor on them, and nothing about "where the attack
     control is" changed;
   - the position (right:50, bottom: sheet-h + 70): SpecialChargePie and
     ElementBurstButton measure themselves off it -- they read the width
     from RBTN now instead of a hardcoded 83/98;
   - the base sprite (metal ring + centre well), which reads as a button
     just as well as it read as a stick socket;
   - the special-charge cooldown ring drawn inside the disc.

   THE DISC IS THE TOUCH TARGET NOW.  Since v2.3.816 the disc was visuals
   only (pointerEvents:none) and the whole right half of the screen
   (rZoneRef) was the input.  A button that fires from anywhere on half the
   screen is not a button, so the disc takes pointer events itself and
   BroTown binds the press/hold/flick handlers to rJoyRef.  rZoneRef keeps
   one job -- forwarding a plain tap to the canvas (lock a monster by
   tapping it, tap yourself to chat, tap a resource) -- and no longer aims
   or attacks.

   The label is the "contextual" half: BroTown stamps rLabelRef's text
   (ATTACK today; HARVEST arrives with the life-skill PR). */
export const TouchControls = React.memo(function TouchControls(props) {
  usePadWidth();   /* v2.3.6641: redrawn when the world's width moves (padSpot.js; card PAD part 4) */
  var stateRef = props.stateRef,
    lZoneRef = props.lZoneRef,
    rZoneRef = props.rZoneRef,
    joystickRef = props.joystickRef,
    lStickRef = props.lStickRef,
    knobRef = props.knobRef,
    lJoyPreviewRef = props.lJoyPreviewRef,
    rJoyRef = props.rJoyRef,
    rBodyRef = props.rBodyRef,   /* v2.3.2263: the disc's painted metal, faded on its own */
    rLabelRef = props.rLabelRef,
    rRingRef = props.rRingRef,   /* v2.3.2245: the wind-up / reps ring around the rim */
    rHintRef = props.rHintRef,   /* v2.3.2384: the gesture cue; v2.3.2760: the mini tool */
    /* v2.3.2258: the rod and knob are BACK -- the right control is a joystick
       again (see the aim block in BroTown's bM). */
    rStickRef = props.rStickRef,
    rKnobRef = props.rKnobRef,
    lWrapRef = props.lWrapRef,   /* v2.3.2246: the left disc's corner box — the visibility gate */
    rWrapRef = props.rWrapRef,   /* v2.3.2246: the right button's corner box — ditto */
    isLandscape = props.isLandscape;
  var arcA = thumbAnchor('attack', isLandscape);   /* v2.3.6549: Attack where the right thumb rests, in the two buttons (game/thumbArc.js) */
  /* v2.3.6640: in the controller, Attack's socket (padSpot.js; today's box kept when bigger) */
  arcA = padAnchor('attack', isLandscape, arcA || { size: isLandscape ? RBTN.wLand : RBTN.w, right: discRight(isLandscape), bottomPx: discBottom(isLandscape) });
  var discW = arcA.size;
  var padL = arcA.pad ? padNow(isLandscape) : null;   /* the stick's socket too */
  /* v2.3.6641: the stick's well in the one shell (padSkin.js padLayout): its
     base the well's size, the thumb the owner's (the shell draws both at
     rest; this draws them over it while a thumb walks) */
  var clean = !!padL && stickCleanLive();   /* v2.3.6927 (card OG part 39): the clean stick (game/stickShow.js) */
  var stick = padL && { x: padL.wells.stick.x, y: padL.wells.stick.y, d: Math.round(padL.wells.stick.d), disc: Math.round(padL.wells.stick.d), knob: Math.round(padL.thumb) };
  /* v2.3.3018: the picture on the attack disc -- about two thirds of the face
     inside the ring, the mockup's sword.  v2.3.6640: of the socket's face in
     the controller (a harvest's tool on the empty socket) */
  var rIcon = Math.round((arcA.pad ? arcA.face : discW) * 0.6);   /* v2.3.3721: 58/64 on the 96/108 disc; 50/56 on the 84/94 one, the same share */
  return /*#__PURE__*/React.createElement(React.Fragment, null, React.createElement("div", {
    ref: lZoneRef,
    className: "bt-desktop-hide",
    'data-joyzone': 'L',
    style: { position: 'fixed', left: 0, top: 0, width: '50%', height: 'calc(100% - var(--sheet-h, var(--dash-h)))' /* v2.3.1307: zones end above the OPEN sheet so movement works with menus open */, zIndex: 6, touchAction: 'none', background: 'transparent', WebkitUserSelect: 'none', userSelect: 'none' }
  }), /*#__PURE__*/React.createElement("div", {
    ref: rZoneRef,
    className: "bt-desktop-hide",
    'data-joyzone': 'R',
    style: { position: 'fixed', right: 0, top: 0, width: '50%', height: 'calc(100% - var(--sheet-h, var(--dash-h)))' /* v2.3.1307: zones end above the OPEN sheet so movement works with menus open */, zIndex: 6, touchAction: 'none', background: 'transparent', WebkitUserSelect: 'none', userSelect: 'none' }
  }), /* v2.3.3006: the sprint button, right of the movement disc (SprintButton.jsx).
     Rendered here, with the stick it belongs to, after the zones it sits on:
     it swallows its own touches, so the walk and the roll beneath never see
     a tap on it. */ /* v2.3.6640: the controller's two housings, under every control (PadHousings.jsx) */
  padL ? React.createElement(PadHousings, { layout: padL }) : null, React.createElement(SprintButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.7022: the sprint's pool, a thin arc round the stick's well (SprintArc.jsx; card SPR part 3) */ React.createElement(SprintArc, { stateRef: stateRef, stick: stick, isLandscape: isLandscape }), /* v2.3.3776: the skateboard's button, in Shield Bash's place while no fight is near (RideButton.jsx) */ React.createElement(RideButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.3260: quick eat, over the movement disc (QuickEatButton.jsx) -- it swallows its own touches, so a bite never starts a walk */ React.createElement(QuickEatButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.3017: the jump button, beneath the attack disc (JumpButton.jsx) -- on the R zone, whose touches it swallows, so a jump never swings */ React.createElement(JumpButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.6549: Charge, the sword's dash, in the two buttons (ChargeButton.jsx; card CT part 16) */ React.createElement(ChargeButton, { stateRef: stateRef, isLandscape: isLandscape }), /* duplicate kb-hints removed — kept the one near joystick zone below */ /*#__PURE__*/React.createElement("div", {
    className: "bt-joystick-zone",
    ref: lWrapRef,
    'data-disc': 'L',
    style: {
      /* ═══ v2.3.2246: HIDDEN UNTIL A THUMB IS ON IT ═══
         Owner: "Hide the joystick overlays. Just show the left joystick when
         you're moving the character."  So the corner box starts at opacity 0
         and BroTown's per-frame resolver raises it while a finger drives
         movement (or while the weapon-swap preview is open, or while a coach
         mark points at it -- game/controlVisibility.js).
         THE GATE IS ON THE BOX, NOT THE SPRITES.  The base/stick/knob each
         carry their own opacity (the §10 engagement ladder: .5 at rest, .92
         while dragged, stamped by handleJoystickMove/End), and v2.3.1233b is
         on record for what happens when a container opacity MULTIPLIES with
         those -- a 0.62 box under a 0.5 sprite gave a 31% rest opacity
         nobody intended.  A BINARY 0/1 box cannot do that: at 1 every sprite
         is exactly as bright as it was.
         Opacity and not visibility/display, deliberately: the box keeps its
         real bounding rect either way, which is what ControlsTutorial and
         QuestCoach measure and what four QA scenarios probe, and opacity is
         the property game.css already transitions (.22s, and none under
         prefers-reduced-motion).  The disc is pointerEvents:'none' anyway --
         movement input is the full-height [data-joyzone="L"] layer beneath --
         so hiding it costs no input at all. */
      opacity: 0,
      position: 'fixed',
      bottom: 'calc(var(--sheet-h, var(--dash-h)) + ' + (stick ? stick.y - stick.d / 2 : LBTN.bottom) + 'px)', /* v2.3.1307: disc rides above the open sheet; v2.3.6640: in its housing's socket */
      left: stick ? stick.x - stick.d / 2 : isLandscape ? LBTN.leftLand : LBTN.left,
      zIndex: 30,
      /* v2.3.6927 (card OG part 39): in the controller the moving stick comes and goes at once -- a .22 s fade
         (game.css) is the pressed picture at half strength over the resting one, the ghost the owner saw */
      transition: clean ? 'bottom 220ms cubic-bezier(.2,.8,.2,1)' : undefined,   /* the band's ride kept (game.css), the opacity's fade gone */
      /* v2.3.816: visuals only -- touches are handled by lZoneRef beneath,
         so this corner box must not intercept them. */
      pointerEvents: 'none',
      /* v2.3.1233b: audit fix — the §10 ladder was stacked here as
         container opacity 0.62, which MULTIPLIED with the sprites' own
         0.5 base (and BroTown's 0.85 drag re-stamp) for a 31% effective
         rest opacity. Removed; the ladder lives in BroTown's handlers
         (rest .5, ENGAGED .92 stamped by the move handlers). */
            width: stick ? stick.d : isLandscape ? LBTN.wLand : LBTN.w,
      height: stick ? stick.d : isLandscape ? LBTN.wLand : LBTN.w
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "bt-joystick-base",
    ref: joystickRef,
    /* v2.3.6640: in the controller the well is the owner's arrow disc (its
       gold ring is the housing's: PadHousings) -- game.css [data-pad] */
    'data-pad': stick ? '1' : undefined,
    style: {
      width: stick ? stick.disc : isLandscape ? 90 : 75,
      height: stick ? stick.disc : isLandscape ? 90 : 75,
      backgroundImage: stick ? 'url(' + padArtUrl(padArtOn() ? 'stick-base-down' : 'stick-base') + ')' : undefined,
      /* v2.3.6941 (card OG part 21): this stick shows only while a thumb drives it (opacity above),
         over the housing's resting one (PadHousings): so it wears the owner's PRESSED base and knob */
      /* v2.3.949: DOCKED -- position:absolute centres the base inside its
         left-corner zone container (always visible at 50% opacity).  It no
         longer follows the finger; the knob deflects as a relative drag from
         the touch origin (see handleJoystickMove). */
      position: 'absolute',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%,-50%)',
      opacity: clean ? 1 : 0.5,   /* v2.3.6927: full strength in the controller (game/stickShow.js leftStickOpacity) */
      pointerEvents: 'none',
      transition: clean ? 'none' : 'opacity 0.12s ease',
      /* v2.3.99: sprite-backed base (the metal ring + center hole the user
         uploaded).  v2.3.3018: the owner's mockup instead -- a dark see-through
         well, a pale rim and four small arrows, drawn in game.css
         (.bt-joystick-base) and the arrows' SVG below.  No overflow:hidden --
         the stick + knob layer on top and don't need clipping. */
      /* v2.3.1236: drop-shadow filter REMOVED (here + the siblings
         below).  A CSS drop-shadow/filter on a DOM overlay compositing over
         the WebGL canvas produces grainy "static" on iOS -- the documented
         next suspect in CLAUDE.md's charge-pie history, and the same fix
         SpecialChargePie itself got in v2.3.948. */
    }
  }, /* v2.3.3018: the mockup's four arrows, one at each edge of the well. */
  React.createElement("svg", {
    className: 'bt-joystick-arrows', viewBox: '0 0 100 100', 'aria-hidden': 'true',
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' },
  }, React.createElement('path', {
    d: 'M50 6.5 L44 13.5 L56 13.5 Z M50 93.5 L44 86.5 L56 86.5 Z M6.5 50 L13.5 44 L13.5 56 Z M93.5 50 L86.5 44 L86.5 56 Z',
    fill: 'rgba(232,238,241,.72)', stroke: 'rgba(8,12,15,.55)', strokeWidth: 1.2, strokeLinejoin: 'round',
  })), /* v2.3.6541: the two buttons (`?manual=5`, a trial; card CT PR 2): the turn's border drawn on the
     disc as a ring, at the turn zone's share (`?turnzone`) of the drawn radius -- inside it the thumb turns
     the body, past it the body walks (game/stickZones.js).  Static: drawn once with the disc, never per move. */
  twoButtonsLive() ? React.createElement('div', {
    'data-turnring': '', 'aria-hidden': 'true',
    style: { position: 'absolute', left: '50%', top: '50%', width: 2 * turnRingRadius(isLandscape, stick ? stick.disc / 2 : 0), height: 2 * turnRingRadius(isLandscape, stick ? stick.disc / 2 : 0),   /* v2.3.6641: in the controller, its base's drawn radius (stickZones.js) */
      transform: 'translate(-50%,-50%)', borderRadius: '50%', border: '1.5px dashed rgba(232,238,241,.55)',
      boxSizing: 'border-box', pointerEvents: 'none' },
  }, rimSprintOn() && !stick ? React.createElement(RimGlow, { stateRef: stateRef }) : null) : null, /* v2.3.6945 (card OG part 25; the owner: "there's a strange orangish effect after I use the left joystick remove that"): not in the controller -- the sprint's orange ring on the turn ring (RIM_SPRINT_COLOR) is gone there, its poll with it */ /*#__PURE__*/React.createElement("div", {
    /* Analog "stick" — anchored at joystick centre, grows toward the
       knob when dragged.  transform-origin at left-centre so rotation
       pivots at the disc centre; width set dynamically by
       handleJoystickMove.  v2.3.100: sprite height bumped 14 -> 22
       so the rod reads thicker relative to the outer ring (user
       request: "knob + rod much larger relative to the outer ring"). */
    ref: lStickRef,
    /* v2.3.3018: the rod is a CSS groove now (game.css [data-rod]), and this
       is how a test finds it -- it used to find it by its sprite's URL. */
    'data-rod': 'L',
    style: {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: 0,
      height: 16,
      marginTop: -8,
      transformOrigin: '0% 50%',
      transform: 'rotate(0rad)',
      opacity: 0,
      pointerEvents: 'none',
      zIndex: 0,
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "bt-joystick-knob",
    ref: knobRef,
    'data-pad': stick ? '1' : undefined,
    style: {
      zIndex: 1,
      /* v2.3.100: the knob much larger relative to the outer ring (user
         request).  v2.3.3018: the mockup's grey thumb, drawn in game.css
         (.bt-joystick-base > .bt-joystick-knob) instead of knob.webp.
         v2.3.6640: in the controller, the owner's knob picture */
      width: stick ? stick.knob : isLandscape ? 48 : 42,
      height: stick ? stick.knob : isLandscape ? 48 : 42,
      backgroundImage: stick ? 'url(' + padArtUrl(padArtOn() ? 'stick-thumb-down' : 'stick-thumb') + ')' : undefined,
    }
  }), /*#__PURE__*/React.createElement("div", {
    /* Left-joystick weapon-swap preview overlay (v2.3.97).  Hidden by
       default; shown for PREVIEW_HOLD_MS ms after a single tap so the
       player can confirm the NEXT slot before committing to the
       second tap.  The lE handler stamps a slot label via
       innerText. */
    ref: lJoyPreviewRef,
    style: {
      position: 'absolute',
      inset: 0,
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none',
      zIndex: 2,
      fontSize: isLandscape ? 18 : 16,
      fontWeight: 800,
      color: 'rgba(255,235,160,0.95)',
      textShadow: '0 1px 3px rgba(0,0,0,0.7), 0 0 6px rgba(255,200,80,0.5)',
      letterSpacing: '0.05em',
      textTransform: 'uppercase',
    }
  }))),  /*#__PURE__*/React.createElement("div", {
    /* v2.3.1288: bt-rjoy-zone names the right disc's corner container so
       the expanded-sheet dim (game.css, nav-system PR B) can reach it —
       the left disc already had .bt-joystick-zone. */
    className: "bt-desktop-hide bt-rjoy-zone",
    ref: rWrapRef,
    'data-disc': 'R',
    style: {
      /* ═══ v2.3.2246: SHOWN ONLY WHEN A PRESS WOULD DO SOMETHING ═══
         Owner: "Just show the right contextual button when there's input that
         can be interacted with."  BroTown's resolver raises this box when a
         monster is inside the targeting perimeter, a lock is held, a resource
         is in reach, or a harvest is running -- the same four facts that
         decide what the LABEL says, read in the same place, so "the button is
         on screen" and "the press does something" cannot drift apart.
         Same binary-box reasoning as the left disc above.  The one difference
         that matters: this disc IS the touch target (pointerEvents:'auto'
         since v2.3.2242), and an opacity-0 element still takes taps -- so the
         resolver switches the DISC's pointerEvents with the box's opacity.
         Hidden, the tap falls through to [data-joyzone="R"] beneath, which
         forwards it to the canvas as a lock-on click, which is exactly what
         a tap on empty screen should do. */
      opacity: 0,
      position: 'fixed',
      bottom: 'calc(var(--sheet-h, var(--dash-h)) + ' + arcA.bottomPx + 'px)', /* v2.3.1307: disc rides above the open sheet; v2.3.3740: lower and righter upright (ShieldButton RBTN); v2.3.6549: the arc's; v2.3.6640: the controller's socket */
      right: arcA.right,
      zIndex: 30,
      /* v2.3.2242: the container is still pass-through; the DISC inside it
         is the touch target (see rJoyRef below). */
      pointerEvents: 'none',
      width: discW,
      height: discW
    }
  }, /* ═══ v2.3.3407: A COMPUTER'S WORDS OVER THE BUTTON ═══
       On a computer this box comes back for a harvest (game.css
       `[data-harvest]`), and the cue on the disc says which way to move but
       not with what: this line does -- "Drag ↔ or hold E" (gesturePose.js
       DESK_GESTURE_HINT), stamped by BroTown's resolver while the window is
       open.  Never shown on a phone (game.css: pointer:fine only). */
  React.createElement('div', { className: 'bt-rjoy-deskhint', 'data-show': '0', 'aria-live': 'polite' }),
  /*#__PURE__*/React.createElement("div", {
    ref: rJoyRef,
    className: "bt-rjoy-base",
    'data-rbutton': '1',
    'data-pad': arcA.pad ? '1' : undefined,   /* v2.3.6640: in the controller (game.css: the sword is the face's) */
    style: {
      /* v2.3.2242: "slightly larger" -- 75/90 -> 96/108, and it now fills
         its container rather than sitting inside a slightly bigger zone
         box, because the zone box is no longer where touches land. */
      width: discW,
      height: discW,
      position: 'absolute',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%,-50%)',
      opacity: 0.5,
      /* v2.3.1236: mirrors the LEFT base's idle treatment (faint 0.5 rest,
         0.92 while a finger is down, same 0.12s opacity transition — the
         ladder is stamped by BroTown's press/release handlers). */
      /* v2.3.2246: 'none' is the RESTING value and BroTown's resolver turns
         it on, not the other way round.  The box above starts hidden, so an
         'auto' default would leave the button pressable-while-invisible for
         the frames between this render and the resolver's first pass -- and a
         phantom tap on a control the player cannot see is a worse failure
         than a control that arrives a frame late.  The resolver compares
         against this inline value every frame, so a re-render that re-stamps
         it (an orientation change) is corrected on the next one. */
      pointerEvents: 'none',
      touchAction: 'none',
      transition: 'opacity 0.12s ease',
      /* ═══ v2.3.2251: SOMETHING TO LIGHT ═══
         Owner: "The attack button isn't lit up when it becomes available
         (font hard to see)."  Availability changed exactly two things -- the
         wrap's opacity 0->1 and this disc's pointerEvents -- so the button
         faded in still wearing its joystick-era 0.5 resting opacity, and
         nothing about it said "press me".
         The lit ladder is stamped INLINE by BroTown's resolver rather than
         from game.css, and these three lines are why it has to be: an inline
         border-color beats any stylesheet rule without !important, so the two
         would fight and the stylesheet would lose.  Declared here with a
         transparent colour but a real WIDTH, because growing a border from 0
         to 2px would nudge the layout every time the button woke up.
         And the lit state is carried on the BORDER and a shadow, never on
         background-color: base.webp is opaque edge to edge, so a background
         fill paints underneath the sprite and is never seen.
         v2.3.3018: the lit state is the skin's GOLD RING now, keyed by the
         resolver's `data-rstate` (game.css) -- an attribute, which a
         stylesheet can follow without the inline-vs-sheet fight above, and
         which reads back exactly as written (a stamped gradient string comes
         back from the DOM re-spelled, so a compare against it never matched
         and the old stamp rewrote it every frame).  No border at all: a brass
         edge outside the gold ring was a second ring. */
      boxSizing: 'border-box',
      borderRadius: '50%',
      /* v2.3.2263: the painted metal moved to its own child (rBodyRef, just
         below) so it can go see-through on its own.  v2.3.3018: that child is
         the skin's FACE; the ring and the picture are siblings above it. */
      WebkitUserSelect: 'none',
      userSelect: 'none',
      WebkitTouchCallout: 'none',
    }
  }, /* v2.3.3018: the ring, the face (rBodyRef -- still the layer the resolver
     fades) and the glow, from the one skin every control wears. */
  React.createElement(Skin, { size: discW, tone: 'ember', faceRef: rBodyRef, faceProps: { 'data-rbody': '1' }, pad: arcA.pad ? 'attack' : null, face: arcA.face, dy: arcA.dy }),
  /* ═══ v2.3.2263: THE BUTTON STOPS HIDING WHAT YOU ARE FIGHTING ═══
       Owner: "Attack button sometimes covers monster (not sure best way to
       deal with it maybe 50% transparency during active combat?)"

       Measured off his screenshot: the disc is ~88 CSS px across on a 430 px
       viewport, sitting over the lower-right play area -- in that frame it
       covers a Blue Slime, most of another monster's name plate, and part of
       the bro himself.

       50% of the WHOLE BUTTON is what he suggested and it is the one thing
       this must not do: v2.3.2251 is the owner asking for the opposite -- "the
       attack button isn't lit up when it becomes available (font hard to
       see)" -- and it was fixed by taking the disc OFF its faint 0.5 rest and
       lighting its edge.  Dimming the element would dim the label, the brass
       border and the ring with it, because CSS opacity applies to the whole
       subtree, and would hand back the exact complaint.

       So the painted metal is a separate layer now and only IT fades.  The
       label, the lit edge and the progress ring are siblings above it at full
       strength: you can see the monster through the button and still read
       ATTACK on it.  zIndex 0 keeps it under the label (3) and the tool cue
       (2), and pointerEvents none keeps the touch target on the parent, so
       nothing about WHERE the button can be pressed changes.
       (v2.3.3018: the layer is the skin's face, just above, and what stays at
       full strength over it is the ring and the PICTURE -- you can see the
       monster through the button and still see the sword on it.) */
  /* v2.3.3018: the special-charge ring that sat here (r=28%, kept on purpose
     at v2.3.2242) is gone.  It was drawn only when this component happened to
     re-render, never per frame, so it showed a stale sweep or nothing; the
     Special button beside the disc has drawn the same 1.5s clock every 200ms
     since v2.3.2542, and a faint white circle across the sword was noise. */
  /* ═══ v2.3.2258: THE ROD AND THE KNOB COME BACK ═══
     Owner: "I want both joysticks back and restore the previous behavior right
     joystick for auto attack and rotation.  BUT I also want the right joystick
     to keep its contextual button properties that exist now."

     v2.3.2242 deleted these two elements when the right control became a plain
     button.  They are the whole visual difference between a button and a
     stick: without them a drag steers the aim with nothing on screen moving,
     which reads as a dead control rather than a joystick.  Same sprites, same
     geometry and same z-order as the LEFT stick above, so the two halves of
     the control scheme look like one scheme.

     They sit UNDER the label / cue / ring (zIndex 0 and 1 against their 1 and
     2) because the contextual half is still the face of this control -- a
     HARVEST press must never look like a stick mid-throw.
     v2.3.3018: same two elements, new look -- the rod a gold groove (game.css
     [data-rod]) and the knob the button's PICTURE, which a drag pulls toward
     the aim (RKNOB_TRAVEL of the rod's reach, so it stays inside the ring). */
  /*#__PURE__*/React.createElement("div", {
    ref: rStickRef,
    'data-rod': 'R',
    style: {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: 0,
      height: 16,
      marginTop: -8,
      transformOrigin: '0% 50%',
      transform: 'rotate(0rad)',
      opacity: 0,
      pointerEvents: 'none',
      zIndex: 0,
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "bt-joystick-knob bt-rjoy-knob",
    ref: rKnobRef,
    style: {
      zIndex: 1,
      width: rIcon,
      height: rIcon,
      position: 'absolute',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%,-50%)',
      /* v2.3.2264: fades with the disc it sits in.  v2.3.3018: only for the
         ghost (the resolver) -- the picture is what you read the button by. */
      opacity: 1,
      transition: 'opacity 0.18s ease',
      pointerEvents: 'none',
      /* No filter: a drop-shadow over the WebGL canvas is the documented iOS
         "static" (v2.3.1236, CLAUDE.md). */
    }
  }, /* v2.3.3920: an attack wears the aiming reticle (controlSkin AimReticle),
     not the weapon in hand -- that is the weapon triangle's now */
  React.createElement(AimReticle, { key: 'aim', className: 'bt-rjoy-icon bt-rjoy-aim', size: rIcon }),
  /* ═══ v2.3.6546: THE TWO BUTTONS' ATTACK WEARS THE PLAIN SWORD (card CT, the owner's mends) ═══
     The owner, 2026-11-24, after playing mode 5: "attack button needs to
     change icon to general attack icon right now it's a crosshair."  The
     reticle is the aiming STICK's face (v2.3.3920, v2.3.4130), and in the two
     buttons nothing is aimed by the finger: Attack is a latch.  So in mode 5
     (twoButtonsLive) the latch wears the game's own plain sword, the Character
     sheet's Melee drawing the weapon pill already shows (controlSkin
     WPN_PILL_ICONS.melee.on, 96 px, 256 colours, warmed on the loading screen
     by controlsPreload.js: no new art, nothing new to load), whatever weapon is
     in hand -- the attack, not the weapon.  game.css shows it, and hides the
     reticle, only on a disc wearing data-latch (latch.js latchLook, set in no
     other mode); its bevel and its pressed-in, lit state are the latch's own.
     Any other mode: not rendered, the reticle as today. */
  twoButtonsLive() ? React.createElement('img', {
    key: 'strike', className: 'bt-rjoy-icon bt-rjoy-strike', 'data-strike': '1',
    src: WPN_PILL_ICONS.melee.on, alt: '', draggable: false, width: rIcon, height: rIcon,
    style: { width: rIcon, height: rIcon, objectFit: 'contain', pointerEvents: 'none' },
  }) : null,
  RDISC_ICONS.map(function (ic) {
    return React.createElement('img', {
      key: ic[0], className: 'bt-rjoy-icon', 'data-ricon-img': ic[0],
      src: ic[1], alt: '', draggable: false, width: rIcon, height: rIcon,
      style: { width: rIcon, height: rIcon, objectFit: 'contain', pointerEvents: 'none' },
    });
  })), /*#__PURE__*/React.createElement("svg", {
    /* ═══ v2.3.2245: THE HARVEST RING ═══
       Owner: "The gesture cues will be on the right button."  A second ring
       inside the rim (the special-charge ring above is at r=28%): during
       the wind-up it counts down to the window opening (dim); once the
       gesture window is open it fills with reps (bright).  BroTown's loop
       stamps strokeDasharray + stroke per frame; hidden when no harvest. */
    ref: rRingRef,
    style: {
      position: 'absolute', inset: 0, width: '100%', height: '100%',
      transform: 'rotate(-90deg)', pointerEvents: 'none', zIndex: 1, display: 'none',
    },
  }, React.createElement('circle', {
    cx: '50%', cy: '50%', r: '40%', fill: 'none',
    stroke: 'rgba(216,168,95,.85)', strokeWidth: 4, strokeLinecap: 'round',
    strokeDasharray: '0 999',
  })), /* v2.3.2760: the painted tool STRIP that played on the button face since
     v2.3.2245 (rCueRef) is gone -- the cue below is a mini tool now, and a
     second, bigger tool animating behind it was the same object twice. */
  /*#__PURE__*/React.createElement("div", {
    /* v2.3.2242: THE LABEL.  BroTown's loop stamps the text so it can change
       with context without a React render.
       v2.3.3018: the PICTURE is the button's face now (the mockup has no
       words on any control), so the label is the button's NAME -- in the DOM
       with the same words, for anything that reads the page -- and it SHOWS
       only as a caption while a harvest asks for a gesture (WAIT, PUMP, CHOP,
       REEL, FLIP), where the word is an instruction: BroTown stamps
       `data-show`.  A pill rather than bare text, so it reads over the cue's
       track and the brown face alike. */
    ref: rLabelRef,
    className: 'bt-rjoy-label',
    'data-show': '0',
    style: {
      position: 'absolute',
      left: '50%',
      bottom: isLandscape ? 13 : 11,
      transform: 'translateX(-50%)',
      padding: '1px 6px 2px',
      borderRadius: 999,
      background: 'rgba(12,16,20,.74)',
      whiteSpace: 'nowrap',
      boxSizing: 'border-box',
      pointerEvents: 'none',
      zIndex: 3,
      /* v2.3.2251: "font hard to see" -- a real dark halo, not a 1px drop. */
      fontSize: isLandscape ? 12 : 11,
      lineHeight: 1.1,
      fontWeight: 700,
      color: '#F7F2E7',
      textShadow: '0 1px 2px rgba(0,0,0,.9)',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    }
  }, 'Attack'), /*#__PURE__*/React.createElement("svg", {
    /* ═══ v2.3.2760: THE CUE IS A MINI TOOL ═══
       Owner: "before the player performs the gesture the starting spot of the
       cue should be static but flash.  An effect should show you which way the
       cue should move (clockwise rotation for fishing, up and down for mining,
       etc) ... It also might look good if the cue was a mini sprite of the
       tool being used (pickaxe for mining, etc)."

       So the white finger v2.3.2384 restored (and the painted strip that
       played behind it) is replaced by ONE object: the tool itself, small.
         - waiting for you: it sits STILL at the start of its track and
           flashes (a pulsing glow behind it), chevrons on the track point the
           way, and a comet of light runs the motion along it;
         - while you gesture: it rides the gesture's own phase -- the same
           phase the character plays -- and the comet is gone.
       gestureCueFace (gesturePose.js) owns every number; BroTown's loop only
       stamps them.  Hidden when no gesture window is open.

       Still an <svg>, not a div: this is DOM, not the Pixi stage, and the
       viewBox 0..100 IS the disc (96px portrait, 108 landscape), so every
       length is a percentage of the button and the cue scales with it.  The
       tool is a nested <svg> so one element can show either a whole item icon
       or one 256px cell of a strip (the pan) -- the viewBox does the crop. */
    ref: rHintRef,
    viewBox: '0 0 100 100',
    style: {
      position: 'absolute', inset: 0, width: '100%', height: '100%',
      pointerEvents: 'none', zIndex: 4, display: 'none', overflow: 'visible',
    },
  },
    React.createElement('defs', null,
      React.createElement('radialGradient', { id: 'btCueGlow' },
        React.createElement('stop', { offset: '0%', stopColor: '#FFE7A8', stopOpacity: 0.95 }),
        React.createElement('stop', { offset: '55%', stopColor: '#F0C878', stopOpacity: 0.45 }),
        React.createElement('stop', { offset: '100%', stopColor: '#F0C878', stopOpacity: 0 }))),
    /* THE TRACK, TWICE: a dark under-stroke and the light one over it, because
       it crosses both the near-black knob and the bright brass rim (v2.3.2384). */
    React.createElement('path', {
      'data-cue': 'track',
      fill: 'none', stroke: 'rgba(12,16,26,.55)', strokeWidth: 4.5,
      strokeLinecap: 'round', d: '',
    }),
    React.createElement('path', {
      'data-cue': 'track',
      fill: 'none', stroke: '#FFFFFF', strokeWidth: 1.8, strokeLinecap: 'round',
      opacity: 0.3, d: '',
    }),
    /* The chevrons: which way to move.  Dark under light, as the track. */
    React.createElement('path', {
      'data-cue': 'arrows',
      fill: 'none', stroke: 'rgba(12,16,26,.6)', strokeWidth: 4.2,
      strokeLinecap: 'round', strokeLinejoin: 'round', d: '',
    }),
    React.createElement('path', {
      'data-cue': 'arrows',
      fill: 'none', stroke: '#FFE7A8', strokeWidth: 2, strokeLinecap: 'round',
      strokeLinejoin: 'round', d: '',
    }),
    /* The comet: three dots, head first, running the motion (idle only). */
    React.createElement('g', { 'data-cue': 'comet' },
      React.createElement('circle', { r: 3, fill: '#FFF4D6', opacity: 0 }),
      React.createElement('circle', { r: 2.4, fill: '#FFF4D6', opacity: 0 }),
      React.createElement('circle', { r: 1.6, fill: '#FFF4D6', opacity: 0 })),
    /* The tool.  The group carries translate + rotate; the glow flashes behind
       it while it waits. */
    React.createElement('g', { 'data-cue': 'tool' },
      React.createElement('circle', { 'data-cue': 'glow', r: 22, fill: 'url(#btCueGlow)', opacity: 0 }),
      /* A dark badge under the tool: the icons are line-thin (a pickaxe, a
         rod) and on their own they vanished into the knob on a phone capture. */
      React.createElement('circle', { r: 15.5, fill: 'rgba(12,16,26,.62)',
        stroke: 'rgba(255,231,168,.55)', strokeWidth: 1.2 }),
      React.createElement('svg', {
        /* CUE_TOOL_SIZE (gesturePose.js), centred on the group's origin */
        'data-cue': 'sprite', x: -15, y: -15, width: 30, height: 30,
        viewBox: '0 0 256 256', overflow: 'hidden',
      }, React.createElement('image', { href: '', x: 0, y: 0, width: 256, height: 256 })))))));
});
