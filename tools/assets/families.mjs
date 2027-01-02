/* v2.3.5241: THE FAMILY TABLE (grand plan step 9.1, card P; docs/specs/asset-door.md).
 *
 * DATA: no I/O, no imports.  tools/assets/shipped.mjs reads it, matches every
 * file in reach to one row, and writes tools/assets/shipped.json.
 *
 * A FAMILY IS A PATH PATTERN, NEVER A FOLDER.  One folder holds all three
 * kinds side by side: public/sprites/player/ has the bro's sheets (supplied),
 * their .webp twins (made, by the bot) and anchors.json (data).  Each file in
 * reach matches exactly one row; a file no row matches is `unsorted` (a
 * census: its count only falls).  A pattern is a glob over the path from the
 * repository's root: `**` any run of folders, `*` within one name, `?` one
 * character, `{a,b}` either.  Where a wider row would also match a narrower
 * row's files (the `.p256.png` twins beside the `.png` files they are made
 * from), the wider row names them in its `not`.
 *
 * THE ASSET_KINDS:
 *   supplied  came from outside the repository: a ChatGPT sheet, an upload, a
 *             recording, the owner's own art.  THE DOOR FINISHES ONLY THESE
 *             (tools/assets/finish.mjs, PR 3).
 *   made      written by a tool in the repository from named sources.  It
 *             changes when its source or its tool changes, re-made by that
 *             tool: the door never rewrites it.  In doubt, a family is made
 *             with its tool 'unknown', never supplied.
 *   data      bytes the game reads as numbers, not colours: the look sheets
 *             (colour NUMBERS in red and green, lookUnpack.js: put on 256
 *             colours, every body would be scrambled), anchors, maps, the
 *             Wheel's bakes, the portrait atlas.  The door never rewrites it.
 *
 * A ROW:
 *   name     the family's one name (shipped.json's `family`)
 *   pattern  a glob, or a list of globs
 *   not      globs the pattern would match that belong to another row
 *   kind     supplied | made | data
 *   tool     made (and data a tool writes): the tool's path, or 'unknown';
 *            supplied: null
 *   sources  made: what the tool reads (paths or globs; under assets/, by
 *            path, as tools/assets/sources.json names them by hash), or
 *            'beside' (the file of the same name beside it); else null
 *   draw     the draw path today, every switch at its default (ASSET_DRAWS below)
 *   loader   the module that loads it (null for `none`)
 *   bundle   the bundle of colours: the group that shares one row of the
 *            palette atlas (picsNumbers.js rowFor), or null
 *   px       the pixel-size rule: 'art law' (2 px a game px,
 *            public/tools/style/bible.js) or the frame size its loader
 *            assumes ('frame 128x128'), or null
 *   bar      what the game's reader must read: 256 colours at most, the
 *            size of `px`, read back by src/rendering/png8Decode.js.  Every
 *            picture family has it; held by the gate (PR 4) for supplied
 *            families only.  A family over it today is counted, not failed.
 *            null: not a picture the bar holds (sound, data, a vector).
 *   note     a few words
 *
 * The census (docs/plan/census/assets.md, PR 2) measures each family by the
 * MB it holds at the memory check's fight, not by its bytes on disk.
 */

/* what the door reaches: every file git tracks under public/ that is a
   picture, a sound, a video or data.  Code is out (.js, .html, the Tiled
   tile sets' .tsx, _headers, the manifest).  `jpg` is the one JPEG not
   spelled `jpeg` (public/intro/mayor-welcome-poster.jpg). */
export const ASSET_REACH = Object.freeze({
  under: 'public/',
  ext: Object.freeze(['png', 'webp', 'jpeg', 'jpg', 'svg', 'mp3', 'm4a', 'mp4', 'json', 'bin', 'tmx', 'z', 'pft']),
});

export const ASSET_KINDS = Object.freeze(['supplied', 'made', 'data']);

/* THE DRAW PATHS: a closed list taken from the code, each naming its module */
export const ASSET_DRAWS = Object.freeze({
  file: 'a picture on its own colours: a Pixi texture from the file (Assets.load, a sheet .json); src/rendering/pixiApp.js counts it',
  numbers: 'colour numbers on the palette atlas: src/rendering/paletteTex.js, picsNumbers.js',
  strip: 'a strip loaded as you walk: src/rendering/zoneTextures.js loadTrackedStrip (stripRead.js reads its numbers off the page)',
  look: 'a look sheet: src/rendering/lookPalette.js (lookUnpack.js, lookSets/)',
  wheel: 'the Wheel\'s ground and objects: src/rendering/paletteLoad.js and the wheel modules',
  dom: 'a picture in the page (an <img>, a CSS background)',
  sfx: 'a sound decoded on play: src/data/gameDisplay.js SFX_MANIFEST, src/data/sfxCache.js',
  music: 'music streamed by the music deck: src/data/gameDisplay.js',
  data: 'read as numbers: fetched and parsed, never drawn',
  none: 'nothing loads it today',
});

/* the bar every picture family records (the readings: card P): 256 colours
   at most, the size of its pixel rule, read back by the game's own reader.
   A family that is data (look sheets: colour NUMBERS), a sound, a video or a
   vector has none. */
const NOT_PICTURE = /\.(mp3|m4a|mp4|svg|json|bin|tmx)\b/i;
function fam(name, kind, pattern, o = {}) {
  const pats = Array.isArray(pattern) ? pattern : [pattern];
  const picture = kind !== 'data' && !pats.some((p) => NOT_PICTURE.test(p));
  return Object.freeze({
    name, kind, pattern, not: o.not || null,
    tool: o.tool || null, sources: o.sources || null,
    draw: o.draw, loader: o.loader || null, bundle: o.bundle || null,
    px: o.px || null,
    bar: picture ? Object.freeze({ colours: 256, size: o.px || null, reader: 'src/rendering/png8Decode.js' }) : null,
    note: o.note || '',
  });
}
const ER = 'src/rendering/systems/effectsRenderer.js';
const GD = 'src/data/gameDisplay.js';
const TWIN = 'tools/optimize-sprites.mjs';   /* the bot's .webp twins (.github/workflows/optimize-assets.yml) */
const FALLBACK = 'fetched only if its .webp twin fails (webpImage.js loadWebpOrPng): the twin is what is drawn';

