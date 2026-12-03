/* ═══ v2.3.6965: A COMPUTER'S CHARACTERS LIT (card LIT, PR 6) ═══
 *
 * LIT parts 1 to 5 lit the world: on a phone or tablet every character is
 * drawn by the look program (lookPalette.js), whose lit form reads each
 * sheet's shape from rows under its own colour numbers (LIT-3).  A Windows
 * or Mac computer never builds the look program (lookPaletteChoice.js: ANGLE's
 * compilers took MINUTES over it, the loading screen stuck at 75% for 5 to 10
 * minutes): there every character is drawn from full-colour sheets baked as
 * before the look palette (playerSprites.js, playerSkins.js), by the figure's
 * "sharp" program (sharpPixels.js), which has no light.  The judges play on
 * computers, and their characters stayed flat beside a lit world.
 *
 * WHAT.  A SMALL lit form of the sharp program, built INSTEAD of the flat one
 * where the look program is not drawing (the flat text never touched:
 * `?lit=0` and `?litdesk=0` draw today's picture exactly).  The light's own
 * lines are litShape.js's, run ONCE after the slot chain picked the colour,
 * never inside it -- ANGLE inlines every branch of the chain, so the light's
 * nine reads and its lamps' loop written into each of 14 slots would be the
 * minutes-long program again.  Two units more, both fixed (not in the chain):
 *   the SHAPES   every body sheet's shape, the very bytes the phones' look
 *                program reads (tools/art/shape-bake.mjs; public/world/shapes/
 *                look/<set>.png, one file a set, read on the reader's worker:
 *                stripRead.js readLookShapes), one R8 texture, 1024 a row,
 *                laid exactly as the set's file is;
 *   the DIRECTORY  three float texels a FRAME: the picture's size and the
 *                display px a texel; where its texels land in its look sheet
 *                (the frame's cell in the sheet's manifest -- the old path's
 *                own packed cells, role-bake.mjs -- against this texture's
 *                own frame and trim); where its sheet's shape starts in the
 *                shapes and its grid.
 * A frame's number in the directory rides in the vertex's texture id (slot +
 * 16 x (entry + 1)), as the look program's row rides in its own: no
 * attribute, no batch broken, a frame with none drawn exactly as the flat
 * program draws it.
 *
 * WHICH FRAMES.  The bro's and every other player's body, in every pose its
 * set has (stand, jog, hit, dodge, mine, fish, pickup): the default sheets
 * (playerSprites.js) and every look's recoloured copy (playerSkins.js, the
 * page's bake and the worker's), the tee baked into it.  The townsfolk wear
 * the same sheets.  v2.3.6968 (PR 9): the head pieces too (hair, hats,
 * beards, glasses, eye styles: litDeskTagFacing).  v2.3.6974 (PR 15): the
 * species' face pieces (litDeskTagSpecies), the stand-ins and the weapons
 * (litDeskTagKit).  v2.3.6975 (PR 15b): the armour (litDeskTagGear), drawn
 * by the shine's program's lit form (lightfx/sheenBatch.js), which lights a
 * sword in a metal too.  v2.3.6978 (PR 18): the gathering figures
 * (litDeskTagSkill); v2.3.6979 (PR 19): the fire-lighter among them, and
 * the shield (litDeskTagShield).
 *
 * WHEN.  Decided ONCE as the figure program is installed (sharpPixels.js,
 * after app.init, behind the loading screen): lit (litShape.js litChoice: on
 * by default, `?lit=0` off, a software chip flat unless `?lit=1`) AND the
 * look program not drawing (lookPaletteChoice.js: a computer, or
 * `?lookpalette=0`) AND not `?litdesk=0`.  A phone or tablet (the look
 * program draws its characters) builds exactly what it built.  The shapes
 * load behind the loading screen (preloadAnimations.js `litDesk`); a program
 * that does not link goes flat (sharpPixels.js sharpSelfTest).
 *
 * Probe: window.__btLitDesk().
 */
import { BufferImageSource, Texture, UniformGroup, GlProgram, Shader, compileHighShaderGl, compileHighShaderGpuProgram, vertexGlTemplate, fragmentGlTemplate, globalUniformsBitGl, colorBitGl, colorBit, roundPixelsBitGl, roundPixelsBit, generateTextureBatchBit } from 'pixi.js';
import { LIT, litChoice, litUniforms, LIT_VERT_DECL, LIT_FRAG_DECL } from './litShape.js';
import { lookShapeOffsets, LOOK_SHAPE_FILE_W } from './lookUnpack.js';
import { readLookShapes } from './stripRead.js';
import { assetUrl } from '../game/assetUrl.js';
import { swValue, sw } from '../game/switches.js';
import { lookPaletteChoice } from '../game/lookPaletteChoice.js';
import { timeLimit } from './retryLooks.js';

/** The units the lit form takes from the pictures' slots (the directory and
 *  the shapes). */
