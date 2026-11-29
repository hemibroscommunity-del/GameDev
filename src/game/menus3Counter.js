/* ═══ v2.3.6872: THE COUNTER'S RULES (card MN step 13, the Counter and Make) ═══
 *
 * The card's Decided 6: ONE component for every town station, four modes
 * (Make, Trade, Keep, Play), "a station is always its one mode".  The SPEC's
 * Quick-Tap and Undo are OVERRULED there: nothing here sells, makes or banks
 * on a single tap, and nothing is taken back.  This module is the page's
 * three rules for it; the component is src/ui/menus3/Menus3Counter.jsx.
 *
 *   - THE STATIONS.  Which of today's building windows (BroTown's
 *     `buildingPanel` id, data/buildings.js `action`) is which station, in
 *     which mode, and whether its Counter is built.  Step 13 builds Make for
 *     the Blacksmith (`forge`); v2.3.6873 the Woodworker (`woodwork`) and
 *     the Cookhouse (`cook`); v2.3.6877 the Gem Works (`gemcut`,
 *     `enchant`), against a worker that settles every gem ask; v2.3.6874 Trade at
 *     Diego (`diego`, step 14: his drawer's gate, not a window id); Keep and
 *     Play (step 15) add their rows.
 *   - THE BLACKSMITH'S TABS.  Today's six (SmithyPanel.jsx), each shown only
 *     against a worker that settles it, read off the same caps; the Amulet
 *     tab only to someone holding gold for it (forgeTabs.js).
 *   - THE QUEUE.  A quantity over one is the bench's OWN request sent one
 *     after another (Decided 6), never a new request: each send waits for the
 *     character to change (the thing made) before the next; a silence is a
 *     refusal, said, and it stops the queue -- what landed stays.  A bench
 *     whose own request takes a count (the smelter's `smelt_bar { count }`,
 *     "Smelt all" today) sends it in pieces of what one request may hold.
 *
 * No imports but the page's own rule (node's suite reads it:
 * server/test/menus3-counter.test.mjs). */
import { amuletTabShown } from './forgeTabs.js';

export const COUNTER_MODES = Object.freeze(['make', 'trade', 'keep', 'play']);

/* today's window id -> its station.  `built`: its Counter exists (step 13: the Blacksmith). */
export const COUNTER_STATIONS = Object.freeze({
  forge: Object.freeze({ mode: 'make', bench: 'blacksmith', built: true }),
  woodwork: Object.freeze({ mode: 'make', bench: 'woodworker', built: true }),   /* v2.3.6873: built (card MN step 13b) */
  /* v2.3.6877: built (card MN step 13c) -- against a worker that settles every gem ask (GEM_NEEDS) */
  gemcut: Object.freeze({ mode: 'make', bench: 'gemworks', built: true, needs: 'gems' }),
  enchant: Object.freeze({ mode: 'make', bench: 'gemworks', built: true, needs: 'gems' }),
  cook: Object.freeze({ mode: 'make', bench: 'cookhouse', built: true }),   /* v2.3.6873: built (card MN step 13b) */
  /* v2.3.6874: built (card MN step 14): Diego, Trade.  No window id of today's: his drawer opens
     by shopBus.setOpen (his tap, a quest's step), gated there (menus3Wire.js menus3ShopGate) */
  diego: Object.freeze({ mode: 'trade', bench: 'diego', built: true }),
});

/** Does today's window `id` open the Counter (under ?menus3, `on`; `caps`
 *  the worker's)?  Its station { id, mode, bench }, or null: today's window
 *  opens as it did. */
export function counterStation(id, on, caps) {
  if (!on || typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(COUNTER_STATIONS, id)) return null;
  const s = COUNTER_STATIONS[id];
  if (!s.built) return null;
  if (s.needs === 'gems' && !gemWorksReady(caps)) return null;   /* v2.3.6877 */
  return Object.freeze({ id, mode: s.mode, bench: s.bench });
}

/* ═══ v2.3.6877: THE GEM WORKS (card MN step 13c) ═══
   Today's Gem Works (panels/buildings/GemWorksPanel.jsx): two tabs, Cut gems
   and Set gems, each door opening its own (`gemcut`, `enchant`).  Every one of
   today's asks is the worker's only behind its cap, each with a live kill
   switch that brings the phone's OLD local path back (shardcrack: the
   one-raw-gem cut; weapongem and shieldgem: the local slot; amuletForge: the
   local amulet slot).  Those old paths are the single-player leftovers the
   new menus do not carry, so the Counter is built only against a worker that
   settles all four; with any one off, today's window opens as it does. */
