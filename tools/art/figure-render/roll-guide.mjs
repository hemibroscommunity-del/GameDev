#!/usr/bin/env node
/* === v2.3.7165: ONE DODGE ROLL, SEEN FROM THE FIVE FACINGS (card ART) ===
   The mannequin page's step 9 guide (the owner, offered the roll or the bow
   next: "Go recommended").  Today's roll (public/sprites/player/
   dodge-<dir>.png) is drawn in two directions only, south and east, and the
   game shows every facing as one of the two by its main axis
   (playerSprites.js dodgeSheetDir: rolling away plays the roll towards
   you).  His is drawn in the five facings, so all eight are his, as his
   swing (./swing-guide.mjs, whose figure, colours, camera and frame this
   shares).

   What the game asks of a roll (src/game/dodge.js, entityRenderer's 'dodge'
   pose): he faces the way he rolls (the roll's angle is his facing), the
   game moves him over the ground (6 px a frame) while the frames play once
   across the roll's window (250 to 700 ms), and the last frame hands back
   to standing (today's 9th frame IS his standing pose).  A dash plays the
   frames but the last round and round.  No weapon is drawn in a roll (the
   owner: "When dodge rolling hide the great sword"), so none is here.  So:
   ONE forward roll, ON THE SPOT, 8 frames: a crouch, the dive onto his
   hands, his shoulders down, over his back, onto his feet, crouched, rising,
   standing.

   The figure is posed by JOINTS (the swing's points do not turn a body
   over): in his body's own frame, how far his back curls forward, his
   chin tucks, his hips and knees bend, and where his hands go (two-bone IK
   from the shoulders, as the swing's arms); then the whole body is turned
   forward by `roll` degrees about the line through his hips, set on the
   ground (his lowest point on it, `lift` above it) and centred front to
   back, so he rolls where he stands.  His RIGHT arm and leg blue, his LEFT
   orange (./pose-guide.py's colours), a nose and boots so his facing reads.

     node tools/art/figure-render/roll-guide.mjs [OUT_DIR]

   writes OUT_DIR (public/tools/mannequin by default: the page's picture 2)
   /roll-guide-<dir>.png, 8 frames in a row on white, each an 8-bit palette
   PNG of 256 colours (the asset door's bar), and prints any frame where a
   hand fell short of where it was sent.  The page never makes them. */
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

/* The roll, in his body's frame before it is turned over (his pelvis at 0,
   +y up his back, +z his front): roll, the whole body turned forward
   (degrees: 0 upright, 180 upside down, 360 upright again); curl, his back
   bent forward from his hips; tuck, his chin down from his back; hip, his
   thighs raised forward (0 straight down, 90 level); knee, his shins bent
   back from his thighs; hands, where both hands go ([y, z] or [y, z, out], each at his
   shoulder's side), or 'shins' (holding his shins); lift, his lowest point
   above the ground. */
const KEYS = [
  { roll: 18, curl: 22, tuck: 8, hip: 85, knee: 115, hands: [-0.02, 0.36], lift: 0 },     // 0 crouched, leaning in, arms reaching forward
  { roll: 62, curl: 28, tuck: 40, hip: 45, knee: 45, hands: [0.06, 0.40], lift: 0 },      // 1 the dive: onto his hands, hips up, chin tucked, legs pushing
  { roll: 128, curl: 48, tuck: 45, hip: 95, knee: 120, hands: [0.20, 0.30], lift: 0 },    // 2 his shoulders down, curled, legs coming over
  { roll: 195, curl: 52, tuck: 35, hip: 125, knee: 145, hands: 'shins', lift: 0 },       // 3 over his back, a tight ball, holding his shins
  { roll: 262, curl: 50, tuck: 28, hip: 130, knee: 150, hands: 'shins', lift: 0 },       // 4 rolling onto his feet
  { roll: 322, curl: 42, tuck: 18, hip: 115, knee: 135, hands: [0.10, 0.34], lift: 0 },   // 5 on his feet, crouched low, arms forward
  { roll: 350, curl: 22, tuck: 6, hip: 62, knee: 85, hands: [-0.06, 0.24], lift: 0 },     // 6 rising
  { roll: 360, curl: 3, tuck: 0, hip: 4, knee: 8, hands: [-0.10, 0.03, 0.19], lift: 0 },  // 7 standing, as he stands
];
/* the 256-colour palette PNG, in place */
const PALETTE = 'import sys\nfrom PIL import Image\nf = sys.argv[1]\nImage.open(f).convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)\n';
const FACINGS = { south: 0, southwest: -45, east: 90, northeast: 135, north: 180 };
const PITCH = 20;
const CELL_W = 330, CELL_H = 300, GAP = 20;
/* the view: about the point y up from the ground, the same for every frame
   and facing (his standing height about 1; a roll is long and low) */
