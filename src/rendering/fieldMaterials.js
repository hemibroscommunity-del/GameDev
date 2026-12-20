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
const gust = ramp(0x132038, 0x305076, 0x5c8baa, 0xabcde2, 0xddecfa, 0xffffff);
const cloud = ramp(0x121833, 0x3b4d62, 0x749db2, 0xbad6de, 0xebf6ff, 0xffffff);
const granite = ramp(0x161421, 0x332e30, 0x62574c, 0x958677, 0xccbca7, 0xfff6db);
const geode = ramp(0x130621, 0x310958, 0x6a12af, 0xb647ee, 0xeba4ff, 0xfff7ff);
const thunder = ramp(0x0d052d, 0x2b0964, 0x6820a9, 0xab4ad7, 0xe6a8ff, 0xfff4ff);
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
    case 1: case 4: return green ? leaf : bark;
    case 2: return r > g * 1.45 ? bark : leaf;
    case 3: return green ? leaf : petal;
    case 5: return hot || yellow ? magma : basalt;
    case 6: return magma;
    case 7: return r > b * 1.95 ? magma : basalt;
    case 9: return r > b ? ice : rime;
    case 11: return b > r * 1.2 ? ice : cloud;
    case 12: return r < g * .83 ? rime : ice;
    case 13: return hot ? gust : cloud;
    // M014, M015, M024 and M028 already ship with painted elemental
    // palettes. Keep the eyes, foam, clouds and lightning as painted.
    case 16: return r > b * 2 ? gust : cloud;
    case 17: return yellow && g > 116 && b < 85 ? arc : granite;
    case 18: return green ? leaf : granite;
    case 19: return geode;
    case 21: case 23: return yellow ? arc : thunder;
    case 25: return b > r ? foam : tide;
    case 26: return b > g * 1.28 ? tide : foam;
    case 27: return yellow ? foam : tide;
    case 29: case 30: case 31: case 32: return b > g * 1.14 ? spore : toxin;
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
    const energy = colors === magma || colors === arc ? .53 : .24;
    const value = light + (peak - light) * energy;
    const t = Math.min(5, value * (4.16 + .84 * value));
    const k = Math.min(4, Math.floor(t));
    const ink = id >= 13 && id <= 28 ? .97 : .87;
    for (let c = 0; c < 3; c++) {
      const shade = colors[k][c] + (colors[k + 1][c] - colors[k][c]) * (t - k);
      rgb[j + c] = Math.round(rgb[j + c] * (1 - ink) + ink * shade);
    }
  }
}
