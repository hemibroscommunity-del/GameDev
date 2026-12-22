// v2.3.6227. Check the production paths without a GPU.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Container, Sprite, Texture } from 'pixi.js';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { shotCrowns } from '../../src/rendering/tables/shotCrowns.js';
import { ELEMENTS } from '../../src/data/elements.js';
import { scatter, deathMaterial, ElementFalls } from '../../src/rendering/elementFalls.js';
import { gatherLight, boltWake, arcaneBreak } from '../../src/rendering/arcaneBolt.js';
import { gesturePose01 } from '../../src/game/gesturePose.js';
const table=JSON.parse(readFileSync(new URL('../../public/sprites/skills/crowns.json',import.meta.url)));
for (const src of ['e','sw','s','nw','n']) {
  const key='bow_'+src;
  assert.deepEqual(shotCrowns[key],table[key]);
  assert.equal(shotCrowns[key].crowns.length,3);
}
for (const skill of ['mining','fishing','woodcutting','cooking']) {
  const ex={skill,status:'ready',cueFrame01:.63};
  assert.equal(gesturePose01(ex,1000),null);
  ex._gestureDown=true;
  assert(Math.abs(gesturePose01(ex,1016)-.63)<1e-6);
}
let signature=new Set(), count=0;
const pool={draw(name,...args) {
  assert(args.every(Number.isFinite),name);
  assert(args[2]>=0 && args[3]>=0 && args[4]>=0 && args[4]<=1.01,name);
  signature.add(name);
  count++;
}};
const signatures=new Set();
for (const kind of Object.keys(ELEMENTS)) {
  assert.equal(deathMaterial({element:kind},{land:'tidal'}),kind);
  signature.clear();
  for(let ms=0;ms<1000;ms+=10) {
    count=0;
    scatter(pool,kind,ms/1000,2.4);
    assert(count<=36);
  }
  if (kind==='water') assert.equal(signature.size,0,'no water scatter on a defeat');
  signatures.add([...signature].sort().join(','));
}
assert.equal(signatures.size,10);
assert.equal(deathMaterial({},null),null);
// If the pose isn't ready, don't substitute a reflection, a splash or a
// separate scatter emitter. This applies to the native sprites as well.
const layer = new Container();
const effect = new ElementFalls(layer);
effect.start({element:'flame'},null,100,{});
for (const id of [0, 25, 26, 27, 28, 'blueSlime', 'fishman']) {
  const d = new Container();
  d._wildArt = BESTIARY[id];
  d._wildPage = {};
  d._wildFrame = 38;
  d._wildDeath = 100;
  d._spriteBody = d.addChild(new Sprite(Texture.EMPTY));
  const m = { id, archetype:d._wildArt ? 'fodder' : id, element:'water' };
  if (id===0) m._burstPeakFrom=100;
  for (const mode of ['normal','quiet','reduced']) {
    effect.motion = {matches:mode==='reduced'};
    m._quietDeath = mode==='quiet';
    effect.start(m,d,100,{});
    effect.step(440);
    assert(!d._breakup && d._spriteBody.visible);
    assert.deepEqual(d.children,[d._spriteBody]);
    assert(!effect.breaks.length && !effect.slots.length && !layer.children.length);
  }
  d.destroy({ children: true });
}
// Non-water fallback effects are still bounded and stop on a preference change.
const body = new Container();
body._spriteBody = body.addChild(new Sprite(Texture.EMPTY));
effect.motion = {matches:false};
for (let n=0;n<9;n++) effect.start({id:String(n),element:'flame'},body,100,{});
assert.equal(effect.slots.length,6);
effect.step(120);
effect.motion.matches=true;
effect.step(130);
assert(effect.slots.every(slot=>!slot.kind && !slot.box.visible));
effect.clear();
assert(!effect.slots.length && !layer.children.length);
body.destroy({children:true});
layer.destroy();
assert.equal(Texture.EMPTY.destroyed,false);
signature.clear();
for(let i=0;i<=100;i++) {
  gatherLight(pool,12,10,500+i*10,i/100,1);
  boltWake(pool,1,3,-.8,500+i*10,1);
  arcaneBreak(pool,0,0,i/100,1);
}
for (const tile of ['core','chip','orbit','ring','star']) assert(signature.has(tile));
console.log('Five bow sources, four gesture actions, ten death sequences and default spell phases passed.');
