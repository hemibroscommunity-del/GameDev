/* ═══ v2.3.6540: THE LEFT STICK'S THREE ZONES (card CT PR 1: the two-button trial, mode 5) ═══
 *
 * The owner, 2026-11-23: "The left joystick rotates the character
 * directionally if pressed at or below about 30% from center and begin
 * walking in the pointed direction if moved further."
 *
 * Mode 5 of manualCombat.js ("the two buttons", `?manual=5`) only.  Mode 4,
 * the game's own, never calls this file.  By the thumb's distance from where
 * it landed, as a SHARE of the stick's travel:
 *
 *   rest   inside DEAD: nothing (a tap stays a tap)
 *   turn   up to TURN (30%): the body faces the thumb's way, on the eight
 *          facings drawn today (entityRenderer's SECTORS, PI/4 apart), and
 *          does not walk
 *   walk   beyond: walk that way, the speed rising from WALK_FLOOR at the
 *          border to full at the rim
 *
 * Today's travel (BroTown handleJoystickMove: the base's half width less 20,
 * 17.5 px upright, 25 sideways) is too short for three zones: 30% of it is
 * inside today's 12 px dead zone.  So in this mode the travel is the disc's
 * DRAWN radius (the base 75 px upright, 90 sideways: RADIUS_UP, RADIUS_SIDE).
 *
 * The swipe and the tap keep today's rules, and are judged FIRST: a release
 * that is a swipe is a roll whichever zone the thumb was in; the turn itself
 * never starts a roll (stickSwipe reads only the gesture, never the zone).
 *
 * `?turnzone=<percent>` moves the border for the trial (TURN_MIN..TURN_MAX).
 *
 * THE PHASE (CLAUDE.md section 5: one field, one function): `S._stickPhase`,
 * 'rest' | 'turn' | 'walk', written only by stickTo (the phase table's
 * `stick` row, src/state/phases.js; server/test/stick-zones.test.mjs fails a
 * second writer).
 *
 * One import, the page's switch reader (game/switches.js, itself of no
 * imports), by a relative path, so node tests it (server/test/
 * stick-zones.test.mjs).
 */
import { readerFor, swValue, sw } from './switches.js';
import { sprintSupported, startSprint, stopSprint } from './sprint.js';   /* v2.3.6545: the rim's sprint, a hold through sprint.js's own start and stop (sprint.js imports nothing) */
import { sprintChoice } from './sprintChoice.js';   /* v2.3.7021: Settings' Sprint, how this phone asks (card SPR part 2: push, tap, button) */
import { fineInput } from './deviceProfile.js';   /* v2.3.6644: rimSprintLive, a touch screen's main pointer and the rim's switch (v2.3.6545 asked latch.js twoButtonsLive: the trial only) */

export const STICK_ZONES = Object.freeze({
  /* the share of the travel that is nothing at all (4.5 px upright, 5.4
     sideways): a thumb only resting on the glass */
  DEAD: 0.12,
  /* the turn's border (the owner: "at or below about 30% from center") */
  TURN: 0.30,
  /* `?turnzone=` is held between these (a border past the rim, or inside
     the dead zone, would leave one of the three zones empty) */
  TURN_MIN: 0.15,
  TURN_MAX: 0.70,
  /* the walk's speed at the border, as a share of full (full at the rim).
     0: crossing the border starts the walk from standing, as today's stick
     rises from 0 at its dead zone (BroTown handleJoystickMove) */
  WALK_FLOOR: 0,
  /* the disc's drawn radius, CSS px: TouchControls.jsx's base, 75 upright
     and 90 sideways, halved */
  RADIUS_UP: 37.5,
  RADIUS_SIDE: 45,
  /* MIRROR BroTown handleCanvasSwipe (the dodge swipe): this far, this
     fast, inside this long */
  SWIPE_PX: 30,
  SWIPE_SPEED: 0.8,
  SWIPE_MS: 300,
  /* MIRROR BroTown TAP_MAX_MOVE_SQ_PX (10 px) and TAP_MAX_DURATION_MS */
  TAP_PX: 10,
  TAP_MS: 200,
  /* the facings drawn today */
  FACINGS: 8,
  /* v2.3.6545 (card CT item 6; trial numbers): the thumb pushed PAST the
     disc's drawn rim sprints.  On at SPRINT_AT of the drawn radius, off only
     below SPRINT_OFF: the gap between them is what keeps a thumb resting
     near the line from starting and stopping the sprint every move */
  SPRINT_AT: 1.25,
  SPRINT_OFF: 1.05,
  /* v2.3.6647 (card PAD part 12, the owner's bug; `?fullpush=0` gives the
     two lines above back): a FULL PUSH sprints.  On at FULL_AT of the
     stick's REACH (stickReach, below: the drawn radius, or less where the
     screen runs out), off only below FULL_OFF of it: a part push walks and
     spends nothing; a thumb eased back a little keeps the run */
  FULL_AT: 1.0,
  FULL_OFF: 0.8,
  /* the reach never ends nearer the screen's edge than this (CSS px; the
     band's top is an edge going south): past it a thumb leaves the glass, or
     meets Safari's edge gestures */
  EDGE_PX: 16,
  /* ...and is never shorter than this, wherever the thumb lands: a resting
     thumb trembles a few px, and the walk's own dead zone is 12 (a reach
     under it would sprint before it walked) */
  REACH_FLOOR: 18,
});

