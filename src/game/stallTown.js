/* ═══ v2.3.7060: THE STALL TOWN, A PREVIEW (`?stalltown`; card STL) ═══
 *
 * The owner is thinking of replacing today's BroTown -- 17 buildings, 21
 * townsfolk spread through them -- with a much smaller town of vendor stalls,
 * so that players stay together.  Asked "A small stall-style BroTown: build a
 * preview? ... (a separate address; the live game does not change), with
 * today's townsfolk standing at simple stalls, and a phone measurement of all
 * 21 on one screen", the owner, about 14:47 UTC 2026-12-02: "Yes".
 *
 * So `?stalltown` opens the SHORT preview Wheel (as `?plaintown` and
 * `?bigtown` do) with a town of no buildings (public/tools/world/plan.js
 * stallTownPlan): the square in its middle, and on it a market of stalls in
 * rows, every townsperson standing still in front of his own, Mayor Bro in
 * the middle of the square.  This module is the market's rule: where each
 * stall stands and who stands at it, measured from the square's middle (the
 * ground worker's `objects.mayor` in the stall town: placing.js mayorSpot).
 * Pure: its one import is its table (src/data/stallTownRows.js: who stands
 * at which stall, and each plot's keeper; server/test/stall-town.test.mjs).
 *
 * THE SIZES (measured, not worked out: the first run of mp-stalltown found
 * the reckoning wrong).  An upright phone draws 0.474 CSS px a game px (390
 * CSS px across shows 822 game px; the reference width's 585 is before the
 * view was zoomed out, worldViewport.js), and a tap finds a townsperson
 * within 44 CSS px of a point 26 CSS px above his feet (BroTown.jsx
 * npcAtCss): two whose tap circles do not overlap stand 88 CSS px apart,
 * 186 game px.  So four columns STALL_COL apart (the outer ones 285 from the
 * middle, inside the 411 a side with a figure to spare) and six rows
 * STALL_ROW apart (950 game px, feet to feet, of the 1,267 the play area
 * shows above the band).  The two middle rows keep their outer stalls only:
 * that is the square, the Mayor in it.  A tap answers from NPC_TAP_REACH,
 * 300 game px: from the square's middle only the Mayor is that near, and
 * no market of 21 a clean tap apart fits inside it (about nine would): a few
 * steps take you within reach of each stall.
 *
 * WHICH DOOR.  The live town's windows open at a building's door
 * (game/wheelTownDoors.js), and a keeper's window through his building's door
 * (BroTown.jsx openKeeper).  With no buildings, each plot's door here is the
 * front of the stall of the one who keeps it (STALL_DOORS): Sterling's stall
 * is the Bank's counter, Diego's the General Store's, the Mayor's spot the
 * Town Hall's.  What the WORKER checks against the live town's places (the
 * Bank's door, the Hotel's rest, Lil Bro's race, the farm plots' ground) is
 * not here: docs/plan/census/STL-stalltown.md lists it.
 */
import { STALL_ROWS, STALL_DOORS, STALL_MAYOR_NAME, STALL_FREE, STALL_EDGE, STALL_EDGE_DOOR } from '../data/stallTownRows.js';
export { STALL_ROWS, STALL_DOORS, STALL_MAYOR_NAME, STALL_FREE, STALL_EDGE, STALL_EDGE_DOOR };

/* `?stalltown` is read on the page through the one reader (switches.js
   swHas('stalltown')); the plan's copy of its word is plan.js
   stallTownAddress, held to wheelSize.js wheelPreviewAddress by
   test-world-core. */

/* game px between two columns, and between two rows (feet to feet) */
export const STALL_COL = 190;
export const STALL_ROW = 190;

/* Keep the worker's starting position. Shifting the Mayor half a row
   north puts his face behind the XP bar on an upright phone. */
export const STALL_MAYOR = Object.freeze([0, 0]);

/* The stall's picture (public/sprites/props/market-stall.png, the one there
   is: 512 x 384) drawn `w` x `h` game px, its foot `back` px behind (north
   of) the feet of the one who stands at it, so he stands in front of his
   counter and nothing of it covers him */
export const STALL_PICTURE = Object.freeze({ src: '/sprites/props/market-stall.png', w: 150, h: 112, back: 14 });

/* ═══ v2.3.7096 (card ART, part 11): A STALL PICTURE A KEEPER ═══
   The owner, about 23:05 UTC 2026-12-03, of the town: *"Instead of
   recreating Brotown I would rather start blank slate and do more of a
   marker or stall style for most of the vendors"*.  The proof first
   (docs/ART-REMAKE-PLAN.md 13f, docs/plan/census/ART-forge-stall.md): ONE
   stall of his own, the open forge, behind Blacksmith Bro, in place of the
   plain one.  A keeper listed here has his own picture, `w` game px wide (its
   height from the picture's own shape, once it is in), its foot `back` px
   behind his feet as the plain stall's; and, where it has one, a BANNER
   hung under its awning's front beam (`beam`: across from the stall's
   middle and down from its top, as shares of its width and height), `h`
   game px long, cloth that sways from its rod (rendering/stallArt.js).
   Until his picture comes, the forge's files are stand-ins
   (tools/art/forge-stall-standin.py: the plain stall and a drawn red
   banner); tools/art/forge-stall.mjs lays his in at the same paths.  Anyone
   not listed keeps the plain stall. */
