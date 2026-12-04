/* ═══ v2.3.2937: THE GROUND STUDIO'S PROMPTS ═══
 *
 * One prompt per swatch in the catalog (../world/core/ground.js), built from
 * three things and nothing else:
 *   - what the ground IS: the swatch's brief, from the plan;
 *   - the words every picture shares: the HD pixel art paragraph and the
 *     quiet-ground rule (../style/bible.js, docs/WORLD-BIBLE.md §6);
 *   - the one picture attached to every chat: the style key.  v2.3.2939: not
 *     the bro as well -- he is simpler pixel art than the world, and ChatGPT
 *     copies what it sees, so his size is given in words instead.
 * So two chats about the same swatch ask exactly the same question, and a
 * change to the style bible changes every prompt at once.
 */
import { PIXEL, HD_STYLE, NO_DIRECTION, PLANK_BOARDS, KEY_MATCH, EDGE_BACKGROUND, personScale, GROUND_VIEW, WALK_OVER,
  PAINTED_GROUND_STYLE, QUIET_GROUND_PAINTED, QUIET_SURFACE_PAINTED, KEY_MATCH_PAINTED, EDGE_MATCH_PAINTED, BLEND_MATCH_PAINTED } from '../style/bible.js';   /* v2.3.6292: + the buildings' view and the walk-over rule; v2.3.7082: + GROUND_STYLE; v2.3.7094: the ground is PAINTED */

/* ═══ v2.3.7094 (card ART, part 10): THE GROUND'S PROMPTS ARE PAINTED ═══
   The owner, 06:19 UTC 2026-12-03: *"Change now"* (the world becomes
   painted).  Every ground picture, its blend and its edge pieces now ask for
   the painted style (style/bible.js PAINTED_GROUND_STYLE, its quiet lines and
   the painted style key); the water keeps its HD words until the waters are
   remade (docs/ART-REMAKE-PLAN.md 11b step 5).  The words are the plan's 3c;
   BroTown's seven, whole, in docs/plan/census/ART-first-evening.md, and
   server/test/ground-prompts.test.mjs holds the Studio to them. */
const GROUND_STYLE = PAINTED_GROUND_STYLE;
const QUIET_GROUND = QUIET_GROUND_PAINTED;
const GROUND_KEY = KEY_MATCH_PAINTED;
const EDGE_MATCH = EDGE_MATCH_PAINTED;
const BLEND_MATCH = BLEND_MATCH_PAINTED;

/* v2.3.7094: the meadow's own lines, the trial's lessons (docs/plan/census/
   ART-brotown-evenings.md, "The meadow, with the four lessons in it"): his
   first painted meadow read flat, leaned one way and showed its flowers
   repeat (ART-paintedground.md).  The Studio's line for that ground alone,
   never the plan's brief (a changed brief re-bakes both Wheels).  The first
   two sentences hold for any grass and may later serve every grassy ground;
   the flowers' sentence is the meadow's. */
/* v2.3.7162 (card ART): the meadow's two grass sentences, the trial's
   lessons 1 and 2, are true of any grass: the Studio's line for every grassy
   ground (the deliberation's pages, ART-brotown-evenings.md and the Flame
   Fields' page, ask for the same words).  Not the town's yards: packed earth
   with patchy grass, its subject the earth (the line would pull it toward a
   lawn). */
const GRASS_LINE = 'Between one clump and the gap beside it the tone steps clearly, a visible step and not a soft fade, and neighbouring clumps differ a little in tone from each other. The blades point every which way: no lean to one side and no diagonal grain.';
const MEADOW_FLOWERS = 'Only five or six wildflowers in the whole square, each a different small group of one to three, spread unevenly, so that no group is noticed when the square repeats.';
export const GRASS_GROUNDS = Object.freeze(['ember-1', 'verdant-1', 'mist-1', 'sky-1', 'tidal-1', 'frost-1', 'border-frost-verdant']);
const GROUND_EXTRA = Object.assign(Object.create(null), {
  commons: `${GRASS_LINE} ${MEADOW_FLOWERS}`,
});
for (const id of GRASS_GROUNDS) GROUND_EXTRA[id] = GRASS_LINE;

