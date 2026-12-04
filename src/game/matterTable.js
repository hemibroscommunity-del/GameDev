/* ═══ v2.3.7140: WHAT A THING IS MADE OF, AND HOW IT BEHAVES (card MAT, PR 1) ═══
 *
 * The owner, 2026-12-03: "Instead of piecemeal fixes like "make the afro
 * bounce" I'm thinking larger like game engine behavior. If things were
 * identified by material like "hair" etc it would be easier to just make a
 * rule about how they should animate automatically or under certain
 * conditions"; asked whether the game should get a materials table: "Build".
 * The brief is docs/ART-REMAKE-PLAN.md part 12.
 *
 * THE NAME.  The owner says "material"; the code says MATTER.  The word
 * "material" is already taken in src/rendering/traits/traitMaterials.js,
 * where it means the colour families INSIDE one piece (which pixels of a hat
 * take a swatch).  This table is a different thing: ONE matter a whole
 * picture, and one rule a matter for how it moves, takes the light and takes
 * the player's colour.  Two meanings of one word in one renderer is a bug
 * waiting, so this one is "matter" everywhere in code.
 *
 * A pure module (two imports: the switches' reader and the Wheel objects'
 * materials, data/wheelMaterials.js; no window) so node tests it:
 * server/test/matter-table.test.mjs.
 *
 * THE LAWS IT KEEPS (part 12e).  A piece's matter and strength are read ONCE
 * when it is placed (the caller keeps them on its display), never looked up
 * by name every frame; a rule only moves, scales or tilts a sprite (numbers
 * out, never visible, zIndex, a texture or a mask); nothing here allocates
 * per frame (clothSwing writes into one reused object).
 *
 * PR 1 holds the table, the tags and CLOTH: the cape's swing, moved here out
 * of entityRenderer.js _placeCape and pinned equal to what it drew before
 * (the suite's §3).  Hair's bounce (PR 2), the leaves' sway (PR 3), metal and
 * fire as rows over the shine and the glow (PR 4) follow, card MAT. */

import { sw } from './switches.js';   /* v2.3.7141: ?materials=1 */
import { WHEEL_MATERIALS, wheelMaterialOf } from '../data/wheelMaterials.js';   /* v2.3.7142: what a Wheel object is made of */
import { windAt, gustAt } from './timeOfDay.js';   /* v2.3.7147: the trees' wind and gust fronts, for hung cloth */

/* The seven matters (part 12c).  `moves`: none, bounce or sway.  `light`:
   as drawn, shines (the shine's program) or glows (never shaded).  `colour`:
   whether the player's colour reaches it -- grey (where painted grey), tint
   (copper, iron), body (the body's own parts) or no. */
export const MATTER = Object.freeze({
  hair:  Object.freeze({ moves: 'bounce', light: 'drawn', colour: 'grey' }),
  cloth: Object.freeze({ moves: 'sway',   light: 'drawn', colour: 'grey' }),
  leaf:  Object.freeze({ moves: 'sway',   light: 'drawn', colour: 'no' }),
  metal: Object.freeze({ moves: 'none',   light: 'shine', colour: 'tint' }),
  fire:  Object.freeze({ moves: 'none',   light: 'glow',  colour: 'no' }),
  skin:  Object.freeze({ moves: 'none',   light: 'drawn', colour: 'body' }),
  solid: Object.freeze({ moves: 'none',   light: 'drawn', colour: 'no' }),
});

/* ═══ THE TAGS COME FREE FROM THE CATEGORY A PIECE IS ALREADY IN ═══
 * A look piece's category (the trait catalogs' names) decides its matter.  A
 * hat is solid (a floppy hat would be the owner's tap: a row in PIECE_MATTER
 * below).  Anything not listed is solid, which moves nothing: a new category
 * is still, never wrongly bouncing, until someone says what it is. */
const CATEGORY_MATTER = Object.freeze(Object.assign(Object.create(null), {
  hair: 'hair', facialHair: 'hair', beard: 'hair',
  cape: 'cloth', flag: 'cloth', banner: 'cloth',
  armour: 'metal', armor: 'metal', gear: 'metal',
  body: 'skin', species: 'skin',
  headwear: 'solid', hat: 'solid', eyewear: 'solid', eyeStyle: 'solid',
  shirt: 'solid', weapon: 'solid',
}));

