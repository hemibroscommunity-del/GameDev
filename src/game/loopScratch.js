/* ═══ v2.3.7198: ZERO-ALLOC HOT-LOOP HELPERS FOR BroTown.jsx ═══
 *
 * Pure stateless helpers for the 60 Hz player collision, push-out, nearby
 * monster presence, disc-ghost check, and in-place groundLoot compaction so
 * stationary and moving frames avoid per-monster object allocations and
 * per-frame array .filter() allocations over 1,920 Wheel monsters.
 */

export function monBlockScan(list, curX, curY, px, py, hs, isIntangibleFn, variants) {
  if (!list || !list.length) return false;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || !m.alive) continue;
    /* Fast AABB pre-reject before archetype lookup and distance math (max torso off 60, max r 32). */
    const dx = px - m.x;
    if (dx > 120 || dx < -120) continue;
    const dyRaw = py - m.y;
    if (dyRaw > 120 || dyRaw < -160) continue;
    if (isIntangibleFn(m)) continue;
    const arch = m.archetype || m.type;
    const off = arch === 'fodder' ? 40
      : arch === 'snowman' ? 19
      : arch === 'fireGoblin' ? 28
      : arch === 'mummy' ? 48
      : arch === 'skeleton' ? 60
      : 0;
    const r = arch === 'snowman' ? 13
      : arch === 'fodder' ? 8
      : variants[arch] ? 14
      : 32;
    const by = m.y - off;
    const rr = r + hs;
    const ndy = py - by;
    const nd2 = dx * dx + ndy * ndy;
    if (nd2 < rr * rr) {
      const cdx = curX - m.x, cdy = curY - by;
      if (nd2 < cdx * cdx + cdy * cdy) return true;
    }
  }
  return false;
}

export function monPushOut(list, px, py, hs, isSolidFn, variants) {
  if (!list || !list.length) return null;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || !m.alive) continue;
    const dx = px - m.x;
    if (dx > 120 || dx < -120) continue;
    const dyRaw = py - m.y;
    if (dyRaw > 120 || dyRaw < -160) continue;
    const arch = m.archetype || m.type;
    const off = arch === 'fodder' ? 40
      : arch === 'snowman' ? 19
      : arch === 'fireGoblin' ? 28
      : arch === 'mummy' ? 48
      : arch === 'skeleton' ? 60
      : 0;
    const r = arch === 'snowman' ? 13
      : arch === 'fodder' ? 8
      : variants[arch] ? 14
      : 32;
    const by = m.y - off;
    const pdy = py - by;
    const pd2 = dx * dx + pdy * pdy;
    const prr = r + hs;
    if (pd2 > 0.01 && pd2 < prr * prr) {
      const pd = Math.sqrt(pd2);
      const pushX = px + (dx / pd) * 2;
      const pushY = py + (pdy / pd) * 2;
      const nx = (!isSolidFn(pushX - hs, py - hs) && !isSolidFn(pushX + hs, py + hs)) ? pushX : px;
      const ny = (!isSolidFn(nx - hs, pushY - hs) && !isSolidFn(nx + hs, pushY + hs)) ? pushY : py;
      return [nx, ny];
    }
  }
  return null;
}

export function hasNearbyLiveMonster(list, px, py, radius) {
  if (!list || !list.length) return false;
  const r2 = radius * radius;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || !m.alive) continue;
    if (typeof m.curHp === 'number' && m.curHp <= 0) continue;
    const dx = m.x - px;
    if (dx > radius || dx < -radius) continue;
    const dy = m.y - py;
    if (dy > radius || dy < -radius) continue;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

export function hasMonsterUnderRect(list, grc, gcx, gcy, gsx, gsy, monsterBodyYFn) {
  if (!list || !list.length || !grc) return false;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || !m.alive) continue;
    if (typeof m.curHp === 'number' && m.curHp <= 0) continue;
    const wx = (typeof m.renderX === 'number' && isFinite(m.renderX)) ? m.renderX : m.x;
    if (typeof wx !== 'number' || !isFinite(wx)) continue;
    const px = (wx - gcx) * gsx;
    if (px < grc.l || px > grc.r) continue;
    const py = (monsterBodyYFn(m) - gcy) * gsy;
    if (py >= grc.t && py <= grc.b) return true;
  }
  return false;
}

/** In-place filter preserving array identity (keeps entityIndex WeakMap valid and allocates zero arrays). */
export function compactGroundLoot(loot, keepFn) {
  if (!loot || !loot.length) return;
  let w = 0;
  for (let i = 0; i < loot.length; i++) {
    const item = loot[i];
    if (keepFn(item)) {
      if (w !== i) loot[w] = item;
      w++;
    }
  }
  if (w !== loot.length) loot.length = w;
}

/** Fast-skip empty status map and emit status FX without Object.entries/options allocations. */
export function stepMonsterStatuses(m, loopNow, rpg, statusOpts, tickStatusesFn, spawnFxFn, hitParticles) {
  const stMap = m && m.statuses;
  if (!stMap) return;
  let hasSt = false;
  for (const sk in stMap) {
    if (Object.prototype.hasOwnProperty.call(stMap, sk)) { hasSt = true; break; }
  }
  if (!hasSt) return;
  tickStatusesFn(m, 16.7 / 1000, loopNow, rpg, statusOpts);
  if (m.alive && hitParticles && hitParticles.length < 250) {
    for (const sk2 in stMap) {
      if (!Object.prototype.hasOwnProperty.call(stMap, sk2)) continue;
      const st = stMap[sk2];
      if (!st || !st.element) continue;
      const fx = spawnFxFn(m.x, m.y, st.element, Math.random());
      if (fx) hitParticles.push(fx);
    }
  }
}

/** Interpolate server-driven monster renderX/renderY skipping sqrt/pow when stationary. */
export function stepMonsterInterp(m, dtScale) {
  const dx = m.x - m.renderX;
  const dy = m.y - m.renderY;
  if (dx === 0 && dy === 0) return;
  const d2 = dx * dx + dy * dy;
  if (d2 > 6400) {
    m.renderX = m.x;
    m.renderY = m.y;
  } else if (d2 > 0.0025) {
    const lerp = 1 - Math.pow(0.75, dtScale || 1);
    m.renderX += dx * lerp;
    m.renderY += dy * lerp;
  }
}

