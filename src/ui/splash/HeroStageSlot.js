import { plainSource, plainRecord, drawPlain } from '@/rendering/bronze/plain.mjs';
/* v2.3.7500: one offscreen full figure, using the same face, dyes, drawings
   and style as the picker. Never touch the active key or delay the doors. */
import { readRoster } from '@/networking/charRoster.js';
import { peerCosmeticsFromWire } from '@/networking/peerCosmetics.js';
import { drawCharacterPortrait, portraitOptsFromPeer } from '@/rendering/characterPortrait.js';
import { mostRecentBro } from '@/game/splashScene.js';

export function warmHero(broStyle, ready) {
  let cancelled = false;
  const read = new AbortController();
  const portrait = document.createElement('canvas');
  const release = () => { portrait.width = portrait.height = 0; };
  async function draw(look) {
    if (plainSource) {
      if (look && !plainRecord(look)) throw new Error('Use the default menu figure');
      portrait.width = portrait.height = 512;
      const ok = await drawPlain(plainSource.headings[4],portrait,read.signal,()=>!cancelled);
      if (!ok) throw new Error('Missing menu portrait');
      portrait.__btFigure = { bodyPx: 512*.82, feet: [512*.4975, 512*.977] };
      return;
    }
    const opts = portraitOptsFromPeer(look ? peerCosmeticsFromWire(look) : {});
    await drawCharacterPortrait(portrait, { ...opts, broStyle, dir: 'south', scale: 2 });
    if (!portrait.__btPainted) throw new Error('Missing portrait');
  }
  async function warm() {
    let look;
    try { look = mostRecentBro(readRoster())?.look; } catch { /* v2.3.7500: private browsing */ }
    try { await draw(look); } catch {
      if (!look || cancelled) return release();
      look = null;
      await draw(null);
    }
    if (cancelled) return release();
    ready(portrait, !!look);
  }
  warm().catch(release);
  return () => {
    cancelled = true;
    read.abort();
    portrait.__pseq++;
    release();
  };
}

export function drawHero(ctx, portrait, x, ground, height, drop) {
  const figure = portrait.__btFigure;
  const scale = height / (figure?.bodyPx || portrait.width * .64);
  const footX = figure?.feet[0] ?? portrait.width * .5;
  const footY = figure?.feet[1] ?? portrait.height * .86;
  ctx.save();
  ctx.translate(x, ground);
  ctx.globalAlpha = .54 * (1 - drop.height * .85);
  ctx.fillStyle = '#20182a';
  ctx.beginPath();
  ctx.ellipse(0, 0, height * .31, height * .046, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = drop.opacity;
  ctx.translate(0, -drop.height * height * 1.35);
  ctx.scale(scale * drop.xScale, scale * drop.yScale);
  ctx.drawImage(portrait, -footX, -footY);
  ctx.restore();
}
