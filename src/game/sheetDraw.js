/* ═══ v2.3.6933: ELO, ATK AND DEF ON THE SCREEN (card OG part 13) ═══
 *
 * The owner, 2026-12-01: "I like the concept of ATK and DEF and ELO", "yes
 * make elo be your strength number", then "Still waiting on the elo, ATK, and
 * def..".  The worker works the numbers out (power.js sheetOf) and the phone
 * keeps them (playerSheet.js); these are the rules the screens draw them by:
 *
 *   YOUR OWN (Bro's Info, OneBroCard.jsx): the three of the weapon you HOLD,
 *   so they always agree (ELO is made of that ATK and that DEF); a swap of
 *   weapon changes all three.  No sheet yet, the cap off, or no weapon of
 *   that style (its ELO 0): no row at all -- never zeros, never a skeleton.
 *   A PLAYER YOU INSPECT (DashInspect.jsx): their BEST style's three, the one
 *   whose ELO is their `power` (the first in Melee, Bow, Magic on a tie), with
 *   the word of its weapon.
 *   A NUMBER: whole, with commas, said short past 9,999 as the top bar says a
 *   big purse ("12.4K", barNumbers.js), so a level-40 DEF fits a small button.
 *
 * Pure rules: node tests them (server/test/sheet-draw.test.mjs). */
import { barNumber } from './barNumbers.js';

/** The worker's three styles, in its order (playerSheet.js SHEET_STYLES). */
export const DRAW_STYLES = Object.freeze(['melee', 'bow', 'magic']);
/** The hand a player holds (rpg.activeSlot) -> its style on the sheet. */
const HAND_STYLE = Object.freeze({ melee: 'melee', ranged: 'bow', staff: 'magic' });
/** A style -> its weapon's cell (the one Bro tab's chips: Sword, Bow, Staff). */
export const STYLE_CAT = Object.freeze({ melee: 'sword', bow: 'bow', magic: 'staff' });
/** ...and the Points window's lane for it (POINT_LANES' keys; prog3ActiveCat). */
export const STYLE_LANE = Object.freeze({ melee: 'sword', bow: 'bow', magic: 'staff' });
/** The Points window's lane of the shared stats (statWindow.jsx SHARED_LANE). */
export const SHARED_LANE_KEY = 'shared';
/** Past this a number is said short. */
export const SHEET_SHORT_AT = 10000;

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** The style of the weapon in hand: `activeSlot` 'melee' | 'ranged' | 'staff' (anything else: melee). */
export function heldStyle(activeSlot) {
  return own(HAND_STYLE, activeSlot) ? HAND_STYLE[activeSlot] : 'melee';
}

/** A sheet's best style: the one whose ELO is highest (the first on a tie), or null with none above 0. */
export function bestStyle(sheet) {
  if (!sheet || typeof sheet !== 'object' || sheet.refused) return null;
  let best = null, top = 0;
  for (const s of DRAW_STYLES) {
    const e = own(sheet, s) ? whole(sheet[s] && sheet[s].elo) : 0;
    if (e > top) { top = e; best = s; }
  }
  return best;
}

/** The three of one style to draw: { style, cat, elo, atk, def }, or null when there is nothing to draw. */
export function sheetRow(sheet, style) {
  if (!sheet || typeof sheet !== 'object' || sheet.refused) return null;
  if (DRAW_STYLES.indexOf(style) < 0 || !own(sheet, style)) return null;
  const r = sheet[style];
  const elo = whole(r && r.elo);
  if (!elo) return null;
  return Object.freeze({ style, cat: STYLE_CAT[style], elo, atk: whole(r.atk), def: whole(r.def) });
}

/** Your own row: the weapon you hold.  `sheet` sheetOwn(); `live` the cap (sheetLive). */
export function ownRow(sheet, activeSlot, live) {
  return live ? sheetRow(sheet, heldStyle(activeSlot)) : null;
}
/** A peer's row: their best style.  `sheet` sheetPeer() (null, a refusal or another player's: none). */
export function peerRow(sheet, id) {
  if (!sheet || id == null || String(sheet.id) !== String(id)) return null;
  return sheetRow(sheet, bestStyle(sheet));
}

/** A number as the screens say it: "482", "1,800", "12.4K". */
export function sheetNum(n) { return barNumber(whole(n), true, SHEET_SHORT_AT); }

/** The ELO line's fill, 0..1: the index's own scale, 3,000 the control at half, 6,000 full (a level-1 bro reads
 *  about 300, a sliver; a strong level-40 one near 5,000). */
export const ELO_FULL = 6000;
export function eloFrac(elo) { return Math.max(0, Math.min(1, whole(elo) / ELO_FULL)); }

/* ── a player you inspect: what their sheet fills in the band's three panels ── */
/** The nine cells, in Gear's order (dashInspect.js NINE; playerSheet.js SHEET_SLOTS). */
export const SHEET_CELLS = Object.freeze(['sword', 'bow', 'staff', 'chest', 'legs', 'cape', 'shield', 'amulet', 'gem']);
/** The nine from the sheet's `worn`: each { cell, piece } (null where nothing is worn). */
export function sheetGearGrid(worn) {
  const w = worn && typeof worn === 'object' ? worn : null;
  return SHEET_CELLS.map((cell) => ({ cell, piece: own(w, cell) && w[cell] && typeof w[cell] === 'object' ? w[cell] : null }));
}
/** Their weapon levels from the sheet's `wl` ({sword, bow, staff}) in the profile's form ({melee, bow, staff}),
 *  as dashInspect.js peerWeaponLevels reads them; null without a sheet. */
export function sheetCombat(sheet) {
  if (!sheet || sheet.refused || !sheet.wl || typeof sheet.wl !== 'object') return null;
  return { melee: whole(sheet.wl.sword) || 1, bow: whole(sheet.wl.bow) || 1, staff: whole(sheet.wl.staff) || 1 };
}
/** Their ten life skills' levels in the form lifeProfile.js reads another player's (`who.lifeSkills`), or null. */
export function sheetLifeWho(sheet) {
  if (!sheet || sheet.refused || !sheet.skills || typeof sheet.skills !== 'object') return null;
  const ls = Object.create(null);
  for (const k of Object.keys(sheet.skills)) ls[k] = { level: whole(sheet.skills[k]) || 1 };
  return { lifeSkills: ls };
}
/** The sheet itself when it is this player's and not a refusal (else null: the panels stay as today's). */
export function peerSheetFor(sheet, id) {
  return sheet && id != null && !sheet.refused && String(sheet.id) === String(id) ? sheet : null;
}
