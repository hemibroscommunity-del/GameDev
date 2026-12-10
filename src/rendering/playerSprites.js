/* Player sprite-sheet loader for the Pixi renderer.
 *
 * Mirrors the data layout that BroTown.jsx populates into
 * `playerSpritesRef.current` for the Canvas 2D path:
 *   - 5 source directions × 3 poses = 15 sheets
 *   - directions: east, north, northeast, south, southwest
 *     (west / northwest / southeast are rendered by horizontal mirror)
 *   - poses: stand (1 frame), jog (24 frames), hit (6 frames)
 *   - each frame is 64×64 inside a horizontal strip
 *
 * The Canvas 2D path uses ctx.drawImage() with sub-rect crop; Pixi
 * needs per-frame Textures.  We load each sheet via Assets, then
 * carve it into N Texture instances pointing at the same source with
 * different frame rectangles.  Lookup is `getFrame(pose, dir, idx)`.
 *
 * `cycleMs(pose, dir)` returns the per-direction animation duration —
 * jog cycles vary by direction (east ~1.0s, south ~2.0s, …) so the
 * walk loop matches the original source-video cadence.
 */

import { laterRounds } from './retryLooks.js';   /* v2.3.3882 */
import { Assets, Rectangle, Texture } from 'pixi.js';
import { upscaleToFrameHeight, bakeDisplayCanvas, DISPLAY_DS, stripDetachedComponents } from './spriteScale.js'; /* v2.3.1108: upscale downscaled-on-disk sheets back to the 256px logical frame; v2.3.1120: downscale the final DISPLAY texture for VRAM; v2.3.1237: bakeDisplayCanvas smooths nearest-upscaled sheets at DISPLAY_DS=1 (jog-shimmer fix) */
import { sliceCropped } from './gearSheets.js';   /* v2.3.2791: the body sheets are cropped */
import { litDeskTag } from './litDesk.js';   /* v2.3.6965: a computer's characters lit (card LIT, PR 6) */
import { loadWebpOrPng } from './webpImage.js'; /* v2.3.1122: prefer lossless WebP, fall back to PNG */
import { recolorToolKeyCanvas, recordFishRodMask, TOOL_SPECS } from './toolRecolor.js'; /* v2.3.2761: the fishing rod's pine */
import { jogPace, legSyncOn, jogStridePx, LEG_WALK_SPEED } from '../game/legSync.js';   /* v2.3.4077: the legs keep pace with the feet */
import { pageAddress } from '../game/switches.js';   /* v2.3.5317: the page's one read of its address (card T) */
import { NEWBRO, newBroRun, newBroPose, newBroUrl, newBroLoopMs } from './newBro.js';   /* v2.3.7165: ?newbro=1, the new bro's run and standing (card ART) */
import { newBroLookImage, newBroLookAsk, newBroLookHeld } from './newBroLook.js';   /* v2.3.7165: ?newbro=1, his sheets in a player's look */
import { releaseFrames } from './releaseCanvasTexture.js';   /* v2.3.7165: a look's sheets freed when it is let go */

/* v2.3.166: bumped from 128 to 256 per user request.  256 source +
   plain Lanczos (no outline overlay) gives a more naturally-rendered
   outline (the 128 + outline-overlay path was "over processed").
   Hit sheets nearest-upscaled 128 -> 256 to match. */
const FRAME_W = 256;
const FRAME_H = 256;
/* JOG sheets now have VARIABLE frame counts per direction (north 24,
   south 31, northeast 25, southwest 35, east 24-ish).  Frame count is
   detected from the loaded texture width (sheet width / FRAME_W).
   stand/hit stay fixed since their sheets have known shapes. */
const STAND_FRAMES = 1;
const HIT_FRAMES = 6;
const ATTACK_FRAMES = 2;

/* Base 1 s jog cycle.  Per-direction overrides reflect the cadence
   the user dialed in: north / south slowed so the legs don't blur,
   northeast / northwest sped up because the new source video runs at
   a slower gait than feels right.  (NW is a horizontal mirror of NE,
   so it shares NE's cycle.) */
const JOG_DURATION_MS = 1000;
/* v2.3.4077: exported -- these are now the FIXED cadences: the loop at the
   walk on north and south, the whole loop with ?legsync=0, and what a caller
   that wants a fixed beat reads (cycleMs, unchanged: a climb drawn from the
   back-facing jog, a capture).  A walking or running bro's loop follows the
   ground (jogCycle below, game/legSync.js). */
export const JOG_DURATION_BY_DIR = {
  /* v2.3.535 pacing pass (armored run): N/S +50% speed (1400->933),
     NE/NW -50% speed (938->1876), SW/SE +15% speed (2000->1739),
     east unchanged (user: "east is perfect").  Mirror dirs share the
     same cycle: W from E, NW from NE, SE from SW. */
  /* v2.3.543: north +5% (848->808), south +10% (933->848), NE/NW +10%
     (1563->1421), SW/SE +5% (1739->1656).  east unchanged.
     v2.3.544: south +3% more (848->823).
     v2.3.578: NE/NW +60% speed (1421->888) — the diagonal run read too
     slow.  NW mirrors NE, so both speed up together.
     v2.3.589: NE/NW -50% speed (888->1776) per user — the diagonal run
     was playing too fast.  NW mirrors NE, so both slow together.
     v2.3.598: NE/NW +50% speed (1776->1184) per user — 1776 read too slow;
     1.5x quicker, between the old fast (888) and slow (1776). NW mirrors NE.
     v2.3.601: NE/NW +35% speed (1184->877) per user. NW mirrors NE.
     v2.3.707: the v2.3.706 +50% pass (877->585) was reverted same-day; 877
     stands, and the armored NE override is gone -- naked and armored now
     share this value (see JOG_DURATION_ARMORED_BY_DIR). NW mirrors NE. */
  north: 808,
  south: 823,
  northeast: 877,
  east: 900,
  southwest: 1656,
};
/* v2.3.603: ARMOURED overrides -- when wearing the armour set the NE/NW jog
   keeps its pre-v2.3.601 cadence (the +35% naked speed-up doesn't apply). NW
   mirrors NE.  Dirs absent here use JOG_DURATION_BY_DIR regardless of armour. */
