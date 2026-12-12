#!/usr/bin/env node
/* === v2.3.7165: ONE SWORD SWING, SEEN FROM THE FIVE FACINGS (card ART) ===
   The mannequin page's step 8 guide.  The owner: "The swing originally was
   in 3 directions.  I want it in all 8 directions."  Today's three swings
   (public/sprites/player/sword-<dir>.png) are three different swings, not
   one seen from three sides (facing you a diagonal cut, right an overhead
   lift and a thrust, away a sideways sweep), and the diagonals have none:
   copied, the cut would change as he turned.  So the guide is ONE swing,
   keyed here once, on a plain figure, and filmed from the game's five
   facings (south, south-west, east, north-east, north; the other three are
   their mirrors, as his run, standing and getting hit).

   The figure is posed by POINTS, not bones: each frame keys where the sword
   is (the top hand on its grip, the way its blade points), how far his
   shoulders and hips turn, and how low he sits; his arms reach the grip by
   two-bone IK (the top hand under the crossguard, the other below it), his
   legs reach their planted feet the same way.  Drawn as capsules between the
   points: his RIGHT arm and leg blue, his LEFT orange (./pose-guide.py's
   colours, which got Gemini to draw the run to the right frame by frame),
   his body grey, a nose and boots so his facing reads, the whole sword
   magenta (the key colour step 8's words ask for).

   He faces +Z (the viewer, at south) with +Y up, so his right is -X (the
   picture's left at south, as today's south swing raises the sword there).
   The cut: from over his right shoulder, down across his body to his left
   hip, and back to a guard.  The camera looks down PITCH degrees, as
   ./render.mjs's 20.

     node tools/art/figure-render/swing-guide.mjs [OUT_DIR]

   writes OUT_DIR (public/tools/mannequin by default: the page's picture 2)
   /swing-guide-<dir>.png, 8 frames in a row on white, each an 8-bit
   palette PNG of 256 colours (the asset door's bar; PIL's median cut, no
   dither: the figure is flat-shaded), and prints any frame where a hand fell
   short of the grip.  The page never makes them. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>
</head><body style="margin:0;background:#fff"><script type="module">
import * as THREE from 'three';
window.THREE = THREE; window.__ready = true;
</script></body></html>`;

/* The swing, in his body's space (feet at y 0, his height about 1): G the
   top hand on the grip, D the blade's direction (normalised in the page),
   twist the shoulders' turn about the upright in degrees (+ to his left;
   the hips turn half as far), sit how far his hips drop, lean his chest's
   tilt forward in degrees. */
const KEYS = [
  { G: [-0.10, 0.80, 0.14], D: [0.05, 1, -0.25], twist: -12, sit: 0.01, lean: 0 },    // 0 raised over his right shoulder
  { G: [-0.17, 0.92, 0.04], D: [-0.25, 0.55, -0.8], twist: -34, sit: 0.03, lean: -4 }, // 1 cocked: the blade back behind his shoulder
  { G: [-0.14, 0.88, 0.22], D: [-0.25, 0.85, 0.45], twist: -18, sit: 0.03, lean: 2 },  // 2 the cut begins: hands forward, blade swinging over
  { G: [-0.04, 0.70, 0.32], D: [0.72, 0.02, 0.7], twist: 4, sit: 0.05, lean: 10 },     // 3 the strike: the blade level, out in front and across
  { G: [0.06, 0.53, 0.30], D: [0.65, -0.45, 0.6], twist: 24, sit: 0.07, lean: 14 },    // 4 through, low across to his left
  { G: [0.15, 0.46, 0.18], D: [0.5, -0.62, -0.6], twist: 38, sit: 0.07, lean: 12 },    // 5 follow-through past his left hip
  { G: [0.06, 0.55, 0.24], D: [0.25, 0.4, 0.88], twist: 20, sit: 0.05, lean: 6 },      // 6 recovering, the blade rising
  { G: [-0.03, 0.58, 0.24], D: [0.04, 0.78, 0.62], twist: 2, sit: 0.03, lean: 2 },     // 7 back to a guard in front
];
/* the 256-colour palette PNG, in place */
const PALETTE = 'import sys\nfrom PIL import Image\nf = sys.argv[1]\nImage.open(f).convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)\n';
const FACINGS = { south: 0, southwest: -45, east: 90, northeast: 135, north: 180 };
const PITCH = 20;
const CELL_W = 330, CELL_H = 360, GAP = 20;
/* the view: about the point VIEW_Y up his body, so the sword's tip held
   high and his boots both fit, the same for every frame and facing */
const VIEW = { y: 0.55, left: -0.92, right: 0.92, top: 1.1, bottom: -0.69 };

