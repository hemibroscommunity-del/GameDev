#!/usr/bin/env node
/* ═══ v2.3.6930: THE FRAMED HUD'S PICTURE (card OG, part 9) ═══
 *
 *   node tools/art/cut-hudframe.mjs            write public/ui/hud/frame.png, src/data/hudFrameArt.js and layout.json
 *   node tools/art/cut-hudframe.mjs --dry      say what it would write
 *   node tools/art/cut-hudframe.mjs --png DIR  and a copy of the picture in DIR (to look at)
 *
 * The owner, 2026-12-01, with ONE picture: "Use this for the player HUD and
 * just fill the resource bars ... You don't have to use the new nameplate in
 * this sprite sheet use the old one".  The picture is kept byte for byte at
 * assets/icons-source/owner-2026-12-01-hudframe/sheet.png (1774 x 887, its
 * ground already see-through): on the LEFT the steel frame (a rounded window
 * for the face, three rounded slots under it for the bars), on the RIGHT a
 * gold-rimmed name plate, NOT cut (the owner's word: the game's old plate).
 * The steps (cut-hud.mjs's, the door the last HUD picture went through):
 *   1. DECODE the sheet (finish.mjs readRgba: no colour management).
 *   2. FOUND: the sheet's two objects by their own alpha (process.js
 *      objectBoxes, the style lab's finder); the frame is the left one, its
 *      box fitted to its pixels (alpha over half).
 *   3. KEYED and MEASURED: the window is see-through on the sheet already
 *      (its box: a flood of the clear pixels from its middle); each slot's
 *      navy is made see-through by a flood from its middle that stops at the
 *      slot's steel rim, so the face and the fills show UNDER the rim.  Each
 *      hole's box (and its corner's radius, from its top row) is written to
 *      the data the HUD reads: never typed by hand.
 *   4. SCALED to 2 px a CSS px (the art law), by area on premultiplied colour
 *      (cut-talk-pill.mjs scaleArea), the frame drawn FRAME_CSS_H tall: the
 *      height of v2.3.6923's face, name and bars (ogHud.js OG_HUD_H, 113),
 *      so its footprint is never larger than theirs (it is narrower: the
 *      sheet's frame is taller than wide).
 *   5. THE DOOR: 256 colours at most (quant256.js reduce256, the style
 *      pipeline's colour step), a palette PNG read back through the game's
 *      own reader (verifyPng), into public/ui/hud/.  controlsPreload.js warms
 *      it on the loading screen with the HUD's other pieces (PRELOADING IS LAW).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRgba, encodePng, verifyPng } from '../assets/finish.mjs';
import { reduce256 } from '../../public/tools/style/quant256.js';
import { objectBoxes } from '../../public/tools/style/process.js';
import { scaleArea } from '../ui/cut-talk-pill.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = 'assets/icons-source/owner-2026-12-01-hudframe/sheet.png';
export const LAYOUT = 'assets/icons-source/owner-2026-12-01-hudframe/layout.json';
export const OUT = 'public/ui/hud/frame.png';
export const DATA_OUT = 'src/data/hudFrameArt.js';
/* colours, under the law's 256 (cut-hud's number) */
export const COLOURS = 128;
/* the frame's height in CSS px (v2.3.6923's group: ogHud.js OG_HUD_H) */
export const FRAME_CSS_H = 112;

const solid = (d, i) => d[i + 3] > 128;
const clear = (d, i) => d[i + 3] < 128;
/** a slot's navy (the plate's dark blue; never the black line that edges the
 *  steel, nor the steel's grey and white) */
function navy(d, i) {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  return d[i + 3] > 128 && r < 40 && g < 90 && b < 110 && b >= 15 && b > r + 8;
}

