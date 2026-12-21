/* v2.3.6226. Every action owns a fixed place. A newly equipped weapon,
   a guard, or two abilities mounted for one paint never repack a row. */
import { PAD } from './padSkin.js';

export function padTray(base, visible, shown) {
  const width = Math.floor(base.shell.w);
  const compact = width < 360;
  const wide = width >= 710;
  const wells = Object.create(null);
  const abilities = Object.create(null);
  const stick = Math.round(base.wells.stick.d);
  const gap = wide ? 6 : compact ? 3 : width < 384 ? 2 : 4;
  const edge = wide ? 12 : 6;
  const cols = wide ? 12 : compact ? 5 : 6;
  const pitch = Math.min(wide ? 60 : 62, Math.floor((width - stick - edge * 2) / cols));
  const small = Math.max(PAD.BOX, Math.min(48, pitch - gap));
  const main = Math.max(PAD.BOX, Math.min(52, pitch - gap));
  const step = wide ? 0 : Math.ceil((small + main) / 2) + 2;
  const h = wide ? 96 : step + Math.ceil((small + main) / 2) + 14;
  const bottom = wide ? h / 2 : 7 + Math.ceil(main / 2);
  const top = bottom + step;
  const start = Math.floor((width - stick - pitch * cols) / 2);
  // Keep the stick and combat cluster at their own edge on tablets.
  const left = Math.min(14, start);
  const mid = width - 2 * left - stick - pitch * cols;
  const rightStart = cols - (wide ? 5 : 3);
  const centre = i => left + stick + pitch * (i + .5) + (i >= rightStart ? mid : 0);
  const put = (k, x, y, size, face) => {
    x = Math.round(x - size / 2) + size / 2;
    y = Math.round(y - size / 2) + size / 2;
    wells[k] = { x, y, d: face, box: { x, y, size } };
    if (k === 'bash' || k === 'whirl') abilities[k] = wells[k];
  };
  put('stick', left - 1 + stick / 2, h / 2, stick, stick);

  let ledge = null;
  const row = (keys, y, first = 0) => {
    keys.forEach((key, i) => {
      if (key !== 'attack' && !(key === 'bash' || key === 'whirl' ? shown?.[key] : visible[key])) return;
      const large = key === 'attack' || key === 'jump' || key === 'block';
      const size = large ? main : small;
      const x = centre(first + i);
      const face = size - (key === 'attack' ? 2 : large || key === 'special' ? 4 : 5);
      // v2.3.6652. Leave room for Equip even with a charge above the
      // bow or the staff folded up. Preserve every target's full size.
      const weapon = key === 'w1' || key === 'w2' || key === 'w3';
      const inset = !wide && (weapon || key === 'charge');
      const dy = inset ? (y === bottom ? -2 : 2) : 0;
      put(key === 'jump' ? 'big' : key, x, y + dy, size, inset ? face - 3 : face);
      if (y > h && !ledge) ledge = { left: Math.floor(x - size / 2 - 9), rise: size + 2 };
    });
  };
  // v2.3.6653. Skate belongs immediately left of Jump. Reserve a separate
  // Shield spot even in town so neither control moves at the safe boundary.
  if (wide) {
    row(['w1', 'w2', 'w3', 'charge', 'sprint', 'whirl', 'bash', 'special', 'block', 'skate', 'jump', 'attack'], bottom);
  } else if (compact) {
    row(['w1', 'w2', 'skate', 'jump', 'attack'], bottom);
    row(['w3', 'charge', 'block', 'whirl', 'special'], top);
    row(['sprint', 'bash'], top + small + 2, cols - 2);
  } else {
    row(['w1', 'w2', 'w3', 'skate', 'jump', 'attack'], bottom);
    row(['sprint', 'charge', 'bash', 'block', 'whirl', 'special'], top);
  }
  const shell = { ...base.shell, w: width, h, cutL: left + stick, cutR: width - (ledge?.left ?? centre(rightStart) - pitch / 2) };
  return { ...base, shell, wells, tray: { ledge, abilities } };
}
