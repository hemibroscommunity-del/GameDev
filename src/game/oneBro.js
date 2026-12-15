/* ═══ v2.3.6924: ONE BRO TAB (card OG part 3; `?onebro=0` the two tabs, Gear and Bro, as before) ═══
 *
 * The owner, 2026-12-01, of a prototype: "I really like the system prototyped
 * here where "bro" is consolidated into one menu ... Also the tab to change
 * views to life skills. The 3 primary skills beneath the character are also
 * good. I don't want everything exactly as this prototype has it (like tapping
 * an item worn shows % of attack total and I don't want that)."
 *
 * Under the former look (`?ui2=0`, the default) Gear and Bro become ONE tab,
 * "Bro": the Gear tab's three panels (the bag | one card | Equipped, a Pet bar
 * under the nine), the middle card with two small folder tabs, Info and
 * Skills:
 *   Info    the full-body bro, his name and Lv, and beneath him three chips,
 *           Sword, Bow, Staff (the game's own words and order: BroPages'
 *           Weapon mastery, broStats BRO_WEAPONS), each "Lv N" and a thin XP
 *           bar; a tap opens that weapon's page in the card (its XP, its
 *           combat stats, the way to Points), a back arrow out;
 *   Skills  the ten life skills (data/lifeSkills.js LIFE_SKILLS) as picture
 *           tiles, as many across as fits them largest (skillTileFit,
 *           v2.3.6928); a tap opens that skill's page in the card.
 * A pick in the bag or the gear shows today's item card, as before.
 * What Bro's own page held that the one tab has no room for (Achievements
 * with its Titles, Homestead) are tiles under More; Clan and Pets were there.
 *
 * Pure rules, no page imports (node tests them: server/test/one-bro.test.mjs).
 * The card's state is ONE field with ONE transition (`oneBroTo`), kept in a
 * small store the card subscribes to (`oneBroBus`). */
import { readerFor, sw } from './switches.js';

/** Wanted: not turned off by `?onebro=0` (on by default). */
export function oneBroWanted(search) { return !(typeof search === 'string' ? readerFor(search).sw('onebro') : sw('onebro')); }
/** Live: wanted, and the former look (the new frame has its own Bro). */
export function oneBroLive(frame, search) { return !frame && oneBroWanted(search); }

/** The three chips, in the game's order (broStats BRO_WEAPONS: Sword, Bow, Staff). */
export const ONE_BRO_CHIPS = Object.freeze(['sword', 'bow', 'staff']);
export const ONE_BRO_TABS = Object.freeze(['info', 'skills']);
/** The More tiles the one tab sends Bro's other doors to (Clan and Pets have theirs). */
export const ONE_BRO_MORE = Object.freeze(['achievements', 'homestead']);
/** The life skills' grid: two across, five down. */
/* v2.3.6928 (card OG part 7): the ten life skills are PICTURE TILES, as the bag's beside them.  The owner,
   2026-12-01, after playing the grid on their iPhone: "I think improvements can be made to skills by making large
   picture representing that skill instead of labels and the skill on top of the thumbnail as a number."  The two by
   five grid of short names ("Woodw...", and sideways only a 12 px icon, a number and a bar: nobody could tell which
   skill was which) gave way to square tiles, as many across as gives the LARGEST square in the card's box, no
   scrolling.  The short names went with the labels (the full name is each tile's title and spoken label, and on
   its page). */

/**
 * The skills' tiles in a box `w` x `h` (the card's inner box, given by the band: no layout read): the columns,
 * rows and side in whole px of the largest square tile that fits `n` with `gap` between them.  A tie keeps the
 * fewer empty cells, then the fewer rows.
 */
export function skillTileFit(w, h, n = 10, gap = 3) {
  const W = Math.max(0, Number(w) || 0), Hh = Math.max(0, Number(h) || 0), N = Math.max(1, Math.floor(Number(n) || 1));
  let best = null;
  for (let cols = 1; cols <= N; cols++) {
    const rows = Math.ceil(N / cols);
    const tile = Math.max(0, Math.floor(Math.min((W - gap * (cols - 1)) / cols, (Hh - gap * (rows - 1)) / rows)));
    const empty = cols * rows - N;
    if (!best || tile > best.tile || (tile === best.tile && (empty < best.empty || (empty === best.empty && rows < best.rows)))) {
      best = { cols, rows, tile, empty };
    }
  }
  return Object.freeze({ cols: best.cols, rows: best.rows, tile: best.tile });
}

/** The row's ids under the one tab: Bro's own button ('hero') leaves; Gear ('dashboard') is Bro. */
export function oneBroRail(ids, live) {
  if (!live) return ids.slice();
  return ids.filter((id) => id !== 'hero');
}
/** The row's button a page lights or marks under the one tab: Bro's pages light the one tab. */
export function oneBroRailId(id, live) { return live && id === 'hero' ? 'dashboard' : id; }
/* v2.3.6932 (card OG part 12): the coach, the points arrow and the points' bubbles aimed at Bro's own button
   ([data-nav="hero"]) after the one tab took it off the row, and fell to the fold handle or to nothing (the
   tutorial's "Your quest" step, and the Login Key after it, could never come).  Which button IS Bro's is this one
   rule; nobody types the selector again.  `live`: the one tab drawn (oneBroLive: wanted, and not the new frame,
   where the Menu button wears [data-nav="hero"]). */
/** The id of the row's button that is Bro's now: Gear's ('dashboard', named Bro) under the one tab, else 'hero'. */
export function oneBroNavId(live) { return oneBroRailId('hero', !!live); }
/** ...and its selector. */
export function oneBroNavSel(live) { return '[data-nav="' + oneBroNavId(live) + '"]'; }

