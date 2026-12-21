// Run from the project root. Exercise real Pixi sprites and browser-decoded
// outfit textures before the optional skills/crowns.json request returns.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { shotCrowns } from '../../../src/rendering/tables/shotCrowns.js';
import { combatPoseReady, peerAttackPose, swordPoseDirection } from '../../../src/rendering/combatPose.js';

const table = JSON.parse(readFileSync('public/sprites/skills/crowns.json'));
for (const [key, value] of Object.entries(shotCrowns)) assert.deepEqual(value, table[key]);

// A warm east bow must not cause the player to vanish when turning west
// to a cold south-west sheet. A cold peer must have their own outfit.
const strip = [{ source: {} }];
const fx = {
  _bowFacing: { west: ['east', true], southwest: ['southwest', false] },
  _bowCfg: { east: {}, southwest: {} },
  _bowBodyFrames: { east: strip },
  _standInStrip: (map, dir) => map[dir],
  _remoteBodyFramesFor: peer => peer.strip,
  _newSwing: { body: { east: strip }, sword: { east: strip } },
};
const ready = combatPoseReady.bind(null, fx);
assert(ready('bow', 'west'));
assert(!ready('bow', 'southwest'));
assert(ready('sword', Math.PI));
assert(!ready('sword', Math.PI / 4));
fx._newSwing.sword.east = [{ source: { destroyed: true } }];
assert(!ready('sword', 0));
const swing = { isSwinging: true, swingTimer: 10, _aimAngle: Math.PI };
assert.equal(swordPoseDirection(swing, 15, 250, 400, ready), null);
fx._newSwing.sword.east = strip;
assert.equal(swordPoseDirection(swing, 15, 250, 400, ready), 'west');
assert.equal(swordPoseDirection({ ...swing, _bowShotAt: 12 }, 15, 250, 400, ready), null);
const peer = { _bowShotAt: 10, _bowShotAng: Math.PI };
assert(!peerAttackPose(peer, 15, 250, 400, ready));
peer.strip = strip;
assert.equal(peerAttackPose(peer, 15, 250, 400, ready), 'bow');
assert.equal(peerAttackPose({ ...peer, _swingTs: 12 }, 15, 250, 400, ready), 'sword');
assert.equal(peerAttackPose({ ...peer, _swingTs: 8 }, 15, 250, 400, ready), 'bow');
assert(!peerAttackPose(peer, 410, 250, 400, ready));

