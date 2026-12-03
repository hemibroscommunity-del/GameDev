/* ═══ v2.3.7004: THE TOWN'S PLOTS, THE PAGE'S RULES (card FRM PR 4) ═══
 *
 * Farming anywhere in BroTown (docs/specs/farm-anywhere.md): a plot is a
 * cell of the dig grid, 128 x 112 game px, numbered `j x cols + i` from an
 * origin given as an offset from the Wheel's centre (src/data/wheelDig.js,
 * baked by tools/world/bake-wheel-spawns.mjs; the worker's copy is
 * server/src/wheelspawns.js WHEEL_DIG, its reader server/src/farmspots.js).
 * The page never writes a Wheel coordinate: every function here takes the
 * grid (`dig`) and the centre (`centre`, [x, y]) as the caller has them.
 *
 * What lives here (pure, NO IMPORTS: node tests it,
 * tools/guards/town-plots.test.mjs):
 *   - a cell from a point, a cell's centre and its rectangle, the mask's bit
 *     (the worker's own reading: byte c >> 3, bit 1 << (c & 7));
 *   - the reach ring: whether the page is within sight of the town, the
 *     ring the worker tells changes within (WHEEL_SAFE_R + FARM.SPOT_SEE),
 *     judged with a margin either way so standing on its edge never asks
 *     twice (TRAPS §343: the player is in two places a frame);
 *   - a plot as the wire carries it, read and held to its form (a forged or
 *     newer row is dropped, never drawn);
 *   - the soonest moment a crop in view changes its picture (ONE timer for
 *     them all, never a look a frame);
 *   - the open cells near a point (the QA probe window.__btDigCells);
 *   - v2.3.7005 (card FRM PR 5): the cell your work is aimed at (a half cell
 *     in front of your boots) and what a press there would do (plotChoice:
 *     the step, Fill in, the dig square, the word a missing shovel says).
 */

/* MIRROR of server/src/data.js FARM.SPOT_SEE: how far past the safe ground
   the worker tells a change (a screen and a half) */
export const TOWN_SEE = 1600;
/* the page counts itself in sight this far INSIDE the worker's ring, and out
   of it this far inside: the worker tells by where IT has you, a little
   behind your phone, and the gap between the two stops a look each step on
   the edge (spec §4: a look when the page crosses into the ring) */
export const SIGHT_IN = 300;
export const SIGHT_OUT = 100;
/* the states a town plot has on the wire (farmspots.js spotRow): grass is
   no row at all.  v2.3.7005: and `rough`, a harvested plot still yours (farm.js
   turns a harvested slot `{s: 'rough'}`): PR 4's list left it out, so after a
   harvest the page dropped the plot from its copy and drew grass there while
   the worker held it yours (found building card FRM PR 5) */
export const PLOT_STATES = Object.freeze(['rough', 'tilled', 'planted']);

/* ── the grid ── */

const BYTES = new Map();
function digBytes(dig) {
  let b = BYTES.get(dig.bits);
  if (!b) {
    let s = '';
    try { s = typeof atob === 'function' ? atob(dig.bits) : ''; } catch (e) { s = ''; }
    b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    BYTES.set(dig.bits, b);
  }
  return b;
}
/** how many cells the grid has */
export const digCells = (dig) => (dig ? dig.cols * dig.rows : 0);
/** is `c` a cell of the grid (a whole number in range)? */
export const digCellOk = (dig, c) => !!dig && typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < digCells(dig);
/** 1 where a plot may be dug, else 0 (the worker's farmspots.js digOpen) */
export function digBit(dig, c) {
  if (!digCellOk(dig, c)) return 0;
  return (digBytes(dig)[c >> 3] >> (c & 7)) & 1;
}
/** the cell a point is in, or -1 off the grid */
export function digCellAt(dig, centre, x, y) {
  if (!dig || !centre || !Number.isFinite(x) || !Number.isFinite(y)) return -1;
  const i = Math.floor((x - centre[0] - dig.origin[0]) / dig.cellW);
  const j = Math.floor((y - centre[1] - dig.origin[1]) / dig.cellH);
  if (i < 0 || j < 0 || i >= dig.cols || j >= dig.rows) return -1;
  return j * dig.cols + i;
}
/** a cell's centre, [x, y] in game px (the worker's farmspots.js spotCentre) */
export function digCellCentre(dig, centre, c) {
  const i = c % dig.cols, j = (c / dig.cols) | 0;
  return [centre[0] + dig.origin[0] + (i + 0.5) * dig.cellW, centre[1] + dig.origin[1] + (j + 0.5) * dig.cellH];
}
/** a cell's rectangle, [x0, y0, x1, y1] */
export function digCellRect(dig, centre, c) {
  const i = c % dig.cols, j = (c / dig.cols) | 0;
  const x0 = centre[0] + dig.origin[0] + i * dig.cellW, y0 = centre[1] + dig.origin[1] + j * dig.cellH;
  return [x0, y0, x0 + dig.cellW, y0 + dig.cellH];
}
/** the open cells whose centres are within `r` of (x, y), nearest first:
 *  [{ c, x, y, d }] (the QA probe's list) */
