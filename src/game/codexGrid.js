/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX'S PAGING (card OG part 18) ═══
 *
 * The owner, 2026-12-01, with the wireframe "BroTown v9.5 (Zero-Scroll Codex:
 * Monsters, Loot Tables & NPCs)": "Modify the structures of quest and codex to
 * be like this wireframe mockup."  Its Codex: "LEFT PANEL: Zero-Scroll 2x3
 * Paged Icon Grid + Compact Pager", "RIGHT PANEL: Zero-Scroll Structured Detail
 * Card" with a "2x2" grid of chips and its own small pager past four.  So
 * nothing scrolls and nothing is clipped: a list is cut into pages of SIX
 * tiles (the grid) or FOUR chips (the card's grid), each page padded to its
 * size with empty slots (the dashed spare tiles), and a pager "1 / N".
 *
 * And the card's "‹ Back" after a cross-link (a loot chip to its item, an
 * item's source back to its monster): a short stack of where you were, each
 * { tab, id }, the newest last, capped so a long walk of links stays small.
 *
 * No React and no game state (node tests it: tools/guards/codex-grid.test.mjs). */

export const CODEX_GRID_SIZE = 6;   /* the 2 x 3 grid of tiles */
export const CODEX_CHIP_SIZE = 4;   /* the card's 2 x 2 grid of chips */
export const CODEX_BACK_CAP = 8;    /* how many links Back remembers */

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

/** How many pages `n` things fill at `size` a page: at least one (an empty
 *  list is one page of spare slots, never "1 / 0"). */
export function pagesOf(n, size) {
  const s = Math.max(1, whole(size));
  return Math.max(1, Math.ceil(whole(n) / s));
}

/** The page (from 0) that holds the thing at `index`. */
export function pageOfIndex(index, size) {
  const s = Math.max(1, whole(size));
  return Math.floor(whole(index) / s);
}

/** Page `page` of `list` at `size` a page, the page held inside the list's
 *  pages: { page, pages, slots } where `slots` is exactly `size` long, a
 *  missing thing `null` (a spare slot). */
export function pageSlice(list, page, size) {
  const arr = Array.isArray(list) ? list : [];
  const s = Math.max(1, whole(size));
  const pages = pagesOf(arr.length, s);
  const p = Math.min(pages - 1, whole(page));
  const slots = [];
  for (let i = 0; i < s; i++) {
    const v = arr[p * s + i];
    slots.push(v === undefined ? null : v);
  }
  return Object.freeze({ page: p, pages, slots: Object.freeze(slots) });
}

/** The grid's page: six tiles. */
export function gridPage(list, page) { return pageSlice(list, page, CODEX_GRID_SIZE); }
/** The card's page of chips: four. */
export function chipPage(list, page) { return pageSlice(list, page, CODEX_CHIP_SIZE); }

/** The pager's words: "2 / 5". */
export function pagerWords(p) {
  return (whole(p && p.page) + 1) + ' / ' + Math.max(1, whole(p && p.pages));
}

/** A step of the pager: the page `dir` (-1 or +1) from `page`, held inside
 *  [0, pages - 1]. */
export function stepPage(page, dir, pages) {
  const last = Math.max(0, whole(pages) - 1);
  return Math.max(0, Math.min(last, whole(page) + (Number(dir) < 0 ? -1 : 1)));
}

/** The chosen entry of a tab: `id` when the list has it, else the first on
 *  `page` (the wireframe's "or the page's first"), else the list's first;
 *  null for an empty list.  `idOf(entry)` reads an entry's id. */
export function chosenOf(list, id, page, idOf) {
  const arr = Array.isArray(list) ? list : [];
  if (!arr.length) return null;
  const key = typeof idOf === 'function' ? idOf : (e) => e && e.id;
  if (id != null) { const hit = arr.find((e) => key(e) === id); if (hit) return hit; }
  const first = gridPage(arr, page).slots.find((e) => e != null);
  return first || arr[0];
}

/** Back's stack after a cross-link from { tab, id }: a new array, capped. */
export function backPush(stack, from) {
  const arr = Array.isArray(stack) ? stack.slice() : [];
  if (!from || typeof from.tab !== 'string') return arr;
  arr.push(Object.freeze({ tab: from.tab, id: from.id }));
  return arr.length > CODEX_BACK_CAP ? arr.slice(arr.length - CODEX_BACK_CAP) : arr;
}

/** Back pressed: { to, stack } where `to` is where it returns (null when
 *  there is nowhere). */
export function backPop(stack) {
  const arr = Array.isArray(stack) ? stack.slice() : [];
  const to = arr.length ? arr.pop() : null;
  return { to, stack: arr };
}
