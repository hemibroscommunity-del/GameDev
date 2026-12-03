/* ═══ v2.3.6979: THE FIRE-LIGHTER, FOR THE ROLE BAKE (tools/art/role-bake.mjs --set fire) ═══
 *
 * Card LIT, part 19: the one gathering figure a computer still drew flat.  On
 * a Windows or Mac computer every character is drawn from full-colour copies
 * by the figure program, whose lit form (litDesk.js) reads each frame's SHAPE
 * from a look set's baked numbers (public/world/shapes/look/<set>.png) and
 * its cell from the set's manifest.  The woodcutter, the cook and the farmer
 * had theirs ('skills', LIT 18); the fire-lighter had none, so his figure
 * stayed flat beside a lit world.  This set is his strip
 * (public/sprites/skills/firemaking-strip.webp, the strip without its painted
 * fire) as colour numbers, cut by the game's own packer, so his shape can be
 * baked (tools/art/shape-bake.mjs) and his frames told it.
 *
 * A SET OF ITS OWN, not a sheet of 'skills': every phone that draws the
 * townsfolk's trades loads the whole of 'skills' as colour numbers
 * (folkSkill.js registerLookSheets), and no townsperson lights fires.  Put
 * there, his 29 frames would be a phone's memory for nothing.  Here nothing
 * registers this set on a phone: only a computer's lit form reads its
 * manifest and shapes (litDesk.js DESK_SETS), behind the loading screen.
 *
 * THE RECOLOUR is the game's own, argument for argument
 * (effectsRenderer.js _bakeFireSplit, the figure every fire-lighter on your
 * screen is drawn from): the split bake with the fire's skin window
 * (FIRE_SKIN_OPTS, copied here and held to the renderer's text by
 * lit-desk-fire.test), his fist's keep boxes, the trousers wide and warmed on
 * the glow's side (`pantsWide`, `glowLegs`), no drawings, no patterns, his
 * legs on; then his log turned to bark (_fireLogToBark: the tool key and its
 * lit end, as the renderer does it).  The log is the same whatever the look,
 * so it is KEPT, from the default look's output (`keepFromDefault`, as the
 * woodcutter's axe).  Read only by the bake and the shape bake; the game reads
 * the manifest's cells and the shapes (litDesk.js).
 */
import { recolorStandInSkinSplit } from '../bodyRecolor.js';
import { FIRE_INK_REGIONS, FIRE_KEEP_BOXES } from '../standInInk.js';
import { STANDIN_GARB_K } from '../standInGarb.js';
import { toolKeyMask, recolorToolKey, TOOL_SPECS } from '../toolRecolor.js';
import { FIRE_LOG_BAND } from '../tables/skills.js';
import { FIRE_FW, FIRE_FH, _litLogKey } from '../leaves/effects-skills.js';
import { FIRE_STRIP_V } from '../../data/fireStrip.js';

/* effectsRenderer's own window for his skin (not exported there; held to it
   by lit-desk-fire.test §2) */
export const FIRE_SKIN_OPTS_COPY = Object.freeze({ maxBR: 0.50, minGR: 0.45, maxGR: 0.80, minBlob: 1800 });
export const FIRE_SET_URL = `/sprites/skills/firemaking-strip.webp?v=${FIRE_STRIP_V}`;

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('no ' + url));
    im.src = url;
  });
}

/* effectsRenderer _fireLogToBark, step for step (the log band read off the
   file, its key and the key's lit end, turned to the log's bark) */
function logToBark(img, cv) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!cv || !cv.width || !iw || !ih) return 0;
  const k = cv.height / ih;
  const y0 = Math.round(FIRE_LOG_BAND[0] * k), y1 = Math.min(cv.height, Math.round(FIRE_LOG_BAND[1] * k));
  const w = cv.width, bh = y1 - y0;
  if (bh <= 0) return 0;
  const src = document.createElement('canvas');
  src.width = w; src.height = bh;
  const sg = src.getContext('2d', { willReadFrequently: true });
  sg.imageSmoothingEnabled = false;
  sg.drawImage(img, 0, y0 / k, iw, bh / k, 0, 0, w, bh);
  const fd = sg.getImageData(0, 0, w, bh).data;
  const fileKey = toolKeyMask(fd, w, bh);
  src.width = 0; src.height = 0;
  const lit = _litLogKey(fd, w, bh, fileKey);
  const g = cv.getContext('2d', { willReadFrequently: true });
  const band = g.getImageData(0, y0, w, bh);
  const n = recolorToolKey(band.data, w, bh, TOOL_SPECS.log, k, fileKey, lit);
  if (n) g.putImageData(band, 0, y0);
  return n;
}

export default {
  kind: 'body',
  bits: 8,
  fw: FIRE_FW, fh: FIRE_FH,
  out: 'public/sprites/look/fire',
  mip: false,   /* the game's stand-in canvases have no mip chain */
  keepFromDefault: true,   /* the log's bark, painted for everyone after the skin */
  roleDefs: [
    { name: 'skin', entry: 1, ref: 149, under: 0 },
    { name: 'pants', entry: 2, ref: 112, under: 0 },
    { name: 'boots', entry: 3, ref: 75, under: 0 },
  ],
  sheets: ['fire-south'],
  art: () => ['public/sprites/skills/firemaking-strip.webp'],
  code: ['src/rendering/bodyRecolor.js', 'src/rendering/standInInk.js', 'src/rendering/standInGarb.js',
    'src/rendering/toolRecolor.js', 'src/rendering/tables/skills.js', 'src/rendering/spriteScale.js', 'src/data/fireStrip.js'],
  frameOf: () => ({ fw: FIRE_FW, fh: FIRE_FH }),
  async source() {
    const img = await loadImage(FIRE_SET_URL);
    const W = img.naturalWidth, H = img.naturalHeight;
    const n = Math.round(W / FIRE_FW);
    if (n * FIRE_FW !== W || H !== FIRE_FH) throw new Error(`fire-south: ${W} x ${H} is not frames of ${FIRE_FW} x ${FIRE_FH}`);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    c.width = 0; c.height = 0;
    return { img, d, W, H, frames: n, srcH: H, fw: FIRE_FW, fh: FIRE_FH };
  },
  /* _bakeFireSplit for a look of these colours, no drawings, no patterns */
  run(src, sheet, T) {
    const out = recolorStandInSkinSplit(src.img, T[1] || null, FIRE_FH, { ...FIRE_SKIN_OPTS_COPY, frameW: FIRE_FW,
      keepBoxes: FIRE_KEEP_BOXES, art: null, regions: FIRE_INK_REGIONS, glowLegs: true, patK: STANDIN_GARB_K.fire,
      pantsT: T[2] || null, shoesT: T[3] || null, garb: null, pantsWide: true, legless: false });
    logToBark(src.img, out.cv);
    return out.cv;
  },
  /* v2.3.6979: the sheet's own bar for the 8-bit cut, with its reason
     (townsfolk-walk.test 6e reads it; role-bake.mjs records it) */
  bars: {
    'fire-south': { bar: 32, why: "the fire-lighter's strip has 80,763 colours (the fire's glow on his skin, trousers and log): at 16 bits it is over 65,535 entries, so it has no other form, and cut to 256 its self-check moves a colour 31.3 levels against the line's 16. No screen draws these colours: a computer's lit form reads only this sheet's cells and its baked shape (litDesk.js), and no phone loads the set (card LIT part 19, decided by the builder; ?litdeskskills=0 its switch)" },
  },
  display: (src, sheet, full) => full,
  ds: () => 1,
};
