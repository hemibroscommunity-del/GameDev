/* ═══ v2.3.6979: THE SHIELD, FOR THE ROLE BAKE (tools/art/role-bake.mjs --set shield) ═══
 *
 * Card LIT, part 19: the shield on a computer was never checked by a lit
 * part, and the pictures said it was flat -- slung on the back (standing,
 * jogging) and raised in hand alike (mp-litlook desk-shield): its three views
 * (public/sprites/shields/wood-shield-{front,3q,side}.png, shieldSprites.js)
 * are plain pictures nothing told a sheet, so the lit form (litDesk.js) had
 * no shape to read for them.  This set keeps the three views as colour
 * numbers, a sheet a view of one frame each, so their shapes can be baked
 * (tools/art/shape-bake.mjs) and the views told them where they load.
 *
 * NO ROLES: the shield is drawn as painted for everybody (the metals and gems
 * are not on this art), so every pixel is kept.  A set of its own, read only
 * by a computer's lit form (litDesk.js DESK_SETS); no phone registers it.
 */
import { SHIELD_VIEW_URLS } from '../shieldSprites.js';

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('no ' + url));
    im.src = url;
  });
}
const FILES = Object.freeze({ front: 'public/sprites/shields/wood-shield-front.png', '3q': 'public/sprites/shields/wood-shield-3q.png', side: 'public/sprites/shields/wood-shield-side.png' });

export default {
  kind: 'body',
  bits: 8,
  fw: 64, fh: 64,
  out: 'public/sprites/look/shield',
  mip: false,
  roleDefs: [],
  sheets: Object.keys(FILES),
  art: (sheet) => [FILES[sheet]],
  code: ['src/rendering/shieldSprites.js'],
  frameOf: () => ({ fw: 64, fh: 64 }),
  async source(sheet) {
    const img = await loadImage(SHIELD_VIEW_URLS[sheet]);
    const W = img.naturalWidth, H = img.naturalHeight;
    if (W !== 64 || H !== 64) throw new Error(`${sheet}: ${W} x ${H} is not one frame of 64 x 64`);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    c.width = 0; c.height = 0;
    return { img, d, W, H, frames: 1, srcH: H, fw: W, fh: H };
  },
  /* drawn as painted, whatever the look */
  run(src) {
    const c = document.createElement('canvas'); c.width = src.W; c.height = src.H;
    c.getContext('2d').drawImage(src.img, 0, 0);
    return c;
  },
  display: (src, sheet, full) => full,
  ds: () => 1,
};
