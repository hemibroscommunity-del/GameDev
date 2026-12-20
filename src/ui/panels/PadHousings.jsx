import React from 'react';
import { padArtUrl, padArtOn } from './controlSkin.jsx';
import { PAD, REF, TIER_BAND, specialLayout, padArtSet } from '@/game/padSkin.js';
import { PAD_ART2 } from '@/data/padArt2.js';   /* v2.3.6948: the tray's well (card OG part 28) */
import { padTierBus } from './padTier.js';   /* v2.3.6642: the right lobe's tier while Whirlwind or Shield Bash shows (card PAD part 6) */

/* ═══ v2.3.6641: THE CONTROLLER'S ONE SHELL (card PAD part 3; `?padskin=0` none) ═══
 * The owner, 2026-11-25: "The controller is too large and doesn't connect in
 * a seamless way to the dashboard. The shape also doesn't make much sense."
 * Part 1's two grips are gone: ONE housing (public/ui/pad/housing.png) spans
 * the play column, its bottom edge ON the band's top edge (the controls'
 * own --sheet-h over --dash-h, so it rides the band open or folded), drawn
 * with CSS border-image. The low rail stretches across the remaining
 * space after fitting the stick and the three main action buttons.
 * Pictures only: the shell takes no touch (pointer-events none), so a tap on
 * its empty space reaches the world as before; every control is its own
 * element above it, in its well (game/padSkin.js padLayout).  Drawn here:
 *   the EMPTY WELL (action_socket) under each right-lobe well, seen when the
 *          game hides that control right now (a face covers it otherwise);
 *   the STICK's base, always, and its thumb at the middle at rest: while a
 *          thumb walks, the stick itself (TouchControls) draws over them in
 *          the same place and moves its thumb as today.
 * Hidden on a computer as every touch control is (bt-desktop-hide), and
 * stepped aside with the controls while the sideways band is open (game.css
 * html.bt-band-side-open, [data-padhousing]).  Drawn once a layout: nothing
 * here moves per frame.  html.bt-padskin while mounted: game.css undoes the
 * sideways band's nudges of the attack disc and the stick.
 */
