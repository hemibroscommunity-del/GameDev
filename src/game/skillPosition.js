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

/* v2.3.6659. Place the standalone touch Shield button right beside the player
   character, never covering the hero, top HUD, or bottom dashboard sheet. */
export function shieldNearPlayer(S, box, reserved, size = 48) {
  if (!S?.player || !S.camera || !box) return null;
  const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  const px = (S.player.x - S.camera.x) * sx;
  const py = box.top + (S.player.y - S.camera.y) * sy;
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  const minX = 8;
  const maxX = box.width - size - 8;
  const minY = Math.max(box.top + 8, box.width > box.vh ? 8 : 98);
  const maxY = Math.min(box.top + box.height, box.vh - (reserved || 0)) - size - 10;
  if (maxX < minX || maxY < minY) return null;
  const prefRight = px + 36;
  const left = prefRight <= maxX ? Math.max(minX, prefRight) : Math.max(minX, Math.min(maxX, px - 36 - size));
  const top = Math.max(minY, Math.min(maxY, py - size * 0.42));
  return { x: left, y: top };
}
