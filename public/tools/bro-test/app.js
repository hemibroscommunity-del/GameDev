/* ═══ v2.3.7084: THE ONE-POSE TEST (card ART, part 4) ═══
 *
 * The owner asked whether the bro can be remade as HD pixel art or painted
 * "and it would need to work with recoloring and the trait picker".  This page
 * hands over his exact standing picture, the prompts, takes ChatGPT's remake
 * back and judges it at once against the game's own numbers.  Why each check
 * and its bar: docs/plan/census/ART-brotest.md.
 *
 * THE RECOLOUR IS THE GAME'S OWN: ./game/src/ is src/rendering/bodyRecolor.js
 * and the modules it imports, byte for byte (tools/art/bro-test-sync.mjs; a
 * static page cannot load src/, Pages serves only the build).  It is called
 * argument for argument as the game bakes a standing body
 * (src/rendering/lookSets/body.js run()).  The roles (skin, trousers, boots,
 * iris, kept) are found the way tools/art/role-bake.mjs finds them: run with
 * two probe looks whose colours no art pixel has, and ask of each pixel which
 * rule explains what came out; a pixel no rule explains is `unexplained`.
 *
 * THE HEAD BOX is tools/derive_body_anchors.py head_box(), in JS: on today's
 * picture it must give body-anchors.json's stand-south-0 entry exactly (the
 * control).  The hair, the hat and the monkey's face are placed the way
 * entityRenderer.js _placeTrait places them for a standing south frame: the
 * piece's own anchor pinned on the body's crown (body-tops.json) plus its
 * crownNudge, scaled by its meta's scale and 256 / its texture's width.
 *
 * Nothing here enters the game.  A chosen picture is kept in this browser
 * (IndexedDB `bt-bro-test`), never uploaded.  No layout is read inside a
 * frame: sizes are CSS, the canvases are drawn once a result.
 */
import { blobToCanvas, keyOut, mk } from '../style/process.js';
import { HD_STYLE, objectBackground } from '../style/bible.js';
import { recolorBodyToCanvas } from './game/src/rendering/bodyRecolor.js';
import { COPIED, SKIN_CATALOG, PANTS_CATALOG, SHOES_CATALOG, EYE_RECTS_STAND_SOUTH } from './game/tables.js';

const $ = (id) => document.getElementById(id);
const F = 256;                       /* the frame: stand-south.png is one 256 x 256 frame */
const A_MIN = 32;                    /* derive_body_anchors.py ALPHA_THRESHOLD */
const SPRITE = '../../sprites/player/stand-south.png';
const BODY_ANCHORS = '../../sprites/player/body-anchors.json';
const BODY_TOPS = '../../sprites/player/body-tops.json';
const TRAITS = [
  { id: 'hair', label: 'Hair (Wavy)', dir: '../../sprites/traits/hair/wavy/' },
  { id: 'hat', label: 'Hat (Beanie)', dir: '../../sprites/traits/headwear/beanie/' },
  { id: 'monkey', label: "Monkey's face", dir: '../../sprites/traits/species/monkey/' },
];

/* the bars a remake must meet, each with its reason (the census has more) */
const BAR = {
  headPx: 2,        /* a hat or hair is pinned to the head's top: 2 px of 256 is one pixel on the phone (held at half size) */
  feetPx: 2,        /* the same for the soles and the boots' sides */
  outlineNear: 2,   /* an outline pixel counts as in place within 2 px */
  outlineShare: 0.9,/* ...and 9 of 10 of them must be */
  roleMatch: 0.85,  /* skin, trousers, boots: the same pixels recolour (overlap, Dice) */
  irisOnPupil: 0.8, /* of the pixels the eye-colour picker paints, this share must be his dark pupil */
  unexplained: 0.005,
  widthPx: 3,       /* a head this much wider or narrower and a hat no longer fits it */
};

/* the probe looks (role-bake.mjs P1C / P2C): colours no art pixel has */
const P1 = { 1: [214, 48, 40], 2: [40, 196, 52], 3: [44, 64, 210], 4: [251, 3, 247] };
const P2 = { 1: [60, 190, 200], 2: [205, 70, 190], 3: [200, 200, 40], 4: [5, 249, 9] };
const REFS = { 1: 149, 2: 112, 3: 75 };   /* bodyRecolor.js SKIN_REF, PANTS_REF, SHOES_REF */
const ROLE_NAME = { 1: 'skin', 2: 'trousers', 3: 'boots', 4: 'eyes' };

const S = {
  orig: null,            /* the control's analysis */
  anchors: null, tops: null,
  traits: Object.create(null),   /* id -> { img, meta } */
  picks: Object.create(null),    /* slot -> File/Blob */
};

