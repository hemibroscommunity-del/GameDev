// v2.3.7012: drive the actual workshop bus and action transport. No sleeps.
import assert from 'node:assert/strict';
import { setActionTransport } from '../../src/game/actions.js';
import { farmBus, FARM_ANSWER_MS } from '../../src/ui/mobile/farmBus.js';

const S = { channel: true, _serverCaps: { farm: true, furnish: 1 } };
const pine = 'wood_pine_log';
const before = { slots: [null, null], designs: [{ id: 'bed', cost: 3 }], timber: [pine] };
const after = { ...before, slots: ['bed', null] };
const timer = globalThis.setTimeout, clock = Date.now;
const timers = [], sent = [];
const open = () => {
  assert.ok(farmBus.open(S));
  assert.equal(farmBus.house, null);
  assert.equal(sent.at(-1).type, 'farm_open');
  const id = sent.at(-1).payload.roomVisit;
  assert.ok(id);
  return id;
};
const receive = p => farmBus.take('farm_state', p);
const build = () => farmBus.furnish(S, 'bed', 0, pine);
try {
  Date.now = () => 123456; // two requests can start in one clock tick
  globalThis.setTimeout = (fn, ms) => {
    assert.equal(ms, FARM_ANSWER_MS);
    timers.push(fn);
  };
  setActionTransport({ send(msg) { sent.push(msg); return true; } });
  const first = open();
  assert.ok(receive({ roomVisit: first, house: before }));
  assert.equal(farmBus.house, before);
  const lost = open();
  timers[0]();
  assert.equal(farmBus.pending.roomVisit, lost);
  timers[1]();
  assert.equal(farmBus.last.err, 'timeout');
  assert.equal(farmBus.house, null);
  assert.equal(farmBus.pending, null);
  assert.equal(build(), false);
  assert.equal(receive({ roomVisit: lost, house: before }), false);
  const retry = open();
  assert.notEqual(retry, lost);
  assert.ok(receive({ login: true, plots: [], beds: 6 }));
  assert.equal(receive({ roomVisit: lost, house: before }), false);
  assert.equal(receive({ roomVisit: lost, err: 'off' }), false);
  assert.equal(farmBus.pending.roomVisit, retry);
  assert.equal(build(), false);
  assert.ok(receive({ roomVisit: retry, house: before }));
  assert.ok(build());
  assert.equal(build(), false);
  timers.at(-1)(); // the worker charged the build but its reply was lost
  assert.equal(build(), false);
  const reload = open();
  assert.equal(receive({ did: { op: 'furnish' }, house: before }), false);
  assert.ok(receive({ roomVisit: reload, house: after }));
  assert.equal(receive({ roomVisit: retry, house: before }), false);
  assert.equal(farmBus.house, after);
  assert.ok(farmBus.furnish(S, 'bed', 1, null));
  assert.deepEqual(sent.filter(m => m.type === 'farm_act').map(m => m.payload.op), ['furnish', 'arrange']);
  assert.equal(sent.at(-1).payload.wood, undefined);
  assert.ok(receive({ did: { op: 'arrange' }, house: { ...after, slots: [null, 'bed'] } }));
  const bad = open();
  receive({ roomVisit: bad, house: { ...before, designs: [] } });
  assert.equal(build(), false);
  open();
  assert.ok(receive({ house: after })); // older worker
  assert.equal(farmBus.house, after);
  setActionTransport(null);
  assert.equal(farmBus.open(S), false);
  assert.equal(farmBus.last.err, 'offline');
  assert.equal(farmBus.house, null);
  assert.equal(farmBus.pending, null);
  console.log('farm visits passed: timeout, retry, reordered replies, one build, free move, older worker, offline');
} finally {
  globalThis.setTimeout = timer;
  Date.now = clock;
  setActionTransport(null);
}
