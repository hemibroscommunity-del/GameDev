/* v2.3.6227. Run with node tools/art/check-monster-break.mjs after npm ci.
   Exercise the actual Pixi mesh, UV transform and display lifecycle without a GPU. */
import assert from 'node:assert/strict';
import { Assets, Container, Rectangle, Sprite, Texture, TextureSource } from 'pixi.js';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { MONSTER_MATTER } from '../../src/game/monsterMatter.js';
import { noteBlow } from '../../src/game/deathBlow.js';
import { setPaletteRenderer } from '../../src/rendering/paletteTex.js';
import { preloadWeaponMatter, matterFrame } from '../../src/rendering/elementAttackFx.js';
import { HitMaterialFx } from '../../src/rendering/hitMaterialFx.js';
import { ElementFalls } from '../../src/rendering/elementFalls.js';
import { breakProbe } from '../../src/rendering/monsterBreak.js';
import { drawSlimePressure } from '../../src/rendering/slimeRupture.js';

// The particle pool grows with concurrent hits, not total hits. A full
// fight can still draw 720 pieces, then return its slots on zone exit.
{
  const fx = Object.create(HitMaterialFx.prototype);
  const b = { ex:0, ey:0, ez:10, t0:0, u:1 };
  const side = { begin(){}, end(){}, trim(){} };
  Object.assign(fx, { P:[], _si:0, _bursts:[b], _last:new Map(), front:side, back:side });
  for (let i=0;i<1500;i++) fx._take(b,0).on = false;
  assert.equal(fx.P.length,32);
  for (let i=0;i<800;i++) fx._take(b,0);
  assert.equal(fx.P.filter(p=>p.on).length,720);
  fx.update({},6000);
  assert(!fx._bursts.length && fx.P.length <= 64 && fx.P.every(p=>!p.on));
  fx.clear();
  assert.equal(fx.P.length,0);
  assert(fx._take(b,7000).on);
}

// Give each weapon strip a distinct source. A water frame must never be
// borrowed for a defeat, even after the renderer has loaded the whole set.
setPaletteRenderer(null);
const load = Assets.load;
Assets.load = async url => new Texture({ source: new TextureSource({ label:url, width:512, height:128 }) });
try { await preloadWeaponMatter(); } finally { Assets.load = load; }
const water = matterFrame('water', 0).source;
const wetTiles = new Set(['water', 'pool', 'pond', 'splash', 'ring', matterFrame('venom', 2)]);

function watchAccents(s) {
  const seen = new Set();
  for (const batch of [s.rear, s.front]) {
    const draw = batch.draw;
    batch.draw = function(tile, ...args) {
      assert(tile.source !== water && !wetTiles.has(tile), 'liquid effect on a defeat');
      seen.add(tile);
      draw.call(this, tile, ...args);
    };
  }
  return seen;
}

const start = 2500;
const page = new TextureSource({ width: 864, height: 768 });
const cell = () => new Texture({ source: page, frame: new Rectangle(192, 384, 96, 96) });
const shared = cell();
const layer = new Container();
const falls = new ElementFalls(layer);

function actor(n, texture = shared, weapon = 'sword', dx = 1, big = false) {
  const a = typeof n === 'number' ? BESTIARY[n] : null;
  const m = { id: 'target-' + n, x: 50, y: 78, alive: false, archetype: a ? 'fodder' : n,
    _paintedWeapon: weapon, _paintedHit: start - 10, _hitAnimStart: start - 10 };
  noteBlow(m, { dx, dy: 0, big, t: start });
  const d = layer.addChild(new Container());
  d.position.set(m.x, m.y);
  d.scale.set(1.5);
  d._size = 8;
  const b = d._spriteBody = d.addChild(new Sprite(texture));
  b.anchor.set(.5, 1);
  b.tint = 0xff8080;
  b._btBaseTint = 0xaaccff;
  d._hpUi = d.addChild(new Container());
  if (a) {
    d._wildArt = a;
    d._wildPage = { tex: texture };
    d._wildFrame = 38;
    b.scale.set((a.id === 'M000' ? a.size : Math.round(a.size * .81)) / 96);
    b.y = d._size + (1 - a.y) * b.width;
    if (a.land === 'verdant') m._burstPeakFrom = start;
  } else {
    b.scale.set(-.72, .72);
    b.position.set(2, d._size - 3);
  }
  return { d, m, b };
}

