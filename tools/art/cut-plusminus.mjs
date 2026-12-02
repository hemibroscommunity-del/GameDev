#!/usr/bin/env node
/* ═══ v2.3.6954: THE OWNER'S PLUS AND MINUS ON THE BAND'S FOLD BUTTON (card OG part 34; `?plusminus=0` the arrow) ═══
 *
 *   node tools/art/cut-plusminus.mjs            write public/ui/dashboard/fold-plus.png and fold-minus.png
 *   node tools/art/cut-plusminus.mjs --dry      say what it would write
 *   node tools/art/cut-plusminus.mjs --png DIR  and a copy of each in DIR (to look at)
 *
 * The owner, about 14:15 UTC 2026-12-02: "Swap out arrows for expanded
 * minimize icons of plus and minus. Art attached."; then about 14:30, of a
 * second file: "This has the transparent background use this version
 * instead".  Kept byte for byte in
 * docs/design/owner-2026-12-02-plusminus/plus-minus-transparent.png (1774 x
 * 887 RGBA, 2 buttons side by side; never shipped): the LEFT a raised steel
 * PLUS, the RIGHT a raised steel MINUS, each on a dark leather face in a
 * rounded brushed-steel frame with a gold inner line.  TWO files ship (the
 * plus while the band is folded, the minus while it is open), never one
 * turned: a minus is not a plus turned.
 *
 * THE CUT: each half of the sheet is cut by its OWN button: the bounds of its
 * alpha over SPECK_A (the sheet carries faint stray specks above each button,
 * alpha 1 to 15, that a threshold of 8 already misses; SPECK_A keeps clear of
 * them), a square round their centre, and everything outside those bounds
 * cleared (the square reaches past the button's top and bottom, where the
 * specks are), shrunk by area to SIDE px (as the arrow was: 3x a 48 px chip,
 * the owner's 3x iPhone), 128 colours (quant256.js reduce256, the art law's
 * 256 at most), alpha kept, read back through the game's reader (finish.mjs
 * verifyPng).  The loading screen warms both (src/rendering/controlsPreload.js:
 * PRELOADING IS LAW).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRgba, encodePng, verifyPng } from '../assets/finish.mjs';
import { reduce256 } from '../../public/tools/style/quant256.js';
import { scaleArea } from '../ui/cut-talk-pill.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SOURCE = 'docs/design/owner-2026-12-02-plusminus/plus-minus-transparent.png';
export const OUTS = { plus: 'public/ui/dashboard/fold-plus.png', minus: 'public/ui/dashboard/fold-minus.png' };
export const SIDE = 144;
export const COLOURS = 128;
export const SPECK_A = 32;

/** One button: the half [hx0, hx1) of the sheet, cut by its own alpha's bounds, squared, the rest cleared. */
function buttonOf({ w, h, d }, hx0, hx1) {
  let x0 = hx1, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = hx0; x < hx1; x++) {
    if (d[(y * w + x) * 4 + 3] > SPECK_A) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) throw new Error('cut-plusminus: a half of the sheet is empty');
  const s = Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
  const ox = Math.round(cx - s / 2), oy = Math.round(cy - s / 2);
  const out = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const sx = ox + x, sy = oy + y;
    if (sx < x0 || sy < y0 || sx > x1 || sy > y1) continue;   /* outside the button's own bounds: the specks, cleared */
    const i = (sy * w + sx) * 4, o = (y * s + x) * 4;
    out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; out[o + 3] = d[i + 3];
  }
  return { w: s, h: s, d: out, box: [x0, y0, x1, y1] };
}

async function main(argv) {
  const dry = argv.includes('--dry');
  const at = argv.indexOf('--png');
  const pngDir = at >= 0 ? argv[at + 1] : null;
  const sheet = readRgba(path.join(REPO, SOURCE));
  const mid = Math.floor(sheet.w / 2);
  const halves = { plus: [0, mid], minus: [mid, sheet.w] };
  for (const name of ['plus', 'minus']) {
    const b = buttonOf(sheet, halves[name][0], halves[name][1]);
    const pic = scaleArea(b, SIDE, SIDE);
    const r = reduce256(pic.d, SIDE, SIDE, { max: COLOURS });
    const png = await encodePng(r.idx, r.pal, SIDE, SIDE);
    await verifyPng(png, r.idx, r.pal, SIDE, SIDE, `fold-${name}`);
    console.log(`fold-${name}: button ${b.box.join(',')} -> ${SIDE}x${SIDE}, ${r.n} colours, ${png.length} bytes`);
    if (!dry) fs.writeFileSync(path.join(REPO, OUTS[name]), png);
    if (pngDir) { fs.mkdirSync(pngDir, { recursive: true }); fs.writeFileSync(path.join(pngDir, `fold-${name}.png`), png); }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.stack || e); process.exit(1); });
}