export function digCellsNear(dig, centre, x, y, r) {
  const out = [];
  if (!dig || !centre || !Number.isFinite(x) || !Number.isFinite(y)) return out;
  const i0 = Math.max(0, Math.floor((x - r - centre[0] - dig.origin[0]) / dig.cellW));
  const i1 = Math.min(dig.cols - 1, Math.floor((x + r - centre[0] - dig.origin[0]) / dig.cellW));
  const j0 = Math.max(0, Math.floor((y - r - centre[1] - dig.origin[1]) / dig.cellH));
  const j1 = Math.min(dig.rows - 1, Math.floor((y + r - centre[1] - dig.origin[1]) / dig.cellH));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const c = j * dig.cols + i;
    if (!digBit(dig, c)) continue;
    const [cx, cy] = digCellCentre(dig, centre, c);
    const d = Math.hypot(cx - x, cy - y);
    if (d <= r) out.push({ c, x: cx, y: cy, d: Math.round(d) });
  }
  out.sort((a, b) => a.d - b.d || a.c - b.c);
  return out;
}

/* ── the reach ring ── */

/** Whether the page is within sight of the town now, from whether it was
 *  (`was`): in once inside the worker's ring by SIGHT_IN, out once past it
 *  less SIGHT_OUT; between, as it was. */
export function townInSight(x, y, centre, safeR, was) {
  if (!centre || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(safeR)) return false;
  const R = safeR + TOWN_SEE, d = Math.hypot(x - centre[0], y - centre[1]);
  return was ? d <= R - SIGHT_OUT : d <= R - SIGHT_IN;
}

/* ── a plot as the wire carries it ── */

/** A town plot from its wire row [c, s, crop, plantedAt, readyAt, water,
 *  feed, mine] (farmspots.js spotRow), held to its form: { c, s, crop,
 *  plantedAt, readyAt, water, feed, mine }; `{ c, gone: true }` for
 *  [c, null] (back to grass); null for anything else (dropped, never drawn). */
export function plotFromRow(dig, row) {
  if (!Array.isArray(row) || !digCellOk(dig, row[0])) return null;
  const c = row[0];
  if (row.length === 2 && row[1] === null) return { c, gone: true };
  const s = row[1];
  if (PLOT_STATES.indexOf(s) < 0) return null;
  const mine = row[7] === 1 ? 1 : 0;
  if (s === 'tilled' || s === 'rough') return { c, s, crop: null, plantedAt: 0, readyAt: 0, water: 0, feed: 0, mine };
  const crop = row[2], at = row[3], ready = row[4];
  if (typeof crop !== 'string' || !/^[a-z][a-z0-9_]{0,31}$/.test(crop)) return null;
  if (!Number.isFinite(at) || !Number.isFinite(ready) || ready < at) return null;
  return { c, s, crop, plantedAt: at, readyAt: ready, water: row[5] ? 1 : 0, feed: row[6] ? 1 : 0, mine };
}