/* ═══ THE WORLD'S OBJECTS: WORKED OUT FROM WHAT THEY ARE ═══
 * The object catalog lists by kind, and its "nature" holds trees AND rocks,
 * so a kind cannot say leaf (part 12c's last line: the builder's call).  The
 * object's own id names it: a tree, bush, shrub, tuft, grass, fern, hedge,
 * crop or flower is leaf; a picture the glow marks hot (litShape.js HOT_ART's
 * names: an ember, the town's fire) is fire; everything else (stone, wood, a
 * building) is solid. */
const LEAF_ID = /(?:^|[-_/])(?:tree|trees|bush|bushes|shrub|tuft|tufts|grass|fern|hedge|crop|crops|flower|flowers|palm|pine|oak|willow|birch|reed|reeds|vine|leaf|leaves)(?:$|[-_/.0-9])/i;
const FIRE_ID = /(?:^|[-_/])(?:ember-[0-9]+|town-1|fire|flame|torch|lava)(?:$|[-_/.])/i;

/* A piece's own note, where its category's matter is wrong for it, or its
   strength is not 1.  Keyed `category:id`.
   v2.3.7141 (PR 2): the hairs' bounce, by how much hair there is to move.
   The owner, 2026-12-03 ~22:20, after trying the Test panel's row on his
   phone: "Hair bounce 1 looks good" -- so the afro is 1, and the others keep
   part 12c's proportions to it (were afro 1.5, long 1.2, wavy 1, blonde 0.8,
   split 0.6, slick-back and flat top 0.3; each divided by 1.5). */
const PIECE_NOTES = Object.freeze(Object.assign(Object.create(null), {
  'hair:afro': { strength: 1 },
  'hair:long': { strength: 0.8 },
  'hair:wavy': { strength: 0.67 },
  'hair:dirty-blonde': { strength: 0.53 },
  'hair:blonde-hair': { strength: 0.53 },
  'hair:split-hair': { strength: 0.4 },
  'hair:slick-back-hair': { strength: 0.2 },
  'hair:flat-top': { strength: 0.2 },
}));

/** The matter of one piece: a look piece by its category and id, or a world
 *  object by its kind ('object') and id.  Called when a piece is PLACED,
 *  never per frame (dodge D5). */
export function matterOf(category, id) {
  const note = PIECE_NOTES[String(category) + ':' + String(id)];
  if (note && note.matter && MATTER[note.matter]) return note.matter;
  if (category === 'object' || category === 'nature') {
    /* v2.3.7142 (PR 3): a Wheel object the catalog knows is told by what it
       is made of (data/wheelMaterials.js): a crown (leaves, snow on a pine,
       char, slime) or a shrub is leaf.  The id's words below are for a name
       the catalog does not know. */
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(WHEEL_MATERIALS, id)) {
      const wm = wheelMaterialOf(id);
      if ((wm && wm.canopy) || LEAF_SHRUBS.has(id)) return 'leaf';
    }
    const s = String(id || '');
    if (FIRE_ID.test(s)) return 'fire';
    if (LEAF_ID.test(s)) return 'leaf';
    return 'solid';
  }
  const m = CATEGORY_MATTER[category];
  return m || 'solid';
}

/* v2.3.7141: a category's strength set by eye on the owner's phone (the
   Test panel), over every piece's note of that category, until the page
   reloads; null: the notes.  Bumping _gen makes every holder read again. */
const _override = Object.create(null);
let _gen = 0;
export function setStrengthOverride(category, k) {
  if (k == null || !Number.isFinite(Number(k))) delete _override[category];
  else _override[category] = Math.max(0, Math.min(2, Number(k)));
  _gen++;
}
export function strengthOverride(category) {
  return (category in _override) ? _override[category] : null;
}

/** A piece's strength, 0 to 2, 1 if its note has none (part 12c). */
export function strengthOf(category, id) {
  if (category in _override) return _override[category];
  const note = PIECE_NOTES[String(category) + ':' + String(id)];
  const s = note ? Number(note.strength) : NaN;
  if (!Number.isFinite(s)) return 1;
  return s < 0 ? 0 : (s > 2 ? 2 : s);
}

/** A piece's strength, read ONCE a piece: `holder` (the figure's display)
 *  keeps the last piece of each category it wore and its strength, so a
 *  frame's call is one comparison, the table read only when the piece
 *  changes (dodge D5; matter-table.test §5 counts the reads). */
