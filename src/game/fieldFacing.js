/* A heading belongs to the wind-up. Two phones on opposite sides of
 * a creature must see the same attack even if its target sidesteps. */
import { readBeats } from './fieldWarnings.js';

const compass = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const warnings = new WeakMap();

export function sector(dx, dy, last, threshold) {
  const angle = (Math.atan2(dy, dx) * 4 / Math.PI + 8) % 8;
  if (last) {
    const gap = Math.abs(angle - compass.indexOf(last));
    if (Math.min(gap, 8 - gap) < threshold) return last;
  }
  return compass[Math.round(angle) % 8];
}

export function noteFieldAim(m, p, now) {
  if (!m) return;
  if (!Number.isInteger(p.face8) || !compass[p.face8]) {
    warnings.delete(m);
    return;
  }
  if (!(p.ms >= 80 && p.ms <= 3000)) return;
  const beats = p.beats && readBeats(p);
  const face = compass[p.face8];
  const stages = [{ face, start: now, end: now + (beats ? beats[0][0] : Number(p.ms)) }];
  // Each contact plays the release frame again, with the same heading.
  if (beats) for (let i = 1; i < beats.length; i++) {
    stages.push({ face, start: now + beats[i - 1][0], end: now + beats[i][0] });
  }
  warnings.set(m, stages);
}

export function fieldAim(m, now) {
  const stages = warnings.get(m);
  if (!stages || now < stages[0].start) return null;
  // Leave the release on screen briefly before starting the next beat.
  for (let i = 0; i < stages.length; i++) {
    if (now < stages[i].end + (i + 1 === stages.length ? 360 : 80)) return stages[i];
  }
  return null;
}
