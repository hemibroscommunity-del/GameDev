/* === v2.3.7165: HIS 3D FIGURE, BUILT FROM HIS FOUR VIEWS (card ART) ===
   The owner, 2026-12-08, of the web 3D tools: "Are [they] paid services?
   Can you do it?"  (Meshy: free with credit to Meshy; Tripo's free terms
   unclear.)  So the figure is built here, from the four views he made
   (docs/design/owner-2026-12-08-mannequin/), with nothing outside:

   - SHAPE: each part (head, neck, chest, the two arms, the two legs) is a
     stack of rings, one every few picture rows: its width read off the
     FRONT view's outline at that row, its depth off the SIDE view's.  The
     head's rings are rounded squares (his head is a rounded box), the rest
     ellipses.  His ears are left out of the head's width and his nose out
     of its depth: each is a small part of its own (an ear where the front
     view is wider than his cranium, the nose where the side view reaches
     past his forehead).  Parts overlap a little where they join, so a
     bending joint opens no gap;
   - COLOUR: every corner of every ring takes its colour from the views that
     face it (front, back, his right side, his left side: the side view
     flipped), weighted by how squarely each faces it.  A side view's skin
     on his trousers is his hand in front of them, so the legs and hips
     never take skin from a side view; a side view's eye and mouth are kept
     off his head (three eyes at three-quarters) and drawn instead by a
     small PROFILE FACE on his right side, which the render shows only when
     he faces east (today's bro shows one eye in profile, none from behind);
   - BONES where his joints sit (Mixamo's names, so the render finds them):
     hips at the crotch, spine at the waist, chest at the armpit, neck,
     head; shoulders, elbows, wrists; hip joints, knees, ankles at the boot
     tops.  Each ring belongs to its part's bones, blended over a short
     stretch at every joint;
   - A RUN, made here with today's run as the guide (a long stride, fists
     up, elbows bent, a forward lean), 0.8 s a stride, his lower boot on the
     ground each moment.
   Run by ./render.mjs --views <folder> (the folder's *-front, *-side and
   *-back pictures, made solid by ./clean-views.py).
   The result is a GLB the render reads like any tool's.  Landmarks are read
   off the views, never written in: another figure drawn the same way (A
   pose, the views lined up) builds the same way. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { retargetRun } from './mocap.js';

const U = 1000;   // picture px a world unit

async function loadView(url, flip = false) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const spans = (y) => {
    const s = []; let x = 0;
    while (x < w) { if (solid(x, y)) { const x0 = x; while (x < w && solid(x, y)) x++; s.push([x0, x - 1]); } else x++; }
    return s;
  };
  let top = h, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) if (solid(x, y)) { if (y < top) top = y; bottom = y; break; }
  const px = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  /* near skin: within SKIN_R px of a skin pixel (made on first use).  A hand
     in front of his trousers is its skin AND its rim: the shadow between the
     fingers and the edge, where skin and olive mix to a grey-brown that is
     no skin colour (the owner, 2026-12-08: "a hole in his pants like a gray
     mark on his hip") */
  let nearSkin = null;
  const skinNear = (x, y) => {
    if (!nearSkin) {
      const R = SKIN_R, a = new Uint8Array(w * h), b2 = new Uint8Array(w * h);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const i = (yy * w + xx) * 4; if (d[i + 3] > 127 && isSkin([d[i], d[i + 1], d[i + 2]])) a[yy * w + xx] = 1; }
      for (let yy = 0; yy < h; yy++) { let last = -1e9; for (let xx = 0; xx < w; xx++) { if (a[yy * w + xx]) last = xx; if (xx - last <= R) b2[yy * w + xx] = 1; } last = 1e9; for (let xx = w - 1; xx >= 0; xx--) { if (a[yy * w + xx]) last = xx; if (last - xx <= R) b2[yy * w + xx] = 1; } }
      nearSkin = new Uint8Array(w * h);
      for (let xx = 0; xx < w; xx++) { let last = -1e9; for (let yy = 0; yy < h; yy++) { if (b2[yy * w + xx]) last = yy; if (yy - last <= R) nearSkin[yy * w + xx] = 1; } last = 1e9; for (let yy = h - 1; yy >= 0; yy--) { if (b2[yy * w + xx]) last = yy; if (last - yy <= R) nearSkin[yy * w + xx] = 1; } }
    }
    x = Math.round(x); y = Math.round(y);
    return x >= 0 && y >= 0 && x < w && y < h && nearSkin[y * w + x] === 1;
  };
  return { w, h, d, solid, spans, top, bottom, px, skinNear };
}

/* a picture's colour (sRGB, 0..255) as a vertex colour: glTF and three.js
   keep vertex colours LINEAR and turn them back to sRGB on the way out, so a
   colour stored as read comes out washed pale (the first build, 2026-12-08) */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const isSkin = ([r, g, b]) => r > g + 30 && r > b + 60;
