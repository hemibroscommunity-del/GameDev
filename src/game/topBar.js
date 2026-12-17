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
  /* v2.3.6946 (card OG part 26): the bars' length under `?hudshort` (the default), a share of the run above */
  SHORT: 0.5,
  /* the numbers' width, a share of their size: a tabular digit, the slash, the spacing (a bold sans-serif's,
     estimated, a little wide: "102/102" at 14.4 px drew 52 px wide and is told 54.7; nothing is measured), and the least air either side; past it a bar shows its current value */
  DIGIT_EM: 0.55, SLASH_EM: 0.36, SPACE_EM: 0.02, NUM_AIR: 2,
});
const r2 = (n) => Math.round(n * 100) / 100;
/** THE GROUP: the face's frame and the bars' plate at scale `k` (frameScale's, or today's), in `avail`
 *  px from the HUD's left to the minimap's air (Infinity: no limit known).  The scale is lowered (to
 *  MIN_K at least) until the bars get RUN_MIN; the run is the rest of the room, RUN_MAX at most.  Every
 *  place is CSS px from the group's top left.  No page read: node tests it (hud-frame.test). */
/* v2.3.6957 (card OG part 36): `head` the face's share of its size at scale `k` (HEAD_SIZE.K, `?headsize=0` 1):
   the face's frame and the portrait drawn that much smaller from the group's top left; the bars, their plate,
   their numbers, the scale and the run are reckoned from the face's FULL size as before (so they keep today's
   size), and slide left to sit against the smaller frame: the group is narrower by the face's freed width. */
export function barsGroup({ k = 1, avail = Infinity, short = false, head = 1 } = {}) {
  const B = HUD_BARS;
  let s = k > 0 ? k : 1;
  if (Number.isFinite(avail) && avail > 0) {
    const fit = Math.floor(avail / (HUD_FACE.W + B.RUN_MIN) * 100 + 1e-9) / 100;
    if (fit < s) s = Math.max(HUD_FRAME.MIN_K, fit);
  }
  const hk = head > 0 && head < 1 ? head : 1;
  const fullW = r2(HUD_FACE.W * s), plateH = r2(HUD_FACE.H * s);   /* today's face: the run's and the plate's */
  const faceW = r2(HUD_FACE.W * s * hk), faceH = r2(HUD_FACE.H * s * hk);
  const room = Number.isFinite(avail) && avail > 0 ? avail - fullW : Infinity;
  const run = Math.max(B.RUN_MIN * s, Math.min(B.RUN_MAX * s, room));
  let w = Math.floor((fullW + run) * 2) / 2;
  const plateX = r2(faceW - B.TUCK * s * hk);
  const x0full = r2(fullW + B.LEAD * s);
  const x0 = r2(faceW + B.LEAD * s);
  const len0 = Math.floor((w - (B.IN_X + B.TAIL) * s - x0full) * 2) / 2;
  if (x0 !== x0full) w = Math.round((w - (x0full - x0)) * 2) / 2;   /* v2.3.6957: the bars as long as before, nearer the face */
  /* v2.3.6946 (card OG part 26): half as long (`short`, hudShortLive's): the bars are half of the run above,
     whole half-pixels, and the plate's right end follows them with the same air (TAIL and the floor's
     inset), so the face, its scale and the bars' height and numbers stay as they were */
  const len = short ? Math.floor(len0 * B.SHORT * 2) / 2 : len0;
  if (short) w = Math.round((x0 + len + (B.IN_X + B.TAIL) * s) * 2) / 2;
  const pad = (HUD_FACE.WINDOW.h - 3 * B.BAR_H - 2 * B.GAP) / 2;
  const bars = [0, 1, 2].map((i) => ({ x: x0, y: r2((B.IN_Y + pad + i * (B.BAR_H + B.GAP)) * s), w: len, h: r2(B.BAR_H * s) }));
  return {
    k: s, w, h: plateH, faceW, faceH, fk: s * hk,
    plate: { x: plateX, w: r2(w - plateX), h: plateH, edge: r2(HUD_FACE.SLICE / 2 * s),
      floor: { t: r2(B.IN_Y * s), r: r2(B.IN_X * s), b: r2(B.IN_Y * s), rad: r2(HUD_FACE.WINDOW.r * s) },
      /* v2.3.6957: a face shorter than the plate leaves the plate's tucked end bare under it: that end rounded
         off as the face's own corner (a clip on the plate; 0: none) */
      round: hk < 1 ? r2(HEAD_SIZE.CORNER * s * hk) : 0,
      clip: hk < 1 ? plateClip(r2(HEAD_SIZE.CORNER * s * hk)) : null },
    bars, fs: Math.round(B.BAR_H * s * B.FONT * 10) / 10,
  };
}
/* ═══ v2.3.6957: THE PORTRAIT ABOUT 15% SMALLER (card OG part 36; `?headsize=0` today's) ═══
   The owner, about 15:05 UTC 2026-12-02, on an upright iPhone: "Shrink the portrait of character in HUD by
   about 15%".  The face's frame and the bro's head in it are drawn at K (0.85) of today's side, from the
   group's top left (the corner's anchor kept); the bars, their numbers and their plate keep today's size and
   move left with the frame's right side (barsGroup `head`).  Not chosen: the whole corner, bars too, smaller.
   The Bro button's portrait in the dashboard is not this. */
