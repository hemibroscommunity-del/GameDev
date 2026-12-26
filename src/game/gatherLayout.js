// v2.3.7246. Project from the player's centre to just below the standing
// boots (~52 world px, entityRenderer.playerGroundDy). Harvesting hides the
// player's nameplate. The canvas extends under the controller and dashboard,
// so reserve their actual combined height, including any bottom safe area.
export function gatherLayout(S, box, reserved = 0) {
  const p = S?.player, cam = S?.camera;
  if (!p || !cam || !box) return null;
  const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  const x = box.left + (p.x - cam.x) * sx;
  const y = box.top + (p.y - cam.y) * sy;
  const left = Math.max(0, box.left) + 6, right = Math.min(box.vw, box.left + box.width) - 6;
  const top = Math.max(0, box.top) + 6, bottom = Math.min(box.top + box.height, box.vh - reserved) - 6;
  if (!Number.isFinite(x + y + left + right + top + bottom) || right - left < 76 || bottom - top < 80) return null;

  const boots = 62 * sy + 11;
  // On a short phone use the empty space beside the tool for instructions.
  // Keep this choice stable from the wind-up through the final stroke.
  const center = box.top + box.height / 2;
  const compact = bottom - center - boots < 162 && right - left >= 286;
  const caption = compact ? 0 : 56;
  const low = bottom - caption;
  // Move the camera's existing follow target only where the ground would
  // otherwise be behind the controls. Never move the player or change zoom.
  const room = low - center - boots;
  const lift = Math.max(0, Math.min(106 - room, center - top - 62 * sy - 22)) / sy;
  const space = low - y - boots;
  const size = Math.floor(Math.min(104, right - left, low - top, Math.max(76, space)));
  if (size < 64) return null;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let l = x - size / 2;
  // At the very bottom of a map the camera can hit its limit. Put the
  // instrument on the nearest clear ground instead of obscuring the Bro.
  if (space < size - 2) l = right - x > x - left ? x + 32 : x - size - 32;
  l = clamp(l, left, right - size);
  const t = clamp(y + boots, top, low - size);
  const gapLeft = l - left, gapRight = right - l - size;
  const hintWidth = compact ? Math.max(gapLeft, gapRight) - 8 : size + 2 * Math.min(gapLeft, gapRight);
  // The play column, including desktop letterboxing, contains fixed children
  // horizontally. The canvas can begin below a header vertically.
  return {
    x: Math.round(l - box.left), y: Math.round(t), size, lift,
    hint: compact ? (gapLeft >= gapRight ? 'left' : 'right') : 'below',
    hintWidth: Math.floor(Math.min(178, hintWidth)),
  };
}