export const GEM_NEEDS = Object.freeze(['shardcrack', 'weapongem', 'shieldgem', 'amuletForge']);
export function gemWorksReady(caps) {
  const c = caps || {};
  return GEM_NEEDS.every((k) => !!c[k]);
}
export const GEM_TABS = Object.freeze(['gemcut', 'enchant']);
/** The tab a door opens: its own (today's `buildingPanel` id). */
export function gemFirstTab(id) { return id === 'enchant' ? 'enchant' : 'gemcut'; }

/** A weapon's gem slots, as today's Enchanter reads them (EnchantPanel.jsx):
 *  `w` the weapon ({ element1, element2 }), `max` its slots (the worker's
 *  count, weaponGemSlots), `lvl` the Enchanting level, `second` the level a
 *  second gem asks (SECOND_SLOT_LVL), `fusion` a Fusion-ready base,
 *  `elements` the gems in today's order, `offers(e)` a gem a weapon takes,
 *  `have(e)` how many polished, `volatile(a, b)` the worker's pairs.
 *  { used, max, open, pickable, state, picks: [{ e, have, blocked }] };
 *  state 'pick' (gems to choose), 'noGems' (a slot and none to put in it),
 *  'locked' (the second slot waits on the level), 'noSlot'. */
export function weaponGemSlotsRead(w, o) {
  const x = o || {};
  const max = w ? Math.max(0, Math.floor(Number(x.max) || 0)) : 0;
  const used = (w && w.element1 ? 1 : 0) + (w && w.element2 ? 1 : 0);
  const open = Math.max(0, max - used);
  const canSecond = (Number(x.lvl) || 1) >= (Number(x.second) || 20) && max >= 2;
  const pickable = !!(w && open > 0 && (!w.element1 || (w.element1 && !w.element2 && canSecond)));
  const offers = typeof x.offers === 'function' ? x.offers : () => true;
  const have = typeof x.have === 'function' ? x.have : () => 0;
  const vol = typeof x.volatile === 'function' ? x.volatile : () => false;
  const e1 = w ? w.element1 : null;
  const picks = [];
  if (pickable) {
    for (const e of (Array.isArray(x.elements) ? x.elements : [])) {
      if (!offers(e) || e === e1) continue;
      const n = Math.max(0, Math.floor(Number(have(e)) || 0));
      if (n <= 0) continue;
      picks.push(Object.freeze({ e, have: n, blocked: !!(e1 && vol(e1, e) && !x.fusion) }));
    }
  }
  const state = pickable ? (picks.length ? 'pick' : 'noGems') : (w && open > 0 ? 'locked' : 'noSlot');
  return Object.freeze({ used, max, open, pickable, state, picks: Object.freeze(picks), second: !!(e1 && pickable) });
}

/* ── the Blacksmith's tabs, in today's order ── */
export const SMITH_TABS = Object.freeze(['smelt', 'forge', 'armor', 'upgrade', 'amulet', 'salvage']);
/** The tabs a worker settles (`caps` its state_sync caps, `R` the character),
 *  as SmithyPanel.jsx draws them: Forge always; the rest on their caps. */
export function smithTabs(caps, R) {
  const c = caps || {};
  return SMITH_TABS.filter((t) => {
    if (t === 'smelt') return !!c.smelting;
    if (t === 'forge') return true;
    if (t === 'armor') return !!c.armorforge;
    if (t === 'upgrade') return !!(c.harden || c.gemExtract);
    if (t === 'amulet') return !!c.amuletForge && amuletTabShown(R);
    if (t === 'salvage') return !!c.salvage;
    return false;
  });
}
/** The tab to show: the one asked for if it is listed, else the first. */
export function smithTab(want, tabs) {
  const list = Array.isArray(tabs) && tabs.length ? tabs : ['forge'];
  return list.indexOf(want) >= 0 ? want : list[0];
}

/* ═══ v2.3.6873: THE WOODWORKER'S TABS AND THE COOKHOUSE'S RECIPES (card MN step 13b) ═══
   Today's Woodworker (panels/buildings/WoodworkPanel.jsx): Bow and Staff
   always, Hardened, Upgrade and Traps on their caps.  Today's Cookhouse
   (CookPanel.jsx): one list of recipes, the rows a worker cooks -- with
   caps.meals the first `caps.cookRows` (3 when it does not say), the dish
   carried in the bag; an older worker cooks only the rows with an instant
   `buff`, one at a time. */
