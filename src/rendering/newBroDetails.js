// Turn the painted sheet's existing palette roles into the same editable
// regions used by the original player. Only a customised look needs a bake.
import { stampRegion, stampPattern, PANTS_BOX, TATTOO_BOX, ARM_BOX, FACE_BOX } from './playerDecal.js';
import { artHasInk } from './traits/playerArt.js';
import { parsePattern } from './traits/patternCatalog.js';
import { BODY_ANCHORS as idle } from './newBroStand.js';
import { BODY_ANCHORS as jog } from './newBroRun.js';
import { HEAD as flinch } from './newBroHit.js';
import { HEAD as cut, SHEET as swords } from './newBroSwing.js';
import { recolorBodyToCanvas } from './bodyRecolor.js';

// Head centre, dimensions and rotation, in the sheet's own pixels.
// Eye offsets are in the measured 256px standing frame.
const sockets = {
  south: [[-7, 1, 4.5, 5], [8, 1, 4.5, 5]],
  southwest: [[-12, 2, 3.5, 5], [1, 2, 4, 5]],
  east: [[11.5, 1, 4, 5]],
};
function headAt(pose, dir, f, scale) {
  const move = pose === 'swing' ? cut : pose === 'hit' ? flinch : null;
  const rec = (pose === 'jog' ? jog['jog-' + dir + '-' + f] : idle['newstand-' + dir + '-0']).head;
  const [x, y, t = 0] = move ? move[dir].frames[f] : rec.center;
  const ref = idle['newstand-' + dir + '-0'].head;
  return { x: x * scale, y: y * scale, a: Math.cos(t), b: Math.sin(t),
    kx: scale * rec.width / ref.width, ky: scale * rec.height / ref.height,
    r: rec.width * scale / 2, bottom: rec.height * scale / 2 + y * scale };
}

function paintEyes(d, roles, w, h, fw, heads, dir, style, iris) {
  if (!sockets[dir] || (!style && !iris)) return;
  for (let f = 0; f < heads.length; f++) {
    const { x, y, a, b, kx, ky } = heads[f];
    for (const [ox, oy, rx, ry] of sockets[dir]) {
      const u = x + ox * kx * a - oy * ky * b, v = y + ox * kx * b + oy * ky * a;
      const reach = Math.ceil(Math.max(rx * kx, ry * ky)) + 3;
      let red = 0, green = 0, blue = 0, count = 0;
      const points = [];
      for (let j = Math.max(0, Math.floor(v) - reach); j < Math.min(h, v + reach); j++) {
        for (let i = Math.max(0, Math.floor(u) - reach); i < Math.min(fw, u + reach); i++) {
          const p = j * w + f * fw + i, q = 4 * p;
          if (d[q + 3] < 190) continue;
          const dx = i + 0.5 - u, dy = j + 0.5 - v;
          const lx = (dx * a + dy * b) / kx, ly = (dy * a - dx * b) / ky;
          if (Math.abs(lx) <= rx && Math.abs(ly) <= ry) {
            if (style || (Math.abs(lx) <= 2 && Math.abs(ly) <= 3 && roles[p] === 0)) points.push(q);
          } else if (roles[p] === 1) {
            red += d[q]; green += d[q + 1]; blue += d[q + 2]; count++;
          }
        }
      }
      if (!count) continue;
      const rgb = style ? [red/count, green/count, blue/count] : iris;
      for (const q of points) d.set(rgb, q);
    }
  }
}

function stamp(d, w, h, fw, roles, heads, art, scale) {
  const report = art.report ? { tattoo: [], face: [], arms: [], pants: [] } : null;
  const make = () => new Uint8Array(w * h);
  const tattoo = make(), face = make(), arms = make(), pants = make(), shoes = make();
  for (let f = 0; f < heads.length; f++) {
    const { x, y, bottom, r } = heads[f];
    const offset = f * fw;
    // The belt follows the legs, including when the upper body recoils.
    let total = 0, n = 0, waist = y + 72 * scale;
    for (let j = Math.floor(bottom); j < h; j++) {
      for (let i = 0; i < fw; i++) {
        if (roles[j*w + offset + i] === 2) { total += i; n++; }
      }
      if (n > 6) { waist = j; break; }
    }
    const hip = n ? total/n : fw/2;
    for (let j = 0; j < h; j++) for (let i = 0; i < fw; i++) {
      const p = j*w + offset + i, role = roles[p];
      if (role === 2 && j >= waist - 2) pants[p] = 1;
      else if (role === 3 && j > waist) shoes[p] = 1;
      else if (role === 1) {
        if (j < bottom && Math.abs(i - x) <= r + scale) face[p] = 1;
        else {
          const t = Math.min(1, Math.max(0, (j - bottom) / Math.max(1, waist - bottom)));
          const centre = x * (1 - t) + hip * t;
          if (j >= bottom && j < waist && Math.abs(i - centre) <= (18 - 2*t) * scale) tattoo[p] = 1;
          else arms[p] = 1;
        }
      }
    }
  }
  for (const [mask, slot] of [[pants, 'pants'], [shoes, 'shoes']]) {
    const pattern = parsePattern(art[slot + 'Pattern'], slot);
    if (pattern) stampPattern(d, w, h, fw, mask, pattern, art.mirror, null, scale);
  }
  for (const [region, mask, value, box] of [
    ['pants', pants, art.pants, PANTS_BOX], ['tattoo', tattoo, art.tattoo, TATTOO_BOX],
    ['face', face, art.tattooFace, FACE_BOX], ['arms', arms, art.tattooArm, ARM_BOX],
  ]) {
    if (report || artHasInk(value)) stampRegion(d, w, h, fw, mask, value, !!art.mirror, box, {
      eachPiece: region === 'arms', steadyBox: region === 'tattoo' && fw < w, underSkin: region !== 'pants', report: report && report[region],
    });
  }
  return report;
}

export function detailBody(img, palette, pose, dir, detail) {
  if (!img || !palette || !detail || (!detail.art && !sockets[dir])) return img;
  const fw = pose === 'swing' ? swords[dir].w : img.height;
  const scale = pose === 'swing' ? 0.5 : fw / 256;
  return recolorBodyToCanvas(img, null, null, null, null, null, null, null, {
    paint(d, w, h) {
      const heads = Array.from({ length: w/fw }, (_, f) => headAt(pose, dir, f, scale));
      const roles = new Uint8Array(w*h);
      for (let p = 0; p < roles.length; p++) {
        const i = p*4;
        if (d[i+3] > 180) roles[p] = palette.get((d[i]<<16) | (d[i+1]<<8) | d[i+2]) || 0;
      }
      paintEyes(d, roles, w, h, fw, heads, dir, detail.style, detail.iris);
      return detail.art ? stamp(d, w, h, fw, roles, heads, detail.art, scale) : null;
    },
  });
}