let _reads = 0;
export function pieceStrength(holder, category, id) {
  let memo = holder._matterMemo;
  if (!memo) memo = holder._matterMemo = Object.create(null);
  let m = memo[category];
  if (!m) m = memo[category] = { id: undefined, k: 1, matter: 'solid', gen: -1 };
  if (m.id !== id || m.gen !== _gen) { m.id = id; m.gen = _gen; m.k = strengthOf(category, id); m.matter = matterOf(category, id); _reads++; }
  return m.k;
}
/** The matter of the piece pieceStrength last read for this holder and
 *  category (read with it, once a piece). */
export function pieceMatter(holder, category, id) {
  pieceStrength(holder, category, id);
  return holder._matterMemo[category].matter;
}
/** For the suite: how many times pieceStrength read the table. */
export function matterReads() { return _reads; }

/* ═══ CLOTH: THE CAPE'S SWING (v2.3.2024-2189, moved here v2.3.7140) ═══
 * Exactly the numbers entityRenderer.js _placeCape worked out inline before
 * this table: the panels tilt and slide back along the line of travel while
 * jogging (mirrored facings negate both), and the hood takes its K's of that
 * motion (both 0: it rides the head; the long notes stay at _placeCape and in
 * tables/look.js).  `tune` is _capeTune(dir)'s object (the QA bench's
 * __btCapeTune included); `sx` is the sprite's |scale.x|; `strength` the
 * piece's (1: today's swing).  The panels' slide is coerced (v2.3.2153: a
 * missing dx once drew the cape at NaN).
 *
 * One object, reused: a frame's caller reads its four numbers before the next
 * call. */
const _SWING = { panelTilt: 0, panelSlide: 0, hoodTilt: 0, hoodSlide: 0 };
export function clothSwing(tune, jogging, mirror, sx, strength, wind) {
  const sign = mirror ? -1 : 1;
  const k = (strength === undefined) ? 1 : strength;
  const dx = Number(tune.dx) || 0;
  /* v2.3.7148: `wind` (radians, capeWind) leans the panels while he is NOT
     running; 0 (or none) keeps today's still cape exactly */
  const panelTilt = jogging ? (tune.tilt * sign) * k : (wind ? wind * k : 0);
  const panelSlide = jogging ? (dx * sx * sign) * k : 0;
  _SWING.panelTilt = panelTilt;
  _SWING.panelSlide = panelSlide;
  _SWING.hoodTilt = panelTilt * tune.hoodTiltK;
  _SWING.hoodSlide = panelSlide * tune.hoodDxK;
  return _SWING;
}

/* ═══ v2.3.7141: THE MOTIONS ARE ON (card MAT, PR 2) ═══
 * The table's new motions (the hair's bounce first).  ON by default: the
 * owner tried it on his phone (2026-12-03 ~22:20, "Hair bounce 1 looks
 * good"), and a trial the owner likes becomes everyone's default with its
 * switch to turn it off (CLAUDE.md part 7).  `?materials=0` is the off-ramp:
 * every picture drawn as before, no write at all.  The Test panel's Hair
 * bounce row turns it on and off live (setMattersOn), until the page
 * reloads. */
let _on = null;
export function mattersOn() {
  if (_on === null) _on = typeof location !== 'undefined' && !sw('materials');
  return _on;
}
export function setMattersOn(v) { _on = !!v; _gen++; }

/* ═══ v2.3.7141: HAIR BOUNCES (part 12d, motion 1) ═══
 * The picture follows the point it is pinned to (the crown, where the trait
 * placement just put it) on a spring: it lags behind the head's own rise and
 * fall (the pose's frames already move the crown), overshoots a little, and
 * squashes as it lands.  Two events kick it: being hit (the pose turns to
 * 'hit': the hair jolts up) and landing (a roll or a jump ends: the hair
 * drops onto the head).
 *
 * Arithmetic only: a few multiplies a frame, the state in one small object
 * the figure keeps (`spring`), no allocation.  At rest (offset and speed 0,
 * the pin still, no event) it returns false at once and writes nothing, so a
 * standing figure costs one comparison and a calm figure in the one-picture
 * crowd is never nudged (dodge D4).  It moves y and the scale about the
 * piece's own anchor (the crown), never visible, zIndex, a texture or a mask
 * (dodge D3).
 *
 * The numbers: a spring of 220/s^2 damped 15/s (about half critical: one
 * small overshoot), the offset held to 6 px of the 256 art a unit of
 * strength, the squash 3% a px of offset.  In the figure's 256-space through
 * `unit` (the body's scale), so a far peer and a near bro bounce alike. */
