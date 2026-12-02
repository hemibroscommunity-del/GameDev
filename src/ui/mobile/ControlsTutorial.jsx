import React, { useEffect, useState } from 'react';
import { controlsTutorialBus } from './controlsTutorialBus.js';
import { holdDisc, releaseDisc } from '@/game/controlVisibility.js'; /* v2.3.2246: the discs hide themselves; a tour that points at them says so */
import { dashboardPanelBus } from './dashboardPanelBus.js';
import { BT_AUDIO } from '@/data/index.js'; /* v2.3.2658: ui-close tick */
import { manualOn, tapLockOn } from '@/game/manualCombat.js'; /* v2.3.4396: the game's combat is swipes now -- the two steps that taught the held attack and the tap lock say so */
import { ctlCardClear } from '@/ui/tutorSpot.js';   /* v2.3.6791: the card clear of the controller (card UI3 PR 11) */
import { fixedBox } from '@/ui/fixedBox.js'; /* v2.3.3470: the layer's own box -- a computer's is the game's column (TRAPS §232) */
import { SAY } from '@/data/say/controlsTutorial.js';   /* v2.3.6353: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { twoButtonsLive, holdAutoOn } from '@/game/latch.js';   /* v2.3.6544: the two buttons' one gate (a touch screen's; card CT PR 5) */
import { rimSprintOn, rimSprintLive } from '@/game/stickZones.js'; import { sprintChoice } from '@/game/sprintChoice.js';   /* v2.3.7021: Settings' Sprint, the words of the chosen way (card SPR part 2) */   /* v2.3.6545: the stick's rim sprints (card CT item 6); v2.3.6644: in the usual controls too (card PAD part 9) */

/* v2.3.1205: REBUILT as live DOM-anchored annotations (previously a
   frozen screenshot with eyeballed coordinates that every HUD change
   silently made lie).  We getBoundingClientRect() the REAL controls
   via class/data-tut anchors; targets not in the DOM are skipped, so
   HUD changes degrade to fewer callouts instead of wrong ones.

   v2.3.1235: REWORKED from seven simultaneous callouts (an overlapping
   "callout explosion" on small screens) to a FIVE-STEP guided tour —
   one spotlight + one coach card at a time, Back/Next driven (owner
   design correction, §7 Controls tutorial).  Tapping the dim backdrop
   no longer closes it; the card's ✕ or Done does.

   Bus API unchanged: controlsTutorialBus.open()/close(); overlay z
   stays 9300 (see src/ui/zLayers.js ladder). */

/* v2.3.1235: Step registry — sels are live-DOM selectors.  A step with
   multiple sels highlights the UNION of their rects (rounded rect);
   shape 'circle' rings a single round control.  sels: null is a
   target-less step (coach card centered mid-screen).  A step whose
   sels all fail to measure is dropped for this open, so navigation
   simply advances past it.
   v2.3.6353: a step's words are getters reading the one table, so they are
   read as the steps are measured (each open), a computer's "tap" said
   "click" then; the two `bodyManual`s stay written here (manual-combat.test
   10q reads them from this file). */
