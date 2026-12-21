/* The touch controller shares one shell with the dashboard. All three
 * main actions stay put when combat starts, including when the raised
 * shield is following a drag. Scale artwork up to the 430 px reference
 * phone and keep each button's touch target at least 44 CSS px wide.
 * The right end of the plate can stretch to make room for a weapon on
 * the upper row. The optional Bash/Whirlwind tier stays above that row. */
import { PAD_ART } from '../data/padArt.js';
import { PAD_ART2 } from '../data/padArt2.js';   /* v2.3.6941 (card OG part 21): the owner's art of 2026-12-02 */

/* Artwork reference: [centre x, centre y, diameter], y from the top.
   The stick is painted into the plate. Its end of the shell stays fixed. */
export const REF = Object.freeze({ W: 920, H: 280 });
export const REF_SLOTS = Object.freeze({
  stick: [118, 159, 178],
  thumb: [118, 159, 86],
  w1: [280, 211, 86],
  w2: [380, 211, 86],
  w3: [390, 66, 86],
  mobility: [520, 66, 80],
  mid: [668, 66, 80],
  special: [816, 66, 80],
  block: [520, 183, 130],
  big: [668, 183, 130],
  attack: [816, 183, 130],
});

export const PAD = Object.freeze({
  /* the play column this was drawn for (the owner's phone, upright): the
     scale stops growing here, a wider column stretches the rail */
  REF_VW: 430,
  /* the three cuts, reference px: the left lobe ends and the right lobe
     starts where the rail is flat (housing.inside.top: 167.8 from 260 to 520
     in part 3's gold; v2.3.6645, the steel: 166.7 from 260 to 500, its
     shoulder rising from 505, so the right lobe starts at 500 (CUT_R 400 ->
     420): a stretched rail never smears the shoulder's foot) */
  CUT_L: 260,
  CUT_R: 420,
  /* The tall end of either plate has straight rails between x=660 and
     x=800. Stretch only there, keeping the shoulder and right rim intact. */
  FLAT_START: 660,
  FLAT_END: 800,
  /* The right end starts just before its first socket, with enough space
     for the rounded shoulder. The first socket on a phone is the staff. */
  WITH_STAFF: 656,
  ACTIONS_ONLY: 550,
  /* a touch box's least size, CSS px (Apple's 44) */
  BOX: 44,
  /* the least distance between two neighbours' box centres in a row (px):
     a box and a pixel of air */
  GAP_PX: 45,
});

/* ═══ v2.3.6646: THE GOLD BESIDE THE CONTROLLER TURNS STEEL (card PAD part 11) ═══
 * The owner, 2026-11-26, asked which gold was left round the steel
 * controller (the rings on Whirlwind and Shield Bash, the ready glow on
 * Attack and Special, the five energy blocks): "Turn steel".  These are the
 * steel sheet's own colours (assets/icons-source/owner-2026-11-26-pad4/
 * sheet.png), measured on the Attack face (its box 876,403 251x258 in
 * layout.json) along rays from its centre, a few px inside the rim's edge:
 * never a new hue.  The kept gold (the lit slot's ring, the stick's arrows,
 * Special's star, the board, the charge streaks) is the owner's own sheet's
 * and is not here.  `?padgold=1` gives the gold back (PAD_GOLD; padAccent).
 *   rimLight  the rim at the face's top, 5 sheet px in (A7BDD5 at 2, D0E1F0 at 8)
 *   rimMid    the rim's left side, 11 px in (4D647B to 526C83 from 8 to 14)
 *   rimDeep   the rim at the top, 14 px in: its inner shade
 *   rimDark   the rim at the face's bottom, 2 px in (475F76 at 5)
 *   light     the cold light: the rim's inner bevel at the bottom, 14 px in
 *             (the brightest blue on the face; the top bevel's is FBFBFA)
 * The ready glow in `light` against the steel round a socket, WCAG contrast
 * (the gold before it): on rimMid 4.58 (Attack FFB347 3.12, Special FFD84A
 * 4.02); on rimDark 9.34 (6.36, 8.19).  Brighter than either gold was. */
export const PAD_STEEL = Object.freeze({
  rimLight: '#C6D7E7', rimMid: '#526B81', rimDeep: '#354E66', rimDark: '#2B3C4C',
  light: '#DEEBF6',
});