const SPRING_K = 220, SPRING_C = 15, MAX_256 = 6, SQUASH_A_PX = 0.03, HIT_KICK = -90, LAND_KICK = 110;
export const HAIR_SPRING = Object.freeze({ SPRING_K, SPRING_C, MAX_256, SQUASH_A_PX, HIT_KICK, LAND_KICK });
export function newSpring() { return { pin: NaN, o: 0, v: 0, t: 0, pose: '' }; }
const _BOUNCE = { dy: 0, sx: 1, sy: 1 };
/** One frame of a bounce.  `pinY`: where the placement put the piece (px);
 *  `unit`: px a 256-art px (the body's |scale|); `now`: ms.  Returns null at
 *  rest (write nothing), else { dy, sx, sy } to add to y and multiply the
 *  scale by (one reused object). */
export function bounceStep(spring, pinY, unit, pose, now, strength) {
  const k = strength === undefined ? 1 : strength;
  const prevPose = spring.pose;
  spring.pose = pose;
  if (!(k > 0) || !(unit > 0) || pose === 'dodge' || !Number.isFinite(spring.pin)) {
    /* off, a roll (the head pieces ride the tumbling head: the flip's own
       carry), or the first frame: rest on the pin */
    spring.pin = pinY; spring.o = 0; spring.v = 0; spring.t = now;
    return null;
  }
  let dt = (now - spring.t) / 1000;
  spring.t = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.05) dt = 0.05;   /* a slow or hidden frame: never a jump */
  const dpin = (pinY - spring.pin) / unit;   /* in 256-space */
  spring.pin = pinY;
  let kick = 0;
  if (pose === 'hit' && prevPose !== 'hit') kick = HIT_KICK;
  else if (prevPose === 'dodge') kick = LAND_KICK;
  if (spring.o === 0 && spring.v === 0 && dpin === 0 && kick === 0) return null;
  /* the hair stays where it was while the head moves under it */
  let o = spring.o - dpin, v = spring.v + kick;
  const a = -SPRING_K * o - SPRING_C * v;
  v += a * dt;
  o += v * dt;
  if (o > MAX_256) { o = MAX_256; if (v > 0) v = 0; }
  else if (o < -MAX_256) { o = -MAX_256; if (v < 0) v = 0; }
  if (o < 0.02 && o > -0.02 && v < 0.5 && v > -0.5) { o = 0; v = 0; }
  spring.o = o; spring.v = v;
  /* the strength scales what is drawn, not the spring: one feel, more or less of it */
  const ko = o * k;
  _BOUNCE.dy = ko * unit;
  /* pressed down onto the head (o > 0) squashes it, flung up stretches it */
  let sq = ko * SQUASH_A_PX;
  if (sq > 0.15) sq = 0.15; else if (sq < -0.15) sq = -0.15;
  _BOUNCE.sy = 1 - sq;
  _BOUNCE.sx = 1 + sq * 0.5;
  return _BOUNCE;
}

/** The rule of a piece's matter, run on its sprite after the placement put
 *  it on its pin: the renderer never asks "is this hair" (dodge D2), it asks
 *  the piece's matter what it does.  `holder` keeps the memo and the spring;
 *  `under`: a hat or hood clips the piece; `unit`: the body's |scale|.
 *  Returns true when it moved the sprite. */
export function moveByMatter(holder, category, id, sprite, pose, under, unit) {
  if (!mattersOn() || !sprite || !sprite.visible) return false;
  /* under a hat or a hood the piece is clipped to that shape: it does not
     bounce on its own (dodge D6) */
  if (under) { restMatter(holder); return false; }
  const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
  const k = pieceStrength(holder, category, id);
  const rule = MATTER[holder._matterMemo[category].matter];
  if (!rule || rule.moves !== 'bounce') return false;
  let sp = holder._matterSpring;
  if (!sp) sp = holder._matterSpring = newSpring();
  const b = bounceStep(sp, sprite.y, unit, pose, now, k);
  /* v2.3.7149: in the wind (?hairwind=1), not running: the hair leans about
     its crown with the gusts, by its strength (the placement set rotation 0
     this frame; a roll's flip turns it itself) */
  const wl = (hairWindOn() && pose !== 'jog' && pose !== 'dodge') ? hairWindAt(+holder.x || 0, +holder.y || 0, now, Date.now()) * k : 0;
  if (wl) sprite.rotation = wl;
  if (!b) return wl !== 0;
  sprite.y += b.dy;
  sprite.scale.x *= b.sx;
  sprite.scale.y *= b.sy;
  return true;
}
/** Rest a holder's spring (a hat put on, a hood up: hair under it does not
 *  bounce on its own, dodge D6). */
