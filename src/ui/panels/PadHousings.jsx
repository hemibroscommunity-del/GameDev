import React from 'react';
import { padArtUrl, padArtOn } from './controlSkin.jsx';
import { specialLayout } from '@/game/padSkin.js';
import { PAD_ART2 } from '@/data/padArt2.js';
import { padTierBus } from './padTier.js';

/* v2.3.6657. Version 2 brushed-steel console plate (no Jump button).
   Three modular 3D joysticks (Move, Shield, Active Weapon) with generous
   spacing between Shield and Weapon, and the engraved EQUIP tray between
   Move and Shield. Only the optional ledge behind extra actions grows. */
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
  if (typeof window !== 'undefined') window.__btPad = { layout: L, tier: specialLayout(L, padTierBus.get()) };
  return React.createElement('div', {
    className: 'bt-desktop-hide bt-pad-shell', 'data-padhousing': 'shell', 'aria-hidden': 'true',
    style: {
      position: 'fixed', left: 0, bottom: 'var(--sheet-h, var(--dash-h))', width: sh.w, height: sh.h, zIndex: 7, pointerEvents: 'none',
    },
  }, React.createElement(Plate, { w: sh.w, h: sh.h, lip, art2, clearance: L.tray.clearance }),
  <WeaponTray wells={W} height={sh.h} />,
  // An unavailable shield keeps its own 3D blue-collar socket and consumes stray taps.
  L.tray.inactive.block && <EmptyShield w={L.tray.inactive.block} />,
  wells(pic, W, art2 ? WELL : null),
  <MoveStickRest w={W.stick} />);
}

/* v2.3.6657. Modular 4-layer 3D Movement Joystick at rest: dark gunmetal
   collar, recessed socket pit + spherical ball, brushed chrome stalk, and
   raised 3D silver cap with four golden-yellow directional arrows. */