/* v2.3.6646: the ring of an older button in the tier (controlSkin.jsx's
   gradients btSkinSteel, btSkinSteelPress), top to bottom: the rim's light
   to its dark, A7BDD5 the rim's top 2 px in; pressed a step darker */
export const PAD_STEEL_RING = Object.freeze({
  ring: [['0', PAD_STEEL.rimLight], ['.3', '#A7BDD5'], ['.56', PAD_STEEL.rimMid], ['.8', PAD_STEEL.rimDeep], ['1', PAD_STEEL.rimDark]],
  press: [['0', '#A7BDD5'], ['.44', PAD_STEEL.rimMid], ['1', PAD_STEEL.rimDark]],
});

/* each action's accent: its ready glow and active ring.  v2.3.6646: Attack's
   and Special's the steel's cold light (they were FFB347 and FFD84A: PAD_GOLD) */
export const PAD_ACCENT = Object.freeze({
  attack: PAD_STEEL.light, jump: '#8CFF5A', block: '#46CFFF', special: PAD_STEEL.light,
  skate: '#E58CFF', charge: '#E58CFF',
});

/* v2.3.6646: the gold of 2026-11-25, worn again under `?padgold=1` (one phone) */
export const PAD_GOLD = Object.freeze({ attack: '#FFB347', special: '#FFD84A' });

/** v2.3.6646: an action's accent, the gold's when `gold` (`?padgold=1`) */
export function padAccent(name, gold) {
  if (gold && PAD_GOLD[name]) return PAD_GOLD[name];
  return PAD_ACCENT[name] || PAD_ACCENT.special;
}

/** v2.3.6646: the metal of an older button's ring (controlSkin.jsx Skin's
 *  `metal`): 'steel' for one in the controller's tier (`inTier`: Whirlwind,
 *  Shield Bash, padSkin's specialSpot) unless `gold` (`?padgold=1`); else
 *  null, the gold ring every button wore before (`?padskin=0` keeps it) */
export function padMetal(inTier, gold) {
  return inTier && !gold ? 'steel' : null;
}

export const WELLS = Object.freeze(['stick', 'w1', 'w2', 'w3', 'mobility', 'mid', 'special', 'block', 'big', 'attack']);

/** v2.3.6641 (card PAD part 4): the width the controller lays out at: the
 *  world's (`canvasW`, the canvas's CSS width as resize() told it) where it is
 *  told and narrower than the column (`col`, playVw); else the column.
 *  Sideways at 844 under the one band the world is 752 between two 46 px bars
 *  (sheetGeometry oneBandFootprint): laid out at 844, the shell ran 92 px past
 *  the world's right edge and the right lobe's buttons (placed from that edge)
 *  sat 92 px left of the wells it drew.  Upright the two are the same. */
export function padWidthOf(col, canvasW) {
  return canvasW > 0 && canvasW < col ? canvasW : col;
}

/** The controller on this screen: `land` sideways, `vw` the play column's
 *  width (CSS px).  { s, shell: { w, h, cutL, cutR }, wells }: each well's
 *  { x, y, d, box: { x, y, size } } -- x px from the column's left to its
 *  centre, y px over the band's top edge, d the art's size; the box the touch
 *  box's centre and side.  `land` changes nothing today (the card's reading
 *  9: the same one shell along the band, the rail stretched); it is kept so a
 *  sideways tune has its place. */
