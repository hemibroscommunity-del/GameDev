#!/usr/bin/env node
/* v2.3.7170: pack the original hit poses into Step 12's roomier reference.
   Run from the repo root with Node 22+ and ImageMagick 7. --check compares
   the five JPEGs, --layout prints each translation for the return trip.
   The game's six-frame strip and its pose coordinates stay unchanged. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { FACINGS } from '../../../src/rendering/newBroHit.js';

const CELL_W = 800, CELL_H = 1200, COLS = 3, ROWS = 2;
const W = CELL_W * COLS, H = CELL_H * ROWS;
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 24 << 20 });

function poses(rgba, w, h) {
  // Each original silhouette occupies its own range of columns. The
  // narrowest gap (east 5 to 6) is three pixels. Equal slices cut limbs.
  const boxes = [];
  let box = null;
  for (let x = 0; x < w; x++) {
    let top = h, bottom = -1;
    for (let y = 0; y < h; y++) {
      if (rgba[4 * (y * w + x) + 3] <= 127) continue;
      top = Math.min(top, y);
      bottom = y;
    }
    if (bottom < 0) { box = null; continue; }
    if (!box) {
      box = { x0: x, x1: x, y0: top, y1: bottom };
      boxes.push(box);
    }
    box.x1 = x;
    box.y0 = Math.min(box.y0, top);
    box.y1 = Math.max(box.y1, bottom);
  }
  if (boxes.length !== ROWS * COLS) throw Error('Expected six separate poses, found ' + boxes.length);
  // One baseline within each row. Translate only, preserving every pose's
  // original height (especially the crouch and recoil) and soft edges.
  const tallest = Math.max(...boxes.map(b => b.y1 - b.y0 + 1));
  const baseline = Math.floor((CELL_H + tallest) / 2);
  return boxes.map(({ x0, x1, y0, y1 }, i) => {
    const pad = Math.floor((CELL_W - (x1 - x0 + 1)) / 2);
    if (pad < 128 || baseline - tallest < 100) throw Error('Insufficient armour clearance at pose ' + (i + 1));
    const dx = (i % COLS) * CELL_W + pad - x0;
    const dy = Math.floor(i / COLS) * CELL_H + baseline - y1 - 1;
    const left = i ? Math.ceil((boxes[i - 1].x1 + x0) / 2) : 0;
    const right = i + 1 === boxes.length ? w : Math.ceil((x1 + boxes[i + 1].x0) / 2);
    return { dx, dy, left, right };
  });
}

const layout = {};
for (const dir of FACINGS) {
  const src = 'docs/design/owner-2026-12-08-mannequin/hit-' + dir + '-gemini.png';
  const [w, h] = magick(['identify', '-format', '%w %h', src]).toString().split(' ').map(Number);
  const rgba = magick([src, '-depth', '8', 'rgba:-']);
  const frames = layout[dir] = poses(rgba, w, h);
  if (process.argv.includes('--layout')) continue;
  const rgb = Buffer.alloc(W * H * 3, 255);
  for (const [i, { dx, dy, left, right }] of frames.entries()) {
    for (let y = 0; y < h; y++) for (let x = left; x < right; x++) {
      const p = 4 * (y * w + x), a = rgba[p + 3];
      if (!a) continue;
      const u = x + dx, v = y + dy;
      if (Math.floor(u / CELL_W) !== i % COLS || Math.floor(v / CELL_H) !== Math.floor(i / COLS))
        throw Error(dir + ' crosses cell ' + (i + 1));
      const q = 3 * (v * W + u);
      for (let c = 0; c < 3; c++) rgb[q + c] = 255 - Math.round((255 - rgba[p + c]) * a / 255);
    }
  }
  const jpg = magick(['-size', W + 'x' + H, '-depth', '8', 'rgb:-', '-sampling-factor', '4:4:4',
    '-quality', '94', '-strip', 'jpeg:-'], rgb);
  const dest = 'public/tools/mannequin/hit-grid-' + dir + '.jpg';
  if (process.argv.includes('--check')) {
    if (!readFileSync(dest).equals(jpg)) throw Error('Stale ' + dest);
  } else writeFileSync(dest, jpg);
  console.log(dest, jpg.length);
}
if (process.argv.includes('--layout')) console.log(JSON.stringify({ width: W, height: H, frames: layout }, null, 2));
