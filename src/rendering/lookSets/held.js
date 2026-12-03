/* ═══ v2.3.7121: THE WEAPON CARRIED AT REST, FOR THE ROLE BAKE (tools/art/role-bake.mjs --set held) ═══
 *
 * Card LIT, part 20: standing or walking with a sword, a greatsword, a bow or
 * a staff, the weapon he carries is one of weaponSprites.js's plain pictures
 * (public/sprites/weapons/: the sword's and the bamboo's 256 px icons, a
 * greatsword's and a bow's five facings, the bare bow, the staff), never told
 * a sheet, so a computer's lit form (litDesk.js) had no shape to read for it:
 * flat (LIT-15's "Left flat" item 1; mp-litlook desk-held).  This set keeps
 * each picture as colour numbers, a sheet a picture of one frame at its own
 * size, so its shape can be baked (tools/art/shape-bake.mjs) and the picture
 * the game draws told it (weaponSprites.js tagHeld).
 *
 * NO ROLES: a carried weapon is drawn as painted for everybody (a metal is a
 * tint over it), so every pixel is kept.  A set of its own, read only by a
 * computer's lit form (litDesk.js DESK_SETS); no phone registers it (a phone
 * reads each picture's 256-colour twin with its shape: p256.js `lit-kit`).
 */
function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('no ' + url));
    im.src = url;
  });
}
/* a sheet's name is its file's, lower case, a space a dash (weaponSprites.js heldSheetOf); its size the file's own */
const FILES = Object.freeze({
  'sword1-256': ['public/sprites/weapons/swords/Sword1-256.webp', 256, 256],
  'bamboo-256': ['public/sprites/weapons/swords/Bamboo-256.webp', 256, 256],
  'greatsword-south': ['public/sprites/weapons/swords/greatsword-south.webp', 120, 205],
  'greatsword-southwest': ['public/sprites/weapons/swords/greatsword-southwest.webp', 104, 204],
  'greatsword-east': ['public/sprites/weapons/swords/greatsword-east.webp', 158, 207],
  'greatsword-northeast': ['public/sprites/weapons/swords/greatsword-northeast.webp', 116, 205],
  'greatsword-north': ['public/sprites/weapons/swords/greatsword-north.webp', 146, 206],
  bow2: ['public/sprites/weapons/bows/Bow2.png', 64, 64],
  'bow-south': ['public/sprites/weapons/bows/bow-south.png', 23, 200],
  'bow-southwest': ['public/sprites/weapons/bows/bow-southwest.png', 43, 200],
  'bow-east': ['public/sprites/weapons/bows/bow-east.png', 52, 200],
  'bow-northeast': ['public/sprites/weapons/bows/bow-northeast.png', 36, 200],
  'bow-north': ['public/sprites/weapons/bows/bow-north.png', 24, 200],
  'wizard-staff2': ['public/sprites/weapons/staffs/Wizard Staff2.png', 64, 64],
});
const urlOf = (sheet) => '/' + FILES[sheet][0].replace(/^public\//, '').replace(/ /g, '%20');

export default {
  kind: 'body',
  bits: 8,
  fw: 256, fh: 256,
  out: 'public/sprites/look/held',
  mip: false,
  roleDefs: [],
  sheets: Object.keys(FILES),
  art: (sheet) => [FILES[sheet][0]],
  code: ['src/rendering/weaponSprites.js'],
  frameOf: (sheet) => ({ fw: FILES[sheet][1], fh: FILES[sheet][2] }),
  async source(sheet) {
    const img = await loadImage(urlOf(sheet));
    const W = img.naturalWidth, H = img.naturalHeight;
    if (W !== FILES[sheet][1] || H !== FILES[sheet][2]) throw new Error(`${sheet}: ${W} x ${H} is not its one frame of ${FILES[sheet][1]} x ${FILES[sheet][2]}`);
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