export function padLayout(land, vw) {
  const width = typeof vw === 'number' && vw > 0 ? vw : PAD.REF_VW;
  const s = Math.min(width, PAD.REF_VW) / REF.W;
  const R = REF_SLOTS;
  const up = (y) => (REF.H - y) * s;
  const fromR = (x) => width - (REF.W - x) * s;
  const wells = Object.create(null);
  const put = (name, x, y) => {
    const d = R[name][2] * s;
    wells[name] = { x, y, d, box: { x, y, size: Math.max(PAD.BOX, d) } };
  };
  put('stick', R.stick[0] * s, up(R.stick[1]));
  const stickRight = wells.stick.x + wells.stick.box.size / 2;
  const mainY = up(R.big[1]);
  const half = Math.max(PAD.BOX, R.block[2] * s) / 2;
  const gap = Math.max((R.w2[0] - R.w1[0]) * s, PAD.GAP_PX);
  /* Leave two weapon targets between the stick and the shield, even
     when a very narrow screen pushes the shield and Jump a little right. */
  const start = stickRight + PAD.BOX / 2 + 1;
  const blockX = Math.max(fromR(R.block[0]), start + gap + PAD.BOX / 2 + 1 + half);
  put('block', blockX, mainY);
  put('big', Math.max(fromR(R.big[0]), blockX + 2 * half + 1), mainY);
  put('attack', fromR(R.attack[0]), mainY);

  /* Centre as many weapons on the rail as it holds, in weapon order.
     On a phone the staff steps up beside Mobility so the lower row has
     room for a full-sized shield. Stretch the housing's right slice too. */
  const end = blockX - half - PAD.BOX / 2 - 1;
  const compact = end - start < gap * 2;
  const railMid = (start + end) / 2;
  const wy = up(R.w2[1]);
  put('w1', railMid - (compact ? gap / 2 : gap), wy);
  put('w2', railMid + (compact ? gap / 2 : 0), wy);
  const topY = up(R.mid[1]);
  put('w3', compact ? fromR(R.w3[0]) : railMid + gap, compact ? topY : wy);
  const shell = { w: width, h: Math.round(REF.H * s), cutL: PAD.CUT_L * s, cutR: (compact ? PAD.WITH_STAFF : PAD.ACTIONS_ONLY) * s };

  /* Keep the upper row aligned over the actions where possible. On a
     narrow screen make space for the staff's 44 px touch target. */
  const mobX = Math.max(fromR(R.mobility[0]), compact ? wells.w3.x + PAD.GAP_PX : 0);
  put('mobility', mobX, topY);
  put('mid', Math.max(fromR(R.mid[0]), mobX + PAD.GAP_PX), topY);
  put('special', fromR(R.special[0]), topY);
  for (const name of ['mobility', 'mid', 'special']) {
    const w = wells[name];
    w.box.y = Math.max(w.y, mainY + half + 1 + w.box.size / 2);
  }
  return { s, land: !!land, shell, wells, thumb: R.thumb[2] * s };
}

/** Shield and Jump have permanent, separate wells. Only Mobility is shared. */
export function wellOf(name) {
  if (name === 'attack' || name === 'special' || name === 'block') return name;
  if (name === 'skate' || name === 'charge') return 'mobility';
  if (name === 'jump') return 'big';
  return null;
}

/** A control's box in the controller: { side: 'right', edge, bottom, size,
 *  face } (`edge` px from the column's right edge to the box, `bottom` px
 *  over the band), the box padLayout's, the face its art's size.  `today`
 *  is the control's size with `?padskin=0`, kept for the record (a box is
 *  44 at least, never today's bigger one: the owner's "too large"). */
export function padSpot(name, layout, today) {
  // The reference artwork has one mobility mark. The live controller
  // has distinct wells for the board, charge and the optional sprint.
  const k = layout?.tray && (name === 'skate' || name === 'charge' || name === 'sprint')
    ? name : wellOf(name);
  if (!k || !layout || !layout.wells[k]) return null;
  const w = layout.wells[k];
  const size = Math.round(w.box.size);
  const bottom = Math.round(w.box.y - size / 2);
  return {
    side: 'right', well: k,
    edge: Math.round(layout.shell.w - w.box.x - size / 2),
    bottom,
    size, face: Math.round(w.d),
    /* v2.3.6641 (part 4): how far the box's centre sits ABOVE its art's (a
       top-row box risen off the big buttons' boxes, padLayout): the face is
       drawn this much lower in its box, so the ART stays in its well (it was
       drawn at the box's centre, up to 5 px over its well: mp-twobuttons 3f) */
    dy: Math.round((bottom + size / 2 - w.y) * 10) / 10,
  };
}

/** The mobility well's one control: Charge when the game shows it (a
 *  fight's, thumbSide.js chargeShown), else Skate when the skateboard is
 *  offered (ride.js), else nothing (the empty well).  Never both. */
export function ctxFor(skateShown, chargeShown) {
  if (chargeShown === true) return 'charge';
  if (skateShown === true) return 'skate';
  return null;
}

