#!/usr/bin/env node
/* ═══ v2.3.6949: THE OWNER'S ARROW IN PLACE OF THE BAND'S OPEN / CLOSE WORD (card OG part 29; `?foldarrow=0` the words) ═══
 *
 *   node tools/art/cut-foldarrow.mjs            write public/ui/dashboard/fold-arrow.png
 *   node tools/art/cut-foldarrow.mjs --dry      say what it would write
 *   node tools/art/cut-foldarrow.mjs --png DIR  and a copy in DIR (to look at)
 *
 * The owner, about 11:00 UTC 2026-12-02: "Use arrow in place of "open" button
 * on dashboard. Flip it to face down for "close" in place of that button".
 * Kept byte for byte in docs/design/owner-2026-12-02-controller-tray/arrow-up.png
 * (1254 x 1254, 2.2 MB: never shipped): a rounded-square button, a brushed
 * steel rim, a dark leather face, a raised steel arrow pointing UP.  ONE file
 * ships, the arrow up; CLOSE is the same file turned top to bottom by CSS
 * (dash/BandGrip.jsx BandClose: `scaleY(-1)`), never a second picture.
 *
 * THE CUT: the picture's own bounds (its alpha), a square round their centre,
 * shrunk by area to SIDE px (the chip is drawn at 44 to 52 CSS px: SIDE is 3x
 * a 48 px chip, the owner's 3x iPhone), 128 colours (quant256.js reduce256,
 * the style pipeline's own step: the art law's 256 at most), alpha kept, read
 * back through the game's reader (finish.mjs verifyPng).  The loading screen
 * warms it (src/rendering/controlsPreload.js: PRELOADING IS LAW).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRgba, encodePng, verifyPng } from '../assets/finish.mjs';
import { reduce256 } from '../../public/tools/style/quant256.js';
import { scaleArea } from '../ui/cut-talk-pill.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SOURCE = 'docs/design/owner-2026-12-02-controller-tray/arrow-up.png';
export const OUT = 'public/ui/dashboard/fold-arrow.png';
export const SIDE = 144;
export const COLOURS = 128;

/** The picture's square: its alpha's bounds, squared round their centre. */
function squareOf({ w, h, d }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) throw new Error('cut-foldarrow: the picture is empty');
  const s = Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
  const ox = Math.round(cx - s / 2), oy = Math.round(cy - s / 2);
  const out = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const sx = ox + x, sy = oy + y;
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
    const i = (sy * w + sx) * 4, o = (y * s + x) * 4;
    out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; out[o + 3] = d[i + 3];
  }
  return { w: s, h: s, d: out };
}

async function main(argv) {
  const dry = argv.includes('--dry');
  const at = argv.indexOf('--png');
  const pngDir = at >= 0 ? argv[at + 1] : null;
  const pic = scaleArea(squareOf(readRgba(path.join(REPO, SOURCE))), SIDE, SIDE);
  const r = reduce256(pic.d, SIDE, SIDE, { max: COLOURS });
  const png = await encodePng(r.idx, r.pal, SIDE, SIDE);
  await verifyPng(png, r.idx, r.pal, SIDE, SIDE, 'fold-arrow');
  console.log(`fold-arrow: ${SIDE}x${SIDE}, ${r.n} colours, ${png.length} bytes`);
  if (!dry) fs.writeFileSync(path.join(REPO, OUT), png);
  if (pngDir) { fs.mkdirSync(pngDir, { recursive: true }); fs.writeFileSync(path.join(pngDir, 'fold-arrow.png'), png); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.stack || e); process.exit(1); });
}
