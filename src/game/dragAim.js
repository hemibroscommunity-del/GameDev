// v2.3.7432: sword and shield measure from the finger's landing point in
// CSS pixels. A thumb can roll a little on a tap without choosing a side.
const DEAD_PX = 10;

export function dragAimAngle(dx, dy) {
  return dx * dx + dy * dy > DEAD_PX * DEAD_PX ? Math.atan2(dy, dx) : null;
}

// v2.3.6655: A quick flick can become the first leg of a spiral. Keep
// direction live throughout, but choose a shortcut just once, on lift.
// All distances are CSS pixels measured from this finger's own landing.
const FLICK_MS = 190;
const SPIN_MS = 720;

export function startStroke(at) {
  return { at, last: at, x: 0, y: 0, length: 0, minX: 0, maxX: 0, minY: 0, maxY: 0,
    heading: null, turn: 0, bend: 0, legs: 0 };
}

// One running total, no touch history or per-move allocation. Signed turns
// wrap at ±π. Alternating turns (scrubbing back and forth) cancel each other.
export function traceStroke(g, x, y, now) {
  if (!g) return;
  const dx = x - g.x, dy = y - g.y;
  const step = Math.hypot(dx, dy);
  if (step < 5) return;
  const heading = Math.atan2(dy, dx);
  if (g.heading != null) {
    const diff = heading - g.heading;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.turn += turn;
    g.bend += Math.abs(turn);
  }
  g.minX = Math.min(x, g.minX);
  g.maxX = Math.max(x, g.maxX);
  g.minY = Math.min(y, g.minY);
  g.maxY = Math.max(y, g.maxY);
  g.heading = heading;
  g.legs++;
  g.x = x;
  g.y = y;
  g.last = now;
  g.length += step;
}

export function strokePending(g, now) {
  if (!g) return false;
  const age = now - g.at;
  return age <= FLICK_MS || (age <= SPIN_MS && now - g.last <= 125 && Math.abs(g.turn) >= .65);
}

export function readStroke(g, now) {
  if (!strokePending(g, now)) return null;
  const turn = Math.abs(g.turn);
  if (g.legs >= 7 && g.length >= 82 && g.maxX - g.minX >= 25 && g.maxY - g.minY >= 25
      && turn >= Math.PI * 1.56 && turn >= g.bend * .68) return 'spiral';
  const reach = Math.hypot(g.x, g.y);
  // At 320 px wide there's only about 34 px to the right of Attack.
  if (now - g.at <= FLICK_MS && reach >= 26 && reach >= .20 * (now - g.at)
      && reach >= g.length * .91) return 'swipe';
  return null;
}

// Only the visual control has a resting angle. Never write south into aim.
export function showAimPost(el, angle) {
  if (!el?.style || !el.hasAttribute('data-column')) return;
  if (el.hasAttribute('data-aim-post') !== (angle != null)) el.toggleAttribute('data-aim-post', angle != null);
  if (angle == null) el.style.removeProperty('--aim-turn');
  else el.style.setProperty('--aim-turn', (angle - Math.PI / 2) + 'rad');
}
