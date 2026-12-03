#!/usr/bin/env node
/* ═══ v2.3.7090 (card ART, part 7, job 2): THE OWNER'S TUFT SHEET INTO THE GAME'S CELLS ═══
 *
 *   node tools/art/tuft-sheet.mjs <his picture.png> [--out public/world/trial/grass-tufts-standin.png]
 *
 * The owner's painted tufts of grass (`?grasstufts=1`, src/rendering/
 * grassTufts.js) come as one ChatGPT picture: six big tufts in ONE row on
 * flat magenta, their feet on one level line, no lean (the deliberation's
 * docs/plan/census/ART-brotown-evenings.md asks for exactly that).  The
 * game reads six cells of CELL_W x CELL_H side by side, each tuft's foot at
 * its cell's bottom middle.  This cuts his picture into them through the
 * art law's road (public/tools/style/process.js, in Chromium, the same
 * modules the Object Studio uses): the magenta keyed out (keyOut), the six
 * tufts found (objectsIn) and cut whole (cropObject), all six scaled by ONE
 * factor so their sizes stay his (the tallest fills the cell's height or the
 * widest its width), each set on its cell's bottom line, the alpha made hard,
 * the colours cut to 256 at most (reduceColours), written as a palette PNG
 * with its clear colour (encodePalettePng).  Nothing hand-edited.  It
 * replaces the stand-in at the same path by default, so the game needs no
 * change.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const IN = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
if (!IN) { console.error('usage: node tools/art/tuft-sheet.mjs <picture.png> [--out file.png]'); process.exit(2); }
const OUT = path.resolve(arg('--out', path.join(ROOT, 'public/world/trial/grass-tufts-standin.png')));
const CELL_W = 64, CELL_H = 56, KINDS = 6;   /* grassTufts.js's cells */
const PUB = path.join(ROOT, 'public');

const TYPES = { '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>tufts</title>'); return; }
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
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  await page.goto(base + '/');
  const got = await page.evaluate(async ({ CELL_W, CELL_H, KINDS }) => {
    const P = await import('/tools/style/process.js');
    const { encodePalettePng } = await import('/tools/world/core/png8.js');
    const src = await P.blobToCanvas(await (await fetch('/__in.png')).blob(), 2400);
    const k = P.keyOut(src);
    const found = P.objectsIn(k.canvas, KINDS);
    const boxes = found.boxes.slice().sort((a, b) => a.x - b.x);
    if (boxes.length !== KINDS) return { error: `found ${boxes.length} tufts, not ${KINDS}: one row of six on flat magenta, apart from each other` };
    const cuts = boxes.map((b) => P.cropObject(k.canvas, found, b));
    const f = Math.min(...cuts.map((c) => Math.min((CELL_H - 1) / c.height, (CELL_W - 2) / c.width)));
    const sheet = P.mk(CELL_W * KINDS, CELL_H);
    const g = sheet.getContext('2d');
    const sizes = [];
    cuts.forEach((c, i) => {
      const w = Math.max(1, Math.round(c.width * f)), h = Math.max(1, Math.round(c.height * f));
      const r = P.resize(c, w, h, true);
      g.drawImage(r, i * CELL_W + Math.round((CELL_W - w) / 2), CELL_H - h);
      sizes.push([w, h]);
    });
    P.hardenAndMap(sheet, null);
    const cut = P.reduceColours(sheet, 256);
    const px = cut.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cut.width, cut.height);
    const bytes = await encodePalettePng(px.data, cut.width, cut.height, { clear: true });
    return { keyed: k.keyed, scale: +f.toFixed(3), sizes, colours: P.countColours(cut), bytes: bytes ? Array.from(bytes) : null };
  }, { CELL_W, CELL_H, KINDS });
  if (got.error || !got.bytes) { console.error(got.error || 'could not write the PNG'); process.exit(1); }
  fs.writeFileSync(OUT, Buffer.from(got.bytes));
  delete got.bytes;
  console.log(JSON.stringify({ out: path.relative(ROOT, OUT), ...got }));
} finally {
  await browser.close();
  server.close();
}
