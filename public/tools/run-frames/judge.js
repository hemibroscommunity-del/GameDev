/* === v2.3.7088: THE BRO TEST PAGE'S VERDICT, FOR ONE RUN FRAME (card ART, part 6) ===
 *
 * The checks and bars are the bro test page's (public/tools/bro-test/app.js,
 * v2.3.7084; why each: docs/plan/census/ART-brotest.md), COPIED here, not
 * rewritten: that page's app.js starts itself when imported, so its functions
 * cannot be imported.  maskOf, headBox, feetOf, edgesOf, distTo and rolesOf
 * are its lines unchanged; what differs, and why:
 *   - the frame: a run frame is 128 x 128 on disk; the game recolours it
 *     doubled to 256 (spriteScale.js upscaleToFrameHeight, nearest), and every
 *     number the game keeps for it (body-anchors.json, body-tops.json,
 *     eyeMask.json) is in that 256 space.  So a frame is judged doubled, and
 *     the test page's bars mean the same thing: 2 px of 256 is one pixel of
 *     the sheet;
 *   - the recolour is called as the game bakes a RUN sheet
 *     (lookSets/body.js run(): the frame's own iris boxes, the jog's flag);
 *   - (b) eyes: a frame with no iris box (facing away, or the eye hidden) has
 *     no eye check;
 *   - (c) the crown is this frame's (body-tops.json jog-<dir>-<i>), and the
 *     head pieces are not drawn: on the run they take per-facing tunes
 *     (entityRenderer.js hairPoseTune) this page does not copy; the crown and
 *     the head's width are what they are pinned by.
 * The recolour is the game's own, the copy the bro test page holds
 * (tools/art/bro-test-sync.mjs).
 */
import { mk } from '../style/process.js';
import { recolorBodyToCanvas } from '../bro-test/game/src/rendering/bodyRecolor.js';

export const F = 256;
const A_MIN = 32;
export const BAR = {
  headPx: 2, feetPx: 2, outlineNear: 2, outlineShare: 0.9, roleMatch: 0.85, irisOnPupil: 0.8, unexplained: 0.005, widthPx: 3,
};
const P1 = { 1: [214, 48, 40], 2: [40, 196, 52], 3: [44, 64, 210], 4: [251, 3, 247] };
const P2 = { 1: [60, 190, 200], 2: [205, 70, 190], 3: [200, 200, 40], 4: [5, 249, 9] };
const REFS = { 1: 149, 2: 112, 3: 75 };
export const ROLE_NAME = { 1: 'skin', 2: 'trousers', 3: 'boots', 4: 'eyes' };

const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
export const pixels = (c) => ctxOf(c).getImageData(0, 0, c.width, c.height).data;

/** a 128 frame doubled to the game's 256 frame, nearest (as the game does) */
export function doubled(c128) {
  const c = mk(F, F); const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(c128, 0, 0, F, F);
  return c;
}

function maskOf(d) {
  const m = new Uint8Array(F * F);
  for (let p = 0; p < F * F; p++) m[p] = d[p * 4 + 3] > A_MIN ? 1 : 0;
  const lab = new Int32Array(F * F).fill(-1);
  const st = [];
  for (let p0 = 0; p0 < F * F; p0++) {
    if (!m[p0] || lab[p0] >= 0) continue;
    const comp = [];
    lab[p0] = p0; st.push(p0);
    while (st.length) {
      const p = st.pop(); comp.push(p);
      const x = p % F, y = (p / F) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= F || ny >= F) continue;
        const q = ny * F + nx;
        if (m[q] && lab[q] < 0) { lab[q] = p0; st.push(q); }
      }
    }
    if (comp.length <= 12) for (const p of comp) m[p] = 0;
  }
  return m;
}

