/* ═══ v2.3.7191 (card PERF PR 12): A FINISHED DUNGEON RUN LEAVES NOTHING IN THE INDEXES KEPT BY ZONE ═══
 *
 * v2.3.7183 keeps two indexes from tick to tick, a row a zone: the monsters
 * by id for placing an event (eventplace.js `_eventMonsterIdx`) and the
 * nodes by id (tick.js `_nodeIdxByZone`).  A dungeon run's zone is a new
 * name every run ('dungeon:' + a fresh id), so its row was never used again
 * and never dropped: it held the run's whole monster list (every wave, the
 * boss, its adds) for the life of the room, one row a run, on a heap that
 * has 128 MB (heap-forget's lesson).  Before v2.3.7183 the index was the
 * tick's own and went with it.  Now the run's end drops both rows
 * (dungeon.js `_dungeonCleanup`).
 *
 *   1a a blow in a run is placed by its monster: the index is in use;
 *   1b five finished runs leave no monster index behind (RED on v2.3.7183:
 *      one row a run);
 *   1c ...and no node index;
 *   1d a run's end leaves the world's own index alone (that is the saving).
 * Break proofs (run in a copy, 2026-12-08): the monster index's delete out
 * of _dungeonCleanup -> 1b red; the node index's -> 1c red.
 *
 * Pure node: a real room on a storage stand-in. */
import { GameRoom } from '../src/index.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600))); }
}

function mockState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
      list: async () => new Map(),
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };

{
  const room = new GameRoom(mockState(), mockEnv);
  room._dungeons = new Map();   /* dungeon_start makes it on a first run */
  const runs = 5;
  for (let i = 0; i < runs; i++) {
    const inst = { id: 'run' + i, zone: 'dungeon:run' + i };
    room._dungeons.set(inst.id, inst);
    room.monsters[inst.zone] = [{ id: 'm' + i, x: 300, y: 300, hp: 10 }];
    /* a blow lands: the tick places its event by the monster's place, which
       files the zone's index (eventplace.js) */
    const places = room._eventPlaces([{ type: 'monster_hit', payload: { zone: inst.zone, monsterId: 'm' + i } }]);
    if (i === 0) {
      check('1a a blow in a run is placed by its monster (the index is in use)',
        !!(places && places[0] && places[0].z === inst.zone && places[0].x === 300)
        && !!(room._eventMonsterIdx && room._eventMonsterIdx.has(inst.zone)), places);
    }
    /* the nodes' index is filed by the tick's own builder; a row is put here
       by hand to stand for it (a run has no nodes today) */
    (room._nodeIdxByZone || (room._nodeIdxByZone = new Map())).set(inst.zone, { list: [], len: 0, byId: new Map(), unique: true });
    room._dungeonCleanup(inst);
  }
  check('1b ' + runs + ' finished runs leave no monster index behind (RED on v2.3.7183: one row a run, for the life of the room)',
    room._eventMonsterIdx.size === 0, { rows: room._eventMonsterIdx.size });
  check('1c ...and no node index', room._nodeIdxByZone.size === 0, { rows: room._nodeIdxByZone.size });
  /* the world's own zones keep theirs: that is the saving */
  room.monsters.wheel = [{ id: 'w1', x: 10, y: 10, hp: 10 }];
  room._eventPlaces([{ type: 'monster_hit', payload: { zone: 'wheel', monsterId: 'w1' } }]);
  room._dungeons.set('runX', { id: 'runX', zone: 'dungeon:runX' });
  room._dungeonCleanup({ id: 'runX', zone: 'dungeon:runX' });
  check('1d a run\'s end leaves the world\'s index alone', room._eventMonsterIdx.has('wheel'), [...room._eventMonsterIdx.keys()]);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all dungeon-indexes checks passed');
