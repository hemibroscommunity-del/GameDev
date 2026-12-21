/* Generate the per-metal inventory icons (v2.3.1760).
 *
 *   node tools/gear/make-metal-icons.mjs
 *   node tools/gear/make-metal-icons.mjs --upper  (titanium to Worldbreaker)
 *
 * The WORLD costs nothing per metal — a sprite tint is a multiply inside the
 * batcher (src/rendering/traits/materialTints.js).  Icons are the one place
 * that does not hold: they are <img> tags in React, and a CSS filter cannot
 * express a per-channel multiply, so each metal needs a real file.
 *
 * This script IS that step, so it is one command rather than something someone
 * did by hand in an image editor and cannot reproduce.  It reads the metals
 * straight out of materialTints.js — the same table the renderer uses — and
 * applies the SAME multiply, which is what keeps the icon in the bag and the
 * figure on screen the same metal.  Add a row to MATERIALS, run this, done.
 *
 * Rendering happens in the headless Chromium the QA harness already uses,
 * because there is no image library in this sandbox and Chromium's canvas is
 * the same one the game recolours with.
 */
import { chromium } from 'playwright-core';
import { MATERIALS } from '../../src/rendering/traits/materialTints.js';
import { spawnSync } from 'node:child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PUB = path.join(ROOT, 'public');

/* The pieces that come in metals, and the icon each borrows from.  A weapon
 * whose art is not near-neutral must NOT be listed here — the tint would fight
 * the art's own colour (see the note in materialTints.js). */
const ALL_SOURCES = [
  { key: 'chest-plate', src: 'icons/items/chest-plate.webp' },
  { key: 'greaves', src: 'icons/items/greaves.webp' },
  { key: 'great-sword', src: 'icons/items/great-sword.webp' },
  { key: 'sword', src: 'icons/items/sword.webp' },
];
/* v2.3.3526: `--only greaves,chest-plate` makes those pieces' metals alone --
   the owner's new leg and chest pictures (tools/ui/cut-owner-icons.py) -- and
   leaves the swords' files untouched rather than re-encoding them */
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > 0 ? new Set((process.argv[onlyAt + 1] || '').split(',').filter(Boolean)) : null;
const SOURCES = ONLY ? ALL_SOURCES.filter((s) => ONLY.has(s.key)) : ALL_SOURCES;
if (ONLY && SOURCES.length !== ONLY.size) {
  console.error(`--only: no such piece in ${[...ONLY].filter((k) => !ALL_SOURCES.some((s) => s.key === k)).join(', ')}`);
  process.exit(2);
}

const upperOnly = process.argv.includes('--upper');
const legacyMetals = new Set(['steel', 'copper', 'iron', 'blacksteel']);

const PAGE = `<!doctype html><meta charset="utf-8"><body><script>
window.__tint = (src, tint, trim) => new Promise((res) => {
  const img = new Image();
  img.onerror = () => res(null);
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, cv.width, cv.height); const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] === 0) continue;
      // v2.3.7470. The source has a warm grip, piping and belt on a
      // neutral plate or blade. Blend at the boundary to keep this trim
      // gold, and let the brightest specular highlights catch white.
      let keep = 0;
      if (trim) {
        const r = p[i], g = p[i + 1], b = p[i + 2];
        const gold = (r - b - 0.17 * r) / Math.max(12, 0.23 * r);
        const glint = (Math.min(r, g, b) - 213) / 52;
        keep = Math.max(0, Math.min(1, Math.max(gold, glint)));
      }
      for (let c = 0; c < 3; c++) {
        const base = p[i + c];
        p[i + c] = Math.round(base * tint[c] / 255 * (1 - keep) + base * keep);
      }
    }
    c.putImageData(d, 0, 0);
    res({ w: cv.width, h: cv.height, png: cv.toDataURL('image/png') });
  };
  img.src = src;
});
</script></body>`;

const TYPES = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__gen.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE); }
  fs.readFile(path.join(PUB, url), (e, b) => {
    if (e) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(url)] || 'application/octet-stream' });
    res.end(b);
  });
});
await new Promise((r) => srv.listen(4271, r));

const browser = await chromium.launch({ executablePath: process.env.BT_CHROMIUM || '/opt/pw-browsers/chromium' });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:4271/__gen.html');

