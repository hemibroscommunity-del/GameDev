/* ═══ v2.3.7092 (card ART, part 8): DOES A GROUND PICTURE TAKE THE GAME'S LIGHT? ═══
 *
 * The owner decided the world's look, 06:19 UTC 2026-12-03: *"Change now"*
 * (the world becomes painted).  His first painted meadow, measured in the
 * game on the trial (ART part 7, docs/plan/census/ART-paintedground.md), had
 * a third of today's grass's light and dark, and only 1.6% of it took a step
 * of the game's light against today's 35%: *"Fine but still looks flat"*.
 * docs/ART-REMAKE-PLAN.md 11c job 4: the Ground Studio shows, on a new
 * picture, the two numbers the trial measured and a plain verdict.
 *
 * Pure, on RGBA pixels (the Studio's canvas, or a PNG read in node: tools/
 * art/ground-measure.mjs), the picture as the game lays it (the 1024 px tile
 * on its colours).  What it reads:
 *
 *   spread   light and dark: the brightness's standard deviation (0 to 1;
 *            brightness Y = 0.299 R + 0.587 G + 0.114 B).  Today's grass
 *            0.11, the painted meadow 0.04.
 *   lit      the share of pixels whose brightness steps from its right or
 *            lower neighbour by more than LIT's gate (GROUND_GATE, 0.05,
 *            src/rendering/litShape.js: a smaller step is read as the
 *            picture's grain and takes no light): the share the game's light
 *            can catch.  Today's grass 35%, the painted meadow 1.6%.
 *   lean     whether its detail runs one way (World Bible §6 rule 12: a
 *            swatch is laid the same way up everywhere): the brightness
 *            slopes' coherence (0 none, 1 every edge one way) and the angle
 *            its grain runs at.  The painted meadow's clumps leaned upper
 *            left to lower right.
 *   accents  small spots far from the ground's own colours (flowers,
 *            clover): how many, which repeat with every tile (512 game px).
 *
 * The verdict: under FLAT_SPREAD light and dark, or under FLAT_LIT taking the
 * light, the picture is "too flat: ask again"; else "takes the light".  The
 * lean and the accents are notes, not the verdict.
 */

/* LIT's gate (src/rendering/litShape.js LIT.GROUND_GATE): held equal by
   server/test/ground-measure.test.mjs */
export const LIT_GATE = 0.05;
/* under either, flat (ART-REMAKE-PLAN 11c job 4: "under about 0.08 and 20% is flat") */
export const FLAT_SPREAD = 0.08;
export const FLAT_LIT = 0.20;
/* its grain runs one way past this coherence, unless it runs up and down
   (grass blades in a three-quarter view: today's grass, 0.23 at about 75
   degrees, tiles well); the painted meadow's clumps: 0.29 at about -36 */
export const LEAN_NOTE = 0.25;
const UPRIGHT = 67;   /* degrees from left-to-right past which a grain is "up and down" */

const Y = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;

