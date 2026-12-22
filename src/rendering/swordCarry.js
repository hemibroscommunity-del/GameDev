/* v2.3.7462: the painted swing has a slender blade and a 13–16 px guard.
   The older carried art was widened across its own diagonal. A smaller
   uniform scale left a wide guard or a very short blade, depending on
   facing. Fit the two axes independently around the existing grip. */
function carryFit(dx, dy, guard) {
  const dist = Math.hypot(dx, dy);
  const x = dx / dist, y = dy / dist;
  const along = 45 / dist, across = 13.5 / guard;
  // Rotate into blade space, scale, rotate back. Canvas uses this matrix
  // directly. Pixi uses the lengths and angles of its two columns.
  const a = across + (along - across) * x * x;
  const b = (along - across) * x * y;
  const d = across + (along - across) * y * y;
  return { a, b, d, sx: Math.hypot(a, b), sy: Math.hypot(b, d),
    skewX: Math.atan2(b, d), skewY: Math.atan2(b, a) };
}

// Measured grip → point and guard span in the five greatsword-*.webp
// sheets. Their phone palette twins use the same coordinates.
export const paintedSwordFit = {
  __proto__: null,
  east: carryFit(122, 177, 101),
  northeast: carryFit(75, 178, 82),
  north: carryFit(98, 182, 94),
  southwest: carryFit(-60, 177, 78),
  south: carryFit(-65, 178, 94),
};

// Keep the point clear of the runner's eyes on the front diagonals and
// peeking past the shoulder on the back views. Angles pivot at the fist.
export function swordCarryTilt(dir, mirror, jog) {
  // v2.3.7087: as the right fist passes behind the hip, tip the blade
  // forward to keep it below the face throughout the painted stride.
  if (dir === 'east' && jog) return mirror ? -0.62 : 0.62;
  if (dir === 'south') return jog ? -0.92 : -0.72;
  if (dir === 'southwest') {
    if (jog) return mirror ? 0.16 : -0.16;
    return mirror ? 0.42 : 0;
  }
  if (dir === 'north') return -0.43;
  return dir === 'northeast' && mirror && !jog ? -0.48 : 0;
}

// v2.3.7087: clear the face as the painted profile's wrist rises.
// A peer's fallback Bow2 icon curves the other way from bow-east.
export function profileBowTilt(mirror, directional = true) {
  const tilt = directional ? 0.85 : -0.35;
  return mirror ? -tilt : tilt;
}

// The mirror and blade-up flips follow the fit and precede the sprite's
// rotation (south tilt and jog wobble). One reflection reverses both
// skew angles. Never leave a previous blade's skew on a bow or a staff.
export function setWeaponScale(sprite, sx, sy, fit) {
  if (!fit) {
    sprite.scale.set(sx, sy);
    if (sprite.skew.x || sprite.skew.y) sprite.skew.set(0, 0);
    return;
  }
  const mx = Math.sign(sx), my = Math.sign(sy);
  sprite.scale.set(mx * fit.sx, my * fit.sy);
  sprite.skew.set(mx * my * fit.skewX, mx * my * fit.skewY);
}
