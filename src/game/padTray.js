/* v2.3.7467. The low tray uses the same stick and the same three action
   centres as the reference layout. Fit only the controls the player has.
   A second row, if needed, uses the space BETWEEN the two thumbs. Only
   excess actions raise the rim, and only under those actions. */
import { PAD } from './padSkin.js';

const WEAPONS = ['w1', 'w2', 'w3'];
const MAIN = ['block', 'big', 'attack'];
const TIER = ['bash', 'whirl'];

export function padTray(base, visible, shown) {
  const W = base.wells;
  const wells = Object.create(null);
  const centre = Math.round(W.stick.y);
  const width = base.shell.w;
  const put = (key, x, y, d) => {
    const size = Math.max(PAD.BOX, Math.round(d));
    wells[key] = { x, y, d: Math.round(d), box: { x, y, size } };
  };
  put('stick', W.stick.x, W.stick.y, W.stick.d);
  for (const k of MAIN) {
    if (k === 'block' && !visible.block) continue;
    if (k === 'big' && !visible.jump) continue;
    put(k, W[k].x, centre, W[k].d);
  }

  /* Use the actual centres and touch widths. In particular a short phone
     still fits two 44 px controls and the shield. A longer rail holds all
     three weapons on one line and usually needs no extension at all. */
  const first = wells.block || wells.big || wells.attack;
  const start = Math.round(wells.stick.x + wells.stick.box.size / 2);
  const end = Math.round(first.x - first.box.size / 2);
  const space = end - start;
  const cols = Math.max(2, Math.floor(space / PAD.GAP_PX));
  const items = WEAPONS.filter(k => visible[k]);
  if (visible.skate || visible.charge) items.push('mobility');
  /* Shield Bash replaces Special behind a raised guard. In either stance
     Whirlwind keeps its position. During the change all three can briefly
     be mounted, so still allocate each a different target. */
  if (visible.special) items.push('special');
  for (const k of TIER) if (shown?.[k]) items.push(k);
  const overflow = items.splice(cols * 2);
  const two = items.length > cols;
  const h = Math.max(centre * 2, two ? 102 : 84);
  const row = (keys, y) => {
    if (!keys.length) return;
    const step = Math.min(56, space / keys.length);
    const left = (start + end - (keys.length - 1) * step) / 2;
    keys.forEach((k, i) => put(k, left + step * i, y, Math.min(two ? 37 : 42, step - 5)));
  };
  if (!two) row(items, centre);
  else {
    const firstRow = Math.ceil(items.length / 2);
    row(items.slice(0, firstRow), h / 2 - 23);
    row(items.slice(firstRow), h / 2 + 23);
  }
  const peak = Math.max(...MAIN.map(k => (wells[k]?.box.size || 0) / 2));
  const high = Math.ceil(centre + peak + 2 + PAD.BOX / 2);
  /* Fill from the right so another cast coming and going never shifts
     one already under a thumb. Each extension has its own snug length. */
  const ledge = overflow.length ? {
    left: Math.floor(W[MAIN[3 - overflow.length]].x - PAD.BOX / 2 - 9),
    rise: high + PAD.BOX / 2 + 8 - h,
  } : null;
  overflow.forEach((k, i) => put(k, W[MAIN[2 - i]].x, high, 40));
  const abilities = Object.create(null);
  for (const k of TIER) if (wells[k]) abilities[k] = wells[k];
  const shell = { ...base.shell, h, cutL: start, cutR: width - (ledge ? ledge.left : end) };
  return { ...base, shell, wells, tray: { ledge, abilities } };
}
