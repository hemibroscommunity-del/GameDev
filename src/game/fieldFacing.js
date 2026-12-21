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
  if (beats) stages[0].beat = beats[0];
  // Each contact plays the release frame again, with the same heading.
  if (beats) for (let i = 1; i < beats.length; i++) {
    stages.push({ face, beat: beats[i], start: now + beats[i - 1][0], end: now + beats[i][0] });
  }
  warnings.set(m, stages);
}

// A warning never generates an impact. Only the worker's release does.
// Reuse that warning's validated footprint; ax/ay is its first part's
// centre or start. No target identity or second set of shapes on the wire.
export function fieldImpact(m, p, now) {
  if (p?.ability !== 'combo' || p.phase !== 'execute' || !Number.isInteger(p.step) ||
      !Number.isFinite(p.ax) || !Number.isFinite(p.ay)) return null;
  const stage = warnings.get(m)?.[p.step - 1];
  const beat = stage?.beat;
  if (!beat || now < stage.start || now > stage.end + 1000 || p.radius !== beat[1][2]) return null;
  return { style: 'field', ts: now, duration: 380, element: m.element,
    x: p.ax - beat[1][0], y: p.ay - beat[1][1], beat };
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
