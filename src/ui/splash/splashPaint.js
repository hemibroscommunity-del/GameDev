/* v2.3.7500: all light is local to the sky or the storm castle. No
   full-screen flash. Keep gradients and lightning geometry off the hot path. */
import { FOOT_V, heroDropCurve, sceneFrames } from '@/game/splashScene.js';
import { drawHero } from './HeroStageSlot.js';
import { createParticles } from './splashParticles.js';

function halo(ctx, color) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  return g;
}

function light(ctx, color, x, y, radius, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(radius, radius * .83);
  ctx.fillStyle = color;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function plate(ctx, image, box) {
  if (image) ctx.drawImage(image, box.x, box.y, box.w, box.h);
}

function tree(ctx, image, box, sec) {
  if (!image) return;
  const { x, y, w, h } = box;
  const split = Math.floor(x + w * .85);
  const end = Math.ceil(y + h * .72);
  const start = Math.floor(y + h * .42);
  const sx = (split - x) / w * image.naturalWidth;
  const sy = (end - y) / h * image.naturalHeight;
  ctx.drawImage(image, 0, 0, sx, image.naturalHeight, x, y, split - x, h);
  ctx.drawImage(image, sx, sy, image.naturalWidth - sx, image.naturalHeight - sy, split, end, x + w - split, y + h - end);
  const wind = Math.sin(sec * 1.36) * 3.2 + Math.sin(sec * 2.27) * 1.15;
  for (let i = 0; i < 16; i++) {
    const a = Math.round(start + (end - start) * i / 16);
    const b = Math.round(start + (end - start) * (i + 1) / 16);
    const sway = wind * (1 - i / 15) ** 2;
    ctx.drawImage(image, sx, (a - y) / h * image.naturalHeight, image.naturalWidth - sx, (b - a) / h * image.naturalHeight,
      split + sway, a, x + w - split, b - a);
  }
}

export function createPainter(ctx, images, world) {
  const boxes = {}, drop = {};
  const particles = createParticles(ctx, world);
  const violet = halo(ctx, '#8b5cf6'), gold = halo(ctx, '#f5c451');
  const rays = ctx.createLinearGradient(0, 0, 0, 1);
  rays.addColorStop(0, '#fff5bb');
  rays.addColorStop(1, 'transparent');
  const bolt = new Float32Array(16);
  let flashAt = 3 + 2 * Math.random(), flashX = .2, landed = false;
  const depth = ctx.createLinearGradient(0, 0, 0, 1);
  depth.addColorStop(0, 'rgba(29,24,44,0)');
  depth.addColorStop(1, 'rgba(13,10,26,.68)');
  const floor = ctx.createLinearGradient(0, 0, 0, 1);
  floor.addColorStop(0, 'rgba(5,11,26,0)');
  floor.addColorStop(1, '#060c1b');
  return function paint(s, dt, sec, progress, pan, vfx, heroMs) {
    const { w, h, hud, reduced, hero } = s;
    const { sky, castles, valley, stage } = sceneFrames(w, h, hud, progress, pan, boxes);
    ctx.fillStyle = '#0b1532';
    if (!images.sky) ctx.fillRect(0, 0, w, h);
    plate(ctx, images.sky, sky);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = reduced ? .5 : .5 + .5 * Math.sin(sec * 1.1);
    const cx = sky.x + sky.w * .48, cy = sky.y + sky.h * .38;
    light(ctx, violet, cx, cy, h * .24, .19 * pulse);
    light(ctx, gold, cx, cy, h * .23, .15 * (1 - pulse));
    let flash = 0;
    if (vfx > 0) {
      if (sec > flashAt + .14) {
        flashAt = sec + 3 + 2 * Math.random();
        flashX = .11 + Math.random() * .24;
        for (let i = 0; i < bolt.length; i++) bolt[i] = (Math.random() - .5) * .032;
      }
      const age = sec - flashAt;
      if (age >= 0 && age < .1) {
        flash = (1 - age * 10) * vfx;
        const x = castles.x + castles.w * flashX;
        light(ctx, violet, x, h * .2, h * .24, .46 * flash);
        ctx.beginPath();
        for (let i = 0; i < bolt.length; i++) {
          ctx.lineTo(x + castles.w * (bolt[i] - i * .002), (.12 + i * .023) * h);
        }
        ctx.strokeStyle = '#ddcfff';
        ctx.globalAlpha = flash * .63;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(castles.x + castles.w * .78, h * .18);
      ctx.scale(h * .55, h * .55);
      ctx.rotate(.38 + Math.sin(sec * .19) * .09);
      ctx.fillStyle = rays;
      ctx.globalAlpha = .045 * vfx;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-.04, 1);
        ctx.lineTo(.018, 1);
        ctx.fill();
        ctx.rotate(-.171);
      }
      ctx.restore();
    }
    ctx.restore();
    plate(ctx, images.castles, castles);
    if (flash) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, castles.x + castles.w * .5, h);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = flash * .36;
      plate(ctx, images.castles, castles);
      ctx.restore();
    }
    /* v2.3.7500: the JPEG of the valley is solid at each fall. Its
       surface details must be drawn on its pixels to remain visible. */
    /* v2.3.7500: continue shadowed rock behind the cut edge of the
       ravine when the foreground shifts relative to it. */
    if (images.valley) {
      const cliff = images.valley, ih = cliff.naturalHeight;
      ctx.drawImage(cliff, 0, ih * .59, cliff.naturalWidth, ih * .1,
        valley.x, valley.y + valley.h * .61, valley.w, valley.h * .46);
    }
    ctx.save();
    ctx.translate(0, valley.y + valley.h * .56);
    ctx.scale(1, valley.h * .205);
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, w, 4);
    ctx.restore();
    plate(ctx, images.valley, valley);
    if (vfx && images.valley) particles.valley(valley, dt, vfx);
    if (vfx && stage.x + stage.w * .85 < w) tree(ctx, images.stage, stage, sec);
    else plate(ctx, images.stage, stage);
    const x = stage.x + stage.w * .5, y = stage.y + stage.h * FOOT_V;
    const bottom = Math.min(h, stage.y + stage.h - 1);
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(1, Math.max(1, bottom - y));
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, w, (h - y) / Math.max(1, bottom - y));
    ctx.restore();
    if (hero && heroMs >= 250) {
      heroDropCurve(heroMs, drop);
      const height = Math.min(w * .425, h * .242, 260);
      drawHero(ctx, hero, x, y, height, drop);
      if (drop.landed && !landed && !reduced && heroMs < 900) particles.land();
      landed = drop.landed;
      if (!reduced) particles.dust(x, y, height, dt);
    }
    return y;
  };
}
