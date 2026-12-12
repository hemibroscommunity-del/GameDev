/* === v2.3.7165: THE FIGURE RENDER, IN THE BOX'S OWN BROWSER (card ART) ===
   docs/CHARACTER-REMAKE-PLAN.md part 3, A4 and A5 (plan part 9, jobs 3 and
   4).  The owner's new mannequin comes back from a web 3D tool as a GLB (or
   FBX) with a skeleton and its motions.  This module, run by ./render.mjs in
   Playwright's Chromium (WebGL on SwiftShader: no graphics chip needed),
   turns each motion into the game's frames:

   - FIVE FACINGS, the five the game draws (south, southwest, east,
     northeast, north); west, northwest and southeast stay the game's mirrors;
   - 128 px CELLS, the bro 94 px tall standing, his feet on row 110 and his
     middle on column 64 (measured off today's stand-south and jog sheets,
     2026-12-08), so a frame lands where today's does;
   - drawn 4x and brought down with HARD pixels (a pixel is solid when half
     its samples are; its colour their average), as the run frames tool does;
   - LIT FLAT: the model's own painted colours, unlit.  The game's light
     gives the depth (ART-REMAKE-PLAN rule 1);
   - THE OUTLINE drawn here, never painted on the model: one dark pixel round
     the outside, and a line where a near limb crosses a far part (a jump in
     depth), so an arm over the chest reads as the painted bro's do;
   - ONE PALETTE of 256 for every frame of every motion and facing, by the
     game's own reducer (public/tools/style/quant256.js), so no frame's
     colours drift from another's;
   - a NORMAL pass (each pixel's slope, for lit 2D's shape) and the POINTS
     of each frame (head, its top, neck, chest, hips, hands, feet) projected
     from the skeleton, in cell pixels: what the game measures off pictures
     today (derive_body_anchors.py and kin).
   Not yet: the parts pass (skin, trousers, boots: needs the regions marked
   on the model once), the depth in lit 2D's own form, and the lay-in.
   buildStandin() makes a stick figure with a skeleton and a run, saved as a
   GLB, to prove the whole road before the owner's model exists. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { reduce256, toRgba } from '/style/quant256.js';

export const FACINGS = { south: 0, southwest: -45, east: 90, northeast: 135, north: 180 };
const SS = 4;   // samples each way a cell pixel

/* Bone names differ by tool (Mixamo "mixamorig:LeftHand", Meshy and Tripo
   their own); match loosely, the first bone whose plain name fits. */
const POINTS = {
  head: /^head$/, headTop: /head_?top|headend|head_end|headtop_end|top_?of_?head/, neck: /^neck/,
  chest: /^(spine2|spine_?02|chest|upperchest|spine1)$/, hips: /^(hips|pelvis|hip)$/,
  handL: /^(left_?hand|hand_?l|l_?hand)$/, handR: /^(right_?hand|hand_?r|r_?hand)$/,
  footL: /^(left_?foot|foot_?l|l_?foot)$/, footR: /^(right_?foot|foot_?r|r_?foot)$/,
  fistL: /^(left_?hand_?end|left_?fist)$/, fistR: /^(right_?hand_?end|right_?fist)$/,   // v2.3.7165: the built figure's fists (./build.js)
};
const plain = (n) => n.toLowerCase().replace(/^.*[:|]/, '').replace(/^mixamorig_?/, '').replace(/[.\s-]/g, '_');

function findBones(root) {
  const bones = []; root.traverse((o) => { if (o.isBone) bones.push(o); });
  const out = {};
  for (const [k, re] of Object.entries(POINTS)) {
    const b = bones.find((x) => re.test(plain(x.name)));
    if (b) out[k] = b;
  }
  // the root of the motion: hips, else the topmost bone
  out.root = out.hips || bones.find((b) => !(b.parent && b.parent.isBone)) || null;
  return { bones, named: out };
}

async function loadModel(url) {
  if (/\.fbx$/i.test(url)) {
    const obj = await new FBXLoader().loadAsync(url);
    return { scene: obj, clips: obj.animations || [] };
  }
  const g = await new GLTFLoader().loadAsync(url);
  return { scene: g.scene, clips: g.animations || [] };
}

