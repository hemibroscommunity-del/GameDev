/* === v2.3.7088: THE RUN FRAMES' PIXEL RULES, SHARED BY THE PAGE AND THE LAY-IN (card ART, part 6) ===
 *
 * Plain functions on { w, h, data } (data: RGBA bytes, straight alpha), no
 * DOM and no imports, so the page (app.js) and the node script that lays a
 * download into the sheets (tools/art/runframes-layin.mjs) run the SAME code,
 * and tools/guards/runframes.test.mjs can hold it:
 *   - a frame's cell in its sheet (each frame a CELL x CELL square, left to
 *     right, row 0);
 *   - a frame's signature: what the download says the frame WAS, so a sheet
 *     changed since the owner looked at it is never written over blind.  Only
 *     the alpha, and the colour of the solid pixels: a browser's canvas reads a
 *     half see-through pixel's colour back rounded (premultiplied), node's PNG
 *     decoder reads it exact, and both must sign it the same;
 *   - ChatGPT's picture brought down to the frame's size, keeping hard pixels
 *     (blockDown);
 *   - the layers cut from a body frame (jog-<dir>-legs.png, -head.png) carried
 *     over to a remade one (carryLayer);
 *   - the download's form (PACK_KIND, checkPack).
 */
export const CELL = 128;
export const PACK_KIND = 'brotown-run-frames';
export const PACK_V = 1;

export function blank(w, h) { return { w, h, data: new Uint8Array(w * h * 4) }; }

/** frame i's square of a sheet, copied out */
export function cellOf(sheet, i, cell = CELL) {
  const out = blank(cell, cell);
  for (let y = 0; y < cell; y++) {
    const from = (y * sheet.w + i * cell) * 4;
    out.data.set(sheet.data.subarray(from, from + cell * 4), y * cell * 4);
  }
  return out;
}

/** frame i's square of a sheet, written over (the sheet is changed in place) */
export function putCell(sheet, i, img, cell = CELL) {
  if (img.w !== cell || img.h !== cell) throw new Error(`a frame must be ${cell} x ${cell}, not ${img.w} x ${img.h}`);
  for (let y = 0; y < cell; y++) {
    const to = (y * sheet.w + i * cell) * 4;
    sheet.data.set(img.data.subarray(y * cell * 4, (y + 1) * cell * 4), to);
  }
  return sheet;
}

/** the bytes a frame is signed by (hash them with SHA-256): every pixel's
    alpha, and its colour only where it is solid */
export function sigBytes(img) {
  const n = img.w * img.h, d = img.data;
  const out = new Uint8Array(n * 4);
  for (let p = 0; p < n; p++) {
    const i = p * 4, a = d[i + 3];
    out[i] = a;
    if (a === 255) { out[i + 1] = d[i]; out[i + 2] = d[i + 1]; out[i + 3] = d[i + 2]; }
  }
  return out;
}

/* === bringing a big picture down to the frame ===
   The bro test page shrinks smoothly (a 1024 picture to 256, 4 to 1).  A run
   frame is 128: 8 to 1, and a smooth shrink that far blends every edge, which
   is the blur the owner wants gone and colours the recolour cannot read (the
   v2.3.2174 de-fringe: "the recolour classifier keys on EXACT palette RGB").
   So each frame pixel takes the COMMONEST colour of its block of the picture
   (colours grouped 16 levels a channel, the group's average), and is solid or
   see-through by what most of the block is.  A pixel-art remake drawn on the
   8 x 8 grid comes back exactly; a painted one comes back as its own crisp
   pixels.  mode 'smooth' averages the block instead (the other option). */
export function blockDown(src, W, H, mode = 'majority') {
  const out = blank(W, H);
  const sx = src.w / W, sy = src.h / H, d = src.data, o = out.data;
  const groups = new Map();
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let n = 0, solid = 0;
      groups.clear();
      let sr = 0, sg = 0, sb = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * src.w + xx) * 4;
        n++;
        if (d[i + 3] < 128) continue;
        solid++;
        if (mode === 'smooth') { sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; continue; }
        const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
        let gp = groups.get(k);
        if (!gp) { gp = [0, 0, 0, 0]; groups.set(k, gp); }
        gp[0]++; gp[1] += d[i]; gp[2] += d[i + 1]; gp[3] += d[i + 2];
      }
      if (solid * 2 <= n) continue;
      const j = (y * W + x) * 4;
      if (mode === 'smooth') {
        o[j] = Math.round(sr / solid); o[j + 1] = Math.round(sg / solid); o[j + 2] = Math.round(sb / solid);
      } else {
        let best = null;
        for (const gp of groups.values()) if (!best || gp[0] > best[0]) best = gp;
        o[j] = Math.round(best[1] / best[0]); o[j + 1] = Math.round(best[2] / best[0]); o[j + 2] = Math.round(best[3] / best[0]);
      }
      o[j + 3] = 255;
    }
  }
  return out;
}

/* === a pixel the recolour cannot read, given its neighbour's colour ===
   `bad` marks the frame pixels (y * w + x) no recolour rule explains (the
   page finds them with the game's own recolour).  role-bake.mjs FAILS a
   sheet on any such pixel, so each takes the commonest colour among its
   solid, readable neighbours (the v2.3.2174 de-fringe's rule: "un-blended to
   the nearest solid ADJACENT art pixel").  Returns how many changed. */
