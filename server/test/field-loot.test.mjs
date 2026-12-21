/* Play through the worker's actual spawn list. The legacy AI decides
   eligibility, the visible species decides which remains are awarded. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameRoom } from '../src/index.js';
import { fieldSpecies } from '../src/fieldcombos.js';
import { monsterSnapWire } from '../src/spawnscale.js';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { applyZoneVariant, localSkull, remnantInvKey, isRemnantSkull } from '../../src/data/monsterVariants.js';
import { fieldRemains, remainsForKey, remainsName } from '../../src/data/remains.js';
import { linesFor } from '../../src/game/dropLines.js';
import { petKindOfMonster } from '../../src/data/trapping.js';
import { codexDropsFor } from '../../src/data/codexDrops.js';

const room = new GameRoom({
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [],
}, {});
const zone = 'wheel';
const p = room.playerState.p = { z: zone, inventory: {}, coins: 0, _quests: { tut_1: 'turnedIn' } };
const S = { currentZone: zone, rpg: p };
const spawn = m => room._spawnLootForKill(zone, m, 'p', ['p'], { p: 1 }, { hit: 'shard' });
const all = room._ensureZoneMonsters(zone);
const stats = new Map();
for (const m of all) {
  const id = fieldSpecies(m, p);
  const species = BESTIARY.find(a => a.id === id);
  assert.equal(species.land, m.home);
  const item = fieldRemains(id);
  const counts = stats.get(id) || { all: 0, eligible: 0, m };
  counts.all++;
  stats.set(id, counts);
  const pile = spawn(m);
  const wire = room._serializePile(pile);
  assert.equal(wire.shard, 'shard_' + m.home);
  const shape = monsterSnapWire(m);
  const local = applyZoneVariant({ ...shape, type: shape.arch, archetype: shape.arch }, m.home);
  const family = petKindOfMonster(local);
  const line = linesFor(family, wire, null).find(r => r.id === 'remnant');
  const original = m.variant || m.arch;
  const eligible = room._isRemnantSkullArch(original, m.arch);
  assert.equal(!!wire.skull, eligible, m.id);
  assert.equal(!!line, eligible, m.id);
  assert.equal(localSkull(S, local), wire.skull, m.id);
  if (!eligible) continue;
  counts.eligible++;
  counts.m = m;
  assert.ok(isRemnantSkull(wire.skull));
  assert.equal(room._invKeyForSkull(wire.skull, pile.skullArch), item.key);
  assert.equal(remnantInvKey(wire.skull), item.key);
  assert.equal(remainsName(item.key), id === 'M000' ? 'Slime Remains' : species.name + ' Remains');
  assert.equal(remainsForKey(item.key), item);
  assert.equal(line.text, item.name + ' x1');
  assert.equal(line.icon, item.icon);
  assert.equal(room._shopBaseValue(item.key), room._shopBaseValue(room._invKeyForSkull(original, m.arch)));
}
assert.equal(stats.size, 33);
room.loot[zone] = [];
const stacks = new Set(), images = new Set();
for (const [id, { m, all, eligible }] of stats) {
  const row = codexDropsFor(id, { crack: true }).find(r => r.id === 'remnant');
  assert.equal(row?.chance || 0, eligible / all, id);
  if (!row) continue;
  const image = readFileSync(new URL('../../public' + row.icon, import.meta.url));
  assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  images.add(image.toString('base64'));
  stacks.add(row.key);
  p.x = m.x;
  p.y = m.y;
  const pile = spawn(m);
  assert.ok(pile.skull, id);
  const pickup = { zone, lootId: pile.lootId };
  room._handleLootPickup({ id: 'p' }, pickup);
  room._handleLootPickup({ id: 'p' }, pickup);
  assert.equal(p.inventory[row.key], 1, id);
}
assert.equal(stacks.size, 25);
assert.equal(images.size, 25);
console.log('PASS all', all.length, 'spawns match the bag, pile, shop, drop line and bestiary for all 33 species');

// The same saved quest items work throughout a job, even if the quest
// changes after death and another player in the party collects the pile.
for (const [job, id, active, key] of [
  ['tut_1', 'M001', 'M000', 'slime-remnants'],
  ['tut_2', 'M009', 'M010', 'snowman'],
  ['tut_3', 'M013', null, 'skeleton-remnants'],
  ['tut_4', 'M005', 'M008', 'fire-goblin-remnants'],
]) {
  const { m } = stats.get(id);
  for (const state of ['active', 'complete']) {
    p._quests[job] = state;
    const target = job === 'tut_3' ? { ...m, variant: 'skeleton' } : m;
    assert.equal(fieldSpecies(target, p), active);
    const pile = room._spawnLootForKill(zone, target, 'p', ['p', 'q'], { p: .5, q: .5 }, { hit: false });
    p._quests[job] = 'turnedIn';
    assert.equal(fieldSpecies(target, p), id);
    const q = room.playerState.q = { z: zone, x: m.x, y: m.y, inventory: {}, coins: 0, _quests: {} };
    Object.assign(p, { x: m.x, y: m.y });
    const before = p.inventory[key] || 0;
    for (const who of ['q', 'p']) room._handleLootPickup({ id: who }, { zone, lootId: pile.lootId });
    assert.deepEqual(q.inventory, { [key]: 1 });
    assert.equal(p.inventory[key] || 0, before);
  }
}
assert.equal(fieldSpecies({ ...stats.get('M005').m, boss: true }, p), null);
assert.equal(fieldSpecies({ home: 'ember', id: 'dungeon:1' }, p), null);
console.log('PASS original quest stacks, transformations, party claims and older bags');
