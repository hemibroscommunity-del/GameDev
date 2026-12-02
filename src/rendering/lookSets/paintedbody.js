/* ═══ v2.3.7087: THE PAINTED BRO'S ONE POSE, FOR THE ROLE BAKE (card ART) ═══
 *
 * The owner's painted remake of the bro standing and facing the camera
 * (assets/painted-bro/stand-south.png, prepared by tools/art/painted-bro.mjs:
 * held to today's outline), baked to colour numbers by the game's OWN
 * recolour exactly as the body's stand-south is (lookSets/body.js: the same
 * roles, the same call, the same display), so `?paintedbro=1` can draw it in
 * place of today's (lookPalette.js).  Read only by the bake, like every set
 * module: nothing in the game imports it.  Notes: docs/plan/census/ART-painted.md.
 */
import BODY from './body.js';
import { upscaleToFrameHeight } from '../spriteScale.js';
/* the bake's Vite server is rooted at src/: the source outside it comes in as a data: address */
import PICTURE from '../../../assets/painted-bro/stand-south.png?inline';

const FILE = 'assets/painted-bro/stand-south.png';

/* the picture's bytes come in with the module itself (Vite's `?inline`, the
   bake's server only: nothing in the game imports this file), decoded with
   createImageBitmap: no load of its own to time or retry */
async function loadPicture() {
  const bin = atob(PICTURE.slice(PICTURE.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return createImageBitmap(new Blob([bytes], { type: 'image/png' }));
}

export default {
  ...BODY,
  out: 'public/sprites/look/paintedbody',
  sheets: ['stand-south'],
  art: () => [FILE],
  /* body.js source(), the file swapped: the same canvas, size and read */
  async source() {
    const img = await loadPicture();
    const up = upscaleToFrameHeight(img, 256);
    const W = up.width, H = up.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(up, 0, 0);
    const d = c.getContext('2d').getImageData(0, 0, W, H).data;
    return { img, d, W, H, frames: Math.max(1, Math.floor(W / 256)), srcH: img.height, fileKey: null };
  },
  run: (src, sheet, T) => BODY.run(src, sheet, T),
  display: (src, sheet, full) => BODY.display(src, sheet, full),
};
