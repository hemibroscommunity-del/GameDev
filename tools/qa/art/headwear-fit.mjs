// v2.3.7171. Run with node tools/qa/art/headwear-fit.mjs from the repo root.
// Test the placed art, including transparent openings, against the body's
// measured eyes. Merely loading the right PNG cannot detect a blocked eye.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decode } from '../../png.mjs';
import { BODY_ANCHORS, BODY_TOPS, HEAD_FIT } from '../../../src/rendering/newBroStand.js';
import { sockets } from '../../../src/rendering/newBroEyes.js';
import '../../dev/srcLoader.mjs';
const { hairMaskApplies, hairUnderHat } = await import('../../../src/rendering/traits/hatHairFit.js');

const folder = id => 'public/sprites/traits/headwear/painted-' + id;
const meta = id => JSON.parse(readFileSync(folder(id) + '/meta.json'));
const picture = (id, dir) => decode(readFileSync(folder(id) + '/' + dir + '.png'));
const alpha = (im, x, y) => im.data[(y * im.width + x) * 4 + 3];

for (const id of ['spartan-helmet', 'old-school-helmet', 'russian-hat', 'arabian-robe']) {
  const m = meta(id);
  for (const [dir, eyes] of Object.entries(sockets)) {
    const frame = 'newstand-' + dir + '-0';
    const art = picture(id, dir);
    const scale = m.scale[dir] * HEAD_FIT[dir];
    for (const eye of eyes) {
      const [x, y] = BODY_ANCHORS[frame].head.center.map((c, i) =>
        Math.round(m.anchors[dir][i] + (c + eye[i] - BODY_TOPS[frame][i] - m.crownNudge[dir][i]) / scale));
      assert.ok(alpha(art, x, y) < 16, id + '/' + dir + ' covers an eye');
    }
  }
}

for (const id of ['crown', 'evil-crown', 'axe-head']) {
  assert.ok(meta(id).clipsHair);
  for (const dir of Object.keys(HEAD_FIT)) {
    assert.ok(hairMaskApplies('painted-' + id, dir));
    const art = picture(id, dir), mask = picture(id, 'hairmask/' + dir);
    // No column in the body of a closed cap may reveal hair above it.
    for (let x = 80; x < 176; x++) {
      for (let y = 0; y < art.height && alpha(art, x, y) <= 16; y++) {
        assert.equal(alpha(mask, x, y), 0, id + '/' + dir + ' leaks hair');
      }
    }
  }
}
assert.equal(hairMaskApplies('axe-head', 'north'), false); // Classic has no cap
assert.equal(hairUnderHat('painted-halo', 'painted-afro', 'north'), 1);
assert.ok(hairUnderHat('painted-crown', 'painted-afro', 'north') < 1);
for (const id of ['painted-mickey-ears', 'painted-devil-horns']) {
  assert.equal(hairMaskApplies(id, 'east'), false);
  assert.equal(hairMaskApplies(id, 'north'), true);
}

// When turning toward the right, the handle and tails point back to the left.
for (const [id, top, bottom] of [['axe-head', 0, 84], ['bandana-2', 136, 256]]) {
  const art = picture(id, 'northeast');
  let left = 0, right = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < art.width; x++) {
      if (alpha(art, x, y) <= 16) continue;
      if (x < art.width / 2) left++; else right++;
    }
  }
  assert.ok(left > right, id + ' points forward in the rear view');
}
console.log('PASS eye openings, closed crowns and caps, side bands and rear facing');
