/* ═══ v2.3.7060: THE STALL TOWN, A PREVIEW (card STL; src/game/stallTown.js) ═══
 *
 * The owner, about 14:47 UTC 2026-12-02, "Yes" to a preview of a small
 * BroTown of vendor stalls on its own address (`?stalltown`), the live game
 * unchanged.  This suite plays the page's rule and the service radii (it imports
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
import { fitCounterLabel } from '../../src/data/marketViews.js';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';   /* v2.3.7163: the page read by system, never by a big file's path */

let passed = 0, failed = 0;
function ok(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}
const ROOT = new URL('../../', import.meta.url);
const src = (p) => readFileSync(new URL(p, ROOT), 'utf8');

// v2.3.7128: The shared plate renderer sets its zoom before the market
// positions each label. Reuse a display through zoom and text changes.
{
  const pill = { y: 36, scale: { set(s) { this.x = s; } } };
  const d = { _namePill: pill, _pillName: { width: 55 }, _pillKey: 'Mayor Bro' };
  const npc = { name: d._pillKey, x: 0, y: 0 };
  for (const worldScale of [0.474, 1.4, 0.55]) {
    d._pillZoom = 1 / worldScale;
    pill.scale.set(d._pillZoom);
    fitCounterLabel(d, npc, {});
    ok('a short name keeps its CSS size at ' + worldScale, Math.abs(pill.scale.x * worldScale - 1) < 1e-6);
  }
  d._pillKey = npc.name = 'Woodworker Bro';
  d._pillName.width = 105;
  d._pillZoom = 2;
  fitCounterLabel(d, npc, {});
  ok('the wider north row leaves long names at full size', pill.scale.x === 2);
  d._pillKey = npc.name = 'Old Man Reel';
  d._pillName.width = 100;
  for (const zoom of [d._pillZoom, 1, 2.2]) {
    d._pillZoom = zoom;
    pill.scale.set(zoom);
    fitCounterLabel(d, npc, {});
    ok('a long name fits the gutter after a text or zoom change at ' + zoom,
      pill.scale.x === Math.min(zoom, 174 / 118));
  }
  fitCounterLabel(d, npc, { player: { x: 0, y: 50 } });
  ok('a player under a name moves it above the figure', pill.y < 0);
  fitCounterLabel(d, npc, {});
  ok('the label returns under the feet', pill.y === 36);
  d._pillKey = npc.name = 'Chef Blaze';
  d._pillName.width = 74;
  const view = { camera: { x: -20 }, _viewW: 760 };
  fitCounterLabel(d, npc, view);
  ok('the full name clears the left edge', pill.x + 20 >= 46 * pill.scale.x);
  d._pillKey = npc.name = 'Sheriff Buck';
  view.camera.x = -740;
  fitCounterLabel(d, npc, view);
  ok('the full name clears the right edge', 740 + pill.x + 46 * pill.scale.x <= 760);
  view.camera.x = -380;
  fitCounterLabel(d, npc, view);
  ok('the name centres again away from the edge', pill.x === 0);
  d.y = 0;
  d._stall = { y: 167, height: 149, parent: {} };
  fitCounterLabel(d, npc, view);
  ok('an awning in a separate front layer cannot hide the name', pill.y < 0);
  d.parent = d._stall.parent;
  fitCounterLabel(d, npc, view);
  ok('the plate returns when the player passes the awning', pill.y === 36);
}

// At the quest walk-up point Diego's torso and the store's Enter button
// must be separate targets. Use the same 34px approach as the real clicks.
{
  const prompt = src('src/ui/doorPrompt.js');
  const lift = new Function(prompt.slice(prompt.indexOf('function stallPromptLift'), prompt.indexOf('function placeOverHeadNow')) + '\nreturn stallPromptLift;')();
  for (const scale of [0.474, 0.8, 1, 1.4]) {
    const state = { _nearNpc: { stall: true, y: 100 }, player: { y: 134 }, _worldScaleY: scale };
    const edge = 52 + lift(state);
    ok('the stall prompt clears the talk point and torso at ' + scale,
      prompt.includes('Math.min(stallPromptLift(S)') && edge >= 34 * scale + Math.max(26, 30 * scale) + 23.99);
    state._nearNpc.stall = false;
    ok('regular doors keep their placement at ' + scale, lift(state) === 0);
  }
}