const _art = Object.assign(Object.create(null), {
  'Blacksmith Bro': Object.freeze({
    key: 'forge', src: '/sprites/props/stall-forge.png', w: 160, back: 14,
    banner: Object.freeze({ src: '/sprites/props/stall-forge-banner.png', h: 40, beam: Object.freeze([-0.3, 0.36]) }),
  }),
});
/* v2.3.7164 (card ART, part 14): the four buildings and two tents at the
   market's edge (stallTownRows.js STALL_EDGE), each its keeper's picture:
   today's building, read as colour numbers (`stall=1`: paletteLoad.js reads
   a sheet page so, the memory law's 256 colours).  Its foot is `back` px
   behind his feet: STALL_EDGE_DOOR for a keeper at its door, and for the
   Mayor the whole way from his spot in the square's middle to the hall north
   of the market (`at` is straight north of him: the suite holds it). */
for (const e of STALL_EDGE) {
  const back = e.keeper === STALL_MAYOR_NAME ? STALL_MAYOR[1] - e.at[1] : STALL_EDGE_DOOR;
  _art[e.keeper] = Object.freeze({ key: e.frame, src: e.src, sheet: true, w: e.w, back, kind: e.kind });
}
export const STALL_ART = Object.freeze(_art);
/** The stall picture of the one called `name`: his own, or the plain one. */
export function stallArtFor(name) {
  return (name && STALL_ART[name]) || null;
}

/** Where each townsperson stands, game px, from the square's middle `c`
 *  ({x, y}): a Map name -> {x, y}, the Mayor included.  Empty without `c`. */
export function stallSpots(c) {
  const out = new Map();
  if (!c || !isFinite(c.x) || !isFinite(c.y)) return out;
  const rows = STALL_ROWS.length, cols = STALL_ROWS[0].length;
  STALL_ROWS.forEach((row, j) => {
    row.forEach((name, i) => {
      if (!name) return;
      // The two south corner counters tuck in by 75 px to clear the
      // Hotel roof while leaving both neighbours outside the tap radius.
      const offset = name === 'Gavel Greg' || name === 'Diego' ? 0
        : name === 'Farmer Bro' ? -210 : name === 'Deed Dave' ? 210
          : (i - (cols - 1) / 2) * STALL_COL;
      // Lil Bro's cross-town race follows y=-470. Leave the north
      // straight between the counter fronts and the next row of Bros.
      // Leave the whole 90px approach to a free Bro outside the 140px
      // door prompt, measured at the player's boots (52 below centre).
      // Stand the northern pair between doors and set the south row back.
      const row = j === 0 ? -600 : j === 1 ? -340 : j === rows - 1 ? 565
        : (j - (rows - 1) / 2) * STALL_ROW;
      // Stagger the second pair so the forge and gem counter keep
      // their own door when approached from a step to the south.
      const stagger = name === 'Chef Blaze' || name === 'Sheriff Buck';
      const x = name === 'Tourist Terry' ? -142 : name === 'Beastmaster Bro' ? 142
        : stagger ? Math.sign(offset) * 345 : offset;
      out.set(name, { x: c.x + x, y: c.y + row + (stagger ? 10 : 0) });
    });
  });
  out.set(STALL_MAYOR_NAME, { x: c.x + STALL_MAYOR[0], y: c.y + STALL_MAYOR[1] });
  /* v2.3.7164: the keepers of the buildings and tents at the market's edge,
     at their doors (the Mayor stays in the middle) */
  for (const e of STALL_EDGE) {
    if (e.keeper !== STALL_MAYOR_NAME) out.set(e.keeper, { x: c.x + e.at[0], y: c.y + e.at[1] + STALL_EDGE_DOOR });
  }
  return out;
}

/** v2.3.7163 (card ART, part 13): whether the one called `name` has a stall
 *  behind him: everyone in the rows but the five who keep no building
 *  (STALL_FREE: they stand free in the square, ART-REMAKE-PLAN 13b); the
 *  Mayor has none either (he stands in its middle). */
export function hasStall(name) {
  if (!name) return false;
  if (STALL_ART[name]) return true;   /* v2.3.7164: his own picture -- a stall, a tent or a building (the Mayor's Town Hall) */
  return name !== STALL_MAYOR_NAME && STALL_FREE.indexOf(name) < 0;
}

/** The stalls to draw: [{ name, x, y }] -- the foot of each picture (its
 *  bottom middle), game px.  The Mayor has none: he stands in the square;
 *  nor have the five who keep no building (hasStall). */
export function stallFeet(c) {
  const out = [];
  for (const [name, at] of stallSpots(c)) {
    if (!hasStall(name)) continue;
    const own = STALL_ART[name];   /* v2.3.7164: a building's foot is its own `back` behind him */
    out.push({ name, x: at.x, y: at.y - (own ? own.back : STALL_PICTURE.back) });
  }
  return out;
}

/** The doors of the stall town, in the form the ground worker sends the live
 *  town's (placing.js doorSpots: [{ id, name, x, y }]): each plot's door the
 *  feet of the one who keeps it. */
export function stallDoors(c) {
  const spots = stallSpots(c), out = [];
  for (const id of Object.keys(STALL_DOORS)) {
    const at = spots.get(STALL_DOORS[id].keeper);
    if (at) out.push({ id, name: STALL_DOORS[id].name, x: at.x, y: at.y });
  }
  return out;
}