/* ── pictures ── */
function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('could not load ' + src));
    im.src = src;
  });
}
const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
const pixels = (c) => ctxOf(c).getImageData(0, 0, c.width, c.height).data;
function canvasOf(img) {
  const c = mk(img.naturalWidth || img.width, img.naturalHeight || img.height);
  ctxOf(c).drawImage(img, 0, 0);
  return c;
}

/* a smooth shrink in halves (a one-step shrink of more than 2x skips pixels) */
function shrinkTo(src, w, h) {
  let cur = src;
  while (cur.width / 2 >= w && cur.height / 2 >= h) {
    const n = mk(Math.round(cur.width / 2), Math.round(cur.height / 2));
    const g = n.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  const out = mk(w, h);
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = cur.width !== w || cur.height !== h;
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, w, h);
  return out;
}

/* ChatGPT's picture onto the game's 256 x 256 frame: the prompt asks for the
   same square canvas, so the whole picture is scaled to 256 (a picture that
   is not square: its middle square, said in the result) */
function toGrid(c) {
  const note = [];
  let src = c;
  if (Math.abs(c.width - c.height) > 2) {
    const s = Math.min(c.width, c.height);
    const sq = mk(s, s);
    sq.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, s, s);
    src = sq;
    note.push(`Your picture was ${c.width} x ${c.height}, not square: its middle square was used.`);
  }
  if (src.width === F) return { c: src, note };
  if (src.width < F) {
    const up = mk(F, F); const g = up.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, F, F);
    return { c: up, note };
  }
  return { c: shrinkTo(src, F, F), note };
}

/* ── the silhouette, the head box, the feet, the outline ── */
function maskOf(d) {
  const m = new Uint8Array(F * F);
  for (let p = 0; p < F * F; p++) m[p] = d[p * 4 + 3] > A_MIN ? 1 : 0;
  /* specks of 12 px or fewer are dropped (a leftover of the cut-out would
     otherwise be his "top"); today's picture has none that change a number */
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

/* tools/derive_body_anchors.py head_box(), line for line */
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

/* the feet: the soles' row, and the boots' outer sides over the last 16 rows */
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

/* distance to the nearest set pixel (two-pass chamfer, 1 and 1.414) */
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

/* ── the game's own recolour ── */
/* buildBodySheet's call for a standing sheet (lookSets/body.js run()) */
function recolour(c, T) {
  return recolorBodyToCanvas(c, T[1] || null, T[2] || null, T[3] || null, null, F,
    T[4] || null, EYE_RECTS_STAND_SOUTH, null, undefined, false, null, false, null, false, false);
}

/* every pixel's role, role-bake.mjs's way: 0 kept, 1 skin, 2 trousers,
   3 boots, 4 iris; -1 nothing explains it */
function rolesOf(c) {
  const d = pixels(c);
  const kd = pixels(recolour(c, {}));
  const f1 = pixels(recolour(c, P1)), f2 = pixels(recolour(c, P2));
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
  /* the iris pixels: how many land on a dark pupil in the art */
  let iris = 0, onPupil = 0;
  for (let p = 0; p < F * F; p++) {
    if (role[p] !== 4) continue;
    iris++;
    const i = p * 4;
    if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 90) onPupil++;
  }
  return { role, opaque, unexplained, iris, onPupil };
}

function analyse(c) {
  const d = pixels(c);
  const m = maskOf(d);
  return { c, m, head: headBox(m), feet: feetOf(m), edge: edgesOf(m), roles: rolesOf(c) };
}

