// Run from the repository root. mp-classicshards exercises the matching
// in-world body and sword, painted-traits checks the original portrait pixels.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';

const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import * as style from './src/game/broStyle.js';
    import * as bro from './src/rendering/newBro.js';
    import { PAINTED_WORLD } from './src/game/paintedWorld.js';
    globalThis.qa = { style, bro, world: PAINTED_WORLD };
  ` },
  alias: { '@': process.cwd() + '/src' },
  bundle: true, write: false, format: 'iife',
});
const saved = new Map([['bt-hair', 'long'], ['bt-shirt', 'bolt'], ['bt-eye-color', '#345678']]);
const storage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
function load(search = '', localStorage = storage) {
  const ctx = { localStorage, location: { search }, URLSearchParams };
  runInNewContext(bundle.outputFiles[0].text, ctx);
  return ctx.qa;
}
function check({ bro }, painted) {
  assert.equal(bro.NEWBRO, painted);
  assert.equal(bro.NEWBRO_SWING, painted);
  assert.equal(bro.newBroRun('jog'), painted);
  assert.equal(bro.newBroStand('stand'), painted);
  assert.equal(bro.newBroHit('hit'), painted);
  assert.equal(bro.newBroPortrait({}), painted);
  assert.equal(bro.NEWBRO_BEARD_CATALOG.length > 0, painted);
}
const picker = load();
assert.equal(picker.world, true);
check(picker, true);
picker.style.setBroStyle('classic');
check(picker, false);
assert.equal(picker.world, true);
assert.equal(picker.bro.newBroPortrait({ broStyle: 'default' }), true);
picker.style.setBroStyle('default');
check(picker, true);
picker.style.setBroStyle('classic');
picker.bro.lockBroStyle();
check(load(), false);
check(load('?newbro=1'), false);
picker.style.setBroStyle('default');
check(picker, false);
check(load(), true);
let calls = 0;
const stop = picker.style.bindStyleRejoin(apply => { if (apply) calls++; return true; });
assert.equal(picker.style.rejoinForStyle(), true);
assert.equal(calls, 0);
assert.equal(picker.style.rejoinForStyle(true), true);
stop();
assert.equal(picker.style.rejoinForStyle(true), false);
assert.equal(calls, 1);
assert.equal(saved.get('bt-hair'), 'long');
assert.equal(saved.get('bt-shirt'), 'bolt');
assert.equal(saved.get('bt-eye-color'), '#345678');
assert.equal(saved.size, 4);
const denied = load('', { getItem() { throw Error(); }, setItem() { throw Error(); } });
denied.style.setBroStyle('classic');
check(denied, false);
assert.equal(denied.style.styleStored(), false);
assert.equal(denied.style.rejoinForStyle(true), false);
console.log('Classic uses the original movement, stand, hit, beard and swing paths. Picker, storage and rejoin OK.');