export const ASSET_FAMILIES = Object.freeze([
  fam('plain-movement', 'made', 'public/bank/plain188/plain-*.webp', {tool:'unknown', draw:'strip', loader:'src/rendering/bronze/plain.mjs', note:'unarmed starter, one 27-cell atlas per heading'}),
  fam('plain-portrait', 'made', 'public/bank/plain188/idle-*.webp', {tool:'unknown', draw:'dom', loader:'src/game/characterCreatorEffects.js', note:'unarmed starter, native south and southwest portraits'}),
  fam('bronze-motion', 'data', 'public/bank/**/*.{bin,json,z,pft}', {draw:'data', loader:'src/rendering/bronze/read.mjs', note:'pinned metadata, spans and upper body motion streams'}),
  fam('bronze-preview', 'made', 'public/creator130/*.webp', {tool:'unknown', draw:'dom', loader:'src/ui/panels/BronzePreview.jsx', note:'registered standalone portrait'}),
  /* ── the bro: public/sprites/player/ ── */
  fam('player-sheets', 'supplied', 'public/sprites/player/{stand,jog,hit,dodge,mine,fish,pickup,attack}-{east,north,northeast,south,southwest}.png',
    { draw: 'none', px: 'frame 256x256', note: `the bro's sheets (attack-* via tools/build_player_attack_sheets.py, dodge-* via tools/repack-dodge-grid.mjs, from uploads not kept); ${FALLBACK}; the source of look/*.png` }),
  fam('player-sheet-twins', 'made', 'public/sprites/player/{stand,jog,hit,dodge,mine,fish,pickup,attack}-{east,north,northeast,south,southwest}.webp',
    { tool: TWIN, sources: 'beside', draw: 'file', loader: 'src/rendering/playerSprites.js', px: 'frame 256x256', note: 'lossless twins; the default-coloured body; a chosen look draws look/*.png; attack-* fetched, not drawn' }),
  fam('player-heads', 'made', 'public/sprites/player/*-head.png',
    { tool: ['tools/make_pose_head_sheets.py', 'tools/make_jog_head_sheets.py', 'tools/extract-pickup-head.mjs'], sources: 'public/sprites/player/<pose>-<dir>.png', draw: 'none', px: 'frame 256x256', note: `${FALLBACK}; the source of look/bodyheads` }),
  fam('player-head-twins', 'made', 'public/sprites/player/*-head.webp',
    { tool: TWIN, sources: 'beside', draw: 'file', loader: 'src/rendering/playerSkins.js', px: 'frame 256x256' }),
  fam('player-standin-bodies', 'supplied', 'public/sprites/player/{sword,bow}-*-body.png',
    { draw: 'none', note: `the owner's swing and bow art (bow keyed by tools/build_bow_sheet.mjs from uploads); ${FALLBACK}; the source of look/standin` }),
  fam('player-standin-parts', 'made', ['public/sprites/player/{sword,bow}-*-torso.png', 'public/sprites/player/jog-*-legs.png'],
    { tool: ['tools/build_attack_torso.mjs', 'tools/build_jog_legs.mjs'], sources: 'public/sprites/player/{sword,bow}-<dir>-body.png, jog-<dir>.png', draw: 'none', note: `${FALLBACK}; build_jog_legs.mjs says do not re-run as it is` }),
  fam('player-standin-twins', 'made', 'public/sprites/player/*-{legs,body,torso}.webp',
    { tool: TWIN, sources: 'beside', draw: 'file', loader: ER, note: 'the stand-ins\' bodies (_loadRecoloredBody); phones draw look/standin' }),
  fam('player-sword-weapon', 'supplied', 'public/sprites/player/sword-*-weapon.png',
    { draw: 'none', note: `tools/repack-swing-grid.mjs from the owner's grid upload; ${FALLBACK}` }),
  fam('player-sword-weapon-twins', 'made', 'public/sprites/player/sword-*-weapon.webp',
    { tool: TWIN, sources: 'beside', draw: 'file', loader: ER, note: 'computers only (Windows, Mac: src/game/lookPaletteChoice.js); phones draw look/weapons' }),
  fam('player-bow-weapon', 'made', 'public/sprites/player/bow-*-weapon.png',
    { tool: 'tools/gear/make-pine-wood.mjs', sources: 'tools/gear/src-art/player/bow-*-weapon.png', draw: 'file', loader: ER, note: 'loaded as the .png itself (_loadBowStrip); computers only; phones draw look/weapons' }),
  fam('player-bow-weapon-twins', 'made', 'public/sprites/player/bow-*-weapon.webp',
    { tool: TWIN, sources: 'beside', draw: 'none', note: 'the .png is loaded, never the twin' }),
  fam('player-retired', 'supplied', 'public/sprites/player/{sword-east,sword-north,sword-south,bow-east,bow-north,bow-northwest,bow-south,bow-southwest,welcome-bro}{,-armored}.png',
    { draw: 'none', note: 'the old bald and armoured stand-ins (their fallbacks gated off) and welcome-bro' }),
  fam('player-retired-twins', 'made', 'public/sprites/player/{sword-east,sword-north,sword-south,bow-east,bow-north,bow-northwest,bow-south,bow-southwest,welcome-bro}{,-armored}.webp',
    { tool: TWIN, sources: 'beside', draw: 'none' }),
  fam('player-renders', 'supplied', 'public/sprites/player/*.jpeg', { draw: 'none', note: '1024 px renders behind stand-*.png (TRAPS)' }),
  fam('player-anchors', 'data', 'public/sprites/player/anchors.json',
    { tool: ['public/tools/anchor-v2.html', 'tools/art/fit-fist-anchors.mjs', 'tools/add_attack_anchors.py'], draw: 'data', loader: 'src/rendering/playerAnchors.js', note: 'hand taps, then the tools' }),
  fam('player-body-anchors', 'data', 'public/sprites/player/body-anchors.json',
    { tool: 'tools/derive_body_anchors.py', sources: 'public/sprites/player/<pose>-<dir>.png', draw: 'data', loader: 'src/rendering/systems/entityRenderer.js' }),
  fam('player-body-tops', 'data', 'public/sprites/player/body-tops.json',
    { tool: 'tools/derive_body_tops.py', sources: 'public/sprites/player/<pose>-<dir>.png', draw: 'data', loader: 'src/rendering/systems/entityRenderer.js' }),
  fam('player-handles-stale', 'data', 'public/sprites/player/handles.json',
    { tool: 'public/tools/weapon-anchor.html', draw: 'none', note: 'a stale copy: the game reads weapons/handles.json' }),
  /* v2.3.7081: the bro proof page's way (B), made from today's standing sprite (card ART part 2) */
  fam('bro-proof-pictures', 'made', 'public/tools/bro-proof/{tidy,smooth}.png',
    { tool: 'tools/art/bro-proof.py', sources: 'public/sprites/player/stand-south.png', draw: 'none', px: 'frame 256x256', note: 'the tool page /tools/bro-proof/ only; the game never loads them' }),
  /* v2.3.7165: the owner's painted bro (his upload of 22:44 UTC 2026-12-02, draft #2549), magenta keyed out and cut to him, for the mannequin page to hand back to him to attach (card ART; docs/CHARACTER-REMAKE-PLAN.md part 5) */
  /* v2.3.7165: the proof of the character remake (card ART; docs/CHARACTER-REMAKE-PLAN.md part 5): the new bro's run, first rendered from a 3D figure built from the owner's views, now DRAWN (method C): the owner's ChatGPT strips, then Gemini's (all five), laid in by newbro-strip.py; drawn only with ?newbro=1 */
  fam('newbro-run', 'made', 'public/sprites/newbro/run-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-strip.py'], sources: 'the owner\'s Gemini strips docs/design/owner-2026-12-08-mannequin/run-{south,southwest,east,northeast,north}-gemini.png (CREDITS.md, the Gemini row; the ChatGPT strips beside them, -chatgpt.png, are no longer laid in); newBroRun.js\'s notes name each facing\'s', draw: 'none', px: 'frame 128x128', note: 'only with ?newbro=1 (src/rendering/newBro.js), loaded by playerSprites.js IN PLACE of jog-<dir>.png; 8 frames a facing (running right 12), 256 colours, one see-through' }),
  /* v2.3.7165: his standing, after his run (the owner: "yes let's do standing next"; Gemini's five figures, 2026-12-10: "How about this"), one frame a facing, cut off its grey ground by grid-strip.py and laid in by newbro-stand.py; drawn only with ?newbro=1 */
  fam('newbro-stand', 'made', 'public/sprites/newbro/stand-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-stand.py', 'tools/art/figure-render/grid-strip.py'], sources: 'the owner\'s Gemini picture docs/design/owner-2026-12-08-mannequin/stand-gemini-sheet.png, cut out as stand-gemini.png (CREDITS.md, the Gemini row)', draw: 'none', px: 'frame 128x128', note: 'only with ?newbro=1 (src/rendering/newBro.js), loaded by playerSprites.js IN PLACE of stand-<dir>.png; one frame a facing, 256 colours, one see-through' }),
  /* v2.3.7165: his getting hit, after his standing (the mannequin page's step 7; the owner's five Gemini strips, 2026-12-10), six frames a facing, cut off their grounds by grid-strip.py and laid in by newbro-hit.py; drawn only with ?newbro=1 */
  fam('newbro-hit', 'made', 'public/sprites/newbro/hit-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-hit.py', 'tools/art/figure-render/grid-strip.py'], sources: 'the owner\'s Gemini strips docs/design/owner-2026-12-08-mannequin/hit-<dir>-gemini-sheet.png (north-east: .jpg), cut out as hit-<dir>-gemini.png (CREDITS.md, the Gemini row)', draw: 'none', px: 'frame 128x128, six a sheet', note: 'only with ?newbro=1 (src/rendering/newBro.js newBroHit), loaded by playerSprites.js IN PLACE of hit-<dir>.png (today\'s never loaded beside it); 256 colours, one see-through; measured in src/rendering/newBroHit.js' }),
  /* v2.3.7165: his sword swing, after his getting hit (the owner: "I want it in all 8 directions"; the mannequin page's step 8, ONE swing filmed from the five facings; the owner's five Gemini strips, 2026-12-10: "Ok here try these"), eight frames a facing, his body and the sword (grey, for the metal tints) apart, cut off their grounds by grid-strip.py --whole and laid in by newbro-swing.py; drawn only with ?newbro=1 */
  fam('newbro-swing', 'made', ['public/sprites/newbro/swing-{east,north,northeast,south,southwest}.png', 'public/sprites/newbro/swing-{east,north,northeast,south,southwest}-sword.png'],
    { tool: ['tools/art/figure-render/newbro-swing.py', 'tools/art/figure-render/grid-strip.py'], sources: 'the owner\'s Gemini strips docs/design/owner-2026-12-08-mannequin/swing-<dir>-gemini-sheet.png, cut out as swing-<dir>-gemini.png (CREDITS.md, the Gemini row)', draw: 'none', px: 'frame his standing\'s 128 grown to hold the sword (newBroSwing.js SHEET), eight a sheet', note: 'only with ?newbro=1 (src/rendering/newBro.js NEWBRO_SWING), loaded by effectsRenderer.js through newBroSwingFx.js IN PLACE of today\'s sword-<dir>-body / -torso / -weapon strips (never loaded beside them); 256 colours, one see-through; measured in src/rendering/newBroSwing.js' }),
  /* v2.3.7165: the menus' copy of his standing (the owner, offered the menus' figure or the next motion: "Go recommended"): the same five, made at the 256 frame's own size for the canvas the menus draw on; drawn only with ?newbro=1 */
  fam('newbro-portrait', 'made', 'public/sprites/newbro/portrait/stand-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-stand.py', 'tools/art/figure-render/grid-strip.py'], sources: 'the owner\'s Gemini picture docs/design/owner-2026-12-08-mannequin/stand-gemini-sheet.png, cut out as stand-gemini.png (CREDITS.md, the Gemini row)', draw: 'none', px: 'frame 256x256', note: 'only with ?newbro=1 (src/rendering/newBro.js newBroPortrait), loaded by characterPortrait.js (a 2D canvas: nothing on the graphics chip) IN PLACE of /sprites/player/stand-<dir>.png; one frame a facing, 256 colours, one see-through' }),
  /* v2.3.7165: his beard (the owner: "Beard needs replaced to fit new character and be occluded in frame 4 and 5 (just doesn't exist)"), cut by newbro-beard.py from Gemini's edit of his standing picture (the mannequin page's step 6); a facing it is hidden in has no picture; drawn only with ?newbro=1 */
  fam('newbro-beard', 'made', ['public/sprites/newbro/beard/{east,north,northeast,south,southwest}.png', 'public/sprites/newbro/beard/hi/{east,north,northeast,south,southwest}.png'],
    { tool: ['tools/art/figure-render/newbro-beard.py'], sources: 'docs/design/owner-2026-12-08-mannequin/stand-beard-gemini.jpg, Gemini\'s edit of public/tools/mannequin/his-standing.png (CREDITS.md, the Gemini row), against that picture', draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', px: 'frame 128x128 (hi/: 256x256)', note: 'only with ?newbro=1 (src/rendering/newBro.js newBroBeard, traitDir), worn IN PLACE of facialhair/beard on his body; the menus (characterPortrait.js) read hi/; 256 colours, one see-through' }),
  /* v2.3.7165: his armour and tee on his standing (the owner: "This is an opportunity to much improve the armor (and shirt)"; the mannequin page's step 10, the owner's three Gemini edits of his standing, 2026-12-11), cut by newbro-gear.py as what each edit changed; drawn only with ?newbro=1 */
  /* v2.3.7165: + his arms (the owner: "Arms look too skinny"): Gemini's bulkier arms off the fourth try's chest, bent so each fist lands on his (--arms), drawn over the plate in his skin */
  fam('newbro-gear', 'made', ['public/sprites/newbro/gear/{shirt,legs,chest,arms}/{east,north,northeast,south,southwest}.png', 'public/sprites/newbro/gear/{shirt,legs,chest,arms}/hi/{east,north,northeast,south,southwest}.png'],
    { tool: ['tools/art/figure-render/newbro-gear.py'], sources: 'docs/design/owner-2026-12-08-mannequin/: the legs and chest from the fourth try, Gemini\'s bulkier redrawings of public/tools/mannequin/his-standing.png (gear-legs4-gemini.jpg, gear-chest4-gemini.jpg: the fit and his skin\'s holes) and their armour alone (gear-legs5-gemini.jpg, gear-chest5-gemini.jpg: the shape and colours; --alone), the shirt from gear-shirt-gemini.jpg less his picture; his arms: gear-chest4-gemini.jpg\'s skin, bent so each fist lands on his (--arms) (CREDITS.md, the Gemini row); gear-full4-gemini.jpg and gear-full5-gemini.jpg, the whole set, a reference only', draw: 'file', loader: 'src/rendering/newBroGearSheets.js', px: 'frame 128x128 (hi/: 256x256)', note: 'only with ?newbro=1 (src/rendering/newBroGearSheets.js), worn on his standing IN PLACE of today\'s chest, legs and shirt pieces, and his arms over the chest piece (recoloured in the player\'s skin by palette, src/rendering/newBroLookSheets.js); the menus (characterPortrait.js) read hi/; the metal grey and the tee a grey base, tinted as today\'s; 256 colours, one see-through; the facings in src/rendering/newBroGear.js' }),
  /* v2.3.7165: his armour and tee on his RUN (the owner, offered the run or the roll next: "Run"; the mannequin page's step 11, the owner's four Gemini edits of his own run strip, 2026-12-15), cut by newbro-gear.py --run onto every frame of his run; drawn only with ?newbro=1 */
  fam('newbro-gear-run', 'made', ['public/sprites/newbro/gear/{shirt,legs,chest,arms}/run-{east,north,northeast,south,southwest}.png'],
    { tool: ['tools/art/figure-render/newbro-gear.py'], sources: 'docs/design/owner-2026-12-08-mannequin/run-<dir>-arm-a-gemini.jpg (the armour on his run: the fit, his skin\'s holes and his bulked arms), run-<dir>-arm-chest-gemini.jpg and run-<dir>-arm-legs-gemini.jpg (each piece alone: its shape and colours; --alone), run-<dir>-arm-shirt-gemini.jpg (the tee, less his run), all Gemini\'s edits of his run strip run-<dir>-gemini.png (CREDITS.md, the Gemini row)', draw: 'file', loader: 'src/rendering/newBroGearSheets.js', px: 'frame 128x128, a frame for each of his run\'s (8; running right 12)', note: 'only with ?newbro=1 (src/rendering/newBroGearSheets.js), worn on his run IN PLACE of nothing (today\'s run armour is never loaded with the switch on), frame by frame with his body; his arms over the chest piece recoloured in the player\'s skin by palette (src/rendering/newBroLookSheets.js); the metal grey and the tee a grey base, tinted as today\'s; 256 colours, one see-through; the facings in src/rendering/newBroGear.js RUN_FACINGS' }),
  fam('newbro-gear-swing', 'made', 'public/sprites/newbro/gear/{shirt,legs,chest}/swing-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-swing-gear.mjs', 'tools/art/figure-render/newbro-gear-io.mjs'], sources: 'docs/design/owner-2026-12-08-mannequin/swing-<dir>-arm-{a,chest,legs,shirt}-gemini.jpg (mannequin step 12, full armour for depth, isolated chest and legs, and the tee)', draw: 'file', loader: 'src/rendering/newBroSwingFx.js', px: 'eight frames at the matching swing body frame size in newBroSwing.js SHEET', note: 'Only with ?newbro=1. Indexed greyscale layers share the body frame, anchor, flip and swing order. The existing body and blade keep their own tints.' }),
  fam('newbro-gear-hit', 'made', 'public/sprites/newbro/gear/{shirt,legs,chest,arms}/hit-{east,north,northeast,south,southwest}.png',
    { tool: ['tools/art/figure-render/newbro-hit-gear.mjs', 'tools/art/figure-render/newbro-gear-io.mjs'], sources: 'docs/design/owner-2026-12-08-mannequin/hit-<dir>-arm-{a,chest,legs,shirt}-gemini.jpg (mannequin step 12, six positions in a 3 by 2 grid)', draw: 'file', loader: 'src/rendering/newBroGearSheets.js', px: 'six 128x128 cells per sheet, matching the hit body', note: 'Only with ?newbro=1. Indexed chest, leg and shirt layers. The forearms come from the complete steel reference and use the same skin palette as the body.' }),
  fam('newbro-beard-meta', 'data', 'public/sprites/newbro/beard/meta.json',
    { tool: 'tools/art/figure-render/newbro-beard.py', draw: 'data', loader: 'src/rendering/systems/entityRenderer.js' }),
  fam('mannequin-page-pictures', 'supplied', 'public/tools/mannequin/painted-bro.png',
    { draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads it' }),
  /* v2.3.7165: the mannequin page's step 5, the two pictures the owner attaches in Gemini for his standing pose (the owner: "yes let's do standing next"; card ART) */
  fam('mannequin-stand-pictures', 'made', 'public/tools/mannequin/{his-run-look,stand-guide,his-standing}.png',   /* v2.3.7165: + his-standing.png, step 6's (his beard) */
    { tool: 'tools/art/figure-render/stand-prompt-pictures.py', sources: 'the owner\'s Gemini run strips docs/design/owner-2026-12-08-mannequin/run-<dir>-gemini.png (his look); public/sprites/player/stand-<dir>.png (the pose and the turn); his-standing.png: docs/design/owner-2026-12-08-mannequin/stand-gemini.png', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7165: the mannequin page's step 7, the two pictures a direction the owner attaches in Gemini for his getting hit (the next motion after his standing; card ART) */
  fam('mannequin-hit-pictures', 'made', 'public/tools/mannequin/hit-{look,guide}-{east,north,northeast,south,southwest}.png',
    { tool: 'tools/art/figure-render/hit-prompt-pictures.py', sources: 'docs/design/owner-2026-12-08-mannequin/stand-gemini.png (his look, cut by newbro-stand.py placements); public/sprites/player/hit-<dir>.png (the motion)', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7165: the mannequin page's step 8, the motion picture a direction the owner attaches in Gemini for his sword swing (the next motion after his getting hit; picture 1 is step 7's look; card ART): ONE swing keyed on a plain figure, filmed from the five facings (the owner: "I want it in all 8 directions") */
  fam('mannequin-swing-pictures', 'made', 'public/tools/mannequin/swing-guide-{east,north,northeast,south,southwest}.png',
    { tool: 'tools/art/figure-render/swing-guide.mjs', sources: 'none: the swing is keyed in the tool (KEYS) on a figure of capsules', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7165: the mannequin page's step 9, the motion picture a direction for his dodge roll (the owner: "Go recommended", 2026-12-10; picture 1 is step 7's look): ONE forward roll on the spot keyed on the plain figure, filmed from the five facings */
  fam('mannequin-roll-pictures', 'made', 'public/tools/mannequin/roll-guide-{east,north,northeast,south,southwest}.png',
    { tool: 'tools/art/figure-render/roll-guide.mjs', sources: 'none: the roll is keyed in the tool (KEYS) on a figure of capsules', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7165: the mannequin page's step 10 second try (the owner: "I think the armor is too small on the screen. It needs to be larger. I also done like the hole in the back so you can see the pants of the character"): the two Gemini pictures the game's armour was cut from, handed back to edit again */
  fam('mannequin-armour-pictures', 'made', 'public/tools/mannequin/armour-{legs,full}-now.jpg',
    { tool: 'tools/art/figure-render/newbro-gear.py', sources: 'docs/design/owner-2026-12-08-mannequin/gear-{legs,chest}-gemini.jpg (CREDITS.md, the Gemini row), copied as they are (--page)', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7165: the mannequin page's step 11, his armour on his run (the owner, of his standing in steel and copper: "Yeah those look good"): his own run strips on white to edit, and the armour's design */
  fam('mannequin-run-armour-pictures', 'made', ['public/tools/mannequin/run-strip-{east,north,northeast,south,southwest}.jpg', 'public/tools/mannequin/armour-design.jpg'],
    { tool: 'tools/art/figure-render/run-armour-pictures.py', sources: 'docs/design/owner-2026-12-08-mannequin/run-<dir>-gemini.png (his run strips, on white) and gear-full4-gemini.jpg (the design, copied as it is) (CREDITS.md, the Gemini row)', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7167: step 12, his armour on his sword swing and getting hit (the owner: "Yes add step 12 for swing and hit armour"): his own swing and hit strips on white to edit (the design is step 11's) */
  fam('mannequin-act-armour-pictures', 'made', 'public/tools/mannequin/{swing,hit}-strip-{east,north,northeast,south,southwest}.jpg',
    { tool: 'tools/art/figure-render/run-armour-pictures.py', sources: 'docs/design/owner-2026-12-08-mannequin/{swing,hit}-<dir>-gemini.png (his swing and hit strips, the sword magenta, on white) (CREDITS.md, the Gemini row)', draw: 'none', note: 'the tool page /tools/mannequin/ only; the game never loads them' }),
  /* v2.3.7170: bow shot references for Step 8B. Only the style reference is mirrored. */
  fam('mannequin-bow-pictures', 'made', ['public/tools/mannequin/bow-guide-{east,north,northwest,south,southwest}.png', 'public/tools/mannequin/bow-look-northwest.png'],
    { tool: 'tools/art/figure-render/bow-guide.mjs', sources: 'public/sprites/player/bow-<dir>.png and public/tools/mannequin/hit-look-northeast.png', draw: 'none', note: 'Three 1024px slots per shot, used only by the mannequin tool.' }),
  /* v2.3.7170: keep the approved shots distinct from the pose guides. */
  fam('mannequin-bow-shots', 'made', 'public/tools/mannequin/bow-shot-{east,north,northwest,south,southwest}.jpg',
    { tool: 'tools/art/figure-render/bow-guide.mjs', sources: 'docs/design/owner-2026-12-08-mannequin/bow-shot-<dir>.jpg, copied unchanged', draw: 'none', note: 'Three painted frames per shot for the bow armor tool only.' }),
  /* v2.3.7170: step 12 uses a square with extra room around each hit pose for the plates and boots. */
  fam('mannequin-hit-armour-grids', 'made', 'public/tools/mannequin/hit-grid-{east,north,northeast,south,southwest}.jpg',
    { tool: 'tools/art/figure-render/hit-armour-grid.mjs', sources: 'docs/design/owner-2026-12-08-mannequin/hit-<dir>-gemini.png', draw: 'none', px: '2400x2400, 3 columns by 2 rows of 800x1200', note: 'Only the mannequin tool uses these references. The game keeps the six original poses and timing.' }),
  fam('player-naked', 'supplied', 'public/sprites/player-naked/*.png',
    { draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', px: 'frame 256x256', note: 'loaded behind the loading screen; nothing reads the texture' }),
  fam('player-death', 'supplied', 'public/sprites/players/death-v1.png',
    { draw: 'file', loader: 'src/rendering/playerDeathSprites.js', px: 'frame 128x128', note: 'only when deathCrumble has no corpse; v2.3.5567: drawn from its twin where colour numbers are drawn (player-death-twins); this with ?deathstrip=0' }),
  fam('player-death-twins', 'made', 'public/sprites/players/*.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'frame 128x128', note: 'v2.3.5567, card P\'s backlog: the death strip read from its 256-colour twin by default (38k colours cut to 256, moved 0.009 OKLab); listed in src/data/p256Files.js; ?deathstrip=0' }),

  /* ── armour and clothes: public/sprites/gear/ ── */
  fam('gear-belt', 'made', 'public/sprites/gear/belt/*/*.png',
    { tool: 'tools/gen_jog_belt_table.py', sources: 'tools/posesheets/chainbelt.png, public/sprites/player/jog-<dir>.png, gear/chest/steelplate/jog-<dir>.png', draw: 'none', note: FALLBACK }),
  fam('gear-walk-made', 'made', 'public/sprites/gear/{chest,legs}/*/{stand,jog}-*.png',
    { tool: 'tools/import_gear_from_sheet.py', sources: 'tools/posesheets/{stand,jog}-<dir>-mannequin-armored.png', draw: 'none', note: `${FALLBACK}; many passes in place since` }),
  fam('gear-walk-supplied', 'supplied', ['public/sprites/gear/{chest,legs}/*/{hit,mine,pickup,fish}-*.png', 'public/sprites/gear/{shirt,fullset}/*/{stand,jog,hit,mine,pickup,fish}-*.png'],
    { draw: 'none', note: `tools/fit_hit_armor_art.py, fit_mine_armor_art.py, fit_shirt_art.py, import_fullset_board.py from the owner's art, not kept; ${FALLBACK}` }),
  fam('gear-dodge', 'made', 'public/sprites/gear/*/*/dodge-*.png',
    { tool: 'tools/build-dodge-gear.mjs', sources: 'tools/dodge-src/dodge-<dir>-{armored,tshirt}.png, public/sprites/player/dodge-<dir>.png', draw: 'none', note: FALLBACK }),
  fam('gear-walk-twins', 'made', 'public/sprites/gear/{belt,chest,legs,shirt,fullset}/*/{stand,jog,hit,mine,pickup,fish,dodge}-*.webp',
    { tool: TWIN, sources: 'beside', draw: 'file', loader: 'src/rendering/gearSheets.js', px: 'frame 256x256 (128 on disk)', note: 'in play packed on the body bake\'s worker (v2.3.5253, pack-page off the debt list; ?packworker=0 on the page); phones draw chest, legs and fullset from look/gearwalk' }),
  fam('gear-combat-supplied', 'supplied', ['public/sprites/gear/{chest,legs,shirt}/*/{swing,cook,fire}-*.png', 'public/sprites/gear/{chest,legs}/*/bowshot-*.png'],
    { draw: 'file', loader: ER, note: 'the .png itself (_gearStripFrame); computers only: phones draw look/gear' }),
  fam('gear-chop-originals', 'supplied', 'public/sprites/gear/*/*/chop-west.png',
    { draw: 'none', note: 'read only to make chop-west-220.png' }),
  fam('gear-combat-made', 'made', ['public/sprites/gear/shirt/*/bowshot-*.png', 'public/sprites/gear/*/*/farm*-*.png', 'public/sprites/gear/*/*/chop-west-220.png'],
    { tool: ['tools/build_shirt_bow.mjs', 'tools/make_farm_anims.py', 'tools/build_chop_half.mjs'], sources: 'tools/bowshirt_src/*.png, tools/farm_anim_src/*.png, public/sprites/gear/<slot>/<item>/chop-west.png', draw: 'file', loader: ER, note: 'the .png itself; computers only: phones draw look/gear' }),
  fam('gear-combat-twins', 'made', 'public/sprites/gear/*/*/{swing,bowshot,cook,fire,farm,chop}*.webp',
    { tool: TWIN, sources: 'beside', draw: 'none', note: 'the .png is read, never the twin' }),
  fam('gear-icons', 'made', 'public/sprites/gear/icons/*.webp', { tool: 'unknown', draw: 'none' }),

  /* ── the look sheets: colour NUMBERS in red and green, DATA ── */
  fam('look-body', 'data', 'public/sprites/look/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/player/{stand,jog,hit,dodge,mine,fish,pickup}-<dir>', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set body' }),
  fam('look-bodyheads', 'data', 'public/sprites/look/bodyheads/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/player/*-head', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set bodyheads' }),
  fam('look-gear', 'data', 'public/sprites/look/gear/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/gear/{chest,legs,shirt}/*/{swing,bowshot,chop-west-220,cook,fire,farm*}-*.png', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set gear' }),
  fam('look-gearwalk', 'data', 'public/sprites/look/gearwalk/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/gear/{chest,legs,fullset}/*/{stand,jog,hit,dodge,fish,mine,pickup}-*', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set gearwalk' }),
  fam('look-heads', 'data', 'public/sprites/look/heads/*.png',
    { tool: 'tools/art/head-bake.mjs', sources: 'public/sprites/traits/{hair,headwear,facialhair,eyewear,eyestyle}/*/<dir>.png', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set heads' }),
  fam('look-shirt', 'data', 'public/sprites/look/shirt/*.png',
    { tool: 'tools/art/shirt-bake.mjs', sources: 'public/sprites/gear/shirt/tshirt/{stand,jog}-<dir>.png', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set shirt' }),
  /* v2.3.6972 (card LIT, PR 13): the species' face pieces and their overlay strips as numbers, drawn lit (speciesArt.js) */
  fam('look-species', 'data', 'public/sprites/look/species/*.png',
    { tool: 'tools/art/species-bake.mjs', sources: 'public/sprites/traits/species/*/{<dir>,frames/<pose>-<dir>}{,.fur}.png', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set species' }),
  /* v2.3.5462: the townsfolk's trades (card TF PR 2): the cook, the lumberjack,
     the farmer's three moves and his hoe and can, for rendering/folkSkill.js */
  fam('look-skills', 'data', 'public/sprites/look/skills/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/skills/{cook-strip.webp,chop-strip.webp,farm-{hoe,water,kneel}.png,farm-{hoe,water}-prop.png}', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set skills' }),
  /* v2.3.6979 (card LIT, PR 19): the fire-lighter as numbers, for a computer's lit form alone (litDesk.js reads its cells and shape; no phone loads it) */
  fam('look-fire', 'data', 'public/sprites/look/fire/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/skills/firemaking-strip.webp', draw: 'look', loader: 'src/rendering/litDesk.js' }),
  /* v2.3.7121 (card LIT, PR 20): the weapons carried at rest as numbers, for a computer's lit form alone (no phone loads them) */
  fam('look-held', 'data', 'public/sprites/look/held/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/weapons/{swords,bows,staffs}/*', draw: 'look', loader: 'src/rendering/litDesk.js' }),
  /* v2.3.6979 (card LIT, PR 19): the shield's three views as numbers, for a computer's lit form alone (no phone loads them) */
  /* v2.3.7122 (card LIT, PR 21): the cape's stills and hood halves as numbers: a lit phone's look program draws them,
     a computer's lit form reads their cells and shape (capeSprites.js registers them lit-only; litDesk.js) */
  fam('look-cape', 'data', 'public/sprites/look/cape/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/traits/cape/crimson/{,hood/}*.png', draw: 'look', loader: 'src/rendering/capeSprites.js' }),
  fam('look-shield', 'data', 'public/sprites/look/shield/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/shields/wood-shield-{front,3q,side}.png', draw: 'look', loader: 'src/rendering/litDesk.js' }),
  fam('look-standin', 'data', 'public/sprites/look/standin/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/player/{sword,bow}-*-{body,torso}, jog-*-legs', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set standin' }),
  fam('look-standinlegs', 'data', 'public/sprites/look/standinlegs/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/player/{sword,bow}-*-body, gear/legs/steelgreaves/{swing,bowshot}-*', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set standinlegs' }),
  fam('look-weapons', 'data', 'public/sprites/look/weapons/*.png',
    { tool: 'tools/art/role-bake.mjs', sources: 'public/sprites/player/{sword,bow}-*-weapon.png', draw: 'look', loader: 'src/rendering/lookPalette.js', bundle: 'look set weapons' }),
  fam('look-manifests', 'data', 'public/sprites/look/**/roles.json',
    { tool: ['tools/art/role-bake.mjs', 'tools/art/head-bake.mjs', 'tools/art/shirt-bake.mjs'], sources: 'each set\'s sheets', draw: 'data', loader: 'src/rendering/lookPalette.js' }),

  /* ── head pieces, species, capes: public/sprites/traits/ ── */
  fam('traits-hi', 'supplied', 'public/sprites/traits/{hair/*,headwear/*,facialhair/*,eyewear/{3d-glasses,eye-patch,goggles,laser-glasses,thug-life,white-glass},eyestyle/{demon,one-eye,sleepy,wtf}}/hi/*.png',
    { draw: 'dom', loader: 'src/rendering/characterPortrait.js', px: 'frame 256x256', note: 'the 256 px originals (tools/import_headwear_green.py from AI sheets not kept); the Equipment screen\'s figure; the source of the 128 px frames' }),
  fam('traits-hi-made', 'made', 'public/sprites/traits/{eyewear,eyestyle}/{golden-glasses,golden-monocle,alien}/hi/*.png',
    { tool: ['tools/ui/make_collection_eyewear.py', 'tools/species_alien.py'], sources: 'assets/portrait-source/hemi-bros/*.png', draw: 'dom', loader: 'src/rendering/characterPortrait.js', px: 'frame 256x256' }),
  fam('traits-frames', 'made', 'public/sprites/traits/{hair,headwear,facialhair,eyewear,eyestyle}/*/{east,north,northeast,south,southwest}.png',
    { tool: ['tools/downscale_traits.py', 'tools/ui/make_collection_eyewear.py', 'tools/species_alien.py'], sources: '<piece>/hi/<dir>.png', draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', px: 'frame 128x128', note: 'a coloured piece draws look/heads' }),
  fam('traits-hairmasks', 'made', 'public/sprites/traits/headwear/*/hairmask/{east,north,northeast,south,southwest}.png',
    { tool: 'tools/make_hairmask.py', sources: 'public/sprites/traits/headwear/<id>/<dir>.png, the player\'s stand and jog sheets', draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', px: 'frame 128x128', note: 'v2.3.5562: drawn from their twins where colour numbers are drawn (traits-hairmasks-twins); these with ?hairmasks=0 or ?alphaclip' }),
  fam('traits-hairmasks-twins', 'made', 'public/sprites/traits/headwear/*/hairmask/*.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'frame 128x128', note: 'v2.3.5562, card P\'s backlog: the hats\' hair masks read from their 256-colour twins by default (exact: two colours); listed in src/data/p256Files.js; ?hairmasks=0' }),
  fam('traits-meta', 'data', 'public/sprites/traits/{hair,headwear,facialhair,eyewear,eyestyle}/*/meta.json',
    { tool: ['tools/import_headwear_green.py', 'tools/ui/make_collection_eyewear.py', 'tools/species_alien.py'], draw: 'data', loader: 'src/rendering/systems/entityRenderer.js' }),
  fam('traits-thumbs', 'supplied', 'public/sprites/traits/{hair,headwear,facialhair}/*/thumb.png',
    { draw: 'dom', loader: 'src/rendering/traitThumbs.js', note: 'cropped by tools/import_headwear_green.py from sheets not kept' }),
  fam('traits-thumbs-made', 'made', ['public/sprites/traits/{hair,headwear,facialhair,shirt}/*/thumb-sw.png', 'public/sprites/traits/{eyewear,eyestyle,species}/*/thumb*.png'],
    { tool: ['tools/ui/make-southwest-thumbs.mjs', 'tools/ui/slice_eyewear_thumbs.py', 'tools/ui/make_eyestyle_thumbs.py', 'tools/ui/make_species_thumbs.py'], sources: '<piece>/hi/southwest.png, assets/icons-source/sheet-eyewear-icons.png, the species\' frames', draw: 'dom', loader: 'src/rendering/traitThumbs.js' }),
  fam('traits-shirt-thumb', 'made', 'public/sprites/traits/shirt/*/thumb.png', { tool: 'unknown', draw: 'dom', loader: 'src/rendering/traitThumbs.js' }),
  fam('traits-shirt', 'supplied', 'public/sprites/traits/shirt/*/{east,north,northeast,south,southwest}.png',
    { draw: 'none', note: 'halved in place by tools/downscale_traits.py, no hi/ kept; the tee worn is gear/shirt/tshirt' }),
  fam('traits-shirt-fabric', 'supplied', 'public/sprites/traits/shirt/*/fabric.png',
    { draw: 'dom', loader: 'src/rendering/shirtFabric.js', px: '192x64', note: 'Three painted views of each outfit. The garment compositor samples them within the animated shirt silhouette.' }),
  fam('traits-shirt-meta', 'data', 'public/sprites/traits/shirt/*/meta.json', { tool: 'unknown', draw: 'none' }),
  fam('traits-nft', 'supplied', 'public/sprites/traits/nft/*/*.png',
    { draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', px: 'frame 256x256', note: 'loaded behind the loading screen; nothing reads the texture' }),
  fam('traits-nft-meta', 'data', 'public/sprites/traits/nft/*/meta.json', { tool: 'unknown', draw: 'data', loader: 'src/rendering/systems/entityRenderer.js' }),
  fam('species-monkey', 'supplied', 'public/sprites/traits/species/monkey/{east,north,northeast,south,southwest}.png',
    { draw: 'file', loader: 'src/rendering/traits/speciesArt.js', px: 'frame 256x256', note: 'imported from a sheet not kept' }),
  fam('species-alien', 'made', 'public/sprites/traits/species/alien/{east,north,northeast,south,southwest}.png',
    { tool: 'tools/species_alien.py', sources: 'public/sprites/traits/species/monkey/<dir>.png', draw: 'file', loader: 'src/rendering/traits/speciesArt.js', px: 'frame 256x256' }),
  fam('species-frames', 'made', 'public/sprites/traits/species/*/{*.fur,frames/*}.png',
    { tool: 'tools/species_frames.py', sources: 'public/sprites/traits/species/<id>/<dir>.png, tools/species-fixes/<id>.json', draw: 'file', loader: 'src/rendering/traits/speciesArt.js', px: 'frame 256x256' }),
  fam('species-meta', 'data', 'public/sprites/traits/species/*/meta.json',
    { tool: ['tools/species_frames.py', 'tools/species_alien.py'], sources: 'tools/species-fixes/<id>.json', draw: 'data', loader: 'src/rendering/traits/speciesArt.js' }),
  fam('cape', 'supplied', 'public/sprites/traits/cape/*/{east,north,northeast,south,southwest}.png',
    { draw: 'file', loader: 'src/rendering/capeSprites.js', px: 'frame 256x256', note: 'tools/import_cape_green.py from an AI sheet not kept' }),
  fam('cape-hood', 'made', 'public/sprites/traits/cape/*/hood/{east,south,southwest,hairmask-east,hairmask-south,hairmask-southwest}.png',
    { tool: 'tools/cape/split-cape-hood.py', sources: 'public/sprites/traits/cape/<id>/<dir>.png', draw: 'file', loader: 'src/rendering/capeSprites.js', px: 'frame 256x256', note: 'v2.3.5564: the hair masks drawn from their twins where colour numbers are drawn (cape-hood-twins), these with ?capehood=0 or ?alphaclip; the halves, pixel art drawn crisp, stay pictures' }),
  fam('cape-hood-twins', 'made', 'public/sprites/traits/cape/*/hood/hairmask-*.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'frame 256x256', note: 'v2.3.5564, card P\'s backlog: a cape hood\'s hair masks (exact) read from their twins by default, not the halves (drawn crisp); listed in src/data/p256Files.js; ?capehood=0' }),
  fam('cape-meta', 'data', 'public/sprites/traits/cape/*/meta.json', { tool: 'tools/import_cape_green.py', draw: 'none' }),

  /* ── townsfolk: public/sprites/npc/ ── */
  fam('npc-heads', 'made', 'public/sprites/npc/{bean,beastmaster-bro,benny,blacksmith-bro,cardsharp-bro,chef-blaze,deed-dave,farmer-bro,gavel-greg,glint,guildmaster-gary,lil-bro,mayor-bro,old-man-reel,postmaster-pete,sheriff-buck,shopkeeper-bro,slim,sterling,tourist-terry,woodworker-bro}-head.webp',
    { tool: 'tools/qa/nft_portraits.py', sources: 'assets/portrait-source/hemi-bros/*.png, src/data/npcLooks.js', draw: 'dom', loader: 'src/data/gameDisplay.js', px: 'picture 192x192' }),
  fam('npc-bakes', 'made', 'public/sprites/npc/{bean,beastmaster-bro,benny,blacksmith-bro,chef-blaze,deed-dave,farmer-bro,gavel-greg,glint,guildmaster-gary,mayor-bro,old-man-reel,postmaster-pete,sheriff-buck,slim,sterling,tourist-terry,woodworker-bro,*-walk-*}.webp',
    { tool: ['tools/qa/npc-looks.mjs', 'tools/qa/npc_looks_bake.py', 'tools/art/npc256.mjs'], sources: 'src/data/npcLooks.js and the player and trait sheets', draw: 'file', loader: 'src/rendering/npcSprites.js', px: 'cells 256x256', note: 'computers; phones draw townsfolk live (lookFolk.js)' }),
  fam('npc-storekeeper', 'supplied', 'public/sprites/npc/storekeeper-bro-idle.png',
    { draw: 'dom', loader: 'src/ui/panels/buildings/BuildingRoom.jsx', px: 'cells 362x724' }),
  fam('npc-retired', 'supplied', ['public/sprites/npc/storekeeper-bro{,-head}.webp', 'public/sprites/npc/{blacksmith-bro,mayor-bro,storekeeper-bro}.png'],
    { draw: 'none', note: 'townsfolk load the .webp bakes; mayor-bro.png is the art from before the hat fix' }),

  /* ── pets, shields, projectiles, gathering tools, weapons ── */
  fam('pets', 'made', 'public/sprites/pets/pet-sheet.png',
    { tool: 'tools/make_pet_sheet.py', sources: 'public/sprites/monsters/** walk strips', draw: 'file', loader: 'src/rendering/petSprites.js', px: 'art law', note: 'v2.3.5563: drawn from its twin where colour numbers are drawn (pets-twins); this with ?petsheet=0, and the portrait\'s <img>' }),
  fam('snowball-twin', 'made', 'public/sprites/monsters/snowman/snowball.p256.png',   /* v2.3.6970 (card LIT, PR 11) */
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'strip', loader: 'src/rendering/snowmanSprites.js', bundle: 'snowman', px: 'frame 36x36', note: 'the snowman\'s thrown ball read through the strip door and lit (308 colours cut to 256, moved 0.0005 OKLab); ?litfx=0 the full-colour picture, flat' }),
  fam('lit-pieces-twins', 'made', ['public/sprites/projectiles/arrow-pine.p256.png', 'public/icons/items/trap-box.p256.png'],   /* v2.3.6973 (card LIT, PR 14) */
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'art law', note: 'the bow\'s pine arrow (965 colours cut to 256, moved 0.0014 OKLab) and the box trap (252 colours, exact) read whole from their twins with their shapes while the world is lit (p256.js lit-pieces; the trap\'s numbers kept for its break); ?litfx=0 the pictures, flat' }),
  fam('pets-twins', 'made', 'public/sprites/pets/pet-sheet.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'art law', note: 'v2.3.5563, card P\'s backlog: the pet sheet read from its 256-colour twin by default (79k colours cut to 256, moved 0.021 OKLab); listed in src/data/p256Files.js; ?petsheet=0' }),
  /* v2.3.7121 (card LIT, PR 20): what he carries, lit on a phone: every carried weapon's picture and the shield's three views read whole from their twins with their shapes where the look program draws (p256.js `lit-kit`); the blades' cut from the softened blade */
  fam('lit-kit-twins', 'made', ['public/sprites/weapons/{swords,bows,staffs}/*.p256.png', 'public/sprites/shields/*.p256.png'],
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'art law', note: 'v2.3.7121: the sword\'s, the bamboo\'s, the greatswords\', the bows\', the staff\'s and the shield\'s pictures (238-9.8k colours cut to 256, moved at most 0.011 OKLab; four padded to a width of four); ?litfx=0 the full-colour pictures, flat; a computer keeps the pictures (the look set held)' }),
  fam('shields', 'made', 'public/sprites/shields/*.png',
    { not: 'public/sprites/shields/*.p256.png', tool: 'tools/gear/make-pine-wood.mjs', sources: 'tools/gear/src-art/shields/*.webp', draw: 'file', loader: 'src/rendering/shieldSprites.js' }),
  fam('weapons-wood', 'made', 'public/sprites/weapons/{bows,staffs}/*.png',
    { not: 'public/sprites/weapons/{bows,staffs}/*.p256.png', tool: 'tools/gear/make-pine-wood.mjs', sources: 'tools/gear/src-art/{bows,staffs}/*.webp', draw: 'file', loader: 'src/rendering/weaponSprites.js' }),
  fam('projectile-arrow', 'made', 'public/sprites/projectiles/arrow-pine.png',
    { tool: 'tools/gear/make-pine-arrow.mjs', sources: 'tools/gear/src-art/arrow-pine.png', draw: 'file', loader: ER }),
  fam('projectile-sheets', 'made', 'public/sprites/projectiles/{magic-bolt,magic-special,sword-slash}-v1.webp',
    { tool: ['tools/process_magic_bolt_sheet.py', 'tools/process_special_sheets.py'], sources: 'assets/icons-source/sheet-{magic-bolt,magic-special,sword-slash}.png', draw: 'file', loader: ER, px: 'frames 4 across' }),
  fam('projectile-sheets-twins', 'made', 'public/sprites/projectiles/{magic-bolt,magic-special,sword-slash}-v1.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'frames 4 across', note: 'v2.3.6222, card FX PR 3: the staff\'s bolt and special and the sword\'s slash read from their 256-colour twins by default (16k-51k colours cut to 256, moved 0.005-0.019 OKLab); listed in src/data/p256Files.js; ?p256=0' }),
  fam('projectile-arrow-special', 'made', 'public/sprites/projectiles/arrow-special-v1.webp',
    { tool: 'tools/process_special_sheets.py', sources: 'assets/icons-source/sheet-arrow-special.png', draw: 'none', note: 'the hot arrow is drawn instead' }),
  fam('tool-gestures', 'made', 'public/sprites/tools/{axe,pickaxe,reel}-gesture-v1.webp',
    { tool: 'tools/process_gesture_sheets.py', sources: 'assets/icons-source/sheet-gesture-{axe,pickaxe,reel}.png', draw: 'file', loader: ER, px: 'cells 256x256' }),
  fam('tool-pan-v1', 'made', 'public/sprites/tools/pan-gesture-v1.webp',
    { tool: 'tools/process_gesture_sheets.py', sources: 'assets/icons-source/sheet-gesture-pan.png', draw: 'none', note: 'replaced by pan-gesture-v2' }),
  fam('tool-pan', 'supplied', 'public/sprites/tools/pan-gesture-v2.webp',
    { draw: 'file', loader: ER, px: 'cells 256x256', note: 'tools/process_pan_food_sheet.py from an upload not kept' }),
  fam('weapons-sword-256', 'made', 'public/sprites/weapons/swords/*-256.webp',
    { tool: 'unknown', sources: 'public/sprites/weapons/swords/{Sword1,Bamboo}.webp', draw: 'file', loader: 'src/rendering/weaponSprites.js' }),
  fam('weapons-greatsword', 'supplied', 'public/sprites/weapons/swords/greatsword-*.webp',
    { draw: 'file', loader: 'src/rendering/weaponSprites.js', note: 'tools/import-metal-sword.mjs from uploads; widened in place by tools/art/widen_greatsword.py' }),
  fam('weapons-sword-originals', 'supplied', 'public/sprites/weapons/swords/{Sword1,Bamboo,steel-sword-east}.webp',
    { draw: 'none', note: 'the 1254 px originals of the -256 twins; steel-sword-east unreferenced' }),
  fam('weapons-handles', 'data', 'public/sprites/weapons/handles.json',
    { tool: ['public/tools/weapon-anchor.html', 'tools/import-metal-sword.mjs', 'tools/art/widen_greatsword.py'], draw: 'data', loader: 'src/rendering/playerAnchors.js' }),

  /* ── monsters: public/sprites/monsters/ (their strips load as you walk) ── */
  fam('monster-field', 'made', 'public/sprites/field/*.png',
    { tool: 'tools/art/field-pack.mjs', draw: 'strip', loader: 'src/rendering/paintedWild.js', bundle: 'field', px: 'frame 96x96', note: 'preview, one heading per page' }),
  fam('monster-puffer', 'made', 'public/sprites/field/volley-puffer-v1.webp',
    { tool: 'unknown', sources: 'Wreck Cove original Puffer, recoil, quill and impact paintings', draw: 'strip', loader: 'src/rendering/volleyPuffer.js', bundle: 'field', px: '864x768', note: '42 trimmed frames. The table in pufferFrames.js gives the bounds of each.' }),
  fam('monster-bestiary', 'made', 'public/sprites/bestiary/portraits.png',
    { tool: 'unknown', sources: 'Generated elemental portraits and native monster sprites', draw: 'dom', loader: 'src/ui/mobile/dash/Bestiary.jsx', px: 'frame 96x96', note: '33 portraits packed in field ID order on a six-column atlas. The guide selects one cell by CSS background position.' }),
  fam('monster-fire-goblin', 'made', 'public/sprites/monsters/fire-goblin/{attack-*,hit-*,walk-*,death}.png',
    { tool: 'unknown', draw: 'strip', loader: 'src/rendering/fireGoblinSprites.js', bundle: 'fireGoblin', px: 'frame 256x256', note: 'no cutter in the repository; put on 256 colours in place' }),
  fam('monster-skeleton', 'made', 'public/sprites/monsters/skeleton/{run-*,death}.png',
    { tool: 'unknown', draw: 'strip', loader: 'src/rendering/skeletonSprites.js', bundle: 'skeleton', px: 'frame 256x256', note: 'the owner\'s strips, put on 256 colours in place' }),
  fam('monster-mummy', 'made', 'public/sprites/monsters/mummy/*.png',
    { tool: 'unknown', draw: 'strip', loader: 'src/rendering/mummySprites.js', bundle: 'mummy', px: 'frame 256x256' }),
  fam('monster-snowman', 'made', 'public/sprites/monsters/{snowman/snowman-*,snowman-death,snowman-hit}.png',
    { tool: 'unknown', sources: 'assets/monster animations/snowman/*', draw: 'strip', loader: 'src/rendering/snowmanSprites.js', bundle: 'snowman', px: 'frame 128x128' }),
  fam('monster-water-frog', 'made', 'public/sprites/monsters/water-frog/*.png',
    { tool: 'tools/art/cut_water_frog.py', sources: 'assets/monster animations/water-frog/*', draw: 'strip', loader: 'src/rendering/waterFrogSprites.js', bundle: 'waterFrog', px: 'frame 256x256', note: 'cut, then tools/art/strip256.mjs --shared' }),
  fam('monster-rock-golem', 'made', 'public/sprites/monsters/rock-golem/{walk,death}.png',
    { tool: 'tools/art/cut_rock_golem.py', sources: 'assets/monster animations/rock-golem/rock-golem-sheet.png', draw: 'strip', loader: 'src/rendering/rockGolemSprites.js', bundle: 'rockGolem', px: 'frame 256x256', note: 'cut (sheet_rows.py), then strip256.mjs --shared' }),
  fam('monster-rotcap', 'made', 'public/sprites/monsters/rotcap/{walk,death}.png',
    { tool: 'tools/art/cut_rotcap.py', sources: 'assets/monster animations/rotcap/rotcap-sheet.png', draw: 'strip', loader: 'src/rendering/rotcapSprites.js', bundle: 'rotcap', px: 'frame 256x256', note: 'cut (sheet_rows.py), then strip256.mjs --shared' }),
  fam('monster-storm-eye', 'made', 'public/sprites/monsters/storm-eye/{views,death}.png',
    { tool: 'tools/art/cut_storm_eye.py', sources: 'assets/monster animations/storm-eye/storm-eye-sheet.png', draw: 'strip', loader: 'src/rendering/stormEyeSprites.js', bundle: 'stormEye', px: 'frame 256x256' }),
  fam('monster-stills', 'made', ['public/sprites/monsters/fire-goblin/{fireball,remnants}.png', 'public/sprites/monsters/skeleton/remnants.png', 'public/sprites/monsters/{snowman/snowball,snowman-remnants}.png'],
    { tool: 'unknown', draw: 'file', loader: 'src/rendering/zoneTextures.js', px: 'frame 256x256 (the snowman\'s 128)', note: 'one picture each (loadTracked: a file, freed with its bundle); snowball is frame 5 of snowman-attack-s' }),
  fam('monster-slime-rupture', 'made', 'public/sprites/monsters/slime-rupture-*.png',
    { tool: 'tools/art/slime-rupture.mjs', sources: 'procedural', draw: 'strip', loader: 'src/rendering/slimeSprites.js', bundle: 'slime', px: 'frame 256x256', note: 'Seven pressure poses and nine detonation poses, one shared indexed strip.' }),
  fam('monster-slime', 'made', 'public/sprites/monsters/slime-{idle,shoot,hit,death}-*.png',
    { tool: 'unknown', sources: 'assets/monster animations/slime-*', draw: 'strip', loader: 'src/rendering/slimeSprites.js', bundle: 'slime', px: 'frame 128x128', note: 'cut from videos; mended in place by tools/mend_slime_shine.py; v2.3.5256: a look of the walking loader (wheelMonsterArt.js), through the strip door as you come near, `?slimewalk=0` loaded at the start as before' }),
  fam('monster-slime-stills', 'made', 'public/sprites/monsters/slime-{projectile,remnants}-*.png',
    { tool: 'unknown', sources: 'assets/monster animations/slime-{projectile,remnants}.jpg', draw: 'file', loader: 'src/rendering/slimeSprites.js', px: 'frame 128x128', note: 'v2.3.5256: the splat and the orb, one picture each, kept for the game (other monsters\' remnants fall back to the splat)' }),
  fam('monster-codex', 'made', 'public/sprites/monsters/{rock-golem/codex-walk,rotcap/codex-walk,storm-eye/codex-idle}.png',
    { tool: ['tools/art/cut_rock_golem.py', 'tools/art/cut_rotcap.py', 'tools/art/cut_storm_eye.py'], sources: 'assets/monster animations/<kind>/<kind>-sheet.png', draw: 'dom', loader: 'src/ui/mobile/dash/CodexStage.jsx', px: 'cells 256x256' }),
  fam('monster-retired', 'made', ['public/sprites/monsters/fire-goblin/fire-goblin-*.png', 'public/sprites/monsters/snowman/impact.png'],
    { tool: 'unknown', draw: 'none', note: 'the fire goblin\'s 1254 px direction views (reduced in place) and the snowman\'s retired impact' }),

  /* ── effects: public/sprites/fx/, effects/, skills/ ── */
  fam('fx-imbued', 'supplied', 'public/sprites/fx/imbued/*.png',
    { draw: 'numbers', loader: 'src/rendering/elementAttackFx.js', bundle: 'weapon-matter', px: '320x176', note: 'v2.3.7151: translucent strokes, point, core and drifting spray per element. See PAINT_RECTS.' }),
  fam('fx-weapon-matter', 'supplied', 'public/sprites/fx/matter/*.png',
    { draw: 'numbers', loader: 'src/rendering/elementAttackFx.js', bundle: 'weapon-matter', px: '4 cells, 128x128', note: 'BroTown-Monsters, Matter. The ten weapon elements, read from their supplied 256-colour strips.' }),
  fam('fx-sheets-supplied', 'supplied', ['public/sprites/fx/{stun-stars-v1,whirl-vortex-v1}.png', 'public/sprites/effects/{grease,woodchips,rocks,splash}-burst-v1.webp'],
    { draw: 'none', px: 'cells 256x256', note: 'tools/import_fx_sheet.mjs, process_effect_sheets.py, import_rocks_burst.py from the owner\'s sheets, not kept; v2.3.5252: drawn from their twins (fx-sheets-twins), the originals only with ?fxsheets=0 or where pictures are not drawn as numbers (no WebGL2)' }),
  fam('fx-sheets-twins', 'made', ['public/sprites/fx/{stun-stars-v1,whirl-vortex-v1}.p256.png', 'public/sprites/effects/{grease,woodchips,rocks,splash}-burst-v1.p256.png'],
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: ['src/rendering/p256.js', 'src/rendering/gearSheets.js'], note: 'v2.3.5252, card P\'s backlog: the owner\'s effect sheets read from their 256-colour twins by default (?fxsheets=0 off); listed in src/data/p256Files.js' }),
  fam('fx-made', 'made', ['public/sprites/fx/{fire-trail-v1.png,portal-beam.webp,smith-anvil.webp,snow-footprints.webp}', 'public/sprites/effects/{arrow-blast-v1.webp,jet-stream-v1.png}'],
    { tool: ['tools/import_fire_trail.mjs', 'tools/import_portal_beam.py', 'tools/make_smith_anvil.py', 'unknown'], sources: 'assets/fx-source/{fire-trail-grid.png,portal-beam-source.jpg,snow-footprints-strip.png}, public/sprites/props/anvil.png, assets/icons-source/jet-stream-*.png', draw: 'none', note: 'the arrow blast\'s and the snowball burst\'s makers are not known; v2.3.5249: drawn from their twins (fx-made-twins), the originals only with ?fxmade=0 or where pictures are not drawn as numbers (no WebGL2); the snowball\'s burst drawn as it is (it loads in play: its twin would be read on the page)' }),
  fam('fx-snowball', 'made', 'public/sprites/effects/snowball-burst-v1.png',
    { tool: 'unknown', draw: 'file', loader: ER, note: 'the snowball\'s burst, drawn as it is (v2.3.5250, the gatekeeper\'s sitting 9): it loads in play, so not from its twin (fx-made\'s, 5249)' }),
  fam('fx-made-twins', 'made', ['public/sprites/fx/{fire-trail-v1,portal-beam,smith-anvil,snow-footprints}.p256.png', 'public/sprites/effects/{arrow-blast-v1,jet-stream-v1}.p256.png'],
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: ['src/rendering/p256.js', 'src/rendering/gearSheets.js'], note: 'v2.3.5249, card P\'s backlog: fx-made read from its 256-colour twins by default (?fxmade=0 off); listed in src/data/p256Files.js' }),
  fam('fx-coinflip', 'supplied', 'public/sprites/fx/coinflip-*.webp',
    { draw: 'dom', loader: 'src/ui/panels/AceFlipPanel.jsx', px: 'cells 128x192', note: 'tools/import_coin_flip.py from the owner\'s sheets, not kept' }),
  fam('fx-zonebanners', 'made', 'public/sprites/fx/zonebanner-*-v1.webp',
    { tool: 'tools/process_zone_banner_sheets.py', sources: 'docs/archive/triage-2026-09-17/assets/zonebanner-*-ornament.png', draw: 'dom', loader: 'src/ui/zoneBannerOverlay.js' }),
  fam('fx-levelup-strip', 'made', 'public/sprites/fx/levelup-burst-v1.webp',
    { tool: 'unknown', draw: 'none', note: 'a WebP of the owner\'s strip; warmed only where its numbers cannot be drawn or fail (?burstnumbers=0)' }),
  fam('fx-levelup-numbers', 'made', 'public/sprites/fx/levelup-burst-v1-f*.p256.png',
    { tool: 'tools/art/levelup-numbers.mjs', sources: 'public/sprites/fx/levelup-burst-v1.webp', draw: 'dom', loader: 'src/rendering/levelUpBurstNumbers.js', note: 'colour numbers held packed and opened on the reader\'s worker, turned into colours on a canvas in the page (not the atlas)' }),
  fam('p256-twins', 'made', ['public/sprites/{fx,effects,tools}/*.p256.png'],
    { not: ['public/sprites/fx/levelup-burst-*.p256.png', 'public/sprites/fx/{fire-trail-v1,portal-beam,smith-anvil,snow-footprints}.p256.png', 'public/sprites/effects/{arrow-blast-v1,jet-stream-v1}.p256.png', 'public/sprites/fx/{stun-stars-v1,whirl-vortex-v1}.p256.png', 'public/sprites/effects/{grease,woodchips,rocks,splash}-burst-v1.p256.png'], tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'none', note: 'read only with ?p256=1 (off: TRAPS §305); listed in src/data/p256Files.js' }),
  fam('skills-strips', 'made', 'public/sprites/skills/{chop,cook}-strip.webp',
    { tool: 'unknown', draw: 'file', loader: ER, note: 'the stand-ins\' drawn chop and cook; chop mended in place by tools/fill_chop_eyes.py' }),
  fam('skills-strips-made', 'made', 'public/sprites/skills/{chop-strip-legless,cook-strip-legless,firemaking-strip}.webp',
    { tool: ['tools/make_chop_legless.py', 'tools/build_cook_legless.mjs', 'tools/build_fire_clean.py'], sources: 'public/sprites/skills/{chop,cook}-strip.webp, assets/skill-anim-src/firemaking-strip-painted.webp', draw: 'file', loader: ER }),
  fam('skills-farm', 'made', 'public/sprites/skills/farm-*.png',
    { tool: 'tools/make_farm_anims.py', sources: 'tools/farm_anim_src/*.png', draw: 'file', loader: ER }),
  fam('skills-crowns', 'data', 'public/sprites/skills/crowns.json',
    { tool: 'tools/build_fire_8f.mjs', draw: 'data', loader: ER, note: 'its fire entry from the tool, the rest by hand' }),

  /* ── things in the world: ore, trees, props, the skateboard ── */
  fam('ore-tiers', 'made', 'public/sprites/ore/ore-*.png',
    { tool: 'tools/world/add-ore-art.mjs', sources: 'assets/prop-source/ore/ore.png', draw: 'file', loader: ER, px: 'art law' }),
  fam('tree-tiers', 'made', 'public/sprites/trees/wood-*.png',
    { tool: 'tools/world/add-tree-art.mjs', sources: 'assets/prop-source/trees/trees-{a,b}.png', draw: 'file', loader: ER, px: 'art law' }),
  fam('world-fish-spot', 'made', 'public/sprites/world/fish-spot-627.webp',
    { tool: 'unknown', sources: 'public/sprites/world/fish-spot.webp', draw: 'file', loader: 'src/rendering/systems/effectsRenderer.js', note: 'a sharp lanczos3 twin; v2.3.5565: drawn from its own twin where colour numbers are drawn (world-fish-spot-twins); this with ?fishspot=0' }),
  fam('world-fish-spot-twins', 'made', 'public/sprites/world/fish-spot-627.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'art law', note: 'v2.3.5565, card P\'s backlog: the pond under a fishing spot read from its 256-colour twin by default (32k colours cut to 256, moved 0.008 OKLab), padded to 628 px by one see-through column on its right (p256.js reads no twin needing padding); listed in src/data/p256Files.js; ?fishspot=0' }),
  fam('world-sprites-retired', 'made', ['public/sprites/trees/tree-{flame,frost,stone,storm,venom,water,wind,pine-940}.webp', 'public/sprites/world/{ore-vein-627,ore-vein-break}.webp', 'public/sprites/world/ore-vein-*-418.webp', 'public/sprites/{cook,fish,joystick,wood}/*.webp', 'public/sprite-preview-candidates/*.png'],
    { tool: ['unknown', 'tools/make_tier_art.py'], draw: 'none', note: 'unloaded twins and strips: elemental trees, ore veins, the cook, fish, axe and tree strips, the joystick\'s metal, a preview candidate' }),
  fam('world-originals', 'supplied', ['public/sprites/trees/tree-pine.webp', 'public/sprites/world/{fish-spot,ore-vein}.webp'],
    { draw: 'none', note: 'the 1254 px originals of the twins drawn' }),
  fam('tiles-retired', 'made', ['public/sprites/tiles/*.tmx', 'public/sprites/tiles/tileset-*.webp'],
    { tool: 'unknown', draw: 'none', note: 'Tiled maps and their tile sets; the game reads /maps, never /sprites/tiles' }),
  fam('props-town', 'made', ['public/sprites/props/frost-*.png', 'public/sprites/props/{bench,lamp-post,fence-banner,fountain}.webp', 'public/sprites/props/*-still.png'],
    { tool: ['tools/import-decor-art.mjs', 'tools/import_town_props.py', 'tools/import_fountain.py', 'tools/cut_prop_parts.py'], sources: 'assets/prop-source/{decor-frost/frost-*.png,town-props-sheet.png,fountain-sheet.png}, public/sprites/props/{forge,auction-house,bank,mayor-house}.png', draw: 'none', note: 'the old town\'s props: loaded only on the way to the retired town (?nospawn, ?wayback)' }),
  fam('props-buildings', 'supplied', 'public/sprites/props/{auction-house,bank,mayor-house}.png',
    { draw: 'none', note: 'tools/import-building-art.mjs from the owner\'s exports, not kept; the source of the -still pictures and the parts' }),
  fam('props-stalls', 'made', 'public/sprites/props/stall-*.png',
    { tool: ['tools/art/forge-stall-standin.py', 'tools/art/forge-stall.mjs'], sources: 'public/sprites/props/market-stall.png (the stand-in); the owner\'s forge stall picture (docs/plan/census/ART-forge-stall.md)', draw: 'file', loader: 'src/rendering/stallArt.js', px: 'art law', note: 'v2.3.7096: the stall town\'s own stalls (?stalltown only, card ART part 11): stand-ins until the owner\'s picture' }),
  fam('props-other', 'made', 'public/sprites/props/{forge,enchanter,market-stall,anvil}.png',
    { tool: 'unknown', draw: 'none', note: 'anvil.png is the source of fx/smith-anvil.webp, forge.png of forge-still' }),
  fam('props-parts', 'made', 'public/sprites/props/{prop-swing@2x,prop-flags}.png',
    { tool: 'tools/cut_prop_parts.py', sources: 'public/sprites/props/{forge,auction-house,bank,mayor-house}.png', draw: 'file', loader: 'src/rendering/worldLife.js', note: 'loaded every session behind the gate; drawn only on the old town\'s buildings' }),
  fam('ride', 'made', 'public/sprites/ride/*.png',
    { tool: 'tools/art/cut-skateboard.mjs', sources: 'assets/prop-source/skateboard/skateboard-views.png', draw: 'file', loader: 'src/rendering/rideFx.js', px: 'art law' }),
  fam('timingbar', 'supplied', 'public/sprites/timingbar/*.png', { draw: 'none', note: 'not loaded since v2.3.4800; the owner\'s file stays' }),

  /* ── the world: public/world/, public/maps/, the portrait atlas ── */
  fam('world-farm', 'supplied', 'public/world/farm/*.png',
    { not: 'public/world/farm/sale-sign.png', draw: 'wheel', loader: 'src/rendering/paletteLoad.js', bundle: 'a row a picture', px: 'art law', note: 'tools/world/add-farm-art.mjs from the owner\'s ChatGPT sheets, not kept; palette PNGs; the ripe crops also <img>' }),
  fam('world-farm-sale-sign', 'supplied', 'public/world/farm/sale-sign.png', { draw: 'none', px: 'art law', note: 'cut with the farm; never placed' }),
  fam('world-farm-manifest', 'data', 'public/world/farm/manifest.json',
    { tool: 'tools/world/add-farm-art.mjs', draw: 'none', note: 'the game reads src/data/farmArt.js, which the same tool writes' }),
  fam('world-ground', 'supplied', 'public/world/ground/*.png',
    { draw: 'wheel', loader: 'public/tools/world/core/ground-worker.js', bundle: 'a row a ground piece', px: 'art law (a 1024 px swatch is 512 game px)', note: 'the Ground Studio\'s download (tools/world/add-ground-pictures.mjs), the owner\'s swatches kept only in the studio; the -A floors also load as pictures in dungeons' }),
  /* v2.3.7540: the approved digitally painted land and rooted material contact art. */
  fam('world-ground-painted', 'made', 'public/material-preview/world/ground/*.png',
    { tool: 'unknown', sources: 'public/world/ground/*.png (native dimensions retained)', draw: 'wheel', loader: 'public/tools/world/core/ground-worker.js', bundle: 'a row a ground piece', px: 'art law', note: 'Digitally painted and re-indexed land and border swatches; original water and hub unchanged' }),
  fam('world-objects-painted', 'made', 'public/material-preview/world/objects/*.png',
    { tool: 'unknown', sources: 'public/world/objects/*.png', draw: 'wheel', loader: 'src/rendering/wheelObjects.js', bundle: 'a row a page', px: 'art law', note: 'Shape-preserving digital paint; exact original alpha and sheet geometry' }),
  fam('world-objects-contact', 'made', 'public/material-hybrid/world/objects/*.png',
    { tool: 'unknown', sources: 'public/material-preview/world/objects/*.png', draw: 'wheel', loader: 'src/rendering/wheelObjects.js', bundle: 'a row a page', px: 'art law', note: 'Existing native primary page with contacts and visual dressing fitted only in spare cells; no extra texture' }),
  fam('world-objects-contact-data', 'data', 'public/material-hybrid/world/objects/*.json',
    { tool: 'unknown', sources: 'public/world/objects/*.json', draw: 'data', loader: 'src/rendering/wheelObjects.js', note: 'Original frame rectangles with additional noncolliding spare-cell visual contact frames' }),
  fam('world-ground-manifest', 'data', 'public/world/ground/manifest.json',
    { tool: 'tools/world/add-ground-pictures.mjs', draw: 'data', loader: 'public/tools/world/core/ground-worker.js' }),
  fam('world-objects', 'made', 'public/world/objects/*.png',
    { tool: 'tools/world/repack-objects.mjs', sources: 'public/world/objects/* and the Object Studio\'s download', draw: 'wheel', loader: 'src/rendering/wheelObjects.js', bundle: 'a row a page', px: 'art law' }),
  fam('world-objects-data', 'data', ['public/world/objects/*-*.json', 'public/world/objects/manifest.json'],
    { tool: 'tools/world/repack-objects.mjs', draw: 'data', loader: 'src/rendering/wheelObjects.js', note: 'each page\'s frames, and which object is on which page' }),
  fam('world-shapes', 'made', 'public/world/shapes/*.png',   /* v2.3.6960 (card LIT): each picture's height, for lit 2D */
    { tool: 'tools/art/shape-bake.mjs', sources: 'public/world/objects/*.png, public/sprites/trees/wood-*.png, public/sprites/ore/ore-*.png', draw: 'wheel', loader: 'src/rendering/png8Worker.js', bundle: 'laid under its picture\'s own rows (litLayout.js)', px: 'a quarter of its picture each way', note: 'grey palette PNGs: a colour\'s number is a height; none fetched with ?lit=0' }),
  fam('world-shapes-monsters', 'made', ['public/world/shapes/monsters/*.png', 'public/world/shapes/monsters/*/*.png'],   /* v2.3.6961 (card LIT, PR 2): each monster strip's height, a frame at a time */
    { tool: 'tools/art/shape-bake.mjs', sources: 'public/sprites/monsters/**.png (the square-framed 256-colour strips)', draw: 'wheel', loader: 'src/rendering/png8Worker.js', bundle: 'packed with its strip\'s frames and laid under its rows (litLayout.js packShape)', px: 'a quarter of its strip each way', note: 'grey palette PNGs: a colour\'s number is a height; read beside the strip as it loads, none fetched with ?lit=0' }),
  fam('world-shapes-look', 'made', 'public/world/shapes/look/*.png',   /* v2.3.6962 (card LIT, PR 3): each look set's heights, a sheet after another */
    { tool: 'tools/art/shape-bake.mjs', sources: 'public/sprites/look/**/roles.json and their sheets', draw: 'data', loader: 'src/rendering/png8Worker.js', bundle: 'one file a look set, each sheet\'s shape laid in rows of its own texture (lookUnpack.js lookShapeBand)', px: 'a quarter of each sheet\'s display texels each way, 1024 bytes a row', note: 'grey palette PNGs: a colour\'s number is a height; read on the reader\'s worker behind the loading screen, none fetched with ?lit=0' }),
  fam('world-shapes-whole', 'made', ['public/world/shapes/pets/*.png', 'public/world/shapes/fx/*.png', 'public/world/shapes/kit/*.png'],   /* v2.3.7121: + the carried kit's (card LIT, PR 20) */   /* v2.3.6969 (card LIT, PR 10): the pet sheet's and the smith's anvil's heights */
    { tool: 'tools/art/shape-bake.mjs', sources: 'public/sprites/pets/pet-sheet.p256.png, public/sprites/fx/smith-anvil.p256.png', draw: 'wheel', loader: 'src/rendering/png8Worker.js', bundle: 'laid under its 256-colour twin read whole (p256.js litWholeShapeUrl, litLayout.js packShape)', px: 'a quarter of its picture each way', note: 'grey palette PNGs: a colour\'s number is a height; read beside the twin, none fetched with ?lit=0, ?litpets=0 or ?litfx=0' }),
  fam('world-interiors', 'supplied', 'public/world/interiors/*.webp',
    { draw: 'dom', loader: 'src/ui/panels/buildings/BuildingRoom.jsx', px: 'picture 1152x768', note: 'tools/ui/make-room-pictures.py from the owner\'s ChatGPT pictures, not kept' }),
  fam('world-dungeons', 'made', 'public/world/dungeons/*.png',
    { tool: 'tools/world/add-dungeon-art.mjs', sources: 'assets/prop-source/dungeons/*.png', draw: 'file', loader: 'src/game/dungeonArt.js', px: 'art law', note: 'palette PNGs loaded as pictures (paletteLoad.js reads the farm only)' }),
  fam('world-arena', 'made', 'public/world/arena/*.png',
    { tool: 'tools/world/add-arena-art.mjs', sources: 'assets/prop-source/arena/*.png', draw: 'none', px: 'art law', note: 'listed in src/data/arenaArt.js, which nothing imports' }),
  fam('wheel-placed', 'data', 'public/world/placed5/{objects.bin,lands.png}',
    { tool: 'tools/world/bake-wheel-world.mjs', sources: 'public/tools/world/plan.js, public/tools/world/core/*, public/tools/objects/catalog.js', draw: 'data', loader: 'public/tools/world/core/ground-worker.js', note: 'the live long Wheel\'s placed objects; lands.png\'s red is a land\'s number' }),
  fam('wheel-overview', 'made', 'public/world/placed5/overview.png',
    { tool: 'tools/world/bake-wheel-world.mjs', sources: 'public/tools/world/plan.js, public/tools/world/core/*', draw: 'wheel', loader: 'src/rendering/wheelGround.js', px: 'picture 454x454', note: 'the underlay and the minimap' }),
  fam('wheel-detail', 'made', 'public/world/placed5/detail/*.png',
    { tool: 'tools/world/bake-wheel-world.mjs', sources: 'public/tools/world/plan.js, src/data/wheelLands.js', draw: 'dom', loader: 'src/ui/worldMapDetail.js', px: 'tile 256x256', note: 'the world map zoomed in' }),
  fam('wheel-short', 'made', ['public/world/placed/{objects.bin,lands.png}', 'public/world/placed/overview.png'],
    { tool: 'tools/world/bake-wheel-world.mjs', sources: 'public/tools/world/plan.js (the short Wheel)', draw: 'none', note: 'read only with the live flag wheel5x off; the previews' }),
  fam('maps-farm', 'made', 'public/maps/farm_v2.png',
    { tool: 'tools/world/bake_farm_ground.py', sources: 'public/world/ground/{commons-A,commons-B,town-yard-A,street-A}.png, src/data/farmLayout.js', draw: 'wheel', loader: 'src/rendering/paletteLoad.js', bundle: 'its own row', px: 'art law', note: 'read in place of farm_v2.webp where colour numbers are drawn' }),
  fam('maps-farm-webp', 'made', 'public/maps/farm_v2.webp',
    { tool: 'tools/world/bake_farm_ground.py', sources: 'as farm_v2.png', draw: 'none', note: 'fetched only where colour numbers cannot be drawn' }),
  fam('maps-retired', 'made', ['public/maps/{town_v17,town_v16,worldview_v4,worldview_v2,meadow_v6,farm_v1}.webp', 'public/maps/{town_v17,town_v16,farm_v1}.walk.json'],
    { tool: ['tools/maps/build-town-v17.mjs', 'tools/maps/build-town-v16.mjs', 'tools/maps/build_worldview_v4.py', 'tools/mask-to-walkable.mjs', 'unknown'], sources: 'tools/maps/src-art/*, assets/map-source/worldview-v4-source.png', draw: 'none', note: 'the old maps: town_v17 only with ?nospawn, ?wayback or a failed trip to the Wheel; tools read some' }),
  fam('portrait-atlas', 'data', 'public/portrait/hemi-bros-atlas.png',
    { tool: 'tools/portrait/make-hemi-atlas.mjs', sources: 'assets/portrait-source/hemi-bros/*.png', draw: 'none', note: 'read as colour numbers (hemiBust.js, png8Decode.js) only with ?hemiface=1' }),
  fam('minigame-mining', 'supplied', 'public/minigames/mining/*.mp4', { draw: 'none', note: 'AI clips; extract-success.mp4 is the source of a mining sound' }),
  fam('minigame-mining-pictures', 'made', 'public/minigames/mining/*.webp', { tool: 'unknown', draw: 'none' }),
  /* v2.3.7220 (card LDB): the owner's clip, its caption and bar baked in, is
     kept as -baked for ?loadbar=0; the loading screen plays it with those
     painted out (ffmpeg, docs/specs/load-bar.md) and draws its own bar */
  fam('intro-clip-baked', 'supplied', 'public/intro/loading-ashore-baked.mp4', { draw: 'dom', loader: 'src/ui/IntroVideo.jsx', note: 'the loading screen\'s clip with its baked bar: ?loadbar=0' }),
  fam('intro-poster-baked', 'made', 'public/intro/loading-ashore-baked-poster.webp',
    { tool: 'unknown', sources: 'public/intro/loading-ashore-baked.mp4', draw: 'dom', loader: 'src/ui/IntroVideo.jsx' }),
  fam('intro-clip', 'made', 'public/intro/loading-ashore.mp4',
    { tool: 'ffmpeg (docs/specs/load-bar.md)', sources: 'public/intro/loading-ashore-baked.mp4', draw: 'dom', loader: 'src/ui/IntroVideo.jsx', note: 'the loading screen\'s clip, its baked caption and bar painted out' }),
  fam('intro-poster', 'made', 'public/intro/loading-ashore-poster.webp',
    { tool: 'ffmpeg (docs/specs/load-bar.md)', sources: 'public/intro/loading-ashore.mp4', draw: 'dom', loader: 'src/ui/IntroVideo.jsx' }),
  fam('intro-retired', 'supplied', 'public/intro/{loading-reef,mayor-welcome}.mp4', { draw: 'none', note: 'MayorGreeting.jsx is unreachable' }),
  fam('intro-retired-poster', 'made', 'public/intro/mayor-welcome-poster.jpg', { tool: 'unknown', sources: 'public/intro/mayor-welcome.mp4', draw: 'none' }),

  /* ── sound: public/audio/, public/sfx/ (the door re-encodes no sound: a
     sound is folded to one channel as it is decoded, soundFold.js) ── */
  fam('music', 'made', 'public/audio/music/{desert,farm,fire,forest,frost,login-theme,minigame,murky,rock,skirmish,village,water}.mp3',
    { tool: 'tools/audio/encode_music.mjs', sources: 'assets/music-source/2026-10-26/*.mp3, assets/music-source/2026-10-27/Homestead Morning.mp3, docs/archive/triage-2026-09-17/music/Select_Your_Hero.mp3', draw: 'music', loader: GD, note: 'streamed by the music deck, never decoded whole' }),
  fam('music-dance', 'made', 'public/audio/music/dance-beat.mp3',
    { tool: 'tools/audio/cut_owner_sounds.py', sources: 'assets/sfx-source/emote/prdbyd-club-beat-120-bmin-294045.mp3', draw: 'music', loader: GD }),
  fam('music-retired', 'made', 'public/audio/music/world.mp3',
    { tool: 'tools/audio/encode_music.mjs', sources: 'docs/archive/triage-2026-09-17/music/Worldview.mp3', draw: 'none', note: 'named only by the closed World View\'s ZONE_MUSIC row' }),
  fam('ambient-loops', 'made', 'public/audio/ambient/{fire-crackle,forest,lava,sea-surf,skate-roll,town-crowd}.mp3',
    { tool: 'tools/audio/cut_owner_sounds.py', sources: 'assets/sfx-source/world/*.mp3, assets/sfx-source/2026-10-29/freesound_community-drive-over-border-82185.mp3', draw: 'sfx', loader: GD, note: 'decoded whole at 24 kHz (BT_AUDIO.loadSample), not streamed: ambientBeds.js, startZoneAmbient, rideSound.js' }),
  fam('ambient-wind', 'supplied', 'public/audio/ambient/wind-dunes.mp3', { draw: 'sfx', loader: GD, note: 'the owner\'s upload kept whole' }),
  fam('sfx-older', 'made', 'public/audio/{skeleton-death,slime-death-v2,snowman-death,tree-fall,wood-chop,slime-idle}.mp3',
    { tool: 'unknown', draw: 'sfx', loader: GD, note: 'slime-idle is decoded by src/game/slimeAudio.js, the rest are SFX_MANIFEST rows' }),
  fam('sfx-m4a-twins', 'made', 'public/sfx/{bow/{arrow-fly,arrow-hit,bow-pullback},fishing/{fish-on-hook,lure-drop,reeling},magic/{magic-cast,magic-hit,magic-hit2},monster/{Monster death-bony,monster-hit,slime-projectile-hit,snowman-hit},shield/shield-block,sword/{bamboo-swing,sword-hit,sword-hit2,sword-hit3,sword-swing}}.mp3',
    { tool: 'unknown', sources: 'beside (the .m4a of the same name)', draw: 'sfx', loader: GD, note: 'v2.3.1610\'s 96 kbps re-encodes; their tool is not committed' }),
  fam('sfx-owner-cuts', 'made', ['public/sfx/{craft/*,emote/*,farm/*,npc/*,player/*,world/*,ui/{bag-close,chat-pop,chime,denied,points-spent},monster/{boss-roar,explosion},loot/coins}.mp3', 'public/sfx/monster/noise-*.mp3', 'public/sfx/voice/*.mp3'],
    { tool: ['tools/audio/cut_owner_sounds.py', 'tools/audio/cut_monster_noises.py', 'tools/audio/cut_sprint_voice.py'], sources: 'assets/sfx-source/**', draw: 'sfx', loader: GD }),
  fam('sfx-footsteps', 'supplied', 'public/sfx/footstep/step-*.mp3',
    { draw: 'sfx', loader: GD, note: 'tools/audio/cut_footsteps.py from Freesound WAVs not kept (CREDITS.md); the Wheel\'s ground steps (loadGroundSteps)' }),
  fam('sfx-footstep-clips', 'data', 'public/sfx/footstep/clips.json',
    { tool: 'tools/audio/cut_footsteps.py', draw: 'none', note: 'read by the Ground Studio; the game reads src/data/footstepClips.js' }),
  fam('sfx-hand-cuts', 'made', 'public/sfx/{loot/daily-*,mining/ore-crack,footstep/footstep-v2}.mp3',
    { tool: 'unknown', sources: 'assets/sfx-source/2026-11-05/*, public/minigames/mining/extract-success.mp4', draw: 'sfx', loader: GD, note: 'cut by hand with ffmpeg, no committed tool' }),
  fam('sfx-puffer', 'made', 'public/sfx/monster/puffer-{draw,release}.mp3',
    { tool: 'unknown', sources: 'Original Wreck Cove inhale and release sounds', draw: 'sfx', loader: 'src/networking/monsterMoveEvents.js', note: 'Loaded in earshot of a Volley Puffer.' }),
  fam('sfx-supplied', 'supplied', 'public/sfx/{cooking/*,fishing/{catch-splash,fish-reel,river-water},footstep/footstep-v3,levelup/*,loot/{coin-flip,coin-pickup,flip-lose,flip-win},magic/whirlwind,mining/mine-strike,monster/armor-hit-*,quest/*,shield/shield-bash,sword/{special-swipe,swing-*},ui/{click,close,equip},woodcutting/*}.mp3',
    { draw: 'sfx', loader: GD, note: 'the owner\'s uploads, some cut at mp3 frames (tools/trim_mp3.py, tools/trim_mp3_tail.mjs, lossless)' }),

  /* ── icons: public/icons/ ── */
  fam('icons-achievements', 'made', 'public/icons/achievements/*.webp',
    { tool: 'tools/ui/cut-achievement-badges.py', sources: 'assets/icons-source/achievements-2026-10-19/badges-sheet-{1,2}.png', draw: 'dom', loader: 'src/data/achievements.js' }),
  fam('icons-app', 'supplied', 'public/icons/app/*.png',
    { draw: 'dom', loader: 'src/index.html', note: 'the install and tab icons; tools/dev/make-app-icons.mjs from a master not kept' }),
  fam('icons-bag', 'made', 'public/icons/bag/{bag-all,bag-armor,bag-crafting,bag-weapons,slot-*}.webp',
    { tool: 'tools/process_magenta_sheet.py', sources: 'assets/icons-source/sheet-bag.png', draw: 'dom', loader: 'src/ui/mobile/dash/bagFilterBus.js' }),
  fam('icons-bag-unwired', 'made', 'public/icons/bag/{bag-compare,bag-equipped,bag-new-item,bag-recent,bag-sort}.webp',
    { tool: 'tools/process_magenta_sheet.py', sources: 'assets/icons-source/sheet-bag.png', draw: 'none' }),
  fam('icons-board', 'made', 'public/icons/board/*.png',
    { tool: 'tools/ui/bake-board-icons.py', sources: 'public/sprites/monsters/*, public/world/arena/gate.png', draw: 'dom', loader: 'src/data/townBoard.js' }),
  fam('icons-coins', 'made', 'public/icons/coins/*.png',
    { tool: 'unknown', sources: 'assets/icons-source/owner-2026-11-04/', draw: 'file', loader: 'src/rendering/coinPileArt.js', note: 'tools/ui/add-coin-art.mjs made an older set: re-running it restores the old art' }),
  fam('icons-old-folders', 'made', 'public/icons/{cook,fish,monsters,ore,tools,wood}/*.webp',
    { tool: 'unknown', draw: 'none', note: 'the per-kind folders before icons/items' }),
  fam('icons-owner', 'made', 'public/{icons/items/{bar-*,cooked-minnow,fish-minnow,garden-stew,seed-strawberry,seed-wheat,wood-*,woodcutting-axe}.webp,icons/bag/bag-potions.webp,icons/ui/{equip-bow,evt-duel,soc-close,panel-self,panel-leaderboard,panel-stats,journey,panel-encyclopedia,nav-friends,panel-account,panel-settings,panel-feedback,buff-cursed,buff-bleed,buff-xp,buff-speed,chat-emotes,tab-forge,bldg-bank,evt-mail,bldg-tavern,arena-helmet,bldg-auction-gavel,jackpot-sack,journey-map,party-crown,party-pin,pet-house,pets-paw,prize-wheel,smith-hammer,trade-handshake,hero/rec-gold}.webp,icons/ui/stat/{dodge,elem,eres,hp,luck,mana,move,special,stam}.png,ui/banners/land-*.webp,ui/controls/{abil-burst,abil-burst-grey,abil-special,abil-special-grey,abil-special-sword,abil-special-sword-grey,abil-special-bow,abil-special-bow-grey,abil-block,abil-block-grey,door,sleep,farm-*}.webp}',
    { tool: 'tools/ui/cut-owner-icons.py', sources: 'assets/icons-source/owner-2026-10-19/*.png (tools/ui/owner-picks-card11.json)', draw: 'dom', loader: 'src/ui/', note: 'hash-pinned (tools/ui/owner-picks-card11.sha256); some also copied onto canvases (nodeLabels.js, farmWorld.js)' }),
  fam('icons-owner-world', 'made', ['public/icons/items/ore-titanium.webp', 'public/{icons/ui/{party-member,threat-skull}.webp,ui/quest/{pin-offer,pin-ready,pin-waiting-grey}.webp}'],
    { tool: 'tools/ui/cut-owner-icons.py', sources: 'assets/icons-source/owner-2026-10-19/*.png', draw: 'file', loader: ['src/rendering/systems/effectsRenderer.js', 'src/rendering/systems/entityRenderer.js'], note: 'drawn in the world: an ore tier\'s icon, the small marks, the quest pins' }),
  fam('icons-owner-unwired', 'made', 'public/{icons/ui/bldg-exchange,icons/popups/gold,ui/controls/{abil-jump,abil-jump-grey,talk},ui/quest/pin-waiting,ui/welcome/cc/cc-none}.webp',
    { tool: 'tools/ui/cut-owner-icons.py', sources: 'assets/icons-source/owner-2026-10-19/*.png', draw: 'none' }),
  fam('icons-owner-items', 'made', ['public/icons/items/ore-copper.webp', 'public/icons/items/mining-pickaxe.webp'],
    { tool: 'tools/ui/cut-owner-items.py', sources: 'assets/icons-source/owner-2026-10-22/copper-ore-and-pickaxe.png', draw: 'file', loader: ER, note: 'ore-copper is the ore\'s icon in the world; the pickaxe is in the bag only' }),
  fam('icons-items-world', 'made', ['public/icons/{items/{ore-black-steel,ore-iron,ore-obsidian,trap-box},shards/*}.webp', 'public/icons/popups/{arrow,dice,heart-256,spell,sword,xp}.webp'],
    { tool: 'unknown', sources: 'assets/icons-source/owner-2026-11-04/', draw: 'file', loader: ER, note: 'ore tiers, the trap, the shards, the hit popups (_fxLoad); icons/shards are byte for byte icons/items/shard_*; v2.3.5250: 14 of the 19 drawn from their twins (icons-world-twins, ?worldicons=0 the pictures), the trap\'s box (its pieces are cut from its pixels) and the arrow, dice, spell and xp popups as they are' }),
  fam('icons-world-twins', 'made', ['public/icons/items/{ore-iron,ore-black-steel,ore-obsidian}.p256.png', 'public/icons/shards/shard_*.p256.png', 'public/icons/popups/{heart-256,sword}.p256.png'],
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', note: 'v2.3.5250, card P\'s backlog: the world\'s icons read from their 256-colour twins by default; listed in src/data/p256Files.js' }),
  fam('smith-shields', 'made', 'public/ui/gear/metal-shields.webp',
    { tool: 'tools/gear/make-shields.mjs', sources: 'tools/gear/src-art/metal-shields.webp', draw: 'file', loader: 'src/rendering/metalShield.js', note: '19 metal tiers, front, three-quarter and profile' }),
  fam('smith-shield-icons', 'made', 'public/icons/items/shield-*.webp',
    { tool: 'tools/gear/make-shields.mjs', sources: 'tools/gear/src-art/metal-shields.webp', draw: 'dom', loader: 'src/rendering/metalShield.js' }),
  fam('icons-items', 'made', 'public/icons/{items/{amulet,bow,burnt-dust,cape-crimson,chest-plate*,cloth-shirt,compost,cooked-{clownfish,pike,salmon,trout},crop-*,daily-chest,essence-*,firebloom-tea,fish-{clownfish,pike,salmon,trout},fishing-pole,golden-ticket,great-sword*,greaves*,hardened-*,herb-bread,potion-*,pumpkin-pie,remnants-*,root-stew,seed-{cabbage,carrot,cloudpetal,corn,dewmelon,firebloom,frostberry,gloomcap,heartroot,potato,pumpkin,rock-vine,thunder-pepper,tomato},shard_*,shield,staff,sword*},bag/equip-*}.webp',
    { tool: 'unknown', sources: 'assets/icons-source/owner-2026-11-04/', draw: 'dom', loader: 'src/ui/mobile/dash/InventoryPanel.jsx', note: 'the bag\'s 128 px icons (v2.3.4222, no cutter committed); copies onto canvases in the world (lootIcons.js, dropIcons.js)' }),
  fam('icons-small', 'made', 'public/{icons/ui/{buff-damage,buff-mana,buff-regen,buff-resist,chat-area,chat-party,chat-whisper,party-down},ui/controls/{abil-bash,abil-bash-grey,abil-whirl,abil-whirl-grey,abil-special-staff,abil-special-staff-grey}}.webp',
    { tool: 'tools/ui/cut-small-icons.py', sources: 'assets/icons-source/sheet-small-{1-party,2-abilities,4-buffs,5-specials}.png', draw: 'dom', loader: 'src/data/smallIcons.js' }),
  fam('icons-small-world', 'made', ['public/icons/ui/npc-talk.webp', 'public/icons/popups/defense-up.webp'],
    { tool: 'tools/ui/cut-small-icons.py', sources: 'assets/icons-source/sheet-small-1-party.png', draw: 'file', loader: ['src/rendering/systems/entityRenderer.js', 'src/rendering/systems/effectsRenderer.js'] }),
  fam('icons-small-unwired', 'made', 'public/icons/ui/{party-leader,party-away}.webp',
    { tool: 'tools/ui/cut-small-icons.py', sources: 'assets/icons-source/sheet-small-1-party.png', draw: 'none' }),
  fam('icons-ui-unknown', 'made', 'public/{icons/ui/{clan,map,nav-lifeskills,hero/hp-heart},icons/popups/shield-defense}.webp',
    { tool: 'unknown', draw: 'dom', loader: 'src/ui/' }),
  fam('icons-ui-unwired', 'made', 'public/icons/{ui/{bag-bg,bag,bar-xp,bldg-auctionhouse,charge-gauge-v1,codex,dashboard-mockup,feedback,friends,guild,leaderboard,more,playercard,profile,settings,skills,stats},popups/{energy,heart,heart-white}}.webp',
    { tool: 'unknown', draw: 'none', note: 'heart.webp is named only by combatHelpers.js BUILD_ICONS, which nothing imports' }),
  fam('icons-shards-png', 'made', 'public/icons/shards/*.png',
    { not: 'public/icons/shards/*.p256.png', tool: 'tools/shards/build_shards.py', draw: 'none', note: 'the placeholder hexagons (v2.3.5250: not the shards\' 256-colour twins, icons-world-twins)' }),
  fam('icons-sheets', 'made', 'public/icons/ui/{nav-inventory,nav-codex,nav-journey,nav-map,nav-more,panel-skills,panel-guild,panel-clan,panel-chat,panel-loadout,panel-quests,panel-shop,skill-*,combat-*,stat-*,cur-*,bldg-cook,bldg-enchant,bldg-farm,bldg-forge,bldg-gamble,bldg-gemcut,bldg-townhall,bldg-woodwork,evt-trade,evt-party,evt-threat,evt-dungeon,evt-sponsorship}.webp',
    { tool: 'tools/process_icon_sheets.py', sources: 'assets/icons-source/sheet-{a,b,c,d,e,g,h,i}.png', draw: 'dom', loader: 'src/ui/', note: 'cur-gold de-fringed in place (tools/defringe_matte_sweep.py); copies onto canvases (lootIcons.js, wheelBuildingIcons.js)' }),
  fam('icons-sheets-unwired', 'made', 'public/icons/ui/{panel-controls,panel-weapons,spare-rope,spare-lantern,status-*,evt-war,evt-pets}.webp',
    { tool: 'tools/process_icon_sheets.py', sources: 'assets/icons-source/sheet-{b,c,g,i}.png', draw: 'none' }),
  fam('icons-elements', 'made', ['public/icons/ui/elem-{flame,frost,water,venom,flora,stone,storm,wind}.webp', 'public/icons/ui/elem-*-64.webp'],
    { tool: ['tools/ui/cut-element-sheet.mjs', 'tools/ui/make-elem-small.py'], sources: 'assets/icons-source/owner-2026-11-02/element-icons-sheet.png', draw: 'file', loader: ['src/rendering/systems/effectsRenderer.js', 'src/rendering/systems/entityRenderer.js'], note: 'the hits\' element marks and the name plates\' 64 px; also <img> in the codex and the dailies' }),
  fam('icons-elements-twins', 'made', 'public/icons/ui/elem-{flame,frost,water,venom,flora,stone,storm,wind}.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', note: 'v2.3.5258, card P\'s backlog: the element marks after a hit\'s number read from their 256-colour twins by default (exact: on 256 colours already); listed in src/data/p256Files.js; ?elemicons=0' }),
  fam('icons-elements-gems', 'made', 'public/icons/ui/elem-{dark,light}.webp',
    { tool: 'tools/ui/cut-element-sheet.mjs', sources: 'assets/icons-source/owner-2026-11-02/element-icons-sheet.png', draw: 'dom', loader: 'src/data/gems.js' }),
  fam('icons-hero', 'made', ['public/icons/ui/hero/{hp,stamina,mana,xp,melee,bow,magic,vitality,defense,endurance,damage,dps,move-speed}.webp', 'public/icons/ui/hero/{rec-deaths,rec-duels,rec-kills,rec-xp,rec-zone,tab-overview}.webp'],
    { tool: ['tools/process_hero_stats_sheet.py', 'tools/process_hero_records_sheet.py'], sources: 'assets/icons-source/sheet-hero-{stats,records,tabs}.png', draw: 'dom', loader: 'src/ui/' }),
  fam('icons-hero-crit', 'made', 'public/icons/ui/hero/crit.webp',
    { tool: 'tools/process_hero_stats_sheet.py', sources: 'assets/icons-source/sheet-hero-stats.png', draw: 'file', loader: ER, note: 'the crit popup' }),
  fam('icons-hero-unwired', 'made', 'public/icons/ui/hero/{damage-reduction,dodge,tab-build,tab-records}.webp',
    { tool: ['tools/process_hero_stats_sheet.py', 'tools/process_hero_records_sheet.py'], sources: 'assets/icons-source/sheet-hero-{stats,tabs}.png', draw: 'none' }),
  fam('icons-t2', 'made', 'public/icons/ui/t2/*.webp',
    { tool: 'tools/process_t2_icons_sheet.py', sources: 'assets/icons-source/sheet-t2-builds.png', draw: 'dom', loader: 'src/ui/mobile/dash/T2Panel.jsx' }),
  fam('icons-cut-from-uploads', 'supplied', ['public/icons/ui/stat/{aspd,def,dmg,range}.png', 'public/icons/ui/badge/w?.png'],
    { draw: 'dom', loader: 'src/ui/', note: 'tools/slice_stat_glyphs.mjs, tools/slice_badge_sheet.mjs from the owner\'s sheets, not kept' }),
  fam('icons-badge-retired', 'supplied', 'public/icons/ui/badge/{circle,circle-blue,pill,pill-blue,plus,wplus,d?}.png',
    { draw: 'none', note: 'tools/slice_badge_sheet.mjs from a sheet not kept; replaced by the Points art' }),
  fam('icons-points', 'made', 'public/icons/ui/points/*.png',
    { tool: 'tools/ui/cut-points-heads.py', sources: 'assets/icons-source/sheet-points-{heads,weapons}.png', draw: 'dom', loader: 'src/data/pointsHeadArt.js' }),
  /* v2.3.5501 (card LB): the owner's 2026-11-09 rank trophies, drawn by nothing since the leaderboards' new look (the sheet's medals); the files stay (removing art is the owner's call) */
  fam('icons-made-dom', 'made', ['public/icons/ui/soc-{block,duel,friend,mute,party,report,trade}.webp', 'public/icons/ui/buff-rested.webp', 'public/icons/ui/homestead-preview.webp', 'public/icons/ui/nav-dashboard.png'],
    { tool: ['tools/ui/cut-rank-trophies.py', 'tools/ui/slice-social-icons.mjs', 'tools/ui/make-rested-badge.py', 'tools/ui/make-homestead-preview.mjs', 'tools/ui/make-dash-bag-icon.mjs'], sources: 'assets/icons-source/{rank-trophies-2026-11-09/rank-trophies.png,sheet-social.png}, public/ui/controls/sleep.webp, the farm\'s art, public/icons/ui/{nav-inventory,combat-*}.webp', draw: 'dom', loader: 'src/ui/' }),
  fam('icons-from-uploads-world', 'supplied', ['public/icons/ui/blocks-{mp,stam}.webp', 'public/icons/ui/verified-bro-small.webp'],
    { draw: 'file', loader: ['src/rendering/fxStrips.js', 'src/rendering/systems/entityRenderer.js'], note: 'tools/slice_block_bars.py, tools/build-verified-badge.mjs from the owner\'s pictures, not kept; v2.3.5569: drawn from their twins where colour numbers are drawn (icons-from-uploads-world-twins); these with ?uploadicons=0, and the profile\'s <img> of the badge' }),
  /* v2.3.6646 (card PAD part 11; the owner, 2026-11-26: "Turn steel"): the energy blocks in the controller's steel, the gold strip's twin with only its gold moved (?padgold=1 the gold; one file loads) */
  fam('icons-steel-blocks', 'made', 'public/icons/ui/blocks-stam-steel.webp',
    { tool: 'tools/art/steel-strip.mjs', sources: 'public/icons/ui/blocks-stam.webp, assets/icons-source/owner-2026-11-26-pad4/sheet.png (its colours)', draw: 'file', loader: ['src/rendering/fxStrips.js', 'src/rendering/systems/entityRenderer.js'], note: 'drawn from its twin where colour numbers are drawn (icons-from-uploads-world-twins); ?padgold=1 the gold strip in its place' }),
  fam('icons-from-uploads-world-twins', 'made', 'public/icons/ui/{blocks-{mp,stam,stam-steel},verified-bro-small}.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', note: 'v2.3.5569, card P\'s backlog: the block strips and the Bro badge read from their 256-colour twins by default (2.5k-38k colours cut to 256, moved 0.005-0.006 OKLab), the stamina strip padded to 1640 px past its last frame; listed in src/data/p256Files.js; ?uploadicons=0' }),
  fam('icons-verified-full', 'supplied', 'public/icons/ui/verified-bro.webp', { draw: 'none', note: 'only the -small copy is drawn' }),
  fam('icons-frames-3x', 'made', 'public/icons/ui/{recessed-well,toolbar-button-{danger,danger-pressed,inactive,pressed,primary-brass,selected}}-3x.webp',
    { tool: 'tools/webp_icons.py', sources: 'the *-3x.png of the same name (removed by the tool; their maker unrecorded)', draw: 'dom', loader: 'src/styles/game.css' }),
  fam('icons-frames-3x-unwired', 'made', 'public/icons/ui/{chip-frame-{inactive,pressed,selected},toolbar-button-frame-only}-3x.webp',
    { tool: 'tools/webp_icons.py', draw: 'none' }),
  fam('icons-svg', 'supplied', 'public/icons/ui/{toolbar-button-inactive,toolbar-button-selected,toolbar-button-pressed,zone-header-bar,logout-door-icon}.svg',
    { draw: 'dom', loader: 'src/styles/game.css', note: 'hand-written vectors' }),
  fam('icons-svg-unwired', 'supplied', 'public/icons/ui/{chip-frame-*,recessed-well,toolbar-button-danger,toolbar-button-danger-pressed,toolbar-button-frame-only,toolbar-button-primary-brass}.svg',
    { draw: 'none' }),
  fam('hud-bars', 'made', ['public/{icons/ui/{bar-hp,bar-mp,bar-stam,nml-ask-duel}.webp,ui/bars/hp-{frame,full}.png}', 'public/ui/bars/node-full-green.png'],
    { tool: ['unknown', 'tools/ui/green-node-bar.sh'], draw: 'file', loader: 'src/rendering/systems/entityRenderer.js', note: 'the bars over heads (_HUD_BAR_FILES); node-full-green a hue turn of hp-full; v2.3.5566: the six bars drawn from their twins where colour numbers are drawn (hud-bars-twins); these with ?hudbars=0' }),
  fam('hud-bars-twins', 'made', 'public/{icons/ui/bar-{hp,mp,stam},ui/bars/{hp-frame,hp-full,node-full-green}}.p256.png',
    { tool: 'tools/art/reduce256.mjs', sources: 'beside', draw: 'numbers', loader: 'src/rendering/p256.js', px: 'art law', note: 'v2.3.5566, card P\'s backlog: the bars over heads read from their 256-colour twins by default (2.3k-8.5k colours cut to 256, moved 0.001-0.004 OKLab), the health bar\'s three padded to 364 px by one see-through column on the right; listed in src/data/p256Files.js; ?hudbars=0' }),

  /* ── the page's own pictures: public/ui/ ── */
  fam('ui-daily-chest', 'made', 'public/ui/chest/daily-chest-strip.webp',
    { tool: 'tools/import_chest_sheet.py', sources: 'assets/ui/daily-chest-sheet.png', draw: 'dom', loader: 'src/ui/mobile/ChestReveal.jsx', px: 'cells 256x256' }),
  fam('ui-controls-drawn', 'made', 'public/ui/controls/{ctl-*,wpn-*}.webp',
    { tool: 'tools/ui/draw-control-icons.py', sources: 'public/icons/ui/hero/{melee,bow,magic}.webp', draw: 'dom', loader: 'src/ui/panels/controlSkin.jsx' }),
  /* v2.3.6640 (card PAD): the controller's eighteen pieces, cut from the owner's four sheets */
  fam('ui-pad', 'made', 'public/ui/pad/*.png',
    { tool: 'tools/art/cut-pad.mjs', sources: 'assets/icons-source/owner-2026-11-25-pad3/*.png', draw: 'dom', loader: 'src/ui/panels/controlSkin.jsx' }),
  /* v2.3.6941 (card OG part 21): the owner's controller of 2026-12-02, its plate and button sheet cut to the steel's names (`?padart=0` the steel) */
  fam('ui-padart', 'made', 'public/ui/padart/*.png',
    { tool: 'tools/art/cut-padart.mjs', sources: 'docs/design/owner-2026-12-02-controller/*.png', draw: 'dom', loader: 'src/ui/panels/controlSkin.jsx' }),
  /* v2.3.6949 (card OG part 29): the owner's arrow on the band's fold chip, one file (CLOSE is it turned by CSS; `?foldarrow=0` the words) */
  fam('ui-foldarrow', 'made', 'public/ui/dashboard/fold-arrow.png',
    { tool: 'tools/art/cut-foldarrow.mjs', sources: 'docs/design/owner-2026-12-02-controller-tray/arrow-up.png', draw: 'dom', loader: 'src/ui/mobile/dash/foldArrowSwitch.js' }),
  /* v2.3.6954 (card OG part 34): the owner's plus (folded) and minus (open) in the arrow's place, two files (`?plusminus=0` the arrow) */
  fam('ui-foldplusminus', 'made', 'public/ui/dashboard/fold-{plus,minus}.png',
    { tool: 'tools/art/cut-plusminus.mjs', sources: 'docs/design/owner-2026-12-02-plusminus/plus-minus-transparent.png', draw: 'dom', loader: 'src/ui/mobile/dash/foldArrowSwitch.js' }),
  /* v2.3.6787: the character HUD's pieces (card UI3 PR 8), from the owner's sheet of 2026-11-26 */
  fam('ui-hud', 'made', 'public/ui/hud/*.png',
    { tool: 'tools/art/cut-hud.mjs', sources: 'assets/icons-source/owner-2026-11-26-hud/sheet.png', draw: 'dom', loader: 'src/game/hudArt.js' }),
  fam('ui-daily-spin', 'made', 'public/ui/daily-spin/*.png',
    { tool: 'unknown', sources: 'assets/ui/daily-spin/*.png', draw: 'dom', loader: 'src/ui/mobile/LoginSpinWindow.jsx' }),
  /* v2.3.5500 (card LB): the leaderboards' new look, cut by the sheet's own alpha from the owner's sheet; nothing draws them until LB's PR 2 */
  fam('ui-leaderboard', 'made', 'public/ui/leaderboard/*.webp',
    { tool: 'tools/ui/cut-leaderboard.mjs', sources: 'assets/ui/leaderboard/art-sheet-2026-11-14.png', draw: 'dom', loader: 'src/ui/mobile/dash/BoardRow.jsx', px: '2 picture px a CSS px (each piece its scale, tools/ui/cut-leaderboard.mjs PIECES)', note: 'the Leaderboards window (v2.3.5501); the trophies, rosettes, title frame and silver divider are cut but not drawn' }),
  fam('ui-paint', 'made', 'public/ui/paint/*.png',
    { tool: 'tools/ui/slice-zone-picker.mjs', sources: 'tools/gear/src-art/creator/tattoo-zone-ui.png', draw: 'dom', loader: 'src/ui/panels/PlayerPaint.jsx' }),
  fam('ui-quest', 'made', 'public/ui/quest/{badge-done,banner*,burst,check,chip-*,claim*,close,divider,flourish,frame-*,green,slot*,spark-*}.webp',
    { tool: 'tools/ui/cut-quest-art.sh', sources: 'tools/ui/quest-art/sheet{1-frames,2-buttons,3-ornaments}.webp', draw: 'dom', loader: 'src/ui/panels/questArt.jsx' }),
  fam('ui-welcome', 'made', 'public/{ui/{dashboard/*.webp,hemi-bros-logo.webp,topbar-logo.png,welcome/{bg,realms-phone,realms-square,realms-wide,market-workshop,market-shore,brazier-dark-strip,brazier-light-strip,divider,frame,platform,play-btn,scroll2,void}.webp,welcome/title/{crest,sparkle}.webp,welcome/cc/{cc-draw-shoes.png,cc-draw-tattoo.png,cc-frame-bot.webp,cc-frame-mid.webp,cc-frame-top.webp,cc-randomize.png,cc-spin-cue.png,cc-tab-eyewear.png,cc-tile.png,cc-tile-on.png}}}',
    { tool: 'unknown', draw: 'dom', loader: 'src/ui/panels/NameModal.jsx', note: 'the login screen, the character maker, the top bar' }),
  fam('ui-splash-layers', 'made', 'public/ui/welcome/splash/*.webp',
    { tool: 'unknown', draw: 'dom', loader: 'src/ui/splash/MainBackgroundScene.jsx', note: 'v2.3.7500: five owner paintings plus a separate sheen mask for the front door and loading screen' }),
  fam('ui-welcome-loop', 'made', 'public/ui/welcome/bg-loop.mp4', { tool: 'unknown', draw: 'dom', loader: 'src/index.html', note: 'a <video>' }),
  fam('ui-welcome-unwired', 'made', ['public/{ui/{lifeskill-shell,controls/jump-glyph,welcome/{banner-brotown,crest,divider2,fate-orb,quill},welcome/cc/cc-frame-rule,welcome/title/logo-plain-mask}.webp,ui/welcome/cc/cc-enter-town.png}', 'public/ui/welcome/cat/*.webp'],
    { tool: 'unknown', draw: 'none' }),
  fam('ui-welcome-cat', 'supplied', 'public/ui/welcome/cat/*.png',
    { draw: 'none', note: 'tools/slice-cc-icons.mjs from two uploads not kept' }),
  fam('ui-cc-sheet', 'made', 'public/ui/welcome/cc/{cc-customize,cc-head,cc-login-key,cc-no-hair,cc-pants,cc-random-look,cc-random-name,cc-rotate-left,cc-rotate-right,cc-selected,cc-shirt,cc-shoes}.webp',
    { tool: 'tools/process_welcome_cc_sheet.py', sources: 'assets/icons-source/sheet-welcome-cc.png', draw: 'none', note: 'named only in comments now' }),
  fam('ui-cc-tabs', 'made', ['public/ui/welcome/cc/cc-tab-{hair,hat,skin,eyes,beard,shirt,pants,shoes}.png', 'public/ui/welcome/cc/cc-tab-brotype.png', 'public/ui/welcome/cc/cc-none-{bro,eyes}.png'],
    { tool: ['tools/ui/slice-trait-icons.mjs', 'tools/ui/make_brotype_tab_icon.py', 'tools/ui/make_none_tiles.py'], sources: 'tools/ui/trait-tab-icons-sheet.png, public/sprites/traits/species/<id>/thumb.png, assets/portrait-source/hemi-bros/', draw: 'dom', loader: 'src/ui/panels/NameModal.jsx' }),
  fam('ui-cc-tab-species', 'made', 'public/ui/welcome/cc/cc-tab-species.png',
    { tool: 'tools/ui/make_species_tab_icon.py', draw: 'none', note: 'replaced by cc-tab-brotype' }),
  fam('ui-journey', 'made', 'public/ui/welcome/journey.webp',
    { tool: 'unknown', sources: 'public/ui/welcome/realms-square.webp', draw: 'dom', loader: 'src/styles/game.css', note: 'Still world loading art with uninterrupted clouds over both castles' }),
  fam('ui-title', 'made', 'public/ui/welcome/title/{gold.webp,gold-mask.webp,light.webp,dark.webp,brotown-lockup.png,brotown-lockup-mask.webp}',
    { tool: 'unknown', draw: 'dom', loader: 'src/ui/panels/LoginScreen.jsx', note: 'BroTown title, original Continue and Create Character plates (53892049, 780 x 207 WebP), and character creator lockup' }),
  fam('ui-title-unwired', 'made', ['public/ui/welcome/title/{divider,divider-sm,key,note}.png', 'public/ui/welcome/title/{banner-plain,logo-plain}.png'],
    { tool: ['tools/gear/slice-splash-art.mjs', 'tools/ui/clean-title-marks.mjs'], sources: 'tools/gear/src-art/splash/title-sheet.png', draw: 'none' }),
]);