function render(keys, facings, pitch, view) {
  const THREE = window.THREE;
  const V = (a) => new THREE.Vector3(...a);
  const P = {   // his build (a big head on a short, sturdy body)
    hipY: 0.44, hipW: 0.09, shY: 0.71, shW: 0.17, neckY: 0.76, headY: 0.87, headR: 0.13,
    upper: 0.2, fore: 0.19, thigh: 0.22, shin: 0.21, footY: 0.03,
    grip: 0.15, guard: 0.17, blade: 0.6, gripGap: 0.075,
  };
  const COL = { right: 0x2568db, left: 0xe88020, body: 0x8c8c8c, head: 0xc4c4c4, boot: 0x3a3a3a, sword: 0xff00ff, nose: 0x7a7a7a };
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(CELL_W_, CELL_H_);
  renderer.setClearColor(0xffffff, 1);
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.4, 1, 1.2); scene.add(sun);
  const cam = new THREE.OrthographicCamera(view.left, view.right, view.top, view.bottom, 0.01, 50);
  const p = THREE.MathUtils.degToRad(pitch);
  cam.position.set(0, view.y + Math.sin(p) * 10, Math.cos(p) * 10); cam.lookAt(0, view.y, 0);
  const mats = {}; for (const [k, c] of Object.entries(COL)) mats[k] = new THREE.MeshLambertMaterial({ color: c });
  mats.sword = new THREE.MeshBasicMaterial({ color: COL.sword });
  const swordShade = new THREE.MeshBasicMaterial({ color: 0xb000b0 });

  // two-bone IK: the elbow (or knee) between root and target, bent toward pole
  function ik(root, target, a, b, pole) {
    const d0 = target.clone().sub(root), dist = d0.length();
    const d = Math.min(dist, a + b - 1e-4), u = d0.clone().normalize();
    const cosA = (a * a + d * d - b * b) / (2 * a * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
    const mid = root.clone().add(u.clone().multiplyScalar(a * cosA)).add(v.multiplyScalar(a * sinA));
    const end = root.clone().add(u.clone().multiplyScalar(d));
    return { mid, end, short: Math.max(0, dist - (a + b)) };
  }
  function limb(group, from, to, r, mat) {
    const len = from.distanceTo(to);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(1e-3, len), 6, 14), mat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    group.add(m); return m;
  }
  /* the blade a flat bar, its broad face square to the level crossguard */
  function blade(group, from, to, D) {
    const len = from.distanceTo(to);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.062, len, 0.016), mats.sword);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    let across = D.clone().cross(new THREE.Vector3(0, 1, 0));
    if (across.lengthSq() < 1e-4) across = D.clone().cross(new THREE.Vector3(1, 0, 0));
    across.normalize();
    const z = across.clone().cross(D).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, D, z));
    group.add(m); return m;   /* no point at its tip: a cone there read as an arrow */
  }
  function ball(group, at, r, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat); m.position.copy(at); group.add(m); return m; }
  const rotY = (v, deg) => v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg));

  function pose(k) {
    const g = new THREE.Group(), report = [];
    const sit = k.sit, hipY = P.hipY - sit;
    const hipTurn = k.twist * 0.5;
    const pelvis = new THREE.Vector3(0, hipY, 0);
    const hipR = pelvis.clone().add(rotY(V([-P.hipW, 0, 0]), hipTurn)), hipL = pelvis.clone().add(rotY(V([P.hipW, 0, 0]), hipTurn));
    // the chest: up from the pelvis, leaning forward, turned by twist
    const leanR = THREE.MathUtils.degToRad(k.lean);
    const chestUp = rotY(V([0, Math.cos(leanR), Math.sin(leanR)]), k.twist);
    const chest = pelvis.clone().add(chestUp.clone().multiplyScalar(P.shY - P.hipY));
    const shR = chest.clone().add(rotY(V([-P.shW, 0, 0]), k.twist)), shL = chest.clone().add(rotY(V([P.shW, 0, 0]), k.twist));
    const neck = pelvis.clone().add(chestUp.clone().multiplyScalar(P.neckY - P.hipY));
    const head = neck.clone().add(V([0, P.headY - P.neckY, 0]));
    // the planted feet: a fighting stance, his left foot a little forward
    const footR = V([-0.13, P.footY, -0.06]), footL = V([0.12, P.footY, 0.08]);
    // the sword
    const D = V(k.D).normalize(), G = V(k.G);
    const low = G.clone().sub(D.clone().multiplyScalar(P.gripGap));
    const guardAt = G.clone().add(D.clone().multiplyScalar(0.035));
    const pommel = G.clone().sub(D.clone().multiplyScalar(P.grip));
    const tip = guardAt.clone().add(D.clone().multiplyScalar(P.blade));
    // arms: elbows down and out to each side
    const armR = ik(shR, G, P.upper, P.fore, rotY(V([-0.6, -1, -0.2]), k.twist));
    const armL = ik(shL, low, P.upper, P.fore, rotY(V([0.6, -1, -0.2]), k.twist));
    const legR = ik(hipR, footR, P.thigh, P.shin, rotY(V([-0.15, 0, 1]), hipTurn));
    const legL = ik(hipL, footL, P.thigh, P.shin, rotY(V([0.15, 0, 1]), hipTurn));
    for (const [n, x] of [['right hand', armR], ['left hand', armL], ['right foot', legR], ['left foot', legL]]) if (x.short > 0.004) report.push(n + ' short ' + x.short.toFixed(3));
    // body
    limb(g, pelvis, chest, 0.105, mats.body);
    limb(g, hipR, hipL, 0.075, mats.body);
    limb(g, shR, shL, 0.06, mats.body);
    limb(g, neck, head, 0.04, mats.body);
    ball(g, head, P.headR, mats.head);
    const fwd = rotY(V([0, 0, 1]), k.twist * 0.6);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 10), mats.nose);
    nose.position.copy(head).add(fwd.clone().multiplyScalar(P.headR + 0.02)); nose.quaternion.setFromUnitVectors(V([0, 1, 0]), fwd); g.add(nose);
    // limbs
    for (const [arm, sh, mat] of [[armR, shR, mats.right], [armL, shL, mats.left]]) {
      limb(g, sh, arm.mid, 0.045, mat); limb(g, arm.mid, arm.end, 0.04, mat); ball(g, arm.end, 0.045, mat);
    }
    for (const [leg, hip, mat] of [[legR, hipR, mats.right], [legL, hipL, mats.left]]) {
      limb(g, hip, leg.mid, 0.06, mat); limb(g, leg.mid, leg.end, 0.05, mat);
      const toe = leg.end.clone().add(rotY(V([0, 0, 0.09]), hipTurn * 0.6)); toe.y = 0.025;
      limb(g, V([leg.end.x, 0.025, leg.end.z]), toe, 0.035, mats.boot);
    }
    // the sword: blade, crossguard, grip, pommel, all magenta
    blade(g, guardAt, tip, D);
    let across = D.clone().cross(V([0, 1, 0]));   // the crossguard: square to the blade, level
    if (across.lengthSq() < 1e-4) across = D.clone().cross(V([1, 0, 0]));
    across.normalize();
    limb(g, guardAt.clone().add(across.clone().multiplyScalar(P.guard / 2)), guardAt.clone().sub(across.clone().multiplyScalar(P.guard / 2)), 0.018, swordShade);
    limb(g, pommel, guardAt, 0.016, mats.sword);
    ball(g, pommel, 0.028, mats.sword);
    return { g, report };
  }

  const out = {}, reports = [];
  const canvas = renderer.domElement;
  for (const [dir, deg] of Object.entries(facings)) {
    const strip = document.createElement('canvas');
    strip.width = keys.length * CELL_W_ + (keys.length + 1) * GAP_; strip.height = CELL_H_ + 2 * GAP_;
    const sx = strip.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(0, 0, strip.width, strip.height);
    keys.forEach((k, i) => {
      const { g, report } = pose(k);
      if (dir === 'south' && report.length) reports.push('frame ' + i + ': ' + report.join(', '));
      g.rotation.y = THREE.MathUtils.degToRad(deg);
      scene.add(g);
      renderer.render(scene, cam);
      sx.drawImage(canvas, GAP_ + i * (CELL_W_ + GAP_), GAP_);
      scene.remove(g);
      g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    });
    out[dir] = strip.toDataURL('image/png');
  }
  return { out, reports };
}

