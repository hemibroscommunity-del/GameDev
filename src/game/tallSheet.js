/* ═══ v2.3.7360: THE TALL READING SHEET ON A PHONE ON ITS SIDE (card SHT PR 1; card UIF's lane 4) ═══
 *
 * The owner, 2026-12-16 (about 14:30 UTC), answering Gemini's one question
 * ("Do you want to keep the live world visible behind reference menus like the
 * Codex and More on sideways phone, or are you open to letting non-combat menus
 * expand into a taller overlay?"): "I'm ok with allowing taller overlay on
 * sideways phone".
 *
 * That relaxes, FOR READING PAGES ON A SIDEWAYS PHONE ONLY, the band's third
 * (the owner's hard lock of v2.3.1258; sheetGeometry.js barHeight: 130 of a
 * 390 px screen).  Under the band's 48 px button row the third left 82 px of
 * page: the Codex opened with no pager in view, Life Skills showed 40 px of a
 * 68 px row, More was 22 px icon strips with no names (the menu review of
 * 2026-12-15, screens 48 to 55; docs/design/ui-review-2026-12-15/).
 *
 * THE RULE.
 *   - A READING page (the Codex and its pages, Quests, Ranks' pages, Life
 *     Skills, Bro's reading pages, More and its pages: Settings, Social,
 *     Achievements, Journey, Notifications, About, Pets, Feedback, Account)
 *     opens as a taller sheet: 70% of the visible height, never under 60% nor
 *     over 75%, its top under the status frame where that still leaves 60%.
 *     The world stays visible above it (the owner's "overlay": the canvas does
 *     not resize; the sheet lies over its lower part).
 *   - A FIGHT page keeps the band: the bag, gear, the resting row, Points
 *     (`hero`, the page the Points button opens), and any page not named here
 *     (a page nobody listed never grows by surprise).
 *   - A page opened FROM a reading page (an item from the Codex's drops) stays
 *     tall unless it is a fight page itself: the sheet does not jump in the
 *     middle of a reading route.
 *   - Every other device is unchanged: an upright phone, a tablet, a computer
 *     (only bandSideways(): the one band, wider than tall, at most 500 px tall,
 *     no mouse), and `?tallsheet=0` gives back the band's third exactly.
 *
 * No imports: node's suite (server/test/tall-sheet.test.mjs) reads it alone;
 * the page's side is src/ui/mobile/sheet/tallSheetWire.js. */

/** The share of the visible height the tall sheet takes, and its bounds. */
export const TALL_SHARE = 0.70;
export const TALL_MIN_SHARE = 0.60;
export const TALL_MAX_SHARE = 0.75;
/** Clear between the status frame's foot and the sheet's top edge, px. */
export const TALL_HUD_GAP = 6;
/** Back and Close on the tall sheet: the touch minimum (UI-BIBLE, 44 pt). */
export const TALL_TAP_PX = 44;

/* The reading pages, by the band's page ids (BottomDashboard PANELS; under
   `?ui2=1` the frame's own). A Set, not a plain object: ids come from the bus
   (CLAUDE.md §3, '__proto__'). */
const READING = new Set([
  'encyclopedia',                                   /* the Codex */
  'quests', 'questDetail',                          /* Quests */
  'leaderboard', 'ranksGroup', 'ranksPoints', 'ranksBoard',   /* Ranks' pages */
  'skills',                                         /* Life Skills */
  'self', 'stats',                                  /* Bro's reading pages (Overview, Progress) */
  'more', 'settings', 'social', 'clan', 'guild', 'achievements', 'journey',
  'notifications', 'about', 'pets', 'feedback', 'account',     /* More and its pages */
  'menu', 'socialHub', 'settingsHub',               /* the new frame's (`?ui2=1`) doors */
]);
/* the families whose every page is a reading page (codexMonster, featsRare,
   petsOne, ranksBoard, questsDaily, lifeMining...) */
const READING_FAMILIES = /^(codex|feats|pets|ranks|quests?|life)[A-Z0-9]/;
/* the fight pages: never tall, even opened from a reading page */
const FIGHT = new Set(['dashboard', 'bag', 'inventory', 'gear', 'hero', 't2']);

/** Is this page id a reading page? */
export function isReadingPage(id) {
  const p = typeof id === 'string' ? id : '';
  if (!p || FIGHT.has(p)) return false;
  return READING.has(p) || READING_FAMILIES.test(p);
}

/** Does the open page take the tall sheet?  `top` the page in front (the
 *  stack's last), `root` the page the route began at (the stack's first). */
export function pageWantsTall(top, root) {
  const t = typeof top === 'string' ? top : '';
  if (!t || FIGHT.has(t)) return false;
  return isReadingPage(t) || isReadingPage(root);
}

/** The tall sheet's height in CSS px, or 0 for "keep the band".
 *  o.on        the switch (`?tallsheet=0` false)
 *  o.side      a phone on its side over the one band (bandSideways())
 *  o.open      a page is open (the bus's mode 'expanded')
 *  o.top, o.root   the stack's ends (pageWantsTall)
 *  o.heroSection   the Bro window, when the top page is hero
 *  o.vh        the visible height, px
 *  o.hudBottom the status frame's foot from the screen's top, px (0: unknown)
 *  o.inset     the home indicator's inset the band adds under its height, px */
export function tallSheetPx(o) {
  const a = o || {};
  if (!a.on || !a.side || !a.open) return 0;
  // v2.3.7361. Equipment shares the hero page with Points. Only its
  // Overview window reads as a sheet, never the card or the Build section.
  const equipment = a.top === 'hero' && a.heroSection === 'Overview';
  if (!equipment && !pageWantsTall(a.top, a.root)) return 0;
  const vh = Number(a.vh) || 0;
  if (!(vh > 0)) return 0;
  const lo = Math.round(vh * TALL_MIN_SHARE);
  const hi = Math.round(vh * TALL_MAX_SHARE);
  let h = Math.round(vh * TALL_SHARE);
  const foot = Number(a.hudBottom) || 0;
  if (foot > 0) {
    /* its top under the status frame: the sheet's top edge is vh - h - inset */
    const room = vh - (Number(a.inset) || 0) - foot - TALL_HUD_GAP;
    h = Math.min(h, room);
  }
  return Math.max(lo, Math.min(hi, h));
}

/** A hit taken while the tall sheet is open, outside a safe place, folds it
 *  back (the menus3 rule, src/game/menus3Close.js menus3HitStep: no fight is
 *  fought blind).  `seen` the hurt stamp read last, `stamp` S.lastDamageTaken
 *  now.  { seen, fold }: fold true once for a new hit while tall and unsafe; a
 *  hit with the sheet shut only moves `seen`. */
export function tallHitStep(seen, stamp, tall, safe) {
  const t = Number(stamp) || 0;
  const was = Number(seen) || 0;
  if (!(t > was)) return { seen: was, fold: false };
  return { seen: t, fold: !!tall && !safe };
}