/* Swatches that ARE a surface -- a street, planks, gravel -- rather than
   ground things sit on.  The quiet rule still holds; "no paths" would not. */
const SURFACES = new Set(['street', 'boardwalk', 'plaza', 'road', 'gravel', 'lava']);
const QUIET_SURFACE = QUIET_SURFACE_PAINTED;   /* v2.3.7094: was 'quiet and clean: broad, smooth areas of the base tones' (asked for flat) */

/* A person against one tile: 106 game px against 512 art px x 1.5. */
export function scaleLine() {
  return `${personScale(PIXEL.groundTile * PIXEL.gamePxPerArtPx)}, so draw every blade, pebble and board at that size`;
}

/* v2.3.2944: every swatch says NO_DIRECTION (style/bible.js) -- the owner's
   rule, after wagon ruts tiled sideways down a north-south Main Street.
   v2.3.2949: all but the boardwalk, whose boards the game lays itself
   (`laid`), and which says PLANK_BOARDS instead. */
/* v2.3.2980: the water's pictures (world/core/ground.js, WATER_SWATCHES) --
   water, not ground: the same seamless square, the same no-direction rule
   (a wave running one way runs the wrong way along half the shores), and
   nothing in it but the water and what shows through it.  The foam at the
   shore is the game's own. */
const QUIET_WATER = 'The texture is calm and clean: broad, soft areas of two or three tones of its water, with small glints of light covering no more than about a tenth of the area, and no noise, speckle or grain. The whole square is this water, edge to edge: no shore, no foam, no plants and nothing floating on it.';
function waterPromptFor(entry) {
  return [
    `A seamless, tileable square texture of water for BroTown, a top-down 2D action RPG, seen from directly above: ${entry.brief}. ${QUIET_WATER} ${NO_DIRECTION} Every edge must continue seamlessly into the opposite edge. No border, no text, no reflections of sky or clouds, and no shadows cast on it.`,
    `Style: ${HD_STYLE}`,
    `${KEY_MATCH} Scale: ${personScale(PIXEL.groundTile * PIXEL.gamePxPerArtPx)}, so draw every glint and pebble at that size.`,
  ].join('\n\n');
}

/* v2.3.7082 (card ART, part 3): a ground's style paragraph is GROUND_STYLE
   (style/bible.js): HD_STYLE's words with no line about outlining "anything
   that stands up", in a picture that must hold nothing standing -- the ground
   picture, its blend and its edge pieces.  The water keeps HD_STYLE and its
   view from directly above (v2.3.6292: water looks right as it is). */
export function promptFor(entry) {
  if (entry.water) return waterPromptFor(entry);
  const quiet = SURFACES.has(entry.id) ? QUIET_SURFACE : QUIET_GROUND;
  const way = entry.laid === 'planks' ? PLANK_BOARDS : NO_DIRECTION;
  return [
    `A seamless, tileable square texture of ground for BroTown, a 2D action RPG, ${GROUND_VIEW}: ${entry.brief}. ${GROUND_EXTRA[entry.id] ? GROUND_EXTRA[entry.id] + ' ' : ''}${quiet} ${WALK_OVER} ${way} Every edge must continue seamlessly into the opposite edge. No border, no text and no shadows cast on it.`,
    `Style: ${GROUND_STYLE}`,
    entry.laid === 'planks'
      ? `${GROUND_KEY} Scale: about twelve to sixteen boards from top to bottom, drawn big and clear; the game makes each one about an eighth as wide as a person is tall.`
      : `${GROUND_KEY} Scale: ${scaleLine()}.`,
  ].join('\n\n');
}