export const HEAD_SIZE = Object.freeze({
  K: 0.85,
  /* the face frame's outer corner (face.png, CSS px at scale 1): the plate's bare end is rounded to it */
  CORNER: 12.5,
});
/** The plate's clip with its left end rounded `r` px (a CSS clip-path: a DOM clip, never a mask). */
export function plateClip(r) { return 'inset(0px 0px 0px 0px round ' + r + 'px 0px 0px ' + r + 'px)'; }
/** v2.3.6959 (card OG part 38; the owner, 19:27 UTC 2026-12-02: "Resizing of HUD isn't what I meant ... keep
 *  everything the size it was ... but process it to make the lines look cleaner. The only re[a]son I wanted it
 *  smaller is because it looked like low definition"): the frame and the portrait at their size BEFORE v2.3.6957
 *  again by default, the portrait drawn clean instead (`?crisphead`, characterPortrait.js).  `?headsize=1` (this
 *  visit): v2.3.6957's 0.85. */
export function headSizeLive(search) { return !!(typeof search === 'string' ? readerFor(search).sw('headsize') : sw('headsize')); }
/** The face's share of its size: K under `?headsize=1`, else 1. */
export function headShare(live) { return live === false ? 1 : HEAD_SIZE.K; }

/* ═══ v2.3.6946: THE HUD HALF AS LONG (card OG, part 26) ═══
   The owner, about 06:39 UTC 2026-12-02, on an upright iPhone: "Shorten HUD resource bar and container
   areas by 50% lengthwise. Make character portrait not get cut off by container as it currently is and
   actually appear to lay in layer on top slightly (edges of hair can lay above etc)".  So the bars are half
   of v2.3.6934's (barsGroup `short`) and the steel plate ends with them; the face keeps its size.  The
   portrait is drawn OVER the face's frame, whole, its hair free to lie over the rim (HudFrame.jsx; hudArt.css
   .bt-hudframe__head; the window's navy stays in the window).  `?hudshort=0` (this visit): v2.3.6934's. */
/** `?hudshort=0` (this visit): the long bars and the face inside its window, v2.3.6934's HUD. */
export function hudShortLive(search) { return !(typeof search === 'string' ? readerFor(search).sw('hudshort') : sw('hudshort')); }
/** The words on a bar of width `w` at size `fs`: "current/max" while they fit (estimated, never measured),
 *  else the current value alone (the colour and the fill still say the rest). */
export function barNumText(cur, max, w, fs) {
  const B = HUD_BARS;
  const full = String(cur) + '/' + String(max);
  const digits = full.length - 1;
  const est = (digits * B.DIGIT_EM + B.SLASH_EM + full.length * B.SPACE_EM) * (fs > 0 ? fs : 0);
  return est <= (Number(w) || 0) - 2 * B.NUM_AIR ? full : String(cur);
}
/** THE PORTRAIT ON TOP (v2.3.6946): the head's box over the face's frame, CSS px at the group's scale `k`,
 *  from the group's top left.  The picture (a square headshot with a see-through ground, portraitDataUrl's
 *  crop) is drawn WHOLE, never cropped by the window: REACH wider than the window each side, its spare height
 *  above the window as the old `object-position: 50% 30%` put it, so the face sits where it did, and its top
 *  rows (the hair, a hat) lie over the frame's top rim instead of under it.  `clip` (a polygon, px in the
 *  picture) ends it at the window's bottom with the window's own round corners, so the neck and shoulders
 *  stay in the window and never cover the rim under it; above the corners the sides reach REACH over the
 *  side rims (the hair's edges).  The window's navy stays in the window (it is not part of the picture). */
