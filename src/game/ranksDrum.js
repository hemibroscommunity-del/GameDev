/* ═══ v2.3.6940: THE RANKS DRUM'S RULES (card OG part 20) ═══
 *
 * The owner, about 01:15 UTC 2026-12-02, with the wireframe "BroTown · v9.8
 * (Ranks Tap-to-Zoom Directory)" (docs/design/owner-2026-12-02-ranks/): "Build
 * high score mockup like this".  Under the former look the Ranks tab is two
 * views, nothing scrolling upright (src/ui/mobile/dash/RanksDrum.jsx):
 *   A  a drum wheel of boards on the left (four group heads, a tap on one
 *      opens the directory), five rows a page in the middle with its pager,
 *      and YOUR RANK on the right;
 *   B  the directory: every board as a chip in its group's box; a tap jumps.
 *
 * Which board sits in which group is the wireframe's CORE, FUN, STATS and
 * SKILLS with the game's REAL boards (the census notes, docs/plan/census/
 * OG-ranksv98.md): every board the worker keeps lands in one, none dropped (an
 * id no row names goes under Fun, or Stats for a `pts_` board), and a board
 * the game does not have is never drawn.
 *
 * The view, the board, the page and the sheet are ONE state with ONE
 * transition (drumStep).  NO IMPORTS: node tests it (tools/guards/
 * ranks-drum.test.mjs); the words stay in src/data/say/ranksDrum.js. */

/** The four groups, in the wireframe's order. */
export const DRUM_GROUPS = Object.freeze(['core', 'fun', 'stats', 'skills']);

/* each board's group, its unit and (stats) its warmth, in the wheel's order.
   `unit`: 'elo' Overall's rating; 'lv' a level ("Lv 46"); 'gold' an amount of
   gold ("9,850g"); 'kg' the fish's weight; 'n' a plain count.  The wireframe's
   attack stats (Range, Power, Speed, Luck, Special, Elem) are warm and its body
   stats cool; the game ranks one attack stat (Damage, `pts_dmg`). */
const ROWS = Object.freeze([
  ['power', 'core', 'elo'], ['melee', 'core', 'lv'], ['magic', 'core', 'lv'], ['bow', 'core', 'lv'], ['combat', 'core', 'lv'],
  ['spin', 'fun', 'gold'], ['kills', 'fun', 'n'], ['flip', 'fun', 'gold'], ['fish', 'fun', 'kg'], ['ap', 'fun', 'n'],
  ['pts_dmg', 'stats', 'n', 'warm'], ['pts_hp', 'stats', 'n'], ['pts_def', 'stats', 'n'], ['pts_mana', 'stats', 'n'],
  ['pts_stam', 'stats', 'n'], ['pts_dodge', 'stats', 'n'], ['pts_move', 'stats', 'n'], ['pts_eres', 'stats', 'n'],
  ['mining', 'skills', 'lv'], ['woodcutting', 'skills', 'lv'], ['fishing', 'skills', 'lv'], ['farming', 'skills', 'lv'],
  ['cooking', 'skills', 'lv'], ['blacksmithing', 'skills', 'lv'], ['woodworking', 'skills', 'lv'], ['gemCutting', 'skills', 'lv'],
  ['trapping', 'skills', 'lv'], ['enchanting', 'skills', 'lv'],
].map(([id, group, unit, warm]) => Object.freeze({ id, group, unit, warm: warm === 'warm' })));
const BY = new Map(ROWS.map((r) => [r.id, r]));

/** A board's group: its row's, or Stats for a `pts_` id, else Fun (the records' tail). */
export function drumGroupOf(id) {
  const r = BY.get(id);
  if (r) return r.group;
  return typeof id === 'string' && id.startsWith('pts_') ? 'stats' : 'fun';
}
/** A board's unit ('elo' | 'lv' | 'gold' | 'kg' | 'n'). */
export function drumUnit(id) { const r = BY.get(id); return r ? r.unit : 'n'; }
/** Is a stat board one of the warm (attack) ones? */
export function drumWarm(id) { const r = BY.get(id); return !!(r && r.warm); }

/** The groups of the boards this worker keeps (`ids`, today's list): [{ id,
 *  boards }], each group's boards in the wheel's order then any the table does
 *  not name in the list's order; a group with none left out. */
export function drumGroups(ids) {
  const keep = [];
  for (const id of Array.isArray(ids) ? ids : []) if (typeof id === 'string' && id && !keep.includes(id)) keep.push(id);
  const rank = (id) => { const i = ROWS.findIndex((r) => r.id === id); return i < 0 ? ROWS.length + keep.indexOf(id) : i; };
  return DRUM_GROUPS.map((g) => ({ id: g, boards: keep.filter((id) => drumGroupOf(id) === g).sort((a, b) => rank(a) - rank(b)) }))
    .filter((g) => g.boards.length > 0);
}

