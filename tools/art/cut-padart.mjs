#!/usr/bin/env node
/* ═══ v2.3.6941: THE OWNER'S NEW CONTROLLER ART (card OG part 21; `?padart=0` the steel of 2026-11-26) ═══
 *
 *   node tools/art/cut-padart.mjs            write the pieces and src/data/padArt2.js
 *   node tools/art/cut-padart.mjs --dry      say what it would write
 *   node tools/art/cut-padart.mjs --png DIR  and a copy of each picture in DIR (to look at)
 *
 * The owner, about 02:20 UTC 2026-12-02, with two pictures: "Also replace the
 * controller housing and buttons with these."  Kept byte for byte in
 * docs/design/owner-2026-12-02-controller/ (never shipped):
 *   housing.png  ONE plate, black pebbled leather in a brushed grey rim
 *                (v2.3.6948: replaced by the tray, THE PLATE below);
 *   buttons.png  24 round buttons, 3 rows of 8, in PAIRS: the left of a pair
 *                UP, the right the same button PRESSED (BOXES below).
 * Cut into the steel set's OWN NAMES and SIZES (tools/art/cut-pad.mjs
 * PIECES: 2 px a CSS px at the biggest the game draws, the owner's 430 px
 * phone), so nothing that lays the controller out moves, and a `-down` twin
 * for every piece a press shows (PRESSED).  The steel's other helpers do the
 * rest: crop (a disc by its circle), glyph (a weapon lifted off its red face,
 * the weapon wells' icons), dim (the sword greyed: Attack unavailable).
 *
 * THE PLATE (v2.3.6948, card OG part 28): the owner's TRAY of about 11:00
 * UTC (docs/design/owner-2026-12-02-controller-tray/), its painted wells
 * lifted out and bent into the reference's 920 x 280 (tools/art/padtray.mjs:
 * the why, the knots, the leather laid back); `well`, the tray's own well,
 * cut whole and drawn under each button.  Part 21's plate (housing.png
 * above, cut into SIX horizontal pieces) is no longer cut: kept with the
 * buttons' sheet, never shipped.
 *
 * THE DOOR (the art law): 128 colours a picture (quant256.js reduce256, the
 * style pipeline's own colour step: public/tools/style/process.js), a
 * palette PNG read back through the game's reader (finish.mjs verifyPng),
 * into public/ui/padart/.  controlsPreload.js warms them on the loading
 * screen (PRELOADING IS LAW); under `?padart=0` the steel set is warmed
 * instead, never both.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRgba, encodePng, verifyPng } from '../assets/finish.mjs';
import { reduce256 } from '../../public/tools/style/quant256.js';
import { scaleArea } from '../ui/cut-talk-pill.mjs';
import { PIECES as STEEL, crop, glyph, dim } from './cut-pad.mjs';
import { TRAY_DIR, TRAY_NORMAL, TRAY_TALL, repaint, bend, trayInside, WELL_CUT, WELL_K, WELL_RING, WELL_PX } from './padtray.mjs';   /* v2.3.6948: the owner's tray (card OG part 28) */

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC_DIR = 'docs/design/owner-2026-12-02-controller';
export const OUT_DIR = 'public/ui/padart';
export const DATA_OUT = 'src/data/padArt2.js';
export const COLOURS = 128;
const K = 2 * 430 / 920;

/* buttons.png: each button's box [x, y, w, h], read off the sheet's alpha
   (its own bounds, the pairs split where they touch least), by row and
   column: row 1 the stick's base, its knob, green (jump), red sword; row 2
   red bow, red staff, blue shield, gold star; row 3 purple skateboard,
   purple sword with speed lines, the blank slate, the blank in a gold ring.
   Even columns UP, odd PRESSED.  A disc is cut by a SQUARE round its box's
   centre, SIDE px, so a button and its pressed twin share one scale */
