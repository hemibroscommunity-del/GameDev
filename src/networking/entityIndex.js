/* ═══ v2.3.7181 (card PERF PR 2): LAZY O(1) ENTITY LOOKUP INDEX ═══
 *
 * Replaces per-event / per-tick O(N) linear scans (`S.monsters.find(...)`,
 * `S.gatherNodes.find(...)`, `S.groundLoot.find(...)`) across the Wheel's
 * 1,920 monsters and ~130 gather nodes.
 *
 * Backed by a function-attached WeakMap keyed on the array identity so:
 *   - zone swaps that replace the array garbage-collect the old index automatically;
 *   - incremental pushes (e.g. Wheel `msg.mw` arrivals) index only the new tail;
 *   - shrinks or head/tail replacements trigger a clean rebuild;
 *   - zero module-level mutable state is added.
 */

function _lookupBy(fn, arr, id, field) {
  if (!arr || !arr.length || id == null) return null;
  const wm = fn._wm || (fn._wm = new WeakMap());
  const len = arr.length;
  const first = arr[0];
  const last = arr[len - 1];
  let ent = wm.get(arr);
  if (!ent || len < ent.len || ent.first !== first || (len === ent.len && ent.last !== last)) {
    const map = new Map();
    for (let i = 0; i < len; i++) {
      const it = arr[i];
      if (it && it[field] != null) map.set(it[field], it);
    }
    ent = { map, len, first, last };
    wm.set(arr, ent);
  } else if (len > ent.len) {
    for (let i = ent.len; i < len; i++) {
      const it = arr[i];
      if (it && it[field] != null) ent.map.set(it[field], it);
    }
    ent.len = len;
    ent.last = last;
  }
  const hit = ent.map.get(id);
  if (hit && hit[field] === id) return hit;
  return null;
}

export function monsterById(arr, id) {
  return _lookupBy(monsterById, arr, id, 'id');
}

export function nodeById(arr, id) {
  return _lookupBy(nodeById, arr, id, 'id');
}

export function lootById(arr, id) {
  return _lookupBy(lootById, arr, id, 'lootId');
}