/* ── the crops' clock ── */

/** The soonest moment, by the worker's clock, after `now` that a planted
 *  plot among `plots` changes its picture (the stages a third of its time
 *  each, and ripe: game/farmWork.js cropStageOf), or Infinity. */
export function nextStageAt(plots, now) {
  let best = Infinity;
  for (const p of plots) {
    if (!p || p.s !== 'planted') continue;
    const at = p.plantedAt, ready = p.readyAt;
    if (!(now < ready)) continue;
    const span = ready - at;
    for (const t of [at + span / 3, at + (2 * span) / 3, ready]) {
      if (t > now) { if (t < best) best = t; break; }
    }
  }
  return best;
}

/* ── v2.3.7005: working a plot (card FRM PR 5) ── */

/** The cell your work is aimed at: the one a half cell in front of your
 *  boots (south: you stand at a plot's back, facing us, as on the farm;
 *  spec §7), or -1 off the grid.  (bx, by) is where your boots are. */
export function digAheadCell(dig, centre, bx, by) {
  if (!dig) return -1;
  return digCellAt(dig, centre, bx, by + dig.cellH / 2);
}

/** What a press at cell `c` would do, by the worker's own rules
 *  (server/src/farmspots.js _farmSpotTargets, farm.js's ops), or null when
 *  nothing shows there.  `plot` the copy's plot at `c` (undefined: grass);
 *  `o` = { shovel: one in the bag, held: how many plots are yours, free:
 *  FARM.SPOTS_FREE, next: game/farmWork.js bedNext(plot, now) for a plot of
 *  yours }.  Returns { c, step, fill, why, square }:
 *    step    'dig' | 'plant' | 'water' | 'feed' | 'harvest', or null (your
 *            plot grows: nothing to press but Fill in, which a planted plot
 *            never offers);
 *    fill    Fill in is offered (your plot, rough or tilled, the shovel held);
 *    why     'shovel' when the step needs the shovel and the bag has none (the
 *            button says where to get one), else null;
 *    square  the dig square shows on the cell (spec §7).
 *  The square shows on grass only with the shovel in the bag and a plot to
 *  spare (the owner's part 1: "With the shovel in your bag and a plot to
 *  spare, a faint square shows"); with no plot to spare, or where the mask
 *  says no, grass shows nothing.  Without the shovel the button still says
 *  Dig, and that it needs one (`why`; the card's "with no shovel the button
 *  says where to get one"): a character that ran Farmer Bro's errand before
 *  the shovel was granted (v2.3.7003) holds none, and would otherwise see
 *  nothing anywhere in town.  Another's plot shows nothing at all (spec §8:
 *  no step over a plot that is not yours). */
/* the step and the word a missing shovel gives (the worker's own: farm.js OPS, farmspots.js) */
export const STEP_DIG = 'dig';
export const WHY_SHOVEL = 'shovel';
export function plotChoice(dig, c, plot, o) {
  if (!digCellOk(dig, c) || !o) return null;
  const shovel = !!o.shovel;
  if (!plot) {
    if (!digBit(dig, c) || !((o.held | 0) < (o.free | 0))) return null;
    return { c, step: STEP_DIG, fill: false, why: shovel ? null : WHY_SHOVEL, square: shovel };
  }
  if (!plot.mine) return null;
  const n = o.next || null;
  const step = n && n.step ? n.step : null;
  const notPlanted = plot.s === 'rough' || plot.s === 'tilled';
  /* every town dig needs the shovel (farmspots.js), a rough plot of yours too */
  const why = step === STEP_DIG && !shovel ? WHY_SHOVEL : null;
  return { c, step, fill: notPlanted && shovel, why, square: true };
}

/** A plot of yours numbered among yours, 1 to n, by its cell (the words
 *  "Your plot (1 of 6)"): `mine` the cells of yours. */
export function plotOrdinal(mine, c) {
  let k = 1;
  for (const m of mine) if (m < c) k++;
  return k;
}