export const STICK_PHASES = Object.freeze(['rest', 'turn', 'walk']);

/** The turn's border for this page, a share of the travel: `?turnzone=<percent>`
 *  (held to TURN_MIN..TURN_MAX), else TURN.  `search` is for tests. */
export function turnShare(search) {
  const raw = typeof search === 'string' ? readerFor(search).swValue('turnzone') : swValue('turnzone');
  const m = /^(\d{1,3})$/.exec(raw == null ? '' : String(raw));
  if (!m) return STICK_ZONES.TURN;
  const v = +m[1] / 100;
  return Math.min(STICK_ZONES.TURN_MAX, Math.max(STICK_ZONES.TURN_MIN, v));
}

/** The stick's travel in this mode: the disc's drawn radius. */
export function stickTravel(sideways) {
  return sideways ? STICK_ZONES.RADIUS_SIDE : STICK_ZONES.RADIUS_UP;
}

/** v2.3.6541 (sitting 57's mend): the turn ring's radius on the disc, CSS px:
 *  the page's turn border (`?turnzone`, turnShare) of the disc's drawn radius,
 *  to a tenth of a px.  TouchControls draws it only in mode 5 (twoButtonsOn). */
export function turnRingRadius(sideways, drawnR) {
  /* v2.3.6641 (card PAD part 4): `drawnR`, the base's radius where it is not
     today's (the controller draws it at its well's size, about 41.5 px, both
     ways up): stickDrive reads the zones off the base's drawn width, so the
     ring follows the same radius or it marks a border the thumb never meets */
  const r = drawnR > 0 ? drawnR : stickTravel(sideways);
  return Math.round(turnShare() * r * 10) / 10;
}

/** Snap an angle to the nearest of the eight facings drawn today. */
export function facing8(ang) {
  const step = (2 * Math.PI) / STICK_ZONES.FACINGS;
  const f = Math.round(ang / step) * step;
  /* v2.3.6540: west is ONE facing, +PI (the gatekeeper's sitting 56: -PI and
     +PI for the same facing would read as a change, and a move as a flip) */
  return f <= -Math.PI + 1e-9 ? Math.PI : f;
}

/** Read the thumb: (dx, dy) from where it landed, CSS px; `travel` the
 *  stick's (stickTravel); `turn` the border (turnShare).  Returns
 *  { phase, share, ang, face, sx, sy }: `face` the snapped facing for a
 *  turn or a walk (null at rest), `sx, sy` the walk's vector (its length the
 *  speed's share, 0 unless walking). */
export function stickRead(dx, dy, travel, turn, full) {
  const T = typeof turn === 'number' && turn > 0 ? turn : STICK_ZONES.TURN;
  const R = travel > 0 ? travel : STICK_ZONES.RADIUS_UP;
  /* v2.3.6647: `full` the share where the walk is full (1, the rim, unless
     a short reach ends the stick sooner: stickDrive's full push) */
  const F = typeof full === 'number' && full > T + 0.01 && full < 1 ? full : 1;
  const d = Math.hypot(dx || 0, dy || 0);
  const share = d / R;
  if (!(share > STICK_ZONES.DEAD)) return { phase: 'rest', share, ang: null, face: null, sx: 0, sy: 0 };
  const ang = Math.atan2(dy, dx);
  const face = facing8(ang);
  if (share <= T) return { phase: 'turn', share, ang, face, sx: 0, sy: 0 };
  const k = Math.min(1, STICK_ZONES.WALK_FLOOR + (1 - STICK_ZONES.WALK_FLOOR) * ((share - T) / (F - T)));
  return { phase: 'walk', share, ang, face, sx: (dx / d) * k, sy: (dy / d) * k };
}

