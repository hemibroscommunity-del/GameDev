/* v2.3.7466. Exercise the pooled sprites without a browser or a GL context. */
import assert from 'node:assert/strict';
import { WHEEL_LANDS } from '../../src/data/wheelLands.js';
import { airOf, MOTE_STYLE, dressMote, driftMote } from '../../src/rendering/landAir.js';

const shapes = {
  town: 'leaf', commons: 'leaf', verdant: 'petal', frost: 'flake', ember: 'cinder',
  sky: 'gust', hollows: 'fleck', thunder: 'rain', tidal: 'bubble', mist: 'bubble',
};
const wind = { x: 16, y: 2 };
const mote = () => ({ x: 0, y: 0, _ph: 1.2, _sp: 1, _sz: 3.1 });
function fly(style, hz) {
  const m = mote();
  dressMote(m, style, 0);
  for (let step = 0; step < hz; step++) {
    driftMote(m, style, step * 1000 / hz, 1 / hz, wind, 0.95);
    assert.ok(m.width > 0 && m.height > 0 && m.alpha >= 0 && m.alpha <= 1);
    assert.ok(Number.isFinite(m.rotation));
  }
  return m;
}

for (const id of ['town', 'commons', ...WHEEL_LANDS]) {
  const style = MOTE_STYLE[airOf(id).motes];
  assert.ok(style.n > 0 && style.n <= 22, id + ' stays in the existing sprite pool');
  const m = fly(style, 60);
  assert.equal(m._stamp, shapes[id], id + ' has the right silhouette');
  const low = fly(style, 30);
  assert.ok(Math.hypot(m.x - low.x, m.y - low.y) < 0.5, id + ' travels at the same speed at 30 fps');
  if (['ember', 'tidal', 'mist'].includes(id)) assert.ok(m.y < 0, id + ' rises');
  if (['town', 'commons', 'verdant', 'frost'].includes(id)) assert.ok(m.y > 0, id + ' falls');
  if (id === 'sky') assert.ok(m.x > 3 * wind.x && m.width > m.height, 'long gusts follow the wind');
  if (id === 'thunder') assert.ok(m.y > 150 && m.rotation > 1 && m.width > m.height, 'rain streaks slant downwind');
}

const m = fly(MOTE_STYLE.rain, 30);
assert.equal(dressMote(m, MOTE_STYLE.fireflies, 0), 'mote');
assert.ok(m._firefly && m.rotation === 0 && m.blendMode === 'add');
driftMote(m, MOTE_STYLE.fireflies, 500, 1 / 60, wind, 0.4);
assert.equal(m.alpha, 0, 'no light before dusk');
m._px = m._py = m._ang = 1;
assert.equal(dressMote(m, MOTE_STYLE.pollen, 1), 'mote');
assert.ok(!m._firefly && m._px === null && m._py === null && m._ang === null);
assert.equal(m.blendMode, 'normal', 'no light carried into the next morning');
assert.equal(airOf('unknown'), null);
console.log('Land air passed in all ten regions, including frame pacing and sprite reuse.');
