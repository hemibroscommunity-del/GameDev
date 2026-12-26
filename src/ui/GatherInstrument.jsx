import React from 'react';
import { GESTURE_CUE_SPRITES, GESTURE_STROKE, extractionMeter01 } from '@/game/gesturePose.js';
import { assetUrl } from '@/game/assetUrl.js';
import '@/styles/gatherInstrument.css';

/* One face for the world-space gesture. The 120-unit dial is also the touch
   square. The knob is 38 units out from its centre, at the recognizer's hub.
   Everything below is paint. The worker and ExtractionSwipeLayer still decide
   what counts as a strike, a turn and a completed harvest. */
const ORE = assetUrl('/icons/items/ore-copper.webp');
const LOG = assetUrl('/icons/items/wood-log.webp');
const FISH = assetUrl('/icons/items/fish-clownfish.webp');
const PAN = GESTURE_CUE_SPRITES.cooking;
const RIM = 2 * Math.PI * 53;

function Tile({ src, x, y, size }) {
  return <image href={src} xlinkHref={src} x={x} y={y} width={size} height={size} />;
}

/* Keep the direction legible at both ends of the gesture. The moving
   highlight teaches the path without animating a swing for the player. */
function Guide({ rotation = 0 }) {
  return <g transform={`rotate(${rotation} 60 60)`} className="bt-gi-guide">
    <path d="M92 41V79" stroke="#061021" strokeWidth="8" strokeLinecap="round" />
    <path d="M92 41V79" stroke="#8be4ea" strokeWidth="2.4" />
    <path fill="#eaffff" stroke="#0b3d4e" strokeWidth="1.2" strokeLinejoin="round"
      d="M92 32l8 11-8-3-8 3z M92 88l8-11-8 3-8-3z" />
    <circle className="bt-gi-runner" cx="92" cy="47" r="4" fill="#fff9c2" stroke="#cb7b2b" />
  </g>;
}

function Reel({ brass, steel, cap }) {
  return <g data-part="fishing">
    {/* Compact spool & crank scaled to match mining/woodcutting/cooking art. */}
    <circle cx="60" cy="60" r="32" stroke="#337584" strokeWidth="1.4" fill="none" strokeDasharray="3 3" />
    <circle cx="60" cy="60" r="23" stroke={brass} strokeWidth="2.6" fill="#092533" />
    {[19.5, 16.5, 13.5].map(r => <circle key={r} cx="60" cy="60" r={r} stroke="#30939a" strokeWidth="1.4" fill="none" />)}
    <g className="bt-gi-guide" fill="#affeef" stroke="#123c50" strokeWidth="1.3" strokeLinejoin="round">
      {[45, 135, 225, 315].map(a => <path key={a} transform={`rotate(${a} 60 60)`} d="M54 20l11 5.5-11 5.5 3-5.5z" />)}
      <circle className="bt-gi-orbit" cx="60" cy="28" r="3.2" stroke="#ce9733" fill="#fff9c2" />
    </g>
    <g data-part="crank">
      <circle cx="60" cy="60" r="14.5" fill={steel} stroke="#092031" strokeWidth="1.8" />
      {[30, 90, 150, 210, 270, 330].map(a =>
        <circle key={a} transform={`rotate(${a} 60 60)`} cx="60" cy="49.5" r="2.6" fill="#10273b" />)}
      <path d="M56 30h8l1.6 30-2.4 11h-6.4l-2.4-11z" fill={brass} stroke="#261b15" strokeWidth="1.8" />
      <path d="M59 38h2v14h-2z" fill="#754724" />
      <circle cx="60" cy="60" r="7.2" fill={brass} stroke="#42281a" strokeWidth="1.4" />
      <circle cx="60" cy="60" r="4.4" fill={cap} stroke="#0a3441" strokeWidth="1.3" />
      <circle cx="60" cy="30" r="8.8" fill={brass} stroke="#231811" strokeWidth="1.6" />
      <circle cx="60" cy="29.5" r="6.2" fill={cap} stroke="#322116" strokeWidth="1.2" />
      <path d="M56.5 28Q57.5 25 60 25" fill="none" stroke="#edfffe" strokeWidth="1.7" strokeLinecap="round" />
    </g>
  </g>;
}

