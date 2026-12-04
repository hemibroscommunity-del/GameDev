/* ═══ v2.3.7060: THE STALL TOWN, A PREVIEW (card STL; src/game/stallTown.js) ═══
 *
 * The owner, about 14:47 UTC 2026-12-02, "Yes" to a preview of a small
 * BroTown of vendor stalls on its own address (`?stalltown`), the live game
 * unchanged.  This suite plays the page's rule (no worker code: it imports
 * src/game/stallTown.js, src/data/wheelBuildingDoors.js and the plan):
 *
 *   1. every townsperson of WHEEL_TOWNSFOLK and Mayor Bro has ONE place, and
 *      nobody else; fifteen stalls (v2.3.7163: the five who keep no building
 *      stand free, STALL_FREE), the Mayor's none;
 *   2. no two stand closer than two tap circles (88 CSS px, 186 game px at
 *      the upright phone's 0.474 CSS px a game px, as mp-stalltown measured
 *      it: BroTown.jsx npcAtCss), and every one stands inside an upright
 *      phone's 822 game px across, with a figure to spare;
 *   3. each plot's door is the stall of the one who keeps it: every plot of
 *      the live town (and only those) has one, named as the plan names it,
 *      at its keeper's feet (WHEEL_KEEPERS where he is one); no two plots
 *      share a door;
 *   4. the plan: `?stalltown` is the stall town (no plot on any street, the
 *      square's middle no building's, the short Wheel), the address's word
 *      whole only; the standard plan, PLAIN and PLAN5 carry no `stalls` and
 *      their towns are as they were; the Mayor's spot is the square's middle;
 *   5. nothing without a centre;
 *   6. the page's side: the stall town's places or the live town's, and the
 *      day's walk off in the stall town; the stall's picture behind the
 *      loading screen.
 *
 * Break proof, tried by hand in a scratch copy, 2026-12-02 (each red):
 * STALL_COL 190 -> 170: FAIL 2; 'Bean' dropped from STALL_ROWS: FAIL 1;
 * STALL_DOORS bank -> 'Slim': FAIL 3; plan.js `town.lots = {}` taken out:
 * FAIL 4; placing.js's `stalls` branch taken out: FAIL 4 (the Mayor at the
 * hall's steps); plan.js's `if (stalls)` dropped (every plan the stall
 * town's): FAIL 3, 4; townsfolkDay.js's `|| stallTownOn()` dropped: FAIL 6;
 * stallTownPage.js folkSpotAt's stall line dropped: FAIL 6; the stall's
 * group dropped from preloadWorldAnimations: FAIL (the preload check).
 * (`stalltown` dropped from wheelSize.js: test-world-core's mirror check.)
 */
import { readFileSync } from 'node:fs';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';   /* v2.3.7163: the page read by system, never by a big file's path */

let passed = 0, failed = 0;
function ok(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}
const ROOT = new URL('../../', import.meta.url);
const src = (p) => readFileSync(new URL(p, ROOT), 'utf8');

const ST = await import(new URL('src/game/stallTown.js', ROOT).href);
const WD = await import(new URL('src/data/wheelBuildingDoors.js', ROOT).href);
const PL = await import(new URL('public/tools/world/plan.js', ROOT).href);
const { planFeatures } = await import(new URL('public/tools/world/core/layout.js', ROOT).href);
const { mayorSpot } = await import(new URL('public/tools/world/core/placing.js', ROOT).href);

const C = { x: 5000, y: 7000 };
const spots = ST.stallSpots(C);
const names = WD.WHEEL_TOWNSFOLK.map((f) => f.name).concat(['Mayor Bro']);

/* ── 1 ── */
ok('1. all 21 townsfolk (WHEEL_TOWNSFOLK\'s 20 and the Mayor) have a place, and nobody else',
  names.length === 21 && spots.size === 21 && names.every((n) => spots.has(n)), { size: spots.size, missing: names.filter((n) => !spots.has(n)) });
const listed = ST.STALL_ROWS.flat().filter(Boolean);
ok('1. each has ONE place in the rows (no name twice), twenty in the rows, the Mayor in none',
  listed.length === 20 && new Set(listed).size === 20 && !listed.includes('Mayor Bro'), listed);
/* v2.3.7163 (card ART, part 13): the owner's split (ART-REMAKE-PLAN 13b):
   the five who keep no building stand free in the square, with no stall */
