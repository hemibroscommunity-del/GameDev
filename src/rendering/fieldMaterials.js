/* v2.3.7436. The indexed field sheets share one palette across every
 * heading and pose of a species. Separate the pigments before shading,
 * so e.g. a beetle's hot seams and its obsidian shell keep distinct
 * materials throughout a turn. This edits the loader's private RGB copy
 * once, before premultiplication, never the alpha, indices or saved PNG. */
function ramp(...colors) {
  return colors.map(rgb => [rgb >>> 16, (rgb >>> 8) & 255, rgb & 255]);
}

// v2.3.7484. Keep the silhouette and hottest glints. Cool the recesses
// of stone and shell, give hide a softer shoulder and concentrate the
// brightest greens on the tips. Flame, lava and charge keep their original
// stops so their pulses stay distinct from non-emissive surfaces.
const dew = ramp(0x031336, 0x0c315e, 0x0f5699, 0x13b4d4, 0x8afff9, 0xf4ffff);
const leaf = ramp(0x112208, 0x293d1a, 0x536b29, 0xa6be40, 0xe5f597, 0xfffdd8);
const bark = ramp(0x180c0c, 0x37211c, 0x693b2b, 0xbc7949, 0xf1c287, 0xfff1bd);
const petal = ramp(0x330727, 0x691f3c, 0xb83055, 0xe66380, 0xffc5ad, 0xfffbe6);
const basalt = ramp(0x120e1c, 0x201d27, 0x493545, 0x97614b, 0xf2ac79, 0xfff5b1);
const magma = ramp(0x20091f, 0x761620, 0xd92a03, 0xff7000, 0xffdb24, 0xfffde4);
const ice = ramp(0x041039, 0x102b5a, 0x235aa8, 0x50b0e6, 0xcbfbff, 0xffffff);
const rime = ramp(0x091534, 0x203e5b, 0x287c99, 0x6dd0df, 0xdcfdff, 0xffffff);

const honey = ramp(0x240f21, 0x502b21, 0x9a5125, 0xf6a12e, 0xffdf6e, 0xfffce7);
const fern = ramp(0x102120, 0x173627, 0x225834, 0x52a555, 0xb7e077, 0xf1ffd8);
const blueFlame = ramp(0x0c0d38, 0x0d2780, 0x0753de, 0x008fff, 0x17efff, 0xf2ffff);
const coal = ramp(0x0f0b19, 0x191a27, 0x393649, 0x736f84, 0xdcbfa0, 0xffdfb7);
const lava = ramp(0x250a21, 0x63082b, 0xbb1230, 0xf2371c, 0xff8c22, 0xffec91);
const pearl = ramp(0x101438, 0x213058, 0x4b6090, 0x8699ce, 0xe4ebff, 0xfffcf3);
const glacier = ramp(0x001c39, 0x133756, 0x17607a, 0x1bb5c0, 0x9dfff2, 0xf6ffff);
const aurora = ramp(0x201434, 0x342753, 0x593d81, 0x8862b5, 0xd1b4f1, 0xfffbff);
const dawn = ramp(0x261430, 0x623543, 0xac5244, 0xd8875c, 0xffdaa5, 0xfffaf0);
const cloud = ramp(0x121833, 0x344455, 0x62819b, 0x9cbacc, 0xe6f2f8, 0xffffff);
const thunderhead = ramp(0x0d1327, 0x1f2433, 0x353f56, 0x697688, 0xc8d0d0, 0xf2f9fc);
const copper = ramp(0x1c1020, 0x422322, 0x7c3f28, 0xca7943, 0xffc889, 0xfff0c9);
const granite = ramp(0x161421, 0x292631, 0x534b47, 0x958574, 0xd8c6af, 0xfff6db);
const geode = ramp(0x130621, 0x291742, 0x542082, 0xa449cc, 0xf0beff, 0xfff7ff);
const thunder = ramp(0x0d052d, 0x221d48, 0x34418e, 0x5a6acb, 0xbdc8f9, 0xfff4ff);
const current = ramp(0x0a113b, 0x033987, 0x0469c6, 0x03c2ee, 0x89fff2, 0xffffff);
const verdigris = ramp(0x071623, 0x0e2b38, 0x0c4e59, 0x269d90, 0x94efd6, 0xe2ffeb);
const coral = ramp(0x2d0c2b, 0x712137, 0xb32b40, 0xe85642, 0xffa980, 0xffebbb);
const orchid = ramp(0x240a3d, 0x42265a, 0x792c5c, 0xcb4584, 0xff9fca, 0xffecde);
const night = ramp(0x100f30, 0x1d2152, 0x3e3483, 0x7852c6, 0xc1a4e7, 0xe0e7ff);
const chartreuse = ramp(0x112120, 0x1f4535, 0x347746, 0x7ac34b, 0xd6ff79, 0xfffede);
const arc = ramp(0x250f36, 0x814031, 0xe28d00, 0xffd222, 0xfff57d, 0xfffff6);
const tide = ramp(0x020e34, 0x0b2a54, 0x105882, 0x26a9c6, 0x9aeef5, 0xf6ffff);
const foam = ramp(0x001b3f, 0x114666, 0x217fa4, 0x5ecced, 0xd7fdfd, 0xffffff);
const toxin = ramp(0x20101d, 0x303717, 0x5c701e, 0xa3b924, 0xeefe67, 0xfffec2);
const spore = ramp(0x24072f, 0x471e4b, 0x7c287f, 0xc74fb0, 0xf9b8db, 0xfff2fb);