const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { Assets, Sprite, Container } from 'pixi.js';
    import { EffectsRenderer } from './src/rendering/systems/effectsRenderer.js';
    import { _STAND_IN_TRAIT_KEYS } from './src/rendering/tables/look.js';
    import { NEWBRO_SWING_CROWNS, NEWBRO_SWING_TRAIT_MUL, newBroSwingFacing } from './src/rendering/newBro.js';
    import { FRAMES } from './src/rendering/newBroRun.js';
    import { _orderTraitsAndWeapon } from './src/rendering/leaves/entity-look.js';
    import { hairClippedBy } from './src/rendering/hairClip.js';
    import { placeSkillTraitsFor, _placeHeadwear, _placeHair, _placeFacialHair, _placeEyeStyle, _placeEyewear, _ensureBodyData } from './src/rendering/systems/entityRenderer.js';
    Assets.setPreferences({ preferWorkers: false });
    window.check = { Sprite, Container, EffectsRenderer, _STAND_IN_TRAIT_KEYS, NEWBRO_SWING_CROWNS,
      _orderTraitsAndWeapon, hairClippedBy, placeSkillTraitsFor,
      NEWBRO_SWING_TRAIT_MUL, newBroSwingFacing, FRAMES, _ensureBodyData,
      _placeHeadwear, _placeHair, _placeFacialHair, _placeEyeStyle, _placeEyewear };
  ` },
  plugins: [{ name: 'player-poses', setup(b) {
    b.onLoad({ filter: /[/]systems[/]entityRenderer\.js$/ }, ({ path }) => ({
      contents: readFileSync(path, 'utf8') + '\nexport { _placeHeadwear, _placeHair, _placeFacialHair, _placeEyeStyle, _placeEyewear, _ensureBodyData };',
      loader: 'js',
    }));
  } }],
  alias: { '@': resolve('src') }, bundle: true, format: 'iife', write: false,
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', __WEBP_TWINS__: '[]' },
});

async function verify() {
  const q = window.check;
  const { Sprite, Container } = q;
  const r = Object.create(q.EffectsRenderer.prototype);
  r.nodeLayer = new Container();
  r.skillTraits = Object.fromEntries(q._STAND_IN_TRAIT_KEYS.map(k => [k, new Sprite()]));
  r._skillTraitMul = q.NEWBRO_SWING_TRAIT_MUL;
  r._skillCrowns = null;
  const body = new Sprite();
  body.position.set(120, 180);
  const outfit = { hair: 'wavy', headwear: 'halo', facialhair: 'beard', eyeStyle: 'sleepy', eyewear: 'goggles' };
  const names = { hair: '_hairSprite', hat: '_headwearSprite', beard: '_facialHairSprite', eyestyle: '_eyeStyleSprite', eyewear: '_eyewearSprite' };
  const d = { _spriteBody: body };
  for (const s of Object.values(names)) d[s] = new Sprite();
  const directions = ['south', 'southwest', 'west', 'northwest', 'north', 'northeast', 'east', 'southeast'];
  const position = (pose, dir, mirrored, frame) => {
    d._animPose = pose;
    const args = [pose, dir, mirrored, frame, 0.5];
    q._placeHeadwear(d, outfit.headwear, 'default', ...args, outfit.hair);
    q._placeHair(d, outfit.hair, 'default', outfit.headwear, ...args);
    q._placeFacialHair(d, outfit.facialhair, 'default', ...args);
    q._placeEyeStyle(d, outfit.eyeStyle, 'default', ...args);
    q._placeEyewear(d, outfit.eyewear, 'default', ...args);
  };
  await q._ensureBodyData();
  const deadline = performance.now() + 10000;
  for (const facing of directions) {
    const [dir, mirrored] = q.newBroSwingFacing(facing);
    while (true) {
      position('stand', dir, mirrored, 0);
      const missing = Object.values(names).filter(k => !d[k].visible && d[k]._btHide !== 'design');
      if (!missing.length) break;
      if (performance.now() > deadline) throw Error('Initial outfit missing ' + facing + ' ' + missing);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  }
  let checks = 0;
  const check = (label, attack, dir) => {
    for (const [piece, name] of Object.entries(names)) {
      const sp = attack ? r.skillTraits[piece] : d[name];
      const hidden = piece === 'eyestyle' && dir.startsWith('north');
      if (hidden ? sp.visible : !sp.visible || !Number.isFinite(sp.x + sp.y) || !sp.scale.x || !sp.scale.y
          || !sp.texture?.source || sp.texture.source.destroyed || sp.texture.width <= 1
          || (sp.texture !== d[name].texture && attack)) {
        throw Error(label + '/' + dir + '/' + piece + ' ' + (sp._btHide || 'wrong texture or transform'));
      }
      checks++;
    }
  };
  for (const facing of directions) {
    const [dir, mirror] = q.newBroSwingFacing(facing);
    const args = [dir, mirror];
    for (const [pose, count] of [['stand', 1], ['jog', q.FRAMES[dir]], ['hit', 6], ['stand', 1]]) {
      for (let i = 0; i < count; i++) { position(pose, ...args, i); check(pose + i, false, dir); }
    }
    const key = 'newswing-' + dir;
    body.scale.set(mirror ? -1 : 1, 1);
    for (let i = 0; i < q.NEWBRO_SWING_CROWNS[key].crowns.length; i++) {
      r._placeSkillTraitsOnFor(key, body, i, dir, mirror, outfit, r.skillTraits);
      check(key + i, true, dir);
    }
    const [bow, source] = { east: ['bow_e','east'], southwest: ['bow_sw','south'], south: ['bow_s','south'],
      north: ['bow_n','north'], northeast: ['bow_nw','north'] }[dir];
    position('stand', source, mirror, 0);
    for (const i of [0, 1, 1, 2]) {
      r._placeSkillTraitsOn(bow, body, i, source, mirror);
      check(bow + i, true, source);
      r._placeSkillTraitsOnFor(bow, body, i, source, mirror, outfit, r.skillTraits);
      check('peer ' + bow + i, true, source);
    }
    if (dir === 'east' || dir === 'south') {
      const standing = d._headwearSprite.texture;
      for (let i = 0; i < 9; ++i) {
        position('dodge', ...args, i);
        check('dash' + i, false, dir);
        if (d._headwearSprite.texture !== standing) throw Error('Changed hat during dash');
      }
    }
  }
  return checks;
}

// v2.3.7171: reuse the sprites. Rendering each item on a fresh character
// misses the stale layer order left behind after taking a headset off.
async function verifyHeadwear() {
  const q = window.check;
  const d = new q.Container(), action = new q.Container();
  d._animPose = 'stand';
  for (const field of ['_spriteBody', '_facialHairSprite', '_hairSprite', '_hairMask', '_eyeStyleSprite', '_eyewearSprite', '_headwearSprite']) {
    d[field] = d.addChild(new q.Sprite());
  }
  const walk = { beard: d._facialHairSprite, hair: d._hairSprite, hairMask: d._hairMask,
    eyestyle: d._eyeStyleSprite, eyewear: d._eyewearSprite, hat: d._headwearSprite };
  const attack = Object.fromEntries(q._STAND_IN_TRAIT_KEYS.map(k => [k, action.addChild(new q.Sprite())]));
  const facings = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
  let checks = 0;
  for (const [index, facing] of facings.entries()) {
    const [dir, mirror] = q.newBroSwingFacing(facing);
    for (const headwear of ['crown', 'headphones', 'axe-head', 'arabian-robe', 'spartan-helmet']) {
      const worn = { headwear, hair: 'afro', facialhair: 'beard', eyeStyle: 'sleepy', eyewear: 'goggles', hatDy256: 7 };
      const phones = headwear === 'headphones';
      const deadline = performance.now() + 5000;
      while (true) {
        const args = ['stand', dir, mirror, 0, 0.5];
        q._placeHeadwear(d, headwear, 'default', ...args, worn.hair);
        q._placeHair(d, worn.hair, 'default', headwear, ...args);
        q._placeFacialHair(d, worn.facialhair, 'default', ...args);
        q._placeEyeStyle(d, worn.eyeStyle, 'default', ...args);
        q._placeEyewear(d, worn.eyewear, 'default', ...args);
        q._orderTraitsAndWeapon(d, index, headwear);
        q.placeSkillTraitsFor(attack, worn, 120, 180, dir, mirror, 0.5);
        if (!d._btHatBorrowed && !attack.hat._btBorrowed && [walk, attack].every(t =>
          t.hat.visible && t.hair.visible && (phones || q.hairClippedBy(t.hair, t.hairMask)))) break;
        if (performance.now() > deadline) throw Error('Missing headwear or hair mask ' + headwear + '/' + facing);
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      for (const [layer, t] of [[d, walk], [action, attack]]) {
        const at = key => layer.getChildIndex(t[key]);
        const label = headwear + '/' + facing + (layer === d ? '/walk' : '/action');
        const over = headwear === 'arabian-robe' && index < 5;
        if (at('hair') >= at('eyestyle') || at('eyestyle') >= at('eyewear') ||
            (phones ? at('hat') >= at('hair') : at('hat') <= at('eyewear')) ||
            (at('beard') > at('hat')) !== over) throw Error('Wrong layer order ' + label);
        const h = t.hat, m = t.hairMask;
        if (phones ? t.hair.mask : ['x', 'y'].some(axis =>
          h[axis] !== m[axis] || h.anchor[axis] !== m.anchor[axis] ||
          h.scale[axis] * h.texture.width !== m.scale[axis] * m.texture.width)) throw Error('Wrong hair mask ' + label);
        checks++;
      }
    }
  }
  return checks;
}

const root = resolve('public');
const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('http://local.test/**', route => {
    const file = new URL(route.request().url()).pathname;
    if (file === '/') return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
    const path = resolve(root, '.' + file);
    return path.startsWith(root + sep) && existsSync(path)
      ? route.fulfill({ path }) : route.fulfill({ status: 404, body: '' });
  });
  // The standalone harness has no GPU palette initialization. Load the
  // original masks directly and decode them in the browser.
  await page.goto('http://local.test/?newbro=1&paintedworld&hairmasks=0');
  await page.evaluate(() => {
    for (const [k, v] of Object.entries({ hair:'wavy', headwear:'halo', facialhair:'beard', eyestyle:'sleepy', eyewear:'goggles' })) localStorage.setItem('bt-' + k, v);
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  assert.deepEqual(errors, []);
  const checked = await page.evaluate(verify);
  const layers = await page.evaluate(verifyHeadwear);
  assert.deepEqual(errors, []);
  console.log(checked + ' combat trait checks and ' + layers + ' headwear checks passed on eight facings.');
} finally { await browser.close(); }
