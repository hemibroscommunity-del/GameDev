// v2.3.7473. One Wreck Cove fan. The server and renderer use the same
// pixel distances and millisecond clock. A remote client never aims it.
export const SPINES = Object.freeze({
  draw: 940, lock: 480, mouth: 26.5, speed: .264, reach: 175.5, radius: 15.5,
  spread: Math.PI * .23, range: 222.5, drop: 52, gap: 1480,
});
export function spinePath(angle, index) {
  const a = angle + (index - 2) * SPINES.spread;
  return { a, u: Math.cos(a), v: Math.sin(a), length: SPINES.range - Math.abs(index - 2) * 10 };
}
export function spineDistance(path, ms) {
  return SPINES.mouth + Math.min(path.length, Math.max(0, ms) * SPINES.speed);
}
// The tip drops out of reach as it beds in the sand. Check the distance
// swept since the previous tick so a delayed tick cannot skip a shield.
export function spineContact(path, from, until, x, y, radius = SPINES.radius) {
  const lo = from < 0 ? 0 : spineDistance(path, from);
  const hi = Math.min(spineDistance(path, until), SPINES.mouth + path.length - 13);
  if (hi < lo) return;
  const depth = x * path.u + y * path.v;
  const side = x * path.v - y * path.u;
  const sq = radius * radius - side * side;
  if (sq < 0) return;
  const half = Math.sqrt(sq);
  if (depth + half < lo || depth - half > hi) return;
  return Math.max(lo, depth - half);
}
