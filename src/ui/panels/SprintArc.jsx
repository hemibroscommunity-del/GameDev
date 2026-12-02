import React from 'react';
import { sprintArcView, sprintArcBox, SPRINT_ARC, ARC_COLOR, ARC_RESTART } from '@/game/sprintArc.js';
import { drawStore, drawNow } from '@/game/drawOnChange.js';
import { LBTN } from './ShieldButton.jsx';

/* ═══ v2.3.7022: THE SPRINT'S POOL, A THIN ARC ROUND THE LEFT STICK (card SPR, PR 3) ═══
 * The owner, 2026-12-02: "it shows as a thin arc around the left stick, no
 * fourth HUD bar" -- "Go on both".  The rules are game/sprintArc.js; this
 * only draws them.  It sits round the stick's well (the controller's
 * resting stick, drawn always), so it shows whether or not a thumb is on the
 * stick, and is gone while the pool is full and you are not sprinting.
 *
 * It LOOKS every POLL_MS and DRAWS only when what it shows has changed
 * (drawOnChange.js; TRAPS 343): a full, idle pool costs a look and no render;
 * the redraw is a transition (a redraw on a timer never holds a frame).
 * Drawn always and shown by its opacity (TRAPS 299: no `return null` with a
 * live poll beside it).  A computer has no stick (bt-desktop-hide): Shift
 * sprints there and the arc is not drawn. */
const POLL_MS = 100;

function fmt(n) { return (Math.round(n * 100) / 100).toFixed(2); }

export function SprintArc(props) {
  var stateRef = props.stateRef;
  var stick = props.stick;
  var isLandscape = props.isLandscape;
  var _v = React.useState(function () { return { shown: false, ph: 'ready', frac: 1, key: 'off' }; });
  var view = _v[0], setView = _v[1];
  React.useEffect(function () {
    var st = drawStore();
    var id = setInterval(function () {
      var v = sprintArcView(stateRef && stateRef.current, Date.now());
      if (!drawNow(st, v.key, false)) return;
      React.startTransition(function () { setView(v); });
    }, POLL_MS);
    return function () { clearInterval(id); };
  }, [stateRef]);

  /* the well it rings: the controller's stick, else the old corner disc */
  var d = stick ? stick.d : (isLandscape ? 90 : 75);
  var cx = stick ? stick.x : (isLandscape ? LBTN.leftLand + LBTN.wLand / 2 : LBTN.left + LBTN.w / 2);
  var cy = stick ? stick.y : LBTN.bottom + (isLandscape ? LBTN.wLand : LBTN.w) / 2;
  var g = sprintArcBox(d);
  var box = g.box, r = g.r, c = box / 2;
  var circ = 2 * Math.PI * r;
  var W = SPRINT_ARC.W;
  var spent = view.ph === 'spent';
  var lit = Math.max(0, Math.min(1, view.frac));
  var rot = 'rotate(-90 ' + fmt(c) + ' ' + fmt(c) + ')';
  /* the quarter's notch: where a spent pool lets you run again */
  var na = ARC_RESTART * 2 * Math.PI - Math.PI / 2;
  var n0 = r - W, n1 = r + W;
  return React.createElement('svg', {
    className: 'bt-desktop-hide',
    'aria-hidden': 'true',
    'data-sprint-pool': view.shown ? view.ph : 'off',
    'data-pool-frac': fmt(lit),
    width: fmt(box), height: fmt(box), viewBox: '0 0 ' + fmt(box) + ' ' + fmt(box),
    style: {
      position: 'fixed',
      left: fmt(cx - c) + 'px',
      bottom: 'calc(var(--sheet-h, var(--dash-h)) + ' + fmt(cy - c) + 'px)',
      zIndex: 29, pointerEvents: 'none', overflow: 'visible',
      opacity: view.shown ? 1 : 0,
      transition: 'opacity .2s ease',
    },
  },
  React.createElement('circle', {
    cx: c, cy: c, r: r, fill: 'none', strokeWidth: W,
    stroke: spent ? ARC_COLOR.spentTrack : ARC_COLOR.track,
  }),
  lit > 0.001 ? React.createElement('circle', {
    cx: c, cy: c, r: r, fill: 'none', strokeWidth: W, strokeLinecap: 'butt',
    stroke: ARC_COLOR[view.ph] || ARC_COLOR.draining,
    strokeDasharray: fmt(lit * circ) + ' ' + fmt(circ),
    transform: rot,
  }) : null,
  spent ? React.createElement('line', {
    x1: fmt(c + n0 * Math.cos(na)), y1: fmt(c + n0 * Math.sin(na)),
    x2: fmt(c + n1 * Math.cos(na)), y2: fmt(c + n1 * Math.sin(na)),
    stroke: ARC_COLOR.notch, strokeWidth: 1.5, strokeLinecap: 'round',
  }) : null);
}