/* The model's own colours, unlit: the painted texture is the painting. */
function flatten(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const flat = mats.map((m) => new THREE.MeshBasicMaterial({
      map: m.map || null, color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
      vertexColors: !!m.vertexColors, transparent: !!m.transparent, alphaTest: m.alphaTest || 0,
      side: m.side == null ? THREE.FrontSide : m.side, opacity: m.opacity == null ? 1 : m.opacity,
    }));
    o.material = Array.isArray(o.material) ? flat : flat[0];
    o.frustumCulled = false;   // a skinned limb can swing out of its bind-pose box
  });
}

function makeRenderer(px) {
  const r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(px, px); r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(r.domElement);
  return r;
}

function grab(renderer, scene, camera, ctx) {
  renderer.render(scene, camera);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(renderer.domElement, 0, 0);
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
}

/* Bring a big render down to its cell: hard pixels, colour the average of
   the covered samples; depth the nearest (the depth pass is 1 - z). */
function down(big, cell, depthBig) {
  const n = cell * SS, col = new Uint8ClampedArray(cell * cell * 4), dep = new Float32Array(cell * cell).fill(-1);
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    let c = 0, r = 0, g = 0, b = 0, dmax = -1;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const p = ((y * SS + j) * n + (x * SS + i)) * 4;
      if (big[p + 3] > 127) {
        c++; r += big[p]; g += big[p + 1]; b += big[p + 2];
        if (depthBig) dmax = Math.max(dmax, depthBig[p] / 255);
      }
    }
    const q = (y * cell + x) * 4;
    if (c * 2 >= SS * SS) { col[q] = r / c; col[q + 1] = g / c; col[q + 2] = b / c; col[q + 3] = 255; dep[y * cell + x] = dmax; }
  }
  return { col, dep };
}

/* The outline: a dark pixel outside every solid edge, and a line on the far
   side of every jump in depth larger than `jump` (in the pass's 0..1). */
function outline(col, dep, cell, ink, jump) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < cell && y < cell && col[(y * cell + x) * 4 + 3] === 255;
  const out = new Uint8ClampedArray(col);
  const paint = (x, y) => { const q = (y * cell + x) * 4; out[q] = ink[0]; out[q + 1] = ink[1]; out[q + 2] = ink[2]; out[q + 3] = 255; };
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (!solid(x, y)) { if (nb.some(([dx, dy]) => solid(x + dx, y + dy))) paint(x, y); continue; }
    if (jump > 0) {
      const d = dep[y * cell + x];
      // nearer is larger (1 - z): a neighbour much nearer puts a line on me
      if (nb.some(([dx, dy]) => solid(x + dx, y + dy) && dep[(y + dy) * cell + x + dx] - d > jump)) paint(x, y);
    }
  }
  return out;
}

function setFacing(model, deg, yaw) { model.rotation.y = THREE.MathUtils.degToRad(deg + yaw); }
/* A part named "..._east" (or any facing) is drawn in that facing only: the
   built figure's profile face (./build.js), one eye in profile as today's
   east frame has, never a third eye at three-quarters. */
function showFor(model, facing) {
  model.traverse((o) => {
    const m = /_(south|southwest|east|northeast|north)$/.exec(o.name || '');
    if (m && o.isMesh) o.visible = m[1] === facing;
  });
}

/* The orthographic camera looking down at `pitch` degrees, with the cell's
   frustum placed so the model's origin lands on (cx, feet) before the
   measured nudge. */
function makeCamera(pitch, radius) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  const p = THREE.MathUtils.degToRad(pitch), dist = radius * 4 + 1;
  cam.position.set(0, Math.sin(p) * dist, Math.cos(p) * dist);
  cam.lookAt(0, 0, 0);
  cam.near = dist - radius * 1.6; cam.far = dist + radius * 1.6;
  return cam;
}
function frame(cam, cell, s, feet, cx, nudge) {
  cam.left = (-cx - nudge.x) / s; cam.right = (cell - cx - nudge.x) / s;
  cam.top = (feet + nudge.y) / s; cam.bottom = -(cell - feet - nudge.y) / s;
  cam.updateProjectionMatrix();
}

