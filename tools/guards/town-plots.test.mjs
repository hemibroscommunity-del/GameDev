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
 * v2.3.7005 (card FRM PR 5), each tried by hand, 2026-12-02:
 *   h. PLOT_STATES without 'rough' (PR 4's)             -> FAIL 7a
 *   i. digAheadCell without the half cell              -> FAIL 7b
 *   j. plotChoice offering a step on another's plot    -> FAIL 7d
 *   k. plotChoice's square without the shovel          -> FAIL 7c
 *   l. Fill in offered on a planted plot               -> FAIL 7e
 *   m. a dig past SPOTS_FREE                           -> FAIL 7c
 *   7. working a plot: a harvested row, the aimed cell, what a press does,
 *      the plot's number among yours.
 * v2.3.7007 (card FRM, sitting 82's next jobs 1, 2 and 5), each tried by hand, 2026-12-03:
 *   n. townLook asking after 'off'                     -> FAIL 6g
 *   o. a new socket not letting 'off' go, or any stale doing it -> FAIL 6g
 *   p. townOn forced true                              -> FAIL 8a
 *   q. the drawing's `on` forced true                  -> FAIL 8b
 *   r. the shovel row at farmspots >= 1                -> FAIL 8c
 *   6g. after 'off' no look on this socket; a new socket asks again.
 *   8. the switch and the cap's count where the page decides (pinned lines:
 *      the drawing and the step cannot run in node).
 *
 * Run from the repository's root: node tools/guards/town-plots.test.mjs
 */
import {
  TOWN_SEE, SIGHT_IN, SIGHT_OUT, digBit, digCells, digCellAt, digCellCentre, digCellRect, digCellsNear,
  townInSight, plotFromRow, nextStageAt, digAheadCell, plotChoice, plotOrdinal,
} from '../../src/game/townPlots.js';
import { bedNext, townSoilOf } from '../../src/game/farmWork.js';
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
  /* v2.3.7005: 'rough' is a real state (a harvested plot, 7a): 'grass' is no row's */
  check('3b: a forged state is dropped', plotFromRow(dig, [5, 'grass', null, 0, 0, 0, 0, 0]) === null && plotFromRow(dig, [5, '__proto__']) === null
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
  /* v2.3.7007 (card FRM, sitting 82's job 5): switched off, no more looks on this socket; a new socket asks again
     (townLook stamps askedAt before it reaches for the action door, so the stamp says whether it asked) */
  farmBus.applySpots({ err: 'off' });
  T().askedAt = 0;
  const offAsked = farmBus.townLook();
  const offStill = T().askedAt === 0;
  farmBus.townStale();   /* out of sight and back: the same socket */
  const offKept = T().err === 'off' && farmBus.townLook() === false && T().askedAt === 0;
  farmBus.townStale(true);   /* a new socket */
  farmBus.townLook();
  const freshAsks = T().err === null && T().askedAt > 0;
  farmBus.reset();
  farmBus.applySpots({ err: 'rate' });
  T().askedAt = 0;
  farmBus.townLook();
  const rateAsks = T().askedAt > 0;
  farmBus.reset();
  check('6g: after \'off\' no look on this socket (out of sight and back included); a new socket asks again; \'rate\' asks after its gap',
    offAsked === false && offStill && offKept && freshAsks && rateAsks, { offAsked, offStill, offKept, freshAsks, rateAsks });
}

/* ── 7. v2.3.7005: working a plot (card FRM PR 5) ── */
{
  const dig = WHEEL_DIG[5], C = NML_CENTRES[5];
  const r = plotFromRow(dig, [5, 'rough', null, 0, 0, 0, 0, 1]);
  check('7a: a harvested row (rough, still yours) is read, dug earth, its next step Dig', !!r && r.s === 'rough' && r.mine === 1
    && townSoilOf(r) === 'bed-dug' && bedNext(r, 0).step === 'dig', r);
  /* the aimed cell: boots in a cell's top half aim at it, its bottom half at the one below */
  const open = digCellsNear(dig, C, C[0], C[1], 3000)[0];
  const [cx, cy] = digCellCentre(dig, C, open.c);
  const below = open.c + dig.cols;
  check('7b: the aimed cell is a half cell in front of your boots',
    digAheadCell(dig, C, cx, cy - 40) === open.c && digAheadCell(dig, C, cx, cy + 10) === below && digAheadCell(dig, C, cx, cy - dig.cellH / 2 - 10) === open.c);
  const base = { shovel: true, held: 0, free: FARM.SPOTS_FREE, next: null };
  const grass = plotChoice(dig, open.c, undefined, base);
  const noSh = plotChoice(dig, open.c, undefined, { ...base, shovel: false });
  const full = plotChoice(dig, open.c, undefined, { ...base, held: FARM.SPOTS_FREE });
  let closed = -1;
  for (let c = 0; c < digCells(dig); c++) if (!digBit(dig, c)) { closed = c; break; }
  check('7c: grass: Dig and the square with the shovel; Dig saying "shovel" and no square without; nothing with no plot to spare or a closed bit',
    grass && grass.step === 'dig' && grass.square && !grass.why && !grass.fill
    && noSh && noSh.step === 'dig' && noSh.why === 'shovel' && !noSh.square
    && full === null && plotChoice(dig, closed, undefined, base) === null && plotChoice(dig, -1, undefined, base) === null, { grass, noSh, full });
  const theirs = { c: open.c, s: 'tilled', mine: 0 };
  check('7d: another\'s plot: nothing at all', plotChoice(dig, open.c, theirs, { ...base, next: bedNext(theirs, 0) }) === null);
  const mineT = { c: open.c, s: 'tilled', mine: 1 }, mineP = { c: open.c, s: 'planted', crop: 'carrot', plantedAt: 0, readyAt: 100, water: 0, feed: 0, mine: 1 };
  const t = plotChoice(dig, open.c, mineT, { ...base, next: bedNext(mineT, 0) });
  const pl = plotChoice(dig, open.c, mineP, { ...base, next: bedNext(mineP, 0) });
  const rp = plotChoice(dig, open.c, r, { ...base, shovel: false, next: bedNext(r, 0) });
  check('7e: yours: its next step; Fill in only when not planted and with the shovel; a rough one without the shovel says so',
    t && t.step === 'plant' && t.fill && t.square && pl && pl.step === 'water' && !pl.fill && rp && rp.step === 'dig' && rp.why === 'shovel' && !rp.fill, { t, pl, rp });
  check('7f: a plot\'s number among yours, by its cell', plotOrdinal([40, 7, 99], 7) === 1 && plotOrdinal([40, 7, 99], 99) === 3 && plotOrdinal([], 5) === 1);
}

/* ── 8. v2.3.7007 (card FRM, sitting 82's jobs 1 and 2): the switch and the cap's count, read where the page
   decides.  A node suite cannot run the drawing or the game's step (Pixi, the page), so the lines are pinned: the
   step and the drawing ask `farmspots >= 1` (off: no square, no button, nothing drawn), the Feed & Seed's shovel
   row `farmspots >= 2` (TRAPS §9: a cap that grows gates by its count), and the renderer clears what it drew when
   the cap goes ── */
{
  const { readFileSync } = await import('node:fs');
  const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  const work = src('src/game/townWork.js'), draw = src('src/rendering/townPlots.js'), shop = src('src/ui/panels/buildings/FeedSeedPanel.jsx');
  const onFn = (work.match(/function townOn\(S\) \{[\s\S]*?\n\}/) || [''])[0];
  check('8a: the game\'s step asks the worker\'s farm and farmspots >= 1 (townOn), and every way in asks townOn',
    /return !!\(c && c\.farm && c\.farmspots >= 1\);/.test(onFn)
    && /if \(!onTown \|\| !townOn\(S\)\)/.test(work) && /!townOn\(S\)\) return -1;/.test(work), onFn);
  check('8b: the drawing is on only with farmspots >= 1, and off it clears what it drew and the square',
    /const on = !!\(caps && S\._serverCaps\.farmspots >= 1\);/.test(draw)
    && /if \(!on \|\| !W\.centre \|\| T\.long !== W\.long\) \{\s*if \(this\.drawn\.size\) this\._clear\(\);\s*this\._square\(null, null, -1\);/.test(draw));
  check('8c: the Feed & Seed\'s shovel row asks farmspots >= 2 (the count: 1 the plots, 2 the sale)',
    /const shovelOn = !!\(S\._serverCaps && S\._serverCaps\.farmspots >= 2\);/.test(shop));
}

/* ── 9. v2.3.7011 (card FRM): `?farmearly=1`, the moves made when the square shows -- OFF by default, and off
   the game is today's: nothing new is asked (the switch read where the step looks at its plot, the one call to
   warmTownTools behind it, farmToolsWanted unchanged) ── */
{
  const { readFileSync } = await import('node:fs');
  const { farmEarlyOn } = await import('../../src/game/farmTools.js');
  const at = (search, fn) => {
    const was = globalThis.location;
    globalThis.location = { search, href: 'http://x/' + search };
    try { return fn(); } finally { if (was === undefined) delete globalThis.location; else globalThis.location = was; }
  };
  check('9a: no address: off; ?farmearly=1: on; ?farmearly=0: off',
    at('', () => farmEarlyOn()) === false && at('?farmearly=1', () => farmEarlyOn()) === true && at('?farmearly=0', () => farmEarlyOn()) === false);
  const src = (p2) => readFileSync(new URL('../../' + p2, import.meta.url), 'utf8');
  const work = src('src/game/townWork.js'), trip = src('src/game/farmTrip.js'), tools = src('src/game/farmTools.js');
  const calls = (work.match(/warmTownTools\(/g) || []).length;
  check('9b: the one call to warmTownTools is behind the switch (townWork.js), where the plot is chosen',
    calls === 1 && /if \(ch && ch\.square && !S\._townTools && farmEarlyOn\(\)\) warmTownTools\(S\);/.test(work));
  /* by system, never a big file's path (tests-by-system): every file of every system, save the two it lives in */
  const { systemNames, findIn, readSystem } = await import('./lib/filesOf.mjs');
  const elsewhere = systemNames().flatMap((sy) => findIn(sy, /warmTownTools\s*\(|import[^;]*warmTownTools/)).filter((m) => !/src\/game\/(townWork|farmTrip)\.js$/.test(m.file)).map((m) => m.file + ':' + m.line);
  check('9c: nothing else makes the moves early (the step\'s hold and farmToolsWanted as they were)', elsewhere.length === 0
    && !/farmEarly/.test((tools.match(/export function farmToolsWanted[\s\S]*?\n\}/) || [''])[0])
    && /export function warmTownTools\(S\) \{\s*if \(!S \|\| S\._townTools\) return false;/.test(trip), elsewhere);
  /* 9d: the page's own work with the switch: the gear strips one at a time and the uploads one a task -- each
     behind farmEarlyOn(), the other branch the call as before (mp-heldsweep `dig`, BT_HS_QUERY=farmearly=1) */
  const er = [...readSystem('render').values()].join('\n'), fb = src('src/rendering/farmBake.js');
  check('9d: with the switch off the gear strips are asked at once and the uploads made in the run, as before',
    /export function farmGearAsk\(asks, inTurn\) \{\s*if \(farmEarlyOn\(\)\) \{ inTurn\.push\(\.\.\.asks\); return \[\]; \}\s*return asks\.map\(\(ask\) => ask\(\)\)\.filter\(Boolean\);/.test(fb)
    && /if \(!inTurn\.length\) return \[\];/.test(fb)
    && /jobs\.push\(\.\.\.farmGearAsk\(FARM_GEAR\.map/.test(er)
    && /if \(farmEarlyOn\(\)\) _uploadSoon\(keep\); else keep\(\);/.test(fb)
    && /frames\[a\] = \(cv \|\| !farmEarlyOn\(\)\) \? this\._gpuOnly\(arr\) : arr;/.test(er));
}

console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed');
process.exit(failed ? 1 : 0);