const ST = await import(new URL('src/game/stallTown.js', ROOT).href);
const WD = await import(new URL('src/data/wheelBuildingDoors.js', ROOT).href);
const PL = await import(new URL('public/tools/world/plan.js', ROOT).href);
const { planFeatures } = await import(new URL('public/tools/world/core/layout.js', ROOT).href);
const { mayorSpot } = await import(new URL('public/tools/world/core/placing.js', ROOT).href);

const C = { x: 5000, y: 7000 };
const spots = ST.stallSpots(C);
ok('the Mayor keeps his normal spawn point below the phone HUD',
  spots.get('Mayor Bro')?.x === C.x && spots.get('Mayor Bro')?.y === C.y);
const names = WD.WHEEL_TOWNSFOLK.map((f) => f.name).concat(['Mayor Bro']);

/* ── 1 ── */
ok('1. all 21 townsfolk (WHEEL_TOWNSFOLK\'s 20 and the Mayor) have a place, and nobody else',
  names.length === 21 && spots.size === 21 && names.every((n) => spots.has(n)), { size: spots.size, missing: names.filter((n) => !spots.has(n)) });
const listed = ST.STALL_ROWS.flat().filter(Boolean);
/* v2.3.7164 (card ART, part 14): the keepers of the buildings and tents at
   the market's edge are not in the rows (STALL_EDGE) */
const edgeKeepers = ST.STALL_EDGE.map((e) => e.keeper).filter((n) => n !== 'Mayor Bro');
ok('1. each has ONE place (no name twice in the rows, none both in the rows and at the edge): fifteen in the rows, five at the market\'s edge, the Mayor in neither',
  listed.length === 15 && new Set(listed).size === 15 && !listed.includes('Mayor Bro') && edgeKeepers.length === 5
    && edgeKeepers.every((n) => !listed.includes(n)) && listed.concat(edgeKeepers).length === 20, { listed, edgeKeepers });
/* v2.3.7163 (card ART, part 13): the owner's split (ART-REMAKE-PLAN 13b):
   the five who keep no building stand free in the square, with no stall */
const keepers = Object.keys(ST.STALL_DOORS).map((id) => ST.STALL_DOORS[id].keeper);
ok('1. the five who keep no building (STALL_FREE) are townsfolk in the rows, keep no plot\'s door, and have no stall',
  ST.STALL_FREE.length === 5 && ST.STALL_FREE.every((n) => listed.includes(n) && !keepers.includes(n) && !ST.hasStall(n))
    && !ST.stallFeet(C).some((s) => ST.STALL_FREE.includes(s.name)), ST.STALL_FREE);
ok('1. ...so sixteen pictures, each of a plot\'s keeper: ten stalls, and the four buildings and two tents (the Mayor\'s the Town Hall)',
  ST.stallFeet(C).length === 16 && ST.stallFeet(C).every((s) => keepers.includes(s.name) && ST.hasStall(s.name))
    && ST.stallFeet(C).filter((s) => !(ST.STALL_ART[s.name] && ST.STALL_ART[s.name].sheet)).length === 10
    && ST.hasStall('Mayor Bro') && !ST.hasStall(''), ST.stallFeet(C).map((s) => s.name));
ok('1. each picture stands behind (north of) its townsperson, by its `back`',
  ST.stallFeet(C).every((s) => { const at = spots.get(s.name), own = ST.STALL_ART[s.name]; return at.x === s.x && at.y - s.y === (own ? own.back : ST.STALL_PICTURE.back) && s.y < at.y; }));

