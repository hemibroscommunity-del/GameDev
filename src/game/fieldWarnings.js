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

// The worker sends heading and time for single-target attacks. The reach
// follows _basicAtkGeom × BASIC_WINDUP.WHIFF_GRACE and the impact follows
// SNOWBALL_HIT_RADIUS. field-combos.test.mjs checks both against GameRoom.
const SWING_REACH = 72 * 1.3;
const BALL_REACH = 40;

// A telegraph's sound begins at the caster. A released move has its own
// point of contact, which can be well beyond that caster (Furnace Blast).
export function abilityPoint(p, player) {
  if (p.phase === 'execute' && Number.isFinite(p.ax) && Number.isFinite(p.ay)) {
    return { x: p.ax, y: p.ay };
  }
  return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : player;
}

// A parry breaks the whole cast, even when a teammate caught the hit.
// Released throws and a dead slime's fuse have their own lifetimes.
export function cancelWindup(zones, mid) {
  if (mid == null || !zones) return;
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i], g = z.geo;
    if ((z.mid ?? g?.mid) === mid && g?.shape !== 'landing' && g?.shape !== 'burst') zones.splice(i, 1);
  }
}

function forgetWindup(zones, mid) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const g = zones[i].geo;
    // A ball already in flight keeps its frozen destination.
    if (g && g.mid === mid && (g.shape === 'swing' || g.shape === 'throw' || g.shape === 'burst')) {
      zones.splice(i, 1);
    }
  }
}

export function noteGroundWarning(S, m, p, now) {
  const shape = p.ability, mid = p.monsterId;
  const burst = shape === 'burst';
  if (mid == null || (!burst && (p.phase !== 'windup' || (shape !== 'swing' && shape !== 'throw')))) return;
  if (burst && p.phase !== 'swell' && p.phase !== 'execute') return;
  const zones = S._telegraphZones ||= [];
  forgetWindup(zones, mid);
  if (p.phase === 'execute') return;
  const x = burst ? p.ax : p.x, y = burst ? p.ay : p.y;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(p.ms) || p.ms < 80 || p.ms > 4000) return;
  const r = burst ? p.radius : SWING_REACH;
  if (!Number.isFinite(r) || r <= 0 || r > 600) return;
  const geo = { shape, mid };
  if (!burst) {
    geo.ry = r / ((m?.arch || m?.archetype) === 'snowman' ? 1.5 : 3);
    if (Number.isInteger(p.face8) && p.face8 >= 0 && p.face8 < 8) {
      geo.ux = Math.cos(p.face8 * Math.PI / 4);
      geo.uy = Math.sin(p.face8 * Math.PI / 4);
      geo.tip = shape === 'throw' ? 84 : 1 / Math.hypot(geo.ux / r, geo.uy / geo.ry);
    } else if (shape === 'throw') return;
  }
  zones.push({ x, y, r, ts: now, duration: p.ms, color: '#ff582a', geo });
}

// Aim only becomes a point at release. A rock can stop the flight short.
export function markThrowLanding(S, p, travelMs, stopped, now = Date.now()) {
  const zones = S._telegraphZones ||= [];
  const mid = p.monsterId;
  forgetWindup(zones, mid);
  if (stopped || mid == null || !Number.isFinite(p.tx) || !Number.isFinite(p.ty) ||
      !Number.isFinite(travelMs) || travelMs < 1 || travelMs > 4000) return;
  zones.push({ x: p.tx, y: p.ty, r: BALL_REACH, ts: now, duration: travelMs,
    color: '#ff582a', geo: { shape: 'landing', mid } });
}

// A volley changes from a fan to separate landing circles on release.
// Its splash radius comes from the move, not from an ordinary throw.
export function markVolleyLandings(S, p, balls, travelMs, now = Date.now()) {
  const mid = p.monsterId, r = p.radius;
  if (mid == null || !Number.isFinite(r) || r < 4 || r > 120 || !balls.length) return;
  const zones = S._telegraphZones ||= [];
  cancelWindup(zones, mid);
  for (const b of balls) {
    zones.push({ x: b.tx, y: b.ty, r, ts: now, duration: travelMs,
      color: '#ff582a', geo: { shape: 'landing', mid } });
  }
}

// Rejoining halfway through a death fuse can miss the swell event.
// Tick snapshots carry only its deadline. These two values are pinned
// against SLIME_BURST in the same test as the attack geometry.
export function resumeDeathWarning(S, m, now) {
  if (m.curHp !== 0 || !(m._burstUntil > now)) return;
  const ms = 1600;
  // The body and the ring resume at the same point in the fuse.
  m._burstFrom = Math.min(now, m._burstUntil - ms);
  noteGroundWarning(S, m, { ability: 'burst', phase: 'swell', monsterId: m.id,
    ax: Math.round(m.x), ay: Math.round(m.y), ms, radius: 110 }, m._burstFrom);
}
