/* v2.3.7500: cover every corner, including mid-push and a landscape
   phone with a short safe area. No DOM or renderer needed here. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SPLASH_LAYERS, nextSplashPhase, easeInOutCubic, cameraState, logoTransform,
  computePanVector, heroDropCurve, hudRevealProgress, coverFrame, sceneFrames, FOOT_V, mostRecentBro,
} from '../../src/game/splashScene.js';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
let phase = 'SplashLoading';
for (const [event, expected] of [
  ['enter', 'SplashLoading'], ['ready', 'TapToStart'], ['finish', 'TapToStart'],
  ['enter', 'Transitioning'], ['enter', 'Transitioning'], ['finish', 'MainMenu'],
  ['ready', 'MainMenu'], ['play', 'WorldLoading'], ['back', 'WorldLoading'],
]) {
  phase = nextSplashPhase(phase, event);
  assert.equal(phase, expected);
}
assert.equal(nextSplashPhase('SplashLoading', 'back'), 'MainMenu');
assert.equal(nextSplashPhase('SplashLoading', 'world'), 'WorldLoading');
assert.equal(nextSplashPhase('TapToStart', 'constructor'), 'TapToStart');
assert.equal(easeInOutCubic(-1), 0);
assert.equal(easeInOutCubic(1.1), 1);
assert.equal(easeInOutCubic(.5), .5);
assert.equal(cameraState(0).zoom, 1);
assert.ok(Math.abs(cameraState(1).zoom - 1.14) < 1e-8);
assert.equal(cameraState(1).offsetYFrac, -.04);
assert.equal(logoTransform(0).scale, 1);
assert.deepEqual(logoTransform(1), { scale: .4, header: 1 });
assert.equal(heroDropCurve(249).opacity, 0);
assert.equal(heroDropCurve(610).landed, true);
assert.ok(heroDropCurve(667).yScale < 1);
assert.equal(heroDropCurve(900).yScale, 1);
assert.equal(hudRevealProgress(349), 0);
assert.equal(hudRevealProgress(900), 1);
assert.equal(mostRecentBro([]), undefined);
assert.equal(mostRecentBro([{ id: 1 }, { id: 2 }]).id, 1);
assert.equal(mostRecentBro([{ at: 1 }, { at: 33 }, { at: 2 }]).at, 33);
assert.deepEqual(computePanVector(3, 42, -35, 1, 1, true), { panX: 0, panY: 0 });
let samples = 0;
for (const [w, h] of [[320,568], [390,845], [430,932], [820,1180], [568,320], [844,390], [1600,900], [2100,900], [3440,1080]]) {
  const hud = (h > w ? .32 : h < 500 ? .34 : .21) * h;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i <= 20; i++) {
    const progress = i / 20;
    const pan = computePanVector(i, 80 * sx, 80 * sy, sx * 2, sy * 2, false);
    assert.ok(Math.abs(pan.panX) <= 1 && Math.abs(pan.panY) <= 1);
    for (const name of ['sky', 'castles', 'valley', 'stage']) {
      const layer = SPLASH_LAYERS[name];
      const b = coverFrame(w, h, layer, cameraState(progress), pan);
      assert.ok(b.x <= 0 && b.y <= 0 && b.x + b.w >= w - .001 && b.y + b.h >= h - .001);
      assert.ok(b.maxPanPx <= (layer.overscan - 1) * Math.min(b.w, b.h) * .45);
    }
    const boxes = sceneFrames(w, h, hud, progress, pan);
    for (const b of [boxes.sky, boxes.castles, boxes.valley, boxes.stage]) {
      assert.ok(b.x <= 0 && b.x + b.w >= w);
    }
    const stage = boxes.stage;
    const y = stage.y + FOOT_V * stage.h;
    assert.ok(Math.abs(stage.x + stage.w / 2 - w / 2) <= stage.maxPanPx + .001);
    if (i === 20) assert.ok(y < h - hud, 'boots clear the controls ' + w + 'x' + h);
    samples++;
  }
}
const html = read('src/index.html');
for (const { src } of Object.values(SPLASH_LAYERS)) {
  if (!src) continue;
  assert.ok(html.includes('rel="preload" as="image" href="' + src + '"'));
  assert.ok(html.includes('src="' + src + '"'));
}
assert.ok(!html.includes('logo-mask'));
const door = read('src/ui/panels/LoginScreen.jsx'), intro = read('src/ui/IntroVideo.jsx');
assert.match(door, /<MainBackgroundScene phase=/);
assert.match(door, /!checking && settled === 5/);
assert.match(door, /data-tut="splash-tap"/);
/* v2.3.7501: entering must unlock audio but not ask for motion permission.
   Neither the entry handler nor the shared scene may touch a sensor API. */
const scene = read('src/ui/splash/MainBackgroundScene.jsx');
for (const src of [door, scene]) {
  assert.doesNotMatch(src, /requestSplashTilt|requestPermission\s*\(|Device(?:Orientation|Motion)Event|['"]device(?:orientation|motion)['"]/);
}
assert.match(door, /BT_AUDIO\.init\(\); BT_AUDIO\.unlock\(\)/);
assert.match(door, /dispatch\('enter'\)/);
assert.match(scene, /computePanVector\(sec, 0, 0, px, py, s\.reduced, pan\)/);
assert.match(intro, /<MainBackgroundScene mode="worldLoading"/);
assert.match(intro, /const bar = startLoadWatch\(\)/);
assert.doesNotMatch(intro, /journey\.webp/);
console.log('splash-scene: phase, easing, entry, art and loader checks passed, ' + samples + ' camera samples');
