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
 * A pure module (no imports, no window) so node tests it:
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
   strength is not 1.  Keyed `category:id`.  Empty in PR 1: the afro's 1.5
   (part 12c) arrives with its bounce, PR 2. */
const PIECE_NOTES = Object.freeze(Object.create(null));

/** The matter of one piece: a look piece by its category and id, or a world
 *  object by its kind ('object') and id.  Called when a piece is PLACED,
 *  never per frame (dodge D5). */
export function matterOf(category, id) {
  const note = PIECE_NOTES[String(category) + ':' + String(id)];
  if (note && note.matter && MATTER[note.matter]) return note.matter;
  if (category === 'object' || category === 'nature') {
    const s = String(id || '');
    if (FIRE_ID.test(s)) return 'fire';
    if (LEAF_ID.test(s)) return 'leaf';
    return 'solid';
  }
  const m = CATEGORY_MATTER[category];
  return m || 'solid';
}

/** A piece's strength, 0 to 2, 1 if its note has none (part 12c). */
export function strengthOf(category, id) {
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
  if (!m) m = memo[category] = { id: undefined, k: 1 };
  if (m.id !== id) { m.id = id; m.k = strengthOf(category, id); _reads++; }
  return m.k;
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
export function clothSwing(tune, jogging, mirror, sx, strength) {
  const sign = mirror ? -1 : 1;
  const k = (strength === undefined) ? 1 : strength;
  const dx = Number(tune.dx) || 0;
  const panelTilt = jogging ? (tune.tilt * sign) * k : 0;
  const panelSlide = jogging ? (dx * sx * sign) * k : 0;
  _SWING.panelTilt = panelTilt;
  _SWING.panelSlide = panelSlide;
  _SWING.hoodTilt = panelTilt * tune.hoodTiltK;
  _SWING.hoodSlide = panelSlide * tune.hoodDxK;
  return _SWING;
}