const COL_BOXES = [
  [[18, 55, 218, 226], [235, 57, 213, 223], [453, 54, 216, 227], [668, 57, 213, 223], [886, 55, 218, 226], [1103, 57, 212, 222], [1322, 55, 217, 226], [1538, 57, 215, 222]],
  [[18, 323, 218, 227], [235, 326, 213, 223], [452, 324, 217, 226], [668, 326, 213, 223], [886, 323, 218, 227], [1103, 326, 213, 223], [1322, 324, 218, 226], [1539, 326, 216, 223]],
  [[18, 595, 218, 227], [235, 598, 212, 222], [452, 595, 217, 227], [668, 598, 212, 221], [886, 594, 218, 228], [1103, 599, 212, 221], [1321, 595, 219, 227], [1539, 599, 216, 221]],
];
const SIDE = 226;
export const BUTTONS = Object.freeze({
  base: [0, 0], knob: [0, 2], green: [0, 4], sword: [0, 6],
  bow: [1, 0], staff: [1, 2], shield: [1, 4], star: [1, 6],
  skate: [2, 0], dash: [2, 2], blank: [2, 4], gold: [2, 6],
});
/* the knob rides the thumb over the base: its cap and the black round it,
   cut inside its grey ring (this share of the button's side) */
const KNOB_IN = 0.8;

/* each piece the game draws (the steel's names) and what it is cut from:
   [button, pressed?] or a made one.  THE MAPPING, by what each control IS
   (the card): the table docs/plan/census/OG-padart.md repeats and
   tools/guards/padart.test.mjs holds. */
export const MAP = Object.freeze({
  'socket': ['blank', true],          /* the EMPTY well: the blank, sunk (a hidden control) */
  'stick-base': ['base', false],
  'stick-thumb': ['knob', false, KNOB_IN],
  'slot': ['blank', false],           /* a weapon well on the rail */
  'slot-on': ['gold', false],         /* the weapon in hand: the gold-ringed blank (the lit slot) */
  'icon-sword': ['sword', 'glyph'],
  'icon-bow': ['bow', 'glyph'],
  'icon-staff': ['staff', 'glyph'],
  'skate': ['skate', false],
  'charge': ['dash', false],          /* the dash attack: the purple sword */
  'special': ['star', false],
  'shield': ['shield', false],        /* Block, the big left button in a fight */
  'jump': ['green', false],
  'attack-sword': ['sword', false],
  'attack-bow': ['bow', false],
  'attack-staff': ['staff', false],
  'attack-off': ['sword', 'dim'],     /* the sword's face greyed: Attack unavailable */
});
/* the pieces with a PRESSED twin `<name>-down` (cut from the pair's right):
   every face a thumb presses.  The weapon icons, the dimmed Attack and the
   empty well have none (an icon rides its well; nothing presses the rest) */
export const PRESSED = Object.freeze(['stick-base', 'stick-thumb', 'slot', 'slot-on', 'skate', 'charge', 'special', 'shield', 'jump', 'attack-sword', 'attack-bow', 'attack-staff']);

function button(sheet, key, down, share) {
  const [r, c] = BUTTONS[key];
  const b = COL_BOXES[r][c + (down ? 1 : 0)];
  const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
  const side = Math.round(SIDE * (share || 1));
  return crop(sheet, [Math.round(cx - side / 2), Math.round(cy - side / 2), side, side], true);
}

/** an icon fitted inside its box, its shape kept, centred (cut-pad's) */
function contain(pic, W, H) {
  const k = Math.min(W / pic.w, H / pic.h), w = Math.max(1, Math.round(pic.w * k)), h = Math.max(1, Math.round(pic.h * k));
  const s = scaleArea(pic, w, h), d = new Uint8Array(W * H * 4), ox = Math.floor((W - w) / 2), oy = Math.floor((H - h) / 2);
  for (let y = 0; y < h; y++) d.set(s.d.subarray(y * w * 4, (y + 1) * w * 4), ((oy + y) * W + ox) * 4);
  return { w: W, h: H, d };
}
/** the red faces' gloss is a white arc at their top left that glyph()'s
 *  steel test keeps: only the parts of the icon at least a fifth of its
 *  biggest stay (the bow's string and arrow are one part with it) */
function mainParts(pic) {
  const { w, h } = pic, d = new Uint8Array(pic.d), seen = new Int32Array(w * h).fill(-1), sizes = [];
  for (let p0 = 0; p0 < w * h; p0++) {
    if (d[p0 * 4 + 3] <= 24 || seen[p0] >= 0) continue;
    const id = sizes.length, part = [p0]; seen[p0] = id;
    for (let k = 0; k < part.length; k++) {
      const p = part[k], x = p % w;
      for (const q of [p - w, p + w, x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1]) {
        if (q >= 0 && q < w * h && d[q * 4 + 3] > 24 && seen[q] < 0) { seen[q] = id; part.push(q); }
      }
    }
    sizes.push(part.length);
  }
  const big = Math.max(0, ...sizes);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let p = 0; p < w * h; p++) {
    const id = seen[p];
    if (id < 0 || sizes[id] < big / 5) { d[p * 4 + 3] = 0; continue; }
    const x = p % w, y = (p - x) / w;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return crop({ w, h, d }, [x0, y0, x1 - x0 + 1, y1 - y0 + 1], false);
}
const FIXED = Object.freeze({ 'icon-sword': [49, 50], 'icon-bow': [49, 56], 'icon-staff': [49, 54] });

