/* v2.3.7500: one visible 2D surface. World loading shares the paintings
   while Pixi starts, without competing for another WebGL context. */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { SPLASH_LAYERS, PUSH_MS, TOUCHDOWN_MS, computePanVector, hudRevealProgress, logoTransform, nextSplashPhase } from '@/game/splashScene.js';
import { SAY } from '@/data/say/loginScreen.js';
import { say } from '@/game/say.js';
import { useBroStyle } from '../useBroStyle.js';
import { warmHero } from './HeroStageSlot.js';
import { createPainter } from './splashPaint.js';

const plates = ['sky', 'castles', 'valley', 'stage'];
const motionQuery = '(prefers-reduced-motion: reduce)';
let granted = false;
export function requestSplashTilt() {
  if (granted || !window.DeviceOrientationEvent?.requestPermission || window.matchMedia(motionQuery).matches) return;
  try {
    return window.DeviceOrientationEvent.requestPermission().then(answer => {
      granted = answer === 'granted';
      if (granted) window.dispatchEvent(new Event('bt-splash-tilt'));
      return granted;
    }).catch(() => false);
  } catch { return false; }
}

function runScene(root, artwork, live, world, onProgress, dispatch) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const logo = root.querySelector('.bt-splash-logo');
  const motion = window.matchMedia(motionQuery);
  const images = {};
  const pan = {}, mark = {};
  const s = live.current;
  let raf = 0, stopped = false, settled = 0, decoded = 0, last = 0, start = 0;
  let gx = 0, gy = 0, px = 0, py = 0, neutral = null, tiltX = 0, tiltY = 0;
  let paint = ctx ? createPainter(ctx, images, world) : null;
  const pointer = e => {
    if (e.pointerType === 'touch' || !s.w || !s.h) return;
    px = 2 * e.clientX / s.w - 1;
    py = 2 * e.clientY / s.h - 1;
  };
  const tilt = e => {
    if (e.beta == null || e.gamma == null) return;
    if (neutral == null) neutral = e.beta;
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    const a = angle * Math.PI / 180;
    const x = e.gamma, y = e.beta - neutral;
    tiltX = Math.max(-18, Math.min(18, x * Math.cos(a) + y * Math.sin(a)));
    tiltY = Math.max(-18, Math.min(18, y * Math.cos(a) - x * Math.sin(a)));
  };
  function listen() {
    window.removeEventListener('pointermove', pointer);
    window.removeEventListener('deviceorientation', tilt);
    if (stopped || s.reduced) return;
    window.addEventListener('pointermove', pointer, { passive: true });
    if (granted || !window.DeviceOrientationEvent?.requestPermission) {
      window.addEventListener('deviceorientation', tilt, { passive: true });
    }
  }
  function queue() {
    if (!stopped && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (stopped || !s.w || !s.h) return;
    const transitioning = s.phase === 'Transitioning';
    const menu = s.phase === 'MainMenu';
    const ms = menu ? PUSH_MS : transitioning ? Math.max(0, now - s.entered) : 0;
    const progress = s.reduced && transitioning ? 1 : Math.min(1, ms / PUSH_MS);
    if (!s.reduced) queue();
    if (!transitioning && !s.dirty && now - last < (world ? 1000 / 18 : 1000 / 32)) return;
    const dt = Math.min(.09, (now - last) / 1000);
    last = now;
    s.dirty = false;
    if (!start) start = now;
    const sec = (now - start) / 1000;
    const smooth = 1 - Math.exp(-dt * 5);
    gx += (tiltX - gx) * smooth;
    gy += (tiltY - gy) * smooth;
    computePanVector(sec, gx, gy, px, py, s.reduced, pan);
    const vfx = s.reduced || s.phase === 'SplashLoading' || settled < 5 ? 0 :
      Math.min(1, Math.max(0, (now - s.lit) / 500));
    const heroMs = !menu && !transitioning ? 0 : s.reduced || !s.entered ? PUSH_MS :
      now - Math.max(s.entered, s.heroAt - 250);
    if (paint && settled === 5) {
      const feet = paint(s, dt, sec, progress, pan, vfx, heroMs);
      if (!s.painted) { root.dataset.painted = 'true'; s.painted = true; }
      if (s.hero && heroMs >= 250 && !canvas.dataset.hero) canvas.dataset.hero = s.saved ? 'saved' : 'default';
      if (s.hero && heroMs >= TOUCHDOWN_MS && (!canvas.dataset.feet || s.measured || transitioning)) {
        canvas.dataset.feet = String(Math.round(feet));
        s.measured = false;
      }
    }
    logoTransform(progress, mark);
    if (s.header !== mark.header) {
      logo.style.setProperty('--home', String(1 - mark.header));
      logo.style.setProperty('--scale', String(mark.scale));
      s.header = mark.header;
    }
    if (!menu || s.drifting) {
      s.drifting = !menu;
      logo.style.setProperty('--drift', pan.panX * 22 * SPLASH_LAYERS.logo.parallax * (1 - mark.header) + 'px');
    }
    if (s.hudNode && s.reveal !== ms) {
      s.hudNode.style.setProperty('--reveal', String(s.reduced ? 1 : hudRevealProgress(ms)));
      s.reveal = ms;
    }
    if (transitioning && progress === 1) dispatch('finish');
  }
  function visibility() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else queue();
  }
  function motionChanged() {
    s.reduced = motion.matches;
    s.dirty = true;
    listen();
    queue();
  }
  s.queue = queue;
  s.listen = listen;
  motionChanged();
  motion.addEventListener('change', motionChanged);
  document.addEventListener('visibilitychange', visibility);
  const observer = new ResizeObserver(entries => {
    const { width: w, height: h } = entries[0].contentRect;
    if (!w || !h) return;
    s.w = w; s.h = h;
    neutral = null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    s.measured = s.dirty = true;
    queue();
  });
  observer.observe(root);

  /* v2.3.7500: the static HTML and React use the same resources. A failed
     decorative layer settles without claiming any progress or blocking play. */
  for (const img of Object.values(artwork)) {
    const done = () => {
      if (stopped) return;
      if (img.naturalWidth) {
        images[img.dataset.layer] = img;
        decoded++;
      } else img.hidden = true;
      settled++;
      if (settled === 5) {
        s.lit = performance.now();
        root.dataset.layers = String(decoded);
        s.dirty = true;
        queue();
      }
      onProgress?.({ decoded, settled });
    };
    img.decode().then(done, done);
  }
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    listen();
    motion.removeEventListener('change', motionChanged);
    document.removeEventListener('visibilitychange', visibility);
    canvas.width = canvas.height = 0;
    for (const name of Object.keys(images)) delete images[name];
    paint = null;
    s.hero = s.queue = s.listen = s.hudNode = null;
  };
}

