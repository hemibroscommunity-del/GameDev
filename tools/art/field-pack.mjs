/* Run from repo root with Node 22. Pass the approved Roster directory as argument 1. */
import fs from 'fs';
import { BESTIARY, CLOCKS } from '../../src/data/fieldArt.js';
import assert from 'node:assert/strict';
import { createHash } from 'crypto';
import { crc32, inflateSync, deflateSync } from 'zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
const int = n => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
function chunk(k, d) {
  const body = Buffer.concat([Buffer.from(k), d]);
  return Buffer.concat([int(d.length), body, int(crc32(body))]);
}
const root = (process.argv[2] || 'Roster') + '/',
  to = 'public/sprites/field/',
  N = 96,
  w = N * 9,
  h = N * 8,
  sha = b => createHash('sha256').update(b).digest('hex');
fs.mkdirSync(to, {
  recursive: true
});
const poses = ['idle', 'move', 'attack', 'hit', 'death', 'sword', 'bow', 'staff', 'critical', 'bow-critical', 'staff-critical'];
const out = [],
  data = [],
  timings = [],
  lands = ['verdant', 'ember', 'frost', 'sky', 'hollows', 'thunder', 'tidal', 'mist'];
// Keep a fixed band over the tallest travel pose, so a bob or a single
// raised antenna never shakes the player's target or the health bar.
function crown(pic, N) {
  let high = N;
  for (let f = 0; f < 12; f++) {
    const start = f % 9 * N + Math.floor(f / 9) * N * pic.w;
    for (let row = 0; row < high; row++) {
      let count = 0;
      for (let x = 0; x < N; x++) if (pic.alpha[pic.idx[start + row * pic.w + x]] > 128) count++;
      if (count >= 4) {
        high = row;
        break;
      }
    }
  }
  return (N - high) / N;
}
function mip(p, anchor, u, v) {
  const x = anchor + 2 * u + p.w * 2 * v,
    a = p.idx[x],
    b = p.idx[x + 1],
    c = p.idx[x + p.w],
    d = p.idx[x + p.w + 1];
  if (a === b && c === d && a === c) return a;
  if (!a + !b + !c + !d >= 3) return 0;
  const n = !!a + !!b + !!c + !!d;
  let o = a * 3,
    j = b * 3,
    k = c * 3,
    m = d * 3,
    r = p.rgb,
    red = r[o] + r[j] + r[k] + r[m],
    g = r[o + 1] + r[j + 1] + r[k + 1] + r[m + 1],
    blue = r[o + 2] + r[j + 2] + r[k + 2] + r[m + 2];
  let best = 1e20,
    idx = 0;
  for (let i = 0; i < 4; i++) {
    const ix = i === 0 ? o : i === 1 ? j : i === 2 ? k : m;
    if (!ix) continue;
    const error = (r[ix] * n - red) ** 2 + 2 * (r[ix + 1] * n - g) ** 2 + (r[ix + 2] * n - blue) ** 2;
    if (error < best) {
      best = error;
      idx = ix / 3;
    }
  }
  return idx;
}
for (let m = 0; m < 33; m++) {
  // Keep native variants and separately painted sets when importing the
  // old roster. Three directional sets come from elemental-poses.mjs.
  const current = BESTIARY[m];
  if (current.native) {
    data.push(current);
    continue;
  }
  if (['M014', 'M015', 'M024', 'M028'].includes(current.id)) {
    for (const file of Object.values(current.faces)) assert(fs.existsSync(to + file));
    data.push({ ...current, times: Object.fromEntries(Object.entries(current.times).map(([k, v]) => [k, CLOCKS[v]])) });
    continue;
  }
  const id = 'M' + String(m).padStart(3, '0'),
    base = root + id + '/',
    spec = JSON.parse(fs.readFileSync(base + 'manifest.json'));
  let entry = {
    id,
    name: current.name,
    land: m ? lands[m - 1 >> 2] : 'verdant',
    size: m ? Math.min(160, Math.round(90 + Math.sqrt(spec.mass) * 23)) : 86,
    y: spec.origin[1] / spec.cell,
    faces: {}
  };
  const prior = fs.readFileSync(base + 'remains.png');
  for (const [face, t] of Object.entries(spec.views)) {
    let rgb,
      alpha,
      frame = 0,
      vis = 0;
    const rows = Buffer.alloc((w + 1) * h);
    for (const key of [...poses, 'remains']) {
      const a = key === 'remains' ? spec.remains : t[key],
        src = key === 'remains' ? prior : fs.readFileSync(base + face + '/' + a.file);
      assert.equal(sha(src), a.sha256);
      const pic = await decodePng8(src, inflateSync);
      assert(pic);
      assert.equal(pic.n, 256);
      assert.equal(pic.alpha[0], 0);
      if (!rgb) {
        rgb = Buffer.from(pic.rgb);
        alpha = Buffer.from(pic.alpha);
      }
      assert(Buffer.from(pic.rgb).equals(rgb) && Buffer.from(pic.alpha).equals(alpha));
      if (key !== 'remains' && !entry.times) entry.times = {};
      if (key !== 'remains') {
        if (entry.times[key]) assert.deepEqual(entry.times[key], a.ms);else entry.times[key] = a.ms;
      }
      assert.equal(pic.w, a.cols * a.side);
      for (let f = 0; f < a.count; f++, frame++) {
        let v = 0;
        const src0 = f % a.cols * a.side + Math.floor(f / a.cols) * a.side * pic.w,
          x = frame % 9 * N,
          y = Math.floor(frame / 9) * N;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const val = a.side === 192 ? mip(pic, src0, i, j) : pic.idx[src0 + Math.floor((i + .5) * a.side / N) + Math.floor((j + .5) * a.side / N) * pic.w];
          rows[(j + y) * (w + 1) + x + i + 1] = val;
          if (val) v++;
        }
        if (v) vis++;
      }
    }
    const output = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', Buffer.concat([int(w), int(h), Buffer.from([8, 3, 0, 0, 0])])), chunk('PLTE', rgb), chunk('tRNS', alpha), chunk('IDAT', deflateSync(rows, {
      level: 8
    })), chunk('IEND', Buffer.alloc(0))]);
    const verify = await decodePng8(output, inflateSync);
    assert.equal(verify.n, 256);
    assert.equal(frame, 68);
    entry.head = Math.max(entry.head || 0, crown(verify, N));
    for (let j = 0; j < h; j++) assert(Buffer.from(verify.idx.buffer, j * w, w).equals(rows.subarray(j * (w + 1) + 1, (j + 1) * (w + 1))));
    const file = id + '-' + face + '-' + sha(output).slice(0, 10) + '.png';
    fs.writeFileSync(to + file, output);
    entry.faces[face] = file;
    out.push({
      id,
      face,
      vis,
      frames: frame - 1,
      bytes: output.length,
      sha256: sha(output)
    });
  }
  console.log(id, spec.name, entry.land, out.at(-1).bytes);
  data.push(entry);
}
const ids = {};
for (let i = 0; i < data.length; i++) {
  const v = data[i];
  if (v.native) continue;
  v.times = Object.fromEntries(Object.entries(v.times).map(([k, a]) => {
    const s = a.join(',');
    return [k, ids[s] ?? (ids[s] = timings.push(a) - 1)];
  }));
}
const js = '/* Indexed field art, derived from the creature manifests. Cell 67 holds the remains. */\nexport const CLOCKS = ' + JSON.stringify(timings) + ';\nexport const BESTIARY = [\n' + data.map(e => '  ' + JSON.stringify(e) + ',').join('\n') + '\n];\n';
fs.writeFileSync('src/data/fieldArt.js', js);
console.log(out.length, out.reduce((a, b) => a + b.bytes, 0));