/* v2.3.707: emptied -- the armored NE/NW cadence now matches the naked one
   (877, JOG_DURATION_BY_DIR).  The v2.3.603 split (armored kept the slower
   pre-v2.3.601 cadence for a heavier-in-plate feel) was a tuning choice that
   no longer applies on the v2.3.705 half-cycle sheets.  The armour-aware
   mechanism stays for future per-dir overrides. */
const JOG_DURATION_ARMORED_BY_DIR = {};
const HIT_DURATION_MS = 250;
/* v2.3.188: pickup pose plays during the 0.5 s loot-pickup freeze.
   One sheet, south-only (facing is force-locked to 'down' during the
   freeze, see BroTown.jsx:5297). */
const PICKUP_DURATION_MS = 500;
/* v2.3.236: 2-frame raised-fist + punch-out attack sheet per dir.
   Cycle is the full windup→strike read: ~100 ms hold on the windup
   (frame 0), ~120 ms on the strike (frame 1), so the whole pose
   reads in ~220 ms.  Renderer freezes the player at frame 0 during
   windup and frame 1 during the strike. */
const ATTACK_DURATION_MS = 220;
/* Life-skill mining swing: south-only (facing locks to 'down' while
   gathering, same as pickup), ~14-frame loop carved from the Grok clip.
   See docs/skill-animation-pipeline.md. */
const MINE_DURATION_MS = 650;
/* v2.3.843: life-skill fishing cast/sway -- south-only (facing locks to
   'down' while fishing, same as mine/pickup), 32-frame rod-sway loop carved
   from the owner-supplied Grok clip and keyed off its near-white background.
   The
   pink rod + dangling line are baked into the sheet; the renderer draws a
   ripple "hole" where the line meets the water (see effectsRenderer
   _updateFishingHole).  ~1.33 s = the source clip's natural cadence. */
const FISH_DURATION_MS = 1333;

/* v2.3.1534: fallback dodge-roll duration.  The LOCAL roll window is
   elastic — 250ms base, stretched by Endurance and the Reflexes T2 node up
   to ~500ms (BroTown.jsx) — so the local player drives frame selection off
   the real window, published as S._dodgeRoll.durMs.  This constant is what
   remote rolls use, since the player_dodge broadcast carries no duration. */
const DODGE_DURATION_MS = 300;

const SOURCE_DIRS = ['east', 'north', 'northeast', 'south', 'southwest'];
/* v2.3.1534: 'dodge' — the §5.8 contextual-dodge roll finally has real art
   instead of the player sliding along in the stand/jog pose.  Authored
   SOUTH + EAST only (tools/repack-dodge-grid.mjs): for most of the tumble
   the body is a curled ball, so azimuth reads far weaker than it does on an
   upright pose like jog, and the roll's direction is already carried by the
   6px/frame translation BroTown.jsx applies.  The renderer maps all eight
   facings onto those two sheets by dominant axis (dodgeSheetDir), so no
   facing renders un-posed.  One-shot, not a loop: frame 9 IS the stand pose,
   so the roll hands back to `stand` without a pop. */
const POSES = ['stand', 'jog', 'hit', 'pickup', 'attack', 'mine', 'fish', 'dodge'];
/* Which source dirs actually ship a sheet.  A pose/dir NOT listed here is
   skipped by loadPlayerSprites -- loadSheet treats a 404 as a flaked load,
   burns the retry backoff on it and then files a `body-sheet-failed` crash
   record (v2.3.1384), so quietly letting a deliberately-absent sheet 404 is
   not free. */
const POSE_DIRS = {
  pickup: ['south'], mine: ['south'], fish: ['south'],
  dodge: ['south', 'east'],
};

/* v68 (v2.3.705): jog-east + jog-northeast rebuilt as HALF-CYCLE LOOPS.  The
   AI armor pass couldn't keep limb identity through the second arm/leg
   crossover (the arms "repelled" instead of swinging through), so the sheet
   now carries ONE clean half-stride played twice -- visually identical on a
   symmetric figure, and the gait alternation is implied.  East = old frames
   0-13 doubled (28); NE = old frames 8-15 doubled (16), which also drops the
   two worst frame-pops the old NE cycle had (7->8 and 15->0).  Gear sheets +
   anchors/body-tops/body-anchors were remapped to the same frame order. */
/* v69 (v2.3.708): jog-northeast REGENERATED from new source footage -- a
   full natural 24-frame cycle (owner-selected 1s clip, Grok video off a
   red-wristband/cyan-boot limb-marker reference, markers scrubbed in post).
   Replaces the v68 half-cycle stopgap for NE; correct limb alternation is
   in the art itself.  Steel chest/legs re-painted by ChatGPT on the new
   frames (green-mannequin flow per docs/archive/root/gear-armor-separation-recipe.md), chain
   belt re-baked from chainbelt.png.  anchors.json NE hand positions are
   measured from the wristband marker per frame -- real data, replacing the
   stale 48-entry list from the pre-v2.3.6xx sheet. */