/* ═══ v2.3.6545: SPRINT FROM THE LEFT STICK'S RIM (card CT item 6) ═══
 * The owner, 2026-11-24: "the sprint button should be moved to the left
 * joystick too" (asked how: "Go recommended").  In mode 5 the thumb pushed
 * PAST the disc's drawn edge sprints; at the rim itself (share 1.0) it walks
 * at full speed and spends nothing, so a thumb resting at the rim never burns
 * stamina by accident.  The share is stickRead's own, the thumb's distance
 * over the drawn radius, NEVER clamped (the walk's vector stops at 1 and
 * would never reach SPRINT_AT).
 *
 * It is a HOLD, like Shift on a computer: out past SPRINT_AT starts it
 * (sprint.js startSprint, how 'rim'), back inside SPRINT_OFF or the thumb
 * lifted stops it (stopSprint 'rim').  It stops only a sprint it started:
 * Shift's stays Shift's.  Every end of today's sprint still ends it
 * (updateSprint: stamina 0, the shield, an attack, the water, death, a zone,
 * standing still), and after ANY end, or a refusal, it starts again only
 * once the thumb has come back inside SPRINT_OFF and gone out again (`ready`).
 * Refused for stamina: today's "Not enough energy!" and the denied tick,
 * once a push (`say`, the button's own words: SprintButton sprintTiredSay).
 * With the shield up, dead, in the water or attacking it does not start (it
 * would end on the next frame and spend the push); the push stays ready.
 * Stamina, the speed and the move's `sp` are today's: the worker judges it
 * as now (server/src/sprint.js).  `?rimsprint=0` turns it off and gives the
 * sprint button back.
 *
 * S._rimSprint { out, ready, hush }: made only on the first push past the
 * line (a computer's page never has one), written only here.  v2.3.6644: the
 * usual controls' stick feeds it too (stickAnalog), on a touch screen.
 *
 * ═══ v2.3.6647: A FULL PUSH SPRINTS, AND IS REACHABLE FROM ANYWHERE (card PAD part 12) ═══
 * The owner, 2026-11-27, upright on an iPhone: "the sprint action isn't
 * working correctly because you can't move a big enough distance off screen
 * (in the southwest corner where the joystick is) when moving west or area
 * too close to the edge of the screen.  Maybe just make sprint the default
 * behavior when moving until you run out of energy unless you have better
 * idea".  The line at 1.25 of the drawn radius (about 52 px on a 430 px
 * phone) lay past the glass for a thumb landing on the disc, 55 px from the
 * left edge, going west or south.  So "walk at the rim spends nothing" (the
 * paragraph above) is gone by default: the thumb AT the reach sprints
 * (FULL_AT 1.0; off below FULL_OFF 0.8), a part push walks and spends
 * nothing, so walking with the stick held over IS sprinting until the
 * energy runs out (the owner's idea), and easing off saves it (the
 * player keeps the choice).  THE REACH, in the thumb's direction, is the
 * smaller of the drawn radius and the room from where the thumb landed to
 * the screen's edge less EDGE_PX (the band's top an edge going south),
 * never under REACH_FLOOR (stickReach): a full push is on the glass from
 * any landing point, any way.  The landing point never moves (a still
 * thumb moves nothing), and the walk is full at a full push (the knob drawn
 * at its stop).  OUT OF ENERGY the run ends and the bro walks on; `ready`
 * keeps it from starting again until the thumb eases back and pushes again
 * (no flicker while the bar trickles); the refusal's words come once each
 * time the bar empties (`hush`, cleared by a sprint that starts), never at
 * every push now that a full push is how people walk far.  `?fullpush=0`
 * gives yesterday's rule back whole (SPRINT_AT and SPRINT_OFF of the drawn
 * radius, no reach, the words at every push). */

/** The full push for this page: on unless `?fullpush=0`.  `search` is for
 *  tests. */
export function fullPushOn(search) {
  return !(typeof search === 'string' ? readerFor(search).sw('fullpush') : sw('fullpush'));
}

/** Is the thumb past the line?  `was` its answer last time (the band: on at
 *  FULL_AT, off below FULL_OFF; `full` false, yesterday's SPRINT_AT and
 *  SPRINT_OFF; left out, the page's `?fullpush`).  A hair under the line
 *  counts (a thumb exactly at the reach, the reach and its distance each
 *  rounded once). */
