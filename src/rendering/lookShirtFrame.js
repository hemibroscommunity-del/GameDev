/* ═══ v2.3.3751: A SHIRT FRAME FROM THE NUMBERS (the look palette's shirt part) ═══
 * The game side of lookShirt.js: the tee's stand and jog sheets kept once as
 * colour numbers (public/sprites/look/shirt/, tools/art/shirt-bake.mjs), and a
 * frame of them in a look -- its tint, pattern and print in the look's row.
 * gearSheets.getShirtLookFrame's copy per player is what this replaces; the
 * caller (entityRenderer _placeGear) falls back to it, and to the plain sheet,
 * whenever this answers null.  docs/specs/look-shirts.md. */
import { registerLookSheets, registerLookKind, getLookPartFrame, lookHas, lookPaletteWanted } from './lookPalette.js';
import { shirtRowEntries, SHIRT_GLSL, SHIRT_TILE_MAX } from './lookShirt.js';
import { artHash, sideForDir } from './traits/playerArt.js';
import { getGearFrame, getShirtLookFrame, gearSheetLoad, setGearDrawnElsewhere } from './gearSheets.js';
import { parsePattern } from './traits/patternCatalog.js';
import { clientOff } from '../game/clientOff.js';   /* v2.3.3790: the Test panel's live off switch */
import { installShirtProbe } from './lookShirtProbe.js';
import { pageAddress, sw } from '../game/switches.js';   /* v2.3.5316: the page's one reader (card T); v2.3.5981: + sw */

/* v2.3.3790: the dressed tee's own off switches (the rest of the look palette
   as it is): `?lookshirt=0` for one phone, and the Test panel's Memory savers
   row for every phone, live (game/clientOff.js `lookshirt`) -- drawn from the
   numbers it costs ~5 draw calls a dressed figure until the look program joins
   the one batcher, so the owner can turn it off at the showing if frames
   suffer (still ON by default: "I can always revert") */
const _wanted = (() => { try { return !/(^|[?&])lookshirt=0(&|$)/.test(pageAddress()); } catch (e) { return true; } })();
/* v2.3.4992: a plain tee from the numbers when its body is (below); `?plaintee=0` as before */
const _plainTee = (() => { try { return !/(^|[?&])plaintee=0(&|$)/.test(pageAddress()); } catch (e) { return true; } })();

/* behind the loading screen with the body's sheets (preloadLookSheets) */
registerLookSheets('shirt', '/sprites/look/shirt/roles.json');
registerLookKind('shirt', SHIRT_GLSL);   /* the print, the tile and the tint, per texel */

/* a dressing's entries of the row, kept by its own short key: a printed tee is
   ~55 entries, and the look's key is made from them every frame otherwise */
const _dress = new Map();
const DRESS_CAP = 64;
/* v2.3.3790: a drawing's hash by the drawing (the same string every frame: a Map hit,
   not a 256-character hash a player a frame) */
const _hashes = new Map();
function hashOf(art) {
  let h = _hashes.get(art);
  if (h === undefined) {
    if (_hashes.size >= DRESS_CAP) _hashes.delete(_hashes.keys().next().value);
    h = artHash(art);
    _hashes.set(art, h);
  }
  return h;
}
function dressOf(tint, pattern, art) {
  const key = 's' + (tint ? tint[0] + ',' + tint[1] + ',' + tint[2] : '-') + '/' + (pattern ? pattern.id + ':' + pattern.colorIdx : '-') + '/' + (art ? hashOf(art) : '-');
  let d = _dress.get(key);
  if (d) return d;
  const row = shirtRowEntries(tint, pattern, art);
  const entries = [];
  for (let e = 8; e < 256; e++) {
    const o = e * 4;
    if (row[o] | row[o + 1] | row[o + 2] | row[o + 3]) entries.push([e, [row[o], row[o + 1], row[o + 2], row[o + 3]]]);
  }
  d = {
    key,
    entries,
    /* v2.3.7193: pre-built opts objects eliminate 1 object alloc per player per frame */
    optPlain: { key, mirror: false, asDrawn: true },
    optDressed: { key, mirror: false, asDrawn: false },
    optDressedM: { key, mirror: true, asDrawn: false },
  };
  if (_dress.size >= DRESS_CAP) _dress.delete(_dress.keys().next().value);
  _dress.set(key, d);
  return d;
}

