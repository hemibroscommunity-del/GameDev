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
 *   housing.png  ONE plate, black pebbled leather in a brushed grey rim: a
 *                tall round lobe at the left, a low flat dip, a taller block
 *                at the right (the same three parts as the steel shell);
 *   buttons.png  24 round buttons, 3 rows of 8, in PAIRS: the left of a pair
 *                UP, the right the same button PRESSED (BOXES below).
 * Cut into the steel set's OWN NAMES and SIZES (tools/art/cut-pad.mjs
 * PIECES: 2 px a CSS px at the biggest the game draws, the owner's 430 px
 * phone), so nothing that lays the controller out moves, and a `-down` twin
 * for every piece a press shows (PRESSED).  The steel's other helpers do the
 * rest: crop (a disc by its circle), glyph (a weapon lifted off its red face,
 * the weapon wells' icons), dim (the sword greyed: Attack unavailable).
 *
 * THE PLATE is drawn into the reference's 920 x 280 (padSkin.js REF) in SIX
 * horizontal pieces, each its own scale (HOUSING_KNOTS): the left lobe's top
 * over the stick's centre (118), the dip's flat from 255 to 505 (the steel's
 * cuts at 260 and 500 sit inside it: a stretched rail never smears a
 * shoulder), the right block's shoulder to 605, its flat top to 870, its
 * corner.  The owner's lobe, shoulder and corner are rounder than the
 * steel's for their height, so the lobe is drawn about 0.8 as wide as tall,
 * the shoulder and the corner a little narrower too: what gave way so that
 * no control moves (padart.test 4: every well inside it at every screen).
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
import { PIECES as STEEL, crop, glyph, dim, inside } from './cut-pad.mjs';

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

/* the plate: [reference x, the owner's picture's x] for each knot, and the
   rows of its top and bottom edges (its own alpha) */
export const HOUSING_KNOTS = Object.freeze([[0, 20], [118, 320], [255, 660], [505, 1240], [605, 1500], [870, 2000], [920, 2157]]);
const HOUSING_ROWS = [61, 633];

function button(sheet, key, down, share) {
  const [r, c] = BUTTONS[key];
  const b = COL_BOXES[r][c + (down ? 1 : 0)];
  const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
  const side = Math.round(SIDE * (share || 1));
  return crop(sheet, [Math.round(cx - side / 2), Math.round(cy - side / 2), side, side], true);
}

function plate(src, W, H) {
  const out = new Uint8Array(W * H * 4);
  const [y0, y1] = HOUSING_ROWS;
  let X = 0;
  for (let k = 1; k < HOUSING_KNOTS.length; k++) {
    const [r0, s0] = HOUSING_KNOTS[k - 1], [r1, s1] = HOUSING_KNOTS[k];
    const X1 = k === HOUSING_KNOTS.length - 1 ? W : Math.round(r1 * W / 920);
    const part = crop(src, [s0, y0, s1 - s0, y1 - y0], false);
    const sc = scaleArea(part, X1 - X, H);
    for (let y = 0; y < H; y++) out.set(sc.d.subarray(y * sc.w * 4, (y + 1) * sc.w * 4), (y * W + X) * 4);
    X = X1;
  }
  return { w: W, h: H, d: out };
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

/** the leather's inside, for cut-pad's inside(): it reads the steel's NAVY;
 *  the leather is near black, so it is tinted a hair blue for the measure
 *  only (the picture written is the owner's) */
function forMeasure(pic) {
  const d = new Uint8Array(pic.d);
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(d[i], d[i + 1], d[i + 2]);
    if (m < 75) d[i + 2] = Math.min(119, Math.max(d[i], d[i + 2]));
  }
  return { w: pic.w, h: pic.h, d };
}

async function main(argv) {
  const dry = argv.includes('--dry');
  const at = argv.indexOf('--png');
  const pngDir = at >= 0 ? argv[at + 1] : null;
  const sheet = readRgba(path.join(REPO, SRC_DIR, 'buttons.png'));
  const shell = readRgba(path.join(REPO, SRC_DIR, 'housing.png'));
  const outDir = path.join(REPO, OUT_DIR);
  if (!dry) fs.mkdirSync(outDir, { recursive: true });
  const meta = Object.create(null);
  let total = 0;
  const names = [];
  for (const n of Object.keys(STEEL)) { names.push(n); if (PRESSED.includes(n)) names.push(n + '-down'); }
  for (const name of names) {
    const down = name.endsWith('-down'), base = down ? name.slice(0, -5) : name;
    const [rw, rh] = STEEL[base];
    let W = Math.round(rw * K), H = Math.round(rh * K), pic;
    if (base === 'housing') pic = plate(shell, W, H);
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
    if (base === 'housing') row.inside = inside(forMeasure(pic), rw, rh);
    meta[name] = row;
    console.log(`${name}: ${W}x${H}, ${r.n} colours, ${png.length} bytes`);
    if (!dry) fs.writeFileSync(path.join(outDir, name + '.png'), png);
    if (pngDir) fs.writeFileSync(path.join(pngDir, name + '.png'), png);
  }
  console.log(`total ${total} bytes`);
  if (dry) return;
  fs.writeFileSync(path.join(REPO, DATA_OUT), `/* GENERATED by tools/art/cut-padart.mjs (v2.3.6941, card OG part 21): never by hand.
   The owner's controller of 2026-12-02 (public/ui/padart/<name>.png), cut from
   ${SRC_DIR}: the steel set's names and sizes (src/data/padArt.js), a
   \`-down\` twin for each pressed face, and the plate's dark inside in the
   reference's units (920 x 280): game/padSkin.js checks the wells against it. */
export const PAD_ART2 = ${JSON.stringify(meta)};
export const PAD_ART2_BYTES = ${total};
`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
