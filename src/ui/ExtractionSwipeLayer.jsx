import React, { useEffect, useRef } from 'react';
import { GESTURE_STROKE, STROKE_SPAN_PX, GESTURE_FLOOR_MS, GESTURE_QUICK_CYCLE_MS, gestureTargetCycles, gradeGesture, KEY_WORK } from '@/game/gesturePose.js'; /* v2.3.2760; v2.3.3407: the grade lives there now, with the keyboard's work */

/* v2.3.7246. The action button starts a harvest. The large tool under the
 * player takes its gesture. Keep drags on the launch button as an alternate
 * input, with no duplicate cue. A mouse or pen can drag in the world, and E
 * can work the same meter.
 *
 * A press during the wind-up waits for the worker's hits. Once ready, the
 * gesture stays on the extraction across lifts. One tracker drives the pose,
 * the work clock and the grade, with the sampled pointer path saved for
 * swipeFp. The game tick owns walking away and losing the resource. */
const STROKE_AMP = 28; /* px from the last turning point to count a half-stroke */
const TWO_PI = Math.PI * 2;

/* Wrap an angle delta into [-PI, PI] so cumulative rotation is continuous. */
function wrapPi(a) {
  while (a > Math.PI) a -= TWO_PI;
  while (a < -Math.PI) a += TWO_PI;
  return a;
}

function vectorEntropy(samples) {
  /* "Is this a hand-drawn swipe vs a synthetic one" signal. Hand swipes show
     varying inter-sample angles; replayed bot swipes tend to be near-collinear. */
  if (samples.length < 4) return 0;
  let totalAngleDelta = 0;
  let prevAng = null;
  for (let i = 1; i < samples.length; i++) {
    const ax = samples[i].x - samples[i - 1].x;
    const ay = samples[i].y - samples[i - 1].y;
    if (ax === 0 && ay === 0) continue;
    const ang = Math.atan2(ay, ax);
    if (prevAng != null) {
      let d = Math.abs(ang - prevAng);
      if (d > Math.PI) d = 2 * Math.PI - d;
      totalAngleDelta += d;
    }
    prevAng = ang;
  }
  return totalAngleDelta / Math.max(1, samples.length - 2);
}

/* ── Anti-bot gesture fingerprint v2 (v2.3.694) ──────────────────────────
   Cheap scalar signals computed once at meter-full and shipped with
   node_strike (<200 bytes total).  A human hand produces irregular sample
   TIMING and a curved VELOCITY profile; a synthetic/replayed swipe converges
   to near-constant timing and collinear motion.  The server accumulates the
   DISTRIBUTION of these across a session — sophisticated agents can fake any
   single value, but matching a human's natural variance over hundreds of
   harvests is the hard part (see docs/ANTICHEAT-SPEC.md). */

/* Variance of inter-sample dt (ms²).  Bots emitting samples on a fixed clock
   → ~0; human input jitter → meaningfully positive. */
function timingVariance(samples) {
  if (samples.length < 4) return 0;
  const dts = [];
  for (let i = 1; i < samples.length; i++) dts.push(samples[i].t - samples[i - 1].t);
  const mean = dts.reduce((a, b) => a + b, 0) / dts.length;
  let v = 0;
  for (const d of dts) v += (d - mean) * (d - mean);
  return v / dts.length;
}

/* Curvature of the speed profile: variance of consecutive speed deltas,
   normalised by mean speed.  Constant-velocity synthetic drags → ~0. */
function velocityCurvature(samples) {
  if (samples.length < 5) return 0;
  const sp = [];
  for (let i = 1; i < samples.length; i++) {
    const dt = Math.max(1, samples[i].t - samples[i - 1].t);
    sp.push(Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y) / dt);
  }
  const mean = sp.reduce((a, b) => a + b, 0) / sp.length || 1;
  let acc = 0;
  for (let i = 1; i < sp.length; i++) acc += Math.abs(sp[i] - sp[i - 1]);
  return Number(((acc / Math.max(1, sp.length - 1)) / mean).toFixed(3));
}

