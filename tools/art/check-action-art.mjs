// v2.3.7175. Check the production paths without a GPU.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  if (kind==='water') for(const k of ['liquid','drop','surf','ring']) assert(signature.has(k));
  signatures.add([...signature].sort().join(','));
}
assert.equal(signatures.size,10);
assert.equal(deathMaterial({},null),null);
const effect=new ElementFalls(null);
effect.start({_quietDeath:true,element:'water'},{visible:true},100,{});
effect.start({element:'flame'},null,100,{});
assert.equal(effect.slots.length,0);
signature.clear();
for(let i=0;i<=100;i++) {
  gatherLight(pool,12,10,500+i*10,i/100,1);
  boltWake(pool,1,3,-.8,500+i*10,1);
  arcaneBreak(pool,0,0,i/100,1);
}
for (const tile of ['core','chip','orbit','ring','star']) assert(signature.has(tile));
console.log('Five bow sources, four gesture actions, ten death sequences and default spell phases passed.');
