import { identifyWords } from '../../data/identifyWords.js';
import React from 'react';
import { loadTraitImg } from '@/rendering/traits/traitImg.js';
import { revealBus } from './revealBus.js';
import { armorIconFor } from '@/rendering/gearVariants.js';
import { metalIconPath } from '@/rendering/traits/materialTints.js';
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: the reveal heard */
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

import { TURN, TICKS, landsAt, holdsFor, finishCue, itemKind, shadeIcon, paintReveal } from './identify.js';

function iconFor(r) {
  try {
    if (!r) return null;
    if (r.kind === 'armor') return armorIconFor('chest', r.mat);
    if (r.kind === 'legs') return armorIconFor('legs', r.mat);
    if (r.kind === 'weapon') {
      const base = r.itemType === 'greatsword' ? '/icons/items/great-sword.webp'
        : r.itemType === 'sword' ? '/icons/items/sword.webp'
          : r.itemType === 'bow' ? '/icons/items/bow.webp'
            : r.itemType === 'staff' ? '/icons/items/staff.webp' : null;
      return base ? assetUrl(metalIconPath(base, r.mat)) : null;   /* v2.3.6743: the metal's file's version */
    }
  } catch (e) { /* a missing picture is never worth breaking the ceremony */ }
  return null;
}

// The server already chose the grade. Play one presentation at a time.
// One timeout also releases an Equip if a hidden tab suspends animation.
export const RevealOverlay = () => {
  const canvas = React.useRef(null);
  const active = React.useRef(null);
  const [item, show] = React.useState(null);
  const [landed, land] = React.useState(false);
  React.useEffect(() => {
    const next = () => {
      if (!active.current) {
        active.current = revealBus.take();
        if (active.current) show(active.current);
      }
    };
    const off = revealBus.subscribe(next);
    next();
    return off;
  }, []);
  React.useEffect(() => {
    if (!item) return;
    const c = canvas.current?.getContext('2d');
    const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const end = landsAt(item.quality);
    const start = performance.now();
    let raf, picture, shade, stage = 0, ticks = 0, last = -1, shown = false;
    let disposed = false;
    const path = iconFor(item);
    if (path) {
      loadTraitImg(path).then(pic => {
        if (disposed) return;
        shade = document.createElement('canvas');
        shade.width = shade.height = 192;
        shadeIcon(shade.getContext('2d'), pic, 192);
        picture = pic;
      }).catch(() => {});
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const s = (now - start) / 1000;
      if (s - last < .032) return;
      last = s;
      if (s >= end) {
        if (!shown) { shown = true; land(true); cue(finishCue(item.quality)); }
      } else if (s >= TURN && !stage) {
        stage = 1;
        ticks = 0;
        cue('revealStage');
      } else if (!still && s >= TURN * stage + TICKS[ticks]) {
        // A slow frame skips missed clicks instead of playing them together.
        while (s >= TURN * stage + TICKS[ticks]) ticks++;
        cue('revealTick');
      }
      if (c) {
        c.setTransform(1.5, 0, 0, 1.5, 0, 0);
        c.clearRect(0, 0, 400, 424);
        paintReveal(c, s, item, picture, shade, still);
      }
    }
    frame(start);
    const timer = setTimeout(() => {
      cancelAnimationFrame(raf);
      revealBus.done(item);
      land(false);
      active.current = revealBus.take();
      show(active.current);
    }, 1000 * (end + holdsFor(item.quality)));
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); disposed = true; };
  }, [item]);
  if (!item) return null;
  const type = itemKind(item.itemType || item.kind);
  return (
    <div data-tut="reveal-overlay" data-reveal-grade={landed ? item.quality : ''}
      role="status" aria-live="polite" aria-atomic="true"
      style={{ position: 'fixed', inset: 0, zIndex: 9800, pointerEvents: 'none',
        display: 'grid', placeItems: 'center' }}>
      <canvas ref={canvas} width={600} height={636} aria-hidden="true"
        style={{ width: 'min(94vw, 82vh, 400px)', height: 'auto' }}/>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
        {landed ? item.quality + ' ' + item.name : identifyWords.action + ' ' + type}
      </span>
    </div>
  );
};