function alphaBox(col, cell) {
  let x0 = cell, y0 = cell, x1 = -1, y1 = -1;
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (col[(y * cell + x) * 4 + 3] === 255) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

const toPng = (rgba, w, h) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
  return c.toDataURL('image/png');
};

/* Render every motion (or the rest pose when it has none) in the five
   facings.  opts: model (url), cell, height, feet, cx, pitch, yaw, frames,
   clip (a name to keep), inPlace, ink [r,g,b], jump, normals. */
export async function renderFigure(opts) {
  const o = { cell: 128, height: 94, feet: 110, cx: 64, pitch: 20, yaw: 0, frames: 12, clip: '',
              inPlace: true, ink: [18, 13, 10], jump: 0.06, normals: true, ...opts };
  const { scene: model, clips } = await loadModel(o.model);
  flatten(model);
  const holder = new THREE.Scene(); holder.add(model);
  const { bones, named } = findBones(model);
  const rootRest = named.root ? named.root.position.clone() : null;

  // size: the rest pose's box, its height to `height` px (measured on a render)
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z);
  const renderer = makeRenderer(o.cell * SS);
  const big = document.createElement('canvas'); big.width = big.height = o.cell * SS;
  const bctx = big.getContext('2d', { willReadFrequently: true });
  const cam = makeCamera(o.pitch, radius);
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
  const normalMat = new THREE.MeshNormalMaterial();

  let s = o.height / size.y, nudge = { x: 0, y: 0 };
  setFacing(model, FACINGS.south, o.yaw); showFor(model, 'south');
  for (let pass = 0; pass < 2; pass++) {     // measure, correct, measure again
    frame(cam, o.cell, s, o.feet, o.cx, nudge);
    const { col } = down(grab(renderer, holder, cam, bctx), o.cell);
    const bb = alphaBox(col, o.cell);
    if (!bb) throw new Error('the model drew nothing: check its scale and facing');
    if (pass === 0) s *= o.height / (bb.y1 - bb.y0);
    else nudge = { x: o.cx - (bb.x0 + bb.x1) / 2, y: o.feet - bb.y1 };
  }
  frame(cam, o.cell, s, o.feet, o.cx, nudge);

  const mixer = new THREE.AnimationMixer(model);
  const want = clips.filter((c) => !o.clip || c.name.toLowerCase().includes(o.clip.toLowerCase()));
  const motions = want.length ? want : [null];
  const strips = [], points = {}, report = { scale: s, nudge, bones: Object.fromEntries(Object.entries(named).map(([k, b]) => [k, b && b.name])), boneCount: bones.length, motions: [] };

  const v = new THREE.Vector3();
  const project = (b) => {
    b.getWorldPosition(v); v.project(cam);
    return [+(((v.x + 1) / 2) * o.cell).toFixed(1), +(((1 - v.y) / 2) * o.cell).toFixed(1)];
  };

  for (const clip of motions) {
    const name = clip ? clip.name.replace(/[^A-Za-z0-9_-]+/g, '_') || 'motion' : 'rest';
    const action = clip ? mixer.clipAction(clip) : null;
    if (action) { mixer.stopAllAction(); action.play(); }
    const n = clip ? o.frames : 1;
    report.motions.push({ name, source: clip ? clip.name : '(rest pose)', seconds: clip ? clip.duration : 0, frames: n });
    points[name] = {};
    for (const [facing, deg] of Object.entries(FACINGS)) {
      setFacing(model, deg, o.yaw); showFor(model, facing);
      const cells = [], normals = [], pts = [];
      for (let f = 0; f < n; f++) {
        if (action) mixer.setTime((f / n) * clip.duration);
        if (o.inPlace && named.root && rootRest) { named.root.position.x = rootRest.x; named.root.position.z = rootRest.z; }
        model.updateMatrixWorld(true);
        const colBig = grab(renderer, holder, cam, bctx);
        holder.overrideMaterial = depthMat;
        const depBig = grab(renderer, holder, cam, bctx);
        let norBig = null;
        if (o.normals) { holder.overrideMaterial = normalMat; norBig = grab(renderer, holder, cam, bctx); }
        holder.overrideMaterial = null;
        const { col, dep } = down(colBig, o.cell, depBig);
        cells.push(outline(col, dep, o.cell, o.ink, o.jump));
        if (norBig) normals.push(down(norBig, o.cell).col);
        const fp = {};
        for (const [k, b] of Object.entries(named)) if (b && k !== 'root') fp[k] = project(b);
        pts.push(fp);
      }
      strips.push({ name, facing, cells, normals });
      points[name][facing] = pts;
    }
  }

  // ONE palette for the whole figure: every colour cell, side by side
  const total = strips.reduce((a, st) => a + st.cells.length, 0);
  const W = o.cell * total, H = o.cell, all = new Uint8ClampedArray(W * H * 4);
  let at = 0;
  for (const st of strips) for (const c of st.cells) {
    for (let y = 0; y < H; y++) all.set(c.subarray(y * o.cell * 4, (y + 1) * o.cell * 4), (y * W + at * o.cell) * 4);
    at++;
  }
  const red = reduce256(all, W, H);
  const cut = toRgba(red.idx, red.pal);
  report.colours = red.n; report.cutError = red.err; report.exact = red.exact;

  const files = {}; at = 0;
  for (const st of strips) {
    const sw = o.cell * st.cells.length, strip = new Uint8ClampedArray(sw * H * 4);
    for (let k = 0; k < st.cells.length; k++, at++) for (let y = 0; y < H; y++) {
      strip.set(cut.subarray((y * W + at * o.cell) * 4, (y * W + (at + 1) * o.cell) * 4), (y * sw + k * o.cell) * 4);
    }
    files[`${st.name}-${st.facing}.png`] = toPng(strip, sw, H);
    if (st.normals.length) {
      const ns = new Uint8ClampedArray(sw * H * 4);
      st.normals.forEach((c, k) => { for (let y = 0; y < H; y++) ns.set(c.subarray(y * o.cell * 4, (y + 1) * o.cell * 4), (y * sw + k * o.cell) * 4); });
      files[`${st.name}-${st.facing}-normal.png`] = toPng(ns, sw, H);
    }
  }
  // a sheet to look at: every colour strip on magenta, twice the size
  const maxW = Math.max(...strips.map((st) => st.cells.length)) * o.cell;
  const sheet = document.createElement('canvas'); sheet.width = maxW * 2; sheet.height = strips.length * H * 2;
  const sg = sheet.getContext('2d'); sg.fillStyle = '#ff00ff'; sg.fillRect(0, 0, sheet.width, sheet.height);
  sg.imageSmoothingEnabled = false;
  for (let k = 0; k < strips.length; k++) {
    const st = strips[k], img = new Image();
    img.src = files[`${st.name}-${st.facing}.png`]; await img.decode();
    sg.drawImage(img, 0, k * H * 2, img.width * 2, H * 2);
  }
  files['contact.png'] = sheet.toDataURL('image/png');
  renderer.dispose();
  return { files, points, report };
}

