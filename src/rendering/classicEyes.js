// v2.3.7429: hand-set eye pixels at Hemi scale. A painted highlight is
// smaller than a cell, so averaging the face alone loses a Bro's expression.
// One pattern per eye. # = ink, + = iris, o = white. Draw in front of the
// body, leaving glasses, species and helmets free to occlude it.
import { eyeColorTarget } from './traits/eyeColorCatalog.js';

const open = ['###', 'o+o', 'o+o'];
const closed = ['...', '###', '...'];
const expressions = {
  none: [open],
  wink: [closed, open],
  sleepy: [['...', '###', 'o++']],
  'one-eye': [['.###.', 'oo+oo', 'o+++o', '.ooo.']],
  demon: [['#..', '+##', '.++']],
  wtf: [['ooo', 'o+o', 'ooo'], ['.##.', 'oooo', 'oo++', '.oo.']],
  alien: [['##.', '#++', '.##']],
  fierce: [['##.', 'o+#', '.++']],
  happy: [['.+.', '+.+', '...']],
  feline: [['###', 'o+o', 'o+o']],
  storm: [['###', 'o++', '++o']],
  starlit: [['.+.', '+o+', '.+.']],
};
const colors = {
  demon: 0xfc512b, storm: 0x00c8ff, fierce: 0xbf461e, starlit: 0x997aff,
  alien: 0x62ef77, feline: 0xe3980a, happy: 0x6d3324,
};
const ink = 0x1f0d1b;

export function classicEyes(dir, style, eyeColor, beard, stamp) {
  const pair = Object.hasOwn(expressions, style) ? expressions[style] : expressions.none;
  const dye = eyeColorTarget(eyeColor);
  const iris = dye ? (dye[0] << 16) | (dye[1] << 8) | dye[2] : colors[style] ?? 0x6b371e;
  const side = dir === 'east', turn = dir === 'southwest';
  function one(rows, cx, reverse) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const bit = row[reverse ? row.length - x - 1 : x];
        if (bit !== '.') stamp(cx + x - Math.floor(row.length/2), y - 1,
          bit === '+' ? iris : bit === 'o' ? 0xfff9ef : ink);
      }
    }
  }
  if (style === 'one-eye') one(pair[0], side ? 3 : turn ? -2 : 0, side);
  else if (side) one(pair[0], 3, false);
  else {
    one(pair[0], turn ? -4 : -2, turn);
    one(pair[1] || pair[0], turn ? 0 : 2, true);
  }
  if (!beard || beard === 'none') {
    const x = side ? 4 : turn ? -3 : -1;
    stamp(x, 3, ink);
    stamp(x + 1, 3, ink);
    if (!side) stamp(x + 2, 3, ink);
  }
}
