/* v2.3.7177: A gust passes over a field. Clumps have a fixed root, a
   flexible middle and tips that catch the wind first. Each ground piece
   owns a handful of roots picked once from the same material map as the
   footstep sounds. The picture, its edges and the water never move here. */
import { gustAt } from '../game/timeOfDay.js';

/* Three painted grasses, two fans apiece. The gaps between blades and
   along the lower edge let the grass in the ground painting show through.
   These share the world-life FX texture prepared on the loading screen. */
export const GRASS_W = 152, GRASS_H = 132;
/* v2.3.7485: match the ground's shaded blades and midtones. Only a
   few tips catch full sun, both in the wind and at the feet of props. */
export const GRASS_COLOURS = [
  ['#394928', '#68784a', '#929d65', '#b0b17b'],  /* pasture and wildflowers */
  ['#362e1d', '#645637', '#917e50', '#b9a373'],  /* marsh sedges */
  ['#2b201b', '#61432d', '#946b45', '#bc935f'],  /* the dry flame fields */
];
export function paintGrass(ctx, top) {
  ctx.save();
  for (let row = 0; row < 3; row++) for (let variant = 0; variant < 2; variant++) {
    const x = (variant + 0.5) * GRASS_W / 2, y = top + (row + 1) * GRASS_H / 3 - 3;
    const colours = GRASS_COLOURS[row];
    for (let k = 0; k < 7; k++) {
      const side = ((k * 5 + variant * 2) % 7 - 3) / 3;
      const base = x + side * 10, reach = 20 * side + (variant ? 3 : -1);
      const foot = y - k % 4, tall = 36 - 13 * Math.abs(side) - (k * 5 + variant * 3) % 9;
      const shade = ctx.createLinearGradient(0, foot, 0, foot - tall);
      shade.addColorStop(0, colours[0] + '30');
      shade.addColorStop(0.21, colours[0]);
      shade.addColorStop(0.48, colours[1]);
      shade.addColorStop(1, colours[2 + (k % 3 === 0 ? 1 : 0)]);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(base - 2, foot);
      ctx.quadraticCurveTo(base - 4 + reach * 0.18, foot - tall * 0.76, base + reach, foot - tall);
      ctx.quadraticCurveTo(base + 3 + reach * 0.23, foot - tall * 0.57, base + 2, foot);
      ctx.fill();
    }
  }
  ctx.restore();
}

function grassRow(id) {
  switch (id) {
    case 'commons': case 'verdant-1': return 0;
    case 'mist-1': case 'border-mist-verdant': return 1;
    case 'ember-1': return 2;
    default: return -1;   /* also leave the snowy, mixed swatches alone */
  }
}

/* Root data stays with the source piece. Test the whole crown's footing,
   not just a region or the player's current biome: a bridge, sandbar or
   footpath can run down the middle of a meadow. */
const STRIDE = 6;
export function grassRoots(m, info, i, j) {
  if (!m.under || !info?.chunk?.under || m.partial) return null;
  const n = info.chunk.under, cs = info.chunk.gamePx, unit = n / cs;
  let seed = (Math.imul(i + 1, 2654435761) ^ Math.imul(j + 1, 1597334677)) >>> 0;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  let data = null, p = 0;
  for (let k = 0; k < 30; k++) {
    const x = (k % 5 + 0.05 + rand() * 0.9) * cs / 5;
    const y = ((k / 5 | 0) + 0.08 + rand() * 0.84) * cs / 6;
    const mat = m.under[(y * unit | 0) * n + (x * unit | 0)];
    const row = grassRow(info.catalog[mat]?.id);
    if (row < 0) continue;
    const l = Math.max(0, Math.floor((x - 17) * unit)), r = Math.min(n - 1, Math.floor((x + 26) * unit));
    const top = Math.max(0, Math.floor((y - 23) * unit)), bottom = Math.floor(y * unit);
    let ok = true;
    for (let b = top; b <= bottom && ok; b++) for (let a = l; a <= r; a++) {
      if (m.under[b * n + a] !== mat) { ok = false; break; }
    }
    if (!ok) continue;
    if (!data) data = new Float32Array(30 * STRIDE);
    data[p++] = i * cs + x; data[p++] = j * cs + y;
    /* v2.3.7064: short ankle-height grass, not a second layer of tall props. */
    data[p++] = (rand() < 0.5 ? -1 : 1) * (6 + rand() * 5);
    data[p++] = 5 + rand() * 5;
    data[p++] = rand() * 6.283;
    data[p++] = row * 2 + (rand() < 0.5 ? 0 : 1);
  }
  return data && data.subarray(0, p);
}