export function rimPast(share, was, full) {
  const fp = typeof full === 'boolean' ? full : fullPushOn();
  const at = fp ? STICK_ZONES.FULL_AT : STICK_ZONES.SPRINT_AT;
  const off = fp ? STICK_ZONES.FULL_OFF : STICK_ZONES.SPRINT_OFF;
  return was ? share >= off - 1e-9 : share >= at - 1e-9;
}

/** Where the thumb landed, and the glass it moves on: { x, y, l, t, r, b },
 *  CSS px, the window's box (`vw` wide; sideways the play column is centred
 *  in it, and a held thumb goes on past the column onto the glass) down to
 *  the band's top (`vh` less `band`: sheetStamp.js sheetPx, the --sheet-h
 *  the zones end at, `position: fixed` in the window; 0 when none).  Made once a touch (BroTown's
 *  touchstart), read by stickReach. */
export function stickFrom(x, y, vw, vh, band) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(vw > 0) || !(vh > 0)) return null;
  const b = typeof band === 'number' && band >= 0 ? band : 0;
  return { x, y, l: 0, t: 0, r: vw, b: vh - b };
}

/** The room from the landing point to the box's edge less EDGE_PX, along
 *  the angle `ang` (0 where the thumb landed outside it). */
export function stickRoom(from, ang) {
  if (!from) return Infinity;
  const m = STICK_ZONES.EDGE_PX, c = Math.cos(ang), s = Math.sin(ang);
  const tx = c > 1e-9 ? (from.r - m - from.x) / c : c < -1e-9 ? (from.x - from.l - m) / -c : Infinity;
  const ty = s > 1e-9 ? (from.b - m - from.y) / s : s < -1e-9 ? (from.y - from.t - m) / -s : Infinity;
  return Math.max(0, Math.min(tx, ty));
}

/** THE REACH, CSS px: the full push's distance from the landing point
 *  `from` (stickFrom; null: the drawn radius) along `ang`, the drawn radius
 *  `R` or the room, the smaller, never under the floor (REACH_FLOOR, or
 *  further when the walk starts further out: `start` px, the trial's turn
 *  border, so a full push is always a walk). */
export function stickReach(from, ang, R, start) {
  const floor = Math.max(STICK_ZONES.REACH_FLOOR, ((start > 0 ? start : 0) + 2) / STICK_ZONES.FULL_OFF);
  return Math.max(floor, Math.min(R > 0 ? R : 0, stickRoom(from, ang)));
}

/** The rim's sprint for this page: on unless `?rimsprint=0`.  `search` is
 *  for tests.  v2.3.7021 (card SPR part 2): and unless Settings' Sprint is
 *  Button (sprintChoice.js: the address for a visit, else the phone's
 *  choice; `?rimsprint=0` still reads Button there): the stick then sprints
 *  nothing and the button is back, in both control modes. */
export function rimSprintOn(search) {
  return sprintChoice(search) !== 'button';
}

/** A touch screen's main pointer AND the rim sprints (the button's place).
 *  v2.3.6644 (card PAD part 9; the owner, 2026-11-26, told "no button; push
 *  the stick to its edge": "Yeah do that and remove sprint button"): in
 *  EVERY control mode, not only the two buttons (v2.3.6545 asked
 *  twoButtonsLive).  It hides the sprint button (SprintButton.jsx), feeds
 *  the usual stick's rim (stickAnalog, below) and says the tour's line.  A
 *  computer, or a touch screen whose main pointer is a mouse, keeps the
 *  button and Shift as today; `?rimsprint=0` gives the button back. */
export function rimSprintLive() {
  return !fineInput() && rimSprintOn();
}

/** A sprint the rim started is under way (the turn ring's colour). */
export function rimSprinting(S) {
  const sp = S && S._sprint;
  return !!(sp && sp.on && sp.how === 'rim');
}

/* what would end a sprint on the next frame (updateSprint's own ends) */
function rimHeld(S) {
  return !!(S._shieldUp || S._dying || (S.rpg && S.rpg.hp <= 0) || (S._wheelSwim && S._wheelSwim.on)
    || S.autoAttack || S.isSwinging || S._bashDash);
}

/** The thumb at `share` of the drawn radius, at `now` (Date.now(): sprint.js's
 *  clock).  'start' | 'stop' | 'tired' | null. */
