// node tools/art/check-market-work.mjs. Real Pixi, no WebGL context.
import assert from 'node:assert/strict';
import { Container } from 'pixi.js';
import { stallSpots, stallDoors, STALL_FREE } from '../../src/game/stallTown.js';
import { showMarketWork } from '../../src/rendering/marketWork.js';
import { folkBeatOf } from '../../src/game/townsfolkWalk.js';
const media = { matches: false };
globalThis.matchMedia = () => media;
const { MARKET_DAYS, marketStops } = await import('../../src/game/marketDay.js');
const { townsfolkFrame, townsfolkStep } = await import('../../src/game/townsfolkDay.js');
const spots = stallSpots({x:0,y:0}), doors = stallDoors({x:0,y:0});
assert.equal(spots.size, Object.keys(MARKET_DAYS).length);
const paths = new Map();
const npcs = [];
for (const [name, {x,y}] of spots) {
  const npc = { name, id: name, x, y, spawnX: x, spawnY: y, alive: true };
  npcs.push(npc);
  const stops = marketStops(npc, true, false);
  assert.equal(marketStops(npc, false, false).length, 1);
  const pts = [];
  paths.set(name, pts);
  for (let i = 0; i < stops.length; i++) {
    const [ax,ay] = stops[i], [bx,by] = stops[(i+1)%stops.length];
    const n = Math.ceil(Math.hypot(ax-bx,ay-by)/3) || 1;
    for (let j=0; j<n; j++) pts.push([x+ax+(bx-ax)*j/n, y+ay+(by-ay)*j/n]);
    if (name === 'Lil Bro' || name === 'Diego') assert(Math.hypot(ax,ay) < 30);
  }
}
// Even when two clocks differ, no crossing the closest pair of labels,
// and a wandering street NPC never gives a nearby door's prompt.
for (const [name,pts] of paths) {
  for (const [other,o] of paths) if (name > other) {
    for (const [x,y] of pts) for (const [ox,oy] of o) {
      assert(Math.hypot(x-ox,y-oy) >= 88/.474, name+' meets '+other);
    }
  }
  if (STALL_FREE.includes(name)) for (const [x,y] of pts) for (const d of doors) {
    assert(Math.hypot(x-d.x,y+52-d.y) >= 230, name+' near '+d.id);
  }
}
const S = { npcs };
const ctx = { market: 'live', feetX: 1800, feetY: 1800, chains: { race: { npc: 'Lil Bro' } } };
const walkers = new Set(), tasks = new Set();
for (let i=0; i<1200; i++) {
  townsfolkFrame(S, 5500+i*33, ctx);
  for (const n of npcs) {
    assert(townsfolkStep(S, n, 33));
    if (Math.hypot(n.x-n.spawnX, n.y-n.spawnY) > 5) walkers.add(n);
    if (n._folkDay.working) {
      tasks.add(n);
      assert(Math.hypot(n.x-n.spawnX, n.y-n.spawnY) <= .5);
    }
  }
}
assert.equal(walkers.size, 11);
assert.equal(tasks.size, 19);
const reel = npcs.find(n => n.name === 'Old Man Reel');
townsfolkFrame(S, 46000, { ...ctx, feetX: reel.x+50, feetY: reel.y, talking: true });
townsfolkStep(S, reel, 16);
assert(!reel._folkDay.working);
media.matches = true;
townsfolkFrame(S, 47000, ctx);
assert(!townsfolkStep(S, reel, 16));
assert(!reel._folkDay);

function finite(part) {
  assert([part.x, part.y, part.rotation, part.alpha, part.scale.x, part.scale.y].every(Number.isFinite));
  for (const child of part.children) finite(child);
}
for (const n of tasks) {
  const display = new Container();
  display._fig = display.addChild(new Container());
  display._lifted = true;
  const star = display.addChild(new Container());
  const job = MARKET_DAYS[n.name].job;
  n._folkDay = { market: true, task: job, working: true };
  const draw = t => showMarketWork(display, n, t-folkBeatOf(n.id), false, false);
  draw(10000);
  const tools = display._bench;
  assert.equal(display.children[2], star);
  for (let t=10000; t<20000; t+=45) {
    draw(t);
    assert.equal(display._bench, tools);
    finite(tools.root);
  }
  if (job === 'fish') {
    draw(4600);
    const fish = tools.working.children.at(-1);
    assert(fish.y < -54 && fish.scale.y > .9);
    draw(1900);
    assert.equal(fish.scale.y, 0);
  }
  if (job === 'forge') {
    const hammer = tools.working.children[0];
    draw(420);
    assert(hammer.rotation > 1);
    draw(620);
    assert(hammer.rotation < .03);
  }
  showMarketWork(display,n,0,true,false);
  assert(!tools.working.visible);
  showMarketWork(display,n,0,false,true);
  assert(tools.root.destroyed && !display._bench);
  display.destroy({ children:true });
}
console.log('Market OK. 21 townsfolk, 11 routes, 19 trades, clear paths, retained props and disposal.');
