// v2.3.6210: the join snapshot can land halfway through a ground attack.
// Rebuild the body and ground marker together, without dispatching a sound,
// attack event or hit. A death fuse and a released projectile are separate.
import { ELEMENTS } from '../data/elements.js';
import { carryMonsterState } from '../game/monsterCarry.js';
import { moveGeometry, moveKindOn } from '../game/monsterMoves.js';
import { noteFieldAim } from '../game/fieldFacing.js';
import { workerClock } from '../game/workerClock.js';
import { monsterById } from './entityIndex.js';

export function joinMonsters(S, msg, fromWire, now = Date.now(), clock = workerClock) {
  S._serverMonsters = !!(msg.monsters && (msg.monsters.length || msg.monstersNear === 1));
  if (S._serverMonsters) {
    const previous = new Map();
    for (const m of S.monsters || []) if (m && m.id != null) previous.set(String(m.id), m);
    S.monsters = msg.monsters.map(m => carryMonsterState(fromWire(m, S), previous.get(String(m.id))));
  }
  if (!Array.isArray(msg.fieldWarnings)) return; // older worker
  const zones = S._telegraphZones ||= [];
  const prior = new Map();
  for (let i = zones.length - 1; i >= 0; --i) {
    const z = zones[i];
    if (z.geo?.shape !== 'field') continue;
    const m = monsterById(S.monsters, z.mid);
    if (m && m._tgUntil === z.ts + z.duration) m._tgFrom = m._tgUntil = 0;
    prior.set(z.mid, z);
    zones.splice(i, 1);
  }
  if (!S._serverMonsters || !moveKindOn('fieldmoves') || !moveKindOn('monstercombo')) return;
  const seen = new Set();
  for (const p of msg.fieldWarnings) {
    if (!p || seen.has(p.monsterId) || !Number.isFinite(p.ax) || !Number.isFinite(p.ay) ||
        !Number.isInteger(p.radius) || p.radius <= 0 || p.radius > 600 ||
        !Number.isInteger(p.sent) || !Number.isInteger(p.elapsed) || p.elapsed < 0) continue;
    const m = monsterById(S.monsters, p.monsterId);
    if (!m?.alive || !(m.hp > 0)) continue;
    const geo = moveGeometry({ ...p, ability: 'combo' });
    if (geo?.shape !== 'field') continue;
    // Worker clock estimates are conservative. On a cold page use just
    // the authoritative elapsed time rather than assuming equal clocks.
    const delay = clock.known() ? Math.max(0, clock.now(now) - p.sent) : 0;
    const old = prior.get(m.id);
    const ts = Math.min(now - p.elapsed - delay, old?.sent === p.sent ? old.ts : Infinity);
    if (ts + p.ms <= now) continue;
    if (now - ts >= geo.beats[0][0]) geo.guard = null;
    const color = Object.hasOwn(ELEMENTS, m.element) ? ELEMENTS[m.element].color : '#f0a050';
    zones.push({ x: p.ax, y: p.ay, r: p.radius, mid: m.id, ts, duration: p.ms, color, geo, sent: p.sent });
    m._tgFrom = ts;
    m._tgUntil = ts + p.ms;
    noteFieldAim(m, p, ts);
    seen.add(m.id);
  }
}