function headBox(m) {
  let top = -1;
  for (let y = 0; y < F && top < 0; y++) for (let x = 0; x < F; x++) if (m[y * F + x]) { top = y; break; }
  if (top < 0) return null;
  const end = Math.min(top + 90, F);
  const widths = [];
  for (let r = top; r < end; r++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < F; x++) if (m[r * F + x]) { if (x0 < 0) x0 = x; x1 = x; }
    if (x0 >= 0) widths.push([r, x1 - x0 + 1]);
  }
  if (!widths.length) return null;
  let peakW = 0, peakI = 0;
  widths.forEach(([, w], i) => { if (w > peakW) { peakW = w; peakI = i; } });
  const after = widths.slice(peakI);
  let bottom;
  if (after.length < 2) bottom = widths[widths.length - 1][0];
  else { let best = after[0]; for (const a of after) if (a[1] < best[1]) best = a; bottom = best[0]; }
  let left = F, right = 0;
  for (let r = top; r <= bottom; r++) for (let x = 0; x < F; x++) if (m[r * F + x]) { if (x < left) left = x; if (x > right) right = x; }
  if (right < left) return null;
  return { top, bottom, left, right, cx: (left + right) >> 1, width: right - left + 1, height: bottom - top + 1 };
}

function feetOf(m) {
  let sole = -1;
  for (let y = F - 1; y >= 0 && sole < 0; y--) for (let x = 0; x < F; x++) if (m[y * F + x]) { sole = y; break; }
  if (sole < 0) return null;
  let left = F, right = -1;
  for (let y = Math.max(0, sole - 15); y <= sole; y++) for (let x = 0; x < F; x++) if (m[y * F + x]) { if (x < left) left = x; if (x > right) right = x; }
  return { sole, left, right };
}

function edgesOf(m) {
  const e = new Uint8Array(F * F);
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    const p = y * F + x;
    if (!m[p]) continue;
    if (x === 0 || y === 0 || x === F - 1 || y === F - 1 || !m[p - 1] || !m[p + 1] || !m[p - F] || !m[p + F]) e[p] = 1;
  }
  return e;
}

function distTo(e) {
  const D = new Float32Array(F * F).fill(1e9);
  for (let p = 0; p < F * F; p++) if (e[p]) D[p] = 0;
  const R2 = Math.SQRT2;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    const p = y * F + x;
    let v = D[p];
    if (x > 0) v = Math.min(v, D[p - 1] + 1);
    if (y > 0) {
      v = Math.min(v, D[p - F] + 1);
      if (x > 0) v = Math.min(v, D[p - F - 1] + R2);
      if (x < F - 1) v = Math.min(v, D[p - F + 1] + R2);
    }
    D[p] = v;
  }
  for (let y = F - 1; y >= 0; y--) for (let x = F - 1; x >= 0; x--) {
    const p = y * F + x;
    let v = D[p];
    if (x < F - 1) v = Math.min(v, D[p + 1] + 1);
    if (y < F - 1) {
      v = Math.min(v, D[p + F] + 1);
      if (x < F - 1) v = Math.min(v, D[p + F + 1] + R2);
      if (x > 0) v = Math.min(v, D[p + F - 1] + R2);
    }
    D[p] = v;
  }
  return D;
}

/** the game's own recolour, as it bakes a run sheet (lookSets/body.js run()) */
export function recolour(c, T, eyes) {
  return recolorBodyToCanvas(c, T[1] || null, T[2] || null, T[3] || null, null, F,
    T[4] || null, [eyes || []], null, undefined, true, null, false, null, false, false);
}