async function main() {
  const outDir = process.argv[2] || path.join(repo, 'public/tools/mannequin');
  fs.mkdirSync(outDir, { recursive: true });
  const threeDir = path.join(repo, 'node_modules/three/');
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE); }
    if (url.startsWith('/three/')) {
      const f = path.join(threeDir, url.slice('/three/'.length));
      if (f.startsWith(threeDir) && fs.existsSync(f)) { res.writeHead(200, { 'content-type': 'text/javascript' }); return fs.createReadStream(f).pipe(res); }
    }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const pinned = process.env.BT_CHROMIUM || '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(pinned) ? { executablePath: pinned } : {});
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    const src = render.toString().replace(/CELL_W_/g, String(CELL_W)).replace(/CELL_H_/g, String(CELL_H)).replace(/GAP_/g, String(GAP));
    const r = await page.evaluate(([s, keys, facings, pitch, view]) => (0, eval)('(' + s + ')')(keys, facings, pitch, view), [src, KEYS, FACINGS, PITCH, VIEW]);
    for (const [dir, url] of Object.entries(r.out)) {
      const f = path.join(outDir, `swing-guide-${dir}.png`);
      fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
      execFileSync('python3', ['-I', '-c', PALETTE, f]);
      console.log(f);
    }
    console.log(r.reports.length ? 'short of the grip or the ground:\n  ' + r.reports.join('\n  ') : 'every hand on the grip, every foot on the ground');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
