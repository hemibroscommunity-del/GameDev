/* ═══ v2.3.6847: THE ATTACK BUTTON AND THE HUD, ABOUT TWICE AS BIG (card UI4; `?bighud=0` today's) ═══
 *
 * The owner, about 07:05 UTC 2026-11-28, after playing the new menus on
 * their iPhone: "Attack button and HUD need to be about twice as big."
 * And, with the menu design, 2026-11-27: "Do not compromise readability,
 * available screen space, gameplay visibility or device fairness to
 * accommodate a design. Flag unresolved requirements rather than inventing
 * solutions."
 *
 * So each grows TOWARDS twice, as far as the screen holds it, and never over
 * a neighbour; what gives way is said (docs/UI-DESIGN-NOTES.md "The Attack
 * button and the HUD, bigger"):
 *   - THE HUD (the owner's pictures, src/ui/hud/HudArt.jsx: the face ring,
 *     the badge, the weapon's bar, the name) is drawn at one scale, its
 *     --ha-k (today 1, sideways .92): up to twice that, as wide as the room
 *     left of the minimap allows (the minimap is the world's top right,
 *     132 px a side on a phone: wheelMiniSize.js), and sideways as tall as
 *     the room above the controller's stick lobe allows.  Never under
 *     today's.  The stack under it (the status chips, the party chip) moves
 *     down with it (--bt-charhud-h), sideways the party chip beside it.
 *   - ATTACK (the controller's well, src/game/padSkin.js padLayout) grows
 *     towards twice its face, from today's centre, as far as it stays clear
 *     of the Jump button's box, the top
 *     row's art (Mobility, the middle well, Special: their boxes rise off it
 *     as padLayout already lifts them off the big buttons), the column's
 *     right edge and the band's top.  Its touch box is its face (as today:
 *     padSpot's box is the face, 44 at least).  The other controls do not
 *     move; the stick's lobe is far to the left.
 * Neither changes how a press is read: the disc is the touch target, only
 * bigger.  The band's heights, the camera and the world's scale are untouched.
 * A computer (a mouse: no controller, the wide window) keeps today's sizes:
 * the owner played a phone, and a computer's HUD has the whole window.
 *
 * No DOM here (node tests it: tools/guards/big-hud.test.mjs).
 */
import { readerFor, pageAddress, sw, swValue } from './switches.js';

export const BIG_HUD = Object.freeze({
  /* the owner's "about twice" */
  WANT: 2,
  /* the HUD's drawn box at scale 1 (charHud.js CHAR_HUD, hudArt.js HUD_ART) and its left */
  HUD_W: 184, HUD_H: 52, LEFT: 8,
  /* the minimap's side on a phone (wheelMiniSize.js WHEEL_MINI_PX): its left is the world's right less this */
  MINI: 132,
  /* air between the HUD and the minimap, and over the stick's lobe (px) */
  AIR: 8,
  /* the HUD's top under the top bar (game.css --bt-hud-base's 56, the notch aside) */
  BASE: 56,
  /* the stack under the HUD: its height plus the 4 px gap (CHAR_HUD stack 56 = 52 + 4) */
  GAP: 4,
  /* Attack's least air to the column's edge and the band's top (px) */
  EDGE: 2,
  /* the stick's lobe's top in the controller's 280 reference (tutorClear.js: 27.8) */
  LOBE_TOP: 27.8, REF_H: 280, REF_W: 920, REF_VW: 430,
  /* v2.3.6941 (card OG part 21): the owner's leather plate's stick lobe (tutorClear.js HOUSING_TOP_REF_ART2); `?padart=0` the 27.8.
     v2.3.6948 (card OG part 28): the owner's tray, its lobe 44.9 (it was 7.5) */
  LOBE_TOP_ART2: 44.9,
  /* sideways today the HUD is drawn at .92 (hudArt.js K_SIDE) */
  SIDE_K: 0.92,
});

/* ═══ THE SWITCH: on unless `?bighud=0` (remembered under BIG_HUD_KEY; `?bighud=1` forgets) ═══ */
export const BIG_HUD_KEY = 'bt_bighud';

/** Are the bigger Attack and HUD wanted on this device?  `search`, `store` for tests.
 *  v2.3.6848 (the gatekeeper's sitting 75): the switch table's NEEDS row
 *  (bighud needs hudart and padskin) is asked too, through sw() as every
 *  switch with a NEEDS row is read: with the HUD's art or the controller's
 *  skin off (`?hudart=0`, `?padskin=0`, or `?hud=0` under hudart) the HUD
 *  does not grow, for that visit only (nothing remembered).  It read only
 *  swValue('bighud') before, so `?padskin=0` still grew it. */
