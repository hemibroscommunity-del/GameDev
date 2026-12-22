import React from 'react';
import { padArtUrl, padArtOn } from './controlSkin.jsx';
import { specialLayout } from '@/game/padSkin.js';
import { PAD_ART2 } from '@/data/padArt2.js';
import { padTierBus } from './padTier.js';

/* v2.3.7467. One closed strip at the dashboard edge. The owner's plate
   supplies its leather and bevel, without the old painted sockets. Only
   the section behind the extra actions grows. */
export function PadHousings(props) {
  const L = props.layout;
  React.useLayoutEffect(function () {
    const el = typeof document !== 'undefined' ? document.documentElement : null;
    if (!el || !L) return;
    el.classList.add('bt-padskin');
    el.style.setProperty('--bt-pad-height', L.shell.h + 'px');
    return function () {
      el.classList.remove('bt-padskin');
      el.style.removeProperty('--bt-pad-height');
    };
  }, [L?.shell.h]);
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
    },
  }, React.createElement(Plate, { w: sh.w, h: sh.h, lip, art2, clearance: L.tray.clearance }),
  <WeaponTray wells={W} height={sh.h} />,
  // An unavailable shield keeps its own position and consumes stray taps.
  L.tray.inactive.block && <EmptyShield w={L.tray.inactive.block} />,
  wells(pic, W, art2 ? WELL : null),
  pic('stick-base', W.stick, 'stick'), pic('stick-thumb', thumb, 'thumb'));
}

function EmptyShield({ w }) {
  const height = w.box.height || w.box.size;
  return (
    <div data-pad-inactive="block" data-column="block" style={{ position: 'absolute', width: w.box.size, height,
      left: w.x - w.box.size / 2, bottom: w.y - height / 2 }}>
      <div className="bt-pad"><img src={padArtUrl('shield')} alt="" draggable={false} width={w.d} height={w.d} /></div>
    </div>
  );
}

/* v2.3.6654. The blue inset owns the full height between the two
   bevels. Its centre never depends on a combat skill or on Skate. */
function WeaponTray({ wells, height }) {
  const { w1, w2, w3 } = wells;
  if (!w1 || !w2 || !w3) return null;
  const compact = w3.y > w1.y;
  const left = w1.x - w1.box.size / 2 - 1;
  const right = (compact ? w2 : w3).x + w1.box.size / 2 + 1;
  const title = compact ? { left: w2.x - left, top: height - 7 - w3.y } : undefined;
  return (
    <div data-weapon-tray="" className={compact ? 'bt-equip-compact' : height === 96 ? 'bt-equip-wide' : ''} style={{ left, width: right - left }}>
      <span style={title} hidden={compact && !!wells.charge}>Equip</span>
    </div>
  );
}

/* The right disc can disappear without unmounting, so its ring belongs to
   its own face. The other wells are cut only for live controls. */
const WELL = PAD_ART2.well;
function wells(pic, W, well) {
  const RIGHT_WELLS = ['skate', 'charge', 'special', 'block', 'big', 'whirl', 'bash', 'sprint'].filter(n => W[n]);
  const RAIL_WELLS = ['w1', 'w2', 'w3'].filter(n => W[n]);
  if (!well) return RIGHT_WELLS.map(function (n) { return pic('socket', W[n], n); });
  return RAIL_WELLS.concat(RIGHT_WELLS).map(function (n) {
    const w = W[n];
    if (w.box.height) return null;
    return pic('well', { x: w.x, y: w.y, d: w.d * well.k }, n);
  });
}

/* A single closed outline follows the optional shoulder. Drawing the rim
   once avoids the seam and square join of two stacked, stretched plates.
   The texture tile is the empty leather inside the original painted tray. */
function Plate({ w, h, lip, art2, clearance }) {
  const rise = lip?.rise || 0;
  const height = h + rise;
  const x = lip?.left || 0;
  const end = lip?.right || w;
  const notch = lip && end < w - 34;
  const top = lip
    ? 'H' + (x - 10) + ' q10 0 12 -11 L' + (x + 6) + ' 16 Q' + (x + 8) + ' 5 ' + (x + 19) + ' 5'
      + (notch ? ' H' + (end - 19) + ' Q' + (end - 8) + ' 5 ' + (end - 6) + ' 16 L' + (end - 2) + ' ' + (rise - 6) + ' q2 11 12 11' : '')
    : '';
  const rim = 'M5 ' + (height - 5) + ' V' + (rise + 23) + ' q0 -18 18 -18 ' + top
    + ' H' + (w - 23) + ' q18 0 18 18 V' + (height - 5) + ' Z';
  return (
    <svg className="bt-pad-plate" width={w} height={height} style={{ top: -rise }}
      data-padhousing={lip ? 'tier' : undefined} data-rise={rise} data-clearance={clearance} aria-hidden="true">
      <defs>
        <pattern id="btPadGrain" width="100%" height="100%" preserveAspectRatio="none" patternUnits="userSpaceOnUse" viewBox="585 66 184 147">
          <image href={padArtUrl('housing')} width="860" height="262" preserveAspectRatio="none" />
        </pattern>
        <linearGradient id="btPadSteel" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#979da0" /><stop offset=".19" stopColor="#53595e" />
          <stop offset=".64" stopColor="#2a2d31" /><stop offset="1" stopColor="#686d72" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round">
        <path d={rim} stroke="#101216" strokeWidth="10" fill="#252629" />
        <path d={rim} stroke="url(#btPadSteel)" strokeWidth="7" fill={art2 ? 'url(#btPadGrain)' : '#242b34'} />
        <path d={rim} stroke="#14171b" strokeWidth="3" fill="none" />
        <path d={rim} transform="translate(0 -1)" stroke="#52565b" strokeWidth="2" fill="none" />
        <path d={rim} transform="translate(0 -2)" stroke="#e2e3dc" strokeOpacity=".54" strokeWidth="1" fill="none" />
      </g>
    </svg>
  );
}