let wrote = 0, skipped = 0;
const written = [];   /* v2.3.3526: the PNGs this run wrote, and only they, go to the WebP step */
for (const { id: mat, tint: packed } of Object.values(MATERIALS)) {
  const trim = !legacyMetals.has(mat);
  if (upperOnly && !trim) continue;
  const tint = [packed >> 16, (packed >> 8) & 255, packed & 255];
  /* 'steel' is the art as drawn — a white multiply is a no-op, and shipping a
     byte-identical copy under a second name is how two files drift apart. */
  if (tint[0] === 255 && tint[1] === 255 && tint[2] === 255) { skipped++; continue; }
  for (const s of SOURCES) {
    const got = await page.evaluate(([src, t, trim]) => window.__tint(src, t, trim), ['/' + s.src, tint, trim]);
    if (!got) { console.log(`  MISSING SOURCE  ${s.src}`); continue; }
    /* v2.3.2068: still a PNG at this step — canvas.toDataURL('image/webp')
       is LOSSY, and these icons ship lossless.  The convert pass below turns
       every one of them into the .webp that metalIconPath now asks for; the
       PNG is an intermediate, not the shipped file. */
    const out = path.join(PUB, 'icons/items', `${s.key}-${mat}.png`);
    fs.writeFileSync(out, Buffer.from(got.png.split(',')[1], 'base64'));
    written.push(out);
    console.log(`  wrote ${path.relative(PUB, out)}  (${got.w}x${got.h}, tint ${tint.join(',')})`);
    wrote++;
  }
}
console.log(`${wrote} icon(s) written, ${skipped} native metal(s) skipped`);
await browser.close();
srv.close();

/* v2.3.2068: PNG -> lossless WebP, because metalIconPath() asks for .webp and
   the rule and the files are only allowed to agree.  Doing it HERE rather than
   leaving it to whoever adds the next metal is the whole point of the "add a
   row, run this, done" claim at the top of this file. */
if (wrote && process.env.BT_CONVERT) {
  // A machine with ImageMagick can encode lossless icons without Pillow.
  for (const file of written) {
    const output = file.replace(/\.png$/, '.webp');
    const r = spawnSync(process.env.BT_CONVERT, [file, '-define', 'webp:lossless=true', '-define', 'webp:method=6', output],
      { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('Could not encode ' + output);
    fs.unlinkSync(file);
  }
} else if (wrote) {
  /* v2.3.3526: ITS OWN FILES.  `--convert` alone converted -- and deleted --
     every .png under public/icons, the app icons (which must stay PNG), the
     badges and the stat icons included: 45 files, the first time the owner's
     new leg and chest pictures were run through here (tools/webp_icons.py). */
  const r = spawnSync('python3', [path.join(ROOT, 'tools/webp_icons.py'), '--convert', ...written],
    { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) {
    /* ═══ v2.3.2519: A CHROMIUM FALLBACK, BECAUSE THIS SANDBOX HAS NO NUMPY ═══
       webp_icons.py needs numpy + Pillow and neither is installed here (npm
       works; PyPI is firewalled -- CLAUDE.md).  Without a fallback this script
       cannot finish in this environment at all: the metal icons stay .png while
       metalIconPath() asks for .webp, which is a 404 on every one of them in
       the bag, and the failure is at the END of a long run so it is easy to
       walk away from.
       The fallback encodes through Chromium's canvas, which is not lossless --
       so it DECODES EVERY FILE BACK and refuses any whose opaque pixels drifted
       (measured on this set: worst opaque delta 0, with the only differences on
       the antialiased fringe, exactly the premultiplied-canvas artefact
       docs/TRAPS.md section 53 describes).  Python stays the preferred path and
       runs first; this only runs when it cannot. */
    console.log('  webp_icons.py unavailable — falling back to the Chromium encoder');
    const r2 = spawnSync('node', [path.join(ROOT, 'tools/gear/icons-to-webp.mjs'), ...written],
      { cwd: ROOT, stdio: 'inherit' });
    if (r2.status !== 0) {
      console.log('  !! webp conversion failed — the new icons are still .png and');
      console.log('     metalIconPath() will 404 on them.  Run tools/webp_icons.py --convert.');
      process.exitCode = 1;
    }
  }
}
