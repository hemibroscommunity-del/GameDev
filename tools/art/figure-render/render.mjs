#!/usr/bin/env node
/* === v2.3.7165: THE FIGURE RENDER (card ART) ===
   docs/CHARACTER-REMAKE-PLAN.md part 3 (A4, A5).  A 3D figure with a
   skeleton (GLB or FBX, from the owner's web 3D tool) in; the game's frames
   out: every motion in the five facings, 128 px cells, the outline, one
   palette of 256 for the whole figure, a normal pass, the points of every
   frame, and a contact sheet.  The work is ./page.js, in Playwright's
   Chromium (three.js from node_modules; WebGL on SwiftShader, no graphics
   chip needed).  Nothing the game loads is written: --out is a folder of its
   own (the lay-in is a later job, one motion a PR).

     node tools/art/figure-render/render.mjs --model him.glb --out /tmp/x
     node tools/art/figure-render/render.mjs --standin --out /tmp/x
          (a stick figure with a run, made and rendered: the road proved)
     node tools/art/figure-render/render.mjs --views docs/design/owner-2026-12-08-mannequin --out /tmp/x
          (his figure BUILT from his four views by ./build.js, saved as
          figure.glb beside the frames, then rendered)
     node tools/art/figure-render/render.mjs --views <folder> --motion run.bvh --out /tmp/x
          (the same figure, running a real runner's recorded run in place
          of the one made by hand: ./mocap.js; --push 1.3 swings every
          bone 30% further than the runner did)

   Options: --frames 12 (a motion; the plan's cap), --pitch 20 (degrees the
   camera looks down; matched to today's frames by eye on the proof),
   --yaw 0 (degrees, when a tool exports him facing away), --clip run (only
   motions whose name holds it), --height 94 --feet 110 --cx 64 --cell 128
   (today's bro), --jump 0.06 (the depth step that draws an inner line;
   0 for none), --keep-root (keep the motion's own travel; by default he
   runs on the spot), --no-normals. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

function args(argv) {
  const a = { frames: 12, pitch: 20, yaw: 0, clip: '', height: 94, feet: 110, cx: 64, cell: 128, jump: 0.06, inPlace: true, normals: true };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const val = () => argv[++i];
    if (k === '--model') a.model = val();
    else if (k === '--out') a.out = val();
    else if (k === '--standin') a.standin = true;
    else if (k === '--views') a.views = val();
    else if (k === '--motion') a.motion = val();
    else if (k === '--push') a.push = Number(val());
    else if (k === '--clip') a.clip = val();
    else if (k === '--keep-root') a.inPlace = false;
    else if (k === '--no-normals') a.normals = false;
    else if (['--frames', '--pitch', '--yaw', '--height', '--feet', '--cx', '--cell', '--jump'].includes(k)) a[k.slice(2)] = Number(val());
    else throw new Error(`unknown option ${k}`);
  }
  if (!a.out || (!a.model && !a.standin && !a.views)) throw new Error('give --out and one of --model <file>, --views <folder>, --standin');
  return a;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
function serve(modelPath, viewsDir) {
  const roots = { '/three/': path.join(repo, 'node_modules/three/'), '/style/': path.join(repo, 'public/tools/style/') };
  if (viewsDir) roots['/views/'] = path.resolve(viewsDir) + path.sep;
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/favicon.ico') { res.writeHead(204); return res.end(); }
    let file = null;
    if (url === '/' || url === '/page.html') file = path.join(here, 'page.html');
    else if (url === '/page.js') file = path.join(here, 'page.js');
    else if (url === '/build.js') file = path.join(here, 'build.js');
    else if (url === '/mocap.js') file = path.join(here, 'mocap.js');
    else if (url.startsWith('/model/') && modelPath) file = modelPath;
    else for (const [pre, dir] of Object.entries(roots)) if (url.startsWith(pre)) {
      const f = path.join(dir, url.slice(pre.length));
      if (f.startsWith(dir)) file = f;
    }
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function main() {
  const a = args(process.argv.slice(2));
  fs.mkdirSync(a.out, { recursive: true });
  let modelPath = a.model ? path.resolve(a.model) : path.join(a.out, a.views ? 'figure.glb' : 'standin.glb');
  const server = await serve(modelPath, a.views);
  const base = `http://127.0.0.1:${server.address().port}`;
  /* the sandbox's pinned Chromium when it exists (as tools/qa/mp/harness.mjs
     launch(), v2.3.1729), Playwright's own otherwise; BT_CHROMIUM overrides */
  const pinned = process.env.BT_CHROMIUM || '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(pinned) ? { executablePath: pinned } : {});
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('page:', m.text()); });
    await page.goto(`${base}/page.html`);
    await page.waitForFunction(() => window.__figureReady, null, { timeout: 60000 });
    if (a.standin) {
      const b64 = await page.evaluate(() => window.buildStandin());
      fs.writeFileSync(modelPath, Buffer.from(b64, 'base64'));
      console.log(`stand-in written: ${modelPath}`);
    }
    if (a.views) {
      const views = ['front', 'side', 'back'].map((v) => fs.readdirSync(a.views).find((f) => f.endsWith(`-${v}.png`) && !f.includes(`other-`)));   // his right side, never the flipped other side
      if (views.some((f) => !f)) throw new Error(`${a.views} needs a *-front.png, *-side.png and *-back.png`);
      const motion = a.motion ? fs.readFileSync(a.motion, 'utf8') : null;
      const b = await page.evaluate(async ([front, side, back, m, push]) => (await import('/build.js')).buildFromViews({ front, side, back, motion: m, push }),
        [...views.map((f) => `/views/${f}`), motion, a.push || 1]);
      fs.writeFileSync(modelPath, Buffer.from(b.glb, 'base64'));
      fs.writeFileSync(path.join(a.out, 'landmarks.json'), JSON.stringify({ ...b.landmarks, strideOverHeight: b.strideOverHeight, landings: b.landings, motion: b.motion }, null, 2));
      console.log(`figure built from ${a.views}: ${modelPath} (${b.vertices} corners; a stride ${b.strideOverHeight} of his height; the run: ${JSON.stringify(b.motion)})`);
      console.log(`landmarks: ${Object.entries(b.landmarks).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    }
    const opts = { ...a, model: `/model/${path.basename(modelPath)}` };
    delete opts.out; delete opts.standin; delete opts.motion; delete opts.push;
    const t0 = Date.now();
    const r = await page.evaluate((o) => window.renderFigure(o), opts);
    for (const [name, url] of Object.entries(r.files)) fs.writeFileSync(path.join(a.out, name), Buffer.from(url.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(a.out, 'points.json'), JSON.stringify(r.points));
    fs.writeFileSync(path.join(a.out, 'report.json'), JSON.stringify(r.report, null, 2));
    const m = r.report;
    console.log(`motions: ${m.motions.map((x) => `${x.name} (${x.frames} frames)`).join(', ')}`);
    console.log(`bones: ${m.boneCount}; found ${Object.entries(m.bones).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
    console.log(`colours: ${m.colours}${m.exact ? ' (fitted as drawn)' : `, cut error ${m.cutError.toFixed(4)}`}; ${Object.keys(r.files).length} files in ${a.out} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