const STEPS = [
  { key: 'move', shape: 'circle', sels: ['.bt-joystick-zone'],
    get label() { return say(SAY, 'controlsTutorial.moveLabel'); }, get body() { return say(SAY, rimSprintLive() ? (sprintChoice() === 'tap' ? 'controlsTutorial.moveBodyTap' : 'controlsTutorial.moveBodyEdge') : 'controlsTutorial.moveBody'); },   /* v2.3.6644: the usual controls' edge sprint, a touch screen's (card PAD part 9) */
    get bodyTwo() { return say(SAY, rimSprintOn() ? (sprintChoice() === 'tap' ? 'controlsTutorial.moveBodyRimTap' : 'controlsTutorial.moveBodyRim') : 'controlsTutorial.moveBodyTwo'); } },   /* v2.3.6544: the two buttons' turn and walk; v2.3.6545: and the rim's sprint */
  /* v2.3.1667: this said "hold for special", and it was WRONG — there is
     no hold gesture.  The special fires on a FLICK: BroTown.jsx's right-
     stick release handler measures the release speed and triggers when it
     clears ~0.15 px/ms over 8px in under 400ms.  Holding does nothing, so
     the one line of onboarding that mentions the special was teaching a
     control that does not exist.  (v2.3.2576: this parenthesis used to say
     "double-tap-and-hold is the SHIELD".  It was, once; the guard moved to
     the Block BUTTON at v2.3.2472 and the gesture is bound to nothing now --
     see TRAPS §78.  The `shield` step below already teaches the button.) */
  /* v2.3.2242: the right stick is a BUTTON now (docs/specs/control-redesign.md).
     Hold = auto-attack the nearest enemy; a quick swipe on it = special.
     v2.3.2251: and it is a plain attack button again -- the v2.3.2246 "press
     once to engage" step is gone, because targeting is automatic now.  The
     copy says what the button does and where the target comes from, since
     the owner's rule ("always nearest, tap to pick") is invisible otherwise. */
  { key: 'attack', shape: 'circle', sels: ['.bt-rjoy-base'],
    get label() { return say(SAY, 'controlsTutorial.attackLabel'); }, get body() { return say(SAY, 'controlsTutorial.attackBody'); },
    /* v2.3.4396 (docs/specs/manual-combat.md): every attack is made by hand; v2.3.4802: the bow is DRAWN back (docs/specs/bow-feel.md); v2.3.4803: the staff gathers and blasts (game/staffFeel.js) */
    get bodyTwo() { return say(SAY, holdAutoOn() ? 'controlsTutorial.attackBodyHold' : 'controlsTutorial.attackBodyTwo'); },   /* v2.3.6544: Attack is a latch; v2.3.6548: a tap and a hold (card CT part 15) */
    bodyManual: 'Sword: swipe across it, or anywhere on the right side, for each swing. Bow: pull back, away from where you want to shoot, and let go; the longer you hold, the harder it shoots. Staff: hold to gather power (drag to aim), let go to blast the orb; a quick tap fires a spark.' },
  /* v2.3.2251: replaces the switch-target arrows, which are deleted.  This
     is the one rule a player cannot discover by pressing things: the game
     picks your target for you, and tapping is how you overrule it. */
  { key: 'target', shape: null, sels: null,
    get label() { return say(SAY, 'controlsTutorial.targetLabel'); }, get body() { return say(SAY, 'controlsTutorial.targetBody'); },
    /* v2.3.5018: the held combat (the game's own again) keeps no lock a player chose: no tap to lock */
    get bodyNoLock() { return say(SAY, 'controlsTutorial.targetBodyNoLock'); },
    /* v2.3.4396: no lock a player chooses; a special is armed, then made */
    get labelManual() { return say(SAY, 'controlsTutorial.targetLabelManual'); },
    /* v2.3.6544: the two buttons: the sight line, and the lock that moves on */
    get labelTwo() { return say(SAY, 'controlsTutorial.targetLabelTwo'); }, get bodyTwo() { return say(SAY, holdAutoOn() ? 'controlsTutorial.targetBodyHold' : 'controlsTutorial.targetBodyTwo'); },   /* v2.3.6548: a kill lets go with the hold's rule */
    bodyManual: 'Your sword turns to the closest enemy by itself. A bow shoots opposite your pull, a staff where you drag. For a sword or bow special, tap the Special button first: your next attack is the special.' },
  /* v2.3.2242: the shield left the stick.  Its own button, under Attack,
     that only shows once there is something to block. */
  { key: 'shield', shape: 'circle', sels: ['[data-shield]'], anchorOptional: true,
    get label() { return say(SAY, 'controlsTutorial.shieldLabel'); }, get body() { return say(SAY, 'controlsTutorial.shieldBody'); },
    get bodyTwo() { return say(SAY, 'controlsTutorial.shieldBodyTwo'); } },   /* v2.3.6544: Block comes with the sight */
  /* v2.3.2243's switch-target arrows step is GONE with the arrows themselves
     (v2.3.2251): with the target always the nearest enemy there is nothing to
     cycle.  Its `target` key is reused by the card above so the tour keeps a
     step teaching targeting -- mp-ctltut's rule is that no DECLARED step may
     silently vanish, and this one is declared, just no longer anchored.
     anchorOptional stays on the shield step below: the tour opens in town,
     where that button does not exist, and it must read as a plain card there
     rather than ringing empty air (v2.3.1803 lost two steps that way). */
  /* v2.3.1285: the 3-panel row is retired — the home view is the Bag
     compact grid (equipped row over recent items). */
  /* ═══ v2.3.1803: THIS STEP HAD BEEN DROPPING ITSELF ═══
     It listed [data-tut="dash-bag"] and .bt-dashboard-nav-button, and NEITHER
     is in the DOM: nothing passes BottomDashboard's `tut` prop (so no element
     ever carries data-tut), and the destinations moved to .bt-navrail.  A step
     whose anchors all miss is dropped by design (v2.3.1205, so a HUD change
     degrades to fewer callouts rather than wrong ones) — which is the right
     default and the reason nobody noticed the five-step tour running as three.
     The PREMISE was stale too, not just the selector: v2.3.1350 said this
     "rings the toolbar Bag button", and there is no Bag destination any more.
     The rail is Dashboard / Character / Quests / Skills / More, and the bag
     grid IS the Dashboard home view — so the step rings Dashboard and says
     what is actually behind it.  Anchored on the grid first, because that is
     the thing being described; the rail button is the fallback for when the
     player is on some other panel and the grid is not up. */
  { key: 'dashboard', shape: 'rect',
    /* v2.3.4172: by the button's id, not its word (it is "Gear" now;
       TRAPS §29: a renamed label is a selector that silently finds nothing) */
    /* v2.3.6682 (card UI2-frame PR 2): under the new frame, the control that leads to Gear (its button, or the Menu root's "‹ Gear") */
    sels: ['[data-tut="coach-gear"]', '.bt-navrail [data-nav="dashboard"]', '[data-dash-ctl][data-nav="dashboard"]'],
    get label() { return say(SAY, 'controlsTutorial.bagLabel'); }, get body() { return say(SAY, 'controlsTutorial.bagBody'); } },
  /* v2.3.1287: Chat left the toolbar — the composer opens by tapping
     your own character; the step teaches that instead. */
  /* v2.3.1803: same fault, worse — [data-tut="dash-more"] was its ONLY
     anchor, so this step has never had a fallback to fall back to. */
  { key: 'toolbar', shape: 'rect',
    /* v2.3.6682 (card UI2-frame PR 2): under the new frame, the Menu button (More's fifteen are the Menu now) */
    sels: ['.bt-navrail [aria-label="More"]', '[data-tut="dash-more"]', '[data-dash-ctl="menu"]'],
    get label() { return say(SAY, 'controlsTutorial.toolbarLabel'); }, get body() { return say(SAY, 'controlsTutorial.toolbarBody'); } },
  { key: 'dodge', shape: null, sels: null,
    get label() { return say(SAY, 'controlsTutorial.dodgeLabel'); }, get body() { return say(SAY, 'controlsTutorial.dodgeBody'); } },
];