export const LIT_DESK_UNITS = 2;
const DIR_PER_ROW = 256;           /* entries a row of the directory */
const DIR_ROWS = 8;                /* 2048 entries; slot + 16 x 2049 inside Pixi's 16 bits */
const DIR_W = DIR_PER_ROW * 3;
const DIR_CAP = DIR_PER_ROW * DIR_ROWS;
/* the sets lit here, by their manifest (the look sets' own) */
/* v2.3.6968 (card LIT, PR 9): + the head pieces ('heads': hair, hats, beards,
   glasses, eye styles; one picture a facing), behind `?litheads=0` */
/* v2.3.6974 (card LIT, PR 15): + the species' face pieces ('species': the
   monkey's muzzle and ears, the alien's; a picture a facing and a frame a
   per-frame overlay, drawn at the art's own size: `native`), behind
   `?litspecies=0` (the phone's half's own off-ramp, as `?litheads=0` is both
   halves of the heads) */
const DESK_SETS = Object.freeze([{ id: 'body', manifest: '/sprites/look/roles.json' }, { id: 'heads', manifest: '/sprites/look/heads/roles.json', sw: 'litheads' },
  { id: 'species', manifest: '/sprites/look/species/roles.json', sw: 'litspecies', native: true },
  /* v2.3.6974: + the stand-ins (the sword's and the bow's body and torso, the
     jog's legs under the bow) and the weapons (the swing's blade, the bow's
     draw), behind `?litdeskkit=0`: litDeskTagKit */
  { id: 'standin', manifest: '/sprites/look/standin/roles.json', sw: 'litdeskkit' },
  { id: 'weapons', manifest: '/sprites/look/weapons/roles.json', sw: 'litdeskkit' },
  /* v2.3.6975 (card LIT, PR 15b): + the armour (the combat poses' chest, legs
     and shirt layers, 'gear'; the walking chest, legs and full set,
     'gearwalk'), behind `?litdeskarmour=0`: litDeskTagGear.  Drawn by the
     shine's program (lightfx/sheenBatch.js), which has a lit form now */
  { id: 'gear', manifest: '/sprites/look/gear/roles.json', sw: 'litdeskarmour' },
  { id: 'gearwalk', manifest: '/sprites/look/gearwalk/roles.json', sw: 'litdeskarmour' },
  /* v2.3.6978 (card LIT, PR 18): + the gathering figures ('skills': the
     woodcutter, the cook, the farmer's three moves and his hoe and can),
     behind `?litdeskskills=0`: litDeskTagSkill */
  { id: 'skills', manifest: '/sprites/look/skills/roles.json', sw: 'litdeskskills' },
  /* v2.3.6979 (card LIT, PR 19): + the fire-lighter ('fire', a set of its
     own: no phone loads it, lookSets/fire.js), behind the gathering figures'
     own `?litdeskskills=0` (he is one of them): litDeskTagSkill */
  { id: 'fire', manifest: '/sprites/look/fire/roles.json', sw: 'litdeskskills' },
  /* v2.3.6979 (card LIT, PR 19): + the shield's three views ('shield', a set
     of its own, lookSets/shield.js), slung and held, behind the kit's
     `?litdeskkit=0` (the raised shield's stand-in is the kit's): litDeskTagShield */
  { id: 'shield', manifest: '/sprites/look/shield/roles.json', sw: 'litdeskkit' },
  /* v2.3.7121 (card LIT, PR 20): + the weapon carried at rest ('held', a set
     of its own, lookSets/held.js: every picture weaponSprites.js loads, a
     sheet a picture), behind the kit's `?litdeskkit=0`: litDeskTagHeld */
  { id: 'held', manifest: '/sprites/look/held/roles.json', sw: 'litdeskkit' },
  /* v2.3.7122 (card LIT, PR 21): + the cape's stills and its hood halves
     ('cape', a set of its own, lookSets/cape.js; on a lit phone the look
     program draws the same numbers), behind `?litcape=0`: litDeskTagCape */
  { id: 'cape', manifest: '/sprites/look/cape/roles.json', sw: 'litcape' }]);

/* ── the choice ── */
/** Lit here or not, pure for its inputs: { on, by }.  `lit` litChoice's
 *  answer, `look` lookPaletteChoice's, `v` the `?litdesk=` value. */
export function litDeskChoice(lit, look, v) {
  if (v === '0') return { on: false, by: 'address' };
  if (!lit || !lit.on) return { on: false, by: 'lit ' + ((lit && lit.by) || 'off') };
  if (look && look.on) return { on: false, by: 'lookProgram' };
  return { on: true, by: 'default' };
}
let _on = false;
let _decided = false;
const _stats = { by: null, linked: null, warmMs: null, sets: 0, sheets: 0, shapeBytes: 0, shapeMiss: 0, entries: 0, full: 0, tagged: 0, headsTagged: 0, headEntries: 0, lit: 0,
  speciesTagged: 0, speciesEntries: 0, kitTagged: 0, gearTagged: 0, sheenLit: 0, skillsTagged: 0, fireTagged: 0, shieldTagged: 0, heldTagged: 0, capeTagged: 0 };   /* v2.3.6974; v2.3.6975: + the armour's; v2.3.6979: + the fire-lighter's and the shield's; v2.3.7122: + the cape's */