const VERSION = 103; /* v2.3.3696: mine-south -- the see-through loops gone (tools/art/clear-mine-fringe.py, 1,381 px on 12 frames): two pieces of the picture's background enclosed by the figure, between the raised arm, the pickaxe's handle and the head and between the legs, had kept their light grey edges round a cut-out middle, which read as a hollow pickaxe blade (the owner: "I think the pickaxe during mining is transparent for some reason").  The stale .webp is deleted; CI mints the new one. */ /* v2.3.2174: DE-FRINGE across the character sheets (tools/sprite-defringe.py). Owner: "the black outlines ... look badly chewed up and some frames still have noisy pixels ... Mostly recolored shirt and skin has chewed up look."  The recolour classifier keys on EXACT palette RGB (playerSkins _isSkin / the pants + boots tests), so a blended anti-aliased edge pixel fails its hue test and keeps the ART's original colour while the interior beside it retints -- a rim of un-recoloured green around blue trousers, which is the reported chew and is worst exactly where the owner said, on the recoloured surfaces.  186993 invisible ghost pixels (alpha<=8) erased, 256945 fringe colours un-blended to the nearest solid ADJACENT art pixel, 591087 near-opaque alphas (248-254) snapped to a true 255, across 302 sheets.  ALPHA AT THE SILHOUETTE IS DELIBERATELY UNTOUCHED: eroding it made the tee overhang the body (mp-shirtarm, 2 -> 102 px) and dilating it slivered skin along the tee's edge (mp-southshirt, 0 -> 5-9 px/frame on four facings) -- the silhouette is registration data for every gear and trait sheet drawn on it, so only COLOUR moved.  Bump refetches the sheets. */ /* v2.3.2144: PINHOLE FILL across the body sheets (tools/fill-body-pinholes.mjs). Owner: "There are some transparent south idle face pixels." 3282px of fully ENCLOSED transparent specks -- 676 of them a single pixel -- sat inside the figure across 46 sheets, and the body sheet is the character's bottom layer, so each one is the ground showing through him. Same repair and same rules as the v2.3.1456 jog fill; the cap is 12px, the knee of the measured size distribution, so real gaps between limbs (100-2700px) are left alone. */ /* v2.3.1656: NORTHEAST JOG FRAME 23 RESTORED.  The owner's /* v2.3.3685: fish-south -- 24 pale slits closed (tools/gear/fish-forearm-front.mjs): grey or cream pixels alone between two outline pixels, left from the white the art was cut out of, that flickered at the angler's waist and beside his reel hand as the frames turned (the owner: 'a flickering grey or see-through hole near the waist and the reel hand'); each takes the outline's own colour.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.2174: DE-FRINGE across the character sheets (tools/sprite-defringe.py). Owner: "the black outlines ... look badly chewed up and some frames still have noisy pixels ... Mostly recolored shirt and skin has chewed up look."  The recolour classifier keys on EXACT palette RGB (playerSkins _isSkin / the pants + boots tests), so a blended anti-aliased edge pixel fails its hue test and keeps the ART's original colour while the interior beside it retints -- a rim of un-recoloured green around blue trousers, which is the reported chew and is worst exactly where the owner said, on the recoloured surfaces.  186993 invisible ghost pixels (alpha<=8) erased, 256945 fringe colours un-blended to the nearest solid ADJACENT art pixel, 591087 near-opaque alphas (248-254) snapped to a true 255, across 302 sheets.  ALPHA AT THE SILHOUETTE IS DELIBERATELY UNTOUCHED: eroding it made the tee overhang the body (mp-shirtarm, 2 -> 102 px) and dilating it slivered skin along the tee's edge (mp-southshirt, 0 -> 5-9 px/frame on four facings) -- the silhouette is registration data for every gear and trait sheet drawn on it, so only COLOUR moved.  Bump refetches the sheets. */ /* v2.3.2144: PINHOLE FILL across the body sheets (tools/fill-body-pinholes.mjs). Owner: "There are some transparent south idle face pixels." 3282px of fully ENCLOSED transparent specks -- 676 of them a single pixel -- sat inside the figure across 46 sheets, and the body sheet is the character's bottom layer, so each one is the ground showing through him. Same repair and same rules as the v2.3.1456 jog fill; the cap is 12px, the knee of the measured size distribution, so real gaps between limbs (100-2700px) are left alone. */ /* v2.3.1656: NORTHEAST JOG FRAME 23 RESTORED.  The owner's
   "stutter right after the back arm swing": jog-northeast.png shipped 23
   frames while its legs sheet, anchors.json, body-tops.json and
   body-anchors.json all say 24.  tools/resample_jog_frames.py's de-stutter
   keep-list dropped trailing frame 23 from the body + gear layers only --
   and frame 23 was NOT a near-duplicate: it is one of the cycle's two
   bob-bottom compression frames (head y=80), landing exactly at the end of
   the back arm's swing, so its loss made the 22->0 wrap a double-length
   step (16.6px hand jump vs the 6.7 median).  Frame 23 is APPENDED from
   the pre-resample sheet at v2.3.1276 (git c89546a) -- frames 0-22 keep
   every later fix pass (pixel-verified identical to the legs layer, which
   was never truncated) -- with the v2.3.1456 pinhole fill applied to the
   restored frame (20 enclosed px).  Chest/legs/shirt gear sheets gain the
   same frame from the same commit and the machine-generated chain-belt
   frame is synthesized in place (waist delta measured at 0), so getGearFrame's
   % length indexing can never draw gear frame 0 over body frame 23.
   Northwest is northeast mirrored and inherits the fix.  */ /* v2.3.1558: no sprite change -- version bumped so the swing/bow shirt TINT fix (see gearSheets GEAR_VERSION 2.3.1558) reaches clients that cached the v2.3.1557 build.  v2.3.1554: east head back to 25 frames with the cycle, re-cut at H=24 so the razor fix carries over (flat run 3.9px vs 7.7 razored).  The head-behind-shoulder draw order is unaffected -- it is code, not art.  0 seams on all four directions.  v2.3.1553: east head re-cut at H=24 for the 22-frame, 11-stride-position sequence (see GEAR_VERSION 2.3.1553), and it now draws BEHIND the fullset figure on east/west -- owner: "the shoulder should be the layer in front if you think about the perspective".  Crown Y unchanged on all 22 frames, crown X drift 0.42px, 0 seams on all four directions.  v2.3.1552: east head re-cut at H=24 -- owner: "the head appears to have a razored off point where it meets the east jog armor still.  Not sure if that's a regression".  It is NOT a regression: the flat bottom is present before the v2.3.1544 oval cut, after it, and in the 22-frame re-index, so the oval reduced it but never removed it.  The cause is the oval's own construction on a PROFILE: bottom(x) = 2*yc - top(x) mirrors the crown outline, and east's skull is nearly flat across the top, so mirroring it gives a nearly flat bottom -- a 13px straight run on the lowest row.  Raising H from 21 to 24 lets the oval reach past the jaw so the BODY's own silhouette bounds it instead of the mirror, and the bottom row drops from a 7.7px mean run to 3.8px: a jaw that tapers into a short neck and meets the collar.  H=26 and 28 were rendered too and show progressively more bare neck above the collar, so 24 is the last value that is all head.  Crown Y is unchanged on all 20 frames and crown X drifts at most 0.42px, so FULLSET_CROWN / FULLSET_HEAD_RES stay valid untouched.  0 seams on all four directions.  v2.3.1551: jog-east-head re-cut to the 20-frame stride-position cadence with the IDENTICAL selection as the armour (see GEAR_VERSION 2.3.1551).  0 seams on all four directions.  v2.3.1550: jog-east-head re-cut to the 22-frame cadence with the IDENTICAL frame selection as the armour (see GEAR_VERSION 2.3.1550), so every head-to-armour pairing is preserved; then re-sealed (7px).  0 seams on all four directions after.  v2.3.1548: east head re-sealed (3px) after the east pauldron restore raised the armour under it.  0 seams on all four directions after.  v2.3.1545: southwest head re-sealed (12px) after the fullset pauldron restore raised the armour under it -- the sheets are cut against each other, so moving one re-opens the other.  0 seams on all four directions after.  v2.3.1544: the oval re-cut extended to south, east and north (owner: "I do think it would improve the quality doing it other directions too").  south H=27, north H=26 -- both 1:1 with the body sheet, so the same pass as southwest.  EAST is the exception twice over.  (1) Its head sheet is re-timed: the armour plays its native 25 frames by cycle phase while the body sheet has 28, so rebuild_east_head_track.py re-cadenced the head and shifted each frame onto the armour's bob, then emitted FULLSET_CROWN / FULLSET_HEAD_RES from the result.  Re-running that rebuild would re-derive the seat from the new sheet's own head-bottom, which the oval changes, so east is instead reshaped WHERE IT ALREADY SITS -- frame i maps back to its body frame by the rebuild's own rule and the baked shift is recovered by matching crowns.  Verified after: crown Y identical on all 25 frames, crown X within 0.4px, so both renderer tables stay valid untouched.  (2) Its height cannot be auto-measured: the flare scan is one tight cluster on the other three views but bimodal on a profile, because the arm swings through the head's own columns -- so H=21 comes from reading the row-width profile, matching the known-smaller east head (v2.3.1454: 44px vs stand-east's 47px).  This also clears the flat tan spur that jutted backwards from the jaw on ~12 east frames.  south +1029/-442, north +275/-1049 (much of north's exposed neck/shoulder skin goes with it), east +115/-677; seal_jog_neck then closed 9px on north and 66px on east and a re-check reports 0 seams on all four directions.  v2.3.1543: jog-southwest-head re-cut as a CLOSED OVAL (tools/head_oval.py) -- owner: "it needs to be a complete connected oval by following the top outline of the head all the way around until it makes that round shape".  v2.3.1541 took its pixels from the naked body, which was right, but it took its BOTTOM EDGE from the armour's top edge per column -- so a rising pauldron or a stepped collar handed the head a torn boundary that jumped frame to frame.  The head's boundary now comes from the head: the body's own crown arc, mirrored about the head's horizontal midline (bottom(x) = 2*yc - top(x)), which closes the outline into one connected oval and, because the height is a single measured constant per direction (southwest H=25, from a run-width scan that finds where the shoulders flare), is the SAME round shape on every frame.  A mask over the body, never a fill, so no pixel is invented.  20/20 frames re-cut, +414/-513px; seal_jog_neck then closed 154px of residual sliver and a re-check reports 0 seams on all four directions.  v2.3.1541: jog-southwest-head REBUILT as the naked body ABOVE THE ARMOUR (tools/head_above_armour.py) -- owner: "the head needs to be a round shape in all of the frames because the head always fully sticks out of the armor ... the armor is drawn over the naked body so use the naked body head jog".  Every earlier attempt tried to find where the head ENDS (neck detector, pinch search, template registration) and all of them break on the same frames, because a raised fist at neck height leaves no neck to find and no clean head to copy.  The compositing order already answers it: jog-<dir>.png IS the naked body, the fullset draws over it, the overlay draws over that -- so the overlay is simply everything of the naked body above the armour's own top edge, per column, plus one row of overlap.  Round head on every frame with no threshold anywhere.  Head columns are still the widest contiguous run of the crown projection, the generator's own rule, so a raised fist cannot become a head.  v2.3.1540: head sheets re-sealed at southwest's RENDERED position (FULLSET_HEAD_SEAT) -- sealing at the sheet position and then nudging the head at draw time reopened 171px of the seam that had just been closed.  v2.3.1538: the v2.3.1537 neck seal filled ANY void between the head sheet and the armour, however deep.  On the east profile the collar sits well below and behind the chin, so that void is 10+ rows and packing it with skin made a blocky tab in front of the mouth (owner: "tan pixels on some frames that stick out around the mouth like a tongue") -- 16-29px on six frames, a slab rather than a seam.  The seal now fills ONLY a short vertical run with head directly above and armour directly below (MAX_GAP 3), which is the literal shape of a sliver and structurally cannot make a blob.  East drops 273px/19 frames -> 24px/6.  Every genuine seam is still closed on all four directions; the 16px of deep void left in southwest is exposed neck, not a seam, and guessing it with body pixels looked worse than the hole.  v2.3.1537: all four jog-<dir>-head sheets grown down over the neck (tools/seal_jog_neck.py) — the head sheet was cut at the jaw and the fullset collar at the armour, so the neck rows belonged to NEITHER and the ground showed through a 1-7px wedge beside the neck on 72 of 94 jog frames (owner: "almost all jog directions still have slivering around the neck area").  Sealed from the BODY sheet's own neck pixels, only where the armour is absent and only in components that touch both sheets, so no armour is covered, no silhouette is invented, and the unarmoured composite is byte-identical (verified: every added pixel equals the body sheet's).  v2.3.1534: NEW dodge-south/-east sheets (9 frames, one-shot roll, merged from main -- VERSION 98 supersedes its 84 and still busts the cache for them).  v2.3.1457: jog-southwest-head regenerated (SW re-cut).  v2.3.1456: jog body/leg sheets pinhole-filled (enclosed transparent speckles — the "background through the face/body" dots).  v2.3.1455: jog-east-head re-baked.  v2.3.1452: pickup defringe. */
