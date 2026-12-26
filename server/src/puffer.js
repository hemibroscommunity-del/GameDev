// v2.3.7473. One fan per combo. The room owns the lock, moving tips
// and shield cost. No projectiles in player state or in the tick wire.
import { SPINES, spinePath, spineContact } from '../../src/game/spineVolley.js';
import { fieldPattern } from './fieldcombos.js';

export function beginDraw(cast, now) {
  cast.lockAt = now + SPINES.lock;
  cast.angle = Math.atan2(cast.v, cast.u);
  cast.locked = false;
  return { quill: 'draw', ang: cast.angle };
}

function lock(room, zone, m, cast, now) {
  const target = room.playerState[m._mvTarget];
  // Never acquire a replacement target. If a tick was delayed through
  // release, keep the original aim so a late dodge is still safe.
  if (now < m._mvUntil && target && target.z === zone && !target.disconnected && !target.dead && !target.dying) {
    const aimed = fieldPattern(26, cast, target, cast.firstStretch);
    cast.angle = Math.atan2(aimed.v, aimed.u);
    cast.beats = aimed.beats;
  }
  cast.locked = true;
  room._monsterAbilityEvent(zone, m, 'combo', 'lock', {
    quill: 'lock', ax: cast.x, ay: cast.y, ang: cast.angle, ms: Math.max(0, m._mvUntil - now),
  });
}

export function resolveSpines(room, zone, m, mv, now) {
  const c = m._mvAim;
  if (m._mvPhase === 'windup') {
    if (!c.locked && now >= c.lockAt) lock(room, zone, m, c, now);
    if (now < m._mvUntil) {
      m._attackingUntil = Math.max(m._attackingUntil || 0, now + 100);
      return true;
    }
    m._mvPhase = 'flight';
    c.paths = Array.from({ length: 5 }, (_, i) => spinePath(c.angle, i));
    c.spent = new Set();
    c.release = now;
    c.last = -1;
    m._mvUntil = now + Math.ceil(SPINES.range / SPINES.speed);
    room._monsterAbilityEvent(zone, m, 'combo', 'execute', {
      quill: 'fire', ang: c.angle, ax: c.x, ay: c.y, step: 1,
    });
  }
  const age = now - c.release;
  const near = room._moveReach(zone, m, mv, c.x, c.y, c.radius + 12, c, now);
  // Resolve arrivals in travel order. A stopped quill doesn't pierce.
  // Another quill can still hit somebody else in this same volley.
  const contacts = [];
  for (const pid of near) {
    if (c.spent.has(pid) || room._extractionShielded(pid, now)) continue;
    const p = room.playerState[pid];
    if (room._wheelSheltered?.(m, pid, p.x, p.y, now)) continue;
    const radius = room._blockArcCovers(p, c.x, c.y) ? 26 : SPINES.radius;
    for (let i = 0; i < 5; i++) {
      const path = c.paths[i];
      if (path.stop) continue;
      const at = spineContact(path, c.last, age, p.x - c.x, p.y - c.y, radius);
      if (at != null) contacts.push({ pid, path, i, at });
    }
  }
  contacts.sort((a, b) => a.at - b.at || Math.abs(a.i - 2) - Math.abs(b.i - 2));
  for (const { pid, path, i, at } of contacts) {
    if (path.stop || c.spent.has(pid)) continue;
    path.stop = true;
    c.spent.add(pid);
    const p = room.playerState[pid];
    const blocked = room._blockArcCovers(p, c.x, c.y);
    room._moveHit(zone, m, mv, pid, c, mv.dmgMult);
    room._monsterAbilityEvent(zone, m, 'combo', 'impact', {
      quill: 'stop', n: i, ax: Math.round(c.x + path.u * at),
      ay: Math.round(c.y + path.v * at), blocked, targetId: pid,
    });
    if (!m._mvPhase || !m.alive || !(m.hp > 0)) return true;
  }
  c.last = age;
  if (now >= m._mvUntil) room._endMove(m, mv, now);
  return true;
}