/** Once, as the figure program is installed (sharpPixels.js). */
export function litDeskDecide(rendererName) {
  if (_decided) return _on;
  _decided = true;
  let look = null;
  try { look = lookPaletteChoice(); } catch (e) { look = { on: true }; }
  const c = litDeskChoice(litChoice(rendererName), look, swValue('litdesk'));
  _on = c.on;
  _stats.by = c.by;
  if (_on) litDeskReady();
  return _on;
}
/** Are the computer's characters drawn by the lit form? */
export function litDeskOn() { return _on; }
/** The lit form did not link: flat from now on (the frames keep their tags,
 *  their entries read as none). */
export function litDeskOff(why) {
  _on = false;
  _stats.by = why || 'off';
}
export function litDeskStats() { return _stats; }

/* ── the frames: a sheet's name on each, its number in the directory when first packed ── */
/* the sheets are often made before the renderer (the loading screen starts
   them), so a frame is told its sheet wherever the lit form MAY draw it: by
   the address and the look program's choice, both known from the start; the
   chip's answer (a software chip stays flat) is the batcher's, when packed.
   Where the look program draws, `?lit=0` or `?litdesk=0`: nothing told */
let _maybe = null;
function litDeskMaybe() {
  if (_decided) return _on;
  if (_maybe === null) {
    let look = null;
    try { look = lookPaletteChoice(); } catch (e) { look = { on: true }; }
    _maybe = swValue('lit') !== '0' && swValue('litdesk') !== '0' && !(look && look.on);
  }
  return _maybe;
}
/** v2.3.6965: the frames of a body sheet (sliceCropped's, or the worker's)
 *  told which look sheet they are; nothing where the lit form never draws. */
export function litDeskTag(frames, set, sheet) {
  if (!litDeskMaybe() || !Array.isArray(frames)) return frames;
  const key = set + '/' + sheet;
  for (let i = 0; i < frames.length; i++) {
    const t = frames[i];
    if (!t) continue;
    t._btLitD = key;
    if (t.__btIx == null) t.__btIx = i;
  }
  _stats.tagged++;
  return frames;
}

/* ═══ v2.3.6968 (card LIT, PR 9): A HEAD PIECE'S FACING ═══
   The head pieces come one picture a facing (entityRenderer.js
   _loadTraitDir: the shipped picture, cropped; the colour catalogs' copies,
   whole), never a strip: a picture is told its piece's sheet in the 'heads'
   set and its FACING's name, and finds its cell by the sheet's own list of
   facings when packed (a piece may lack one: the beard has no north).
   Nothing where the lit form never draws, nor with `?litheads=0`. */
let _headsMaybe = null;
export function litDeskTagFacing(t, cat, id, dir) {
  if (!t || !id || !litDeskMaybe()) return t;
  if (_headsMaybe === null) _headsMaybe = !sw('litheads');
  if (!_headsMaybe) return t;
  t._btLitD = 'heads/' + cat + '-' + id;
  t._btLitDir = dir;
  _stats.headsTagged++;
  return t;
}

/* ═══ v2.3.6974 (card LIT, PR 15): A SPECIES' FACE PIECE ═══
   The monkey's muzzle and ears (and the alien's face piece) are drawn on a
   computer from speciesArt.js's recoloured copy: a whole picture a facing
   (its 256 frame, as the art is drawn) and, for the poses whose head moves,
   a strip's frame at its own rectangle.  LIT part 13 baked the art once as
   the set 'species' (tools/art/species-bake.mjs): a sheet a species with its
   facings by name, a sheet a strip ('<id>@<pose-dir>') with its frames by
   number, each frame's cell where the copy's rectangle is.  A copy's picture
   is told its sheet and its NAME (the facing, or the frame's number); it
   finds its cell by the sheet's own list when packed.  Nothing where the lit
   form never draws, nor with `?litspecies=0`. */
let _speciesMaybe = null;
export function litDeskTagSpecies(t, sheet, name) {
  if (!t || !sheet || name == null || !litDeskMaybe()) return t;
  if (_speciesMaybe === null) _speciesMaybe = !sw('litspecies');
  if (!_speciesMaybe) return t;
  t._btLitD = 'species/' + sheet;
  t._btLitDir = String(name);
  _stats.speciesTagged++;
  return t;
}

/* ═══ v2.3.6974 (card LIT, PR 15): THE STAND-INS AND THE WEAPONS ═══
   A swing or a bow shot swaps the figure for its stand-in strips
   (effectsRenderer.js: the body, the torso over the jog's legs, the legs),
   and lays the weapon's strip over them; on a computer each is a recoloured
   copy cut by the game's own packer (_sliceStandIn, or the body bake's
   worker), or the bow's whole file a frame a step.  The look sets 'standin'
   and 'weapons' keep the same art as colour numbers, cut by the same packer
   (tools/art/role-bake.mjs), their shapes baked (shape-bake.mjs): a strip is
   told its sheet by its file's name, and each frame finds its cell by its
   number, as the body's do.  The body under greaves ('standinlegs') reads
   the bare stand-in's shape: the same figure, the legs cut.  Nothing where
   the lit form never draws, nor with `?litdeskkit=0`. */