/* Re-exported so the skin-recolor pipeline (playerSkins.js) loads the same
   cache-busted sheet URLs and never drifts onto a stale cached image. */
export const SPRITE_VERSION = VERSION;

/* The loaded manifest:
 *   { stand: { east: [Texture], … }, jog: { east: [Texture×24], … }, hit: { east: [Texture×6], … } }
 * Filled in as load() resolves each sheet.  Lookups before load is
 * complete return null — entityRenderer falls back to procedural
 * Graphics until the manifest populates.
 */
const manifest = {
  stand: {}, jog: {}, hit: {}, pickup: {}, attack: {}, mine: {}, fish: {}, dodge: {},
};

let loadPromise = null;

function spriteUrl(pose, dir) {
  if (newBroPose(pose)) return `${newBroUrl(pose, dir)}?v=${VERSION}`;   /* v2.3.7165: ?newbro=1 -- his run and standing IN PLACE of today's, never beside them */
  return `/sprites/player/${pose}-${dir}.png?v=${VERSION}`;
}

/* Resolve frame count for a (pose, dir) sheet from the loaded texture
   width when available — jog sheets vary per direction (24-35 frames)
   so we can't hardcode.  Falls back to fixed counts for stand/hit. */
function deriveFrameCount(pose, tex) {
  const width = (tex && tex.source && tex.source.width) || 0;
  if (pose === 'jog' || pose === 'pickup' || pose === 'mine' || pose === 'fish' || pose === 'dodge') return Math.max(1, Math.floor(width / FRAME_W));
  if (pose === 'hit') return HIT_FRAMES;
  if (pose === 'attack') return ATTACK_FRAMES;
  return STAND_FRAMES;
}