/* ── judging a remake against today's ── */
function compare(o, r) {
  const res = { checks: [], why: [] };
  /* (a) does he line up */
  const H = r.head, Ho = o.head;
  const head = H ? { top: H.top - Ho.top, bottom: H.bottom - Ho.bottom, left: H.left - Ho.left, right: H.right - Ho.right } : null;
  const headMax = head ? Math.max(...Object.values(head).map(Math.abs)) : 99;
  const ft = r.feet, fo = o.feet;
  const feet = ft ? { sole: ft.sole - fo.sole, left: ft.left - fo.left, right: ft.right - fo.right } : null;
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
  if (headMax > BAR.headPx) res.why.push(head ? `his head is ${headMax} px off the game's head box (${moves(head)})` : 'no head was found');
  if (feetMax > BAR.feetPx) res.why.push(feet ? `his feet are ${feetMax} px off (${moves(feet)})` : 'no feet were found');
  if (outline.share < BAR.outlineShare) res.why.push(`only ${pct(outline.share)} of his outline is within ${BAR.outlineNear} px of today's`);
  /* (b) does he still recolour */
  const ro = o.roles.role, rr = r.roles.role;
  const dice = {};
  for (const k of [1, 2, 3]) {
    let a = 0, b = 0, both = 0;
    for (let p = 0; p < F * F; p++) { const x = ro[p] === k, y = rr[p] === k; if (x) a++; if (y) b++; if (x && y) both++; }
    dice[k] = a + b ? (2 * both) / (a + b) : 1;
  }
  const un = r.roles.opaque ? r.roles.unexplained / r.roles.opaque : 1;
  const irisShare = r.roles.iris ? r.roles.onPupil / r.roles.iris : 0;
  const bPass = dice[1] >= BAR.roleMatch && dice[2] >= BAR.roleMatch && dice[3] >= BAR.roleMatch && un <= BAR.unexplained && irisShare >= BAR.irisOnPupil;
  res.b = { dice, un, irisShare, pass: bPass };
  for (const k of [1, 2, 3]) if (dice[k] < BAR.roleMatch) res.why.push(`the ${ROLE_NAME[k]} picker would recolour only ${pct(dice[k])} of the same ${ROLE_NAME[k]} pixels`);
  if (un > BAR.unexplained) res.why.push(`${pct(un, 1)} of his pixels change colour in a way the recolour's rules do not expect`);
  if (irisShare < BAR.irisOnPupil) res.why.push(`the eye-colour picker would paint ${pct(1 - irisShare)} of its pixels off his pupils`);
  /* (c) do the head pieces fit */
  const crown = S.tops['stand-south-0'];
  const cDx = H ? H.cx - crown[0] : 99, cDy = H ? H.top - crown[1] : 99, dW = H ? H.width - Ho.width : 99;
  const cPass = Math.abs(cDx) <= BAR.headPx && Math.abs(cDy) <= BAR.headPx && Math.abs(dW) <= BAR.widthPx;
  res.c = { cDx, cDy, dW, pass: cPass };
  if (!cPass && H) res.why.push(`a hat or hair would sit ${Math.max(Math.abs(cDx), Math.abs(cDy))} px off his crown` + (dW ? ` on a head ${Math.abs(dW)} px ${dW > 0 ? 'wider' : 'narrower'}` : ''));
  res.pass = aPass && res.b.pass && cPass;
  return res;
}

function shift(f) {
  const a = f.dx ? `${Math.abs(f.dx)} px ${f.dx > 0 ? 'right' : 'left'}` : '', b = f.dy ? `${Math.abs(f.dy)} px ${f.dy > 0 ? 'down' : 'up'}` : '';
  return [a, b].filter(Boolean).join(' and ') || 'not moved';
}
function moves(o) { return Object.entries(o).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', '); }
function pct(x, dp = 0) { return (100 * x).toFixed(dp) + '%'; }

/* a bounding-box fit: what a tool could do by moving and resizing the whole
   picture (only reported, when the picture as it comes does not line up) */