const keepers = Object.keys(ST.STALL_DOORS).map((id) => ST.STALL_DOORS[id].keeper);
ok('1. the five who keep no building (STALL_FREE) are townsfolk in the rows, keep no plot\'s door, and have no stall',
  ST.STALL_FREE.length === 5 && ST.STALL_FREE.every((n) => listed.includes(n) && !keepers.includes(n) && !ST.hasStall(n))
    && !ST.stallFeet(C).some((s) => ST.STALL_FREE.includes(s.name)), ST.STALL_FREE);
ok('1. ...so fifteen stalls, each of a plot\'s keeper, and the Mayor at none (he keeps the Town Hall from the square\'s middle)',
  ST.stallFeet(C).length === 15 && ST.stallFeet(C).every((s) => keepers.includes(s.name) && ST.hasStall(s.name))
    && !ST.stallFeet(C).some((s) => s.name === 'Mayor Bro') && !ST.hasStall('Mayor Bro') && !ST.hasStall(''), ST.stallFeet(C).map((s) => s.name));
ok('1. a stall stands behind (north of) its townsperson, by its picture\'s `back`',
  ST.stallFeet(C).every((s) => { const at = spots.get(s.name); return at.x === s.x && at.y - s.y === ST.STALL_PICTURE.back && s.y < at.y; }));

/* ── 2 ── */
const pts = [...spots.entries()];
let nearest = Infinity, pair = null;
for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
  const d = Math.hypot(pts[i][1].x - pts[j][1].x, pts[i][1].y - pts[j][1].y);
  if (d < nearest) { nearest = d; pair = [pts[i][0], pts[j][0]]; }
}
const TAP_APART = 88 / 0.474;   /* two tap circles, game px, at the upright phone's measured scale */
ok(`2. no two closer than two tap circles (${Math.round(TAP_APART)} game px): the nearest two ${Math.round(nearest)} apart (${pair})`, nearest >= TAP_APART, { nearest, pair });
const wide = Math.max(...pts.map(([, p]) => Math.abs(p.x - C.x)));
ok(`2. all inside an upright phone's 822 game px across with a figure to spare (the outermost ${wide} from the middle, under 411 - 60)`, wide <= 411 - 60, wide);
ok('2. the Mayor is in the square\'s open middle: nobody within two tap circles of him',
  pts.every(([n, p]) => n === 'Mayor Bro' || Math.hypot(p.x - spots.get('Mayor Bro').x, p.y - spots.get('Mayor Bro').y) >= TAP_APART));

/* ── 3 ── */
const doors = ST.stallDoors(C);
const town = PL.PLAN.town;
const plots = [];
for (const arm of Object.keys(town.lots)) for (const side of Object.keys(town.lots[arm])) for (const l of town.lots[arm][side]) plots.push(l);
plots.push(town.hallLot);
ok('3. every plot of the live town has its door in the stall town, and only those',
  doors.length === plots.length && plots.every((l) => doors.some((d) => d.id === l.id)), { doors: doors.map((d) => d.id), plots: plots.map((l) => l.id) });
ok('3. each door named as the plan names its plot (the Enter button\'s words)',
  doors.every((d) => { const l = plots.find((p) => p.id === d.id); return l && l.name === d.name; }), doors.map((d) => [d.id, d.name]));
ok('3. each door at its keeper\'s feet; the keepers of WHEEL_KEEPERS at their own plots',
  doors.every((d) => { const k = ST.STALL_DOORS[d.id].keeper, at = spots.get(k); return at && at.x === d.x && at.y === d.y; })
    && Object.keys(WD.WHEEL_KEEPERS).every((n) => ST.STALL_DOORS[WD.WHEEL_KEEPERS[n]] && ST.STALL_DOORS[WD.WHEEL_KEEPERS[n]].keeper === n));
ok('3. no two plots share a door', new Set(doors.map((d) => d.x + ',' + d.y)).size === doors.length);

/* ── 4 ── */
const P = PL.planFor('?stalltown');
ok('4. `?stalltown` is the stall town: no plot on any street, the square\'s middle no building\'s, the short Wheel at either size',
  P.town.stalls === true && Object.keys(P.town.lots).length === 0 && P.town.hallLot.id === 'stallsquare' && PL.planFor('?stalltown', 5) === P
    && P.wheel.tierZones === PL.PLAN.wheel.tierZones && PL.wheelPreview('?stalltown') && PL.wheelPreview('?trial=wheel&stalltown&x=1'));