export const WOOD_TABS = Object.freeze(['bow', 'staff', 'hardwood', 'upgrade', 'traps']);
export function woodTabs(caps) {
  const c = caps || {};
  return WOOD_TABS.filter((t) => {
    if (t === 'bow' || t === 'staff') return true;
    if (t === 'hardwood') return !!c.hardenedwood;
    if (t === 'upgrade') return !!c.harden;
    if (t === 'traps') return !!c.trapcraft;
    return false;
  });
}
/** Does the worker cook INTO THE BAG (a number of dishes makes sense)? */
export function cookCarries(caps) { return !!(caps && caps.meals); }
/** The recipes' indices today's Cookhouse offers (`recipes` COOKING_RECIPES; the index is the wire key). */
export function cookShown(recipes, caps) {
  const carry = cookCarries(caps);
  const rows = caps && typeof caps.cookRows === 'number' ? caps.cookRows : 3;
  const out = [];
  (Array.isArray(recipes) ? recipes : []).forEach((r, i) => {
    if (!r) return;
    if (!carry && !r.buff) return;
    if (carry && i >= rows) return;
    out.push(i);
  });
  return Object.freeze(out);
}
/** How many of an ingredient the bag holds: today's reading, every key that
    names it (`herb_firebloom` in any bag key), counted when above zero. */
export function cookHave(inv, type) {
  if (!inv || typeof type !== 'string' || !type) return 0;
  let n = 0;
  for (const k of Object.keys(inv)) {
    const v = Number(inv[k]);
    if (k.indexOf(type) >= 0 && v > 0) n += v;
  }
  return Math.floor(n);
}

/* ── the queue ── */
/* the smelter's own request takes a count, at most the worker's SMELT.MAX_PER_REQUEST
   (server/src/smelting.js: the suite reads it there); a bigger number is sent in pieces */
export const SMELT_PER_REQUEST = 50;
export const MAKE_WAIT_MS = 3500;   /* SmithyPanel's: 3.5 s of silence is a refusal (the worker drops a request it will not settle) */

/** The sends for `n` makes when one request holds `per` (1: one a send). */
export function makePlan(n, per) {
  const total = Math.max(0, Math.floor(Number(n) || 0));
  const p = Math.max(1, Math.floor(Number(per) || 1));
  const out = [];
  for (let left = total; left > 0; left -= p) out.push(Math.min(p, left));
  return Object.freeze(out);
}

const IDLE = Object.freeze({ on: false, plan: Object.freeze([]), at: 0, made: 0, waiting: false, before: null, stop: null });
export function makeIdle() { return IDLE; }

/** Start: `plan` from makePlan.  Nothing is sent yet. */
export function makeBegin(plan) {
  const p = Array.isArray(plan) ? plan.filter((x) => x > 0) : [];
  if (!p.length) return IDLE;
  return Object.freeze({ on: true, plan: Object.freeze(p.slice()), at: 0, made: 0, waiting: false, before: null, stop: null });
}

/** The next send: { q, count } (count null: nothing to send -- done or idle,
 *  or one already in flight).  `sig` the character's reading before it. */
export function makeSend(q, sig) {
  if (!q || !q.on || q.waiting || q.at >= q.plan.length) return { q: q || IDLE, count: null };
  return { q: Object.freeze(Object.assign({}, q, { waiting: true, before: sig })), count: q.plan[q.at] };
}

/** A new reading of the character: 'landed' (in `then`: the send changed it, the next
 *  may go, or 'done'), or 'wait'. */
export function makeRead(q, sig) {
  if (!q || !q.on || !q.waiting) return { q: q || IDLE, then: 'wait' };
  if (sig === q.before) return { q, then: 'wait' };
  const made = q.made + q.plan[q.at];
  const at = q.at + 1;
  const done = at >= q.plan.length;
  return { q: Object.freeze(Object.assign({}, q, { at, made, waiting: false, before: null, on: !done, stop: done ? 'done' : null })), then: done ? 'done' : 'landed' };
}

/** The silence ran out: refused, the queue stops; what landed stays. */
export function makeRefused(q) {
  if (!q || !q.on) return q || IDLE;
  return Object.freeze(Object.assign({}, q, { on: false, waiting: false, stop: 'refused' }));
}

/** Leaving the page: nothing more is sent (the send in flight is the worker's). */
export function makeCut(q) {
  if (!q || !q.on) return q || IDLE;
  return Object.freeze(Object.assign({}, q, { on: false, waiting: false, stop: 'cut' }));
}