export function rimSprint(S, share, now, say, lines) {
  if (!S || !rimSprintOn()) return null;
  /* v2.3.6647: the full push's lines and words, or yesterday's; v2.3.7021:
     `lines` true (tap, then push) takes the full push's whatever the page's
     `?fullpush` says: its share is of where the walk starts (tapPushShare) */
  const fp = lines === true ? true : fullPushOn();
  let rim = S._rimSprint;
  if (!rim) {
    if (!rimPast(share, false, fp) || !sprintSupported(S)) return null;
    rim = S._rimSprint = { out: false, ready: true, hush: false };
  }
  rim.out = rimPast(share, rim.out, fp);
  if (!rim.out) {
    rim.ready = true;
    return rimSprinting(S) && stopSprint(S, 'rim', now) ? 'stop' : null;
  }
  if (!rim.ready) return null;
  // A blocked push is spent too. A refill or the end of a swing is never a fresh push.
  rim.ready = false;
  if ((S._sprint && S._sprint.on) || rimHeld(S)) return null;
  if (startSprint(S, now, 'rim')) { rim.hush = false; return 'start'; }
  if (S._sprint && S._sprint.why === 'tired') {
    /* v2.3.6647: once each time the bar empties (a sprint that starts
       clears it), not at every full push; `?fullpush=0` at every push */
    if (typeof say === 'function' && !(fp && rim.hush)) say(S, now);
    if (fp) rim.hush = true;
    return 'tired';
  }
  return null;
}

/** Is this release a SWIPE (the dodge roll)?  Today's rule, read from the
 *  gesture alone: from where the thumb landed to where it lifted, `ms` its
 *  time down.  The roll's angle, or null. */
export function stickSwipe(dx, dy, ms) {
  const d = Math.hypot(dx || 0, dy || 0);
  const t = Math.max(ms || 0, 1);
  if (d < STICK_ZONES.SWIPE_PX || t > STICK_ZONES.SWIPE_MS || d / t < STICK_ZONES.SWIPE_SPEED) return null;
  return Math.atan2(dy, dx);
}

/** Is this release a TAP (today's rule: short and still)? */
export function stickTap(dx, dy, ms) {
  return Math.hypot(dx || 0, dy || 0) < STICK_ZONES.TAP_PX && (ms || 0) < STICK_ZONES.TAP_MS;
}

/** What a release does, the swipe judged first: 'swipe', 'tap' or 'none'. */
export function stickRelease(dx, dy, ms) {
  if (stickSwipe(dx, dy, ms) != null) return 'swipe';
  if (stickTap(dx, dy, ms)) return 'tap';
  return 'none';
}

/** The stick's phase on this phone: 'rest' when nothing has written it. */
export function stickPhase(S) {
  return (S && S._stickPhase) || 'rest';
}

/** THE ONE WRITER of `S._stickPhase`.  True when it changed. */
export function stickTo(S, phase) {
  if (!S || typeof S !== 'object' || STICK_PHASES.indexOf(phase) < 0) return false;
  if (stickPhase(S) === phase) return false;
  S._stickPhase = phase;
  return true;
}

/* ═══ v2.3.6541: THE STICK IN MODE 5 (card CT PR 2) ═══
 * BroTown's handleJoystickMove makes this ONE call when the page plays the
 * two buttons (manualCombat twoButtonsOn), and returns: the disc and the
 * walk are this function's.  `dx, dy` the thumb from where it landed, CSS
 * px; `radius` the disc's drawn radius (its box's half width: the travel in
 * this mode); `knob`, `rod` the disc's two drawn parts and `op` the disc's
 * opacity (null in node); `say` the sprint refusal's words (v2.3.6545:
 * rimSprint, above).  It draws the knob out to the drawn radius,
 * writes the walk (S.stickX/Y: 0 in a turn and at rest), the body's facing
 * on a turn (S._targetFacingAngle: visualSystems slews S._facingAngle to it,
 * and entityRenderer's 'facingAngle' branch draws it with no renderer
 * change; the facing that changes rides `move` as any turn does today, and
 * nothing goes while it is unchanged), and the stick's phase. */