export function restMatter(holder) {
  const sp = holder._matterSpring;
  if (sp) { sp.pin = NaN; sp.o = 0; sp.v = 0; }
}

/* ═══ v2.3.7142: LEAF SWAYS (card MAT, PR 3; part 12d, motion 2) ═══
 * The trees' and bushes' sway was the world's own (rendering/worldLife.js
 * SWAY, v2.3.3000-3567; the Wheel's swayers chosen by wheelObjects.js
 * swayKindOf).  Its numbers and its choice of WHO sways now live here, as
 * the leaf rule: a Wheel object sways when its matter is leaf, the kind of
 * sway by its crown (a pine's snow or a burnt tree's char sway as a pine,
 * leaves and slime as a tree, a shrub as a shrub).  Moved verbatim: nothing
 * drawn changes (matter-table.test §7 pins every catalog object and every
 * number), so no switch.  The meadow's tufts and wind join when ART part 7's
 * trial lands.
 *
 * Degrees at the TOP of the object; f0 the natural sway frequency (Hz),
 * zeta its damping (worldLife.js springStep). */
export const LEAF_SWAY = Object.freeze({
  tree:   Object.freeze({ f0: 0.42, zeta: 0.12, lean: 0.55, turb: 0.42, gust: 1.5, max: 3.4 }),
  pine:   Object.freeze({ f0: 0.36, zeta: 0.14, lean: 0.45, turb: 0.34, gust: 1.2, max: 2.8 }),
  shrub:  Object.freeze({ f0: 0.9,  zeta: 0.2,  lean: 0.9,  turb: 0.9,  gust: 2.2, max: 4.5 }),
  canopy: Object.freeze({ f0: 0.3,  zeta: 0.28, lean: 0.2,  turb: 0.28, gust: 0.55, max: 1.2 }),
  /* v2.3.3567: a fern -- the owner's "a little Breeze for the ferns": quick
     and light like a shrub, but a breeze, not a gale: its fronds' tips move a
     couple of px, so the shade under them cut out of the picture
     (tools/world/add-dungeon-art.mjs) shows only as their own shadow */
  fern:   Object.freeze({ f0: 0.75, zeta: 0.22, lean: 0.35, turb: 0.8,  gust: 1.2, max: 2.6 }),
});
/* The Wheel's shrubs (no crown, but leaf all the same; v2.3.3000). */
const LEAF_SHRUBS = new Set(['bush', 'flowers', 'frostbush', 'sage', 'fern', 'giantflower']);

/** How a Wheel object of catalog id `id` sways: 'tree', 'pine' or 'shrub'
 *  if its matter is leaf, else null (it does not move).  Read once a sprite
 *  (wheelObjects.js keeps it), never a frame. */
export function leafSwayKind(id) {
  if (matterOf('object', id) !== 'leaf') return null;
  const m = wheelMaterialOf(id);
  if (m && m.canopy) return m.canopy === 'snow' || m.canopy === 'char' ? 'pine' : 'tree';
  return LEAF_SHRUBS.has(id) ? 'shrub' : null;
}

/* ═══ v2.3.7143: METAL SHINES, FIRE GLOWS (card MAT, PR 4) ═══
 * The two rows over what the game already draws (part 12f: "the table
 * becomes the one place that says so, with no change to what is drawn"):
 *
 *   metal  shines: the shine's program (rendering/lightfx/sheenBatch.js, a
 *          pass of its own for a graded piece: glint.js), its colour by the
 *          metal (glint.js METAL_SHINE: steel, iron, copper).  WHICH armour
 *          art is metal is said here (METAL_ART, moved verbatim from
 *          glint.js v2.3.2864): glint.js armourMetal asks metalArt.
 *   fire   glows and is never shaded: the lit programs' hot row
 *          (rendering/litShape.js, a bit a row of the colours' atlas), the
 *          colour deciding which of its pixels.  WHICH pictures hold fire is
 *          said here (FIRE_ART, moved verbatim from litShape.js HOT_ART,
 *          v2.3.6964, with its note): litShape.js hotArt asks fireArt.
 *
 * Both moved verbatim: nothing drawn changes (matter-table.test §8), so no
 * switch. */

