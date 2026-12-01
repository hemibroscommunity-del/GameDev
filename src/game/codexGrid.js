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
 * v2.3.6939 (card OG part 19): the deep link from a quest card's Codex button
 * (codexAimEntry, and the one-shot handoff codexOpenAt / takeCodexAt: the
 * Quests tab is in the page's main script and the Codex a panel loaded on
 * first use, so the handoff lives here, not in either); its Back entry is
 * { tab: 'quest', id } (CodexGrid.jsx returns to the Quests tab on it).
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

/** v2.3.6939: the Codex entry a quest's aim (questCards.js questCodexAim) opens, from the Codex's
 *  own lists { monsters, gather, items }: a bag key dropped by ONE monster opens that monster
 *  (a remains quest is a kill quest: "jump straight to that quest's monster"); by several, or
 *  none, its item card (which lists them); grown by a gathering alone, that gathering; a step's
 *  gathering, its first tier.  null when the lists do not hold it (the Codex opens plainly). */
export function codexAimEntry(aim, lists) {
  if (!aim || !lists) return null;
  const items = Array.isArray(lists.items) ? lists.items : [];
  const gather = Array.isArray(lists.gather) ? lists.gather : [];
  if (typeof aim.key === 'string') {
    const it = items.find((e) => e && e.key === aim.key);
    if (it) {
      const src = Array.isArray(it.sources) ? it.sources : [];
      const mons = src.filter((s) => s && s.tab === 'monsters');
      if (mons.length === 1) return { tab: 'monsters', id: mons[0].id };
      const gs = src.filter((s) => s && s.tab === 'gather');
      if (!mons.length && gs.length === 1) return { tab: 'gather', id: gs[0].id };
      return { tab: 'items', id: it.id };
    }
    const g = gather.find((e) => e && e.key === aim.key);
    return g ? { tab: 'gather', id: g.id } : null;
  }
  if (typeof aim.node === 'string') {
    const g = gather.find((e) => e && e.node === aim.node);
    return g ? { tab: 'gather', id: g.id } : null;
  }
  return null;
}

/* the quest card's tap, waiting for the Codex to draw (one at a time; taken once) */
let pendingAt = null;
/** v2.3.6939: open the Codex on `aim` the next time it draws, Back returning to quest `from`. */
export function codexOpenAt(aim, from) {
  pendingAt = aim || from ? Object.freeze({ aim: aim || null, from: typeof from === 'string' ? from : null }) : null;
}
/** v2.3.6939: the waiting link, once (null when none). */
export function takeCodexAt() { const p = pendingAt; pendingAt = null; return p; }