async function main(argv) {
  const dry = argv.includes('--dry');
  const at = argv.indexOf('--png');
  const pngDir = at >= 0 ? argv[at + 1] : null;
  const sheet = readRgba(path.join(REPO, SRC_DIR, 'buttons.png'));
  /* v2.3.6948: the plate is the owner's tray (padtray.mjs): its painted wells lifted out, bent into the reference */
  const tray = readRgba(path.join(REPO, TRAY_DIR, TRAY_NORMAL));
  const plain = repaint(tray, readRgba(path.join(REPO, TRAY_DIR, TRAY_TALL)));
  const outDir = path.join(REPO, OUT_DIR);
  if (!dry) fs.mkdirSync(outDir, { recursive: true });
  const meta = Object.create(null);
  let total = 0;
  const names = [];
  for (const n of Object.keys(STEEL)) { names.push(n); if (PRESSED.includes(n)) names.push(n + '-down'); }
  names.push('well');   /* v2.3.6948: the tray's own well, drawn under each button (PadHousings.jsx) */
  for (const name of names) {
    const down = name.endsWith('-down'), base = down ? name.slice(0, -5) : name;
    const [rw, rh] = base === 'well' ? [WELL_PX / K, WELL_PX / K] : STEEL[base];
    let W = Math.round(rw * K), H = Math.round(rh * K), pic;
    if (base === 'housing') pic = bend(plain, W, H);
    else if (base === 'well') { const [cx, cy, r] = WELL_CUT; pic = scaleArea(crop(tray, [cx - r, cy - r, 2 * r, 2 * r], true), W, H); }
    else {
      const m = MAP[base];
      if (!m) throw new Error(`cut-padart: ${base} has no row in MAP`);
      if (m[1] === 'glyph') { [W, H] = FIXED[base]; pic = contain(mainParts(glyph(button(sheet, m[0], false))), W, H); }
      else if (m[1] === 'dim') pic = scaleArea(dim(button(sheet, m[0], false)), W, H);
      else pic = scaleArea(button(sheet, m[0], down || m[1] === true, m[2]), W, H);
    }
    const r = reduce256(pic.d, W, H, { max: COLOURS });
    const png = await encodePng(r.idx, r.pal, W, H);
    await verifyPng(png, r.idx, r.pal, W, H, name);
    total += png.length;
    const row = { w: W, h: H, bytes: png.length };
    if (base === 'housing') row.inside = trayInside(plain.dist, plain.w, plain.h, 10);
    if (base === 'well') { row.k = WELL_K; row.ring = WELL_RING; }
    meta[name] = row;
    console.log(`${name}: ${W}x${H}, ${r.n} colours, ${png.length} bytes`);
    if (!dry) fs.writeFileSync(path.join(outDir, name + '.png'), png);
    if (pngDir) fs.writeFileSync(path.join(pngDir, name + '.png'), png);
  }
  console.log(`total ${total} bytes`);
  if (dry) return;
  fs.writeFileSync(path.join(REPO, DATA_OUT), `/* GENERATED by tools/art/cut-padart.mjs (v2.3.6941, card OG part 21; v2.3.6948 the tray, part 28): never by hand.
   The owner's controller of 2026-12-02 (public/ui/padart/<name>.png), cut from
   ${SRC_DIR}: the steel set's names and sizes (src/data/padArt.js), a
   \`-down\` twin for each pressed face; the plate from ${TRAY_DIR}
   (tools/art/padtray.mjs) and its leather inside in the reference's units
   (920 x 280): game/padSkin.js checks the wells against it; \`well\`, the
   tray's own well, drawn \`k\` a face's size, its ring \`ring\` round it. */
export const PAD_ART2 = ${JSON.stringify(meta)};
export const PAD_ART2_BYTES = ${total};
`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
