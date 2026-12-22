/* v2.3.7177: Run with node tools/guards/town-rail-step.test.mjs.
   A step whose destination alone is tested misses the rail on both
   long dashes below. Forgetting the latch blocks the slow landing. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { feetStepBlocked, moveAgainstRails, seatAcrossRail } from '../../src/game/townRailStep.js';
import { startJump, endJump, JUMP_MS, JUMP_LATCH_MS } from '../../src/game/jump.js';
import { setZoneBlockerHook } from '../../src/data/worldProps.js';

const gate = { id: 'fence', x0: -90, x1: 90, y0: -6, y1: 6, townRail: true };
const side = { id: 'fence-down', x0: -8, x1: 8, y0: -120, y1: 120, townRail: true };
const barrel = { id: 'barrel', x0: -30, x1: 30, y0: 16, y1: 50 };

test('gates stop a footstep or a whole dash from either side without stopping travel along them', () => {
  for (const dir of [-1, 1]) {
    const edge = 16 * dir;
    assert.equal(feetStepBlocked({}, [gate], 0, edge, 0, 15 * dir, 10), true);
    assert.equal(feetStepBlocked({}, [gate], 0, edge, 65, edge, 10), false);
    assert.equal(feetStepBlocked({}, [gate], 0, 61 * dir, 0, -45 * dir, 12), true);
    assert.equal(feetStepBlocked({}, [side], -41 * dir, 0, 73 * dir, 0, 12), true);
    assert.equal(feetStepBlocked({}, [side], 20 * dir, 0, 60 * dir, 0, 10), false);
    assert.equal(feetStepBlocked({}, [gate], 0, 10 * dir, 0, 42 * dir, 10), false, 'can back out of an overlap');
    assert.equal(feetStepBlocked({}, [gate], 0, 10 * dir, 0, -42 * dir, 10), true);
  }
});

test('a real jump clears the rail, keeps its latch through landing, then requires another jump to return', () => {
  const wall = [gate];
  const s = { player: { vx: 0, vy: 2.5 }, _dtScale: 3, _frameMs: 50 };
  const clock = Date.now;
  let t = 1000;
  const blocks = (y, ny) => feetStepBlocked(s, wall, 0, y, 0, ny, 10);
  try {
    Date.now = () => t;
    startJump(s, t, 0, 1);
    assert.equal(blocks(-16, -10), true, 'still too low at takeoff');
    t += 100;
    assert.equal(blocks(-16, -10), false, 'normal walk clears the gate');
    s.player.vy = 0;
    t = 1000 + JUMP_MS - 1;
    assert.equal(blocks(-10, -8), false, 'the crossing continues at landing height');
    endJump(s, ++t);
    assert.equal(blocks(-8, 2), false, 'a slow jumper can finish the crossing');
    assert.equal(blocks(30, -30), true, 'landing grace cannot start a crossing');
    t += JUMP_LATCH_MS;
    assert.equal(blocks(-8, 2), true, 'grace expires');
    startJump(s, t, 0, -1);
    s.player.vy = -2.5;
    t += 100;
    assert.equal(blocks(16, 8), false, 'jumping back into town');
    assert.equal(feetStepBlocked(s, [side], 18, 0, 12, 0, 10), true, 'no latch on another rail');
    assert.equal(feetStepBlocked(s, [{ ...gate, id: 'gate' }], 0, 16, 0, 8, 10), true, 'tall posts still block');
  } finally {
    Date.now = clock;
  }
});

test('diagonal rolls slide along rails and retain the old rules for other objects', () => {
  const p = { x: -32, y: -18 };
  const blocked = (...step) => feetStepBlocked({}, [side, barrel], ...step);
  moveAgainstRails(p, 55, 28, blocked);
  assert.deepEqual(p, { x: -32, y: 28 });
  assert.equal(feetStepBlocked({}, [barrel], -45, 28, -32, 28, 10), true);
  assert.equal(feetStepBlocked({}, [barrel], -32, 28, -35, 28, 10), false);
  assert.equal(feetStepBlocked({}, [barrel], -32, 28, -25, 28, 10), true);
});

test('a gather tap cannot move the player diagonally across a rail to the seat', () => {
  const release = setZoneBlockerHook(() => [barrel, gate]);
  try {
    const player = { x: -20, y: -32 };
    assert.equal(seatAcrossRail('wheel', player, 20, -87, 52), true, 'the boots cross even when the waist stays north');
    assert.equal(seatAcrossRail('wheel', player, 20, -12, 52), false, 'same side, ordinary scenery');
    assert.equal(seatAcrossRail('wheel', player, 20, -52, 52), true, 'seat ends on the rail');
  } finally {
    release();
  }
});