let _turn = null;   /* the page's `?turnzone`, read once */
export function stickDrive(S, dx, dy, radius, knob, rod, op, say, from) {
  if (_turn === null) _turn = turnShare();
  const R = radius > 0 ? radius : STICK_ZONES.RADIUS_UP;
  const a = Math.atan2(dy || 0, dx || 0);
  const hyp = Math.hypot(dx || 0, dy || 0);
  /* v2.3.6647 (card PAD part 12): the usual stick's rule: a full push, at
     the reach from where the thumb landed (`from`, stickFrom), sprints; the
     walk is full and the knob at the rim there */
  const tap = rimSprintLive() && sprintChoice() === 'tap';   /* v2.3.7021: tap, then push (card SPR part 2): no full push; the walk's border is where it starts */
  const fp = !tap && fullPushOn();
  const reach = fp ? stickReach(from, a, R, _turn * R) : R;
  const fullShare = Math.min(R, reach) / R;
  const r = stickRead(dx, dy, R, _turn, fullShare);
  const d = fullShare >= 1 ? Math.min(hyp, R) : Math.min(1, hyp / (fullShare * R)) * R;
  if (knob) {
    let tf = 'translate(calc(-50% + ' + Math.cos(a) * d + 'px), calc(-50% + ' + Math.sin(a) * d + 'px))';
    if (knob.parentNode && knob.parentNode.hasAttribute && knob.parentNode.hasAttribute('data-joystick')) {
      const sh = Math.min(1, r.share || 0);
      tf = [tf, 'perspective(140px)', 'rotateX(' + (-Math.sin(a) * sh * 22).toFixed(1) + 'deg)', 'rotateY(' + (Math.cos(a) * sh * 22).toFixed(1) + 'deg)'].join(' ');
    }
    knob.style.transform = tf;
  }
  if (rod) {
    rod.style.width = d + 'px';
    rod.style.transform = 'rotate(' + a + 'rad)';
    rod.style.opacity = d > 4 ? (op || '0.5') : '0';
  }
  S.stickX = r.sx;
  S.stickY = r.sy;
  if (r.phase === 'turn') S._targetFacingAngle = r.face;
  stickTo(S, r.phase);
  const now = Date.now();
  r.rim = tap ? rimSprint(S, tapPushShare(S, hyp, _turn * R, now), now, say, true)
    : rimSprint(S, fp ? hyp / reach : r.share, now, say);   /* v2.3.6545: the thumb's own share, unclamped; `say` the refusal's words; v2.3.6647: of the reach */
  return r;
}

/* ═══ v2.3.6542: THE STICK'S ONE WRITER IN EVERY MODE (the orchestrator, card WL's owned state) ═══
 * S.stickX / S.stickY are written here only: mode 5's stickDrive above, and
 * every other mode's analog read and lift below, moved out of BroTown's
 * handleJoystickMove / handleJoystickEnd WHOLE (the same numbers, the same
 * order of operations, the same frame: a call where the lines were).  The
 * read: the thumb `dist` CSS px from where it landed at `angle`, the stick's
 * travel `maxR` (the disc's half width less 20: 17.5 px upright, 25
 * sideways); inside the 12 px dead zone nothing, else the share past it,
 * full at maxR (v2.3.949's relative drag). */
export const STICK_DEAD_PX = 12;
/* v2.3.6644 (card PAD part 9): `radius` the disc's DRAWN radius (its box's
 * half width, the share stickDrive reads) and `say` the refusal's words: the
 * usual stick's thumb past the rim sprints, as the two buttons' does
 * (rimSprint, above), on a touch screen while the rim is on (rimSprintLive).
 * The share is the thumb's own distance, never clamped: the usual stick
 * draws its knob only to `maxR` (20 px inside the rim) and its walk is full
 * there, but the thumb itself goes on past the rim.  Called with no radius
 * it reads the walk alone, as before.
 * v2.3.6647 (card PAD part 12): `from` where the thumb landed and its play
 * area (stickFrom): a FULL PUSH, the thumb at the reach (stickReach), sprints
 * (rimSprint's lines, of the reach, not the drawn radius); where the reach
 * is shorter than the travel, the walk is full at the reach.  Returns the
 * knob's drawn length (BroTown draws it): at its stop at a full push. */
