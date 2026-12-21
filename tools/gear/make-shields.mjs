/* v2.3.7469. Run with Node and sharp installed. A single neutral
   turntable makes the same three models for the world and the bag.
   Each new metal takes just three cells, ordered as the forge menu. */
import { createRequire } from 'node:module';
import { BLACKSMITH_TIERS } from '../../src/data/gameSystems.js';
import { materialTint, forgeMaterial } from '../../src/rendering/traits/materialTints.js';
const sharp = createRequire(import.meta.url)('sharp');
const file = 'tools/gear/src-art/metal-shields.webp';
const blank = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: '#0000' } });
const N = 216;
if (process.argv[2]) {
  // Source cut lines of the hand-spaced three-view concept sheet.
  const cols = [0, 485, 889, 1254], rows = [0, 383, 801, 1254];
  const parts = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
    const cell = await sharp(process.argv[2]).extract({ left: cols[x], top: rows[y],
      width: cols[x + 1] - cols[x], height: rows[y + 1] - rows[y] }).png().toBuffer();
    const input = await sharp(cell).trim({ threshold: 20 }).resize(N, N, { fit: 'contain', background: '#0000' }).png().toBuffer();
    parts.push({ input, top: N * y, left: N * x });
  }
  await blank(N * 3, N * 3).composite(parts).webp({ lossless: true }).toFile(file);
}
const keys = Object.keys(BLACKSMITH_TIERS).filter(k => k !== 'wood');
const atlas = [];
for (const [i, tier] of keys.entries()) {
  const metal = forgeMaterial(tier);
  if (!metal) throw Error('No finish for ' + tier);
  const tint = materialTint(metal);
  const rgb = [tint >> 16, tint >> 8 & 255, tint & 255];
  const row = i < 5 ? 0 : i < 12 ? 1 : 2;
  for (let j = 0; j < 3; j++) {
    const data = await sharp(file).extract({ left: j * N, top: row * N, width: N, height: N }).ensureAlpha().raw().toBuffer();
    for (let k = 0; k < data.length; k += 4) {
      const [r, g, b] = data.subarray(k, k + 3);
      const l = (.27 * r + .6 * g + .13 * b) / 255;
      // Save gold fittings, leather straps and white specular edges.
      const fixed = Math.max(0, Math.min(1, (r - b - 17) / 31));
      const shine = Math.max(0, (l - .76) / .24) ** 2 * .95;
      for (let c = 0; c < 3; c++) {
        const plate = Math.min(255, rgb[c] * l * 1.28);
        data[k+c] = Math.round(fixed * data[k+c] + (1 - fixed) * (plate * (1 - shine) + shine * 255));
      }
    }
    const base = sharp(data, { raw: { width: N, height: N, channels: 4 } });
    if (!j) await base.clone().resize(128, 128).webp({ quality: 94 }).toFile('public/icons/items/shield-' + metal + '.webp');
    const input = await base.resize(72, 72).png().toBuffer();
    atlas.push({ input, top: i * 96 + 12, left: j * 96 + 12 });
  }
}
await blank(288, 96 * keys.length).composite(atlas).webp({ quality: 94 }).toFile('public/ui/gear/metal-shields.webp');