export function bigHudWanted(search, store) {
  const r = search == null ? null : readerFor(search);
  const v = r ? r.swValue('bighud') : swValue('bighud');
  const thrown = r ? r.sw('bighud') : sw('bighud');
  let ls = store;
  if (ls === undefined) { try { ls = typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { ls = null; } }
  if (v === '0' || v === '1') {
    try { if (ls) { if (v === '0') ls.setItem(BIG_HUD_KEY, '0'); else ls.removeItem(BIG_HUD_KEY); } } catch (e) { /* the address still decides this visit */ }
    if (v === '0') return false;
  }
  if (thrown) return false;   /* off through what it needs (its own `=0` is handled above) */
  try { return !(ls && ls.getItem(BIG_HUD_KEY) === '0'); } catch (e) { return true; }
}

/* the page's answer, asked again only when its address changes */
const _big = { at: null, on: null };
/** The page's: bigger on? */
export function bigHudOn() {
  const s = pageAddress();
  if (_big.at !== s) { _big.at = s; _big.on = bigHudWanted(s); }
  return _big.on;
}

const r2 = (v) => Math.round(v * 100) / 100;

/** THE HUD'S SCALE (its --ha-k).  `worldW` the world's width (the canvas's,
 *  told: renderRes canvasCssW, else the column's), `worldL` the world's left
 *  in the HUD's own box (sideways under the one band the world sits between
 *  two bars and the HUD stands in the window: 46; upright 0), `short` a short
 *  screen (sideways: the HUD's own media query, max-height 480), `worldH` the
 *  world's height (the canvas's, told), `on` the switch.  Off: today's (1, or
 *  .92 sideways).  On: twice that at most, as wide as the room left of the
 *  minimap (and, sideways, as tall as the room above the stick's lobe), never
 *  under today's.  { k, w, h, today, want, wide, tall }: the scale, the drawn
 *  box (px), today's scale, the asked scale, and the room each way allows. */
/* v2.3.6923 (card OG PR 2): `hudH` the group's height at scale 1 for the room
   sideways (ogHud.js: the face with its name and bars under it, 113), today's 52 by default */
export function hudScale({ worldW, worldL = 0, short = false, worldH = 0, on = true, hudH = BIG_HUD.HUD_H } = {}) {
  const B = BIG_HUD;
  const today = short ? B.SIDE_K : 1;
  const want = today * B.WANT;
  let k = today, wide = Infinity, tall = Infinity;
  if (on) {
    if (worldW > 0) wide = (worldL + worldW - B.MINI - B.AIR - B.LEFT) / B.HUD_W;
    if (short && worldH > 0) {
      const s = Math.min(worldW > 0 ? worldW : B.REF_VW, B.REF_VW) / B.REF_W;
      const lobe = (B.REF_H - (sw('padart') ? B.LOBE_TOP : B.LOBE_TOP_ART2)) * s;   /* the stick lobe's top over the band; v2.3.6941: the plate in use's */
      tall = (worldH - lobe - B.AIR - B.BASE) / hudH;
    }
    k = Math.max(today, Math.min(want, wide, tall));
  }
  k = Math.floor(k * 100 + 1e-9) / 100;   /* down, never past the room */
  return { k, w: r2(B.HUD_W * k), h: r2(B.HUD_H * k), today, want, wide: r2(wide), tall: r2(tall) };
}

/** The stack under the HUD (game.css --bt-charhud-h) at scale `k`: today's
 *  56 upright (52 + 4), 52 sideways (48 + 4). */
export function hudStack(k) {
  return Math.round(BIG_HUD.HUD_H * k + BIG_HUD.GAP);
}

/* ═══ v2.3.6956: ATTACK FITS ITS PLATE (card OG part 36; `?padfit=0` the old growth) ═══
 * The owner, about 15:05 UTC 2026-12-02, on their iPhone: "Reduce size of
 * right controller button / joystick to fit in controller body frame".
 * Measured first (430 upright, the tray, mp-bighud): the grown disc's face
 * was 78.3 px, its well (the tray's own, drawn 1.073 a face: padArt2.js
 * well.k) reached 0.9 px UNDER the plate's bottom edge, 10.1 px past its
 * leather's (inside.bottom 19.6 of the 280 reference), and 0.4 px past the
 * leather's right: the growth was bounded by the column's edge and the band's
 * top, never by the plate it sits in.  So the WELL (not only the face) now
 * stays inside the leather of the plate in use, `margin` px clear of its
 * right and bottom; the face still clears the big button's box and the top
 * row's art as before.  Today's centre is kept where it fits.  `fit` comes
 * from padFitOf (padSpot.js hands it); null, the growth of v2.3.6847.  The
 * other way, NOT chosen: a bigger frame picture. */
export const PAD_FIT = Object.freeze({
  /* the least air between Attack's well and the plate's leather, right and bottom (CSS px) */
  MARGIN: 2,
});

/** What Attack must fit in: `art` the controller's art set in use
 *  (padSkin.js padArtSet: the tray's PAD_ART2, `?padart=0` the steel's
 *  PAD_ART), `on` the switch (`?padfit=0` off).  { inside, k, margin }: the
 *  plate's leather in the reference's units, the well's size a face's (the
 *  tray draws its well at k; the steel's socket is the face's own size, 1),
 *  the air kept.  Null: off, or an art with no measured inside. */
export function padFitOf(art, on) {
  if (on === false || !art || !art.housing || !art.housing.inside) return null;
  const k = art.well && art.well.k > 0 ? art.well.k : 1;
  return { inside: art.housing.inside, k, margin: PAD_FIT.MARGIN };
}

/** ATTACK'S WELL, bigger.  `L` a padLayout() (padSkin.js), `want` the asked
 *  factor (2).  A new layout (L is never changed): the attack well's face
 *  `d` grown towards want x today's, from today's centre as far as it stays
 *  clear of the big button's box, the top row's art (each of whose boxes
 *  rises off it, padLayout's own rule: never past its art's foot), the
 *  column's edge and the band's top; its box the face (44 at least).  Every
 *  other well as it was.  `grow` on the result: { from, to, want, room }.
 *  v2.3.6956: `fit` (padFitOf) keeps the well inside the plate's leather
 *  too; `grow.fit` then the air left ({ k, plate, right, bottom }, px). */
export function bigAttack(L, want, fit) {
  if (!L || !L.wells || !L.wells.attack || !L.wells.big) return L;
  const B = BIG_HUD;
  const a = L.wells.attack, big = L.wells.big;
  const target = a.d * (want > 0 ? want : B.WANT);
  const right = L.shell.w - B.EDGE;
  const left = big.box.x + big.box.size / 2 + 1;   /* a pixel of air past the big button's box */
  let top = Infinity, rimTop = Infinity;
  for (const n of ['mobility', 'mid', 'special']) {
    const w = L.wells[n];
    if (!w) continue;
    const half = Math.max(w.d, w.box.size) / 2;
    if (w.x + half <= left || w.x - half >= right) continue;   /* not over Attack's span */
    top = Math.min(top, w.y - w.d / 2 - 1);   /* under its art's foot, a pixel of air */
    if (fit && fit.k > 1) rimTop = Math.min(rimTop, w.y - w.d * fit.k / 2 - 1);
  }
  const room = Math.min(right - left, top - B.EDGE);
  let d = Math.max(a.d, Math.min(target, room));
  /* v2.3.6956: the well inside the plate's leather (PAD_FIT): its radius is
     d * k / 2, so from the big button's box to the leather's right, and from
     the leather's bottom to the top row's foot, the face's half and the
     well's radius must fit.  The plate wins over today's size: a disc that
     cannot fit at today's is drawn smaller (its touch box keeps 44). */
  let hw = 0.5, inR = Infinity, inB = -Infinity, plate = Infinity, m = 0;
  if (fit && fit.inside) {
    hw = (fit.k > 0 ? fit.k : 1) / 2;
    m = fit.margin > 0 ? fit.margin : 0;
    inR = L.shell.w - fit.inside.right * L.s - m;
    inB = fit.inside.bottom * L.s + m;
    plate = Math.min((inR - left) / (0.5 + hw), (top - inB) / (0.5 + hw));
    /* Special is directly over Attack. Leave room between the outer
       rings as well as between the faces and their touch targets. */
    plate = Math.min(plate, (rimTop - inB) / (2 * hw));
    d = Math.max(0, Math.min(d, plate));
    top = Math.min(top, rimTop - d * (hw - 0.5));
  }
  const cx = Math.min(Math.max(a.x, left + d / 2), right - d / 2, inR - d * hw);
  const cy = Math.min(Math.max(a.y, B.EDGE + d / 2, inB + d * hw), top - d / 2);
  const wells = Object.create(null);
  for (const n of Object.keys(L.wells)) {
    const w = L.wells[n];
    wells[n] = { x: w.x, y: w.y, d: w.d, box: { x: w.box.x, y: w.box.y, size: w.box.size } };
  }
  const size = Math.max(44, d);
  wells.attack = { x: cx, y: cy, d, box: { x: cx, y: cy, size } };
  /* a top-row box over Attack's new span rises off it (padLayout's own rule
     for the big buttons: never past its art's foot); the others stay put */
  const aTop = cy + size / 2;
  for (const n of ['mobility', 'mid', 'special']) {
    const w = wells[n];
    if (!w) continue;
    const half = w.box.size / 2;
    if (w.box.x + half <= cx - size / 2 || w.box.x - half >= cx + size / 2) continue;
    const low = w.box.y - half;
    if (low < aTop + 1) w.box.y = Math.min(aTop + 1 + half, w.y - w.d / 2 + half);
  }
  const grow = { from: r2(a.d), to: r2(d), want: r2(target), room: r2(room) };
  /* v2.3.6956: the air left between the well and the leather (QA reads it: mp-bighud) */
  if (fit && fit.inside) grow.fit = { k: hw * 2, plate: r2(plate), right: r2(inR + m - cx - d * hw), bottom: r2(cy - d * hw - inB + m) };
  return { ...L, wells, grow };
}