/* A stick figure with a named skeleton and a 0.8 s run, as a GLB: the road
   proved end to end before the owner's model exists.  Rigid parts, each on
   one bone; colours as the bro's (skin, olive, grey). */
export async function buildStandin() {
  const SKIN = new THREE.Color(0xc98a55), OLIVE = new THREE.Color(0x6b7a34), GREY = new THREE.Color(0x55595c);
  const bone = (name, x, y, z, parent) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) parent.add(b); return b; };
  const hips = bone('Hips', 0, 0.95, 0);
  const spine = bone('Spine', 0, 0.12, 0, hips), chest = bone('Spine2', 0, 0.22, 0, spine);
  const neck = bone('Neck', 0, 0.22, 0, chest), head = bone('Head', 0, 0.08, 0, neck);
  bone('HeadTop_End', 0, 0.42, 0, head);
  const limbs = {};
  for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
    const sh = bone(`${side}Arm`, 0.2 * sx, 0.16, 0, chest), fa = bone(`${side}ForeArm`, 0, -0.26, 0, sh), hd = bone(`${side}Hand`, 0, -0.24, 0, fa);
    const up = bone(`${side}UpLeg`, 0.1 * sx, -0.04, 0, hips), lg = bone(`${side}Leg`, 0, -0.42, 0, up), ft = bone(`${side}Foot`, 0, -0.42, 0, lg);
    limbs[side] = { sh, fa, hd, up, lg, ft };
  }
  const bones = []; hips.traverse((b) => { if (b.isBone) bones.push(b); });
  hips.updateMatrixWorld(true);
  const parts = [];
  const part = (geo, b, color, off = [0, 0, 0]) => {
    geo.translate(...off);
    geo.applyMatrix4(b.matrixWorld);
    const i = bones.indexOf(b), n = geo.attributes.position.count;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0).map((_, k) => (k % 4 === 0 ? i : 0)), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(n * 4).fill(0).map((_, k) => (k % 4 === 0 ? 1 : 0)), 4));
    const cols = []; for (let k = 0; k < n; k++) cols.push(color.r, color.g, color.b);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    parts.push(geo);
  };
  part(new THREE.BoxGeometry(0.34, 0.2, 0.2), hips, OLIVE, [0, 0.02, 0]);
  part(new THREE.BoxGeometry(0.4, 0.42, 0.22), chest, SKIN, [0, 0.0, 0]);
  part(new THREE.SphereGeometry(0.2, 16, 12), head, SKIN, [0, 0.18, 0]);
  for (const side of ['Left', 'Right']) {
    const L = limbs[side];
    part(new THREE.BoxGeometry(0.11, 0.26, 0.11), L.sh, SKIN, [0, -0.13, 0]);
    part(new THREE.BoxGeometry(0.1, 0.24, 0.1), L.fa, SKIN, [0, -0.12, 0]);
    part(new THREE.BoxGeometry(0.15, 0.42, 0.15), L.up, OLIVE, [0, -0.21, 0]);
    part(new THREE.BoxGeometry(0.13, 0.42, 0.13), L.lg, OLIVE, [0, -0.21, 0]);
    part(new THREE.BoxGeometry(0.15, 0.1, 0.24), L.ft, GREY, [0, -0.03, 0.05]);
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.name = 'Standin';
  const skeleton = new THREE.Skeleton(bones);
  mesh.add(hips); mesh.updateMatrixWorld(true); mesh.bind(skeleton);
  const root = new THREE.Group(); root.name = 'Figure'; root.add(mesh);

  // the run: 0.8 s, thighs, knees, arms and elbows swinging, the hips bobbing
  const T = [0, 0.2, 0.4, 0.6, 0.8], q = (x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)).toArray();
  const track = (b, xs) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, T, xs.flatMap(q));
  const L = limbs.Left, R = limbs.Right;
  const tracks = [
    track(L.up, [-0.7, 0, 0.7, 0, -0.7]), track(R.up, [0.7, 0, -0.7, 0, 0.7]),
    track(L.lg, [0.2, 1.1, 0.3, 0.6, 0.2]), track(R.lg, [0.3, 0.6, 0.2, 1.1, 0.3]),
    track(L.sh, [0.6, 0, -0.6, 0, 0.6]), track(R.sh, [-0.6, 0, 0.6, 0, -0.6]),
    track(L.fa, [-0.9, -0.9, -0.9, -0.9, -0.9]), track(R.fa, [-0.9, -0.9, -0.9, -0.9, -0.9]),
    new THREE.VectorKeyframeTrack('Hips.position', T, [0, 0.95, 0, 0, 1.0, 0.05, 0, 0.95, 0.1, 0, 1.0, 0.15, 0, 0.95, 0.2]),
  ];
  const run = new THREE.AnimationClip('Run', 0.8, tracks);
  const glb = await new GLTFExporter().parseAsync(root, { binary: true, animations: [run] });
  const bytes = new Uint8Array(glb);
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

window.renderFigure = renderFigure;
window.buildStandin = buildStandin;
window.__figureReady = true;