export function mendPixels(img, bad) {
  const { w, h, data: d } = img;
  const fixes = [];
  for (let p = 0; p < w * h; p++) {
    if (!bad[p] || d[p * 4 + 3] === 0) continue;
    const x = p % w, y = (p / w) | 0;
    const seen = new Map();
    let best = null, bestN = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (bad[q] || d[q * 4 + 3] < 255) continue;
      const k = (d[q * 4] << 16) | (d[q * 4 + 1] << 8) | d[q * 4 + 2];
      const c = (seen.get(k) || 0) + 1;
      seen.set(k, c);
      if (c > bestN) { bestN = c; best = k; }
    }
    if (best != null) fixes.push([p, best]);
  }
  for (const [p, k] of fixes) { const i = p * 4; d[i] = k >> 16; d[i + 1] = (k >> 8) & 255; d[i + 2] = k & 255; d[i + 3] = 255; }
  return fixes.length;
}

/* === the layers cut from a frame, carried over to its remake ===
   jog-<dir>-legs.png (the legs without the arms, under a swing or a bow:
   tools/build_jog_legs.mjs) and jog-<dir>-head.png (the head over the full
   armour: tools/make_jog_head_sheets.py and its later passes) are cut FROM
   each body frame, and nearly all their pixels are the body's own (measured:
   99% or more on every sheet).  Their cutters are marked "do not rerun as
   is", so a remade frame's layer is the old layer's SHAPE filled from the new
   body: a pixel the old layer took from the body takes the new body's pixel
   there; a pixel the old layer drew itself (a fill, a seal) is kept; and in
   the legs, a pixel the new body has as SKIN where the old layer had none is
   left out (the legs layer never shows a hand: build_jog_legs.mjs's rule).
   Returns { img, carried, kept, dropped }. */
const isSkin = (r, g, b, a) => (a > 100 && r - g > 15 && r - b > 25 && r > 85)
  || (a > 40 && r > g && g >= b && (r - b) > 30 && r > 90 && (r - g) > 25);   /* build_jog_legs.mjs isSkin, its two tests */
export function carryLayer(oldBody, newBody, oldLayer, part) {
  const n = oldBody.w * oldBody.h;
  const out = blank(oldBody.w, oldBody.h);
  const ob = oldBody.data, nb = newBody.data, ol = oldLayer.data, o = out.data;
  let carried = 0, kept = 0, dropped = 0;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (ol[i + 3] === 0) { o.set(ol.subarray(i, i + 4), i); continue; }   /* see-through stays as stored, byte for byte */
    const fromBody = ol[i] === ob[i] && ol[i + 1] === ob[i + 1] && ol[i + 2] === ob[i + 2] && ol[i + 3] === ob[i + 3];
    if (!fromBody) { o.set(ol.subarray(i, i + 4), i); kept++; continue; }
    if (nb[i + 3] === 0) { dropped++; continue; }
    if (part === 'legs' && isSkin(nb[i], nb[i + 1], nb[i + 2], nb[i + 3]) && !isSkin(ol[i], ol[i + 1], ol[i + 2], ol[i + 3])) { dropped++; continue; }
    o.set(nb.subarray(i, i + 4), i);
    carried++;
  }
  return { img: out, carried, kept, dropped };
}

/* === the download ===
   { kind: PACK_KIND, v: PACK_V, made, look, frames: [{ sheet, frame, was, png }] }
   sheet  'jog-<dir>', one of the run's five
   frame  its index in the sheet, from 0
   was    the SHA-256 (hex) of sigBytes of the frame the owner replaced
   png    the remade frame, CELL x CELL, as a data: URL (image/png, base64)
   Returns { frames, errors }: a frame with an error is left out. */
export function checkPack(pack, sheets) {
  const errors = [];
  if (!pack || typeof pack !== 'object') return { frames: [], errors: ['the file is not a run frames download'] };
  if (pack.kind !== PACK_KIND) return { frames: [], errors: [`the file is not a run frames download (kind ${JSON.stringify(pack.kind)})`] };
  if (pack.v !== PACK_V) return { frames: [], errors: [`the file is version ${pack.v}; this reads version ${PACK_V}`] };
  if (!Array.isArray(pack.frames)) return { frames: [], errors: ['the file has no frames'] };
  const bySheet = new Map(sheets.map((s) => [s.sheet, s]));
  const seen = new Set();
  const frames = [];
  for (const [k, f] of pack.frames.entries()) {
    const at = `frame ${k + 1} of the file`;
    if (!f || typeof f !== 'object') { errors.push(`${at}: not a frame`); continue; }
    const s = typeof f.sheet === 'string' ? bySheet.get(f.sheet) : null;
    if (!s) { errors.push(`${at}: ${JSON.stringify(f.sheet)} is not one of the run's sheets`); continue; }
    if (!Number.isInteger(f.frame) || f.frame < 0 || f.frame >= s.frames) { errors.push(`${at}: ${f.sheet} has no frame ${JSON.stringify(f.frame)}`); continue; }
    if (typeof f.was !== 'string' || !/^[0-9a-f]{64}$/.test(f.was)) { errors.push(`${at}: no signature of the frame it replaces`); continue; }
    const m = typeof f.png === 'string' ? /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(f.png) : null;
    if (!m) { errors.push(`${at}: no PNG picture`); continue; }
    const key = `${f.sheet}:${f.frame}`;
    if (seen.has(key)) { errors.push(`${at}: ${f.sheet} frame ${f.frame} is in the file twice`); continue; }
    seen.add(key);
    frames.push({ sheet: f.sheet, frame: f.frame, was: f.was, b64: m[1] });
  }
  return { frames, errors };
}