function fitted(r, o) {
  const bb = (m) => { let x0 = F, y0 = F, x1 = -1, y1 = -1; for (let p = 0; p < F * F; p++) if (m[p]) { const x = p % F, y = (p / F) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };
  const a = bb(r.m), b = bb(o.m);
  if (a.x1 < 0) return null;
  const s = (b.y1 - b.y0 + 1) / (a.y1 - a.y0 + 1);
  const cxA = (a.x0 + a.x1 + 1) / 2, cxB = (b.x0 + b.x1 + 1) / 2;
  const c = mk(F, F); const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.setTransform(s, 0, 0, s, cxB - cxA * s, (b.y1 + 1) - (a.y1 + 1) * s);
  g.drawImage(r.c, 0, 0);
  const an = analyse(c);
  return { s, dx: Math.round(cxB - cxA), dy: Math.round((b.y1 + 1) - (a.y1 + 1)), res: compare(o, an) };
}

/* ── the head pieces, placed as _placeTrait places them (stand, south, no mirror) ── */
function drawTrait(g, t) {
  const meta = t.meta, dir = 'south';
  const pick = (obj) => obj && (obj[dir] != null ? obj[dir] : undefined);
  const crown = S.tops['stand-south-0'];
  const anchor = pick(meta.anchors);
  if (!anchor) return;
  const nudge = pick(meta.crownNudge) || [0, 0];
  const dscale = (pick(meta.scale) || 1);
  const norm = F / (t.img.naturalWidth || F);
  const k = dscale * norm;
  const w = t.img.naturalWidth * k, h = t.img.naturalHeight * k;
  /* the sprite's anchor is anchorPx / 256 of its texture */
  const x = crown[0] + nudge[0] - (anchor[0] / F) * w;
  const y = crown[1] + nudge[1] - (anchor[1] / F) * h;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(t.img, x, y, w, h);
}

/* ── drawing the results ── */
const CROP = { x: 64, y: 16, w: 128, h: 224 };      /* the figure's part of the frame */
const HEAD_CROP = { x: 72, y: 0, w: 112, h: 112 };

function pic(src, crop, label, zoom = 3) {
  const box = document.createElement('div'); box.className = 'pic';
  const c = mk(crop.w * zoom, crop.h * zoom);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  box.append(c);
  if (label) { const s = document.createElement('span'); s.textContent = label; box.append(s); }
  return box;
}

function differencePicture(o, r) {
  const c = mk(F, F); const g = c.getContext('2d');
  const id = g.createImageData(F, F); const d = id.data;
  for (let p = 0; p < F * F; p++) {
    const a = o.m[p], b = r.m[p], i = p * 4;
    let col = null;
    if (a && b) col = (o.edge[p] || r.edge[p]) ? [200, 200, 200] : [92, 98, 96];
    else if (a) col = [255, 77, 77];
    else if (b) col = [56, 217, 245];
    if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
  }
  /* the game's head box, the crown point and the soles' row, in brass */
  const hb = S.anchors['stand-south-0'].head;
  const put = (x, y) => { if (x < 0 || y < 0 || x >= F || y >= F) return; const i = (y * F + x) * 4; d[i] = 216; d[i + 1] = 168; d[i + 2] = 95; d[i + 3] = 255; };
  for (let x = hb.left[0]; x <= hb.right[0]; x += 2) { put(x, hb.top[1] - 1); put(x, hb.bottom[1]); }
  for (let y = hb.top[1]; y <= hb.bottom[1]; y += 2) { put(hb.left[0] - 1, y); put(hb.right[0] + 1, y); }
  for (let x = o.feet.left; x <= o.feet.right; x += 2) put(x, o.feet.sole + 1);
  g.putImageData(id, 0, 0);
  return c;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const li = (ul, html) => { const l = el('li'); l.innerHTML = html; ul.append(l); };
const pf = (ok) => (ok ? '<span class="p">pass</span>' : '<span class="f">fail</span>');

const SKIN_SHOW = ['pale', 'honey', 'brown', 'ebony'];
const OUTFITS = [['blue', 'brown'], ['red', 'white'], ['black', 'tan']];
const tgt = (cat, id) => { const e = cat.find((x) => x.id === id); return e ? e.target : null; };

function verdictLine(res, fit) {
  const v = el('div', 'verdict ' + (res.pass ? 'ok' : 'bad'));
  if (res.pass) {
    v.textContent = 'This remake would work.';
    const s = el('small', null, `Head within ${res.a.headMax} px, feet within ${res.a.feetMax} px, ${pct(res.a.outline.share)} of the outline in place; skin ${pct(res.b.dice[1])}, trousers ${pct(res.b.dice[2])}, boots ${pct(res.b.dice[3])} recolour the same; the head pieces sit within ${Math.max(Math.abs(res.c.cDx), Math.abs(res.c.cDy))} px. At today's size, so no extra memory.`);
    v.append(s);
  } else {
    v.textContent = 'It would not, because:';
    const ul = el('ul', 'nums');
    for (const w of res.why) ul.append(el('li', null, w));
    v.append(ul);
    if (fit) {
      const f = fit.res;
      const s = el('small', null, f.a.pass && f.c.pass
        ? `Moved ${shift(fit)} and made ${Math.round(fit.s * 100)}% of its size by a tool, his shape would line up (head within ${f.a.headMax} px, ${pct(f.a.outline.share)} of the outline in place)${f.b.pass ? ' and recolour' : ', but the recolour still fails'}: so it is where he stands on the picture, not his shape.`
        : `Even moved and resized by a tool to fit (${shift(fit)}, ${Math.round(fit.s * 100)}% of its size), his shape would not match: ${f.why.join('; ') || 'see above'}.`);
      v.append(s);
    }
  }
  return v;
}

function renderResult(host, title, r, res, fit, notes) {
  host.textContent = '';
  host.append(el('h3', null, title));
  for (const n of notes || []) host.append(el('p', 'mut', n));
  host.append(verdictLine(res, fit));
  const o = S.orig;
  /* (a) */
  host.append(el('h3', null, '(a) Does he line up?'));
  const pa = el('div', 'trio');
  pa.append(pic(o.c, CROP, 'Today'), pic(r.c, CROP, 'Remake'), pic(differencePicture(o, r), CROP, 'Difference'));
  host.append(pa);
  const key = el('p', 'key');
  key.innerHTML = 'Difference: <span class="sw" style="background:#ff4d4d"></span>only today\'s <span class="sw" style="background:#38d9f5"></span>only the remake <span class="sw" style="background:#5c6260"></span>both <span class="sw" style="background:#d8a85f"></span>the game\'s head box and soles';
  host.append(key);
  const ua = el('ul', 'nums');
  li(ua, `Head box (the game's, from body-anchors.json: ${o.head.width} x ${o.head.height} px): moved ${res.a.head ? moves(res.a.head) : "not found"}. ${pf(res.a.headMax <= BAR.headPx)} (bar: ${BAR.headPx} px)`);
  li(ua, `Feet: moved ${res.a.feet ? moves(res.a.feet) : 'not found'}. ${pf(res.a.feetMax <= BAR.feetPx)} (bar: ${BAR.feetPx} px)`);
  li(ua, `Outline: ${pct(res.a.outline.share)} within ${BAR.outlineNear} px of today's; 95% of it within ${res.a.outline.p95.toFixed(1)} px. ${pf(res.a.outline.share >= BAR.outlineShare)} (bar: ${pct(BAR.outlineShare)})`);
  host.append(ua);
  /* (b) */
  host.append(el('h3', null, '(b) Does he still recolour?'));
  host.append(el('p', 'mut', "The game's own recolour, run on each: four skin colours, then three trouser and boot colours."));
  const skins = SKIN_SHOW.map((id) => [id, tgt(SKIN_CATALOG, id)]);
  for (const [lab, src] of [['Today', o.c], ['Remake', r.c]]) {
    host.append(el('div', 'rowlab', lab));
    const row = el('div', 'five');
    row.append(pic(src, CROP, 'as drawn', 1));
    for (const [id, T] of skins) row.append(pic(recolour(src, { 1: T }), CROP, id, 1));
    host.append(row);
  }
  for (const [lab, src] of [['Today', o.c], ['Remake', r.c]]) {
    host.append(el('div', 'rowlab', lab + ': trousers and boots'));
    const row = el('div', 'five');
    for (const [pid, sid] of OUTFITS) row.append(pic(recolour(src, { 2: tgt(PANTS_CATALOG, pid), 3: tgt(SHOES_CATALOG, sid) }), CROP, `${pid} / ${sid}`, 1));
    row.append(pic(recolour(src, { 4: [40, 150, 230] }), HEAD_CROP, 'blue eyes', 1));
    host.append(row);
  }
  const ub = el('ul', 'nums');
  li(ub, `Skin: ${pct(res.b.dice[1])} of the same pixels recolour as skin. ${pf(res.b.dice[1] >= BAR.roleMatch)}`);
  li(ub, `Trousers: ${pct(res.b.dice[2])}. ${pf(res.b.dice[2] >= BAR.roleMatch)}`);
  li(ub, `Boots: ${pct(res.b.dice[3])}. ${pf(res.b.dice[3] >= BAR.roleMatch)} (bar for each: ${pct(BAR.roleMatch)})`);
  li(ub, `Eyes: ${pct(res.b.irisShare)} of what the eye-colour picker paints lands on his pupils. ${pf(res.b.irisShare >= BAR.irisOnPupil)} (bar: ${pct(BAR.irisOnPupil)})`);
  li(ub, `Pixels the recolour's rules do not explain ("unexplained" in the game's own bake check): ${pct(res.b.un, 2)}. ${pf(res.b.un <= BAR.unexplained)} (bar: ${pct(BAR.unexplained, 1)})`);
  host.append(ub);
  /* (c) */
  host.append(el('h3', null, '(c) Does the trait picker still fit?'));
  host.append(el('p', 'mut', "Each piece drawn at the game's real points for this picture (the crown in body-tops.json, the piece's own anchor and nudge)."));
  for (const [lab, src] of [['Today', o.c], ['Remake', r.c]]) {
    host.append(el('div', 'rowlab', lab));
    const row = el('div', 'trio');
    for (const t of TRAITS) {
      const tr = S.traits[t.id];
      const c = mk(F, F); const g = c.getContext('2d');
      g.drawImage(src, 0, 0);
      if (tr) drawTrait(g, tr);
      row.append(pic(c, HEAD_CROP, t.label, 2));
    }
    host.append(row);
  }
  const uc = el('ul', 'nums');
  li(uc, `His crown against the point the game pins hats and hair to: ${res.c.cDx > 0 ? '+' : ''}${res.c.cDx} px across, ${res.c.cDy > 0 ? '+' : ''}${res.c.cDy} px down; head ${res.c.dW > 0 ? '+' : ''}${res.c.dW} px wider. ${pf(res.c.pass)} (bar: ${BAR.headPx} px, ${BAR.widthPx} px wider or narrower)`);
  host.append(uc);
}

/* ── the prompts ── */
/* the studios' own words where they fit a character (bible.js; unchanged):
   its first two sentences, the pixel grid and the hard-edged pixel */
const bibleSentence = (start) => (HD_STYLE.match(/[^.]+[.:][^.]*?\./g) || []).map((s) => s.trim()).find((s) => s.startsWith(start)) || '';
const GRID_WORDS = [bibleSentence('BroTown HD pixel art'), bibleSentence('Every pixel is a hard-edged square')].filter(Boolean).join(' ');

const KEEP = [
  'Attached is a character from my game, BroTown, a 2D action RPG: the player character, standing still and facing the camera. It is the exact picture the game uses: 256 x 256 pixels (or the same picture blown up four times to 1024 x 1024, every pixel a 4 x 4 block, on flat magenta).',
  'Remake THIS character, the same picture, in a higher-quality style. It is a remake of him, not a new character: the game puts hats, hair and face pieces at fixed points on this picture, and recolours his skin, trousers and boots by their colours, so these must stay exactly as they are:',
  '1. The canvas: one square picture, 1024 x 1024, and he stands in exactly the same place and at exactly the same size on it as in the attached picture (four times the 256 x 256 one). The top of his head, his shoulders, his hands and the soles of his boots land on the same spots. Do not centre him again, zoom in or add space.',
  '2. His outline: the same silhouette, pixel for pixel, with the same near-black outline round him. Do not make him taller, shorter, wider, slimmer or more muscular, and do not change the size or shape of his head.',
  '3. His pose and proportions: standing straight, his whole body facing the viewer, arms hanging at his sides, feet apart, exactly as attached. His head, shoulders, arms, hands, legs and boots the same size and in the same places.',
  '4. His face: the eyes, brows, nose and mouth in the same places and the same sizes, the dark pupils exactly where they are.',
  '5. His colours, because the game recolours by them: SKIN a warm orange tan: middle tone #C68048 (the game\'s reference tan is #CD864B), lit #D58B4D, shadow #A66E3C, deepest shadow #6B4628. Always clearly orange: red well above green, green above blue; never pink, grey, yellow or pale. TROUSERS olive green: middle #66724E, lit #787843, shadow #5F6037, deepest #232413; green at least as strong as red, never blue or grey. BOOTS a dark neutral grey: lit #4C4C4C, middle #464646, shadow #2F2E2E, deepest #151415, with no colour cast. Shade each one by making that colour lighter or darker, never by changing its hue.',
  '6. Nothing added: no shirt, hair, hat, jewellery, tattoo or weapon, no ground, no shadow under him, no text, letters or labels. One figure only.',
];
const BACKGROUND = objectBackground('magenta');

function promptPixel() {
  return [
    ...KEEP,
    `The style: ${GRID_WORDS} Each colour shaded in 3 to 5 flat tones, in clusters of pixels rather than single stray ones, using the colours above. Soft, even daylight from the upper left. The improvement is in the quality, all inside the same outline: cleaner lines, well-placed shading, crisp detail in his face, chest and stomach muscles, the folds of his trousers and his boots.`,
    BACKGROUND,
  ].join('\n\n');
}

function promptPainted() {
  return [
    ...KEEP,
    'The style: digitally painted, a crisp, high-definition hand-painted 2D game character with a pixel-art feel: clean, confident shapes with sharp edges (his outline stays a hard edge, never soft or blurred), painted shading in 3 to 5 clear steps for each colour using the colours above, small crisp highlights, soft even daylight from the upper left. It must still read clearly when shrunk small on a phone: no fine noise, no blur, no glow, no texture brushes. The improvement is in the quality, all inside the same outline.',
    BACKGROUND,
  ].join('\n\n');
}

const SLOTS = [
  { id: 'C', title: 'HD pixel art', prompt: promptPixel },
  { id: 'D', title: 'Digitally painted', prompt: promptPainted },
];

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 3500);
}