const SKIN_R = 10;   // a hand's rim, picture px (the views are about 2000 tall)
const isFeature = ([r, g, b]) => (r + g + b) / 3 < 75 || (r > 205 && g > 205 && b > 205);
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/* the views' landmarks, in front-view rows */
function landmarks(F, S) {
  const H = F.bottom - F.top;
  const one = (y) => { const s = F.spans(y); return s.length ? [s[0][0], s[s.length - 1][1]] : null; };
  const width = (y) => { const s = one(y); return s ? s[1] - s[0] : 0; };
  let headMax = 0;
  for (let y = F.top; y < F.top + 0.12 * H; y++) headMax = Math.max(headMax, width(y));
  // chin: the first row under the cranium narrower than 55% of it; neck end: the last such
  let chin = F.top + 1, neckEnd;
  for (let y = F.top + 0.1 * H | 0; y < F.top + 0.45 * H; y++) if (width(y) < 0.55 * headMax) { chin = y; break; }
  for (neckEnd = chin; neckEnd < F.top + 0.45 * H && width(neckEnd) < 0.62 * headMax; neckEnd++);
  let armpit = neckEnd;
  while (armpit < F.bottom && F.spans(armpit).length < 3) armpit++;
  // the body's middle column at the armpit, and the chest's half-width there
  const mid3 = F.spans(armpit + 15).find((s) => s[0] < F.w / 2 && s[1] > F.w / 2) || [0, F.w];
  const cx = (mid3[0] + mid3[1]) / 2, chestHalf = (mid3[1] - mid3[0]) / 2;
  let crotch = armpit + 40;
  while (crotch < F.bottom && F.solid(Math.round(cx), crotch)) crotch++;
  // the waist: the first row of olive trousers across the middle; the boot tops: the last
  const olive = (y) => { const p = F.px(Math.round(cx - chestHalf * 0.5), y); return p[1] > p[0] - 10 && p[1] > p[2] + 20; };
  let waist = armpit; while (waist < crotch && !olive(waist)) waist++;
  const legX = (y) => F.spans(y).filter((s) => s[1] >= cx - chestHalf * 1.4 && s[0] <= cx + chestHalf * 1.4);
  let bootTop = crotch + 50;
  const leftLegMid = (() => { const l = legX(crotch + 40)[0]; return l ? Math.round((l[0] + l[1]) / 2) : Math.round(cx - chestHalf / 2); })();
  for (let y = crotch + 40; y < F.bottom; y++) { const p = F.px(leftLegMid, y); if (!(p[1] > p[0] - 10 && p[1] > p[2] + 20)) { bootTop = y; break; } }
  // the hands' lowest rows (the outermost spans under the armpit)
  // (down from the armpit until the arm has been gone ten rows: a boot's toe further down is not a hand)
  let handEnd = armpit;
  for (let y = armpit, gone = 0; y < F.bottom && gone < 10; y++) {
    if (F.spans(y).some((s) => s[1] < cx - chestHalf - 4)) { handEnd = y; gone = 0; } else gone++;
  }
  // his side: its middle column at the waist, and the scale between the two views
  const sMid = (() => { const ys = Math.round(S.top + (waist - F.top) * (S.bottom - S.top) / H); const s = S.spans(ys); return s.length ? (s[0][0] + s[s.length - 1][1]) / 2 : S.w / 2; })();
  return { H, headMax, chin, neckEnd, armpit, cx, chestHalf, crotch, waist, bootTop, handEnd, sMid };
}