/* v2.3.6932 (card OG part 12): WHERE THE POINTS WINDOW'S x RETURNS TO.  Opened from a weapon's page in the one
   tab, its x puts the band back at rest; opened on Bro's page, its x goes back to the page.  It was a flag set at
   the chip and cleared only by that x: left by a rail tab or Close it stayed, and Points opened LATER from the
   Bro page shut the whole band on its x.  Now ONE field with ONE transition: set at the open, consumed at the
   close, dropped when the window is left by any other road.
     { open: 'onebro' }  opened from the one tab's chip;
     { open: 'page' }    opened on Bro's page;
     { close: true }     its x (the caller reads the field first);
     { left: true }      left by any other road (a rail tab, Close, the page shut, another window). */
export function pointsBackTo(st, act) {
  const s = st === 'onebro' ? 'onebro' : null;
  if (!act || typeof act !== 'object') return s;
  if (act.open === 'onebro') return 'onebro';
  if (act.open || act.close || act.left) return null;
  return s;
}
/** The field's store: `go` returns the field as it was (so a close reads where it returns to). */
export function makePointsBack() {
  let back = null;
  return {
    get state() { return back; },
    go(act) { const was = back; back = pointsBackTo(back, act); return was; },
  };
}
export const pointsBack = makePointsBack();

/** The card's start: Info, no page open. */
export const ONE_BRO_START = Object.freeze({ tab: 'info', page: null });

const okPage = (p) => !!p && ((p.kind === 'weapon' && ONE_BRO_CHIPS.indexOf(p.cat) >= 0)
  || (p.kind === 'life' && typeof p.key === 'string' && p.key.length > 0)
  || p.kind === 'character' || p.kind === 'lifeskills');   /* v2.3.7116: the Skills list's two doors (card OG part 42) */
/* v2.3.7116 (card OG part 42, the owner's showcase mockup; src/game/broShow.js): the Skills tab is a LIST of
   doors (Character, Sword, Bow, Staff, Life skills).  A weapon's page opened from it stays on Skills (`tab`), and
   a life skill opened from the Life skills page goes back to that page (`up`), so back returns where you came
   from.  Without a `tab`, a weapon's page is on Info and a life skill's `up` is none: as before. */
const PAGE_TAB = Object.freeze({ weapon: 'info', life: 'skills', character: 'skills', lifeskills: 'skills' });

/**
 * The card's one transition.  `act`:
 *   { tab: 'info' | 'skills' }       a folder tab (its page closed);
 *   { open: { kind: 'weapon', cat } } a chip's page (on Info);
 *   { open: { kind: 'life', key } }   a life skill's page (on Skills);
 *   { open: { kind: 'character' } }   (v2.3.7116) Character's page (on Skills);
 *   { open: { kind: 'lifeskills' } }  (v2.3.7116) the ten tiles as a page (on Skills);
 *     a weapon's `open` may name its tab ({ kind: 'weapon', cat, tab: 'skills' }: from the list); a life skill
 *     opened on the Life skills page keeps it as its `up`;
 *   { back: true }                   the page closed (to its `up`, if it has one), the tab kept;
 *   { reset: true }                  the start.
 * Anything else leaves the state as it is (the same object).
 */
export function oneBroTo(st, act) {
  const s = st && ONE_BRO_TABS.indexOf(st.tab) >= 0 ? st : ONE_BRO_START;
  if (!act || typeof act !== 'object') return s;
  if (act.reset) return ONE_BRO_START;
  if (act.back) return s.page ? Object.freeze({ tab: s.tab, page: s.page.up || null }) : s;
  if (typeof act.tab === 'string') {
    if (ONE_BRO_TABS.indexOf(act.tab) < 0) return s;
    return s.tab === act.tab && !s.page ? s : Object.freeze({ tab: act.tab, page: null });
  }
  if (act.open) {
    const p = act.open;
    if (!okPage(p)) return s;
    const tab = p.kind === 'weapon' && ONE_BRO_TABS.indexOf(p.tab) >= 0 ? p.tab : PAGE_TAB[p.kind];
    let page;
    if (p.kind === 'weapon') page = Object.freeze({ kind: 'weapon', cat: p.cat });
    else if (p.kind === 'life') {
      const up = s.page && s.page.kind === 'lifeskills' ? s.page : null;   /* v2.3.7116: back to the ten */
      page = up ? Object.freeze({ kind: 'life', key: p.key, up }) : Object.freeze({ kind: 'life', key: p.key });
    } else page = Object.freeze({ kind: p.kind });
    if (s.tab === tab && s.page && s.page.kind === page.kind && s.page.cat === page.cat && s.page.key === page.key) return s;
    return Object.freeze({ tab, page });
  }
  return s;
}

/** The card's store: one state, one way to change it, and its listeners. */
export function makeOneBroBus() {
  let state = ONE_BRO_START;
  const ls = new Set();
  return {
    get state() { return state; },
    go(act) {
      const n = oneBroTo(state, act);
      if (n === state) return state;
      state = n;
      ls.forEach((fn) => { try { fn(state); } catch (e) { /* a listener's own fault */ } });
      return state;
    },
    subscribe(fn) { ls.add(fn); return () => ls.delete(fn); },
  };
}
export const oneBroBus = makeOneBroBus();

/** A thin bar's fill, 0..1, from { prog, thresh } (null at the cap: full). */
export function xpFrac(xp) {
  if (!xp) return 1;
  const t = Number(xp.thresh) || 0;
  if (!(t > 0)) return 0;
  return Math.max(0, Math.min(1, (Number(xp.prog) || 0) / t));
}
