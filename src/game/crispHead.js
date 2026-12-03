/* ═══ v2.3.6959: THE HEAD, CLEAN: ITS SWITCH AND ITS SIZE (card OG part 38) ═══
 * The owner, 19:27 UTC 2026-12-02: "keep everything the size it was (including
 * the bro hair layered on top) but process it to make the lines look cleaner".
 * The headshot is composed at CRISP_HEAD_SCALE times its old 96 px with every
 * piece drawn nearest (rendering/characterPortrait.js portraitDataUrl's
 * `crispScale`), and the HUD draws the 288 px picture pixelated where the
 * screen shows it that many device pixels or more (ui/hud/HudFrame.jsx).
 * Here, alone, so the HUD reads it without importing the portrait's bake
 * (char-hud 9d: the dashboard's one bake).  `?crisphead=0`: the soft 96 px.
 * No imports but the switch reader: node tests it.
 */
import { sw } from './switches.js';

export const CRISP_HEAD_SCALE = 3;
/** The crisp head's side in px (characterPortrait.js HEAD_CROP's 96 times the scale). */
export const CRISP_HEAD_PX = 96 * CRISP_HEAD_SCALE;
/** `?crisphead=0` (this visit): the soft 96 px headshot, as before v2.3.6959. */
export function crispHeadOn() { return !sw('crisphead'); }