export async function buildFromViews(opts) {
  const o = { front: '/views/mannequin-front.png', side: '/views/mannequin-side.png', back: '/views/mannequin-back.png', step: 4, seg: 40, ...opts };
  const F = await loadView(o.front), S = await loadView(o.side), B = await loadView(o.back), L = await loadView(o.side, true);
  const M = landmarks(F, S);
  const kS = (F.bottom - F.top) / (S.bottom - S.top), kB = (F.bottom - F.top) / (B.bottom - B.top);
  // a front row's matching row in the side and back views
  const sRow = (y) => Math.round(S.bottom - (F.bottom - y) / kS);
  const bRow = (y) => Math.round(B.bottom - (F.bottom - y) / kB);
  const sSpan = (y) => { const s = S.spans(Math.min(S.bottom, Math.max(S.top, sRow(y)))); return s.length ? [s[0][0], s[s.length - 1][1]] : null; };
  const bMid = (() => { const s = B.spans(bRow(M.waist)); return s.length ? (s[0][0] + s[s.length - 1][1]) / 2 : B.w / 2; })();
  const X = (col) => (col - M.cx) / U, Y = (row) => (F.bottom - row) / U, Z = (scol) => (scol - M.sMid) * kS / U;

  // ---- the parts: rows, and each row's front span and side span ----
  const capTo = (lo, hi) => (s) => (s ? [Math.max(s[0], lo), Math.min(s[1], hi)] : null);
  const fOne = (y) => { const s = F.spans(y); return s.length ? [s[0][0], s[s.length - 1][1]] : null; };
  // the cranium's width and depth above the ears and the nose cap the head's
  let craniumL = F.w, craniumR = 0, sFront = 0, sBack = S.w;
  for (let y = F.top + 4; y < F.top + 0.45 * (M.chin - F.top); y++) {
    const s = fOne(y); if (s) { craniumL = Math.min(craniumL, s[0]); craniumR = Math.max(craniumR, s[1]); }
    const t = sSpan(y); if (t) { sFront = Math.max(sFront, t[1]); sBack = Math.min(sBack, t[0]); }
  }
  const headSide = (y) => capTo(sBack, sFront)(sSpan(y));
  let earTop = 0, earBot = -1, noseTop = 0, noseBot = -1;
  for (let y = F.top; y < M.chin; y++) {
    const s = fOne(y); if (s && (s[0] < craniumL - 4 || s[1] > craniumR + 4)) { if (!earTop) earTop = y; earBot = y; }
    const t = sSpan(y); if (t && t[1] > sFront + 4) { if (!noseTop) noseTop = y; noseBot = y; }
  }
  const chestL = M.cx - M.chestHalf, chestR = M.cx + M.chestHalf;
  const armSpan = (y, side) => {
    const s = F.spans(y);
    if (y < M.armpit) {             // the arm joined to the chest: from the outline to the chest's edge (and a little into it)
      const all = s.length ? [s[0][0], s[s.length - 1][1]] : null;
      if (!all) return null;
      return side < 0 ? (all[0] < chestL - 6 ? [all[0], chestL + 14] : null) : (all[1] > chestR + 6 ? [chestR - 14, all[1]] : null);
    }
    const out = s.filter((p) => (side < 0 ? p[1] < chestL - 4 : p[0] > chestR + 4));
    return out.length ? [Math.min(...out.map((p) => p[0])), Math.max(...out.map((p) => p[1]))] : null;
  };
  let shoulderTop = M.neckEnd;
  while (shoulderTop < M.armpit && !armSpan(shoulderTop, -1)) shoulderTop++;
  const legSpan = (y, side) => {
    const yy = Math.max(y, M.crotch + 2);
    const s = F.spans(yy).filter((p) => p[1] >= chestL - 30 && p[0] <= chestR + 30);
    const pick = side < 0 ? s.filter((p) => p[0] < M.cx) : s.filter((p) => p[1] > M.cx);
    return pick.length ? (side < 0 ? pick[0] : pick[pick.length - 1]) : null;
  };
  // where his hand sits front to back: the side view's skin over his trousers
  let handZ = M.sMid, n = 0, acc = 0;
  for (let y = M.waist + 30; y <= M.handEnd; y += 3) {
    const r = sRow(y);
    for (let x = 0; x < S.w; x += 2) if (S.solid(x, r) && isSkin(S.px(x, r))) { acc += x; n++; }
  }
  if (n) handZ = acc / n;
  const chestZ = (() => { const t = sSpan(M.armpit - 40); return t ? (t[0] + t[1]) / 2 : M.sMid; })();

  const parts = [
    { name: 'head', r0: F.top, r1: M.chin + 12, ex: 3.2, front: (y) => capTo(craniumL, craniumR)(fOne(y)), side: (y) => capTo(sBack, sFront)(sSpan(y)) },
    { name: 'neck', r0: M.chin - 20, r1: M.neckEnd + 30, ex: 2, front: fOne, side: sSpan },
    { name: 'body', r0: M.neckEnd - 10, r1: M.crotch + 24, ex: 2.3, front: (y) => {
      const s = F.spans(y), mid = s.find((p) => p[0] <= M.cx && p[1] >= M.cx) || (s.length ? [s[0][0], s[s.length - 1][1]] : null);
      return mid ? [Math.max(mid[0], chestL), Math.min(mid[1], chestR)] : null;
    }, side: sSpan, trousersBelow: M.waist },
    ...[-1, 1].map((side) => ({ name: side < 0 ? 'armR' : 'armL', lr: side, r0: shoulderTop - 10, r1: M.handEnd, ex: 2, front: (y) => armSpan(y, side),
      side: (y, f) => {   // round, its middle moving from the chest's to the hand's
        const half = f ? (f[1] - f[0]) / 2 * (y > M.handEnd - (M.handEnd - M.armpit) * 0.35 ? 0.7 : 0.95) / kS : 30;
        const t = smooth(shoulderTop, M.handEnd, y), mid = chestZ * (1 - t) + handZ * t;
        return [mid - half, mid + half];
      } })),
    ...[-1, 1].map((side) => ({ name: side < 0 ? 'legR' : 'legL', lr: side, r0: M.crotch - 70, r1: F.bottom, ex: 2.2, front: (y) => legSpan(y, side), side: sSpan, trousersBelow: 0 })),
    // his ears: where the front view is wider than his cranium; a block a little behind the head's middle
    ...[-1, 1].map((side) => ({ name: side < 0 ? 'earR' : 'earL', lr: side, r0: earTop, r1: earBot, ex: 3,
      front: (y) => { const s = fOne(y); return !s ? null : side < 0 ? (s[0] < craniumL - 4 ? [s[0], craniumL + 14] : null) : (s[1] > craniumR + 4 ? [craniumR - 14, s[1]] : null); },
      side: (y) => { const t = headSide(y); if (!t) return null; const c = (t[0] + t[1]) / 2, h = (t[1] - t[0]) / 2; return [c - 0.32 * h, c + 0.12 * h]; } })),
    // his nose: where the side view reaches past his forehead
    { name: 'nose', r0: noseTop, r1: noseBot, ex: 2.6,
      front: () => [M.cx - 0.065 * M.headMax, M.cx + 0.065 * M.headMax],
      side: (y) => { const t = sSpan(y); return t && t[1] > sFront + 4 ? [sFront - 24, t[1]] : null; } },
  ];

  // ---- the bones, where his joints sit ----
  const armJoint = (side) => { const s = armSpan(M.armpit + 10, side); return s ? (s[0] + s[1]) / 2 : M.cx + side * (M.chestHalf + 50); };
  const legMid = (side) => { const s = legSpan(M.crotch + 30, side); return s ? (s[0] + s[1]) / 2 : M.cx + side * M.chestHalf / 2; };
  const shoulderRow = shoulderTop + (M.armpit - shoulderTop) * 0.35, armLen = M.handEnd - shoulderRow;
  const elbowRow = shoulderRow + armLen * 0.45, wristRow = shoulderRow + armLen * 0.78;
  const hipRow = M.crotch - 30, kneeRow = (hipRow + M.bootTop) / 2, ankleRow = M.bootTop + 20;
  const zAt = (y) => { const t = sSpan(y); return t ? Z((t[0] + t[1]) / 2) : 0; };
  const J = {
    Hips: [0, Y(M.crotch - 20), zAt(M.crotch - 20)], Spine: [0, Y(M.waist), zAt(M.waist)], Spine2: [0, Y(M.armpit), zAt(M.armpit)],
    Neck: [0, Y(M.neckEnd), zAt(M.neckEnd)], Head: [0, Y(M.chin), zAt(M.chin)], HeadTop_End: [0, Y(F.top), zAt(F.top + 30)],
  };
  for (const side of [-1, 1]) {
    const nm = side < 0 ? 'Right' : 'Left', ax = X(armJoint(side)), lx = X(legMid(side));
    const hz = Z(handZ);
    J[`${nm}Arm`] = [ax, Y(shoulderRow), Z(chestZ)];
    J[`${nm}ForeArm`] = [ax + (X(armJoint(side)) - ax), Y(elbowRow), Z(chestZ) * 0.5 + hz * 0.5];
    J[`${nm}Hand`] = [ax, Y(wristRow), hz];
    J[`${nm}UpLeg`] = [lx, Y(hipRow), zAt(hipRow)];
    J[`${nm}Leg`] = [lx, Y(kneeRow), zAt(kneeRow)];
    J[`${nm}Foot`] = [lx, Y(ankleRow), zAt(ankleRow)];
  }
  // the arms' middles follow the outline at the elbow and wrist
  for (const side of [-1, 1]) {
    const nm = side < 0 ? 'Right' : 'Left';
    for (const [b, row] of [['ForeArm', elbowRow], ['Hand', wristRow]]) { const s = armSpan(Math.round(row), side); if (s) J[`${nm}${b}`][0] = X((s[0] + s[1]) / 2); }
    /* the middle of his fist (the game holds a weapon there: anchors.json's
       hands), half way from the wrist to his fingertips; no ring follows it */
    const fistRow = (wristRow + M.handEnd) / 2, fs = armSpan(Math.round(fistRow), side);
    J[`${nm}Hand_End`] = [fs ? X((fs[0] + fs[1]) / 2) : J[`${nm}Hand`][0], Y(fistRow), Z(handZ)];
  }
  const PARENT = { Spine: 'Hips', Spine2: 'Spine', Neck: 'Spine2', Head: 'Neck', HeadTop_End: 'Head',
    RightArm: 'Spine2', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftArm: 'Spine2', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm',
    RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', RightHand_End: 'RightHand', LeftHand_End: 'LeftHand' };
  const bones = {}, order = ['Hips', ...Object.keys(PARENT)];
  for (const nm of order) {
    const b = new THREE.Bone(); b.name = nm; bones[nm] = b;
    const p = J[nm], q = PARENT[nm] ? J[PARENT[nm]] : [0, 0, 0];
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (PARENT[nm]) bones[PARENT[nm]].add(b);
  }
  const boneList = order.map((nm) => bones[nm]), bi = (nm) => order.indexOf(nm);

  // which bones a ring of a part follows, by its row: [[bone, weight], ...]
  const B2 = (a, b, t) => (t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]);
  const weightsFor = (part, row) => {
    const nm = part.lr < 0 ? 'Right' : 'Left', bl = 18;   // lr: -1 his right, 1 his left (`side` is the part's side-view span)
    switch (part.name) {
      case 'head': return B2('Neck', 'Head', smooth(M.chin + 20, M.chin - 20, row));
      case 'earL': case 'earR': case 'nose': return [['Head', 1]];
      case 'neck': return B2('Spine2', 'Neck', smooth(M.neckEnd + 25, M.neckEnd - 15, row)).map((w) => w).concat(row < M.chin + 10 ? [] : []);
      case 'body': {
        if (row < M.armpit) return B2('Spine2', 'Neck', smooth(M.neckEnd + 20, M.neckEnd - 10, row));
        if (row < M.waist) return B2('Spine', 'Spine2', smooth(M.waist, M.armpit, row));
        return B2('Hips', 'Spine', smooth(M.crotch - 20, M.waist, row));
      }
      case 'armR': case 'armL': {
        if (row < shoulderRow) return B2('Spine2', `${nm}Arm`, smooth(shoulderRow - 40, shoulderRow + 10, row));
        if (row < wristRow - bl) return B2(`${nm}Arm`, `${nm}ForeArm`, smooth(elbowRow - bl, elbowRow + bl, row));
        return B2(`${nm}ForeArm`, `${nm}Hand`, smooth(wristRow - bl, wristRow + bl, row));
      }
      default: {   // legs
        if (row < kneeRow - bl) return B2('Hips', `${nm}UpLeg`, smooth(hipRow - 40, hipRow + 10, row));
        if (row < ankleRow - bl) return B2(`${nm}UpLeg`, `${nm}Leg`, smooth(kneeRow - bl, kneeRow + bl, row));
        return B2(`${nm}Leg`, `${nm}Foot`, smooth(ankleRow - bl, ankleRow + bl, row));
      }
    }
  };

  /* his trousers' colour: the middle of the front view's thighs (each
     channel's median), for where a side view shows his hand over them */
  const TROUSERS = (() => {
    const cs = [];
    for (let y = Math.round(M.crotch + 40); y < M.bootTop - 40; y += 4) for (const side of [-1, 1]) {
      const sp = legSpan(y, side); if (!sp) continue;
      const mx = Math.round((sp[0] + sp[1]) / 2);
      for (let x = mx - 12; x <= mx + 12; x += 3) if (F.solid(x, y)) { const c = F.px(x, y); if (!isSkin(c) && !isFeature(c)) cs.push(c); }
    }
    const med = (k) => { const v = cs.map((c) => c[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
    return cs.length ? [med(0), med(1), med(2)] : [110, 115, 60];
  })();
  // colour at a point, from the views that face it
  const near = (V, x, y) => {
    x = Math.round(x); y = Math.round(y);
    if (V.solid(x, y)) return V.px(x, y);
    for (let r = 1; r <= 8; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) if (V.solid(x + dx, y + dy)) return V.px(x + dx, y + dy);
    return null;
  };
  const colourAt = (p, nrm, part, row) => {
    const fx = M.cx + p.x * U, fy = F.bottom - p.y * U;
    const sx = M.sMid + p.z * U / kS, sy = S.bottom - p.y * U / kS;
    const bx = bMid - p.x * U / kB, by = B.bottom - p.y * U / kB;
    const lx = (L.w - 1 - M.sMid) - p.z * U / kS;
    const noSideSkin = part.trousersBelow != null && row > part.trousersBelow;
    /* his trousers where a side view shows his hand over them: the trousers'
       own colour (TROUSERS, off the front view), at the side view's weight */
    const hand = noSideSkin && [S.skinNear(sx, sy), L.skinNear(lx, sy)];
    const views = [
      [Math.max(0, nrm.z) ** 2, near(F, fx, fy)], [Math.max(0, -nrm.z) ** 2, near(B, bx, by)],
      [Math.max(0, -nrm.x) ** 2, near(S, sx, sy)], [Math.max(0, nrm.x) ** 2, near(L, lx, sy)],
    ];
    let r = 0, g = 0, b = 0, w = 0;
    views.forEach(([wt, c], k) => {
      if (!c || wt <= 1e-4) return;
      if (k >= 2 && noSideSkin && (isSkin(c) || hand[k - 2])) c = TROUSERS;   // his hand in front of his trousers
      if (k >= 2 && part.name === 'head' && isFeature(c)) return;   // the profile eye goes on its own
      r += c[0] * wt; g += c[1] * wt; b += c[2] * wt; w += wt;
    });
    if (w <= 1e-4) { const c = near(F, fx, fy) || near(B, bx, by) || [200, 120, 60]; return c.map(lin); }
    return [lin(r / w), lin(g / w), lin(b / w)];
  };

  // ---- rings into geometry ----
  const geos = [];
  const ringsOf = (part) => {
    const out = [];
    for (let y = Math.max(F.top, part.r0); y <= Math.min(F.bottom, part.r1); y += o.step) {
      const f = part.front(y); if (!f || f[1] - f[0] < 2) continue;
      const s = part.side(y, f); if (!s || s[1] - s[0] < 2) continue;
      out.push({ y, cx: X((f[0] + f[1]) / 2), a: (f[1] - f[0]) / 2 / U, cz: Z((s[0] + s[1]) / 2), b: (s[1] - s[0]) / 2 * kS / U });
    }
    return out;
  };
  const ringPoint = (R, t, ex) => {
    const c = Math.cos(t), s = Math.sin(t);
    return [R.cx + R.a * Math.sign(c) * Math.abs(c) ** (2 / ex), Y(R.y), R.cz + R.b * Math.sign(s) * Math.abs(s) ** (2 / ex)];
  };
  const ringsBy = {};
  for (const part of parts) {
    const rings = ringsOf(part); ringsBy[part.name] = rings;
    if (rings.length < 2) continue;
    const seg = part.name === 'head' ? o.seg + 16 : o.seg;
    const pos = [], idx = [], rowOf = [];
    pos.push(rings[0].cx, Y(rings[0].y), rings[0].cz); rowOf.push(rings[0].y);                       // top cap
    for (const R of rings) for (let k = 0; k < seg; k++) { pos.push(...ringPoint(R, (k / seg) * Math.PI * 2, part.ex)); rowOf.push(R.y); }
    const last = rings[rings.length - 1];
    pos.push(last.cx, Y(last.y), last.cz); rowOf.push(last.y);                                          // bottom cap
    const at = (i, k) => 1 + i * seg + (k % seg), end = 1 + rings.length * seg;
    for (let k = 0; k < seg; k++) idx.push(0, at(0, k + 1), at(0, k));
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) {
      idx.push(at(i, k), at(i, k + 1), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k));
    }
    for (let k = 0; k < seg; k++) idx.push(end, at(rings.length - 1, k), at(rings.length - 1, k + 1));
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const P = geo.attributes.position, N = geo.attributes.normal, cnt = P.count;
    const col = new Float32Array(cnt * 3), si = new Uint16Array(cnt * 4), sw = new Float32Array(cnt * 4);
    const v = new THREE.Vector3(), nv = new THREE.Vector3();
    for (let i = 0; i < cnt; i++) {
      v.fromBufferAttribute(P, i); nv.fromBufferAttribute(N, i);
      col.set(colourAt(v, nv, part, rowOf[i]), i * 3);
      weightsFor(part, rowOf[i]).forEach(([bn, w], k) => { si[i * 4 + k] = bi(bn); sw[i * 4 + k] = w; });
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    geo.deleteAttribute('normal');
    geos.push(geo);
  }
  const body = mergeGeometries(geos.map((g) => g.toNonIndexed()));
  body.computeVertexNormals();

  // ---- the profile face: the side view's eye and mouth, on his right side ----
  const headRings = ringsBy.head || [];
  const pf = [], pc = [], blk = 4;
  for (let y = F.top; y < M.chin; y += blk) {
    const R = headRings.reduce((best, r) => (Math.abs(r.y - y) < Math.abs(best.y - y) ? r : best), headRings[0]);
    if (!R) break;
    const sy = Math.round(S.bottom - (F.bottom - y) / kS);
    for (let sx = 0; sx < S.w; sx += blk) {
      const c = S.solid(sx, sy) && S.px(sx, sy);
      if (!c || !isFeature(c)) continue;
      const z = Z(sx), dz = Math.min(0.999, Math.abs(z - R.cz) / R.b);
      const x = R.cx - R.a * (1 - dz ** R_EX) ** (1 / R_EX) - 0.004;
      const y0 = Y(y), y1 = Y(y + blk), z1 = Z(sx + blk);
      pf.push(x, y0, z, x, y1, z, x, y1, z1, x, y0, z, x, y1, z1, x, y0, z1);
      for (let k = 0; k < 6; k++) pc.push(lin(c[0]), lin(c[1]), lin(c[2]));
    }
  }
  const skeleton = new THREE.Skeleton(boneList);
  const root = new THREE.Group(); root.name = 'Figure';
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mesh = new THREE.SkinnedMesh(body, mat); mesh.name = 'Body';
  mesh.add(bones.Hips); root.add(mesh);
  mesh.updateMatrixWorld(true); mesh.bind(skeleton);
  if (pf.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pf, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    const n = pf.length / 3, h = bi('Head');
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, k) => (k % 4 === 0 ? h : 0)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, k) => (k % 4 === 0 ? 1 : 0)), 4));
    g.computeVertexNormals();
    const face = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    face.name = 'ProfileFace_east';
    root.add(face); face.bind(skeleton, mesh.bindMatrix);
  }

  // ---- the run: today's run as the guide ----
  /* Today's run (jog-*.png, 2026-12-08) read frame by frame: a long stride
     (the back leg out straight behind, the front thigh well up), a forward
     lean, fists at the chest with the elbows bent, the arms swinging against
     the legs.  One leg's stride in degrees, by the stride's phase (0 = his
     heel strikes): the thigh (+ forward), the knee (+ bent), the foot (+ toe
     down).  The other leg is half a stride on; each arm swings against its
     own side's leg. */
  const STRIDE = {
    thigh: [[0, 30], [0.12, 10], [0.3, -25], [0.45, -38], [0.6, -15], [0.7, 10], [0.82, 45], [0.92, 40], [1, 30]],
    knee: [[0, 15], [0.12, 40], [0.3, 25], [0.45, 25], [0.55, 70], [0.68, 115], [0.8, 85], [0.92, 35], [1, 15]],
    foot: [[0, -10], [0.12, -15], [0.3, 5], [0.45, 30], [0.6, 25], [0.8, 5], [0.92, -10], [1, -10]],
  };
  const at = (keys, f) => {   // a smooth (Catmull-Rom) loop through the keys
    f = ((f % 1) + 1) % 1;
    let k = 0; while (k < keys.length - 2 && keys[k + 1][0] <= f) k++;
    const [t1, v1] = keys[k], [t2, v2] = keys[k + 1];
    const v0 = k > 0 ? keys[k - 1][1] : keys[keys.length - 2][1], v3 = k + 2 < keys.length ? keys[k + 2][1] : keys[1][1];
    const u = (f - t1) / (t2 - t1), u2 = u * u, u3 = u2 * u;
    return 0.5 * (2 * v1 + (-v0 + v2) * u + (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 + (-v0 + 3 * v1 - 3 * v2 + v3) * u3);
  };
  const D = Math.PI / 180, LEAN = 11 * D;
  /* v2.3.7165: or a real runner's (./mocap.js; the owner of the run made
     here: "very very rough. Not a production grade animation"), when the
     render is given a recording (--motion) */
  const mo = opts.motion ? retargetRun(opts.motion, J, PARENT, 49, { push: opts.push || 1 }) : null;
  const NK = mo ? mo.keys.length : 25, DUR = mo ? mo.duration : 0.8;
  const T = Array.from({ length: NK }, (_, i) => (i / (NK - 1)) * DUR), PH = T.map((t) => t / DUR);
  const thigh = (f) => at(STRIDE.thigh, f) * D;
  const arm = (f) => (6 - 48 * Math.cos(2 * Math.PI * (f - 0.85))) * D;    // + forward; back when his own thigh is up
  const elbow = (f) => (100 + 28 * Math.max(0, Math.sin(arm(f)))) * D;      // fists to the chest, higher when forward
  const sway = (f) => Math.sin(2 * Math.PI * (f - 0.1));
  /* each bone's turn (x, y, z in radians) by the stride's phase */
  const ROT = {
    Hips: (q) => [LEAN, 6 * D * sway(q), 0],                       // the hips turn with the forward leg
    Spine: () => [4 * D, 0, 0],
    Spine2: (q) => [0, -12 * D * sway(q), 0],                      // the shoulders against them
    Neck: () => [-9 * D, 0, 0], Head: () => [-4 * D, 0, 0],
  };
  for (const [side, f, out] of [['Left', 0, 1], ['Right', 0.5, -1]]) {
    ROT[`${side}UpLeg`] = (q) => [-thigh(q + f) - LEAN, 0, 0];    // the lean taken back off the legs
    ROT[`${side}Leg`] = (q) => [at(STRIDE.knee, q + f) * D, 0, 0];
    ROT[`${side}Foot`] = (q) => [at(STRIDE.foot, q + f) * D, 0, 0];
    ROT[`${side}Arm`] = (q) => [-arm(q + f), 0, out * 8 * D];      // the elbows a little out
    ROT[`${side}ForeArm`] = (q) => [-elbow(q + f), 0, 0];
  }
  /* HIS FEET ON THE GROUND: the hips set each moment so the lower boot's
     sole just touches it (its corners at rest, read off the views, carried
     by the foot bone), lifted a little in the moment both feet are up.  A
     fixed bob let him sink through the ground or float over it. */
  const soleRow = F.bottom - 3, soles = [];
  for (const side of [-1, 1]) {
    const fs = legSpan(soleRow, side), ss = sSpan(soleRow);
    if (!fs || !ss) continue;
    const nm = `${side < 0 ? 'Right' : 'Left'}Foot`, pts = [];
    for (const x of fs) for (const z of ss) pts.push(new THREE.Vector3(X(x), Y(F.bottom), Z(z)));
    soles.push([bones[nm], skeleton.boneInverses[bi(nm)], pts]);
  }
  const hip0 = bones.Hips.position.clone(), mtx = new THREE.Matrix4(), pv = new THREE.Vector3();
  const lift = (f) => 0.012 * Math.max(0, Math.cos(4 * Math.PI * (f - 0.475))) ** 2;
  /* each moment's turn of every bone, and how high his lower boot is off the ground */
  const POSE = mo ? mo.keys : PH.map((f) => Object.fromEntries(Object.entries(ROT).map(([nm, fn]) => [nm, new THREE.Quaternion().setFromEuler(new THREE.Euler(...fn(f)))])));
  const LIFT = mo ? mo.lift : PH.map(lift);
  /* a recording's boot is down only when the runner's is (his feet leave the
     ground between steps); the run made here counts every moment, as it did */
  const down = (k) => !mo || LIFT[k] < 0.01 * Y(F.top);
  const planted = [];   // each moment: which boot is lowest, and where (forward) it is
  const hipY = PH.map((_f, k) => {
    for (const [nm, q] of Object.entries(POSE[k])) bones[nm].quaternion.copy(q);
    bones.Hips.position.copy(hip0); mesh.updateMatrixWorld(true);
    let lo = Infinity, who = -1, z = 0;
    soles.forEach(([b, inv, pts], k) => {
      mtx.multiplyMatrices(b.matrixWorld, inv);
      let zs = 0; for (const p of pts) { pv.copy(p).applyMatrix4(mtx); zs += pv.z; if (pv.y < lo) { lo = pv.y; who = k; } }
      if (who === k) z = zs / pts.length;
    });
    planted.push([down(k) ? who : -1, z]);
    return hip0.y - (Number.isFinite(lo) ? lo : 0) + LIFT[k];
  });
  /* HOW FAR THE GROUND GOES BY IN ONE STRIDE: the planted boot slides back
     (he runs on the spot), so the ground must pass under him at that pace
     for the boot to stand still on it: its backward travel between two
     moments the same boot is down, over the share of the stride they span
     (the game sets his loop by it: src/rendering/newBroRun.js loopMs) */
  let slid = 0, span = 0;
  for (let k = 1; k < planted.length; k++) if (planted[k][0] >= 0 && planted[k][0] === planted[k - 1][0] && planted[k][1] < planted[k - 1][1]) {
    slid += planted[k - 1][1] - planted[k][1]; span += PH[k] - PH[k - 1];
  }
  const strideOverHeight = span > 0 ? slid / span / Y(F.top) : 0;
  /* the moments a boot lands: the game's footfalls (JOG_FOOT_FRAMES): the
     runner's (a foot that reaches the ground); the run made here lands at
     the stride's start and half way */
  const landings = mo ? mo.landings : [0, 0.5];
  for (const b of boneList) b.quaternion.identity();
  bones.Hips.position.copy(hip0); mesh.updateMatrixWorld(true);   // back to the rest pose for the export
  const tracks = [
    ...Object.keys(POSE[0]).map((nm) => new THREE.QuaternionKeyframeTrack(`${nm}.quaternion`, T, POSE.flatMap((p) => p[nm].toArray()))),
    new THREE.VectorKeyframeTrack('Hips.position', T, PH.flatMap((f, k) => [hip0.x, hipY[k], hip0.z])),
  ];
  const run = new THREE.AnimationClip('Run', DUR, tracks);
  const glb = await new GLTFExporter().parseAsync(root, { binary: true, animations: [run] });
  const bytes = new Uint8Array(glb);
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const marks = { ...M, earTop, earBot, noseTop, noseBot, shoulderTop, shoulderRow, elbowRow, wristRow, hipRow, kneeRow, ankleRow, handZ, chestZ };
  return { motion: mo ? mo.source : 'made here', landings, glb: btoa(bin), strideOverHeight: Math.round(strideOverHeight * 1000) / 1000, hipDrop: Math.round((hip0.y - Math.min(...hipY)) * 1000), landmarks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, Math.round(v * 10) / 10])), vertices: body.attributes.position.count };
}
const R_EX = 3.2;   // the head's roundness (its rings' exponent), shared with the profile face
window.buildFromViews = buildFromViews;