/* ═══ WHAT A FACE WEARS ═══
 * One picture an action (public/ui/pad/<name>.png).  Unavailable is the same
 * picture dimmed by CSS (opacity and a dark wash: never a filter, which an
 * iPhone pays a layer for on a control always on screen); Attack's sword
 * has the owner's own dimmed face (attack-off).  Pressed (the face 0.96, 100
 * ms), the cooldown (a dark sector over the face, never the rim) and the
 * active ring are drawn over it (game.css .bt-pad).
 * `state` is the skin's own (controlSkin Skin: normal, cooldown, disabled,
 * ready, on, quiet).  { pic, dim, sweep, glow, ring }: sweep the dark
 * sector's share of the face. */
export function padFace(name, state, progress) {
  const cool = state === 'cooldown';
  /* the dark sector is what is LEFT of the cooldown (`progress` the share
     run, 0..1): all of the face at its start, none at its end */
  const sweep = !cool ? 0 : typeof progress === 'number' ? Math.max(0, Math.min(1, 1 - progress)) : 1;
  return {
    pic: name === 'block' ? 'shield' : name,
    dim: state === 'disabled' ? 0.45 : state === 'quiet' ? 0.75 : 1,
    sweep,
    glow: state === 'ready',
    ring: state === 'on',
  };
}

/** The attack button's face from the resolver's `data-rstate` and the
 *  picture its knob shows (`data-ricon`, controlSkin RDISC_WEAPON_KEYS): the
 *  bow's face for the bow, the staff's for the staff, the sword's for every
 *  other attack; any other picture (a harvest's tool, a door, a bed) on the
 *  EMPTY well.  v2.3.6945: idle (nothing in reach) is full colour and up, as
 *  every other state (it was the sword's own dimmed face, the bow and staff
 *  dimmed by CSS).  game.css .bt-rjoy-base[data-pad] draws this table
 *  (pad-skin.test 6 reads it there). */
export const PAD_ATTACK_ICONS = Object.freeze({
  '': 'sword', none: 'sword', melee: 'sword', ranged: 'bow', staff: 'staff', 'w-bow': 'bow', 'w-staff': 'staff',
});
export function attackWeapon(ricon) {
  if (ricon == null) return 'sword';
  const k = String(ricon);
  if (Object.prototype.hasOwnProperty.call(PAD_ATTACK_ICONS, k)) return PAD_ATTACK_ICONS[k];
  if (k.indexOf('w-') === 0) return 'sword';   /* the swords and great swords, every metal */
  return null;
}
export function attackFace(rstate, ricon) {
  const w = attackWeapon(ricon);
  if (!w) return { pic: 'socket', dim: 1, glow: rstate === 'hot' };
  /* v2.3.6945 (card OG part 25; the owner: "All primary weapon type attack buttons are darkened when they
     should be in full color and beveled by default"): 'idle' (nothing in reach: the resolver's !_rLitCtx)
     no longer dims it -- the sword's dim face and the bow's and staff's 0.45 are gone; at rest every weapon's
     face is full colour and UP.  The only dim face left is the EMPTY well (a press there does nothing: above) */
  return { pic: 'attack-' + w, dim: 1, glow: rstate === 'hot' };
}

/** A weapon well's look: `slot` its slot (melee, ranged, staff), `active`
 *  the slot in hand, `has` whether the slot holds a weapon.  { ring, icon }:
 *  the lit ring on the one in hand, the weapon's icon inside; an empty slot
 *  the plain well. */
export const WEAPON_SLOTS = Object.freeze(['melee', 'ranged', 'staff']);
const SLOT_ICON = Object.freeze({ melee: 'icon-sword', ranged: 'icon-bow', staff: 'icon-staff' });
export function weaponWell(slot, active, has) {
  return { ring: slot === active && has === true ? 'slot-on' : 'slot', icon: has === true ? SLOT_ICON[slot] || null : null };
}

/** Whether a point (px, y over the band) at radius r sits inside the
 *  shell's dark inside, `clear` px off the gold at least: the housing's
 *  measured inside (padArt.js housing.inside, reference units) mapped
 *  through the three cuts.  The test's (pad-skin.test 4) and QA's. */