/* ═══ v2.3.6544: WHICH WORDS A STEP SHOWS (card CT PR 5) ═══
   The two buttons' (`?manual=5`, on a touch screen: a computer's keys do not
   change), then the swipes' (manualOn), then the held combat's with no tap
   lock, then the plain words.  The card and the probe read this one pick. */
function stepWords(cur) {
  const two = twoButtonsLive();
  return {
    label: (two && cur.labelTwo) || (manualOn() && cur.labelManual) || cur.label,
    body: (two && cur.bodyTwo) || (manualOn() && cur.bodyManual) || (!tapLockOn() && cur.bodyNoLock) || cur.body,
  };
}
/* QA (mp-twobuttons part 4): every step's words as the tour would show them now */
if (typeof window !== 'undefined') {
  try { window.__btTourWords = () => STEPS.map((s) => Object.assign({ key: s.key }, stepWords(s))); } catch (_e) { /* no window */ }
}

/* v2.3.1235: Lantern Slate tokens (docs/LANTERN-SLATE-SPEC.md) — sheet
   surface, hairline border, brass accent, warm-white text ladder. */
const COL = {
  dim:      'rgba(4,9,12,0.52)',
  ring:     '#D8AA58',
  card:     '#1E2E34',
  border:   'rgba(229,237,233,0.20)',
  accent:   '#D8AA58',
  text:     '#F4F0E7',
  muted:    '#8D9B98',
  btnSurf:  '#293B41',
  goldText: '#172126',
  goldBg:   'linear-gradient(180deg,#E2B765,#D2A14D)',
  goldEdge: '#EAC675',
};