function rolesOf(c, eyes) {
  const d = pixels(c);
  const kd = pixels(recolour(c, {}, eyes));
  const f1 = pixels(recolour(c, P1, eyes)), f2 = pixels(recolour(c, P2, eyes));
  const recol = (i, T, ref) => {
    const k = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / ref;
    return [Math.min(255, Math.round(T[0] * k)), Math.min(255, Math.round(T[1] * k)), Math.min(255, Math.round(T[2] * k))];
  };
  const out = (i, r, L) => (r === 0 ? [kd[i], kd[i + 1], kd[i + 2]] : r === 4 ? L[4] : recol(i, L[r], REFS[r]));
  const near = (o, i, rgb) => {
    const a = d[i + 3];
    for (let k = 0; k < 3; k++) if (Math.abs(o[i + k] * a / 255 - rgb[k] * a / 255) > 1.01) return false;
    return true;
  };
  const role = new Int8Array(F * F).fill(0);
  let opaque = 0, unexplained = 0;
  for (let p = 0; p < F * F; p++) {
    const i = p * 4;
    if (d[i + 3] === 0) continue;
    opaque++;
    let r = -1;
    for (const cand of [0, 1, 2, 3, 4]) if (near(f1, i, out(i, cand, P1)) && near(f2, i, out(i, cand, P2))) { r = cand; break; }
    role[p] = r;
    if (r < 0) unexplained++;
  }
  let iris = 0, onPupil = 0;
  for (let p = 0; p < F * F; p++) {
    if (role[p] !== 4) continue;
    iris++;
    const i = p * 4;
    if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 90) onPupil++;
  }
  return { role, opaque, unexplained, iris, onPupil };
}

/** c: the frame DOUBLED (256 x 256) */
export function analyse(c, eyes) {
  const d = pixels(c);
  const m = maskOf(d);
  return { c, m, head: headBox(m), feet: feetOf(m), edge: edgesOf(m), roles: rolesOf(c, eyes) };
}

/** the 128 frame's pixels (y * 128 + x) whose doubled pixels any rule fails to explain */
export function unexplainedCells(an) {
  const half = F / 2, bad = new Uint8Array(half * half);
  let n = 0;
  for (let p = 0; p < F * F; p++) if (an.roles.role[p] < 0) { const x = (p % F) >> 1, y = ((p / F) | 0) >> 1; if (!bad[y * half + x]) { bad[y * half + x] = 1; n++; } }
  return { bad, n };
}

const pct = (x, dp = 0) => (100 * x).toFixed(dp) + '%';
function moves(o) { return Object.entries(o).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', '); }

