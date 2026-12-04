#!/usr/bin/env node
/* ═══ v2.3.7096 (card ART, part 11): THE OWNER'S FORGE STALL INTO THE STALL TOWN ═══
 *
 *   node tools/art/forge-stall.mjs <his picture.png> [--dir public/sprites/props]
 *
 * His picture (docs/plan/census/ART-forge-stall.md's prompt): TWO things on
 * flat magenta, side by side and not touching: the open forge stall on the
 * left, its hanging banner on the right.  The stall town draws them
 * (src/game/stallTown.js STALL_ART, rendering/stallArt.js) at
 *   stall-forge.png          160 game px wide, its height from its shape;
 *   stall-forge-banner.png   40 game px long, hung under the awning's beam;
 * both at 2 px a game px.  Through the art law's road (public/tools/style/
 * process.js, in Chromium, the Object Studio's own modules): the magenta
 * keyed out (keyOut), the two found (objectsIn) and cut whole (cropObject),
 * the left one the stall and the right one the banner, each resized to its
 * size, the alpha made hard (hardenAndMap), its colours cut to 256 at most
 * (reduceColours), written as a palette PNG with its clear colour
 * (encodePalettePng), over the stand-ins (tools/art/forge-stall-standin.py)
 * at the same paths.  Nothing hand-edited.  Prints where the stall's awning
 * beam was found to be NOT measured: set STALL_ART's `beam` by eye on the
 * preview if the banner hangs off the beam.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const IN = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--dir');
if (!IN) { console.error('usage: node tools/art/forge-stall.mjs <picture.png> [--dir public/sprites/props]'); process.exit(2); }
const DIR = path.resolve(arg('--dir', path.join(ROOT, 'public/sprites/props')));
const PX = 2;                       /* picture px a game px */
const STALL_W = 160 * PX;           /* stallTown.js STALL_ART forge w */
const BANNER_H = 40 * PX;           /* ...its banner's h */
const PUB = path.join(ROOT, 'public');

const TYPES = { '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>forge</title>'); return; }
  if (u === '/__in.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(fs.readFileSync(path.resolve(IN))); return; }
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
  await page.goto(base + '/');
  const got = await page.evaluate(async ({ STALL_W, BANNER_H }) => {
    const P = await import('/tools/style/process.js');
    const { encodePalettePng } = await import('/tools/world/core/png8.js');
    const src = await P.blobToCanvas(await (await fetch('/__in.png')).blob(), 2400);
    const k = P.keyOut(src);
    const found = P.objectsIn(k.canvas, 2);
    const boxes = found.boxes.slice().sort((a, b) => a.x - b.x);
    if (boxes.length < 2) return { error: `found ${boxes.length} thing(s), not 2: the stall on the left and the banner on its own to the right, on flat magenta` };
    /* the banner is the rightmost thing; the stall everything to its left
       together (a picture whose stall falls into a few apart pieces -- its
       fire, a hanging tool -- still comes in whole) */
    const banner = boxes[boxes.length - 1], rest = boxes.slice(0, -1);
    const x0 = Math.min(...rest.map((b) => b.x)), y0 = Math.min(...rest.map((b) => b.y));
    const x1 = Math.max(...rest.map((b) => b.x + b.w)), y1 = Math.max(...rest.map((b) => b.y + b.h));
    const stallBox = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    if (x1 > banner.x) return { error: 'the banner is not apart from the stall, on its right: ask for it on its own to the right, not touching' };
    const out = { pieces: boxes.length };
    for (const [name, b, size] of [['stall', stallBox, { w: STALL_W }], ['banner', banner, { h: BANNER_H }]]) {
      const c = b === banner ? P.cropObject(k.canvas, found, b) : P.trim(P.cropTo(k.canvas, b));
      const f = size.w ? size.w / c.width : size.h / c.height;
      const r = P.resize(c, Math.max(1, Math.round(c.width * f)), Math.max(1, Math.round(c.height * f)), true);
      P.hardenAndMap(r, null);
      const cut = P.reduceColours(r, 256);
      const px = cut.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cut.width, cut.height);
      const bytes = await encodePalettePng(px.data, cut.width, cut.height, { clear: true });
      out[name] = { w: cut.width, h: cut.height, colours: P.countColours(cut), bytes: bytes ? Array.from(bytes) : null };
    }
    return { keyed: k.keyed, ...out };
  }, { STALL_W, BANNER_H });
  if (got.error || !got.stall || !got.stall.bytes || !got.banner.bytes) { console.error(got.error || 'could not write the PNGs'); process.exit(1); }
  fs.writeFileSync(path.join(DIR, 'stall-forge.png'), Buffer.from(got.stall.bytes));
  fs.writeFileSync(path.join(DIR, 'stall-forge-banner.png'), Buffer.from(got.banner.bytes));
  for (const n of ['stall', 'banner']) delete got[n].bytes;
  console.log(JSON.stringify({ dir: path.relative(ROOT, DIR), ...got }));
} finally {
  await browser.close();
  server.close();
}