export function MainBackgroundScene({ mode, phase, dispatch, onProgress, hudRef, picker, checking }) {
  const world = mode === 'worldLoading';
  const current = world ? nextSplashPhase('SplashLoading', 'world') : phase;
  const broStyle = useBroStyle();
  const host = useRef(null);
  const artwork = useRef({});
  const live = useRef({ w: 0, h: 0, hud: 0, entered: 0, heroAt: 0, phase: current });
  const menu = current === 'Transitioning' || current === 'MainMenu';
  useLayoutEffect(() => runScene(host.current, artwork.current, live, world, onProgress, dispatch), [world, onProgress, dispatch]);
  useLayoutEffect(() => {
    const s = live.current;
    s.phase = current;
    if (current === 'Transitioning') s.entered = performance.now();
    if (current === 'TapToStart') s.lit = performance.now();
    s.dirty = true;
    s.queue();
  }, [current]);
  /* v2.3.7500: the HUD is a later sibling. Its ref is attached only after
     this component's layout effects have run. Observe the committed box. */
  useEffect(() => {
    const s = live.current;
    const node = hudRef?.current;
    if (!menu || !node) return;
    s.hudNode = node;
    s.reveal = -1;
    s.dirty = true;
    s.queue();
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      s.hud = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      s.measured = s.dirty = true;
      s.queue?.();
    });
    observer.observe(node);
    return () => { observer.disconnect(); s.hudNode = null; };
  }, [menu, hudRef]);
  useEffect(() => {
    if (world || picker) return;
    const s = live.current;
    const el = host.current.querySelector('canvas');
    const release = warmHero(broStyle, (portrait, saved) => {
      s.hero = portrait;
      s.saved = saved;
      s.heroAt = performance.now();
      s.dirty = true;
      s.queue?.();
    });
    return () => { release(); s.hero = null; delete el.dataset.hero; delete el.dataset.feet; };
  }, [world, broStyle, checking, picker]);
  useEffect(() => {
    if (!menu || world) return;
    const s = live.current;
    const allowed = () => s.listen?.();
    window.addEventListener('bt-splash-tilt', allowed);
    s.listen();
    return () => window.removeEventListener('bt-splash-tilt', allowed);
  }, [menu, world]);
  return (
    <div ref={host} className="bt-splash" data-phase={current}>
      <div className="bt-splash-plates" aria-hidden="true">
        {plates.map(name => <img key={name} ref={node => { artwork.current[name] = node; }}
            data-layer={name} src={SPLASH_LAYERS[name].src} alt="" />)}
      </div>
      <canvas aria-hidden="true" />
      <div className="bt-splash-logo">
        <div className="bt-splash-mark">
          <img ref={node => { artwork.current.logo = node; }} className="bt-login-logo" data-layer="logo" src={SPLASH_LAYERS.logo.src}
            width="1200" height="400" alt={say(SAY, 'loginScreen.logoAlt')} draggable={false} />
        </div>
      </div>
    </div>
  );
}