function Cook() {
  return <g data-part="cooking">
    <ellipse cx="52" cy="86" rx="20" ry="5" fill="#10141c"/>
    <path d="M35 84q4-3 3.5-9 3.5 2 5 5 6-4 5-11 7 3 9.5 10 5-3 6-8 5 7 3.5 13-4.5 7-15.5 7t-17-7z" fill="#ff7629" />
    <path d="M41 86q4-2 5-6l4 4q5-4 6-9 4 5 2.5 11-8.5 6-17.5 0z" fill="#ffde64" />
    <path d="M38 87q14 5 28-1" fill="none" stroke="#5a301e" strokeWidth="2.6" strokeLinecap="round" />
    <g data-part="pan">
      {/* Cell two of the preloaded strip is empty so food can leave the pan. */}
      <svg x="23" y="52" width="68" height="33" viewBox="537 104 232 112" overflow="hidden">
        <image href={PAN.url} xlinkHref={PAN.url} width={PAN.w} height={PAN.h} />
      </svg>
      <path d="M32 74Q49 84 66 73" fill="none" stroke="#efac65" strokeWidth="1.4" />
    </g>
    <g data-part="fish"><Tile src={FISH} x="-17" y="-17" size="34" /></g>
    <Guide />
  </g>;
}

const Dial = React.memo(function Dial() {
  const id = React.useId().replace(/:/g, '');
  const brass = `url(#${id}-brass)`, steel = `url(#${id}-steel)`, cap = `url(#${id}-cap)`;
  return <svg className="bt-gather-instrument" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-brass`} x2="26%" y2="100%">
        <stop stopColor="#fff4c7" /><stop offset=".26" stopColor="#e7af57" />
        <stop offset=".52" stopColor="#945729" /><stop offset=".75" stopColor="#f0c771" /><stop offset="1" stopColor="#804622" />
      </linearGradient>
      <linearGradient id={`${id}-steel`} x2="18%" y2="100%">
        <stop stopColor="#ffeacd" /><stop offset=".36" stopColor="#9bacaf" />
        <stop offset=".64" stopColor="#486075" /><stop offset="1" stopColor="#d1d5c0" />
      </linearGradient>
      <radialGradient id={`${id}-cap`} cx=".34" cy=".24" r=".8">
        <stop stopColor="#c1ffff" /><stop offset=".52" stopColor="#26bcbc" /><stop offset="1" stopColor="#0a4764" />
      </radialGradient>
      <radialGradient id={`${id}-well`} cx=".42" cy=".36" r=".68">
        <stop stopColor="#284e5d" /><stop offset=".67" stopColor="#102736" /><stop offset="1" stopColor="#070e1d" />
      </radialGradient>
    </defs>
    <circle cx="60" cy="60" r="59.6" fill="#161217" />
    <circle cx="60" cy="60" r="58" fill={brass} />
    <circle cx="60" cy="60" r="55.7" fill="#050d16" />
    <circle cx="60" cy="60" r="53" fill="none" stroke="#394557" strokeWidth="3.4" strokeDasharray="1 3.1626" />
    <circle data-part="progress" cx="60" cy="60" r="53" fill="none" strokeWidth="4.2" transform="rotate(-90 60 60)" />
    <circle cx="60" cy="60" r="49.5" fill={`url(#${id}-well)`} stroke={brass} strokeWidth="1.5" />
    <Reel brass={brass} steel={steel} cap={cap} />
    <g data-part="mining">
      <Tile src={ORE} x="43" y="64" size="38" />
      <g data-part="pick"><Tile src={GESTURE_CUE_SPRITES.mining.url} x="-10" y="-42" size="46" /></g>
      <Guide />
    </g>
    <g data-part="woodcutting">
      <Tile src={LOG} x="62" y="36" size="38" />
      <g data-part="axe"><Tile src={GESTURE_CUE_SPRITES.woodcutting.url} x="-6" y="-40" size="44" /></g>
      <Guide rotation={90} />
    </g>
    <Cook />
    <g data-part="chips" opacity="0">
      <path fill="#ff9950" stroke="#6a371b" strokeWidth="1" d="M-15 -8l-6-5 7 1z M16 -15l6 -5 -3 8z M4 -14l-3 -11 6 4z" />
      <path fill="#fff1a4" d="M-2 -3l-8-16 11 13 9-7-6 12 12 6-15-2-9 8 5-10-14-4z" />
    </g>
  </svg>;
});

export function GatherInstrument() {
  return <Dial />;
}

function bindDial(parent) {
  const dial = parent.querySelector('.bt-gather-instrument');
  if (!dial) return null;
  const parts = Object.create(null);
  for (const part of ['progress', 'crank', 'pick', 'axe', 'pan', 'fish', 'chips']) {
    parts[part] = dial.querySelector('[data-part="' + part + '"]');
  }
  return { dial, parts };
}

function stamp(el, key, value) {
  if (el.getAttribute(key) !== value) el.setAttribute(key, value);
}

/* The renderer already advanced the pose. Reading it keeps pick impact in
   step with the Bro. Only the grip follows the finger angle directly so a
   player starting on the side can catch it there. No DOM measurements. */
export function paintGatherInstrument(parent, ex, now) {
  if (!parent || !ex) return;
  const d = parent._btDial || (parent._btDial = bindDial(parent));
  if (!d) return;
  const { dial, parts } = d;
  const { ready, idle, bar01 } = extractionMeter01(ex, now);
  const skill = ex.skill;
  if (d.attempt !== ex) {
    d.attempt = ex;
    d.hit = -Infinity;
    d.phase = 0;
    d.offset = 0;
    stamp(dial, 'data-tool', skill);
    stamp(parts.chips, 'opacity', '0');
  }
  stamp(dial, 'data-guide', idle ? '1' : '0');
  stamp(parts.progress, 'stroke', ready ? '#77ffe2' : '#ffce72');
  stamp(parts.progress, 'stroke-dasharray', (bar01 * RIM).toFixed(1) + ' 999');
  const phase = ready ? (ex._posF ?? ex.cueFrame01 ?? 0) : 0;
  if (skill === 'fishing') {
    const turn = phase * 360;
    if (ex._gesturePointer && Number.isFinite(ex._gesture?.lastAngle)) {
      d.offset = 90 + ex._gesture.lastAngle * 180 / Math.PI - turn;
    }
    stamp(parts.crank, 'transform', 'rotate(' + (turn + d.offset).toFixed(1) + ' 60 60)');
    return;
  }

  const stroke = GESTURE_STROKE[skill];
  if (!stroke) return;
  const split = stroke.split;
  const u = phase <= split ? phase / split : (1 - phase) / (1 - split);
  if (skill === 'cooking') {
    stamp(parts.pan, 'transform', 'rotate(' + (13 * u).toFixed(1) + ' 90 70)');
    stamp(parts.fish, 'transform', 'translate(49 ' + (63 - 34 * u).toFixed(1) + ') rotate(' + (-360 * phase).toFixed(1) + ')');
    return;
  }

  const mining = skill === 'mining';
  const x = mining ? 38 - 12 * u : 21 + 7 * u;
  const y = mining ? 65 - 3 * u : 71 - 2 * u;
  const angle = mining ? -8 + 44 * u : -5 + 35 * u;
  stamp(mining ? parts.pick : parts.axe, 'transform',
    'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')');

  /* One short burst per contact, even if a slow frame skipped the exact pose. */
  if (d.phase < split && phase >= split) d.hit = now;
  d.phase = phase;
  const age = (now - d.hit) / 185;
  if (age >= 0 && age < 1) {
    stamp(parts.chips, 'opacity', (1 - age).toFixed(2));
    stamp(parts.chips, 'transform', (mining ? 'translate(67 70)' : 'translate(69 56)') + ' scale(' + (.38 + age).toFixed(2) + ')');
  } else {
    stamp(parts.chips, 'opacity', '0');
  }
}
