/* ═══ v2.3.7122: THE CAPE, FOR THE ROLE BAKE (tools/art/role-bake.mjs --set cape) ═══
 *
 * Card LIT, part 21: the cosmetic cape and its hood were the last worn piece
 * drawn flat on a phone and a computer alike (LIT-15.md part 19's list, item
 * 2): five stills a cape (one a base facing) and three hood halves
 * (capeSprites.js), plain full-colour pictures loaded whole through Assets
 * and drawn by Pixi's own program on a phone, untold on a computer -- the
 * light reached neither.  This set keeps every still as colour numbers, a
 * sheet a still of one 256 frame (the stills are full 256 frames fitted to
 * the standing body, tools/import_cape_green.py), cut to its art by the bake,
 * so their shapes can be baked (tools/art/shape-bake.mjs) and drawn lit:
 *   a phone   the lit look program draws the numbers AS DRAWN (capeSprites.js
 *             getCapeTexture, the head pieces' way: headLook.js headLookAsDrawn);
 *   a computer each still's picture is told its sheet once, as it loads
 *             (litDesk.js litDeskTagCape, the shield's way).
 *
 * NO ROLES: a cape is drawn as painted (the crimson cape takes no colour; a
 * cape that did would add its role here), so every pixel is kept, cut to 256
 * colours (the owner's 256 rule).
 *
 * Sheets: '<cape>-<facing>' (the whole garment) and '<cape>-hood-<facing>'
 * (the hood half, south / southwest / east only: the split facings).
 */
const CAPES = ['crimson'];
const FACINGS = ['south', 'southwest', 'east', 'northeast', 'north'];
const SPLIT = ['south', 'southwest', 'east'];
const FILES = Object.create(null);
for (const id of CAPES) {
  for (const d of FACINGS) FILES[id + '-' + d] = `public/sprites/traits/cape/${id}/${d}.png`;
  for (const d of SPLIT) FILES[id + '-hood-' + d] = `public/sprites/traits/cape/${id}/hood/${d}.png`;
}
Object.freeze(FILES);

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('no ' + url));
    im.src = url;
  });
}

export default {
  kind: 'body',
  bits: 8,
  fw: 256, fh: 256,
  out: 'public/sprites/look/cape',
  mip: false,
  roleDefs: [],
  sheets: Object.keys(FILES),
  art: (sheet) => [FILES[sheet]],
  code: [],
  frameOf: () => ({ fw: 256, fh: 256 }),
  async source(sheet) {
    const img = await loadImage(FILES[sheet].replace(/^public/, ''));
    const W = img.naturalWidth, H = img.naturalHeight;
    if (W !== 256 || H !== 256) throw new Error(`${sheet}: ${W} x ${H} is not one frame of 256 x 256`);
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