/* ═══ v2.3.2947: EDGE PIECES ═══
   Owner: "There needs to be specific and additional prompts for when two
   swatches have a contact area to make a smoother transition."  207 pairs
   of grounds touch on the Wheel -- the road alone meets 45 -- so the extra
   prompt is one per GROUND, not per pair: its own loose pieces, which the
   game scatters wherever it lies over another ground (world/core/ground.js,
   edgeRecipe), so one picture serves every neighbour it has.  Pieces, not a
   picture of an edge: an edge in a picture runs one way, and every picture
   is laid the same way up (NO_DIRECTION); the game draws the edge's shape.
   v2.3.2948: put away (the owner saw no difference; world/core/ground.js,
   EDGE_PIECES): these prompts show in the studio only with ?edgepieces.
   v2.3.7082: words only, still put away -- a piece "the size of a person's
   hand or head" asked for what WALK_OVER forbids (no bigger than a hand). */
const PIECES = {
  grass: ['tufts and small clumps of its grass, with a few loose blades, and the odd small flower if it has them', 'grass'],
  moss: ['small cushions and clumps of its moss', 'moss'],
  snow: ['small lumps, crumbs and thin patches of its snow', 'snow'],
  ice: ['small shards and thin broken patches of its ice', 'ice'],
  sand: ['small drifts and scattered patches of its sand', 'sand'],
  ash: ['small drifts and scattered patches of its ash', 'ash'],
  earth: ['small clods and patches of its earth, with a few small stones', 'earth'],
  rock: ['small stones, chips and flakes of its rock', 'rock'],
};
/* Which swatches have edge pieces: those that ever lie over another.
   (v2.3.2950: not the town's surfaces, now of the kind earth: they mix with
   the yards, where nothing lies over anything.) */
export function hasEdgePieces(entry) { return !!(entry && PIECES[entry.kind] && !SURFACES.has(entry.id)); }
export function edgePromptFor(entry) {
  const [what, noun] = PIECES[entry.kind] || ['small loose pieces of it', 'ground'];
  return [
    `Loose EDGE PIECES of one ground for BroTown, a 2D action RPG, ${GROUND_VIEW}. The ground: ${entry.brief}. Draw ${what}: about forty to sixty separate small pieces, each lying flat and no bigger than a person's hand, scattered evenly over the whole picture with plain background between them. No piece touches another or the edge of the picture. The game lays these where this ground ends and another begins, so they must look exactly like this ground's own ${noun}.`,
    `${EDGE_BACKGROUND} ${NO_DIRECTION} No text and no border.`,
    `Style: ${GROUND_STYLE}`,
    `${EDGE_MATCH} Scale: ${scaleLine()}.`,
  ].join('\n\n');
}

/* ═══ v2.3.2951: BLEND PICTURES ═══
   Owner, of the town square's edge: "One idea I have is to have chatGPT make
   a blend of the two surfaces that are mapped together" -- and, shown their
   own blend laid through the middle of the zone where the square mixes into
   the yards: "Bottom right looks the best by a moderate margin ... Yes build
   it".  One prompt per pair of alike grounds that meet on the Wheel (the
   Ground Studio lists them, the town's first): the ground halfway between
   the two, made from the two pictures, which are attached (style/bible.js,
   BLEND_MATCH).  Like every ground it is laid the same way up everywhere,
   so nothing in it runs one way. */
const QUIET_BLEND = 'The texture is quiet and clean: broad, smooth areas of the base tones, with small details covering no more than about a tenth of the area, and no noise, speckle or grain. Only what the two grounds have themselves: no objects, no paths and no water.';
export function blendPromptFor(a, b) {
  return [
    `A seamless, tileable square texture of ground for BroTown, a 2D action RPG, ${GROUND_VIEW}: the ground halfway between two grounds that meet, which the game lays between them. One is ${a.name}: ${a.brief}. The other is ${b.name}: ${b.brief}. Mix the two evenly over the whole square, in patches of each running into the other with the small details of both scattered through, so that it looks like both at once and like neither one alone. ${QUIET_BLEND} ${WALK_OVER} ${NO_DIRECTION} Every edge must continue seamlessly into the opposite edge. No border, no text and no shadows cast on it.`,
    `Style: ${GROUND_STYLE}`,
    `Attached are the two ground pictures it goes between: ${a.name} and ${b.name}. ${BLEND_MATCH} Scale: ${scaleLine()}.`,
  ].join('\n\n');
}