/** a box fitted to its own pixels (alpha over half) */
function fit(s, b) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
    if (solid(s.d, (y * s.w + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** the frame cut out (nearly solid made solid, as cut-hud.mjs's crop) */
function crop(s, b) {
  const d = new Uint8Array(b.w * b.h * 4);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = ((b.y + y) * s.w + (b.x + x)) * 4, o = (y * b.w + x) * 4;
    d[o] = s.d[i]; d[o + 1] = s.d[i + 1]; d[o + 2] = s.d[i + 2];
    d[o + 3] = s.d[i + 3] >= 240 ? 255 : s.d[i + 3];
  }
  return { w: b.w, h: b.h, d };
}

/** a flood from (x, y) over the pixels `is` holds; `key` clears them.
 *  Its box, and each row's run [from, to] (for the corner's radius). */
function flood(p, x, y, is, key) {
  const { w, h, d } = p, seen = new Uint8Array(w * h), st = [y * w + x];
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
  const rows = new Map();
  while (st.length) {
    const k = st.pop();
    if (seen[k]) continue;
    seen[k] = 1;
    if (!is(d, k * 4)) continue;
    n++;
    if (key) d[k * 4 + 3] = 0;
    const X = k % w, Y = (k / w) | 0;
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    const r = rows.get(Y); if (!r) rows.set(Y, [X, X]); else { if (X < r[0]) r[0] = X; if (X > r[1]) r[1] = X; }
    if (X > 0) st.push(k - 1);
    if (X < w - 1) st.push(k + 1);
    if (Y > 0) st.push(k - w);
    if (Y < h - 1) st.push(k + w);
  }
  if (!n) throw new Error(`the flood at ${x},${y} found nothing`);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  /* the corner's radius: the rows from the top until a row spans the box */
  let r = 0;
  for (let yy = y0; yy <= y1 && r < bh / 2; yy++, r++) { const run = rows.get(yy); if (run && run[1] - run[0] + 1 >= bw - 1) break; }
  return { x: x0, y: y0, w: bw, h: bh, r, n };
}

/** steps 2 and 3: the frame found, its holes keyed and measured */
export function survey(s) {
  const found = objectBoxes(s.d, s.w, s.h, 2).boxes.map((b) => fit(s, b)).sort((a, b) => a.x - b.x);
  if (found.length !== 2) throw new Error(`the sheet: ${found.length} objects found, 2 wanted`);
  const frameBox = found[0];
  const p = crop(s, frameBox);
  /* the window: the clear pixels from the middle of the frame's upper part */
  const win = flood(p, p.w >> 1, Math.round(p.h * 0.3), clear, false);
  if (win.w < p.w * 0.6 || win.h < p.h * 0.3) throw new Error(`the window: ${win.w}x${win.h}, too small (no hole?)`);
  /* the slots: down the frame's middle column under the window, each run of
     navy that is a slot (a run from its rim to its rim); the plate's navy
     between them is outside every rim and never flooded */
  const cx = p.w >> 1;
  const slots = [];
  let y = win.y + win.h;
  while (y < p.h && slots.length < 3) {
    if (!navy(p.d, (y * p.w + cx) * 4)) { y++; continue; }
    let e = y; while (e < p.h && navy(p.d, (e * p.w + cx) * 4)) e++;
    const run = e - y;
    /* a slot's navy is closed by bright steel above and below it */
    const above = y > 0 && !navy(p.d, ((y - 1) * p.w + cx) * 4);
    if (run >= p.h * 0.03 && above) {
      const probe = flood({ w: p.w, h: p.h, d: p.d }, cx, y + (run >> 1), navy, false);
      /* a slot is wide and short; the plate's navy around the slots is not */
      if (probe.w > p.w * 0.6 && probe.h < p.h * 0.12) slots.push(flood(p, cx, y + (run >> 1), navy, true));
    }
    y = e + 1;
  }
  if (slots.length !== 3) throw new Error(`the slots: ${slots.length} found, 3 wanted`);
  return { frameBox, p, win, slots };
}

async function main(argv) {
  const dry = argv.includes('--dry');
  const at = argv.indexOf('--png');
  const pngDir = at >= 0 ? argv[at + 1] : null;
  const s = readRgba(path.join(REPO, SRC));
  const { frameBox, p, win, slots } = survey(s);
  /* K: CSS px a sheet px; the file 2 px a CSS px */
  const K = FRAME_CSS_H / p.h;
  const H = Math.round(FRAME_CSS_H * 2), W = Math.round(p.w * K * 2);
  const pic = scaleArea(p, W, H);
  const r = reduce256(pic.d, W, H, { max: COLOURS });
  const png = await encodePng(r.idx, r.pal, W, H);
  await verifyPng(png, r.idx, r.pal, W, H, 'frame');
  const css = (v) => Math.round(v * K * 10) / 10;
  const hole = (b) => ({ x: css(b.x), y: css(b.y), w: css(b.w), h: css(b.h), r: css(b.r) });
  const data = { w: W, h: H, bytes: png.length, css: { w: css(p.w), h: FRAME_CSS_H }, window: hole(win), slots: slots.map(hole) };
  console.log(`frame: ${p.w}x${p.h} -> ${W}x${H}, ${r.n} colours, ${png.length} bytes`);
  console.log(`the window ${JSON.stringify(data.window)}; the slots ${JSON.stringify(data.slots)} (CSS px)`);
  if (pngDir) fs.writeFileSync(path.join(pngDir, 'frame.png'), png);
  if (dry) return;
  fs.writeFileSync(path.join(REPO, OUT), png);
  fs.writeFileSync(path.join(REPO, LAYOUT), JSON.stringify({
    note: 'v2.3.6930: written by tools/art/cut-hudframe.mjs. The frame on sheet.png (px, fitted to its own alpha), its window and its three slots (px in the frame), K CSS px a sheet px.',
    frameBox, window: win, slots, K,
  }, null, 1) + '\n');
  fs.writeFileSync(path.join(REPO, DATA_OUT), `/* GENERATED by tools/art/cut-hudframe.mjs (v2.3.6930, card OG part 9): never by hand.
   The framed HUD's picture (public/ui/hud/frame.png), cut from the owner's
   sheet of 2026-12-01 (${SRC}): its size in file px (2 px a CSS px) and its
   bytes; css its size in CSS px; window (the face) and slots (HP, MP, EN, top
   to bottom) the see-through holes, CSS px from the frame's top left, each
   with its corner's radius.  game/hudFrame.js lays the HUD out by it. */
export const HUD_FRAME_ART = ${JSON.stringify(data)};
`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