async function copyText(ta) {
  try { await navigator.clipboard.writeText(ta.value); toast('Prompt copied. Paste it into the ChatGPT chat.'); return; } catch (e) { /* fall through */ }
  try {
    ta.removeAttribute('readonly'); ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy'); ta.setAttribute('readonly', '');
    toast(ok ? 'Prompt copied. Paste it into the ChatGPT chat.' : 'Copy did not work here: press and hold the prompt to copy it.');
  } catch (e) { toast('Copy did not work here: press and hold the prompt to copy it.'); }
}

function buildPrompts() {
  const host = $('prompts');
  for (const s of SLOTS) {
    host.append(el('h3', null, s.title));
    const det = el('details');
    const ta = el('textarea'); ta.readOnly = true; ta.value = s.prompt(); ta.id = 'prompt-' + s.id;
    det.append(el('summary', null, 'Read the prompt'), ta);
    const b = el('button', 'btn', 'Copy'); b.type = 'button';
    b.addEventListener('click', () => copyText(ta));
    const row = el('div', 'row'); row.append(b);
    host.append(det, row);
  }
}

function buildSlots() {
  const host = $('slots');
  const vhost = $('verdicts');
  for (const s of SLOTS) {
    host.append(el('h3', null, s.title));
    const row = el('div', 'row');
    const lab = el('label', 'btn brass', 'Choose picture');
    const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; inp.id = 'file-' + s.id;
    inp.addEventListener('change', () => { if (inp.files && inp.files[0]) choose(s.id, inp.files[0]); inp.value = ''; });
    lab.append(inp);
    const rm = el('button', 'btn', 'Remove'); rm.type = 'button'; rm.id = 'rm-' + s.id; rm.hidden = true;
    rm.addEventListener('click', () => removePick(s.id));
    row.append(lab, rm);
    const st = el('p', 'status', 'No picture yet.'); st.id = 'st-' + s.id;
    host.append(row, st);
    const v = el('div'); v.id = 'v-' + s.id; vhost.append(v);
  }
}

