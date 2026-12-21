// node tools/art/check-market-work.mjs. Real Pixi, no WebGL context.
import assert from 'node:assert/strict';
import { stallSpots, stallDoors, STALL_FREE } from '../../src/game/stallTown.js';
const media = { matches: false };
globalThis.matchMedia = () => media;
const { MARKET_DAYS, marketStops, bankFits, reelBank } = await import('../../src/game/marketDay.js');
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
assert.equal(tasks.size, 1);
assert.equal([...tasks][0].name,'Blacksmith Bro');
assert.equal([...tasks][0]._folkWork, 'forge');
const reel = npcs.find(n => n.name === 'Old Man Reel');
assert.equal(reel._folkWork, null);
const water = (x,y) => x < -510 && Math.abs(y) < 120;
assert(!reelBank({x:0,y:0},()=>false,()=>false));
townsfolkFrame(S, 45100, {...ctx,water});
townsfolkStep(S,reel,16);
assert(bankFits(reel.x,reel.y,water));
assert.equal(reel._folkWork,'fish');
townsfolkFrame(S, 46000, { ...ctx, water, feetX: reel.x+50, feetY: reel.y, talking: true });
townsfolkStep(S, reel, 16);
assert(!reel._folkDay.working);
media.matches = true;
townsfolkFrame(S, 47000, ctx);
assert(!townsfolkStep(S, reel, 16));
assert(!reel._folkDay);

console.log('Market OK. 21 townsfolk, 11 clear routes, two work poses, talking and reduced motion.');