export function stickAnalog(S, dist, angle, maxR, radius, say, from) {
  const live = radius > 0 && rimSprintLive();
  const tap = live && sprintChoice() === 'tap';   /* v2.3.7021: tap, then push (card SPR part 2): a plain push only walks */
  const fp = live && !tap && fullPushOn();
  const reach = fp ? stickReach(from, angle, radius, STICK_DEAD_PX) : 0;
  const top = fp && reach < maxR ? reach : maxR;   /* the walk full here */
  if (dist < STICK_DEAD_PX) {
    S.stickX = 0;
    S.stickY = 0;
  } else {
    /* Analog: normalize to -1..1 range based on distance from center */
    const strength = Math.min((dist - STICK_DEAD_PX) / (top - STICK_DEAD_PX), 1);
    S.stickX = Math.cos(angle) * strength;
    S.stickY = Math.sin(angle) * strength;
  }
  const now = Date.now();
  if (tap) rimSprint(S, tapPushShare(S, dist, STICK_DEAD_PX, now), now, say, true);
  else if (live) rimSprint(S, fp ? dist / reach : dist / radius, now, say);
  return top === maxR ? Math.min(dist, maxR) : Math.min(1, dist / top) * maxR;
}
/** The thumb lifted, in every mode: no walk, the stick at rest (stickTo
 *  writes only when mode 5 moved it). */
export function stickLift(S) {
  S.stickX = 0;
  S.stickY = 0;
  stickTo(S, 'rest');
  if (S._rimSprint) rimSprint(S, 0, Date.now(), null);   /* v2.3.6545: a lifted thumb lets go of the rim's sprint (a hold) */
  if (S._tapPush) S._tapPush = null;   /* v2.3.7021: the armed touch is gone; the next needs its own tap first */
}

/* ═══ v2.3.7021: TAP, THEN PUSH (card SPR part 2) ═══
 * The owner, 2026-12-02: "I don't like the automatic sprint but I also don't
 * love a sprint button"; offered a quick tap on the stick, then push and
 * hold: "Go on both" (a choice in Settings, sprintChoice.js).  In this
 * choice:
 *   - a TAP on the left stick (BroTown lE's own tap: under 10 px, under
 *     200 ms, not a townsperson, a fire or yourself) arms the next touch;
 *   - the next touch ARMS if it lands within LAND_MS of the tap lifting and
 *     within LAND_PX of it (tapPushLand, at its touchstart);
 *   - an armed touch pushed past where the walk starts (the usual stick's
 *     12 px dead zone; the two buttons' turn border) within PUSH_MS of
 *     landing asks for a sprint, through rimSprint's own start and stop
 *     (how 'rim'), the full push's band on that line: on at it, off below
 *     0.8 of it (back near the centre), the refusal's words once each time
 *     the bar empties.  Held, it runs; eased back to the centre, or lifted,
 *     it ends; pushed out again in the same touch, it runs again (the run's
 *     `ready`); every end of today's sprint still ends it;
 *   - an armed touch that waits longer than PUSH_MS before it pushes is a
 *     plain push, and a plain push never sprints here, however far.
 * THE CLASH with the weapon swap (two taps within 220 ms and 50 px, BroTown
 * lE): the second touch is a SWITCH if it lifts as a tap (it never left
 * 10 px, so it never reached 12: no sprint), a SPRINT if it is held and moved
 * (it left 10 px: lE never reads it as a tap, so no swap).  The first tap's
 * weapon preview is not drawn in this choice (weaponPreviewOn): it would
 * flash a swap the push then does not make.
 * S._tapPush { at, went }: made by tapPushLand only, cleared by a lift, a
 * touch that lands unarmed and a push too late.  Times and travel: ONE table,
 * TAP_PUSH. */
export const TAP_PUSH = Object.freeze({
  /* the new touch lands this soon after the tap lifted (a thumb's quick
     re-press is 80 to 180 ms; the swap's own window is 220) */
  LAND_MS: 250,
  /* ...this near where the tap was (the swap's own 50 px: one thumb, one place) */
  LAND_PX: 50,
  /* ...and pushes past where the walk starts this soon after landing; later
     it is a plain push (a thumb resting armed does not keep a sprint waiting) */
  PUSH_MS: 350,
});

/** A new touch on the left stick at (x, y), `now` (Date.now()); the last
 *  tap's lift at `tapAt` (0: none) and (tapX, tapY).  Arms the touch when
 *  Settings' Sprint is Tap, then push, and it lands soon and near.  True
 *  when armed. */
export function tapPushLand(S, now, x, y, tapAt, tapX, tapY) {
  if (!S) return false;
  const T = TAP_PUSH;
  const dt = now - (tapAt || 0);
  const armed = tapAt > 0 && dt >= 0 && dt < T.LAND_MS && Math.hypot(x - tapX, y - tapY) < T.LAND_PX
    && rimSprintLive() && sprintChoice() === 'tap';
  if (armed) S._tapPush = { at: now, went: false };
  else if (S._tapPush) S._tapPush = null;
  return armed;
}