export const HUD_HEAD = Object.freeze({ REACH: 3, RISE: 0.3, ARC: 4 });
export function headBox(k, win = HUD_FACE.WINDOW) {
  const s = k > 0 ? k : 1, R = HUD_HEAD.REACH;
  const side = r2((win.w + 2 * R) * s);
  const x = r2((win.x - R) * s);
  const y = r2((win.y - (win.w + 2 * R - win.h) * HUD_HEAD.RISE) * s);
  const bottom = r2((win.y + win.h) * s - y);          /* the window's bottom, in the picture */
  const rad = Math.min(win.r * s, (win.w / 2) * s);
  const L = R * s, Rt = side - R * s, yc = r2(bottom - rad);
  const pts = [[0, 0], [side, 0], [side, yc], [Rt, yc]];
  for (let i = 0; i <= HUD_HEAD.ARC; i++) {           /* the bottom right corner, then the bottom left */
    const t = (Math.PI / 2) * (i / HUD_HEAD.ARC);
    pts.push([Rt - rad + rad * Math.cos(t), yc + rad * Math.sin(t)]);
  }
  for (let i = HUD_HEAD.ARC; i >= 0; i--) {
    const t = (Math.PI / 2) * (i / HUD_HEAD.ARC);
    pts.push([L + rad - rad * Math.cos(t), yc + rad * Math.sin(t)]);
  }
  pts.push([L, yc], [0, yc]);
  const clip = 'polygon(' + pts.map(([px, py]) => r2(px) + 'px ' + r2(py) + 'px').join(',') + ')';
  return { x, y, w: side, h: side, bottom, over: r2(win.y * s - y), clip };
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

/* v2.3.7240: spend the rectangular portrait's spare width on the bars and
   their icons. The compact group's width already respects the minimap.
   The older sizing options still select the corresponding rectangular HUD. */
export function hudRingLive(search) {
  return barsOutLive(search) && hudShortLive(search) && !headSizeLive(search)
    && !(typeof search === 'string' ? readerFor(search).sw('hudring') : sw('hudring'));
}

export function ringGroup(base) {
  const { k, w } = base;
  const px = (n) => r2(n * k);
  const h = px(72);
  const faceW = px(62);
  const ring = { x: px(5), y: px(5), size: faceW, rim: px(2.5) };
  const head = { x: px(7.5), y: px(7.5), w: px(57), over: 0 };
  const x = px(87);
  const width = Math.floor((w - x - px(10)) * 2) / 2;
  const bars = FRAME_VITALS.map((_, i) => ({ x, y: px(9 + i * 19.5), w: width, h: px(15) }));
  return { k, w, h, faceW, faceH: faceW, fk: k, ring, head, bars, fs: px(13.8), short: true };
}

/* v2.3.7244: the phone's three gauges fill the space up to the map.
   Leave the bottom row for the location. Keep the face round at every
   width and give the gauges at least 80 px even on a 320 px phone. */
export function phoneRingGroup(w, h) {
  const faceW = Math.min(64, Math.max(48, w - 124));
  const ring = { x: 8, y: 38 - faceW / 2, size: faceW, rim: 2.5 };
  const head = { x: ring.x + ring.rim, y: ring.y + ring.rim, w: faceW - 2 * ring.rim, over: 0 };
  const x = ring.x + faceW + 25;
  const bars = FRAME_VITALS.map((_, i) => ({ x, y: 8 + i * 21, w: w - x - 10, h: 17 }));
  return { k: 1, w, h, faceW, faceH: faceW, fk: 1, ring, head, bars, fs: 14.5, short: true, joined: true };
}

/* Size against the maximum so losing one digit of health never makes the
   label jump. Preserve four-digit pairs on phones. For extraordinary values
   prefer a legible current value to squeezing the label beyond the track. */
export function ringNumber(cur, max, w, fs) {
  const digits = Math.max(String(cur).length, String(max).length);
  const fit = Math.floor((w - 4) / (digits * 1.26 + 0.4) * 10) / 10;
  if (fit < Math.min(10, fs * 0.8)) return { text: String(cur), size: fs };
  return { text: cur + '/' + max, size: Math.min(fs, fit) };
}
