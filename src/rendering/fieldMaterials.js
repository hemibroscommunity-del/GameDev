/* v2.3.7436. The indexed field sheets share one palette across every
 * heading and pose of a species. Separate the pigments before shading,
 * so e.g. a beetle's hot seams and its obsidian shell keep distinct
 * materials throughout a turn. This edits the loader's private RGB copy
 * once, before premultiplication, never the alpha, indices or saved PNG. */
function ramp(...colors) {
  return colors.map(rgb => [rgb >>> 16, (rgb >>> 8) & 255, rgb & 255]);
}

const dew = ramp(0x031336, 0x05377e, 0x056db7, 0x00bbdb, 0x6cfff7, 0xf4ffff);
const leaf = ramp(0x112208, 0x304700, 0x639000, 0xb0d722, 0xecfc7c, 0xfffdd8);
const bark = ramp(0x180c0c, 0x42200f, 0x80401f, 0xc07539, 0xedb974, 0xfff1bd);
const petal = ramp(0x330727, 0x8b003d, 0xd6235e, 0xf9628a, 0xffc498, 0xfffbe6);
const basalt = ramp(0x120e1c, 0x301e27, 0x573339, 0x995339, 0xe5a060, 0xfff5b1);
const magma = ramp(0x20091f, 0x761620, 0xd92a03, 0xff7000, 0xffdb24, 0xfffde4);
const ice = ramp(0x041039, 0x092c84, 0x1265d9, 0x34baff, 0xaeeeff, 0xffffff);
const rime = ramp(0x091534, 0x154c77, 0x0a9dc0, 0x79e4fa, 0xddfaff, 0xffffff);

const honey = ramp(0x240f21, 0x673018, 0xbc5911, 0xffa10a, 0xffde53, 0xfffce7);
const fern = ramp(0x102120, 0x0e4229, 0x146c35, 0x31ad49, 0x9eeb71, 0xf1ffd8);
const blueFlame = ramp(0x0c0d38, 0x0d2780, 0x0753de, 0x008fff, 0x17efff, 0xf2ffff);
const coal = ramp(0x0f0b19, 0x271c2e, 0x413644, 0x655868, 0xb39789, 0xffdfb7);
const lava = ramp(0x250a21, 0x63082b, 0xbb1230, 0xf2371c, 0xff8c22, 0xffec91);
const pearl = ramp(0x101438, 0x293464, 0x596eaa, 0x9eaeda, 0xe5edfb, 0xfffcf3);
const glacier = ramp(0x001c39, 0x0f526a, 0x087f99, 0x0bc1c3, 0x7bf9ea, 0xf6ffff);
const aurora = ramp(0x201434, 0x372270, 0x5735a0, 0x9462d1, 0xcdadf2, 0xfffbff);
const dawn = ramp(0x261430, 0x703144, 0xc55543, 0xeb9367, 0xfdd59a, 0xfffaf0);
const cloud = ramp(0x121833, 0x3b4d62, 0x749db2, 0xbad6de, 0xebf6ff, 0xffffff);
const thunderhead = ramp(0x0d1327, 0x232937, 0x394357, 0x636e80, 0xabb4bd, 0xf2f9fc);
const copper = ramp(0x1c1020, 0x55241a, 0x913b21, 0xc97442, 0xf4b474, 0xfff0c9);
const granite = ramp(0x161421, 0x332e30, 0x62574c, 0x958677, 0xccbca7, 0xfff6db);
const geode = ramp(0x130621, 0x310958, 0x6a12af, 0xb647ee, 0xeba4ff, 0xfff7ff);
const thunder = ramp(0x0d052d, 0x211d62, 0x3544b2, 0x616edd, 0xb9bffe, 0xfff4ff);
const current = ramp(0x0a113b, 0x033987, 0x0469c6, 0x03c2ee, 0x89fff2, 0xffffff);
const verdigris = ramp(0x071623, 0x053643, 0x00646d, 0x10ac9f, 0x70ead8, 0xe2ffeb);
const coral = ramp(0x2d0c2b, 0x841138, 0xc7233b, 0xf75543, 0xff9c62, 0xffebbb);
const orchid = ramp(0x240a3d, 0x472062, 0x932261, 0xdb368b, 0xff89bf, 0xffecde);
const night = ramp(0x100f30, 0x17236c, 0x332aa3, 0x7248cd, 0xad87f4, 0xe0e7ff);
const chartreuse = ramp(0x112120, 0x1a5244, 0x22a264, 0x5fe454, 0xd2ff63, 0xfffede);
const arc = ramp(0x250f36, 0x814031, 0xe28d00, 0xffd222, 0xfff57d, 0xfffff6);
const tide = ramp(0x020e34, 0x033268, 0x006ca0, 0x15b8d9, 0x86f4fd, 0xf6ffff);
const foam = ramp(0x001b3f, 0x115b92, 0x109dcc, 0x53d7f9, 0xc6ffff, 0xffffff);
const toxin = ramp(0x20101d, 0x384000, 0x789800, 0xbadc00, 0xeeff45, 0xfffec2);
const spore = ramp(0x24072f, 0x530e65, 0x9b1fa8, 0xd83cc5, 0xff9ada, 0xfff2fb);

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
