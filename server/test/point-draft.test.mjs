/* v2.3.7241: a draft has the same priority as _handleProg3Allocate. */
import assert from 'node:assert/strict';
import { readerFor } from '../../src/game/switches.js';
import { firstPointTab, planPoints, pointSource, removePoint, samePlan } from '../../src/game/pointDraft.js';
import { prog3PoolFor, prog3PoolShared, setProg3SharedEnabled, setStatCapFree, setProg3RelEnabled } from '../../src/data/prog3.js';
assert.equal(readerFor('').sw('pointstraining'), false);
assert.equal(readerFor('?pointstraining=0').sw('pointstraining'), true);
setProg3SharedEnabled(true);
setProg3RelEnabled(true);
setStatCapFree(true);
const R = {
  activeSlot: 'ranged',
  prog3: {
    pool: 3, poolBy: { sword: 2, bow: 1, staff: 0 },
    free: 6, freeBy: { sword: 4, bow: 2, staff: 0 }, shared: 0,
    alloc: { hp: 138 }, atk: { sword: { dmg: 1 } },
  },
};
const hp = { stat: 'hp', cat: null };
const bow = { stat: 'dmg', cat: 'bow' };
const sword = { stat: 'dmg', cat: 'sword' };
const staff = { stat: 'dmg', cat: 'staff' };
const before = structuredClone(R);
const taps = [bow, hp, sword, hp, hp];
const p = planPoints(R, taps);
assert.deepEqual(R, before);
assert.equal(firstPointTab(R), 'bow');
assert.equal(firstPointTab(R, 'staff'), 'staff');
/* v2.3.7242: a shortcut to Body survives a weapon balance. An unlabelled
   shortcut also finds the last of an old character's Body-only points. */
assert.equal(firstPointTab(R, 'shared'), 'shared');
assert.equal(firstPointTab({ prog3: { shared: 1 } }), 'shared');
assert.equal(firstPointTab(R, 'missing'), 'bow');
const mixed = planPoints(R, [bow, bow]);
assert.deepEqual(mixed.rows[0].sources, { 'only.bow': 1, 'flex.bow': 1 });
assert.deepEqual(mixed.rows[0].costs, { bow: 2 });
assert.equal(mixed.left.prog3.freeBy.bow, 1);
assert.deepEqual(planPoints(R, removePoint([bow, bow], bow)).rows[0].sources, { 'only.bow': 1 });
assert.deepEqual(R, before);
assert.equal(firstPointTab({ ...R, activeSlot: 'staff' }), 'sword');
assert.deepEqual(p.costs, ['only.bow', 'flex.bow', 'only.sword', 'flex.bow', 'flex.sword']);
assert.equal(p.rows.length, 3);
assert.equal(p.rows[1].before, 138);
assert.deepEqual(p.rows[1].costs, { bow: 2, sword: 1 });
assert.equal(prog3PoolFor(p.left, 'bow'), 0);
assert.equal(prog3PoolFor(p.left, 'sword'), 4);
assert.equal(prog3PoolShared(p.left), 3);
assert.equal(planPoints(R, [staff]), null);
assert.equal(planPoints(R, [...taps, bow]), null);
assert.equal(planPoints(R, [{ stat: 'dmg', cat: null }]), null);
assert.equal(planPoints(R, [{ stat: 'hp', cat: 'sword' }]), null);
assert.equal(planPoints(R, Array(7).fill(hp)), null);
assert.deepEqual(removePoint(taps, hp), taps.slice(0, -1));
assert.deepEqual(removePoint(taps, sword), [bow, hp, hp, hp]);
assert.equal(samePlan(p, planPoints(before, taps)), true);
assert.equal(samePlan(p, planPoints({ ...R, activeSlot: 'staff' }, taps)), false);
const old = structuredClone(R);
old.prog3.pool++;
old.prog3.shared = 1;
assert.deepEqual(planPoints(old, [hp, staff]).costs, ['shared.shared', 'any.any']);
old.prog3.alloc.hp = 999;
assert.equal(planPoints(old, [hp]), null);
const only = { ...R, prog3: { ...R.prog3, free: 0 } };
assert.equal(pointSource(only, null), null);
assert.equal(planPoints(only, [hp]), null);
const tie = { activeSlot: 'staff', prog3: { free: 4, freeBy: { bow: 2, sword: 2 } } };
assert.deepEqual(planPoints(tie, [hp, hp, hp, hp]).costs, ['flex.sword', 'flex.bow', 'flex.sword', 'flex.bow']);
console.log('point-draft: passed');

/* One level-up can both catch up and set a new high. The reminder must
   reflect the two deltas without counting old points again. */
const { onPointsAward, stampPoints } = await import('../../src/game/sixPoints.js');
const gains = [];
const stop = onPointsAward(({ cat, only, flex }) => gains.push({ cat, only, flex }));
const pools = { poolBy: { bow: 1 }, freeBy: { bow: 2 } };
stampPoints(pools, { skill: 'bow', poolBy: { bow: 4 }, freeBy: { bow: 8 } }, true);
stampPoints(pools, { skill: 'bow', poolBy: { bow: 7 }, freeBy: { bow: 8 } }, true);
stampPoints(pools, { skill: 'bow', poolBy: { bow: 7 }, freeBy: { bow: 14 } }, true);
stampPoints(pools, { stat: 'hp', freeBy: { bow: 13 } }, false);
stampPoints(pools, { skill: 'bow', poolBy: { bow: 10 } }, false);
stop();
stampPoints(pools, { skill: 'bow', poolBy: { bow: 13 } }, true);
assert.deepEqual(gains, [{ cat: 'bow', only: 3, flex: 6 }, { cat: 'bow', only: 3, flex: 0 },
  { cat: 'bow', only: 0, flex: 6 }]);
console.log('point awards: passed');

const split = [];
const end = onPointsAward(({ cat, only, body }) => split.push({ cat, only, body }));
stampPoints(pools, { skill: 'bow', poolBy: { bow: 16 }, shared: 3 }, false, true);
stampPoints(pools, { skill: 'staff', poolBy: { staff: 3, bow: 16 }, shared: 3 }, false, true);
end();
assert.deepEqual(split, [{ cat: 'bow', only: 3, body: 3 }, { cat: 'staff', only: 3, body: 0 }]);