/* v2.3.4930: stripDetachedComponents lives in spriteScale.js (moved verbatim: the
   body bake's worker runs it, and this module imports Pixi) */
export { stripDetachedComponents };

/* v2.3.1381 (owner: "make sure all the assets retry loading if they don't
   load first time — sometimes character appears invisible"): bounded retry
   for the BASE body sheets, mirroring gearSheets' v2.3.1305 pattern.  A
   flaked request used to leave manifest[pose][dir] undefined for the WHOLE
   session (loadPromise is cached), killing the sprite path for that
   (pose,dir).  The retry URL appends &r=N to bypass a poisoned cache entry;
   south-only poses 404 by design and stop retrying via the same cap. */
const _SHEET_RETRY_MS = [2000, 6000];
/* ═══ v2.3.3882: ...AND THEN ASKED FOR AGAIN, LATER ═══
   The bounded retry above was still the end of it: a base body sheet that
   failed three times (8 s: a wifi blip, a deploy mid-visit) stayed missing for
   the visit, and the old path's body (a computer's: the look palette is off on
   Windows and Mac) drew nothing in that facing until a reload -- the owner's
   reports of a body that vanishes in some facings.  Now it is asked for again
   while drawn, the head pieces' and gear sheets' later rounds
   (retryLooks.js, docs/specs/retry-looks.md); `?bodyretry=0` or
   `?retrylooks=0` is the game as it was. */
const _later = laterRounds('bodyretry');
async function loadSheet(pose, dir, attempt = 0, round = 0) {
  const url = spriteUrl(pose, dir) + (attempt > 0 ? `&r=${attempt}` : '') + (round > 0 ? `&g=${round}` : '');   /* v2.3.3882: + the later round */
  try {
    /* v2.3.1108: load via Image (not Assets.load) so the sheet can be
       nearest-upscaled back to the 256px logical frame when it's stored
       smaller on disk. No-op for full-res art (upscaleToFrameHeight returns
       the image untouched when already >= 256 tall). */
    const img = await loadWebpOrPng(url);   // v2.3.1122: WebP w/ PNG fallback
    manifest[pose][dir] = framesOf(img, pose, dir);
  } catch {
    /* Sheet missing — retry on a backoff, then leave undefined (caller
       falls back to procedural / the stand frame). */
    if (attempt < _SHEET_RETRY_MS.length) {
      /* v2.3.1398: AWAIT the retry so loadPlayerSprites (the intro gate)
         holds the loading screen until the sheet is really in — a flaked
         BASE body sheet passing the gate = invisible player mid-play. */
      await new Promise((res) => setTimeout(res, _SHEET_RETRY_MS[attempt]));
      return loadSheet(pose, dir, attempt + 1, round);
    } else {
      /* v2.3.1384: final failure of a BASE body sheet = invisible player.
         Evidence for the crash ring (stand/jog exist for every dir).
         v2.3.3882: on the first give-up only, not each later round */
      const key = pose + '-' + dir;
      if (!_later.round(key)) {
        try { import('../debug/crashTrap.js').then(ct => ct.recordCrash('body-sheet-failed', key)).catch(() => {}); } catch (e) { /* ignore */ }
      }
      _later.gaveUp(key, (g) => loadSheet(pose, dir, 0, g));   /* v2.3.3882 */
    }
  }
}