export function MoveCapArrows({ size, gradId = 'btMoveArr' }) {
  const s = Math.round(size || 48);
  return (
    <svg className="bt-joy-arrows" viewBox="0 0 100 100" width={s} height={s} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe878" />
          <stop offset="0.55" stopColor="#f5be2c" />
          <stop offset="1" stopColor="#c98412" />
        </linearGradient>
      </defs>
      <path d="M50 11 L39 27 L61 27 Z M50 89 L39 73 L61 73 Z M11 50 L27 39 L27 61 Z M89 50 L73 39 L73 61 Z"
        fill={'url(#' + gradId + ')'} stroke="#2c2210" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

function MoveStickRest({ w }) {
  if (!w) return null;
  const d = Math.round(w.d);
  return (
    <div className="bt-joy-rest" data-well-pic="stick" data-joystick="move"
      style={{ position: 'absolute', zIndex: 2, width: d, height: d,
        left: Math.round(w.x - d / 2), bottom: Math.round(w.y - d / 2), pointerEvents: 'none' }}>
      <span className="bt-joy-pit"><span className="bt-joy-ball" /></span>
      <span className="bt-joy-stalk" />
      <span className="bt-joy-cap"><MoveCapArrows size={Math.round(d * 0.64)} /></span>
    </div>
  );
}

function EmptyShield({ w }) {
  const size = w.box.size;
  return (
    <div data-pad-inactive="block" data-column="block" data-joystick="shield"
      style={{ position: 'absolute', width: size, height: size,
        left: w.x - size / 2, bottom: w.y - size / 2 }}>
      <div className="bt-pad" style={{ '--pad-face': Math.round(w.d) + 'px' }}>
        <span className="bt-pad-face">
          <img src={padArtUrl('shield')} alt="" draggable={false} width={w.d} height={w.d} data-pic="on" />
        </span>
      </div>
    </div>
  );
}

/* v2.3.6657. Engraved — EQUIP — header centered directly above the three
   weapon sockets on the brushed-steel plate (and above Bow in compact 2-col). */
function WeaponTray({ wells, height }) {
  const { w1, w2, w3 } = wells;
  if (!w1 || !w2 || !w3) return null;
  const compact = w3.y > w1.y;
  const left = w1.x - w1.box.size / 2;
  const right = (compact ? w2 : w3).x + w1.box.size / 2;
  const labelTop = compact
    ? Math.max(8, height - w3.y)
    : Math.max(10, Math.round((height - (w1.y + w1.box.size / 2)) / 2) + 3);
  const title = compact
    ? { left: w2.x - left, top: labelTop }
    : { top: labelTop };
  return (
    <div data-weapon-tray="" className={compact ? 'bt-equip-compact' : height <= 88 ? 'bt-equip-wide' : ''}
      style={{ left, width: right - left }}>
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
    if (w.box.height || w.joystick) return null;
    return pic('well', { x: w.x, y: w.y, d: w.d * well.k }, n);
  });
}

/* v2.3.6657. One closed brushed-silver/steel console housing following the
   optional ledge when situational actions mount above the bar. */
function Plate({ w, h, lip, art2, clearance }) {
  const rise = lip?.rise || 0;
  const height = h + rise;
  const x = lip?.left || 0;
  const end = lip?.right || w;
  const leftFlush = lip && x <= 32;
  const rightNotch = lip && end < w - 34;
  const r = 10;
  let rim;
  if (leftFlush) {
    const rightDrop = rightNotch
      ? ['H' + (end - 16), 'Q' + (end - 6), 3, end - 4, 13, 'L' + (end - 1), rise - 4, 'q2', 9, 10, 9, 'H' + (w - r - 2), 'q' + r, 0, r, r].join(' ')
      : ['H' + (w - r - 2), 'q' + r, 0, r, r].join(' ');
    rim = ['M2', height - 2, 'V' + (2 + r), 'q0', -r, r, -r, rightDrop, 'V' + (height - 2), 'Z'].join(' ');
  } else {
    const top = lip
      ? ['H' + (x - 8), 'q8', 0, 10, -9, 'L' + (x + 5), 13, 'Q' + (x + 7), 3, x + 17, 3]
        .concat(rightNotch ? ['H' + (end - 16), 'Q' + (end - 6), 3, end - 4, 13, 'L' + (end - 1), rise - 4, 'q2', 9, 10, 9] : []).join(' ')
      : '';
    rim = ['M2', height - 2, 'V' + (rise + 2 + r), 'q0', -r, r, -r, top, 'H' + (w - r - 2), 'q' + r, 0, r, r, 'V' + (height - 2), 'Z'].filter((s) => s !== '').join(' ');
  }
  return (
    <svg className="bt-pad-plate" width={w} height={height} style={{ top: -rise }}
      data-padhousing={lip ? 'tier' : undefined} data-rise={rise} data-clearance={clearance} aria-hidden="true">
      <defs>
        <linearGradient id="btPadMetal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ced6df" />
          <stop offset=".16" stopColor="#b2bcc6" />
          <stop offset=".52" stopColor="#939ea9" />
          <stop offset=".86" stopColor="#77828d" />
          <stop offset="1" stopColor="#5e6873" />
        </linearGradient>
        <linearGradient id="btPadSheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#141c25" stopOpacity=".24" />
          <stop offset=".18" stopColor="#ffffff" stopOpacity=".22" />
          <stop offset=".48" stopColor="#ffffff" stopOpacity=".28" />
          <stop offset=".78" stopColor="#1c242e" stopOpacity=".10" />
          <stop offset="1" stopColor="#121922" stopOpacity=".24" />
        </linearGradient>
        <pattern id="btPadBrush" width="64" height="5" patternUnits="userSpaceOnUse">
          <line x1="0" y1="1" x2="64" y2="1" stroke="#ffffff" strokeOpacity=".16" strokeWidth="1" />
          <line x1="0" y1="2.5" x2="64" y2="2.5" stroke="#1b242e" strokeOpacity=".10" strokeWidth="1" />
          <line x1="0" y1="4" x2="64" y2="4" stroke="#ffffff" strokeOpacity=".08" strokeWidth="1" />
        </pattern>
        <linearGradient id="btPadSteel" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#f2f6fa" /><stop offset=".24" stopColor="#9aa4ae" />
          <stop offset=".72" stopColor="#454e58" /><stop offset="1" stopColor="#7b8590" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round">
        <path d={rim} stroke="#141920" strokeWidth="5" fill="#5e6873" />
        <path d={rim} stroke="url(#btPadSteel)" strokeWidth="3.2" fill={art2 ? 'url(#btPadMetal)' : '#242b34'} />
        {art2 && <path d={rim} fill="url(#btPadBrush)" stroke="none" />}
        {art2 && <path d={rim} fill="url(#btPadSheen)" stroke="none" />}
        <path d={rim} stroke="#1b222b" strokeWidth="1.4" fill="none" />
        <path d={rim} transform="translate(0 1)" stroke="#ffffff" strokeOpacity=".65" strokeWidth="1" fill="none" />
      </g>
    </svg>
  );
}

