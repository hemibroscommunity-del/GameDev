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
 *
 * ═══ v2.3.7191 (card PERF PR 12): THE INDEX ANSWERS AS `find` DID ═══
 *
 * The first index kept each item itself and judged "is my index stale?" by
 * the list's length and its two ends.  That misses a list that lost items in
 * the middle and then grew by more: it took the "only pushes" branch, never
 * indexed the new items that landed below its old length, and went on
 * answering with the ones that had left.  The ground's loot does exactly that
 * since the same PR (groundLoot.js compacts it in place; effectsRenderer.js
 * splices it; a bow's kill pushes a pile with no lookup): `loot_drop`'s "do I
 * hold this pile?" answered no for a pile on the ground, and a second pile
 * for the same loot was put down when the worker told it again (shown in
 * node, 2026-12-07; suite `entity-index`, case 1).
 *
 * So now:
 *   1. THE INDEX KEEPS PLACES, NOT ITEMS, and every hit is checked against
 *      the list where it stands (`arr[i][field] === id`).  An item that left,
 *      moved or was sorted can never be answered: a wrong place makes the
 *      index again.
 *   2. "ONLY PUSHES" IS PROVED, not guessed: the tail alone is indexed only
 *      when the item at the old length's end is still the one that was there
 *      (an item gone from the middle moves it).  Anything else: made again.
 *   3. A SHORT LIST IS ASKED ITSELF ON A MISS (SCAN_MAX items or fewer: the
 *      ground's loot, a town's handful of nodes).  That is `find`, as before
 *      v2.3.7181, and costs less than being wrong.
 *   4. The first item with an id wins, as `find` had it (the first index let
 *      the last one win).
 * What a long list still asks of its callers: an item never takes another's
 * place in the middle under a NEW id while both ends stay (`arr[i] = other`,
 * `splice(i, 1, other)`).  Nothing does that to the monsters or the nodes
 * (they are pushed to, or replaced whole); a miss there is taken at its word,
 * which is what keeps 1,920 arrivals from being 1,920 scans.
 */

/* v2.3.7191: a list this short is scanned on a miss (3, above) */
export const ENTITY_INDEX = Object.freeze({ SCAN_MAX: 64 });

/* v2.3.7191: the places of a list's items by id; the first of an id wins */
function _indexOf(arr, field) {
  const map = new Map();
  const len = arr.length;
  for (let i = 0; i < len; i++) {
    const it = arr[i];
    if (it && it[field] != null && !map.has(it[field])) map.set(it[field], i);
  }
  return { map, len, first: arr[0], last: arr[len - 1] };
}

/* the place of `id` in `arr`, or -1.  A PLACE, not the item: each door below
   reads its own list, so a reader of the code (and the state census, which
   follows a name for the inside of a list: tools/dev/state-census.mjs) sees
   which list an answer came out of.  One function answering items of all
   three made every writer of a monster a "writer" of the nodes and the loot. */
function _placeOf(fn, arr, id, field) {
  if (!arr || !arr.length || id == null) return -1;
  const wm = fn._wm || (fn._wm = new WeakMap());
  const len = arr.length;
  let ent = wm.get(arr);
  if (!ent) {
    ent = _indexOf(arr, field);
    wm.set(arr, ent);
  } else if (len !== ent.len || arr[0] !== ent.first || arr[len - 1] !== ent.last) {
    if (len > ent.len && arr[0] === ent.first && arr[ent.len - 1] === ent.last) {
      /* only pushes since the last look: the new tail alone */
      for (let i = ent.len; i < len; i++) {
        const it = arr[i];
        if (it && it[field] != null && !ent.map.has(it[field])) ent.map.set(it[field], i);
      }
      ent.len = len;
      ent.last = arr[len - 1];
    } else {
      ent = _indexOf(arr, field);
      wm.set(arr, ent);
    }
  }
  const at = ent.map.get(id);
  if (at !== undefined) {
    const it = arr[at];
    if (it && it[field] === id) return at;
    /* the list changed in the middle with its ends as they were (a sort, an
       item swapped out): the index is made again and asked once more */
    ent = _indexOf(arr, field);
    wm.set(arr, ent);
    const again = ent.map.get(id);
    return again === undefined ? -1 : again;
  }
  if (len <= ENTITY_INDEX.SCAN_MAX) {
    /* a short list answers for itself (3, above) */
    for (let i = 0; i < len; i++) {
      const it = arr[i];
      if (it && it[field] === id) {
        wm.set(arr, _indexOf(arr, field));
        return i;
      }
    }
  }
  return -1;
}

export function monsterById(arr, id) {
  const at = _placeOf(monsterById, arr, id, 'id');
  return at < 0 ? null : arr[at];
}

export function nodeById(arr, id) {
  const at = _placeOf(nodeById, arr, id, 'id');
  return at < 0 ? null : arr[at];
}

export function lootById(arr, id) {
  const at = _placeOf(lootById, arr, id, 'lootId');
  return at < 0 ? null : arr[at];
}