/* v2.3.7165: a loaded sheet's picture made into its frames (loadSheet's
   steps, moved here whole: the new bro's looks, below, go through them too) */
function framesOf(img, pose, dir) {
  const normalized = upscaleToFrameHeight(img, FRAME_H);
  /* v2.3.1120: frame COUNT comes from the full-res (256-space) width BEFORE the
     display downscale, so the per-direction jog count is unchanged. */
  const _fullW = normalized.naturalWidth || normalized.width || 0;
  const frames = deriveFrameCount(pose, { source: { width: _fullW } });
  /* v2.3.1120: store the DISPLAY texture at 256/DISPLAY_DS px (the figure shows
     ~100px on a phone) -> ~DISPLAY_DS^2 less VRAM.
     v2.3.1121: mipmaps back ON.  The 128px frame still renders ~1.2x minified
     and, while JOGGING, the sub-pixel motion made the thin shoe outline crawl
     ("chewed up") without a mip chain.  Mipmaps on the small texture cost ~33%
     of an already 4x-smaller texture -- worth it to kill the jog shimmer.
     v2.3.1237: owner feedback — jog-shimmer at DISPLAY_DS=1: bakeDisplayCanvas
     gives 128px-on-disk sheets the anti-aliasing resample the DS=2 'high'
     downscale (v2.3.1121) used to provide; at DS>1 it defers to
     downscaleByFactor unchanged, and native 256px sheets pass through sharp. */
  let small = bakeDisplayCanvas(normalized, img.naturalHeight || img.height || 0);
  /* v2.3.1239: strip the jog-NE marker-scrub residue (detached specks off
     the head crown) that reads as a trailing outline; NW mirrors this sheet
     so the one clean fixes both.  See stripDetachedComponents above. */
  if (pose === 'jog' && dir === 'northeast' && !NEWBRO) small = stripDetachedComponents(small, frames);   /* v2.3.7165: today's sheet's specks only */
  /* ═══ v2.3.2761: THE ROD IS PINE, NOT THE PIPELINE'S MAGENTA KEY ═══
     Owner: "recolor the tools in the animations (they're still magenta from
     the creation phase) ... pine wood for the pole."  The rod's SHAPE is
     recorded from the key first (the armour bakes find the rod by it --
     see toolRecolor.js), then this display copy is recoloured.  The skin
     bakes load their own copy of the sheet and recolour after the skin
     pass (playerSkins buildBodySheet), so the key is still there for them. */
  if (pose === 'fish') {
    recordFishRodMask(img, frames);
    if (!small.getContext) {
      const _c = document.createElement('canvas');
      _c.width = small.naturalWidth || small.width; _c.height = small.naturalHeight || small.height;
      _c.getContext('2d').drawImage(small, 0, 0);
      small = _c;
    }
    recolorToolKeyCanvas(small, TOOL_SPECS.rod);
  }
  const fw = Math.max(1, Math.round(FRAME_W / DISPLAY_DS));
  const fh = Math.max(1, Math.round(FRAME_H / DISPLAY_DS));
  /* v2.3.2791: cropped (gearSheets.sliceCropped) -- 16% of a body frame is
     the body.  `orig` is the whole frame, so every Sprite lands where it did;
     the readers that cut or copy body pixels by position go through
     subTexture / drawGearFrame (entityRenderer, TRAPS §106). */
  /* v2.3.6965: its look sheet's shape, on a computer.  v2.3.7165: not the new
     bro's run (?newbro=1): those shapes are today's run's, frame by frame */
  const _cut = sliceCropped(small, fw, fh, frames);
  const out = newBroPose(pose) ? _cut : litDeskTag(_cut, 'body', pose + '-' + dir);   /* v2.3.7165: his standing too */
  const source = out[0].source;
  source.scaleMode = 'linear';
  source.autoGenerateMipmaps = true;
  if (newBroPose(pose)) for (const t of out) t._btNewBro = pose + '-' + dir;   /* v2.3.7165: his frame, as a test reads it off the body (mp-newbro) */
  return out;
}

/* ═══ v2.3.7165: ?newbro=1, HIS SHEETS IN A PLAYER'S LOOK (card ART) ═══
   His run, standing and getting hit in a player's skin, trousers and boots
   (./newBroLook.js: the same file, its palette changed), each made into
   frames by the plain sheet's own steps (framesOf), held while the look is
   drawn and freed when newBroLook.js lets it go (its cap).  Until a look's
   sheet is in, his own colours are drawn (getNewBroLookFrame); yours is
   asked behind the loading screen (playerSkins preloadBodyAll, the preload
   law) and on a change of look (prewarmBody). */
