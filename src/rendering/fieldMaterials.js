/* v2.3.7436. The indexed field sheets share one palette across every
 * heading and pose of a species. Separate the pigments before shading,
 * so e.g. a beetle's hot seams and its obsidian shell keep distinct
 * materials throughout a turn. This edits the loader's private RGB copy
 * once, before premultiplication, never the alpha, indices or saved PNG. */
function ramp(hex) {
  return hex.split(' ').map(s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)));
}

const dew = ramp('031336 05377e 056db7 00bbdb 6cfff7 f4ffff');
const leaf = ramp('112208 304700 639000 b0d722 ecfc7c fffdd8');
const bark = ramp('180c0c 42200f 80401f c07539 edb974 fff1bd');
const petal = ramp('330727 8b003d d6235e f9628a ffc498 fffbe6');
const basalt = ramp('120e1c 301e27 573339 995339 e5a060 fff5b1');
const magma = ramp('20091f 761620 d92a03 ff7000 ffdb24 fffde4');
const ice = ramp('041039 092c84 1265d9 34baff aeeeff ffffff');
const rime = ramp('091534 154c77 0a9dc0 79e4fa ddfaff ffffff');
const gust = ramp('132038 305076 5c8baa abcde2 ddecfa ffffff');
const cloud = ramp('121833 3b4d62 749db2 bad6de ebf6ff ffffff');
const granite = ramp('161421 332e30 62574c 958677 ccbca7 fff6db');
const geode = ramp('130621 310958 6a12af b647ee eba4ff fff7ff');
const thunder = ramp('0d052d 2b0964 6820a9 ab4ad7 e6a8ff fff4ff');
const arc = ramp('250f36 814031 e28d00 ffd222 fff57d fffff6');
const tide = ramp('020e34 033268 006ca0 15b8d9 86f4fd f6ffff');
const foam = ramp('001b3f 115b92 109dcc 53d7f9 c6ffff ffffff');
const toxin = ramp('20101d 384000 789800 badc00 eeff45 fffec2');
const spore = ramp('24072f 530e65 9b1fa8 d83cc5 ff9ada fff2fb');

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
    case 14: return b > g ? gust : cloud;
    case 16: return r > b * 2 ? gust : cloud;
    case 17: return yellow && g > 116 && b < 85 ? arc : granite;
    case 18: return green ? leaf : granite;
    case 19: return geode;
    case 21: case 23: case 24: return yellow ? arc : thunder;
    case 25: return b > r ? foam : tide;
    case 26: return b > g * 1.28 ? tide : foam;
    case 27: return yellow ? foam : tide;
    case 28: return r > b ? tide : foam;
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
