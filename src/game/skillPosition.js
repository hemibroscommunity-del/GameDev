/* v2.3.6654. Leave the monster, HP bar and the player's body clear.
   Special and Bash are mutually exclusive. Whirlwind has the lower spot. */
export function skillPosition(S, m, box, reserved, kind, oldSide) {
  const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  const x = ((m.renderX ?? m.x) - S.camera.x) * sx;
  const y = box.top + ((m.renderY ?? m.y) - S.camera.y) * sy;
  const right = box.width - 6;
  const top = Math.max(box.top, box.width > box.vh ? 6 : 102);
  const bottom = Math.min(box.top + box.height, box.vh - reserved) - 8;
  if (!(x >= 0 && x <= box.width && y >= top && y <= bottom + 6 && bottom - top >= 102)) return null;
  // Align the first action with the feet, below the name and level.
  // Where the tray pushes the pair up, give the label extra room beside it.
  const row = Math.max(top, Math.min(bottom - 102, y - 24));
  const offset = Math.max(42, Math.min(84, (m.radius || 26) * sx + 16), Math.min(84, y - row));
  const player = (S.player.x - S.camera.x) * sx;
  const side = x + offset + 48 > right ? -1 : x - offset - 48 < 6 ? 1 : oldSide || (player > x + 22 ? -1 : 1);
  const left = side === 1 ? x + offset : x - offset - 48;
  if (left < 6 || left + 48 > right) return null;
  return { x: left, y: row + (kind === 'whirl' ? 54 : 0), side };
}