export function insideShell(layout, x, y, r, clear, art) {
  const A = art || PAD_ART;
  const ins = A && A.housing && A.housing.inside;
  if (!ins || !layout) return false;
  const { s, shell } = layout;
  const c = typeof clear === 'number' ? clear : 0;
  const toRef = (px) => {
    if (px <= shell.cutL) return px / s;
    if (px >= shell.w - shell.cutR) {
      const shoulder = REF.W - PAD.CUT_R + (px - (shell.w - shell.cutR)) / s;
      const rim = REF.W - (shell.w - px) / s;
      if (shoulder < PAD.FLAT_START) return shoulder;
      return Math.max(PAD.FLAT_END, rim);
    }
    return PAD.CUT_L + 1;   /* the rail: flat */
  };
  /* between two measured columns, the line between them; past the last
     measured column at either end (the inside's own edge), that column's */
  const topAt = (rx) => {
    const i = rx / ins.step, i0 = Math.floor(i), i1 = Math.ceil(i);
    const a = ins.top[i0], b = ins.top[i1];
    if (a == null && b == null) return null;
    if (a == null || b == null) return a == null ? b : a;
    return a + (b - a) * (i - i0);
  };
  if (x - r < ins.left * s + c || x + r > shell.w - ins.right * s - c) return false;
  if (y - r < ins.bottom * s + c) return false;
  for (let dx = -r; dx <= r; dx += 0.5) {
    const t = topAt(toRef(x + dx));
    if (t == null) return false;
    const ceil = tierHeight(layout, x + dx, t) - c;
    if (y + Math.sqrt(Math.max(0, r * r - dx * dx)) > ceil) return false;
  }
  return true;
}

/* Whirlwind sits above Special. Shield Bash sits above Mobility, in
   line with the shield. Grow the tray by one row while either is visible
   so every permanent control and weapon stays in the same place. */
export const SPECIAL_KINDS = Object.freeze(['bash', 'whirl']);
export const SPECIAL_COLS = Object.freeze({ bash: 'mobility', whirl: 'special' });
/* the reference rows of the right lobe stretched to make the tier: under
   the outline's top corners and over the rail's shoulder (housing.png's own
   measure).  v2.3.6645 (card PAD part 10), the owner's steel: the right
   wall is straight from row 74 (part 3's gold: 60), and the left wall runs
   from x 560 to 551 over these rows (the gold's 568 to 556), steep, so it
   stays a wall: 70 -> 75 */
export const TIER_BAND = Object.freeze({ top: 75, bottom: 110 });

/** The tier's two wells: `shown` { bash, whirl } (each `true` when the old
 *  rule shows it).  Null when neither shows (nothing drawn, nothing moved).
 *  { rise, wells }: `rise` px the right lobe is drawn taller; each shown
 *  kind's well { x, y, d, box } in padLayout's terms. */
export function specialLayout(layout, shown) {
  if (!layout || !layout.wells || !shown) return null;
  const kinds = SPECIAL_KINDS.filter((k) => shown[k] === true);
  if (!kinds.length) return null;
  if (layout.tray) return { rise: layout.tray.ledge?.rise || 0, wells: layout.tray.abilities };
  const W = layout.wells;
  const topBox = Math.max(...['mobility', 'mid', 'special'].map((n) => W[n].box.y + W[n].box.size / 2));
  /* both places are worked out whichever shows, so neither one's coming or
     going moves the other or the tier's height: "nothing shifts" */
  const all = Object.create(null);
  for (const k of SPECIAL_KINDS) {
    const col = W[SPECIAL_COLS[k]];
    const d = col.d;
    const size = Math.max(PAD.BOX, d);
    const by = topBox + 1 + size / 2;
    /* the art as low in its box as the box still holds it: the least rise */
    all[k] = { x: col.x, y: by - (size - d) / 2, d, box: { x: col.x, y: by, size } };
  }
  /* the least rise (half px steps) that puts both wells' art inside */
  let rise = 0;
  const fits = (r) => SPECIAL_KINDS.every((k) => insideShell(Object.assign({}, layout, { rise: r }), all[k].x, all[k].y, all[k].d / 2, 0));
  while (!fits(rise) && rise < 200) rise += 0.5;
  const wells = Object.create(null);
  for (const k of kinds) wells[k] = all[k];
  return { rise, wells };
}

/** v2.3.6642: a control with no well (Sprint) kept clear of the tier: its
 *  box { right, bottomPx, size } (px from the column's right edge, over the
 *  band) lifted to TIER_AIR over the tier's top where it stands over the
 *  right lobe and under that line; else unmoved.  The tier as when both
 *  show, whether it is drawn or not: the button sits there always, never
 *  jumping as a fight starts.  Upright, Sprint's old place sat 10 px into
 *  it (mp-padskin 8b: Whirlwind's box over Sprint's). */