/* ── 2 ── */
const pts = [...spots.entries()];
let nearest = Infinity, pair = null;
for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
  const d = Math.hypot(pts[i][1].x - pts[j][1].x, pts[i][1].y - pts[j][1].y);
  if (d < nearest) { nearest = d; pair = [pts[i][0], pts[j][0]]; }
}
const PHONE_SCALE = 0.474;
const TAP_APART = 88 / PHONE_SCALE;   /* two tap circles, game px, at the upright phone's measured scale */
ok(`2. no two closer than two tap circles (${Math.round(TAP_APART)} game px): the nearest two ${Math.round(nearest)} apart (${pair})`, nearest >= TAP_APART, { nearest, pair });
const wide = Math.max(...pts.filter(([n]) => !edgeKeepers.includes(n)).map(([, p]) => Math.abs(p.x - C.x)));
ok(`2. the market (all but the five at its edge) inside an upright phone's 822 game px across with a figure to spare (the outermost ${wide} from the middle, under 411 - 60)`, wide <= 411 - 60, wide);
ok('2. the Mayor is in the square\'s open middle: nobody within two tap circles of him',
  pts.every(([n, p]) => n === 'Mayor Bro' || Math.hypot(p.x - spots.get('Mayor Bro').x, p.y - spots.get('Mayor Bro').y) >= TAP_APART));

/* ── 3 ── */
const doors = ST.stallDoors(C);
// When a Bro stands just south of a counter, his boots still belong
// to that counter. The town board has no door prompt at the Mayor.
const counters = doors.filter(d => d.id !== 'townhall');
for (const d of counters) {
  const clear = [0, 34, 52].every(down => {
    const reach = 52 + down;
    return reach < WD.WHEEL_DOOR_REACH && counters.every(other =>
      other === d || Math.hypot(other.x - d.x, other.y - d.y - reach) > reach);
  });
  ok('3. a south approach keeps its own door at ' + d.id, clear);
}
// A door checks the boots, but talking checks the player centre. The
// door prompt sits over the player's head and can intercept a click.
for (const name of ST.STALL_FREE) {
  const npc = spots.get(name);
  const gap = Math.min(...doors.map(d => Math.hypot(d.x - npc.x, d.y - (npc.y + 52))));
  ok('3. no door prompt within the 90px talk area around ' + name,
    gap > WD.WHEEL_DOOR_REACH + 90, { gap });
}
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
   the original town's door and offset when paintedworld=0, never both */
const SP = await import(new URL('src/game/stallTownPage.js', ROOT).href);
const ace = WD.WHEEL_TOWNSFOLK.find((f) => f.name === 'Ace');
const den = { id: ace.door, x: 100, y: 200 };
ok('6. the page: in the stall town a townsperson stands at his stall and the Mayor in the square; outside it at his door and offset, the Mayor where the worker said',
  SP.folkSpotAt(ace, [den], C, true).x === spots.get('Ace').x && SP.folkSpotAt(ace, [den], C, true).y === spots.get('Ace').y
    && SP.folkSpotAt(ace, [den], C, false).x === 100 + ace.dx && SP.folkSpotAt(ace, [den], C, false).y === 200 + ace.dy
    && SP.folkSpotAt(ace, [], C, false) === null && SP.folkSpotAt(ace, [den], null, true) === null
    && SP.stallMayorAt(C, true).y === spots.get('Mayor Bro').y && SP.stallMayorAt(C, false) === C && SP.stallMayorAt(null, true) === null
    && SP.stallTownOn() === true && SP.folkSpotAt(ace, [den], C).x === spots.get('Ace').x);
const { paintedWorldOn } = await import(new URL('src/game/paintedWorld.js', ROOT).href);
const { readerFor } = await import(new URL('src/game/switches.js', ROOT).href);
ok('6. the normal map opens the painted market, with an explicit way back to original doors',
  paintedWorldOn(readerFor('')) && paintedWorldOn(readerFor('?trial=wheel&paintedworld'))
    && !paintedWorldOn(readerFor('?paintedworld=0'))
    && SP.folkSpotAt(ace, [den], C, paintedWorldOn(readerFor('?trial=wheel&paintedworld=0'))).x === 100 + ace.dx);