/* ── a chosen picture: cut out, brought to the grid, judged ── */
const RESULTS = Object.create(null);
async function judge(id, blob) {
  const st = $('st-' + id), host = $('v-' + id);
  st.textContent = 'Cutting it out and checking it…';
  await new Promise((r) => setTimeout(r, 30));
  const c = await blobToCanvas(blob, 2048);
  const keyed = keyOut(c);
  const { c: grid, note } = toGrid(keyed.canvas);
  const r = analyse(grid);
  const notes = [...note];
  if (!keyed.keyed) notes.push('Its background was already see-through: nothing was cut away.');
  if (!r.head) {
    st.textContent = 'Nothing was left after the background was cut away: is he on one flat magenta background?';
    host.textContent = '';
    return null;
  }
  const res = compare(S.orig, r);
  const fit = res.a.pass ? null : fitted(r, S.orig);
  const slot = SLOTS.find((s) => s.id === id);
  renderResult(host, `Your ${slot.title} remake`, r, res, fit, notes);
  st.textContent = (res.pass ? 'It passes. ' : 'It does not pass. ') + 'The verdict is in step 4. It stays on this phone.';
  RESULTS[id] = { pass: res.pass, why: res.why, a: res.a, b: res.b, c: res.c, fit: fit && { s: fit.s, dx: fit.dx, dy: fit.dy, pass: fit.res.pass } };
  return RESULTS[id];
}

