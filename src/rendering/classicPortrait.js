import { classicEyes } from './classicEyes.js';
// v2.3.7429: the Classic grid is measured crown to sole, not from the
// edge of the hat. Dyes, decals, mask order and all eight facings are
// composed FIRST, so a different hat never shrinks the pixels on the face.
// The real-time pass in classicFilter uses the same steps in WebGL.
export const CLASSIC_ROWS = 56;
export const CLASSIC_INK = [31, 13, 27]; // original 32px Hemi Bro line colour
const clamp = x => Math.max(0, Math.min(255, x));

function shade(p, i) {
  const r = p[i], g = p[i + 1], b = p[i + 2];
  const y = .30 * r + .56 * g + .14 * b;
  if (y < 35) {
    p.set(CLASSIC_INK, i);
    return;
  }
  // Warm light and plum shadows. Preserve chroma, including small changes
  // in iris colour. Brass, white trim and dark buckles keep separate ramps.
  const light = Math.min(246, 49 + 29 * Math.floor((y - 32) / 30));
  const s = (light / y) * 1.10;
  const shadow = Math.max(0, (145 - light) / 145);
  p[i] = clamp(light + (r - y) * s + 5 * shadow);
  p[i + 1] = clamp(light + (g - y) * s - 6 * shadow);
  p[i + 2] = clamp(light + (b - y) * s + 8 * shadow);
}

export function drawClassicPortrait(canvas, work, figure, opts, face) {
  // Roughly 70x70 whatever the requested export resolution. Only this
  // small swatch is read, and never while the player is moving in town.
  const n = Math.max(32, Math.min(128, Math.round(work.width * CLASSIC_ROWS / (figure?.bodyPx || work.width * .8))));
  // Use the already cleared portrait as the small readback surface. Its
  // private source can be recycled after the last face coordinate is read.
  const out = canvas.getContext('2d');
  out.imageSmoothingQuality = 'high';
  out.drawImage(work, 0, 0, n, n);
  const sprite = out.getImageData(0, 0, n, n);
  const p = sprite.data;
  const solid = new Uint8Array(n * n);
  for (let j = 0; j < solid.length; j++) solid[j] = +(p[4 * j + 3] >= 128);
  for (let j = 0; j < solid.length; j++) {
    const i = j * 4;
    if (solid[j]) shade(p, i);
    else if (solid[j - n] || solid[j + n] || (j % n && solid[j - 1]) || (j % n < n - 1 && solid[j + 1])) p.set(CLASSIC_INK, i);
    else { p[i + 3] = 0; continue; }
    p[i + 3] = 255;
  }
  if (face && (!opts?.eyewear || opts.eyewear === 'none') && (!opts?.species || opts.species === 'none')) {
    const cx = Math.floor(face[0] * n / work.width);
    const cy = Math.floor(face[1] * n / work.height);
    classicEyes(figure.dir, opts?.eyeStyle, opts?.eyeColor, opts?.facialHair, (x, y, rgb) => {
      const i = ((cy + y) * n + cx + (figure.mirror ? -x : x)) * 4;
      if (p[i + 3] === 255) {
        p[i] = rgb >> 16; p[i + 1] = (rgb >> 8) & 255; p[i + 2] = rgb & 255;
      }
    });
  }
  work.width = work.height = n;
  work.getContext('2d').putImageData(sprite, 0, 0);
  out.clearRect(0, 0, canvas.width, canvas.height);
  out.imageSmoothingEnabled = false;
  out.drawImage(work, 0, 0, canvas.width, canvas.height);
}
