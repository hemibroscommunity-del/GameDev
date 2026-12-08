/* ═══ v2.3.7191 (card PERF PR 12): THE PHONE'S LOOKUP BY ID ANSWERS AS `find` DID ═══
 *
 * src/networking/entityIndex.js (v2.3.7181) took the place of
 * `S.monsters.find(...)`, `S.gatherNodes.find(...)` and
 * `S.groundLoot.find(...)` with an index kept from one look to the next.  It
 * shipped with no suite, and its "is my index stale?" test was a guess: a
 * list that lost items in the middle and then grew by more was answered from
 * the old index.  The ground's loot does that (groundLoot.js compacts it in
 * place since the same PR), so a pile on the ground was "not held" and a pile
 * that had left was.
 *
 *   1. THE GROUND'S STORY: a drop, a pile leaves, a local pile is pushed, a
 *      second drop: both lookups answer as the list does, and the worker's
 *      second word about the first drop finds the pile it has (RED on
 *      v2.3.7181: a second pile for the same loot).
 *   2. A SHORT LIST, ANY CHANGE: 3,000 seeded steps of every way a list can
 *      change (push, pop, shift, unshift, a splice out, a splice in, one item
 *      in another's place, the game's own in-place compaction, a sort, a new
 *      list) with a lookup after each: every answer is `find`'s.
 *   3. A LONG LIST, THE CHANGES ITS CALLERS MAKE: the same, 400 to 900 items,
 *      without the one change the header rules out (an item in another's
 *      place in the middle under a new id).
 *   4. IT IS STILL AN INDEX: 2,000 arrivals, a lookup before each push (the
 *      Wheel's `mw` path), index every item once, not once a lookup.
 *   5. The small print: the first of two items with one id; an id of null; a
 *      new item under an old id in the same place; an empty and a missing
 *      list; the three doors keep apart.
 * Break proofs (tried by hand, 2026-12-07): the old file back -> 1, 2, 3 and
 * 5a, 5b, 5d, 5h red; the place check out of a hit (`arr[at]` answered
 * unasked) -> 5h, 5i red; "only pushes" judged by the length and the head
 * alone -> 3a red (a short list is still right: its scan); the short list's
 * scan out -> 2 red; the tail branch out (every growth makes the index
 * again) -> 4 red; the last of an id winning -> 5a red.
 *
 * TRAPS §347 (one case): the page's lookup by id answers as `find` did after every kind of change to its list. Break: src/networking/entityIndex.js: "only pushes" judged by the length and the head alone -> FAIL (tried 2026-12-07).
 *
 * Pure node: the module has no imports. */
import { monsterById, nodeById, lootById, ENTITY_INDEX } from '../../src/networking/entityIndex.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}

/* a small seeded generator: the same steps every run */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── 1. the ground's story ── */
{
  const arr = [{ lootId: 'old0' }, { lootId: 'old1' }];
  const lootDrop = (id) => {
    if (lootById(arr, id)) return 'held';
    arr.push({ lootId: id });
    return 'pushed';
  };
  lootDrop('D');
  /* old1 is picked up: the frame's compaction, in place (groundLoot.js) */
  let w = 0;
  for (let i = 0; i < arr.length; i++) if (arr[i].lootId !== 'old1') arr[w++] = arr[i];
  arr.length = w;
  /* a bow's kill: a local pile, pushed with no lookup */
  arr.push({ skull: 'mummy' });
  lootDrop('A1');
  check('1a a pile on the ground is held (RED on v2.3.7181: the index never saw it)',
    lootById(arr, 'D') === arr.find((l) => l.lootId === 'D') && !!lootById(arr, 'D'));
  check('1b a pile that left is not', lootById(arr, 'old1') === null);
  const before = arr.length;
  check('1c the worker\'s second word about a drop finds the pile it has: no twin (RED on v2.3.7181)',
    lootDrop('D') === 'held' && arr.length === before, { len: arr.length, before });
}