function pigment(id, r, g, b) {
  const green = g > b * 1.2 && g > r * .79;
  const hot = r > g * 1.22 && g > b * 1.25;
  const yellow = r > b * 1.25 && g > b * 1.15;
  switch (id) {
    case 0: return dew;
    // Separate leaves from bark, pollen from wings, and blossoms from thorns.
    case 1: return green ? leaf : bark;
    case 2: return b > r * .66 ? rime : green ? leaf : honey;
    case 3: return green && r < 208 ? fern : petal;
    case 4: return green ? fern : bark;

    // The kiln burns blue within a cool iron shell. The newt's open flame
    // stays orange while the ram glows through the seams of dark basalt.
    case 5: return r > b * 2.35 || (r > 215 && g > 136) ? blueFlame : coal;
    case 6: return magma;
    case 7: return r > b * 1.95 ? lava : basalt;

    case 9: return b > r * 1.16 ? ice : pearl;
    case 11: return b > r * 1.2 ? glacier : cloud;
    case 12: return r < g * .83 ? rime : aurora;

    // Sunset fur and grey storm clouds frame the two painted wind spirits.
    case 13: return hot ? dawn : cloud;
    case 16: return b > r ? current : r > b * 3.2 ? honey : thunderhead;

    case 17: return r > b * 1.48 ? copper : granite;
    case 18: return green ? fern : granite;
    case 19: return geode;

    case 21: return yellow ? arc : thunder;
    case 23: return yellow ? current : thunderhead;

    // Keep the skiff's sail, the puffer's spines and the claw's cannon
    // separate from the creatures' shells.
    case 25: return b > g ? orchid : yellow && g > 140 ? copper : verdigris;
    case 26: return r > b ? coral : b > g * 1.28 ? tide : foam;
    case 27: return r > b ? copper : r > g * .56 ? tide : coral;

    case 29: return b > g * 1.14 ? orchid : leaf;
    case 30: return b > g * 1.14 ? night : toxin;
    case 31: return b > g * 1.14 ? spore : chartreuse;
    case 32: return b > g * 1.14 ? orchid : r > g * .93 ? toxin : fern;
    // M014, M015, M024 and M028 are painted individually. Keep their
    // native palettes, including the eyes, foam and lightning.
    default: return null;
  }
}

export function applyFieldMaterial(file, rgb, alpha) {
  const match = /(?:^|\/)M(\d{3})-[A-Z]+-/.exec(file);
  if (!match) return;
  const id = Number(match[1]);
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i]) continue;
    const j = i * 3;
    const r = rgb[j], g = rgb[j + 1], b = rgb[j + 2];
    const colors = pigment(id, r, g, b);
    if (!colors) return;
    // Keep small changes in the original brushwork between tonal stops.
    // Use peak intensity as well as luminance for saturated lights.
    const light = (.30 * r + .55 * g + .15 * b) / 255;
    const peak = Math.max(r, g, b) / 255;
    const energy = colors === magma || colors === arc || colors === lava || colors === blueFlame || colors === current ? .53 : .24;
    const value = light + (peak - light) * energy;
    const t = Math.min(5, value * (4.16 + .84 * value));
    const k = Math.min(4, Math.floor(t));
    // Preserve the original metallic sheen and ivory texture. For large
    // changes in hue, lean more on the new pigment to avoid muddy shadows.
    const ink = id === 11 || id === 13 || id === 17 || id === 18 ? .68
      : id === 5 || id === 23 || id === 25 || id === 27 ? .98 : .88;
    for (let c = 0; c < 3; c++) {
      const shade = colors[k][c] + (colors[k + 1][c] - colors[k][c]) * (t - k);
      rgb[j + c] = Math.round(rgb[j + c] * (1 - ink) + ink * shade);
    }
  }
}

// For devices that draw pictures rather than palette indices, change only
// the PNG's colour table and its checksum before the browser decodes it.
// This operates on a private buffer. The same path supplies portraits and
// remains to the art tools, without re-encoding the animation frames.
export function paintFieldPng(file, png) {
  if (!png || png.length < 33 || png[25] !== 3) return false;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let start, end;
  for (let i = 8; i + 12 <= png.length;) {
    const next = i + 8 + view.getUint32(i);
    if (next + 4 > png.length) return false;
    const type = view.getUint32(i + 4);
    if (type === 0x504c5445) { // PLTE
      start = i + 4;
      end = next;
    } else if (type === 0x74524e53 && start) { // tRNS
      const rgb = png.subarray(start + 4, end);
      const alpha = png.subarray(i + 8, next);
      if (rgb.length !== alpha.length * 3 || alpha.length > 256) return false;
      applyFieldMaterial(file, rgb, alpha);
      let crc = 0xffffffff;
      for (let p = start; p < end; p++) {
        crc ^= png[p];
        for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      view.setUint32(end, ~crc);
      return true;
    }
    i = next + 4;
  }
  return false;
}