// Pixi defaults orig to frame, whose x and y are the atlas offset. The
// mesh needs local coordinates even for cells in the middle of a sheet.
function checkPose(b, s) {
  const { mesh, root } = s;
  assert.equal(mesh.texture, b.texture);
  assert.equal(mesh.tint, b._btBaseTint);
  assert(mesh.batched && s.parts.length > 1);
  const { frame, orig, trim, source, textureMatrix } = b.texture;
  const { uvs, indices, positions: p } = mesh.geometry;
  const sample = textureMatrix.multiplyUvs(uvs, new Float32Array(uvs.length));
  const near = (x, y) => assert(Math.abs(x - y) < .0002, x + ' vs ' + y);
  for (let i = 0; i < p.length; i += 2) {
    const u = sample[i] * source.width - frame.x;
    const v = sample[i+1] * source.height - frame.y;
    assert(u >= -.0002 && u <= frame.width + .0002 && v >= -.0002 && v <= frame.height + .0002);
    near(root.x + p[i] * root.scale.x, b.x + (u + (trim?.x || 0) - b.anchor.x * orig.width) * b.scale.x);
    near(root.y + p[i+1] * root.scale.y, b.y + (v + (trim?.y || 0) - b.anchor.y * orig.height) * b.scale.y);
  }
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 2, b = indices[i+1] * 2, c = indices[i+2] * 2;
    area += Math.abs((p[b] - p[a]) * (p[c+1] - p[a+1]) - (p[c] - p[a]) * (p[b+1] - p[a+1])) / 2;
  }
  near(area * root.scale.x * root.scale.y / (frame.width * frame.height * Math.abs(b.scale.x * b.scale.y)), 1);
}

// Originally coincident vertices must fly apart. A translation, squash or
// rotation of an intact body shouldn't pass, even if it travels very far.
function openSeams({ points, mesh }) {
  const first = new Map(), v = mesh.vertices;
  let count = 0;
  for (let i = 0; i < points.length; i += 2) {
    const key = points[i].toFixed(4) + ',' + points[i+1].toFixed(4);
    const j = first.get(key);
    if (j === undefined) first.set(key, i);
    else if (Math.hypot(v[j]-v[i], v[j+1]-v[i+1]) > 20) count++;
  }
  return count;
}

const painted = BESTIARY.filter(a => !a.native);
assert.equal(painted.length, 29);
assert.deepEqual(Object.keys(MONSTER_MATTER).sort(), painted.map(a => a.id).sort());
const pressure = new Texture({ source:page, frame:new Rectangle(256, 0, 256, 256) });
function checkPainted(a, charged = a.land === 'verdant') {
  const { m, d, b } = actor(BESTIARY.indexOf(a));
  if (!charged) delete m._burstPeakFrom;
  if (charged && a.id === 'M000') {
    assert(drawSlimePressure(m, d, start, () => pressure));
    assert.equal(b.texture, pressure);
  }
  falls.start(m, d, start, {});
  const s = d._breakup;
  assert(s && s.mat === MONSTER_MATTER[a.id], a.name);
  assert(!b.visible && !d._hpUi.visible);
  assert.equal(falls.slots.length, 0, 'the mesh owns the entire defeat');
  assert.deepEqual(d.children, [b, d._hpUi, s.root]);
  if (charged) assert(s.big && s.breakAt === 0);
  else assert(!s.big && s.breakAt > 0 && s.breakAt < 50);
  checkPose(b, s);
  const seen = watchAccents(s);
  const buffers = s.mesh.geometry.buffers.slice();
  const poses = new Set();
  const impulse = s.breakAt + 80;
  const ticks = new Set([impulse, 140]);
  for (let t = 0; t < s.duration; t += 16) ticks.add(t);
  for (const t of [...ticks].sort((a,b) => a-b)) {
    const active = new Set();
    // A server list refresh can replace the dead monster object mid-flight.
    assert(falls.drawBody({ ...m }, d, start + t, active));
    assert(active.has(m.id));
    assert.equal(breakProbe(d._breakup).age, t);
    const v = s.mesh.vertices;
    assert(v.every(Number.isFinite), a.name);
    if (t === impulse || t === 140) {
      assert(s.travel > 40 && openSeams(s) >= 3, a.name + ' must split apart by ' + t + ' ms');
      assert(s.mesh.visible && s.mesh.alpha > .8 && seen.has('streak'), a.name);
    }
    poses.add(v.join(','));
  }
  assert(poses.size > 15, a.name);
  const active = new Set();
  assert(falls.drawBody(m, d, start + s.duration, active));
  falls.step(start + s.duration);
  assert(!active.size && !d.visible && m._paintedFinished && !d._breakup && !falls.breaks.length);
  assert(s.root.destroyed && s.mesh.destroyed && buffers.every(b => b.destroyed));
  d.destroy({ children: true });
  assert(!shared.destroyed && !pressure.destroyed && !page.destroyed);
}
for (const a of painted) checkPainted(a);
checkPainted(BESTIARY[0], false);
pressure.destroy();

