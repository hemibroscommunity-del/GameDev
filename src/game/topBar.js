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
import { HUD_FACE_ART as FACE } from '../data/hudFaceArt.js';   /* v2.3.6934 (card OG part 14) */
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

/* ═══ v2.3.6934: THE BARS OUT TO THE RIGHT (card OG, part 14) ═══
   The owner, 2026-12-01: "Changed my mind on keeping resource bars inside the
   hud. Connect them all to the right of it and give them more room by
   lengthening them and making font larger and easier to read."  So the frame
   holds the face alone (public/ui/hud/face.png, tools/art/cut-hudface.mjs:
   the owner's frame with no slots, no empty well) and HP, MP and EN are three
   long bars in a steel plate cut from the same picture (a 9-slice), its left
   end tucked under the face's frame so the two are one piece of steel, run
   out to the minimap's air.  The group is drawn smaller than the slotted
   frame was where the room is short (upright on a phone), so the bars get the
   room: never shorter than RUN_MIN at its scale.  `?barsout=0` the bars back
   inside the frame (v2.3.6930's). */
/** `?barsout=0` (this visit): the bars back in the frame's slots. */
export function barsOutLive(search) { return !(typeof search === 'string' ? readerFor(search).sw('barsout') : sw('barsout')); }
/** The face's frame (face.png), warmed on the loading screen with frame.png. */
export const HUD_FACE_URL = '/ui/hud/face.png?v=2.3.6934';
export const HUD_FACE = Object.freeze({
  W: FACE.css.w,
  H: FACE.css.h,
  WINDOW: Object.freeze({ ...FACE.window }),
  /* the steel plate's 9-slice: its corner in FILE px, drawn at half that in CSS px (2 px a CSS px) */
  SLICE: FACE.slice,
});
export const HUD_BARS = Object.freeze({
  /* the plate's left end under the face's frame: past its round corner (12.5 px), so the plate's straight
     top and bottom fill the notch the corner leaves and the frame's right side reads as a divider */
  TUCK: 16,
  /* the plate's floor (the window's navy) is the picture's window: its insets and corner */
  IN_X: Math.round((FACE.css.w - FACE.window.x - FACE.window.w) * 10) / 10,
  IN_Y: FACE.window.y,
  /* air from the face's frame to the bars, and from the bars to the floor's right end */
  LEAD: 4, TAIL: 5,
  /* each bar's height and the steel between two (CSS px at scale 1): the window's height holds three */
  BAR_H: 16, GAP: 2.5,
  /* the plate's run past the face's frame, at scale 1: at least (the room the bars get) and at most */
  RUN_MIN: 140, RUN_MAX: 200,
  /* the numbers' size, a share of a bar's height (v2.3.6930's were 1.3 x a 6.6 px slot) */
  FONT: 0.9,
  /* the HUD's left and its air to the minimap (bigHud.js BIG_HUD LEFT, AIR) */
  LEFT: 8, AIR: 8,
});
const r2 = (n) => Math.round(n * 100) / 100;
/** THE GROUP: the face's frame and the bars' plate at scale `k` (frameScale's, or today's), in `avail`
 *  px from the HUD's left to the minimap's air (Infinity: no limit known).  The scale is lowered (to
 *  MIN_K at least) until the bars get RUN_MIN; the run is the rest of the room, RUN_MAX at most.  Every
 *  place is CSS px from the group's top left.  No page read: node tests it (hud-frame.test). */
export function barsGroup({ k = 1, avail = Infinity } = {}) {
  const B = HUD_BARS;
  let s = k > 0 ? k : 1;
  if (Number.isFinite(avail) && avail > 0) {
    const fit = Math.floor(avail / (HUD_FACE.W + B.RUN_MIN) * 100 + 1e-9) / 100;
    if (fit < s) s = Math.max(HUD_FRAME.MIN_K, fit);
  }
  const faceW = r2(HUD_FACE.W * s), faceH = r2(HUD_FACE.H * s);
  const room = Number.isFinite(avail) && avail > 0 ? avail - faceW : Infinity;
  const run = Math.max(B.RUN_MIN * s, Math.min(B.RUN_MAX * s, room));
  const w = Math.floor((faceW + run) * 2) / 2;
  const plateX = r2(faceW - B.TUCK * s);
  const x0 = r2(faceW + B.LEAD * s);
  const len = Math.floor((w - (B.IN_X + B.TAIL) * s - x0) * 2) / 2;
  const pad = (HUD_FACE.WINDOW.h - 3 * B.BAR_H - 2 * B.GAP) / 2;
  const bars = [0, 1, 2].map((i) => ({ x: x0, y: r2((B.IN_Y + pad + i * (B.BAR_H + B.GAP)) * s), w: len, h: r2(B.BAR_H * s) }));
  return {
    k: s, w, h: faceH, faceW, faceH,
    plate: { x: plateX, w: r2(w - plateX), h: faceH, edge: r2(HUD_FACE.SLICE / 2 * s),
      floor: { t: r2(B.IN_Y * s), r: r2(B.IN_X * s), b: r2(B.IN_Y * s), rad: r2(HUD_FACE.WINDOW.r * s) } },
    bars, fs: Math.round(B.BAR_H * s * B.FONT * 10) / 10,
  };
}
/** A bar's fill, px, on whole half-pixels (slotFillPx's rule at scale 1). */
export function barFillPx(bar, frac) { return slotFillPx({ w: bar.w }, frac, 1); }
/** Sideways the party chip and the status chips stand beside the whole group. */
export function groupBesideLeft(g) { return Math.round(8 + g.w + 8); }
/** The stack under the HUD at the group's height. */
export function groupStack(g) { return Math.round(g.h + HUD_FRAME.GAP); }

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
export function frameScale({ worldW, worldL = 0, short = false, worldH = 0, on = true, h = HUD_FRAME.H } = {}, hudScale) {
  if (!on || typeof hudScale !== 'function') return null;
  /* v2.3.6934: `h` the group's height at scale 1 (the face's frame alone, with the bars out) */
  const s = hudScale({ worldW, worldL, short, worldH, on: true, hudH: h + (short ? HUD_FRAME.SIDE_AIR : 0) });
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
