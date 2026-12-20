// Keep these checks GPU-independent: play a stalled network and a zone change
// through the real page, retry and texture retirement functions with a clock.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../../src/rendering/' + name + '.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const turn = () => new Promise(done => setImmediate(done));
const alarms = new Map(), pending = [], freed = [];
let now = 1000;
function advance(ms) {
  now += ms;
  for (const [fn, at] of alarms) if (at <= now) { alarms.delete(fn); fn(); }
}
const env = {
  PAINTED_WORLD: true, swHas: () => true,
  Date: { now: () => now },
  setTimeout(fn, ms) { alarms.set(fn, now + ms); return fn; },
  clearTimeout(fn) { alarms.delete(fn); },
  BESTIARY: [{ land: 'verdant', id: 'M000', faces: { ANY: 'one' } }],
  Assets: {
    load(url) { return new Promise(done => pending.push({ url, done })); },
    async unload(url) { freed.push(url); },
  },
};
const api = new Function(...Object.keys(env),
  ['retryLooks', 'loadSetLater', 'bulkTexDestroy', 'paintedWild'].map(source).join('\n') +
  '\nreturn {nearPage, fieldReady, fieldTick, clearField, pages, busy: () => requests};')(...Object.values(env));
const S = { currentZone: 'wheel', player: { x: 0, y: 0 } };
const m = { id: 'a', home: 'verdant', x: 100, y: 100, alive: true, _paintedLook: 'M000' };
const image = { width: 864, height: 768 };

api.fieldTick(S, [m], now, new Map());
assert.equal(pending[0].url, '/sprites/field/one', 'an old appearance marker does not suppress a return preload');
api.nearPage('two', now);
api.nearPage('three', now);
assert.equal(pending.length, 2, 'two requests at most');
advance(8000);
assert.equal(api.busy(), 0, 'both stalled requests released');
api.nearPage('three', now);
api.nearPage('four', now);
assert.equal(pending.length, 4, 'unrelated monsters have a chance');
pending[2].done(image);
pending[3].done(image);
await turn();
assert.equal(api.busy(), 0);

advance(5000);
assert.equal(api.fieldReady(S, m, null, now), false);
assert.equal(pending[4].url, '/sprites/field/one?g=1');
pending[0].done(image);
await turn();
assert.equal(api.busy(), 1, 'late answer did not release another request');
assert(!api.pages.get('one').tex, 'ignore the stalled first result');
assert(freed.includes(pending[0].url));
pending[4].done(image);
await turn();
assert(api.fieldReady(S, m, null, now), 'painted creature can appear even without the legacy strip');
assert(!api.fieldReady(S, { ...m, boss: true }, null, now), 'boss still needs its original art');

api.nearPage('five', now);
api.clearField();
assert.equal(api.busy(), 0);
assert.equal(api.pages.size, 0);
pending[5].done(image);
await turn();
assert(freed.includes(pending[5].url), 'late zone result released');
assert.equal(api.pages.size, 0);
// A screen full of occupied headings must leave room to turn. A stale
// page still bound to a display cannot be evicted, even after the sweep.
for (let i = 0; i < 6; i++) {
  const name = 'held' + i;
  api.nearPage(name, now);
  pending.at(-1).done(image);
  await turn();
  api.pages.get(name).refs++;
}
const attempts = pending.length;
advance(3400);
api.nearPage('extra', now);
assert.equal(pending.length, attempts);
api.nearPage('turn', now, true);
assert.equal(pending.length, attempts + 1);
pending.at(-1).done(image);
await turn();
assert.equal(api.pages.size, 7);
assert(api.pages.get('turn').tex);
for (const p of api.pages.values()) p.refs = 0;
api.clearField();
assert.equal(api.pages.size, 0);
console.log('Painted pages: timeout, bounded concurrency, retry, re-entry, boss and stale result checks passed.');
