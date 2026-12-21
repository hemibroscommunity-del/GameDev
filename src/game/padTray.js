/* v2.3.7175. Choose slots once per viewport. Visibility only controls
   which wells are drawn, never the layout under a held thumb. */
import { PAD } from './padSkin.js';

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
  const start = Math.round(wells.stick.x + wells.stick.box.size / 2);
  const end = Math.round(W.block.x - W.block.box.size / 2);
  const space = end - start;
  const cols = Math.max(2, Math.min(4, Math.floor(space / PAD.GAP_PX)));
  const h = Math.max(centre * 2, 96);
  const step = Math.min(56, space / cols);
  const left = (start + end - (cols - 1) * step) / 2;
  // Bash replaces Special while guarding. On the handoff frame, when
  // both are mounted, Bash has a spare target clear of the regular four.
  const special = visible.special ? 'special' : shown?.bash ? 'bash' : null;
  const slots = cols === 2
    ? ['w1', 'w2', 'mobility', special, 'w3', 'whirl', 'bash']
    : cols === 3
      ? ['w1', 'w2', 'w3', 'mobility', 'whirl', special, 'bash']
      : ['w1', 'w2', 'w3', 'whirl', 'mobility', null, 'bash', special];
  const high = Math.ceil(centre + Math.max(...MAIN.map(k => W[k].box.size)) / 2 + 2 + PAD.BOX / 2);
  let ledge = null;
  slots.forEach((k,i) => {
    if (!k || wells[k] || (k === 'bash' && special === 'bash' && i !== cols*2-1)) return;
    if (!(k === 'mobility' ? visible.charge || visible.skate : TIER.includes(k) ? shown?.[k] : visible[k])) return;
    if (i < cols*2) {
      put(k, left + step * (i % cols), h/2 + (i < cols ? 23 : -23), 38);
    } else {
      const x = W[MAIN[2 - (i-cols*2)]].x;
      put(k, x, high, 40);
      ledge = { left: Math.floor(x - PAD.BOX / 2 - 9), rise: high + PAD.BOX / 2 + 8 - h };
    }
  });
  const abilities = Object.create(null);
  for (const k of TIER) if (wells[k]) abilities[k] = wells[k];
  const shell = { ...base.shell, h, cutL: start, cutR: width - (ledge ? ledge.left : end) };
  return { ...base, shell, wells, tray: { ledge, abilities } };
}