/* v2.3.6964: the pictures that hold fire (a texture's label: its file).  The
   fire goblin (its flame hair, torch, fireball and smouldering remains: card
   LIT's item 3), the Flame Fields' objects (the charred stumps' embers), and
   BroTown's lamp posts (town-1: the lamps, with barrels and crates, which are
   wood).  Not the buildings: their roofs are fire's colours too; their lamps
   glow by wheelLife.js.  The Flame Fields' ground is hot by its place
   (wheelGround.js) */
export const FIRE_ART = /\/sprites\/monsters\/fire-goblin\/|\/world\/objects\/(?:ember-[0-9]+|town-1)\.png/;
/** Is the picture labelled `label` (its file) made of fire? */
export function fireArt(label) { return FIRE_ART.test(String(label || '')); }

/* v2.3.2864: the armour art that is metal (the rest is leather or cloth). */
const METAL_ART = Object.freeze(Object.assign(Object.create(null), { steelplate: 1, steelgreaves: 1 }));
/** Is the armour art `art` (gearArt's name) made of metal? */
export function metalArt(art) { return !!(art && METAL_ART[art]); }

/* ═══ v2.3.7145: LEAF BENDS AS SOMEONE WALKS THROUGH IT (card MAT; part 12g) ═══
 * The owner's "continue recommended" on the LOOK's row 1 (2026-12-03): a
 * bush or the flowers bend away from whoever walks into them -- him, other
 * players, the townsfolk -- and spring back on the leaf rule's own spring
 * (worldLife.js _swayStep: the push is added to where the wind wants it, the
 * spring does the rest).  Bushes and flowers only (the `shrub` kind): a
 * tree's trunk does not bend for a walker.
 *
 * `?walkbend=1` turns it on; OFF by default until the owner has seen it on a
 * preview (TRAPS §305), and off with the table's motions (`?materials=0`).
 *
 * Arithmetic only: the walkers' feet gathered once a frame into one reused
 * array (walkersOf), then a few compares per swaying bush on screen; a bush
 * nobody is near costs one loop over the walkers.  No allocation, no
 * structural change (the same skew the wind writes). */
let _walkOn = null;
export function walkBendOn() {
  if (_walkOn === null) _walkOn = typeof location !== 'undefined' && sw('walkbend');
  return _walkOn && mattersOn();
}
export function setWalkBendOn(v) { _walkOn = !!v; }
/* R: how near (world px, foot to foot, across) a walker bends it; NEAR_Y:
   how near up and down (the feet of a bush and a walker at one depth); PUSH:
   the lean (degrees at the top) at the bush's own foot, falling to 0 at R. */
export const WALK_BEND = Object.freeze({ R: 40, NEAR_Y: 22, PUSH: 9, MAX_WALKERS: 64 });

/** The feet of everyone who walks (x, y pairs) into `out` (a Float64Array
 *  of 2 * MAX_WALKERS): the player, other players, the townsfolk.  Returns
 *  how many. */
export function walkersOf(S, out) {
  let n = 0;
  const cap = WALK_BEND.MAX_WALKERS;
  const add = (o) => {
    if (n >= cap || !o) return;
    const x = +o.x, y = +o.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    out[2 * n] = x; out[2 * n + 1] = y; n++;
  };
  if (!S) return 0;
  add(S.player);
  const others = S.others;
  if (others) for (const id in others) add(others[id]);
  const npcs = S.npcs;
  if (npcs) for (let i = 0; i < npcs.length && n < cap; i++) add(npcs[i]);
  return n;
}

/** The lean (degrees, + toward the east) a bush at (x, y) is pushed to by
 *  the walkers near it: away from each, more the nearer its feet. */
export function walkPush(x, y, walkers, n) {
  const R = WALK_BEND.R, NY = WALK_BEND.NEAR_Y;
  let push = 0;
  for (let i = 0; i < n; i++) {
    const dx = x - walkers[2 * i], dy = y - walkers[2 * i + 1];
    if (dy > NY || dy < -NY || dx >= R || dx <= -R) continue;
    const near = 1 - (dx < 0 ? -dx : dx) / R;
    push += (dx < 0 ? -1 : 1) * WALK_BEND.PUSH * near;
  }
  if (push > WALK_BEND.PUSH) push = WALK_BEND.PUSH; else if (push < -WALK_BEND.PUSH) push = -WALK_BEND.PUSH;
  return push;
}

