/* ═══ v2.3.6930: NO TOP BAR; THE FRAMED HUD; YOUR NAME PLATE BACK (card OG, part 9) ═══
 *
 * The owner, 2026-12-01, with one picture (assets/icons-source/
 * owner-2026-12-01-hudframe/sheet.png): "remove the whole top bar and move its
 * controls into More. The logo and logout button take up valuable screen
 * space, while settings are easy to reach from a menu. Coin count is already
 * shown in inventory. Use this for the player HUD and just fill the resource
 * bars. Put the player name and level back as the name plate below your
 * character (I think it was below the character before). You don't have to use
 * the new nameplate in this sprite sheet use the old one".
 *
 * So, under the former look (`?ui2=0`, the default; the new frame keeps its
 * own bar and HUD):
 *   - NO TOP BAR (src/ui/mobile/ZoneHeader.jsx is not drawn): its controls are
 *     More's (Settings and Account's Log out were there; the Free daily spin
 *     is a tile while a spin is ready, counted on More's badge: spinTileShown);
 *     the coins are the bag's; the logo is gone from play.  What the bar held
 *     that is not a control stands in src/ui/hud/NoTopBar.jsx: the Test
 *     panel's door (a 1.2 s hold, now on your HUD), TEST MODE, the zone's name
 *     off the Wheel (where no minimap plate names it) and the top edge the
 *     minimap measures (the notch's room, nothing more);
 *   - THE PLAYER HUD is the owner's frame (src/ui/hud/HudFrame.jsx): the face
 *     in its window, the three slots filled as HP, MP and EN, no words and no
 *     numbers ("just fill the resource bars"), laid out by the picture's own
 *     measured holes (src/data/hudFrameArt.js, cut by tools/art/cut-hudframe.mjs);
 *   - YOUR NAME PLATE under your bro again (game/ownPlate.js nameDrawn
 *     `framed`): the game's old plate, the one other players wear.
 * `?topbar=1` (this visit) gives back all of today's: the bar, v2.3.6923's
 * HUD with its name and bars, no plate under you.
 *
 * No React and no read of the page's layout here: node tests it
 * (tools/guards/hud-frame.test.mjs).
 */
import { readerFor, sw } from './switches.js';
import { HUD_FRAME_ART as ART } from '../data/hudFrameArt.js';
import { ui2FrameOn } from '../ui/mobile/ui2Frame.js';   /* relative: node's suites import this file */

/** `?topbar=1`: today's bar and HUD back on this visit. */
export function topBarWanted(search) { return typeof search === 'string' ? readerFor(search).sw('topbar') : sw('topbar'); }
/** Is the top bar drawn?  Under the new frame (`frame` true) always, as
 *  before; under the former look only with `?topbar=1`. */
export function topBarLive(frame, search) { return !!frame || topBarWanted(search); }
/** Is the framed HUD (and your own plate) the look?  Wherever the bar is not. */
export function hudFrameLive(frame, search) { return !topBarLive(frame, search); }
/** The page's: is the framed HUD the look here (the new frame read from the page)? */
export function hudFrameNow(search) { return hudFrameLive(ui2FrameOn(), search); }

/** The frame's picture (tools/art/cut-hudframe.mjs), warmed on the loading screen (controlsPreload.js). */
export const HUD_FRAME_URL = '/ui/hud/frame.png?v=2.3.6930';

/* ═══ THE FRAME'S LAYOUT, CSS px at scale 1 (the picture's own, measured) ═══ */
export const HUD_FRAME = Object.freeze({
  W: ART.css.w,
  H: ART.css.h,
  WINDOW: Object.freeze({ ...ART.window }),
  SLOTS: Object.freeze(ART.slots.map((s) => Object.freeze({ ...s }))),
  /* the stack under the HUD (the status chips, the party chip): its gap, ogHud's */
  GAP: 4,
  /* the least scale sideways, where the room over the controller is short (ogHud's) */
  MIN_K: 0.7,
  /* sideways, the air over the stick's lobe (ogHud's SIDE_AIR) */
  SIDE_AIR: 20,
});
/** The slots' order, top to bottom: HP, MP, EN (ogHud.js OG_VITALS' kinds). */
export const FRAME_VITALS = Object.freeze(['hp', 'mana', 'stamina']);
/** The stack under the HUD (game.css --bt-charhud-h), px, at scale `k`. */
export function frameStack(k) { return Math.round(HUD_FRAME.H * (k > 0 ? k : 1) + HUD_FRAME.GAP); }
/** Sideways the party chip and the status chips stand beside the HUD: their left, px. */
export function frameBesideLeft(k) { return Math.round(8 + HUD_FRAME.W * (k > 0 ? k : 1) + 8); }

/** A slot's fill: its share of the slot (0..1) as a whole-pixel width at
 *  scale `k`, so a value that does not move never redraws. */
export function slotFillPx(slot, frac, k) {
  const f = Math.max(0, Math.min(1, Number(frac) || 0));
  return Math.round(slot.w * (k > 0 ? k : 1) * f * 2) / 2;
}

/** THE FREE DAILY SPIN's tile on More: shown only while a spin is ready
 *  (the worker said so, `avail`), and only where the worker can spin
 *  (caps.loginspin).  Its count on More's badge is the same answer, 1 or 0. */
export function spinTileShown(spin, caps) {
  return !!(spin && spin.known && spin.avail && caps && caps.loginspin);
}

/** THE GROUP'S SCALE, ogHud.js ogHudScale's rule for THIS group's height:
 *  the HUD grows as today's does (bigHud.js hudScale), and sideways it is
 *  drawn as tall as the room over the controller's stick allows, never under
 *  MIN_K.  `on` false (`?bighud=0`, a computer): null, today's (1, sideways .92). */
export function frameScale({ worldW, worldL = 0, short = false, worldH = 0, on = true } = {}, hudScale) {
  if (!on || typeof hudScale !== 'function') return null;
  const s = hudScale({ worldW, worldL, short, worldH, on: true, hudH: HUD_FRAME.H + (short ? HUD_FRAME.SIDE_AIR : 0) });
  let k = s.k;
  if (short && s.tall < k) k = Math.max(HUD_FRAME.MIN_K, Math.floor(s.tall * 100 + 1e-9) / 100);
  return { k, w: Math.round(HUD_FRAME.W * k * 100) / 100, h: Math.round(HUD_FRAME.H * k * 100) / 100 };
}

/** More's spin tile and its count on More's badge (1 or 0): only with no top
 *  bar (`frame` false, no `?topbar=1`), where the bar's own button is not. */
export function spinOnMore(S, frame, spin) {
  if (topBarLive(frame)) return 0;
  return spinTileShown(spin, S && S._serverCaps) ? 1 : 0;
}