/**
 * The tee's frame from the numbers, dressed, or null (the old path draws it).
 * `look` is _placeGear's: { art (this side's drawing or null), pattern
 * (parsePattern's), tint ([r, g, b] or null), mirror }.  A plain tee (no
 * pattern, no print) answers null (v2.3.3790): it is one shared sheet and a sprite tint
 * the old way, so the numbers save it nothing, and drawn from them it broke
 * the batch round every figure in a tee (M3's review of #1247: mp-crowdbots,
 * +5 draws a figure).  Drawn UNTINTED: the tint is in the row.
 */
export function getLookShirtFrame(item, pose, dir, frameIdx, look) {
  if (!_wanted || !lookPaletteWanted() || item !== 'tshirt' || !look || clientOff('lookshirt')) return null;
  const dressed = !!(look.art || look.pattern);
  if (look.pattern && look.pattern.tile && look.pattern.tile.w * look.pattern.tile.h > SHIRT_TILE_MAX) return null;   /* its ink does not fit the row (v2.3.3790) */
  /* plain: the shared sheet and its sprite tint, as it always was -- unless
     v2.3.4992: its BODY is drawn from the numbers this frame (`look.plain`,
     _placeGear: the body sprite's texture is a look sheet's).  Measured
     (docs/specs/crowd-lanes.md "Texture atlases"): a player whose body is
     numbers was drawn body (the look's program), tee (sharp), hair (the
     look's), weapon (sharp) -- four batches, each a program change; the tee
     from the numbers puts body, tee and hair in ONE look batch.  A plain body
     (the shipped sheet, sharp) keeps its plain tee on the sharp program
     beside it, as before: the tee follows the body, so no figure draws in
     more batches than it did.  The numbers drew a plain tee within one level
     of the old way when they last did (v2.3.3751's oracle, mp-lookshirts,
     which still draws both ways).  `?plaintee=0` as before. */
  if (!dressed && !(look.plain && _plainTee)) return null;
  const sheet = pose + '-' + dir;
  if (!lookHas('shirt', sheet)) return null;
  const d = dressOf(look.tint || null, look.pattern || null, look.art || null);
  const opt = !dressed ? d.optPlain : (look.mirror ? d.optDressedM : d.optDressed);
  return getLookPartFrame('shirt', sheet, frameIdx, d.entries, opt);
}

/* ═══ v2.3.5981: THE TEE'S RGBA STANDING AND JOGGING IS NOT SENT TO THE CHIP ═══
   Card P2's memory backlog (docs/plan/census/P2-memory.md, row 5).  The
   loading screen sends every gear sheet gearSheets.js built to the graphics
   chip (entityRenderer.js uploadGearTextures), so a first turn pays no
   upload, and Pixi 8.17 collects none of them (a texture's
   autoGarbageCollect is false unless it says so): there they stay for the
   visit.  Where the plain tee is drawn from the numbers (above: its body is,
   a phone's), and every printed or patterned tee is, its stand and jog
   sheets are never drawn from the RGBA: 1.6 MB on the chip at the memory
   check's fight for nothing.  So they are not sent; their RGBA stays loaded
   for the CPU's readers.  A tee drawn from its RGBA after all (a body not
   from the numbers this frame, the Test panel's live `lookshirt` off) sends
   its sheet at its first draw, as the walking armour's does where the shine
   is not built (gearWalkFrame.js).  The tee's other poses (hit, roll, mine,
   fish, pick up) have no sheets of numbers and are sent as before.
   `?teechip=0` sends them all, as before. */
const _teeChip = !sw('teechip');
setGearDrawnElsewhere((key) => {
  if (!_teeChip || !_wanted || !_plainTee || !lookPaletteWanted()) return false;
  const p = key.split('/');
  return p.length === 4 && p[0] === 'shirt' && p[1] === 'tshirt' && (p[2] === 'stand' || p[2] === 'jog')
    && lookHas('shirt', p[2] + '-' + p[3]);
});

/* the shirt oracle's probe (mp-lookshirts), on a page that asks for it only */
try {
  if (typeof window !== 'undefined' && /(^|[?&])(lookpalette=1|lookprobe(=1)?)(&|$)/.test(pageAddress())) {
    installShirtProbe({ getGearFrame, getShirtLookFrame, getLookShirtFrame, parsePattern, sideForDir, preloadGearSheet: gearSheetLoad });
  }
} catch (e) { /* QA only */ }
/* QA probe, house style: the tee's sheets of numbers loaded, and the dressings kept */
if (typeof window !== 'undefined') {
  window.__btLookShirt = () => {
    let sheets = 0;
    for (const pose of ['stand', 'jog']) for (const dir of ['east', 'north', 'northeast', 'south', 'southwest']) if (lookHas('shirt', pose + '-' + dir)) sheets++;
    return { sheets, dressings: _dress.size };
  };
}
