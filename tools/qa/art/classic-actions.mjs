// v2.3.7429: run at the root with node tools/qa/art/classic-actions.mjs.
// BROWSER=webkit selects WebKit. CHROMIUM can name a local executable.
// Solid swatches isolate the real Pixi passes from changes in the artwork.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';

const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { Application, Container, Sprite, Graphics, Texture } from 'pixi.js';
    import { syncClassicPose, releaseClassicPose } from './src/rendering/classicPoses.js';
    import { syncClassicPlayer } from './src/rendering/classicFilter.js';
    import { setBroStyle } from './src/game/broStyle.js';
    window.qa = { Application, Container, Sprite, Graphics, Texture,
      syncClassicPose, releaseClassicPose, syncClassicPlayer, setBroStyle };
  ` },
  alias: { '@': process.cwd() + '/src' },
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
  bundle: true, write: false, format: 'iife',
});

async function testActions() {
  const { Application, Container, Sprite, Graphics, Texture,
    syncClassicPose, releaseClassicPose, syncClassicPlayer, setBroStyle } = window.qa;
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  const app = new Application();
  await app.init({ width: 340, height: 230, preference: 'webgl', autoStart: false,
    resolution: 1, backgroundColor: 0x112233, preserveDrawingBuffer: true });
  // Measure only the optional Classic fragment and the link that uses it.
  // Waiting for LINK_STATUS includes any deferred compiler work.
  const gl = app.renderer.gl;
  const sources = new WeakMap();
  const starts = new WeakMap();
  // Pixi may relink the same program after binding attribute locations.
  // Record elapsed time through its final link once per WebGLProgram.
  const compileMs = new Map();
  const source = gl.shaderSource, compile = gl.compileShader, link = gl.linkProgram;
  gl.shaderSource = function (shader, text) {
    sources.set(shader, text);
    return source.call(this, shader, text);
  };
  gl.compileShader = function (shader) {
    if (sources.get(shader)?.includes('sampleArt(')) starts.set(shader, performance.now());
    return compile.call(this, shader);
  };
  gl.linkProgram = function (program) {
    const shader = this.getAttachedShaders(program).find(s => starts.has(s));
    link.call(this, program);
    if (!shader) return;
    check(this.getProgramParameter(program, this.LINK_STATUS), this.getProgramInfoLog(program));
    compileMs.set(program, performance.now() - starts.get(shader));
  };
  const S = { _swordBodyH: 92, _standInBodyH: 92, _worldScaleY: 1.6 };
  const r = { skillTraits: {} };
  const stage = app.stage;
  stage.scale.set(1.6);
  stage.position.set(-140, -120);
  const combat = stage.addChild(new Container()), gather = stage.addChild(new Container());
  function piece(parent, x = 175, y = 134, width = 30, height = 62, tint = 0xc78672, visible = true) {
    return Object.assign(parent.addChild(new Sprite(Texture.WHITE)), { x, y, width, height, tint, visible });
  }
  const peer = piece(combat, 124, 117, 30, 68, 0xa15c83);
  for (const k of ['swordSprite', 'bowSprite', 'blockOffHandHi']) {
    r[k] = piece(combat);
    r[k].visible = false;
  }
  const jobs = ['chopSprite', 'cookSprite', 'farmBodySprite', 'fireSprite'];
  for (const k of jobs) { r[k] = piece(gather); r[k].visible = false; }
  const blade = r.swordWeaponSprite = piece(combat, 163, 117, 42, 5, 0xf80d54);
  const hat = r.skillTraits.hat = piece(combat, 170, 111, 37, 18, 0x4b3cbb);
  const hair = r.skillTraits.hair = piece(combat, 172, 111, 32, 25, 0x23bc9d);
  const mask = r.skillTraits.hairMask = combat.addChild(new Graphics().rect(172, 124, 17, 14).fill(0xffffff));
  hair.mask = mask;
  const fx = piece(combat, 106, 110, 3, 30, 0xe455ba);
  const player = combat.addChild(new Container());
  player._spriteBody = piece(player, 121, 194, 26, 16);
  player._eyewearSprite = piece(player, 121, 194, 26, 16, 0xffffff, false);
  player._uiLayer = player.addChild(new Container());
  piece(player._uiLayer, 121, 182, 26, 8, 0xe8a413);

  const copy = document.createElement('canvas');
  copy.width = 340; copy.height = 230;
  const ctx = copy.getContext('2d', { willReadFrequently: true });
  function draw() {
    syncClassicPose(r, S);
    syncClassicPlayer(player, S);
    app.render();
    ctx.drawImage(app.canvas, 0, 0);
    const sample = (x, y) => ctx.getImageData(Math.round(1.6 * x - 140), Math.round(1.6 * y - 120), 1, 1).data.join();
    return { body: sample(184, 160), blade: sample(184, 119), peer: sample(136, 136), fx: sample(107, 124),
      hair: sample(178, 131), clipped: sample(199, 131), hud: sample(132, 186),
      player: sample(132, 202), outline: sample(120, 202) };
  }
  r.swordSprite.visible = true;
  const before = draw();
  check(!r._classicPose && !compileMs.size, 'Allocated Classic resources on default');
  setBroStyle('classic');
  const after = draw();
  check(compileMs.size === 1, 'Expected one shared Classic program on first use, got ' + compileMs.size);
  const { layer, group } = r._classicPose;
  check(after.body !== before.body && after.body === after.player && after.body !== before.clipped,
    'Shader failed to draw the same Classic colour on the regular body and the attack');
  check(after.peer === before.peer && after.fx === before.fx && after.hud === before.hud, 'Captured the world or HUD');
  check(after.hair !== before.clipped && after.clipped === before.clipped, 'Lost or unclipped the hair');
  check(!peer.parentRenderLayer && !fx.parentRenderLayer && !mask.parentRenderLayer, 'Wrong sprite in layer');
  // The respawn pulse crosses the normal half-alpha cutout in both directions.
  const bg = before.clipped.split(',').map(Number);
  check(after.outline !== before.clipped && after.outline !== after.player, 'Outline missing');
  for (const alpha of [.4, .5, .8, 0, 1]) {
    player.alpha = alpha;
    const faded = draw();
    for (const part of ['player', 'outline']) {
      const pixel = faded[part].split(',').map(Number), solid = after[part].split(',').map(Number);
      check(pixel.every((c, i) => Math.abs(c - (solid[i] * alpha + bg[i] * (1 - alpha))) <= 4),
        'Classic lost the ' + part + ' fade at ' + alpha + ' (' + pixel + ')');
    }
  }
  function face(pose, frame) {
    Object.assign(player, { _animPose: pose, _animDir: 'south', _animFrame: frame });
    syncClassicPlayer(player, S);
    return player._classicFeatures?.visible;
  }
  player._eyewearSprite.removeFromParent();
  check(!face('stand', 0), 'Placed the face without its layer');
  player.addChild(player._eyewearSprite);
  check(face('jog', 7) && !face('jog', 8) && !face('jog', 23), 'Jog sheet fallback');
  check(face('hit', 5) && !face('hit', 6) && !face('hit', -1), 'Hit frame bounds');
  check(face('stand', 0), 'Standing eyes missing');
  S._deathStart = Date.now();
  check(!face('stand', 0), 'Face appeared over the corpse');
  S._deathStart = 0;
  check(face('stand', 0), 'Face did not recover after death');
  face(null, 0);
  combat.setChildIndex(blade, combat.children.length - 1);
  check(draw().blade !== after.blade, 'Sword stayed behind the hat');
  r.swordSprite.visible = blade.visible = false;
  r.bowSprite.visible = r.blockOffHandHi.visible = true;
  check(draw().body === after.body && r.blockOffHandHi.parentRenderLayer === layer
    && !r.swordSprite.parentRenderLayer, 'Bow or offhand failed to switch');
  r.bowSprite.visible = r.blockOffHandHi.visible = false;
  for (const t of [hat, hair, mask]) gather.addChild(t);
  for (const k of jobs) {
    r[k].visible = true;
    check(draw().body === after.body && hat.parentRenderLayer === layer && group.parent === gather, k);
    r[k].visible = false;
  }
  draw();
  check(!group.parent && !hat.parentRenderLayer, 'Pose remained on the idle frame');
  r.cookSprite.visible = true;
  draw();
  setBroStyle('default');
  check(draw().body === before.body && group.destroyed && !hat.parentRenderLayer
    && !player._uiLayer.parentRenderLayer, 'Default failed to restore the original figure and HUD');
  setBroStyle('classic');
  draw();
  releaseClassicPose(r);
  check(!r._classicPose && !hat.parentRenderLayer, 'Action layer survived teardown');
  check(compileMs.size === 1, 'Recompiled Classic after toggling or using another pose');
  app.destroy(true, { children: true });
  return compileMs.values().next().value;
}

const browser = process.env.BROWSER === 'webkit' ? await webkit.launch()
  : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const ms = await page.evaluate(testActions);
  console.log('Classic fragment compile and link in ' + browser.browserType().name() + ' took ' + ms.toFixed(1) + ' ms.');
  assert.deepEqual(errors, []);
  console.log('Classic fades, face frames, masks, HUD, combat and gathering layers, and cleanup passed.');
} finally { await browser.close(); }