const _looks = new Map();   /* look key -> { sheets: { 'pose-dir': frames | null }, done: promise } */
function _loadLook(key, skinT, pantsT, shoesT) {
  const slot = newBroLookAsk(key, skinT, pantsT, shoesT);
  if (!slot) return null;
  let L = _looks.get(key);
  if (L) return L;
  L = { sheets: Object.create(null), done: null };
  _looks.set(key, L);
  slot.drops.push(() => {
    if (_looks.get(key) === L) _looks.delete(key);
    for (const k of Object.keys(L.sheets)) releaseFrames(L.sheets[k]);
    L.sheets = Object.create(null);
  });
  const tasks = [];
  for (const pose of POSES) {
    if (!newBroPose(pose)) continue;
    for (const dir of SOURCE_DIRS) {
      if (POSE_DIRS[pose] && !POSE_DIRS[pose].includes(dir)) continue;
      const url = spriteUrl(pose, dir), sheet = url.split('?')[0].replace(/^.*\/newbro\//, '').replace(/\.png$/, '');
      tasks.push(newBroLookImage(url, sheet, skinT, pantsT, shoesT).then((img) => {
        const out = img ? framesOf(img, pose, dir) : null;
        if (out && !newBroLookHeld(key, slot)) { releaseFrames(out); return; }   /* dropped while it loaded */
        if (out) for (const t of out) t._btNewBroLook = key;   /* QA: the look on the body (mp-newbro) */
        L.sheets[pose + '-' + dir] = out;
      }).catch(() => {}));
    }
  }
  L.done = Promise.all(tasks);
  return L;
}
/** Load his drawn sheets in a look (targets [r, g, b] or null; `key`
 *  newBroLookKey's): the promise ends when every sheet is in or given up
 *  (his own colours drawn for it), at once for his own colours or no room. */
export function loadNewBroLook(key, skinT, pantsT, shoesT) {
  const L = NEWBRO && key ? _loadLook(key, skinT, pantsT, shoesT) : null;
  return L ? L.done : Promise.resolve();
}
/** His frame in a look (playerSkins getBodyFrame, a player's, never a
 *  townsperson's): the look's when in, else his own colours (getFrame). */
export function getNewBroLookFrame(key, skinT, pantsT, shoesT, pose, dir, frameIdx) {
  const L = _loadLook(key, skinT, pantsT, shoesT), set = L && L.sheets[pose + '-' + dir];
  if (!set || !set.length) return getFrame(pose, dir, frameIdx);
  return set[((frameIdx % set.length) + set.length) % set.length];
}

/* QA (mp-newbrolook): the looks held, their sheets and MB on the graphics
   chip; and a frame's mean brightness in a look and in his own colours
   (its solid pixels, off its canvas).  Never called by the game. */
if (typeof window !== 'undefined') {
  window.__btNewBroLooks = () => [..._looks].map(([key, L]) => {
    const srcs = new Set(Object.values(L.sheets).filter((f) => f && f[0]).map((f) => f[0].source));
    let bytes = 0;
    for (const s of srcs) bytes += s.width * s.height * 4 * (s.autoGenerateMipmaps ? 4 / 3 : 1);
    return { key, sheets: srcs.size, mb: +(bytes / 1048576).toFixed(2) };
  });
  const lum = (t) => {
    const c = t && t.source && t.source.resource, fr = t && t.frame;
    if (!c || !c.getContext || !fr) return null;
    const d = c.getContext('2d').getImageData(fr.x, fr.y, fr.width, fr.height).data;
    let n = 0, sum = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
    return n ? { n, lum: +(sum / n).toFixed(1) } : null;
  };
  window.__btNewBroLookLum = (key, pose, dir, f) => {
    const L = _looks.get(key), set = L && L.sheets[pose + '-' + dir];
    return { look: set ? lum(set[f % set.length]) : null, own: lum(getFrame(pose, dir, f)) };
  };
}

/** Kick off every (pose, dir) sheet load POSE_DIRS allows.  Idempotent;
 *  returns the same promise on subsequent calls so callers can
 *  `await loadPlayerSprites()` — pixiRenderer's preloadPlayerAssets does,
 *  which is what keeps new poses inside the intro gate (CLAUDE.md
 *  animation-preloading law) without a separate manifest entry. */
export function loadPlayerSprites() {
  if (loadPromise) return loadPromise;
  const tasks = [];
  for (const pose of POSES) {
    for (const dir of SOURCE_DIRS) {
      /* pickup, mine, and fish are south-only -- facing locks to 'down'
         during the loot-pickup freeze / mining / fishing gather, so we
         only ship one sheet and skip the other dir slots to avoid 404s.
         v2.3.1534: generalized to POSE_DIRS (dodge ships south + east). */
      if (POSE_DIRS[pose] && !POSE_DIRS[pose].includes(dir)) continue;
      tasks.push(loadSheet(pose, dir));
    }
  }
  loadPromise = Promise.all(tasks);
  return loadPromise;
}

/** Resolve a `facing` string into a (dir, mirror) for the sprite path.
 *  Accepts both the 4-cardinal values that BroTown's input system
 *  actually emits ('up'/'down'/'left'/'right') AND the 8-direction
 *  compass names if a future caller supplies them.
 */
export function resolveDirection(facing) {
  switch (facing) {
    /* 4-cardinal — what S._facing currently uses. */
    case 'right':      return { dir: 'east',       mirror: false };
    case 'left':       return { dir: 'east',       mirror: true };
    case 'up':         return { dir: 'north',      mirror: false };
    case 'down':       return { dir: 'south',      mirror: false };
    /* 8-compass — for any path that fills in diagonals. */
    case 'east':       return { dir: 'east',       mirror: false };
    case 'west':       return { dir: 'east',       mirror: true };
    case 'north':      return { dir: 'north',      mirror: false };
    case 'south':      return { dir: 'south',      mirror: false };
    case 'northeast':  return { dir: 'northeast',  mirror: false };
    case 'northwest':  return { dir: 'northeast',  mirror: true };
    case 'southwest':  return { dir: 'southwest',  mirror: false };
    case 'southeast':  return { dir: 'southwest',  mirror: true };
    default:           return { dir: 'south',      mirror: false };
  }
}

/** Pick the right Texture for (pose, dir, frameIdx).  Returns null if
 *  the sheet hasn't loaded yet — caller should fall back to procedural
 *  rendering for that frame. */
export function getFrame(pose, dir, frameIdx) {
  const set = manifest[pose] && manifest[pose][dir];
  if (!set || set.length === 0) { _later.due(pose + '-' + dir); return null; }   /* v2.3.3882: given up on, asked again */
  const safeIdx = ((frameIdx % set.length) + set.length) % set.length;
  return set[safeIdx];
}

/** How long the full animation cycle takes in ms for the given
 *  (pose, dir).  Jog defaults to JOG_DURATION_MS with a per-direction
 *  override map (e.g. northeast plays faster); stand is a 1s
 *  placeholder; hit is 250ms. */
export function cycleMs(pose, dir, armored) {
  if (newBroRun(pose)) return newBroLoopMs(dir);   /* v2.3.7165: ?newbro=1 -- his loop at the walk, a footstep (newBro.js STEP_MS) for each boot it lands */
  if (pose === 'jog') {
    /* v2.3.603: the NE/NW jog speed-up (v2.3.601, +35%) is for the NAKED body
       only; the armoured figure keeps its prior (slower) cadence.  So jog
       duration is armour-aware for the dirs in JOG_DURATION_ARMORED_BY_DIR. */
    if (armored && JOG_DURATION_ARMORED_BY_DIR[dir] != null) return JOG_DURATION_ARMORED_BY_DIR[dir];
    return JOG_DURATION_BY_DIR[dir] || JOG_DURATION_MS;
  }
  if (pose === 'hit') return HIT_DURATION_MS;
  if (pose === 'pickup') return PICKUP_DURATION_MS;
  if (pose === 'attack') return ATTACK_DURATION_MS;
  if (pose === 'mine') return MINE_DURATION_MS;
  if (pose === 'fish') return FISH_DURATION_MS;
  if (pose === 'dodge') return DODGE_DURATION_MS;
  return 1000;
}

/* ═══ v2.3.4077: THE LEGS KEEP PACE WITH THE FEET ═══
   The owner: "Character animation speed and actual speed is not matching!"
   A jog loop lasts as long as the ground takes to go one measured stride by
   (game/legSync.js JOG_STRIDE_PX, measured off these sheets by
   tools/measure_jog_stride.py -- a re-cut sheet re-measures, and its
   `--check` says when).  The renderer asks here for the bro it draws:
     state   where the held quantised speed lives (his display)
     dir     the sheet's facing (resolveDirection(...).dir)
     armored the cadence's armour (cycleMs)
     o       { speed (world px a second), mult (the sprint), scale (his size
               against the default), aimSlow (the old half-speed rule) }
   -> { cyc, base }: his loop now, and unsped by the sprint.  ?legsync=0 is
   the fixed cadences, exactly as before. */
export { JOG_STRIDE_PX } from '../game/legSync.js';
export const LEG_SYNC = legSyncOn(pageAddress());
/* v2.3.7165: ?newbro=1 -- his loop is by the walk in every facing (the
   stride table, JOG_STRIDE_PX, is today's art's): the facings without a
   stride there scale the loop by the speed, which is his */
const strideDir = (dir) => (NEWBRO ? 'north' : dir);
export function jogCycle(state, dir, armored, o) {
  return jogPace(state, {
    dir: strideDir(dir), fixedMs: cycleMs('jog', dir, armored),
    speed: o && o.speed, mult: o && o.mult, scale: o && o.scale, aimSlow: !!(o && o.aimSlow),
    sync: LEG_SYNC,
  });
}

/* v2.3.4077: world px a loop of this facing's jog covers at the default
   figure: the measured stride (north, south: the walk over the tuned loop).
   The townsfolk step by distance on the player's jog (entityRenderer
   npcWalkCell), so they read this; ?legsync=0 the old walk x tuned loop. */
export function jogStride(dir) {
  const fixed = cycleMs('jog', dir) || 1000;
  return LEG_SYNC ? jogStridePx(strideDir(dir), fixed) : LEG_WALK_SPEED * fixed / 1000;
}

/** Which authored dodge sheet a facing plays on, by dominant axis.
 *  Only south + east exist (see POSES); N/S map to the south sheet and
 *  E/W to the east sheet, with `mirror` set for the two western facings.
 *  Diagonals pick the east sheet — a diagonal roll reads as travelling
 *  sideways more than toward/away, and the east tumble is in profile. */
export function dodgeSheetDir(facing) {
  switch (facing) {
    case 'north': case 'up': return { dir: 'south', mirror: false };
    case 'south': case 'down': return { dir: 'south', mirror: false };
    case 'west': case 'left': return { dir: 'east', mirror: true };
    case 'northwest': case 'southwest': return { dir: 'east', mirror: true };
    default: return { dir: 'east', mirror: false };
  }
}

/** Frame count for a loaded (pose, dir) sheet.  Renderer uses this
 *  for jog so it can pick frameIdx based on the actual strip length
 *  instead of a hardcoded 24 (sheets are now variable: 24-35). */
export function frameCount(pose, dir) {
  const set = manifest[pose] && manifest[pose][dir];
  return set ? set.length : 0;
}

/** True if at least one sheet for the given pose has loaded.  Cheap
 *  check the renderer can use to gate the sprite path. */
export function hasPose(pose) {
  if (!manifest[pose]) return false;
  for (const dir of SOURCE_DIRS) {
    if (manifest[pose][dir]) return true;
  }
  return false;
}