/* ═══ v2.3.7146: FIRE'S LIGHT FLICKERS AT NIGHT (card MAT; part 12g) ═══
 * The owner's "continue recommended" on the LOOK's row 2, built NIGHT ONLY
 * (the LOOK's correction: by day the fire pictures glow inside the lit
 * programs, one strength for all, so a day flicker is a change to the
 * lighting and its own question).  By night each light a fire casts (the
 * Wheel's lamp posts, the Flame Fields' embers: worldFx.js's light map)
 * flickers like a flame: a quick, uneven breath of its brightness and
 * reach, three waves out of step, each fire on its own phase from its place
 * so no two pulse together.
 *
 * `?flicker=1` turns it on; OFF by default until the owner has seen it
 * (TRAPS §305), and off with the table's motions (`?materials=0`).  Without
 * it each light breathes as before (worldFx.js's own slow sine).
 *
 * Arithmetic only: three sines a light on screen, by night. */
let _flickerOn = null;
export function flickerOn() {
  if (_flickerOn === null) _flickerOn = typeof location !== 'undefined' && sw('flicker');
  return _flickerOn && mattersOn();
}
export function setFlickerOn(v) { _flickerOn = !!v; }
/* DEPTH: how far below full a flicker dips (0.14: about 14% of its
   brightness at the deepest); the three waves' speeds (radians a second). */
export const FIRE_FLICKER = Object.freeze({ DEPTH: 0.14, W1: 7.3, W2: 11.9, W3: 19.7 });
/** A fire's light at (x, y), at `now` ms: 1 - DEPTH .. 1. */
export function fireFlicker(now, x, y) {
  const t = now / 1000;
  const p = x * 0.0173 + y * 0.0291;
  const w = Math.sin(t * FIRE_FLICKER.W1 + p) * 0.5 + Math.sin(t * FIRE_FLICKER.W2 + p * 1.7) * 0.3 + Math.sin(t * FIRE_FLICKER.W3 + p * 2.9) * 0.2;
  return 1 - FIRE_FLICKER.DEPTH * (0.5 + 0.5 * w);
}
/* ═══ v2.3.7147: CLOTH HUNG FROM A PIN SWAYS (card MAT; plan part 12d, 13) ═══
 * The cloth rule's sway for a piece pinned at its TOP and hanging free: a
 * market stall's banner (ART part 7's forge, rendering/stallArt.js), and
 * every flag or pennant after it.  A slow pendulum (the old town's hanging
 * banners, worldLife.js SWING), and the gust at its place laying it over
 * downwind -- the same gust fronts and wind that sway the trees
 * (timeOfDay.js gustAt, windAt), so a gust crossing the market moves the
 * banners and the trees together.
 *
 * Moved here from stallArt.js's interim BANNER_SWAY (v2.3.7096, ART part 7,
 * agreed with it 2026-12-04: the numbers live in this table only), the very
 * same look: 2.2 degrees at 0.45 Hz, up to 7 degrees downwind in a full gust.
 * `?materials=0` holds it still (it replaced `?stallsway=0`).
 *
 * The piece's place and phase are read once when it is hung (hungCloth);
 * each frame only its rotation about its pin is written (hangSway): no
 * allocation, nothing structural. */
export const HANG_SWAY = Object.freeze({ amp: 2.2, hz: 0.45, gust: 7 });
const DEG_RAD = Math.PI / 180;
/** The state of a piece of cloth hung at world (gx, gy), or null if its
 *  matter does not sway or the table's motions are off.  Read ONCE, when it
 *  is hung. */
export function hungCloth(category, id, gx, gy) {
  const m = MATTER[matterOf(category, id)];
  if (!m || m.moves !== 'sway' || !mattersOn()) return null;
  return { ph: ((gx * 0.013 + gy * 0.007) % 6.283), gx, gy };
}
/** Its rotation (radians, about its top pin) at page time `nowMs`
 *  (performance.now) and wall time `wallMs` (Date.now: the wind's clock).
 *  Positive turns its foot to the left, so a wind blowing east lays it to
 *  the right. */
export function hangSway(state, nowMs, wallMs) {
  const t = nowMs / 1000;
  const wind = windAt(wallMs);
  const g = gustAt(state.gx, state.gy, t, wind);
  const down = Math.cos(wind.ang) >= 0 ? 1 : -1;
  return -DEG_RAD * (HANG_SWAY.amp * Math.sin(t * 6.283 * HANG_SWAY.hz + state.ph) + down * HANG_SWAY.gust * g);
}
/* ═══ v2.3.7148: THE CAPE IN THE WIND (card MAT; LOOK: MAT NEXT, row 1) ═══
 * Standing (or walking) without running, a cape's back panels lean with the
 * gusts that sway the trees (timeOfDay.js gustAt and windAt): a slow breath
 * of a breeze, and a gust laying them over downwind.  The hood stays on his
 * head (its share of the panels' tilt is clothSwing's hoodTiltK, 0).
 * Running, the cape's own trailing swing wins, as today.
 *
 * `?capewind=1` turned it on, OFF by default until the owner had seen it;
 * v2.3.7153: ON by default on his word (CLAUDE.md part 7: a trial he
 * likes becomes everyone's default), `?capewind=0` the off-ramp;
 * (TRAPS §305); off with the table's motions (`?materials=0`).
 *
 * Arithmetic only: a gust and a sine per caped figure a frame, its place
 * read off the figure's own display (world px). */