ok('6. the page: a stall behind a keeper in the stall town only, never behind the five who keep no building (BroTown.jsx asks folkHasStall, for the townsfolk and the Mayor)',
  SP.folkHasStall('Ace', true) === true && SP.folkHasStall('Ace', false) === false && SP.folkHasStall('Bean', true) === false
    && SP.folkHasStall('Mayor Bro', true) === true
    && findIn('ui', /stall: folkHasStall\(f\.name\)/).length === 1 && findIn('ui', /stall: folkHasStall\(npc\.name\)/).length === 1);
/* v2.3.7064: hiding the placeholder architecture changes only paint. Every
   keeper still occupies the very same service door, including preview art. */
const hidden = ST.STALL_EDGE.map((e) => e.keeper);
ok('6. live market hides every exterior building/tent but no NPC or service door',
  hidden.every((name) => !SP.folkShowsStructure(name) && SP.folkShowsStructure(name, false) && spots.has(name))
    && SP.folkShowsStructure('Blacksmith Bro') && ST.stallDoors(C).some((d) => d.id === 'bank')
    && SP.folkHasStall('Sterling', true));
const { groundArtProfile, gradeGroundPixels, WATER_SWATCHES } = await import(new URL('public/tools/world/core/ground.js', ROOT).href);
const dirt = groundArtProfile('plaza'), grass = groundArtProfile('commons');
ok('6. square reuses the packed ground painting; grass is finer and less saturated; liquids and decking keep their own palette',
  dirt.source === 'street' && dirt.x === 1 && dirt.light > 0 && grass.y > grass.x && grass.sat < 1
    && [...WATER_SWATCHES, 'lava', 'boardwalk'].every((id) => groundArtProfile(id) === null));
const pixels = new Uint8ClampedArray([30, 170, 20, 255, 30, 170, 20, 255, 1, 2, 3, 0]);
gradeGroundPixels(pixels, grass);
ok('6. ground colour map lowers contrast and preserves original alpha and repeated palette entries',
  pixels[1] - pixels[2] < 150 && pixels[3] === 255 && pixels.slice(0, 4).every((v, i) => v === pixels[i + 4]) && pixels[8] === 1 && pixels[11] === 0);
const day = src('src/game/townsfolkDay.js');
ok('6. ...and their day\'s walk is off there: folkWalkWanted is false in the stall town (they stand still)',
  /const _off = sw\('folkwalk'\) \|\| stallTownOn\(\);/.test(day) && /export function folkWalkWanted\(\) \{ return !_off; \}/.test(day));

