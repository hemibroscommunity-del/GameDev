// Keep these checks GPU-independent: play a stalled network and a zone change
// through the real page, retry and texture retirement functions with a clock.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fieldIndex } from '../../src/data/fieldIdentity.js';

const source = name => readFileSync(new URL('../../src/rendering/' + name + '.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const turn = () => new Promise(done => setImmediate(done));
const alarms = new Map(), pending = [], freed = [];
const aliases = new Set();
let now = 1000;
function advance(ms) {
  now += ms;
  for (const [fn, at] of alarms) if (at <= now) { alarms.delete(fn); fn(); }
}
const env = {
  fieldIndex,
  Texture: { EMPTY: {} }, fieldAim: () => null,
  PAINTED_WORLD: true, swHas: () => true,
  Date: { now: () => now },
  setTimeout(fn, ms) { alarms.set(fn, now + ms); return fn; },
  clearTimeout(fn) { alarms.delete(fn); },
  BESTIARY: [{ land: 'verdant', id: 'M000', faces: { ANY: 'one' } }],
  Assets: {
    resolver: { removeAlias(url) { aliases.delete(url); } },
    load(url) { aliases.add(url); return new Promise((done, fail) => pending.push({ url, done, fail })); },
    async unload(url) { freed.push(url); },
  },
};
const api = new Function(...Object.keys(env),
  ['retryLooks', 'loadSetLater', 'bulkTexDestroy', 'paintedWild'].map(source).join('\n') +
  '\nreturn {nearPage, fieldReady, fieldTick, fieldDraw, bind, clearField, pages, retiring, busy: () => requests};')(...Object.values(env));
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
await turn();

// A turn can hand off to another profile while its new sheet is still loading.
// The old body and glow must not keep a frame once its source can be freed.
api.nearPage('old', now);
const old = { ...image, source: {} };
pending.at(-1).done(old);
await turn();
const page = api.pages.get('old');
const frame = { source: old.source, destroy() { this.destroyed = true; } };
page.frames.push(frame);
const display = { once() {}, _spriteBody: { texture: frame }, _whirlGlow: { visible: true, texture: frame } };
api.bind(display, { id: 'old' }, page, 'ANY');
assert.equal(api.fieldDraw(S, m, display, now), false);
assert.equal(display._spriteBody.texture, env.Texture.EMPTY);
assert.equal(display._whirlGlow.texture, env.Texture.EMPTY);
assert.equal(display._whirlGlow.visible, false);
assert.equal(page.refs, 0);
pending.at(-1).fail(new Error('offline'));
await turn();
api.clearField();
await turn();
assert(frame.destroyed && !page.frames.length && !page.tex && !page.loader);
assert(!aliases.has('/sprites/field/old') && !aliases.has('/sprites/field/one'));

// The same URL requested during unload must not get Pixi's old promise.
const unload = env.Assets.unload;
let finish;
env.Assets.unload = () => new Promise(resolve => { finish = resolve; });
api.nearPage('again', now);
pending.at(-1).done(old);
await turn();
api.clearField();
const before = pending.length;
api.nearPage('again', now);
assert.equal(pending.length, before);
old.source.destroyed = true;
finish();
await turn();
assert.equal(pending.length, before + 1);
const fresh = { ...image, source: {} };
pending.at(-1).done(fresh);
await turn();
assert.equal(api.nearPage('again', now).tex, fresh);
assert.equal(api.retiring.size, 0);
env.Assets.unload = unload;
api.clearField();
await turn();

// Clearing the zone between Pixi resolution and loadSetLater's acceptance
// must still release the orphan and its URL alias.
api.nearPage('crossing', now);
pending.at(-1).done(image);
queueMicrotask(api.clearField);
await turn();
assert(freed.includes('/sprites/field/crossing'));
assert(!aliases.has('/sprites/field/crossing'));

// Exercise the actual worker wait table with one missing reply. The other
// in-flight load remains healthy, and the idle worker is eventually reaped.
const parser = source('paletteLoad');
let worker;
class Reader {
  constructor() { worker = this; }
  postMessage(msg) { this.last = msg; }
  terminate() { this.gone = true; }
}
const reader = new Function('Worker', 'setTimeout', 'clearTimeout',
  parser.slice(parser.indexOf('let _w ='), parser.indexOf('function coloursOf('))
    .replace('import.meta.url', "'https://game.test/'") +
  '\nreturn { readPng8, waiting: () => _wait.size };')(Reader, env.setTimeout, env.clearTimeout);
const stale = assert.rejects(reader.readPng8('stalled', null, true), /timed out/);
const lostId = worker.last.id;
const healthy = reader.readPng8('other', null, false);
advance(8000);
await stale;
assert.equal(reader.waiting(), 1);
worker.onmessage({ data: { id: lostId, ok: true } });
assert.equal(reader.waiting(), 1);
worker.onmessage({ data: { id: worker.last.id, ok: true } });
assert((await healthy).ok);
assert.equal(reader.waiting(), 0);
advance(3000);
assert(worker.gone);
console.log('Painted pages: retry, re-entry, profile change, unload races and worker cleanup passed.');
