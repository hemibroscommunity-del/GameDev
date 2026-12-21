import React from 'react';
import { padArtUrl, padArtOn } from './controlSkin.jsx';
import { specialLayout } from '@/game/padSkin.js';
import { PAD_ART2 } from '@/data/padArt2.js';
import { padTierBus } from './padTier.js';

/* v2.3.7467. One closed strip at the dashboard edge. The owner's plate
   supplies its leather and bevel, without the old painted sockets. Only
   the section behind the extra actions grows. No part takes a touch. */
export function PadHousings(props) {
  const L = props.layout;
  React.useEffect(function () {
    const el = typeof document !== 'undefined' ? document.documentElement : null;
    if (el) el.classList.add('bt-padskin');
    return function () { if (el) el.classList.remove('bt-padskin'); };
  }, []);
  if (!L) return null;
  const art2 = padArtOn();
  const sh = L.shell;
  const W = L.wells;
  const lip = L.tray.ledge;
  const pic = function (name, w, extra) {
    const d = Math.round(w.d);
    return React.createElement('img', {
      key: name + extra, src: padArtUrl(name), alt: '', draggable: false, width: d, height: d, 'data-pic': name,
      'data-well-pic': extra,
      style: { position: 'absolute', display: 'block', zIndex: 2, width: d, height: d, left: Math.round(w.x - d / 2), bottom: Math.round(w.y - d / 2), pointerEvents: 'none' },
    });
  };
  const thumb = { x: W.stick.x, y: W.stick.y, d: L.thumb };
  if (typeof window !== 'undefined') window.__btPad = { layout: L, tier: specialLayout(L, padTierBus.get()) };
  return React.createElement('div', {
    className: 'bt-desktop-hide bt-pad-shell', 'data-padhousing': 'shell', 'aria-hidden': 'true',
    style: {
      position: 'fixed', left: 0, bottom: 'var(--sheet-h, var(--dash-h))', width: sh.w, height: sh.h, zIndex: 7, pointerEvents: 'none',
      '--pad-leather': 'url(' + padArtUrl('housing') + ')',
      '--rim': Math.round(20 * L.s) + 'px',
    },
  },
  lip ? React.createElement('div', {
    className: 'bt-pad-ledge', 'data-padhousing': 'tier', 'data-rise': lip.rise,
    style: { left: lip.left, top: -lip.rise, height: lip.rise + 12 },
  }) : null,
  wells(pic, W, art2 ? WELL : null),
  pic('stick-base', W.stick, 'stick'), pic('stick-thumb', thumb, 'thumb'));
}

/* The right disc can disappear without unmounting, so its ring belongs to
   its own face. The other wells are cut only for live controls. */
const WELL = PAD_ART2.well;
function wells(pic, W, well) {
  const RIGHT_WELLS = ['mobility', 'special', 'block', 'big'].filter(n => W[n]);
  const RAIL_WELLS = ['w1', 'w2', 'w3'].filter(n => W[n]);
  if (!well) return RIGHT_WELLS.map(function (n) { return pic('socket', W[n], n); });
  return RAIL_WELLS.concat(RIGHT_WELLS).map(function (n) {
    const w = W[n];
    return pic('well', { x: w.x, y: w.y, d: w.d * well.k }, n);
  });
}
