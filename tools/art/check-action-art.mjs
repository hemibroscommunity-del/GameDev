// v2.3.7175. Check the production paths without a GPU.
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
  if (kind==='water') assert.equal(signature.size,0,'no water stickers on top of painted deaths');
  signatures.add([...signature].sort().join(','));
}
assert.equal(signatures.size,10);
assert.equal(deathMaterial({},null),null);
const effect=new ElementFalls(null);
effect.start({_quietDeath:true,element:'water'},{visible:true},100,{});
effect.start({element:'flame'},null,100,{});
assert.equal(effect.slots.length,0);
// Exercise the real sprite hierarchy without creating a renderer. Replacing
// the current death frame must also replace the reflection in the same tick.
const row = [Texture.WHITE, Texture.EMPTY];
const tide = new ElementFalls(null, () => row);
const actor = i => {
  const d = new Container();
  d._wildArt = BESTIARY[i];
  d._wildPage = {};
  d._wildDeath = 100;
  d._spriteBody = d.addChild(new Sprite(Texture.WHITE));
  return d;
};
const water = { element: 'water' };
for (const i of [0, 28]) {
  const d = actor(i);
  tide.start(water, d, 100, {});
  assert.equal(d.children.length,1,'already painted in the sprite');
  d.destroy({ children: true });
}
for (const i of [25, 26, 27]) {
  const d = actor(i);
  tide.start(water, d, 100, {});
  assert.equal(d.children.length,5);
  assert.equal(d.children[3],d._spriteBody);
  d._spriteBody.texture = Texture.EMPTY;
  tide.step(440);
  assert.equal(d.children[0].texture,d._spriteBody.texture);
  assert(d.children[0].scale.y<0 && d.children[0].alpha>0);
  assert(d.children[1].scale.x<0 && d.children[2].scale.x>0);
  assert(d.children[4].alpha>0 && d.children[4].alpha<1);
  if (i===25) d._wildDeath=null; // respawn
  if (i===26) d.destroy({children:true}); // reaped early
  tide.step(i===27?1200:450);
  assert.equal(tide.spills.length,0);
  if (!d.destroyed) {
    assert.deepEqual(d.children,[d._spriteBody]);
    d.destroy({children:true});
  }
}
for (let n=0;n<9;n++) tide.start(water,actor(25),100,{});
assert.equal(tide.spills.length,6);
tide.motion={matches:true};
tide.step(120);
tide.start(water,actor(25),130,{});
assert.equal(tide.spills.length,0);
assert.equal(Texture.WHITE.destroyed,false);
signature.clear();
for(let i=0;i<=100;i++) {
  gatherLight(pool,12,10,500+i*10,i/100,1);
  boltWake(pool,1,3,-.8,500+i*10,1);
  arcaneBreak(pool,0,0,i/100,1);
}
for (const tile of ['core','chip','orbit','ring','star']) assert(signature.has(tile));
console.log('Five bow sources, four gesture actions, ten death sequences and default spell phases passed.');
