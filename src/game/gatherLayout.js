// v2.3.7246: Work in viewport CSS pixels. The desktop shell and a landscape phone both
// contain paint, so fixed children are relative to the play column on X.
// Y stays relative to the top of the screen, including the zone header.
// Pick a side once, then keep it until the room or viewport changes.
export function gatherLayout(S, box, side) {
  const p = S.player, cam = S.camera;
  if (!p || !cam || !box) return null;
  const sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  const x = box.left + (p.x - cam.x) * sx;
  const y = box.top + (p.y - cam.y - 30) * sy;
  if (!Number.isFinite(x + y)) return null;
  const left = Math.max(0, box.left) + 8, right = Math.min(box.vw, box.left + box.width) - 8;
  const top = Math.max(0, box.top) + 8, bottom = Math.min(box.vh, box.top + box.height) - 8;
  if (right - left < 92 || bottom - top < 96) return null;
  const gap = Math.min(49, Math.max(30, 32 * sx));
  const east = right - x - gap, west = x - left - gap;
  const node = S._extraction?.nodeRef || S._nearNode;
  // Keep the tool clear of the minimap and the mount shortcut on the right
  // when a short world would otherwise put a large tool over either one.
  const preferred = (box.vw > box.width + 20 || bottom - top < 520 || (node && node.x > p.x + 20)) ? -1 : 1;
  const wanted = side || preferred;
  const dir = (wanted === 1 ? east : west) >= Math.min(136, Math.max(east, west)) ? wanted : -wanted;
  const room = dir === 1 ? east : west;
  const size = Math.floor(Math.min(174, Math.max(100, room), right - left, Math.max(90, bottom - top - 100)));
  // Reserve the upper strip for names, and the lower strip for the caption & controls.
  const mid = x + dir * (gap + size / 2);
  const l = Math.max(left, Math.min(right - size, mid - size / 2));
  const t = Math.max(top + Math.min(56, (bottom - top - size) * .45),
    Math.min(bottom - size - 44, y - size * .47));
  return { x: Math.round(l - box.left), y: Math.round(t), size, side: dir };
}