/** The wheel's items, top to bottom: { head: group } then { id, group } for
 *  each of its boards. */
export function drumItems(groups) {
  const out = [];
  for (const g of Array.isArray(groups) ? groups : []) {
    out.push(Object.freeze({ head: g.id }));
    for (const id of g.boards) out.push(Object.freeze({ id, group: g.id }));
  }
  return out;
}

/** The item a drag or a fling settles on: the nearest board to `f` (a float
 *  index), a head stepped past in the way it was going (`dir` +1 down the
 *  list, -1 up), clamped to the list's boards.  -1 when there is none. */
export function drumSnap(items, f, dir) {
  const n = Array.isArray(items) ? items.length : 0;
  const boards = [];
  for (let i = 0; i < n; i++) if (items[i] && !items[i].head) boards.push(i);
  if (!boards.length) return -1;
  let k = Math.round(Number(f) || 0);
  k = Math.max(boards[0], Math.min(boards[boards.length - 1], k));
  if (!items[k].head) return k;
  const d = dir < 0 ? -1 : 1;
  for (let j = k + d; j >= 0 && j < n; j += d) if (!items[j].head) return j;
  for (let j = k - d; j >= 0 && j < n; j -= d) if (!items[j].head) return j;
  return boards[0];
}

/** Five rows a page (the wireframe's), over the fifty the page fetches: ten pages. */
export const DRUM_PAGE = 5;
export const DRUM_ROWS = 50;
export function drumPages(n) { return Math.max(1, Math.ceil(Math.min(DRUM_ROWS, Math.max(0, Math.floor(Number(n) || 0))) / DRUM_PAGE)); }
/** The page `page` holds (1-based): up to five rows and the rank of the first. */
export function drumSlice(rows, page) {
  const list = Array.isArray(rows) ? rows.slice(0, DRUM_ROWS) : [];
  const p = Math.max(1, Math.min(drumPages(list.length), Math.floor(Number(page) || 1)));
  const from = (p - 1) * DRUM_PAGE;
  return { page: p, first: from + 1, rows: list.slice(from, from + DRUM_PAGE) };
}
/** The page that holds rank `rank`, or 0 off the board. */
export function drumPageOf(rank) { const r = Math.floor(Number(rank) || 0); return r >= 1 && r <= DRUM_ROWS ? Math.ceil(r / DRUM_PAGE) : 0; }

/** YOUR RANK's foot: what a tap does from page `page` when you are at `rank`.
 *  null off the board; { to, go } -- `go` 'find' (jump to your page) or
 *  'top' (you are on it: back to page 1). */
export function drumFind(page, rank) {
  const mine = drumPageOf(rank);
  if (!mine) return null;
  return page === mine ? { to: 1, go: 'top' } : { to: mine, go: 'find' };
}

/** A shown value's number ("1,482", "46"), or null where it is not a whole
 *  count ("12.3k", "1.2 kg", "-"): the cue is said only on whole numbers. */
export function drumNum(text) {
  const s = String(text == null ? '' : text).trim();
  if (!/^(\d{1,3}(,\d{3})+|\d+)$/.test(s)) return null;
  return Number(s.replace(/,/g, ''));
}

/** YOUR RANK's cue: null (off the board, or no whole numbers to tell),
 *  { kind: 'leader' } at #1, or { kind: 'gap', n, to }: `n` more to pass the
 *  row above you (#`to`).  `numOf(row)` the row's shown number (drumNum). */
export function drumCue(rows, rank, numOf) {
  const r = Math.floor(Number(rank) || 0);
  if (r < 1 || !Array.isArray(rows) || r > rows.length) return null;
  if (r === 1) return { kind: 'leader' };
  const mine = numOf(rows[r - 1]);
  const above = numOf(rows[r - 2]);
  if (mine == null || above == null) return null;
  return { kind: 'gap', n: Math.max(1, above - mine + 1), to: r - 1 };
}

/* the first board of the groups, for a start or a board no longer kept */
function firstOf(ids) { const g = drumGroups(ids); return g.length ? g[0].boards[0] : null; }

/** The start: on `want` (the board last looked at) when it is kept, else the first. */
export function drumStart(ids, want) {
  const kept = Array.isArray(ids) && ids.includes(want);
  return Object.freeze({ view: 'wheel', board: kept ? want : firstOf(ids), page: 1, who: null, pulse: 0 });
}

