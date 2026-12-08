/* === v2.3.7165: A REAL RUNNER'S MOTION ON HIS FIGURE (card ART) ===
   The owner, 2026-12-08, of the run made here by hand: "It works but it's
   very very rough. Not a production grade animation."  A run keyed from a
   few curves moves like one: arms stuck at the chest, a body that never
   turns, no weight.  So the motion comes from a real runner instead: motion
   capture, the Carnegie Mellon University Motion Capture Database (free for
   any use save reselling the data itself; credited in CREDITS.md), in Bruce
   Hahne's BVH conversion.

   RETARGETING (a recorded skeleton's motion onto his): the two skeletons
   differ at rest (the recording's arms out in a T, its legs a little apart;
   his arms down, legs straight, and his head half again as big); the
   runner's turns are read from the recording's first frame (a T pose; see
   T0 below):
   - his LIMBS (thighs, shins, upper arms, forearms, hands) POINT where the
     runner's do, each twisted as the runner's is (a side of the bone that
     faced forward at rest faces where the runner's does): his rest frame
     (the bone's direction, a reference across it) turned onto the runner's
     frame of the moment;
   - his HIPS, CHEST, NECK, HEAD and FEET turn as the runner's turned from
     standing (both stand upright and flat-footed at rest).  Pointing them
     instead bowed his head to the ground (the first try, 2026-12-08): a
     person's neck leans forward from the shoulders, his stands straight up;
   - his waist is half way between his hips and his chest.

   THE LOOP: the recording is a few strides of a run, not a loop.  The
   stride (a left foot's landing to the next) and its first frame are the
   pair of frames the recording repeats most closely; the stride's last
   quarter fades into the stride before it, so its end is its start.

   HIS FEET: how high the runner's lower foot is off the ground each moment
   (both feet are up between steps), scaled to his legs: ./build.js plants
   his lower boot on the ground with it.

   retargetRun(bvhText, J, PARENT, nKeys, { push }) -> { keys: [{ bone: Quaternion }],
   lift: [world units], landings: [phases a foot lands], duration: seconds,
   source }  (J: his joints at rest,
   world units; PARENT: his bones' parents). */
import * as THREE from 'three';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';

const V = () => new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);

/* the rotation taking a frame (direction d0, a reference r0 across it) onto
   another (d, r) */