// Compare actual vertex positions, with identical monster, seed and time.
function flight(weapon, dx, big, ticks = [230]) {
  const { m, d } = actor(18, shared, weapon, dx, big);
  falls.start(m, d, start, {});
  for (const t of ticks) falls.drawBody(m, d, start + t, new Set());
  const v = d._breakup.mesh.vertices.slice();
  falls.clear();
  d.destroy({ children: true });
  return v;
}
const meanX = v => v.filter((_, i) => !(i % 2)).reduce((a, b) => a + b, 0) * 2 / v.length;
const right = flight('sword', 1, false), left = flight('sword', -1, false);
assert(meanX(right) > meanX(left) + 20);
assert.deepEqual(right, flight('sword', 1, false, [0, 17, 89, 101, 188, 230]));
assert.notDeepEqual(right, flight('sword', 1, true));
assert.notDeepEqual(right, flight('arrow', 1, false));
assert.notDeepEqual(right, flight('bolt', 1, false));

// Native strips may be mirrored, cropped and offset inside the original cell.
const trimmed = new Texture({ source: page, frame: new Rectangle(99, 120, 65, 71),
  orig: new Rectangle(0, 0, 128, 128), trim: new Rectangle(25, 19, 65, 71) });
for (const arch of ['rockmonster', 'thornShambler', 'stormEye', 'mireWisp', 'bogLurker', 'blueSlime', 'fishman', 'skeleton']) {
  const { d, m, b } = actor(arch, trimmed);
  if (arch === 'blueSlime' || arch === 'fishman') m.element = 'water';
  falls.start(m, d, start, {});
  if (arch === 'skeleton') assert(!d._breakup && b.visible, 'native bone death keeps its own pieces');
  else {
    const s = d._breakup;
    checkPose(b, s);
    const seen = watchAccents(s);
    for (const t of [50, 140, 360, 510]) assert(falls.drawBody(m, d, start + t, new Set()));
    assert(seen.has('streak') && !falls.slots.length, arch);
  }
  falls.clear();
  d.destroy({ children: true });
  assert(!trimmed.destroyed && !page.destroyed);
}
trimmed.destroy();

for (const id of [0, 18, 25]) for (const mode of ['quiet', 'reduced', 'offscreen', 'missing', 'retired']) {
  const { m, d, b } = actor(id, cell());
  if (mode === 'quiet') m._quietDeath = true;
  falls.motion = { matches: mode === 'reduced' };
  if (mode === 'offscreen') d.x = 2000;
  if (mode === 'missing') d._wildPage = null;
  if (mode === 'retired') b.texture.destroy();
  falls.start(m, d, start, { camera: { x: 0, y: 0 }, _viewW: 400, _viewH: 700 });
  assert(!d._breakup && b.visible, mode);
  if (id !== 18) assert.equal(falls.slots.length, 0, 'no water fallback');
  falls.clear();
  b.texture.destroy();
  d.destroy({ children: true });
}

// An early respawn hands drawing back to the living renderer immediately.
// Preference changes and retired frames must stop an ongoing death too.
for (const mode of ['respawn', 'reduce', 'retire', 'reap']) {
  const { d, m, b } = actor(17, cell());
  falls.motion = { matches: false };
  falls.start(m, d, start, {});
  const { root, mesh } = d._breakup;
  const tex = b.texture;
  if (mode === 'respawn') m.alive = true;
  if (mode === 'reduce') falls.motion.matches = true;
  if (mode === 'retire') tex.destroy();
  if (mode === 'reap') d.destroy({ children: true });
  else {
    const active = new Set();
    assert.equal(falls.drawBody(m, d, start + 90, active), !m.alive);
    assert(!active.size && !!m._paintedFinished !== !!m.alive);
  }
  falls.step(start + 90);
  assert(!falls.breaks.length && root.destroyed && mesh.destroyed, mode);
  assert(!page.destroyed);
  tex.destroy();
  if (!d.destroyed) d.destroy({ children: true });
}

const crowd = [0, 17, 19, 11, 23, 26, 31].map(n => actor(n));
for (const { d, m } of crowd) falls.start(m, d, start, {});
assert.equal(falls.breaks.length, 6);
assert(!falls.slots.length && crowd.slice(0,6).every(({ d }) => d._breakup));
assert(!crowd.at(-1).d._breakup && crowd.at(-1).b.visible);
const roots = falls.breaks.map(s => s.root);
falls.clear();
assert(!falls.slots.length && !falls.breaks.length && roots.every(r => r.destroyed));
layer.destroy({ children: true });
assert(!page.destroyed && !shared.destroyed);
shared.destroy(true);
console.log('PASS 29 painted species, charged slime, trimmed native frames, early separation, dry effects, clock, force, weapon, crowd and cleanup.');
