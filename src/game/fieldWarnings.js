/* Geometry from the worker's combo warning. Keep the enclosing ring for
 * unfamiliar shapes. No coordinates from the local player enter a tell. */
export function readBeats(p) {
  if (!Array.isArray(p.beats) || !p.beats.length || p.beats.length > 3) return null;
  let prev = 0;
  for (const beat of p.beats) {
    if (!Array.isArray(beat) || beat.length < 2 || beat.length > 5 ||
        !Number.isInteger(beat[0]) || beat[0] < (prev ? prev + 300 : 600) || beat[0] > 3000) return null;
    prev = beat[0];
    for (let i = 1; i < beat.length; i++) {
      const part = beat[i];
      if (!Array.isArray(part) || part.length < 3 || part.length > 5 ||
          part.some(n => !Number.isInteger(n) || Math.abs(n) > 400) ||
          part[2] < 4 || part[2] > 250 ||
          (part.length === 4 && (part[3] <= 0 || part[3] >= part[2])) ||
          (part.length === 5 && part[0] === part[3] && part[1] === part[4])) return null;
    }
  }
  return prev === p.ms ? p.beats : null;
}

export function readGuard(p) {
  if (!Array.isArray(p.guard) || p.guard.length > 2) return null;
  for (const arc of p.guard) {
    if (!Array.isArray(arc) || arc.length !== 2 || !arc.every(Number.isInteger) ||
        Math.abs(arc[0]) > 6284 || arc[1] < 1 || arc[1] > 3142) return null;
  }
  return p.guard;
}