/** RGBA (w x h) -> { spread, lit, litFull, lean: { coherence, deg, oneWay }, accents, verdict, flat } */
export function measureGround(d, w, h) {
  const n = w * h;
  const L = new Float32Array(n);
  let sum = 0, sum2 = 0, solid = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (d[i + 3] < 128) { L[p] = NaN; continue; }
    const y = Y(d, i);
    L[p] = y; sum += y; sum2 += y * y; solid++;
  }
  if (!solid) return null;
  const mean = sum / solid;
  const spread = Math.sqrt(Math.max(0, sum2 / solid - mean * mean));
  /* the steps of light (wrapping: a ground tile repeats), and the slopes' tensor */
  let lit = 0, full = 0, counted = 0, jxx = 0, jyy = 0, jxy = 0;
  for (let y = 0; y < h; y++) {
    const yd = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const p = y * w + x, a = L[p];
      const r = L[y * w + ((x + 1) % w)], b = L[yd + x];
      if (a !== a || r !== r || b !== b) continue;
      const gx = r - a, gy = b - a, g = Math.sqrt(gx * gx + gy * gy);
      counted++;
      if (g > LIT_GATE) lit++;
      if (g > 2 * LIT_GATE) full++;
      jxx += gx * gx; jyy += gy * gy; jxy += gx * gy;
    }
  }
  /* coherence of the structure tensor: (l1 - l2) / (l1 + l2) */
  const tr = jxx + jyy, det = Math.sqrt((jxx - jyy) * (jxx - jyy) + 4 * jxy * jxy);
  const coherence = tr > 0 ? det / tr : 0;
  /* the slopes point ACROSS the grain: the grain runs at 90 degrees to them
     (screen degrees, 0 = left to right, 45 = upper left to lower right) */
  const slopeDeg = 0.5 * Math.atan2(2 * jxy, jxx - jyy) * 180 / Math.PI;
  let deg = slopeDeg + 90;
  while (deg >= 90) deg -= 180;
  while (deg < -90) deg += 180;
  const accents = accentsOf(d, w, h);
  const litShare = counted ? lit / counted : 0;
  const flat = spread < FLAT_SPREAD || litShare < FLAT_LIT;
  return {
    spread: +spread.toFixed(3),
    lit: +litShare.toFixed(3),
    litFull: counted ? +(full / counted).toFixed(3) : 0,
    lean: { coherence: +coherence.toFixed(3), deg: Math.round(deg), oneWay: coherence > LEAN_NOTE && Math.abs(deg) < UPRIGHT },
    accents,
    flat,
    verdict: flat ? 'too flat: ask again' : 'takes the light',
  };
}

/* small spots far from the ground's own colours: a pixel whose colour is
   more than ACCENT_FAR from the picture's middle colour, grouped (four
   neighbours) into spots of a few to a few hundred pixels */
const ACCENT_FAR = 110;
function accentsOf(d, w, h) {
  const n = w * h;
  /* the middle colour: the per-channel median of a sample */
  const rs = [], gs = [], bs = [];
  const step = Math.max(1, Math.floor(n / 20000));
  for (let p = 0; p < n; p += step) { const i = p * 4; if (d[i + 3] >= 128) { rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); } }
  const med = (a) => { a.sort((u, v) => u - v); return a.length ? a[a.length >> 1] : 0; };
  const mr = med(rs), mg = med(gs), mb = med(bs);
  const far = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (d[i + 3] < 128) continue;
    const dr = d[i] - mr, dg = d[i + 1] - mg, db = d[i + 2] - mb;
    if (dr * dr + dg * dg + db * db > ACCENT_FAR * ACCENT_FAR) far[p] = 1;
  }
  let spots = 0;
  const stack = [];
  for (let p0 = 0; p0 < n; p0++) {
    if (far[p0] !== 1) continue;
    let size = 0;
    far[p0] = 2; stack.push(p0);
    while (stack.length) {
      const p = stack.pop(); size++;
      const x = p % w, y = (p - x) / w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of nb) if (q >= 0 && far[q] === 1) { far[q] = 2; stack.push(q); }
    }
    if (size >= 4 && size <= 4000) spots++;
  }
  return spots;
}

/* screen degrees (y down) -> words */
export function leanWords(deg) {
  if (Math.abs(deg) >= UPRIGHT) return 'up and down';
  if (Math.abs(deg) <= 22) return 'left to right';
  return deg > 0 ? 'from upper left to lower right' : 'from lower left to upper right';
}

/** One line for a person: "light and dark 0.11 · takes the light 35% -- takes the light" */
export function measureWords(m) {
  if (!m) return '';
  const pct = Math.round(m.lit * 100);
  let s = `light and dark ${m.spread.toFixed(2)} · takes the light ${pct}% — ${m.verdict}`;
  if (m.lean.oneWay) s += `; its detail runs ${leanWords(m.lean.deg)}: it may tile in stripes`;
  return s;
}
