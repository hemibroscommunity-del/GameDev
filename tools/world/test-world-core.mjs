/* ═══ v2.3.2931: WORLD BUILDER CORE — zero-dependency Node suite ═══
 *
 * The pure modules under public/tools/world/core, without a browser:
 *
 *   grid      names, rectangles, the overlap arithmetic, the frame and the
 *             active area, which square a tap means
 *   growth    widening the active area changes NOTHING under a square that
 *             is already in it -- the owner's "how would I expand later?"
 *   layout    the blueprint is DETERMINISTIC (the owner paints on a phone and
 *             a desktop; both must build the same world) and has the shape
 *             the plan promises: sea round the island, Brotown's square and
 *             plots in the middle, every region on land, a road into every
 *             landmark, the river from the glacier to the sea with a bridge
 *             where the West Road crosses it, the railway into the Great
 *             Cave and the Foundry Dome
 *   prompt    each square's prompt says what the template shows: its
 *             region's band, the border between regions, the streets, which
 *             edges roads and the river cross, the style key
 *   ground    (v2.3.2937) the swatch catalog, which swatch covers each cell,
 *             and the compositor: deterministic, tile-true, and seamless
 *             between chunks composed apart
 *   maxflow   the min cut is optimal -- checked against brute force
 *   fuse      squares damaged the way a regenerated picture is (zoom, shift,
 *             colour cast, re-invented texture) are put back where they
 *             belong and join cleanly; a picture that ignores its template
 *             grades "bad"
 *   seamless  (v2.3.2953) a ground picture made to repeat by a cut where its
 *             ends look alike: every pixel its own, as contrasty as it was
 *   zip       backups round-trip
 *
 * The fuse cases run on a procedurally painted test image rather than a real
 * zone painting so the suite needs no image decoder; tools/qa/world-page.mjs
 * repeats them on real paintings in Chromium.
 *
 *   node tools/world/test-world-core.mjs
 */
/* v2.3.3792: first -- the src/ modules this loads later (await import) are
   vite's, with its `@/` alias and bare json imports (tools/dev/srcLoader.mjs) */
import '../dev/srcLoader.mjs';
import { PLAN, SPOKES } from '../../public/tools/world/plan.js';
import { PIXEL, NO_DIRECTION, PLANK_BOARDS } from '../../public/tools/style/bible.js';
import { promptFor } from '../../public/tools/ground/prompts.js';
import { gridInfo, cellName, parseCell, cellRect, cellAt, allCells, neighbours } from '../../public/tools/world/core/grid.js';
import { buildBlueprint, renderSketch, colorTable, planKey, C, CLASS_IDS } from '../../public/tools/world/core/layout.js';
import { spokePoint, arcPoint, wheelInfo } from '../../public/tools/world/core/wheel.js';
import { groundCatalog, materialMap, composeGround, swatchesUnder, walkBits, overviewPixels, edgeRecipe, groundContacts, EDGE_CLEAR, EDGE_PIECES, edgePiecesOn, BLENDS, blendsOn, planksOf, blendKey, blendPair, blendsUnder } from '../../public/tools/world/core/ground.js';
import { buildPrompt } from '../../public/tools/world/core/prompt.js';
import { gridMinCut, INF } from '../../public/tools/world/core/maxflow.js';
import { fuseSquare } from '../../public/tools/world/core/fuse.js';
import { makeImg, crop, warpAffine, blurField, resample } from '../../public/tools/world/core/image.js';
import { mulberry32, fbm, valueNoise, hash2 } from '../../public/tools/world/core/rng.js';
import { zipStore, unzip } from '../../public/tools/world/core/zip.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => {
  if (c) { pass++; console.log('  PASS ' + n); }
  else { fail++; console.log('  FAIL ' + n + (d !== '' ? '  ' + JSON.stringify(d) : '')); }
};
const sq = (id) => parseCell(id);

/* ── grid ── */
console.log('grid');
const g = gridInfo(PLAN);
const C0 = parseCell(PLAN.centre);
/* the square `dc` columns and `dr` rows from the centre square, by name */
const rel = (dc, dr) => cellName(C0.c + dc, C0.r + dr);
{
  ok('step = square - overlap', g.P === g.N - g.O && g.P === 768, g.P);
  ok('frame = cols x step + overlap', g.W === g.cols * g.P + g.O && g.W === 37888, g.W);
  ok('A1 is the north-west corner of the frame', cellName(0, 0) === 'A1' && cellName(48, 48) === 'AW49');
  ok('the active area is G7..AQ43, 37 x 37 round the centre', cellName(g.c0, g.r0) === 'G7' && cellName(g.c1, g.r1) === 'AQ43' && allCells(g).length === 1369, [g.c0, g.r0, g.c1, g.r1]);
  const m = cellRect(g, C0.c, C0.r);
  ok('Y25 sits exactly on the world centre', PLAN.centre === 'Y25' && m.x + m.w / 2 === g.cx && m.y + m.h / 2 === g.cy, [m.x, g.cx]);
  ok('names round-trip', allCells(g).every((c) => { const p = parseCell(c.id); return p.c === c.c && p.r === c.r; }));
  ok('AA is column 27', cellName(26, 0) === 'AA1' && parseCell('AA1').c === 26);
  const a = cellAt(g, g.cx, g.cy), b = cellAt(g, C0.c * g.P + g.O / 2 - 1, g.cy), c = cellAt(g, C0.c * g.P + g.O / 2, g.cy);
  ok('a tap means the square whose middle is nearest (bands split evenly)', cellName(a.c, a.r) === 'Y25' && b.c === C0.c - 1 && c.c === C0.c, [a, b, c]);
  const nb = neighbours(g, g.c0, g.r0);
  ok('a corner square of the active area has two side neighbours', Object.keys(nb.sides).sort().join() === 'bottom,right', nb.sides);
  /* v2.3.2942: pictures are kept at 2 px per game px, finer than the plan's
     art px (1.5 game px) -- three picture px to an art px, a whole number so
     the fine ground lays on a clean grid */
  ok('the plan\'s art px is 1.5 game px, three picture px (style/bible.js)', PLAN.worldPxPerArtPx === 1.5 && PIXEL.gamePxPerArtPx === 0.5 && PLAN.worldPxPerArtPx / PIXEL.gamePxPerArtPx === 3);
}

/* ── layout: the Wheel ── */
console.log('layout');
const t0 = Date.now();
const bp = buildBlueprint(PLAN);
const buildMs = Date.now() - t0;
/* v2.3.2960: the town's boardwalks are put away (plan.js `boardwalks`) --
   kept and tested on a copy of the plan that lays them */
const PLANW = { ...PLAN, town: { ...PLAN.town, boardwalks: true } };
const bpW = buildBlueprint(PLANW);
const W = bp.wheel;
const cell = (x, y) => Math.floor((y - bp.y0) / bp.scale) * bp.w + Math.floor((x - bp.x0) / bp.scale);
const at = (x, y) => bp.cls[cell(x, y)];
const regAt = (x, y) => bp.regionIds[bp.reg[cell(x, y)]];
const tierOf = (x, y) => bp.tier[cell(x, y)];
const art = (p) => [g.cx + p[0] * g.P, g.cy + p[1] * g.P];
const near = (x, y, r, cls) => {
  const S = bp.scale, cx = Math.floor((x - bp.x0) / S), cy = Math.floor((y - bp.y0) / S), R = Math.ceil(r / S) + 4;
  for (let yy = cy - R; yy <= cy + R; yy++) for (let xx = cx - R; xx <= cx + R; xx++) {
    if (xx < 0 || yy < 0 || xx >= bp.w || yy >= bp.h) continue;
    if (bp.cls[yy * bp.w + xx] === cls) return true;
  }
  return false;
};
const sqAt = (p) => { const [x, y] = art(p); const c = cellAt(g, x, y); return cellName(c.c, c.r); };
{
  ok(`the blueprint covers only the active area (${bp.w} x ${bp.h} cells, built in ${buildMs} ms)`, bp.w === 1792 && bp.h === 1792 && bp.x0 === g.ax && bp.y0 === g.ay, [bp.w, bp.x0]);
  const again = buildBlueprint(PLAN);
  ok('the blueprint is deterministic', bp.hash === again.hash, [bp.hash, again.hash]);
  const X0 = bp.x0, Y0 = bp.y0, X1 = bp.x0 + bp.w * bp.scale, Y1 = bp.y0 + bp.h * bp.scale;
  ok('the four corners of the active area are open sea', [[X0 + 10, Y0 + 10], [X1 - 10, Y0 + 10], [X0 + 10, Y1 - 10], [X1 - 10, Y1 - 10]].every(([x, y]) => at(x, y) === C.ocean));

  /* Brotown */
  ok('the Town Hall plot is in the middle of the town square', at(g.cx, g.cy) === C.lot && at(g.cx + 170, g.cy + 170) === C.plaza && regAt(g.cx, g.cy) === 'town');
  ok('Main Street runs north-south through town to its gates', [-780, -430, 430, 780].every((dy) => at(g.cx, g.cy + dy) === C.street));
  ok('Market Row runs east-west through town to its gates', [-780, -430, 430, 780].every((dx) => at(g.cx + dx, g.cy) === C.street));
  /* (v2.3.2975: the gates moved out with the bigger plots, 867 -> 1050 art px) */
  /* (v2.3.2994: the standard town is the 1.5x one -- each street its own
     gate, Main Street's at gateNS, Market Row's at gateEW) */
  const gNS = PLAN.town.gateNS || PLAN.town.gate, gEW = PLAN.town.gateEW || PLAN.town.gate;
  /* (...and past the west gate the road is straight onto the Mill Bridge,
     the bigger town reaching nearly to the Sweetwater River) */
  ok('past the gates the streets become roads', [[0, -(gNS + 150)], [gEW + 150, 0], [0, gNS + 150], [-(gEW + 150), 0]].every(([dx, dy]) => at(g.cx + dx, g.cy + dy) === C.path || at(g.cx + dx, g.cy + dy) === C.bridge));
  const townLots = bp.lots.filter((l) => l.town), places = bp.lots.filter((l) => !l.town);
  ok('Brotown has the Town Hall plus 15 plots along its streets (v2.3.3259: the Assay Office is gone)', townLots.length === 16 && townLots.every((l) => at((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2) === C.lot), townLots.length);
  /* v2.3.2960, owner: "The one thing I want to change are the boards. They
     do not look good and I don't know what those are supposed to be." */
  let townBoards = 0;
  for (let i = 0; i < bp.cls.length; i++) if (bp.cls[i] === C.boardwalk && bp.regionIds[bp.reg[i]] === 'town') townBoards++;
  const fronts = (b, l, cls) => {
    const atB = (x, y) => b.cls[Math.floor((y - b.y0) / b.scale) * b.w + Math.floor((x - b.x0) / b.scale)];
    const mx = (l.x0 + l.x1) / 2, my = (l.y0 + l.y1) / 2;
    return [[l.x0 - 12, my], [l.x1 + 12, my], [mx, l.y0 - 12], [mx, l.y1 + 12]].some(([x, y]) => atB(x, y) === cls);
  };
  const T0 = PLAN.town;
  ok('the boardwalks are put away until the buildings (v2.3.2960): none in town, the streets as wide as before, the plots where they were',
    T0.boardwalks === false && townBoards === 0 && at(g.cx + T0.main - 3, g.cy - 430) === C.street && at(g.cx + T0.main + 3, g.cy - 430) !== C.street &&
    townLots.filter((l) => l.id !== 'townhall').every((l) => !fronts(bp, l, C.boardwalk)), { townBoards });
  ok('...and a plan that lays them still has every plot fronting one, the rest of the plan the same',
    bpW.lots.filter((l) => l.town && l.id !== 'townhall').every((l) => fronts(bpW, l, C.boardwalk)) && bpW.lots.length === bp.lots.length);
  ok('the depot, the mill and the arena have plots', ['depot', 'mill', 'arena'].every((id) => { const l = places.find((q) => q.id === id); return l && at((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2) === C.lot; }));

  /* the Wheel */
  const landBy = new Map();
  for (let i = 0; i < bp.cls.length; i++) if (bp.cls[i] !== C.ocean) landBy.set(bp.regionIds[bp.reg[i]], (landBy.get(bp.regionIds[bp.reg[i]]) || 0) + 1);
  ok('every region has land', ['commons', 'town', ...SPOKES].every((k) => (landBy.get(k) || 0) > 1000), Object.fromEntries(landBy));
  ok('eight spokes, one per element, each pointing its own way', SPOKES.length === 8 && new Set(SPOKES.map((k) => PLAN.regions[k].element)).size === 8 && new Set(SPOKES.map((k) => PLAN.regions[k].dir)).size === 8);
  ok('a tier is one zone of walking (1,024 game px) and there are 16: levels 1-80',
    Math.abs(W.tierLen * g.P * PLAN.worldPxPerArtPx - 1024) < 1 && W.tiers === 16 && W.levels(1).join() === '1,5' && W.levels(16).join() === '76,80');
  const ladder = [];
  for (const s of W.spokes) for (let t = 1; t <= 16; t++) {
    const [x, y] = art(spokePoint(s, W.tierMid(t)));
    if (tierOf(x, y) !== t || regAt(x, y) !== s.id || bp.band[cell(x, y)] !== Math.floor((t - 1) / 4)) ladder.push(`${s.id}:${t}=${tierOf(x, y)}/${regAt(x, y)}`);
  }
  ok('down every spoke the tier climbs 1 to 16, one per zone, in four stages of four', ladder.length === 0, ladder.slice(0, 12));
  /* (v2.3.2994: just past the town's edge each way round, wherever that is --
     the 1.5x town reaches where these were read before) */
  const commonsTier = [[1, 0.47], [-0.47, 1], [-1, -0.47], [0.47, -1]].map(([ux, uy]) => {
    let t = 0.5;
    while (t < 3 && regAt(...art([ux * t, uy * t])) === 'town') t += 0.05;
    const [x, y] = art([ux * (t + 0.2), uy * (t + 0.2)]);
    return [regAt(x, y), tierOf(x, y)];
  });
  ok('the commons round the town is safe: no tier, no monsters', commonsTier.every(([r, t]) => r === 'commons' && t === 0), commonsTier);
  const between = [];
  for (const [a, b] of W.pairs) for (const r of [8.5, 15]) {
    const [dx, dy] = arcPoint(a, b, r, 0.5), [x, y] = art([dx, dy]);
    if (at(x, y) !== C.ocean) between.push(`${a.id}|${b.id}@${r}`);
  }
  ok('between the spokes is sea', between.length === 0, between);
  const passBad = [];
  for (const [a, b] of W.pairs) for (const t of PLAN.wheel.passes) {
    const [x, y] = art(arcPoint(a, b, W.tierMid(t), 0.5));
    if (at(x, y) === C.ocean || tierOf(x, y) !== t || !near(x, y, 60, C.path)) passBad.push(`${a.id}|${b.id}@${t}:${CLASS_IDS[at(x, y)]}/${tierOf(x, y)}`);
  }
  ok('neighbours are joined across the sea by 16 passes, at levels 20 and 60 on both sides', passBad.length === 0 && bp.pois.filter((p) => p.kind === 'pass').length === 16, passBad);
  const camps = places.filter((l) => /^camp-/.test(l.id));
  const campBad = camps.filter((l) => {
    const pl = PLAN.places.find((q) => q.id === l.id), [x, y] = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2];
    return at(x, y) !== C.lot || tierOf(x, y + (l.y1 - l.y0) / 2 + 20) === 0 && false || !near(x, y, 260, C.path) || ![20, 40, 60, 80].includes(pl.camp.level);
  }).map((l) => l.id);
  ok('a camp by the road at levels 20, 40, 60 and 80 on every spoke (32)', camps.length === 32 && campBad.length === 0, campBad);
  ok('a keystone gate at every tip: four to the Dark Sanctum, four to the Light Summit',
    bp.gates.length === 8 && bp.gates.filter((q) => q.realm === 'shadow').length === 4 && bp.gates.filter((q) => q.realm === 'radiant').length === 4 &&
    bp.gates.every((q) => at(q.x, q.y) === C.gate && tierOf(q.x, q.y) === 16), bp.gates.map((q) => q.name));
  const unreached = [...bp.gates, ...bp.landmarks].filter((l) => !near(l.x, l.y, l.r, C.path)).map((l) => l.name);
  ok('a road reaches every gate and landmark', unreached.length === 0, unreached);
  ok('the town to a gate is about 19 zones: two minutes at a run', Math.abs(W.gateR / W.Z - 19.1) < 0.3, W.gateR / W.Z);
  const trunks = new Set(PLAN.roads.flatMap((r) => r.pts.map((p) => p.join(','))));
  const gateSq = Math.max(PLAN.town.gate, PLAN.town.gateNS || 0, PLAN.town.gateEW || 0) / (PLAN.square.px - PLAN.square.overlap);   /* v2.3.2994: each street's own */
  ok('every road starts at a town gate or ON another road (so forks join cleanly)', PLAN.roads.every((r) => Math.hypot(r.pts[0][0], r.pts[0][1]) < gateSq + 0.01 ||
    PLAN.roads.some((o) => o !== r && o.pts.some((p) => p[0] === r.pts[0][0] && p[1] === r.pts[0][1]))) && trunks.size > 0);

  /* the river */
  let riverFrost = 0, mouth = false;
  for (let y = 1; y < bp.h - 1; y++) for (let x = 1; x < bp.w - 1; x++) {
    const i = y * bp.w + x;
    if (bp.cls[i] !== C.river) continue;
    if (bp.regionIds[bp.reg[i]] === 'frost') riverFrost++;
    if ([i - 1, i + 1, i - bp.w, i + bp.w].some((j) => bp.cls[j] === C.ocean)) mouth = true;
  }
  ok('the Sweetwater River rises on Frost Ridge and reaches the sea', riverFrost > 200 && mouth, { riverFrost, mouth });
  const bridges = bp.pois.filter((p) => p.kind === 'bridge');
  const mill = bridges.find((b) => b.name === 'the Mill Bridge'), snake = bridges.find((b) => b.name === 'the Snake Bridge');
  ok('the West Road crosses it on the Mill Bridge, the Bog Trail on the Snake Bridge', !!mill && mill.road === 'the West Road' && at(mill.x, mill.y) === C.bridge && !!snake && snake.road === 'the Bog Trail', bridges.map((b) => [b.name, b.road]));
  const falls = bp.pois.find((p) => p.kind === 'falls');
  ok('the falls cut a cliff across the river where the glacier ends', !!falls && near(falls.x, falls.y, 40, C.cliff) && regAt(falls.x, falls.y) === 'frost');

  /* the railway */
  const lmOf = (k) => bp.landmarks.find((l) => l.region === k);
  ok('the railway runs into the Great Cave and the Foundry Dome', ['hollows', 'thunder'].every((k) => near(lmOf(k).x, lmOf(k).y, lmOf(k).r, C.rail)));
  const spur = PLAN.rails.find((r) => r.abandoned), [sx, sy] = art(spur.pts[spur.pts.length - 1]), city = lmOf('sky');
  ok('the abandoned spur heads for the Buried City and stops short of it', Math.hypot(sx - city.x, sy - city.y) > 1.2 * g.P && regAt(sx, sy) === 'sky');

  /* size */
  let landCells = 0;
  for (let i = 0; i < bp.cls.length; i++) if (bp.cls[i] !== C.ocean) landCells++;
  const zoneCells = (1024 / PLAN.worldPxPerArtPx / bp.scale) ** 2;
  const zones = Math.round(landCells / zoneCells);
  ok(`about 490 zones' worth of land (${zones}; plan.js quotes it)`, zones > 450 && zones < 530, zones);
  const sk = renderSketch(PLAN, bp, cellRect(g, C0.c - 5, C0.r - 4), 256, 256, colorTable(PLAN, bp));
  let opaque = true;
  for (let i = 3; i < sk.length; i += 4) if (sk[i] !== 255) { opaque = false; break; }
  ok('a sketch is opaque and the requested size', sk.length === 256 * 256 * 4 && opaque);
}

/* ── growth ── */
console.log('growth');
{
  /* the owner's question: "how would I expand the game later?"  Widen the
     active area and rebuild: every square that was already in it must keep
     exactly the same plan */
  const grown = { ...PLAN, active: { from: 'E5', to: 'AS45' } };
  const g2 = gridInfo(grown), bp2 = buildBlueprint(grown);
  ok('the grown world keeps every square\'s name and place', g2.cx === g.cx && cellRect(g2, C0.c, C0.r).x === cellRect(g, C0.c, C0.r).x && allCells(g2).length === 41 * 41);
  const moved = allCells(g).filter((c) => planKey(bp, cellRect(g, c.c, c.r)) !== planKey(bp2, cellRect(g2, c.c, c.r))).map((c) => c.id);
  ok('widening the active area changes the plan under NO square', moved.length === 0, moved.slice(0, 12));
  const bigFrame = { ...PLAN, grid: { cols: 53, rows: 53 }, active: { from: 'G7', to: 'BA53' } };
  const g4 = gridInfo(bigFrame), bp4 = buildBlueprint(bigFrame);
  const moved4 = allCells(g).filter((c) => planKey(bp, cellRect(g, c.c, c.r)) !== planKey(bp4, cellRect(g4, c.c, c.r))).map((c) => c.id);
  ok('even the frame can grow (south and east) without moving anything', g4.cx === g.cx && g4.cy === g.cy && moved4.length === 0, moved4.slice(0, 12));
  const nudged = { ...PLAN, roads: PLAN.roads.map((r) => (r.id === 'arena-path' ? { ...r, pts: r.pts.map((p, k) => (k ? [p[0] + 0.15, p[1]] : p)) } : r)) };
  const bp3 = buildBlueprint(nudged);
  const changed = allCells(g).filter((c) => planKey(bp, cellRect(g, c.c, c.r)) !== planKey(bp3, cellRect(g, c.c, c.r))).map((c) => c.id);
  const arenaSq = sqAt(PLAN.places.find((p) => p.id === 'arena').at);
  ok(`moving one path changes only the squares it crosses (${changed.join(' ')})`, changed.length > 0 && changed.length <= 6 && changed.includes(arenaSq), { changed, arenaSq });
}

/* ── prompt ── */
console.log('prompt');
{
  const P = (id, fin = {}, opts = {}) => buildPrompt(PLAN, bp, sq(id).c, sq(id).r, fin, [], opts);
  const centre = P('Y25', {}, { first: true, styleKey: true });
  ok('names the square', centre.text.startsWith('Paint square Y25 of a large pixel-art game map'));
  ok('the first square sets the look', /this square sets the look for the whole map/.test(centre.text));
  ok('the style key is attached and must be matched, not copied', /STYLE KEY/.test(centre.text) && /do not copy its tiles/.test(centre.text) && /and the map's style key/.test(centre.text));
  ok('no style key line without a style key', !/STYLE KEY/.test(P('Y25').text));
  ok('the town square and the Town Hall plot', /The town square \(pale grey\) is in the middle, with the empty plot for the Town Hall/.test(centre.text), centre.summary);
  ok('both streets and their edges', /Main Street \(chestnut brown\) runs straight through it from the top edge to the bottom edge/.test(centre.text) && /Market Row/.test(centre.text));
  ok('plots stay empty', /Every plot stays EMPTY/.test(centre.text) && /buildings or houses \(building plots stay empty\)/.test(centre.text));
  ok('carries the HD pixel style bible and the never-list', /BroTown HD pixel art/.test(centre.text) && /No horizon, no sky/.test(centre.text) && /Never add: text/.test(centre.text) && /blur or soft gradients/.test(centre.text));
  ok('scale sentence filled in (a person 80 pixels tall at 1.5 game px a pixel)', /about 80 pixels tall/.test(centre.text) && !/\{person\}/.test(centre.text));
  /* v2.3.2939, owner: the bro is simple pixel art and the world HD, so he is
     never the reference picture; every material is drawn as itself. */
  ok('every material is drawn as itself (the owner\'s material-aware texturing)', /Every material is drawn as itself/.test(centre.text) && /wood with grain lines/.test(centre.text));
  const keyText = PLAN.styleKey.prompt.join('\n');
  ok('the style key is made from words alone: no bro, no hero, no attached screenshot, and a plain figure for size',
    !/hero|screenshot|attached/i.test(keyText) && /plain dark-grey silhouette of a standing man/.test(keyText) && /iron hoops/.test(keyText) && /Every material is drawn as itself/.test(keyText), keyText.slice(0, 160));
  ok('the style key asks for bright lava, crystals and ooze, never glow', !/glowing/i.test(keyText) && /no glow round it/.test(keyText));
  /* (v2.3.2994: the square the north gate is in -- further out in the 1.5x town) */
  const north = P(sqAt([0, -((PLAN.town.gateNS || PLAN.town.gate) + 40) / (PLAN.square.px - PLAN.square.overlap)]));
  ok('Main Street ends at the north gate and becomes the North Road', /ends at the town's north gate, where it becomes the North Road/.test(north.text) && /The North Road begins at the town gate here/.test(north.text), north.summary);
  const millSq = sqAt([-2.02, 0]), mill = P(millSq, { right: true });
  ok('says which edges are finished', /along the right edge is finished neighbouring squares/.test(mill.text));
  ok('the river flows in by one edge and out by another', /The Sweetwater River flows in from the top edge and out by the bottom edge/.test(mill.text), mill.summary);
  ok('the bridge, the mill plot and the fork', /The Mill Bridge \(bright yellow\) carries the West Road over the river/.test(mill.text) && /kept for the Old Mill/.test(mill.text) && /The Bog Trail branches off the West Road here/.test(mill.text));
  ok('the commons meets a spoke through its designed edge', /Where BroTown Commons meets Earth Forest, the commons grass grows lush/.test(mill.text), mill.summary);
  const src = P(sqAt(PLAN.rivers[0].pts[0]));
  ok('the river rises under the glacier', /rises here, pouring as meltwater from under the glacier/.test(src.text) && /Frost Ridge — the glacier/.test(src.text), src.summary);
  const fl = P(sqAt(PLAN.rivers[0].falls[0].at));
  ok('the falls, where one stage of a spoke turns into the next', /Sweetwater Falls is/.test(fl.text) && /the glacier/.test(fl.text) && /the snowbound taiga/.test(fl.text), fl.summary);
  const gate = P(sqAt([0, -W.gateR]));
  ok('the North Road ends at its gate, the Heart of the Volcano, past the last camp', /The North Road comes in from the bottom edge and ends at the Heart of the Volcano/.test(gate.text) && /sealed round stone gate carved with an eight-spoked wheel/.test(gate.text) && /kept for the Obsidian Stair/.test(gate.text), gate.summary);
  const stair = PLAN.roads.find((r) => r.name === 'the Steam Stair');
  const mid = P(sqAt(stair.pts[4]));
  ok('a pass between two spokes carries their border landscape', /Between Frost Ridge and Flame Fields the land blends through steam fields/.test(mid.text) && /the pass joining Frost Ridge and Flame Fields/.test(mid.text) && /a long, narrow ridge of land across the open sea/.test(mid.text), mid.summary);
  const end = P(sqAt(stair.pts[stair.pts.length - 1]));
  ok('a pass joins the next spoke\'s road', /The Steam Stair comes in from the \w+ edge and joins the North Road here/.test(end.text), end.summary);
  const spur = PLAN.rails.find((r) => r.abandoned), spurEnd = P(sqAt(spur.pts[spur.pts.length - 1]));
  ok('the abandoned spur ends unfinished, and says what it looks like', /ends here, unfinished/.test(spurEnd.text) && /rails rusted and half-buried/.test(spurEnd.text), spurEnd.summary);
  const sea = P('G7');
  ok('a corner square is sea', /almost all open sea/.test(sea.text), sea.summary);
}

/* ── ground: the swatches laid on the plan (v2.3.2937) ── */
console.log('ground');
{
  const cat = groundCatalog(PLAN);
  const ids = new Set(cat.map((e) => e.id));
  /* (v2.3.2980: 48 grounds and the water's three pictures) */
  ok(`the catalog lists every swatch the world needs (${cat.length})`, cat.length === 51 && ids.size === 51 &&
    cat.filter((e) => e.water).map((e) => e.id).join() === 'sea,shallows,fresh' &&
    SPOKES.every((k) => [1, 2, 3, 4].every((n) => ids.has(`${k}-${n}`))) &&
    ['commons', 'town-yard', 'street', 'boardwalk', 'plaza', 'road', 'gravel', 'lava'].every((id) => ids.has(id)) &&
    cat.filter((e) => e.group === 'borders').length === 8 && cat.every((e) => e.brief && e.brief.length > 10 && e.color.length === 3), cat.length);
  /* v2.3.2944, the owner's rule: a swatch is laid the same way up everywhere,
     so nothing in it may run one way (the Main Street ruts tiled sideways) */
  const DIRECTIONAL = /\b(ruts?|wheel|tracks?|footprints?|prints|hoof|rows?|furrows?|planks?|stripes?|striped|streak(s|ed)?|ripples?|running|lines?|wind-carved|wind-scoured)\b/i;
  /* (v2.3.2949: all but the boardwalk, whose boards the game lays itself) */
  const pointing = cat.filter((e) => !e.laid && DIRECTIONAL.test(e.brief)).map((e) => `${e.id}: ${e.brief}`);
  ok('no swatch brief asks for anything that runs one way (ruts, tracks, rows, planks, ripples, streaks)', pointing.length === 0, pointing);
  const noDir = cat.filter((e) => !e.laid && !promptFor(e).includes(NO_DIRECTION)).map((e) => e.id);
  ok('...every swatch prompt says so, and the rewritten ones are marked for the Ground Studio',
    noDir.length === 0 && ['street', 'road', 'frost-2', 'sky-2', 'border-thunder-tidal'].every((id) => cat.find((e) => e.id === id).revised === 'v2.3.2944'),
    { noDir, revised: cat.filter((e) => e.revised).map((e) => e.id) });
  /* v2.3.7086 (card ART, part 3), the owner's rule of 2026-11-20 (style/
     bible.js WALK_OVER) and of 2026-12-02 ("props like boulders that look
     bad standing beside them"): nothing in a ground stands up, so no brief
     asks for a heap, a standing plant or water lying in it -- and the ten
     that did are marked for the Ground Studio (mist-1's was 2944's too), and
     the steam fields' border, whose puddles were water in a ground */
  const STANDING = /\b(rubble|boulders?|heaps?|piles?|mounds?|tide pools?|puddles?|barnacles?|loops?|tangled|clumps of|fern-covered|ferns and|spikes?|bushes|shrubs?|stumps?|logs?)\b/i;
  const standing = cat.filter((e) => !e.water && STANDING.test(e.brief)).map((e) => `${e.id}: ${e.brief}`);
  const flat7086 = ['hollows-1', 'hollows-2', 'thunder-3', 'tidal-2', 'tidal-3', 'tidal-4', 'mist-1', 'mist-3', 'verdant-2', 'verdant-3', 'border-ember-frost'];
  ok('no swatch brief asks for anything that stands up (rubble, boulders, ferns, barnacles, tide pools, puddles, loops of wire), and the eleven rewritten for it are marked',
    standing.length === 0 && flat7086.every((id) => cat.find((e) => e.id === id).revised === 'v2.3.7086'), { standing, revised: cat.filter((e) => e.revised === 'v2.3.7086').map((e) => e.id) });
  const bw0 = cat.find((e) => e.id === 'boardwalk'), laid = cat.filter((e) => e.laid).map((e) => e.id);
  ok('...but the boardwalk: plain boards running one way, which the game turns (v2.3.2949), and its old basket-weave picture is not marked to redo',
    laid.join() === 'boardwalk' && bw0.laid === 'planks' && bw0.revised === 'v2.3.2949' && promptFor(bw0).includes(PLANK_BOARDS) && !promptFor(bw0).includes(NO_DIRECTION) &&
    /straight boards/.test(bw0.brief) && !/basket weave/.test(bw0.brief) && bw0.accepts.some((b) => /basket weave/.test(b)), { laid });
  const t0 = Date.now();
  const mm = materialMap(PLAN, bp);
  const mmMs = Date.now() - t0;
  const matAt = (x, y) => mm.ids[mm.mat[cell(x, y)]];
  /* the commonest swatch round a spot, leaving out what runs over the
     ground (roads, the railway, ponds): a spot can land on any of them */
  const groundAt = (x, y) => {
    const n = new Map(), S = bp.scale;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const m = matAt(x + dx * S, y + dy * S);
      if (m === 'water' || m === 'road' || m === 'gravel' || m === 'town-yard') continue;
      n.set(m, (n.get(m) || 0) + 1);
    }
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  const wrong = [];
  for (const s of W.spokes) for (const t of [2, 7, 10, 15]) {
    const [x, y] = art(spokePoint(s, W.tierMid(t), 0.6));
    const want = `${s.id}-${Math.floor((t - 1) / 4) + 1}`;
    if (groundAt(x, y) !== want) wrong.push(`${s.id}@${t}:${groundAt(x, y)}`);
  }
  ok(`each spoke's ground follows its stages (the map sorted in ${mmMs} ms)`, wrong.length === 0, wrong.slice(0, 8));
  const passMid = W.pairs.map(([a, b]) => { const [x, y] = art(arcPoint(a, b, W.tierMid(12), 0.5)); return [groundAt(x, y), `border-${[a.id, b.id].sort().join('-')}`]; });
  ok('a pass is its two elements\' border land', passMid.every(([m, want]) => m === want), passMid.filter(([m, w]) => m !== w));
  /* (v2.3.2994: a commons point clear of the bigger town, and the road past
     Main Street's own gate) */
  const [cx1, cy1] = art([1.3, 1.3]);
  /* (v2.3.3031: the square is paved under the Town Hall too -- the designed town; the old town's hall stood on the yard) */
  ok('the sea is water, the commons is the commons, the Town Hall stands on the square\'s paving, roads are road',
    matAt(bp.x0 + 10, bp.y0 + 10) === 'water' && matAt(cx1, cy1) === 'commons' && matAt(g.cx, g.cy) === 'plaza' && matAt(g.cx, g.cy - ((PLAN.town.gateNS || PLAN.town.gate) + 150)) === 'road');
  const rect = (sx, sy, w, h) => { const [x, y] = art([sx, sy]); return { x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h }; };
  const R0 = rect(-2.02, 0, 512, 512);
  const one = composeGround(PLAN, bp, mm, R0, {}), two = composeGround(PLAN, bp, mm, R0, {});
  const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  ok('the ground comes out the same every time', same(one.data, two.data));
  const L = composeGround(PLAN, bp, mm, { ...R0, w: 256 }, {}), Rr = composeGround(PLAN, bp, mm, { ...R0, x: R0.x + 256, w: 256 }, {});
  let seam = 0;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) for (let c = 0; c < 4; c++) {
    const v = x < 256 ? L.data[(y * 256 + x) * 4 + c] : Rr.data[(y * 256 + x - 256) * 4 + c];
    if (v !== one.data[(y * 512 + x) * 4 + c]) seam++;
  }
  ok('two halves composed apart match the whole, so the ground can be built in chunks', seam === 0, seam);
  const at1 = new Set(); for (let i = 0; i < one.mat.length; i++) at1.add(mm.ids[one.mat[i]]);
  ok('at the Mill Bridge: the river, the bridge planks, the road and the commons', ['water', 'boardwalk', 'road', 'commons'].every((k) => at1.has(k)), [...at1]);
  /* a swatch that exists is laid tile-true, anchored to the frame; one that
     does not is drawn in its plan colour, chequered */
  const T = 64, tile = { w: T, h: T, data: new Uint8ClampedArray(T * T * 4) };
  for (let i = 0; i < T * T; i++) { tile.data[i * 4] = i % 251; tile.data[i * 4 + 1] = (i * 7) % 253; tile.data[i * 4 + 2] = 90; tile.data[i * 4 + 3] = 255; }
  const [ex, ey] = art(spokePoint(W.byId.ember, W.tierMid(6), 0.7));
  const Re = { x: Math.round(ex), y: Math.round(ey), w: 8, h: 8 };
  const withT = composeGround(PLAN, bp, mm, Re, { 'ember-2': { A: tile } });
  let tileTrue = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    if (mm.ids[withT.mat[y * 8 + x]] !== 'ember-2') continue;
    const u = (((Re.x + x) % T) + T) % T, v = (((Re.y + y) % T) + T) % T, q = (v * T + u) * 4, o = (y * 8 + x) * 4;
    if (withT.data[o] === tile.data[q] && withT.data[o + 1] === tile.data[q + 1]) tileTrue++;
  }
  const bare = composeGround(PLAN, bp, mm, Re, {});
  const want = mm.catalog.find((e) => e.id === 'ember-2').color;
  let planColour = 0;
  for (let i = 0; i < 64; i++) if (mm.ids[bare.mat[i]] === 'ember-2' && Math.abs(bare.data[i * 4] - want[0]) <= 40) planColour++;
  ok('a made swatch is laid tile-true; one not made yet shows in its plan colour', tileTrue > 40 && planColour > 40, { tileTrue, planColour });

  /* v2.3.2942: the finer ground -- 3 output px per art px, a swatch kept at
     2 px per game px so ChatGPT's picture is never blown up (owner: "soft
     and gritty at the same time").  The same guarantees as the coarse one. */
  const R3 = rect(-2.02, 0, 128, 128);
  const t3 = Date.now();
  const f1 = composeGround(PLAN, bp, mm, R3, {}, { scale: 3 });
  const fMs = Date.now() - t3;
  const f2 = composeGround(PLAN, bp, mm, R3, {}, { scale: 3 });
  ok(`the finer ground is 3 pixels to the art px, the same every time (${fMs} ms for 384 x 384)`, f1.w === 384 && f1.h === 384 && f1.scale === 3 && same(f1.data, f2.data), [f1.w, f1.h, f1.scale]);
  const fL = composeGround(PLAN, bp, mm, { ...R3, w: 64 }, {}, { scale: 3 }), fR = composeGround(PLAN, bp, mm, { ...R3, x: R3.x + 64, w: 64 }, {}, { scale: 3 });
  let fseam = 0;
  for (let y = 0; y < 384; y++) for (let x = 0; x < 384; x++) for (let c = 0; c < 4; c++) {
    const v = x < 192 ? fL.data[(y * 192 + x) * 4 + c] : fR.data[(y * 192 + x - 192) * 4 + c];
    if (v !== f1.data[(y * 384 + x) * 4 + c]) fseam++;
  }
  ok('...two halves composed apart still match the whole', fseam === 0, fseam);
  const c1 = composeGround(PLAN, bp, mm, R3, {});
  let agree = 0;
  for (let y = 0; y < 384; y++) for (let x = 0; x < 384; x++) if (f1.mat[y * 384 + x] === c1.mat[Math.floor(y / 3) * 128 + Math.floor(x / 3)]) agree++;
  const setOf = (m) => [...new Set(Array.from(m, (q) => mm.ids[q]))].sort().join();
  ok(`...it lays the same swatches in the same places, with finer edges (${(100 * agree / (384 * 384)).toFixed(1)}% the same as the coarse ground)`,
    agree / (384 * 384) > 0.95 && setOf(f1.mat) === setOf(c1.mat) && /water/.test(setOf(f1.mat)) && /boardwalk/.test(setOf(f1.mat)), { agree, fine: setOf(f1.mat), coarse: setOf(c1.mat) });
  const withT3 = composeGround(PLAN, bp, mm, Re, { 'ember-2': { A: tile } }, { scale: 3 });
  let tileTrue3 = 0, n3 = 0;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    if (mm.ids[withT3.mat[y * 24 + x]] !== 'ember-2') continue;
    n3++;
    const u = (((Re.x * 3 + x) % T) + T) % T, v = (((Re.y * 3 + y) % T) + T) % T, q = (v * T + u) * 4, o = (y * 24 + x) * 4;
    if (withT3.data[o] === tile.data[q] && withT3.data[o + 1] === tile.data[q + 1]) tileTrue3++;
  }
  ok('...and a made swatch is laid tile-true at its own resolution', n3 > 300 && tileTrue3 === n3, { tileTrue3, n3 });

  /* v2.3.2943: what the game's ground worker (ground-worker.js) needs */
  const pal = [[10, 20, 30], [200, 100, 50], [0, 0, 0], [255, 255, 255]];
  const itile = { w: T, h: T, idx: new Uint8Array(T * T), pal: new Uint8Array(pal.flat()) };
  const rgba = { w: T, h: T, data: new Uint8ClampedArray(T * T * 4) };
  for (let i = 0; i < T * T; i++) {
    const k = (i * 13 + (i >> 6)) % 4;
    itile.idx[i] = k;
    rgba.data.set([...pal[k], 255], i * 4);
  }
  const byIdx = composeGround(PLAN, bp, mm, Re, { 'ember-2': { A: itile } }, { scale: 3 });
  const byRgba = composeGround(PLAN, bp, mm, Re, { 'ember-2': { A: rgba } }, { scale: 3 });
  ok('a swatch kept as palette indices (a quarter of the memory) lays exactly as the same colours do', same(byIdx.data, byRgba.data));
  const lean = composeGround(PLAN, bp, mm, Re, { 'ember-2': { A: itile } }, { scale: 3, withMaterials: false });
  ok('...and without the per-pixel swatch map when the game does not want it', same(lean.data, byIdx.data) && !lean.mat);
  const under = swatchesUnder(bp, mm, R0);
  ok('swatchesUnder lists every swatch the composer lays there', [...at1].every((id) => under.has(id)), { under: [...under], laid: [...at1] });
  const tw = Date.now();
  const bits = walkBits(bp, mm);
  const wMs = Date.now() - tw;
  const blocked = (bx, by) => !!(bits[(by * bp.w + bx) >> 3] & (1 << ((by * bp.w + bx) & 7)));
  const cellOf = (x, y) => [Math.floor((x - bp.x0) / bp.scale), Math.floor((y - bp.y0) / bp.scale)];
  let nBlocked = 0, nWater = 0;
  for (let i = 0; i < bp.w * bp.h; i++) { if (bits[i >> 3] & (1 << (i & 7))) nBlocked++; if (mm.mat[i] === mm.water) nWater++; }
  const [sx0, sy0] = cellOf(bp.x0 + 10, bp.y0 + 10), [tx0, ty0] = cellOf(g.cx, g.cy), [kx0, ky0] = cellOf(cx1, cy1);
  ok(`the walk grid: the sea stops you, the town and the commons do not (${wMs} ms, ${bits.length} bytes)`,
    blocked(sx0, sy0) && !blocked(tx0, ty0) && !blocked(kx0, ky0) && bits.length === Math.ceil(bp.w * bp.h / 8), [blocked(sx0, sy0), blocked(tx0, ty0), blocked(kx0, ky0)]);
  ok('...and blocks within a hair of where the water is drawn', Math.abs(nBlocked - nWater) / nWater < 0.01, { nBlocked, nWater });
  /* the drawn ground and the walk grid agree away from the shore's noise */
  const fb = composeGround(PLAN, bp, mm, R3, {}, { scale: 3 });
  let agreeW = 0, nW = 0;
  for (let by = 0; by < 128 / bp.scale; by++) for (let bx = 0; bx < 128 / bp.scale; bx++) {
    const [gx, gy] = cellOf(R3.x + bx * bp.scale + 8, R3.y + by * bp.scale + 8);
    const px = (bx * bp.scale + 8) * 3, py = (by * bp.scale + 8) * 3;
    const drawnWater = fb.mat[py * 384 + px] === mm.water;
    nW++; if (drawnWater === blocked(gx, gy)) agreeW++;
  }
  ok(`...at the Mill Bridge the walk grid matches the water drawn (${agreeW}/${nW} cells)`, agreeW / nW > 0.85, { agreeW, nW });
  /* v2.3.2945, owner, on Main Street in the Ground Studio: "I think wooden
     plank bits are on the edges."  The one-cell boardwalks crumbled into
     specks along the street; built surfaces are now laid on their cells. */
  /* along the doors of the first two plots up Main Street, where a plan that
     lays boardwalks lays them (v2.3.2975: along each plot's door, its south
     side, since the buildings came -- every one faces south) */
  /* (v2.3.2994: read off the plots themselves -- the 1.5x town's are bigger
     and further out) */
  const firstUp = bpW.lots.filter((l) => l.town && l.arm === 'north').sort((a, b) => b.y1 - a.y1).slice(0, 2);
  const doorY = firstUp[0].y1, upX0 = Math.min(...firstUp.map((l) => l.x0)), upX1 = Math.max(...firstUp.map((l) => l.x1));
  const RT = { x: Math.round(upX0), y: Math.round(doorY - 60), w: Math.round(upX1 - upX0), h: 120 };
  /* (v2.3.2960: on the plan that lays the boardwalks -- they are put away) */
  const mmW = materialMap(PLANW, bpW);
  const town = composeGround(PLANW, bpW, mmW, RT, {}, { scale: 3 });
  const TW = town.w;
  let offCell = 0, bwPx = 0;
  /* (v2.3.2950: the boardwalks' edges only -- the street and the square
     still lie on their cells, but mix into the yards) */
  const BW = mmW.index.boardwalk;
  for (let y = 0; y < town.h; y++) for (let x = 0; x < TW; x++) {
    const ax = RT.x + (x + 0.5) / 3, ay = RT.y + (y + 0.5) / 3;
    const cq = mmW.mat[Math.floor((ay - bpW.y0) / bpW.scale) * bpW.w + Math.floor((ax - bpW.x0) / bpW.scale)];
    const q = town.mat[y * TW + x];
    if (cq === BW ? q !== BW : q === BW) offCell++;
    if (q === BW) bwPx++;
  }
  ok('the boardwalks (when laid) are laid exactly on their cells, with straight edges', offCell === 0 && bwPx > 1000 && ['street', 'boardwalk', 'plaza'].every((id) => mmW.built[mmW.index[id]]), { offCell, bwPx });
  const seenPx = new Uint8Array(town.mat.length);
  let pieces = 0, specks = 0;
  for (let i = 0; i < town.mat.length; i++) {
    if (seenPx[i] || mmW.ids[town.mat[i]] !== 'boardwalk') continue;
    let n = 0; const st = [i]; seenPx[i] = 1;
    while (st.length) {
      const j = st.pop(); n++;
      const x = j % TW, y = (j / TW) | 0;
      for (const k of [x > 0 ? j - 1 : -1, x < TW - 1 ? j + 1 : -1, y > 0 ? j - TW : -1, y < town.h - 1 ? j + TW : -1]) {
        if (k >= 0 && !seenPx[k] && mmW.ids[town.mat[k]] === 'boardwalk') { seenPx[k] = 1; st.push(k); }
      }
    }
    pieces++; if (n < 400) specks++;
  }
  ok(`...so the one-cell boardwalks along the streets stay whole: ${pieces} strips, no specks`, pieces > 0 && specks === 0, { pieces, specks });
  /* v2.3.2960: and with them put away, that stretch of street has no
     plank on it at all -- the town's ground runs up to the street */
  const townNow = composeGround(PLAN, bp, mm, RT, {}, { scale: 3 });
  let nowBoards = 0;
  for (let i = 0; i < townNow.mat.length; i++) if (townNow.mat[i] === mm.index.boardwalk) nowBoards++;
  ok('...but they are put away: no plank laid along the street, the town\'s ground up to it', nowBoards === 0, { nowBoards });
  const bridgeCells = [];
  for (let i = 0; i < bp.w * bp.h; i++) if (mm.ids[mm.mat[i]] === 'boardwalk' && bp.regionIds[bp.reg[i]] !== 'town') bridgeCells.push(i);
  const shut = bridgeCells.filter((i) => bits[i >> 3] & (1 << (i & 7))).length;
  ok(`...and a bridge is always walkable, however wide the river under it (${bridgeCells.length} bridge cells)`, bridgeCells.length > 0 && shut === 0, { shut });

  /* ── v2.3.2949: plank decks -- every bridge a straight deck, every
     boardwalk and bridge laid with boards across it, lined up ── */
  const decks = bp.decks || [], bDecks = decks.filter((d) => d.kind === 'bridge'), wDecks = (bpW.decks || []).filter((d) => d.kind === 'boardwalk');
  let holes = 0, nBridge = 0, area = 0;
  for (const d of bDecks) { area += (d.x1 - d.x0) * (d.y1 - d.y0); for (let y = d.y0; y < d.y1; y++) for (let x = d.x0; x < d.x1; x++) if (bp.cls[y * bp.w + x] !== C.bridge) holes++; }
  for (let i = 0; i < bp.w * bp.h; i++) if (bp.cls[i] === C.bridge) nBridge++;
  ok(`every bridge is a straight deck, square at both ends (${bDecks.map((d) => `${d.x1 - d.x0} x ${d.y1 - d.y0}`).join(', ')} cells)`,
    bDecks.length === 3 && holes === 0 && nBridge === area && bDecks.every((d) => (d.along === 'x' ? d.x1 - d.x0 : d.y1 - d.y0) >= 6), { holes, nBridge, area });
  const meets = (d) => {
    const road = (x, y) => bp.cls[y * bp.w + x] === C.path;
    let a = false, b = false;
    if (d.along === 'x') for (let y = d.y0 - 1; y <= d.y1; y++) { a = a || road(d.x0 - 1, y); b = b || road(d.x1, y); }
    else for (let x = d.x0 - 1; x <= d.x1; x++) { a = a || road(x, d.y0 - 1); b = b || road(x, d.y1); }
    return a && b;
  };
  ok('...with the road meeting both ends, the diagonal crossings too', bDecks.every(meets), bDecks.filter((d) => !meets(d)).map((d) => d.road));
  let loose = 0, nPlank = 0;
  for (let i = 0; i < bpW.w * bpW.h; i++) { const e = mmW.catalog[mmW.mat[i]]; if (e && e.laid === 'planks') { nPlank++; if (!mmW.deckAt.has(i)) loose++; } }
  ok(`every boardwalk and bridge cell is on a deck that knows the way along it (${wDecks.length} boardwalks, ${nPlank} cells)`,
    nPlank > 0 && loose === 0 && wDecks.length >= 8 && wDecks.every((d) => (d.along === 'y') === (d.y1 - d.y0 > d.x1 - d.x0)) &&
    !(bp.decks || []).some((d) => d.kind === 'boardwalk'), { loose });
  /* not made yet: the plan's colours, a board each -- which shows the
     boards' way and width exactly: 24 output px (12 game px, half a cell)
     along the deck, the same all the way across it, starting at its ends */
  const deckRect = (d) => ({ x: bp.x0 + d.x0 * bp.scale, y: bp.y0 + d.y0 * bp.scale, w: (d.x1 - d.x0) * bp.scale, h: (d.y1 - d.y0) * bp.scale });
  const bwe = mm.catalog.find((e) => e.id === 'boardwalk');
  const stripes = (d, P = PLAN, B = bp, M = mm) => {
    const r = deckRect(d), o = composeGround(P, B, M, r, {}, { scale: 3 });
    let bad = 0;
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const s2 = d.along === 'x' ? r.x * 3 + x : r.y * 3 + y, want = Math.floor(s2 / 24) & 1 ? bwe.color : null;
      const i = (y * o.w + x) * 4, isC1 = o.data[i] === bwe.color[0] && o.data[i + 1] === bwe.color[1] && o.data[i + 2] === bwe.color[2];
      if (!!want !== isC1) bad++;
    }
    return { bad, boards: (d.along === 'x' ? o.w : o.h) / 24, startsOnSeam: ((d.along === 'x' ? r.x : r.y) * 3) % 24 === 0 };
  };
  const mill = bDecks.find((d) => d.road === 'west'), mainSt = wDecks.find((d) => d.lot === 'blacksmith') || wDecks[0];
  const sm = stripes(mill), sw = stripes(mainSt, PLANW, bpW, mmW);
  ok(`boards lie across the deck, 12 game px each, lined up with its ends: the Mill Bridge ${sm.boards} boards, the Blacksmith's boardwalk ${sw.boards}`,
    mill.along === 'x' && sm.bad === 0 && sw.bad === 0 && sm.startsOnSeam && sw.startsOnSeam && Number.isInteger(sm.boards) && Number.isInteger(sw.boards), { sm, sw });
  /* a plank picture: boards of uneven widths (80-110 px, as ChatGPT draws
     them), each one flat colour, dark seams between -- so every board laid
     must be one colour right across the deck, 24 px wide */
  const PKT = 1024, pk = { w: PKT, h: PKT, data: new Uint8ClampedArray(PKT * PKT * 4) };
  const bcols = [], edges0 = [];
  { let y = 0, k = 0; while (y < PKT) { const hgt = Math.min(PKT - y, 80 + ((k * 37) % 31)); edges0.push([y, hgt]); bcols.push([90 + k * 9, 60 + (k * 5) % 40, 40 + (k * 13) % 30]); y += hgt; k++; } }
  edges0.forEach(([y0, hgt], k) => { for (let y = y0; y < y0 + hgt; y++) for (let x = 0; x < PKT; x++) { const o = (y * PKT + x) * 4, dark = y - y0 < 2 || y0 + hgt - y <= 2; const c = dark ? [30, 20, 14] : bcols[k]; pk.data[o] = c[0]; pk.data[o + 1] = c[1]; pk.data[o + 2] = c[2]; pk.data[o + 3] = 255; } });
  const turnPic = (t) => { const u = { w: t.h, h: t.w, data: new Uint8ClampedArray(t.data.length) }; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) for (let c = 0; c < 4; c++) u.data[(x * t.h + y) * 4 + c] = t.data[(y * t.w + x) * 4 + c]; return u; };
  const P1 = planksOf(pk, 24), P2 = planksOf(turnPic(pk), 24);
  ok(`the game finds a plank picture's boards (${P1.n} of ${edges0.length}) and makes it ${P1.scale.toFixed(1)} times smaller, boards run either way in the picture`,
    P1.n === edges0.length && !P1.turned && P2.turned && P1.scale > 3 && P1.scale < 5 && P2.n === P1.n && same(P1.tile.data, P2.tile.data), { n1: P1.n, n2: P2.n, s: P1.scale });
  const oneBoard = (d, tiles, P = PLAN, B = bp, M = mm) => {
    const r = deckRect(d), o = composeGround(P, B, M, r, tiles, { scale: 3 });
    const cols = new Set(bcols.map((c) => c.join())).add('30,20,14');
    let off = 0, mixed = 0;
    const per = new Map();
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const i = (y * o.w + x) * 4, key = `${o.data[i]},${o.data[i + 1]},${o.data[i + 2]}`;
      if (!cols.has(key)) { off++; continue; }
      const s2 = d.along === 'x' ? r.x * 3 + x : r.y * 3 + y, rr = s2 % 24;
      if (rr < 3 || rr > 20 || key === '30,20,14') continue;   /* the seam's half either side */
      const j = Math.floor(s2 / 24);
      if (!per.has(j)) per.set(j, key); else if (per.get(j) !== key) mixed++;
    }
    return { off, mixed, boards: per.size, data: o.data };
  };
  const pm = oneBoard(mill, { boardwalk: { A: pk } }), pw = oneBoard(mainSt, { boardwalk: { A: pk } }, PLANW, bpW, mmW);
  const pmT = oneBoard(mill, { boardwalk: { A: turnPic(pk) } });
  ok(`...and lays each board whole, one of the picture's, across the Mill Bridge (${pm.boards}) and along Main Street (${pw.boards}), every pixel the picture's own colour`,
    pm.off === 0 && pm.mixed === 0 && pw.off === 0 && pw.mixed === 0 && pm.boards === sm.boards && pw.boards === sw.boards && same(pm.data, pmT.data), { pm: [pm.off, pm.mixed], pw: [pw.off, pw.mixed] });
  const mr = deckRect(mill), dHalf = Math.round(mr.w / 2);
  const dWhole = composeGround(PLAN, bp, mm, mr, { boardwalk: { A: pk } }, { scale: 3 });
  const dLh = composeGround(PLAN, bp, mm, { ...mr, w: dHalf }, { boardwalk: { A: pk } }, { scale: 3 });
  const dRh = composeGround(PLAN, bp, mm, { ...mr, x: mr.x + dHalf, w: mr.w - dHalf }, { boardwalk: { A: pk } }, { scale: 3 });
  let pseam = 0;
  for (let y = 0; y < dWhole.h; y++) for (let x = 0; x < dWhole.w; x++) {
    const v = x < dHalf * 3 ? dLh.data[(y * dLh.w + x) * 4] : dRh.data[(y * dRh.w + x - dHalf * 3) * 4];
    if (v !== dWhole.data[(y * dWhole.w + x) * 4]) pseam++;
  }
  ok('...and a deck laid in two halves matches it laid whole', pseam === 0, pseam);
  const ov = overviewPixels(bp, mm, 4);
  const ovAt = (x, y) => { const [bx, by] = cellOf(x, y), o = (Math.floor(by / 4) * ov.w + Math.floor(bx / 4)) * 4; return [ov.data[o], ov.data[o + 1], ov.data[o + 2]]; };
  const commonsCol = mm.catalog.find((e) => e.id === 'commons').color;
  ok('the overview is the whole Wheel at a pixel per 4 x 4 cells, in the plan\'s colours',
    ov.w === Math.ceil(bp.w / 4) && ov.h === Math.ceil(bp.h / 4) && ovAt(cx1, cy1).join() === commonsCol.join() && ovAt(bp.x0 + 10, bp.y0 + 10).join() !== commonsCol.join(),
    { w: ov.w, h: ov.h, commons: ovAt(cx1, cy1), want: commonsCol });

  /* v2.3.2947, owner: "the change between two swatches is still too jarring
     and obvious.  Also layers need to be correct (grass slightly overlapping
     dirt areas) … that border area will need to vary in size depending on
     what two swatches are coming together." */
  const byId = Object.fromEntries(mm.catalog.map((e) => [e.id, e]));
  const rc = (a, b) => edgeRecipe(byId[a], byId[b]);
  const over = (a, b) => { const r = rc(a, b); return !!r && !r.even && r.up === a && r.lo === b; };
  ok('grounds lie in one order: grass over the road, snow over grass, sand over rock, rock over lava; the boardwalks keep their edges',
    over('commons', 'road') && over('frost-2', 'commons') && over('sky-2', 'sky-3') && over('ember-3', 'lava') && over('commons', 'town-yard') &&
    rc('boardwalk', 'commons') === null && rc('boardwalk', 'street') === null && rc('commons', 'commons') === null);
  /* v2.3.2950: alike grounds MIX over a wide zone -- the town square, the
     street and the yards; one meadow and the next; sand and dry earth --
     but a road stays a road, and rock and ice keep their narrow band */
  const mixW = (a, b) => { const r = rc(a, b); return r && r.mix && r.even && r.reach === 0 ? r.ragged : 0; };
  ok('grounds that are much alike mix over a wide zone: the town square, the street and the yards, two meadows, sand and dry earth; not a road, rock or ice',
    mixW('plaza', 'town-yard') >= 30 && mixW('street', 'town-yard') >= 30 && mixW('plaza', 'street') >= 30 && mixW('verdant-1', 'commons') >= 30 &&
    mixW('sky-1', 'sky-2') >= 30 && !mixW('hollows-1', 'road') && !mixW('hollows-2', 'hollows-3') && !mixW('frost-3', 'frost-2') &&
    rc('hollows-2', 'hollows-3').even && rc('hollows-2', 'hollows-3').ragged <= 12,
    { plaza: mixW('plaza', 'town-yard'), road: rc('hollows-1', 'road') });
  /* ...laid, at the owner's own spot: the town square's south edge, just
     below where the bro arrives, where it met the yards along a ruler line.
     Two stand-in pictures (each its own colours, textured so their pixels
     rank): the change must be spread over a wide zone -- the square found
     well below the line and the yard well above it, only one of them far
     off -- and wander along it, every pixel one of the two pictures', and a
     chunk laid in halves the same as whole. */
  const texTile = (T, cols, sd) => {
    const t = { w: T, h: T, data: new Uint8ClampedArray(T * T * 4) };
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const v = (valueNoise(x / 7, y / 7, sd) + valueNoise(x / 23, y / 23, sd + 1)) * 0.5 + 0.5, c = cols[Math.max(0, Math.min(cols.length - 1, Math.floor(v * cols.length)))], o = (y * T + x) * 4;
      t.data[o] = c[0]; t.data[o + 1] = c[1]; t.data[o + 2] = c[2]; t.data[o + 3] = 255;
    }
    return t;
  };
  const sqCols = [[150, 140, 120], [178, 168, 146], [204, 196, 176], [230, 224, 206]], ydCols = [[120, 70, 30], [150, 92, 40], [180, 116, 52], [206, 140, 70]];
  const mixTiles = { plaza: { A: texTile(256, sqCols, 5) }, 'town-yard': { A: texTile(256, ydCols, 9) } };
  /* (v2.3.2975: the square's edge from the plan -- it grew, 217 -> 240) */
  const mixLineY = bp.y0 + (Math.floor((g.cy - bp.y0) / bp.scale) + Math.round(PLAN.town.square / bp.scale)) * bp.scale;
  const mixRM = { x: Math.round(g.cx - 216), y: mixLineY - 64, w: 120, h: 128 };
  const mixed2 = composeGround(PLAN, bp, mm, mixRM, mixTiles, { scale: 3 });
  const mixIsSq = (i) => mm.ids[mixed2.mat[i]] === 'plaza';
  const mixFrac = (dGame) => { const oy = Math.round((64 + dGame / 1.5) * 3); let n = 0; for (let x = 0; x < mixed2.w; x++) if (mixIsSq(oy * mixed2.w + x)) n++; return n / mixed2.w; };
  const mixF = [-60, -30, -12, 0, 12, 30, 60].map((d) => +mixFrac(d).toFixed(2));
  /* where each column last shows the square, going down: it wanders */
  let mixLo = Infinity, mixHi = -Infinity;
  for (let x = 0; x < mixed2.w; x++) { let last = 0; for (let y = 0; y < mixed2.h; y++) if (mixIsSq(y * mixed2.w + x)) last = y; mixLo = Math.min(mixLo, last); mixHi = Math.max(mixHi, last); }
  const mixAllowed = new Set([...sqCols, ...ydCols].map((c) => c.join()));
  let mixForeign = 0;
  for (let i = 0; i < mixed2.data.length; i += 4) if (!mixAllowed.has(`${mixed2.data[i]},${mixed2.data[i + 1]},${mixed2.data[i + 2]}`)) mixForeign++;
  ok(`the town square now mixes into the yards below the bro over a wide zone, not a ruler line (square's share 60, 30, 12 game px above the line to 12, 30, 60 below: ${mixF.join(', ')}; its last pixel wanders ${Math.round((mixHi - mixLo) / 2)} game px)`,
    mixF[0] >= 0.97 && mixF[6] <= 0.03 && mixF[2] > 0.15 && mixF[3] > 0.1 && mixF[3] < 0.9 && mixF[4] < 0.85 && mixF[1] > mixF[3] && mixF[3] > mixF[5] && (mixHi - mixLo) / 2 >= 24 && mixForeign === 0, { mixF, wander: mixHi - mixLo, mixForeign });
  const mixL = composeGround(PLAN, bp, mm, { ...mixRM, w: 60 }, mixTiles, { scale: 3 }), mixR = composeGround(PLAN, bp, mm, { ...mixRM, x: mixRM.x + 60, w: 60 }, mixTiles, { scale: 3 });
  let mseam = 0;
  for (let y = 0; y < mixed2.h; y++) for (let x = 0; x < mixed2.w; x++) {
    const v = x < 180 ? mixL.data[(y * mixL.w + x) * 4] : mixR.data[(y * mixR.w + x - 180) * 4];
    if (v !== mixed2.data[(y * mixed2.w + x) * 4]) mseam++;
  }
  ok('...and it is laid the same in two halves as whole, so chunks still meet with no seam', mseam === 0, mseam);
  /* v2.3.2951: BLEND PICTURES.  Owner, shown the zone alone and with their
     own blended third picture in its middle: "Bottom right looks the best
     by a moderate margin" -- then "Yes build it".  At the same spot, with a
     third stand-in picture (its own bluish colours) for the square and the
     yards: the zone runs square -> blend -> yards, the blend most at the
     line and gone at the zone's sides; every pixel one of the three
     pictures'; `mat` still names only real swatches; chunks still agree;
     and a pair without one -- or a blend handed for a pair that does not
     mix -- changes nothing, to the byte. */
  ok('a blend has one key for its pair, whichever way round, and gives the pair back; blendsUnder lists the pairs under a rectangle that have one',
    blendKey('town-yard', 'plaza') === blendKey('plaza', 'town-yard') && blendKey('plaza', 'town-yard') === 'plaza__town-yard' &&
    JSON.stringify(blendPair('plaza__town-yard')) === '["plaza","town-yard"]' && blendPair('plaza') === null &&
    JSON.stringify(blendsUnder(['town-yard', 'plaza', 'street'], (k) => k !== 'street__town-yard')) === '["plaza__town-yard","plaza__street"]',
    blendsUnder(['town-yard', 'plaza', 'street'], (k) => k !== 'street__town-yard'));
  const blCols = [[70, 110, 150], [92, 132, 172], [114, 154, 194], [136, 176, 216]];
  const blTile = texTile(256, blCols, 13);
  const withBl = composeGround(PLAN, bp, mm, mixRM, mixTiles, { scale: 3, blends: { [blendKey('plaza', 'town-yard')]: blTile } });
  const blSet = new Set(blCols.map((c) => c.join()));
  const isBl = (i) => blSet.has(`${withBl.data[i * 4]},${withBl.data[i * 4 + 1]},${withBl.data[i * 4 + 2]}`);
  const sqSet = new Set(sqCols.map((c) => c.join()));
  const isSqPx = (i) => sqSet.has(`${withBl.data[i * 4]},${withBl.data[i * 4 + 1]},${withBl.data[i * 4 + 2]}`);
  const rowFrac = (dGame, f) => { const oy = Math.round((64 + dGame / 1.5) * 3); let n = 0; for (let x = 0; x < withBl.w; x++) if (f(oy * withBl.w + x)) n++; return +(n / withBl.w).toFixed(2); };
  const blF = [-60, -30, -12, 0, 12, 30, 60].map((d) => rowFrac(d, isBl)), sqF = [-60, 0, 60].map((d) => rowFrac(d, isSqPx));
  const allowed3 = new Set([...sqCols, ...ydCols, ...blCols].map((c) => c.join()));
  let foreign3 = 0, badMat = 0;
  for (let i = 0; i < withBl.data.length; i += 4) if (!allowed3.has(`${withBl.data[i]},${withBl.data[i + 1]},${withBl.data[i + 2]}`)) foreign3++;
  for (let i = 0; i < withBl.mat.length; i++) if (mm.ids[withBl.mat[i]] === undefined) badMat++;
  const blLaid = withBl.blendsLaid.find((b) => b.key === 'plaza__town-yard');
  ok(`with a blend picture, the zone runs square -> blend -> yards: the blend most at the line, none at the zone's sides (its share 60, 30, 12 game px above the line to 12, 30, 60 below: ${blF.join(', ')}); the square still all above and gone below (${sqF.join(', ')})`,
    blF[0] <= 0.02 && blF[6] <= 0.02 && Math.max(blF[2], blF[3], blF[4]) >= 0.3 && Math.max(blF[2], blF[3], blF[4]) > blF[1] && Math.max(blF[2], blF[3], blF[4]) > blF[5] &&
    sqF[0] >= 0.97 && sqF[2] <= 0.03, { blF, sqF });
  ok('...every pixel one of the three pictures\', `mat` still names only real swatches, and the blend is reported laid',
    foreign3 === 0 && badMat === 0 && !!blLaid && blLaid.px > 1000, { foreign3, badMat, laid: withBl.blendsLaid });
  const blOpts = { scale: 3, blends: { [blendKey('plaza', 'town-yard')]: blTile } };
  const blL = composeGround(PLAN, bp, mm, { ...mixRM, w: 60 }, mixTiles, blOpts), blR = composeGround(PLAN, bp, mm, { ...mixRM, x: mixRM.x + 60, w: 60 }, mixTiles, blOpts);
  let blSeam = 0;
  for (let y = 0; y < withBl.h; y++) for (let x = 0; x < withBl.w; x++) {
    const v = x < 180 ? blL.data[(y * blL.w + x) * 4 + 2] : blR.data[(y * blR.w + x - 180) * 4 + 2];
    if (v !== withBl.data[(y * withBl.w + x) * 4 + 2]) blSeam++;
  }
  ok('...laid in two halves the same as whole, so chunks with a blend still meet with no seam', blSeam === 0, blSeam);
  const noBl = composeGround(PLAN, bp, mm, mixRM, mixTiles, { scale: 3, blends: { [blendKey('commons', 'road')]: blTile, [blendKey('plaza', 'street')]: null } });
  let noBlDiff = 0;
  for (let i = 0; i < noBl.data.length; i++) if (noBl.data[i] !== mixed2.data[i]) noBlDiff++;
  ok('...and a blend for a pair that does not mix here (grass over the road), or none at all, changes nothing, to the byte', noBlDiff === 0 && noBl.blendsLaid.length === 0, noBlDiff);
  /* v2.3.2952, the owner on the first preview: "Top of that patch looks
     blended. Bottom looks like it has a noticeable straight edge where it
     transitions" -- the yards turning into the blend along the bottom of
     the Town Hall's plot, just below-left of where the bro arrives.  The
     blend's two changes had half a plain mix's room each and ran into the
     zone's end, beside the plan's straight cell edge; each is now a whole
     plain mix, either side of the blend.  Along that edge, where the yards
     end must wander nearly as much as a plain mix's, with no long straight
     stretch. */
  /* (v2.3.3031: the square is paved under the Town Hall now, so the yards turn into the square
     along the square's NORTH edge, in front of the Guild Hall's porch, where they did along the
     bottom of the Town Hall's plot) */
  const plotCol = Math.floor((g.cx - 170 - bp.x0) / bp.scale), cyMid = Math.floor((g.cy - 440 - bp.y0) / bp.scale);
  let plotLineY = null;
  for (let cy = cyMid; cy < cyMid + 12 && plotLineY === null; cy++) {
    if (mm.ids[mm.mat[cy * bp.w + plotCol]] === 'town-yard' && mm.ids[mm.mat[(cy + 1) * bp.w + plotCol]] === 'plaza') plotLineY = bp.y0 + (cy + 1) * bp.scale;
  }
  const plotR = { x: Math.round(g.cx - 240), y: (plotLineY || 0) - 50, w: 140, h: 100 };
  const ydSet = new Set(ydCols.map((c) => c.join()));
  const yardsEnd = (o) => {
    const isYd = (x, y) => ydSet.has(`${o.data[(y * o.w + x) * 4]},${o.data[(y * o.w + x) * 4 + 1]},${o.data[(y * o.w + x) * 4 + 2]}`);
    const ys = [];
    for (let x = 0; x < o.w; x++) { let y = 0; while (y < o.h - 4 && (isYd(x, y) || isYd(x, y + 1) || isYd(x, y + 2) || isYd(x, y + 3))) y++; ys.push(y); }
    const m = ys.reduce((q, v) => q + v, 0) / ys.length, sd = Math.sqrt(ys.reduce((q, v) => q + (v - m) ** 2, 0) / ys.length);
    let run = 0;
    for (let i = 0; i < ys.length; i++) {
      let lo = ys[i], hi = ys[i], j = i;
      while (j + 1 < ys.length && Math.max(hi, ys[j + 1]) - Math.min(lo, ys[j + 1]) <= 3) { j++; lo = Math.min(lo, ys[j]); hi = Math.max(hi, ys[j]); }
      run = Math.max(run, j - i + 1);
    }
    return { spread: +(sd / 2).toFixed(1), straight: Math.round(run / 2) };
  };
  const plainE = yardsEnd(composeGround(PLAN, bp, mm, plotR, mixTiles, { scale: 3 }));
  const blendE = yardsEnd(composeGround(PLAN, bp, mm, plotR, mixTiles, { scale: 3, blends: { [blendKey('plaza', 'town-yard')]: blTile } }));
  /* (v2.3.2953, "Looks better but could use further improvement": the
     blend's big patches BLEND_BIG as strong in a zone as much wider -- it
     now wanders as far as a plain mix's, 12.4 game px to 12.6 (11 before),
     its straightest stretch 13 game px (17 before).  v2.3.2954: the plain
     mix's own straightest stretch there, 33 game px, was itself a straight
     line -- a patch cut off at its zone's end, or where the square's corner
     meets the street (below) -- and is 13 now too; so the bound is 16) */
  ok(`...and the yards turn into the blend along a ragged line, not a straight one (the square's north edge, before the Guild Hall: it wanders ${blendE.spread} game px against a plain mix's ${plainE.spread}, its straightest stretch ${blendE.straight} game px against ${plainE.straight})`,
    plotLineY !== null && blendE.spread >= 0.85 * plainE.spread && blendE.straight <= 16, { plotLineY, plainE, blendE });
  /* v2.3.2954, the owner zoomed into the town square: "In each of your
     pictures there's a noticeable straight line. I want to avoid that." --
     at a street's corners, where three grounds meet, a patch was cut off
     along the straight line halfway between two of them (only the nearest
     other ground had its say).  Across the whole town, a flat colour a
     swatch, no edge between two grounds may run straight -- along a row, a
     column or either diagonal -- for more than 18 game px (it ran 26 along
     a diagonal; open country's ragged edges run up to 16) */
  {
    const cat2 = groundCatalog(PLAN), flat = {};
    cat2.forEach((e, k) => {
      const T2 = 64, t = { w: T2, h: T2, data: new Uint8ClampedArray(T2 * T2 * 4) };
      for (let y = 0; y < T2; y++) for (let x = 0; x < T2; x++) { const o = (y * T2 + x) * 4, v = valueNoise(x / 5, y / 5, k * 13 + 1) * 0.5 + 0.5; t.data[o] = k; t.data[o + 1] = 200; t.data[o + 2] = Math.floor(v * 255); t.data[o + 3] = 255; }
      flat[e.id] = { A: t };
    });
    const TR = { x: Math.round(g.cx - 384), y: Math.round(g.cy - 384), w: 768, h: 768 };
    const o = composeGround(PLAN, bp, mm, TR, flat, { scale: 3 });
    const W = o.w, H = o.h, lab = new Int16Array(W * H), skip = new Set(['boardwalk', 'water']);
    for (let i = 0; i < W * H; i++) lab[i] = o.data[i * 4 + 1] === 200 && !skip.has(cat2[o.data[i * 4]] && cat2[o.data[i * 4]].id) ? o.data[i * 4] : -1;
    const edgePx = new Uint8Array(W * H);
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x;
      if (lab[i] < 0 || lab[i + 1] < 0 || lab[i + W] < 0) continue;
      if (lab[i] !== lab[i + 1] || lab[i] !== lab[i + W]) edgePx[i] = 1;
    }
    const longest = {};
    for (const [dx, dy, nm, k] of [[1, 0, 'rows', 1], [0, 1, 'columns', 1], [1, 1, 'diagonals \\', Math.SQRT2], [-1, 1, 'diagonals /', Math.SQRT2]]) {
      const starts = [];
      if (dy === 0) for (let y = 0; y < H; y++) starts.push([0, y]);
      else if (dx === 0) for (let x = 0; x < W; x++) starts.push([x, 0]);
      else if (dx === 1) { for (let y = 0; y < H; y++) starts.push([0, y]); for (let x = 1; x < W; x++) starts.push([x, 0]); }
      else { for (let x = 0; x < W; x++) starts.push([x, 0]); for (let y = 1; y < H; y++) starts.push([W - 1, y]); }
      let best = 0;
      for (const [x0, y0] of starts) {
        let run = 0, gap = 0;
        for (let x = x0, y = y0; x >= 0 && y >= 0 && x < W && y < H; x += dx, y += dy) {
          /* (a staircase steps, so the pixel beside counts too) */
          const i = y * W + x, j = dx !== 0 && dy !== 0 ? i + 1 : dx === 0 ? i + 1 : i + W;
          if (edgePx[i] || (j < W * H && edgePx[j])) { run++; gap = 0; if (run > best) best = run; } else if (++gap > 1) run = 0;
        }
      }
      longest[nm] = Math.round((best * k) / 2);
    }
    ok(`...and nowhere in the town does an edge run straight for long, where three grounds meet included (the longest straight stretch: ${Object.entries(longest).map(([n, v]) => `${n} ${v}`).join(', ')} game px)`,
      Object.values(longest).every((v) => v <= 18), longest);
  }
  /* v2.3.2977, the owner, of the town's yards on the grass: "the lines
     between dirt and grass are razor straight".  The test above looks round
     the square, a pixel at a time, and a line that wiggles a few px but runs
     on for 500 game px passes it.  So, on the plan, round the WHOLE town:
     how much of its edge on the grass runs straight along a row or a column
     for 8 cells (192 game px) or more, and the longest (before: 82% of it,
     the longest 552 game px; the town's rectangles grown by a slow wobble). */
  {
    const ri = Object.create(null);
    bp.regionIds.forEach((k, i) => { ri[k] = i; });
    const BW = bp.w, BH = bp.h, cellG = bp.scale * PLAN.worldPxPerArtPx;
    const town = (i) => bp.reg[i] === ri.town;
    const grass = (i) => bp.reg[i] === ri.commons && bp.cls[i] !== C.ocean && bp.cls[i] !== C.river;
    let longest = 0, edgeN = 0, inLong = 0;
    for (const [dx, ox, oy] of [[1, 0, -1], [1, 0, 1], [0, -1, 0], [0, 1, 0]]) {
      const lines = dx ? BH : BW, len = dx ? BW : BH;
      for (let a = 1; a < lines - 1; a++) {
        let run = 0;
        for (let b = 1; b < len; b++) {
          const x = dx ? b : a, y = dx ? a : b, i = y * BW + x;
          if (b < len - 1 && town(i) && grass((y + oy) * BW + x + ox)) { run++; edgeN++; } else { if (run >= 8) inLong += run; longest = Math.max(longest, run); run = 0; }
        }
      }
    }
    /* ...and still one town: no yard cut off out in the grass */
    const seen = new Uint8Array(BW * BH);
    let parts = 0;
    for (let s0 = 0; s0 < BW * BH; s0++) {
      if (seen[s0] || !town(s0)) continue;
      parts++;
      const st = [s0];
      seen[s0] = 1;
      while (st.length) {
        const i = st.pop(), x = i % BW;
        for (const j of [x > 0 ? i - 1 : -1, x < BW - 1 ? i + 1 : -1, i - BW, i + BW]) if (j >= 0 && j < BW * BH && !seen[j] && town(j)) { seen[j] = 1; st.push(j); }
      }
    }
    ok(`the town's edge on the grass wanders: ${Math.round((100 * inLong) / edgeN)}% of it runs straight for 192 game px or more, the longest ${longest * cellG} game px, and the town is one piece (was 82%, 552)`,
      edgeN > 300 && inLong / edgeN <= 0.3 && longest * cellG <= 400 && parts === 1, { edgeN, inLong, longest, parts });
    /* the plots out in the country too: none a rectangle any more */
    const notRect = [];
    for (const l of bp.lots.filter((q) => !q.town && !q.round)) {
      const widths = new Set();
      const x0 = Math.floor((l.x0 - 80 - bp.x0) / bp.scale), x1 = Math.ceil((l.x1 + 80 - bp.x0) / bp.scale);
      const y0 = Math.floor((l.y0 - 80 - bp.y0) / bp.scale), y1 = Math.ceil((l.y1 + 80 - bp.y0) / bp.scale);
      for (let y = y0; y <= y1; y++) {
        let w = 0;
        for (let x = x0; x <= x1; x++) if (bp.cls[y * BW + x] === C.lot) w++;
        if (w) widths.add(w);
      }
      notRect.push([l.id, widths.size]);
    }
    ok(`...and so do the plots out in the country, never a rectangle: ${notRect.map(([id, n]) => `${id} ${n} widths`).join(', ')} across its rows`,
      notRect.length >= 2 && notRect.every(([, n]) => n >= 3), notRect);
  }
  ok("...each pair with its own edge: a road's narrow, sand drifting wider than grass; two of a kind interlock evenly",
    rc('ember-3', 'road').ragged < rc('commons', 'road').ragged && rc('commons', 'road').ragged < rc('sky-2', 'road').ragged &&
    rc('commons', 'road').reach > 0 && rc('verdant-1', 'commons').even && rc('verdant-1', 'commons').reach === 0);
  const contacts = groundContacts(PLAN, bp, mm);
  const landC = contacts.filter((c) => c.a !== 'water' && c.b !== 'water');
  const roadMeets = landC.filter((c) => c.a === 'road' || c.b === 'road').length;
  ok(`${landC.length} pairs of grounds touch on the Wheel, the road alone meeting ${roadMeets}: so the extra prompts are one a ground, not one a pair`,
    landC.length > 150 && roadMeets > 30 && landC.every((c) => c.at && c.n > 0) && contacts[0].n >= contacts[contacts.length - 1].n);
  /* a spoke's stages give way over a wide band, in patches: near the line
     between stages 1 and 2 both are found either side of it, far from it
     only its own */
  const mixed = { near: 0, nearWrong: 0, far: 0, farWrong: 0 };
  const feature = new Set(['road', 'gravel', 'town-yard', 'lava', 'water', 'boardwalk']);
  for (const s of W.spokes) for (let k = -16; k <= 16; k++) for (const side of [-0.6, -0.3, 0, 0.3, 0.6]) {
    const d = k / 10, r = W.tierMid(4.5) + d * W.tierLen;
    const [x, y] = art(spokePoint(s, r, side));
    const m = matAt(x, y);
    if (feature.has(m) || m.startsWith('border')) continue;
    const want = `${s.id}-${d < 0 ? 1 : 2}`, wrong = m !== want;
    if (Math.abs(d) <= 0.35) { mixed.near++; if (wrong) mixed.nearWrong++; }
    if (Math.abs(d) >= 1.2) { mixed.far++; if (wrong) mixed.farWrong++; }
  }
  ok(`a land's stages give way in patches over a wide band (${mixed.nearWrong} of ${mixed.near} samples near the line are the other stage), and not at all far from it`,
    mixed.nearWrong > mixed.near * 0.08 && mixed.farWrong === 0 && mixed.far > 50, mixed);
  const mm2 = materialMap(PLAN, bp);
  ok('...the same every time', same(mm.mat, mm2.mat));
  /* the edge itself, where the commons meets a road away from the town and
     the water: two made swatches, indexed, and the commons' edge pieces */
  const cr = contacts.find((c) => c.a === 'commons' && c.b === 'road');
  /* a square with plenty of both in it, and nothing else near */
  let RC = null;
  for (let tries = 0; tries < 2000 && !RC; tries++) {
    const ang = tries * 0.37, rad = 700 + (tries % 40) * 30;
    const cx = g.cx + Math.cos(ang) * rad, cy = g.cy + Math.sin(ang) * rad;
    const R = { x: Math.round(cx - 48), y: Math.round(cy - 48), w: 96, h: 96 };
    const ids = new Set();
    let nRoad = 0, nAll = 0;
    for (let yy = R.y - 40; yy < R.y + R.h + 40; yy += 8) for (let xx = R.x - 40; xx < R.x + R.w + 40; xx += 8) {
      const m = matAt(xx, yy);
      ids.add(m);
      if (xx >= R.x && xx < R.x + R.w && yy >= R.y && yy < R.y + R.h) { nAll++; if (m === 'road') nRoad++; }
    }
    if (ids.size === 2 && ids.has('commons') && ids.has('road') && nRoad > nAll * 0.3 && nRoad < nAll * 0.7) RC = R;
  }
  const mkIdx = (seed, P) => {
    const T2 = 256, t = { w: T2, h: T2, idx: new Uint8Array(T2 * T2), pal: new Uint8Array(P * 3) };
    const rr = mulberry32(seed);
    for (let i = 0; i < P * 3; i++) t.pal[i] = Math.floor(rr() * 256);
    for (let y = 0; y < T2; y++) for (let x = 0; x < T2; x++) t.idx[y * T2 + x] = (Math.floor(x / 5) * 3 + Math.floor(y / 7) * 5 + Math.floor(rr() * 2)) % P;
    return t;
  };
  const grassT = mkIdx(11, 12), roadT = mkIdx(12, 9);
  /* the pieces: 30 round blobs in one colour no swatch has */
  const PT = 256, piecesT = { w: PT, h: PT, idx: new Uint8Array(PT * PT).fill(EDGE_CLEAR), pal: new Uint8Array([7, 251, 99]) };
  const blob = [];
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) blob.push([x, y]);
  for (let k = 0; k < 30; k++) { const bx = 20 + (k % 6) * 40, by = 20 + Math.floor(k / 6) * 48; for (const [x, y] of blob) piecesT.idx[(by + y) * PT + bx + x] = 0; }
  const eTiles = { commons: { A: grassT, E: piecesT }, road: { A: roadT } };
  const E1 = RC && composeGround(PLAN, bp, mm, RC, eTiles, { scale: 3 });
  const EL = RC && composeGround(PLAN, bp, mm, { ...RC, w: 48 }, eTiles, { scale: 3 }), ER = RC && composeGround(PLAN, bp, mm, { ...RC, x: RC.x + 48, w: 48 }, eTiles, { scale: 3 });
  let eseam = 0;
  if (RC) for (let y = 0; y < 288; y++) for (let x = 0; x < 288; x++) for (let c = 0; c < 4; c++) {
    const v = x < 144 ? EL.data[(y * 144 + x) * 4 + c] : ER.data[(y * 144 + x - 144) * 4 + c];
    if (v !== E1.data[(y * 288 + x) * 4 + c]) eseam++;
  }
  ok('with edges and edge pieces, two halves composed apart still match the whole', !!RC && eseam === 0, { RC, eseam });
  const palOf = (t) => { const out = new Set(); for (let i = 0; i < t.pal.length; i += 3) out.add((t.pal[i] << 16) | (t.pal[i + 1] << 8) | t.pal[i + 2]); return out; };
  const allowed = new Set([...palOf(grassT), ...palOf(roadT), ...palOf(piecesT)]);
  let offPal = 0, grassOnRoad = 0, roadOnGrass = 0, pieceColour = 0;
  const OWp = RC ? E1.w : 0;
  if (RC) for (let y = 0; y < E1.h; y++) for (let x = 0; x < OWp; x++) {
    const i = y * OWp + x, o = i * 4, col = (E1.data[o] << 16) | (E1.data[o + 1] << 8) | E1.data[o + 2];
    if (!allowed.has(col)) offPal++;
    if (col === ((7 << 16) | (251 << 8) | 99)) pieceColour++;
    const cellId = matAt(RC.x + (x + 0.5) / 3, RC.y + (y + 0.5) / 3), laid = mm.ids[E1.mat[i]];
    if (cellId === 'road' && laid === 'commons') grassOnRoad++;
    if (cellId === 'commons' && laid === 'road') roadOnGrass++;
  }
  ok('every pixel of the edge is a pixel of one of the pictures: nothing blended, so the palette holds', !!RC && offPal === 0, { offPal });
  ok(`the grass lies over the road: it reaches onto the road (${grassOnRoad} px) far more than the road shows through it (${roadOnGrass} px), and both happen`,
    grassOnRoad > 2 * roadOnGrass && roadOnGrass > 0, { grassOnRoad, roadOnGrass });
  /* no crumbs: every bit of one ground wholly inside the rectangle is at
     least a tuft (EDGE_BIT, 20 px), and every edge piece is laid whole */
  const seenC = new Uint8Array(OWp * (RC ? E1.h : 0));
  let crumbs = 0, cut = 0, whole = 0, merged = 0;
  const col0 = (i) => (E1.data[i * 4] << 16) | (E1.data[i * 4 + 1] << 8) | E1.data[i * 4 + 2];
  const PIECE = (7 << 16) | (251 << 8) | 99;
  const comps = (key) => {
    seenC.fill(0);
    const out = [];
    for (let i0 = 0; i0 < seenC.length; i0++) {
      if (seenC[i0]) continue;
      const k0 = key(i0);
      let n = 0, edge = false;
      const st = [i0]; seenC[i0] = 1;
      while (st.length) {
        const j = st.pop(); n++;
        const x = j % OWp, y = (j / OWp) | 0;
        if (x === 0 || y === 0 || x === OWp - 1 || y === E1.h - 1) edge = true;
        for (const k of [x > 0 ? j - 1 : -1, x < OWp - 1 ? j + 1 : -1, y > 0 ? j - OWp : -1, y < E1.h - 1 ? j + OWp : -1]) if (k >= 0 && !seenC[k] && key(k) === k0) { seenC[k] = 1; st.push(k); }
      }
      out.push({ k: k0, n, edge });
    }
    return out;
  };
  if (RC) {
    for (const c of comps((i) => E1.mat[i])) if (!c.edge && c.n < 20) { crumbs++; console.log('      ground crumb', mm.ids[c.k], c.n); }
    /* (pieces from the picture's three layers may overlap: a merged pair is
       two whole pieces, bigger than one) */
    for (const c of comps((i) => (col0(i) === PIECE ? 1 : 0))) if (c.k === 1) { if (c.edge) cut++; else if (c.n === blob.length) whole++; else if (c.n > blob.length) merged++; else crumbs++; }
  }
  ok(`no crumbs: every bit of ground an edge leaves is at least a tuft, and the edge pieces are laid whole (${whole} here, each ${blob.length} px)`,
    !!RC && crumbs === 0 && whole >= 1 && pieceColour > 0, { crumbs, whole, merged, cut, pieceColour });
  /* v2.3.2948: put away -- the owner saw no difference -- but kept, and the
     tests above still lay them: off unless the address asks for them */
  ok("edge pieces are put away: off unless the address says ?edgepieces (the studio's, or the game's with ?trial=wheel)",
    EDGE_PIECES === false && !edgePiecesOn('') && !edgePiecesOn(undefined) && !edgePiecesOn('?trial=wheel') && !edgePiecesOn('?noedgepieces=1') &&
    edgePiecesOn('?edgepieces') && edgePiecesOn('?trial=wheel&edgepieces'), { EDGE_PIECES });
  /* v2.3.2955: the blends too -- the owner chose two pictures a pair ("Yeah
     hide it") -- kept, and the tests below still lay them */
  ok("blends are put away: off unless the address says ?blends (the studio's, or the game's with ?trial=wheel)",
    BLENDS === false && !blendsOn('') && !blendsOn(undefined) && !blendsOn('?trial=wheel') && !blendsOn('?edgepieces') && !blendsOn('?noblends=1') &&
    blendsOn('?blends') && blendsOn('?trial=wheel&blends') && blendsOn('?trial=wheel&edgepieces&blends'), { BLENDS });
}

/* ── maxflow ── */
console.log('maxflow');
{
  const rng = mulberry32(7);
  const cost = (w, h, node, term, capR, capD, side) => {
    let c = 0;
    for (let i = 0; i < w * h; i++) {
      if (!node[i]) continue;
      if (term[i] > 0 && !side[i]) c += term[i];
      if (term[i] < 0 && side[i]) c -= term[i];
      if (i % w + 1 < w && node[i + 1] && side[i] !== side[i + 1]) c += capR[i];
      if (i + w < w * h && node[i + w] && side[i] !== side[i + w]) c += capD[i];
    }
    return c;
  };
  let bad = 0;
  for (let t = 0; t < 600; t++) {
    const w = 2 + Math.floor(rng() * 3), h = 2 + Math.floor(rng() * 3), n = w * h;
    const node = new Uint8Array(n), term = new Float64Array(n), capR = new Int32Array(n), capD = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      node[i] = rng() < 0.9 ? 1 : 0;
      const r = rng();
      term[i] = r < 0.15 ? INF : r < 0.3 ? -INF : r < 0.45 ? Math.floor(rng() * 20) : r < 0.6 ? -Math.floor(rng() * 20) : 0;
      capR[i] = Math.floor(rng() * 20); capD[i] = Math.floor(rng() * 20);
    }
    const got = cost(w, h, node, term, capR, capD, gridMinCut(w, h, node, term, capR, capD));
    let best = Infinity;
    for (let m = 0; m < (1 << n); m++) {
      const s = new Uint8Array(n);
      for (let i = 0; i < n; i++) s[i] = (m >> i) & 1;
      best = Math.min(best, cost(w, h, node, term, capR, capD, s));
    }
    if (got !== best) bad++;
  }
  ok('min cut is optimal on 600 random grids (vs brute force)', bad === 0, bad);
}

/* ── fuse ── */
console.log('fuse');
{
  /* a procedural "painting": soft colour fields, tree-like blobs with a lit
     side, winding paths, fine grain -- enough structure to align on */
  const TW = 1200;
  const truth = makeImg(TW, TW);
  const rng = mulberry32(99);
  for (let y = 0; y < TW; y++) for (let x = 0; x < TW; x++) {
    const o = (y * TW + x) * 4, a = fbm(x / 260, y / 260, 5, 4), b = fbm(x / 90, y / 90, 6, 3);
    truth.data[o] = 70 + 40 * a + 20 * b; truth.data[o + 1] = 120 + 35 * a - 15 * b; truth.data[o + 2] = 55 + 25 * b; truth.data[o + 3] = 255;
  }
  for (let k = 0; k < 420; k++) {
    const cx = rng() * TW, cy = rng() * TW, r = 10 + rng() * 26;
    for (let y = Math.max(0, cy - r | 0); y < Math.min(TW, cy + r); y++) for (let x = Math.max(0, cx - r | 0); x < Math.min(TW, cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d > 1) continue;
      const lit = ((x - cx) + (y - cy)) / r < -0.3 ? 30 : 0, o = (y * TW + x) * 4;
      truth.data[o] = 30 + lit; truth.data[o + 1] = 70 + lit; truth.data[o + 2] = 35 + lit;
    }
  }
  for (let y = 0; y < TW; y++) for (let x = 0; x < TW; x++) {
    const n = valueNoise(x / 3, y / 3, 17) * 10, o = (y * TW + x) * 4;
    truth.data[o] += n; truth.data[o + 1] += n; truth.data[o + 2] += n;
  }

  const N = 448, O = 112, P = N - O, G = 3, W = G * P + O;
  const sq = makeImg(W, W);
  const damage = (tc, s1, dx1, dy1) => {
    const g = warpAffine(tc, s1, dx1, dy1);
    const n = N * N;
    for (let ch = 0; ch < 3; ch++) {
      const f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = g.data[i * 4 + ch];
      const lo = blurField(new Float32Array(f), N, N, 2);
      for (let i = 0; i < n; i++) g.data[i * 4 + ch] = (lo[i] + (f[i] - lo[i]) * 0.5 + (rng() - 0.5) * 24) * [1.05, 0.97, 1.02][ch] + 4;
    }
    return g;
  };
  const order = [[1, 1], [1, 0], [2, 1], [1, 2], [0, 1], [0, 0], [2, 0], [2, 2], [0, 2]];
  let worstShift = 0, worstZoom = 0, grades = [];
  for (const [c, r] of order) {
    const x0 = c * P, y0 = r * P, first = c === 1 && r === 1;
    const s1 = first ? 1 : 0.99 + rng() * 0.02, dx1 = first ? 0 : Math.round(rng() * 12 - 6), dy1 = first ? 0 : Math.round(rng() * 12 - 6);
    const gen = damage(crop(truth, x0, y0, N, N), s1, dx1, dy1);
    const world = crop(sq, x0, y0, N, N);
    const painted = (x, y) => x >= 0 && y >= 0 && x < W && y < W && sq.data[(y * W + x) * 4 + 3] > 127 ? 1 : 0;
    const ring = { top: new Uint8Array(N), bottom: new Uint8Array(N), left: new Uint8Array(N), right: new Uint8Array(N) };
    for (let u = 0; u < N; u++) { ring.top[u] = painted(x0 + u, y0 - 1); ring.bottom[u] = painted(x0 + u, y0 + N); ring.left[u] = painted(x0 - 1, y0 + u); ring.right[u] = painted(x0 + N, y0 + u); }
    const res = fuseSquare({ world, squares: world, gen, ring, feather: 12 });
    for (let y = 0; y < N; y++) sq.data.set(res.out.data.subarray(y * N * 4, (y + 1) * N * 4), ((y0 + y) * W + x0) * 4);
    if (!first) {
      const T = res.transform;
      worstShift = Math.max(worstShift, Math.abs(T.dx + dx1 / s1), Math.abs(T.dy + dy1 / s1));
      worstZoom = Math.max(worstZoom, Math.abs(T.s - 1 / s1));
      grades.push(res.rating.grade);
    }
  }
  ok(`alignment undoes the shift (worst error ${worstShift.toFixed(2)} px)`, worstShift < 1, worstShift);
  /* a zoom error matters by how far it moves the square's EDGE (N/2 from the
     centre it scales about); judged against the composite, which carries the
     earlier squares' own sub-pixel errors */
  const edgePx = worstZoom * N / 2;
  ok(`alignment undoes the zoom (worst ${edgePx.toFixed(2)} px at the square's edge)`, edgePx < 1.5, worstZoom);
  ok('every join grades great or ok', grades.every((g) => g === 'great' || g === 'ok'), grades);
  let se = 0, cnt = 0;
  for (let y = 24; y < W - 24; y += 2) for (let x = 24; x < W - 24; x += 2) for (let ch = 0; ch < 3; ch++) {
    const d = sq.data[(y * W + x) * 4 + ch] - truth.data[(y * TW + x) * 4 + ch]; se += d * d; cnt++;
  }
  const psnr = 10 * Math.log10(65025 / (se / cnt));
  ok(`the fused world matches the truth (PSNR ${psnr.toFixed(1)} dB)`, psnr > 24, psnr);

  /* a picture that ignores its template */
  const world = crop(sq, P, P, N, N);
  const ring = { top: new Uint8Array(N).fill(1), bottom: new Uint8Array(N).fill(1), left: new Uint8Array(N).fill(1), right: new Uint8Array(N).fill(1) };
  const other = resample(crop(truth, 0, 0, TW, TW), N, N);
  const res = fuseSquare({ world, squares: world, gen: other, ring, feather: 12 });
  ok('a picture that ignores its template grades bad', res.rating.grade === 'bad', res.rating);
  /* the ring constraint: with every side finished, the square's outer border keeps the old pixels */
  const good = fuseSquare({ world, squares: world, gen: crop(truth, P, P, N, N), ring, feather: 12 });
  let borderSame = true;
  for (let u = 0; u < N && borderSame; u++) for (const [x, y] of [[u, 0], [u, N - 1], [0, u], [N - 1, u]]) {
    const o = (y * N + x) * 4;
    if (Math.abs(good.out.data[o] - world.data[o]) > 2) { borderSame = false; break; }
  }
  ok('with every side finished the border keeps the finished pixels', borderSame);
}

/* ── seamless ── v2.3.2953: the Ground Studio's (and the Style Lab's) tile
   is made to repeat by an overlap cut, not a cross-fade: on the owner's
   pictures the cross-fade left every stone in three quarters of the tile
   see-through.  A ChatGPT-shaped picture -- a coarse pixel grid of four
   colours, stones of three greys with a dark rim, NOT seamless -- must come
   back repeating, every pixel one of its own (a cross-fade makes colours in
   between), as contrasty as it was (averaging two textures is mush:
   docs/TRAPS.md), and a square an overlap of 12-20% smaller. */
console.log('seamless');
{
  const N = 600, d = new Uint8ClampedArray(N * N * 4), rr = mulberry32(2953);
  const ground = [[196, 150, 92], [214, 170, 110], [180, 136, 80], [228, 186, 126]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = ground[(Math.floor(x / 6) * 7 + Math.floor(y / 6) * 13 + (Math.floor(x / 30) + Math.floor(y / 42)) * 3) % 4], o = (y * N + x) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  const greys = [[150, 150, 160], [178, 176, 186], [120, 118, 132]], rim = [70, 66, 80];
  for (let k = 0; k < 40; k++) {
    const cx = rr() * N, cy = rr() * N, r = 8 + rr() * 16, c = greys[k % 3];
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++) {
      const e = Math.hypot(x - cx, y - cy);
      if (e > r) continue;
      const cc = e > r - 2 ? rim : c, o = (y * N + x) * 4;
      d[o] = cc[0]; d[o + 1] = cc[1]; d[o + 2] = cc[2];
    }
  }
  const { seamlessPixels } = await import('../../public/tools/style/process.js');
  const t = seamlessPixels(d, N, N);
  const key = (a, i) => (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
  const own = new Set();
  for (let i = 0; i < d.length; i += 4) own.add(key(d, i));
  let foreign = 0;
  for (let i = 0; i < t.data.length; i += 4) if (!own.has(key(t.data, i))) foreign++;
  const jump = (a, w, i, j) => Math.abs(a[i] - a[j]) + Math.abs(a[i + 1] - a[j + 1]) + Math.abs(a[i + 2] - a[j + 2]);
  const contrast = (a, w, h) => { let s = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) s += jump(a, w, (y * w + x) * 4, (y * w + x + 1) * 4); return s / (h * (w - 1)); };
  let wrapC = 0, wrapR = 0;
  for (let y = 0; y < t.h; y++) wrapC += jump(t.data, t.w, (y * t.w + t.w - 1) * 4, y * t.w * 4);
  for (let x = 0; x < t.w; x++) wrapR += jump(t.data, t.w, ((t.h - 1) * t.w + x) * 4, x * 4);
  const cPic = contrast(d, N, N), cTile = contrast(t.data, t.w, t.h);
  ok(`a picture comes back a square ${t.overlap} px (${(100 * t.overlap / N).toFixed(0)}%) smaller, the overlap its two ends were cut together in`,
    t.w === t.h && t.w === N - t.overlap && t.overlap >= 0.12 * N - 1 && t.overlap <= 0.2 * N + 1, { w: t.w, h: t.h, overlap: t.overlap });
  ok(`...every pixel one of the picture's own: nothing seen through anything (${foreign} pixels of a colour it does not have)`, foreign === 0, foreign);
  ok(`...as contrasty as the picture itself, not mush (${cTile.toFixed(1)} against ${cPic.toFixed(1)})`, cTile >= 0.95 * cPic && cTile <= 1.05 * cPic, { cTile, cPic });
  ok(`...and it repeats: across its own edges it changes no more than between the picture's neighbouring pixels (${(wrapC / t.h).toFixed(1)} and ${(wrapR / t.w).toFixed(1)} against ${cPic.toFixed(1)})`,
    wrapC / t.h <= 2.5 * cPic && wrapR / t.w <= 2.5 * cPic, { wrapC: wrapC / t.h, wrapR: wrapR / t.w, cPic });
  const t2 = seamlessPixels(d, N, N);
  ok('...the same every time', t2.overlap === t.overlap && t2.data.every((v, i) => v === t.data[i]));
}

/* ── v2.3.2961: each ground keeps its own colours ── */
console.log('own colours');
{
  /* Owner, on their commons in the Wheel trial: "It looks like a lot of the
     same green color got clumped together making it look clumpy."  The 128
     colours were cut from every ground at once, and the grass -- one narrow
     band of greens -- got 3.  Here: a grass picture with soft shading, and
     eleven other grounds of other hues; the one palette made from all twelve
     (as the Ground Studio made it) against the grass's own 64. */
  const { ownPalette, coloursOf, mapPixels } = await import('../../public/tools/style/process.js');
  const N = 128, hues = [[96, 140, 52], [214, 186, 122], [236, 240, 248], [200, 72, 30], [120, 118, 132], [52, 110, 170],
    [150, 104, 64], [70, 60, 90], [180, 160, 60], [90, 70, 50], [40, 140, 140], [230, 120, 160]];
  const pic = (c0, seed) => {
    const d = new Uint8ClampedArray(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = (fbm(x / 9, y / 9, seed, 3) - 0.5) * 90, w = (hash2(x, y, seed + 1) - 0.5) * 24, o = (y * N + x) * 4;
      d[o] = c0[0] + v * 0.7 + w; d[o + 1] = c0[1] + v + w; d[o + 2] = c0[2] + v * 0.5 + w; d[o + 3] = 255;
    }
    return d;
  };
  const pics = hues.map((c, k) => pic(c, 11 + k)), grass = pics[0];
  /* the one palette: every picture sampled alike, as one tall atlas */
  const atlas = new Uint8ClampedArray(N * N * 4 * pics.length);
  pics.forEach((d, k) => atlas.set(d, k * d.length));
  const shared = ownPalette(atlas, N, N * pics.length, PIXEL.palette - 8);
  const own = ownPalette(grass, N, N, PIXEL.ownColours);
  const onto = (pal) => { const d = new Uint8ClampedArray(grass); mapPixels(d, N, N, pal); return d; };
  const gS = onto(shared), gO = onto(own);
  const nCol = (d) => coloursOf(d, 100000).length;
  const err = (d) => { let e = 0; for (let i = 0; i < d.length; i += 4) e += Math.abs(d[i] - grass[i]) + Math.abs(d[i + 1] - grass[i + 1]) + Math.abs(d[i + 2] - grass[i + 2]); return e / (N * N); };
  ok(`a ground keeps ${PIXEL.ownColours} colours of its own: the grass ${nCol(gO)} greens where the palette every ground shares leaves it ${nCol(gS)}`,
    PIXEL.ownColours === 64 && nCol(gO) >= 40 && nCol(gO) >= 3 * nCol(gS) && nCol(gO) <= PIXEL.ownColours, { own: nCol(gO), shared: nCol(gS) });
  ok(`...and stays closer to the picture (off by ${err(gO).toFixed(1)} a pixel against ${err(gS).toFixed(1)})`, err(gO) < 0.6 * err(gS), { own: err(gO), shared: err(gS) });
  const again = ownPalette(new Uint8ClampedArray(grass), N, N, PIXEL.ownColours);
  ok('...the same colours every time from the same pixels (the Ground Studio and the game\'s worker agree)', JSON.stringify(again) === JSON.stringify(own));
  /* coloursOf: the colours a picture has, null past the limit; see-through
     pixels are not a colour */
  const two = new Uint8ClampedArray([1, 2, 3, 255, 1, 2, 3, 255, 9, 9, 9, 255, 0, 0, 0, 0]);
  ok('the colours a picture has are read back as its palette, see-through left out; too many gives none',
    JSON.stringify(coloursOf(two)) === '[[1,2,3],[9,9,9]]' && coloursOf(two, 1) === null && coloursOf(gO, 255).length === nCol(gO));
}

/* ── zip ── */
console.log('zip');
{
  const files = [{ name: 'backup.json', data: new TextEncoder().encode('{"a":1}') }, { name: 'squares/F7.png', data: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) }];
  const back = await unzip(zipStore(files));
  ok('a backup zip round-trips', back.length === 2 && back[1].name === 'squares/F7.png' && back[1].data.join() === files[1].data.join() && new TextDecoder().decode(back[0].data) === '{"a":1}');
}

/* ── v2.3.2957: palette PNGs for the game ── */
console.log('palette PNGs');
{
  const { encodePalettePng, paletteOf } = await import('../../public/tools/world/core/png8.js');
  const zlib = await import('node:zlib');
  /* a picture on 100 colours, in clumps (as a swatch is), read back by hand:
     signature, IHDR, PLTE, IDAT inflated, each row's filter byte and numbers */
  const W = 256, H = 192, cols = [];
  for (let k = 0; k < 100; k++) cols.push([(k * 37) & 255, (k * 91 + 17) & 255, (k * 53 + 5) & 255]);
  const px = new Uint8Array(W * H * 4);
  /* (2 x 2 px dots of any of the 100, as busy as a swatch's grit) */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = cols[Math.floor(hash2(x >> 1, y >> 1, 7) * 100)], o = (y * W + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255; }
  const png = Buffer.from(await encodePalettePng(px, W, H));
  const read = (buf) => {
    const out = {}; let o = 8;
    while (o < buf.length) { const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8); (out[type] = out[type] || []).push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
    return out;
  };
  const ch = read(png), ih = ch.IHDR[0], pal = ch.PLTE[0], raw = zlib.inflateSync(Buffer.concat(ch.IDAT));
  let same = true;
  for (let y = 0; y < H && same; y++) {
    if (raw[y * (W + 1)] !== 0) same = false;
    for (let x = 0; x < W && same; x++) { const n = raw[y * (W + 1) + 1 + x], o = (y * W + x) * 4; same = pal[n * 3] === px[o] && pal[n * 3 + 1] === px[o + 1] && pal[n * 3 + 2] === px[o + 2]; }
  }
  ok('a finished tile saved as palette numbers is read back as the very same pixels (a palette PNG: colour type 3, 8 bits, unfiltered rows)',
    png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && ih.readUInt32BE(0) === W && ih.readUInt32BE(4) === H && ih[8] === 8 && ih[9] === 3 && pal.length === 300 && same && !!ch.IEND,
    { size: png.length, palette: pal.length / 3, same });
  /* the full-colour PNG of the same pixels, unfiltered, for scale */
  const fullRaw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) Buffer.from(px.subarray(y * W * 4, (y + 1) * W * 4)).copy(fullRaw, y * (W * 4 + 1) + 1);
  ok(`...and smaller than the same pixels in full colour (${png.length} bytes against ${zlib.deflateSync(fullRaw).length})`, png.length < zlib.deflateSync(fullRaw).length);
  /* never a wrong picture: past 256 colours, or anything see-through, the
     answer is null and the studio keeps the full-colour PNG */
  const many = new Uint8Array(300 * 4);
  for (let i = 0; i < 300; i++) { many[i * 4] = i & 255; many[i * 4 + 1] = i >> 8; many[i * 4 + 3] = 255; }
  const clear = px.slice(); clear[3] = 0;
  ok('...but a picture of more than 256 colours, or with anything see-through, is not saved that way (the full-colour PNG is kept)',
    paletteOf(many, 300) === null && (await encodePalettePng(many, 300, 1)) === null && (await encodePalettePng(clear, W, H)) === null);
  /* v2.3.2964: the Object Studio's pieces stand on nothing -- every pixel
     solid or wholly see-through -- and are saved the same way, number 0
     see-through (a tRNS chunk) */
  const obj = px.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x - W / 2) ** 2 + (y - H / 2) ** 2 > (H / 2.2) ** 2) obj[(y * W + x) * 4 + 3] = 0;
  const opng = Buffer.from(await encodePalettePng(obj, W, H, { clear: true }));
  const och = read(opng), oraw = zlib.inflateSync(Buffer.concat(och.IDAT)), opal = och.PLTE[0];
  let osame = true, holes = 0;
  for (let y = 0; y < H && osame; y++) for (let x = 0; x < W && osame; x++) {
    const n = oraw[y * (W + 1) + 1 + x], o = (y * W + x) * 4;
    if (obj[o + 3] === 0) { holes++; osame = n === 0; } else osame = n > 0 && opal[n * 3] === obj[o] && opal[n * 3 + 1] === obj[o + 1] && opal[n * 3 + 2] === obj[o + 2];
  }
  ok(`an object's piece, with see-through round it, is saved as palette numbers too: number 0 see-through (tRNS), every other pixel its own colour (${holes} see-through)`,
    osame && holes > 1000 && och.tRNS && och.tRNS[0].length === 1 && och.tRNS[0][0] === 0 && opal.length === 303, { osame, holes, pal: opal.length / 3 });
  const half = obj.slice(); half[(Math.floor(H / 2) * W + Math.floor(W / 2)) * 4 + 3] = 128;
  ok('...but a pixel only partly see-through is never saved that way', (await encodePalettePng(half, W, H, { clear: true })) === null && paletteOf(obj, W * H) === null);
}

/* ── v2.3.2964: the Object Studio's catalog and prompts ── */
console.log('objects');
{
  const { objectCatalog, BUILDINGS, GROUPS, ENDS } = await import('../../public/tools/objects/catalog.js');
  const { promptFor: objectPrompt, frameOf, sizeWords, fraction, FRAME_GAME_PX } = await import('../../public/tools/objects/prompts.js');
  const cat = objectCatalog();
  const ids = new Set(cat.map((e) => e.id));
  const groundIds = new Set(groundCatalog(PLAN).map((e) => e.id));
  ok(`every object has its own id, a known group and a ground swatch to stand on (${cat.length} objects)`,
    ids.size === cat.length && cat.every((e) => GROUPS.some((g) => g.id === e.group) && groundIds.has(e.ground)),
    cat.filter((e) => !groundIds.has(e.ground)).map((e) => e.id));
  /* every plot in the plan has its building, under the plot's own id */
  const lots = [PLAN.town.hallLot.id];
  for (const sides of Object.values(PLAN.town.lots)) for (const list of Object.values(sides)) for (const l of list) lots.push(l.id);
  ok(`every one of the town's ${lots.length} plots has its building, under the plot's id, and every building is on a plot`,
    lots.length === 16 && BUILDINGS.length === 16 && lots.every((id) => BUILDINGS.some((b) => b.id === id)) && BUILDINGS.every((b) => lots.includes(b.id) && ENDS[b.end]));
  /* the frame: as tall as a ground swatch covers, so ChatGPT draws its
     pixels the ground's size; every object fits inside it with room */
  ok(`every picture is as tall as a ground swatch covers (${FRAME_GAME_PX} game px), and every object fits inside it with room to spare`,
    FRAME_GAME_PX === PIXEL.groundTile * PIXEL.gamePxPerArtPx && cat.every((e) => { const f = frameOf(e); return e.size <= (e.fit === 'w' ? f.w : f.h) * 0.8 && e.size >= 24; }),
    cat.filter((e) => { const f = frameOf(e); return e.size > (e.fit === 'w' ? f.w : f.h) * 0.8; }).map((e) => e.id));
  ok('sizes in words: a barrel waist-high, a lamp post one and a half people, an oak three, a building three and a half people wide (v2.3.2971: 1.4 times the old plan)',
    sizeWords(cat.find((e) => e.id === 'barrel')) === 'about waist-high on a person' && sizeWords(cat.find((e) => e.id === 'lamp')) === 'about one and a half times as tall as a person' &&
    sizeWords(cat.find((e) => e.id === 'oak')) === 'about three times as tall as a person' && sizeWords(cat.find((e) => e.id === 'blacksmith')) === 'about three and a half times as wide as a person is tall' &&
    BUILDINGS.every((b) => b.size === Math.round(b.sizeWas * 1.4) && b.sizeWas >= 276) &&
    fraction(0.5) === 'half' && fraction(0.1) === 'a tenth');
  const prompts = Object.fromEntries(cat.map((e) => [e.id, objectPrompt(e)]));
  ok('every prompt: HD pixel art, the style key only (never the bro), one flat background to cut away, and the size in words',
    cat.every((e) => { const p = prompts[e.id]; return /BroTown HD pixel art/.test(p) && /Attached is the game's style key/.test(p) && /ONE flat (magenta|bright green) colour/.test(p) && /one fifth as tall as this picture/.test(p) && p.includes(sizeWords(e)) && !/attach(ed)? (your|the|a) (bro|character|hero)/i.test(p); }));
  ok('the pink and purple things are on green, everything else on magenta',
    cat.every((e) => (e.key === 'green') === /ONE flat bright green colour \(#00FF00\)/.test(prompts[e.id])) && ['coral', 'shell', 'toadstool', 'crystal', 'giantflower', 'gemcutter'].every((id) => cat.find((e) => e.id === id).key === 'green'));
  ok('every building\'s prompt is its own: its job, its end of town, its one sign, the porch, square-on, Built by Bros, and its door and storeys against a person',
    BUILDINGS.every((b) => { const p = prompts[b.id]; return p.includes(b.job) && p.includes(ENDS[b.end]) && p.includes(`reads "${b.sign}"`) && p.includes(b.bro) && /raised wooden porch/.test(p) && /Drawn square-on/.test(p) && /Built by Bros/.test(p) && /Its door is a little taller than a person/.test(p); }) &&
    new Set(BUILDINGS.map((b) => prompts[b.id])).size === BUILDINGS.length);
  /* ChatGPT's lettering is unreliable past a word or two (WORLD-BIBLE §12) */
  ok('every sign is one or two words, and only a building or the town gate has one; the rest say no text at all',
    cat.every((e) => (e.sign ? e.sign.split(/\s+/).filter((w) => w !== '&').length <= 2 && (e.kind === 'building' || e.id === 'gate') : /No text, letters or numbers anywhere/.test(prompts[e.id]))));
  /* ── v2.3.2965: sprite sheets ── */
  const { sheetsFor, sheetPrompt, runOf, SHEET, SHEET_KINDS } = await import('../../public/tools/objects/sheets.js');
  const packed = sheetsFor(cat);
  const onSheet = Object.create(null);
  for (const sh of packed.sheets) for (const id of sh.rows.flat()) onSheet[id] = (onSheet[id] || 0) + 1;
  const loose = cat.filter((e) => e.kind !== 'building');
  ok(`sprite sheets: the ${loose.length} objects that are not buildings come on ${packed.sheets.length} sheet pictures, each on exactly one or with a picture of its own (${packed.own.length}), never a building`,
    loose.every((e) => (onSheet[e.id] || 0) + (packed.own.includes(e.id) ? 1 : 0) === 1) && BUILDINGS.every((b) => !onSheet[b.id]) && packed.sheets.length + packed.own.length < loose.length / 2,
    { sheets: packed.sheets.length, own: packed.own });
  const W = SHEET.w - 2 * SHEET.margin, H = SHEET.h - 2 * SHEET.margin;
  ok(`...every sheet one flat background, at most ${SHEET_KINDS} kinds, more than one, and by the sizes asked for its rows fit a wide picture with room between them`,
    packed.sheets.every((sh) => {
      const kinds = sh.rows.flat().map((id) => cat.find((e) => e.id === id));
      const rowsW = sh.rows.map((ids) => ids.reduce((t, id, i) => t + runOf(cat.find((e) => e.id === id)).w + (i ? SHEET.gap : 0), 0));
      const rowsH = sh.rows.map((ids) => Math.max(...ids.map((id) => runOf(cat.find((e) => e.id === id)).h)));
      return kinds.every((e) => (e.key || 'magenta') === sh.key) && kinds.length > 1 && kinds.length <= SHEET_KINDS &&
        rowsW.every((w) => w <= W) && rowsH.reduce((t, h) => t + h, 0) + SHEET.gap * (sh.rows.length - 1) <= H;
    }));
  const town2 = packed.sheets.find((sh) => sh.id === 'town-sheet-2'), sp = sheetPrompt(town2, packed.byId);
  ok("...and a sheet's prompt lists its rows top to bottom, each kind's ones left to right with how many and how big, in the order the studio reads them back",
    packed.sheets.every((sh) => { const p = sheetPrompt(sh, packed.byId); return sh.rows.every((ids, i) => p.includes(`Row ${i + 1}, left to right: `)) && /SPRITE SHEET/.test(p) && /each kind's ones stay together, in the order given/.test(p); }) &&
    sp.indexOf('hitching rails') < sp.indexOf('wooden crates') && /four wooden crates/.test(sp) && /each about waist-high on a person/.test(sp),
    sp.slice(0, 400));
  ok('a set asks for that many different ones, side by side and not touching; the big trees come in a wide picture',
    cat.every((e) => e.count === 1 ? /ONE (object|building)/.test(prompts[e.id]) : new RegExp(`a set of ${['', 'one', 'two', 'three', 'four'][e.count]} .*side by side and not touching`, 's').test(prompts[e.id])) &&
    ['oak', 'pine', 'palm', 'pylon', 'jungletree'].every((id) => /A wide picture \(3:2, landscape\)/.test(prompts[id])));
}

/* ── v2.3.2966: the Wheel's map (the minimap and the world map) ── */
console.log('wheel map');
{
  const { wheelMap, whereWords } = await import('../../public/tools/world/core/wheelmap.js');
  const bpM = buildBlueprint(PLAN);
  const m = wheelMap(PLAN, bpM);
  const inside = (x, y) => x >= 0 && y >= 0 && x <= m.worldW && y <= m.worldH;
  const c = m.worldW / 2;
  ok(`the map names the eight lands, each out along its own spoke from the town (${m.lands.map((l) => l.name).join(', ')})`,
    m.lands.length === 8 && m.lands.every((l) => { const dx = l.x - c, dy = l.y - c, d = Math.hypot(dx, dy); return d > 5000 && (dx * l.ux + dy * l.uy) / d > 0.99; }) && m.hub.town.name === 'BroTown' && Math.abs(m.hub.town.x - c) < 2,
    m.lands.map((l) => [l.id, l.x, l.y]));
  ok('...and each land\'s four stages with their levels, in order outward (32)',
    m.stages.length === 32 && m.lands.every((l) => { const st = m.stages.filter((s) => s.region === l.id); return st.length === 4 && st.every((s, k) => s.k === k && s.levels[0] === k * 20 + 1 && s.levels[1] === (k + 1) * 20 && (k === 0 || Math.hypot(s.x - c, s.y - c) > Math.hypot(st[k - 1].x - c, st[k - 1].y - c))); }));
  const kinds = {};
  for (const p of m.places) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  /* v2.3.3540: five landmarks -- the Goo Grotto added -- the four with a
     tier dungeons, each with its levels for the world map */
  const dungeonMarks = m.places.filter((p) => p.kind === 'landmark' && Array.isArray(p.levels));
  ok(`...the camps (32, each at the end of its stage), the passes (16, at levels 20 and 60), the gates (8, each to its realm) and the landmarks (5, four of them dungeons with their levels: ${dungeonMarks.map((p) => p.name + ' ' + p.levels.join('-')).join(', ')})`,
    kinds.camp === 32 && kinds.pass === 16 && kinds.gate === 8 && kinds.landmark === 5 && dungeonMarks.length === 4
      && dungeonMarks.some((p) => p.region === 'verdant' && p.name === 'the Goo Grotto' && p.levels.join() === '1,5') && m.places.every((p) => inside(p.x, p.y)) &&
    m.places.filter((p) => p.kind === 'camp').every((p) => [20, 40, 60, 80].includes(p.level)) && m.places.filter((p) => p.kind === 'pass').every((p) => p.level === 20 || p.level === 60) &&
    m.places.filter((p) => p.kind === 'gate').every((p) => /the (Dark Sanctum|Light Summit)/.test(p.to)), kinds);
  const before = bpM.routes.reduce((t, r) => t + r.pts.length, 0), after = m.routes.reduce((t, r) => t + r.pts.length / 2, 0);
  ok(`...and the roads, the river and the railway as lines, simplified ${before} points to ${after}, all inside the world, the trunk roads marked`,
    m.routes.length === bpM.routes.length && after < before / 4 && m.routes.every((r) => r.pts.length >= 4 && r.pts.every((v, i) => (i % 2 ? v <= m.worldH : v <= m.worldW) && v >= 0)) && m.routes.filter((r) => r.trunk).length === 8,
    { before, after });
  ok('"where am I" in words: the land, its stage and the levels there; the town and the commons safe',
    JSON.stringify(whereWords(m, 'frost', 2)) === JSON.stringify({ title: 'Frost Ridge', sub: 'the thaw line · Lv 6–10' }) &&
    whereWords(m, 'ember', 16).sub === 'the volcano flanks · Lv 76–80' && whereWords(m, 'town', 0).title === 'BroTown' && /safe/.test(whereWords(m, 'commons', 0).sub),
    [whereWords(m, 'frost', 2), whereWords(m, 'ember', 16)]);
  /* v2.3.3057: the world map's level bands and Bro Pond */
  ok(`...each land's level bands: a tick where every tier of five levels begins, from the commons' edge outward (${m.lands[0].ticks.length / 2} a land), the spoke ${m.spokeHalf * 2} px wide; and Bro Pond named`,
    m.spokeHalf > 1000 && m.lands.every((l) => l.ticks.length === (m.tiers + 1) * 2 && l.ticks.every((v) => v >= 0 && v <= m.worldW)
      && l.ticks.every((v, i) => i < 2 || i % 2 || Math.hypot(l.ticks[i] - c, l.ticks[i + 1] - c) > Math.hypot(l.ticks[i - 2] - c, l.ticks[i - 1] - c)))
      && m.places.some((p) => p.kind === 'pond' && /Bro Pond/.test(p.name)),
    { spokeHalf: m.spokeHalf, ticks: m.lands[0].ticks.slice(0, 6) });
  ok('...small enough to post to the game once (under 40 KB)', JSON.stringify(m).length < 40000, JSON.stringify(m).length);
}

console.log('footsteps');
{
  /* v2.3.2967: each ground its own footstep (footsteps.js, footstepClips.js) */
  const { STEP_SOUNDS, stepOf, steppedIds, NO_STEP } = await import('../../public/tools/world/core/footsteps.js');
  const { FOOTSTEP_CLIPS } = await import('../../src/data/footstepClips.js');
  const { readFileSync, existsSync } = await import('node:fs');
  const cat = groundCatalog(PLAN);
  const ids = (Array.isArray(cat) ? cat : Object.values(cat)).map((e) => e.id);
  const silent = ids.filter((id) => !stepOf(id) && !NO_STEP.includes(id));
  ok(`every one of the plan's ${ids.length} grounds sounds like something underfoot, but the lava (${steppedIds().length} with a sound)`,
    silent.length === 0 && !stepOf('lava') && !stepOf('water') && steppedIds().every((id) => ids.includes(id)) && ids.every((id) => !stepOf(id) || STEP_SOUNDS.includes(stepOf(id))),
    { silent, unknown: steppedIds().filter((id) => !ids.includes(id)) });
  const heard = new Set(ids.map(stepOf).filter(Boolean));
  /* v2.3.2969: by the owner's pictures, and none of them is ash -- it stays
     one of the twelve, a choice in the Ground Studio's menu */
  ok(`...and every sound but ash is used (${[...heard].join(', ')}); ash is only a choice, no picture being ash (v2.3.2969)`,
    STEP_SOUNDS.length === 12 && STEP_SOUNDS.every((s) => heard.has(s) === (s !== 'ash')) &&
    stepOf('ember-2') === 'stone' && stepOf('border-ember-sky') === 'sand' && stepOf('border-ember-frost') === 'stone' && stepOf('mist-2') === 'forest');
  const noClip = STEP_SOUNDS.filter((s) => s !== 'dirt' && !FOOTSTEP_CLIPS[s]);
  ok('every sound but dirt (today\'s footstep-v3) has a clip -- the forest floor grass\'s, until it has its own recording',
    noClip.length === 0 && !FOOTSTEP_CLIPS.dirt && FOOTSTEP_CLIPS.forest === FOOTSTEP_CLIPS.grass, noClip);
  const bad = [];
  let bytes = 0;
  for (const [name, c] of Object.entries(FOOTSTEP_CLIPS)) {
    const f = new URL('../../public' + c.url, import.meta.url);
    if (!existsSync(f)) { bad.push(`${name}: no file`); continue; }
    const b = readFileSync(f);
    if (name !== 'forest') bytes += b.length;
    const mp3 = (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || b.slice(0, 3).toString() === 'ID3';
    if (!mp3) bad.push(`${name}: not an mp3`);
    if (c.key !== 'step-' + (name === 'forest' ? 'grass' : name)) bad.push(`${name}: key ${c.key}`);
    if (!c.steps.length || c.steps.some(([o, d], i) => !(d >= 0.15 && d <= 0.6) || (i && o < c.steps[i - 1][0] + c.steps[i - 1][1]))) bad.push(`${name}: steps ${JSON.stringify(c.steps)}`);
  }
  ok(`...each a small mp3 of single steps, in order, none overlapping the next (${(bytes / 1024).toFixed(0)} KB in all)`, bad.length === 0 && bytes < 300 * 1024, bad);
  /* v2.3.2968: the Ground Studio's copy of the table, and the owner's choices */
  const { cleanSteps, STEP_LABELS } = await import('../../public/tools/world/core/footsteps.js');
  const studio = JSON.parse(readFileSync(new URL('../../public/sfx/footstep/clips.json', import.meta.url), 'utf8')).clips;
  const same = Object.keys(FOOTSTEP_CLIPS).every((k) => studio[k] && studio[k].url === FOOTSTEP_CLIPS[k].url && JSON.stringify(studio[k].steps) === JSON.stringify(FOOTSTEP_CLIPS[k].steps));
  ok("the Ground Studio's copy of the clips (public/sfx/footstep/clips.json) is the game's, with dirt as footstep-v3 plays it and the forest floor marked as grass's (v2.3.2968)",
    same && studio.dirt && studio.dirt.url === '/sfx/footstep/footstep-v3.mp3' && studio.dirt.steps.length === 2 && studio.forest.standIn === 'grass' &&
    STEP_SOUNDS.every((k) => studio[k] && STEP_LABELS[k]), Object.keys(studio));
  const isSw = (id) => ids.includes(id);
  const c1 = cleanSteps(JSON.parse('{"commons":"snow","road":"dirt","frost-3":"lava","nowhere":"mud","__proto__":"ice","plaza":42}'), isSw);
  ok("the owner's sound choices are kept only for real grounds and real sounds, and only where they change something",
    JSON.stringify(Object.keys(c1)) === '["commons"]' && c1.commons === 'snow' && Object.getPrototypeOf(c1) === null &&
    Object.keys(cleanSteps(null, isSw)).length === 0 && Object.keys(cleanSteps('snow', isSw)).length === 0, c1);
}

/* ── v2.3.2971: objects found by count, not by a fixed reach ──
   Owner, 2026-10-02: "Your object detector isn't doing a good job of
   recognizing the objects from the sprite sheet even though there's space
   between the objects."  Sheets drawn here as ChatGPT draws them: closer
   than the prompt's 56 px, some objects in two pieces, specks about. */
console.log('objects found by count (v2.3.2971)');
{
  const { objectBoxes, FIND_CELLS } = await import('../../public/tools/style/process.js');
  const W = 1536, H = 1024;
  const pic = (w = W, h = H) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
  const rect = (p, x, y, w, h) => { for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) p.d[(v * p.w + u) * 4 + 3] = 255; };
  const disc = (p, cx, cy, r) => { for (let v = cy - r; v <= cy + r; v++) for (let u = cx - r; u <= cx + r; u++) if ((u - cx) ** 2 + (v - cy) ** 2 <= r * r) p.d[(v * p.w + u) * 4 + 3] = 255; };
  /* the sheet: row 1 four barrels 14 px apart; row 2 two lamp posts whose
     heads float 6 px over their poles, and three crates 18 px apart; row 3
     two trees (a canopy on its trunk) and four rocks 20 px apart; and specks */
  const s = pic(), want = 4 + 2 + 3 + 2 + 4, truth = [];
  let x = 40;
  for (let i = 0; i < 4; i++) { rect(s, x, 60, 80, 100); truth.push([x, 60, 80, 100]); x += 94; }
  x = 40;
  for (let i = 0; i < 2; i++) { rect(s, x + 26, 300, 28, 22); rect(s, x + 34, 328, 12, 190); truth.push([x + 26, 300, 28, 218]); x += 66; }
  for (let i = 0; i < 3; i++) { rect(s, x, 420, 96, 98); truth.push([x, 420, 96, 98]); x += 114; }
  x = 40;
  for (let i = 0; i < 2; i++) { disc(s, x + 90, 680, 90); rect(s, x + 78, 760, 24, 160); truth.push([x, 590, 181, 330]); x += 200; }
  for (let i = 0; i < 4; i++) { rect(s, x, 850, 70, 70); truth.push([x, 850, 70, 70]); x += 90; }
  for (const [u, v] of [[1400, 100], [900, 200], [1300, 980], [700, 560]]) rect(s, u, v, 3, 3);
  const found = objectBoxes(s.d, s.w, s.h, want, { minArea: 0.15 * 70 * 70, relMin: 0 });
  const near = (b, t) => Math.abs(b.x - t[0]) <= 4 && Math.abs(b.y - t[1]) <= 4 && Math.abs(b.x + b.w - t[0] - t[2]) <= 4 && Math.abs(b.y + b.h - t[1] - t[3]) <= 4;
  const matched = truth.filter((t) => found.boxes.some((b) => near(b, t)));
  ok(`a sheet packed tighter than its prompt asks: all ${want} objects found, each whole -- the barrels 14 px apart, the lamps with their floating heads, the trees, the rocks -- and the specks left out (${found.boxes.length} found)`,
    found.boxes.length === want && matched.length === want, { found: found.boxes.length, missed: truth.filter((t) => !matched.includes(t)), cells: FIND_CELLS });
  /* the same row with one barrel more than asked: kept apart, not glued to
     a neighbour to make the count */
  const e = pic();
  for (let i = 0, u = 40; i < 5; i++, u += 94) rect(e, u, 60, 80, 100);
  const extra = objectBoxes(e.d, e.w, e.h, 4, { relMin: 0.03 });
  ok('ChatGPT drew one barrel more than asked: five found, none glued to another to make the count (the fifth is then "not used")',
    extra.boxes.length === 5 && extra.boxes.every((b) => b.w <= 84), extra.boxes.map((b) => b.w));
  /* one fewer: the three it drew */
  const f = pic();
  for (let i = 0, u = 40; i < 3; i++, u += 94) rect(f, u, 60, 80, 100);
  ok('...and one fewer: the three it drew', objectBoxes(f.d, f.w, f.h, 4).boxes.length === 3);
  /* a set on its own square picture: four barrels 10 px apart (partsOf's
     reach took them as one), and a sign 20 px off the first one's side */
  const g = pic(1024, 1024);
  for (let i = 0, u = 100; i < 4; i++, u += 190) rect(g, u, 400, 180, 240);
  rect(g, 60, 450, 20, 14);
  const set4 = objectBoxes(g.d, g.w, g.h, 4);
  const first = set4.boxes.slice().sort((a, b) => a.x - b.x)[0];
  ok('a set of four barrels 10 px apart comes apart into four, and a small sign beside the first stays with it',
    set4.boxes.length === 4 && first.x <= 62 && set4.boxes.every((b) => b.w <= 252), set4.boxes.map((b) => [b.x, b.w]));
  /* a picture drawn on a scene: what its cut-out leaves of the scene runs
     to the picture's edges -- background, never an object (it once came out
     a piece 2839 px wide, too big for any sprite sheet) */
  const sc = pic(1024, 1024);
  rect(sc, 0, 0, 1024, 300); rect(sc, 0, 0, 200, 1024); rect(sc, 0, 900, 1024, 124);
  rect(sc, 500, 450, 160, 160);
  const scene = objectBoxes(sc.d, sc.w, sc.h, 4);
  ok('a scene left round the edges of a picture is background, not an object: only the bush in the middle is found',
    scene.boxes.length === 1 && scene.boxes[0].x === 500 && scene.boxes[0].w === 160, scene.boxes.map((b) => [b.x, b.y, b.w, b.h]));
}

/* ── v2.3.2975: the objects on the Wheel -- placed, and in the game ──
   Owner, 2026-10-02: "Wire this stuff into the game.  Put mayor bro in town
   too." */
console.log('objects on the Wheel (v2.3.2975)');
{
  const { placeObjects, footprintOf, objectFootprints, mayorSpot, PLACING, TOWN_GARDEN } = await import('../../public/tools/world/core/placing.js');
  const { townPlan } = await import('../../public/tools/world/core/layout.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { pagesByColour, PAGE_COLOURS, PAGE_KINDS } = await import('../../public/tools/objects/atlas.js');
  const { decodePNG } = await import('./png.mjs');
  const fs = await import('node:fs');
  const WPA = PLAN.worldPxPerArtPx;
  const t0 = Date.now();
  const P1 = placeObjects(PLAN, bp);
  const placeMs = Date.now() - t0;
  const P2 = placeObjects(PLAN, buildBlueprint(PLAN));
  const sameArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  ok(`every object on the Wheel is placed (${P1.n}, ${placeMs} ms), the same every time`,
    P1.n > 8000 && P1.n < 40000 && placeMs < 3000 && P1.version === PLACING &&
    ['kind', 'piece', 'flip', 'x', 'y'].every((k) => sameArr(P1[k], P2[k])), { n: P1.n, placeMs });
  const cat = objectCatalog(), byId = Object.fromEntries(cat.map((e) => [e.id, e]));
  const idOf = (i) => P1.kinds[P1.kind[i]];
  const cellOfG = (x, y) => Math.floor(y / WPA / bp.scale) * bp.w + Math.floor(x / WPA / bp.scale);
  const clsAtG = (x, y) => bp.cls[cellOfG(x, y)];
  const regAtG = (x, y) => bp.regionIds[bp.reg[cellOfG(x, y)]];
  const gOf = (ax, ay) => [(ax - bp.x0) * WPA, (ay - bp.y0) * WPA];

  /* the buildings */
  const T = PLAN.town, tp = townPlan(T), townLots = bp.lots.filter((l) => l.town);
  const bAt = Object.create(null);
  for (let i = 0; i < P1.n; i++) if (byId[idOf(i)] && byId[idOf(i)].kind === 'building') bAt[idOf(i)] = [P1.x[i], P1.y[i]];
  ok('every building stands on its own plot, the bottom of its steps on the plot\'s door, the Town Hall too',
    townLots.length === 16 && townLots.every((l) => { const b = bAt[l.id], [fx, fy] = gOf(l.foot.x, l.foot.y); return b && Math.abs(b[0] - fx) < 1 && Math.abs(b[1] - fy) < 1; }), Object.keys(bAt).length);
  /* every door opens to the south onto a street, the square or a walk */
  const shut = townLots.filter((l) => { const [fx, fy] = gOf(l.foot.x, l.foot.y + T.lot.porch + 6); const c = clsAtG(fx, fy); return c !== C.street && c !== C.plaza; });
  ok('every building faces south, as drawn, and its door opens onto a street, the square, the Back Lane or a front walk to Main Street',
    shut.length === 0, shut.map((l) => l.id));
  /* no roof hides another's door */
  const hid = [];
  for (const a of tp.lots) for (const b of tp.lots) {
    if (a === b) continue;
    const tall = a.arm === 'square' ? T.hall.d * 2 : T.lot.tall;
    if (b.foot.x > a.x0 && b.foot.x < a.x1 && b.foot.y > a.foot.y - tall && b.foot.y < a.foot.y) hid.push([a.id, b.id]);
  }
  ok('no building stands so close in front of another that its roof hides that one\'s door', hid.length === 0, hid);
  ok('the plots are as big as the buildings drawn for them: 386 game px wide, 465 tall at most (the tallest is 453)',
    T.lot.w * WPA >= 386 + 12 && T.lot.tall * WPA >= 453 && T.hall.w * WPA >= 406, { w: T.lot.w * WPA, tall: T.lot.tall * WPA });
  /* Main Street: two a side up and down from the square; Market Row's
     north side straight onto the street; its south side and the first ones
     south onto the Back Lane */
  const lane = tp.fronts.find((f) => f.lane);
  const onLane = tp.lots.filter((l) => Math.abs(l.foot.y - lane.y0) < 1).map((l) => l.id).sort();
  ok(`the Back Lane runs behind Market Row from end to end, across Main Street, and six doors open onto it (${onLane.join(', ')})`,
    !!lane && lane.x0 <= -tp.rowEnd && lane.x1 >= tp.rowEnd && onLane.length === 6, onLane);

  /* the town's furniture */
  const townKinds = new Set(cat.filter((e) => e.group === 'town').map((e) => e.id));
  const inTownIds = [];
  for (let i = 0; i < P1.n; i++) if (regAtG(P1.x[i], P1.y[i]) === 'town') inTownIds.push(idOf(i));
  const gates = [];
  for (let i = 0; i < P1.n; i++) if (idOf(i) === 'gate') gates.push([P1.x[i], P1.y[i]]);
  /* (v2.3.3031: and its gardens -- trees, bushes, flowers, stones, a haystack, the ore yard's cart and coal -- but no
     other wild thing: placing.js townGrounds, TOWN_GARDEN) */
  ok(`the town has its furniture -- lamps, benches, the well, the bragging board, barrels, crates, hay, troughs, hitching rails, the cart, signposts -- and its gardens, nothing else wild (${inTownIds.length} things)`,
    ['lamp', 'bench', 'well', 'noticeboard', 'barrel', 'crate', 'haybale', 'trough', 'hitch', 'cart', 'signpost'].every((k) => inTownIds.includes(k)) &&
    inTownIds.every((k) => townKinds.has(k) || byId[k].kind === 'building' || TOWN_GARDEN.includes(k)), [...new Set(inTownIds)]);
  const gb = gates.map(([x, y]) => footprintOf('gate', 'prop', x, y, 270, 170));
  const [mx0, mx1] = [gOf(gridInfo(PLAN).cx - T.main, 0)[0], gOf(gridInfo(PLAN).cx + T.main, 0)[0]];
  ok('the town gate stands over Main Street at both ends, its two posts beside the street and the street open between them',
    gates.length === 2 && gb.every((b) => b.length === 2 && b[0].x1 < mx0 + 30 && b[1].x0 > mx1 - 30), gb.map((b) => b.map((q) => Math.round(q.x0))));

  /* nature: on the land, off everything else */
  const wild = new Set(cat.filter((e) => e.kind === 'nature').map((e) => e.id));
  const TALL = new Set(['oak', 'orchard', 'pine', 'birch', 'deadtree', 'palm', 'hoodoo', 'pylon', 'coil', 'netpole', 'slimetree', 'mangrove', 'jungletree', 'wildfruit']);
  const badSpot = [], wrongLand = [], tooNear = [];
  const free = (c) => c === C.ground || c === C.obstacle;
  let big = 0, bigInClump = 0;
  for (let i = 0; i < P1.n; i++) {
    const id = idOf(i);
    if (!wild.has(id)) continue;
    const x = P1.x[i], y = P1.y[i], c = clsAtG(x, y), r = regAtG(x, y);
    if (!free(c)) badSpot.push([id, CLASS_IDS[c]]);
    if (r !== byId[id].group && !(r === 'town' && TOWN_GARDEN.includes(id))) wrongLand.push([id, r]);
    /* the trees, pylons and rock stacks (the kinds only the tall layer
       places): a free cell all round the one they stand in */
    if (TALL.has(id)) {
      big++;
      if (c === C.obstacle) bigInClump++;
      for (const [u, v] of [[-24, 0], [24, 0], [0, -24], [0, 24]]) { const cc = clsAtG(x + u, y + v); if (!free(cc)) { tooNear.push([id, CLASS_IDS[cc]]); break; } }
    }
  }
  ok('nothing wild stands on a road, a street, a bridge, the railway, water, lava, a cliff, a plot, a camp, a landmark or a gate', badSpot.length === 0, badSpot.slice(0, 6));
  ok('every land grows only its own things: no pine in the dunes, no cactus in the snow', wrongLand.length === 0, wrongLand.slice(0, 6));
  ok('a tree or anything tall keeps a cell (24 game px) all round from a road, water or a cliff, so no trunk stands in one', tooNear.length === 0, tooNear.slice(0, 6));
  ok(`the plan's obstacle clumps are woods and rock fields at last: most of the tall things stand in them (${bigInClump} of ${big})`,
    big > 2000 && bigInClump / big > 0.5, { big, bigInClump });
  const perLand = Object.create(null);
  for (let i = 0; i < P1.n; i++) { const g = byId[idOf(i)].group; perLand[g] = (perLand[g] || 0) + 1; }
  ok('every land has its things', ['commons', 'frost', 'ember', 'sky', 'hollows', 'thunder', 'tidal', 'mist', 'verdant'].every((g) => perLand[g] > 150), perLand);
  /* the shore things by the water */
  const isWet = (c) => c === C.water || c === C.river || c === C.ocean;
  let shoreN = 0, shoreNear = 0;
  for (let i = 0; i < P1.n; i++) {
    if (!['driftwood', 'rowboat', 'netpole', 'shell'].includes(idOf(i))) continue;
    shoreN++;
    let near = false;
    for (let d = 24; d <= 96 && !near; d += 24) for (const [u, v] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, -d], [-d, d], [d, d]]) if (isWet(clsAtG(P1.x[i] + u * 0.75, P1.y[i] + v * 0.75)) || isWet(clsAtG(P1.x[i] + u, P1.y[i] + v))) { near = true; break; }
    if (near) shoreNear++;
  }
  ok(`the sea caves' driftwood, boats, nets and shells are mostly by the water (${shoreNear} of ${shoreN} within 96 game px)`, shoreN > 100 && shoreNear / shoreN > 0.5, { shoreN, shoreNear });

  /* the game's pictures and footprints */
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url)));
  const foot = objectFootprints(P1, man);
  const hall = P1.kinds.indexOf('townhall');
  /* v2.3.2976: the Town Hall came, the owner: "Town hall should be there but
     here it is again" -- every kind placed now has its picture */
  ok(`every object placed has its picture, the Town Hall too, and its footprint (${man.objects.length} kinds)`,
    foot.present[hall] === 1 && foot.present.every((v) => v === 1) && man.objects.length === P1.kinds.length && foot.boxes.length > 4 * 5000, { present: foot.present.reduce((a, b) => a + b, 0), kinds: P1.kinds.length });
  /* ...and one with none is neither drawn nor in anyone's way: the game's
     copy as it was before the Town Hall came */
  const noHall = objectFootprints(P1, { ...man, objects: man.objects.filter((o) => o.id !== 'townhall') });
  let hallAt = -1;
  for (let i = 0; i < P1.n && hallAt < 0; i++) if (P1.kind[i] === hall) hallAt = i;
  ok('...and an object with no picture yet is not drawn and stops nobody (the copy before the Town Hall came)',
    hallAt >= 0 && noHall.present[hall] === 0 && noHall.boxOf[hallAt + 1] === noHall.boxOf[hallAt] && foot.boxOf[hallAt + 1] > foot.boxOf[hallAt], { hallAt });
  const boxes = [];
  for (let i = 0; i < P1.n; i++) for (let b = foot.boxOf[i]; b < foot.boxOf[i + 1]; b++) boxes.push([foot.boxes[b * 4], foot.boxes[b * 4 + 1], foot.boxes[b * 4 + 2], foot.boxes[b * 4 + 3], idOf(i)]);
  const g0 = gridInfo(PLAN);
  const [arX, arY] = gOf(g0.cx, g0.cy + 0.25 * g0.P);
  const ms = mayorSpot(PLAN, bp);
  const inside = (x, y, m = 0) => boxes.filter((q) => x > q[0] - m && x < q[2] + m && y > q[1] - m && y < q[3] + m).map((q) => q[4]);
  ok('where you arrive and where Mayor Bro stands are clear of every footprint, with room round them',
    inside(arX, arY, 40).length === 0 && !!ms && inside(ms.x, ms.y, 24).length === 0 && regAtG(ms.x, ms.y) === 'town' && clsAtG(ms.x, ms.y) === C.plaza,
    { arrival: inside(arX, arY, 40), mayor: ms && inside(ms.x, ms.y, 24) });
  /* a building's footprint: its plot's width, back from its door */
  const bBox = boxes.filter((q) => byId[q[4]].kind === 'building');
  ok('each building stops you on its own plot: its width, and back from its porch half its height (the roof you walk behind)',
    bBox.length === 16 && bBox.every((q) => { const l = townLots.find((t) => t.id === q[4]); const [x0, y0] = gOf(l.x0, l.y0), [x1, y1] = gOf(l.x1, l.y1); return q[0] >= x0 - 2 && q[2] <= x1 + 2 && Math.abs(q[3] - y1) < 1 && q[3] - q[1] > 140; }), bBox.length);
  /* v2.3.2976: the door check above went by the plan's height budgets; with
     all seventeen pictures in, by the pictures themselves -- one drawn in
     front of another's door would hide it */
  const picOf = Object.create(null);
  for (const o of man.objects) if (o.kind === 'building' && o.pieces.length) picOf[o.id] = o.pieces[0];
  const covered = [];
  for (const a of tp.lots) for (const b of tp.lots) {
    const p = picOf[a.id];
    if (a === b || !p) continue;
    const hw = p.gameW / WPA / 2, h = p.gameH / WPA;
    if (b.foot.x > a.foot.x - hw && b.foot.x < a.foot.x + hw && b.foot.y > a.foot.y - h && b.foot.y < a.foot.y) covered.push([a.id, b.id]);
  }
  ok(`...and as drawn: no building's picture covers another's door, all ${Object.keys(picOf).length} of them (the Town Hall ${picOf.townhall ? `${picOf.townhall.gameW} x ${picOf.townhall.gameH}` : 'missing'} game px)`,
    Object.keys(picOf).length === 16 && covered.length === 0, covered);

  /* the sprite sheets: palette PNGs, a few objects a page, a building a page */
  const dir = new URL('../../public/world/objects/', import.meta.url);
  let palette = 0, bytes = 0, framesOk = true, maxCol = 0;
  const buildingPages = man.atlases.filter((a) => a.group === 'buildings');
  for (const a of man.atlases) {
    const buf = fs.readFileSync(new URL(a.image, dir));
    bytes += buf.length;
    if (buf[25] === 3) palette++;
    const sheet = JSON.parse(fs.readFileSync(new URL(a.sheet, dir)));
    const img = decodePNG(buf);
    const cols = new Set();
    for (let o = 0; o < img.data.length; o += 4) if (img.data[o + 3]) cols.add((img.data[o] << 16) | (img.data[o + 1] << 8) | img.data[o + 2]);
    maxCol = Math.max(maxCol, cols.size);
    for (const o of man.objects) for (const pc of o.pieces) if (pc.atlas === a.name) {
      const fr = sheet.frames[pc.frame];
      if (!fr || fr.frame.w !== pc.w || fr.frame.h !== pc.h || fr.anchor.x !== 0.5 || fr.anchor.y !== 1 || Math.abs(pc.gameW - pc.w / 2) > 0.01) framesOk = false;
    }
  }
  ok(`the game's objects are ${man.atlases.length} sprite sheets, every one a palette PNG of ${PAGE_COLOURS} colours or fewer (at most ${maxCol}): ${(bytes / 1048576).toFixed(1)} MB, where one full-colour sheet a land was 15.7`,
    palette === man.atlases.length && maxCol <= PAGE_COLOURS && bytes < 7 * 1048576, { palette, bytes, maxCol });
  ok('...each building a page of its own, so only the ones near you are in memory', buildingPages.length === 16 && buildingPages.every((a) => a.kinds.length === PAGE_KINDS.buildings), buildingPages.length);
  ok('...every object\'s every piece a frame of its page, its size, its anchor at its foot, 2 px a game px', framesOk);
  /* the packer itself: kinds join a page while their colours fit */
  const fake = (id, n, w = 60, h = 60) => ({ id, colours: new Set(Array.from({ length: n }, (_, k) => (id.length << 16) + k * 7 + id.charCodeAt(0) * 1000)), items: [{ name: id + '-1', w, h }] });
  const pg = pagesByColour([fake('a', 64), fake('bb', 64), fake('ccc', 64), fake('dddd', 64), fake('eeeee', 64)]);
  const pg1 = pagesByColour([fake('a', 64), fake('bb', 64)], { kinds: 1 });
  ok('the packer puts kinds on a page while their colours together fit a palette PNG: three of 64 colours a page, then the next',
    pg.length === 2 && pg[0].objects.length === 3 && pg[0].colours <= 255 && pg1.length === 2, pg.map((p) => p.objects));
}

/* ── v2.3.2980: the water's own pictures ──
   Owner: "I don't see anywhere to add water in the ground studio and also
   give me the prompts."  Three swatches -- the open sea, its shallows along
   the shore, fresh water -- each a look of the one water material. */
console.log("the water's pictures (v2.3.2980)");
{
  const { WATER_SWATCHES, swatchesUnder: under } = await import('../../public/tools/world/core/ground.js');
  const { promptFor } = await import('../../public/tools/ground/prompts.js');
  const { NO_DIRECTION } = await import('../../public/tools/style/bible.js');
  const { stepOf } = await import('../../public/tools/world/core/footsteps.js');
  const mmW = materialMap(PLAN, bp);
  const cat = groundCatalog(PLAN);
  const solid = (r, gg, b) => { const T = 16, t = { w: T, h: T, data: new Uint8ClampedArray(T * T * 4) }; for (let i = 0; i < T * T; i++) t.data.set([r, gg, b, 255], i * 4); return t; };
  const SEA = [200, 0, 0], SHALLOWS = [0, 200, 0], FRESH = [0, 0, 200];
  const wtiles = { sea: { A: solid(...SEA) }, shallows: { A: solid(...SHALLOWS) }, fresh: { A: solid(...FRESH) } };
  const tally = (out) => {
    const n = { sea: 0, shallows: 0, fresh: 0, foam: 0, other: 0, water: 0 };
    for (let i = 0; i < out.w * out.h; i++) {
      if (mmW.ids[out.mat[i]] !== 'water') continue;
      n.water++;
      const r = out.data[i * 4], gg = out.data[i * 4 + 1], b = out.data[i * 4 + 2];
      if (r === 200 && gg === 0 && b === 0) n.sea++;
      else if (r === 0 && gg === 200 && b === 0) n.shallows++;
      else if (r === 0 && gg === 0 && b === 200) n.fresh++;
      else if (r === 226 && gg === 238 && b === 240) n.foam++;
      else n.other++;
    }
    return n;
  };
  ok('the Ground Studio has the water\'s three pictures, in a Water group, not walked on',
    WATER_SWATCHES.join() === 'sea,shallows,fresh' && WATER_SWATCHES.every((id) => { const e = cat.find((q) => q.id === id); return e && e.group === 'water' && e.water && e.kind === 'liquid'; })
    && WATER_SWATCHES.every((id) => !stepOf(id)), WATER_SWATCHES);
  const pr = promptFor(cat.find((q) => q.id === 'sea'));
  ok('...each with a prompt for a seamless square of WATER, running no one way, its foam left to the game',
    /^A seamless, tileable square texture of water/.test(pr) && pr.includes(NO_DIRECTION) && /no shore, no foam/.test(pr) && WATER_SWATCHES.every((id) => promptFor(cat.find((q) => q.id === id)).includes(cat.find((q) => q.id === id).brief)));
  /* the Mill Bridge's river (fresh) and the sea in the Wheel's corner */
  const [mx, my] = art([-2.02, 0]);
  const Rm = { x: Math.round(mx - 64), y: Math.round(my - 64), w: 128, h: 128 };
  /* out from the centre between two spokes: the shore, and open sea well past it */
  const [ccx, ccy] = art([0, 0]);
  const ang = Math.atan2(W.spokes[0].uy + W.spokes[1].uy, W.spokes[0].ux + W.spokes[1].ux);
  const clsAt = (x, y) => bp.cls[Math.floor((y - bp.y0) / bp.scale) * bp.w + Math.floor((x - bp.x0) / bp.scale)];
  const along = (r) => [ccx + Math.cos(ang) * r, ccy + Math.sin(ang) * r];
  let shoreR = null;
  for (let r = 300; r < 9000 && shoreR == null; r += 4) if (clsAt(...along(r)) === C.ocean) shoreR = r;
  let deepR = null;
  for (let r = shoreR + 300; r < 12000 && deepR == null; r += 16) {
    const [x, y] = along(r);
    let all = true;
    /* (the shallows reach about 100 art px out from any land, rocks and all) */
    for (let dy = -208; dy <= 256 && all; dy += 8) for (let dx = -208; dx <= 256 && all; dx += 8) all = clsAt(x + dx, y + dy) === C.ocean;
    if (all) deepR = r;
  }
  const [dx0, dy0] = along(deepR);
  const Rs = { x: Math.round(dx0), y: Math.round(dy0), w: 48, h: 48 };
  ok('a piece over water asks for the water\'s pictures', WATER_SWATCHES.every((id) => under(bp, mmW, Rs).has(id) && under(bp, mmW, Rm).has(id)));
  const plainS = tally(composeGround(PLAN, bp, mmW, Rs, {}, { scale: 3 }));
  ok('until one is made, the water is drawn in the plan\'s blues exactly as before', plainS.water > 0 && plainS.sea + plainS.shallows + plainS.fresh === 0, plainS);
  const seaT = tally(composeGround(PLAN, bp, mmW, Rs, wtiles, { scale: 3 }));
  ok(`the open sea is drawn from the sea's picture (${seaT.sea} of ${seaT.water} px)`, seaT.water > 0 && seaT.sea === seaT.water, seaT);
  const rivT = tally(composeGround(PLAN, bp, mmW, Rm, wtiles, { scale: 3 }));
  ok(`a river is drawn from the fresh water's alone (${rivT.fresh} px, ${rivT.foam} of foam at its banks)`, rivT.fresh > 200 && rivT.sea === 0 && rivT.shallows === 0 && rivT.foam > 0 && rivT.other === 0, rivT);
  /* a shore, from the land out past the shallows (about 60 art px of them) */
  const [shx, shy] = along(shoreR + 64);
  const Rc = { x: Math.round(shx - 96), y: Math.round(shy - 96), w: 192, h: 192 };
  const shT = tally(composeGround(PLAN, bp, mmW, Rc, wtiles, { scale: 3 }));
  ok(`along a shore: foam at the edge, the shallows' picture, then the sea's (${shT.foam} / ${shT.shallows} / ${shT.sea} px)`,
    shT.foam > 0 && shT.shallows > 0 && shT.sea > 0 && shT.other === 0, shT);
  /* pieces laid apart still meet: the look is a function of where it is */
  const whole = composeGround(PLAN, bp, mmW, Rc, wtiles, { scale: 3 });
  const lh = composeGround(PLAN, bp, mmW, { ...Rc, w: 96 }, wtiles, { scale: 3 }), rh = composeGround(PLAN, bp, mmW, { ...Rc, x: Rc.x + 96, w: 96 }, wtiles, { scale: 3 });
  let wseam = 0;
  for (let y = 0; y < whole.h; y++) for (let x = 0; x < whole.w; x++) for (let c2 = 0; c2 < 4; c2++) {
    const v = x < 288 ? lh.data[(y * 288 + x) * 4 + c2] : rh.data[(y * 288 + x - 288) * 4 + c2];
    if (v !== whole.data[(y * whole.w + x) * 4 + c2]) wseam++;
  }
  ok('...and two halves of a shore laid apart match the whole, water and all', wseam === 0, wseam);

  /* v2.3.2984: the owner made the sea and its shallows ("Is this what you
     need for water?") and not fresh water yet -- a look not made yet
     borrows one that is, never the plan's flat blue beside real pictures */
  const { SHALLOW_CELLS, SHALLOW_WANDER } = await import('../../public/tools/world/core/ground.js');
  const twoT = { sea: wtiles.sea, shallows: wtiles.shallows };
  const riv2 = tally(composeGround(PLAN, bp, mmW, Rm, twoT, { scale: 3 }));
  ok(`with fresh water not made yet, a river takes the shallows' picture (${riv2.shallows} of ${riv2.water} px)`,
    riv2.shallows > 200 && riv2.sea === 0 && riv2.fresh === 0 && riv2.other === 0, riv2);
  const seaOnly = tally(composeGround(PLAN, bp, mmW, Rc, { sea: wtiles.sea }, { scale: 3 }));
  ok('...and with only the sea made, every water px but the foam is the sea\'s', seaOnly.sea > 0 && seaOnly.sea + seaOnly.foam === seaOnly.water, seaOnly);
  /* the shallows reach about SHALLOW_CELLS (24 game px each) out from the
     shore -- until v2.3.2984 about 2, a line one bro wide round every coast:
     across each spoke's coast, square on, at its outer stages */
  const looks = (out, x, y) => {
    const i = y * out.w + x, r = out.data[i * 4], gg = out.data[i * 4 + 1], b = out.data[i * 4 + 2];
    if (mmW.ids[out.mat[i]] !== 'water') return '.';
    return r === 200 && gg === 0 && b === 0 ? 'S' : r === 0 && gg === 200 && b === 0 ? 'h' : r === 0 && gg === 0 && b === 200 ? 'f' : '~';
  };
  const runs = [];
  for (const s of W.spokes) for (const t of [2, 3]) for (const side of [-1, 1]) {
    let q0 = null;
    for (let q = 0; q < 3 && q0 == null; q += 1 / 96) { const [x, y] = art(spokePoint(s, W.tierMid(t), side * q)); if (clsAt(x, y) === C.ocean) q0 = q; }
    if (q0 == null) continue;
    const [ax0, ay0] = art(spokePoint(s, W.tierMid(t), side * (q0 - 2 / 96)));
    const [ax1, ay1] = art(spokePoint(s, W.tierMid(t), side * (q0 + 26 / 96)));
    const R = { x: Math.floor(Math.min(ax0, ax1)) - 2, y: Math.floor(Math.min(ay0, ay1)) - 2 };
    R.w = Math.ceil(Math.max(ax0, ax1)) + 2 - R.x; R.h = Math.ceil(Math.max(ay0, ay1)) + 2 - R.y;
    const out = composeGround(PLAN, bp, mmW, R, twoT, { scale: 1 });
    let line = '';
    for (let k = 0; k <= 112; k++) {
      const u = k / 112, x = Math.floor(ax0 + (ax1 - ax0) * u) - R.x, y = Math.floor(ay0 + (ay1 - ay0) * u) - R.y;
      line += looks(out, x, y);
    }
    /* from the first water to the first open sea, art px (2 a step) */
    const w0 = line.search(/[Sh~]/), s0 = line.indexOf('S', w0);
    if (w0 < 0 || s0 < 0 || /\./.test(line.slice(w0, s0))) continue;
    runs.push((s0 - w0) * 2);
  }
  runs.sort((a, b) => a - b);
  const med = runs[runs.length >> 1];
  ok(`the shallows reach about ${SHALLOW_CELLS} cells out from a coast (median ${med} art px over ${runs.length} coasts, ${runs[0]}-${runs[runs.length - 1]})`,
    runs.length >= 20 && med >= (SHALLOW_CELLS - 1.5) * 16 && med <= (SHALLOW_CELLS + 1) * 16
    && runs[0] >= (SHALLOW_CELLS - SHALLOW_WANDER - 1) * 16 && runs[runs.length - 1] <= (SHALLOW_CELLS + SHALLOW_WANDER + 1) * 16, runs);
  /* a river's mouth, or a pond that meets the sea, opens into the shallows:
     fresh water never touches the deep sea's blue */
  const mouths = [];
  for (let i = 0; i < bp.w * bp.h && mouths.length < 400; i += 7) {
    const c = bp.cls[i];
    if (c !== C.river && c !== C.water) continue;
    const x = i % bp.w, y = (i / bp.w) | 0;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => bp.cls[(y + dy) * bp.w + x + dx] === C.ocean)) mouths.push([x, y]);
  }
  let touch = 0, mouthsSeen = 0, freshPx = 0;
  for (let k = 0; k < mouths.length; k += Math.max(1, Math.floor(mouths.length / 8))) {
    const [x, y] = mouths[k], ax = bp.x0 + (x + 0.5) * bp.scale, ay = bp.y0 + (y + 0.5) * bp.scale;
    const out = composeGround(PLAN, bp, mmW, { x: Math.round(ax - 80), y: Math.round(ay - 80), w: 160, h: 160 }, wtiles, { scale: 1 });
    mouthsSeen++;
    for (let py = 0; py < out.h; py++) for (let px = 0; px < out.w; px++) {
      if (looks(out, px, py) !== 'f') continue;
      freshPx++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const qx = px + dx, qy = py + dy;
        if (qx >= 0 && qy >= 0 && qx < out.w && qy < out.h && looks(out, qx, qy) === 'S') touch++;
      }
    }
  }
  ok(`where fresh water meets the sea it opens into the shallows: no fresh px beside the deep sea's (${mouthsSeen} mouths, ${freshPx} fresh px)`,
    mouthsSeen >= 4 && freshPx > 1000 && touch === 0, { mouths: mouths.length, touch });
  /* the game's ground worker keeps a SLIM blueprint -- ground-worker.js
     init: { w, h, scale, x0, y0 }, no classes -- and the water's look must
     come from what it keeps (the materials and their fresh bits): the day
     the first water pictures came, reading the classes there broke every
     piece with water in it ("Cannot read properties of undefined") */
  const slim = { w: bp.w, h: bp.h, scale: bp.scale, x0: bp.x0, y0: bp.y0 };
  const slimRuns = [[Rc, twoT], [Rm, twoT], [Rc, wtiles], [Rm, wtiles]].map(([R, T]) => {
    const want = composeGround(PLAN, bp, mmW, R, T, { scale: 3 });
    try {
      const got = composeGround(PLAN, slim, mmW, R, T, { scale: 3 });
      let d = 0;
      for (let i = 0; i < want.data.length; i++) if (want.data[i] !== got.data[i]) d++;
      return d;
    } catch (e) { return String(e); }
  });
  ok('the game worker\'s slim blueprint (no classes) lays water exactly as the whole one does', slimRuns.every((d) => d === 0), slimRuns);

  /* ═══ v2.3.3003: WHERE YOU CAN SWIM (ground.js swimBits) ═══
     Owner: "add swimming ... and change the movement behavior".  The walk
     grid's water opens where you may swim -- every river, pond and lake and
     the sea's shallows -- and the open sea past them stays shut: worked out
     at each cell's middle exactly as the shallows are drawn, so you swim out
     to the line you see. */
  const { swimBits: swimBitsOf, walkBits: walkBitsOf } = await import('../../public/tools/world/core/ground.js');
  const wbits = walkBitsOf(slim, mmW);
  const tsw = Date.now();
  const sw = swimBitsOf(slim, mmW, (PLAN.seed | 0) + 900, wbits);
  const swMs = Date.now() - tsw;
  const bitAt = (bits, i) => !!(bits[i >> 3] & (1 << (i & 7)));
  let nSwim = 0, outside = 0, nFresh = 0, freshShut = 0, decked = 0;
  for (let i = 0; i < bp.w * bp.h; i++) {
    const s2 = bitAt(sw, i);
    if (s2) nSwim++;
    if (s2 && !bitAt(wbits, i)) outside++;
    if (mmW.mat[i] === mmW.water && (mmW.fresh[i >> 3] >> (i & 7)) & 1) {
      /* (a bridge's deck is walked on, over its river: nothing to open) */
      if (!bitAt(wbits, i)) { decked++; continue; }
      nFresh++;
      if (!s2) freshShut++;
    }
  }
  ok(`swimming opens only water the walk grid shuts (${nSwim} cells, ${swMs} ms)`, nSwim > 0 && outside === 0 && sw.length === wbits.length && swMs < 3000, { nSwim, outside, swMs });
  ok(`...every river, pond, lake and oasis (${nFresh} cells; ${decked} more under bridges' decks, walked on)`, nFresh > 0 && freshShut === 0, { nFresh, freshShut, decked });
  const cellIdx = (x, y) => Math.floor((y - bp.y0) / bp.scale) * bp.w + Math.floor((x - bp.x0) / bp.scale);
  let deepOpen = 0;
  for (let y = Rs.y; y < Rs.y + Rs.h; y += 8) for (let x = Rs.x; x < Rs.x + Rs.w; x += 8) if (bitAt(sw, cellIdx(x, y))) deepOpen++;
  ok('...and never the open sea, far from any shore', deepOpen === 0, deepOpen);
  ok('...the same answer every time', (() => { const again = swimBitsOf(slim, mmW, (PLAN.seed | 0) + 900); for (let i = 0; i < sw.length; i++) if (again[i] !== sw[i]) return false; return true; })());
  /* the line is the one drawn: at each cell's middle, the shallows' and the
     fresh water's pictures are open to swim, the open sea's is not -- along
     a coast of every spoke, at its outer stages */
  let agree = 0, cells = 0;
  const bad = [];
  for (const s3 of W.spokes) for (const t of [2, 3]) {
    let q0 = null;
    for (let q = 0; q < 3 && q0 == null; q += 1 / 96) { const [x, y] = art(spokePoint(s3, W.tierMid(t), q)); if (clsAt(x, y) === C.ocean) q0 = q; }
    if (q0 == null) continue;
    const [cx0, cy0] = art(spokePoint(s3, W.tierMid(t), q0 + 6 / 96));
    const R = { x: Math.round(cx0 - 96), y: Math.round(cy0 - 96), w: 192, h: 192 };
    const out = composeGround(PLAN, slim, mmW, R, wtiles, { scale: 1 });
    for (let by = Math.ceil((R.y - bp.y0) / bp.scale); (by + 1) * bp.scale + bp.y0 <= R.y + R.h; by++) {
      for (let bx = Math.ceil((R.x - bp.x0) / bp.scale); (bx + 1) * bp.scale + bp.x0 <= R.x + R.w; bx++) {
        const px = Math.floor(bp.x0 + (bx + 0.5) * bp.scale) - R.x, py = Math.floor(bp.y0 + (by + 0.5) * bp.scale) - R.y;
        const lk = looks(out, px, py);
        if (lk !== 'S' && lk !== 'h' && lk !== 'f') continue;
        cells++;
        const open = bitAt(sw, by * bp.w + bx);
        if (open === (lk !== 'S')) agree++;
        else if (bad.length < 6) bad.push({ bx, by, lk, open });
      }
    }
  }
  ok(`...swimming stops where the shallows' picture gives way to the sea's (${agree} of ${cells} water cells agree)`, cells > 300 && agree / cells > 0.95, { cells, agree, bad });
}

/* ═══ v2.3.7001: THE DIG MASK (card FRM PR 1; docs/specs/farm-anywhere.md §1) ═══
   Where a plot may be dug in the town and the commons, baked by
   bake-wheel-spawns.mjs (bakeWheelDig) into each Wheel's table (WHEEL_DIG)
   and the page's copy (src/data/wheelDig.js).  Each Wheel's BAKED bits are
   held here to the rules, worked out again from the blueprint with this
   suite's own lists (not the bake's DIG_RULES), so a bake that lets one kind
   of ground or one kind of spot through goes red here:
     A. every blueprint cell under a plot is the town's or the commons' open
        grass or yard, walkable (never a road, street, the square, a path, a
        bridge, the railway, water, a landmark, a spoke's land);
     B. every corner of a plot 64 px inside the safe ground;
     C. no placed thing that stops a walk within 24 px of a plot (a
        building's whole picture, a tree's, stone's, bush's footprint...);
        a thing you walk through (the flowers) is dug over;
     D. no door's foot, townsperson's spot, resource, arrival, race flag or
        dungeon mouth within 192 px of a plot's middle;
     E. the census: every named place of the hub on DIG_KEEP_CLEAR, and kept;
     F. each kind of place refused where it is, and open grass allowed in the
        town and in the commons.
     G. each rule by itself, on a square put by hand beside a real thing.
   BREAK PROOF (rule 1 of finish.md part 5), tried by hand 2026-12-02 on the
   short Wheel, each plant in the bake's DIG_RULES or lists, then this audit:
     'street' added to DIG_RULES.allow and .classes  -> FAIL A, F (a plot on a street)
     DIG_RULES.edge 0 (a corner past the safe edge)  -> FAIL G (rule 1 alone:
                                                       the ground ends inside it)
     DIG_RULES.clearObject 0                          -> FAIL C, F, G (a tree's footprint)
     DIG_RULES.clearSpot 100 (100 px from a door)     -> FAIL D, E, G (a door's foot)
     'place:arena' left off DIG_KEEP_CLEAR            -> FAIL E twice (the census)
     a bush dug over as if walked through (its footprint dropped) -> FAIL C */
const DIG_GOOD_GROUND = Object.freeze(['commons', 'town-yard']);   /* this suite's own list */
let digShortBaked = null;
async function digAudit(label, b, plan) {
  const D = await import('./bake-wheel-spawns.mjs');
  const { doorSpots, mayorSpot, footprintOf } = await import('../../public/tools/world/core/placing.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { WHEEL_TOWNSFOLK } = await import('../../src/data/wheelBuildingDoors.js');
  const { LAST_PLACE } = await import('../../server/src/lastplace.js');
  const { RACE } = await import('../../server/src/race.js');
  const { bp, mm, blocked, cellG, centre, safeR, placed, nodes, doors } = b.digCtx;
  const dig = b.dig;
  const townR = bp.regionIds.indexOf('town'), comR = bp.regionIds.indexOf('commons');
  const rectOf = (c) => {
    const i = c % dig.cols, j = (c / dig.cols) | 0;
    const x0 = centre[0] + dig.origin[0] + i * dig.cellW, y0 = centre[1] + dig.origin[1] + j * dig.cellH;
    return { c, x0, y0, x1: x0 + dig.cellW, y1: y0 + dig.cellH, cx: x0 + dig.cellW / 2, cy: y0 + dig.cellH / 2 };
  };
  const cellAtPx = (x, y) => {
    const i = Math.floor((x - centre[0] - dig.origin[0]) / dig.cellW), j = Math.floor((y - centre[1] - dig.origin[1]) / dig.cellH);
    return i >= 0 && j >= 0 && i < dig.cols && j < dig.rows ? j * dig.cols + i : -1;
  };
  const plots = [];
  for (let c = 0; c < dig.cols * dig.rows; c++) if (D.digBit(dig, c)) plots.push(rectOf(c));
  ok(`${label}: the dig grid is ${dig.cellW} x ${dig.cellH} px a plot over the square that holds the safe ground, its corner an offset from the centre (${dig.cols} x ${dig.rows}, ${dig.count} plots)`,
    dig.cellW === 128 && dig.cellH === 112 && dig.cols * dig.cellW >= 2 * safeR && dig.rows * dig.cellH >= 2 * safeR
      && dig.origin[0] === -(dig.cols * dig.cellW) / 2 && dig.origin[1] === -(dig.rows * dig.cellH) / 2 && plots.length === dig.count && dig.count > 0,
    { cols: dig.cols, rows: dig.rows, origin: dig.origin, count: dig.count, plots: plots.length });
  /* A */
  const badA = [];
  for (const r of plots) {
    for (let by = Math.floor(r.y0 / cellG); by <= Math.ceil(r.y1 / cellG) - 1; by++) for (let bx = Math.floor(r.x0 / cellG); bx <= Math.ceil(r.x1 / cellG) - 1; bx++) {
      const i = by * bp.w + bx, reg = bp.reg[i], cls = bp.cls[i];
      const okCell = (reg === townR || reg === comR) && (cls === C.ground || (reg === townR && cls === C.lot))
        && DIG_GOOD_GROUND.includes(mm.ids[mm.mat[i]]) && !blocked(i);
      if (!okCell) { badA.push({ c: r.c, cls: CLASS_IDS[cls], reg: bp.regionIds[reg], mat: mm.ids[mm.mat[i]], blocked: blocked(i) }); break; }
    }
  }
  ok(`${label}: A. no plot on a road, street, the square, a path, a bridge, the railway, water, a landmark or a spoke's land: every cell under each is the town's or the commons' grass or yard, walkable`, badA.length === 0, badA.slice(0, 4));
  /* B */
  const badB = plots.filter((r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].some(([x, y]) => Math.hypot(x - centre[0], y - centre[1]) > safeR - 64));
  ok(`${label}: B. every corner of every plot 64 px inside the safe ground (${safeR})`, badB.length === 0, badB.slice(0, 3).map((r) => r.c));
  /* C: every placed thing near the hub, sized as the placer sizes it */
  const cat = Object.create(null);
  for (const e of objectCatalog()) cat[e.id] = e;
  const things = [], walkThrough = new Set();
  for (let k = 0; k < placed.n; k++) {
    const x = placed.x[k], y = placed.y[k];
    if (Math.hypot(x - centre[0], y - centre[1]) > safeR + 600) continue;
    const id = placed.kinds[placed.kind[k]], e = cat[id];
    if (!e) continue;
    const ks = (placed.kindScale && placed.kindScale[placed.kind[k]]) || 1;
    const h = (e.fit === 'w' ? e.size / (e.ar || 1) : e.size) * ks, w = (e.fit === 'w' ? e.size : e.size * (e.ar || 1)) * ks;
    const fp = e.kind === 'building' ? [{ x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y }] : footprintOf(id, e.kind, x, y, w, h);
    /* (a thing you walk through, no footprint -- the flowers -- is dug over:
       the owner's "dig up wherever", hidden under the plot by card FRM's PR 4) */
    if (!fp.length) { walkThrough.add(id); continue; }
    for (const q of fp) things.push({ id, kind: e.kind, ...q });
  }
  const gap = (r, q) => Math.hypot(Math.max(q.x0 - r.x1, 0, r.x0 - q.x1), Math.max(q.y0 - r.y1, 0, r.y0 - q.y1));
  const badC = [];
  for (const r of plots) for (const q of things) if (gap(r, q) < 24) { badC.push({ c: r.c, id: q.id }); break; }
  ok(`${label}: C. no plot within 24 px of a building's picture or of anything that stops a walk: a tree's, stone's, bush's, stump's, haystack's, fence's or prop's footprint (${things.length} boxes near the hub; dug over, walked through: ${[...walkThrough].join(', ') || 'none'})`,
    badC.length === 0 && ['bush', 'stone', 'stump', 'haystack'].every((k) => things.some((q) => q.id === k)) && [...walkThrough].every((k) => !things.some((q) => q.id === k)), badC.slice(0, 4));
  /* D: who stands where, and what you work */
  const steps = Object.create(null);
  const spots = [];
  for (const d of doorSpots(plan, bp, placed)) { steps[d.id] = d; spots.push({ what: `door ${d.id}`, x: d.x, y: d.y }); }
  const ms = mayorSpot(plan, bp);
  if (ms) spots.push({ what: 'Mayor Bro', x: ms.x, y: ms.y });
  for (const t of WHEEL_TOWNSFOLK) if (steps[t.door]) spots.push({ what: t.name, x: steps[t.door].x + t.dx, y: steps[t.door].y + t.dy });
  spots.push({ what: 'the arrival', x: centre[0], y: centre[1] + LAST_PLACE.ARRIVAL_DY });
  for (const [dx, dy] of RACE.FLAGS) spots.push({ what: 'a race flag', x: centre[0] + dx, y: centre[1] + dy });
  for (const p of (nodes && nodes.commons) || []) spots.push({ what: `a commons node ${p[0]}`, x: p[1], y: p[2] });
  for (const [land, d] of Object.entries(doors || {})) spots.push({ what: `${land}'s mouth`, x: d.at[0], y: d.at[1] }, { what: `${land}'s way out`, x: d.back[0], y: d.back[1] });
  const badD = [];
  for (const r of plots) for (const s of spots) if (Math.hypot(s.x - r.cx, s.y - r.cy) < 192) { badD.push({ c: r.c, what: s.what, d: Math.round(Math.hypot(s.x - r.cx, s.y - r.cy)) }); break; }
  ok(`${label}: D. no door's foot, townsperson, resource, arrival, race flag or dungeon mouth within 192 px of a plot's middle (${spots.length} spots, ${Object.keys(steps).length} doors)`,
    badD.length === 0 && Object.keys(steps).length >= 16 && !!ms, badD.slice(0, 4));
  /* E: the census */
  const named = D.digNamedPlaces(plan, bp, centre, safeR);
  const unlisted = named.filter((p) => !D.DIG_KEEP_CLEAR.includes(p.key));
  ok(`${label}: E. every named place of the town and the commons is on the dig mask's KEEP_CLEAR list (${named.map((p) => p.key).join(', ')})`,
    unlisted.length === 0 && named.length >= 6, unlisted.map((p) => p.key));
  const badE = [];
  for (const p of named) for (const r of plots) {
    const d = p.box ? Math.hypot(Math.max(p.box.x0 - r.cx, 0, r.cx - p.box.x1), Math.max(p.box.y0 - r.cy, 0, r.cy - p.box.y1)) : Math.hypot(p.x - r.cx, p.y - r.cy) - p.r;
    if (d < 192) { badE.push({ key: p.key, c: r.c, d: Math.round(d) }); break; }
  }
  ok(`${label}: ...and no plot within 192 px of any of them (Bro Pond's shore, the Arena, Prospector's Circle...)`, badE.length === 0, badE.slice(0, 4));
  /* F: each kind of place refused where it is; open grass allowed */
  const inSafe = (x, y) => Math.hypot(x - centre[0], y - centre[1]) < safeR - 64;
  const kinds = { road: [], square: [], path: [], bridge: [], water: [], building: [], tree: [], door: [], townsperson: [], resource: [], arrival: [], 'spoke land': [] };
  for (let by = 0; by < bp.h; by++) for (let bx = 0; bx < bp.w; bx++) {
    const x = (bx + 0.5) * cellG, y = (by + 0.5) * cellG;
    if (!inSafe(x, y)) continue;
    const i = by * bp.w + bx, cls = bp.cls[i], reg = bp.reg[i];
    if (cls === C.street) kinds.road.push([x, y]);
    else if (cls === C.path) (reg === townR ? kinds.path : kinds.road).push([x, y]);
    else if (cls === C.plaza) kinds.square.push([x, y]);
    else if (cls === C.bridge) kinds.bridge.push([x, y]);
    else if (cls === C.water || cls === C.river) kinds.water.push([x, y]);
    else if (cls === C.ground && reg !== townR && reg !== comR) kinds['spoke land'].push([x, y]);
  }
  for (const q of things) {
    const at = [(q.x0 + q.x1) / 2, q.y1 - 1];
    if (q.kind === 'building') kinds.building.push(at);
    else if (q.id === 'oak' || q.id === 'orchard') kinds.tree.push(at);
  }
  for (const s of spots) {
    const k = s.what.startsWith('door') ? 'door' : s.what.startsWith('a commons node') ? 'resource' : s.what === 'the arrival' ? 'arrival' : /mouth|way out|flag/.test(s.what) ? null : 'townsperson';
    if (k) kinds[k].push([s.x, s.y]);
  }
  const allowedHere = (x, y) => { const c = cellAtPx(x, y); return c >= 0 && D.digBit(dig, c) === 1; };
  const badF = Object.entries(kinds).filter(([, pts]) => !pts.length || pts.some(([x, y]) => allowedHere(x, y))).map(([k, pts]) => [k, pts.length]);
  ok(`${label}: F. refused on every ${Object.keys(kinds).join(', ')} in the hub (${Object.values(kinds).reduce((a, p) => a + p.length, 0)} places looked at, each kind found)`, badF.length === 0, badF);
  /* a dungeon's mouth lies out on a spoke, past the grid: the bake's own rule refuses a plot centred on one */
  const dspots = D.digSpots(b.digCtx), places = D.digNamedPlaces(plan, bp, centre, safeR);
  const mouthOk = Object.values(doors || {}).length > 0 && Object.values(doors).every((d) => {
    const r = { x0: d.at[0] - 64, y0: d.at[1] - 56, x1: d.at[0] + 64, y1: d.at[1] + 56 };
    return !D.digClearOfSpots(r, dspots, places) && !D.digInsideSafe(r, centre, safeR);
  });
  ok(`${label}: ...and on a dungeon's mouth (the rule itself, the mouths lying past the safe ground)`, mouthOk);
  /* G: each rule itself, on a plot-sized square put by hand beside a real
     thing -- so a plant in one rule goes red even where another rule
     happens to cover for it today (the ground ends inside the safe edge,
     so rule 1 refuses nothing rule 2 does not) */
  const sq = (cx, cy) => ({ x0: cx - dig.cellW / 2, y0: cy - dig.cellH / 2, x1: cx + dig.cellW / 2, y1: cy + dig.cellH / 2 });
  const R1 = safeR - 64, ang = Math.atan2(dig.cellH, dig.cellW), half = Math.hypot(dig.cellW, dig.cellH) / 2;
  const at = (rr) => [centre[0] + Math.cos(ang) * rr, centre[1] + Math.sin(ang) * rr];
  const poke = sq(...at(R1 - half + 8)), fits = sq(...at(R1 - half - 8));
  const street = kinds.road.find(([x, y]) => bp.cls[Math.floor(y / cellG) * bp.w + Math.floor(x / cellG)] === C.street);
  const tree = things.find((q) => q.id === 'oak' || q.id === 'orchard');
  const door = spots.find((s) => s.what.startsWith('door'));
  /* (each alone: only that tree, only that door, so no neighbour refuses it instead) */
  const treeBox = tree && D.digObjectBoxes(b.digCtx).list.find((q) => q.id === tree.id && q.x0 === tree.x0 && q.y1 === tree.y1);
  const objsG = { near: () => new Set(treeBox ? [treeBox] : []) };
  const doorSpot = door && dspots.find((q) => q.kind === 'door' && q.x === door.x && q.y === door.y);
  const g1 = !D.digInsideSafe(poke, centre, safeR) && D.digInsideSafe(fits, centre, safeR);
  const g2 = !!street && !D.digGroundOk(sq(street[0], street[1]), b.digCtx);
  const g3 = !!treeBox && !D.digClearOfObjects({ x0: tree.x1 + 10, y0: tree.y0 - 40, x1: tree.x1 + 10 + dig.cellW, y1: tree.y0 - 40 + dig.cellH }, objsG);
  const g4 = !!doorSpot && !D.digClearOfSpots(sq(door.x, door.y + 100), [doorSpot], []) && D.digClearOfSpots(sq(door.x, door.y + 100), [], []);
  ok(`${label}: G. each rule by itself: a plot whose corner pokes 8 px past the safe edge refused (one 8 px inside it not), one on a street, one 10 px from a tree's footprint, one 100 px from a door's foot`,
    g1 && g2 && g3 && g4, { g1, g2, g3, g4 });
  const town = plots.filter((r) => bp.reg[Math.floor(r.cy / cellG) * bp.w + Math.floor(r.cx / cellG)] === townR).length;
  const commons = plots.filter((r) => bp.reg[Math.floor(r.cy / cellG) * bp.w + Math.floor(r.cx / cellG)] === comR).length;
  ok(`${label}: allowed on open grass in the town (${town} plots) and in the commons (${commons})`, town >= 3 && commons >= 40 && town + commons === plots.length, { town, commons });
}

/* ── v2.3.2978: the Wheel's monsters, at the inner end of each spoke ──
   Owner, 2026-10-02: "can you place the monsters where they belong in their
   zones (on the ends closest to the central map)?"  The worker cannot build
   the plan (~1 s, 13 MB), so where they stand is baked into
   server/src/wheelspawns.js -- and the worker redeploys only when server/**
   changes, so a plan (or placing) change must re-bake it in the same PR. */
console.log('monsters on the Wheel (v2.3.2978)');
{
  const { bakeWheelSpawns, wheelSpawnsSource, SPAWN_RULES } = await import('./bake-wheel-spawns.mjs');
  const { placeObjects, objectFootprints } = await import('../../public/tools/world/core/placing.js');
  const fs = await import('node:fs');
  /* v2.3.3315: the short Wheel's table (the worker plays it under
     `wheel5x: false`); the long one's, the live one, is checked in "the
     Wheel five times longer" below -- everything here is the short Wheel */
  const b = bakeWheelSpawns();
  const onDisk = fs.readFileSync(new URL('../../server/src/wheelspawns1.js', import.meta.url), 'utf8');
  ok('the worker\'s copy of where they stand is the plan\'s (if not: node tools/world/bake-wheel-spawns.mjs)', onDisk === wheelSpawnsSource(b, PLAN));
  /* v2.3.7001: the short Wheel's dig mask, audited (above, digAudit) */
  await digAudit('the short Wheel', b, PLAN);
  digShortBaked = b.dig;
  const HOMES = ['frost', 'ember', 'sky', 'hollows', 'thunder', 'tidal', 'mist', 'verdant'];
  const cellG = bp.scale * PLAN.worldPxPerArtPx;
  const ri = Object.create(null);
  bp.regionIds.forEach((k, i) => { ri[k] = i; });
  const cellOf = (x, y) => Math.floor(y / cellG) * bp.w + Math.floor(x / cellG);
  ok('each of the eight lands has places for its six', HOMES.every((h) => b.spawns[h] && b.spawns[h].points.length >= 6),
    HOMES.map((h) => b.spawns[h] && b.spawns[h].points.length));
  const off = [];
  for (const h of HOMES) for (const [x, y] of (b.spawns[h] || { points: [] }).points) {
    const i = cellOf(x, y);
    if (bp.reg[i] !== ri[h] || bp.cls[i] !== C.ground || bp.tier[i] !== 1) off.push({ h, x, y, reg: bp.regionIds[bp.reg[i]], tier: bp.tier[i] });
  }
  ok('every one on open ground of its own land, on its first stage: levels 1-5, the end nearest the centre', off.length === 0, off.slice(0, 4));
  const tooClose = [];
  for (const h of HOMES) {
    const pts = (b.spawns[h] || { points: [] }).points;
    for (let a = 0; a < pts.length; a++) for (let c = a + 1; c < pts.length; c++) {
      if (Math.hypot(pts[a][0] - pts[c][0], pts[a][1] - pts[c][1]) < SPAWN_RULES.apart) tooClose.push(h);
    }
  }
  ok(`...spread out, ${SPAWN_RULES.apart} px apart at the least`, tooClose.length === 0, tooClose);
  /* the safe ground (the worker keeps monsters off it): one circle holding
     every land cell of the commons and the town, short of every place */
  let farCommons = 0;
  for (let i = 0; i < bp.w * bp.h; i++) {
    if ((bp.reg[i] !== ri.commons && bp.reg[i] !== ri.town) || bp.cls[i] === C.ocean || bp.cls[i] === C.water || bp.cls[i] === C.river) continue;
    const x = ((i % bp.w) + 0.5) * cellG - b.centre[0], y = (((i / bp.w) | 0) + 0.5) * cellG - b.centre[1];
    farCommons = Math.max(farCommons, Math.hypot(x, y));
  }
  const nearPlace = Math.min(...HOMES.flatMap((h) => (b.spawns[h] || { points: [] }).points.map(([x, y]) => Math.hypot(x - b.centre[0], y - b.centre[1]))));
  ok(`the safe ground holds all of the commons and the town (out to ${Math.round(farCommons)} px, the circle ${b.safeR}) and stops ${Math.round(nearPlace - b.safeR)} px short of the nearest place`,
    farCommons < b.safeR && nearPlace - b.safeR >= 100, { farCommons, safeR: b.safeR, nearPlace });
  /* v2.3.2990: the game holds a player who has not yet spoken to Mayor Bro
     inside that same circle (src/game/wheelHome.js), from its own copy */
  const { ZONES } = await import('../../src/data/zones.js');
  const zw = ZONES.wheel;
  ok(`the game's copy of the safe ground is the worker's (src/data/zones.js wheel.safeR ${zw.safeR}, round the same middle)`,
    zw.safeR === b.safeR && (zw.w * 32) / 2 === b.centre[0] && (zw.h * 32) / 2 === b.centre[1],
    { safeR: zw.safeR, want: b.safeR, centre: b.centre, size: [zw.w, zw.h] });
  /* ...and the gold road leads a quest to each land's monsters from its own
     copy of where they stand (src/game/questRoute.js) */
  const offLand = HOMES.filter((h) => !zw.lands || !zw.lands[h] || !b.spawns[h]
    || zw.lands[h][0] !== b.spawns[h].anchor[0] || zw.lands[h][1] !== b.spawns[h].anchor[1]);
  ok('the game\'s copy of where each land\'s monsters stand is the worker\'s (src/data/zones.js wheel.lands)',
    offLand.length === 0 && Object.keys(zw.lands || {}).length === HOMES.length,
    offLand.map((h) => ({ h, game: zw.lands && zw.lands[h], worker: b.spawns[h] && b.spawns[h].anchor })));
  /* and never inside a tree, a rock or a building: the game's own footprints */
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url)));
  const F = objectFootprints(placeObjects(PLAN, bp), man);
  const inside = [];
  for (const h of HOMES) for (const [x, y] of (b.spawns[h] || { points: [] }).points) {
    for (let q = 0; q < F.boxes.length; q += 4) {
      if (x >= F.boxes[q] && x <= F.boxes[q + 2] && y >= F.boxes[q + 1] && y <= F.boxes[q + 3]) { inside.push({ h, x, y }); break; }
    }
  }
  ok('...and none inside anything that stands there (the game\'s own footprints)', inside.length === 0, inside.slice(0, 4));

  /* v2.3.3013: the stretches past the first -- levels 6-10, 11-15 and 16-20,
     the rest of each land's first stage -- each with places of its own */
  const D = SPAWN_RULES.deep;
  const W = wheelInfo(PLAN);
  ok(`each land has places for its six in each of its next ${D.tiers.length} stretches (levels ${D.tiers.map((t) => W.levels(t).join('-')).join(', ')})`,
    HOMES.every((h) => b.spawns[h] && D.tiers.every((t) => { const d = (b.spawns[h].deeper || []).find((q) => q.tier === t); return d && d.points.length >= 6 && d.levels.join() === W.levels(t).join(); })),
    HOMES.map((h) => [h, (b.spawns[h].deeper || []).map((d) => `${d.tier}:${d.points.length}`).join(' ')]));
  const nearOther = (i, t, r) => {
    const R = Math.ceil(r / cellG), bx = i % bp.w, by = (i / bp.w) | 0;
    for (let y = by - R; y <= by + R; y++) for (let x = bx - R; x <= bx + R; x++) {
      if (x < 0 || y < 0 || x >= bp.w || y >= bp.h || Math.abs(x - bx) + Math.abs(y - by) >= r / cellG) continue;
      const tt = bp.tier[y * bp.w + x];
      if (tt > 0 && tt !== t) return true;
    }
    return false;
  };
  const offD = [], seamD = [], closeD = [], insideD = [];
  let lotCells = 0;
  const lotXY = [];
  for (let i = 0; i < bp.w * bp.h; i++) if (bp.cls[i] === C.lot) { lotCells++; lotXY.push([((i % bp.w) + 0.5) * cellG, (((i / bp.w) | 0) + 0.5) * cellG]); }
  let nearCamp = Infinity;
  for (const h of HOMES) for (const d of b.spawns[h].deeper || []) {
    for (const [x, y] of d.points) {
      const i = cellOf(x, y);
      if (bp.reg[i] !== ri[h] || bp.cls[i] !== C.ground || bp.tier[i] !== d.tier) offD.push({ h, t: d.tier, x, y, tier: bp.tier[i] });
      if (nearOther(i, d.tier, D.clearTier - cellG)) seamD.push({ h, t: d.tier, x, y });
      for (const [lx, ly] of lotXY) nearCamp = Math.min(nearCamp, Math.hypot(lx - x, ly - y));
      for (let q = 0; q < F.boxes.length; q += 4) {
        if (x >= F.boxes[q] && x <= F.boxes[q + 2] && y >= F.boxes[q + 1] && y <= F.boxes[q + 3]) { insideD.push({ h, t: d.tier, x, y }); break; }
      }
    }
    for (let a = 0; a < d.points.length; a++) for (let c = a + 1; c < d.points.length; c++) {
      if (Math.hypot(d.points[a][0] - d.points[c][0], d.points[a][1] - d.points[c][1]) < SPAWN_RULES.apart) closeD.push({ h, t: d.tier });
    }
  }
  ok('every deeper place on open ground of its own land, on the very stretch it is for', offD.length === 0, offD.slice(0, 4));
  ok(`...${D.clearTier} px inside its stretch, from land of any other (its levels are the ones the top bar says there)`, seamD.length === 0, seamD.slice(0, 4));
  ok(`...${SPAWN_RULES.apart} px apart within a stretch, and none inside anything that stands there`, closeD.length === 0 && insideD.length === 0, { closeD: closeD.slice(0, 3), insideD: insideD.slice(0, 3) });
  ok(`...and none within ${D.clearPlace} px of a camp's plot (the nearest ${Math.round(nearCamp)} px off)`, lotCells > 0 && nearCamp >= D.clearPlace - cellG, nearCamp);
  /* the first stretch's places are exactly where they stood before the
     deeper ones came: its rules, its pick, its output (the server's first 48) */
  ok('the first stretch\'s places are untouched by the deeper ones (the first 48 stand where they stood)',
    b.spawns.frost.points[0].join() === '18996,18996,0.48' && b.spawns.verdant.points[11].join() === '18084,21708,0.32' && b.spawns.mist.points.length === 10);
}

/* ── v2.3.2981: the oases ──
   Owner, 2026-10-02: "The palm trees don't belong in the desert unless they
   surround water to emulate an oasis." */
console.log('the oases (v2.3.2981)');
{
  const { placeObjects } = await import('../../public/tools/world/core/placing.js');
  const { leanOf, standPiece, mirrorRGBA } = await import('../../public/tools/objects/atlas.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { decodePNG } = await import('./png.mjs');
  const fs = await import('node:fs');
  const P = placeObjects(PLAN, bp);
  const cellG = bp.scale * PLAN.worldPxPerArtPx;
  const sky = bp.regionIds.indexOf('sky'), N = bp.w * bp.h;
  const clsAt = (x, y) => { const bx = Math.floor(x / cellG), by = Math.floor(y / cellG); return bx < 0 || by < 0 || bx >= bp.w || by >= bp.h ? -1 : bp.cls[by * bp.w + bx]; };
  /* the dunes' pools */
  const seen = new Uint8Array(N), pools = [];
  let crossed = 0;
  for (let i0 = 0; i0 < N; i0++) {
    if (seen[i0] || bp.cls[i0] !== C.water || bp.reg[i0] !== sky) continue;
    const st = [i0]; seen[i0] = 1;
    let n = 0, sx = 0, sy = 0, band = 0;
    while (st.length) {
      const c = st.pop(), cx = c % bp.w, cy = (c / bp.w) | 0;
      n++; sx += cx; sy += cy; band = Math.max(band, bp.band[c] + 1);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const q = (cy + dy) * bp.w + cx + dx, k = bp.cls[q];
        if (k === C.path || k === C.rail || k === C.lot || k === C.bridge || k === C.landmark) { crossed++; dy = dx = 3; }
      }
      for (const q of [c - 1, c + 1, c - bp.w, c + bp.w]) if (!seen[q] && bp.cls[q] === C.water) { seen[q] = 1; st.push(q); }
    }
    pools.push({ x: (sx / n + 0.5) * cellG, y: (sy / n + 0.5) * cellG, r: Math.sqrt(n / Math.PI) * cellG, band, palms: [] });
  }
  const perStage = [1, 2, 3, 4].map((b) => pools.filter((p) => p.band === b).length);
  ok(`the dunes have their pools: ${pools.length}, on the sage flats, the dunes and the red mesas (${perStage.slice(0, 3).join('/')}), none up on the storm heights`,
    pools.length >= 6 && perStage[0] >= 1 && perStage[1] >= 1 && perStage[2] >= 1 && perStage[3] === 0, perStage);
  const small = pools.filter((p) => p.r * 2 < 280);
  ok(`each big enough to show between palms 300 game px tall: ${Math.round(Math.min(...pools.map((p) => p.r * 2)))}-${Math.round(Math.max(...pools.map((p) => p.r * 2)))} game px across`,
    small.length === 0, small.map((p) => Math.round(p.r * 2)));
  ok('no road, railway, camp or landmark runs into one (they are laid after the pools: layout.js `clear`)', crossed === 0, crossed);
  /* the palms */
  const palm = P.kinds.indexOf('palm');
  const stray = [], openSide = [], leanOut = [];
  let palms = 0;
  for (let i = 0; i < P.n; i++) {
    if (P.kind[i] !== palm) continue;
    palms++;
    const x = P.x[i], y = P.y[i];
    let wetNear = false;
    for (let dy = -7; dy <= 7 && !wetNear; dy++) for (let dx = -7; dx <= 7; dx++) if (clsAt(x + dx * cellG, y + dy * cellG) === C.water) { wetNear = true; break; }
    let best = null, bd = Infinity;
    for (const p of pools) { const d = Math.hypot(x - p.x, y - p.y) - p.r; if (d < bd) { bd = d; best = p; } }
    if (!wetNear || !best || bd > 200) { stray.push([Math.round(x), Math.round(y)]); continue; }
    best.palms.push(i);
    const d = Math.hypot(x - best.x, y - best.y), ux = (x - best.x) / d, uy = (y - best.y) / d;
    if (uy > 0.8 + 1e-6) openSide.push([Math.round(x), Math.round(y)]);
    if (Math.abs(ux) >= 0.25 && !!P.flip[i] !== ux < 0) leanOut.push([Math.round(x), Math.round(y)]);
  }
  ok(`no palm out on the open sand: all ${palms} stand by a pool's water`, palms > 0 && stray.length === 0, stray.slice(0, 4));
  const bare = pools.filter((p) => p.palms.length < 4);
  ok(`every pool has its ring of palms (${Math.min(...pools.map((p) => p.palms.length))}-${Math.max(...pools.map((p) => p.palms.length))} a pool)`, bare.length === 0, bare.map((p) => p.palms.length));
  ok('...none on the side facing you, where a crown would hide the water', openSide.length === 0, openSide.slice(0, 4));
  ok('...each leaning in over the water: east of it drawn as it is (leaning left), west of it mirrored', leanOut.length === 0, leanOut.slice(0, 4));
  /* the hoodoos keep back from an oasis's shore */
  const hoodoo = P.kinds.indexOf('hoodoo'), crowd = [];
  for (let i = 0; i < P.n; i++) {
    if (P.kind[i] !== hoodoo) continue;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7 + Math.abs(dy); dx <= 7 - Math.abs(dy); dx++) {
      if (clsAt(P.x[i] + dx * cellG, P.y[i] + dy * cellG) === C.water) { crowd.push([Math.round(P.x[i]), Math.round(P.y[i])]); dy = 8; break; }
    }
  }
  ok('no hoodoo crowds an oasis: 8 cells (192 game px) from its water at the least', crowd.length === 0, crowd.slice(0, 4));

  /* standing a leaning picture on its trunk (objects/atlas.js) */
  const W = 40, H = 60, pic = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const cx = y < 20 ? 28 : 8 + Math.round((y - 20) * 0.1);     /* a crown up and to the right, a trunk low on the left */
    for (let x = cx - 3; x <= cx + 3; x++) pic[(y * W + x) * 4 + 3] = 255;
  }
  const L0 = leanOf(pic, W, H), S1 = standPiece('left', pic, W, H), S2 = standPiece('right', pic, W, H), S3 = standPiece(undefined, pic, W, H);
  ok('a picture leaning right is found leaning right, its foot on its trunk, not its middle', L0.dir === 1 && Math.abs(L0.foot[0] - 12) <= 1 && L0.foot[1] === H, L0);
  ok('...stood for a catalog that wants it leaning left, it is mirrored, its foot mirrored with it', S1.mirrored && leanOf(S1.rgba, W, H).dir === -1 && S1.foot[0] === W - 1 - L0.foot[0], S1.foot);
  ok('...for one that wants it leaning right it is left as it is, and anything else keeps its foot in the middle of its bottom row',
    !S2.mirrored && S2.rgba === pic && S2.foot[0] === L0.foot[0] && !S3.mirrored && S3.foot[0] === W / 2, [S2.foot, S3.foot]);
  ok('mirroring twice gives the picture back', mirrorRGBA(mirrorRGBA(pic, W, H), W, H).every((v, k) => v === pic[k]));
  /* ...and the game's own palms: all leaning left, each standing on its trunk */
  const lean = Object.create(null);
  for (const e of objectCatalog()) if (e.lean) lean[e.id] = e.lean;
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url)));
  const sheetOf = Object.create(null), bad = [];
  let checked = 0;
  for (const o of man.objects) {
    if (!lean[o.id]) continue;
    for (const pc of o.pieces) {
      const a = man.atlases.find((q) => q.name === pc.atlas);
      if (!sheetOf[a.name]) sheetOf[a.name] = { img: decodePNG(fs.readFileSync(new URL(`../../public/world/objects/${a.image}`, import.meta.url))), json: JSON.parse(fs.readFileSync(new URL(`../../public/world/objects/${a.sheet}`, import.meta.url))) };
      const { img, json } = sheetOf[a.name], f = json.frames[pc.frame].frame;
      const rgba = new Uint8ClampedArray(f.w * f.h * 4);
      for (let y = 0; y < f.h; y++) rgba.set(img.data.subarray(((f.y + y) * img.w + f.x) * 4, ((f.y + y) * img.w + f.x + f.w) * 4), y * f.w * 4);
      const got = leanOf(rgba, f.w, f.h);
      checked++;
      if (got.dir !== (lean[o.id] === 'left' ? -1 : 1) || got.foot[0] !== pc.foot[0] || Math.abs(pc.foot[0] - f.w / 2) < f.w * 0.15) bad.push({ frame: pc.frame, dir: got.dir, foot: pc.foot, found: got.foot, w: f.w });
    }
  }
  ok(`the game's palms all lean the catalog's way and stand on their trunks, far off their pictures' middles (${checked} pictures)`, checked >= 2 && bad.length === 0, bad);
}

/* ── v2.3.2982: the big-town preview ──
   Owner, 2026-10-02: "I actually think all the buildings need to be twice as
   large let me see preview".  `?trial=wheel&bigtown` -- the town laid for
   buildings twice the size, drawn so; without it nothing changes. */
console.log('the big-town preview (v2.3.2982)');
{
  const { bigTownPlan, bigTownScale, planFor, BIG_TOWN_MAX, BUILDINGS, TOWN } = await import('../../public/tools/world/plan.js');
  const { townPlan, townGates } = await import('../../public/tools/world/core/layout.js');
  const { placeObjects, objectFootprints, mayorSpot } = await import('../../public/tools/world/core/placing.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const fs = await import('node:fs');
  /* v2.3.2994, owner: "yes make 1.5x live and the standard size" -- without
     the switch, the plan itself IS the standard town; `bigtown=1` the old one.
     v2.3.2997, owner: "Change buildings from 1.5x to 1.15x" -- the standard
     is 1.15x, and `bigtown=1.5` shows the 1.5x town to compare */
  /* v2.3.3022, owner: "The town center's buildings feel too squished
     together" -- the standard town LAID at TOWN, 1.5, its pictures DRAWN at
     BUILDINGS, 1.15; `bigtown=1.15` the town before, laid and drawn 1.15 */
  ok('the switch: `bigtown` is twice the size, `bigtown=1.5` one and a half, at most BIG_TOWN_MAX, `bigtown=1` the town as it was, `bigtown=1.15` the town before v2.3.3022, and without it the standard -- the plan itself, laid 1.5x round 1.15x buildings',
    bigTownScale('?trial=wheel&bigtown') === 2 && bigTownScale('?trial=wheel&bigtown=1.5') === 1.5 && bigTownScale('?bigtown=9') === BIG_TOWN_MAX &&
    bigTownScale('?trial=wheel') === null && bigTownScale('?trial=wheel&bigtownish') === null && bigTownScale('?bigtown=1') === 1 &&
    planFor('?trial=wheel') === PLAN && planFor('') === PLAN && planFor('?bigtown=1') === bigTownPlan(1) &&
    BUILDINGS === 1.15 && TOWN === 1.5 && bigTownPlan(TOWN, BUILDINGS) === PLAN && PLAN.town.buildingScale === 1.15 && PLAN.bigTown === 1.5 &&
    planFor('?bigtown=1.15').town.buildingScale === 1.15 && planFor('?bigtown=1.15').bigTown === 1.15 &&
    bigTownPlan(1.5) !== PLAN && bigTownPlan(1.5).town.buildingScale === 1.5 &&
    bigTownPlan(1) !== PLAN && bigTownPlan(1).town.gateNS === undefined && bigTownPlan(1).town.lot.perSideRow === undefined && !bigTownPlan(1).town.buildingScale);
  const BP = bigTownPlan(2), bbp = buildBlueprint(BP), BO = placeObjects(BP, bbp), T2 = BP.town, tp2 = townPlan(T2);
  const WPA = BP.worldPxPerArtPx, cellG = bbp.scale * WPA;
  const gOf = (ax, ay) => [(ax - bbp.x0) * WPA, (ay - bbp.y0) * WPA];
  const clsAtG = (x, y) => bbp.cls[Math.floor(y / cellG) * bbp.w + Math.floor(x / cellG)];
  const cat = objectCatalog(), byId = Object.fromEntries(cat.map((e) => [e.id, e]));
  const lots2 = bbp.lots.filter((l) => l.town), bAt = Object.create(null);
  for (let i = 0; i < BO.n; i++) { const id = BO.kinds[BO.kind[i]]; if (byId[id] && byId[id].kind === 'building') bAt[id] = [BO.x[i], BO.y[i]]; }
  ok(`${BO.buildings} of its ${BO.buildingsOf} buildings stand, Market Row keeping one plot a side, each on its plot's door, drawn twice the size (everything else as made)`,
    BO.buildings === 13 && BO.buildingsOf === 16 && lots2.length === 13 &&   /* v2.3.3259: 13 of 16 (the Assay Office is gone; the Auction House, Feed & Seed and General Store are the three Market Row keeps out) */
    lots2.every((l) => { const b = bAt[l.id], [fx, fy] = gOf(l.foot.x, l.foot.y); return b && Math.abs(b[0] - fx) < 1 && Math.abs(b[1] - fy) < 1; }) &&
    BO.kinds.every((id, k) => BO.kindScale[k] === (byId[id] && byId[id].kind === 'building' ? 2 : 1)), Object.keys(bAt));
  const shut = lots2.filter((l) => { const [fx, fy] = gOf(l.foot.x, l.foot.y + T2.lot.porch + 6); const c = clsAtG(fx, fy); return c !== C.street && c !== C.plaza; });
  ok('every door still opens onto a street, the square, the Back Lane or a front walk', shut.length === 0, shut.map((l) => l.id));
  /* as drawn: the game's pictures, twice the size */
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url)));
  const picOf = Object.create(null);
  for (const o of man.objects) if (o.kind === 'building' && o.pieces.length) picOf[o.id] = o.pieces[0];
  const covered = [];
  for (const a of tp2.lots) for (const b of tp2.lots) {
    const p = picOf[a.id];
    if (a === b || !p) continue;
    const hw = (p.gameW * 2) / WPA / 2, h = (p.gameH * 2) / WPA;
    if (b.foot.x > a.foot.x - hw && b.foot.x < a.foot.x + hw && b.foot.y > a.foot.y - h && b.foot.y < a.foot.y) covered.push([a.id, b.id]);
  }
  const tooWide = tp2.lots.filter((l) => picOf[l.id] && (picOf[l.id].gameW * 2) / WPA > l.x1 - l.x0 + 1);
  ok('...no picture, twice the size, covers another\'s door, and every one fits its plot\'s width', covered.length === 0 && tooWide.length === 0, { covered, tooWide: tooWide.map((l) => l.id) });
  const F = objectFootprints(BO, man), bBox = [];
  for (let i = 0; i < BO.n; i++) {
    const id = BO.kinds[BO.kind[i]];
    if (!byId[id] || byId[id].kind !== 'building') continue;
    for (let q = F.boxOf[i]; q < F.boxOf[i + 1]; q++) bBox.push({ id, w: F.boxes[q * 4 + 2] - F.boxes[q * 4], y1: F.boxes[q * 4 + 3] });
  }
  ok('...and each stops you on ground twice as wide as today\'s building does',
    bBox.length === 13 && bBox.every((q) => Math.abs(q.w - 0.94 * picOf[q.id].gameW * 2) < 1), bBox.slice(0, 3));
  /* the arrival (192 art px south of the centre, the worker's) and Mayor Bro, clear */
  const g2 = gridInfo(BP), [arX, arY] = gOf(g2.cx, g2.cy + 0.25 * g2.P), ms = mayorSpot(BP, bbp);
  const hit = (x, y, m) => { for (let q = 0; q < F.boxes.length; q += 4) if (x > F.boxes[q] - m && x < F.boxes[q + 2] + m && y > F.boxes[q + 1] - m && y < F.boxes[q + 3] + m) return true; return false; };
  ok('where you arrive and where Mayor Bro stands are clear of every footprint, and he stands in the square', !hit(arX, arY, 40) && !!ms && !hit(ms.x, ms.y, 24) && clsAtG(ms.x, ms.y) === C.plaza, { ms });
  /* the town in the commons: off the river, inside the hub, the roads from its own gates */
  const townR = bbp.regionIds.indexOf('town'), hubR = BP.wheel.hub * (BP.square.px - BP.square.overlap);
  let beyond = 0, wet = 0;
  for (let i = 0; i < bbp.w * bbp.h; i++) {
    if (bbp.reg[i] !== townR) continue;
    const c = bbp.cls[i];
    if (c === C.river || c === C.rail || c === C.water) wet++;
    const x = ((i % bbp.w) + 0.5) * bbp.scale + bbp.x0 - g2.cx, y = (((i / bbp.w) | 0) + 0.5) * bbp.scale + bbp.y0 - g2.cy;
    if (Math.hypot(x, y) > hubR) beyond++;
  }
  const G2 = townGates(T2), step = BP.square.px - BP.square.overlap;
  const firsts = BP.roads.filter((r) => ['north', 'east', 'south', 'west'].includes(r.id)).map((r) => Math.hypot(r.pts[0][0], r.pts[0][1]) * step);
  ok(`the town stays in the commons -- no river, railway or pond in it, none of it past the commons' edge -- and the four Old Roads leave from its own gates (${G2.ns} and ${G2.ew} art px)`,
    beyond === 0 && wet === 0 && firsts.length === 4 && firsts.every((d) => Math.abs(d - G2.ns) < 30 || Math.abs(d - G2.ew) < 30) && G2.ns > PLAN.town.gate && G2.ew > PLAN.town.gate,
    { beyond, wet, firsts: firsts.map(Math.round) });
  ok('...the river keeps its three bridges, and the Rail Depot and the Old Mill stand out past the gates', (bbp.decks || []).filter((d) => d.kind === 'bridge').length === 3 &&
    ['depot', 'mill'].every((id) => { const l = bbp.lots.find((q) => q.id === id); return l && Math.abs((l.x0 + l.x1) / 2 - g2.cx) > G2.ew; }));

  /* v2.3.2985, owner: "Let me try 1.5 size for buildings. Does that fit?"
     -- yes: all 17, Market Row keeping two plots a side (TWO_A_SIDE_MAX).
     The first try ran the mine railway's first stretch through the town
     (it started where the depot used to be) and forked the Bog Trail past
     the river, back over it beside the Mill Bridge. */
  const { TWO_A_SIDE_MAX } = await import('../../public/tools/world/plan.js');
  const P15 = bigTownPlan(1.5), b15 = buildBlueprint(P15), O15 = placeObjects(P15, b15), T15 = P15.town, g15 = gridInfo(P15);
  const g15Of = (ax, ay) => [(ax - b15.x0) * WPA, (ay - b15.y0) * WPA];
  const cls15 = (x, y) => b15.cls[Math.floor(y / cellG) * b15.w + Math.floor(x / cellG)];
  const lots15 = b15.lots.filter((l) => l.town);
  const shut15 = lots15.filter((l) => { const [fx, fy] = g15Of(l.foot.x, l.foot.y + T15.lot.porch + 6); const c = cls15(fx, fy); return c !== C.street && c !== C.plaza; });
  const tp15 = townPlan(T15), cov15 = [];
  for (const a of tp15.lots) for (const b of tp15.lots) {
    const p = picOf[a.id];
    if (a === b || !p) continue;
    const hw = (p.gameW * 1.5) / WPA / 2, h = (p.gameH * 1.5) / WPA;
    if (b.foot.x > a.foot.x - hw && b.foot.x < a.foot.x + hw && b.foot.y > a.foot.y - h && b.foot.y < a.foot.y) cov15.push([a.id, b.id]);
  }
  ok(`at 1.5x all ${O15.buildings} of the ${O15.buildingsOf} buildings stand (Market Row two a side, up to ${TWO_A_SIDE_MAX}x), every door open, none covering another's`,
    TWO_A_SIDE_MAX === 1.5 && O15.buildings === 16 && O15.buildingsOf === 16 && lots15.length === 16 && shut15.length === 0 && cov15.length === 0
    && bigTownPlan(1.6).town.lot.perSideRow === 1, { buildings: O15.buildings, shut: shut15.map((l) => l.id), cov15 });
  const t15 = b15.regionIds.indexOf('town'), hub15 = P15.wheel.hub * (P15.square.px - P15.square.overlap);
  let beyond15 = 0, wet15 = 0;
  for (let i = 0; i < b15.w * b15.h; i++) {
    if (b15.reg[i] !== t15) continue;
    const c = b15.cls[i];
    if (c === C.river || c === C.rail || c === C.water) wet15++;
    const x = ((i % b15.w) + 0.5) * b15.scale + b15.x0 - g15.cx, y = (((i / b15.w) | 0) + 0.5) * b15.scale + b15.y0 - g15.cy;
    if (Math.hypot(x, y) > hub15) beyond15++;
  }
  const G15 = townGates(T15), step15 = P15.square.px - P15.square.overlap;
  const rail0 = P15.rails.find((r) => r.id === 'mine-line').pts[0], dep15 = b15.lots.find((q) => q.id === 'depot');
  ok('...the town in the commons, no river, railway or pond in it; the railway leaving from the moved depot; the river with its three bridges',
    beyond15 === 0 && wet15 === 0 && rail0[0] * step15 > G15.ew && !!dep15 && (dep15.x0 + dep15.x1) / 2 - g15.cx > G15.ew
    && (b15.decks || []).filter((d) => d.kind === 'bridge').length === 3, { beyond15, wet15, rail0, gate: G15.ew, bridges: (b15.decks || []).filter((d) => d.kind === 'bridge').map((d) => d.road) });
}

/* ── v2.3.3022: the town laid roomier ──
   Owner, 2026-10-04: "The town center's buildings feel too squished
   together. I think brotown itself might need to be bigger to accommodate."
   The standard town is laid as the 1.5x town (plan.js TOWN) and its
   buildings drawn 1.15x (BUILDINGS), as before: room between them. */
console.log('the town laid roomier (v2.3.3022)');
{
  const { bigTownPlan, TOWN, BUILDINGS, MILL_FAR_X } = await import('../../public/tools/world/plan.js');
  const { townGates } = await import('../../public/tools/world/core/layout.js');
  const { placeObjects, objectFootprints } = await import('../../public/tools/world/core/placing.js');
  const fs = await import('node:fs');
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url), 'utf8'));
  const pieceOf = Object.fromEntries(man.objects.map((o) => [o.id, o.pieces]));
  const isBuilding = new Set(man.objects.filter((o) => o.kind === 'building').map((o) => o.id));
  /* each building's PICTURE, a rectangle in game px (its foot at x, y) */
  const pictures = (O) => {
    const out = [];
    for (let i = 0; i < O.n; i++) {
      const id = O.kinds[O.kind[i]], ks = O.kindScale[O.kind[i]];
      const pcs = pieceOf[id];
      if (!pcs || !isBuilding.has(id)) continue;
      const pc = pcs[O.piece[i]] || pcs[0];
      const x0 = O.x[i] - (pc.foot[0] / 2) * ks, y0 = O.y[i] - (pc.foot[1] / 2) * ks;
      out.push({ id, x0, y0, x1: x0 + pc.gameW * ks, y1: y0 + pc.gameH * ks });
    }
    return out;
  };
  const gap = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);
  const tightest = (pics) => {
    let best = { d: Infinity };
    for (let i = 0; i < pics.length; i++) for (let j = i + 1; j < pics.length; j++) {
      const d = gap(pics[i], pics[j]);
      if (d < best.d) best = { d, a: pics[i].id, b: pics[j].id };
    }
    return best;
  };
  const bp15 = buildBlueprint(PLAN), O = placeObjects(PLAN, bp15);
  const before = bigTownPlan(BUILDINGS), bpB = buildBlueprint(before), OB = placeObjects(before, bpB);
  const now = pictures(O), was = pictures(OB);
  const tN = tightest(now), tB = tightest(was);
  const pair = (pics, a, b) => gap(pics.find((p) => p.id === a), pics.find((p) => p.id === b));
  const hallHotel = [pair(was, 'townhall', 'hotel'), pair(now, 'townhall', 'hotel')];
  ok(`the standard town is laid ${TOWN}x round ${BUILDINGS}x buildings, all ${O.buildings} of ${O.buildingsOf} standing, the gates at ${townGates(PLAN.town).ns} and ${townGates(PLAN.town).ew} art px`,
    PLAN.bigTown === 1.5 && PLAN.town.buildingScale === 1.15 && O.buildings === 16 && O.buildingsOf === 16 && now.length === 16
    && townGates(PLAN.town).ns === 1326 && townGates(PLAN.town).ew === 1447, { gates: townGates(PLAN.town) });
  ok(`room between the buildings: the closest two pictures ${Math.round(tN.d)} game px apart (${tN.a} and ${tN.b}; laid 1.15x it was ${Math.round(tB.d)}, ${tB.a} and ${tB.b}), the Town Hall and the Hotel ${Math.round(hallHotel[0])} -> ${Math.round(hallHotel[1])}`,
    tN.d >= 60 && tB.d < 20 && hallHotel[1] >= 90, { tN, tB, hallHotel });
  /* the gates and signposts at each street's own gate (they stood at the
     plan's old 1,050: at 1.15 the east signpost in the Assay Office), none
     inside a building's footprint */
  const fp = objectFootprints(O, man), boxes = [];
  for (let i = 0; i < O.n; i++) {
    const id = O.kinds[O.kind[i]];
    if (!isBuilding.has(id)) continue;
    for (let b = fp.boxOf[i]; b < fp.boxOf[i + 1]; b++) boxes.push([fp.boxes[4 * b], fp.boxes[4 * b + 1], fp.boxes[4 * b + 2], fp.boxes[4 * b + 3]]);
  }
  const signs = [], arches = [];
  for (let i = 0; i < O.n; i++) {
    const id = O.kinds[O.kind[i]];
    if (id === 'signpost') signs.push([O.x[i], O.y[i]]);
    if (id === 'gate') arches.push([O.x[i], O.y[i]]);
  }
  const inside = signs.filter(([x, y]) => boxes.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]));
  const WPAt = PLAN.worldPxPerArtPx, cx = 21504, gNS = townGates(PLAN.town).ns * WPAt;
  ok(`the town's arches and signposts at its own gates: ${arches.length} arches ${arches.map(([x, y]) => Math.round(Math.abs(y - cx))).join(' / ')} game px out (the gate ${gNS}), ${signs.length} signposts, none inside a building`,
    arches.length === 2 && arches.every(([, y]) => Math.abs(Math.abs(y - cx) - gNS) < 60) && signs.length === 4 && inside.length === 0, { arches, inside });
  /* the Old Mill: on the river's near bank when the town leaves room, else
     whole on the far bank -- never in the river */
  const mill = bp15.lots.find((l) => l.id === 'mill');
  const cnt = { lot: 0, river: 0, all: 0 };
  for (let y = mill.y0; y < mill.y1; y += bp15.scale) for (let x = mill.x0; x < mill.x1; x += bp15.scale) {
    const c = Math.floor((y - bp15.y0) / bp15.scale) * bp15.w + Math.floor((x - bp15.x0) / bp15.scale);
    cnt.all++; if (bp15.cls[c] === C.lot) cnt.lot++; if (bp15.cls[c] === C.river) cnt.river++;
  }
  ok(`the Old Mill stands whole on the far bank by the Mill Bridge (${cnt.lot} of its ${cnt.all} cells its plot, ${cnt.river} in the river)`,
    PLAN.places.find((p) => p.id === 'mill').at[0] === MILL_FAR_X && cnt.river === 0 && cnt.lot >= cnt.all * 0.6, cnt);
}

/* ── v2.3.3031: the designed town ──
   Owner, 2026-10-04, passing on a reviewer's look at the 1.5x town zoomed
   out: "the center reads as one huge tan clearing with buildings placed on
   it, rather than a designed town with streets, districts, and landmarks".
   The standard town's ground by blocks (grass between them, a worn verge on
   every street), its bigger square and Town Hall, its districts and
   staggered plots, its pond, its gardens, yards and edge, and the clean halo
   round it -- and that the town is still open to walk: every door, every
   gate. */
console.log('the designed town (v2.3.3031)');
{
  const { bigTownPlan, TOWN, BUILDINGS } = await import('../../public/tools/world/plan.js');
  const { townPlan, townGates, townSurfaces, TOWN_SURF } = await import('../../public/tools/world/core/layout.js');
  const { placeObjects, objectFootprints, mayorSpot, TOWN_GARDEN } = await import('../../public/tools/world/core/placing.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { WHEEL_NODES } = await import('../../server/src/wheelspawns1.js');   /* v2.3.3315: the short Wheel's, as PLAN */
  const fs = await import('node:fs');
  const T = PLAN.town, tp = townPlan(T), G = townGates(T), WPA = PLAN.worldPxPerArtPx, g0 = gridInfo(PLAN), S = bp.scale;
  const townR = bp.regionIds.indexOf('town'), commonsR = bp.regionIds.indexOf('commons');
  const cat = objectCatalog(), byId = Object.fromEntries(cat.map((e) => [e.id, e]));
  const O = placeObjects(PLAN, bp), idOf = (i) => O.kinds[O.kind[i]];
  const cellOfG = (x, y) => Math.floor(y / WPA / S) * bp.w + Math.floor(x / WPA / S);
  const gOf = (ax, ay) => [(g0.cx + ax - bp.x0) * WPA, (g0.cy + ay - bp.y0) * WPA];
  const matId = (m) => (c) => m.ids[m.mat[c]];

  /* the design is the standard plan's own; the previews keep the town they show */
  const { planFor, PLAIN } = await import('../../public/tools/world/plan.js');
  const previews = [bigTownPlan(1.5), bigTownPlan(1.15), bigTownPlan(2)];
  ok('the designed town is the standard plan\'s own -- its lawn, bigger square and Town Hall, districts and plots off their rows -- and not the previews\' (`?bigtown=k`), which keep the town they show',
    !!T.lawn && T.hallScale === 1.18 && T.lots.north.west[0].id === 'guildhall' && T.lots.north.west[0].dx !== undefined &&
    previews.every((P) => !P.town.lawn && P.town.hallScale === 1 && P.town.lots.north.west[0].id === 'blacksmith' && P.town.lots.north.west[0].dx === undefined) &&
    townSurfaces(previews[0], buildBlueprint(previews[0])) === null);
  /* ...and `?plaintown` is the standard size without it, to look at the two side by side */
  ok('`?plaintown` is the standard size without the designed town (the one tan clearing, a plain square, plots in their rows: the gates at 1226 and 1455 as before v2.3.3031); nothing else in the address changes the plan',
    planFor('?trial=wheel&plaintown') === PLAIN && planFor('?plaintown') === PLAIN && planFor('') === PLAN && planFor('?trial=wheel') === PLAN && planFor('?plaintownish') === PLAN &&
    PLAIN !== PLAN && !PLAIN.town.lawn && PLAIN.town.square === 300 && PLAIN.town.hallScale === 1 && PLAIN.town.gateNS === 1226 && PLAIN.town.gateEW === 1455 && PLAIN.bigTown === 1.5 && PLAIN.town.buildingScale === 1.15 &&
    bigTownPlan(TOWN, BUILDINGS) === PLAN);
  ok(`the square is ${Math.round((T.square / previews[0].town.square - 1) * 100)}% bigger than the plots' scale gives it (${previews[0].town.square} -> ${T.square} art px a half) and the Town Hall is drawn ${Math.round((T.hallScale - 1) * 100)}% bigger than the other buildings`,
    T.square === 384 && previews[0].town.square === 300 && Math.abs(T.square / previews[0].town.square - 1.28) < 0.01 &&
    O.kinds.every((id, k) => Math.abs(O.kindScale[k] - (byId[id] && byId[id].kind === 'building' ? BUILDINGS * (id === 'townhall' ? T.hallScale : 1) : 1)) < 1e-6));

  /* the ground by blocks */
  const mmNow = materialMap(PLAN, bp), mmOld = materialMap({ ...PLAN, town: { ...T, lawn: null } }, bp), idNow = matId(mmNow), idOld = matId(mmOld);
  const count = (id) => { const n = { grass: 0, paving: 0, brown: 0, all: 0 }; for (let i = 0; i < bp.w * bp.h; i++) { if (bp.reg[i] !== townR || bp.cls[i] === C.river || bp.cls[i] === C.water || bp.cls[i] === C.ocean) continue; const m = id(i); n.all++; if (m === 'commons') n.grass++; else if (m === 'plaza') n.paving++; else n.brown++; } return n; };
  const nowN = count(idNow), oldN = count(idOld), reclaimed = (oldN.brown - nowN.brown) / oldN.brown;
  ok(`the brown is broken into blocks: ${Math.round(reclaimed * 100)}% of the town's earth is grass again (${Math.round(100 * nowN.grass / nowN.all)}% of the town is lawn, ${Math.round(100 * nowN.paving / nowN.all)}% paving; before, no lawn at all), the reviewer's 25-35%`,
    reclaimed >= 0.25 && reclaimed <= 0.4 && oldN.grass === 0 && nowN.paving > oldN.paving, { reclaimed, nowN, oldN });
  let grassOnStreet = 0, streets = 0;
  for (let i = 0; i < bp.w * bp.h; i++) {
    if (bp.reg[i] !== townR || bp.cls[i] !== C.street) continue;
    streets++;
    for (const d of [-1, 1, -bp.w, bp.w]) if (idNow(i + d) === 'commons') { grassOnStreet++; break; }
  }
  ok(`every street, walk and lane keeps its worn verge of earth: grass touches none of its ${streets} cells (a street is laid on its cells, so grass at its edge would be a ruler line)`, streets > 1000 && grassOnStreet === 0, grassOnStreet);
  const wNow = walkBits(bp, mmNow), wOld = walkBits(bp, mmOld), b2 = buildBlueprint({ ...PLAN, town: { ...T, lawn: null } });
  let sameWalk = wNow.length === wOld.length;
  for (let i = 0; sameWalk && i < wNow.length; i++) if (wNow[i] !== wOld[i]) sameWalk = false;
  const hallLot = bp.lots.find((l) => l.id === 'townhall');
  let hallCells = 0, hallPaved = 0;
  for (let y = hallLot.y0; y < hallLot.y1; y += S) for (let x = hallLot.x0; x < hallLot.x1; x += S) { const c = Math.floor((y - bp.y0) / S) * bp.w + Math.floor((x - bp.x0) / S); hallCells++; if (idNow(c) === 'plaza') hallPaved++; }
  ok(`the square is paved under the Town Hall (${hallPaved} of its ${hallCells} cells), and the classes, regions and walk grid are what they were: only the picture changed`,
    hallPaved === hallCells && sameWalk && b2.hash === bp.hash);

  /* the districts, and plots off their rows */
  const ids = (arm) => tp.lots.filter((l) => l.arm === arm).map((l) => l.id).sort().join();
  ok('each arm is a district: the civic front and trades in the north, the mine side east (Bank, Gem Works, Auction; v2.3.3259: the Assay Office is gone), the strip south (Saloon, Hotel, Gambling Den, the Sheriff at its end), the farm road west',
    ids('north') === 'blacksmith,guildhall,post,woodworker' && ids('east') === 'auction,bank,gemcutter' && ids('south') === 'gambling,hotel,saloon,sheriff' && ids('west') === 'cookhouse,feedseed,landoffice,store' &&
    tp.lots.length === 16);
  /* the same lots with their offsets taken off: where each stands in its row */
  const rowLots = Object.fromEntries(Object.entries(T.lots).map(([arm, sides]) => [arm, Object.fromEntries(Object.entries(sides).map(([side, list]) => [side, list.map(({ dx, dy, ...r }) => r)]))]));
  const plain = townPlan({ ...T, lots: rowLots });
  const moved = tp.lots.filter((l) => { const p = plain.lots.find((q) => q.id === l.id); return Math.abs(l.x0 - p.x0) >= 8 || Math.abs(l.y0 - p.y0) >= 8; });
  const overlap = [];
  for (const a of tp.lots) for (const b of tp.lots) if (a.id < b.id && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) overlap.push([a.id, b.id]);
  const rowDy = new Set(tp.lots.filter((l) => (l.arm === 'east' || l.arm === 'west') && l.side === 'north').map((l) => Math.round(l.y1)));   /* v2.3.3259: both arms -- the east one is the Bank alone now */
  ok(`no row is a ruler line: ${moved.length} of the 15 plots stand off their row, none on another, Market Row's north side at ${rowDy.size} different depths, and the gates are where the farthest plot puts them (${G.ns}, ${G.ew})`,
    moved.length >= 14 && overlap.length === 0 && rowDy.size >= 2 && G.ew <= 1455, { moved: moved.length, overlap });
  const shut = tp.lots.filter((l) => { const [fx, fy] = gOf(l.foot.x, l.foot.y + T.lot.porch + 6), c = bp.cls[cellOfG(fx, fy)]; return c !== C.street && c !== C.plaza; });
  ok('...every door still opens onto the square, a street, the Back Lane or a walk -- a plot set back from Market Row has its own', shut.length === 0 && tp.fronts.some((f) => f.door), shut.map((l) => l.id));
  let riverInTown = 0;
  for (let i = 0; i < bp.w * bp.h; i++) if (bp.reg[i] === townR && (bp.cls[i] === C.river || bp.cls[i] === C.water || bp.cls[i] === C.rail)) riverInTown++;
  ok('the town is still off the river, the pond and the railway', riverInTown === 0, riverInTown);

  /* one pond, not four puddles */
  const seen = new Uint8Array(bp.w * bp.h), ponds = [];
  for (let i0 = 0; i0 < bp.w * bp.h; i0++) {
    if (seen[i0] || bp.cls[i0] !== C.water || bp.reg[i0] !== commonsR) continue;
    const st = [i0]; seen[i0] = 1; let n = 0, sx = 0, sy = 0;
    while (st.length) {
      const c = st.pop(), cx = c % bp.w; n++; sx += cx; sy += (c / bp.w) | 0;
      for (const [d, ok2] of [[-1, cx > 0], [1, cx < bp.w - 1], [-bp.w, true], [bp.w, true]]) { const q = c + d; if (ok2 && q >= 0 && q < bp.w * bp.h && !seen[q] && bp.cls[q] === C.water) { seen[q] = 1; st.push(q); } }
    }
    ponds.push({ n, x: (sx / n + 0.5) * S * WPA, y: (sy / n + 0.5) * S * WPA });
  }
  const bro = ponds.find((p) => p.n > 400);
  let broRoad = Infinity;
  if (bro) for (let i = 0; i < bp.w * bp.h; i++) { if (bp.cls[i] !== C.path && bp.cls[i] !== C.street && bp.cls[i] !== C.bridge) continue; const d = Math.hypot(((i % bp.w) + 0.5) * S * WPA - bro.x, (((i / bp.w) | 0) + 0.5) * S * WPA - bro.y); if (d < broRoad) broRoad = d; }
  ok(`the commons has one pond, Bro Pond (${bro ? bro.n : 0} cells, ${bro ? Math.round(Math.sqrt(bro.n / Math.PI) * S * WPA * 2) : 0} game px across), and no stray puddles (${ponds.length} body of water in the commons besides the river), well clear of every road (${Math.round(broRoad)} game px from its middle)`,
    ponds.length === 1 && !!bro && bro.n >= 400 && bro.n <= 700 && broRoad > 450 && bp.pois.some((p) => p.kind === 'pond' && p.id === 'bro-pond'), { ponds, broRoad });
  const fishAtPond = WHEEL_NODES.commons.filter((n) => n[0] === 'f' && bro && Math.hypot(n[1] - bro.x, n[2] - bro.y) < 420).length;
  ok(`...and people fish in it: ${fishAtPond} of the commons' baked fishing spots are on its shore`, fishAtPond >= 2, fishAtPond);

  /* the gardens, yards and edge */
  const garden = [], fences = [], wagon = { hitch: [], trough: [] };
  for (let i = 0; i < O.n; i++) {
    const id = idOf(i), c = cellOfG(O.x[i], O.y[i]);
    if (bp.reg[c] !== townR) continue;
    if (TOWN_GARDEN.includes(id) || id === 'fence' || id === 'fence-down') garden.push([id, c, O.x[i], O.y[i]]);
    if (id === 'fence' || id === 'fence-down') fences.push([O.x[i], O.y[i]]);
    if (id === 'hitch' || id === 'trough') wagon[id].push([O.x[i], O.y[i]]);
  }
  const offLawn = garden.filter(([id, c, x, y]) => idNow(c) !== 'commons' || bp.cls[c] !== C.ground);
  /* v2.3.7040: the town's oaks are pines you cut (placing.js nodeTrees): a tree in the gardens is an orchard or one of them */
  const townPines = []; for (let i = 0; i < O.nodeTrees.x.length; i++) { const c = cellOfG(O.nodeTrees.x[i], O.nodeTrees.y[i]); if (bp.reg[c] === townR) townPines.push(['pine', c, O.nodeTrees.x[i], O.nodeTrees.y[i]]); }
  const trees = [...garden.filter(([id]) => id === 'oak' || id === 'orchard'), ...townPines];
  const treeBad = trees.filter(([id, c, x, y]) => [[-24, 0], [24, 0], [0, -24], [0, 24]].some(([u, v]) => idNow(cellOfG(x + u, y + v)) !== 'commons'));
  ok(`the gardens stand on the lawns: ${garden.length} trees, bushes, flowers, stones, fences and haystacks in the town, every one on grass, and each of the ${trees.length} trees a cell inside it (never at a street's edge)`,
    garden.length > 40 && trees.length >= 10 && offLawn.length === 0 && treeBad.length === 0, { off: offLawn.slice(0, 4).map((q) => [q[0], idNow(q[1])]), treeBad: treeBad.length });
  const gatePts = [[0, -G.ns], [0, G.ns], [G.ew, 0], [-G.ew, 0]].map(([ax, ay]) => gOf(ax, ay));
  const yardsAt = gatePts.map(([gx2, gy2]) => ['hitch', 'trough'].map((k) => wagon[k].filter(([x, y]) => Math.hypot(x - gx2, y - gy2) < 520).length));
  ok(`a wagon yard inside every gate: hitching rails and a trough at all four (${yardsAt.map((a) => a.join('+')).join(', ')})`, yardsAt.every(([h, tr]) => h >= 1 && tr >= 1), yardsAt);
  /* v2.3.7040: the old grove is six pines you cut (card TRE), and no oak is drawn in it */
  const inGrove = (x, y) => { const [ax, ay] = [x / WPA + bp.x0 - g0.cx, y / WPA + bp.y0 - g0.cy]; return ax > 500 && ax < 960 && ay > 190 && ay < 350; };
  const grove = []; for (let i = 0; i < O.nodeTrees.x.length; i++) if (inGrove(O.nodeTrees.x[i], O.nodeTrees.y[i])) grove.push(O.nodeTrees.x[i] / WPA + bp.x0 - g0.cx);
  let groveOaks = 0; for (let i = 0; i < O.n; i++) if (idOf(i) === 'oak' && inGrove(O.x[i], O.y[i])) groveOaks++;
  ok(`the old grove is six pines you cut (${grove.length}), and no oak is drawn in it (${groveOaks})`, grove.length === 6 && groveOaks === 0, { grove: grove.length, groveOaks });
  /* v2.3.7040: no oak drawn on the town's or the commons' ground; each of
     their places is a tier-1 tree node at the END of the commons' list (the
     old nodes keep their ids), in the placing's order, on the oak's foot */
  let safeOaks = 0; for (let i = 0; i < O.n; i++) if (idOf(i) === 'oak') { const r = bp.reg[cellOfG(O.x[i], O.y[i])]; if (r === townR || r === commonsR) safeOaks++; }
  /* (an oak nearer a node than a pine's width is dropped, its ground left open: NODE_TREE_APART) */
  const { NODE_TREE_APART } = await import('./bake-wheel-spawns.mjs');
  const nT = O.nodeTrees.x.length, comN = WHEEL_NODES.commons || [], allN = Object.values(WHEEL_NODES).flat();
  let k = comN.length; while (k > 0 && comN[k - 1][0] === 't' && comN[k - 1][3] === 1) k--;
  const tail = comN.slice(k), want = [];
  for (let i = 0; i < nT; i++) want.push([Math.round(O.nodeTrees.x[i]), Math.round(O.nodeTrees.y[i])]);
  let wi = 0, dropped = 0, dropOk = true;
  for (const p of tail) {
    while (wi < nT && (want[wi][0] !== p[1] || want[wi][1] !== p[2])) {
      dropped++;
      if (!allN.some((q) => Math.hypot(q[1] - want[wi][0], q[2] - want[wi][1]) < NODE_TREE_APART)) dropOk = false;
      wi++;
    }
    wi++;
  }
  dropped += Math.max(0, nT - wi);
  const tailOk = nT > 0 && wi <= nT && dropOk && dropped <= 2 && tail.length + dropped === nT;
  ok(`no oak is drawn in the town or the commons (${safeOaks}): ${tail.length} of their ${nT} places is a pine you cut, the last of the commons' nodes, on the oak's own foot (${dropped} nearer a node than a pine's width, ${NODE_TREE_APART} px, left open)`,
    safeOaks === 0 && tailOk && (O.counts.nodeTree || 0) === nT, { safeOaks, nT, tail: tail.length, dropped, dropOk });
  const groveNodes = tail.filter((p) => inGrove(p[1], p[2])).length;
  ok(`...and the old grove's six are all of them standing as pines you cut (${groveNodes})`, groveNodes === 6, { groveNodes });
  const cartAt = []; for (let i = 0; i < O.n; i++) if (idOf(i) === 'minecart') { const ax = O.x[i] / WPA + bp.x0 - g0.cx; cartAt.push(ax); }
  const hay = []; for (let i = 0; i < O.n; i++) if (idOf(i) === 'haystack' && bp.reg[cellOfG(O.x[i], O.y[i])] === townR && O.x[i] / WPA + bp.x0 - g0.cx < -900) hay.push(i);
  ok(`three things you know the town by from afar: the old grove (${grove.length} pines on the east back lawn), the mine side's ore yard (a mine cart at the end of the east lawn) and the farm side's hay (${hay.length} haystacks at the west end)`,
    grove.length >= 3 && cartAt.length >= 1 && cartAt.some((ax) => ax > tp.rowEnd - 400) && hay.length >= 2, { grove: grove.length, cartAt, hay: hay.length });
  const fenceNear = fences.filter(([x, y]) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([u, v]) => bp.reg[cellOfG(x + u * 96, y + v * 96)] !== townR));
  ok(`the town's edge is made of runs: ${fences.length} fence sections (${fenceNear.length} of them on the edge, the rest the old roads' own) and hedges and stones between, gaps where the roads leave`,
    fenceNear.length >= 10 && garden.filter(([id]) => id === 'bush').length >= 6, { fences: fences.length, fenceNear: fenceNear.length });

  /* the clean halo: the commons' things thin just outside the town and as they were beyond it */
  const haloPlan = { ...PLAN, town: { ...T, lawn: null } }, O0 = placeObjects(haloPlan, bp);
  const dT = new Float32Array(bp.w * bp.h).fill(1e9), q = [];
  for (let i = 0; i < bp.w * bp.h; i++) if (bp.reg[i] === townR) { dT[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % bp.w, y = (i / bp.w) | 0, nd = dT[i] + 1; if (nd > 40) continue; for (const [d, okk] of [[-1, x > 0], [1, x < bp.w - 1], [-bp.w, y > 0], [bp.w, y < bp.h - 1]]) { const j = i + d; if (okk && dT[j] > nd) { dT[j] = nd; q.push(j); } } }
  const commonsIn = (P, lo, hi) => { let n = 0; for (let i = 0; i < P.n; i++) { const id = P.kinds[P.kind[i]], e = byId[id]; if (!e || e.group !== 'commons' || e.kind !== 'nature') continue; const c = cellOfG(P.x[i], P.y[i]); if (bp.reg[c] === commonsR && dT[c] > lo && dT[c] <= hi) n++; } return n; };
  const near = [commonsIn(O0, 0, 8), commonsIn(O, 0, 8)], mid = [commonsIn(O0, 8, 14), commonsIn(O, 8, 14)], far = [commonsIn(O0, 16, 40), commonsIn(O, 16, 40)];
  const band = (near[1] + mid[1]) / (near[0] + mid[0]);
  ok(`a clean halo round the town: the commons' trees, bushes and stones within 14 cells (336 game px) of its edge are ${Math.round(100 * (1 - band))}% fewer (the reviewer's 20-30%) -- the nearest 8 cells ${near[0]} -> ${near[1]}, 8-14 cells ${mid[0]} -> ${mid[1]} -- and beyond it as they were (${far[0]} -> ${far[1]})`,
    band >= 0.68 && band <= 0.82 && near[1] / near[0] <= 0.7 && mid[1] <= mid[0] && far[1] >= 0.97 * far[0] && far[1] <= 1.03 * far[0], { near, mid, far, band });

  /* still open to walk: the arrival, every door, every gate and Mayor Bro are all reachable, on the walk grid with every footprint */
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url), 'utf8'));
  const F = objectFootprints(O, man), walk = walkBits(bp, mmNow);
  const R = 12, ext = Math.max(G.ns, G.ew) + 140;
  const X0 = (g0.cx - ext - bp.x0) * WPA, Y0 = (g0.cy - ext - bp.y0) * WPA, RW = Math.ceil((2 * ext * WPA) / R);
  const blocked = new Uint8Array(RW * RW);
  for (let j = 0; j < RW; j++) for (let i = 0; i < RW; i++) {
    const c = cellOfG(X0 + (i + 0.5) * R, Y0 + (j + 0.5) * R);
    if (walk[c >> 3] & (1 << (c & 7))) blocked[j * RW + i] = 1;
  }
  const toR = (x, y) => [Math.floor((x - X0) / R), Math.floor((y - Y0) / R)];
  for (let b = 0; b < F.boxes.length; b += 4) {
    const [a0, b0] = toR(F.boxes[b] - 10, F.boxes[b + 1] - 10), [a1, b1] = toR(F.boxes[b + 2] + 10, F.boxes[b + 3] + 10);
    for (let j = Math.max(0, b0); j <= Math.min(RW - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(RW - 1, a1); i++) blocked[j * RW + i] = 1;
  }
  const [sI, sJ] = toR(...gOf(0, 192)), reach = new Uint8Array(RW * RW), qq = [sJ * RW + sI];
  reach[qq[0]] = 1;
  for (let h = 0; h < qq.length; h++) { const k = qq[h], i = k % RW, j = (k / RW) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= RW || jj >= RW) continue; const n = jj * RW + ii; if (!reach[n] && !blocked[n]) { reach[n] = 1; qq.push(n); } } }
  const can = (x, y) => { const [i, j] = toR(x, y); return i >= 0 && j >= 0 && i < RW && j < RW && !!reach[j * RW + i]; };
  const cut = [];
  for (const l of tp.lots) if (!can(...gOf(l.foot.x, l.foot.y + 26))) cut.push(l.id);
  for (const [n, ax, ay] of [['north', 0, -(G.ns - 30)], ['south', 0, G.ns - 30], ['east', G.ew - 30, 0], ['west', -(G.ew - 30), 0]]) if (!can(...gOf(ax, ay))) cut.push(n + ' gate');
  const ms = mayorSpot(PLAN, bp);
  if (!can(ms.x, ms.y)) cut.push('Mayor Bro');
  let openN = 0, cutN = 0;
  for (let j = 0; j < RW; j++) for (let i = 0; i < RW; i++) { if (bp.reg[cellOfG(X0 + (i + 0.5) * R, Y0 + (j + 0.5) * R)] !== townR || blocked[j * RW + i]) continue; openN++; if (!reach[j * RW + i]) cutN++; }
  ok(`and the town is open to walk: from where you arrive every door, all four gates and Mayor Bro are reachable round every fence and tree, none of the town's open ground cut off (${cutN} of ${openN})`,
    cut.length === 0 && cutN === 0 && openN > 40000, { cut, cutN, openN });
}

/* ── v2.3.2983: the buildings' life ──
   Owner, 2026-10-02: "Also add effects just using code to each building to
   make subtle liveliness effects".  Where each building's smoke, lamps,
   sparks and glints are (src/data/buildingLife.js), against the game's own
   pictures: a building drawn again moves them, and this says which. */
console.log("the buildings' life (v2.3.2983)");
{
  const { BUILDING_LIFE } = await import('../../src/data/buildingLife.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { decodePNG } = await import('./png.mjs');
  const fs = await import('node:fs');
  const buildings = objectCatalog().filter((e) => e.kind === 'building').map((e) => e.id);
  const FX = new Set(['smoke', 'glow', 'sparks', 'glint', 'chaff', 'flag']);   /* v2.3.3382: + the flag */
  const ids = Object.keys(BUILDING_LIFE);
  ok(`every one of the ${buildings.length} buildings has some life, and nothing else does; each spot a known kind, on its picture (0-1)`,
    buildings.every((b) => BUILDING_LIFE[b] && BUILDING_LIFE[b].length) && ids.every((b) => buildings.includes(b)) &&
    ids.every((b) => BUILDING_LIFE[b].every((e) => FX.has(e.fx) && e.u >= 0 && e.u <= 1 && e.v >= 0 && e.v <= 1)),
    ids.filter((b) => !buildings.includes(b)));
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url)));
  const pages = Object.create(null), off = [];
  let checked = 0;
  for (const id of ids) {
    const o = man.objects.find((q) => q.id === id);
    if (!o) continue;
    const pc = o.pieces[0], a = man.atlases.find((q) => q.name === pc.atlas);
    if (!pages[a.name]) pages[a.name] = { img: decodePNG(fs.readFileSync(new URL(`../../public/world/objects/${a.image}`, import.meta.url))), js: JSON.parse(fs.readFileSync(new URL(`../../public/world/objects/${a.sheet}`, import.meta.url))) };
    const { img, js } = pages[a.name], f = js.frames[pc.frame].frame;
    const solid = (x, y) => x >= 0 && y >= 0 && x < f.w && y < f.h && img.data[((f.y + y) * img.w + f.x + x) * 4 + 3] > 128;
    for (const e of BUILDING_LIFE[id]) {
      const x = Math.round(e.u * f.w), y = Math.round(e.v * f.h), r = Math.round(0.02 * f.w);
      let hit = false;
      if (e.fx === 'smoke') {
        /* a chimney's top: solid just below it (a stovepipe stands in front
           of its roof, so what is above it may be roof) */
        for (let dy = 0; dy <= r && !hit; dy++) for (let dx = -r; dx <= r && !hit; dx++) hit = solid(x + dx, y + dy);
      } else {
        for (let dy = -r; dy <= r && !hit; dy++) for (let dx = -r; dx <= r && !hit; dx++) hit = solid(x + dx, y + dy);
      }
      checked++;
      if (!hit) off.push(`${id} ${e.fx} ${e.u},${e.v}`);
    }
  }
  ok(`...and every one of the ${checked} spots is on its picture as the game has it: each smoke on a chimney's top, each lamp, spark and glint on the building`, checked > 60 && off.length === 0, off);
  /* v2.3.3382: a flag's cut, on its picture as the game has it -- the owner:
     "make the town square flag wave using code".  wheelLife.js cuts the cloth
     out of the picture only where it counts `n` px (box less keep); a
     building drawn again fails here first, and says what moved. */
  const flagBad = [];
  let flagN = 0;
  for (const id of ids) {
    for (const e of BUILDING_LIFE[id]) {
      if (e.fx !== 'flag') continue;
      flagN++;
      const o = man.objects.find((q) => q.id === id);
      const pc = o && o.pieces[0], a = pc && man.atlases.find((q) => q.name === pc.atlas);
      if (!a) { flagBad.push(id + ': no picture'); continue; }
      if (!pages[a.name]) pages[a.name] = { img: decodePNG(fs.readFileSync(new URL(`../../public/world/objects/${a.image}`, import.meta.url))), js: JSON.parse(fs.readFileSync(new URL(`../../public/world/objects/${a.sheet}`, import.meta.url))) };
      const { img, js } = pages[a.name], f = js.frames[pc.frame].frame;
      if (f.w !== e.pw || f.h !== e.ph) { flagBad.push(`${id}: the picture is ${f.w} x ${f.h}, the flag's ${e.pw} x ${e.ph}`); continue; }
      const op = (x, y) => x >= 0 && y >= 0 && x < f.w && y < f.h && img.data[((f.y + y) * img.w + f.x + x) * 4 + 3] > 0;
      const kept = (x, y) => e.keep.some((r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3]);
      const [x0, y0, x1, y1] = e.box;
      const cloth = new Set();
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (op(x, y) && !kept(x, y)) cloth.add(x + ',' + y);
      if (cloth.size !== e.n) flagBad.push(`${id}: the cloth is ${cloth.size} px, the entry says ${e.n}`);
      /* one piece (8 ways) */
      const seen = new Set(), first = cloth.values().next().value;
      if (first) {
        const st = [first]; seen.add(first);
        while (st.length) {
          const [cx, cy] = st.pop().split(',').map(Number);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const q = (cx + dx) + ',' + (cy + dy);
            if (cloth.has(q) && !seen.has(q)) { seen.add(q); st.push(q); }
          }
        }
      }
      if (seen.size !== cloth.size) flagBad.push(`${id}: the cloth is in pieces (${seen.size} of ${cloth.size} joined)`);
      /* nothing of it past its box: the rows over and under it and the column
         after it are clear wherever cloth stands next to them */
      let past = 0;
      for (let x = x0; x < x1; x++) { if (cloth.has(x + ',' + y0) && op(x, y0 - 1) && !kept(x, y0 - 1)) past++; if (cloth.has(x + ',' + (y1 - 1)) && op(x, y1) && !kept(x, y1)) past++; }
      for (let y = y0; y < y1; y++) if (cloth.has((x1 - 1) + ',' + y) && op(x1, y)) past++;
      if (past) flagBad.push(`${id}: ${past} px of cloth run past the box`);
    }
  }
  ok(`the Town Hall's flag (v2.3.3382): its cloth counts what its entry says, in one piece, inside its box, on the picture as the game has it`, flagN >= 1 && flagBad.length === 0, flagBad);
}

/* ── v2.3.2995: what every object is made of ──
   Owner, 2026-10-03: "change the sound if projectiles hit props to be more
   appropriate for the type of material it is ... destructive props would be
   cool".  src/data/wheelMaterials.js names each catalog object's material
   and how many hits it takes; an object added to the catalog without one
   would ring and break as stone (its fallback), so this fails until it has
   its own. */
console.log('what the objects are made of (v2.3.2995)');
{
  const { WHEEL_MATERIALS, MATERIALS, wheelMaterialOf } = await import('../../src/data/wheelMaterials.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const cat = objectCatalog();
  const missing = cat.filter((e) => !Object.prototype.hasOwnProperty.call(WHEEL_MATERIALS, e.id)).map((e) => e.id);
  const extra = Object.keys(WHEEL_MATERIALS).filter((id) => !cat.some((e) => e.id === id));
  ok(`every one of the ${cat.length} catalog objects has a material, and nothing else does`, !missing.length && !extra.length, { missing, extra });
  const bad = Object.entries(WHEEL_MATERIALS).filter(([, m]) => !MATERIALS[m.mat] || !(m.hp >= 1) || (m.canopy && !['leaf', 'snow', 'char', 'slime'].includes(m.canopy))).map(([id]) => id);
  ok('...each a known material, at least one hit deep, any crown a known kind', !bad.length, bad);
  const bld = cat.filter((e) => e.kind === 'building');
  ok(`...the ${bld.length} buildings each 20+ hits and heavy; the trees each a crown`,
    bld.every((e) => wheelMaterialOf(e.id).hp >= 20 && wheelMaterialOf(e.id).big)
    && ['oak', 'orchard', 'pine', 'birch', 'deadtree', 'palm', 'slimetree', 'mangrove', 'jungletree', 'wildfruit'].every((id) => wheelMaterialOf(id).canopy),
    bld.filter((e) => !(wheelMaterialOf(e.id).hp >= 20)).map((e) => e.id));
  const fx = new Set(Object.values(MATERIALS).map((m) => m.fx)), snd = new Set(Object.values(MATERIALS).map((m) => m.sound));
  /* the recipes and the sounds they name exist (hitMaterialFx's switch, BT_AUDIO.PROP_SOUNDS) */
  const fs = await import('node:fs');
  const hfx = fs.readFileSync(new URL('../../src/rendering/hitMaterialFx.js', import.meta.url), 'utf8');
  const gd = fs.readFileSync(new URL('../../src/data/gameDisplay.js', import.meta.url), 'utf8');
  const noFx = [...fx].filter((f) => !hfx.includes(`case '${f}':`));
  const soundsAt = gd.indexOf('BT_AUDIO.PROP_SOUNDS = {');
  const soundsBlock = soundsAt >= 0 ? gd.slice(soundsAt, gd.indexOf('\n};', soundsAt)) : '';
  const noSnd = [...snd].filter((m) => !new RegExp(`\\n  ${m}: \\{`).test(soundsBlock));
  ok('...every material has its pieces (hitMaterialFx) and its sounds (BT_AUDIO.PROP_SOUNDS)', !noFx.length && !noSnd.length, { noFx, noSnd });
  /* every sample a prop sound names is one the game loads: the manifest, or
     the Wheel's own footstep clips */
  const { FOOTSTEP_CLIPS } = await import('../../src/data/footstepClips.js');
  const clipKeys = new Set(Object.values(FOOTSTEP_CLIPS).map((c) => c.key));
  const manAt = gd.indexOf('BT_AUDIO.SFX_MANIFEST = {');
  const manBlock = gd.slice(manAt, gd.indexOf('\n};', manAt));
  const named = [...new Set([...soundsBlock.matchAll(/\['([a-z0-9-]+)', [0-9.]+, [0-9.]+, [0-9.]+/g)].map((m) => m[1]))];
  const unknown = named.filter((k) => !clipKeys.has(k) && !manBlock.includes(`'${k}':`));
  ok(`...and every one of the ${named.length} samples they play is one the game loads`, named.length > 10 && !unknown.length, unknown);
}

/* ── v2.3.3001: hits sound like what they hit ──
   Owner, 2026-10-03: "modify hit sound effects based on material type so
   hitting wood vs plants etc for props and also against monsters (arrow,
   melee, magic hit sound for snowmen vs slime etc should all sound like their
   material type).  Same with when monster projectiles break on you".  The
   tables are text in gameDisplay.js (BT_AUDIO.PROP_SOUNDS, CROWN_SOUNDS,
   HIT_VOICES, SHOT_SOUNDS); this reads them the way the block above does. */
console.log('hits sound like what they hit (v2.3.3001)');
{
  const fs = await import('node:fs');
  const gd = fs.readFileSync(new URL('../../src/data/gameDisplay.js', import.meta.url), 'utf8');
  const blockOf = (name) => { const at = gd.indexOf(`BT_AUDIO.${name} = {`); return at >= 0 ? gd.slice(at, gd.indexOf('\n};', at)) : ''; };
  /* one entry of a table: from `\n  key: ` to the next entry at the same depth */
  const entryOf = (block, key) => {
    const at = block.search(new RegExp(`\\n  ${key}: [{\\[]`));
    if (at < 0) return null;
    const rest = block.slice(at + 1);
    const next = rest.slice(1).search(/\n {2}[a-z]+: [{[]/);
    return next < 0 ? rest : rest.slice(0, next + 1);
  };
  const samplesIn = (txt) => [...(txt || '').matchAll(/\['([a-z0-9-]+)', [0-9.]+, [0-9.]+, [0-9.]+/g)].map((m) => m[1]);
  const props = blockOf('PROP_SOUNDS'), crowns = blockOf('CROWN_SOUNDS'), voices = blockOf('HIT_VOICES'), shots = blockOf('SHOT_SOUNDS');
  ok('the four tables are there (PROP_SOUNDS, CROWN_SOUNDS, HIT_VOICES, SHOT_SOUNDS)', !!(props && crowns && voices && shots));
  const { WHEEL_MATERIALS, MATERIALS } = await import('../../src/data/wheelMaterials.js');
  const { FOOTSTEP_CLIPS } = await import('../../src/data/footstepClips.js');
  const clipKeys = new Set(Object.values(FOOTSTEP_CLIPS).map((c) => c.key));
  const manAt = gd.indexOf('BT_AUDIO.SFX_MANIFEST = {');
  const manBlock = gd.slice(manAt, gd.indexOf('\n};', manAt));
  const inManifest = (k) => manBlock.includes(`'${k}':`);

  /* PROPS: the plants are plants -- neither the slime's thud nor wood */
  const plants = ['cactus', 'giantflower', 'toadstool', 'bush'];
  const plantSounds = plants.map((id) => {
    const mat = WHEEL_MATERIALS[id] && WHEEL_MATERIALS[id].mat;
    const e = entryOf(props, MATERIALS[mat] && MATERIALS[mat].sound) || '';
    const hit = e.slice(0, e.indexOf('brk:') >= 0 ? e.indexOf('brk:') : e.length);   /* its hit and layer, not its break or `fb` */
    return { id, mat, hit: samplesIn(hit) };
  });
  const unplanty = plantSounds.filter((p) => !p.hit.length || p.hit.some((k) => ['monster-hit', 'axe-chop', 'wood-chop', 'step-wood', 'slime-death'].includes(k)));
  ok(`the plants sound like plants: ${plantSounds.map((p) => `${p.id} ${p.mat} (${[...new Set(p.hit)].join('+')})`).join(', ')} -- no slime thud, no wood knock`, !unplanty.length, unplanty);
  ok('...the cactus and giant flower a rustle and a squish (plant), the toadstool a squelch (mushroom), the bush a rustle alone (leaf)',
    WHEEL_MATERIALS.cactus.mat === 'plant' && WHEEL_MATERIALS.giantflower.mat === 'plant' && WHEEL_MATERIALS.toadstool.mat === 'mushroom' && WHEEL_MATERIALS.bush.mat === 'leaf'
      && plantSounds.find((p) => p.id === 'cactus').hit.includes('step-grass') && plantSounds.find((p) => p.id === 'toadstool').hit.includes('step-mud')
      && plantSounds.find((p) => p.id === 'bush').hit.every((k) => k === 'step-grass'), plantSounds);
  ok('...and no object is the slime-thud material any more', !Object.values(WHEEL_MATERIALS).some((m) => m.mat === 'soft') && !MATERIALS.soft, null);
  /* TREES: every crown kind is heard */
  const canopies = [...new Set(Object.values(WHEEL_MATERIALS).map((m) => m.canopy).filter(Boolean))];
  const crownSamples = Object.fromEntries(canopies.map((c) => [c, samplesIn(entryOf(crowns, c))]));
  const noCrown = canopies.filter((c) => crownSamples[c].length !== 1);
  ok(`every tree's crown answers its trunk: ${canopies.map((c) => `${c} ${crownSamples[c][0] || '?'}`).join(', ')}`,
    canopies.length === 4 && !noCrown.length && crownSamples.leaf[0] === 'step-grass' && crownSamples.snow[0] === 'step-snow'
      && crownSamples.char[0] === 'step-ash' && crownSamples.slime[0] === 'step-mud', { noCrown, crownSamples });

  /* MONSTERS: each of the Wheel's monsters its own voice */
  const { hitSoundOf, hitMaterialOf } = await import('../../src/data/monsterVariants.js');
  const expectVoice = { snowman: 'snow', fireGoblin: 'ember', mummy: 'bone', skeleton: 'bone', hexer: 'bone', rockmonster: 'stone',
    fodder: 'goo', blueSlime: 'goo', mireWisp: 'goo', mossSlime: 'goo', fishman: 'wet', bogLurker: 'mud' };
  const wrongVoice = Object.entries(expectVoice).filter(([a, v]) => hitSoundOf(a) !== v).map(([a, v]) => `${a}: ${hitSoundOf(a)} (want ${v})`);
  ok(`every Wheel monster sounds like its material: ${Object.entries(expectVoice).map(([a, v]) => `${a} ${v}`).join(', ')}`, !wrongVoice.length, wrongVoice);
  ok('...the fishman and bog lurker still LOOK like goo (`kind`, the pieces)', hitMaterialOf('fishman').kind === 'goo' && hitMaterialOf('bogLurker').kind === 'goo');
  const voiceNames = [...new Set([...Object.values(expectVoice), 'flesh'])];
  const noVoice = voiceNames.filter((v) => !entryOf(voices, v));
  ok(`...and each has its voice in HIT_VOICES (${voiceNames.join(', ')})`, !noVoice.length, noVoice);
  const vs = Object.fromEntries(voiceNames.map((v) => [v, entryOf(voices, v) || '']));
  ok('the mummy stays BONY: the bone voice is sword-hit3 alone, as the owner chose ("Bony is mummy", v2.3.2452)',
    JSON.stringify([...new Set(samplesIn(vs.bone))]) === '["sword-hit3"]' && !/fb:/.test(vs.bone), vs.bone);
  /* v2.3.3523: the owner -- "Hit made a fleshy sound on the snowman ...
     Same fleshy sound for the rock monster on every hit": the snowman is
     snow and ice now, never the snowball's thud but outside the Wheel (`fb`),
     and the rock the pick WITH its click over gravel, no footstep thump */
  ok('a slime squelches (mud over its thud), a snowman crunches (snow and ice, no thud), a rock takes the pickaxe -- not the sword clang',
    samplesIn(vs.goo).includes('step-mud') && samplesIn(vs.goo)[0] === 'monster-hit'
      && samplesIn(vs.snow)[0] === 'step-snow' && samplesIn(vs.snow).includes('step-ice') && !samplesIn(vs.snow.split('fb:')[0]).includes('snowman-hit') && !/'monster-hit'/.test(vs.snow)
      && samplesIn(vs.stone)[0] === 'mine-strike' && !samplesIn(vs.stone.split('fb:')[0]).includes('sword-hit2')
      && !samplesIn(vs.stone).includes('step-stone'),
    { goo: vs.goo, snow: vs.snow, stone: vs.stone });
  ok('v2.3.3523: no hit or layer anywhere plays the pick from 0.06 s (its click cut off, a dull body) or wood-chop (90% under 250 Hz)',
    !/\['mine-strike', 0\.06/.test(voices) && !/(hit|layer|big): \[*\['(wood-chop)'/.test(props)
      && !/\n    (hit|layer): [^\n]*'mine-strike', 0\.06/.test(props), null);
  ok('v2.3.3523: a tree that falls cracks and creaks, never tree-fall\'s thump (its 1.0-2.0 s)',
    (() => { const t = entryOf(props, 'wood') || ''; const m = t.match(/tree: (\[[^\n]*\]),/); if (!m) return false;
      const L = [...m[1].matchAll(/\['tree-fall', ([0-9.]+), ([0-9.]+)/g)]; return L.length > 0 && L.every((x) => +x[1] + +x[2] <= 1.0001); })(), null);
  ok('...a fire goblin sizzles, a fishman splashes, a bog lurker squelches',
    samplesIn(vs.ember).includes('cook-success') && samplesIn(vs.wet).includes('fish-on-hook') && samplesIn(vs.mud)[0] === 'step-mud', { ember: vs.ember, wet: vs.wet, mud: vs.mud });
  /* never silent: a voice that needs a Wheel clip has today's sound to fall
     back on, from the manifest (loaded everywhere) */
  const fbOf = (txt) => { const m = (txt || '').match(/fb: \['([a-z0-9-]+)'/); return m ? m[1] : null; };
  const needsFb = voiceNames.filter((v) => samplesIn(vs[v]).some((k) => !inManifest(k) || k === 'cook-success' || k === 'fish-on-hook' || k === 'mine-strike'));
  const badFb = needsFb.filter((v) => !fbOf(vs[v]) || !inManifest(fbOf(vs[v])));
  ok(`every voice with a texture has today's sound as its fallback (${needsFb.map((v) => `${v} -> ${fbOf(vs[v])}`).join(', ')})`,
    needsFb.length >= 5 && !badFb.length && fbOf(vs.stone) === 'sword-hit2' && fbOf(vs.goo) === 'monster-hit' && fbOf(vs.snow) === 'snowman-hit', badFb);

  /* BALLS: each style a ball can be drawn in has its break */
  const styles = ['snowball', 'fire', 'goo'];
  const shotSamples = Object.fromEntries(styles.map((s) => [s, samplesIn(entryOf(shots, s))]));
  ok(`every monster ball breaks in its material: ${styles.map((s) => `${s} ${[...new Set(shotSamples[s])].join('+')}`).join(', ')}`,
    shotSamples.snowball.includes('step-snow') && shotSamples.fire.includes('cook-success') && shotSamples.goo.includes('slime-projectile-hit')
      && fbOf(entryOf(shots, 'snowball')) === 'snowman-hit' && fbOf(entryOf(shots, 'goo')) === 'slime-projectile-hit', shotSamples);

  /* every sample the four tables name is one the game loads */
  const all = [...new Set([props, crowns, voices, shots].flatMap(samplesIn))];
  const unloaded = all.filter((k) => !clipKeys.has(k) && !inManifest(k));
  ok(`...and every one of the ${all.length} samples the four tables play is one the game loads (the manifest, or the Wheel's footstep clips)`, all.length > 15 && !unloaded.length, unloaded);
  /* a slice of a Wheel footstep clip is ONE step of it: cut_footsteps.py
     re-cutting the clips moves the steps, and a slice measured on the old
     file would land in silence or across two steps */
  const stepByKey = Object.fromEntries(Object.values(FOOTSTEP_CLIPS).map((c) => [c.key, c.steps]));
  const slices = [props, crowns, voices, shots].flatMap((b) => [...b.matchAll(/\['(step-[a-z]+)', ([0-9.]+), ([0-9.]+), [0-9.]+/g)].map((m) => ({ k: m[1], off: +m[2], dur: +m[3] })));
  const outside = slices.filter((s) => !(stepByKey[s.k] || []).some(([o, d]) => s.off >= o - 0.005 && s.off + s.dur <= o + d + 0.005));
  ok(`...each of the ${slices.length} slices of a footstep clip lies inside one of its steps (footstepClips.js)`, slices.length > 20 && !outside.length, outside);
}

/* ═══ v2.3.2999: PLACING v2, THE `?placing=2` PREVIEW ═══
   Owner, 2026-10-03: "work throughout the night on studying object placement
   in the game's maps and what a good distribution is" (docs/OBJECT-
   PLACEMENT-STUDY.md, tools/world/study-placement.mjs).  The land's own
   scatter in woods and clearings, groups, undergrowth, clear roads and camps
   -- and every rule v1 keeps, kept. */
console.log('placing v2, the ?placing=2 preview (v2.3.2999)');
{
  const { placeObjects, footprintOf, campBands, placingOpts, PLACING, PLACING_V2 } = await import('../../public/tools/world/core/placing.js');
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { WHEEL_SPAWNS } = await import('../../server/src/wheelspawns1.js');   /* v2.3.3315: the short Wheel's, as PLAN */
  const WPA = PLAN.worldPxPerArtPx, cellG = bp.scale * WPA;
  ok('the switch: `placing=2` is v2, anything else the placing as it is',
    placingOpts('?trial=wheel&placing=2').v === 2 && placingOpts('?placing=2').v === 2 && !placingOpts('?placing=3').v && !placingOpts('?placing=20').v
      && !placingOpts('?trial=wheel').v && !placingOpts('').v && !placingOpts(null).v);
  const t0 = Date.now();
  const V = placeObjects(PLAN, bp, { v: 2 });
  const ms = Date.now() - t0;
  const V1 = placeObjects(PLAN, bp);
  const Vb = placeObjects(PLAN, buildBlueprint(PLAN), { v: 2 });
  const sameArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  ok(`v2 places the Wheel (${V.n} things, ${ms} ms; v1 ${V1.n}), the same every time, and says so`,
    V.version === PLACING_V2 && V1.version === PLACING && V.n > 8000 && V.n < 1.3 * V1.n && ms < 6000 && ['kind', 'piece', 'flip', 'x', 'y'].every((k) => sameArr(V[k], Vb[k])), { n: V.n, v1: V1.n, ms });
  const cat = objectCatalog(), byId = Object.fromEntries(cat.map((e) => [e.id, e]));
  const idOf = (i) => V.kinds[V.kind[i]];
  const cellOfG = (x, y) => Math.floor(y / cellG) * bp.w + Math.floor(x / cellG);
  const clsAtG = (x, y) => bp.cls[cellOfG(x, y)];
  const regAtG = (x, y) => bp.regionIds[bp.reg[cellOfG(x, y)]];
  const free = (c) => c === C.ground || c === C.obstacle;
  const wild = new Set(cat.filter((e) => e.kind === 'nature').map((e) => e.id));
  /* the town, the fences and the oases are v1's own: the same in both */
  const notWild = (P) => { const o = []; for (let i = 0; i < P.n; i++) if (!wild.has(P.kinds[P.kind[i]]) || P.kinds[P.kind[i]] === 'palm' || regAtG(P.x[i], P.y[i]) === 'town') o.push(P.kinds[P.kind[i]] + '@' + P.x[i] + ',' + P.y[i]); return o.sort().join('|'); };
  ok('...the town, its furniture, the fences and the oases\' palms exactly as v1 places them', notWild(V) === notWild(V1));
  const sizeOf = (e) => (e.fit === 'w' ? { w: e.size, h: e.size / (e.ar || 1) } : { w: e.size * (e.ar || 1), h: e.size });
  const bad = [], wrong = [], cover = [];
  const NOCOVER = new Set(['path', 'street', 'rail', 'bridge', 'boardwalk', 'plaza', 'lot', 'landmark', 'gate'].map((k) => C[k]).filter((v) => v != null));
  const { mask: core } = campBands(PLAN, bp);
  for (let i = 0; i < V.n; i++) {
    const id = idOf(i);
    if (!wild.has(id)) continue;
    const x = V.x[i], y = V.y[i], c = clsAtG(x, y);
    if (!free(c)) bad.push([id, CLASS_IDS[c]]);
    if (regAtG(x, y) === 'town') continue;   /* v2.3.3031: the town's gardens are placing.js townGrounds', the same in both (below) */
    if (regAtG(x, y) !== byId[id].group) wrong.push([id, regAtG(x, y)]);
    const { w, h } = sizeOf(byId[id]);
    if (h >= 160 && id !== 'palm') {
      let hit = 0;
      for (const u of [-0.4, 0, 0.4]) for (const v of [-0.85, -0.6, -0.35]) { const q = cellOfG(x + u * w, y + v * h); if (NOCOVER.has(bp.cls[q]) || core[q] || bp.regionIds[bp.reg[q]] === 'town') hit++; }
      if (hit > 1) cover.push(id + '@' + x + ',' + y);
    }
  }
  ok('...nothing wild on a road, water, a plot, a camp, a landmark or a gate, and each land only its own', !bad.length && !wrong.length, { bad: bad.slice(0, 5), wrong: wrong.slice(0, 5) });
  ok('...and no tall picture covers a road, a plot, a landmark or a camp\'s middle (seen from the south, a tree below a road stood in it)', !cover.length, cover.slice(0, 6));
  /* the camps: the bake's own bands (placing.js derives them from the plan,
     before anything is placed -- the bake places first, so reading it back
     would go round in a circle) */
  const cb = campBands(PLAN, bp);
  const bandsOk = Object.entries(WHEEL_SPAWNS).every(([id, sp]) => cb.bands[id] && cb.bands[id].anchor[0] === sp.anchor[0] && cb.bands[id].anchor[1] === sp.anchor[1]
    && Math.round(cb.bands[id].r0) === sp.band[0] && Math.round(cb.bands[id].r1) === sp.band[1] && sp.points.every(([x, y]) => cb.mask[cellOfG(x, y)]));
  ok('the camps v2 keeps clear are exactly where the worker\'s monsters stand (bake-wheel-spawns.mjs: every anchor, band and place)', bandsOk);
  /* clearer: tall things in the camps against the land round them */
  const tallIn = (P) => {
    let inCamp = 0, all = 0, cells = 0;
    const camps = new Set(Object.keys(WHEEL_SPAWNS));
    for (let c = 0; c < bp.w * bp.h; c++) if (cb.mask[c]) cells++;
    let land = 0;
    for (let c = 0; c < bp.w * bp.h; c++) if (camps.has(bp.regionIds[bp.reg[c]]) && free(bp.cls[c])) land++;
    for (let i = 0; i < P.n; i++) {
      const id = P.kinds[P.kind[i]], e = byId[id];
      if (!e || e.kind !== 'nature' || sizeOf(e).h < 170 || id === 'palm' || !camps.has(regAtG(P.x[i], P.y[i]))) continue;
      all++;
      if (cb.mask[cellOfG(P.x[i], P.y[i])]) inCamp++;
    }
    return (inCamp / cells) / (all / land);
  };
  const c1 = tallIn(V1), c2 = tallIn(V);
  ok(`the camps are clearings: tall things there ${c2.toFixed(2)} of the lands' own (v1 ${c1.toFixed(2)})`, c2 < 0.4 && c2 < c1 / 2, { v1: c1, v2: c2 });
  /* spacing: no two tall trunks closer than their crowns allow */
  const talls = [];
  for (let i = 0; i < V.n; i++) { const e = byId[idOf(i)]; if (e && e.kind === 'nature' && sizeOf(e).h >= 170 && idOf(i) !== 'palm' && !['icespire'].includes(idOf(i)) && regAtG(V.x[i], V.y[i]) !== 'town') talls.push([V.x[i], V.y[i], sizeOf(e).w]); }
  const TB = 256, th = new Map();
  talls.forEach((t, k) => { const key = Math.floor(t[1] / TB) * 1000 + Math.floor(t[0] / TB); (th.get(key) || th.set(key, []).get(key)).push(k); });
  let close = 0;
  talls.forEach((t, k) => {
    for (let j = Math.floor((t[1] - 160) / TB); j <= Math.floor((t[1] + 160) / TB); j++) for (let i = Math.floor((t[0] - 160) / TB); i <= Math.floor((t[0] + 160) / TB); i++) for (const m of th.get(j * 1000 + i) || []) {
      if (m <= k) continue;
      const o = talls[m];
      if (Math.hypot(o[0] - t[0], o[1] - t[1]) < 0.41 * Math.max(t[2], o[2])) close++;
    }
  });
  ok(`no two tall things closer than their crowns allow (Matern II, 0.42 x the wider's width): ${close} pairs of ${talls.length}`, close === 0 && talls.length > 1500, { close, talls: talls.length });
  /* tight gaps between footprints (catalog sizes): 20-36 game px, where the
     feet (BroTown hs 10) catch -- v2 leaves almost none */
  const gaps = (P) => {
    const boxes = [];
    for (let i = 0; i < P.n; i++) { const id = P.kinds[P.kind[i]], e = byId[id]; if (!e || e.kind === 'building') continue; const { w, h } = sizeOf(e); for (const b of footprintOf(id, e.kind, P.x[i], P.y[i], w, h)) boxes.push(b); }
    const FB = 128, fh = new Map();
    boxes.forEach((b, k) => { for (let j = Math.floor(b.y0 / FB); j <= Math.floor(b.y1 / FB); j++) for (let i = Math.floor(b.x0 / FB); i <= Math.floor(b.x1 / FB); i++) { const key = j * 1000 + i; (fh.get(key) || fh.set(key, []).get(key)).push(k); } });
    let tight = 0;
    const seen = new Set();
    boxes.forEach((a, ka) => {
      for (let j = Math.floor((a.y0 - 40) / FB); j <= Math.floor((a.y1 + 40) / FB); j++) for (let i = Math.floor((a.x0 - 40) / FB); i <= Math.floor((a.x1 + 40) / FB); i++) for (const kb of fh.get(j * 1000 + i) || []) {
        if (kb <= ka || seen.has(ka * 1e6 + kb)) continue;
        seen.add(ka * 1e6 + kb);
        const b = boxes[kb], gx = Math.max(b.x0 - a.x1, a.x0 - b.x1), gy = Math.max(b.y0 - a.y1, a.y0 - b.y1);
        const gap = gy < 0 && gx > 0 ? gx : gx < 0 && gy > 0 ? gy : null;
        if (gap != null && gap >= 20 && gap < 36) tight++;
      }
    });
    return tight;
  };
  const g1 = gaps(V1), g2 = gaps(V);
  ok(`gaps the feet catch in (20-36 px between two footprints): ${g2}, v1 ${g1}`, g2 < g1 / 3, { v1: g1, v2: g2 });
}

/* ── v2.3.3003: swimming's rules (src/game/wheelSwim.js) ──
   Owner: "add swimming ... and change the movement behavior".  When you are
   swimming, how fast, the glide, and that a teleport (a respawn, a way in)
   goes in or out of the water without a splash. */
console.log('swimming (v2.3.3003)');
{
  const W8 = await import('../../src/game/wheelSwim.js');
  /* water south of y = 1000, land north of it */
  const waterAt = (x, y) => y >= 1000;
  ok('five looks round the boots: all wet in the water, none on the bank', W8.wetProbes(waterAt, 0, 1100) === 5 && W8.wetProbes(waterAt, 0, 900) === 0
    && W8.wetProbes(() => null, 0, 0) === -1);
  ok('in when four are wet, out only at one -- a walk along a shore does not flicker',
    W8.swimNext(false, 4) && !W8.swimNext(false, 3) && W8.swimNext(true, 2) && !W8.swimNext(true, 1) && W8.swimNext(true, -1) && !W8.swimNext(false, -1));
  const S = { player: { x: 0, y: 900, vx: 0, vy: 0 } };
  let t = 1000;
  const step = (dy, dtMs = 16) => {
    t += dtMs;
    S.player.y += dy;
    const ev = W8.updateWheelSwim(S, t, true, 52, waterAt);
    S.player.vy = dy;
    return ev;
  };
  const evs = [];
  for (let i = 0; i < 40; i++) evs.push(step(3));
  ok(`walking into the water: 'in' once, as the boots go in (${evs.filter(Boolean).join(',')})`, evs.filter((e) => e === 'in').length === 1 && W8.isWheelSwimming(S), evs.filter(Boolean));
  ok('...the walk carried in as the glide\'s way, so you do not stall at the edge', S._wheelSwim.vy > 0.9);
  /* the stroke's clock, at a full stick */
  const out = [0, 0];
  let strokes = 0, sumM = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    W8.swimGlide(S, 0, 1, 1, out);
    const ev = step(0.5);
    if (ev === 'stroke') strokes++;
    sumM += W8.wheelSwimMult(S); n++;
  }
  const avgM = sumM / n;
  ok(`a stroke every ${W8.STROKE_MS} ms (${strokes} in 6.4 s), its push averaging out to ${avgM.toFixed(3)} of a walk (SWIM_MULT ${W8.SWIM_MULT})`,
    strokes >= 8 && strokes <= 11 && Math.abs(avgM - W8.SWIM_MULT) < 0.02, { strokes, avgM });
  /* the glide: never faster than the stick, and it eases off when let go */
  let longest = 0;
  for (let i = 0; i < 60; i++) { W8.swimGlide(S, i % 2 ? 1 : 0, i % 3 ? 0 : -1, 2, out); longest = Math.max(longest, Math.hypot(out[0], out[1])); }
  ok(`the glide never goes faster than the stick (longest ${longest.toFixed(3)})`, longest <= 1.0001, longest);
  W8.swimGlide(S, 0, 1, 1, out); for (let i = 0; i < 60; i++) W8.swimGlide(S, 0, 1, 1, out);
  const v0 = out[1];
  let drift = 0, frames = 0;
  while (frames < 200) { W8.swimGlide(S, 0, 0, 1, out); if (!out[1]) break; drift += out[1]; frames++; }
  ok(`let go and you drift ${drift.toFixed(1)} strides' worth, then stop (${frames} frames)`, v0 > 0.99 && drift > 3 && drift < 15 && frames < 100, { v0, drift, frames });
  ok('out of the water the walk is the walk: 1, and the glide hands the stick back untouched',
    (() => { const L = { player: { x: 0, y: 0 } }; const o = W8.swimGlide(L, 0.3, -0.7, 1, [0, 0]); return W8.wheelSwimMult(L) === 1 && o[0] === 0.3 && o[1] === -0.7; })());
  /* refusals say so, but not every frame */
  const n1 = W8.swimNote(S, t), n2 = W8.swimNote(S, t + 100), n3 = W8.swimNote(S, t + W8.NOTE_MS + 1);
  ok('"Swimming!" over your head when refused, not more often than NOTE_MS', !!n1 && !n2 && !!n3 && n1.y < S._wheelSwim.fy);
  /* walking out: 'out', and the walk back */
  const ev2 = [];
  for (let i = 0; i < 130; i++) ev2.push(step(-3));
  ok(`walking out: 'out' once (${ev2.filter((e) => e && e !== 'stroke').join(',')})`, ev2.filter((e) => e === 'out').length === 1 && !W8.isWheelSwimming(S));
  /* a teleport: in the water and out again without a splash */
  S.player.y = 1400; const tIn = W8.updateWheelSwim(S, t += 16, true, 52, waterAt);
  ok(`a teleport into the water (a way in) swims at once, with no splash: '${tIn}'`, tIn === 'landed' && W8.isWheelSwimming(S));
  S.player.y = 300; const tOut = W8.updateWheelSwim(S, t += 16, true, 52, waterAt);
  ok('...and out of it (a respawn after drowning in a pond) stands at once, with no drip', tOut === null && !W8.isWheelSwimming(S));
  /* v2.3.3012: seated on the bank (fishing, mining) is out of the water, even
     where the drawn shore lies a few px into the seat */
  S.player.y = 1400; W8.updateWheelSwim(S, t += 16, true, 52, waterAt);
  /* the boots at y 1003 on a shore wet west of x -4 and south of y 1008:
     two of the five looks wet, so a swimmer stays one there */
  const shore = (x, y) => (x < -4 && y >= 1000) || y >= 1008;
  for (const y of [1220, 1040, 951]) { S.player.y = y; W8.updateWheelSwim(S, t += 16, true, 52, shore); }
  const stillIn = W8.isWheelSwimming(S) && W8.wetProbes(shore, 0, 1003) === 2;
  const was = W8.climbOut(S, t);
  const evs3 = [];
  for (let i = 0; i < 30; i++) evs3.push(W8.updateWheelSwim(S, t += 16, true, 52, shore));
  ok('seated on a bank whose drawn shore reaches the boots: climbOut ends the swim, and it stays ended (back in only at four wet)',
    stillIn && was === true && !W8.isWheelSwimming(S) && evs3.every((e) => e === null) && W8.climbOut(S, t) === false, { stillIn, was, evs3: evs3.filter(Boolean) });
  /* v2.3.3315: ...and a seat the drawn shore reaches FOUR of the looks of
     (one of the long Wheel's 250, wn-thunder-39): while you fish or mine
     there the seat stays the bank; up from it, the looks decide again */
  const deep = (x, y) => y >= 997 && !(x > 4 && y < 1006);
  const wet4 = W8.wetProbes(deep, 0, 1003);
  S._extraction = { skill: 'fishing' };
  const evs4 = [];
  for (let i = 0; i < 30; i++) evs4.push(W8.updateWheelSwim(S, t += 16, true, 52, deep));
  const heldDry = !W8.isWheelSwimming(S) && evs4.every((e) => e === null);
  S._extraction = { skill: 'woodcutting' };
  const notSeated = W8.updateWheelSwim(S, t += 300, true, 52, deep);
  S._extraction = null;
  ok(`seated at a spot whose drawn shore wets four of the looks (${wet4}): no swim while you fish there; a harvest that does not seat you, or none, and the looks decide`,
    wet4 === 4 && W8.seatedOnBank({ _extraction: { skill: 'mining' } }) && !W8.seatedOnBank({}) && heldDry && notSeated === 'in' && W8.isWheelSwimming(S),
    { wet4, heldDry, evs4: evs4.filter(Boolean), notSeated });
  W8.climbOut(S, t);
  /* leaving the Wheel lets it all go */
  W8.updateWheelSwim(S, t += 16, false, 52, waterAt);
  ok('outside the Wheel there is no swimming at all', S._wheelSwim === null && !W8.isWheelSwimming(S));
  /* the game's own copies agree: the sounds the strokes and splashes play are
     the manifest's, so every player has them */
  const { readFileSync } = await import('node:fs');
  const gd = readFileSync(new URL('../../src/data/gameDisplay.js', import.meta.url), 'utf8');
  /* v2.3.3546: the splash is the owner's own recording since v2.3.3462
     ('swim-splash', docs/specs/owner-recordings.md), in the manifest too */
  const keys = ['fish-on-hook', 'lure-drop', 'swim-splash'];
  ok('swimming\'s sounds are recordings in the game (the fishing ones and the owner\'s swim splash, in SFX_MANIFEST)', keys.every((k) => new RegExp(`'${k}':\\s*'/sfx/`).test(gd)) && /BT_AUDIO\.SWIM_SAMPLES = \['fish-on-hook', 'lure-drop', 'swim-splash'\]/.test(gd));
}

/* ── v2.3.3017: jumping's rules (src/game/jump.js) ──
   Owner: "start working on real jumping.  Might be able to just use the jog
   directions instead of a custom jump animation".  The arc, the window in
   which low things are cleared, when a jump may start, that the feet only
   pass over a low thing they will be out of before coming down, and that the
   list of what is cleared is the catalog's low things. */
console.log('jumping (v2.3.3017)');
{
  const J = await import('../../src/game/jump.js');
  ok('the arc: on the ground at take-off and touch-down, the whole peak half way',
    J.jumpLiftAt(0) === 0 && J.jumpLiftAt(1) === 0 && J.jumpLiftAt(0.5) === 1 && J.jumpLiftAt(0.25) === 0.75 && J.jumpLiftAt(-1) === 0 && J.jumpLiftAt(2) === 0);
  const t0 = 10000;
  const j = { t0, dur: J.JUMP_MS, peak: J.JUMP_PEAK };
  ok(`in the air for ${J.JUMP_MS} ms, ${J.JUMP_PEAK} px up at the top`,
    !J.jumpActive(j, t0 - 1) && J.jumpActive(j, t0) && J.jumpActive(j, t0 + J.JUMP_MS - 1) && !J.jumpActive(j, t0 + J.JUMP_MS)
    && Math.abs(J.jumpHeight(j, t0 + J.JUMP_MS / 2) - J.JUMP_PEAK) < 1e-9 && J.jumpHeight(j, t0) === 0);
  const from = t0 + J.CLEAR_FROM * J.JUMP_MS, to = t0 + J.CLEAR_TO * J.JUMP_MS;
  ok(`low things are cleared from ${Math.round(J.CLEAR_FROM * J.JUMP_MS)} to ${Math.round(J.CLEAR_TO * J.JUMP_MS)} ms, while the lift is ${J.JUMP_CLEAR} of the peak or more`,
    J.clearMsLeft(j, from - 2) === 0 && J.clearMsLeft(j, from + 1) > 0 && J.clearMsLeft(j, to + 1) === 0
    && Math.abs(J.jumpLiftAt(J.CLEAR_FROM) - J.JUMP_CLEAR) < 1e-9 && Math.abs(J.clearMsLeft(j, t0 + J.JUMP_MS / 2) - (to - (t0 + J.JUMP_MS / 2))) < 1e-6);
  /* when a jump may start */
  const S0 = () => ({ player: { x: 0, y: 0 }, rpg: { hp: 50 } });
  const now = 50000;
  const why = (mut, extra) => { const S = S0(); mut(S); return J.jumpRefusal(S, now, extra || {}); };
  ok('a jump starts from standing; not dead, not in the air, not a beat after landing',
    why(() => {}) === null && why((S) => { S.rpg.hp = 0; }) === 'dead' && why((S) => { S._dying = true; }) === 'dead'
    && why((S) => { S._jump = { t0: now - 100, dur: J.JUMP_MS }; }) === 'airborne'
    && why((S) => { S._jumpLandAt = now - 50; }) === 'landing' && why((S) => { S._jumpLandAt = now - J.JUMP_REST_MS - 1; }) === null);
  ok('...nor rolling, dashing, swimming, harvesting, held by goo, stunned, frozen on a pickup or on the sled',
    why((S) => { S._dodgeRoll = {}; }) === 'rolling' && why((S) => { S._bashDash = {}; }) === 'dashing'
    && why((S) => { S._wheelSwim = { on: true }; }) === 'swimming' && why((S) => { S._wheelSwim = { on: false }; }) === null
    && why((S) => { S._extraction = {}; }) === 'harvesting' && why(() => {}, { stuck: true }) === 'stuck' && why(() => {}, { stunned: true }) === 'stunned' && why(() => {}, { dazed: true }) === 'dazed'
    && why((S) => { S._lootFreezeUntil = now + 100; }) === 'busy' && why((S) => { S._sled = {}; }) === 'busy');
  const SJ = S0();
  const jj = J.startJump(SJ, now, 3, 4);
  ok('take-off keeps the stick as the way you go on in the air, never longer than a full push',
    SJ._jump === jj && Math.abs(Math.hypot(jj.dx, jj.dy) - 1) < 1e-9 && Math.abs(jj.dx - 0.6) < 1e-9 && J.jumpAirborne(SJ, now + 10)
    && (J.startJump(SJ, now, 0.3, 0), SJ._jump.dx === 0.3));
  J.endJump(SJ, now + 600);
  ok('...and touching down clears it and starts the rest', SJ._jump === null && SJ._jumpLandAt === now + 600 && J.jumpRefusal(SJ, now + 650, {}) === 'landing');
  /* the crossing rule: a fence across your way, 160 wide and 12 deep, feet half 10 */
  const fence = { x0: -80, y0: -6, x1: 80, y1: 6, id: 'fence' };
  const mid = { t0, dur: J.JUMP_MS, peak: J.JUMP_PEAK };
  const tm = t0 + J.JUMP_MS / 2;   /* the top: (CLEAR_TO - 0.5) x 625 = 250 ms of clearing left (v2.3.3499) */
  /* going south at a walk (2.5 px a frame = 0.15 px a ms), the feet's top edge just into it */
  ok('a fence is cleared going straight over it: out before you come down',
    J.crossMs(fence, 10, 0, -15, 0, 0.15) < J.clearMsLeft(mid, tm) && J.overLow(fence, mid, tm, 10, 0, -15, 0, 0.15));
  ok('...but not running along it (out of its 160 px too late), nor late in the jump, nor on the ground',
    !J.overLow(fence, mid, tm, 10, -70, 0, 0.15, 0)
    && !J.overLow(fence, mid, to - 5, 10, 0, -15, 0, 0.15)
    && !J.overLow(fence, mid, t0 + 10, 10, 0, -15, 0, 0.15) && !J.overLow(fence, null, tm, 10, 0, -15, 0, 0.15));
  ok('...and standing still in the air over it is never out: refused',
    J.crossMs(fence, 10, 0, 0, 0, 0) === Infinity && !J.overLow(fence, mid, tm, 10, 0, 0, 0, 0));
  /* ── v2.3.3499: 25% higher, and a crossing once begun stays begun ──
     The owner: "Try making jump 25% higher.  Gets stuck on some props
     sometimes that it should be clearing." */
  ok('v2.3.3499: the jump is 25% higher (85 px), in the air sqrt(1.25) as long (625 ms), clearing from the same height off the ground (~31 px)',
    J.JUMP_PEAK === 85 && J.JUMP_MS === 625 && Math.abs(J.JUMP_PEAK / 68 - 1.25) < 1e-9 && Math.abs(J.JUMP_MS / 560 - Math.sqrt(1.25)) < 0.002
      && Math.abs(J.JUMP_CLEAR * J.JUMP_PEAK - 0.45 * 68) < 0.1);
  {
    const jl = { t0, dur: J.JUMP_MS, peak: J.JUMP_PEAK };
    /* going south at a walk, admitted at the top, then slowed to a crawl (a slow frame, a held attack) */
    const first = J.overLow(fence, jl, tm, 10, 0, -15, 0, 0.15) && J.jumpLatch(jl, fence);
    const crawl = J.overLow(fence, jl, tm + 150, 10, 0, -2, 0, 0.01);
    ok('...a crossing once begun is passed for the rest of the jump whatever the speed: the slowed step overLow alone refuses is passed, latched',
      first && !crawl && J.jumpLatched(jl, fence) && J.jumpLatched(jl, { ...fence }) && !J.jumpLatched({ t0, dur: J.JUMP_MS }, fence));
    ok('...and only a low thing is ever latched: a tree latched by mistake is still solid',
      (J.jumpLatch(jl, { ...fence, id: 'oak' }), !J.jumpLatched(jl, { ...fence, id: 'oak' })));
    /* a crossing that would come down a little short of clear is let start (the grace); much short is not */
    const late = t0 + J.CLEAR_TO * J.JUMP_MS - 100;   /* 100 ms of clearing left */
    const shortBy = (ms) => { const need = 100 + ms; const v = 31 / need; return J.overLow(fence, { t0, dur: J.JUMP_MS }, late, 10, 0, -15, 0, v); };
    ok(`...a crossing out up to ${J.JUMP_LAND_GRACE_MS} ms after the clear window is let start, one further short is not`,
      shortBy(J.JUMP_LAND_GRACE_MS - 20) && !shortBy(J.JUMP_LAND_GRACE_MS + 40));
    /* touching down mid-crossing: the feet walk on out of it */
    const SL = { player: { x: 0, y: 0 }, rpg: { hp: 50 }, _jump: jl };
    J.endJump(SL, t0 + J.JUMP_MS);
    ok(`...and the jump's latches outlive it ${J.JUMP_LATCH_MS} ms, so feet that came down in it walk on out (then gone)`,
      !!SL._jumpOver && J.landedOver(SL, fence, t0 + J.JUMP_MS + 100) && !J.landedOver(SL, { ...fence, id: 'oak' }, t0 + J.JUMP_MS + 100)
        && !J.landedOver(SL, fence, t0 + J.JUMP_MS + J.JUMP_LATCH_MS + 1) && SL._jumpOver === null);
    const SN = { player: { x: 0, y: 0 }, rpg: { hp: 50 }, _jump: { t0, dur: J.JUMP_MS } };
    J.endJump(SN, t0 + J.JUMP_MS);
    ok('...a jump that crossed nothing leaves nothing behind', SN._jumpOver === null && !J.landedOver(SN, fence, t0 + J.JUMP_MS + 1));
  }
  ok('a tree, a boulder or a building is never cleared, whatever the jump',
    ['oak', 'pine', 'boulder', 'cart', 'saloon', 'haystack'].every((id) => !J.overLow({ ...fence, id }, mid, tm, 10, 0, -15, 0, 0.15)));
  /* what is cleared is the catalog's low things */
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const { footprintOf } = await import('../../public/tools/world/core/placing.js');
  const cat = objectCatalog(), byId = Object.fromEntries(cat.map((e) => [e.id, e]));
  const drawnH = (o) => (o.fit === 'w' ? o.size / (o.ar || 1) : o.size);
  const footed = (o) => footprintOf(o.id, o.kind, 0, 0, o.fit === 'w' ? o.size : o.size * (o.ar || 1), drawnH(o)).length > 0;
  const missing = [...J.JUMP_OVER, ...J.JUMP_NOT].filter((id) => !byId[id]);
  ok(`every id a jump clears (${J.JUMP_OVER.size}) or leaves (${J.JUMP_NOT.size}) is in the catalog`, missing.length === 0, missing);
  /* v2.3.3499: the list grew with the jump, 70 -> JUMP_OVER_H 87 px */
  const lowUnlisted = cat.filter((o) => footed(o) && drawnH(o) <= J.JUMP_OVER_H && !J.JUMP_OVER.has(o.id) && !J.JUMP_NOT.has(o.id)).map((o) => o.id);
  ok(`every low thing with a footprint (${J.JUMP_OVER_H} px or less as drawn) is cleared or named as not`, lowUnlisted.length === 0, lowUnlisted);
  const tallListed = [...J.JUMP_OVER].filter((id) => byId[id] && drawnH(byId[id]) > J.JUMP_OVER_H && id !== 'fence-down');
  ok(`nothing taller than ${J.JUMP_OVER_H} px is cleared but the north-south fence (a fence drawn up the picture)`, tallListed.length === 0
    && byId['fence-down'] && byId['fence'] && drawnH(byId['fence']) <= J.JUMP_OVER_H, tallListed);
  ok('v2.3.3499: the minecart and the rowboat are cleared now; the boulder and the cart still are not',
    J.JUMP_OVER.has('minecart') && J.JUMP_OVER.has('rowboat') && !J.JUMP_OVER.has('boulder') && !J.JUMP_OVER.has('cart')
      && byId['boulder'] && drawnH(byId['boulder']) > J.JUMP_OVER_H);
  const { WHEEL_MATERIALS } = await import('../../src/data/wheelMaterials.js');
  const bigListed = [...J.JUMP_OVER].filter((id) => WHEEL_MATERIALS[id] && (WHEEL_MATERIALS[id].big || WHEEL_MATERIALS[id].canopy));
  ok('...and nothing big or with a crown', bigListed.length === 0, bigListed);
  /* the frames held, and another player's jump clamped */
  /* v2.3.3499: four frames, by the jump's phase; with none, the rising one */
  ok('the rising frame (a call with no phase) is inside each jog sheet (east 28, north 23, northeast 24, south 26, southwest 20)',
    J.jumpFrame('east', 28) === 1 && J.jumpFrame('north', 23) === 3 && J.jumpFrame('northeast', 24) === 3 && J.jumpFrame('south', 26) === 14
    && J.jumpFrame('southwest', 20) === 10 && J.jumpFrame('west', 28) === 0 && J.jumpFrame('east', 1) === 0);
  {
    const COUNT = { east: 28, north: 23, northeast: 24, south: 26, southwest: 20 };
    const seqOk = Object.keys(COUNT).every((d) => {
      const s = J.JUMP_FRAMES[d], n = COUNT[d];
      return s && s.length === 4 && s.every((f) => Number.isInteger(f) && f >= 0 && f < n) && s[1] === J.JUMP_FRAME[d]
        && J.jumpFrame(d, n, 0) === s[0] && J.jumpFrame(d, n, 0.2) === s[1] && J.jumpFrame(d, n, 0.55) === s[2] && J.jumpFrame(d, n, 0.95) === s[3];
    });
    ok('v2.3.3499: the stride\'s four frames, one after the other by the phase -- push-off, rise, split, reach -- each inside its sheet',
      seqOk && J.JUMP_FRAME_AT.length === 3 && J.JUMP_FRAME_AT.every((v, i, a) => v > 0 && v < 1 && (i === 0 || v > a[i - 1])), J.JUMP_FRAMES);
    /* and what each was chosen for, on the sheets themselves: the push-off's
       feet on the ground (4 rows and more below the rise's and the split's),
       the middle two the stride's highest feet (the split 6 rows and more
       over the push-off), the reach's coming back down (4 and more below
       the higher of the middle two) */
    const fs = await import('node:fs'), zlib = await import('node:zlib');
    const bottoms = (dir) => {
      const buf = fs.readFileSync(new URL(`../../public/sprites/player/jog-${dir}.png`, import.meta.url));
      const ch = {}; let o = 8;
      while (o < buf.length) { const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8); (ch[type] = ch[type] || []).push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
      const ih = ch.IHDR[0], W = ih.readUInt32BE(0), H = ih.readUInt32BE(4);
      if (ih[8] !== 8 || ih[9] !== 6 || ih[12] !== 0) return null;   /* 8-bit RGBA, not interlaced */
      const raw = zlib.inflateSync(Buffer.concat(ch.IDAT)), bpp = 4, stride = W * bpp;
      const px = Buffer.alloc(H * stride);
      for (let y = 0; y < H; y++) {
        const ft = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
        for (let i = 0; i < stride; i++) {
          const x = raw[src + i], a = i >= bpp ? px[dst + i - bpp] : 0, b = y ? px[dst - stride + i] : 0, c = (y && i >= bpp) ? px[dst - stride + i - bpp] : 0;
          let v;
          if (ft === 0) v = x; else if (ft === 1) v = x + a; else if (ft === 2) v = x + b; else if (ft === 3) v = x + ((a + b) >> 1);
          else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c)); }
          px[dst + i] = v & 255;
        }
      }
      const out = [];
      for (let f = 0; f < Math.floor(W / H); f++) {
        let low = -1;
        for (let y = H - 1; y >= 0 && low < 0; y--) for (let x = f * H; x < (f + 1) * H; x++) if (px[y * stride + x * 4 + 3] > 40) { low = y; break; }
        out.push(low);
      }
      return out;
    };
    const why = {};
    const chosen = Object.keys(COUNT).every((d) => {
      const b = bottoms(d), s = J.JUMP_FRAMES[d];
      if (!b || b.length !== COUNT[d]) { why[d] = 'unreadable'; return false; }
      const [push, rise, top, reach] = s.map((f) => b[f]);
      why[d] = [push, rise, top, reach];
      return push >= Math.max(rise, top) + 4 && top <= push - 6 && reach >= Math.min(rise, top) + 4;
    });
    ok('...and on the sheets: the push-off planted, the middle two the highest feet of the four, the reach coming down', chosen, why);
    /* the squash and stretch */
    const at = (f, a, b, n) => { const v = []; for (let i = 0; i <= n; i++) v.push(f(a + (b - a) * i / n)); return v; };
    const air = at(J.jumpStretchAt, 0, 0.999, 400), land = at(J.jumpLandStretch, 0, 0.999, 400);
    const step = (v) => Math.max(...v.slice(1).map((x, i) => Math.abs(x - v[i])));
    ok('the stretch: crouched to 0.9 at the press, never past 1.08, round over the top, a little long reaching down; smooth',
      J.jumpStretchAt(0) === 0.9 && Math.max(...air) <= 1.08 && Math.min(...air) >= 0.9 && J.jumpStretchAt(0.5) === 1
        && J.jumpStretchAt(0.95) > 1 && J.jumpStretchAt(1) === 1 && J.jumpStretchAt(-0.1) === 1 && step(air) < 0.02, { max: Math.max(...air), step: step(air) });
    ok('the touch-down: squashed to 0.86, springing back through a little stretch, settled at 1 by the end; smooth',
      J.jumpLandStretch(0) === 0.86 && Math.min(...land) >= 0.86 && Math.max(...land) > 1.01 && Math.max(...land) < 1.04
        && Math.abs(J.jumpLandStretch(0.999) - 1) < 0.002 && J.jumpLandStretch(1) === 1 && step(land) < 0.02, { max: Math.max(...land), step: step(land) });
    ok('...wider squashed, thinner stretched',
      Math.abs(J.jumpWidthFor(0.9) - 1.08) < 1e-9 && J.jumpWidthFor(1) === 1 && J.jumpWidthFor(1.07) < 1 && J.jumpWidthFor(1.07) > 0.94);
    const lean = at(J.jumpLeanAt, 0, 0.999, 400);
    ok('the lean: none at the press, all of it by 15%, nearly upright over the top, back a touch reaching down; smooth',
      J.jumpLeanAt(0) === 0 && J.jumpLeanAt(0.15) === 1 && J.jumpLeanAt(0.5) < 0.4 && J.jumpLeanAt(0.95) < 0 && Math.min(...lean) > -0.4 && step(lean) < 0.05);
    const jj = { t0: 5000, dur: J.JUMP_MS, peak: J.JUMP_PEAK }, mid = 5000 + J.JUMP_MS * 0.15;
    const east = J.jumpLook(jj, mid, null, J.JUMP_LEAN_PX_MS * 2), west = J.jumpLook(jj, mid, null, -J.JUMP_LEAN_PX_MS), still = J.jumpLook(jj, mid, null, 0);
    ok('a jump leans into the way it goes across -- east forward, west the other way, standing not at all, never past JUMP_LEAN',
      east.rot > 0 && Math.abs(east.rot - J.JUMP_LEAN) < 1e-9 && west.rot < 0 && still.rot === 0 && still.air && still.lift > 0, { east: east.rot, west: west.rot });
    const end = 5000 + J.JUMP_MS, landed = J.jumpLook(null, end + 1, { at: end, dur: J.JUMP_MS }, 0);
    const slow = J.jumpLook(null, end + J.JUMP_LAND_MS * 2, { at: end, dur: J.JUMP_MS * 4 }, 0);
    ok('...and lands squashed, upright, on the ground; over in JUMP_LAND_MS, which a longer jump (?jumpms=) stretches with it',
      landed && !landed.air && landed.lift === 0 && landed.rot === 0 && landed.ky < 0.87 && landed.kx > 1.1
        && J.jumpLook(null, end + J.JUMP_LAND_MS + 1, { at: end, dur: J.JUMP_MS }, 0) === null && slow && slow.ky !== 1
        && J.jumpLook(null, end + 5, null, 0) === null);
  }
  const pj = J.peerJump({ dur: 99999, peak: -5 }, 7), pk = J.peerJump({ dur: 'x', peak: 1e9 }, 7), pg = J.peerJump({ dur: 400, peak: 30 }, 7);
  ok('another player\'s jump: their numbers clamped, a garbled one the usual jump',
    pj.dur === 900 && pj.peak === J.JUMP_PEAK && pk.dur === J.JUMP_MS && pk.peak === 120 && pg.dur === 400 && pg.peak === 30 && pg.t0 === 7);

  /* ── v2.3.3682: the double jump -- a flip, timed for distance ──
     The owner: "You press jump then press jump again to do a little flip for a
     little more of a bounce.  You have to time it right to get maximum
     horizontal distance and the jump effect will be greater if you're
     sprinting into the jump".  The rules alone, exactly (a phone's timers on
     this box are too late for them: mp-doublejump checks the wiring). */
  {
    const T = J.JUMP_MS, base = (t0) => ({ t0, dur: T, peak: J.JUMP_PEAK, dx: 1, dy: 0, ang: 0 });
    const g = (p) => J.flipGrade(p);
    ok(`the flip's grade: nothing before ${J.FLIP_FROM} of the jump, rising to 1 at the sweet spot (${J.FLIP_SWEET}, coming down), easing after it, nothing from ${J.FLIP_TO}`,
      g(J.FLIP_FROM - 0.01) === 0 && g(J.FLIP_FROM) === 0 && Math.abs(g(J.FLIP_SWEET) - 1) < 1e-9 && g(J.FLIP_TO) === 0
        && g(0.5) > g(0.3) && g(0.7) > g(0.5) && g(0.9) < 1 && g(0.9) > 0.5 && g(J.FLIP_TO - 1e-6) >= 0.49);
    const j0 = base(1000);
    ok('a flip may start only in the air, once, between FLIP_FROM and FLIP_TO',
      J.flipRefusal(null, 1000) === 'ground' && J.flipRefusal(j0, 1000 + 0.1 * T) === 'early' && J.flipRefusal(j0, 1000 + 0.5 * T) === null
        && J.flipRefusal(j0, 1000 + 0.97 * T) === 'late' && J.flipRefusal(j0, 1000 + T + 1) === 'ground'
        && J.flipRefusal(J.startFlip(j0, 1000 + 0.5 * T, {}), 1000 + 0.6 * T) === 'flipped');
    const at = 1000 + 0.6 * T, h = J.jumpHeight(j0, at), f = J.startFlip(j0, at, {});
    ok(`it starts where you are in the air (${h.toFixed(1)} px), rises above it (${f.peak.toFixed(1)} px at the top), and comes down on the ground`,
      f.flip && Math.abs(J.jumpHeight(f, at) - h) < 1e-6 && f.peak > h + 20 && J.jumpHeight(f, at + f.dur / 3) > h
        && J.jumpHeight(f, at + f.dur - 1) < 2 && !J.jumpActive(f, at + f.dur + 1) && J.jumpActive(f, at + f.dur - 1));
    /* how far a jump carries you, in walk-ms, if the flip is pressed at phase p */
    const distAt = (p, sprint) => {
      const fl = J.startFlip(base(0), p * T, { sprint });
      return p * T + fl.dur * (1 + fl.boost);
    };
    let best = 0, bestP = 0;
    for (let p = J.FLIP_FROM; p < J.FLIP_TO; p += 0.005) { const d = distAt(p); if (d > best) { best = d; bestP = p; } }
    ok(`timing is distance: the most ground at ${bestP.toFixed(2)} of the jump (the sweet spot is ${J.FLIP_SWEET}), ${(best / T).toFixed(2)}x a plain jump's; a flip right after take-off ${(distAt(0.2) / T).toFixed(2)}x`,
      Math.abs(bestP - J.FLIP_SWEET) <= 0.05 && best / T > 1.8 && distAt(0.2) / T < 1.25 && distAt(0.95) < best * 0.95);
    const fs = J.startFlip(base(0), J.FLIP_SWEET * T, { sprint: true }), fw = J.startFlip(base(0), J.FLIP_SWEET * T, {});
    ok(`sprinting into the jump, the flip is bigger: boost ${fs.boost.toFixed(2)} (walking ${fw.boost.toFixed(2)}), ${fs.peak.toFixed(0)} px at the top (walking ${fw.peak.toFixed(0)}), more ground (${(distAt(J.FLIP_SWEET, true) / T).toFixed(2)}x)`,
      fs.sprint && Math.abs(fs.boost / fw.boost - J.FLIP_SPRINT_BOOST) < 1e-9 && fs.peak > fw.peak && fs.dur > fw.dur && distAt(J.FLIP_SWEET, true) > distAt(J.FLIP_SWEET));
    ok(`a perfect flip from a grade of ${J.FLIP_PERFECT}: the press at the sweet spot, not one right after take-off`,
      fw.perfect && !J.startFlip(base(0), 0.2 * T, {}).perfect);
    /* v2.3.3738: the owner, "You can remove the 'perfect!' after a well timed
       jump" -- the carry stays (the grade and boost above), the words go */
    ok('v2.3.3738: ...and no "Perfect!" said over you any more (jumpActions triggerFlip pushes no popup)',
      !/Perfect!'|pushDmgPopup/.test((await import('node:fs')).readFileSync(new URL('../../src/game/jumpActions.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));
    ok('...faster across the ground only while the flip is in the air',
      J.flipBoost(fw, fw.t0 + 1) === 1 + fw.boost && J.flipBoost(fw, fw.t0 + fw.dur + 1) === 1 && J.flipBoost(fw, fw.t0 - 1) === 1
        && J.flipBoost(base(0), 100) === 1 && J.flipBoost(null, 1) === 1);
    ok('...clearing low things while it is high enough (the jump\'s own JUMP_CLEAR), and not as it comes down',
      J.clearMsLeft(fw, fw.t0 + 10) > 0 && J.clearMsLeft(fw, fw.t0 + fw.dur - 5) === 0);
    const lk = J.jumpLook(fw, fw.t0 + fw.dur / 2, null, 1);
    /* v2.3.3738: "The flipped body is too small (looks about 40% too small)":
       drawn FLIP_BODY_K (1.4) larger, evenly, about the feet (jumpFx);
       v2.3.3798: 1.05, 25% smaller (the owner) */
    ok('drawn as the roll\'s somersault: no stretch or lean of its own, FLIP_BODY_K (1.05) larger evenly (v2.3.3738; v2.3.3798 25% smaller), the tumble frames in order (dodge sheets)',
      lk && lk.flip && lk.air && J.FLIP_BODY_K === 1.05 && lk.ky === J.FLIP_BODY_K && lk.kx === J.FLIP_BODY_K && lk.rot === 0 && lk.lift > 0
        && [0, 0.2, 0.4, 0.6, 0.85].map((t) => J.flipFrame(9, t)).join() === J.FLIP_FRAMES.join() && J.flipFrame(9, 0.999) === 6);
    const real = J.peerJump({ flip: 1, h0: fw.h0, v: fw.v, g: fw.g, ang: 1.5, dur: 1, peak: 1 }, 50);
    ok('another player\'s flip from the relay: the same arc, its numbers clamped, a forged one a plain hop',
      real.flip && Math.abs(real.dur - fw.dur) < 1e-6 && real.ang === 1.5 && real.t0 === 50
        && !J.peerJump({ flip: 1, h0: 900, v: fw.v, g: fw.g }, 0).flip && !J.peerJump({ flip: 1, h0: 10, v: 9, g: fw.g }, 0).flip
        && !J.peerJump({ flip: 1, h0: 10, v: fw.v, g: 1e-9 }, 0).flip && !J.peerJump({ flip: 1 }, 0).flip);
  }
}

/* ── v2.3.3105: a tap on the right stick jumps, last (src/game/tapJump.js) ──
   Owner: "Try moving jump as tap on right joystick but prioritize other
   contextual uses for the tap instead of jump first if any apply." */
console.log('the tap on the right stick (v2.3.3105 jumped; v2.3.3712 attacks)');
{
  const fs = await import('node:fs');
  const TJ = await import('../../src/game/tapJump.js');
  const now = 100000;
  ok('a tap with nothing to do on the right side is free (v2.3.3712: it attacks once; it jumped)', TJ.rightTapBusy({}, now) === false);
  ok('...not while a harvest owns the side, the disc has a job, or a lock waits for an empty tap to let it go',
    TJ.rightTapBusy({ _extraction: {} }, now) && TJ.rightTapBusy({ _rBtnPressUntil: now + 1 }, now)
      && TJ.rightTapBusy({ lockedTarget: { type: 'monster' } }, now) && !TJ.rightTapBusy({ _rBtnPressUntil: now }, now)
      && TJ.rightTapBusy(null, now));
  ok('with no job on the right side a tap may last TAP_FREE_MAX_MS (320, past the old 200; v2.3.3712: was TAP_JUMP_MAX_MS), and the first swing waits as long',
    TJ.TAP_FREE_MAX_MS === 320 && TJ.tapFreeMaxMs() === 320 && TJ.TAP_JUMP_MAX_MS === undefined
      && /if \(S\._atkHoldUntil && Date\.now\(\) < S\._atkHoldUntil\) _flickWait = true;/.test(fs.readFileSync(new URL('../../src/game/monsterCombat.js', import.meta.url), 'utf8')));
  ok('a swing meets a prop at the swinger\'s boots (playerGroundDy), not the chest',
    /py = py \+ playerGroundDy\(S\.currentZone, px, py\);\s*var c = propSwingContact/.test(fs.readFileSync(new URL('../../src/game/combatHelpers.js', import.meta.url), 'utf8')));
  ok('the stick\'s picture names the tap\'s act: a door, the bed, else none -- the weapon, v2.3.3712 (a resource is the stick\'s own harvest); never a character\'s bubble (v2.3.4105: the stick never talks)',
    TJ.tapActIcon('door') === 'door' && TJ.tapActIcon('talk') === null && TJ.tapActIcon('sleep') === 'sleep'
      && TJ.tapActIcon('farm-plant') === 'farm-plant'
      && TJ.tapActIcon('gather') === null && TJ.tapActIcon(null) === null);
  {
    const dc = fs.readFileSync(new URL('../../src/game/desktopControls.js', import.meta.url), 'utf8');
    /* v2.3.4105: the owner, "Make talking to a npc player and entering a
       building always two different things" -- the chain names no character
       (no npcFirst, no talkBeforeDoor, no runTalk), so neither E nor the
       stick's tap ever talks; a tap or a click on him does */
    const btSrc = fs.readFileSync(new URL('../../src/ui/BroTown.jsx', import.meta.url), 'utf8');
    ok('...from the E key\'s own chain, which never talks (v2.3.4105: no npcFirst, talkBeforeDoor or runTalk; the computer\'s door button never swapped for "Talk to"), and the tap runs that chain',
      !/npcFirst|talkBeforeDoor|questWaits|runTalk|return 'talk'/.test(dc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''))
        && /if \(runInteract\(\)\) \{/.test(dc)   /* v2.3.3546: since v2.3.3407 it also holds a harvest's press on */
        && /tapActIcon\(interactKind\(S\)\)/.test(btSrc) && /_tjS\._interactNow\(\)/.test(btSrc)
        && !/deskTalkPick|data-talk-prompt/.test(btSrc.replace(/\/\*[\s\S]*?\*\//g, '')));
  }
  ok('while you ATTACK the stick wears the weapon, never the jump: a thumb held past the tap\'s window or dragging, a swing under way, and ATTACK_FACE_MS after the last swing or shot',
    TJ.attackingNow({ _atkHoldUntil: now + 100 }, true, now) === false
      && TJ.attackingNow({ _atkHoldUntil: now + 100, _aiming: true }, true, now)
      && TJ.attackingNow({ _atkHoldUntil: now - 1 }, true, now) && TJ.attackingNow({}, true, now)
      && TJ.attackingNow({ isSwinging: true }, false, now)
      && TJ.attackingNow({ swingTimer: now - TJ.ATTACK_FACE_MS + 1 }, false, now)
      && !TJ.attackingNow({ swingTimer: now - TJ.ATTACK_FACE_MS }, false, now)
      && !TJ.attackingNow({}, false, now) && !TJ.attackingNow(null, true, now)
      && /&& !attackingNow\(S, !!rJoyActive\.current, Date\.now\(\)\);/.test(fs.readFileSync(new URL('../../src/ui/BroTown.jsx', import.meta.url), 'utf8')));
  /* v2.3.3681: the button is back for everyone ("I want a dedicated button
     for jumping"), `?jumpbtn=0` the game of v2.3.3105-3680 */
  ok('the jump button is drawn unless the address says ?jumpbtn=0', TJ.jumpButtonWanted('?jumpbtn') && TJ.jumpButtonWanted('?a=1&jumpbtn=1')
    && TJ.jumpButtonWanted('') && TJ.jumpButtonWanted('?jumpbtnx') && TJ.jumpButtonWanted('?jumpbtn=00')
    && !TJ.jumpButtonWanted('?jumpbtn=0') && !TJ.jumpButtonWanted('?a=1&jumpbtn=0'));
  const bt = fs.readFileSync(new URL('../../src/ui/BroTown.jsx', import.meta.url), 'utf8');
  const rE = bt.slice(bt.indexOf('var rE = function rE(e)'), bt.indexOf('THE BUTTON.  Press = engage'));
  const at = (re) => { const m = re.exec(rE); return m ? m.index : -1; };
  const flick = at(/doSpecialAttack\(\); return;/), res = at(/tapResourceAtClient\(t\.clientX/), npc = at(/tapNpcAtClient\(t\.clientX/),
    self = at(/openSelfChat\(\)/), fwd = at(/dispatchEvent\(new MouseEvent\('click'/), atk = at(/requestTapAttack\(_tjS, endT\)/);
  ok(`the right stick's release tries the flick, a resource, a character, yourself and the forwarded tap BEFORE its one attack (${[flick, res, npc, self, fwd, atk].join(' < ')})`,
    [flick, res, npc, self, fwd, atk].every((v, k, a) => v > 0 && (k === 0 || v > a[k - 1])));
  /* v2.3.6657: Version 2 controller removes the Jump button and jumps on empty
     game-screen taps (gated by screenTapJumpOn(padLive()) + inGameScreenArea);
     ?padskin=0 keeps the dedicated Jump button and legacy rE tap-attack path. */
  ok('v2.3.6657: screen-tap jump is gated to the Version 2 game screen area (no _tapJumps; ?padskin=0 keeps legacy path)',
    /screenTapJumpOn\(padLive\(\)\) && inGameScreenArea\(/.test(bt) && /triggerJump\(S\)/.test(bt) && !/_tapJumps/.test(bt));
  ok('...the attack only when the forwarded tap reached "empty space", read before it could drop the lock',
    /rightTapBusy\(_tjS, endT\)[\s\S]*_tjSeq = [\s\S]*dispatchEvent[\s\S]*_tapEmptySeq \|\| 0\) > _tjSeq/.test(rE)
      && /S\._tapEmptySeq = \(S\._tapEmptySeq \|\| 0\) \+ 1;\s*\/\* Tap on empty space = unlock \*\/\s*S\.lockedTarget = null;/.test(bt)
      && /rts\.busy = rightTapBusy\(/.test(bt));
  /* v2.3.3145: the owner, "When you tap jump with bow equipped it shows you and
     your line of sight facing southward for a brief instant" -- a press that
     may be a tap is PENDING, not the attack, until it is a hold or a drag */
  {
    const S1 = { _atkHoldUntil: now + 100, _atkPending: true };
    const held = TJ.settleTapPress(S1, now);
    const S2 = { _atkHoldUntil: now - 1, _atkPending: true };
    const late = TJ.settleTapPress(S2, now);
    const S3 = { _atkHoldUntil: 0, _atkPending: false };
    ok('a press still inside its tap window stays pending (no attack); one held past it, or dragged (the window ended), is the attack; none pending, nothing',
      TJ.tapPending(S1, now) && !held && S1._atkPending && !S1.autoAttack
        && !TJ.tapPending(S2, now) && late && !S2._atkPending && S2.autoAttack === true
        && !TJ.settleTapPress(S3, now) && !S3.autoAttack && !TJ.settleTapPress(null, now) && !TJ.tapPending(null, now));
    const press = bt.slice(bt.indexOf('var handleRBtnPress = useCallback'), bt.indexOf('var rKnobFollow = useCallback'));
    const rel = bt.slice(bt.indexOf('var handleRBtnRelease = useCallback'), bt.indexOf('var handleRJoyMove = handleRBtnPress'));
    const rM = bt.slice(bt.indexOf('var rM = function rM(e)'), bt.indexOf('var rE = function rE(e)'));
    ok('...the press marks it pending in its window, the release lets go of it, the loop settles it before anything reads the attack, and the shield and the water let go of it',
      /if \(tapPending\(S, Date\.now\(\)\)\) \{\s*S\._atkPending = true;\s*\} else \{\s*S\.autoAttack = true;/.test(press)
        && /S\._atkPending = false;/.test(rel)
        && /var K = S\.keys;[\s\S]{0,400}settleTapPress\(S, Date\.now\(\)\);/.test(bt)
        && /S\._atkPending = false;/.test(fs.readFileSync(new URL('../../src/game/shieldToggle.js', import.meta.url), 'utf8'))
        && /S\.autoAttack = false;\s*S\._atkPending = false;/.test(bt));
    ok('...and a pending tap\'s thumb, inside the tap\'s 10 px, moves the knob and aims nothing (the aim\'s dead zone is 8)',
      /if \(!rts2\.moved && tapPending\(stateRef\.current, Date\.now\(\)\)\) rKnobFollow\(/.test(rM));
  }
  /* v2.3.3712: the tap's one attack (tapJump.js requestTapAttack), taken by
     the auto-attack loop like a held thumb and marked done by what leaves */
  {
    const S = { rpg: {}, _targetFacingAngle: 0.5, _lastAimAngle: -2, swingTimer: 0 };
    const asked = TJ.requestTapAttack(S, now);
    const waiting = TJ.tapAttackWaiting(S, now) && !TJ.tapAttackWaiting(S, now + TJ.TAP_ATTACK_WAIT_MS);
    S.swingTimer = now + 10;
    TJ.tapAttackDone(S, now + 10, 'swing', now + 10);
    TJ.tapAttackDone(S, now + 20, 'arrow');
    ok('a free tap asks for ONE attack the way the body faces (the aim and the bow\'s last aim written so every reader agrees), waits at most TAP_ATTACK_WAIT_MS, and is done once',
      asked && waiting && S._aimAngle === 0.5 && S._lastAimAngle === 0.5 && S._tapAttacks === 1
        && !TJ.tapAttackWaiting(S, now + 11) && S._tapAtk.how === 'swing' && TJ.tapSwingAim(S) === 0.5);
    S.swingTimer = now + 900;
    ok('...its swing\'s aim is the tap\'s only for that swing; the facing ladder falls back to the four-way facing; no character, no ask',
      TJ.tapSwingAim(S) === null && TJ.tapFacingAngle({ _facing: 'left' }) === Math.PI && TJ.tapFacingAngle({ _facingAngle: 1 }) === 1
        && !TJ.requestTapAttack({}, now) && !TJ.requestTapAttack(null, now));
    const mc = fs.readFileSync(new URL('../../src/game/monsterCombat.js', import.meta.url), 'utf8');
    ok('...the loop takes it through the held attack\'s own gate, and marks it done by the arrow or bolt, the swing, a special, or a bow line on nothing',
      /* v2.3.4453: the gate's line since manual combat (v2.3.4395): with the swipes a shot is a flick's
         (_mcFire); without them the held attack's own three wants, the tap's among them, as before */
      /var _tapAtkNow = tapAttackWaiting\(S, Date\.now\(\)\);/.test(mc)
        /* v2.3.5037: since the staff's feel (v2.3.4803) its own ask (_sfFire) stands between the want and the
           gate; the gate is the same (red on main, the test's: docs/plan/census/red.md) */
        && /var _wantAtk = _mcOn \? _mcFire : \(S\.autoAttack \|\| _engSwing \|\| _tapAtkNow\);[\s\S]{0,900}?if \(_sfFire !== null\) _wantAtk = _sfFire;\s*if \(_wantAtk && \(_mcOn \|\| !_flickWait\)/.test(mc)
        && /if \(_tapAtkNow\) tapAttackDone\(S, S\.swingTimer, isStaff \? 'bolt' : 'arrow'\);/.test(mc)
        && /if \(_tapAtkNow\) tapAttackDone\(S, S\.swingTimer, 'swing', S\.swingTimer\);/.test(mc)
        && /if \(_tapAtkNow && !_mayLoose\) tapAttackDone\(/.test(mc)
        && /else if \(tapSwingAim\(S\) != null\) \{\s*baseAngle = tapSwingAim\(S\);/.test(mc));
  }
}

/* ── v2.3.3017: which land a Wheel point is on (src/data/zones.js wheelLandAt) ──
   Owner, 2026-10-04: "I was fighting fire goblins and my screen went black."
   The monsters' looks load for your own land as you walk toward them, and
   for another land's only near (rendering/wheelMonsterArt.js): at the Flame
   Fields LOAD_R had reached across the water for three more. */
{
  console.log('which land a Wheel point is on (v2.3.3017)');
  const { ZONES, wheelLandAt } = await import('../../src/data/zones.js');
  const L = ZONES.wheel.lands, C = 21504;
  const own = Object.keys(L).every((k) => wheelLandAt('wheel', L[k][0], L[k][1]) === k);
  ok('every land\'s anchor is on its own land', own, Object.keys(L).map((k) => [k, wheelLandAt('wheel', L[k][0], L[k][1])]));
  /* out along a spoke, past its anchor, and a little toward a neighbour */
  const out = (k, f, tilt) => { const a = Math.atan2(L[k][1] - C, L[k][0] - C) + tilt; const r = Math.hypot(L[k][0] - C, L[k][1] - C) * f; return wheelLandAt('wheel', C + Math.cos(a) * r, C + Math.sin(a) * r); };
  ok('...out along its spoke, and up to 22 degrees toward a neighbour, still its own; past that, the neighbour\'s',
    out('ember', 2.5, 0) === 'ember' && out('ember', 1, 0.38) === 'ember' && out('ember', 1, -0.38) === 'ember'
    && out('ember', 1, 0.41) === 'sky' && out('ember', 1, -0.41) === 'frost', [out('ember', 1, 0.41), out('ember', 1, -0.41)]);
  /* the fire goblins and their nearest neighbours across the water */
  const { WHEEL_SPAWNS } = await import('../../server/src/wheelspawns1.js');   /* v2.3.3315: the short Wheel's, as ZONES.wheel here */
  const lands = (h) => WHEEL_SPAWNS[h].points.map((p) => wheelLandAt('wheel', p[0], p[1]));
  ok('...and every land\'s first monsters stand on it', Object.keys(WHEEL_SPAWNS).every((h) => lands(h).every((l) => l === h)),
    Object.keys(WHEEL_SPAWNS).map((h) => [h, [...new Set(lands(h))]]));
  ok('...outside the Wheel there are no lands', wheelLandAt('town', 100, 100) === null && wheelLandAt('wheel', NaN, 1) === null);
}

/* ── v2.3.3019: the water moves ──
   Owner, 2026-10-04: "Does the water move yet" -- then "Yes" to glints and
   lines of light drifting across it, the foam lapping in and out at the
   shore and a gentle drift down the rivers.  The ground worker lays a FIELD
   with each piece (ground.js, WATER THAT MOVES) that the game's shader reads
   (src/rendering/wheelWater.js): how far from the shore as drawn, which
   water, which way a river runs. */
console.log('the water moves (v2.3.3019)');
{
  const { waterRivers, wavesOn, WF_CAP, WF_DIST, WF_KIND } = await import('../../public/tools/world/core/ground.js');
  const { readFileSync } = await import('node:fs');
  const mmF = materialMap(PLAN, bp);
  const WPA = PLAN.worldPxPerArtPx, K = 3, CH = 128, AP = 3;   /* v2.3.3019: the apron 3 art px, for the swell */
  const rivers = waterRivers(PLAN, bp);
  /* the game's piece over a game px (ground-worker.js: CHUNK, APRON) */
  const pieceAt = (i, j) => ({ i, j, x: bp.x0 + i * CH - AP, y: bp.y0 + j * CH - AP, w: CH + 2 * AP, h: CH + 2 * AP });
  const pieceOf = (gx, gy) => pieceAt(Math.floor(gx / (CH * WPA)), Math.floor(gy / (CH * WPA)));
  const solid = (r, gg, b) => { const T = 16, t = { w: T, h: T, data: new Uint8ClampedArray(T * T * 4) }; for (let i = 0; i < T * T; i++) t.data.set([r, gg, b, 255], i * 4); return t; };
  const wtiles = { sea: { A: solid(200, 0, 0) }, shallows: { A: solid(0, 200, 0) }, fresh: { A: solid(0, 0, 200) } };
  const lay = (r, opts = {}) => composeGround(PLAN, bp, mmF, r, wtiles, { scale: K, waterField: { rivers }, ...opts });
  const isWaterQ = (q) => mmF.ids[q] === 'water';

  const sw = rivers.find((r) => r.id === 'sweetwater');
  ok(`the rivers' lines come from the blueprint, source to mouth: the Sweetwater, ${sw ? sw.pts.length / 2 : 0} points, ${sw && sw.half0} to ${sw && sw.half1} art px either side`,
    rivers.length === 1 && !!sw && sw.pts.length / 2 > 50 && sw.half0 === 17 && sw.half1 === 52, rivers.map((r) => r.id));
  ok('`?nowaves` keeps the water still (the worker lays no fields); anything else moves it',
    !wavesOn('?nowaves') && !wavesOn('?trial=wheel&nowaves') && !wavesOn('?nowaves=1') && wavesOn('') && wavesOn('?trial=wheel') && wavesOn('?nowavesx') && wavesOn(undefined));

  /* a coast: of the pieces round mp-wheelwaves' spot, the one most evenly
     land and water */
  let coast = null, best = -1;
  const block = new Map();
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const r0 = pieceOf(25199, 15874);
    const r = pieceAt(r0.i + di, r0.j + dj);
    const out = lay(r);
    const f = out.waterField;
    block.set(`${di},${dj}`, f);
    if (!f || !f.data) continue;
    let w = 0;
    for (let k = 0; k < f.w * f.h; k++) if (f.data[k * 4]) w++;
    const even = Math.min(w, f.w * f.h - w);
    if (even > best) { best = even; coast = { r, out }; }
  }
  const plain = composeGround(PLAN, bp, mmF, coast.r, wtiles, { scale: K });
  let same = plain.data.length === coast.out.data.length;
  for (let k = 0; k < plain.data.length && same; k++) same = plain.data[k] === coast.out.data[k];
  ok('only when asked (the studios never ask): without it no field, and the sea coast keeps the same picture to the last px',
    plain.waterField === null && same && !!coast.out.waterField);
  const F = coast.out.waterField, n = F.w * F.h;
  let landR = 0, wetLow = 0, top = 0;
  for (let k = 0; k < n; k++) {
    const R = F.data[k * 4];
    const fx = k % F.w, fy = (k / F.w) | 0, q = coast.out.mat[(fy * K + 1) * coast.out.w + fx * K + 1];
    if (!isWaterQ(q) && R !== 0) landR++;
    if (isWaterQ(q) && R < WF_DIST) wetLow++;
    top = Math.max(top, R);
  }
  ok(`a coast's field: a texel an art px, the apron too (${F.w} x ${F.h}); 0 on land, at least one output px out on the water, ${WF_CAP} output px at most`,
    F.w === CH + 2 * AP && F.h === CH + 2 * AP && landR === 0 && wetLow === 0 && top === WF_CAP * WF_DIST, { landR, wetLow, top, best });
  /* the distance is the drawn shore's, exactly: against a brute-force search
     of the piece's own px, for every water texel whose search stays inside it */
  let checked = 0, wrong = 0;
  const OW = coast.out.w;
  for (let fy = 8; fy < F.h - 8; fy++) for (let fx = 8; fx < F.w - 8; fx++) {
    const k = fy * F.w + fx, cx = fx * K + 1, cy = fy * K + 1;
    if (!isWaterQ(coast.out.mat[cy * OW + cx])) continue;
    let d2 = Infinity;
    for (let y = cy - 21; y <= cy + 21; y++) for (let x = cx - 21; x <= cx + 21; x++) {
      if (isWaterQ(coast.out.mat[y * OW + x])) continue;
      const e = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (e < d2) d2 = e;
    }
    const want = Math.max(1, Math.round(Math.min(Math.sqrt(d2), WF_CAP) * WF_DIST));
    checked++;
    if (F.data[k * 4] !== want) wrong++;
  }
  ok(`...how far from the shore AS DRAWN, exactly: ${checked} water texels against a search of the piece's own px, ${wrong} wrong`,
    checked > 2000 && wrong === 0, { checked, wrong });
  /* which water: the picture laid at the texel's middle */
  const kindOfPx = (o) => { const d = coast.out.data; return d[o] === 200 && !d[o + 1] && !d[o + 2] ? WF_KIND.sea : !d[o] && d[o + 1] === 200 && !d[o + 2] ? WF_KIND.shallows : !d[o] && !d[o + 1] && d[o + 2] === 200 ? WF_KIND.fresh : 0; };
  let kc = 0, kw = 0, shoreKind = 0, shoreLand = 0;
  const kinds = new Set();
  for (let k = 0; k < n; k++) {
    const fx = k % F.w, fy = (k / F.w) | 0, o = ((fy * K + 1) * OW + fx * K + 1) * 4;
    const want = kindOfPx(o);
    if (F.data[k * 4] && want) { kc++; kinds.add(want); if (F.data[k * 4 + 1] !== want) kw++; }
    if (!F.data[k * 4] && fx > 0 && fx < F.w - 1 && (F.data[(k - 1) * 4] || F.data[(k + 1) * 4])) { shoreLand++; if (F.data[k * 4 + 1]) shoreKind++; }
  }
  ok(`...which water each texel shows, the picture's own (${kc} checked, ${kw} wrong; ${[...kinds].length} kinds on this coast), and the land beside it the water's (${shoreKind} of ${shoreLand})`,
    kc > 2000 && kw === 0 && kinds.size >= 2 && shoreLand > 0 && shoreKind === shoreLand, { kc, kw, kinds: [...kinds], shoreKind, shoreLand });
  /* two pieces laid apart agree on the texels they share (each piece's apron
     is its neighbour's edge): every pair side by side in the block round the
     coast that both have texels */
  let seamE = 0, seamS = 0, cmpE = 0, cmpS = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const A = block.get(`${di},${dj}`), E = block.get(`${di + 1},${dj}`), S2 = block.get(`${di},${dj + 1}`);
    if (!A || !A.data) continue;
    if (E && E.data) for (let y = 0; y < A.h; y++) for (let c = 0; c < 2 * AP; c++) for (let ch = 0; ch < 4; ch++) { cmpE++; if (A.data[(y * A.w + CH + c) * 4 + ch] !== E.data[(y * E.w + c) * 4 + ch]) seamE++; }
    if (S2 && S2.data) for (let x = 0; x < A.w; x++) for (let c = 0; c < 2 * AP; c++) for (let ch = 0; ch < 4; ch++) { cmpS++; if (A.data[((CH + c) * A.w + x) * 4 + ch] !== S2.data[(c * S2.w + x) * 4 + ch]) seamS++; }
  }
  ok(`pieces laid apart meet with no seam: the shared texels east (${cmpE}) and south (${cmpS}) agree`, cmpE > 0 && cmpS > 0 && seamE === 0 && seamS === 0, { seamE, seamS, cmpE, cmpS });

  /* the river by the Mill Bridge runs, the way the river goes */
  const bridgeRect = pieceOf(19177, 21504);
  const movingBridge = lay(bridgeRect), river = movingBridge.waterField;
  /* v2.3.7129: on a fresh bank the moving water paints its own foam.
     Only the old white rim may change. The walk and water masks stay put. */
  const stillBridge = lay(bridgeRect, { waterField: null });
  let rim = 0, stray = 0;
  for (let i = 0; i < movingBridge.mat.length; i++) {
    const a = stillBridge.data, b = movingBridge.data, j = 4 * i;
    if (movingBridge.mat[i] !== stillBridge.mat[i] || a[j + 3] !== b[j + 3]) stray++;
    const foam = isWaterQ(stillBridge.mat[i]) && a[j] === 226 && a[j + 1] === 238 && a[j + 2] === 240;
    if (foam) {
      rim++;
      if (b[j] !== 0 || b[j + 1] !== 0 || b[j + 2] !== 200) stray++;
    } else if (a[j] !== b[j] || a[j + 1] !== b[j + 1] || a[j + 2] !== b[j + 2]) stray++;
  }
  ok('Mill Bridge: only the baked line of foam becomes fresh water, on the same bank', rim > 0 && stray === 0, { rim, stray });
  const P = sw.pts, m = P.length >> 1;
  let flowing = 0, notFresh = 0, down = 0;
  for (let k = 0; k < river.w * river.h; k++) {
    const B = river.data[k * 4 + 2], A = river.data[k * 4 + 3];
    if (B === 128 && A === 128) continue;
    flowing++;
    if (river.data[k * 4 + 1] !== WF_KIND.fresh || !river.data[k * 4]) notFresh++;
    const ax = bridgeRect.x + (k % river.w) + 0.5, ay = bridgeRect.y + ((k / river.w) | 0) + 0.5;
    let bd = Infinity, bt = null;
    for (let s = 0; s < m - 1; s++) {
      const x0 = P[2 * s], y0 = P[2 * s + 1], dx = P[2 * s + 2] - x0, dy = P[2 * s + 3] - y0, ll = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((ax - x0) * dx + (ay - y0) * dy) / ll));
      const e = (x0 + dx * u - ax) ** 2 + (y0 + dy * u - ay) ** 2;
      if (e < bd) { bd = e; bt = [dx / Math.sqrt(ll), dy / Math.sqrt(ll)]; }
    }
    const fxv = (B - 128) / 127, fyv = (A - 128) / 127, fl = Math.hypot(fxv, fyv) || 1;
    if ((fxv * bt[0] + fyv * bt[1]) / fl > 0.6) down++;
  }
  ok(`the Sweetwater runs by the Mill Bridge: ${flowing} texels of it flowing, all fresh water, ${down} of them down the river's own line (to its mouth)`,
    river.flowing === flowing && flowing > 1000 && notFresh === 0 && down >= flowing * 0.99, { flowing, notFresh, down });
  /* still water lies still: a fresh pool far from the river */
  const cellG = bp.scale * WPA, far2 = 1200 * 1200;
  let pool = null;
  for (let c = 0; c < bp.w * bp.h && !pool; c += 7) {
    if (bp.cls[c] !== C.water || !((mmF.fresh[c >> 3] >> (c & 7)) & 1)) continue;
    const gx = ((c % bp.w) + 0.5) * cellG, gy = (((c / bp.w) | 0) + 0.5) * cellG;
    let near = false;
    for (let s = 0; s < m && !near; s += 4) near = ((P[2 * s] - bp.x0) * WPA - gx) ** 2 + ((P[2 * s + 1] - bp.y0) * WPA - gy) ** 2 < far2;
    if (!near) pool = { gx, gy };
  }
  const still = pool ? lay(pieceOf(pool.gx, pool.gy)).waterField : null;
  ok(`a pool far from the river lies still: fresh water (${still ? still.counts.fresh : 0} texels) and none of it flowing`,
    !!still && still.counts.fresh > 20 && still.flowing === 0, pool);
  /* no water, no field; open sea with no shore in reach, four numbers */
  const town = lay(pieceOf(21504, 21504)).waterField;
  const [ccx, ccy] = art([0, 0]);
  const ang = Math.atan2(W.spokes[0].uy + W.spokes[1].uy, W.spokes[0].ux + W.spokes[1].ux);
  let open = null;
  for (let r = 4000; r < 14000 && !open; r += 64) {
    const ax = ccx + Math.cos(ang) * r, ay = ccy + Math.sin(ang) * r;
    const f = lay(pieceOf((ax - bp.x0) * WPA, (ay - bp.y0) * WPA)).waterField;
    if (f && f.uniform) open = f;
  }
  ok(`a piece with no water has no field; one of open sea, no shore in reach, is four numbers and no texels (${open ? open.uniform.join(', ') : 'none found'})`,
    town === null && !!open && open.data === null && open.uniform.join() === [WF_CAP * WF_DIST, WF_KIND.sea, 128, 128].join(), { town: !!town });
  /* what it costs the worker a piece (the quickest of five each way: the
     machine's other work only ever adds) */
  const time = (opts) => { let b = Infinity; for (let k = 0; k < 5; k++) { const t0 = performance.now(); composeGround(PLAN, bp, mmF, coast.r, wtiles, { scale: K, ...opts }); b = Math.min(b, performance.now() - t0); } return b; };
  time({}); const tPlain = time({}), tField = time({ waterField: { rivers } });
  ok(`the field costs the worker little: a coast piece ${tPlain.toFixed(1)} ms without, ${tField.toFixed(1)} ms with`, tField < tPlain * 1.35 + 4, { tPlain, tField });
  /* the shader reads the field as it is written */
  const fragSrc = readFileSync(new URL('../../src/rendering/wheelWater.js', import.meta.url), 'utf8');
  const dScale = 255 / (2 * WF_DIST);
  ok(`the game's shader decodes the field as ground.js writes it: distance x ${dScale} game px, fresh / shallows / sea by ${WF_KIND.fresh} / ${WF_KIND.shallows} / ${WF_KIND.sea}, the flow about 128`,
    fragSrc.includes(`f.r * ${dScale}`) && /1\.0 - smoothstep\(0\.42, 0\.58, f\.g\)/.test(fragSrc) && /smoothstep\(0\.76, 0\.92, f\.g\)/.test(fragSrc)
    && WF_KIND.fresh / 255 < 0.42 && WF_KIND.shallows / 255 > 0.58 && WF_KIND.shallows / 255 < 0.76 && WF_KIND.sea / 255 > 0.92
    && fragSrc.includes('(f.ba * 255.0 - 128.0) / 127.0'), { dScale });
  /* the swell reads the picture up to its cap away, which at a piece's edge
     is the apron: the worker's apron must hold it (with 1 art px, the first
     cut's, a bigger swell read past the picture's edge) */
  const workerSrc = readFileSync(new URL('../../public/tools/world/core/ground-worker.js', import.meta.url), 'utf8');
  const apron = +((/const APRON = (\d+);/.exec(workerSrc) || [])[1]);
  const cap = +((/amp = min\(min\(amp, .*\), ([0-9.]+)\);/.exec(fragSrc) || [])[1]);
  ok(`the water's swell never reads past a piece's picture: at most ${cap} game px away, and the worker lays ${apron} art px (${apron * WPA} game px) past each edge, as this test does`,
    apron === AP && cap > 0 && cap + 0.25 <= apron * WPA, { apron, cap });
}

/* v2.3.3021: the owner, "The water has a honeycomb pattern that needs to
   change to mimic water movement": the light's web ChatGPT drew into the
   water pictures comes out (ground.js CALM WATER), and the game draws its
   own, moving (wheelWater.js CAUSTICS) */
console.log("the water's frozen web of light taken out (v2.3.3021)");
{
  const { calmWater } = await import('../../public/tools/world/core/ground.js');
  const { decodePNG } = await import('./png.mjs');
  const { readFileSync } = await import('node:fs');
  /* the game's own water pictures, as the worker keeps them: a number a px
     into the picture's own colours */
  const tileOf = (name) => {
    const { width: w, height: h, data } = decodePNG(readFileSync(new URL(`../../public/world/ground/${name}.png`, import.meta.url)));
    const at = new Map(), pal = [], idx = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) {
      const key = (data[4 * p] << 16) | (data[4 * p + 1] << 8) | data[4 * p + 2];
      let v = at.get(key);
      if (v === undefined) { v = pal.length / 3; at.set(key, v); pal.push(data[4 * p], data[4 * p + 1], data[4 * p + 2]); }
      idx[p] = v;
    }
    return { w, h, idx, pal: Uint8Array.from(pal) };
  };
  const lum = (t, p) => { const q = t.idx[p]; return 0.299 * t.pal[3 * q] + 0.587 * t.pal[3 * q + 1] + 0.114 * t.pal[3 * q + 2]; };
  const at = (t, f) => { const a = []; for (let p = 0; p < t.w * t.h; p += 3) a.push(lum(t, p)); a.sort((x, y) => x - y); return a[Math.floor(f * (a.length - 1))]; };
  const roll = (t, dx, dy) => { const o = new Uint8Array(t.idx.length); for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) o[((y + dy) % t.h) * t.w + ((x + dx) % t.w)] = t.idx[y * t.w + x]; return { ...t, idx: o }; };
  const rows = [];
  let slowest = 0;
  for (const name of ['sea-A', 'shallows-A', 'fresh-A', 'fresh-B']) {
    const t = tileOf(name);
    const t0 = performance.now();
    const c = calmWater(t);
    slowest = Math.max(slowest, performance.now() - t0);
    let changed = 0, newColours = 0;
    const kept = new Set();
    for (let p = 0; p < t.idx.length; p++) if (c.idx[p] === t.idx[p]) kept.add(t.idx[p]);
    for (let p = 0; p < t.idx.length; p++) if (c.idx[p] !== t.idx[p]) { changed++; if (!kept.has(c.idx[p])) newColours++; }
    const r1 = calmWater(roll(t, 300, 214)), r2 = roll(c, 300, 214);
    let shifted = 0;
    for (let p = 0; p < r1.idx.length; p++) if (r1.idx[p] !== r2.idx[p]) shifted++;
    rows.push({ name, web: c.calm ? c.calm.web : 0, changed: changed / t.idx.length, newColours, p50: [at(t, 0.5), at(c, 0.5)], p97: [at(t, 0.97), at(c, 0.97)], shifted, pal: c.pal === t.pal });
  }
  const pc = (v) => Math.round(v * 100) + '%';
  ok(`the web is found in each of the game's four water pictures: ${rows.map((r) => `${r.name} ${pc(r.web)}`).join(', ')} of it, with its glow`,
    rows.every((r) => r.web > 0.2 && r.web < 0.85), rows);
  ok(`and taken out: the lightest 3% of each picture ${rows.map((r) => `${Math.round(r.p97[0])} -> ${Math.round(r.p97[1])}`).join(', ')}, the middle unmoved (${rows.map((r) => `${Math.round(r.p50[0])} -> ${Math.round(r.p50[1])}`).join(', ')})`,
    rows.every((r) => r.p97[0] - r.p97[1] >= 25 && Math.abs(r.p50[0] - r.p50[1]) <= 8), rows);
  ok(`filled from the water round it in the picture's OWN colours: every px changed (${rows.map((r) => pc(r.changed)).join(', ')}) takes a colour the picture uses outside its web, and the colour list is the picture's`,
    rows.every((r) => r.newColours === 0 && r.pal && r.changed > 0.1), rows);
  ok(`a picture seamless before is seamless after: the calm of a picture shifted (300, 214) px is the calm shifted, to the last px (${rows.map((r) => r.shifted).join(', ')} px differ)`,
    rows.every((r) => r.shifted === 0), rows);
  ok(`once a picture, and quick: ${Math.round(slowest)} ms at the slowest in Node`, slowest < 600, { slowest });
  /* the worker calms only the water's pictures, only where the game draws
     its web, told so by the game */
  const workerSrc = readFileSync(new URL('../../public/tools/world/core/ground-worker.js', import.meta.url), 'utf8');
  const trialSrc = readFileSync(new URL('../../src/game/wheelTrial.js', import.meta.url), 'utf8');
  const waterSrc = readFileSync(new URL('../../src/rendering/wheelWater.js', import.meta.url), 'utf8');
  ok("only where the game draws the water moving: the worker calms a water picture when told `moving` (and not `?nowaves`), the game tells it so from WebGL2 and the address",
    /* (v2.3.3298: the worker reads the address once, `search`; and the game's
       init has carried `palette` since v2.3.3190, and `size`, the Wheel the
       room plays, since v2.3.3315) */
    /calm: wavesOn\(search\) && !!\(m && m\.moving\)/.test(workerSrc) && /W && W\.calm && WATER_SWATCHES\.includes\(id\)/.test(workerSrc)
    && /postMessage\(\{ type: 'init', [^}]*\bmoving: _waterMoves\b/.test(trialSrc) && /setWheelWaterMoves\(wavesOn\(\) && webgl2\(\)\)/.test(waterSrc), {});
  /* v2.3.7129: the former cell search was replaced by two moving bands.
     Keep them off the river, where light travels with the current instead. */
  const bands = waterSrc.match(/if \(!river\) \{([\s\S]+?)\n    \}/)?.[1] || '';
  ok('the moving web uses the swell outside the river and obeys the caustics control',
    /uniform float uCaustics;/.test(waterSrc) && /caustics=\(\[0-9\.\]\+\)/.test(waterSrc)
    && bands.includes('float brk = uCaustics * strength') && bands.includes('caustic * brk')
    && bands.includes('slope') && (bands.match(/sin\(/g) || []).length === 2);
}

/* ── v2.3.3032: the Wheel's buildings have doors ──
   Owner, 2026-10-04: "Push to main. Then after that add doors." */
console.log("the buildings' doors (v2.3.3032)");
{
  const { placeObjects, doorSpots, objectFootprints } = await import('../../public/tools/world/core/placing.js');
  const { WHEEL_BUILDING_DOORS, WHEEL_SHUT_DOORS, WHEEL_DOOR_REACH, WHEEL_TOWNSFOLK, WHEEL_HALL_DOORS, WHEEL_HALLS } = await import('../../src/data/wheelBuildingDoors.js');
  const { TOWN_BUILDINGS } = await import('../../src/data/buildings.js');
  const fs = await import('node:fs');
  const WPA = PLAN.worldPxPerArtPx;
  const dbp = buildBlueprint(PLAN);
  const placed = placeObjects(PLAN, dbp);
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url), 'utf8'));
  const foot = objectFootprints(placed, man);
  placed.present = foot.present;
  const doors = doorSpots(PLAN, dbp, placed);
  const lots = dbp.lots.filter((l) => l.town && l.foot);
  const byDoor = Object.fromEntries(doors.map((d) => [d.id, d]));
  ok(`every standing building has a door, ${doors.length} of ${lots.length}, at the foot of its steps exactly as the building is placed`,
    lots.length === 16 && doors.length === 16 && lots.every((l) => {
      const d = byDoor[l.id];
      return d && d.name === l.name
        && Math.abs(d.x - Math.round((l.foot.x - dbp.x0) * WPA * 2) / 2) < 1e-6 && Math.abs(d.y - Math.round((l.foot.y - dbp.y0) * WPA * 2) / 2) < 1e-6;
    }), doors.map((d) => d.id));
  const noBank = objectFootprints(placed, { ...man, objects: man.objects.filter((o) => o.id !== 'bank') });
  const doorsNoBank = doorSpots(PLAN, dbp, { ...placed, present: noBank.present });
  ok('...and a building with no picture has no door (nothing is drawn to walk up to)',
    doorsNoBank.length === 15 && !doorsNoBank.some((d) => d.id === 'bank'), doorsNoBank.length);
  const lotIds = new Set(lots.map((l) => l.id));
  const todayOf = Object.fromEntries(lots.map((l) => [l.id, l.today]));
  const tbIds = TOWN_BUILDINGS.map((b) => b.id);
  const openIds = Object.keys(WHEEL_BUILDING_DOORS), closedIds = WHEEL_SHUT_DOORS.slice(), hallIds = Object.keys(WHEEL_HALL_DOORS);
  ok('what opens at each door is the plan\'s own: every plot of the table is a plot of the town, and its value is what the plan says the plot is `today`, a building of today\'s town',
    openIds.length === 11 && openIds.every((k) => lotIds.has(k) && WHEEL_BUILDING_DOORS[k] === todayOf[k] && tbIds.includes(WHEEL_BUILDING_DOORS[k])),   /* v2.3.3259: eleven doors (the Assay Office's is gone) */
    openIds.filter((k) => !(lotIds.has(k) && WHEEL_BUILDING_DOORS[k] === todayOf[k] && tbIds.includes(WHEEL_BUILDING_DOORS[k]))));
  /* v2.3.3066: three of the four "(new: ...)" plots open halls of the
     Wheel's own (the Guild Hall, the Post Office, the Sheriff's Office), the
     Hotel stays shut */
  const actions = TOWN_BUILDINGS.map((b) => b.action || b.id).concat(['farmhome']);
  /* v2.3.3258: the Town Hall (the plan's `mayor (NPC)`, Mayor Bro on its steps) is a fourth hall,
     so every plot of the town opens something or says it is shut */
  /* v2.3.3259: the twelfth of today's buildings, the Enchanter, has no door of its own: it is the Gem Works' second tab */
  /* v2.3.3539: the Hotel is a fifth hall (its rest the worker's, rest.js),
     shut only against a worker that does not rest (WHEEL_HALL_CAPS) */
  ok('...eleven of today\'s buildings have a door (none twice; the twelfth, the Enchanter, is the Gem Works\' second tab), and the other five plots are accounted for, none left over: four halls of the Wheel\'s own (the plan\'s four "(new: ...)" buildings), none shut, and the Town Hall, Mayor Bro\'s steps, a door with nothing behind it (v2.3.3899: its board is on the square\'s noticeboard, game/wheelNoticeboard.js)',
    new Set(Object.values(WHEEL_BUILDING_DOORS)).size === 11 && tbIds.filter((id) => id !== 'enchanting').every((id) => Object.values(WHEEL_BUILDING_DOORS).includes(id))
    && tbIds.includes('enchanting') && !Object.values(WHEEL_BUILDING_DOORS).includes('enchanting') && WHEEL_BUILDING_DOORS.gemcutter === 'gemcutter'
    && hallIds.length === 4 && closedIds.length === 0 && !hallIds.includes('townhall') && !openIds.includes('townhall')
    && hallIds.concat(closedIds).every((k) => lotIds.has(k) && !openIds.includes(k))
    && hallIds.concat(closedIds).filter((k) => k !== 'townhall').every((k) => /^\(new:/.test(todayOf[k])) && todayOf.townhall === 'mayor (NPC)'
    && !hallIds.some((k) => closedIds.includes(k))
    && lots.filter((l) => !openIds.includes(l.id) && !closedIds.includes(l.id) && !hallIds.includes(l.id)).map((l) => l.id).join() === 'townhall',
    { halls: hallIds, closed: closedIds, rest: lots.filter((l) => !openIds.includes(l.id) && !closedIds.includes(l.id) && !hallIds.includes(l.id)).map((l) => l.id) });
  /* (v2.3.3539: a hall's picture is any .webp in public/, the Hotel's the
     owner's bed from the right stick, public/ui/controls/) */
  ok('...each hall has its window\'s name and picture, and opens a panel of its own, never one of today\'s buildings\' (no `buildingPanel` value twice)',
    hallIds.every((k) => { const h = WHEEL_HALLS[WHEEL_HALL_DOORS[k]]; return h && h.title && h.sub && /^\/(icons|ui)\/.+\.webp(\?v=[0-9.]+)?$/.test(h.icon) && fs.existsSync(new URL('../../public' + h.icon.split('?')[0], import.meta.url)); })
    && new Set(Object.values(WHEEL_HALL_DOORS)).size === 4 && Object.values(WHEEL_HALL_DOORS).every((v) => !actions.includes(v)), { halls: WHEEL_HALL_DOORS, actions });
  /* v2.3.3539: a hall that waits for its worker's cap is shut until then, and
     the worker's REST.HOTEL is the Hotel's door as the ground worker places it */
  {
    const { WHEEL_HALL_CAPS } = await import('../../src/data/wheelBuildingDoors.js');
    const { REST } = await import('../../server/src/rest.js');
    const { WHEEL_CENTRE } = await import('../../server/src/wheelspawns1.js');
    const h = byDoor.hotel;
    const rel = h ? [h.x - WHEEL_CENTRE[0], h.y - WHEEL_CENTRE[1]] : null;
    ok(`the Hotel opens against a worker that rests (caps.rest) and the worker's Hotel door is the placed one: (${rel && rel.join(', ')}) from the Wheel's middle, REST.HOTEL (${REST.HOTEL})`,
      Object.keys(WHEEL_HALL_CAPS).join() === 'hotel' && WHEEL_HALL_CAPS.hotel === 'rest' && WHEEL_HALL_DOORS.hotel === 'hotel'
        && !!rel && Math.abs(rel[0] - REST.HOTEL[0]) < 1 && Math.abs(rel[1] - REST.HOTEL[1]) < 1
        /* its reach takes in standing at the door (the boots 140 px from its foot, the middle ~52 above them) and no other door */
        && REST.HOTEL_R >= WHEEL_DOOR_REACH + 60 && doors.every((d) => d.id === 'hotel' || Math.hypot(d.x - h.x, d.y - h.y) > REST.HOTEL_R + WHEEL_DOOR_REACH),
      { rel, hotel: REST.HOTEL, r: REST.HOTEL_R });
  }
  /* v2.3.3785: the worker's BANK.DOOR is the Bank's door as the ground worker
     places it -- a deposit or a withdrawal is taken only there (bank.js) */
  {
    const { BANK } = await import('../../server/src/bank.js');
    const { WHEEL_CENTRE } = await import('../../server/src/wheelspawns1.js');
    const bankIds = Object.keys(WHEEL_BUILDING_DOORS).filter((k) => WHEEL_BUILDING_DOORS[k] === 'bank');
    const b = bankIds.length === 1 ? byDoor[bankIds[0]] : null;
    const rel = b ? [b.x - WHEEL_CENTRE[0], b.y - WHEEL_CENTRE[1]] : null;
    ok(`the worker's Bank door is the placed one: (${rel && rel.join(', ')}) from the Wheel's middle, BANK.DOOR (${BANK.DOOR}), its reach taking in standing at the door and no other door`,
      !!rel && Math.abs(rel[0] - BANK.DOOR[0]) < 1 && Math.abs(rel[1] - BANK.DOOR[1]) < 1
        && BANK.DOOR_R >= WHEEL_DOOR_REACH + 60 && doors.every((d) => d === b || Math.hypot(d.x - b.x, d.y - b.y) > BANK.DOOR_R + WHEEL_DOOR_REACH),
      { rel, door: BANK.DOOR, r: BANK.DOOR_R, ids: bankIds });
  }
  {
    const PO = await import('../../src/game/postOffice.js');
    const S = {};
    for (let i = 0; i < PO.MAIL_KEEP + 5; i++) PO.recordMail(S, { kind: 'gold', source: 'market', note: `sale ${i}`, payload: { amount: i } }, 1000 + i);
    const daily = PO.mailLine({ kind: 'item', source: 'daily', payload: { invKey: 'chest_daily' } });
    ok('the Post Office keeps a visit\'s mail: each delivery a line (gold, an item by its words, the daily chest), the newest first, MAIL_KEEP at most',
      S._mail.length === PO.MAIL_KEEP && PO.mailList(S)[0].note === `sale ${PO.MAIL_KEEP + 4}` && PO.mailList(S)[0].what === `+${PO.MAIL_KEEP + 4} gold`
        && PO.mailLine({ kind: 'item', payload: { invKey: 'ore_black_steel_ore', count: 3 } }).what === '3× Black steel ore'
        && PO.itemWords('log_pine') === 'Pine log' && PO.itemWords('fish_minnow') === 'Minnow'
        && daily.what === 'A daily chest' && daily.note === 'Daily reward'
        && PO.mailLine({ kind: 'weapon', payload: { weapon: { name: 'Greatsword' } } }).what === 'Greatsword'
        && PO.mailAge(0, 30000) === 'just now' && PO.mailAge(0, 5 * 60000) === '5 min ago' && PO.mailAge(0, 2 * 3600000) === '2 h ago', S._mail.slice(-2));
    const evSrc = fs.readFileSync(new URL('../../src/networking/gameEvents.js', import.meta.url), 'utf8');
    ok('...from every inbox_delivered entry, before the daily reward\'s quiet branch', evSrc.indexOf('recordMail(S, _e)') > 0
      && evSrc.indexOf('recordMail(S, _e)') < evSrc.indexOf("if (_e.source === 'daily')"), {});
  }
  /* ═══ v2.3.3522: EACH BUILDING'S PICTURE, ON THE MAPS ═══
     The owner: "Have icons representing each building on each building in
     the minimap/compass" (data/wheelBuildingDoors.js WHEEL_BUILDING_ICONS) */
  {
    const { WHEEL_BUILDING_ICONS, wheelBuildingIcon } = await import('../../src/data/wheelBuildingDoors.js');
    const ids = Object.keys(WHEEL_BUILDING_ICONS);
    const files = ids.map((k) => WHEEL_BUILDING_ICONS[k].split('?')[0]);
    const missing = ids.filter((k, i) => !fs.existsSync(new URL('../../public' + files[i], import.meta.url)));
    ok(`every plot of the town has its picture for the maps (${ids.length}), a file in public/, no two buildings sharing one`,
      lots.length === 16 && ids.length === 16 && lots.every((l) => !!wheelBuildingIcon(l.id)) && ids.every((k) => lotIds.has(k))
        && missing.length === 0 && new Set(files).size === ids.length
        && wheelBuildingIcon('__proto__') === null && wheelBuildingIcon('assay') === null && wheelBuildingIcon(null) === null,
      { missing, dup: files.length - new Set(files).size, extra: ids.filter((k) => !lotIds.has(k)) });
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const enterPic = (k) => has(WHEEL_BUILDING_DOORS, k) ? ((TOWN_BUILDINGS.find((b) => b.id === WHEEL_BUILDING_DOORS[k]) || {}).iconSrc || null)
      : has(WHEEL_HALL_DOORS, k) ? WHEEL_HALLS[WHEEL_HALL_DOORS[k]].icon : null;
    const differ = ids.filter((k) => enterPic(k) && enterPic(k) !== WHEEL_BUILDING_ICONS[k]);
    /* v2.3.3678: four changed to a picture that says what the building is
       (wheelBuildingDoors.js, the table's header): the Gem Works the gem and
       chisel, the Feed & Seed its window's sprout, the General Store a shop --
       each at the address the game already uses it at, so one copy held --
       and the Land Office the barn again (its window's), which the Feed & Seed
       no longer wears.  v2.3.3688: the General Store's door and window wear
       the stall too (the owner: "When I see scales I think of law instead of
       a store"), so it no longer differs */
    ok('...each the very picture the building\'s window or the old town\'s door wore, at the same address (one copy held), but the two changed to say what the building is (v2.3.3678); the store\'s door the stall too (v2.3.3688)',
      differ.join() === 'gemcutter,feedseed'
        && WHEEL_BUILDING_ICONS.gemcutter === '/icons/ui/skill-gemcutting.webp?v=2.3.1224'
        && WHEEL_BUILDING_ICONS.feedseed === '/icons/ui/skill-farming.webp?v=2.3.1224'
        && WHEEL_BUILDING_ICONS.store === '/icons/ui/panel-shop.webp'
        && WHEEL_BUILDING_ICONS.landoffice === '/icons/ui/bldg-farm.webp?v=2.3.1224', differ);
    const src = (q) => fs.readFileSync(new URL('../../src/' + q, import.meta.url), 'utf8');
    const mm = src('rendering/systems/wheelMinimap.js'), wm = src('ui/WorldMapOverlay.jsx'), pa = src('rendering/preloadAnimations.js'), bt = src('ui/BroTown.jsx');
    ok('...drawn on the minimap\'s footprints once (a sprite each, a shut one grey) and at the world map\'s doors up close, loaded behind the Wheel\'s loading screen and let go on leaving it, and worn by its Enter button',
      /wheelBuildingIconTexture\(b\.id, b\.closed\)/.test(mm) && /this\.townIcons\.addChild\(sp\)/.test(mm) && /wheelBuildingIconCanvas\(d\.id, d\.closed\)/.test(wm)
        && /if \(zoneId === 'wheel'\) tasks\.push\(Promise\.resolve\(loadWheelBuildingIcons\(\)\)/.test(pa) && /freeWheelBuildingIcons\(\);/.test(pa)
        && /wheelBuildingIcon\(stateRef\.current\._nearWheelBuilding\.id\)/.test(bt), {});
  }
  /* the doors are far enough apart that the nearest simply wins */
  let minGap = Infinity;
  for (const a of doors) for (const b of doors) if (a !== b) minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.y - b.y));
  ok(`the doors are ${Math.round(minGap)} px apart at the closest, more than two reaches (${WHEEL_DOOR_REACH} px), so the nearest never has a rival`, minGap > 2 * WHEEL_DOOR_REACH, minGap);
  /* you can stand at every door: the ground below its steps, where the boots
     go, is on the town's ground and in no footprint */
  const boxes = [];
  for (let i = 0; i < placed.n; i++) for (let b = foot.boxOf[i]; b < foot.boxOf[i + 1]; b++) boxes.push([foot.boxes[b * 4], foot.boxes[b * 4 + 1], foot.boxes[b * 4 + 2], foot.boxes[b * 4 + 3], placed.kinds[placed.kind[i]]]);
  const hit = (x, y, m = 0) => boxes.filter((q) => x > q[0] - m && x < q[2] + m && y > q[1] - m && y < q[3] + m).map((q) => q[4]);
  const cellG = (x, y) => Math.floor(y / WPA / dbp.scale) * dbp.w + Math.floor(x / WPA / dbp.scale);
  const blocked = doors.filter((d) => hit(d.x, d.y + 30, 10).length > 0 || dbp.regionIds[dbp.reg[cellG(d.x, d.y + 30)]] !== 'town');
  ok('every door can be stood at: the boots 30 px below the steps (and a body\'s half width round them) are in no footprint, on the town\'s ground',
    blocked.length === 0, blocked.map((d) => [d.id, hit(d.x, d.y + 30, 10)]));
  /* Diego keeps the General Store (v2.3.3067: and the rest of town's cast) */
  const sp = WHEEL_TOWNSFOLK.map((f) => ({ f, d: byDoor[f.door] })).map(({ f, d }) => ({ name: f.name, x: d.x + f.dx, y: d.y + f.dy, d }));
  ok('each of the townsfolk has a door to stand by, in no footprint with room round them, on the town\'s ground: Diego, Ace, Blacksmith Bro, Lil Bro, Beastmaster Bro, the tour\'s Woodworker Bro and Farmer Bro (v2.3.3525), and the new cast\'s thirteen (v2.3.3833)',
    sp.map((q) => q.name).join() === 'Diego,Ace,Blacksmith Bro,Lil Bro,Beastmaster Bro,Woodworker Bro,Farmer Bro,Sterling,Slim,Chef Blaze,Glint,Postmaster Pete,Deed Dave,Benny,Guildmaster Gary,Sheriff Buck,Gavel Greg,Bean,Old Man Reel,Tourist Terry' && sp.every((q) => q.d && hit(q.x, q.y, 24).length === 0 && dbp.regionIds[dbp.reg[cellG(q.x, q.y)]] === 'town'),
    sp.map((q) => [q.name, hit(q.x, q.y, 24)]));
  /* ...and standing at the General Store's door does not open his window by
     itself: it opens within 90 px of him from your middle, ~52 px above your boots */
  const dg = sp.find((q) => q.name === 'Diego');
  const atDoor = Math.hypot(dg.d.x - dg.x, (dg.d.y - 52) - dg.y);
  ok(`...far enough off that standing at the door is ${Math.round(atDoor)} px from him, past the 90 px his window opens at, and near enough that he stays the store's (${Math.round(Math.hypot(dg.d.x - dg.x, dg.d.y - dg.y))} px)`,
    atDoor > 100 && Math.hypot(dg.d.x - dg.x, dg.d.y - dg.y) < 160, atDoor);
  /* ═══ v2.3.3067: THE REST OF TOWN'S CAST ═══
     Ace's coin flip opens only on a tap on him, so while he stood in today's
     town it could not be played.  Each is a real NPC_DATA row (the spawn
     copies it by name), stands by the building that is his, and is far
     enough from the others that a tap finds the one meant. */
  {
    const { NPC_DATA } = await import('../../src/data/gameDisplay.js');
    const { mayorSpot } = await import('../../public/tools/world/core/placing.js');
    const row = (n) => NPC_DATA.find((r) => r.name === n);
    const at = Object.fromEntries(sp.map((q) => [q.name, q]));
    const ownDoor = (q, id) => q && q.d && q.d.id === id && Math.hypot(q.d.x - q.x, q.d.y - q.y) < 160 && Math.hypot(q.d.x - q.x, (q.d.y - 52) - q.y) > 100;
    ok('Ace stands by the Gambling Den and his row opens the coin flip; Blacksmith Bro by the forge; every name is an NPC_DATA row',
      sp.every((q) => row(q.name)) && !!row('Ace').flip && ownDoor(at.Ace, 'gambling') && ownDoor(at['Blacksmith Bro'], 'blacksmith'),
      sp.map((q) => [q.name, q.d && q.d.id, !!row(q.name)]));
    /* v2.3.3121: Beastmaster Bro (docs/PET-TRAPPING-PLAN.md, Phase 2) */
    const bm = at['Beastmaster Bro'], bmRow = row('Beastmaster Bro');
    const bmFolk = WHEEL_TOWNSFOLK.find((f) => f.name === 'Beastmaster Bro');
    const bmProps = boxes.filter((q) => q[4] !== 'woodworker' && Math.hypot((q[0] + q[2]) / 2 - bm.x, (q[1] + q[3]) / 2 - bm.y) < 60);
    ok('Beastmaster Bro stands by the Woodworker (his row: the Wheel\'s only, opens the Pets page, spawned against caps.beastmaster), his Snowling\'s side clear of every prop',
      ownDoor(bm, 'woodworker') && bm.x > bm.d.x && !!bmRow && bmRow.wheelOnly === true && bmRow.pets === true && bmFolk.cap === 'beastmaster'
        && fs.existsSync(new URL('../../public' + bmRow.sprite, import.meta.url)) && fs.existsSync(new URL('../../public' + bmRow.portrait, import.meta.url))
        && hit(bm.x + 24, bm.y, 16).length === 0 && bmProps.length === 0,
      { bm: [bm.x - bm.d.x, bm.y - bm.d.y], row: !!bmRow, props: bmProps.map((q) => q[4]) });
    const ms2 = mayorSpot(PLAN, dbp), lb = at['Lil Bro'], hallDoor = byDoor.townhall;
    const arrive = { x: hallDoor.x, y: hallDoor.y + 108 };
    const toArrive = Math.hypot(lb.x - arrive.x, lb.y - arrive.y), toMayor = Math.hypot(lb.x - ms2.x, lb.y - ms2.y);
    const toDoors = Math.min.apply(null, doors.map((d) => Math.hypot(d.x - lb.x, d.y - lb.y)));
    ok(`Lil Bro is on the square, met on arrival (${Math.round(toArrive)} px from where you land), on the side away from Mayor Bro (${Math.round(toMayor)} px), beyond every door's reach (${Math.round(toDoors)} px from the nearest)`,
      toArrive > 200 && toArrive < 320 && lb.x < arrive.x && ms2.x > arrive.x && toMayor > 300 && toDoors > 2 * WHEEL_DOOR_REACH, { toArrive, toMayor, toDoors });
    /* v2.3.3525: the Woodworker's two (its keeper and the Beastmaster) stand
       either side of its steps, 210 px apart: a tap finds the nearest within
       44 CSS px (~73 world px at the Wheel's 0.606) and a quest opens by
       itself within 90, so 200 keeps every tap and every opener one man's */
    let closest = Infinity;
    for (const a of sp) for (const b of sp) if (a !== b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y));
    ok(`no two of them within reach of one tap or one quest's opener (${Math.round(closest)} px apart at the closest)`, closest > 200, closest);
    /* ═══ v2.3.3525: THE TOUR'S TWO NEW GIVERS, AND LIL BRO'S RACE ═══ */
    const ww = at['Woodworker Bro'], fb = at['Farmer Bro'];
    const wwRow = row('Woodworker Bro'), fbRow = row('Farmer Bro');
    const tourRow = (r) => !!r && r.wheelOnly === true && r.needsCap === 'tour' && r.quietProgress === true
      && fs.existsSync(new URL('../../public' + r.sprite, import.meta.url)) && fs.existsSync(new URL('../../public' + r.portrait, import.meta.url));
    ok('Woodworker Bro stands by his bench (west of its steps, the Beastmaster east) and Farmer Bro by the Feed & Seed, each the Wheel\'s only, spawned against caps.tour, quiet as you walk past, his pictures on disk',
      ownDoor(ww, 'woodworker') && ww.x < ww.d.x && ownDoor(fb, 'feedseed') && tourRow(wwRow) && tourRow(fbRow)
        && WHEEL_TOWNSFOLK.filter((f) => f.cap === 'tour').map((f) => f.name).join() === 'Woodworker Bro,Farmer Bro',
      { ww: ww && [ww.x - ww.d.x, ww.y - ww.d.y], fb: fb && [fb.x - fb.d.x, fb.y - fb.d.y], rows: [!!wwRow, !!fbRow] });
    {
      const { RACE, lilLapPx } = await import('../../server/src/race.js');
      const { WHEEL_CENTRE } = await import('../../server/src/wheelspawns1.js');
      const [cx, cy] = WHEEL_CENTRE;
      const lbRel = [lb.x - cx, lb.y - cy];
      ok(`Lil Bro's race starts at Lil Bro's own spot, the Town Hall's door + (-260, 110): (${lbRel.map(Math.round)}) from the Wheel's middle, the worker's START (${RACE.START})`,
        Math.abs(lbRel[0] - RACE.START[0]) < 1 && Math.abs(lbRel[1] - RACE.START[1]) < 1
          && RACE.LIL_PATH[0][0] === RACE.START[0] && RACE.LIL_PATH[0][1] === RACE.START[1]
          && RACE.FLAGS[RACE.FLAGS.length - 1].join() === RACE.START.join(), { lbRel, start: RACE.START });
      /* every flag stands on the town's ground with room round it, and Lil
         Bro's line between them crosses no footprint (he runs, he does not
         climb: sampled every 8 px, a body's half width round the line) */
      const badFlags = RACE.FLAGS.filter((f) => hit(cx + f[0], cy + f[1], 20).length > 0 || dbp.regionIds[dbp.reg[cellG(cx + f[0], cy + f[1])]] !== 'town');
      const badPath = [];
      for (let i = 1; i < RACE.LIL_PATH.length; i++) {
        const a = RACE.LIL_PATH[i - 1], b = RACE.LIL_PATH[i];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
        for (let k = 0; k <= n; k++) {
          const x = cx + a[0] + (b[0] - a[0]) * k / n, y = cy + a[1] + (b[1] - a[1]) * k / n;
          const h = hit(x, y, 14);
          if (h.length) { badPath.push([i, Math.round(x - cx), Math.round(y - cy), h]); break; }
        }
      }
      ok(`the course is clear: its ${RACE.FLAGS.length} flags on the town's ground with room round them, and Lil Bro's ${Math.round(lilLapPx())} px line between them through no footprint`,
        badFlags.length === 0 && badPath.length === 0, { badFlags, badPath });
    }
    /* ═══ v2.3.3833: THE NEW CAST (docs/specs/npc-cast.md) ═══
       Each keeper at his own door, clear of its steps; the three locals where
       the spec puts them; every one a Wheel-only row with his pictures on disk
       and four to six lines (the 200 px between any two is checked above) */
    const KEEP = { Sterling: 'bank', Slim: 'saloon', 'Chef Blaze': 'cookhouse', Glint: 'gemcutter', 'Postmaster Pete': 'post',
      'Deed Dave': 'landoffice', Benny: 'hotel', 'Guildmaster Gary': 'guildhall', 'Sheriff Buck': 'sheriff', 'Gavel Greg': 'auction' };
    const castRow = (n) => { const r = row(n); return !!r && r.wheelOnly === true && Array.isArray(r.phrases) && r.phrases.length >= 4 && r.phrases.length <= 6
      && fs.existsSync(new URL('../../public' + r.sprite, import.meta.url)) && fs.existsSync(new URL('../../public' + r.portrait, import.meta.url)); };
    const badKeep = Object.entries(KEEP).filter(([n, id]) => !ownDoor(at[n], id) || !castRow(n));
    ok('the new cast\'s ten keepers each stand by the building he keeps, clear of its steps, a Wheel-only row with his pictures on disk and four to six lines (v2.3.3833)',
      badKeep.length === 0, badKeep.map(([n]) => [n, at[n] && [at[n].x - at[n].d.x, at[n].y - at[n].d.y], castRow(n)]));
    const bean = at.Bean, reel = at['Old Man Reel'], terry = at['Tourist Terry'];
    const beanToArrive = bean && Math.hypot(bean.x - arrive.x, bean.y - arrive.y);
    ok(`...and the three locals: Bean on the square east of where you land (${Math.round(beanToArrive)} px), Lil Bro west of it; Old Man Reel and Tourist Terry on the town's ground; all three rows ready, Bean a kid's size (v2.3.3833)`,
      !!bean && !!reel && !!terry && bean.x > arrive.x && beanToArrive < 420 && ['Bean', 'Old Man Reel', 'Tourist Terry'].every(castRow) && row('Bean').figureSize === 0.8,
      { beanToArrive, bean: !!bean, reel: !!reel, terry: !!terry });
    const spriteSrc = fs.readFileSync(new URL('../../src/rendering/npcSprites.js', import.meta.url), 'utf8');
    ok('...and the Wheel loads each one\'s picture behind its loading screen, read off the same table (npcSprites.js _wheelCast)',
      /* v2.3.3809: `live` leaves out those drawn live from a look (lookFolk.js) */
      /WHEEL_TOWNSFOLK\.map\(\(f\) => f\.name\)/.test(spriteSrc) && /export function wheelNpcSources\((live)?\) \{\s*return _wheelCast\((live)?\)/.test(spriteSrc)
        && /export function wheelWalkSources\((live)?\) \{\s*return _wheelCast\((live)?\)/.test(spriteSrc), {});
    /* ═══ v2.3.4058: THE TOWNSFOLK WALK AROUND AND WORK ═══
       The owner: "Make NPCs walk around and do stuff now since it doesn't
       make much memory anymore."  Each walks a day of his own from his spot
       (src/game/townsfolkWalk.js FOLK_DAYS, offsets from it): every stop on
       the town's ground 24 px clear of any footprint, as a spot is; every leg
       between two stops (the last back to the first) through no footprint,
       sampled every 8 px with a body's half width round it, as Lil Bro's race
       line is; and never within 110 px of another's spot, so a tap still
       finds the one meant (a tap reaches ~73 world px).  The town is the same
       ground on both Wheels (the five-times one's check, below). */
    {
      const { FOLK_DAYS } = await import('../../src/game/townsfolkWalk.js');
      const all = [{ name: 'Mayor Bro', x: ms2.x, y: ms2.y }, ...sp];
      const badDay = [];
      for (const q of all) {
        const st = FOLK_DAYS[q.name] && FOLK_DAYS[q.name].stops;
        if (!st) { badDay.push([q.name, 'no day']); continue; }
        for (let i = 0; i < st.length; i++) {
          const a = st[i], b = st[(i + 1) % st.length];
          const ax = q.x + a[0], ay = q.y + a[1];
          if (hit(ax, ay, 24).length || dbp.regionIds[dbp.reg[cellG(ax, ay)]] !== 'town') badDay.push([q.name, 'stop', i, hit(ax, ay, 24)]);
          const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
          let legBad = null;
          for (let k = 0; k <= n && !legBad; k++) {
            const x = ax + (b[0] - a[0]) * k / n, y = ay + (b[1] - a[1]) * k / n;
            const h = hit(x, y, 14);
            if (h.length || dbp.regionIds[dbp.reg[cellG(x, y)]] !== 'town') legBad = [q.name, 'leg', i, Math.round(x - q.x), Math.round(y - q.y), h];
            for (const o of all) if (!legBad && o !== q && Math.hypot(o.x - x, o.y - y) < 110) legBad = [q.name, 'near', o.name, Math.round(Math.hypot(o.x - x, o.y - y))];
          }
          if (legBad) badDay.push(legBad);
        }
      }
      ok(`the townsfolk's days (v2.3.4058): all ${all.length} walk their loops by their spots on the town's ground, through no footprint, never into another's reach`,
        badDay.length === 0 && all.length === 21, badDay);
    }
  }
  /* the worker ships them, the game reads them, the scan uses them */
  const readSrc = (u) => fs.readFileSync(new URL(u, import.meta.url), 'utf8');
  const workerSrc2 = readSrc('../../public/tools/world/core/ground-worker.js');
  const doorsSrc = readSrc('../../src/game/wheelTownDoors.js');
  const townSrc = readSrc('../../src/ui/BroTown.jsx');
  const sysSrc = readSrc('../../src/data/gameSystems.js');
  const trialSrc2 = readSrc('../../src/game/worldTrial.js');
  const zoneSrc = readSrc('../../src/game/zoneTransitions.js');
  ok('the worker ships `objects.doors` after the pictures are known, the game reads them from the worker\'s answer, and BroTown\'s scan sets S.nearBuilding from the nearest',
    /objects\.doors = doorSpots\(PLAN, view, objects\)/.test(workerSrc2) && workerSrc2.indexOf('objects.present = foot.present') < workerSrc2.indexOf('objects.doors = doorSpots')
    && /info && info\.doors/.test(doorsSrc) && /wheelTownDoorAt\(S\)/.test(townSrc) && /S\.nearBuilding = _wtd\.index/.test(townSrc), {});
  ok('...the quests that need a door count the Wheel\'s while it is the world (worldTrial.js sets them with the zones it closes), and the farm\'s gate leads back out to the Wheel',
    /* v2.3.5037: the island's mode is gone (v2.3.4676), so the doors open with the Wheel's objects alone; and
       the farm's one way in is game/farmTrip.js warpToFarm (v2.3.4366), which remembers the trip -- the check
       still read the old copies (red on main, the test's: docs/plan/census/red.md) */
    /setWheelDoorsOpen\(wheelObjectsOn\(\)\)/.test(trialSrc2) && /_wheelDoorActions/.test(sysSrc)
    && /_farmOut = \(_leftZone === 'farm_home' && S\._farmBack && wheelIsHome\(\)\)/.test(zoneSrc)
    && /export function warpToFarm\(S\) \{[\s\S]{0,200}?rememberFarmTrip\(S\);/.test(readSrc('../../src/game/farmTrip.js')) && /warpToFarm\(/.test(townSrc), {});
}

/* ── v2.3.6955: A TOWNSPERSON WORKS ONLY AT THE THING HIS WORK NEEDS (card OG) ──
   The owner, 2026-12-02: "the tasks NPCs currently do don't match. Fishing
   in the ground. Hammering an anvil in thin air."  Every work stop of every
   day (src/game/townsfolkWalk.js FOLK_DAYS) is asked of the LIVE Wheel (the
   long one, plan.js PLAN5: its water, its placed objects with a picture, its
   ground) whether what its pose needs is drawn where the tool lands
   (src/game/folkWorkPlaces.js): the fisher's line in water, a swing on a
   rock, a pan over a fire, an axe on a stump, the farmer on soil.  A stop
   that has it not plays no such pose.  Break proof: put Old Man Reel's cast
   back at his spot ([0, 0, 10000, 'fish']), or Chef Blaze's 'cook' back. */
console.log('the townsfolk work at what their work needs (v2.3.6955)');
{
  const { PLAN5 } = await import('../../public/tools/world/plan.js');
  const { placeObjects, doorSpots, objectFootprints, mayorSpot } = await import('../../public/tools/world/core/placing.js');
  const { WHEEL_TOWNSFOLK } = await import('../../src/data/wheelBuildingDoors.js');
  const { FOLK_DAYS, FOLK_WORK_POSES } = await import('../../src/game/townsfolkWalk.js');
  const { FOLK_WORK_NEEDS, FOLK_WORK_FREE, folkWorkMisfit } = await import('../../src/game/folkWorkPlaces.js');
  const { FISH_SEAT_DX } = await import('../../src/data/constants.js');
  const fs = await import('node:fs');
  const man = JSON.parse(fs.readFileSync(new URL('../../public/world/objects/manifest.json', import.meta.url), 'utf8'));
  const P5 = PLAN5, WPA = P5.worldPxPerArtPx;
  const bp5 = buildBlueprint(P5), placed = placeObjects(P5, bp5);
  placed.present = objectFootprints(placed, man).present;
  const byDoor = Object.fromEntries(doorSpots(P5, bp5, placed).map((d) => [d.id, d]));
  const mm5 = materialMap(P5, bp5);
  const cg = WPA * bp5.scale;
  const ci = (x, y) => Math.floor(y / cg) * bp5.w + Math.floor(x / cg);
  const wet = (c) => c === C.water || c === C.river || c === C.ocean;
  const world = {
    isWater: (x, y) => wet(bp5.cls[ci(x, y)]),
    objectsNear: (x, y, r) => { const o = []; for (let k = 0; k < placed.n; k++) if (placed.present[placed.kind[k]] && Math.hypot(placed.x[k] - x, placed.y[k] - y) < r) o.push(placed.kinds[placed.kind[k]]); return o; },
    groundAt: (x, y) => mm5.ids[mm5.mat[ci(x, y)]],
  };
  const ms5 = mayorSpot(P5, bp5);
  const all = [{ name: 'Mayor Bro', x: ms5.x, y: ms5.y }, ...WHEEL_TOWNSFOLK.map((f) => ({ name: f.name, x: byDoor[f.door].x + f.dx, y: byDoor[f.door].y + f.dy }))];
  const misfits = [], worked = [];
  for (const q of all) for (const st of (FOLK_DAYS[q.name] ? FOLK_DAYS[q.name].stops : [])) {
    if (!st[3]) continue;
    worked.push(`${q.name}:${st[3]}`);
    const why = folkWorkMisfit(st[3], q.x + st[0], q.y + st[1], world);
    if (why) misfits.push([q.name, st[3], st[0], st[1], why]);
  }
  ok(`every work stop has what its pose needs drawn where the tool lands, on the live Wheel (${worked.length} stops): no line in the ground, no swing or pan or axe at nothing`,
    misfits.length === 0 && worked.length > 0, misfits);
  ok('...every work pose either names what it needs (folkWorkPlaces.js) or is one that needs nothing beside him (the pickup), and the fisher\'s line falls where the player\'s does (FISH_SEAT_DX)',
    FOLK_WORK_POSES.every((p) => !!FOLK_WORK_NEEDS[p] !== FOLK_WORK_FREE.includes(p)) && FOLK_WORK_NEEDS.fish.water.some(([dx]) => dx === -FISH_SEAT_DX),
    FOLK_WORK_POSES.filter((p) => !!FOLK_WORK_NEEDS[p] === FOLK_WORK_FREE.includes(p)));
  /* the rule bites: the cast at his old spot, and the cook at Chef Blaze's */
  const reel = all.find((q) => q.name === 'Old Man Reel'), chef = all.find((q) => q.name === 'Chef Blaze');
  ok('...and it bites: Old Man Reel casting at his own spot (224 px from the river) and Chef Blaze cooking at his (no fire drawn) are both refused',
    !!folkWorkMisfit('fish', reel.x, reel.y, world) && !!folkWorkMisfit('cook', chef.x, chef.y, world) && !folkWorkMisfit('pickup', chef.x, chef.y, world), {});
}

/* ── v2.3.3062: the gate signposts (src/data/wheelSignposts.js) ──
   The owner's "Continue building recommended": Brotown's four signposts (their
   boards blank) say the lands their roads lead to.  The table against the
   plan's own roads, and the signposts it reads against what placing puts in
   the town. */
console.log('the gate signposts (v2.3.3062)');
{
  const { placeObjects } = await import('../../public/tools/world/core/placing.js');
  const { wheelMap } = await import('../../public/tools/world/core/wheelmap.js');
  const SG = await import('../../src/data/wheelSignposts.js');
  const sbp = buildBlueprint(PLAN);
  const placed = placeObjects(PLAN, sbp);
  const map = wheelMap(PLAN, sbp);
  const T = map.hub.town;
  const k = placed.kinds.indexOf('signpost');
  const posts = [];
  for (let i = 0; i < placed.n; i++) {
    if (placed.kind[i] !== k) continue;
    const dx = placed.x[i] - T.x, dy = placed.y[i] - T.y;
    posts.push({ d: Math.round(Math.hypot(dx, dy)), gate: SG.gateOf(dx, dy) });
  }
  const town = posts.filter((p) => p.d <= SG.SIGNPOST_TOWN_R);
  ok(`the town has four signposts, one at each gate (${town.map((p) => `${p.gate} ${p.d} px`).join(', ')}), and no other stands near SIGNPOST_TOWN_R`,
    town.length === 4 && new Set(town.map((p) => p.gate)).size === 4 && posts.every((p) => p.d <= SG.SIGNPOST_TOWN_R - 300 || p.d > SG.SIGNPOST_TOWN_R + 300), posts);
  const byLand = Object.fromEntries(map.lands.map((l) => [l.id, l]));
  const cardinal = (l) => !!l && (l.ux === 0 || l.uy === 0);
  const all = Object.values(SG.WHEEL_GATE_ROADS).flat();
  ok('every land is named once, its own compass road\'s land first on that gate\'s signpost',
    all.length === 8 && new Set(all).size === 8 && all.every((l) => !!byLand[l])
      && Object.entries(SG.WHEEL_GATE_ROADS).every(([g, [c, d]]) => cardinal(byLand[c]) && SG.gateOf(byLand[c].ux, byLand[c].uy) === g && !cardinal(byLand[d])), SG.WHEEL_GATE_ROADS);
  /* the second: the land whose road begins ON that compass road (plan.js: the
     diagonal roads fork off the next compass road clockwise) */
  const roads = (PLAN.roads || []).filter((r) => r.to);
  const forkOn = (d) => {
    const r = roads.find((x) => x.to === d);
    if (!r) return null;
    const [fx, fy] = r.pts[0];
    return map.lands.filter(cardinal).find((c) => Math.abs(fx * c.uy - fy * c.ux) < 1e-6 && fx * c.ux + fy * c.uy > 0) || null;
  };
  const forks = Object.values(SG.WHEEL_GATE_ROADS).map(([c, d]) => `${d} off ${(forkOn(d) || {}).id}`);
  ok(`...and the second, the land whose road forks off it (${forks.join(', ')})`,
    Object.values(SG.WHEEL_GATE_ROADS).every(([c, d]) => { const f = forkOn(d); return !!f && f.id === c; }), forks);
  ok('the gates are told apart by the larger offset from the town\'s middle',
    SG.gateOf(0, -10) === 'north' && SG.gateOf(10, 2) === 'east' && SG.gateOf(-3, 9) === 'south' && SG.gateOf(-9, 3) === 'west');
}

/* ── v2.3.3064: the lands' music (src/game/wheelMusic.js) ──
   The owner's "Continue building recommended": each land of the Wheel its own
   music as you cross into it, the town's on the safe ground, with a lean toward
   the land so a fight on the line does not flip it. */
console.log('the lands\' music (v2.3.3064)');
{
  const fs = await import('node:fs');
  const M = await import('../../src/game/wheelMusic.js');
  const { WHEEL_LANDS, WHEEL_LAND_LOOK } = await import('../../src/data/wheelLands.js');
  ok('the safe ground plays the town\'s, a land is its own id, the sea and anything unknown nothing',
    M.wheelMusicKey('town') === 'town' && M.wheelMusicKey('commons') === 'town' && WHEEL_LANDS.every((l) => M.wheelMusicKey(l) === l)
      && Object.keys(WHEEL_LAND_LOOK).every((k) => !!M.wheelMusicKey(k))
      && M.wheelMusicKey('sea') === null && M.wheelMusicKey(null) === null && M.wheelMusicKey('__proto__') === null && M.wheelMusicKey('toString') === null);
  const fakeAudio = (cur) => ({ wheelLandMusic: true, _currentZoneAmbient: cur, calls: [],
    startZoneAmbient(k) { this.calls.push(k); this._currentZoneAmbient = k; } });
  const S = { currentZone: 'wheel' };
  const at = (region, fresh = true) => ({ region, fresh });
  const step = (A, region, t, fresh) => M.noteWheelMusic(at(region, fresh), S, A, t);
  M.resetWheelMusic();
  const A = fakeAudio('town');
  ok('arriving, an answer for another cell decides nothing (the worker lingers after you leave: its last answer can be where you died)',
    step(A, 'frost', 1000, false) === null && A.calls.length === 0);
  ok('...the first answer for where you stand decides at once', step(A, 'frost', 1010) === 'frost' && A.calls.join() === 'frost');
  step(A, 'commons', 2000);
  ok('a step back onto the commons keeps the land\'s music for MUSIC_HOME_MS', step(A, 'commons', 2000 + M.MUSIC_HOME_MS - 1) === null && A._currentZoneAmbient === 'frost');
  step(A, 'frost', 7000);
  step(A, 'commons', 8000);
  ok('...a step back into the land starts that count again', step(A, 'commons', 8000 + M.MUSIC_HOME_MS - 1) === null);
  ok('...and MUSIC_HOME_MS on the safe ground brings the town\'s back', step(A, 'commons', 8000 + M.MUSIC_HOME_MS) === 'town');
  const t1 = 50000;
  step(A, 'ember', t1);
  ok('into a land: its music after MUSIC_INTO_LAND_MS, not before', step(A, 'ember', t1 + M.MUSIC_INTO_LAND_MS - 1) === null
    && step(A, 'ember', t1 + M.MUSIC_INTO_LAND_MS) === 'ember' && M.MUSIC_INTO_LAND_MS < M.MUSIC_HOME_MS);
  ok('...a visit once settled goes on an answer a cell behind (as you walk)', step(A, 'sky', t1 + 5000, false) === null
    && step(A, 'sky', t1 + 5000 + M.MUSIC_INTO_LAND_MS, false) === 'sky');
  ok('the sea keeps what plays', step(A, 'sea', t1 + 90000) === null && A._currentZoneAmbient === 'sky');
  A._currentZoneAmbient = 'town';
  ok('anything else changing the music while you stand in a land is put right on the next frame', step(A, 'sky', t1 + 100000) === 'sky');
  ok('outside the Wheel nothing, and the next arrival decides at once',
    M.noteWheelMusic(at('frost'), { currentZone: 'town' }, A, t1 + 100001) === null && step(A, 'frost', t1 + 100002) === 'frost');
  M.resetWheelMusic();
  const off = fakeAudio('wheel');
  off.wheelLandMusic = false;
  ok('`?nolandmusic` (BT_AUDIO.wheelLandMusic false): it does nothing', step(off, 'frost', 1) === null && off.calls.length === 0);
  M.resetWheelMusic();
  const gd = fs.readFileSync(new URL('../../src/data/gameDisplay.js', import.meta.url), 'utf8');
  const music = (k) => (new RegExp(`\\n    ${k}: '/audio/music/([a-z-]+\\.mp3)`).exec(gd) || [])[1] || null;
  /* v2.3.3610: the owner's own score -- seven lands and Brotown */
  ok(`the lands the owner made music for play it -- frost ${music('frost')}, ember ${music('ember')}, sky ${music('sky')}, hollows ${music('hollows')}, tidal ${music('tidal')}, mist ${music('mist')}, verdant ${music('verdant')} (the meadow's ${music('meadow')}) -- and Brotown ${music('town')}`,
    music('frost') === 'frost.mp3' && music('ember') === 'fire.mp3' && music('sky') === 'desert.mp3' && music('verdant') === 'forest.mp3'
      && music('hollows') === 'rock.mp3' && music('tidal') === 'water.mp3' && music('mist') === 'murky.mp3'
      && music('verdant') === music('meadow') && music('town') === 'village.mp3');
  ok('...the Electric Foundry has no track of its own yet, so the game\'s theme plays there', music('thunder') === null);
  /* v2.3.3610: Lil Bro's race asks for its own music at once, and the
     place's comes back a moment after it */
  M.resetWheelMusic();
  const R = fakeAudio('town');
  const SR = { currentZone: 'wheel', _race: null };
  const stepR = (region, t) => M.noteWheelMusic(at(region), SR, R, t);
  stepR('commons', 1);
  SR._race = { phase: 'count' };
  ok('Lil Bro\'s race: the race music the moment the countdown starts', stepR('commons', 100) === M.RACE_MUSIC && R._currentZoneAmbient === 'minigame');
  SR._race = { phase: 'done' };
  ok('...and once it is done the town\'s again after MUSIC_INTO_LAND_MS, not MUSIC_HOME_MS',
    stepR('commons', 200) === null && stepR('commons', 200 + M.MUSIC_INTO_LAND_MS) === 'town');
  M.resetWheelMusic();
  const P2 = fakeAudio('frost');
  P2._musicPreview = true;
  ok('the Sound Studio\'s music preview holds the land watch off', M.noteWheelMusic(at('ember'), S, P2, 1) === null && P2.calls.length === 0);
  M.resetWheelMusic();
  ok('the Wheel itself asks for nothing while the lands choose, the address can turn it off, and a zone\'s ambience is let go when you leave it',
    /if \(zoneId === 'wheel' && this\.wheelLandMusic\) return;/.test(gd) && /wheelLandMusic: !\(typeof location/.test(gd) && /nolandmusic/.test(gd)
      && /delete this\._samples\[_prevAmb\]/.test(gd));
  const mini = fs.readFileSync(new URL('../../src/rendering/systems/wheelMinimap.js', import.meta.url), 'utf8');
  const trial = fs.readFileSync(new URL('../../src/game/wheelTrial.js', import.meta.url), 'utf8');
  ok('the minimap\'s frame asks, with where you are, beside the banner; wheelHere says whether its answer is for the cell you are in',
    /noteWheelMusic\(here, S, BT_AUDIO\)/.test(mini) && /fresh: _here\.x === cx && _here\.y === cy/.test(trial));
}

/* ── v2.3.3258: the inside of each building ──
   Owner, 2026-10-06: sent seventeen pictures of the insides and said "Ok wire
   these up". */
console.log("the buildings' insides (v2.3.3258)");
{
  const fs = await import('node:fs');
  const R = await import('../../src/data/buildingRooms.js');
  const { WHEEL_BUILDING_DOORS, WHEEL_HALL_DOORS, WHEEL_SHUT_DOORS, WHEEL_HALLS } = await import('../../src/data/wheelBuildingDoors.js');
  const { TOWN_BUILDINGS } = await import('../../src/data/buildings.js');
  const dbp = buildBlueprint(PLAN);
  const lotIds = dbp.lots.filter((l) => l.town && l.foot).map((l) => l.id);
  const panelOf = (bid) => { const b = TOWN_BUILDINGS.find((q) => q.id === bid); return b && (b.action || b.id); };
  /* every door of the Wheel's Brotown opens a window, and the window shows the room of THAT building */
  const wrong = [];
  for (const [plot, bid] of Object.entries(WHEEL_BUILDING_DOORS)) if (R.BUILDING_ROOMS[panelOf(bid)] !== plot) wrong.push([plot, panelOf(bid), R.BUILDING_ROOMS[panelOf(bid)]]);
  for (const [plot, panel] of Object.entries(WHEEL_HALL_DOORS)) if (R.BUILDING_ROOMS[panel] !== plot) wrong.push([plot, panel, R.BUILDING_ROOMS[panel]]);
  ok('every door that opens a window opens the window of its own room: the eleven buildings (through their `action`) and the four halls (v2.3.3539: + the Hotel; v2.3.3899: - the Town Hall, its board on the noticeboard), each picture named for the plot it shows; the Enchanter\'s tab (v2.3.3259) is the Gem Works\' own room',
    Object.keys(WHEEL_BUILDING_DOORS).length === 11 && Object.keys(WHEEL_HALL_DOORS).length === 4 && wrong.length === 0 && R.BUILDING_ROOMS.enchant === 'gemcutter' && R.BUILDING_ROOMS.gemcut === 'gemcutter', wrong);
  const windows = Object.values(R.BUILDING_ROOMS);
  const rooms = [...new Set(windows)];   /* v2.3.3259: the Gem Works' two tabs are one room */
  /* v2.3.3539: the Hotel's picture has its window, so no picture waits */
  ok('...seventeen windows, sixteen rooms (the Gem Works\' Cut and Set tabs share one, nothing else is shown twice), every one a plot of the town, all sixteen plots accounted for and no picture waiting (the Hotel\'s has its window)',
    windows.length === 17 && rooms.length === 16 && windows.filter((r) => r === 'gemcutter').length === 2 && rooms.every((r) => lotIds.includes(r))
      && R.SPARE_ROOMS.length === 0 && WHEEL_SHUT_DOORS.every((r) => R.SPARE_ROOMS.includes(r)) && R.BUILDING_ROOMS.hotel === 'hotel'
      && rooms.concat(R.SPARE_ROOMS).slice().sort().join() === lotIds.slice().sort().join(),
    { rooms, windows, spare: R.SPARE_ROOMS, lots: lotIds });
  ok('a panel that is no building has no room (the Market is a screen of its own), and a client-supplied name can never reach a prototype key',
    R.roomIdFor('store') === null && R.roomIdFor('shop') === null && R.roomIdFor(null) === null && R.roomIdFor('__proto__') === null
      && R.roomIdFor('constructor') === null && R.keeperFor('__proto__') === null && R.keeperFor('toString') === null, {});
  /* the pictures: all sixteen on disk (v2.3.3259: the Assay Office's is gone), at the size the table says, and only those */
  const dir = new URL('../../public/world/interiors/', import.meta.url);
  const files = fs.readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
  const want = rooms.concat(R.SPARE_ROOMS).map((r) => r + '.webp').sort();
  const dims = (f) => {
    const b = fs.readFileSync(new URL(f, dir));
    if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP' || b.toString('ascii', 12, 16) !== 'VP8 ') return null;   /* lossy, no alpha */
    return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, kb: Math.round(b.length / 1024) };
  };
  const sizes = files.map((f) => [f, dims(f)]);
  ok(`all sixteen pictures are in public/world/interiors/ and nothing else is (${files.length} files)`, files.join() === want.join(), { files, want });
  ok(`...each a lossy WebP of exactly ${R.ROOM_W} x ${R.ROOM_H} under 450 KB (3.5 MB decoded; the raw 1536 x 1024 would be 6.3 MB for one window)`,
    sizes.every(([, d]) => d && d.w === R.ROOM_W && d.h === R.ROOM_H && d.kb < 450), sizes.filter(([, d]) => !(d && d.w === R.ROOM_W && d.h === R.ROOM_H && d.kb < 450)));
  /* the people the game draws into a room: their strip is the size the table says and they stand inside the scene */
  const png = (url) => { const b = fs.readFileSync(new URL('../../public' + url, import.meta.url)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
  const kproblems = [];
  for (const [id, k] of Object.entries(R.ROOM_KEEPERS)) {
    const d = png(k.src), q = R.keeperBox(k);
    if (!rooms.includes(id)) kproblems.push([id, 'no such room']);
    if (d.w !== k.cell.w * k.frames || d.h !== k.cell.h) kproblems.push([id, 'strip', d]);
    if (!(k.art.x0 >= 0 && k.art.x1 < k.cell.w && k.art.y1 < k.cell.h)) kproblems.push([id, 'art box outside its cell']);
    if (!(q.left >= 0 && q.top >= 0 && q.left + q.width <= 100 && q.top + q.height <= 100)) kproblems.push([id, 'outside the room', q]);
  }
  ok('the Auction House\'s clerk is a keeper of the table: his strip is 6 frames of 362 x 724 as the table says, and his cell lies inside the room\'s box (his forearms on the counter at 66.5% down, his head clear of the sign)',
    Object.keys(R.ROOM_KEEPERS).join() === 'auction' && kproblems.length === 0 && R.keeperBox(R.ROOM_KEEPERS.auction).top > 30, kproblems);
  /* where it is drawn */
  const bt = fs.readFileSync(new URL('../../src/ui/BroTown.jsx', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../../src/styles/game.css', import.meta.url), 'utf8');
  ok('BroTown draws the room first inside the window card, once, keyed by its ROOM (so a window that opens another room gets its own, and the Gem Works\' two tabs, one room, do not flash), and the card says which room it holds',
    /React\.createElement\(BuildingRoom, \{ key: roomIdFor\(buildingPanel\) \|\| buildingPanel, panel: buildingPanel \}\)/.test(bt) && /"data-room": roomIdFor\(buildingPanel\)/.test(bt)
      && (bt.match(/React\.createElement\(BuildingRoom,/g) || []).length === 1, {});
  ok('...and the Land Office\'s window is a panel in that card like the others (it was a separate z-30 dialog under an EMPTY card, which the room\'s picture would have covered whole): LandOfficePanel in the chain, no overlay of its own for it',
    /buildingPanel === 'farmhome' && \/\*#__PURE__\*\/React\.createElement\(LandOfficePanel, \{/.test(bt)
      && !/buildingPanel === 'farmhome' && \/\*#__PURE__\*\/React\.createElement\("div"/.test(bt)
      && /Travel to Farm/.test(fs.readFileSync(new URL('../../src/ui/panels/buildings/LandOfficePanel.jsx', import.meta.url), 'utf8')), {});
  /* v2.3.3258: the Town Hall is a hall, its rows open things that exist */
  {
    const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    const th = WHEEL_HALLS.townhall;
    const hallSrc = read('../../src/ui/panels/buildings/WheelHallPanel.jsx');
    const boardSrc = read('../../src/ui/panels/buildings/TownBoard.jsx');   /* v2.3.3804 */
    /* v2.3.3829: the board's foot (and a page) are TownBoardPage.jsx (v2.3.3801), the
       board hands them its openers (and the hall two more: onDash, onClose) */
    const footSrc = read('../../src/ui/panels/buildings/TownBoardPage.jsx');
    ok('the Town Hall is a hall of the Wheel\'s own with a window: its name, a bell-tower icon on disk, and two rows -- the Leaderboard (the dashboard\'s own Ranks page, a ranking for every combat and life skill) and the World map (the Wheel\'s labelled map, opened by the overlay\'s own opener, not the QA hook)',
      !!th && th.title === 'Town Board' && !Object.prototype.hasOwnProperty.call(WHEEL_HALL_DOORS, 'townhall') /* v2.3.3899: opened from the noticeboard, not the hall's door */ && fs.existsSync(new URL('../../public' + th.icon, import.meta.url))
        /* v2.3.3804: since v2.3.3766 the two rows are two buttons at the foot of
           the Town Hall's board (TownBoard.jsx), still data-hall-row
           "leaderboard" and "map" on the same icons and the same openers; the
           hall's window draws the board.  The check read WheelHallPanel's old
           rows (a stale check, the game unchanged) */
        && /<TownBoard key="board" stateRef=\{props\.stateRef\} onLeaderboard=\{props\.onLeaderboard\} onMap=\{props\.onMap\}[^>]*\/>/.test(hallSrc)
        && /<BoardFoot onLeaderboard=\{props\.onLeaderboard\} onMap=\{props\.onMap\}/.test(boardSrc)
        && /data-hall-row="leaderboard" onClick=\{props\.onLeaderboard\}[\s\S]{0,400}src="\/icons\/ui\/panel-leaderboard\.webp"/.test(footSrc)
        && /data-hall-row="map" onClick=\{props\.onMap\}[\s\S]{0,400}src="\/icons\/ui\/nav-map\.webp"/.test(footSrc)
        && fs.existsSync(new URL('../../public/icons/ui/panel-leaderboard.webp', import.meta.url)) && fs.existsSync(new URL('../../public/icons/ui/nav-map.webp', import.meta.url))
        /* v2.3.5037: 'Leaderboards' since v2.3.4172 (the owner's word in the More list), and the hall's row opens
           the page as its own button since v2.3.4393, no drill under More (red on main, the test's: census/red.md) */
        && /leaderboard:\s+\{ title: 'Leaderboards',\s+Component: LeaderboardPanel \}/.test(read('../../src/ui/mobile/BottomDashboard.jsx'))   /* v2.3.3546: headed 'Ranks' since v2.3.3481, the More tile's word; the Town Hall's row keeps "Leaderboard" (BottomDashboard's note) */
        && /export function openWorldMap\(\)/.test(read('../../src/ui/WorldMapOverlay.jsx'))
        && /onLeaderboard: function onLeaderboard\(\) \{ setBuildingPanel\(null\); dashboardPanelBus\.open\('leaderboard'\); \}/.test(bt)
        && /onMap: function onMap\(\) \{ setBuildingPanel\(null\); openWorldMap\(\); \}/.test(bt)
        && /Object\.prototype\.hasOwnProperty\.call\(WHEEL_HALLS, buildingPanel\) && \/\*#__PURE__\*\/React\.createElement\(WheelHallPanel/.test(bt), {});
  }
  ok('...the door you stand at decodes its room (a cap of one) and a shop\'s or hall\'s door -- not the Town Hall\'s, where everyone starts -- starts the rest coming in idle moments at low priority; none of the pictures rides the loading screen, and the Auction House\'s old painting and its gate preload are gone',
    /warmRoom\(_panel \|\| null\);/.test(bt) && !/prefetchRooms/.test(bt)
      && /const HUB_ROOMS = \['townhall'\];/.test(fs.readFileSync(new URL('../../src/game/buildingRooms.js', import.meta.url), 'utf8'))
      && /if \(HUB_ROOMS\.indexOf\(id\) < 0\) prefetchRooms\(\);/.test(fs.readFileSync(new URL('../../src/game/buildingRooms.js', import.meta.url), 'utf8'))
      && /fetchPriority = 'low'/.test(fs.readFileSync(new URL('../../src/game/buildingRooms.js', import.meta.url), 'utf8'))
      && !fs.existsSync(new URL('../../src/rendering/auctionInteriorPreload.js', import.meta.url))
      && !fs.existsSync(new URL('../../public/sprites/props/auction-house-interior.png', import.meta.url))
      && !/auctionInterior/.test(fs.readFileSync(new URL('../../src/rendering/preloadAnimations.js', import.meta.url), 'utf8'))
      && !/roomScene|auction-house-interior/.test(fs.readFileSync(new URL('../../src/ui/panels/buildings/VendorPanel.jsx', import.meta.url), 'utf8')), {});
  /* v2.3.3258: the room is the window's BACKGROUND (the owner: "Have it open up as backgrounds behind the different buildings menus") */
  ok('the room is the BACKGROUND of its window and the menu is written on it: the room absolutely behind everything in the card (z-index -1, the card isolated), the panel a stage down it with its own surface and its header strip\'s taken away (its first child: the title, or in the Gem Works\' two the tab strip, v2.3.3259), the shade fading the room into the slate under the menu; the forge\'s stage a slim band; on a sideways phone the room steps aside and none of it applies; the card\'s 20 px padding kept',
    /\.bt-room\{position:absolute;left:0;top:0;right:0;bottom:0;z-index:-1;overflow:hidden;pointer-events:none\}/.test(css)
      && /\.bt-room::after\{[^}]*linear-gradient\(180deg, rgba\(30,46,52,0\) calc\(var\(--room-stage\) - 40px\)/.test(css)
      && /@media \(min-height:461px\)\{\s*\.bt-inspect-card\[data-room\]\{isolation:isolate;background:#1E2E34;/.test(css)
      && /\.bt-inspect-card > \.bt-room \+ \*\{margin-top:calc\(var\(--room-stage\) - 20px\)!important;background:transparent!important\}/.test(css)
      && /\.bt-inspect-card > \.bt-room \+ \* > :first-child\{background-color:transparent!important\}/.test(css)
      && /@media \(max-height:460px\)\{\.bt-room\{display:none\}\}/.test(css)
      && /\.bt-inspect-card\{[^}]*padding:20px/.test(css), {});
  /* the stage is a LENGTH (the shade's stops need it too), so it is the card's own width written out: 62% of a 3:2 room is 41.33% of
     min(360px, 100vw - 24px), the forge's band a quarter of it -- if the card's width changes, these must */
  const stageOk = /--room-stage:min\(148\.8px, calc\(41\.33vw - 9\.92px\), 22vh\)/.test(css)
    && /\.bt-inspect-card\[data-room="blacksmith"\]\{--room-stage:min\(90px, calc\(25vw - 6px\)\)\}/.test(css)
    /* v2.3.3804: since v2.3.3769 (desk-space) the card is 'min(470px, ...)' on
       a computer playing wide and still min(360px, 100vw - 24px) on a phone; the
       stage below is the PHONE's (62% there).  On a computer the same 148.8 px
       is about 47% of a 470 x 313 room: more of the room under the menu than
       the 62% design, nothing cut -- a deskWide --room-stage is lane F's to
       judge with pictures (the orchestrator, 2026-10-29).  v2.3.3835: and the
       Town Hall's board its own wider window first (v2.3.3802, #1277) -- every
       other building's card as before */
    /* v2.3.5037: a computer's size in either layout is deskBigActive (v2.3.4152), no longer deskWideActive */
    && /width: (?:buildingPanel === 'townhall' \? 'min\(800px, calc\(100% - 24px\)\)' : )?deskBigActive\(\) \? 'min\(470px, calc\(100% - 32px\)\)' : 'min\(360px, calc\(100vw - 24px\)\)'/.test(bt)
    && Math.abs(360 * (2 / 3) * 0.62 - 148.8) < 0.1 && Math.abs(24 * 0.4133 - 9.92) < 0.01
    && R.BAND_ROOMS.length === 1 && R.roomIdFor(R.BAND_ROOMS[0]) === 'blacksmith' && R.isBandRoom('forge');
  ok('...its stage is 62% of the room\'s height at the phone card\'s own width (148.8 px of 240 at 360 wide, 41.33vw - 9.92 px below it, at most 22vh; a computer\'s 470 px card keeps the same stage, ~47%), the forge\'s band a quarter of the width -- keyed on the forge\'s room, the one band', stageOk, {});
  const hd = fs.readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
  ok(`the pictures are asked for at ?v=${R.ROOMS_V} and cached for a year (public/_headers)`,
    R.roomUrl('bank') === `/world/interiors/bank.webp?v=${R.ROOMS_V}` && /\/world\/interiors\/\*\s*\n\s*Cache-Control: public, max-age=31536000, immutable/.test(hd), {});
}

console.log("the keepers (v2.3.3258)");
{
  /* The owner: "interacting with the building's NPC instead of having the building interiors".  A keeper opens the window of the
     building he stands at -- after his quests, through the door's own path -- and the doors still open too. */
  const fs = await import('node:fs');
  const { WHEEL_KEEPERS, WHEEL_TOWNSFOLK, WHEEL_BUILDING_DOORS, WHEEL_HALL_DOORS } = await import('../../src/data/wheelBuildingDoors.js');
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const bad = Object.entries(WHEEL_KEEPERS).filter(([name, plot]) => !((WHEEL_TOWNSFOLK.some((f) => f.name === name && f.door === plot))
    && (own(WHEEL_BUILDING_DOORS, plot) || own(WHEEL_HALL_DOORS, plot))));
  ok('each keeper stands at the very building he opens (a WHEEL_TOWNSFOLK row at that door), and it is one with a window -- a building or a hall: Blacksmith Bro the forge, and the tour\'s Woodworker Bro the bench and Farmer Bro the Feed & Seed (v2.3.3525); Mayor Bro keeps nothing since v2.3.3899 (he says the next step, game/mayorTalk.js)',
    Object.keys(WHEEL_KEEPERS).length === 13 && WHEEL_KEEPERS['Blacksmith Bro'] === 'blacksmith' && !own(WHEEL_KEEPERS, 'Mayor Bro')
      && WHEEL_KEEPERS['Woodworker Bro'] === 'woodworker' && WHEEL_KEEPERS['Farmer Bro'] === 'feedseed' && bad.length === 0, bad);
  /* v2.3.3833: the new cast's ten keepers, one to each door that had nobody, and no building with two */
  const plots = Object.values(WHEEL_KEEPERS);
  ok('...and the new cast\'s ten: Sterling the Bank, Slim the Saloon, Chef Blaze the Cookhouse, Glint the Gem Works, Postmaster Pete the Post Office, Deed Dave the Land Office, Benny the Hotel, Guildmaster Gary the Guild Hall, Sheriff Buck the Sheriff\'s Office, Gavel Greg the Auction House -- no building with two keepers (v2.3.3833)',
    ['bank', 'saloon', 'cookhouse', 'gemcutter', 'post', 'landoffice', 'hotel', 'guildhall', 'sheriff', 'auction'].every((p) => plots.includes(p))
      && new Set(plots).size === plots.length, plots);
  const bt = fs.readFileSync(new URL('../../src/ui/BroTown.jsx', import.meta.url), 'utf8');
  const dc = fs.readFileSync(new URL('../../src/game/desktopControls.js', import.meta.url), 'utf8');
  const it = fs.readFileSync(new URL('../../src/game/interactions.js', import.meta.url), 'utf8');
  const tapAt = bt.indexOf("if (npc.keeperOf && openKeeper(npc)) return _mark('opens');"), questAt = bt.indexOf("return _mark('quest');"), flipAt = bt.indexOf("if (npc.flip) {\n      /* v2.3.2620: Ace's ONLY door");
  /* v2.3.3678: the keeper's line may say something as he opens it (v2.3.3664's
     hum: `{ npcSpeaks(S, npc); return true; }`) -- read as a pattern, as the
     exact text failed this check on main from #1151 on */
  /* v2.3.4105: E and the right stick's tap no longer talk (the owner: "Make
     talking to a npc player and entering a building always two different
     things"), so only the tap on him (or a click) opens a keeper's building */
  const eAt = dc.indexOf('_desktopOpenKeeper'), eQuest = dc.indexOf('_desktopNpcQuest(npc, npcQ);');
  ok('...a tap on him opens it, AFTER his quest (the Mayor\'s chain untouched) and before anything else he answers -- never E or the stick (v2.3.4105); it is the door\'s own path (enterWheelDoor: the same window, the same visit counted), and `keeperOf` is set only in the Wheel, only where that building stands with something to open',
    tapAt > questAt && questAt > 0 && (flipAt < 0 || tapAt < flipAt) && eAt < 0 && eQuest < 0
      && /return enterWheelDoor\(stateRef\.current, door, \{ setBuildingPanel: setBuildingPanel \}\);/.test(bt)
      && /export function enterWheelDoor\(S, door, deps\)/.test(it) && /if \(door\.index >= 0\) return _openBuilding\(S, door\.index, deps\.setBuildingPanel\);/.test(it)
      && /if \(kd\) n\.keeperOf = plot;/.test(bt) && /d\.id === plot && \(d\.index >= 0 \|\| d\.hall\)/.test(bt), { tapAt, questAt, flipAt, eAt, eQuest });
  /* v2.3.3899: the owner: "Remove the town hall menu for now ... move the menu to the sign post to the left of the town hall near
     the 3 street lamps", and the Mayor "I couldn't talk to him" -- the board opens from the square's noticeboard (found by its
     kind at runtime, never a coordinate), and a Mayor with nothing of his own says the next step */
  {
    const nbSrc = fs.readFileSync(new URL('../../src/game/wheelNoticeboard.js', import.meta.url), 'utf8');
    const mtSrc = fs.readFileSync(new URL('../../src/game/mayorTalk.js', import.meta.url), 'utf8');
    const saysAt = bt.indexOf("if (mayorSaysNext(S, npc)) return _mark('says');"), nothingAt = bt.indexOf("return _mark('nothing');");
    ok('the town board opens from the square\'s noticeboard (v2.3.3899): found by its kind (`noticeboard`) in the worker\'s objects, nearest the Town Hall\'s door, a door whose hall is the board\'s (`townhall`) -- the prompt ("Read"), E and a tap on its picture; Mayor Bro with nothing to offer says the next step (tourOffer) in his bubble, on a tap (v2.3.4105: never on E), before "has nothing for you"',
      /objects\.kinds\.indexOf\('noticeboard'\)/.test(nbSrc) && /hall: BOARD_HALL/.test(nbSrc) && /export const BOARD_HALL = 'townhall';/.test(nbSrc)
        && !/\b\d{4,}\s*,\s*\d{4,}\b/.test(nbSrc)
        && /S\._nearWheelBuilding = noticeboardAt\(S\);/.test(bt) && /var _nbTap = noticeboardAtCss\(S, cssX, cssY\);/.test(bt)
        && /enterWheelDoor\(S, _nbTap\.board, \{ setBuildingPanel: setBuildingPanel \}\);/.test(bt)
        && /if \(noticeboardAtCss\(stateRef\.current, cssX, cssY\)\) return 'talk';/.test(bt)
        && saysAt > 0 && saysAt < nothingAt
        && !/mayorSaysNext/.test(dc.replace(/\/\*[\s\S]*?\*\//g, ''))   /* v2.3.4105: E never talks */
        && /tourOffer\(rpg, S\)/.test(mtSrc) && /npc\.chatBubble = \{ text: line, ts: now \};/.test(mtSrc), { saysAt, nothingAt });
  }
  /* the owner: "the gladiator arena is showing 'saloon' behind it" -- the Saloon's door opened the arena (PartyPanel, named for parties) */
  const R = await import('../../src/data/buildingRooms.js');
  ok('the Saloon\'s door opens the Saloon (SaloonPanel: your party, Invite a player) on its room, and the Gladiator Arena is a window of its own, \'arena\', opened from the Sheriff\'s Office with no room behind it',
    R.roomIdFor('party') === 'saloon' && R.roomIdFor('arena') === null
      && /buildingPanel === 'party' && \/\*#__PURE__\*\/React\.createElement\(SaloonPanel, \{/.test(bt)
      && /buildingPanel === 'arena' && \/\*#__PURE__\*\/React\.createElement\(PartyPanel, \{/.test(bt)
      && !/buildingPanel === 'party' && \/\*#__PURE__\*\/React\.createElement\(PartyPanel/.test(bt)
      && /onArena: function onArena\(\) \{ setBuildingPanel\('arena'\); \}/.test(bt)
      && /export function SaloonPanel\(props\)/.test(fs.readFileSync(new URL('../../src/ui/panels/buildings/WheelHallPanel.jsx', import.meta.url), 'utf8')), {});
}

/* ── v2.3.3259: the Gem Works ──
   Owner, 2026-10-07, after the Assay Office's name came up ("what does that even
   mean"): "I think one gem building is enough and can do both the gem cutting and
   gem setting maybe with two different NPCs in the same building".  Asked what
   should happen to the Assay Office's building, they chose "Remove it", and named
   the combined building "Gem Works". */
console.log('the Gem Works (v2.3.3259)');
{
  const fs = await import('node:fs');
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  const exists = (f) => fs.existsSync(new URL(f, import.meta.url));
  const man = JSON.parse(read('../../public/world/objects/manifest.json'));
  const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
  const cat = objectCatalog();
  const dbp = buildBlueprint(PLAN);
  const plots = dbp.lots.filter((l) => l.town && l.foot);
  const { WHEEL_BUILDING_DOORS } = await import('../../src/data/wheelBuildingDoors.js');
  const { BUILDING_LIFE } = await import('../../src/data/buildingLife.js');
  const { WHEEL_MATERIALS } = await import('../../src/data/wheelMaterials.js');
  const gone = [];
  if (plots.some((l) => l.id === 'assay')) gone.push('plot');
  if (cat.some((e) => e.id === 'assay')) gone.push('catalog entry');
  if (man.objects.some((o) => o.id === 'assay')) gone.push('manifest object');
  if (man.atlases.some((a) => (a.kinds || []).includes('assay'))) gone.push('manifest page');
  if (exists('../../public/world/objects/buildings-14.png') || exists('../../public/world/objects/buildings-14.json')) gone.push('page files');
  if (exists('../../public/world/interiors/assay.webp')) gone.push('room picture');
  if (WHEEL_BUILDING_DOORS.assay) gone.push('door');
  if (BUILDING_LIFE.assay) gone.push('life spots');
  if (WHEEL_MATERIALS.assay) gone.push('material');
  ok('the Assay Office is gone from the town: no plot, no catalog entry, no sprite page or manifest row, no room picture, no door, no life spots, no material', gone.length === 0, gone);
  const gwLot = plots.find((l) => l.id === 'gemcutter'), gwCat = cat.find((e) => e.id === 'gemcutter'), gwMan = man.objects.find((o) => o.id === 'gemcutter');
  ok('the Gem Cutter\'s building is the Gem Works in the plan, the catalog and the manifest, still signed GEMS (so nothing is repainted), and its job says both: cut and set',
    !!gwLot && gwLot.name === 'Gem Works' && !!gwCat && gwCat.name === 'Gem Works' && gwCat.sign === 'GEMS' && /cut/.test(gwCat.job) && /set/.test(gwCat.job) && !!gwMan && gwMan.name === 'Gem Works',
    { lot: gwLot && gwLot.name, cat: gwCat && [gwCat.name, gwCat.sign, gwCat.job], man: gwMan && gwMan.name });
  const gws = read('../../src/ui/panels/buildings/GemWorksPanel.jsx'), bt = read('../../src/ui/BroTown.jsx');
  ok('the Gem Works\' window has two tabs, Cut gems and Set gems, drawing GemcutPanel and EnchantPanel as they are (each in a body padded 20 px to take back its own -20 px margin): BroTown draws it for both panel names, a tab is the panel name, and neither panel is drawn on its own any more',
    /import \{ GemcutPanel \} from '\.\/GemcutPanel\.jsx'/.test(gws) && /import \{ EnchantPanel \} from '\.\/EnchantPanel\.jsx'/.test(gws)
      && /key: 'gemcut', label: 'Cut gems'/.test(gws) && /key: 'enchant', label: 'Set gems'/.test(gws) && /padding: 20/.test(gws)
      && /\(buildingPanel === 'gemcut' \|\| buildingPanel === 'enchant'\) && \/\*#__PURE__\*\/React\.createElement\(GemWorksPanel, \{ tab: buildingPanel, onTab: setBuildingPanel,/.test(bt)
      && !/createElement\(GemcutPanel/.test(bt) && !/createElement\(EnchantPanel/.test(bt) && WHEEL_BUILDING_DOORS.gemcutter === 'gemcutter', {});
  const gcss = read('../../src/styles/game.css');
  ok('...and the panel squares its own corners under the tab strip (.bt-gw-body > div)', /\.bt-gw-body > div\{border-radius:0!important\}/.test(gcss), {});
  /* the room is the window's background (v2.3.3258): the window's first row is what is written on the room, a title in the others --
     here the tab strip, so the tabs sit on the room and the cutter's or setter's own title strip under them; the strip keeps clear of
     the close button only where that button lies over it (no room: a sideways phone, a picture that failed) */
  /* v2.3.3522: 44 -> 52 px, the close button being the windows' one big 40 px ✕ now (.bt-xclose, the owner's "more prominent escape icon") */
  ok('...its first row is the tab strip, so the tabs are written on the room where the other windows\' titles are, and the strip keeps 52 px clear for the close button only where no room is behind the window (sideways, or a picture that failed)',
    /return React\.createElement\("div", \{ style: LS_WRAP, "data-gem-works": tab \},\s*React\.createElement\("div", \{ role: 'tablist', className: 'bt-gw-tabs'/.test(gws)
      && /\.bt-gw-tabs\{padding:12px 52px 12px 14px\}/.test(gcss) && /\.bt-room \+ \[data-gem-works\] \.bt-gw-tabs\{padding-right:14px\}/.test(gcss)
      && /@media \(max-height:460px\)\{\.bt-room \+ \[data-gem-works\] \.bt-gw-tabs\{padding-right:52px\}\}/.test(gcss), {});
  /* the east street, the mine side: the Bank alone on its north side, the Gem Works and the Auction House on its south */
  const east = (side) => plots.filter((l) => l.arm === 'east' && l.side === side).map((l) => l.id).sort().join();
  ok('the east street (the mine side) keeps the Bank alone on its north side and the Gem Works and the Auction House on its south', east('north') === 'bank' && east('south') === 'auction,gemcutter', { north: east('north'), south: east('south') });
}

/* ── v2.3.3298: the Wheel in blocks ──
   The owner: "the game map needs to be larger ... Maybe 5x larger map is
   needed" -- "Rebuild for 5x".  The game's worker no longer builds the whole
   Wheel on the way in: it builds the blocks round you (core/worldblocks.js),
   and reads the objects and the overview baked (tools/world/bake-wheel-world.mjs).
   Every cell of a piece must be the whole map's, or the ground, the walls and
   the objects would disagree where two pieces meet. */
console.log('the Wheel in blocks (v2.3.3298)');
{
  const { wheelBlocks, BLOCK, PIECE_MARGIN, planFingerprint } = await import('../../public/tools/world/core/worldblocks.js');
  const { decodePlaced } = await import('../../public/tools/world/core/placedfile.js');
  const { PLACED } = await import('../../public/tools/world/core/placed.js');
  const { bakeWheelWorld } = await import('./bake-wheel-world.mjs');
  const G = await import('../../public/tools/world/core/ground.js');
  const { placeObjects } = await import('../../public/tools/world/core/placing.js');
  const { hash2 } = await import('../../public/tools/world/core/rng.js');
  const fs = await import('node:fs');
  /* 1. any rectangle of the blueprint is the whole one's, cell for cell --
     every block, and rectangles of odd sizes anywhere, on the plan and on the
     copy that lays the town's boardwalks */
  for (const [name, P0, whole] of [['the plan', PLAN, bp], ['the plan with boardwalks', PLANW, bpW]]) {
    let rects = 0, bad = 0;
    const list = [];
    for (let y = 0; y < whole.h; y += BLOCK) for (let x = 0; x < whole.w; x += BLOCK) list.push({ x, y, w: BLOCK, h: BLOCK });
    for (let k = 0; k < 30; k++) { const w = 7 + ((k * 37) % 300), h = 5 + ((k * 53) % 260); list.push({ x: (k * 911) % (whole.w - w), y: (k * 577) % (whole.h - h), w, h }); }
    for (const rc of list) {
      const p = buildBlueprint(P0, rc);
      rects++;
      let d = 0;
      for (let y = 0; y < p.h && !d; y++) for (let x = 0; x < p.w; x++) {
        const i = y * p.w + x, j = (y + p.oy) * whole.w + (x + p.ox);
        if (p.cls[i] !== whole.cls[j] || p.reg[i] !== whole.reg[j] || p.band[i] !== whole.band[j] || p.tier[i] !== whole.tier[j]) { d++; break; }
      }
      if (d) bad++;
    }
    ok(`${name}: every one of ${rects} rectangles of the blueprint (each block, and odd ones anywhere) is the whole blueprint's, cell for cell`, bad === 0, { rects, bad });
  }
  /* 1b. pass 1 over a rectangle (layout.js pass1Rect, one loop, what every
     build runs) is pass 1 at each of its cells (pass1At, what the features
     ask when they decide whether they stand) -- the same arithmetic written
     twice, for speed */
  {
    const { planFeatures } = await import('../../public/tools/world/core/layout.js');
    const F = planFeatures(PLAN);
    const list = [{ x: 746, y: 746, w: 300, h: 300 }, { x: 950, y: 600, w: 100, h: 100 }, { x: 260, y: 260, w: 100, h: 100 }];
    for (let k = 0; k < 24; k++) list.push({ x: (k * 683) % (F.bw - 40), y: (k * 419) % (F.bh - 40), w: 40, h: 40 });
    let cells = 0, bad = 0, land = 0;
    for (const rc of list) {
      const n = rc.w * rc.h, cls = new Uint8Array(n), reg = new Uint8Array(n), tier = new Uint8Array(n), band = new Uint8Array(n);
      F.pass1Rect(rc.x, rc.y, rc.x + rc.w, rc.y + rc.h, F.windowFields(rc.x, rc.y, rc.w, rc.h), cls, reg, tier, band, rc.w);
      for (let y = 0; y < rc.h; y++) for (let x = 0; x < rc.w; x++) {
        const i = y * rc.w + x, v = F.pass1Point(rc.x + x, rc.y + y);
        cells++;
        if (cls[i] !== C.ocean) land++;
        if ((v & 31) !== cls[i] || ((v >> 5) & 31) !== reg[i] || ((v >> 10) & 31) !== tier[i] || ((v >> 15) & 7) !== band[i]) bad++;
      }
    }
    ok(`pass 1 over a rectangle is pass 1 at each of its cells (${cells} cells, ${land} of them land)`, bad === 0 && land > 50000, { cells, land, bad });
  }
  /* 2. every block's swatch map, region, tier, fresh water and walls are the whole map's */
  const mmW = G.materialMap(PLAN, bp);
  const walkW = G.walkBits(bp, mmW), swimW = G.swimBits(bp, mmW, (PLAN.seed | 0) + 900, walkW);
  const B = wheelBlocks(PLAN);
  const bit = (a, i) => (a[i >> 3] >> (i & 7)) & 1;
  let blocks = 0, badB = 0;
  const tB = Date.now();
  for (let J = 0; J < B.rows; J++) for (let I = 0; I < B.cols; I++) {
    const b = B.ground(I, J);
    blocks++;
    let d = 0;
    for (let y = 0; y < b.h && !d; y++) for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x, j = (b.y + y) * bp.w + (b.x + x);
      if (b.mat[i] !== mmW.mat[j] || b.reg[i] !== bp.reg[j] || b.tier[i] !== bp.tier[j] || b.fresh[i] !== bit(mmW.fresh, j)
        || bit(b.walls.walk, i) !== bit(walkW, j) || bit(b.walls.swim, i) !== bit(swimW, j)) { d++; break; }
    }
    if (d) badB++;
  }
  ok(`every one of the Wheel's ${blocks} blocks has the whole map's swatches, regions, tiers, fresh water and walls (${Math.round((Date.now() - tB) / blocks)} ms a block)`, badB === 0, { blocks, badB });
  /* 3. a piece of ground laid from the blocks is the piece laid from the whole
     map -- with a made-up picture for every ground and the water, so every
     way a picture is used is taken (the water's looks and its field, the
     planks, the edges) */
  const T = 128;
  const mk = (sd) => {
    const idx = new Uint8Array(T * T), pal = new Uint8Array(16 * 3);
    for (let i = 0; i < 48; i++) pal[i] = Math.floor(hash2(i, sd, 7) * 255);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) idx[y * T + x] = Math.floor(hash2(x >> 3, y >> 3, sd) * 16);
    return { w: T, h: T, idx, pal };
  };
  const tiles = Object.create(null);
  mmW.ids.forEach((id, q) => { if (id !== 'water') tiles[id] = { A: mk(q * 2 + 1), B: q % 3 ? mk(q * 2 + 2) : null }; });
  const rivers = G.waterRivers(PLAN, bp);
  const CH = 128, AP = 3, S = bp.scale;
  const cols = Math.ceil(bp.w * S / CH), rows = Math.ceil(bp.h * S / CH);
  const want = new Set();
  const add = (ax, ay) => { const i = Math.floor((ax - bp.x0) / CH), j = Math.floor((ay - bp.y0) / CH); if (i >= 0 && j >= 0 && i < cols && j < rows) want.add(j * cols + i); };
  for (const p of bp.pois) if (p.kind === 'bridge' || p.kind === 'pond' || p.kind === 'falls' || p.kind === 'gate') { add(p.x, p.y); add(p.x + 120, p.y + 90); }
  for (const rt of bp.routes) if (rt.kind === 'river') for (let k = 0; k < rt.pts.length; k += 25) add(rt.pts[k][0], rt.pts[k][1]);
  for (let k = 0; k < 40; k++) want.add(Math.floor(hash2(k, 3, 99) * cols * rows));
  let pieces = 0, badP = 0;
  for (const c of want) {
    const i = c % cols, j = Math.floor(c / cols);
    const rect = { x: bp.x0 + i * CH - AP, y: bp.y0 + j * CH - AP, w: CH + 2 * AP, h: CH + 2 * AP };
    const opts = { scale: 3, blends: Object.create(null), waterField: { rivers } };
    const a = G.composeGround(PLAN, bp, mmW, rect, tiles, opts);
    const cx = Math.floor((rect.x - bp.x0) / S), cy = Math.floor((rect.y - bp.y0) / S);
    const cw = Math.ceil((rect.x + rect.w - bp.x0) / S) - cx, chh = Math.ceil((rect.y + rect.h - bp.y0) / S) - cy;
    const win = B.window({ x: cx - PIECE_MARGIN, y: cy - PIECE_MARGIN, w: cw + 2 * PIECE_MARGIN, h: chh + 2 * PIECE_MARGIN });
    const b = G.composeGround(PLAN, win.bp, win.mm, rect, tiles, opts);
    pieces++;
    let same = a.data.length === b.data.length;
    for (let k = 0; same && k < a.data.length; k++) same = a.data[k] === b.data[k];
    for (let k = 0; same && k < a.mat.length; k++) same = a.mat[k] === b.mat[k];
    const wa = a.waterField, wb = b.waterField;
    same = same && !!wa === !!wb && (!wa || (JSON.stringify(wa.uniform) === JSON.stringify(wb.uniform) && (!wa.data || wa.data.every((v, k) => v === wb.data[k]))));
    if (!same) badP++;
  }
  ok(`${pieces} pieces of ground laid from the blocks are the pieces laid from the whole map -- pictures, swatches and the water's field (bridges, ponds, the falls, the gates and the river among them)`, badP === 0, { pieces, badP });
  /* 4. the baked objects and overview are the plan's (node tools/world/bake-wheel-world.mjs) */
  const bk = bakeWheelWorld(PLAN);
  const onDisk = (f) => fs.readFileSync(new URL(`../../public/world/placed/${f}`, import.meta.url));
  ok(`the baked objects and map pictures are the plan's (if not: node tools/world/bake-wheel-world.mjs) -- ${bk.n} objects, v ${bk.v}`,
    onDisk('objects.bin').equals(bk.bin) && onDisk('overview.png').equals(bk.ovPng) && onDisk('lands.png').equals(bk.landsPng) && PLACED.v === bk.v && PLACED.n === bk.n, { v: bk.v, placed: PLACED.v });
  ok('...the worker trusts them for this plan (its fingerprint is the bake\'s), and for no other (the big-town preview\'s is not)',
    planFingerprint(PLAN) === PLACED.plan && planFingerprint(PLANW) !== PLACED.plan, { plan: planFingerprint(PLAN), placed: PLACED.plan });
  const placed = placeObjects(PLAN, bp), back = decodePlaced(onDisk('objects.bin'));
  const sameArr = (k) => placed.n === back.n && placed[k].every((v, i) => v === back[k][i]);
  ok('...and read back, the objects are exactly where placing puts them (kind, piece, flip, x, y, the kinds and their scales)',
    !!back && ['kind', 'piece', 'flip', 'x', 'y'].every(sameArr) && JSON.stringify(placed.kinds) === JSON.stringify(back.kinds)
      && Array.from(placed.kindScale).join() === Array.from(back.kindScale).join() && placed.version === back.version, {});
}

/* ── v2.3.3315: the Wheel five times longer ──
   Owner, 2026-10-17: "the game map needs to be larger. It goes from lvl 1
   monsters to lvl 20+ way too quickly. Maybe 5x larger map is needed" -- and,
   offered the ways, "Rebuild for 5x".  Every land's tiers are five times as
   long (plan.js PLAN5), the town and the commons the same ground, the worker
   playing it unless its kill switch says the short one (caps.wheelsize).
   Its tables are baked like the short one's, and every copy the game keeps
   of them is checked here: built in blocks, never the whole map (~600 MB),
   but the two bakes do build it, once each (~1.5 min in all). */
console.log('the Wheel five times longer (v2.3.3315)');
{
  const fs = await import('node:fs');
  const { PLAN5, WHEEL_LONG, wheelSized, planFor, wheelPreview } = await import('../../public/tools/world/plan.js');
  const { wheelBlocks, BLOCK, overviewCells, planFingerprint } = await import('../../public/tools/world/core/worldblocks.js');
  const { planFeatures } = await import('../../public/tools/world/core/layout.js');
  const { decodePlaced } = await import('../../public/tools/world/core/placedfile.js');
  const { PLACED, PLACED5, PLACED_SETS } = await import('../../public/tools/world/core/placed.js');
  const { bakeWheelSpawnsFor, wheelSpawnsSource } = await import('./bake-wheel-spawns.mjs');
  const { bakeWheelWorld } = await import('./bake-wheel-world.mjs');
  const live = await import('../../server/src/wheelspawns.js');
  const short = await import('../../server/src/wheelspawns1.js');
  const { WHEEL_GEOM } = await import('../../src/data/zones.js');
  const { NML_CENTRES } = await import('../../src/data/noMansLandRings.js');
  const { wheelPreviewAddress } = await import('../../src/game/wheelSize.js');
  const W1 = wheelInfo(PLAN), W5 = wheelInfo(PLAN5);
  /* 1. the plan */
  ok(`every tier ${WHEEL_LONG} times as long, the hub, the spokes' width and the tiers' count as they were`,
    WHEEL_LONG === 5 && Math.abs(W5.tierLen - 5 * W1.tierLen) < 1e-9 && W5.hub === W1.hub && W5.half === W1.half && W5.tiers === W1.tiers
      && wheelSized(5) === PLAN5 && wheelSized(1) === PLAN && planFor('', 5) === PLAN5 && planFor('', 1) === PLAN,
    { tier: [W1.tierLen, W5.tierLen], hub: [W1.hub, W5.hub] });
  const F1 = planFeatures(PLAN), F5 = planFeatures(PLAN5);
  const g5 = gridInfo(PLAN5), D = (F5.bw - F1.bw) / 2;
  ok(`the frame grown ${g5.grow} squares a side to hold the tips (${F5.bw} cells across, ${F5.bw * F5.S * PLAN.worldPxPerArtPx} game px), the town at its middle`,
    g5.grow > 0 && F5.bw === F5.bh && Number.isInteger(D) && F5.nox === D && F5.noy === D, { bw: F5.bw, D, nox: F5.nox });
  /* 2. the previews stay the short Wheel's, and the page says so to the worker */
  const ADDR = ['', '?trial=wheel', '?bigtown', '?bigtown=1.5', '?x=1&bigtown=2', '?plaintown', '?placing=2', '?placing=3', '?bigtownx', '?placing=20', '?plaintownx', '?a=1&placing=2&b',
    '?stalltown', '?a=1&stalltown&b', '?stalltownx', '?xstalltown'];   /* v2.3.7060: + the stall town (card STL) */
  ok('the previews (?bigtown, ?plaintown, ?placing=2) are the short Wheel\'s at either size, and the page\'s copy of that rule is the plan\'s (src/game/wheelSize.js)',
    ADDR.every((a) => wheelPreview(a) === wheelPreviewAddress(a)) && ADDR.filter((a) => wheelPreview(a)).every((a) => planFor(a, 5).wheel.tierZones === 1)
      && ADDR.filter((a) => !wheelPreview(a)).every((a) => planFor(a, 5) === PLAN5),
    ADDR.map((a) => [a, wheelPreview(a), wheelPreviewAddress(a)]));
  /* 3. the town and the commons are the same ground, moved to the middle */
  const A = wheelBlocks(PLAN, {}), B = wheelBlocks(PLAN5, {});
  const at = (Wb, x, y) => { const b = Wb.ground(Math.floor(x / BLOCK), Math.floor(y / BLOCK)); const c = (y - b.y) * b.w + (x - b.x); return [b.mat[c], b.reg[c]]; };
  const townA = F1.regionIds.indexOf('town'), townB = F5.regionIds.indexOf('town');
  let tn = 0, tSw = 0, tReg = 0;
  const mid = F1.bw / 2, R = 140;
  for (let y = mid - R; y < mid + R; y++) for (let x = mid - R; x < mid + R; x++) {
    const [ma, ra] = at(A, x, y);
    if (ra !== townA) continue;
    const [mb, rb] = at(B, x + D, y + D);
    tn++;
    if (A.catalog().ids[ma] !== B.catalog().ids[mb]) tSw++;
    if (rb !== townB) tReg++;
  }
  ok(`the town is the same ground: all ${tn} of its cells the town, ${tn - tSw} the same picture (a river or a road bending a little sooner past it: ${tSw})`,
    tn > 15000 && tReg === 0 && tSw <= tn * 0.002, { tn, tSw, tReg });
  /* 4. the objects and the overview are baked for both, each its own files */
  const bk5 = bakeWheelWorld(PLAN5);
  const disk5 = (f) => fs.readFileSync(new URL(`../../public/world/placed5/${f}`, import.meta.url));
  ok(`the long Wheel's baked objects and map pictures are its plan's (if not: node tools/world/bake-wheel-world.mjs) -- ${bk5.n} objects, an overview pixel every ${bk5.cells} cells`,
    disk5('objects.bin').equals(bk5.bin) && disk5('overview.png').equals(bk5.ovPng) && disk5('lands.png').equals(bk5.landsPng)
      && PLACED5.v === bk5.v && PLACED5.n === bk5.n && PLACED5.cells === overviewCells(PLAN5) && overviewCells(PLAN5) === 16 && PLACED.cells === 4,
    { v: bk5.v, placed: PLACED5.v, n: bk5.n });
  ok('...each set read for its own plan only (the worker matches by fingerprint)',
    PLACED5.plan === planFingerprint(PLAN5) && PLACED.plan === planFingerprint(PLAN) && PLACED5.plan !== PLACED.plan
      && PLACED_SETS.length === 2 && PLACED_SETS.includes(PLACED5) && PLACED_SETS.includes(PLACED), {});
  const oa = decodePlaced(fs.readFileSync(new URL('../../public/world/placed/objects.bin', import.meta.url)));
  const ob = decodePlaced(disk5('objects.bin'));
  const S1 = F1.S * PLAN.worldPxPerArtPx, DG = D * S1, C1 = mid * S1;
  const key = (o, i, sh) => `${o.kinds[o.kind[i]]}|${o.piece[i]}|${o.flip[i]}|${Math.round(o.x[i] - sh)}|${Math.round(o.y[i] - sh)}`;
  const near = (o, sh) => { const out = new Set(); for (let i = 0; i < o.n; i++) if (Math.hypot(o.x[i] - sh - C1, o.y[i] - sh - C1) < 1800) out.add(key(o, i, sh)); return out; };
  const ka = near(oa, 0), kb = near(ob, DG);
  ok(`...and everything standing in BroTown stands where it stood, moved to the middle: ${ka.size} things within 1,800 px of the square, every building, lamp and barrel`,
    ka.size > 100 && ka.size === kb.size && [...ka].every((k) => kb.has(k)), { short: ka.size, long: kb.size });
  ok(`...and the long Wheel has its lands' worth: ${ob.n} things to the short one's ${oa.n}`, ob.n > 4 * oa.n, { long: ob.n, short: oa.n });
  /* v2.3.7040: neither Wheel's baked objects draw an oak on the safe ground
     (the town and the commons), and the long one's pines you cut there are
     the short one's, moved to the middle (card TRE) */
  {
    const safeOak = (o, sh) => { let k = 0; for (let i = 0; i < o.n; i++) if (o.kinds[o.kind[i]] === 'oak' && Math.hypot(o.x[i] - sh - C1, o.y[i] - sh - C1) < b5.safeR) k++; return k; };
    const L5 = live.WHEEL_NODES.commons, L1 = short.WHEEL_NODES.commons;
    /* the old oaks' pines: the tail after the commons' own picks (each Wheel picks its own six);
       within 1,800 px of the square, where the two Wheels' ground is the same (above), the same places */
    const tailOf = (L, sh) => { const out = []; for (let k = L.length - 1; k >= 0 && L[k][0] === 't' && L[k][3] === 1; k--) if (Math.hypot(L[k][1] - sh - C1, L[k][2] - sh - C1) < 1800) out.unshift(`${L[k][1] - sh}|${L[k][2] - sh}`); return out; };
    const p5 = tailOf(L5, DG), p1 = tailOf(L1, 0);
    ok(`no oak drawn on either Wheel's safe ground (long ${safeOak(ob, DG)}, short ${safeOak(oa, 0)}), and the ${p5.length} pines where the oaks stood within 1,800 px of the square are the same on both`,
      safeOak(ob, DG) === 0 && safeOak(oa, 0) === 0 && p5.length >= 8 && p5.join() === p1.join(), { long: p5.length, short: p1.length });
  }
  /* 5. both spawn tables are their plans' (the long one the live one) */
  const b5 = bakeWheelSpawnsFor(PLAN5, WHEEL_LONG);
  const live5 = fs.readFileSync(new URL('../../server/src/wheelspawns.js', import.meta.url), 'utf8');
  ok('the worker\'s live table is the long Wheel\'s plan\'s (if not: node tools/world/bake-wheel-spawns.mjs)', live5 === wheelSpawnsSource(b5, PLAN5) && live.WHEEL_LONG === 5 && short.WHEEL_LONG === 1);
  /* v2.3.7001: the live Wheel's dig mask, audited; and the page's copy of both is the bake's */
  await digAudit('the live Wheel', b5, PLAN5);
  {
    const { wheelDigSource, OUT_DIG } = await import('./bake-wheel-spawns.mjs');
    ok('the page\'s copy of both Wheels\' dig masks (src/data/wheelDig.js) is the bake\'s (if not: node tools/world/bake-wheel-spawns.mjs)',
      !!digShortBaked && fs.readFileSync(OUT_DIG, 'utf8') === wheelDigSource({ [WHEEL_LONG]: b5.dig, 1: digShortBaked }));
  }
  const HOMES = Object.keys(live.WHEEL_SPAWNS);
  ok('every stretch of every land has places for five times its six, spread out (the worker stands 30 a stretch)',
    HOMES.length === 8 && HOMES.every((h) => live.WHEEL_SPAWNS[h].points.length >= 30 && (live.WHEEL_SPAWNS[h].deeper || []).length === 7
      && live.WHEEL_SPAWNS[h].deeper.every((d) => d.points.length >= 30)),
    HOMES.map((h) => [h, live.WHEEL_SPAWNS[h].points.length, (live.WHEEL_SPAWNS[h].deeper || []).map((d) => d.points.length).join(',')]));
  /* every place on its own land and its own stretch, in the long Wheel's blocks */
  const cellG5 = F5.S * PLAN.worldPxPerArtPx, offL = [];
  const tierAt = (x, y) => { const bx = Math.floor(x / cellG5), by = Math.floor(y / cellG5); const b = B.ground(Math.floor(bx / BLOCK), Math.floor(by / BLOCK)); const c = (by - b.y) * b.w + (bx - b.x); return [F5.regionIds[b.reg[c]], b.tier[c]]; };
  for (const h of HOMES) {
    for (const p of live.WHEEL_SPAWNS[h].points.slice(0, 30)) { const [r, t] = tierAt(p[0], p[1]); if (r !== h || t !== 1) offL.push({ h, t: 1, r, tier: t }); }
    for (const d of live.WHEEL_SPAWNS[h].deeper) for (const p of d.points.slice(0, 30)) { const [r, t] = tierAt(p[0], p[1]); if (r !== h || t !== d.tier) offL.push({ h, t: d.tier, r, tier: t }); }
  }
  ok('...each of the 1,920 places the worker uses on its own land, on the very stretch it is for', offL.length === 0, offL.slice(0, 4));
  const nodes5 = Object.values(live.WHEEL_NODES).reduce((a, l) => a + l.length, 0), nodes1 = Object.values(short.WHEEL_NODES).reduce((a, l) => a + l.length, 0);
  ok(`...and the resources grow over the longer lands as thick as before (${nodes5} to the short Wheel's ${nodes1}; the commons the same)`,
    nodes5 > 4 * nodes1 && live.WHEEL_NODES.commons.length === short.WHEEL_NODES.commons.length, { nodes5, nodes1 });
  ok('...and the three dungeons\' mouths are on their lands at their own levels, further out',
    ['sky', 'hollows', 'thunder'].every((h) => live.WHEEL_DOORS[h] && short.WHEEL_DOORS[h] && live.WHEEL_DOORS[h].tier === short.WHEEL_DOORS[h].tier
      && live.WHEEL_DOORS[h].levels.join() === short.WHEEL_DOORS[h].levels.join() && tierAt(live.WHEEL_DOORS[h].at[0], live.WHEEL_DOORS[h].at[1])[0] === h), live.WHEEL_DOORS);
  /* v2.3.3540: and the starter dungeon's, the Goo Grotto -- the Verdant
     Wilds' landmark, on their first stretch (levels 1-5), on both Wheels --
     and EVERY mouth in view: no object's picture, nor any resource's, reaches
     into the box round it (placing.js MOUTH_CLEAR: the opening, its name over
     it, the ground in front), as the game draws them -- each object at its
     catalog size, each tree and rock by its tier's own picture */
  ok('...and the starter dungeon\'s mouth, the Goo Grotto, the Verdant Wilds\' landmark, on their first stretch (levels 1-5), on both Wheels',
    !!live.WHEEL_DOORS.verdant && !!short.WHEEL_DOORS.verdant && live.WHEEL_DOORS.verdant.name === 'the Goo Grotto'
      && live.WHEEL_DOORS.verdant.levels.join() === '1,5' && short.WHEEL_DOORS.verdant.levels.join() === '1,5'
      && tierAt(live.WHEEL_DOORS.verdant.at[0], live.WHEEL_DOORS.verdant.at[1]).join() === 'verdant,1'
      && PLAN5.roads.some((r) => r.id === 'verdant-landmark-path'), { live: live.WHEEL_DOORS.verdant, short: short.WHEEL_DOORS.verdant });
  {
    const { MOUTH_CLEAR } = await import('../../public/tools/world/core/placing.js');
    const { objectCatalog } = await import('../../public/tools/objects/catalog.js');
    const { treeGeom } = await import('../../src/game/tierTrees.js');
    const { oreGeom } = await import('../../src/game/tierOre.js');
    const byId = Object.fromEntries(objectCatalog().map((e) => [e.id, e]));
    const hidden = [];
    for (const [name, T, O] of [['long', live, ob], ['short', short, oa]]) {
      for (const [id, d] of Object.entries(T.WHEEL_DOORS)) {
        const x0 = d.at[0] + MOUTH_CLEAR.left, x1 = d.at[0] + MOUTH_CLEAR.right, y0 = d.at[1] + MOUTH_CLEAR.top, y1 = d.at[1] + MOUTH_CLEAR.bottom;
        const over = (l, r, t, b) => l < x1 && r > x0 && t < y1 && b > y0;
        for (let i = 0; i < O.n; i++) {
          const e = byId[O.kinds[O.kind[i]]];
          if (!e || Math.abs(O.x[i] - d.at[0]) > 900 || Math.abs(O.y[i] - d.at[1]) > 900) continue;
          const h = e.fit === 'w' ? e.size / (e.ar || 1) : e.size, w = e.fit === 'w' ? e.size : e.size * (e.ar || 1);
          if (over(O.x[i] - w / 2, O.x[i] + w / 2, O.y[i] - h, O.y[i])) hidden.push({ wheel: name, door: id, object: e.id, at: [O.x[i], O.y[i]] });
        }
        for (const list of Object.values(T.WHEEL_NODES)) for (const [k, x, y, lvl] of list) {
          if (k === 'f' || Math.abs(x - d.at[0]) > 900 || Math.abs(y - d.at[1]) > 900) continue;
          const g = k === 'o' ? oreGeom({ x, y, gatherLvl: lvl }) : treeGeom({ x, y, gatherLvl: lvl });
          if (over(g.left, g.right, g.top, g.footY)) hidden.push({ wheel: name, door: id, node: k, at: [x, y] });
        }
      }
    }
    ok(`...and every dungeon's mouth in view on both Wheels (${Object.keys(live.WHEEL_DOORS).join(', ')}): no object's or resource's picture over its opening, its name or the ground in front (MOUTH_CLEAR)`,
      Object.keys(live.WHEEL_DOORS).length === 4 && hidden.length === 0, hidden.slice(0, 6));
  }
  /* 5b. v2.3.3401: every fishing seat of both tables out of the water as the
     game DRAWS it -- each piece composed as the ground worker lays it (its
     blocks' window, composeGround at its scale, no pictures: the pictures
     only colour the shore) and read where its `under` reads (ground-worker.js
     underOf): the spot and its school's middle in water, the angler's boots
     dry, fewer than SWIM_IN of a swimmer's five looks wet.  The bake asks it
     of a small rectangle round the points (bake-wheel-spawns.mjs
     drawnWaterOf); this of whole pieces, as the phone gets them -- and
     mp-wheelseats read the same on a phone at every look of 111 seats.  And
     the bake's copy of a piece's size and its `under` step is the worker's. */
  {
    const { PIECE_ART, UNDER_ART, NODE_RULES } = await import('./bake-wheel-spawns.mjs');
    const { SWIM_PROBES, SWIM_IN } = await import('../../src/game/wheelSwim.js');
    const { PIECE_MARGIN } = await import('../../public/tools/world/core/worldblocks.js');
    const wsrc = fs.readFileSync(new URL('../../public/tools/world/core/ground-worker.js', import.meta.url), 'utf8');
    const num = (re) => { const m = wsrc.match(re); return m ? Number(m[1]) : NaN; };
    const CHUNK = num(/^const CHUNK = (\d+);/m), UNDER = num(/^const UNDER = (\d+);/m), APRON = num(/^const APRON = (\d+);/m);
    ok('the bake reads the drawn ground where the worker samples its pieces (bake-wheel-spawns.mjs PIECE_ART, UNDER_ART are ground-worker.js CHUNK, UNDER)',
      CHUNK === PIECE_ART && UNDER === UNDER_ART && APRON > 0, { CHUNK, UNDER, APRON, PIECE_ART, UNDER_ART });
    const seatsOf = (P, Bk, T) => {
      const F = Bk.features, K = Math.round(P.worldPxPerArtPx / PIXEL.gamePxPerArtPx), cs = CHUNK * P.worldPxPerArtPx, n = CHUNK / UNDER;
      const cache = new Map();
      let water = -1;
      const under = (i, j) => {
        const key = i + ',' + j;
        if (cache.has(key)) return cache.get(key);
        const rect = { x: F.x0 + i * CHUNK - APRON, y: F.y0 + j * CHUNK - APRON, w: CHUNK + 2 * APRON, h: CHUNK + 2 * APRON };
        const cx = Math.floor((rect.x - F.x0) / F.S), cy = Math.floor((rect.y - F.y0) / F.S);
        const cw = Math.ceil((rect.x + rect.w - F.x0) / F.S) - cx, ch = Math.ceil((rect.y + rect.h - F.y0) / F.S) - cy;
        const { bp: wb, mm: wm } = Bk.window({ x: cx - PIECE_MARGIN, y: cy - PIECE_MARGIN, w: cw + 2 * PIECE_MARGIN, h: ch + 2 * PIECE_MARGIN });
        water = wm.water;
        const out = composeGround(P, wb, wm, rect, {}, { scale: K });
        const a = APRON * K, h = (UNDER * K) >> 1, u8 = new Uint8Array(n * n);
        for (let v = 0; v < n; v++) { const row = (a + v * UNDER * K + h) * out.w + a + h; for (let u = 0; u < n; u++) u8[v * n + u] = out.mat[row + u * UNDER * K]; }
        cache.set(key, u8);
        return u8;
      };
      const wet = (x, y) => {
        const i = Math.floor(x / cs), j = Math.floor(y / cs), g = under(i, j);
        const u = Math.min(n - 1, Math.max(0, Math.floor(((x - i * cs) / cs) * n))), v = Math.min(n - 1, Math.max(0, Math.floor(((y - j * cs) / cs) * n)));
        return g[v * n + u] === water;
      };
      const [dx0, dy0] = NODE_RULES.fishSeat, bad = [];
      let seats = 0;
      for (const [area, list] of Object.entries(T.WHEEL_NODES)) list.forEach((p, k) => {
        if (p[0] !== 'f') return;
        seats++;
        const sx = p[1] + dx0, sy = p[2] + dy0, looks = SWIM_PROBES.map(([dx, dy]) => wet(sx + dx, sy + dy));
        const nWet = looks.filter(Boolean).length;
        if (looks[0] || nWet >= SWIM_IN || !wet(p[1], p[2]) || !wet(p[1] - 30, p[2])) bad.push({ id: 'wn-' + area + '-' + k, nWet, boots: looks[0] ? 'wet' : 'dry' });
      });
      return { seats, bad };
    };
    const s5 = seatsOf(PLAN5, B, live), s1 = seatsOf(PLAN, A, short);
    ok(`...and every fishing seat of both Wheels is out of the water as the game draws it (${s5.seats} on the live Wheel, ${s1.seats} on the short one): the spot and its school in water, the angler's boots dry and fewer than ${SWIM_IN} of a swimmer's ${SWIM_PROBES.length} looks wet -- before v2.3.3401 the live table had 7 with the boots in the water`,
      s5.seats > 200 && s1.seats > 40 && s5.bad.length === 0 && s1.bad.length === 0, { long: s5.bad.slice(0, 4), short: s1.bad.slice(0, 4) });
  }
  /* 6. every copy the game keeps of either Wheel */
  /* v2.3.5037: READ, not imported.  worldTrial.js reaches the renderer as it loads (wheelMonsterArt.js ->
     ... -> combatHelpers.js -> entityRenderer.js, whose ColorMatrixFilter wants a document), so node stopped
     here and the 33 checks after it never ran (red on main, the test's: docs/plan/census/red.md).  The table is
     a literal of numbers: its text is the table. */
  const WHEELS = (0, eval)('(' + /export const WHEELS = (\{[\s\S]*?\n\});/.exec(fs.readFileSync(new URL('../../src/game/worldTrial.js', import.meta.url), 'utf8'))[1] + ')');
  const geomOk = (G, T) => G.w * 32 === T.WHEEL_WORLD[0] && G.h * 32 === T.WHEEL_WORLD[1] && G.safeR === T.WHEEL_SAFE_R
    && Object.keys(T.WHEEL_SPAWNS).every((h) => G.lands[h] && G.lands[h][0] === T.WHEEL_SPAWNS[h].anchor[0] && G.lands[h][1] === T.WHEEL_SPAWNS[h].anchor[1]);
  ok('the game\'s copies of each Wheel are its table\'s: its size, its safe ground and its lands\' middles (src/data/zones.js WHEEL_GEOM)',
    geomOk(WHEEL_GEOM[1], short) && geomOk(WHEEL_GEOM[5], live), { 1: WHEEL_GEOM[1], 5: WHEEL_GEOM[5] });
  /* v2.3.3320: where each land's monsters begin, the long Wheel's quest road's end (questRoute.js) */
  const firstOk = WHEEL_GEOM[5].firstR && Object.keys(live.WHEEL_SPAWNS).every((h) => WHEEL_GEOM[5].firstR[h] === live.WHEEL_SPAWNS[h].band[0]
    && live.WHEEL_SPAWNS[h].points.every((p) => Math.hypot(p[0] - live.WHEEL_CENTRE[0], p[1] - live.WHEEL_CENTRE[1]) >= WHEEL_GEOM[5].firstR[h]))
    && Object.keys(WHEEL_GEOM[5].firstR).length === Object.keys(live.WHEEL_SPAWNS).length;
  ok('...and on the long one how far out each land\'s monsters begin, its first stretch\'s inner edge, none nearer (WHEEL_GEOM[5].firstR; the short one has none)',
    !!firstOk && !WHEEL_GEOM[1].firstR, { firstR: WHEEL_GEOM[5].firstR });
  const arrivalOf = (P, F) => { const g0 = gridInfo(P); return { x: Math.round((g0.cx - F.x0) * P.worldPxPerArtPx), y: Math.round((g0.cy + 0.25 * g0.P - F.y0) * P.worldPxPerArtPx) }; };
  const a1 = arrivalOf(PLAN, F1), a5 = arrivalOf(PLAN5, F5);
  ok('...its size and the way in by the town square (src/game/worldTrial.js WHEELS, as the ground worker reports them)',
    WHEELS[1].worldW === F1.bw * S1 && WHEELS[5].worldW === F5.bw * S1 && WHEELS[1].worldH === F1.bh * S1 && WHEELS[5].worldH === F5.bh * S1
      && WHEELS[1].arrival.x === a1.x && WHEELS[1].arrival.y === a1.y && WHEELS[5].arrival.x === a5.x && WHEELS[5].arrival.y === a5.y,
    { WHEELS, a1, a5 });
  ok('...and No man\'s land\'s middle (src/data/noMansLandRings.js NML_CENTRES)',
    NML_CENTRES[1].join() === short.WHEEL_CENTRE.join() && NML_CENTRES[5].join() === live.WHEEL_CENTRE.join(), NML_CENTRES);
}

/* ── v2.3.3409: the objects' sizes are read at their picture's number ── */
{
  /* Since v2.3.3315 the Wheel's object index keeps each picture's page,
     frame, size, anchor, reach and scale once a PIECE (wheelObjects.js, "Read
     as ix.w[ix.pk[i]]"), and an object only its piece's number.  Read at the
     object's own number they are some other picture's: the building fire
     (buildingFire.js) sized every fire so, the Hotel's by a 40 px picture. */
  console.log('the objects\' sizes read at their picture\'s number');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = new URL('../../src/', import.meta.url).pathname;
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|jsx|mjs)$/.test(e.name)) files.push(p);
    }
  };
  walk(root);
  const READ = /\bix\.(w|h|ax|reach|scl|page|frame)\[/g;
  const bad = [];
  let reads = 0;
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, n) => {
      for (const m of line.matchAll(READ)) {
        reads++;
        /* the piece's number: ix.pk[...], or a `pk` read from it */
        if (!/^\s*(?:ix\.)?pk\b/.test(line.slice(m.index + m[0].length))) bad.push(path.relative(root, f) + ':' + (n + 1));
      }
    });
  }
  ok(`every read of the object index's per-picture sizes goes through the object's piece number, ix.pk (${reads} reads in src/)`,
    reads >= 10 && bad.length === 0, bad);
}

/* ── v2.3.3994: the lagoon islet and its rises (plan.js `islets`, `rises`;
   core/rises.js) ──
   The owner: "Make a portion of the game that you need to swim in ... and
   also a portion of the game that you need to climb ... and double jump to
   get to the next part."  An islet off the Water Caves' coast, reached only
   by swimming its shallows, touching no pass and no other spoke, nothing
   placed on it but its rises (docs/ELEVATION-PLAN.md). */
console.log('the lagoon islet (v2.3.3994)');
{
  const fs = await import('node:fs');
  const { PLAN5 } = await import('../../public/tools/world/plan.js');
  const { planFeatures } = await import('../../public/tools/world/core/layout.js');
  const { swimBits } = await import('../../public/tools/world/core/ground.js');
  const { riseLayout, riseMessage, risePaint, RISE_PALETTE, RISE_KIND, RISE_SHUT } = await import('../../public/tools/world/core/rises.js');
  const { decodePlaced } = await import('../../public/tools/world/core/placedfile.js');
  const { tierAt } = await import('../../public/tools/world/core/wheel.js');
  const F1 = planFeatures(PLAN), F5 = planFeatures(PLAN5);
  ok('the short Wheel has no islet (no room between its spokes at tiers 2-3) and its plan has no rises laid', F1.islets.length === 0 && riseLayout(PLAN) === null);
  const I = F5.islets[0];
  ok('the long Wheel has the Lagoon Islet, the Water Caves\' land, on the spoke\'s east side', F5.islets.length === 1 && I && I.id === 'lagoon-islet' && I.region === 'tidal' && I.xdir === 1, I);
  const M = 40;
  const rect = { x: I.x0 - M, y: I.y0 - M, w: I.x1 - I.x0 + 2 * M, h: I.y1 - I.y0 + 2 * M };
  const bp = buildBlueprint(PLAN5, rect), mm = materialMap(PLAN5, bp);
  const wk = walkBits(bp, mm), sw = swimBits(bp, mm, (PLAN5.seed | 0) + 900, wk);
  const N = bp.w * bp.h, bit = (a, i) => (a[i >> 3] >> (i & 7)) & 1;
  const tidal = bp.regionIds.indexOf('tidal');
  const isl = (i) => F5.onIslet(rect.x + (i % bp.w), rect.y + ((i / bp.w) | 0));
  let nIsl = 0, allTidal = true, allGround = true, mats = new Set();
  for (let i = 0; i < N; i++) if (isl(i)) { nIsl++; if (bp.reg[i] !== tidal) allTidal = false; if (bp.cls[i] !== C.ground) allGround = false; mats.add(mm.ids[mm.mat[i]]); }
  ok(`its ${nIsl} cells are plain ground of the Water Caves, drawn in its own first stage's sand (never a pass's border land), nothing of pass 2 on them`,
    nIsl > 300 && allTidal && allGround && mats.size === 1 && mats.has('tidal-1'), { nIsl, mats: [...mats] });
  const W5 = wheelInfo(PLAN5), g5 = gridInfo(PLAN5);
  const midR = Math.hypot(((I.cx * F5.S + F5.x0) - g5.cx) / g5.P, ((I.cy * F5.S + F5.y0) - g5.cy) / g5.P);
  ok(`in tier 2 (levels 6-10) of the long Wheel (its middle at tier ${tierAt(W5, midR)})`, tierAt(W5, midR) === 2, { midR });
  /* reached ONLY by swimming: over walkable cells alone the islet reaches no
     other land; over walkable and swimmable ones, the spoke's own */
  const flood = (pass) => {
    const seen = new Uint8Array(N), q = [];
    for (let i = 0; i < N; i++) if (isl(i) && !bit(wk, i)) { seen[i] = 1; q.push(i); }
    while (q.length) {
      const i = q.pop(), x = i % bp.w, y = (i / bp.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= bp.w || Y >= bp.h) continue;
        const j = Y * bp.w + X;
        if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
      }
    }
    return seen;
  };
  const walkOnly = flood((j) => !bit(wk, j));
  let walkOut = 0;
  for (let i = 0; i < N; i++) if (walkOnly[i] && !isl(i)) walkOut++;
  const swimToo = flood((j) => !bit(wk, j) || bit(sw, j));
  let reachedLand = 0, otherLand = 0;
  for (let i = 0; i < N; i++) if (swimToo[i] && !isl(i) && bp.cls[i] !== C.ocean && !bit(wk, i)) { reachedLand++; if (bp.reg[i] !== tidal) otherLand++; }
  ok(`you cannot walk to it (its walkable ground reaches ${walkOut} cells off it), but you can swim to it from the Water Caves (${reachedLand} cells of its land reached through the shallows, none of another land)`,
    walkOut === 0 && reachedLand > 1000 && otherLand === 0, { walkOut, reachedLand, otherLand });
  /* ...and no other spoke, pass or land within the shallows' reach of it */
  let nearest = Infinity;
  const R2 = 110;
  for (let by = I.y0 - R2; by < I.y1 + R2; by += 1) for (let bx = I.x0 - R2; bx < I.x1 + R2; bx += 1) {
    const v = F5.pass1Point(bx, by), c = v & 31, rg = (v >> 5) & 31;
    if (c === C.ocean || c === C.anchor || rg === F5.R.tidal) continue;
    const dx = bx < I.x0 ? I.x0 - bx : bx >= I.x1 ? bx - I.x1 + 1 : 0, dy = by < I.y0 ? I.y0 - by : by >= I.y1 ? by - I.y1 + 1 : 0;
    nearest = Math.min(nearest, Math.hypot(dx, dy));
  }
  const passes = F5.pois.filter((p) => p.kind === 'pass');
  const nearPass = Math.min(...passes.map((p) => Math.hypot(p.x / F5.S - F5.x0 / F5.S - I.cx, p.y / F5.S - F5.y0 / F5.S - I.cy) - p.r / F5.S));
  ok(`no other land within ${R2} cells of it (nearest: ${nearest === Infinity ? 'none' : nearest.toFixed(0)}), nor a pass (the nearest's edge ${nearPass.toFixed(0)} cells off): a dead end that skips no gate`,
    nearest > 2 * 8 + 10 && nearPass > 60, { nearest, nearPass });
  /* nothing placed, standing or growing on it */
  const ob = decodePlaced(fs.readFileSync(new URL('../../public/world/placed5/objects.bin', import.meta.url)));
  const cg = F5.S * PLAN5.worldPxPerArtPx, k = I.keepOut;
  const inKeep = (x, y) => x >= (I.x0 - k) * cg && x < (I.x1 + k) * cg && y >= (I.y0 - k) * cg && y < (I.y1 + k) * cg;
  let objs = 0;
  for (let i = 0; i < ob.n; i++) if (inKeep(ob.x[i], ob.y[i])) objs++;
  const live = await import('../../server/src/wheelspawns.js');
  const pts = [];
  for (const h of Object.keys(live.WHEEL_SPAWNS)) {
    const L = live.WHEEL_SPAWNS[h];
    for (const p of L.points || []) pts.push(p);
    for (const d of L.deeper || []) for (const p of d.points || []) pts.push(p);
  }
  const nodes = [];
  for (const h of Object.keys(live.WHEEL_NODES || {})) for (const nd of live.WHEEL_NODES[h] || []) nodes.push(nd);
  const mons = pts.filter((p) => inKeep(p[0], p[1])).length;
  const nds = nodes.filter((nd) => Array.isArray(nd) && inKeep(nd[1], nd[2])).length;
  ok(`nothing is placed on it or within ${k} cells: no object (of ${ob.n}), no monster's place (of ${pts.length}), no vein, tree or fishing spot (of ${nodes.length})`,
    objs === 0 && mons === 0 && nds === 0 && pts.length > 1000 && nodes.length > 100, { objs, mons, nds });
  /* the rises on it */
  const L = riseLayout(PLAN5), msg = riseMessage(PLAN5);
  const [T, Lg] = L ? L.list : [];
  ok('two rises: the terrace (a 72 px face, vines down it) and the ledge on its top (a 144 px face, the chest on it)',
    L && L.list.length === 4 /* v2.3.4456: the Town Bluff's two follow, so these keep k 0 and 1 */ && T.id === 'lagoon-terrace' && T.h === 72 && T.climb && !T.chest && Lg.id === 'lagoon-ledge' && Lg.h === 144 && Lg.chest && !Lg.climb
    && Lg.x0 > T.x0 && Lg.x1 < T.x1 && Lg.y1 <= T.faceY0, L && L.list);
  let onLand = true;
  /* v2.3.4456: the ISLET's rises' cells (k 0 and 1); the Town Bluff's stand on the commons */
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) { const v = L.cells[(y - L.y0) * L.w + x - L.x0]; if (v && ((v >> 3) - 1) < 2 && !F5.onIslet(x, y)) onLand = false; }
  const kindAt = (x, y) => { const v = L.cells[(y - L.y0) * L.w + x - L.x0]; return v ? v & 7 : -1; };
  const sx = T.climb.x0;
  ok('every rise cell is on the islet\'s land, with the vines\' foot and a beach below the terrace\'s face',
    onLand && F5.onIslet(sx, T.y1) && F5.onIslet(sx, T.y1 + 2) && kindAt(sx, T.y1) === -1);
  ok('a rise is its face (south rows), its rim (the other edges), its top; the vines through the terrace\'s face; the chest on the ledge\'s top; the ledge stands on the terrace',
    kindAt(T.x0 + 1, T.y1 - 1) === RISE_KIND.face && kindAt(sx, T.faceY0) === RISE_KIND.climb && kindAt(T.x0, T.y0 + 3) === RISE_KIND.rim && kindAt(T.x1 - 1, T.y0 + 3) === RISE_KIND.rim
      && kindAt(T.x0 + 2, T.faceY0 - 1) === RISE_KIND.top && kindAt(Lg.chest.x0, Lg.chest.y0) === RISE_KIND.chest && kindAt(Lg.x0 + 1, Lg.y1 - 1) === RISE_KIND.face
      && kindAt(Lg.x0 + 2, Lg.y1) === RISE_KIND.top && kindAt(Lg.x0 + 2, Lg.y0 + 1) === RISE_KIND.top && ((L.cells[(Lg.y1 - 1 - L.y0) * L.w + Lg.x0 + 1 - L.x0] >> 3) === 2));
  ok('the game is sent them in game px, a cell 24 (riseMessage)', msg && msg.cell === 24 && msg.list[1].face.y1 - msg.list[1].face.y0 === 144 && msg.list[0].climb.x1 - msg.list[0].climb.x0 === 48
    && msg.cells.length === L.w * L.h, msg && msg.list);
  /* the face picture: its own palette (well under 256), the same pixel in two pieces */
  const K = 3, X0 = F5.x0 + (T.x0 - 2) * F5.S, Y0 = F5.y0 + (Lg.y0 - 2) * F5.S;
  const ow = (T.x1 - T.x0 + 4) * F5.S * K, oh = (T.y1 - Lg.y0 + 6) * F5.S * K;
  const buf = new Uint8ClampedArray(ow * oh * 4);
  const painted = risePaint(PLAN5, buf, ow, oh, X0, Y0, K);
  const pal = new Set();
  for (const k2 of Object.keys(RISE_PALETTE)) { const v = RISE_PALETTE[k2]; for (const c of (Array.isArray(v[0]) ? v : [v])) pal.add(c.join()); }
  const used = new Set();
  for (let i = 0; i < buf.length; i += 4) if (buf[i + 3]) used.add(`${buf[i]},${buf[i + 1]},${buf[i + 2]}`);
  const off = [...used].filter((c) => !pal.has(c));
  /* a second piece, offset by an odd number of art px, over the same ground */
  const ox = 37, oy = 53, ow2 = ow - ox * K, oh2 = oh - oy * K;
  const buf2 = new Uint8ClampedArray(ow2 * oh2 * 4);
  risePaint(PLAN5, buf2, ow2, oh2, X0 + ox, Y0 + oy, K);
  let diff = 0;
  for (let y = 0; y < oh2; y++) for (let x = 0; x < ow2; x++) {
    const a = ((y + oy * K) * ow + x + ox * K) * 4, b = (y * ow2 + x) * 4;
    if (buf[a] !== buf2[b] || buf[a + 1] !== buf2[b + 1] || buf[a + 2] !== buf2[b + 2] || buf[a + 3] !== buf2[b + 3]) diff++;
  }
  ok(`the faces, rims, vines and chest are drawn in ${used.size} colours, all the rises' own (${pal.size}: a piece stays far under 256), and every pixel the same in two pieces laid apart`,
    painted > 50000 && off.length === 0 && pal.size <= 60 /* v2.3.4462: + a hill's colours (v2.3.4483: boulders, grass, its edge, shade) */ && used.size >= 20 && diff === 0, { off: off.slice(0, 5), diff });
  const gw = fs.readFileSync(new URL('../../public/tools/world/core/ground-worker.js', import.meta.url), 'utf8');
  ok('...laid and sent by the ground worker for everyone (v2.3.4453), unless the address says climb=0',
    /climb: climbOn\(search\)/.test(gw) && /rises: W\.climb \? riseMessage\(PLAN\) : null/.test(gw) && /if \(W\.climb\) risePaint\(/.test(gw)
    && /return !\/\(\^\|\[\?&\]\)climb=\(0\|off\|false\)\(&\|\$\)\/\.test\(search \|\| ''\);/.test(gw));
  /* v2.3.4453: the worker's own table of the rises (server/src/wheelfaces.js) is the plan's, to the
     byte -- the chest's prize is paid by its boxes (server/src/risechest.js) */
  {
    const { wheelFacesSource, OUT_FACES } = await import('./bake-wheel-spawns.mjs');
    const { WHEEL_LONG: _WL } = await import('../../public/tools/world/plan.js');
    const onDisk = fs.existsSync(OUT_FACES) ? fs.readFileSync(OUT_FACES, 'utf8') : '';
    ok('the worker\'s table of the rises (server/src/wheelfaces.js) matches the plan: run node tools/world/bake-wheel-spawns.mjs if not', onDisk === wheelFacesSource(PLAN5, _WL));
    const m5 = riseMessage(PLAN5);
    const led = m5.list.find((r) => r.chest);
    ok('...and each chest is on a rise that needs the flip (taller than a plain jump clears): the Lagoon Ledge\'s, and the Town Bluff\'s (v2.3.4456)', !!led && led.id === 'lagoon-ledge' && m5.list.filter((r) => r.chest).every((r) => r.h > 85) && m5.list.filter((r) => r.chest).map((r) => r.id).join() === 'lagoon-ledge,bluff-ledge', m5.list.map((r) => r.id));
    /* v2.3.4456: THE TOWN BLUFF -- on the commons' own ground, inside the safe ground, kept clear by the placing */
    {
      const BT = L.list.find((r) => r.id === 'bluff-terrace'), BL = L.list.find((r) => r.id === 'bluff-ledge');
      const { islBoxes } = await import('../../public/tools/world/core/placing.js');
      const keep = islBoxes(PLAN5, { ox: 0, oy: 0 }).find((b) => b.id === 'bluff-terrace');
      ok('the Town Bluff: a terrace with a ramp (v2.3.4483: was vines) and on it a ledge with a chest, listed after the islet\'s, the long Wheel only, its ground kept clear (its box, 3 cells round it, 2 more to the south)',
        !!BT && !!BL && BT.k === 2 && BL.k === 3 && BT.look === 'hill' && BL.look === 'hill' && !BT.islet && BT.h === 72 && !BT.climb && !!BT.ramp && BL.h === 144 && !!BL.chest
        && BL.x0 > BT.x0 && BL.x1 < BT.x1 && BL.y1 <= BT.faceY0 && riseLayout(PLAN) === null
        && !!keep && keep.x0 === BT.x0 - 3 && keep.y0 === BT.y0 - 3 && keep.x1 === BT.x1 + 3 && keep.y1 === BT.y1 + 5, { BT: BT && [BT.x0, BT.y0, BT.x1, BT.y1], keep });
      /* v2.3.4483: the ramp's cells are their own kind, which the walk grid leaves open; the back corners are rim on the diagonal */
      const kAt = (x, y) => L.cells[(y - L.y0) * L.w + (x - L.x0)] & 7;
      const CL = await import('../../src/game/climb.js');
      const mr = msg.list.find((r) => r.id === 'bluff-terrace');
      ok('its ramp is a strip of its face, a kind of its own that shuts nothing (the game walks it: no drop back, no rescue), and its back corners are cut on the diagonal',
        kAt(BT.ramp.x0, BT.faceY0) === RISE_KIND.ramp && kAt(BT.ramp.x1 - 1, BT.y1 - 1) === RISE_KIND.ramp && kAt(BT.ramp.x0 - 1, BT.faceY0) === RISE_KIND.face && kAt(BT.ramp.x1, BT.faceY0) === RISE_KIND.face
        && RISE_SHUT[RISE_KIND.ramp] === false && CL.KIND_NAMES[RISE_KIND.ramp] === 'ramp' && !CL.riseShuts('ramp')
        && mr.ramp.y0 === mr.face.y0 && mr.ramp.y1 === mr.face.y1 && CL.onRamp(mr, (mr.ramp.x0 + mr.ramp.x1) / 2, (mr.face.y0 + mr.face.y1) / 2) && !CL.onRamp(mr, mr.ramp.x0 - 1, (mr.face.y0 + mr.face.y1) / 2)
        && CL.faceLanding(mr, 'N', false, (mr.ramp.x0 + mr.ramp.x1) / 2, (mr.face.y0 + mr.face.y1) / 2) === 'clear' && CL.faceLanding(mr, 'N', false, mr.face.x0 + 30, (mr.face.y0 + mr.face.y1) / 2) === 'back'
        && BT.round === 3 && kAt(BT.x0 + 1, BT.y0 + 1) === RISE_KIND.rim && kAt(BT.x0 + 2, BT.y0 + 1) === RISE_KIND.rim && kAt(BT.x1 - 2, BT.y0 + 2) === RISE_KIND.rim && kAt(BT.x0 + 2, BT.y0 + 2) === RISE_KIND.top);
    }
  }
}

/* ── v2.3.3994: climbing, and jumping up a face (src/game/climb.js) ──
   The rules, on the real rises: the vines climbed up and down only; a face
   crossed going north by a jump high enough, judged where it comes down --
   the terrace's 72 px by a sprinting jump, the ledge's 144 px only by the
   flip, a miss dropping you back; down off a top with a jump south. */
console.log('climbing (v2.3.3994)');
{
  const { PLAN5 } = await import('../../public/tools/world/plan.js');
  const { riseMessage } = await import('../../public/tools/world/core/rises.js');
  const CL = await import('../../src/game/climb.js');
  const J = await import('../../src/game/jump.js');
  const R = riseMessage(PLAN5);
  const [T, Lg] = R.list, h = CL.FEET_HS;
  const midX = (T.climb.x0 + T.climb.x1) / 2;
  ok('a cell\'s kind at a point: the terrace\'s face, its vines, its rim, its top; the ledge\'s face and chest; nothing off them',
    CL.riseCellAt(R, T.face.x0 + 5, T.face.y1 - 5).kind === 'face' && CL.riseCellAt(R, midX, T.face.y0 + 30).kind === 'climb'
      && CL.riseCellAt(R, T.box.x0 + 3, T.box.y0 + 100).kind === 'rim' && CL.riseCellAt(R, T.box.x0 + 40, T.face.y0 - 10).kind === 'top'
      && CL.riseCellAt(R, Lg.face.x0 + 30, Lg.face.y0 + 60).r.id === 'lagoon-ledge' && CL.riseCellAt(R, Lg.chest.x0 + 5, Lg.chest.y0 + 5).kind === 'chest'
      && CL.riseCellAt(R, T.box.x0 - 30, T.box.y0) === null && CL.riseShuts('face') && CL.riseShuts('rim') && CL.riseShuts('climb') && CL.riseShuts('chest') && !CL.riseShuts('top'));
  const foot = T.face.y1 + h + 1;
  ok('at the vines\' foot pushing north (or their top pushing south) a climb starts; not pushing sideways, nor off the strip, nor at a bare face',
    CL.climbStartAt(R, midX, foot, 0, -1) === T && CL.climbStartAt(R, midX - 20, foot, 0.2, -0.9) === T
      && CL.climbStartAt(R, midX, foot, 1, -0.5) === null && CL.climbStartAt(R, midX, foot, 0, 1) === null
      && CL.climbStartAt(R, midX, T.face.y0 - h - 1, 0, 1) === T && CL.climbStartAt(R, midX, T.face.y0 - h - 1, 0, -1) === null
      && CL.climbStartAt(R, T.climb.x1 + 2, foot, 0, -1) === null && CL.climbStartAt(R, T.face.x0 + 30, foot, 0, -1) === null);
  ok('climbing is straight up or down, at 0.4 of the walk; out at the top on it, out at the foot off it',
    CL.CLIMB_MULT === 0.4 && CL.climbWay(-1) === -1 && CL.climbWay(0.9) === 1 && CL.climbWay(0.1) === 0
      && CL.climbOut(T, T.face.y0 - h) === 'top' && CL.climbOut(T, T.face.y1 + h) === 'foot' && CL.climbOut(T, (T.face.y0 + T.face.y1) / 2) === null);
  const seq = []; for (let d = 0; d < CL.CLIMB_PX * CL.CLIMB_FRAMES.length * 2; d += CL.CLIMB_PX) seq.push(CL.climbFrame(d, 23));
  ok('the climb is drawn in the jog\'s own back-facing frames (north, 23 of them), one every CLIMB_PX px climbed, the cycle repeating',
    seq.every((f) => f >= 0 && f < 23) && new Set(seq).size === CL.CLIMB_FRAMES.length && seq[0] === seq[CL.CLIMB_FRAMES.length] && CL.climbFrame(0, 23) === CL.climbFrame(CL.CLIMB_PX - 0.1, 23));
  /* a jump at the foot going north: entered once high enough; not sideways, not low */
  const t0 = 1000, j = { t0, dur: J.JUMP_MS, peak: J.JUMP_PEAK };
  const low = t0 + 10, high = t0 + J.JUMP_MS / 2;
  ok('a jump enters a face going north once high enough (the low props\' own threshold), never sideways or still low; going south off its top it drops',
    CL.faceEntry(T, j, high, midX, foot, 0, -2) === 'N' && CL.faceEntry(T, j, low, midX, foot, 0, -2) === null && CL.faceEntry(T, j, high, midX, foot, 2, -0.3) === null
      && CL.faceEntry(T, j, high, midX, T.face.y0 - h, 0, 2) === 'S' && CL.faceEntry(T, j, high, midX, T.face.y0 - h, 0, -2) === null && CL.faceEntry(T, null, high, midX, foot, 0, -2) === null);
  ok('judged where it comes down: on the terrace\'s top, up; in its face, back; the ledge\'s top without a flip, back, with one, up; down, to the foot',
    CL.faceLanding(T, 'N', false, midX, T.face.y0 - h - 1) === 'top' && CL.faceLanding(T, 'N', false, midX, T.face.y0 + 10) === 'back'
      && CL.faceLanding(Lg, 'N', false, Lg.face.x0 + 50, Lg.face.y0 - h - 1) === 'back' && CL.faceLanding(Lg, 'N', true, Lg.face.x0 + 50, Lg.face.y0 - h - 1) === 'top'
      && CL.faceLanding(Lg, 'S', false, Lg.face.x0 + 50, Lg.face.y0 + 30) === 'foot' && CL.faceLanding(T, 'N', false, midX, foot + 40) === 'clear');
  /* the crossing, simulated frame by frame with the jump's own rules: feet at
     the face's foot, the stick held north, the walk at `v` px a ms; entered
     when the face lets it (faceEntry), the flip pressed at phase `flipAt` */
  const cross = (r, v, flipAt, sprint) => {
    let jj = { t0: 0, dur: J.JUMP_MS, peak: J.JUMP_PEAK, dx: 0, dy: -1, sprint: !!sprint }, flipped = false, inFace = false;
    let fy = r.face.y1 + h + 0.01;
    const fx = (r.face.x0 + r.face.x1) / 2;
    for (let t = 0; t < 3000; t += 16) {
      if (!J.jumpActive(jj, t)) break;
      if (!flipped && flipAt != null && J.jumpPhase(jj, t) >= flipAt) { const f = J.startFlip(jj, t, { sprint }); if (f) { jj = f; flipped = true; } }
      const step = v * 16 * J.flipBoost(jj, t);
      const ny = fy - step;
      if (!inFace && ny - h < r.face.y1) {
        if (CL.faceEntry(r, jj, t, fx, fy, 0, -step)) inFace = true;
        else continue;   /* the face stops the feet, as the walk test does */
      }
      fy = ny;
      if (fy + h < r.face.y0 - 60) fy = r.face.y0 - 60 - h;   /* the back rim stops them */
    }
    return inFace ? CL.faceLanding(r, 'N', flipped, fx, fy) : 'never';
  };
  const WALK = 2.5 * 60 / 1000, SPR = WALK * 1.33;
  const res = { walk72: cross(T, WALK), sprint72: cross(T, SPR), walk144: cross(Lg, WALK), sprint144: cross(Lg, SPR),
    flipWalk: cross(Lg, WALK, J.FLIP_SWEET), flipSprint: cross(Lg, SPR, J.FLIP_SWEET, true), early: cross(Lg, WALK, 0.2), earlySprint: cross(Lg, SPR, 0.2, true),
    fastJump: cross(Lg, WALK * 2.2, null, true) };
  ok('the terrace\'s 72 px: a walking jump falls short and drops back, a sprinting one gets up',
    res.walk72 === 'back' && res.sprint72 === 'top', res);
  ok('the ledge\'s 144 px: no plain jump, walking, sprinting or however fast; a flip at the sweet spot, walking or sprinting; never an early flip',
    res.walk144 === 'back' && res.sprint144 === 'back' && res.fastJump === 'back' && res.flipWalk === 'top' && res.flipSprint === 'top' && res.early === 'back' && res.earlySprint === 'back', res);
  /* the take-off is where a miss drops you back */
  const S = { player: { x: 11, y: 22 }, rpg: { hp: 10 } };
  const jt = J.startJump(S, 5000, 0, -1), ft = J.startFlip(jt, 5000 + J.JUMP_MS * 0.8, {});
  ok('a jump keeps where it took off, and its flip carries it on; a drop back is a short fall there',
    jt.x0 === 11 && jt.y0 === 22 && ft && ft.x0 === 11 && ft.y0 === 22 && (() => {
      const d = CL.startDrop(100, 0, 11, 22, 0, 'back');
      const a = CL.dropAt(d, 0), m = CL.dropAt(d, d.dur / 2), e = CL.dropAt(d, d.dur + 5);
      return a.x === 100 && !a.done && m.x < 100 && m.x > 11 && e.done && e.x === 11 && e.y === 22 && d.dur >= CL.DROP_MIN_MS;
    })());
  ok('no jump on the vines or while a drop carries you',
    J.jumpRefusal({ player: {}, rpg: { hp: 5 }, _climb: {} }, 1, {}) === 'climbing' && J.jumpRefusal({ player: {}, rpg: { hp: 5 }, _climbDrop: {} }, 1, {}) === 'climbing');
  ok('the chest opens from its front, on the ledge, within reach -- empty for now, saying the reward comes next',
    CL.atChest(Lg, (Lg.chest.x0 + Lg.chest.x1) / 2, Lg.chest.y1 + h + 4) && !CL.atChest(Lg, (Lg.chest.x0 + Lg.chest.x1) / 2, Lg.chest.y1 + h + 60) && !CL.atChest(T, 0, 0)
      && /reward comes next/.test(CL.CHEST_NOTE));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