function frameTurn(d0, r0, d, r) {
  const basis = (a, b) => {
    const e1 = a.clone().normalize();
    const e2 = b.clone().sub(e1.clone().multiplyScalar(b.dot(e1))).normalize();
    return new THREE.Matrix4().makeBasis(e1, e2, e1.clone().cross(e2));
  };
  const m = basis(d, r).multiply(basis(d0, r0).transpose());
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

export function retargetRun(text, J, PARENT, nKeys, { push = 1 } = {}) {
  const { skeleton, clip } = new BVHLoader().parse(text);
  const root = skeleton.bones[0];
  const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip).play();
  const ft = +/Frame Time:\s*([\d.]+)/.exec(text)[1], nF = +/Frames:\s*(\d+)/.exec(text)[1];
  const bone = Object.create(null);
  for (const b of skeleton.bones) if (b.name !== 'ENDSITE') bone[b.name] = b;
  const endOf = (nm) => bone[nm].children.find((c) => c.name === 'ENDSITE');
  const at = (t) => { mixer.setTime(t); root.updateMatrixWorld(true); };

  /* ---- the stride: the frame pair the recording repeats most closely ---- */
  const local = [];
  for (let i = 0; i < nF; i++) { at(i * ft); local.push(skeleton.bones.map((b) => b.quaternion.clone())); }
  const BLEND = 0.25;
  let best = null;
  for (let P = Math.round(0.5 / ft); P <= Math.round(1.1 / ft); P++) {
    for (let s = Math.ceil(BLEND * P); s + P < nF; s++) {
      let dist = 0;
      for (let k = 0; k < local[s].length; k++) dist += local[s][k].angleTo(local[s + P][k]);
      if (!best || dist < best.dist) best = { P, s, dist };
    }
  }
  if (!best) throw new Error('the recording is too short for a stride and its fade');
  const { P, s } = best;

  /* ---- which way he runs: the way the runner's hips face over the stride
     (left x up), turned onto +Z.  Not the hips' travel: some recordings run
     on the spot (a treadmill) ---- */
  const go = V();
  for (let i = s - Math.ceil(BLEND * P); i <= s + P; i++) {
    at(i * ft);
    const l = V().setFromMatrixPosition(bone.LeftUpLeg.matrixWorld).sub(V().setFromMatrixPosition(bone.RightUpLeg.matrixWorld));
    go.add(V().set(-l.z, 0, l.x).normalize());
  }
  const yaw = Math.atan2(go.x, go.z);
  const H = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
  const P3 = (b) => V().setFromMatrixPosition(b.matrixWorld).applyQuaternion(H);
  /* a bone's turn from the recording's first frame: a T pose facing +Z, put
     there by the conversion (its READMEFIRST) as the pose to retarget from.
     Its zero turns stand the legs 21 degrees apart, which rolled his feet
     onto their sides; its T pose stands them straight.  Save the neck and
     head: the T pose tips the head 16 degrees forward, so read from it he
     ran chin up, looking at the sky; from zero he looks ahead (2026-12-08,
     by eye) */
  at(0);
  const T0 = new Map(skeleton.bones.map((b) => [b, /^(Neck|Neck1|Head)$/.test(b.name) ? new THREE.Quaternion() : b.getWorldQuaternion(new THREE.Quaternion()).invert()]));
  const Qw = (b) => H.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())).multiply(T0.get(b));
  const pos = (nm) => P3(bone[nm]);

  /* ---- the ground: the lowest the ankles and toes go over the stride ---- */
  const soles = () => ['Left', 'Right'].map((sd) => [pos(`${sd}Foot`).y, P3(endOf(`${sd}ToeBase`)).y]);
  /* each foot its own, over the stride itself: each foot lands once in it.
     A recording's two feet need not reach the same lowest (the markers sit a
     little differently on each), nor its strides (127_07, an action run, is
     not run on the spot: its left foot came lower the stride before, so in
     this one it never touched and never landed) */
  const ankle0 = [Infinity, Infinity], toe0 = [Infinity, Infinity];
  for (let i = s; i <= s + P; i++) {
    at(i * ft);
    soles().forEach(([a, t], f) => { ankle0[f] = Math.min(ankle0[f], a); toe0[f] = Math.min(toe0[f], t); });
  }
  const legLen = (sd, j) => j[`${sd}Leg`].distanceTo(j[`${sd}UpLeg`]) + j[`${sd}Foot`].distanceTo(j[`${sd}Leg`]);
  const Jv = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, new THREE.Vector3(...v)]));
  at(0);
  const restAt = Object.create(null);
  { // the recording's rest pose: every bone unturned
    const saved = skeleton.bones.map((b) => b.quaternion.clone()), sp = root.position.clone();
    for (const b of skeleton.bones) b.quaternion.identity();
    root.updateMatrixWorld(true);
    for (const nm of ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']) restAt[nm] = V().setFromMatrixPosition(bone[nm].matrixWorld);
    skeleton.bones.forEach((b, k) => b.quaternion.copy(saved[k])); root.position.copy(sp);
  }
  const scale = (legLen('Left', Jv) + legLen('Right', Jv)) / (legLen('Left', restAt) + legLen('Right', restAt));

  /* ---- his bones: [his direction (from, to), the runner's (from, to | fn), the reference] ---- */
  const mine = (a, b) => Jv[b].clone().sub(Jv[a]);
  const theirs = (a, b) => (typeof b === 'function' ? b() : pos(b)).sub(pos(a));
  /* the bones that turn as the runner's turned from standing: his, the runner's */
  const SAME = { Hips: 'Hips', Spine2: 'Spine1', Neck: 'Neck', Head: 'Head', LeftFoot: 'LeftFoot', RightFoot: 'RightFoot' };
  const MAP = {};
  for (const sd of ['Left', 'Right']) {
    Object.assign(MAP, {
      [`${sd}UpLeg`]: [mine(`${sd}UpLeg`, `${sd}Leg`), () => theirs(`${sd}UpLeg`, `${sd}Leg`), Z, () => Z.clone().applyQuaternion(Qw(bone[`${sd}UpLeg`]))],
      [`${sd}Leg`]: [mine(`${sd}Leg`, `${sd}Foot`), () => theirs(`${sd}Leg`, `${sd}Foot`), Z, () => Z.clone().applyQuaternion(Qw(bone[`${sd}Leg`]))],
      [`${sd}Arm`]: [mine(`${sd}Arm`, `${sd}ForeArm`), () => theirs(`${sd}Arm`, `${sd}ForeArm`), Z, () => Z.clone().applyQuaternion(Qw(bone[`${sd}Arm`]))],
      [`${sd}ForeArm`]: [mine(`${sd}ForeArm`, `${sd}Hand`), () => theirs(`${sd}ForeArm`, `${sd}Hand`), Z, () => Z.clone().applyQuaternion(Qw(bone[`${sd}ForeArm`]))],
      [`${sd}Hand`]: [mine(`${sd}Hand`, `${sd}Hand_End`), () => theirs(`${sd}Hand`, `${sd}HandIndex1`), Z, () => Z.clone().applyQuaternion(Qw(bone[`${sd}Hand`]))],
    });
  }
  const order = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head',
    ...['Left', 'Right'].flatMap((sd) => [`${sd}UpLeg`, `${sd}Leg`, `${sd}Foot`, `${sd}Arm`, `${sd}ForeArm`, `${sd}Hand`])];

  /* his bones' turns (each relative to its parent) and the lower foot's height, at a moment */
  const poseAt = (t) => {
    at(t);
    const W = Object.create(null);
    for (const [nm, [d0, d, r0, r]] of Object.entries(MAP)) W[nm] = frameTurn(d0, r0, d(), r());
    for (const [nm, theirsNm] of Object.entries(SAME)) W[nm] = Qw(bone[theirsNm]);
    W.Spine = W.Hips.clone().slerp(W.Spine2, 0.5);
    const keys = Object.create(null);
    for (const nm of order) {
      const p = PARENT[nm];
      keys[nm] = p ? W[p].clone().invert().multiply(W[nm]) : W[nm].clone();
    }
    const off = soles().map(([a, t2], f) => Math.min(a - ankle0[f], t2 - toe0[f]));   // each foot's height off the ground
    return { keys, lift: Math.max(0, Math.min(...off)) * scale, touch: off.map((h) => h < TOUCH) };
  };

  const TOUCH = 0.02 * (legLen('Left', restAt) + legLen('Right', restAt)) / 2;   // a foot this near the ground is on it
  const keys = [], lift = [], touch = [];
  for (let k = 0; k < nKeys; k++) {
    const u = k / (nKeys - 1);
    const a = poseAt((s + u * P) * ft);
    const w = u <= 1 - BLEND ? 0 : (() => { const x = (u - (1 - BLEND)) / BLEND; return x * x * (3 - 2 * x); })();
    if (w > 0) {
      const b = poseAt((s - P + u * P) * ft);
      for (const nm of order) a.keys[nm].slerp(b.keys[nm], w);
      a.lift += (b.lift - a.lift) * w;
      if (w > 0.5) a.touch = b.touch;
    }
    keys.push(a.keys); lift.push(a.lift); touch.push(a.touch);
  }
  /* the moments a foot lands: on the ground after a sixth of the stride or
     more off it (a foot that only grazes the ground as it rolls is not a
     second landing; the last moment is the first again: the loop goes round) */
  /* PUSHED (an animator's word: a motion made bigger than life so it reads
     at a game's size; the owner of the first real run: "Is there a different
     run model that is more dramatic"): each bone's swing away from its
     average over the stride, times `push`.  Not the feet (planted flat) nor
     the head (it would nod) */
  if (push !== 1) {
    for (const nm of order) {
      if (/Foot$|^Head$|^Neck$/.test(nm)) continue;
      const mean = new THREE.Quaternion(0, 0, 0, 0), q0 = keys[0][nm];
      for (const k of keys) { const q = k[nm], sg = q.dot(q0) < 0 ? -1 : 1; mean.x += sg * q.x; mean.y += sg * q.y; mean.z += sg * q.z; mean.w += sg * q.w; }
      mean.normalize();
      const inv = mean.clone().invert();
      for (const k of keys) {
        const d = inv.clone().multiply(k[nm]);
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        const ang = 2 * Math.acos(Math.min(1, d.w)), sn = Math.sqrt(1 - Math.min(1, d.w * d.w));
        if (sn < 1e-6) continue;
        const axis = new THREE.Vector3(d.x / sn, d.y / sn, d.z / sn);
        k[nm] = mean.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, ang * push));
      }
    }
  }
  const landings = [], n = nKeys - 1, AIR = Math.ceil(n / 6);
  for (let k = 0; k < n; k++) touch[k].forEach((on, f) => {
    if (!on) return;
    for (let j = 1; j <= AIR; j++) if (touch[(k - j + n) % n][f]) return;
    landings.push(Math.round((k / n) * 1000) / 1000);
  });
  return { keys, lift, landings: landings.sort((x, y) => x - y), duration: P * ft, source: { stride: P, first: s, seconds: P * ft, mismatch: Math.round(best.dist * 100) / 100, scale, push } };
}