ok('4. the word whole only: `?stalltownx` and `?xstalltown` are the standard plan',
  PL.planFor('?stalltownx') === PL.PLAN && PL.planFor('?xstalltown') === PL.PLAN && !PL.wheelPreview('?stalltownx'));
ok('4. the standard plan, PLAIN and PLAN5 are untouched (no `stalls`, their own lots and hall)',
  [PL.PLAN, PL.PLAIN, PL.PLAN5].every((Q) => !('stalls' in Q.town) && Q.town.hallLot.id === 'townhall' && Object.keys(Q.town.lots).length === 4)
    && PL.planFor('') === PL.PLAN);
const F = planFeatures(P);
const view = { lots: F.lots, x0: F.x0, y0: F.y0 };
const m = mayorSpot(P, view), hall = F.lots.find((l) => l.id === 'stallsquare');
ok('4. in the stall town the Mayor\'s spot (the market\'s middle) is the square\'s middle, and no plot of the town stands',
  !!m && !!hall && m.x === ((hall.x0 + hall.x1) / 2 - F.x0) * P.worldPxPerArtPx && m.y === ((hall.y0 + hall.y1) / 2 - F.y0) * P.worldPxPerArtPx
    && F.lots.filter((l) => l.town).length === 1, { m, hall });
const F0 = planFeatures(PL.PLAN), m0 = mayorSpot(PL.PLAN, { lots: F0.lots, x0: F0.x0, y0: F0.y0 }), th = F0.lots.find((l) => l.id === 'townhall');
ok('4. ...and in the live town still beside the Town Hall\'s steps (east of its foot)', !!m0 && m0.x > (th.foot.x - F0.x0) * PL.PLAN.worldPxPerArtPx, m0);

/* ── 5 ── */
ok('5. nothing without a centre', ST.stallSpots(null).size === 0 && ST.stallFeet(undefined).length === 0 && ST.stallDoors({ x: NaN, y: 0 }).length === 0);

/* the page's side (src/game/stallTownPage.js): the stall town's places, or
   the live town's door and offset, never both */
const SP = await import(new URL('src/game/stallTownPage.js', ROOT).href);
const ace = WD.WHEEL_TOWNSFOLK.find((f) => f.name === 'Ace');
const den = { id: ace.door, x: 100, y: 200 };
ok('6. the page: in the stall town a townsperson stands at his stall and the Mayor in the square; outside it at his door and offset, the Mayor where the worker said',
  SP.folkSpotAt(ace, [den], C, true).x === spots.get('Ace').x && SP.folkSpotAt(ace, [den], C, true).y === spots.get('Ace').y
    && SP.folkSpotAt(ace, [den], C, false).x === 100 + ace.dx && SP.folkSpotAt(ace, [den], C, false).y === 200 + ace.dy
    && SP.folkSpotAt(ace, [], C, false) === null && SP.folkSpotAt(ace, [den], null, true) === null
    && SP.stallMayorAt(C, true).y === spots.get('Mayor Bro').y && SP.stallMayorAt(C, false) === C && SP.stallMayorAt(null, true) === null
    && SP.stallTownOn() === false);
ok('6. the page: a stall behind a keeper in the stall town only, never behind the five who keep no building (BroTown.jsx asks folkHasStall)',
  SP.folkHasStall('Ace', true) === true && SP.folkHasStall('Ace', false) === false && SP.folkHasStall('Bean', true) === false
    && findIn('ui', /stall: folkHasStall\(f\.name\)/).length === 1);
const day = src('src/game/townsfolkDay.js');
ok('6. ...and their day\'s walk is off there: folkWalkWanted is false in the stall town (they stand still)',
  /const _off = sw\('folkwalk'\) \|\| stallTownOn\(\);/.test(day) && /export function folkWalkWanted\(\) \{ return !_off; \}/.test(day));

const pre = src('src/rendering/preloadAnimations.js'), art = src('src/rendering/stallArt.js');
ok('the stall\'s picture loads behind the loading screen (a group of preloadWorldAnimations), in the stall town only',
  /\n\s*stallArt: loadStallArt\(\),/.test(pre) && /import \{ loadStallArt \} from '\.\/stallArt\.js'/.test(pre) && /if \(!stallTownOn\(\)\) return Promise\.resolve\(null\);/.test(art) && /loadSetLater\(/.test(art));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