/** The look sheet a stand-in's or a weapon's file is, or null: pure (the
 *  file's name; lit-desk-kit.test). */
export function litDeskKitSheet(url) {
  const n = String(url || '').replace(/^.*\//, '').replace(/\.(png|webp).*$/, '');
  let m = /^(sword|bow)-(south|southwest|east|northeast|north|northwest)-(body|torso)$/.exec(n);
  if (m) return 'standin/' + n;
  m = /^jog-(south|southwest|east|northeast|north)-legs$/.exec(n);
  if (m) return 'standin/' + n;
  m = /^(sword|bow)-(south|southwest|east|northeast|north|northwest)-weapon$/.exec(n);
  if (m) return 'weapons/' + (m[1] === 'sword' ? 'swing-' : 'bowshot-') + m[2];
  return null;
}
let _kitMaybe = null;
/** v2.3.6974: a stand-in's or a weapon's frames (their array, in order) told
 *  their sheet by the file they were cut from. */
export function litDeskTagKit(frames, url) {
  if (!Array.isArray(frames) || !litDeskMaybe()) return frames;
  if (_kitMaybe === null) _kitMaybe = !sw('litdeskkit');
  if (!_kitMaybe) return frames;
  const k = litDeskKitSheet(url);
  if (!k) return frames;
  const at = k.indexOf('/');
  litDeskTag(frames, k.slice(0, at), k.slice(at + 1));
  _stats.kitTagged++;
  return frames;
}

/* ═══ v2.3.6975 (card LIT, PR 15b): THE ARMOUR ═══
   The armour a computer draws is the shipped steel art cut into frames
   (gearSheets.js _buildSheet and its worker, the walking layers;
   effectsRenderer.js _gearStripFrame, the combat poses' layers), the metals
   a tint over it: one strip a (slot, pose, facing), whatever the metal.  The
   look sets 'gear' (the combat poses: swing, bowshot, chop, cook, fire, the
   farmer's) and 'gearwalk' (stand, jog, hit, dodge, mine, fish, pickup) keep
   the same art, cut by the same packer; a strip is told its sheet by its
   slot, pose and facing, its frames by their number.  Only the art that
   ships (the steel plate, the steel greaves, the full steel set, the
   tee in the combat poses); anything else, nothing told.  Nothing where the
   lit form never draws, nor with `?litdeskarmour=0`. */
const GEAR_ART = Object.freeze({ chest: 'steelplate', legs: 'steelgreaves', fullset: 'steel', shirt: 'tshirt' });
const GEAR_WALK_POSES = new Set(['stand', 'jog', 'hit', 'dodge', 'mine', 'fish', 'pickup']);
/** The look sheet an armour strip is, or null: pure (lit-desk-armour.test). */
export function litDeskGearSheet(slot, item, pose, dir) {
  if (!slot || GEAR_ART[slot] !== item || !pose || !dir) return null;
  const walk = GEAR_WALK_POSES.has(pose);
  if (slot === 'shirt' && walk) return null;   /* the walking tee is baked into the body (LIT 6) */
  if (slot === 'fullset' && !walk) return null;
  return (walk ? 'gearwalk/' : 'gear/') + slot + '-' + pose + '-' + dir;
}
let _gearMaybe = null;
/** v2.3.6975: an armour strip's frames (their array, in order) told their sheet. */
export function litDeskTagGear(frames, slot, item, pose, dir) {
  if (!Array.isArray(frames) || !litDeskMaybe()) return frames;
  if (_gearMaybe === null) _gearMaybe = !sw('litdeskarmour');
  if (!_gearMaybe) return frames;
  const k = litDeskGearSheet(slot, item, pose, dir);
  if (!k) return frames;
  const at = k.indexOf('/');
  litDeskTag(frames, k.slice(0, at), k.slice(at + 1));
  _stats.gearTagged++;
  return frames;
}

/* ═══ v2.3.6978 (card LIT, PR 18): THE GATHERING FIGURES ═══
   The woodcutter, the cook and the farmer are whole pre-drawn figures
   (public/sprites/skills/), recoloured for a look by their own bakes
   (effectsRenderer.js _bakeChopStrip, the cook's split bake, the farmer's
   _bakeFarmBodies, a peer's _peerFigFrames) and cut by the game's packer;
   the farmer's hoe and can are strips of their own, a frame a step.  The
   look set 'skills' keeps the same figures as colour numbers, cut by the
   same packer (lookSets/skills.js: the woodcutter's twelve played frames),
   their shapes baked (skills.png): a strip is told its sheet by its maker,
   its frames by their number, as the stand-ins'.  The figure under greaves
   (its legs cut) and a drawing's layer read the whole figure's shape.
   Nothing where the lit form never draws, nor with `?litdeskskills=0`.
   v2.3.6979 (card LIT, PR 19): the fire-lighter too -- his figure had no set
   (no shape to read: the one gathering figure left flat on a computer); he
   has his own now, 'fire' (lookSets/fire.js, his strip through his own bake
   _bakeFireSplit; not a sheet of 'skills', which every phone drawing the
   townsfolk's trades loads whole), and his strips are told it as these are
   (yours, its drawings' layer, a peer's figure and drawings). */
const SKILL_SHEETS = Object.freeze(new Set(['chop-west', 'cook-south', 'farmhoe-south', 'farmhoe-prop-south', 'farmwater-south', 'farmwater-prop-south', 'farmkneel-south']));
const FIRE_SHEETS = Object.freeze(new Set(['fire-south']));   /* v2.3.6979: the set 'fire' */
let _skillsMaybe = null;
/** v2.3.6978: a gathering figure's frames (their array, in order) told their sheet. */
export function litDeskTagSkill(frames, sheet) {
  const set = !sheet ? null : SKILL_SHEETS.has(sheet) ? 'skills' : FIRE_SHEETS.has(sheet) ? 'fire' : null;   /* v2.3.6979: + the fire-lighter's set */
  if (!Array.isArray(frames) || !set || !litDeskMaybe()) return frames;
  if (_skillsMaybe === null) _skillsMaybe = !sw('litdeskskills');
  if (!_skillsMaybe) return frames;
  litDeskTag(frames, set, sheet);
  if (set === 'fire') _stats.fireTagged++; else _stats.skillsTagged++;
  return frames;
}
/* ═══ v2.3.6979 (card LIT, PR 19): THE SHIELD ═══
   Never checked by a lit part, and flat: slung on the back (standing,
   jogging) and raised in hand, the shield is one of three plain pictures
   (shieldSprites.js: front, three-quarter, side, mirrored for the other
   half), loaded whole through Assets and never told a sheet.  The set
   'shield' keeps the three as colour numbers, a sheet a view of one frame
   (lookSets/shield.js), their shapes baked (shield.png): a view's picture is
   told its sheet once, as it loads; the slung pair, the held sprite and the
   stand-in's clone behind him all draw that one texture.  Nothing where the
   lit form never draws, nor with `?litdeskkit=0`. */
const SHIELD_VIEWS = Object.freeze(new Set(['front', '3q', 'side']));
/** v2.3.6979: a shield view's picture told its sheet. */
export function litDeskTagShield(t, view) {
  if (!t || !SHIELD_VIEWS.has(view) || !litDeskMaybe()) return t;
  if (_kitMaybe === null) _kitMaybe = !sw('litdeskkit');
  if (!_kitMaybe) return t;
  t._btLitD = 'shield/' + view;
  if (t.__btIx == null) t.__btIx = 0;
  _stats.shieldTagged++;
  return t;
}
/* ═══ v2.3.7121 (card LIT, PR 20): THE WEAPON CARRIED AT REST ═══
   Standing or walking with a sword, a greatsword, a bow or a staff, the
   weapon in his hand (or across his back, sheathed) is one of weaponSprites.js's
   plain pictures -- a sword's, the bamboo's, a greatsword's or a bow's facing,
   the bare bow, the staff -- loaded whole through Assets (a blade then
   softened on a canvas, the same size), never told a sheet: flat (LIT-15's
   "Left flat" item 1, photographed: mp-litlook desk-held).  The set 'held'
   keeps each picture as colour numbers, a sheet of one frame
   (lookSets/held.js), its shape baked (held.png); each picture the game
   draws (the softened blade, not the file) is told its sheet once, as it is
   made: the carried sprite, the swing (the same picture turned) and the
   block's off-hand clone all draw it.  Nothing where the lit form never
   draws (a phone: its twins, p256.js `lit-kit`), nor with `?litdeskkit=0`. */
const HELD_SHEETS = Object.freeze(new Set(['sword1-256', 'bamboo-256', 'greatsword-south', 'greatsword-southwest', 'greatsword-east',
  'greatsword-northeast', 'greatsword-north', 'bow2', 'bow-south', 'bow-southwest', 'bow-east', 'bow-northeast', 'bow-north', 'wizard-staff2']));
/** v2.3.7121: a carried weapon's picture told its sheet in 'held'. */
export function litDeskTagHeld(t, sheet) {
  if (!t || !HELD_SHEETS.has(sheet) || !litDeskMaybe()) return t;
  if (_kitMaybe === null) _kitMaybe = !sw('litdeskkit');
  if (!_kitMaybe) return t;
  if (t._btLitD === 'held/' + sheet) return t;
  t._btLitD = 'held/' + sheet;
  if (t.__btIx == null) t.__btIx = 0;
  _stats.heldTagged++;
  return t;
}
/** The sheets a carried weapon's picture may be told (lit-kit-phone.test). */
export const LIT_DESK_HELD_SHEETS = HELD_SHEETS;

/* ═══ v2.3.7122 (card LIT, PR 21): THE CAPE ═══
   The cosmetic cape and its hood: five stills a cape and three hood halves
   (capeSprites.js), plain pictures loaded whole through Assets and never
   told a sheet, so flat on a computer as on a phone (LIT-15.md part 19's
   list, item 2).  The set 'cape' keeps each as colour numbers, a sheet a
   still of one 256 frame cut to its art (lookSets/cape.js), their shapes
   baked (cape.png): a still's picture is told '<cape>-<facing>' or
   '<cape>-hood-<facing>' once, as it loads; every wearer, and the stand-ins'
   capes, draw that one texture.  Nothing where the lit form never draws, nor
   with `?litcape=0` (the phone's half's own off-ramp too). */
const CAPE_SHEET = /^[a-z0-9]+-(?:hood-)?(?:south|southwest|east|northeast|north)$/;
let _capeMaybe = null;
/** v2.3.7122: a cape still's picture told its sheet. */
export function litDeskTagCape(t, sheet) {
  if (!t || !CAPE_SHEET.test(sheet || '') || !litDeskMaybe()) return t;
  if (_capeMaybe === null) _capeMaybe = !sw('litcape');
  if (!_capeMaybe) return t;
  t._btLitD = 'cape/' + sheet;
  if (t.__btIx == null) t.__btIx = 0;
  _stats.capeTagged++;
  return t;
}
/** The sheets a cape still may be told (lit-cape.test). */
export const LIT_DESK_CAPE_SHEET = CAPE_SHEET;

/** The views a shield's picture may be told (lit-desk-fire.test). */
export const LIT_DESK_SHIELD_VIEWS = SHIELD_VIEWS;

/** The sheets a gathering figure may be told (lit-desk-skills.test). */
export const LIT_DESK_SKILL_SHEETS = SKILL_SHEETS;
/** v2.3.6979: the fire-lighter's (lit-desk-fire.test). */
export const LIT_DESK_FIRE_SHEETS = FIRE_SHEETS;

/* ── the shapes and the directory ── */
const _sheets = new Map();         /* 'body/jog-east' -> { base, qw, qh, fw, cells } */
let _shapeSrc = null;
let _dirSrc = null;
let _dir = null;
const _entries = new Map();        /* a frame's geometry -> its entry */
let _gen = 0;                      /* bumped when the shapes come: a frame packed before asks again */
let _readyP = null;
/** The shapes fetched and laid once (behind the loading screen: preloadAnimations.js
 *  awaits this; nothing while the lit form is off).  Never rejects. */
export function litDeskReady() {
  if (!_on) return Promise.resolve(false);
  if (_readyP) return _readyP;
  _readyP = (async () => {
    const got = [];
    let total = 0;
    for (const s of DESK_SETS) {
      if (s.sw && sw(s.sw)) continue;   /* v2.3.6968: a set's own off-ramp */
      try {
        /* the look sets' own 60 s limit (lookPalette.js manifestOf), no retry: a set that
           failed is drawn flat (the loading screen waits for this, never for ever) */
        const res = await timeLimit(fetch(assetUrl(s.manifest)), 60000);
        if (!res.ok) { _stats.shapeMiss++; continue; }
        const m = await timeLimit(res.json(), 60000);
        const off = lookShapeOffsets(m);
        const sh = await readLookShapes(assetUrl('/world/shapes/look/' + s.id + '.png'));
        if (!sh || sh.w !== LOOK_SHAPE_FILE_W || sh.h !== Math.max(1, Math.ceil(off.total / LOOK_SHAPE_FILE_W))) { _stats.shapeMiss++; continue; }
        got.push({ s, m, off, sh, base: total });
        total += sh.w * sh.h;
      } catch (e) { _stats.shapeMiss++; }
    }
    if (!got.length || !_on) return false;
    const bytes = new Uint8Array(total);
    for (const g of got) {
      bytes.set(g.sh.idx.subarray(0, g.sh.w * g.sh.h), g.base);
      for (const [sheet, [o]] of g.off.at) {
        const e = g.m.sheets[sheet];
        const ds = e.ds || 1;
        /* v2.3.6974: a sheet's frames by name -- its facings (the heads, a
           species), or its frames' numbers (a species' overlay strip);
           `native`: drawn at the art's own size, a texel a sheet px */
        const names = e.dirs || (Array.isArray(e.frames) ? e.frames.map(String) : null);
        _sheets.set(g.s.id + '/' + sheet, { base: g.base + o, qw: Math.ceil(e.w / ds / 4), qh: Math.ceil(e.h / ds / 4), fw: e.fw || g.m.fw || 128, cells: e.cells || [], dirs: names, native: !!g.s.native });   /* v2.3.6974: + a sheet's own frame width (the swing's 320 to 402) */
        _stats.sheets++;
      }
      _stats.sets++;
    }
    _shapeSrc = new BufferImageSource({ resource: bytes, width: LOOK_SHAPE_FILE_W, height: total / LOOK_SHAPE_FILE_W,
      format: 'r8unorm', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false, label: 'bt-litdesk-shapes' });
    _dir = new Float32Array(DIR_W * DIR_ROWS * 4);
    _dirSrc = new BufferImageSource({ resource: _dir, width: DIR_W, height: DIR_ROWS,
      format: 'rgba32float', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false, label: 'bt-litdesk-dir' });
    _stats.shapeBytes = total;
    _gen++;
    return true;
  })().catch(() => false);
  return _readyP;
}

/** A frame's place in the directory, + 1 (0: drawn flat): its sheet's cell
 *  against this texture's own frame and trim.  Pure arithmetic on numbers it
 *  already has (exported for lit-desk.test). */
export function litDeskGeometry(info, i, frame, trim, orig, srcW, srcH) {
  const c = info && info.cells[i];
  if (!c || c[6]) return null;                 /* a blank frame: nothing to light */
  const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
  /* v2.3.6974: a set drawn at its art's own size (the species: a facing's
     whole 256 frame, an overlay's own rectangle) is a texel a sheet px */
  const kd = info.native ? 1 : info.fw / ((orig && orig.width) || frame.width || info.fw);
  const ox = ((trim ? trim.x : 0) - frame.x) * kd - tx + c[0];
  const oy = ((trim ? trim.y : 0) - frame.y) * kd - ty + c[1];
  return { srcW, srcH, kd, ox, oy, base: info.base, qw: info.qw, qh: info.qh };
}
function entryOf(t) {
  if (t._btLitDG === _gen) return t._btLitDE;
  t._btLitDG = _gen;
  t._btLitDE = 0;
  const info = _sheets.get(t._btLitD);
  const src = t._source;
  if (!info || !src || !_dir) return 0;
  /* v2.3.6968: a head piece's facing by its name in the sheet's list */
  const ix = t._btLitDir ? (info.dirs ? info.dirs.indexOf(t._btLitDir) : -1) : (t.__btIx | 0);
  if (ix < 0) return 0;
  const g = litDeskGeometry(info, ix, t.frame, t.trim, t.orig, src.width, src.height);
  if (!g) return 0;
  const key = t._btLitD + '|' + g.srcW + 'x' + g.srcH + '|' + g.kd + '|' + g.ox + ',' + g.oy;
  let e = _entries.get(key);
  if (e == null) {
    if (_entries.size >= DIR_CAP) { _stats.full++; return 0; }
    e = _entries.size;
    _entries.set(key, e);
    const at = ((e / DIR_PER_ROW | 0) * DIR_W + (e % DIR_PER_ROW) * 3) * 4;
    _dir.set([g.srcW, g.srcH, g.kd, 0, g.ox, g.oy, 0, 0, g.base, g.qw, g.qh, 0], at);
    _stats.entries = _entries.size;
    if (t._btLitDir) { if (t._btLitD.startsWith('species/')) _stats.speciesEntries++; else _stats.headEntries++; }   /* v2.3.6968; v2.3.6974: + a species' */
    _dirSrc.update();
  }
  t._btLitDE = e + 1;
  return t._btLitDE;
}
/** The vertex's texture id for this element: the slot, and the frame's
 *  entry + 1 sixteen times over (0 for a frame with none, or while flat). */
export function litDeskId(el, slot) {
  const t = el && el.texture;
  const E = (_on && t && t._btLitD) ? entryOf(t) : 0;
  if (E) _stats.lit++;
  return (((slot + 16 * E) << 16) | ((el.roundPixels | 0) & 65535)) >>> 0;
}
/** The two fixed units' pictures (the empty one until the shapes came). */
export function litDeskSources() {
  const empty = Texture.EMPTY.source;
  return [_dirSrc || empty, _shapeSrc || empty];
}

/* ── the program: the sharp read's chain, then the light once ── */
/* v2.3.6965: the slope from the directory and the shapes; the same nine
   heights round the nearest block's middle as litGrad's, the same scale */
const LIT_DESK_FRAG = `
flat in float vLitE;
uniform highp sampler2D uLitDir;
uniform highp sampler2D uLitShapes;
highp float litDeskQ(highp float base, int qw, ivec2 k)
{
    highp float i = base + float(k.y * qw + k.x);
    highp float y = floor(i / ${LOOK_SHAPE_FILE_W}.0);
    return texelFetch(uLitShapes, ivec2(int(i - y * ${LOOK_SHAPE_FILE_W}.0), int(y)), 0).r;
}
highp vec2 litDeskGrad(highp vec2 uv)
{
    int e = int(vLitE + 0.5);
    ivec2 d = ivec2((e - (e / ${DIR_PER_ROW}) * ${DIR_PER_ROW}) * 3, e / ${DIR_PER_ROW});
    highp vec4 d0 = texelFetch(uLitDir, d, 0);
    highp vec4 d1 = texelFetch(uLitDir, d + ivec2(1, 0), 0);
    highp vec4 d2 = texelFetch(uLitDir, d + ivec2(2, 0), 0);
    highp vec2 sp = (floor(uv * d0.xy) + 0.5) * d0.z + d1.xy;
    highp vec2 p = sp * 0.25 - 0.5;
    highp vec2 c = floor(p + 0.5);
    ivec2 ci = ivec2(c);
    int qw = int(d2.y + 0.5);
    ivec2 mx = ivec2(qw - 1, int(d2.z + 0.5) - 1);
    highp float q[9];
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
        q[j * 3 + i] = litDeskQ(d2.x, qw, clamp(ci + ivec2(i - 1, j - 1), ivec2(0), mx));
    }
    return litSlope9(q, p - c) * (255.0 / ${LIT.UNIT}.0 / 4.0);
}
`;
/** The texture bit: Pixi's sharp chain (sharpPixels.js), its id decoded, and
 *  the light after it.  `sampleGlsl` and `chainBit` are sharpPixels.js's own. */
export function litDeskTextureBit(n, sharpBit, after) {
  const b = sharpBit(n);
  return {
    name: 'texture-batch-bit',
    vertex: {
      header: `
                in vec2 aTextureIdAndRound;
                out float vTextureId;
                flat out float vLitE;
${LIT_VERT_DECL}`,
      main: `
                highp float litE = floor((aTextureIdAndRound.y + 0.5) / 16.0);
                vTextureId = aTextureIdAndRound.y - litE * 16.0;
                vLit = litE > 0.5 ? 1.0 : 0.0;
                vLitE = litE - 1.0;
            `,
      end: b.vertex.end + `
                vLitPos = gl_Position.xy;
            `,
    },
    fragment: {
      header: b.fragment.header + LIT_FRAG_DECL + LIT_DESK_FRAG,
      /* v2.3.6975: `after`, the light left to LIT_DESK_AFTER_BIT (the shine's
         lit form: the light once, after the shine) */
      main: b.fragment.main + (after ? '' : `
                if (vLit > 0.5) outColor.rgb = min(outColor.rgb * litShade(litDeskGrad(vUV), uvDx, uvDy), vec3(outColor.a));
            `),
    },
  };
}
/** v2.3.6975: the light once at the very end, after every bit before it (the
 *  shine's lift): on the colour drawn, premultiplied, kept under its alpha. */
export const LIT_DESK_AFTER_BIT = Object.freeze({
  name: 'lit-desk-after-bit',
  fragment: {
    end: `
                if (vLit > 0.5) finalColor.rgb = min(finalColor.rgb * litShade(litDeskGrad(vUV), uvDx, uvDy), vec3(finalColor.a));
            `,
  },
});
/** v2.3.6975: a frame packed into the shine's lit form (the probe's count). */
export function noteLitDeskSheen() { _stats.sheenLit++; }
const _shaders = new Map();
/** The lit form for `n` picture slots (its own program, 'batch-sharp-lit'). */
export function litDeskShader(n, sharpBit) {
  if (_shaders.has(n)) return _shaders.get(n);
  const src = compileHighShaderGl({
    template: { vertex: '#version 300 es\n' + vertexGlTemplate, fragment: '#version 300 es\n' + fragmentGlTemplate },
    bits: [globalUniformsBitGl, colorBitGl, litDeskTextureBit(n, sharpBit), roundPixelsBitGl],
  });
  const glProgram = new GlProgram({ name: 'batch-sharp-lit', ...src });
  const gpuProgram = compileHighShaderGpuProgram({ name: 'batch-sharp-lit', bits: [colorBit, generateTextureBatchBit(n), roundPixelsBit] });
  const units = new Int32Array(n);
  for (let i = 0; i < n; i++) units[i] = i;
  const sh = new Shader({ glProgram, gpuProgram, resources: {
    batchSamplers: new UniformGroup({
      uTextures: { value: units, type: 'i32', size: n },
      uLitDir: { value: n, type: 'i32' },
      uLitShapes: { value: n + 1, type: 'i32' },
    }, { isStatic: true }),
    litUniforms,
  } });
  sh._btLit = true;   /* paletteTex.js: the light's uniforms sent again at each batch's start */
  sh.maxTextures = n;
  _shaders.set(n, sh);
  return sh;
}
/** The lit form's program texts (lit-desk.test reads them: the light once,
 *  after the chain). */
export function litDeskTexts(n, sharpBit) {
  return compileHighShaderGl({
    template: { vertex: '#version 300 es\n' + vertexGlTemplate, fragment: '#version 300 es\n' + fragmentGlTemplate },
    bits: [globalUniformsBitGl, colorBitGl, litDeskTextureBit(n, sharpBit), roundPixelsBitGl],
  });
}
/** Did it link on this renderer?  (Asked behind the loading screen, after
 *  the self-test's picture drew with it: the answer waits for the compile.) */
export function litDeskLinked(r, n) {
  const sh = _shaders.get(n);
  try {
    const gl = r && r.gl;
    const pd = sh && r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(sh.glProgram) : null;
    if (!gl || !pd || !pd.program) return false;
    return !!gl.getProgramParameter(pd.program, gl.LINK_STATUS);
  } catch (e) { return false; }
}
export function noteLitDeskWarm(ms, linked) {
  _stats.warmMs = Math.round(ms * 10) / 10;
  _stats.linked = !!linked;
}

if (typeof window !== 'undefined') {
  window.__btLitDesk = () => ({ on: _on, ..._stats, gen: _gen, ready: !!_shapeSrc });
}