export function PadHousings(props) {
  var L = props.layout;
  var tierShown = React.useSyncExternalStore(padTierBus.subscribe, padTierBus.get, padTierBus.get);   /* v2.3.6642 */
  React.useEffect(function () {
    var el = typeof document !== 'undefined' ? document.documentElement : null;
    if (el) el.classList.add('bt-padskin');
    return function () { if (el) el.classList.remove('bt-padskin'); };
  }, []);
  if (!L) return null;

  var art2 = padArtOn();
  var H = padArtSet(art2).housing;   /* v2.3.6941: the owner's leather plate (`?padart=0` the steel); the same 860 x 262; v2.3.6948 the owner's tray */
  var k = H.w / REF.W;   /* the picture's px a reference px */
  var cutL = Math.round(PAD.CUT_L * k), cutR = Math.round(PAD.CUT_R * k);
  var sh = L.shell;
  var pic = function (name, w, extra) {
    var d = Math.round(w.d);
    return React.createElement('img', {
      key: name + (extra || ''), src: padArtUrl(name), alt: '', draggable: false, width: d, height: d, 'data-pic': name,
      'data-well-pic': extra || undefined,
      style: { position: 'absolute', display: 'block', width: d, height: d, left: Math.round(w.x - d / 2), bottom: Math.round(w.y - d / 2), pointerEvents: 'none' },
    });
  };
  var W = L.wells;
  var thumb = { x: W.stick.x, y: W.stick.y, d: L.thumb };
  /* The tall end of the original plate is now wider. Keep the shoulder
     and rim at the same scale as the stick and stretch the flat between
     them. Clip off the part of the picture that belongs to the stick and
     rail. The same nine slices add a row when Bash or Whirlwind is up. */
  var T = specialLayout(L, tierShown);
  if (typeof window !== 'undefined') window.__btPad = { layout: L, tier: T };
  var rightH = sh.h + (T ? T.rise : 0);
  var right = React.createElement('div', {
    'data-padhousing': T ? 'tier' : undefined, 'data-rise': T ? T.rise : undefined,
    style: {
      position: 'absolute', right: -sh.cutR, bottom: 0, width: sh.cutR, height: rightH,
      overflow: 'hidden', pointerEvents: 'none',
    },
  }, React.createElement('div', {
    style: {
      position: 'absolute', left: -(REF.W - PAD.CUT_R) * L.s, right: 0, bottom: 0, height: rightH,
      borderImage: ['url(' + padArtUrl('housing') + ')',
        Math.round(TIER_BAND.top * k), Math.round((REF.W - PAD.FLAT_END) * k),
        Math.round((REF.H - TIER_BAND.bottom) * k), Math.round(PAD.FLAT_START * k), 'fill', '/',
        TIER_BAND.top * L.s + 'px', (REF.W - PAD.FLAT_END) * L.s + 'px',
        (REF.H - TIER_BAND.bottom) * L.s + 'px', PAD.FLAT_START * L.s + 'px', 'stretch'].join(' '),
    },
  }));
  return React.createElement('div', {
    className: 'bt-desktop-hide bt-pad-shell', 'data-padhousing': 'shell', 'aria-hidden': 'true',
    style: {
      position: 'fixed', left: 0, bottom: 'var(--sheet-h, var(--dash-h))', width: sh.w, height: sh.h, zIndex: 7, pointerEvents: 'none',
      '--pad-leather': art2 ? 'url(' + padArtUrl('housing') + ')' : undefined,
      boxSizing: 'border-box', borderStyle: 'solid', borderColor: 'transparent',
      borderWidth: '0 ' + sh.cutR + 'px 0 ' + sh.cutL + 'px',
      borderImage: 'url(' + padArtUrl('housing') + ') 0 ' + cutR + ' 0 ' + cutL + ' fill / 0 ' + sh.cutR + 'px 0 ' + sh.cutL + 'px stretch',
    },
  },
  right,
  /* Use the tray's flat top and bottom rails all the way to the right.
     Only the leather between them grows when the extra row is present. */
  art2 ? React.createElement('span', { className: 'bt-pad-grip-right', style: {
    right: -sh.cutR, width: 74 * sh.h / H.h, height: sh.h + (T ? T.rise : 0),
    '--rim': 21 * sh.h / H.h + 'px',
  } }) : null,
  /* the wells are placed from the column's left; the border box's content
     starts after the left cut, so they sit in a layer over the whole shell */
  React.createElement('div', { style: { position: 'absolute', left: -sh.cutL, bottom: 0, width: sh.w, height: sh.h, pointerEvents: 'none' } },
    /* v2.3.7244: the leather shell's straight left grip, under the round
       stick. Scale with the fixed end of the housing, never its centre. */
    art2 ? React.createElement('span', { className: 'bt-pad-grip', style: {
      width: 110 * sh.cutL / cutL, height: (H.h - 41) / H.h * sh.h,
    } }) : null,
    wells(pic, W, art2 ? WELL : null),
    pic('stick-base', W.stick, 'stick'), pic('stick-thumb', thumb, 'thumb')));
}

/* ═══ v2.3.6948: THE TRAY'S WELLS (card OG part 28; tools/art/padtray.mjs) ═══
 * The owner, 2026-12-02: "Use these two controller silhouettes for normal and
 * extended version."  The owner's tray paints its wells in, but not where the
 * game's buttons are (and the rail's move with the column's width), so the
 * plate is the tray with its wells lifted out and ONE well, the tray's own,
 * is drawn here under each button: `k` a face's size (PAD_ART2.well), its
 * hole under the face and its ring round it, at every width exactly under
 * the button.  The stick's well stays painted in the plate (the bend lays it
 * under the stick's base, which never moves).  With the tray the old EMPTY
 * well (`socket`, the blank slate sunk) is not drawn: the tray's well is the
 * empty well, no well drawn twice.  `?padart=0`: the steel's sockets in the
 * right lobe, as before. */
const WELL = PAD_ART2.well;
const RIGHT_WELLS = Object.freeze(['mobility', 'mid', 'special', 'block', 'big', 'attack']);
const RAIL_WELLS = Object.freeze(['w1', 'w2', 'w3']);
function wells(pic, W, well) {
  if (!well) return RIGHT_WELLS.map(function (n) { return pic('socket', W[n], n); });
  return RAIL_WELLS.concat(RIGHT_WELLS).map(function (n) {
    var w = W[n];
    return pic('well', { x: w.x, y: w.y, d: w.d * well.k }, n);
  });
}