/* ── 2 and 3. every answer is find's ── */
function differential(label, seed, steps, startLen, ops, maxLen) {
  const rand = rng(seed);
  let next = 0;
  const make = () => ({ id: 'e' + (next++) });
  let arr = [];
  for (let i = 0; i < startLen; i++) arr.push(make());
  let wrong = 0, first = null, hits = 0, misses = 0, top = 0;
  const ask = (id, step, op) => {
    const want = arr.find((m) => m && m.id === id) || null;
    const got = monsterById(arr, id);
    if (want) hits++; else misses++;
    if (got !== want) { wrong++; if (!first) first = { step, op, id, got: got && got.id, want: want && want.id, len: arr.length }; }
  };
  const at = () => Math.floor(rand() * arr.length);
  for (let step = 0; step < steps; step++) {
    let op = ops[Math.floor(rand() * ops.length)];
    /* a short list stays short: at its cap, what would grow it takes one out */
    if (maxLen && arr.length >= maxLen - 3 && (op === 'push' || op === 'unshift' || op === 'spliceIn' || op === 'outThenPush')) op = 'spliceOut';
    if (op === 'push') { const n = 1 + Math.floor(rand() * 3); for (let k = 0; k < n; k++) arr.push(make()); }
    else if (op === 'pop') arr.pop();
    else if (op === 'shift') arr.shift();
    else if (op === 'unshift') arr.unshift(make());
    else if (op === 'spliceOut' && arr.length) arr.splice(at(), 1);
    else if (op === 'spliceIn') arr.splice(at(), 0, make());
    else if (op === 'swapOut' && arr.length) arr[at()] = make();                      /* another item, a new id, the same place */
    else if (op === 'sameId' && arr.length) { const i = at(); arr[i] = { id: arr[i].id }; }   /* a new item under the old id */
    else if (op === 'compact' && arr.length) {                                          /* groundLoot.js, in place */
      const kill = new Set(); const n = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) kill.add(at());
      let w = 0;
      for (let i = 0; i < arr.length; i++) if (!kill.has(i)) arr[w++] = arr[i];
      arr.length = w;
    }
    else if (op === 'outThenPush' && arr.length > 2) {                                  /* the story of 1 */
      arr.splice(1 + Math.floor(rand() * (arr.length - 2)), 1);
      arr.push(make()); arr.push(make());
    }
    else if (op === 'sort') arr.sort(() => rand() - 0.5);
    else if (op === 'fresh') arr = arr.slice();                                         /* a zone's list, replaced whole */
    if (arr.length > top) top = arr.length;
    /* one that is there, one that has been and gone or never was, the newest */
    if (arr.length) ask(arr[at()].id, step, op);
    ask('e' + Math.floor(rand() * (next + 5)), step, op);
    if (arr.length) ask(arr[arr.length - 1].id, step, op);
  }
  check(label + ' (' + (hits + misses) + ' lookups, ' + hits + ' there and ' + misses + ' not)',
    wrong === 0 && (!maxLen || top <= maxLen), { wrong, first, top });
}
differential('2a a short list, every way it can change: every answer is find\'s', 11, 3000, 12,
  ['push', 'push', 'pop', 'shift', 'unshift', 'spliceOut', 'spliceIn', 'swapOut', 'sameId', 'compact', 'outThenPush', 'sort', 'fresh'], ENTITY_INDEX.SCAN_MAX);
differential('2b ...and from another seed', 2026, 3000, 30,
  ['push', 'push', 'push', 'pop', 'shift', 'unshift', 'spliceOut', 'spliceIn', 'swapOut', 'sameId', 'compact', 'outThenPush', 'sort', 'fresh'], ENTITY_INDEX.SCAN_MAX);
differential('3a a long list, the changes its callers make: every answer is find\'s', 7, 1500, 400,
  ['push', 'push', 'push', 'pop', 'shift', 'unshift', 'spliceOut', 'spliceIn', 'sameId', 'compact', 'outThenPush', 'sort', 'fresh']);
differential('3b ...and from another seed', 99, 1500, 900,
  ['push', 'push', 'pop', 'spliceOut', 'sameId', 'compact', 'outThenPush', 'sort', 'fresh']);

/* ── 4. it is still an index ── */
{
  const N = 2000;
  const arr = [{ id: 'm0' }];
  const realSet = Map.prototype.set;
  let sets = 0;
  Map.prototype.set = function (k, v) { sets++; return realSet.call(this, k, v); };
  let held = 0;
  try {
    for (let i = 1; i < N; i++) {
      if (monsterById(arr, 'm' + i)) held++;     /* "do I hold it?": no */
      arr.push({ id: 'm' + i });
      if (!monsterById(arr, 'm' + i)) held = -1e9;   /* and now yes */
    }
  } finally { Map.prototype.set = realSet; }
  check('4a ' + N + ' arrivals, a lookup before each push: each item is indexed once, not once a lookup (' + sets + ' index writes)',
    held === 0 && sets <= 2 * N, { held, sets });
}

/* ── 5. the small print ── */
{
  const a = { id: 'x', n: 1 }, b = { id: 'x', n: 2 };
  check('5a two items with one id: the first, as find had it', monsterById([a, b], 'x') === a);
  const tail = [{ id: 'p' }];
  monsterById(tail, 'p');
  tail.push(a); tail.push(b);
  check('5b ...and when both arrive by a push', monsterById(tail, 'x') === a);
  check('5c an id of null or undefined finds nothing', monsterById([{ id: 'x' }, {}], undefined) === null && monsterById([{ id: 'x' }, { id: null }], null) === null);
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  monsterById(list, 'b');
  const fresh = { id: 'b', hp: 5 };
  list[1] = fresh;
  check('5d a new item under an old id, in its place: the new one', monsterById(list, 'b') === fresh);
  check('5e an empty list, a missing list', monsterById([], 'a') === null && monsterById(null, 'a') === null && nodeById(undefined, 'a') === null);
  const both = [{ id: 'k', lootId: 'L' }];
  check('5f the three doors keep apart (a pile is found by its lootId, never its id)',
    lootById(both, 'L') === both[0] && lootById(both, 'k') === null && nodeById(both, 'k') === both[0] && monsterById(both, 'L') === null);
  const holes = [null, undefined, { id: 'h' }];
  check('5g a list with holes', monsterById(holes, 'h') === holes[2] && monsterById(holes, 'nope') === null);
  /* the place check: both ends stay, the middle changes */
  const mid = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  monsterById(mid, 'b');
  mid[1] = { id: 'z' };
  check('5h an item swapped out in the middle is not answered under its old id', monsterById(mid, 'b') === null);
  const turn = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const [, tb, tc] = turn;
  monsterById(turn, 'b');
  turn[1] = tc; turn[2] = tb;
  check('5i two items that changed places (a sort that kept both ends): each under its own id',
    monsterById(turn, 'b') === tb && monsterById(turn, 'c') === tc);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all entity-index checks passed');
