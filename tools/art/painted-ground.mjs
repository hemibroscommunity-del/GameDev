#!/usr/bin/env node
/* ═══ v2.3.7090 (card ART, part 7): THE OWNER'S PAINTED MEADOW GRASS, BY THE STUDIO'S OWN ROAD ═══
 *
 *   node tools/art/painted-ground.mjs [--in <picture>] [--out <png>]
 *
 * The owner, 2026-12-03, painted the commons' ground (the brief "short green
 * grass with a few small wildflowers", plan.js commons) in ChatGPT with a
 * painted style paragraph, to judge the world's look IN THE GAME beside
 * today's: *"Here's the result"*.  The art law: every picture goes through
 * public/tools/style/process.js.  This runs EXACTLY the Ground Studio's road
 * (public/tools/ground/app.js) in Chromium, the same modules served from
 * public/:
 *
 *   prepare      blobToCanvas (1600 px at most), squared from the middle,
 *                seamless (the hard cut, v2.3.2953), resize to the 1024 px
 *                tile (PIXEL.groundTile), smoothed;
 *   finalize     the pair's ONE palette of 96 (process.js pairPalette,
 *                PIXEL.groundPairColours, v2.3.7085) -- the one picture
 *                stands for both versions, so no old colours are kept
 *                (`fixed` null: both made again) -- then hardenAndMap (every
 *                pixel onto it, the stray ones cleaned);
 *   Download all encodePalettePng, the game's file (one byte a pixel).
 *
 * Writes public/world/ground/commons-painted-A.png by default (the game's
 * ground worker reads it only under `?paintedground=1`: ground-worker.js
 * PAINTED) and prints the measurements as JSON.  Nothing hand-edited.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const IN = path.resolve(arg('--in', path.join(ROOT, 'docs/design/owner-2026-12-03-painted-ground/meadow-grass-painted.png')));
const OUT = path.resolve(arg('--out', path.join(ROOT, 'public/world/ground/commons-painted-A.png')));
const PUB = path.join(ROOT, 'public');

const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>road</title>'); return; }
  if (u === '/__in.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(fs.readFileSync(IN)); return; }
  const f = path.join(PUB, path.normalize(u));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
/* this box's preinstalled browser when the repository's own Playwright looks for another build */
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  await page.goto(base + '/');
  const got = await page.evaluate(async () => {
    const P = await import('/tools/style/process.js');
    const { PIXEL } = await import('/tools/style/bible.js');
    const { encodePalettePng } = await import('/tools/world/core/png8.js');
    const TILE = PIXEL.groundTile, PAIR = PIXEL.groundPairColours;
    const blob = await (await fetch('/__in.png')).blob();
    /* app.js prepare(), word for word */
    const src = await P.blobToCanvas(blob, 1600);
    const n = Math.min(src.width, src.height);
    const sq = P.mk(n, n);
    sq.getContext('2d').drawImage(src, (src.width - n) / 2, (src.height - n) / 2, n, n, 0, 0, n, n);
    const seam = P.seamless(sq);
    const prep = P.resize(seam, TILE, TILE, true);
    /* app.js keepPrep(): the tile kept as a PNG, read back in finalize() */
    const png = await new Promise((res) => prep.toBlob(res, 'image/png'));
    const c = await P.blobToCanvas(png, TILE);
    const g = c.getContext('2d', { willReadFrequently: true });
    const before = g.getImageData(0, 0, c.width, c.height).data;
    /* app.js pairPalettesFor(): both versions made again, nothing fixed */
    const pal = P.pairPalette([{ d: before, w: c.width, h: c.height }], PAIR, null);
    P.hardenAndMap(c, pal);
    const px = g.getImageData(0, 0, c.width, c.height);
    const bytes = await encodePalettePng(px.data, c.width, c.height);
    const used = P.coloursOf(px.data, 256);
    /* how far the cut moved the picture (mean RGB distance a pixel) */
    let moved = 0;
    for (let i = 0; i < px.data.length; i += 4) {
      const dr = px.data[i] - before[i], dg = px.data[i + 1] - before[i + 1], db = px.data[i + 2] - before[i + 2];
      moved += Math.sqrt(dr * dr + dg * dg + db * db);
    }
    return {
      inW: src.width, inH: src.height, seamW: seam.width, overlapPx: src.width - seam.width,
      tile: TILE, palette: pal.length, used: used ? used.length : null,
      meanMove: +(moved / (px.data.length / 4)).toFixed(2),
      bytes: Array.from(bytes),
    };
  });
  const bytes = Buffer.from(got.bytes);
  delete got.bytes;
  fs.writeFileSync(OUT, bytes);
  console.log(JSON.stringify({ out: path.relative(ROOT, OUT), fileKB: Math.round(bytes.length / 1024), ...got }, null, 1));
} finally {
  await browser.close();
  server.close();
}