/** THE ONE TRANSITION.  `ev`:
 *   { type: 'board', board }  that board, page 1, back on the wheel (from the
 *                             directory the crest pulses: `pulse` grows);
 *   { type: 'page', to, pages } a page, clamped to 1..pages;
 *   { type: 'dir' } / { type: 'close' }  the directory opened / closed;
 *   { type: 'sheet', who }    another player's sheet (`who` ranksOpens's);
 *   { type: 'back' }          the sheet closed: the same board and page;
 *   { type: 'fit' }           the kept boards changed: a board gone is the first.
 *  `ids` the boards kept.  Anything else: the same state. */
export function drumStep(st, ev, ids) {
  const s = st && typeof st === 'object' ? st : drumStart(ids, null);
  const e = ev && typeof ev === 'object' ? ev : {};
  const kept = Array.isArray(ids) ? ids : [];
  switch (e.type) {
    case 'board':
      if (!kept.includes(e.board)) return s;
      return Object.freeze({ view: 'wheel', board: e.board, page: 1, who: null, pulse: s.view === 'dir' ? s.pulse + 1 : s.pulse });
    case 'page': {
      const top = Math.max(1, Math.floor(Number(e.pages) || 1));
      const p = Math.max(1, Math.min(top, Math.floor(Number(e.to) || 1)));
      return p === s.page ? s : Object.freeze({ ...s, page: p });
    }
    case 'dir': return s.view === 'dir' ? s : Object.freeze({ ...s, view: 'dir', group: drumGroupOf(s.board), who: null });
    case 'group': return s.view === 'dir' && kept.some((id) => drumGroupOf(id) === e.group)
      ? Object.freeze({ ...s, group: e.group }) : s;
    case 'close': return s.view === 'dir' ? Object.freeze({ ...s, view: 'wheel' }) : s;
    case 'sheet': return e.who ? Object.freeze({ ...s, view: 'sheet', who: e.who }) : s;
    case 'back': return s.view === 'sheet' ? Object.freeze({ ...s, view: 'wheel', who: null }) : s;
    case 'fit': return kept.includes(s.board) ? s : Object.freeze({ view: 'wheel', board: firstOf(kept), page: 1, who: null, pulse: s.pulse });
    default: return s;
  }
}

/* v2.3.7240: the same five places on any screen. When the dashboard is
   short and wide, turn the five rows into five columns with controls in
   the header. Upright use the entire height, even for a three-player list.
   A partial final page keeps the first page's row height. */
export function standingsFit(room, total) {
  const w = room.w || 390, h = room.h || 191;
  const wide = w >= 560 && h < 155;
  const compact = h < 174;
  const pages = drumPages(total);
  const slots = Math.min(DRUM_PAGE, Math.max(3, total));
  const gap = compact ? 2 : 3;
  const inset = compact ? 4 : 6;
  const header = compact ? 26 : Math.min(42, Math.round(h * 0.185));
  const footer = pages > 1 && !wide ? (compact ? 24 : Math.min(36, Math.round(h * 0.16))) : 0;
  const body = h - 2 * inset - header - footer - gap * (footer ? 2 : 1);
  const row = wide ? body : (body - (slots - 1) * gap) / slots;
  const face = Math.max(14, Math.min(wide ? Math.min(36, Math.floor(w / 32)) : 38, Math.floor(row) - 4));
  const font = wide ? (w < 700 ? 12 : 14) : Math.min(w < 360 ? 15 : 18, Math.max(12, Math.floor(9 + row * 0.21)));
  const showFaces = !wide || w / slots >= 144;
  return { wide, compact, slots, gap, inset, header, footer, face, font, showFaces, narrow: w < 355 };
}

/* v2.3.7240: use the worker's available boards. Stats has four columns,
   Skills five, and short screens put the icons beside their labels. */
export function rankTileFit(room, count) {
  const fit = standingsFit(room, 0);
  const cols = Math.max(1, count <= 5 ? count : Math.ceil(count / 2));
  const rows = Math.max(1, Math.ceil(count / cols));
  const cellW = ((room.w || 390) - 2 * fit.inset - (cols - 1) * fit.gap) / cols;
  const cellH = ((room.h || 191) - 2 * fit.inset - fit.header - rows * fit.gap) / rows;
  const beside = cellH < 46 && cellW >= 100;
  const font = Math.max(11, Math.min(beside ? 14 : 16, Math.floor(cellW / 5.35)));
  const icon = Math.max(14, Math.floor(Math.min(60, cellW * 0.72, beside ? cellH - 4 : cellH - font - 9)));
  return { ...fit, cols, rows, beside, icon, font };
}
