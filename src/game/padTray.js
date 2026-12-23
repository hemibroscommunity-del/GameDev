/* v2.3.6658. Version 2 modular controller: brushed-metal bar with no Jump
   button (tapping the game screen jumps), three raised 3D joysticks (Move,
   Shield, Active Weapon) with matched sizes and even spacing around Shield,
   and the EQUIP tray between Move and Shield. Distance from the dashboard is
   measured upwards in CSS px. */
import { PAD } from './padSkin.js';

export function padTray(base, visible, shown) {
  const width = Math.floor(base.shell.w);
  const wells = Object.create(null);
  const abilities = Object.create(null);
  const inactive = Object.create(null);
  let ledge = null;
  const put = (key, x, y, size, d = size - 2, joystick = false) => {
    if (key === 'jump') return;
    const ability = key === 'bash' || key === 'whirl';
    const live = key === 'stick' || key === 'attack' || (ability ? shown?.[key] : visible[key]);
    if (!live && key !== 'block') return;
    // Snap the edges, including the half-pixel centres of odd diameters.
    x = Math.round(x - size / 2) + size / 2;
    y = Math.round(y - size / 2) + size / 2;
    const box = { x, y, size };
    const well = joystick ? { x, y, d, box, joystick: true } : { x, y, d, box };
    if (!live) { inactive[key] = well; return; }
    wells[key] = well;
    if (ability) abilities[key] = well;
  };

  const wide = width >= 710;
  const compact = width < 360;
  const columns = compact ? 2 : 3;
  // v2.3.6658. Sleek 90px console bar height across normal portrait and landscape (104px compact <360px).
  const h = compact ? 104 : 90;
  // Even diameters keep left/right and top/bottom margins symmetrical with zero half-pixel drift.
  const stick = wide ? 74 : 2 * Math.round(Math.min(72, Math.max(60, base.wells.stick.d * 0.88)) / 2);
  const edge = wide ? 14 : width >= 410 ? 8 : width >= 375 ? 7 : 6;
  const wGap = width >= 410 ? 4 : width >= 375 ? 3 : 2;
  const slot = PAD.BOX;
  const joy = wide ? 66 : 2 * Math.round(Math.min(64, Math.max(54, 54 + (width - 320) * 0.095)) / 2);
  const attack = joy;
  const block = joy;
  const joyY = h / 2;
  const stickX = edge + stick / 2;
  const ax = width - edge - attack / 2;
  const equipW = columns * slot + (columns - 1) * wGap;

  let blockX, equipLeft;
  if (wide) {
    // Sideways: Move + Equip anchored left, Shield and Weapon anchored right
    // with generous separation between Shield and Weapon joysticks.
    const joyGap = 30;
    blockX = ax - attack / 2 - joyGap - block / 2;
    equipLeft = edge + stick + 14;
  } else {
    const free = width - 2 * edge - stick - equipW - block - attack;
    // Keep EQUIP tucked beside Move, then center Shield evenly between EQUIP and Active Weapon.
    const stickGap = Math.min(16, Math.max(6, Math.round(free * 0.24)));
    const rem = free - stickGap;
    const joyGap = Math.min(44, Math.max(12, Math.round(rem / 2)));
    blockX = ax - attack / 2 - joyGap - block / 2;
    equipLeft = edge + stick + stickGap;
  }

  const pitch = slot + wGap;
  const weapon = i => equipLeft + slot / 2 + i * pitch;
  const equipY = compact ? 28 : 35;

  put('stick', stickX, joyY, stick, stick, true);
  put('block', blockX, joyY, block, block, true);
  put('attack', ax, joyY, attack, attack, true);

  // Skate floats 8 px above Active Weapon with no connection to the plate.
  const above = h + 8 + PAD.BOX / 2;
  put('skate', ax, above, PAD.BOX);

  if (wide) {
    put('w1', weapon(0), equipY, slot, slot - 2);
    put('w2', weapon(1), equipY, slot, slot - 2);
    put('w3', weapon(2), equipY, slot, slot - 2);
    const leftEnd = equipLeft + equipW + 10;
    const rightStart = blockX - block / 2 - 10;
    const midOrder = ['sprint', 'charge', 'whirl', 'special', 'bash'];
    const step = Math.min(54, (rightStart - leftEnd) / midOrder.length);
    const span = step * midOrder.length;
    const mid0 = (leftEnd + rightStart - span) / 2;
    midOrder.forEach((k, i) => {
      put(k, mid0 + step * (i + 0.5), h / 2, Math.min(48, Math.floor(step) - 2));
    });
  } else {
    put('w1', weapon(0), equipY, slot, slot - 2);
    put('w2', weapon(1), equipY, slot, slot - 2);
    put('w3', compact ? weapon(0) : weapon(2), compact ? h - equipY : equipY, slot, slot - 2);

    // Optional ledge controls (PvP or button-sprint) sit cleanly above their
    // matching columns so no two touch targets ever overlap at 320..709 px.
    const extra = (k, x) => {
      const y = h + 22;
      put(k, x, y, PAD.BOX);
      if (!wells[k]) return;
      const lo = Math.max(0, Math.floor(x - 30));
      const hi = Math.min(width, Math.ceil(x + 30));
      ledge = {
        left: Math.min(lo, ledge?.left ?? width),
        right: Math.max(hi, ledge?.right ?? 0),
        rise: Math.max(ledge?.rise || 24, Math.ceil(y + 28 - h)),
      };
    };
    if (compact) {
      put('charge', weapon(1), h - equipY, slot, slot - 2);
      extra('sprint', stickX);
      extra('whirl', weapon(0));
      extra('special', weapon(1));
      extra('bash', blockX);
    } else {
      extra('sprint', stickX);
      extra('whirl', weapon(0));
      put('charge', weapon(1), above, PAD.BOX);
      extra('special', weapon(2));
      extra('bash', blockX);
    }
  }
  const left = edge + stick;
  const right = blockX - block / 2;
  const shell = { ...base.shell, w: width, h, cutL: left, cutR: width - (ledge?.left ?? right) };
  const floating = wells.skate || wells.charge?.y > h;
  const clearance = Math.max(h + (ledge?.rise || 0), floating ? above + PAD.BOX / 2 : 0);
  return { ...base, shell, wells, tray: { ledge, abilities, inactive, clearance } };
}