/* Measure one element; null for missing / zero-size (e.g. joysticks on
   desktop, or a mid-transition dashboard) — never guessed at. */
function measureEl(sel) {
  let el = null;
  try { el = document.querySelector(sel); } catch (_e) {}
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r || r.width < 2 || r.height < 2) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/* v2.3.1235: Measure every step.  Multi-sel steps get the union of
   whichever anchors are present; a step with no live anchor at all is
   dropped (target-less steps always survive with rect: null). */
/* v2.3.6791 (card UI3 PR 11): the controller's shell, measured with the
   steps (at open, the same reads): its foot is the band's top, which the card
   keeps its words clear of the housings from (tutorSpot.js ctlCardClear) */
let _shellAt = null;
function measureSteps() {
  _shellAt = measureEl('[data-padhousing="shell"]');
  const out = [];
  for (const s of STEPS) {
    if (!s.sels) { out.push({ ...s, rect: null }); continue; }
    let u = null;
    for (const sel of s.sels) {
      const r = measureEl(sel);
      if (!r) continue;
      if (!u) { u = { ...r }; continue; }
      const right = Math.max(u.left + u.width, r.left + r.width);
      const bottom = Math.max(u.top + u.height, r.top + r.height);
      u.left = Math.min(u.left, r.left);
      u.top = Math.min(u.top, r.top);
      u.width = right - u.left;
      u.height = bottom - u.top;
    }
    if (!u) {
      /* v2.3.2242: an anchor-optional step degrades to a card, not to nothing. */
      if (s.anchorOptional) out.push({ ...s, rect: null, shape: null });
      continue;
    }
    out.push({ ...s, rect: u });
  }
  /* v2.3.1803: publish what survived.  A dropped step is invisible by
     construction — that is the whole point of the degrade — so without this
     there is no way for a test to tell a four-step tour from a five-step one,
     and two steps went missing for long enough to prove it. */
  try {
    const live = out.map((o) => o.key);
    const rects = Object.create(null);
    for (const o of out) if (o.rect) rects[o.key] = o.rect;
    window.__btCtlTutSteps = () => ({
      all: STEPS.map((x) => x.key),
      live,
      dropped: STEPS.map((x) => x.key).filter((k) => !live.includes(k)),
      rects,
    });
  } catch (_e) {}
  return out;
}

