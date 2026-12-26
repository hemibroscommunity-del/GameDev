// v2.3.6228. A cut opens across the blade's path. The outer edge and
// its longest glint peak on the combat ray, even between two poses.
// All headings share this one clockwise strip. Reflect across the ray
// for a backhand, never across the character's vertical axis.
export const SWIPE_W = 88, SWIPE_H = 156;
const R = 72;
const strokes = [
  // tail, front (radians either side of aim), thickness
  [-1.16, -.48,  4],
  [-1.22, -.12,  7],
  [-1.24,  .34, 10],
  [-1.13, 1.04, 12],
  [-1.12, 1.17, 11],
  [ -.80, 1.23,  8],
  [ -.29, 1.25,  5],
  [  .28, 1.21,  3],
];
export const SWIPE_FRAMES = strokes.length;

// Traced once during weapon preload. An ink edge keeps the cut visible
// over sand. Two thin, uneven slivers taper away from the main edge.
export function paintSwordSwipe(c) {
  for (let i = 0; i < strokes.length; i++) {
    const [tail, head, width] = strokes[i];
    c.save();
    c.translate(i * SWIPE_W, SWIPE_H / 2);
    function ribbon(start, end, radius, thick, fill) {
      c.beginPath();
      for (let j = 0; j <= 64; j++) {
        const inner = j > 32;
        const t = inner ? (64 - j) / 32 : j / 32;
        const a = start + (end - start) * t;
        const r = radius - 10 * a * a - (inner ? thick * Math.sin(t * Math.PI) : 0);
        c.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      c.fillStyle = fill;
      c.fill();
    }
    const wash = c.createLinearGradient(0, -62, 0, 62);
    wash.addColorStop(0, '#8ac8f122');
    wash.addColorStop(.47, '#e4f8ffb8');
    wash.addColorStop(1, '#a0d8ff45');
    ribbon(tail, head, R + 1.3, width + 3, '#132c435e');
    ribbon(tail, head, R, width, wash);
    ribbon(tail + .07, head, R, width * .43, '#fffef3');
    ribbon(tail - .07, head - .28, R - width - 4, 2.3, '#c1eaffc9');
    ribbon(tail + .31, head - .12, R + 5, 1.4, '#fff9dde6');
    if (tail < 0 && head > 0) {
      // A fine line of steel pulls the eye from the tip into the cut.
      c.fillStyle = '#fffef3';
      c.beginPath();
      c.moveTo(24 + 4 * i, 0);
      c.lineTo(R - 7, -2.7);
      c.lineTo(R + 6, 0);
      c.lineTo(R - 7, 2.7);
      c.fill();
    }
    c.restore();
  }
}

export function drawSwordSwipe(fx, x, y, aim, elapsed, duration, contact, radius, turn, tint) {
  if (!(elapsed > 0 && elapsed < duration)) return;
  const windup = Math.min(1, elapsed / contact);
  const follow = Math.max(0, (elapsed - contact) / (duration - contact));
  // The frame at contact stays on the cut during hit stop. Seek from
  // time so a dropped frame can't turn a diagonal into a late side cut.
  const frame = Math.floor(windup * 3 + follow * (SWIPE_FRAMES - 3));
  const k = radius / R * (1 - .22 * (1 - windup) ** 2);
  const offset = SWIPE_W * .5 * k;
  const alpha = Math.min(1, windup * 1.5) * (1 - follow * follow);
  fx.place(frame, x + offset * Math.cos(aim), y + offset * Math.sin(aim),
    aim, SWIPE_W * k, turn * SWIPE_H * k, alpha, tint);
}

// The existing gold artwork points left. Keep it under the steel edge,
// centred on the same ray, instead of shifting every direction upward.
export const CRESCENT_HEIGHT = 1.24;
export function drawCrescent(sprite, frames, x, y, aim, progress, reach, tint) {
  const frame = frames[Math.min(frames.length - 1, Math.floor(progress * frames.length))];
  if (sprite.texture !== frame) sprite.texture = frame;
  sprite.position.set(x + Math.cos(aim) * reach * .5, y + Math.sin(aim) * reach * .5);
  sprite.rotation = aim + Math.PI;
  sprite.scale.set(reach * CRESCENT_HEIGHT / frame.height);
  sprite.tint = tint;
  sprite.alpha = .84 * Math.min(1, progress * 5, (1 - progress) * 4);
  sprite.visible = true;
}