const VIEW = { y: 0.42, left: -0.92, right: 0.92, top: 0.68, bottom: -0.6 };

function render(keys, facings, pitch, view) {
  const THREE = window.THREE;
  const V = (a) => new THREE.Vector3(...a);
  const P = {   // his build (./swing-guide.mjs's: a big head on a short, sturdy body)
    hipW: 0.09, shW: 0.17, back: 0.27, neck: 0.32, headUp: 0.11, headR: 0.13,
    upper: 0.2, fore: 0.19, thigh: 0.22, shin: 0.21,
  };
  const COL = { right: 0x2568db, left: 0xe88020, body: 0x8c8c8c, head: 0xc4c4c4, boot: 0x3a3a3a, nose: 0x7a7a7a };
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

  /* a direction in his body's side plane: 0 down, 90 forward, 180 up */
  const dir = (deg) => { const r = THREE.MathUtils.degToRad(deg); return V([0, -Math.cos(r), Math.sin(r)]); };
  // two-bone IK: the elbow between root and target, bent toward pole
  function ik(root, target, a, b, pole) {
    const d0 = target.clone().sub(root), dist = d0.length();
    const d = Math.min(dist, a + b - 1e-4), u = d0.clone().normalize();
    const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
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
  function ball(group, at, r, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat); m.position.copy(at); group.add(m); return m; }

  function pose(k) {
    const g = new THREE.Group(), report = [];
    // his body's frame: the pelvis at 0
    const up = dir(180 - k.curl), headUp = dir(180 - k.curl - k.tuck);
    const chest = up.clone().multiplyScalar(P.back);
    const shR = chest.clone().add(V([-P.shW, 0, 0])), shL = chest.clone().add(V([P.shW, 0, 0]));
    const neck = up.clone().multiplyScalar(P.neck);
    const head = neck.clone().add(headUp.clone().multiplyScalar(P.headUp));
    const face = dir(90 - k.curl - k.tuck);
    const hipR = V([-P.hipW, 0, 0]), hipL = V([P.hipW, 0, 0]);
    const legs = [hipR, hipL].map((hip, i) => {
      const splay = (i ? 1 : -1) * 0.02;
      const knee = hip.clone().add(dir(k.hip).multiplyScalar(P.thigh)).add(V([splay, 0, 0]));
      const ankle = knee.clone().add(dir(k.hip - k.knee).multiplyScalar(P.shin)).add(V([splay * 0.5, 0, 0]));
      const toe = ankle.clone().add(dir(k.hip - k.knee + 90).multiplyScalar(0.09));
      return { hip, knee, ankle, toe };
    });
    const arms = [shR, shL].map((sh, i) => {
      const side = i ? 1 : -1;
      const target = k.hands === 'shins'
        ? legs[i].knee.clone().lerp(legs[i].ankle, 0.45).add(V([side * 0.07, 0, 0.05]))
        : V([side * (k.hands[2] ?? 0.13), k.hands[0], k.hands[1]]);
      const arm = ik(sh, target, P.upper, P.fore, V([side * 1, -0.25, -0.35]));
      if (arm.short > 0.004) report.push((i ? 'left' : 'right') + ' hand short ' + arm.short.toFixed(3));
      return { sh, ...arm };
    });
    // turned over, set down on the ground and centred front to back
    const R = THREE.MathUtils.degToRad(k.roll);
    const turn = (v) => V([v.x, v.y * Math.cos(R) - v.z * Math.sin(R), v.y * Math.sin(R) + v.z * Math.cos(R)]);
    const pts = [];   // [point, its radius]
    const T = (v, r) => { const w = turn(v); pts.push([w, r]); return w; };
    const W = {
      pelvis: T(V([0, 0, 0]), 0.1), chest: T(chest, 0.1), neck: T(neck, 0.04), head: T(head, P.headR),
      shR: T(shR, 0.06), shL: T(shL, 0.06), hipR: T(hipR, 0.075), hipL: T(hipL, 0.075),
      face: turn(face),
      legs: legs.map((l) => ({ hip: turn(l.hip), knee: T(l.knee, 0.06), ankle: T(l.ankle, 0.05), toe: T(l.toe, 0.035) })),
      arms: arms.map((a) => ({ sh: turn(a.sh), mid: T(a.mid, 0.045), end: T(a.end, 0.045) })),
    };
    let lo = Infinity, zlo = Infinity, zhi = -Infinity;
    for (const [w, r] of pts) { lo = Math.min(lo, w.y - r); zlo = Math.min(zlo, w.z - r); zhi = Math.max(zhi, w.z + r); }
    const shift = V([0, -lo + (k.lift || 0), -(zlo + zhi) / 2]);
    const S = (v) => v.clone().add(shift);
    // body
    limb(g, S(W.pelvis), S(W.chest), 0.105, mats.body);
    limb(g, S(W.hipR), S(W.hipL), 0.075, mats.body);
    limb(g, S(W.shR), S(W.shL), 0.06, mats.body);
    limb(g, S(W.neck), S(W.head), 0.04, mats.body);
    ball(g, S(W.head), P.headR, mats.head);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 10), mats.nose);
    nose.position.copy(S(W.head)).add(W.face.clone().multiplyScalar(P.headR + 0.02)); nose.quaternion.setFromUnitVectors(V([0, 1, 0]), W.face); g.add(nose);
    W.arms.forEach((a, i) => {
      const mat = i ? mats.left : mats.right;
      limb(g, S(a.sh), S(a.mid), 0.045, mat); limb(g, S(a.mid), S(a.end), 0.04, mat); ball(g, S(a.end), 0.045, mat);
    });
    W.legs.forEach((l, i) => {
      const mat = i ? mats.left : mats.right;
      limb(g, S(l.hip), S(l.knee), 0.06, mat); limb(g, S(l.knee), S(l.ankle), 0.05, mat);
      limb(g, S(l.ankle), S(l.toe), 0.035, mats.boot);
    });
    return { g, report };
  }

  const out = {}, reports = [];
  const canvas = renderer.domElement;
  for (const [d, deg] of Object.entries(facings)) {
    const strip = document.createElement('canvas');
    strip.width = keys.length * CELL_W_ + (keys.length + 1) * GAP_; strip.height = CELL_H_ + 2 * GAP_;
    const sx = strip.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(0, 0, strip.width, strip.height);
    keys.forEach((k, i) => {
      const { g, report } = pose(k);
      if (d === 'south' && report.length) reports.push('frame ' + i + ': ' + report.join(', '));
      g.rotation.y = THREE.MathUtils.degToRad(deg);
      scene.add(g);
      renderer.render(scene, cam);
      sx.drawImage(canvas, GAP_ + i * (CELL_W_ + GAP_), GAP_);
      scene.remove(g);
      g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    });
    out[d] = strip.toDataURL('image/png');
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
      const f = path.join(outDir, `roll-guide-${dir}.png`);
      fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
      execFileSync('python3', ['-I', '-c', PALETTE, f]);
      console.log(f);
    }
    console.log(r.reports.length ? 'short of where they were sent:\n  ' + r.reports.join('\n  ') : 'every hand where it was sent');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
