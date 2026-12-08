/* ═══ v2.3.7005: WHERE THE FARMER'S MOVES ARE WANTED (card FRM PR 5) ═══
 *
 * The farm's own moves (the hoe, the watering can, the kneel: effectsRenderer
 * _makeFarm) were made on your farm and let go of off it.  Farming anywhere
 * in BroTown (docs/specs/farm-anywhere.md §7, §8; the owner's choice 8) plays
 * them in the Wheel's town too:
 *   - on the farm, always (as before);
 *   - in the Wheel once a town step has asked for them (S._townTools, set by
 *     game/farmTrip.js holdTownTools, cleared by game/townWork.js as you
 *     leave the safe ground, which lets them go);
 *   - everywhere, with `?farmtools=login` (made at login instead: the other
 *     way of the owner's choice 8, for the owner to try).
 * And where they are DRAWN, yours and another player's: on the farm and in
 * the Wheel (a phone without them made draws a peer standing, as an older
 * phone does).
 *
 * One import, the page's switch reader (no imports of its own): node tests
 * this (tools/guards/town-plots.test.mjs). */
import { sw, swValue } from './switches.js';

/* the stand-in's reason in town (standIns.js `why`) */
export const FARM_TOOLS_TOWN = 'town';

/** `?farmtools=login`: the moves made behind the login screen, kept */
export function farmToolsAtLogin() {
  try { return swValue('farmtools') === 'login'; } catch (e) { return false; }
}

/* ═══ v2.3.7011 (card FRM): `?farmearly=1`, THE MOVES MADE WHEN THE SQUARE SHOWS ═══
   The first town dig of a session waited behind "Getting your tools…" while
   the moves were made (on the body bake's worker since v2.3.7010): 4.4 s from
   tap to plot on a session's box, a later dig 2.0 s.  With this switch the
   making starts, unveiled, as soon as the dig square first shows (a shovel in
   the bag, on ground you may dig: game/townWork.js), so the tap finds them
   made.  It moves a load (the moves' 5 to 6 MB, from the first tap to the
   first square): the owner's call (CLAUDE.md §7), so it is OFF by default and
   his word turns it on.  Off, nothing here is asked and the game is today's
   (tools/guards/town-plots.test.mjs §9). */
export function farmEarlyOn() {
  try { return !!sw('farmearly'); } catch (e) { return false; }
}

/** Should the farmer's moves be made (and kept) now? */
export function farmToolsWanted(S) {
  if (!S) return false;
  if (S.currentZone === 'farm_home') return true;
  if (farmToolsAtLogin()) return true;
  return S.currentZone === 'wheel' && !!S._townTools;
}

/** Is `zone` one where a farmer's step is drawn (and your `ex` carries it)? */
export function farmMovesZone(zone) {
  return zone === 'farm_home' || zone === 'wheel';
}