/** today's frame (o) against the remake (r); crown: body-tops.json's point for this frame */
export function compare(o, r, crown) {
  const res = { checks: [], why: [] };
  const H = r.head, Ho = o.head;
  const head = H && Ho ? { top: H.top - Ho.top, bottom: H.bottom - Ho.bottom, left: H.left - Ho.left, right: H.right - Ho.right } : null;
  const headMax = head ? Math.max(...Object.values(head).map(Math.abs)) : 99;
  const ft = r.feet, fo = o.feet;
  const feet = ft && fo ? { sole: ft.sole - fo.sole, left: ft.left - fo.left, right: ft.right - fo.right } : null;
  const feetMax = feet ? Math.max(...Object.values(feet).map(Math.abs)) : 99;
  const dR = distTo(r.edge), dO = distTo(o.edge);
  let nE = 0, nNear = 0;
  const far = [];
  for (let p = 0; p < F * F; p++) {
    if (o.edge[p]) { nE++; if (dR[p] <= BAR.outlineNear) nNear++; far.push(dR[p]); }
    if (r.edge[p]) { nE++; if (dO[p] <= BAR.outlineNear) nNear++; far.push(dO[p]); }
  }
  far.sort((a, b) => a - b);
  const outline = { share: nE ? nNear / nE : 0, p95: far.length ? far[Math.floor(far.length * 0.95)] : 99 };
  const aPass = headMax <= BAR.headPx && feetMax <= BAR.feetPx && outline.share >= BAR.outlineShare;
  res.a = { head, headMax, feet, feetMax, outline, pass: aPass };
  if (headMax > BAR.headPx) res.why.push(head ? `his head is ${headMax} px off today's (${moves(head)})` : 'no head was found');
  if (feetMax > BAR.feetPx) res.why.push(feet ? `his feet are ${feetMax} px off (${moves(feet)})` : 'no feet were found');
  if (outline.share < BAR.outlineShare) res.why.push(`only ${pct(outline.share)} of his outline is within ${BAR.outlineNear} px of today's`);
  const ro = o.roles.role, rr = r.roles.role;
  const dice = {};
  for (const k of [1, 2, 3]) {
    let a = 0, b = 0, both = 0;
    for (let p = 0; p < F * F; p++) { const x = ro[p] === k, y = rr[p] === k; if (x) a++; if (y) b++; if (x && y) both++; }
    dice[k] = a + b ? (2 * both) / (a + b) : 1;
  }
  const un = r.roles.opaque ? r.roles.unexplained / r.roles.opaque : 1;
  const eyeCheck = o.roles.iris > 0;
  const irisShare = r.roles.iris ? r.roles.onPupil / r.roles.iris : 0;
  const eyeOk = !eyeCheck || irisShare >= BAR.irisOnPupil;
  const bPass = dice[1] >= BAR.roleMatch && dice[2] >= BAR.roleMatch && dice[3] >= BAR.roleMatch && un <= BAR.unexplained && eyeOk;
  res.b = { dice, un, eyeCheck, irisShare, pass: bPass };
  for (const k of [1, 2, 3]) if (dice[k] < BAR.roleMatch) res.why.push(`the ${ROLE_NAME[k]} picker would recolour only ${pct(dice[k])} of the same ${ROLE_NAME[k]} pixels`);
  if (un > BAR.unexplained) res.why.push(`${pct(un, 1)} of his pixels change colour in a way the recolour's rules do not expect`);
  if (!eyeOk) res.why.push(`the eye-colour picker would paint ${pct(1 - irisShare)} of its pixels off his pupils`);
  const cDx = H && crown ? H.cx - crown[0] : 0, cDy = H && crown ? H.top - crown[1] : 0;
  const dW = H && Ho ? H.width - Ho.width : 99;
  /* the crown is measured against today's head too: body-tops.json was made
     from an earlier cut of some sheets, so what must hold is that the remake
     moves no further from it than today's frame does */
  const oDx = Ho && crown ? Ho.cx - crown[0] : 0, oDy = Ho && crown ? Ho.top - crown[1] : 0;
  const cOff = Math.max(Math.abs(cDx - oDx), Math.abs(cDy - oDy));
  const cPass = !!H && cOff <= BAR.headPx && Math.abs(dW) <= BAR.widthPx;
  res.c = { cDx, cDy, oDx, oDy, cOff, dW, pass: cPass };
  if (!cPass && H) res.why.push(`a hat or hair would sit ${cOff} px further off his crown than today` + (dW ? ` on a head ${Math.abs(dW)} px ${dW > 0 ? 'wider' : 'narrower'}` : ''));
  res.pass = aPass && bPass && cPass;
  return res;
}

/** the bounding-box fit (the test page's fitted()): how far and how much a
    tool would move and resize the remake to line it up with today's, in the
    128 frame's pixels */
export function fitOf(r, o) {
  const bb = (m) => { let x0 = F, y0 = F, x1 = -1, y1 = -1; for (let p = 0; p < F * F; p++) if (m[p]) { const x = p % F, y = (p / F) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };
  const a = bb(r.m), b = bb(o.m);
  if (a.x1 < 0) return null;
  let s = (b.y1 - b.y0 + 1) / (a.y1 - a.y0 + 1);
  /* a size within 4% is his own (a pixel or two of the cut-out), and the move
     is in WHOLE frame pixels (2 of the doubled frame): half a pixel would
     split every block of the picture across two frame pixels, and blur him */
  if (Math.abs(s - 1) < 0.04) s = 1;
  const cxA = (a.x0 + a.x1 + 1) / 2, cxB = (b.x0 + b.x1 + 1) / 2;
  const snap = (v) => 2 * Math.round(v / 2);
  /* in 256 space: x' = s * x + tx, y' = s * y + ty */
  const tx = snap(cxB - cxA * s), ty = snap((b.y1 + 1) - (a.y1 + 1) * s);
  return { s, tx, ty, dx: Math.round((cxB - cxA) / 2), dy: Math.round(((b.y1 + 1) - (a.y1 + 1)) / 2) };
}
