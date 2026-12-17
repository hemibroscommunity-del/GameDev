import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readSystem } from './lib/filesOf.mjs';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function renderSystemSource() {
  return [...readSystem('render').values()].join('\n');
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

test('wheelWater caustics shader uses squared distance instead of 9x distance()/sqrt()', () => {
  const src = read('src/rendering/wheelWater.js');
  assert.match(src, /float cellEdgeSq\(vec2 p,\s*float t\)/, 'cellEdgeSq helper present');
  assert.doesNotMatch(stripComments(src), /float cellEdge\(vec2 p/, 'old sqrt-heavy cellEdge removed');
  assert.match(src, /step\(0\.81,\s*q2\)\s*\+\s*0\.45\s*\*\s*step\(0\.64,\s*q2\)\s*\*\s*step\(q2,\s*0\.81\)/, 'exact squared step thresholds preserved');
  const step = (edge, x) => (x >= edge ? 1 : 0);
  for (let d = 0; d <= 1.5; d += 0.025) {
    const q = d;
    const q2 = d * d;
    const oldWeb = step(0.90, q) + 0.45 * step(0.80, q) * step(q, 0.90);
    const newWeb = step(0.81, q2) + 0.45 * step(0.64, q2) * step(q2, 0.81);
    assert.equal(newWeb, oldWeb, `exact step parity at d=${d.toFixed(3)}`);
  }
});

test('formShade markStandIns handles Map containers via .values()', () => {
  const src = read('src/rendering/formShade.js');
  assert.match(src, /typeof m\.values === 'function'/, 'Map iteration supported in markStandIns');
});

test('wheelLife splits additive and normal building life layers and caches flag env tables', () => {
  const src = read('src/rendering/wheelLife.js');
  assert.match(src, /this\._normalL/, 'normal blend sub-container exists');
  assert.match(src, /this\._addL/, 'additive blend sub-container exists');
  assert.match(src, /env\s*=\s*new Float32Array/, 'precomputed flag env Float32Array');
});

test('worldLife separates ore glints out of entities layer and parks particle pools without visible toggling', () => {
  const src = read('src/rendering/worldLife.js');
  assert.match(src, /this\._oreLayer/, 'dedicated ore glint container prevents batch breaks');
  assert.match(src, /s\._life = null;\s*s\.alpha = 0;\s*s\.scale\.set\(0\)/, 'pools park via alpha=0/scale=0 instead of flipping visible');
});

test('worldFx splits additive plate/sprite lights and parks dust/blood pools via _live + alpha/scale', () => {
  const src = read('src/rendering/worldFx.js');
  assert.match(src, /this\._plateLightLayer/, 'plate light sub-layer exists');
  assert.match(src, /this\._spriteLightLayer/, 'sprite light sub-layer exists');
  assert.doesNotMatch(src, /if \(!p\.visible\) continue;/, 'dust prints/puffs no longer gate on visible');
  assert.doesNotMatch(src, /if \(!d\.visible\) continue;/, 'blood drops no longer gate on visible');
  assert.doesNotMatch(src, /if \(!s\.visible\) continue;/, 'blood splats no longer gate on visible');
});

test('lightfx casters set noHold for non-player casters and shadows cache placeDepth & inline AABB bounds', () => {
  const casters = read('src/rendering/lightfx/casters.js');
  const shadows = read('src/rendering/lightfx/shadows.js');
  assert.match(casters, /noHold:\s*true/, 'non-player casters opt out of shadow hold caching');
  assert.match(shadows, /_bMinX/, 'shadows compute inline AABB bounds instead of getLocalBounds()');
  assert.match(shadows, /m\._btCache/, 'placeDepth caches static mesh geometry');
  assert.doesNotMatch(stripComments(shadows), /castIn\.getLocalBounds\(/, 'CPU castIn.getLocalBounds() walk removed');
});

test('entityRenderer hoists stand-in checks and monster FX helpers and gates 60Hz probes behind __btProbe', () => {
  const src = renderSystemSource();
  const leaf = read('src/rendering/leaves/entity-render.js');
  assert.match(src, /function _applyMonsterSpawnFx\(/, 'spawn FX hoisted to module scope');
  assert.match(src, /function _applyMonsterWindupFx\(/, 'windup FX hoisted to module scope');
  assert.match(leaf, /export const _FRONT_REF_KEYS = Object\.freeze\(/, 'weapon z-order keys hoisted in leaf');
  assert.match(src, /_findFrontRefIdx\(display, bodyIdx\)/, 'weapon z-order uses hoisted leaf helper');
  assert.match(src, /this\._playerProbeDisplay !== display/, 'player probes installed once per display');
  assert.match(src, /window\.__btProbe\)\s*\{\s*window\.__btPeerHpBar/, 'peer HP probe gated on __btProbe');
  assert.match(src, /window\.__btProbe\)\s*\{\s*window\.__btHpReads/, 'HP reads probe gated on __btProbe');
});

test('effectsRenderer defers skillTraits hide, pools damage BitmapText/icons, and caches atmosphere sig', () => {
  const src = renderSystemSource();
  assert.match(src, /this\._skillTraitsPlaced = false/, 'skillTraits hide deferred');
  assert.match(src, /if \(!this\._skillTraitsPlaced\) hideSkillTraits\(this\.skillTraits\)/, 'skillTraits hidden after local stand-ins');
  assert.match(src, /this\._dmgBmpPool/, 'BitmapText pool present');
  assert.match(src, /this\._dmgIconPool/, 'damage icon Sprite pool present');
  assert.match(src, /if \(this\._atmoSig === sig\) return;/, 'atmosphere Graphics redraw guarded by sig');
});

test('timeOfDay lightingAt avoids array .map allocation and returns valid RGB mul tuples', async () => {
  const src = read('src/game/timeOfDay.js');
  assert.doesNotMatch(stripComments(src), /\[0,\s*1,\s*2\]\.map\(/, 'array .map allocation removed from lightingAt');
  const { lightingAt } = await import('../../src/game/timeOfDay.js');
  for (const h of [0, 5.5, 6, 12, 18.5, 21, 23.9]) {
    const out = lightingAt(h);
    assert.equal(out.mul.length, 3);
    assert.ok(out.mul.every((c) => Number.isFinite(c) && c >= 0 && c <= 2));
    assert.ok(Number.isFinite(out.lamp));
  }
});

test('armour arms stay behind the weapon and hide for both local and peer stand-ins', async () => {
  const { _findFrontRefIdx, _hideStandInDisplay, _LOCAL_STANDIN_HIDE_KEYS, _PEER_STANDIN_HIDE_KEYS } =
    await import('../../src/rendering/leaves/entity-render.js');
  for (const keys of [_LOCAL_STANDIN_HIDE_KEYS, _PEER_STANDIN_HIDE_KEYS]) {
    const display = { _gearArms: { visible: true }, getChildIndex: () => 7 };
    assert.equal(_findFrontRefIdx(display, 2), 7);
    _hideStandInDisplay(display, null, keys, () => {}, true);
    assert.equal(display._gearArms.visible, false);
    assert.equal(_findFrontRefIdx(display, 2), 2);
  }
});
