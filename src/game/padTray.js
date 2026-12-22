/* v2.3.6654. Centre the weapons between the stick and three tall action keys. Determine
   every centre from the width alone, before checking which actions are
   mounted. Distance from the dashboard is measured upwards in CSS px. */
import { PAD } from './padSkin.js';

export function padTray(base, visible, shown) {
  const width = Math.floor(base.shell.w);
  const wells = Object.create(null);
  const abilities = Object.create(null);
  const inactive = Object.create(null);
  let ledge = null;
  const put = (key, x, y, size, d = size - 2) => {
    const ability = key === 'bash' || key === 'whirl';
    const live = key === 'stick' || key === 'attack' || (ability ? shown?.[key] : visible[key]);
    if (!live && key !== 'block') return;
    // Snap the edges, including the half-pixel centres of odd diameters.
    x = Math.round(x - size / 2) + size / 2;
    y = Math.round(y - size / 2) + size / 2;
    const box = { x, y, size };
    // The original square remains the centre for aiming and cooldowns.
    if (key === 'attack' || key === 'jump' || key === 'block') box.height = h - (key === 'attack' ? 16 : wide ? 20 : 28);
    const well = { x, y, d, box };
    if (!live) { inactive[key] = well; return; }
    wells[key === 'jump' ? 'big' : key] = well;
    if (ability) abilities[key] = well;
  };

  const wide = width >= 710;
  const stick = Math.round(base.wells.stick.d);
  const compact = width < 375;
  const columns = compact ? 2 : 3;
  // Budget a real gap between adjacent touch boxes, even on a 320 px phone.
  // The narrow layout puts the staff above the two other weapons.
  const room = width - stick - 12 - 2 * (columns + 3) - (columns + 2) * PAD.BOX;
  const bonus = Math.max(0, room - 54);
  const attack = Math.min(compact ? 64 : 72, 54 + Math.ceil(bonus * .47));
  const action = Math.min(compact ? 50 : 54, PAD.BOX + Math.floor((room - attack) / 2));
  const slot = Math.min(48, PAD.BOX + Math.floor((room - attack - 2 * (action - PAD.BOX)) / columns));
  const h = wide ? 96 : Math.max(120, 2 * action + 16);
  const free = width - stick - columns * slot - 2 * action - attack;
  const gap = Math.min(8, Math.floor((free - 12) / (columns + 3)));
  const edge = Math.min(16, Math.floor((free - (columns + 3) * gap) / 2));
  const ax = width - edge - attack / 2;
  const jump = ax - (attack + action) / 2 - gap;
  const block = jump - action - gap;
  const left = edge + stick;
  const right = block - action / 2;
  const rail = (left + right) / 2;
  const pitch = slot + gap;
  const weapon = i => rail + (i - (columns - 1) / 2) * pitch;

  put('stick', edge + stick / 2, h / 2, stick, stick);
  put('attack', ax, h / 2, attack, attack - 4);

  // v2.3.6656. Skate floats above Attack and has no connection to the rim.
  const above = h + 8 + PAD.BOX / 2;
  put('skate', ax, above, PAD.BOX);

  if (wide) {
    // Sideways there is room for a single low row. Keep the thumb
    // groups at their edges instead of spreading them down the strip.
    const order = ['w1', 'w2', 'w3', 'sprint', 'charge', 'bash', 'whirl', 'skate', 'special', 'block', 'jump'];
    const step = Math.min(62, (width - edge - attack - left - 8) / order.length);
    order.forEach((k, i) => {
      if (k === 'skate') return; // keep the neighbours fixed
      const big = k === 'block' || k === 'jump' || k === 'special';
      const x = i < 4 ? left + 4 + step * (i + .5) : width - edge - attack - 4 - step * (order.length - i - .5);
      put(k, x, h / 2, big ? Math.min(56, Math.floor(step) - 2) : Math.min(48, Math.floor(step) - 2));
    });
  } else {
    put('block', block, h / 2, action);
    put('jump', jump, h / 2, action);
    const belt = compact ? (h - pitch) / 2 : h / 2;
    put('w1', weapon(0), belt, slot);
    put('w2', weapon(1), belt, slot);
    put('w3', compact ? weapon(0) : weapon(2), compact ? h - belt : belt, slot);
    // Situational actions rise only as far as needed to clear the row
    // below. The three short positions sit above the centred equipment.
    const extra = (k, x, short = false) => {
      const y = short ? h / 2 + Math.ceil(slot / 2) + 25 : h + 20;
      put(k, x, y, PAD.BOX);
      if (!wells[k]) return;
      const lo = Math.floor(x - 31), hi = Math.ceil(x + 31);
      ledge = { left: Math.min(lo, ledge?.left ?? width), right: Math.max(hi, ledge?.right ?? 0),
        rise: Math.max(ledge?.rise || 24, Math.ceil(y + 30 - h)) };
    };
    if (compact) {
      put('charge', weapon(1), h - belt, slot);
      extra('whirl', weapon(0));
      extra('special', weapon(1));
      extra('sprint', block);
      extra('bash', jump);
    } else {
      extra('whirl', weapon(0), true);
      // The sword's Charge used the same raised edge as Skate.
      put('charge', weapon(1), above, PAD.BOX);
      extra('sprint', weapon(2), true);
      extra('special', block);
      extra('bash', jump);
    }
  }
  const shell = { ...base.shell, w: width, h, cutL: left, cutR: width - (ledge?.left ?? right) };
  // v2.3.6656. The painted plate stays flat, but a low monster's skill
  // pair must clear the entire floating target, including its hit area.
  const floating = wells.skate || wells.charge?.y > h;
  const clearance = Math.max(h + (ledge?.rise || 0), floating ? above + PAD.BOX / 2 : 0);
  return { ...base, shell, wells, tray: { ledge, abilities, inactive, clearance } };
}