export const TIER_AIR = 4;
export function clearOfTier(layout, box) {
  if (!layout || !box) return box;
  const T = specialLayout(layout, { bash: true, whirl: true });
  if (!T) return box;
  const top = layout.shell.h + T.rise;
  const left = box.right + box.size;   /* its left edge, from the right */
  if (left <= 0 || box.right >= layout.shell.cutR) return box;   /* clear of the lobe sideways */
  if (box.bottomPx >= top + TIER_AIR) return box;
  return Object.assign({}, box, { bottomPx: Math.ceil(top + TIER_AIR) });
}

/** v2.3.6642: one of the tier's controls as padSpot gives a socketed one:
 *  { edge, bottom, size, face, dy }, or null when it is not shown */
export function specialSpot(kind, layout, shown) {
  const T = specialLayout(layout, shown);
  const w = T && T.wells[kind];
  if (!w) return null;
  const size = Math.round(w.box.size);
  const bottom = Math.round(w.box.y - size / 2);
  return {
    edge: Math.round(layout.shell.w - w.box.x - size / 2), bottom, size, face: Math.round(w.d),
    dy: Math.round((bottom + size / 2 - w.y) * 10) / 10,
  };
}

/* v2.3.6642: the inside's height (px over the band) at a column whose top
   is reference row `t`: the shell's own, or in the right lobe while the tier
   is drawn (`layout.rise`), the same rows moved as PadHousings draws them:
   over TIER_BAND up by the rise, inside it stretched, under it unmoved */
function tierHeight(layout, px, t) {
  const { s, shell } = layout;
  const rise = layout.rise > 0 ? layout.rise : 0;
  if (!rise || px < shell.w - shell.cutR || t >= TIER_BAND.bottom) return (REF.H - t) * s;
  if (t <= TIER_BAND.top) return (REF.H - t) * s + rise;
  const band = TIER_BAND.bottom - TIER_BAND.top;
  return (REF.H - TIER_BAND.bottom) * s + (TIER_BAND.bottom - t) / band * (band * s + rise);
}

/** `?padskin=0`: today's look.  `thrown` the switch's (switches.js
 *  sw('padskin')), handed by the caller.  `fine`: a mouse is the main pointer
 *  (deviceProfile.js fineInput), a computer: never the controller there.
 *  v2.3.6641 (part 4): it was "hidden either way (bt-desktop-hide)", and the
 *  shell and the touch buttons are, but the weapon pill and the skateboard's
 *  button show on a computer, and they took the hidden shell's wells (the
 *  pill spread over the column's foot, Skate under it: mp-weaponswap's
 *  computer, 52 px into each other).  A computer keeps today's places. */
export function padOn(thrown, fine) {
  return thrown !== true && fine !== true;
}

/* v2.3.6641 (the gatekeeper's sitting 67): BLOCK'S ONE PRESS.  The
   browser's mouse press after a touch is the same press, never a second
   toggle (part 4: touchend's preventDefault stops it only while touchend is
   cancelable, and Chrome sends it uncancelable once the page has held the
   touch past its wait).  The mouse press comes AFTER touchend, so a press
   held past the wait was stamped at its touchstart only and toggled twice:
   the stamp is touchstart's AND touchend's (the weapon pill's rule, 800 ms
   from either).  `type` the event's, `now` its time, `at` the last stamp:
   { go: the press toggles, at: the stamp kept after it }. */
export const PRESS_GHOST_MS = 800;
export function pressGate(type, now, at) {
  if (type === 'touchend') return { go: false, at: now };
  if (type === 'mousedown' && now - at < PRESS_GHOST_MS) return { go: false, at: at };
  return { go: true, at: type === 'touchstart' ? now : at };
}

/** Every picture the controller draws, for the loading screen to warm.
 *  v2.3.6941 (card OG part 21): `art2` the owner's set of 2026-12-02 (its
 *  `-down` twins too), else the steel's; never both */
export function padPictures(art2) {
  return Object.keys(padArtSet(art2));
}
/** v2.3.6941: the measured set in use (`?padart=0`: the steel's) */
export function padArtSet(art2) {
  return art2 ? PAD_ART2 : PAD_ART;
}
