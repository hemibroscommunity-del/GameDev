/* ═══ v2.3.7191 (card PERF PR 12): WHAT THE TOP RAIL DRAWS, AS A KEY ═══
 *
 * v2.3.7182 put the top rail's 500 ms beat (ui/mobile/ZoneHeader.jsx) behind
 * drawOnChange (a view makes a KEY of everything it would draw, and draws
 * again only when the key changes or while something on it moves by the
 * clock).  The rail is BroTown's sibling, so that beat was its only redraw
 * from the game's state.  The key was the zone, the gold, the achievement
 * points, the XP bar and a term for the daily spin.  The rail also draws
 * (read from the code and played in node; none of it was seen on a phone):
 *   - TEST MODE (v2.3.3430: "a test character is never taken for a real
 *     one").  The owner turns test mode on or off in the Test panel, or a
 *     rejoin's state_sync changes it, and the tag does not follow until
 *     gold, AP, XP or the zone happens to change;
 *   - the place's name.  With the bar drawn (`?topbar=1`, the new frame) it
 *     is the land under you, which changes as you walk with the zone the
 *     same; off the Wheel it follows the trip home's clock and the depth;
 *   - the "+N AP" word's start.  The word needs a first reading taken on a
 *     draw AFTER the worker's achievement record has come (`known`); the
 *     record coming changed no key term, so with the points unchanged the
 *     first gain could go unsaid (apChip.js apRise: no first reading, no
 *     word);
 *   - with the bar drawn: its gold, which shows only once the worker's
 *     record is in (a record arriving with the same purse changed nothing in
 *     the key), the spin's slot (the worker's cap) and the Log out door (the
 *     Wheel's map, under the new menus).
 * And two terms did nothing or too much: the spin's read `.ready` and
 * `.nextAt` off `loginSpinBus.state`, which is a METHOD (always 0; the
 * button has its own subscription, so it is gone, not mended), and the XP
 * bar's kept the rail drawing twice a second while no bar is on screen (the
 * default look draws the stand-in, hud/NoTopBar.jsx, which has no XP bar).
 *
 * This is the key, made from what the render reads, in one place a node test
 * can hold (server/test/rail-look.test.mjs).  No imports: ZoneHeader's beat
 * hands in the facts, each read the way its render reads it.
 */

/** The rail's look.  `f`:
 *    bar      the top bar is drawn (topBar.js topBarLive); false: its stand-in
 *    zone     S.currentZone (the bar's logo and its clear title go by it)
 *    title    the words the title holds: the bar's always (placeName), the
 *             stand-in's only off the Wheel ('' on it: nothing is drawn)
 *    test     test mode is on (testMode.js testModeOn): the TEST MODE tag
 *    coins    S.rpg.coins: the "+N gold" word is said on the draw that sees
 *             it rise, bar or no bar
 *    ap       the achievement points (0 against a worker that grants none)
 *    apKnown  the worker's achievement record has come: the draw that takes
 *             the "+N AP" word's first reading
 *  and, read only while the bar is drawn:
 *    gold     the number its gold shows (topGold.js topGoldModel's `n`), null
 *             while it shows none
 *    spinCap  the worker offers the daily spin (the button's slot)
 *    door     Log out is on the bar (menus3Settings.js logoutOnBar)
 *    xpOn     the XP bar is up; xpAt, xpGain: its last gain
 *  Answers `{ key, moving }` for drawNow: `moving` while the XP bar is up
 *  (its white bar and its own end go by the clock, as before v2.3.7182). */
export function railLook(f) {
  const o = f || {};
  const bar = !!o.bar;
  const key = (bar ? 'B' : 'N') + '|' + (o.zone || '') + '|' + (o.title || '') + '|' + (o.test ? 'T' : '-')
    + '|' + (Number(o.coins) || 0) + '|' + (Number(o.ap) || 0) + (o.apKnown ? 'k' : '-');
  if (!bar) return { key, moving: false };
  const xp = !!o.xpOn;
  return {
    key: key + '|' + (o.gold == null ? '-' : o.gold) + '|' + (o.spinCap ? 's' : '-') + (o.door ? 'd' : '-')
      + '|' + (xp ? (o.xpAt || 0) + ':' + (o.xpGain || 0) : '0'),
    moving: xp,
  };
}
