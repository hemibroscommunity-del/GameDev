/* ═══ v2.3.7004: THE TOWN'S PLOTS, THE PAGE'S RULES (card FRM PR 4) ═══
 *
 * src/game/townPlots.js (pure) and the page's copy (src/ui/mobile/farmBus.js
 * `town`), held to the worker's own reading (server/src/farmspots.js) on
 * both Wheels' grids:
 *
 *   1. the mask's bit is the worker's digOpen on every cell; a cell's centre
 *      is the worker's spotCentre on every cell; a point in a cell names it,
 *      and a point off the grid names none;
 *   2. TOWN_SEE is the worker's FARM.SPOT_SEE; the reach ring comes on only
 *      SIGHT_IN inside it and goes off only past SIGHT_OUT inside it, and a
 *      step back and forth across either edge never flips it twice;
 *   3. a wire row is read to its form; a forged state, crop, cell or clock
 *      is dropped; [c, null] is grass again;
 *   4. the soonest stage: each third of a crop's time, then ripe, none once
 *      ripe -- and exactly where game/farmWork.js cropStageOf turns;
 *   5. the open cells near a point are open, within reach, nearest first;
 *   6. the copy: a look replaces it whole; a change merges and keeps your
 *      flag; a change of another Wheel's is dropped; your own list drops
 *      yours that are gone and leaves the others'; a refusal keeps the copy
 *      and leaves it stale.
 *
 * BREAK PROOF, each tried by hand, 2026-12-02:
 *   a. digBit reading bit 7 - (c & 7)                   -> FAIL 1a
 *   b. digCellCentre without the half cell             -> FAIL 1b
 *   c. townInSight with one edge (no margin)            -> FAIL 2b, 2c
 *   (a: FAIL 1a on both Wheels; b: FAIL 1b on both)
 *   d. plotFromRow taking any state                     -> FAIL 3b
 *   e. nextStageAt returning the ripe moment only      -> FAIL 4a, 4c, 4d
 *   f. applySpots merging an `all` (not replacing)      -> FAIL 6a, 6e
 *   g. _townMine leaving a filled plot of yours         -> FAIL 6d, 6e
 *
 * Run from the repository's root: node tools/guards/town-plots.test.mjs
 */
import {
  TOWN_SEE, SIGHT_IN, SIGHT_OUT, digBit, digCells, digCellAt, digCellCentre, digCellRect, digCellsNear,
  townInSight, plotFromRow, nextStageAt,
} from '../../src/game/townPlots.js';
import { cropStageOf } from '../../src/game/farmWork.js';
import { WHEEL_DIG } from '../../src/data/wheelDig.js';
import { NML_CENTRES } from '../../src/data/noMansLandRings.js';
import { digOpen, spotCentre } from '../../server/src/farmspots.js';
import { FARM } from '../../server/src/farm.js';
import * as W5 from '../../server/src/wheelspawns.js';
import * as W1 from '../../server/src/wheelspawns1.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};

const WHEELS = [[5, W5], [1, W1]];

/* ── 1. the grid, the worker's ── */
for (const [long, T] of WHEELS) {
  const dig = WHEEL_DIG[long], centre = NML_CENTRES[long];
  let bit = 0, ctr = 0, at = 0, open = 0;
  for (let c = 0; c < digCells(dig); c++) {
    if (digBit(dig, c) === digOpen(T.WHEEL_DIG, c)) bit++;
    open += digBit(dig, c);
    const [x, y] = digCellCentre(dig, centre, c), [wx, wy] = spotCentre(T, c);
    if (x === wx && y === wy) ctr++;
    const r = digCellRect(dig, centre, c);
    if (digCellAt(dig, centre, x, y) === c && digCellAt(dig, centre, r[0], r[1]) === c && digCellAt(dig, centre, r[2] - 0.01, r[3] - 0.01) === c) at++;
  }
  const n = digCells(dig);
  check('1a: Wheel ' + long + ': the mask\'s bit is the worker\'s on every cell (' + open + ' open)', bit === n && open === dig.count, { bit, n, open, count: dig.count });
  check('1b: Wheel ' + long + ': a cell\'s centre is the worker\'s on every cell', ctr === n && centre[0] === T.WHEEL_CENTRE[0] && centre[1] === T.WHEEL_CENTRE[1], { ctr, n });
  check('1c: Wheel ' + long + ': a point names its cell, its corners included', at === n, { at, n });
  const [x0, y0] = digCellRect(dig, centre, 0);
  check('1d: Wheel ' + long + ': off the grid names none', digCellAt(dig, centre, x0 - 1, y0) === -1 && digCellAt(dig, centre, x0, y0 - 1) === -1
    && digCellAt(dig, centre, NaN, 0) === -1 && digBit(dig, -1) === 0 && digBit(dig, n) === 0 && digBit(dig, 1.5) === 0);
}

/* ── 2. the reach ring ── */
{
  check('2a: TOWN_SEE is the worker\'s FARM.SPOT_SEE', TOWN_SEE === FARM.SPOT_SEE, { TOWN_SEE, SPOT_SEE: FARM.SPOT_SEE });
  const C = NML_CENTRES[5], safeR = 2937, R = safeR + TOWN_SEE;
  const at = (d, was) => townInSight(C[0] + d, C[1], C, safeR, was);
  check('2b: in only SIGHT_IN inside the worker\'s ring; out only past SIGHT_OUT inside it',
    at(R - SIGHT_IN, false) === true && at(R - SIGHT_IN + 1, false) === false && at(R - SIGHT_OUT, true) === true && at(R - SIGHT_OUT + 1, true) === false);
  let flips = 0, was = false;
  for (let k = 0; k < 200; k++) {
    const d = R - SIGHT_IN + (k % 2 ? 40 : -40);   /* a step back and forth across the in edge */
    const now = at(d, was);
    if (now !== was) flips++;
    was = now;
  }
  check('2c: a step back and forth on the edge flips it once', flips === 1, { flips });
  check('2d: no centre or no place is out', townInSight(NaN, 0, C, safeR, true) === false && townInSight(0, 0, null, safeR, true) === false);
}