/** The share rimSprint reads in this choice: the thumb's distance over
 *  where the walk starts (`walkPx`), while the touch is armed; 0 when it is
 *  not (a plain push never sprints), or once it waited past PUSH_MS. */
export function tapPushShare(S, dist, walkPx, now) {
  const tp = S && S._tapPush;
  if (!tp) return 0;
  const share = (dist || 0) / Math.max(1, walkPx || 0);
  if (!tp.went) {
    if (now - tp.at > TAP_PUSH.PUSH_MS) { S._tapPush = null; return 0; }   /* too slow: judged first, so a late jump past the line is a plain push */
    if (share >= STICK_ZONES.FULL_AT - 1e-9) tp.went = true;
  }
  return share;
}

/** Is the first tap's weapon preview drawn?  Not in Tap, then push (it would
 *  flash a swap the push then does not make); the swap itself is unchanged. */
export function weaponPreviewOn() {
  return !(rimSprintLive() && sprintChoice() === 'tap');
}

/* ═══ v2.3.6541: THE FRAME'S STEP `input` (game/frameSteps.js; card CT PR 2) ═══
 * The loop's read of the player's input, moved here out of BroTown's
 * gameLoop whole (grand plan 5.4's next move: legacy falls by the input
 * step), so the two buttons' reads sit in one named step, not in legacy.
 * Nothing it did changes:
 *   - movement is gated by REAL stuns only (hexer / brute charge), death and
 *     the loot pickup's freeze (`frozen`); the 250 ms hit-react lockout does
 *     not freeze it (v2.3.1x: stacked lockouts read as frame stutter);
 *   - v2.3.3034: a thumb held on the stick is a player (the idle clock,
 *     S._lastInputAt, IDLE_LOGOUT_MS: a stick has no key repeat, and two
 *     minutes of walking logged you out mid-stride).  v2.3.6541: a thumb
 *     held TURNING in mode 5 is one too (its walk is 0);
 *   - the keys move you when the stick does not (the same gates), a diagonal
 *     normalized;
 *   - the name tag's facing, P.dir: 'down' (camera-facing) in the loot
 *     freeze (`lootFrozen`), else the way you move.
 * `K` the keys held.  Returns the walk { dx, dy }: one object, made once,
 * written again each frame (a frame makes no garbage).
 * v2.3.6541 (the gatekeeper's sitting 58): the idle clock is read HERE, on
 * the idle judge's own clock (Date.now(): BroTown's IDLE_LOGOUT_MS check and
 * wsClient's stamp), never handed in: a `performance.now()` or a 0 handed in
 * stamped a walking thumb on another clock and idled it out (the 3034
 * incident), and a guard counting arguments never saw which clock came. */
const _IN = { dx: 0, dy: 0 };
export function stickFrame(S, K, frozen, lootFrozen) {
  let dx = frozen ? 0 : S.stickX, dy = frozen ? 0 : S.stickY;
  if (S.stickX || S.stickY || stickPhase(S) === 'turn') S._lastInputAt = Date.now();
  if (!frozen && dx === 0 && dy === 0) {
    if (K['ArrowUp'] || K['w'] || K['W']) dy = -1;
    if (K['ArrowDown'] || K['s'] || K['S']) dy = 1;
    if (K['ArrowLeft'] || K['a'] || K['A']) dx = -1;
    if (K['ArrowRight'] || K['d'] || K['D']) dx = 1;
    if (dx && dy) { const len = Math.sqrt(dx * dx + dy * dy); dx /= len; dy /= len; }
  }
  const P = S.player;
  if (lootFrozen) P.dir = 'down';
  else if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
    if (Math.abs(dx) > Math.abs(dy)) P.dir = dx > 0 ? 'right' : 'left'; else P.dir = dy > 0 ? 'down' : 'up';
  }
  _IN.dx = dx; _IN.dy = dy;
  return _IN;
}
/** v2.3.6820 (card LOCK; the orchestrator's yes, 2026-11-26): this frame's
 *  walk as stickFrame made it -- the stick, or the keys when the stick is at
 *  rest, 0 when frozen -- for the lock's pick (targeting.js: the push chooses
 *  between two monsters about as near), so it reads no S.stickX of its own
 *  (stick-zones §8's closed list).  The one object, never copied. */
export function walkNow() { return _IN; }
