// v2.3.7432: sword and shield measure from the finger's landing point in
// CSS pixels. A thumb can roll a little on a tap without choosing a side.
const DEAD_PX = 10;

export function dragAimAngle(dx, dy) {
  return dx * dx + dy * dy > DEAD_PX * DEAD_PX ? Math.atan2(dy, dx) : null;
}