/* ── 3. a wire row ── */
{
  const dig = WHEEL_DIG[5];
  const ok = plotFromRow(dig, [5, 'planted', 'tomato', 1000, 61000, 1, 0, 1]);
  check('3a: a planted row is read', ok && ok.c === 5 && ok.s === 'planted' && ok.crop === 'tomato' && ok.plantedAt === 1000 && ok.readyAt === 61000 && ok.water === 1 && ok.feed === 0 && ok.mine === 1, ok);
  check('3b: a forged state is dropped', plotFromRow(dig, [5, 'rough', null, 0, 0, 0, 0, 0]) === null && plotFromRow(dig, [5, '__proto__']) === null
    && plotFromRow(dig, [5, 'ripe', 'tomato', 0, 9, 0, 0, 0]) === null);
  check('3c: a forged crop or clock is dropped', plotFromRow(dig, [5, 'planted', '<b>', 0, 1, 0, 0, 0]) === null
    && plotFromRow(dig, [5, 'planted', 'tomato', 10, 5, 0, 0, 0]) === null && plotFromRow(dig, [5, 'planted', 'tomato', 'x', 5, 0, 0, 0]) === null);
  check('3d: a cell off the grid is dropped', plotFromRow(dig, [-1, 'tilled']) === null && plotFromRow(dig, [digCells(dig), 'tilled']) === null && plotFromRow(dig, ['5', 'tilled']) === null);
  const g = plotFromRow(dig, [5, null]);
  check('3e: [c, null] is grass again', g && g.gone === true && g.c === 5, g);
  const t = plotFromRow(dig, [5, 'tilled', null, 0, 0, 0, 0, 0]);
  check('3f: a tilled row carries no crop', t && t.s === 'tilled' && t.crop === null && t.mine === 0, t);
}

/* ── 4. the soonest stage ── */
{
  const p = { s: 'planted', plantedAt: 0, readyAt: 300000 };
  const a = nextStageAt([p], 0), b = nextStageAt([p], a), c = nextStageAt([p], b);
  check('4a: each third, then ripe', a === 100000 && b === 200000 && c === 300000, [a, b, c]);
  check('4b: none once ripe', nextStageAt([p], 300000) === Infinity && nextStageAt([{ s: 'tilled' }], 0) === Infinity);
  const stages = [a, b, c].map((t) => cropStageOf(p, t - 1) + '>' + cropStageOf(p, t));
  check('4c: exactly where cropStageOf turns', stages.join(',') === 'sprout>young,young>grown,grown>ripe', stages);
  check('4d: the soonest of many', nextStageAt([p, { s: 'planted', plantedAt: 0, readyAt: 30000 }], 0) === 10000);
}

/* ── 5. the open cells near a point ── */
{
  const dig = WHEEL_DIG[5], C = NML_CENTRES[5];
  const near = digCellsNear(dig, C, C[0], C[1], 2000);
  const allOpen = near.every((n) => digBit(dig, n.c) === 1 && n.d <= 2000);
  const sorted = near.every((n, k) => k === 0 || near[k - 1].d <= n.d);
  check('5a: open, within reach, nearest first (' + near.length + ' within 2000 px of the centre)', near.length > 0 && allOpen && sorted);
}

/* ── 6. the copy (farmBus.town) ── */
{
  /* the bus reaches for the action door only in townLook, never here */
  const { farmBus } = await import('../../src/ui/mobile/farmBus.js');
  const T = () => farmBus.town;
  farmBus.applySpots({ all: 1, now: Date.now(), long: 5, spots: [[3, 'tilled', null, 0, 0, 0, 0, 1], [4, 'planted', 'wheat', 0, 9, 0, 0, 0]] });
  farmBus.applySpots({ all: 1, now: Date.now(), long: 5, spots: [[7, 'tilled', null, 0, 0, 0, 0, 0], [3, 'tilled', null, 0, 0, 0, 0, 1]] });
  check('6a: a look replaces the copy whole', T().long === 5 && T().cells.size === 2 && T().cells.has(7) && !T().cells.has(4) && T().stale === false, [...T().cells.keys()]);
  farmBus.applySpots({ now: Date.now(), long: 5, spots: [[3, 'planted', 'wheat', 0, 9, 1, 0, 0], [7, null], [8, 'tilled', null, 0, 0, 0, 0, 0]] });
  check('6b: a change merges, and keeps your flag', T().cells.get(3).mine === 1 && T().cells.get(3).s === 'planted' && !T().cells.has(7) && T().cells.has(8));
  const rev = T().rev;
  farmBus.applySpots({ now: Date.now(), long: 1, spots: [[9, 'tilled']] });
  check('6c: a change of another Wheel is dropped', !T().cells.has(9) && T().rev === rev);
  farmBus.apply({ now: Date.now(), long: 5, spots: [[10, 'tilled', null, 0, 0, 0, 0, 1]] });
  check('6d: your own list drops yours that are gone, leaves the others\'', !T().cells.has(3) && T().cells.get(10).mine === 1 && T().cells.has(8));
  farmBus.applySpots({ err: 'rate' });
  check('6e: a refusal keeps the copy and leaves it stale', T().cells.size === 2 && T().stale === true && T().err === 'rate');
  farmBus.reset();
  check('6f: a new session starts with no town', T().cells.size === 0 && T().long === 0 && T().stale === true);
}

console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed');
process.exit(failed ? 1 : 0);
