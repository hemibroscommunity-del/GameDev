import { useEffect, useRef } from 'react';
import { dress, drawRunner, runnerFeet } from '@/rendering/titleRun.js';
import { loadTraitImg } from '@/rendering/traits/traitImg.js';

// The same decoded-image loader used by the picker caps each request
// and retries twice with cache-busting URLs. The poster stays underneath.
function part(key) {
  return loadTraitImg('/ui/welcome/run/' + key + '.webp');
}

function sheet(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// v2.3.7437. The runner and road share a camera. One texture represents
// 1200 units, the distance covered in one second, or three footfalls.
// For a row with projected scale s, the ground is 960/s units away.
function scenery(g, sky, floor, w, h, cx, size, y, t) {
  const phase = t * Math.PI / 8;
  const horizon = y + .66 * size;
  const sw = Math.max(w * 1.1, size * 1.69) * (1.06 - .06 * Math.cos(phase));
  const sh = sw * sky.height / sky.width;
  const centre = Math.min(sw/2, Math.max(w-sw/2, cx + sw*.04*Math.sin(phase)));
  g.fillStyle = '#080923';
  g.fillRect(0,0,w,h);
  g.drawImage(sky, centre-sw/2, horizon-sh*.73, sw, sh);
  const depth = (212/800) * size;
  const bottom = Math.min(h,horizon+depth*1.5);
  const half = floor.height / 2;
  const step = Math.max(1, Math.ceil((bottom-horizon)/100));
  const wrap = t % 1;
  for (let row = horizon; row < bottom; row += step) {
    const s = (row + .5*step - horizon)/depth;
    if (s < .075) continue;
    const sample = 1.8 - .8/s - wrap;
    const src = half*(sample-Math.floor(sample));
    const len = half*.8*(step/depth)/(s*s);
    const wide = Math.max(w*1.1, size*1.8*s);
    g.globalAlpha = Math.min(.9, (s-.075)*1.8);
    g.drawImage(floor,0,src,floor.width,Math.min(half,len), Math.min(0,Math.max(w-wide,cx-wide/2)),row,wide,step+1);
  }
  g.globalAlpha=1;
  const shade=g.createLinearGradient(0,horizon,0,bottom);
  shade.addColorStop(0,'#15093700'); shade.addColorStop(.75,'#06061b66'); shade.addColorStop(1,'#06061b');
  g.fillStyle=shade;g.fillRect(0,horizon,w,h);

  g.save();
  g.translate(cx-size/2,y);
  g.scale(size/800,size/800);
  const feet = runnerFeet(t);
  const opacity = 1-Math.min(.32,Math.min(feet[0].lift,feet[1].lift)/90);
  function shadow(x, ground, radius, alpha) {
    g.save();
    g.translate(x, ground);
    g.scale(radius,radius*.185);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'#06041b');
    grad.addColorStop(1,'#06041b00');
    g.globalAlpha=alpha;
    g.fillStyle=grad;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  shadow(400,740,213,.73*opacity);
  for (const foot of feet) {
    const { x, y:ground, lift, scale, phase:p, side } = foot;
    if (lift < 76) shadow(x,ground,91*scale, .95*(1-Math.max(0,lift)/76));
    // A short burst of grit from the planted toe. Each chip falls to the
    // same receding patch of road. No random draw or per-frame emitters.
    if (p > .42) continue;
    g.fillStyle='#e6bb8b';
    for (let i=0; i<6; i++) {
      const age = (p-.008*(i%3))/(.22+.035*i);
      if (age < 0 || age > 1) continue;
      const travel = (49 + age*(28+12*i))*side;
      const h = (14+9*(i%4))*4*age*(1-age);
      g.globalAlpha = .58*(1-age)*(1-age);
      g.beginPath();
      g.ellipse(x+travel*scale,ground+(6*(i%3)-h)*scale,(2+i%3)*scale,1.7*scale,side*.3,0,Math.PI*2);
      g.fill();
    }
  }
  g.restore();
}

export function RunningTitle({ loading = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    if (!g) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let dead = false, raf, observer;
    let refresh, metal, floor;
    Promise.all(['armor','cast','sky','road'].map(part)).then(([armor,cast,sky,road]) => {
      if (dead) return;
      metal = sheet(armor.width,armor.height);
      floor = sheet(road.width,road.height*2);
      for (const y of [0,road.height]) floor.getContext('2d').drawImage(road,0,y);
      const root = canvas.parentElement;
      const title = root.querySelector('.bt-login-title');
      const actions = root.querySelector('.bt-login-actions');
      let outfit = -1, last = -100, elapsed = 0, w,h,cx,size,y;
      function draw() {
        const next = Math.floor(elapsed/5)%12;
        if (next !== outfit) dress(armor,metal,outfit=next);
        scenery(g,sky,floor,w,h,cx,size,y,elapsed);
        g.save();
        g.translate(cx-size/2,y);
        g.scale(size/800,size/800);
        drawRunner(g,metal,cast,elapsed,outfit);
        g.restore();
        canvas.dataset.ready = '1';
      }
      function frame(now) {
        if (dead || document.hidden || motion.matches) return;
        if (now-last >= 15) {
          elapsed += Math.min(66, now-last) / 1000;
          last = now;
          draw();
        }
        raf = requestAnimationFrame(frame);
      }
      refresh = () => {
        cancelAnimationFrame(raf);
        if (dead || document.hidden || !w || !h) return;
        last = performance.now();
        draw();
        if (!motion.matches) raf = requestAnimationFrame(frame);
      };
      observer = new ResizeObserver(() => {
        if (dead) return;
        const rect = canvas.getBoundingClientRect();
        w = rect.width; h = rect.height;
        if (!w || !h) return;
        const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1250000/(w*h)));
        canvas.width = Math.round(w*scale); canvas.height = Math.round(h*scale);
        g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
        // v2.3.7221: the loading readout uses the login's two columns
        // too. Leave room for the sword at its widest point in a stride.
        const wide = w/h >= 1.2;
        const top = wide ? 0 : title ? title.getBoundingClientRect().bottom-rect.top : h*.17;
        const bottom = wide ? h : actions ? actions.getBoundingClientRect().top-rect.top : h-Math.min(158,h*.23);
        cx = w*(wide ? (loading ? .724 : .689) : .5);
        size = Math.min(w*(wide ? (loading ? .55 : .64) : 1.19), Math.max(1,bottom-top)*(loading && wide ? .94 : 1.06));
        y = (top+bottom-size)/2;
        refresh();
      });
      for (const node of [canvas,title,actions]) if (node) observer.observe(node);
      document.addEventListener('visibilitychange',refresh);
      motion.addEventListener('change',refresh);
      refresh();
    }).catch(() => { /* The responsive poster and all controls remain available. */ });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      // WebKit can keep the last canvas alive after the overlay goes away.
      // Give back the pixel buffers immediately, including the offscreen art.
      for (const surface of [canvas, metal, floor]) {
        if (surface) surface.width = surface.height = 0;
      }
      metal = floor = null;
      if (refresh) {
        document.removeEventListener('visibilitychange',refresh);
        motion.removeEventListener('change',refresh);
      }
    };
  },[loading]);
  return <canvas ref={ref} className="bt-run-scene" aria-hidden="true" />;
}