let _capeWindOn = null;
export function capeWindOn() {
  if (_capeWindOn === null) _capeWindOn = typeof location !== 'undefined' && !sw('capewind');   /* v2.3.7153: ON by default (the owner's word), ?capewind=0 the off-ramp */
  return _capeWindOn && mattersOn();
}
export function setCapeWindOn(v) { _capeWindOn = !!v; }
/* degrees at the hem: the breeze's swing, its speed, a full gust's lean */
export const CAPE_WIND = Object.freeze({ amp: 1.2, hz: 0.3, gust: 6 });
const _DEG = Math.PI / 180;
/** The wind's lean (radians, about the shoulders) for a cape on a figure
 *  standing at world (x, y), at page time `nowMs` and wall time `wallMs`.
 *  Positive turns the hem to the left, so a wind blowing east lays it to
 *  the right. */
export function capeWindAt(x, y, nowMs, wallMs) {
  const t = nowMs / 1000;
  const wind = windAt(wallMs);
  const g = gustAt(x, y, t, wind);
  const down = Math.cos(wind.ang) >= 0 ? 1 : -1;
  const ph = (x * 0.011 + y * 0.017) % 6.283;
  return -_DEG * (CAPE_WIND.amp * Math.sin(t * 6.283 * CAPE_WIND.hz + ph) + down * CAPE_WIND.gust * g);
}
/** For the cape's placement: the wind's lean for this figure (its display
 *  in world px), 0 when the switch is off. */
export function capeWind(holder) {
  if (!capeWindOn() || !holder) return 0;
  return capeWindAt(+holder.x || 0, +holder.y || 0, (typeof performance !== 'undefined') ? performance.now() : Date.now(), Date.now());
}

/* ═══ v2.3.7149: HAIR IN THE WIND (card MAT; LOOK: MAT NEXT, row 2) ═══
 * Plan part 12c's second hair row: "a small sway in a gust".  Not running,
 * the hair leans about the crown with the gusts that sway the trees and the
 * cape (timeOfDay.js gustAt, windAt): a breath of a breeze and a gust laying
 * it over downwind, by the hair's own strength (the afro 1).  Never under a
 * hat or the hood (moveByMatter rests it there first: dodge D6); during a
 * roll the flip turns the head pieces itself.
 *
 * `?hairwind=1` turns it on; OFF by default until the owner has seen it
 * (TRAPS §305); off with the table's motions (`?materials=0`).  With it on a
 * standing figure's hair is written each frame (its rotation only: nothing
 * structural); off, a standing figure is still written nothing (§6).
 *
 * The hair stands ABOVE its pin (the crown), the cape hangs below its own:
 * so the same wind turns them opposite ways (a wind east lays the cape's
 * hem and the hair's top both to the right). */
let _hairWindOn = null;
export function hairWindOn() {
  if (_hairWindOn === null) _hairWindOn = typeof location !== 'undefined' && sw('hairwind');
  return _hairWindOn && mattersOn();
}
export function setHairWindOn(v) { _hairWindOn = !!v; }
/* degrees at the top: the breeze's swing, its speed, a full gust's lean */
export const HAIR_WIND = Object.freeze({ amp: 0.8, hz: 0.4, gust: 3.5 });
/** The hair's lean (radians, about the crown) for a figure at world (x, y). */
export function hairWindAt(x, y, nowMs, wallMs) {
  const t = nowMs / 1000;
  const wind = windAt(wallMs);
  const g = gustAt(x, y, t, wind);
  const down = Math.cos(wind.ang) >= 0 ? 1 : -1;
  const ph = (x * 0.019 + y * 0.013) % 6.283;
  return _DEG * (HAIR_WIND.amp * Math.sin(t * 6.283 * HAIR_WIND.hz + ph) + down * HAIR_WIND.gust * g);
}