const pre = src('src/rendering/preloadAnimations.js'), art = src('src/rendering/stallArt.js');
ok('the stall\'s picture loads behind the loading screen (a group of preloadWorldAnimations), in the stall town only',
  /\n\s*stallArt: loadStallArt\(\),/.test(pre) && /import \{ loadStallArt \} from '\.\/stallArt\.js'/.test(pre) && /if \(!stallTownOn\(\)\) return Promise\.resolve\(null\);/.test(art) && /loadSetLater\(/.test(art));

/* ── 7. v2.3.7164 (card ART, part 14): the four buildings and two tents at the market's edge ── */
const E = ST.STALL_EDGE;
const SPLIT = { townhall: ['building', 'Town Hall'], saloon: ['building', 'Saloon'], bank: ['building', 'Bank'], hotel: ['building', 'Hotel'], guildhall: ['tent', 'Guild Hall'], gambling: ['tent', 'Gambling Den'] };
ok('7. the owner\'s split: four buildings (the Town Hall, the Tavern -- the Saloon\'s plot --, the Bank, the Hotel) and two tents (the Guild Hall, the Gambling Den), each kept by its plot\'s keeper',
  E.length === 6 && E.every((e) => SPLIT[e.door] && SPLIT[e.door][0] === e.kind && ST.STALL_DOORS[e.door] && ST.STALL_DOORS[e.door].keeper === e.keeper && ST.STALL_DOORS[e.door].name === SPLIT[e.door][1])
    && new Set(E.map((e) => e.door)).size === 6 && E.filter((e) => e.kind === 'building').length === 4, E.map((e) => [e.door, e.kind, e.keeper]));
const sheets = E.map((e) => {
  const page = /^\/world\/objects\/buildings-\d+\.png$/.test(e.src) ? 'public' + e.src : null;
  const j = page ? JSON.parse(src(page.replace(/\.png$/, '.json'))) : null, f = j && j.frames && j.frames[e.frame];
  return { e, f: f && f.frame, scale: j ? +j.meta.scale : 0, png: !!page && src(page).length > 0 && j.meta.image === page.split('/').pop() };
});
ok('7. each drawn from today\'s building (its sheet holds its frame), at its width in game px (the frame over the sheet\'s 2 picture px a game px)',
  sheets.every((q) => q.png && q.f && q.f.x === 0 && q.f.y === 0 && q.scale === 2 && q.e.w === q.f.w / q.scale && q.e.frame === q.e.door + '-1'),
  sheets.map((q) => [q.e.frame, q.f, q.scale, q.e.w]));
ok('7. each its keeper\'s own picture, read as colour numbers (a sheet page: stall=1, paletteLoad.js), its foot at `at` from the square\'s middle',
  E.every((e) => { const a = ST.STALL_ART[e.keeper], f = ST.stallFeet(C).find((s) => s.name === e.keeper); return a && a.sheet && a.key === e.frame && f && f.x === C.x + e.at[0] && f.y === C.y + e.at[1]; })
    && /\[\?&\]stall=1\(&\|\$\)/.test(src('src/rendering/paletteLoad.js')) && /'stall=1'/.test(src('src/rendering/stallArt.js')));
ok('7. the Mayor stays in the square\'s middle, the Town Hall straight north of him beyond the market; the others stand at their doors',
  E[0].keeper === 'Mayor Bro' && E[0].at[0] === ST.STALL_MAYOR[0] && spots.get('Mayor Bro').y === C.y + ST.STALL_MAYOR[1]
    && E.slice(1).every((e) => { const p = spots.get(e.keeper); return p.x === C.x + e.at[0] && p.y === C.y + e.at[1] + ST.STALL_EDGE_DOOR; }));
/* the pictures' boxes (game px: `w` wide, the frame's height over the scale,
   standing on the foot), and the market's own: the stalls and the figures */
const boxes = sheets.map((q) => ({ n: q.e.frame, x0: C.x + q.e.at[0] - q.e.w / 2, x1: C.x + q.e.at[0] + q.e.w / 2, y0: C.y + q.e.at[1] - q.f.h / q.scale, y1: C.y + q.e.at[1] }));
const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const market = [];
for (const [n, p] of spots) {
  if (edgeKeepers.includes(n)) continue;
  market.push({ n, x0: p.x - 80, x1: p.x + 80, y0: p.y - 140, y1: p.y + 60 });   /* a stall (150 x 112 behind him) or a figure, and his name plate */
}
const clash = [];
for (let i = 0; i < boxes.length; i++) {
  for (let j = i + 1; j < boxes.length; j++) if (meet(boxes[i], boxes[j])) clash.push([boxes[i].n, boxes[j].n]);
  for (const m of market) if (meet(boxes[i], m)) clash.push([boxes[i].n, m.n]);
  for (const k of edgeKeepers) {   /* a keeper and his plate, never under another picture drawn in front of him (a lower foot) */
    const p = spots.get(k), fig = { x0: p.x - 30, x1: p.x + 30, y0: p.y - 95, y1: p.y + 60 };
    if (boxes[i].y1 > p.y && meet(boxes[i], fig)) clash.push([boxes[i].n, k]);
  }
}
ok('7. no picture over another, over the market, or over a keeper in front of it', clash.length === 0, clash);

// The server's harvestable trees are separate from the ground worker's
// props. A tap can land anywhere on the drawn tree plus 44 CSS px. Keep
// that whole target clear of every NPC's 44px circle centred 26 CSS px
// above the feet (BroTown npcAtCss and _harvestNodeAtCss).
const { treeGeom } = await import('../../src/game/tierTrees.js');
const { oreGeom } = await import('../../src/game/tierOre.js');
const { WHEEL_SIZES, wheelTable } = await import('../src/wheeltables.js');
for (const size of WHEEL_SIZES) {
  const { WHEEL_CENTRE: [x, y], WHEEL_NODES } = wheelTable(size);
  const people = ST.stallSpots({ x, y });
  const blocked = [];
  for (const [id, [kind, nx, ny, gatherLvl]] of WHEEL_NODES.commons.entries()) {
    const node = { x: nx, y: ny, gatherLvl };
    const box = kind === 't' ? treeGeom(node) : kind === 'o' ? oreGeom(node)
      : { left: nx - 53, right: nx + 53, top: ny - 66, bottom: ny + 66 }; // fishing spot
    for (const [name, at] of people) {
      const torso = at.y - 26 / PHONE_SCALE;
      const dx = Math.max(box.left - at.x, at.x - box.right, 0);
      const dy = Math.max(box.top - torso, torso - box.bottom, 0);
      if (Math.hypot(dx, dy) < TAP_APART) blocked.push([name, 'wn-commons-' + id]);
    }
  }
  ok('7. no resource overlaps an NPC tap target on the ' + size + 'x Wheel', !blocked.length, blocked);
}

// Opening a vault can succeed anywhere. Transfers and hotel rest check
// the player's centre against fixed server coordinates. Check the entire
// Enter circle in both rooms, including the offset from boots to centre.
const { bankMethods } = await import('../src/bank.js');
const { restMethods } = await import('../src/rest.js');
for (const centre of [21504, 87168]) {
  const room = { _wheelT: () => ({ WHEEL_CENTRE: [centre, centre] }) };
  const entries = ST.stallDoors({ x: centre, y: centre });
  for (const id of ['bank', 'hotel']) {
    const at = entries.find(d => d.id === id);
    const allowed = ps => id === 'bank' ? bankMethods._bankPlaceOk.call(room, ps)
      : restMethods._restPlaceOk.call(room, ps, id);
    let fits = !!at;
    for (const lift of [0, 52, 96]) for (let i = 0; i < 360 && fits; i++) {
      const a = i * Math.PI / 180;
      fits = allowed({ z: 'wheel', x: at.x + Math.cos(a) * WD.WHEEL_DOOR_REACH,
        y: at.y + Math.sin(a) * WD.WHEEL_DOOR_REACH - lift });
    }
    ok('8. ' + id + ' approach inside the server service radius on Wheel ' + centre, fits);
    ok('8. ' + id + ' still refuses remote use', !allowed({ z: 'wheel', x: centre, y: centre }));
  }
}

// The Worker accepts the start in a small disc, then judges each segment
// against its ordered flags. Exercise the real handlers from Lil Bro's feet.
const { raceMethods } = await import('../src/race.js');
for (const centre of [21504, 87168]) {
  const at = ST.stallSpots({ x: centre, y: centre }).get('Lil Bro');
  const ps = { z: 'wheel', ...at, _quests: { race_1: 'active' } };
  let credit = '';
  const room = { ...raceMethods, _wheelT: () => ({ WHEEL_CENTRE: [centre, centre] }),
    playerState: { runner: ps }, _raceSend() {},
    _creditQuestObjective(_, task) { credit = task; } };
  const state = room._handleRaceStart({ id: 'runner' });
  ok('9. race starts at Lil Bro on Wheel ' + centre, !!state);
  if (!state) continue;
  ps._race.t0 = Date.now() - 1;
  let result;
  for (const [x, y] of state.flags) {
    const { x: fromX, y: fromY } = ps;
    ps.x = x;
    ps.y = y;
    result = room._raceOnMove('runner', ps, fromX, fromY);
  }
  ok('9. the ordered flags credit a completed lap', result?.won === true && credit === 'race');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