/* The wind slowly changes bearing. At the far end of the map rotating
   about (0,0) used to make a front travel hundreds of pixels per second
   or even backwards. Turn around the viewer instead, preserving the phase
   there. Translating the camera by itself cannot advance a gust. */
export function turnWind(wind, last, x, y) {
  wind.ux = Math.cos(wind.ang); wind.uy = Math.sin(wind.ang);
  wind.shift = last ? last.shift + x * (last.ux - wind.ux) + y * (last.uy - wind.uy) : 0;
  return wind;
}

/* A single indexed mesh. A clump has three pairs of vertices, so its
   tips bend further than its waist. Nothing allocates as a gust passes. */
const CAP = 1200;
export function grassGeometry() {
  const indices = new Uint16Array(CAP * 12);
  for (let k = 0; k < CAP * 6; k += 2) {
    if (k % 6 === 4) continue;
    const p = Math.floor(k / 6) * 12 + (k % 6) * 3;
    indices[p] = k; indices[p + 1] = k + 1; indices[p + 2] = k + 2;
    indices[p + 3] = k + 2; indices[p + 4] = k + 1; indices[p + 5] = k + 3;
  }
  return { vertices: new Float32Array(CAP * 12), uvs: new Float32Array(CAP * 12), indices };
}

export function bendGrass(mesh, pieces, cam, t, wind, probe) {
  const v = mesh.vertices, uv = mesh.geometry.uvs;
  const x0 = cam.cx - 32, x1 = cam.cx + cam.viewW + 32, y0 = cam.cy - 3, y1 = cam.cy + cam.viewH + 24;
  /* Let the whole field settle between passes, even when a wide view
     spans several wavefronts. Vary the time between still spells. */
  const beat = Math.sin(t * 0.49 + Math.sin(t * 0.29) * 0.62);
  const a = Math.min(1, Math.max(0, 0.55 + beat * 1.1));
  const power = a * a * (3 - 2 * a) * (0.56 + wind.speed * 0.032);
  let p = 0, changed = false, bending = 0, peak = 0;
  for (const rec of pieces.values()) {
    if (!rec.draw || !rec.grass) continue;
    const roots = rec.grass;
    for (let i = 0; i < roots.length && p < v.length; i += STRIDE) {
      const x = roots[i], y = roots[i + 1];
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const w = roots[i + 2], h = roots[i + 3], ph = roots[i + 4], frame = roots[i + 5];
      /* Clumps bend in small, ragged patches within the same fronts that
         lean the trees. The little counter-sway dies with the front. */
      const g = power > 0 ? gustAt(x + Math.sin(y * 0.047) * 12 + ph * 2, y, t, wind) : 0;
      const sway = g > 0 ? g * power * (0.83 + 0.17 * Math.sin(t * 9 + ph)) : 0;
      const lean = h * sway * 0.78;
      const tip = y - h * (1 - 0.28 * sway * sway);
      v[p] = x - w + lean; v[p + 1] = tip; v[p + 2] = x + w + lean; v[p + 3] = tip;
      v[p + 4] = x - w + lean * 0.24; v[p + 5] = y - h / 2;
      v[p + 6] = x + w + lean * 0.24; v[p + 7] = y - h / 2;
      v[p + 8] = x - w; v[p + 9] = y; v[p + 10] = x + w; v[p + 11] = y;
      const u = (frame % 2) / 2, z = Math.floor(frame / 2) / 3;
      if (uv[p] !== u || uv[p + 1] !== Math.fround(z) || uv[p + 2] === 0) {
        for (let k = 0; k < 3; k++) {
          const q = p + k * 4;
          uv[q] = u; uv[q + 2] = u + 0.5;
          uv[q + 1] = uv[q + 3] = z + k / 6;
        }
        changed = true;
      }
      if (probe) { if (lean > 1) bending++; peak = Math.max(peak, lean); }
      p += 12;
    }
  }
  if (mesh.used > p) v.fill(0, p, mesh.used);
  mesh.used = p;
  if (changed) mesh.geometry.getBuffer('aUV').update();
  if (probe) probe.grass = { clumps: p / 12, bending, peak };
  mesh.alpha = p ? 0.74 : 0;
}