/* FNV-1a hash of the quantised path (8px grid) — a compact signature the
   server dedupes against to catch EXACT replays of a recorded swipe. */
function pathHash(samples) {
  let h = 0x811c9dc5;
  for (let i = 0; i < samples.length; i++) {
    const qx = (samples[i].x >> 3) & 0xff, qy = (samples[i].y >> 3) & 0xff;
    h ^= qx; h = Math.imul(h, 0x01000193);
    h ^= qy; h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/* ═══ v2.3.2760: THE METER IS ABOUT THREE SECONDS AT A QUICK PACE ═══
   Owner: "require about 3 seconds of performing the gesture at a quick pace
   before the gesture is successfully extracted."  The meter used to fill on a
   handful of reps (3 pumps, 1.5 turns, a single flip), which a quick thumb
   finished in about a second.  It now counts CYCLES of the motion -- a pump
   down and back, a chop across and back, a flip up and down, a turn of the
   reel -- against gestureTargetCycles (3s at a quick pace, gesturePose.js;
   1.5s since v2.3.3036, the owner's "reduce resource extraction time during
   gesture by 75%"), continuously, so the bar moves with the hand rather than
   in steps. */
function repsTargetFor(skill) {
  return gestureTargetCycles(skill);
}

/* Cycles of the motion made so far.  A stroke skill counts the half-strokes
   it has COMPLETED (each one that travelled STROKE_AMP) plus how far into the
   current one the thumb is; fishing counts turns.  The caller keeps the max, so
   a short wobble that never becomes a stroke can hold the meter but never
   push it back. */
function cyclesFromGesture(skill, g) {
  /* v2.3.3407: + the keyboard's work (HOLD E, keyStep below), counted in the
     same cycles, so a gesture begun with the mouse and finished with E is one
     meter, not two */
  const kb = g.kbCycles || 0;
  if (skill === 'fishing') return Math.max(0, g.totalAngle) / TWO_PI + kb;
  const cur = g.dir ? Math.min(1, (g.segTravel || 0) / STROKE_SPAN_PX) : 0;
  return ((g.halfStrokes || 0) + cur) / 2 + kb;
}

/* (v2.3.3407: gradeGesture moved to gesturePose.js, unchanged -- the keyboard
   is graded by it too.) */

/* A mouse on the world turns by its heading. Jitter has no heading and a
   sharp reversal is not a circle. On the actual reel, turn about the hub. */
const FREE_STEP_PX = 6;
const FREE_TURN_MAX = 2.2;   /* radians, ~126 degrees */

/* Keep one source of screen-space geometry for the reel and the QA probe.
   Hidden during a locked attempt and when gathering ends. */
export function buttonCueScreenPos(button = null) {
  if (typeof document === 'undefined') return null;
  const el = button || document.querySelector('[data-gather-surface]');
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, on: button ? 'button' : 'player' };
}

export const ExtractionSwipeLayer = ({ stateRef, onSuccess }) => {
  const swipeRef = useRef(null); /* active extraction, owning pointer and sampled path */

  useEffect(() => {
    const target = window;

    const readyExtraction = () => {
      const S = stateRef && stateRef.current;
      if (!S?._extraction || S._extraction.locked || S._extraction.status !== 'ready') return null;
      return S._extraction;
    };

    const nodeOf = (S, ex) =>
      (ex.nodeRef && ex.nodeRef.alive) ? ex.nodeRef
        : (S.gatherNodes && ex.nodeId ? S.gatherNodes.find(n => n.id === ex.nodeId) : null);

    /* Remember the starting surface through wind-up. Starting to steer
       and then passing over a tool must never count as a stroke. */
    let pending = null;
    const gestured = new Set(); /* mouse clicks consumed by a gesture */

    const releaseGesture = () => {
      const sw = swipeRef.current;
      if (!sw) return;
      cancelAnimationFrame(sw.raf);
      swipeRef.current = null;
      sw.ex._gesturePointer = false;
      if (!keyWorking() || kb.ex !== sw.ex) {
        sw.ex._gestureDown = false;
        sw.ex._gestureMovedAt = performance.now();
      }
    };
    /* Walking away, losing the node or zoning can end a harvest under a
       stationary finger. Unpin the tool in that case even without a move. */
    const watchGesture = () => {
      const sw = swipeRef.current;
      if (!sw) return;
      if (readyExtraction() !== sw.ex) { releaseGesture(); return; }
      sw.raf = requestAnimationFrame(watchGesture);
    };

    /* The gesture's record, made at the first press of a window (v2.3.3407:
       its own function, so the keyboard's work -- which has no press -- makes
       the very same one). */
    const newGesture = (ex, x, y, cue) => {
      const S = stateRef.current;
      /* v2.3.2245: no tree-ward on a disc -- either horizontal stroke scores
         (the recognizer's existing rule for a tree directly above/below). */
      const treeward = 0;
      const node = nodeOf(S, ex);
      const axisV = (GESTURE_STROKE[ex.skill] && GESTURE_STROKE[ex.skill].axis === 'x') ? x : y;
      ex._gesture = {
        dir: 0,
        halfStrokes: 0,
        treeward,
        cueX: cue.x, cueY: cue.y,
        nodeX: node ? node.x : null, nodeY: node ? node.y : null,
        lastAngle: Math.atan2(y - cue.y, x - cue.x),
        totalAngle: 0,
        startT: performance.now(),
        /* v2.3.2760: ONE stroke tracker drives both the pose phase and
           the three-second meter (stepStroke):
           from/ext   where the stroke under way turned, and how far it has
                      got; segTravel is the distance between them;
           dir        its direction (0 before the first one);
           segPower   whether it is the skill's power stroke;
           didPower   whether a power stroke has been made -- a return
                      stroke before any blow holds the ready pose;
           cycles     the meter's reading, kept monotonic;
           activeMs   time the thumb has actually been MOVING (the floor);
           firstMoveT / lastMoveT  for the grade and the active clock.
           v2.3.3407:
           hx/hy, lastHeading  a mouse's reel: where its last step ended and
                      which way it was heading (FREE_STEP_PX above);
           kb, kbCycles, kbPhase  the keyboard's work: whether E worked on
                      this gesture at all, the cycles it made, and the phase
                      it plays (keyStep below). */
        from: axisV, ext: axisV, segTravel: 0, segPower: false, didPower: false,
        cycles: 0, activeMs: 0, firstMoveT: 0, lastMoveT: 0,
        hx: null, hy: null, lastHeading: null,
        kb: false, kbCycles: 0, kbPhase: 0,
      };
      ex.progress = 0;
      ex.reps = 0;
      ex.repsTarget = repsTargetFor(ex.skill);
      ex.treewardSign = treeward;
      return ex._gesture;
    };

    const beginGesture = (ex, x, y, cue, pointerId, free) => {
      /* Resume the accumulator if this is a re-press within the same window,
         otherwise start fresh. Lives on the extraction record so progress and
         the cue meter persist across lifts. */
      const axisV = (GESTURE_STROKE[ex.skill] && GESTURE_STROKE[ex.skill].axis === 'x') ? x : y;
      if (!ex._gesture) {
        newGesture(ex, x, y, cue);
      } else {
        /* re-seed the per-press anchors so a resumed stroke measures cleanly */
        ex._gesture.cueX = cue.x; ex._gesture.cueY = cue.y;
        ex._gesture.lastAngle = Math.atan2(y - cue.y, x - cue.x);
        /* the stroke the lift interrupted still counts if it got far enough */
        if (ex._gesture.dir) endStroke(ex._gesture);
        ex._gesture.dir = 0;
        ex._gesture.from = axisV; ex._gesture.ext = axisV; ex._gesture.segTravel = 0;
        ex._gesture.lastMoveT = 0;
      }
      /* v2.3.3407: a mouse's reel heads from the press */
      ex._gesture.hx = x; ex._gesture.hy = y; ex._gesture.lastHeading = null;
      ex._gestureDownAt = performance.now();
      ex._gestureDown = true;
      ex._gesturePointer = !free; /* the grip follows lastAngle on the instrument */
      swipeRef.current = { ex, pointerId, free, samples: [{ x, y, t: performance.now() }] };
      watchGesture();
    };

    const onPointerDown = (e) => {
      const ex = stateRef.current && stateRef.current._extraction;
      const sw = swipeRef.current;
      if (sw) {
        if (sw.ex === ex && sw.pointerId !== e.pointerId) return;
        releaseGesture();
      }
      if (pending && pending.ex === ex && pending.pointerId !== e.pointerId) return;
      pending = null;
      gestured.delete(e.pointerId);
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      const mouse = e.pointerType === 'mouse' || e.pointerType === 'pen';
      const free = mouse && !!t.closest('canvas.brotown-canvas');
      if (ex?.locked) return;
      // A button press can precede the touchstart that launches the job.
      // Keep its centre for fishing, while all artwork stays under the Bro.
      const button = t.closest('.bt-rjoy-base');
      if (!free && !button && (!ex || !t.closest('[data-gather-surface]'))) return;
      if (button && !ex && !stateRef.current?._btnHarvest) return;
      const x = e.clientX, y = e.clientY;
      const cue = free ? { x, y } : buttonCueScreenPos(button);
      /* The hint can protrude outside the square. Only its tool is a target. */
      if (!cue || (!free && (Math.abs(x - cue.x) > cue.r || Math.abs(y - cue.y) > cue.r))) return;
      if (ex && e.cancelable) e.preventDefault(); /* no synthetic attack on drag */
      if (!ex || ex.status !== 'ready') {
        pending = { ex, x, y, pointerId: e.pointerId, cue, free, mouse };
        return;
      }
      if (mouse) gestured.add(e.pointerId);
      beginGesture(ex, x, y, cue, e.pointerId, free);
    };

    /* ═══ v2.3.2760: THE STROKE TRACKER ═══
       Replaces the v2.3.229 oscillation counter, which did two jobs with one
       40px hysteresis: counting reps AND (since v2.3.1417) driving the pose.
       For the pose that threshold is far too coarse -- nothing moved until the
       thumb was 40px into a stroke, then the swing jumped -- and a thumb that
       landed mid-button and pumped +-26px never got 40px from where it landed,
       so it counted nothing at all (both caught by mp-gcue).  Now:
         - a stroke TURNS after PHASE_HYST_PX of travel back from its extreme
           (small enough to follow the hand, big enough to ignore a wobble),
           and the pose phase follows the travel continuously from there;
         - a stroke COUNTS toward the meter when it ends having travelled
           STROKE_AMP -- the anti-jitter rule the meter has always had. */
    const PHASE_HYST_PX = 12;
    const startStroke = (g, d, from, v, skill) => {
      const st = GESTURE_STROKE[skill];
      g.dir = d; g.from = from; g.ext = v;
      g.segTravel = Math.abs(v - from);
      g.segPower = !!(st && d === st.power);
      if (g.segPower) g.didPower = true;
    };
    const endStroke = (g) => {
      if ((g.segTravel || 0) >= STROKE_AMP) g.halfStrokes += 1;
    };
    const stepStroke = (g, v, skill) => {
      if (!g.dir) {
        if (Math.abs(v - g.from) >= PHASE_HYST_PX) startStroke(g, v > g.from ? 1 : -1, g.from, v, skill);
        return;
      }
      if ((v - g.ext) * g.dir >= 0) { g.ext = v; g.segTravel = Math.abs(v - g.from); return; }
      if (Math.abs(v - g.ext) >= PHASE_HYST_PX) {
        endStroke(g);
        startStroke(g, -g.dir, g.ext, v, skill);
      }
    };

    /* THE POSE PHASE FOR A STROKE SKILL.  The power stroke plays the loop from
       0 up to the blow (split); the return stroke plays split..1.  A return
       stroke before any power stroke holds the ready pose.  A stroke that
       resumes the region the phase is already in (a re-press mid-swing) never
       winds it back -- it continues from where it is. */
    const strokePhase = (g, skill, cur) => {
      const st = GESTURE_STROKE[skill];
      if (!st || !g.dir) return cur;
      const f = Math.min(1, (g.segTravel || 0) / STROKE_SPAN_PX);
      if (g.segPower) {
        const t = st.split * f;
        return cur < st.split ? Math.max(cur, t) : t;
      }
      if (!g.didPower) return cur;
      const t = st.split + (1 - st.split) * f;
      return cur >= st.split ? Math.max(cur, t) : t;
    };

    /* ═══ v2.3.3407: THE METER, AND THE END, SHARED BY EVERY HAND ═══
       The cycles made so far against the target, held to the floor, and the
       grade and success once it is full -- one copy for the pointer (below)
       and the keyboard (keyStep), so the two cannot fill or grade apart.
       `sw` is the press whose samples make the fingerprint; none for a
       gesture the keyboard worked on (gradeGesture's note, gesturePose.js). */
    const finish = (ex, g, tNow, sw) => {
      let ent = 0;
      if (sw && !g.kb) {
        /* Meter full — grade, fingerprint, and fire success once. */
        let pathLen = 0;
        for (let i = 1; i < sw.samples.length; i++) {
          pathLen += Math.hypot(sw.samples[i].x - sw.samples[i - 1].x,
                                sw.samples[i].y - sw.samples[i - 1].y);
        }
        ent = Number(vectorEntropy(sw.samples).toFixed(3));
        const dur = sw.samples.length
          ? sw.samples[sw.samples.length - 1].t - sw.samples[0].t : 0;
        /* v2.3.694: richer fingerprint for the server's anomaly accumulator.
           n = sample count, tv = timing variance, vc = velocity curvature,
           h = replay-detection hash. */
        ex.swipeFp = {
          len: Math.round(pathLen), ent, dur: Math.round(dur),
          n: sw.samples.length,
          tv: Math.round(timingVariance(sw.samples)),
          vc: velocityCurvature(sw.samples),
          h: pathHash(sw.samples),
        };
      }
      const accuracy = gradeGesture(g.activeMs, tNow - (g.firstMoveT || tNow), ent);
      keyStop();
      releaseGesture();
      if (typeof onSuccess === 'function') onSuccess(accuracy);
    };
    const settle = (ex, g, tNow, sw) => {
      g.cycles = Math.max(g.cycles || 0, cyclesFromGesture(ex.skill, g));
      const target = ex.repsTarget || repsTargetFor(ex.skill);
      ex.reps = g.cycles;
      /* The work, held to the floor: however fast the hand, the meter cannot
         run ahead of GESTURE_FLOOR_MS of real motion. */
      ex.progress = Math.max(0, Math.min(1, g.cycles / target, g.activeMs / GESTURE_FLOOR_MS));
      if (ex.progress >= 1) { finish(ex, g, tNow, sw); return true; }
      return false;
    };

    const onPointerMove = (e) => {
      /* A mouse released outside the window can return without a pointerup. */
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        if (pending?.pointerId === e.pointerId) pending = null;
        if (swipeRef.current?.pointerId === e.pointerId) releaseGesture();
        return;
      }
      const x = e.clientX, y = e.clientY;
      const ex = readyExtraction();
      if (swipeRef.current && swipeRef.current.ex !== ex) releaseGesture();
      if (pending && pending.pointerId === e.pointerId) {
        const press = pending;
        const current = stateRef.current && stateRef.current._extraction;
        if (press.ex && current !== press.ex) { pending = null; return; }
        if (!ex) {
          /* A world press can precede the harvest it started. Bind it when
             that record first appears, and consume only motion after ready. */
          press.ex = current;
          press.x = x; press.y = y;
          return;
        }
        pending = null;
        const cue = press.free || press.cue.on === 'button' ? press.cue : buttonCueScreenPos();
        if (!cue) return;
        if (press.mouse) gestured.add(e.pointerId);
        beginGesture(ex, press.x, press.y, cue, e.pointerId, press.free);
      }
      const sw = swipeRef.current;
      if (!sw || sw.pointerId !== e.pointerId || !ex || !ex._gesture) return;
      sw.samples.push({ x, y, t: performance.now() });
      if (e.cancelable) e.preventDefault();

      const g = ex._gesture;
      const tNow = performance.now();
      const axisV = (GESTURE_STROKE[ex.skill] && GESTURE_STROKE[ex.skill].axis === 'x') ? x : y;
      if (ex.skill === 'fishing' && sw.free) {
        /* v2.3.3407: a mouse reels by the turn of its own heading (FREE_STEP_PX
           above), so a circle drawn anywhere counts */
        const hdx = x - g.hx, hdy = y - g.hy;
        if (g.hx == null) { g.hx = x; g.hy = y; }
        else if (hdx * hdx + hdy * hdy >= FREE_STEP_PX * FREE_STEP_PX) {
          const hd = Math.atan2(hdy, hdx);
          if (g.lastHeading != null) {
            const _dTurn = wrapPi(hd - g.lastHeading);
            if (Math.abs(_dTurn) <= FREE_TURN_MAX) {
              g.totalAngle = Math.max(0, g.totalAngle + _dTurn);   /* clockwise (screen y-down) = + */
              if (Math.abs(_dTurn) > 0.02) ex._reelSpinAt = tNow;
            }
          }
          g.lastHeading = hd; g.hx = x; g.hy = y;
        }
      } else if (ex.skill === 'fishing') {
        const ang = Math.atan2(y - g.cueY, x - g.cueX);
        const _dAng = wrapPi(ang - g.lastAngle);
        /* v2.3.2760: floored at 0 -- a player who winds the wrong way first
           does not build a debt of turns to unwind before the right way
           counts.  Wiggling back and forth still nets nothing. */
        g.totalAngle = Math.max(0, g.totalAngle + _dAng);   /* clockwise (screen y-down) = + */
        g.lastAngle = ang;
        /* v2.3.1422: stamp active cranking so the reel-loop SFX
           (effectsRenderer) plays only while the handle is turning. */
        if (Math.abs(_dAng) > 0.02) ex._reelSpinAt = tNow;
      } else {
        stepStroke(g, axisV, ex.skill);
      }

      /* ═══ v2.3.2760: THE PHASE THE BODY AND THE MINI TOOL PLAY ═══
         Fishing: one finger-circle is one turn of the loop (v2.3.1417's crank
         mapping, unchanged).  The stroke skills: strokePhase -- the power
         stroke plays up to the blow, the return stroke plays the rest, always
         FORWARD.  (It used to scrub with signed deltas, so every return stroke
         played the swing backwards; see gesturePose.js.)  gesturePose01 chases
         this at up to ~4 swings a second, which is the speed of the hand. */
      const prevPhase = ex.cueFrame01 || 0;
      if (ex.skill === 'fishing') {
        ex.cueFrame01 = ((g.totalAngle / TWO_PI) % 1 + 1) % 1;
      } else {
        /* a finished return stroke is 1.0, which IS the ready pose (0) */
        const _sp = strokePhase(g, ex.skill, prevPhase);
        ex.cueFrame01 = _sp >= 1 ? 0 : _sp;
      }
      /* The effects (chips, debris, splash, smoke) play while the motion is
         actually going -- stamped only when the phase moved on. */
      if (ex.cueFrame01 !== prevPhase) ex._gestureActiveAt = tNow;
      ex._gestureMovedAt = tNow;   /* v2.3.2245 */

      /* The active clock: time between consecutive moves counts only while the
         moves keep coming -- a thumb that rests on the glass is not working. */
      if (!g.firstMoveT) g.firstMoveT = tNow;
      if (g.lastMoveT && (tNow - g.lastMoveT) < 200) g.activeMs += tNow - g.lastMoveT;
      g.lastMoveT = tNow;

      settle(ex, g, tNow, sw);
    };

    const onPointerUp = (e) => {
      const id = e && e.pointerId;
      if (pending && pending.pointerId === id) pending = null;
      /* v2.3.3407: a mouse that made a gesture lets go with a CLICK, and on a
         computer the world takes a click as a tap -- a monster's lock, a
         character's quest, the next resource.  It was a drag, so the canvas
         is told it is already handled (its own _touchHandledAt mark, which it
         honours for 600 ms). */
      if (id != null && gestured.has(id)) {
        gestured.delete(id);
        const S0 = stateRef.current;
        if (S0) S0._touchHandledAt = Date.now();
      }
      if (swipeRef.current && swipeRef.current.pointerId === id) releaseGesture();
    };

    const resetInput = () => {
      pending = null;
      gestured.clear();
      keyStop();
      releaseGesture();
    };

    /* ═══ v2.3.3407: HOLD E -- THE GESTURE FROM A KEYBOARD ═══
       The owner: "Make sure all actions/buttons can be completed ... on the
       computer.  For instance I don't think you can harvest lifeskills right
       now on the computer."  (gesturePose.js DESK_GESTURE_HINT has the story.)
       desktopControls owns the E key and hands it here: `down` on every
       keydown of E while a harvest is under way (and on the press that
       started one), `up` on its keyup or a lost focus -- S._harvestKeys, set
       below, because the key's chain (a door, a bed, a character) lives
       there and the gesture lives here.
       While E is held the gesture is worked at a QUICK hand's pace
       (GESTURE_QUICK_CYCLE_MS): its cycles and its active clock both run, so
       the meter fills in GESTURE_TARGET_MS (1.5 s) of holding, as a quick
       thumb's does, and the floor is met on the way.  The body and the cue
       play the loop at that pace, the effects and the reel's sound with it.
       Held from the press that started the harvest, it waits through the
       wind-up and works the moment the window opens -- "hold E to harvest".
       A fresh press works at least KEY_WORK.tapMs, so tapping in a rhythm
       works too.  Graded with no path (never 'perfect'), and no fingerprint
       is sent: a key draws nothing to read. */
    let kb = null;   /* { ex, down, until, lastT, raf } while E is held or its tap's work runs */
    const keyWorking = () => !!kb && (kb.down || performance.now() < kb.until);
    function keyStop() {
      if (kb && kb.raf) { try { cancelAnimationFrame(kb.raf); } catch (e2) { /* gone */ } }
      if (kb && kb.ex._gestureDown && swipeRef.current?.ex !== kb.ex) {
        kb.ex._gestureDown = false;
        kb.ex._gestureMovedAt = performance.now();
      }
      kb = null;
    }
    const keyStep = () => {
      if (!kb) return;
      kb.raf = 0;
      const S = stateRef.current;
      const ex = S && S._extraction;
      const tNow = performance.now();
      const dt = Math.max(0, Math.min(KEY_WORK.dtMax, tNow - kb.lastT));
      kb.lastT = tNow;
      const held = kb.down || tNow < kb.until;
      if (!ex || ex !== kb.ex) { keyStop(); return; }
      if (ex.status !== 'ready') {
        /* the wind-up: a held E waits for the window; a let-go one is done */
        if (!held) { keyStop(); return; }
        kb.raf = requestAnimationFrame(keyStep);
        return;
      }
      if (!held) { keyStop(); return; }
      let g = ex._gesture;
      if (!g) {
        const c = buttonCueScreenPos() || { x: 0, y: 0 };
        g = newGesture(ex, c.x, c.y, c);
      }
      g.kb = true;
      const cyc = GESTURE_QUICK_CYCLE_MS[ex.skill] || 450;
      if (!g.firstMoveT) g.firstMoveT = tNow;
      g.activeMs += dt;
      g.kbCycles = (g.kbCycles || 0) + dt / cyc;
      g.kbPhase = ((g.kbPhase || 0) + dt / cyc) % 1;
      const prevPhase = ex.cueFrame01 || 0;
      ex.cueFrame01 = g.kbPhase;
      if (ex.cueFrame01 !== prevPhase) ex._gestureActiveAt = tNow;
      ex._gestureMovedAt = tNow;
      ex._gestureDown = true;
      if (ex.skill === 'fishing' && dt > 0) ex._reelSpinAt = tNow;
      if (settle(ex, g, tNow, null)) return;
      kb.raf = requestAnimationFrame(keyStep);
    };
    const harvestKeys = {
      down() {
        const S = stateRef.current;
        if (!(S && S._extraction)) return false;
        const tNow = performance.now();
        if (kb && kb.ex !== S._extraction) keyStop();
        if (!kb) kb = { ex: S._extraction, down: false, until: 0, lastT: tNow, raf: 0 };
        if (!kb.down) { kb.down = true; kb.until = tNow + KEY_WORK.tapMs; }
        if (!kb.raf) kb.raf = requestAnimationFrame(keyStep);
        return true;
      },
      up() { if (kb) kb.down = false; },
      /* QA (mp-deskharvest) */
      probe() { return kb ? { down: !!kb.down, working: keyWorking() } : null; },
    };
    if (stateRef && stateRef.current) stateRef.current._harvestKeys = harvestKeys;

    /* QA sees the same anchor and ownership as the live recognizer. */
    try {
      window.__btHarvest = () => {
        const S = stateRef && stateRef.current;
        const ex = S && S._extraction;
        return {
          status: ex ? ex.status : null, skill: ex ? ex.skill : null,
          pressed: !!swipeRef.current, reps: ex ? +(ex.reps || 0).toFixed(2) : null,
          /* v2.3.2514: the two facts the pointer fixes are about, neither of
             which a screenshot can see -- whether the layer believes a finger
             is on the tool (the demo stands down on this) and WHICH finger
             owns the stroke (so a second one lifting cannot end it). */
          gestureDown: !!(ex && ex._gestureDown),
          pointerId: swipeRef.current ? (swipeRef.current.pointerId ?? null) : null,
          progress: ex ? +(ex.progress || 0).toFixed(2) : null,
          frame01: ex ? +(ex.cueFrame01 || 0).toFixed(3) : null,
          cue: buttonCueScreenPos(),
          /* v2.3.2760: the three-second meter's parts -- cycles of motion
             against the target, and the active clock the floor reads. */
          cycles: ex && ex._gesture ? +(ex._gesture.cycles || 0).toFixed(2) : null,
          target: ex ? +(ex.repsTarget || 0).toFixed(2) : null,
          activeMs: ex && ex._gesture ? Math.round(ex._gesture.activeMs || 0) : null,
          /* v2.3.3407: a mouse's press (anywhere on the world, reeling by its
             heading), and E's work: held, working, and the cycles it made */
          free: !!(swipeRef.current && swipeRef.current.free),
          keys: harvestKeys.probe(),
          kbCycles: ex && ex._gesture ? +(ex._gesture.kbCycles || 0).toFixed(2) : null,
        };
      };
    } catch (e) { /* non-browser */ }

    target.addEventListener('blur', resetInput);
    target.addEventListener('pointerdown', onPointerDown, { passive: false });
    target.addEventListener('pointermove', onPointerMove, { passive: false });
    target.addEventListener('pointerup', onPointerUp, { passive: false });
    target.addEventListener('pointercancel', onPointerUp, { passive: false });
    return () => {
      target.removeEventListener('blur', resetInput);
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('pointercancel', onPointerUp);
      resetInput();
      const S1 = stateRef && stateRef.current;
      if (S1 && S1._harvestKeys === harvestKeys) S1._harvestKeys = null;
    };
  }, [stateRef, onSuccess]);

  /* No DOM output — pointer events are captured at window level, gated on
     extraction status. Exists purely for the useEffect lifecycle. */
  return null;
};