async function choose(id, file) {
  S.picks[id] = file;
  $('rm-' + id).hidden = false;
  store.put(id, file);   /* kept first: a reload straight after still finds it */
  try { await judge(id, file); } catch (e) {
    $('st-' + id).textContent = 'That picture could not be read here. Try saving it to Photos again.';
  }
}

function removePick(id) {
  delete S.picks[id]; delete RESULTS[id];
  store.del(id);
  $('rm-' + id).hidden = true;
  $('st-' + id).textContent = 'No picture yet.';
  $('v-' + id).textContent = '';
}

/* IndexedDB, every call wrapped: a private window or blocked storage just
   means the picture is not remembered after a reload */
const store = {
  db: null,
  open() {
    return new Promise((res) => {
      try {
        const r = indexedDB.open('bt-bro-test', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('pics');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
  put(id, blob) { try { if (this.db) this.db.transaction('pics', 'readwrite').objectStore('pics').put(blob, id); } catch (e) { /* not remembered */ } },
  del(id) { try { if (this.db) this.db.transaction('pics', 'readwrite').objectStore('pics').delete(id); } catch (e) { /* */ } },
  get(id) {
    return new Promise((res) => {
      try {
        if (!this.db) return res(null);
        const r = this.db.transaction('pics').objectStore('pics').get(id);
        r.onsuccess = () => res(r.result || null);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
};

/* ── step 1: the exact file and the big one, to save ── */
async function shareBlob(blob, name, fallbackUrl) {
  const file = new File([blob], name, { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  /* no share sheet here: open the picture by itself, to press and hold */
  window.open(fallbackUrl, '_blank');
  toast('Press and hold the picture, then Save to Photos.');
}

async function buildStep1(im) {
  const exactBlob = await (await fetch(SPRITE)).blob();
  const big = mk(F * 4, F * 4); const g = big.getContext('2d');
  g.fillStyle = '#FF00FF'; g.fillRect(0, 0, big.width, big.height);
  g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, big.width, big.height);
  const bigBlob = await new Promise((r) => big.toBlob(r, 'image/png'));
  const bigUrl = URL.createObjectURL(bigBlob);
  $('bigImg').src = bigUrl;
  $('shareBig').addEventListener('click', () => shareBlob(bigBlob, 'bro-stand-south-x4-magenta.png', bigUrl));
  $('shareExact').addEventListener('click', () => shareBlob(exactBlob, 'stand-south.png', SPRITE));
}

/* ── start ── */
async function start() {
  const [im, anchors, tops] = await Promise.all([
    loadImage(SPRITE), fetch(BODY_ANCHORS).then((r) => r.json()), fetch(BODY_TOPS).then((r) => r.json())]);
  S.anchors = anchors; S.tops = tops;
  for (const t of TRAITS) {
    try {
      const [img, meta] = await Promise.all([loadImage(t.dir + 'south.png'), fetch(t.dir + 'meta.json').then((r) => r.json())]);
      S.traits[t.id] = { img, meta };
    } catch (e) { /* that piece is left out of the pictures */ }
  }
  buildStep1(im).catch(() => { /* the exact picture still shows */ });
  buildPrompts();
  $('copiedOn').textContent = Object.entries(COPIED).map(([f, h]) => f.replace(/^.*\//, '') + ' ' + h.slice(0, 8)).join(', ');
  /* the control: today's bro against himself, and his head box against the game's */
  S.orig = analyse(canvasOf(im));
  const ctl = compare(S.orig, S.orig);
  const want = anchors['stand-south-0'].head;
  const hb = S.orig.head;
  const boxOk = hb && hb.top === want.top[1] && hb.bottom === want.bottom[1] && hb.left === want.left[0] && hb.right === want.right[0];
  const unOk = S.orig.roles.unexplained === 0;
  const ctlPass = ctl.pass && boxOk && unOk;
  const ctlHost = $('verdicts');
  $('ctlStatus').remove();
  const v = el('div', 'verdict ' + (ctlPass ? 'ok' : 'bad'));
  v.textContent = ctlPass ? "The control: today's bro passes every check." : "The control FAILED: today's bro does not pass, so these checks are wrong. Do not trust a verdict below.";
  v.append(el('small', null, `His head box measured here: ${hb ? `${hb.left} to ${hb.right} across, ${hb.top} to ${hb.bottom} down` : 'none'} (the game's body-anchors.json: ${want.left[0]} to ${want.right[0]}, ${want.top[1]} to ${want.bottom[1]}). Skin ${S.orig.roles.role.filter((x) => x === 1).length} px, trousers ${S.orig.roles.role.filter((x) => x === 2).length}, boots ${S.orig.roles.role.filter((x) => x === 3).length}, eyes ${S.orig.roles.iris} (${pct(S.orig.roles.iris ? S.orig.roles.onPupil / S.orig.roles.iris : 0)} on his pupils); unexplained ${S.orig.roles.unexplained}.`));
  ctlHost.prepend(v);
  buildSlots();
  await store.open();
  for (const s of SLOTS) {
    const blob = await store.get(s.id);
    if (!blob) continue;
    S.picks[s.id] = blob;
    $('rm-' + s.id).hidden = false;
    try { await judge(s.id, blob); } catch (e) { $('st-' + s.id).textContent = 'The picture kept here could not be read: choose it again.'; }
  }
  window.__btBroTest = {
    ready: true,
    control: { pass: ctlPass, head: hb, boxOk, unexplained: S.orig.roles.unexplained, roles: [1, 2, 3].map((k) => S.orig.roles.role.filter((x) => x === k).length), iris: S.orig.roles.iris, onPupil: S.orig.roles.onPupil },
    result: (id) => RESULTS[id] || null,
    prompt: (id) => { const s = SLOTS.find((x) => x.id === id); return s ? s.prompt() : null; },
  };
}

start().catch((e) => {
  const s = $('ctlStatus');
  if (s) s.textContent = 'The page could not start: ' + (e && e.message ? e.message : e);
});
