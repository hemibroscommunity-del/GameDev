// v2.3.5096: deterministic comparison. Run with node tools/dev/hardening-sim.mjs.
// Assumes one eligible bonus roll per kill, all materials available and
// failure keeps hardness. No characters, saves or real currency involved.
import assert from 'node:assert/strict';
import { HARDEN, hardenGoldFor, hardenAmountFor } from '../../server/src/hardening.js';

let seed = 5096;
function roll() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

const runs = 100000;
let oldGold = 0, expectedGold = 0, maximum = 0, materials = 0;
let cost = 0, lastTry = 0, noShard = 0;
for (const [h, cap] of HARDEN.LIMIT.entries()) {
  const p = HARDEN.ODDS[h], fee = hardenGoldFor(h, false);
  oldGold += fee / p;
  expectedGold += fee * (1 - (1 - p) ** cap) / p;
  maximum += fee * cap;
  materials += cap * hardenAmountFor(h);
  for (let i = 0; i < runs; i++) {
    let tries = 1;
    while (tries < cap && roll() >= p) tries++;
    cost += tries * fee;
    if (h + 1 === HARDEN.MAX && tries === cap) lastTry++;
  }
}
for (let i = 0; i < runs; i++) {
  if (roll() >= .1 && roll() >= .1 && roll() >= .1 && roll() >= .1) noShard++;
}
const result = { runs, oldGold, expectedGold: Math.round(expectedGold), maximum, materials,
  simulatedGold: Math.round(cost / runs), h5LastTryPct: 100 * lastTry / runs, noShardAfterFourPct: 100 * noShard / runs };
console.log(result);
assert.deepEqual([oldGold, result.expectedGold, maximum, materials], [2045625, 383028, 424500, 319]);
assert.ok(Math.abs(cost / runs - expectedGold) < 1500);
assert.ok(Math.abs(noShard / runs - .9 ** 4) < .01);
assert.ok(Math.abs(lastTry / runs - .995 ** 39) < .01);