export const ControlsTutorial = () => {
  const [, setV] = useState(0);
  const [steps, setSteps] = useState([]);
  const [step, setStep] = useState(0); /* v2.3.1235: current step index */
  useEffect(() => controlsTutorialBus.subscribe(() => setV(v => v + 1)), []);
  const open = controlsTutorialBus.isOpen();

  /* On open: reset to step 1, pop the dashboard back to its idle
     3-column view (the tutorial is launched from the More panel, which
     unmounts the columns it needs to highlight), then measure on the
     next frame + two settle retries.  Re-measure on resize /
     orientationchange; all listeners cleaned up on close/unmount. */
  useEffect(() => {
    if (!open) return undefined;
    setStep(0); /* v2.3.1235: every (re)open starts the tour over */
    try { dashboardPanelBus.clear(); } catch (_e) {}
    const measure = () => setSteps(measureSteps());
    const raf = requestAnimationFrame(measure);
    const t1 = setTimeout(measure, 120);
    const t2 = setTimeout(measure, 400);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [open]);

  /* ═══ v2.3.2246: THE TOUR HOLDS BOTH DISCS ON SCREEN ═══
     v2.3.2246 hides the joystick overlays unless they have something to do
     (owner: "Hide the joystick overlays"), and this tour is launched from
     the More panel -- in town, with no monster in the perimeter and no
     resource in reach, so by that rule NEITHER disc would be painted.  The
     `move` and `attack` steps measure them with getBoundingClientRect, which
     a hidden box still answers in full, so the spotlight would have rung two
     invisible controls and mp-ctltut's "no declared step silently vanishes"
     rule would have passed while the tour taught nothing.

     Both sides for the whole open, rather than the side the current step
     names: the tour is a short modal that exists to walk these two
     controls, the step index and the measured-step array can disagree while
     a re-measure is in flight, and a hold that cannot desync is worth more
     here than one that is precise.  QuestCoach, which lives for as long as
     onboarding does, takes the per-mark version instead. */
  useEffect(() => {
    if (!open) return undefined;
    holdDisc('L', 'ctltut');
    holdDisc('R', 'ctltut');
    return () => { releaseDisc('L', 'ctltut'); releaseDisc('R', 'ctltut'); };
  }, [open]);

  if (!open || steps.length === 0) return null;

  /* ═══ v2.3.2658: THE TUTORIAL POP-UP IS THE OWNER'S OTHER EXAMPLE ═══
     Owner: "Use the close sound for closing the dialog window that appear in
     game (like for quests and tutorials pop ups and stuff like that)."
     ONE helper, the QuestPanel shape, because this tour has THREE exits --
     the ✕, the card tap on the last step, and Done -- and three copies is
     three chances for the next exit added to be the silent one.
     The ✕ and Done are also seen by the menu-click delegate; ticking the
     named sound here cancels its deferred click (see BT_AUDIO.uiClick), so
     an exit makes one sound, and it is the close. */
  const onClose = () => {
    BT_AUDIO.uiTick('ui-close', 0.5);
    controlsTutorialBus.close();
  };
  const total = steps.length;
  const idx = Math.max(0, Math.min(step, total - 1));
  const cur = steps[idx];
  const isFirst = idx === 0;
  const isLast = idx === total - 1;
  /* v2.3.3470: the steps are measured in the WINDOW's numbers and the
     spotlight is drawn in this fixed layer, which on a computer is the game's
     column (#root's contain:paint): the gear tile's and the More button's
     cutouts were drawn the column's left edge too far right.  So the rect is
     taken into the layer's box first; a phone's is the window's.  TRAPS §232. */
  const box = fixedBox(document.querySelector('[data-ctltut]'));
  const spot = cur.rect && { left: cur.rect.left - box.x, top: cur.rect.top - box.y,
                             width: cur.rect.width, height: cur.rect.height };
  const vh = box.h || 1;
  const PAD = 6; // breathing room between element edge and cutout

  /* v2.3.1235: coach card sits opposite the spotlight — target in the
     bottom half → card at ~20% height; top half → ~60%; target-less
     step → dead center. */
  let cardTop, cardTransform;
  if (!spot) {
    cardTop = '50%';
    cardTransform = 'translate(-50%, -50%)';
  } else if (spot.top + spot.height / 2 > vh / 2) {
    cardTop = '20%';
    cardTransform = 'translateX(-50%)';
  } else {
    cardTop = '60%';
    cardTransform = 'translateX(-50%)';
  }
  /* ═══ v2.3.6791: ITS WORDS NEVER ON THE CONTROLLER (card UI3 PR 11) ═══
     The owner, 2026-11-27: "Needs to fix tutorial messages over new
     controller area."  The card points at a control by its spotlight; its
     words go where the rule (game/tutorClear.js) says, clear of every
     housing: sideways a card at 20% of a 375 px screen reached the right
     lobe.  Kept as it was where it covers none (and with no controller). */
  const cardAt = ctlCardClear(box, cardTop, _shellAt);
  if (cardAt) { cardTop = cardAt.top; cardTransform = cardAt.transform; }

  const btnBase = {
    minHeight: 44,
    padding: '0 18px',
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 700,
    fontFamily: 'Source Sans 3, system-ui, sans-serif',
    cursor: 'pointer',
    touchAction: 'manipulation',
  };

  return (
    <div
      /* v2.3.1235: backdrop tap no longer closes — buttons drive the
         tour.  The overlay still swallows all pointer input.
         v2.3.1235: Checkpoint B — pointerEvents 'auto' made EXPLICIT:
         this root is the shield that blocks taps from reaching the game
         beneath; the SVG dim stays pointerEvents 'none' so only the
         card's buttons are interactive. */
      data-ctltut=""
      style={{
        position: 'fixed', inset: 0, zIndex: 9300,
        fontFamily: 'Source Sans 3, system-ui, sans-serif',
        touchAction: 'none',
        pointerEvents: 'auto',
      }}
    >
      {/* Dim backdrop with ONE spotlight cutout (SVG mask) + a single
          brass ring so the current control pops. */}
      <svg
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      >
        <defs>
          <mask id="bt-tut-cutouts">
            <rect x="0" y="0" width="100%" height="100%" fill="#fff" />
            {spot && (cur.shape === 'circle' ? (
              <circle
                cx={spot.left + spot.width / 2}
                cy={spot.top + spot.height / 2}
                r={Math.max(spot.width, spot.height) / 2 + PAD}
                fill="#000" />
            ) : (
              <rect
                x={spot.left - PAD} y={spot.top - PAD}
                width={spot.width + PAD * 2} height={spot.height + PAD * 2}
                rx={10} fill="#000" />
            ))}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%"
          fill={COL.dim} mask="url(#bt-tut-cutouts)" />
        {spot && (cur.shape === 'circle' ? (
          <circle
            cx={spot.left + spot.width / 2}
            cy={spot.top + spot.height / 2}
            r={Math.max(spot.width, spot.height) / 2 + PAD}
            fill="none" stroke={COL.ring} strokeWidth="2" />
        ) : (
          <rect
            x={spot.left - PAD} y={spot.top - PAD}
            width={spot.width + PAD * 2} height={spot.height + PAD * 2}
            rx={10} fill="none" stroke={COL.ring} strokeWidth="2" />
        ))}
      </svg>

      {/* Coach card — one per step, positioned opposite the spotlight. */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        /* ═══ v2.3.2284: TAP THE CARD TO GO ON ═══
           Owner: "allow that tap to proceed (or close) for dialogue window
           behavior too". ADVANCE, never close: a tap that ended the tour on
           step 2 of 7 would throw away the thing the player just opted into,
           and "proceed" is the owner's own first word. Same shape NpcDialogue
           has had since v2.3.1820.
           THE BACKDROP DELIBERATELY GETS NOTHING. It is everything except this
           card -- including the ring around the spotlit control -- so a player
           who does the literal thing step 1 asks ("Drag the left joystick")
           taps exactly there, and a backdrop handler would silently skip the
           step they were obeying. v2.3.1235 also removed backdrop-tap-to-close
           once already as an owner correction; this does not re-litigate it. */
        /* v2.3.2658: the card is a div, so the menu-click delegate would not
           see it -- but tapping it to move on IS navigating the tutorial, and
           the owner asked for the click there.  On the LAST step it closes
           instead, and onClose's ui-close cancels this click before it plays. */
        data-uisfx="click"
        data-ctltut-card=""
        data-tutor="controls"
        onClick={(e) => {
          e.stopPropagation();
          if (isLast) onClose(); else setStep((n) => Math.min(total - 1, n + 1));
        }}
        style={{
          cursor: 'pointer',
          touchAction: 'manipulation',
          position: 'absolute',
          top: cardTop,
          left: '50%',
          transform: cardTransform,
          maxHeight: cardAt ? cardAt.maxHeight : undefined,   /* v2.3.6791: a card cut to the room over the controller scrolls */
          overflowY: cardAt && cardAt.maxHeight ? 'auto' : undefined,
          /* v2.3.1235: Checkpoint B — content-driven height, exactly
             16px padding all around, maxWidth 336 (was 300). */
          width: 'min(88vw, 336px)',
          maxWidth: 336,
          background: COL.card,
          border: `1px solid ${COL.border}`,
          borderRadius: 14,
          padding: 16,
          color: COL.text,
          boxShadow: '0 14px 36px rgba(3,8,10,0.30)',
        }}
      >
        {/* ✕ close — 44px touch target, top-right of the card. */}
        <button
          /* v2.3.2284: stopPropagation, or this closes AND then the card
             handler advances a closed tour. Same reason NpcDialogue guards its
             own Next even though the window does the same thing. */
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          aria-label={say(SAY, 'controlsTutorial.close')}
          data-esc="" data-key="Esc" data-key-at="hang"   /* v2.3.3407: Esc presses it (game/deskKeys.js) */
          style={{
            position: 'absolute',
            top: 0, right: 0,
            width: 44, height: 44,
            background: 'transparent',
            border: 'none',
            color: COL.muted,
            fontSize: 15,
            fontFamily: 'Source Sans 3, system-ui, sans-serif',
            cursor: 'pointer',
            touchAction: 'manipulation',
          }}
        >✕</button>

        <div style={{
          fontSize: 11, fontWeight: 700,
          color: COL.accent, letterSpacing: '0.14em',
          textTransform: 'uppercase', lineHeight: 1.2,
          paddingRight: 32,
        }}>{stepWords(cur).label}</div>
        <div style={{
          fontSize: 13, color: COL.text,
          marginTop: 6, lineHeight: 1.4,
        }}>{stepWords(cur).body}</div>

        {/* v2.3.1235: Checkpoint B — ONE footer flex row:
            [Step text] [spacer] [Back?] [Next].  Progress text sits
            bottom-left; the gold Next/Done is bottom-right at exactly
            88×44; Back (secondary) appears left of Next. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <div style={{
            fontSize: 11, color: COL.muted, whiteSpace: 'nowrap',
          }}>{say(SAY, 'controlsTutorial.stepOf', { step: idx + 1, total })}</div>
          <div style={{ flex: 1 }} />
          {!isFirst && (
            <button
              /* v2.3.2284: without this, Back steps back and the card handler
                 immediately steps forward -- a visible no-op that reads as a
                 broken button. */
              onClick={(e) => { e.stopPropagation(); setStep(s => Math.max(0, s - 1)); }}
              style={{
                ...btnBase,
                background: COL.btnSurf,
                border: `1px solid ${COL.border}`,
                color: COL.text,
              }}
            >{say(SAY, 'controlsTutorial.back')}</button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); if (isLast) onClose(); else setStep(s => Math.min(total - 1, s + 1)); }}   /* v2.3.2284: else it double-steps */
            style={{
              ...btnBase,
              width: 88,
              height: 44,
              padding: 0,
              flexShrink: 0,
              background: COL.goldBg,
              border: `1px solid ${COL.goldEdge}`,
              color: COL.goldText,
            }}
          >{say(SAY, isLast ? 'controlsTutorial.done' : 'controlsTutorial.next')}</button>
        </div>
      </div>
    </div>
  );
};
