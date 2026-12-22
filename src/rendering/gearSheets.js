import { gearFrameViews } from './gearFrameViews.js';
import { heapTrimOn } from './heapTrim.js';
/* Layered gear sheets (paper-doll equipment).
 *
 * Each gear piece is a transparent sprite sheet that shares the body's exact
 * frame layout: public/sprites/gear/<slot>/<item>/<pose>-<dir>.png, a strip of
 * 256x256 frames in the same count/order as the body's <pose>-<dir>.png.  Frame
 * i of the gear is pixel-aligned to frame i of the body, so the renderer draws
 * it with the SAME transform as the body sprite -- no anchors, no angles.
 *
 * This module just loads + slices + caches frame textures (mirror of
 * playerSkins.buildBodySheet).  Mirroring of west/nw/se is handled by the caller
 * copying the body sprite's (negative) scale.x, so we always load the BASE dir.
 *
 * See docs/archive/root/gear-layer-spec.md.
 */

import { Cache, Rectangle, Texture } from 'pixi.js';
import { shirtFabric } from './shirtFabric.js';
import { asymmetricShirt } from './traits/shirtStyles.js';
import { gearSheetCanvas, dressShirtSheet, dressShirtStrip } from './gearBake.js';   /* v2.3.5014: the sheet's first steps (and a drawn shirt's composeShirt), shared with the body bake's worker */
import { parsePattern } from './traits/patternCatalog.js';   /* v2.3.5014: QA only (__btShirtWorkerCompare) */
import { artHash } from './traits/playerArt.js';   /* v2.3.1940: shared drawing key */
import { GEAR_SLOTS, GEAR_CATALOG } from './gearCatalog.js';
import { loadWebpOrPng, spriteUrls } from './webpImage.js'; /* v2.3.1122: prefer lossless WebP, fall back to PNG; v2.3.5014 spriteUrls, the same order for the worker */
import { bodyWorkerWanted, bakeOnWorker, noteWorkerSheet } from './bodyBake.js';   /* v2.3.5014: a drawn shirt dressed on the body bake's worker */
import { gearArt, gearArtSafe } from './gearVariants.js'; /* v2.3.1757: recoloured sets share their donor's sheets */
import { releaseCanvasSource } from './releaseCanvasTexture.js';   /* v2.3.3074 */
import { witnessCanvas } from './canvasWitness.js';   /* v2.3.3574: a picture Safari threw away is noticed */
import { p256Address, packedTwinAsNumbers } from './p256.js';   /* v2.3.3728: the effects from their 256-colour twins */
import { trimScanCell, trimCellOf, trimLayout } from './trimRules.js';   /* v2.3.4400: the packer's rules, apart from its canvases */
import { packTrimmedCore } from './trimPack.js';   /* v2.3.4930: packTrimmed's steps, shared with the body bake's worker */
import { keepAsImage } from './keepAsImage.js';   /* v2.3.3702: every strip packed here, kept as an image of itself */
import { KEEP_GPU_COPIES } from './gpuOnly.js';
import { gearNumbersKey, gearNumbersCanvas } from './gearNumbers.js';   /* v2.3.5000: the walking armour's pixels from its numbers */
import { noteMade } from '../debug/madeLog.js';   /* v2.3.5251: a packing slice's time on the page, by its hold's name */
import { sw, pageAddress } from '../game/switches.js';   /* v2.3.5316: the page's one reader (card T) */
import { litDeskTagGear } from './litDesk.js';   /* v2.3.6975 (card LIT, PR 15b): a computer's armour lit */
import { NEWBRO, newBroPose } from './newBro.js';   /* v2.3.7165: ?newbro=1, the new bro's run (card ART); his drawn poses */

/* ═══ v2.3.3702: A STRIP PACKED HERE IS KEPT AS AN IMAGE OF ITSELF ═══
 * The owner, 2026-10-28: "Memory seems to be the persistent bottleneck in
 * terms of performance in this game.  Getting that to run as low as possible
 * without sacrificing performance is the goal", and that night: "Keep running
 * tests through the night on memory fixes/improvements".
 *
 * Every picture this module packs is a canvas the page held whole for the
 * visit: the walking armour, belt and shirt sheets (_buildSheet), the body
 * sheets (sliceCropped: playerSprites' and playerSkins') and the effect,
 * townsfolk and head-piece strips (loadCroppedStrip).  Read back only by
 * drawImage (drawGearFrame, the masked bakes' createImageBitmap) and uploaded
 * from by Pixi.  At a Flame Fields fight that was 39 MB of the page's 81 MB of
 * canvases (mp-battlemem's census, a readable build), the armour sheets alone
 * 18 MB, every one of them held a second time on the graphics chip.
 *
 * So each is kept as an image of itself (keepAsImage.js, v2.3.3606's head
 * pieces): a PNG of its own pixels in an <img>, its canvas let go of.  The page
 * then holds the PNG's bytes for certain and the decoded pixels only while the
 * browser chooses to (it drops them under memory pressure and decodes again at
 * the next upload), where a canvas is held whole until the page closes; and
 * Safari's purge of a parked tab's canvases (TRAPS §250) can no longer blank
 * one.  drawImage takes an <img> as it takes a canvas, so no reader changes.
 * `quiet`: a sheet already on the chip is not sent to it again (the copy there
 * is these pixels).  Kept as canvases for the QA scenarios that compare packed
 * canvases byte for byte (`?gpucopies`, __btTrimVerify); `?keepimage=0` is the
 * game as it was. */
export function keepPackedAsImage(src) {
  if (!src || KEEP_GPU_COPIES) return;
  try { if (typeof window !== 'undefined' && window.__btTrimVerify === true) return; } catch (e) { /* kept */ }
  const cv = src.resource;
  const base = cv?.toBlob && Cache.has(cv) ? Cache.get(cv) : null;
  const kept = keepAsImage(src, Cache, { quiet: true });
  /* Only the slices are used. Texture.from(canvas) also made a full-sheet
     texture that keeps the old canvas in its destroy handler, even after
     Cache.remove. Detach it from the source's resize event once the PNG
     replaces the canvas. The slices still own the source. */
  if (base?.noFrame && base.source === src) kept.then((ok) => {
    if (ok && !base.destroyed && base.source === src) base.destroy(false);
  });
}

/* v2.3.5014: FRAME_W / FRAME_H moved to gearBake.js with the steps that read them */
/* v2.3.708: NE jog gear re-painted on the new 24-frame body cycle (see
   playerSprites VERSION 69); chain belt re-baked into the chest sheet. */
/* v2.3.748: + shirt/tshirt white-base sheets (all 5 base dirs by v2.3.754). */
/* v2.3.1053: + pickup-south sheets for chest/steelplate, legs/steelgreaves,
   and shirt/tshirt -- the loot-pickup freeze pose now shows the recoloured
   shirt + equipped plate instead of the bare body (owner-drawn art). */
/* v2.3.1054: pickup greaves rescaled +25% (owner) -- bump to refetch the PNG. */
/* v2.3.1123: + fish-south sheets for chest/steelplate, legs/steelgreaves, and
   shirt/tshirt -- the fishing pose now shows the equipped plate/greaves and the
   recoloured shirt (paper-doll, mirrors the cook stand-in). Each is a 4096x128
   32-frame strip aligned to fish-south.png; the armor tracks the body's per-
   frame lean, the shirt is a grayscale tint base with a 1px outline. */
/* v2.3.5014: STABLE_PRINT_POSES moved to gearBake.js with the dressing */
const GEAR_VERSION = '2.3.3685' /* v2.3.3685: shirt/tshirt fish-south -- the angler's forearm in front of his T-shirt (tools/gear/fish-forearm-front.mjs, 2,674 px on 20 of the 32 frames): the strip is frame 12's stamp shifted whole, cut along frame 12's forearm, and as he reels his forearm crosses higher, so the shirt was drawn over it and the reel hand came out from under its point -- the owner: 'the hand for fishing should be in front of the t shirt.  Right now it looks like it's going into his waistband'.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.3671: shirt/tshirt mine-south -- no pinholes (tools/gear/fill-mine-tee-holes.mjs, 154 px: one to six pixels enclosed by the tee on every frame, each showing the skin under it, filled with the tee's own colour) -- found by mp-pickwood's green miner, his tee dotted green.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.3645: belt/chainbelt jog-northeast -- the chain carried down to the greaves' top where it stopped one or two rows short (tools/gear/bridge-ne-belt.mjs, 47 px, frames 8, 11-14, 21, 23): in full iron the trousers showed through the seam at the waist, jogging north-east or north-west.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.3622: shirt/tshirt mine-south -- the hem reaches the pants on every frame (tools/gear/lower-mine-hem.mjs, 264 px: the hem as drawn moved down on 8 frames, frame 9's slit closed; in the pickaxe swing the tee rode up and showed a band of bare belly between its hem and the trousers) -- owner's list of 2026-10-26: 'The shirt shifts while mining'.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.2924: shirt/tshirt jog-south + jog-north -- the hem reaches the pants on every frame (tools/gear/lower-jog-hem.mjs, 116 px; south frame 2 was drawn two rows short right across the waist, north 10/15/16 one row) -- owner: 'The bottom t shirt on jog flickers a bit'.  Stale .webp twins deleted; CI mints them. */ /* v2.3.2923: shirt/tshirt jog-north -- the back collar holds its row under the crown on every frame (tools/gear/raise-north-collar.mjs, 116 px on frames 3, 4, 8, 10, 11, 21, copied from the neighbouring frame's own collar) -- owner: 'North jog t shirt has a very slight flicker near the neckline'.  The stale .webp is deleted; CI mints the new one. */ /* v2.3.2769: the tee's edge hugs the body's outer silhouette on the STAND sheets (tools/gear/hug-shirt-silhouette.mjs; the jog sheets are v2.3.2747's re-outline, below) -- owner: the idle-south shoulder outline was 'very thick'; it was the body's line and the tee's keyline side by side, 1 texel apart.  */ /* v2.3.2174: de-fringe sweep across the gear sheets (tools/sprite-defringe.py); see playerSprites VERSION 101 for why only colour moved. */ /* v2.3.2140: shirt/tshirt jog-east REVERTED to the artist's sealed art (c20c6ec5, v2.3.1995).  The two bakes on top of it -- the v2.3.2066 trailing sleeve and the v2.3.2078 reseal that patched its stair-stepped edge -- were compensating for a bug that was never in this sheet: the renderer's upper-arm capsule stamps a bare-skin body clone over the tee (found and fixed in v2.3.2134).  With the real cause fixed the bakes are not neutral, they are visible -- 1112 painted pixels, 252 of them the tee's near-black HEM, which the owner reported as "an extra line drawn on the problem shoulder".  Reverting puts back what the artist drew.  Bump refetches the PNG for every player; there is no .webp beside it. */ /* v2.3.2078: shirt/tshirt jog-east RE-SEALED after the sleeve bake (tools/gear/seal-shirt-edges.mjs --src=<the shipped sheet>).  v2.3.2066 drew the trailing sleeve ON TOP of art that v2.3.1995 had already sealed, and its cut -- perpendicular to the arm's axis, on a pixel grid -- left a stair-step of 1-2px skin runs along the tee's edge.  mp-southshirt measures exactly that and went from 0.21 px/frame to 8.29, on every one of the 28 frames, while every other facing stayed at 0-0.65: a 13x outlier that arrived with the sleeve.  The reseal is purely ADDITIVE -- 270 pixels added, 0 removed, 0 recoloured, and not one of them over transparent body, so the silhouette and the sleeve itself are untouched -- and takes the measure to 0.00/frame, better sealed than the pre-sleeve art it regressed from.  Bump also refetches the PNG, which has no .webp beside it. */ /* v2.3.2066: shirt/tshirt jog-east re-baked with a SLEEVE on the trailing arm (tools/gear/draw-trailing-sleeve.mjs).  Owner, four times: "The bare arm showing while jogging east wearing t shirt is still an issue."  The artist drew a sleeve on the near arm and none on the far one, so on frames 0-6 the trailing arm butts bare against the shirt's back edge -- measured, 13/28/30/39/22/19/14 px of bare skin in the 8 rows below the shirt's top row against 0/3/0/0/0/2/6 on frames 7-13, which reproduces v2.3.1999's split.  The sleeve is cut PERPENDICULAR TO THE ARM'S AXIS (TRAPS §30: a band along the shirt's edge instead is what made v2.3.2016's attempt look worse than the bug) and every written pixel takes THE BODY'S OWN ALPHA, so the character's silhouette is unchanged and the antialiased fringe cannot turn into pips.  Bare shoulder over one cycle 176px -> 19px.  jog-east only, which is also jog-west (mirrored); the other facings are measured in mp-shirtarm and left alone.  Bump also refetches the PNG, which has no .webp beside it. */ /* v2.3.1995: shirt stand/jog sheets re-sealed from the ORIGINAL art with the run scan measured on the whole frame instead of inside the shirt's bounding box (tools/gear/seal-shirt-edges.mjs) -- v2.3.1873's box-clipped scan mistook the tee's OPENINGS (neck hole, hem at the belly, the shoulder line where the body rises past the sleeve) for 2px slivers and filled them from the pixel they touch, which at an opening is the tee's own black keyline: the collar, the northeast waistline and the southwest shoulder caps all went 1px -> 3px and the owner reported all three off the character preview.  4176 of that pass's 6267 written pixels were near-black; this one writes 3684 (2261 near-black) and seals the real slivers BETTER by the untruncated measure (0-0.65px/frame residual against 1.4-4.2).  Bump also refetches the PNGs, which have no .webp beside them. */ /* v2.3.1873: shirt stand/jog sheets sealed at the edges (tools/gear/seal-shirt-edges.mjs) -- the tee was a pixel or two narrower than the body beneath it, so skin slivered along its edge as the frames changed; the stale .webp copies were deleted with the re-bake, so this bump also stops a CDN edge serving the old pair. */ /* NE jog gear sheets gain restored frame 23 in lockstep with the body (see playerSprites VERSION 99) */; /* v2.3.1573: NEW dodge-south/-east sheets for chest/steelplate, legs/steelgreaves and shirt/tshirt (tools/build-dodge-gear.mjs).  v2.3.1534 shipped the dodge roll body-only, so getGearFrame 404'd for the pose and a fully plated knight went BARE for the whole ~300ms tumble -- the same gap the hit-react pose had before v2.3.1477.  Split and sealed like the hit sheets, but the seal's neck-line rule was replaced: the roll INVERTS the body, so "below the neck" is meaningless on frame 5 where the head is the lowest thing on screen.  The protected set is instead the armoured art's own bare skin (head + hands, dilated 3px) and everything else uncovered is sealed, which also catches the edge slivers an enclosure test misses.  Keyline detection is structural rather than a brightness cut -- the armoured boots shade to (20,20,20) and a darkness threshold classified them as outline, leaving the boot out of the mask and sealing the body's boot to a black donor (a black slab on every standing frame).  v2.3.1481: east-jog fullset gorget trimmed on frames 3 and 15 (tools/fix_east_jog_collar.py) — owner: "there's a frame on armor east jog that looks like it rides too high up into the characters face".  Measured with each frame's own crown as the datum so the run bob can't confuse the reading: the collar's top edge sits at crown+19..22 on all 23 other frames and at crown+17 (f3) / crown+18 (f15), 16 columns wide, right across the jaw and past the ear.  Nothing else was wrong — the sheet never rises above the eye line, the head overlay draws ON TOP of the figure, and the FULLSET_HEAD_RES residuals are sub-pixel — so this is two frames of art, not a placement bug.  Trimmed to crown+19, which is also where the head sheet's chin ends on those frames, so no seam opens; the new top row is re-darkened to the sheet's own keyline value. v2.3.1480: NEW shirt/tshirt hit-<dir> (all five base dirs) + mine-south sheets (tools/fit_shirt_art.py, owner-generated art) — the SHIRT slot was the last gap in these two poses, and it is the one most players actually wear, so an unarmoured bro still flashed bare-chested on every hit taken and every ore swing.  Fitted like the plate but with two deliberate differences: the target is the TRUNK ONLY (erode the arms off the skin mask, keep the core that meets the trousers, grow it back geodesically) because a tee that chases the whole upper body ends up sleeved to the wrist; and there is NO seal, because a tee is SUPPOSED to leave the forearms and belly bare.  Head is cut out of every frame, and on mining so are the pickaxe and boulder (they draw in front — see v2.3.1478). v2.3.1478: NEW mine-south chest/legs sheets (tools/fit_mine_armor_art.py, owner-generated art) — the pickaxe swing had never shipped gear either, so the player mined bare-chested whatever they wore (owner: "it looked like there was no chest armor while I was mining the ore").  Same fit/split/seal as the hit sheets, plus two things this pose needs: the pickaxe and the ore boulder are BAKED INTO the body sheet and draw in FRONT of the character, so they are cut back out of the finished plate instead of being swallowed by it; and the pickaxe shaft is skin-coloured to the shared classifier (measured (165,116,70) vs skin (237,133,55)), so the skin rule there carries an extra red-minus-green test. v2.3.1477: NEW hit-<dir> chest/legs sheets for all five base dirs (tools/fit_hit_armor_art.py, owner-generated art). The 250 ms hit-react pose had never shipped gear, so getGearFrame 404'd and a fully plated knight flashed BARE every time they took a hit. The art is keyed, overlap-fitted at one constant scale per direction, split into chest/legs by the body region each pixel sits on, and SEALED: any body pixel below the neck the art misses is filled from the nearest lit armour pixel, so with both pieces worn there is zero uncovered body on all 30 frames (owner: "make sure you remove the body beneath completely ... otherwise AI drift will make the naked body beneath poke out"). v2.3.1471: fish chest/shirt re-placed — v2.3.1461's silhouette-correlation fit left ~2x the original's uncovered skin at the collar and rod hand (owner: "bare hand coming through the armor near the hand"); the plate now rides the body's own motion track (same de-wobble) and the residual exposure is sealed INTO the plate, so zero body skin shows under the armor on all 32 frames. v2.3.1462: stand-south/-northeast waist gaps steel-filled in the chest sheets (patch_stand_gear_gaps.py) — uncovered skin/pants strips between sleeve and cuirass at sword-grip height read as a "hole around the right hand" (owner); neck opening + between-leg shadows deliberately kept. v2.3.1461: fish re-bake take 2 — RIGID integer tracking (owner: v1459's per-row shear read "jittery and wobbly"; a plate is a shell, not rubber): one np.roll'd (dx,dy) per frame from the torso correlation track, median-cleaned, zero resampling; legs fully constant on the feet. v2.3.1459: fish-south chest/shirt/legs re-baked to TRACK the body (rebake_fish_gear.py) — the shipped sheets were ONE stamp translated with ~2.1x the body's sway; the v2.3.1216 runtime chest de-jitter table is deleted with it. v2.3.1457: SW fullset re-cut with the north/south protections — RELIEF 2px, connectivity-gated shelf erase, band-limited round-top (owner: backswing "shoulder ... clipped at the top"); jog-southwest-head.png regenerated from the same rows. v2.3.1456: east fullset edge cleanup — detached flecks + helmet antenna stubs removed, 1px notches filled, staircase corners soft-AA'd (owner: "lines look chewed up in the back"). v2.3.1393: east collar slit-fill under the jaw (fix_east_neck_collar.py). v2.3.1381: south fullset rebuilt on armor-anchored cuts (shoulder slivers). v2.3.1380: SW f1 two-band cut — face clear, pauldron kept (owner). v2.3.1379: north rebuilt on armor-anchored cuts (sliver flicker); SW f1 gray arcs stripped. v2.3.1378: SW f0-f2/f13-f14 helmet-edge leftovers shaved to the armor shelf (owner). v2.3.1377: southwest fullset rebuilt on armor-anchored per-frame neck cuts (owner frame list). v2.3.1373: chest hem belt extended a few px down (south/southwest/  v2.3.1559: the shirt's stranded hem line -- owner, reporting the belly line STILL there after v2.3.1557: it was never the greaves.  The shirt sheet's own bottom row is a solid black hem outline (stand-south row 70: 21 of 21 pixels below luminance 70), and it is deliberate art -- almost every shirt sheet has one.  With no leg armour it reads correctly as the shirt's edge against the pants.  With greaves on, the greaves' top edge sits BELOW it, so the hem is left stranded as a black bar floating across the belly with a sliver of pants under it -- which is what the owner has been looking at.  Confirmed by their own observation that the line is absent during a sword swing: the swing composites through a different path with its own torso art.  Each stranded hem pixel is replaced by the pixel directly ABOVE it, so it inherits the shirt's shading and tints with the player's chosen colour -- literally "fill that with the shirt color".  Only a bottom row that is >80% near-black is touched, and only on stand + jog (the poses you move around in): 1022px over 10 sheets.  NOTE this also removes the hem outline when NO leg armour is worn; white-on-green still separates cleanly by colour, but it is a change to the unarmoured look too.  v2.3.1557: the greaves' detached belly keyline removed -- owner: "while only wearing leg armor a line appears on idle south around the belly button: can you fill that with the shirt color".  Measured: legs/steelgreaves/stand-south carries TWO connected components at rows 64-65, 14px and 16px, 79% and 75% near-black, sitting FIVE rows above the greaves proper (which start at row 70) with nothing between them.  A detached dark bar floating above the armour is a keyline remnant, not armour, and because the legs layer draws AFTER the shirt it was painting a black line straight across the shirt at belly height.  Removing it does exactly what the owner asked without special-casing a colour: the shirt's own pixels now show through there and carry the player's tint automatically.  Swept every legs sheet on the same rule -- a component entirely above the main mass, under 40px, at least 60% near-black -- which also clears 1-2px black specks on four jog sheets and mine-south.  57px over 6 sheets; nothing connected to the armour is touched.  v2.3.1556: east collar trimmed off the FACE -- owner: "I'm seeing junk on the character's chin area.  It looks like an overly thick black outline of the shoulder pauldron slivering against the head upon movement".  Direct consequence of v2.3.1553 putting the head BEHIND the armour: the collar's own dark keyline reaches 7-8 rows above the head's bottom on most frames -- into the JAW, not just the neck -- and with the head no longer on top that black line now draws across the chin, moving frame to frame as the collar bobs.  Measured per frame: 22-73px of armour sit inside the head silhouette, 4-33px of it near-black.  Fixed by removing armour ONLY where it overlaps the head silhouette and only above the head's lowest 3 rows -- the chin and jaw are cleared, the collar still overlaps the neck so the head is not left floating.  This is the one cut in this whole sheet that CANNOT open a hole: every removed pixel has the head directly behind it by construction, and the composite silhouette is verified byte-for-byte unchanged (0 pixels lost).  K=4 and K=6 were rendered too and still leave black on the chin; K=3 clears it.  702px removed across 25 frames.  0 seams on all four directions.  v2.3.1554: jog-east back to its ORIGINAL 25-frame cycle -- owner: "I think the original jog cycle probably looked better but would it keep your progress with the pauldron rounding and correcting the head layer?".  It does, because those three fixes are independent of frame selection: the pauldron restore lives in the PIXELS of each frame (verified: +955px still present against the pre-restore sheet, 0 lost), the head-behind-shoulder fix is a DRAW-ORDER change in entityRenderer that never touches the sheets, and the head razor fix is a per-frame re-cut (H=24) that re-applies to whatever frames ship -- bottom-row flat run 3.9px here against 7.7px razored.  Only the frame SELECTION is reverted: v2.3.1550/1551/1553 dropped and re-picked frames to kill an arm bounce, and the owner judged the original cadence better in play.  The measurement work stands and is recorded in those commits if it is ever wanted back; the stride-position map (the board covers only 11 of 14 positions, missing 2, 3 and 12) is the durable finding and is what the ChatGPT template was built from.  v2.3.1553: east frame choice re-decided on the WHOLE FIGURE, and the head moved BEHIND the armour.  Owner: "you also didn't get the frame sequencing right due to a common problem with AI not being able to follow arm strides that alternate layers in that direction" -- correct, and it is a real flaw in what I measured.  v2.3.1551 picked between same-stride-position candidates by the rightmost pixel in the arm band, calling it 'the front fist'.  On a PROFILE that pixel belongs to whichever hand is furthest right, and the near and far hand SWAP across the cycle, so the signal jumps between two different arms and cannot order anything.  Re-deciding by whole-figure IoU against the body frame at that stride position -- which contains both arms and cannot be fooled by the swap -- independently reproduces the same 10 picks, so the selection itself was right; but it also says stride position 4 should NOT have been dropped (f3 scores 0.704 against the body, in range with the rest).  It was dropped only because the bogus fist signal dipped there.  East now ships all 11 stride positions the board draws: frames 0,1,3,5,19,20,8,9,10,11,13, doubled to 22, one frame per position with no duplicates (v2.3.1550's 22 doubled up positions 8 and 11, which was the 'not smooth' report).  Still 11 of 14 positions -- 2, 3 and 12 are simply not drawn on the board.  v2.3.1551: jog-east cadence, rebuilt on STRIDE POSITION -- owner: "do the frames selected need to be in the original sequence or can you reorder them?".  They can, and asking that is what found the real defect.  Matching each armour frame's LEG silhouette against the body's known-smooth 14-frame cycle gives every frame a stride position, and the board's 25 frames do not cover that cycle evenly: they land on only 11 of the 14 positions (2, 3 and 12 are never drawn) and pile 2-4 frames onto others.  Position 1 alone holds f1, f2, f15, f16 with the fist at 89, 84, 88 and 84 -- same legs, arm 5px apart.  Playing those consecutively is exactly the reported bounce: the legs stall while the arm jumps backwards.  v2.3.1550's contiguous drop missed this; its 11 frames still doubled up positions 8 and 11, which is the 'not very smooth' half of the report.  The sheet is now ONE frame per stride position, each chosen as the candidate whose fist best matches the body's at that position, ordered by position: frames 0,1,5,19,20,8,9,10,11,13 -- note 19 and 20 come from the board's second lap, which is legitimate because it is the same cycle and they carry the better arm.  Position 4 is dropped: its only art (f3/f17) has the fist at 85 where the body is at 90, an internal arm/leg mismatch no selection can fix.  Result: 10 poses, fist track 87 89 88 89 86 80 75 71 75 85, 2 reversals at a 2px deadband -- one peak, one trough, no leg stall.  Shipped doubled (20 frames) to hold the body's 2 swings per cycle.  Head sheet and both renderer tables take the identical selection.  CEILING: the board only draws 11 of 14 stride positions, so east can never be as smooth as the body without new art for positions 2, 3, 4 and 12.  v2.3.1550: jog-east cadence -- owner: "the back arm bounces off the back to go all the way behind the character again before swinging in front ... wondering if that can be achieved by just removing frames that don't align with the smooth cycle".  It can, and the frames are identifiable by measurement.  Tracking the front fist's X per frame, the BODY's own 14-frame cycle has exactly 2 direction reversals (one peak, one trough) -- a clean swing.  The 25-frame fullset had 10.  It is ~1.8 laps of that same 14-frame cycle (the body and chest sheets are literally 14 unique frames doubled to 28), and armour frames 2, 3 and 4 are drawn with the fist further back than the body has it at that phase -- 89 -> 84 -> 85 -> 86 -> 88 where the body runs 89 -> 90 -> 90 -> 90 -> 89 -- so the arm visibly retreats and re-advances mid-swing.  That is the bounce.  Dropping exactly {2,3,4} takes all three motion signals (fist X, arm span, leg stride) to 2 reversals; every other combination of drops leaves 4, which is the evidence those three frames are the defect and not a threshold choice.  The sheet ships as that smooth 11-frame cycle DOUBLED -- 22 frames -- because getGearFramePhased spreads a sheet evenly over one cycle, so two laps keeps the armoured run at the body's own 2 swings per cycle rather than the 1.79 the 25-frame sheet was giving.  Armoured and unarmoured now run at the same rate.  jog-east-head.png and FULLSET_CROWN/FULLSET_HEAD_RES east take the identical selection, so every head-to-armour pairing is preserved exactly.  v2.3.1549: east pauldrons restored FROM THE ORIGINAL BOARD -- the owner still had the full-armour jog-east sprite sheet and sent it (archived at assets/armor boards/fullset-steel-jog-east.png).  That is the actual source these figures were imported from in v2.3.1366, helmet and all, so it is the ground truth the chest sheet never was: re-imported through tools/import_fullset_board.py at the board's own 25 frames, it covers the shipped armour frame-for-frame at 0.97-0.99 (mean 0.988).  Restoring the missing armour then needs only to separate pauldron from helmet, and the data does that by itself -- measuring, per column, how far the board rises above the shipped top edge gives a cleanly bimodal split with ZERO columns at 8 or 9px: 473 columns rise 1-7px (the razored shoulder cap) and the rest rise 10px or more (the helmet).  MAXFILL=7 is that gap.  +778px over all 25 frames, 0 removed, and unlike the chest-sheet attempts 751 of those 778 are VISIBLE in play rather than 38, because this is the real outline rather than a cap hidden behind the head.  0 seams on all four directions after.  v2.3.1548: east joins the pauldron restore, on a correspondence that was MEASURED rather than assumed -- owner: "you have the original jog east torso armor sprites still.  Retrieve it" + "what if you took out the 3 frames from the torso sheet?".  Both right.  v2.3.1546 (reverted as v2.3.1547) paired the 25-frame fullset with the 28-frame chest sheet by scoring how much of the torso plate landed INSIDE the fullset -- worthless here, because a small plate scores ~1.00 against any frame it happens to fit inside, and rendered side by side the "matches" were unrelated poses.  The correspondence has to be measured against what BOTH sheets are registered to, the body: the chest sits inside its own body frame at 0.94 index-for-index, and the fullset is that same figure at the same scale, just headless (bbox 63px vs the body's 84, and 84-63 = 21 = exactly the east head height).  Matching the fullset's silhouette against the head-stripped body gives fullset 0..13 -> body 0..13 one-to-one, and fullset 14..24 -> the same cycle WITH THREE FRAMES DROPPED (3, 10, 13) -- the owner's three frames, found rather than guessed.  Mean silhouette agreement 0.94 (worst 0.88) at a constant (0,+2) offset, against 0.93-0.97 for the three directions that restored cleanly.  Still band-limited to the 8 rows below the figure's top edge, because even on the right map the chest sheet's sleeve edges differ by a pixel or two from the fullset's arm: 177px over 15 frames, of which 38 are visible in play (the head overlay covers the rest -- which is also why east never read as broken as north).  v2.3.1545: the jog fullset figures get back the armour the HELMET cuts took (tools/restore_fullset_pauldrons.py) -- owner, on jog north: "the very tips of the shoulder pauldron outlines get cut off in some frames ... the defect is in the standalone torso armor. It is not supposed to have that jagged chunk missing. The original sprite sheet art did not have that for jog north ... or maybe you cut it with the helmet still on it."  That last guess is right.  These figures were baked WITH a helmet and v2.3.1368-1379 cut it back off so the player's own head could show; the cuts were horizontal, so they took the tops of the PAULDRONS with the helmet and the domes came out razored flat with their keyline outline sliced away.  v2.3.1386 already answered one round of this ("pauldrons rounded -- no more razored flat line on jog north/south"), which is the tell that the CUT, not the art, is at fault.  The intact art was never lost: the same plate ships as its own torso sheet under gear/chest/steelplate for a partially-armoured player (v2.3.1372), with whole rounded pauldrons.  Measured, the two sheets are registered -- 93-97% of the torso's pixels land inside the fullset silhouette -- so the missing armour is put back from it.  STRICTLY ADDITIVE: written only where the fullset is transparent and the torso sheet has armour, so nothing else tuned into these sheets can regress and the helmet cannot return (the torso sheet has none in it).  north was losing 77px/frame, southwest 52, south 40.  EAST is skipped: its fullset plays 25 frames against the chest sheet's 28, so frame i is not the same pose in both.  After the restore the only armour outline the head still covers is the collar arch directly behind the neck, which is correct occlusion, and the seal re-check reports 0 seams on all four directions.  v2.3.1540: southwest fullset KEYLINED where it meets the jaw (tools/keyline_jaw.py) -- owner: "his chin turning into metal armor".  Removing the armour there is the instinctive fix and it does clear the jaw, but rendered on magenta it opens holes: the fullset REPLACES the body, so the armour touching the chin is the only thing drawn there.  Nothing is removed -- the armour pixels touching the head, in the jaw half only, are recoloured to the sheet's OWN darkest opaque value, the keyline it is already drawn with everywhere else.  The chin then has a clean dark edge instead of two mid-greys blending; no pixel loses alpha so no hole is possible, and the value is sampled rather than invented.  v2.3.1481: east-jog fullset gorget trimmed on frames 3 and 15 (tools/fix_east_jog_collar.py) — owner: "there's a frame on armor east jog that looks like it rides too high up into the characters face".  Measured with each frame's own crown as the datum so the run bob can't confuse the reading: the collar's top edge sits at crown+19..22 on all 23 other frames and at crown+17 (f3) / crown+18 (f15), 16 columns wide, right across the jaw and past the ear.  Nothing else was wrong — the sheet never rises above the eye line, the head overlay draws ON TOP of the figure, and the FULLSET_HEAD_RES residuals are sub-pixel — so this is two frames of art, not a placement bug.  Trimmed to crown+19, which is also where the head sheet's chin ends on those frames, so no seam opens; the new top row is re-darkened to the sheet's own keyline value. v2.3.1480: NEW shirt/tshirt hit-<dir> (all five base dirs) + mine-south sheets (tools/fit_shirt_art.py, owner-generated art) — the SHIRT slot was the last gap in these two poses, and it is the one most players actually wear, so an unarmoured bro still flashed bare-chested on every hit taken and every ore swing.  Fitted like the plate but with two deliberate differences: the target is the TRUNK ONLY (erode the arms off the skin mask, keep the core that meets the trousers, grow it back geodesically) because a tee that chases the whole upper body ends up sleeved to the wrist; and there is NO seal, because a tee is SUPPOSED to leave the forearms and belly bare.  Head is cut out of every frame, and on mining so are the pickaxe and boulder (they draw in front — see v2.3.1478). v2.3.1478: NEW mine-south chest/legs sheets (tools/fit_mine_armor_art.py, owner-generated art) — the pickaxe swing had never shipped gear either, so the player mined bare-chested whatever they wore (owner: "it looked like there was no chest armor while I was mining the ore").  Same fit/split/seal as the hit sheets, plus two things this pose needs: the pickaxe and the ore boulder are BAKED INTO the body sheet and draw in FRONT of the character, so they are cut back out of the finished plate instead of being swallowed by it; and the pickaxe shaft is skin-coloured to the shared classifier (measured (165,116,70) vs skin (237,133,55)), so the skin rule there carries an extra red-minus-green test. v2.3.1477: NEW hit-<dir> chest/legs sheets for all five base dirs (tools/fit_hit_armor_art.py, owner-generated art). The 250 ms hit-react pose had never shipped gear, so getGearFrame 404'd and a fully plated knight flashed BARE every time they took a hit. The art is keyed, overlap-fitted at one constant scale per direction, split into chest/legs by the body region each pixel sits on, and SEALED: any body pixel below the neck the art misses is filled from the nearest lit armour pixel, so with both pieces worn there is zero uncovered body on all 30 frames (owner: "make sure you remove the body beneath completely ... otherwise AI drift will make the naked body beneath poke out"). v2.3.1471: fish chest/shirt re-placed — v2.3.1461's silhouette-correlation fit left ~2x the original's uncovered skin at the collar and rod hand (owner: "bare hand coming through the armor near the hand"); the plate now rides the body's own motion track (same de-wobble) and the residual exposure is sealed INTO the plate, so zero body skin shows under the armor on all 32 frames. v2.3.1462: stand-south/-northeast waist gaps steel-filled in the chest sheets (patch_stand_gear_gaps.py) — uncovered skin/pants strips between sleeve and cuirass at sword-grip height read as a "hole around the right hand" (owner); neck opening + between-leg shadows deliberately kept. v2.3.1461: fish re-bake take 2 — RIGID integer tracking (owner: v1459's per-row shear read "jittery and wobbly"; a plate is a shell, not rubber): one np.roll'd (dx,dy) per frame from the torso correlation track, median-cleaned, zero resampling; legs fully constant on the feet. v2.3.1459: fish-south chest/shirt/legs re-baked to TRACK the body (rebake_fish_gear.py) — the shipped sheets were ONE stamp translated with ~2.1x the body's sway; the v2.3.1216 runtime chest de-jitter table is deleted with it. v2.3.1457: SW fullset re-cut with the north/south protections — RELIEF 2px, connectivity-gated shelf erase, band-limited round-top (owner: backswing "shoulder ... clipped at the top"); jog-southwest-head.png regenerated from the same rows. v2.3.1456: east fullset edge cleanup — detached flecks + helmet antenna stubs removed, 1px notches filled, staircase corners soft-AA'd (owner: "lines look chewed up in the back"). v2.3.1393: east collar slit-fill under the jaw (fix_east_neck_collar.py). v2.3.1381: south fullset rebuilt on armor-anchored cuts (shoulder slivers). v2.3.1380: SW f1 two-band cut — face clear, pauldron kept (owner). v2.3.1379: north rebuilt on armor-anchored cuts (sliver flicker); SW f1 gray arcs stripped. v2.3.1378: SW f0-f2/f13-f14 helmet-edge leftovers shaved to the armor shelf (owner). v2.3.1377: southwest fullset rebuilt on armor-anchored per-frame neck cuts (owner frame list). v2.3.1373: chest hem belt extended a few px down (south/southwest/ /* v2.3.2747: the tee's keyline re-drawn on its current edge in every JOG frame (tools/gear/reoutline-shirt.mjs; the stand sheets never flickered and are untouched) -- the edge seal of v2.3.1873 had left it buried a pixel inside a white rim on some frames and not others, which the owner saw as static on the run.  PNGs only: optimize-assets.yml re-mints the .webp twins from them on the push that carries them, and the client prefers the twin, so the new tee shows once the bot's commit is in. */ /* v2.3.2174: de-fringe sweep across the gear sheets (tools/sprite-defringe.py); see playerSprites VERSION 101 for why only colour moved. */ /* v2.3.2140: shirt/tshirt jog-east REVERTED to the artist's sealed art (c20c6ec5, v2.3.1995).  The two bakes on top of it -- the v2.3.2066 trailing sleeve and the v2.3.2078 reseal that patched its stair-stepped edge -- were compensating for a bug that was never in this sheet: the renderer's upper-arm capsule stamps a bare-skin body clone over the tee (found and fixed in v2.3.2134).  With the real cause fixed the bakes are not neutral, they are visible -- 1112 painted pixels, 252 of them the tee's near-black HEM, which the owner reported as "an extra line drawn on the problem shoulder".  Reverting puts back what the artist drew.  Bump refetches the PNG for every player; there is no .webp beside it. */ /* v2.3.2078: shirt/tshirt jog-east RE-SEALED after the sleeve bake (tools/gear/seal-shirt-edges.mjs --src=<the shipped sheet>).  v2.3.2066 drew the trailing sleeve ON TOP of art that v2.3.1995 had already sealed, and its cut -- perpendicular to the arm's axis, on a pixel grid -- left a stair-step of 1-2px skin runs along the tee's edge.  mp-southshirt measures exactly that and went from 0.21 px/frame to 8.29, on every one of the 28 frames, while every other facing stayed at 0-0.65: a 13x outlier that arrived with the sleeve.  The reseal is purely ADDITIVE -- 270 pixels added, 0 removed, 0 recoloured, and not one of them over transparent body, so the silhouette and the sleeve itself are untouched -- and takes the measure to 0.00/frame, better sealed than the pre-sleeve art it regressed from.  Bump also refetches the PNG, which has no .webp beside it. */ /* v2.3.2066: shirt/tshirt jog-east re-baked with a SLEEVE on the trailing arm (tools/gear/draw-trailing-sleeve.mjs).  Owner, four times: "The bare arm showing while jogging east wearing t shirt is still an issue."  The artist drew a sleeve on the near arm and none on the far one, so on frames 0-6 the trailing arm butts bare against the shirt's back edge -- measured, 13/28/30/39/22/19/14 px of bare skin in the 8 rows below the shirt's top row against 0/3/0/0/0/2/6 on frames 7-13, which reproduces v2.3.1999's split.  The sleeve is cut PERPENDICULAR TO THE ARM'S AXIS (TRAPS §30: a band along the shirt's edge instead is what made v2.3.2016's attempt look worse than the bug) and every written pixel takes THE BODY'S OWN ALPHA, so the character's silhouette is unchanged and the antialiased fringe cannot turn into pips.  Bare shoulder over one cycle 176px -> 19px.  jog-east only, which is also jog-west (mirrored); the other facings are measured in mp-shirtarm and left alone.  Bump also refetches the PNG, which has no .webp beside it. */ /* v2.3.1995: shirt stand/jog sheets re-sealed from the ORIGINAL art with the run scan measured on the whole frame instead of inside the shirt's bounding box (tools/gear/seal-shirt-edges.mjs) -- v2.3.1873's box-clipped scan mistook the tee's OPENINGS (neck hole, hem at the belly, the shoulder line where the body rises past the sleeve) for 2px slivers and filled them from the pixel they touch, which at an opening is the tee's own black keyline: the collar, the northeast waistline and the southwest shoulder caps all went 1px -> 3px and the owner reported all three off the character preview.  4176 of that pass's 6267 written pixels were near-black; this one writes 3684 (2261 near-black) and seals the real slivers BETTER by the untruncated measure (0-0.65px/frame residual against 1.4-4.2).  Bump also refetches the PNGs, which have no .webp beside them. */ /* v2.3.1873: shirt stand/jog sheets sealed at the edges (tools/gear/seal-shirt-edges.mjs) -- the tee was a pixel or two narrower than the body beneath it, so skin slivered along its edge as the frames changed; the stale .webp copies were deleted with the re-bake, so this bump also stops a CDN edge serving the old pair. */ /* NE jog gear sheets gain restored frame 23 in lockstep with the body (see playerSprites VERSION 99) */; /* v2.3.1573: NEW dodge-south/-east sheets for chest/steelplate, legs/steelgreaves and shirt/tshirt (tools/build-dodge-gear.mjs).  v2.3.1534 shipped the dodge roll body-only, so getGearFrame 404'd for the pose and a fully plated knight went BARE for the whole ~300ms tumble -- the same gap the hit-react pose had before v2.3.1477.  Split and sealed like the hit sheets, but the seal's neck-line rule was replaced: the roll INVERTS the body, so "below the neck" is meaningless on frame 5 where the head is the lowest thing on screen.  The protected set is instead the armoured art's own bare skin (head + hands, dilated 3px) and everything else uncovered is sealed, which also catches the edge slivers an enclosure test misses.  Keyline detection is structural rather than a brightness cut -- the armoured boots shade to (20,20,20) and a darkness threshold classified them as outline, leaving the boot out of the mask and sealing the body's boot to a black donor (a black slab on every standing frame).  v2.3.1481: east-jog fullset gorget trimmed on frames 3 and 15 (tools/fix_east_jog_collar.py) — owner: "there's a frame on armor east jog that looks like it rides too high up into the characters face".  Measured with each frame's own crown as the datum so the run bob can't confuse the reading: the collar's top edge sits at crown+19..22 on all 23 other frames and at crown+17 (f3) / crown+18 (f15), 16 columns wide, right across the jaw and past the ear.  Nothing else was wrong — the sheet never rises above the eye line, the head overlay draws ON TOP of the figure, and the FULLSET_HEAD_RES residuals are sub-pixel — so this is two frames of art, not a placement bug.  Trimmed to crown+19, which is also where the head sheet's chin ends on those frames, so no seam opens; the new top row is re-darkened to the sheet's own keyline value. v2.3.1480: NEW shirt/tshirt hit-<dir> (all five base dirs) + mine-south sheets (tools/fit_shirt_art.py, owner-generated art) — the SHIRT slot was the last gap in these two poses, and it is the one most players actually wear, so an unarmoured bro still flashed bare-chested on every hit taken and every ore swing.  Fitted like the plate but with two deliberate differences: the target is the TRUNK ONLY (erode the arms off the skin mask, keep the core that meets the trousers, grow it back geodesically) because a tee that chases the whole upper body ends up sleeved to the wrist; and there is NO seal, because a tee is SUPPOSED to leave the forearms and belly bare.  Head is cut out of every frame, and on mining so are the pickaxe and boulder (they draw in front — see v2.3.1478). v2.3.1478: NEW mine-south chest/legs sheets (tools/fit_mine_armor_art.py, owner-generated art) — the pickaxe swing had never shipped gear either, so the player mined bare-chested whatever they wore (owner: "it looked like there was no chest armor while I was mining the ore").  Same fit/split/seal as the hit sheets, plus two things this pose needs: the pickaxe and the ore boulder are BAKED INTO the body sheet and draw in FRONT of the character, so they are cut back out of the finished plate instead of being swallowed by it; and the pickaxe shaft is skin-coloured to the shared classifier (measured (165,116,70) vs skin (237,133,55)), so the skin rule there carries an extra red-minus-green test. v2.3.1477: NEW hit-<dir> chest/legs sheets for all five base dirs (tools/fit_hit_armor_art.py, owner-generated art). The 250 ms hit-react pose had never shipped gear, so getGearFrame 404'd and a fully plated knight flashed BARE every time they took a hit. The art is keyed, overlap-fitted at one constant scale per direction, split into chest/legs by the body region each pixel sits on, and SEALED: any body pixel below the neck the art misses is filled from the nearest lit armour pixel, so with both pieces worn there is zero uncovered body on all 30 frames (owner: "make sure you remove the body beneath completely ... otherwise AI drift will make the naked body beneath poke out"). v2.3.1471: fish chest/shirt re-placed — v2.3.1461's silhouette-correlation fit left ~2x the original's uncovered skin at the collar and rod hand (owner: "bare hand coming through the armor near the hand"); the plate now rides the body's own motion track (same de-wobble) and the residual exposure is sealed INTO the plate, so zero body skin shows under the armor on all 32 frames. v2.3.1462: stand-south/-northeast waist gaps steel-filled in the chest sheets (patch_stand_gear_gaps.py) — uncovered skin/pants strips between sleeve and cuirass at sword-grip height read as a "hole around the right hand" (owner); neck opening + between-leg shadows deliberately kept. v2.3.1461: fish re-bake take 2 — RIGID integer tracking (owner: v1459's per-row shear read "jittery and wobbly"; a plate is a shell, not rubber): one np.roll'd (dx,dy) per frame from the torso correlation track, median-cleaned, zero resampling; legs fully constant on the feet. v2.3.1459: fish-south chest/shirt/legs re-baked to TRACK the body (rebake_fish_gear.py) — the shipped sheets were ONE stamp translated with ~2.1x the body's sway; the v2.3.1216 runtime chest de-jitter table is deleted with it. v2.3.1457: SW fullset re-cut with the north/south protections — RELIEF 2px, connectivity-gated shelf erase, band-limited round-top (owner: backswing "shoulder ... clipped at the top"); jog-southwest-head.png regenerated from the same rows. v2.3.1456: east fullset edge cleanup — detached flecks + helmet antenna stubs removed, 1px notches filled, staircase corners soft-AA'd (owner: "lines look chewed up in the back"). v2.3.1393: east collar slit-fill under the jaw (fix_east_neck_collar.py). v2.3.1381: south fullset rebuilt on armor-anchored cuts (shoulder slivers). v2.3.1380: SW f1 two-band cut — face clear, pauldron kept (owner). v2.3.1379: north rebuilt on armor-anchored cuts (sliver flicker); SW f1 gray arcs stripped. v2.3.1378: SW f0-f2/f13-f14 helmet-edge leftovers shaved to the armor shelf (owner). v2.3.1377: southwest fullset rebuilt on armor-anchored per-frame neck cuts (owner frame list). v2.3.1373: chest hem belt extended a few px down (south/southwest/  v2.3.1559: the shirt's stranded hem line -- owner, reporting the belly line STILL there after v2.3.1557: it was never the greaves.  The shirt sheet's own bottom row is a solid black hem outline (stand-south row 70: 21 of 21 pixels below luminance 70), and it is deliberate art -- almost every shirt sheet has one.  With no leg armour it reads correctly as the shirt's edge against the pants.  With greaves on, the greaves' top edge sits BELOW it, so the hem is left stranded as a black bar floating across the belly with a sliver of pants under it -- which is what the owner has been looking at.  Confirmed by their own observation that the line is absent during a sword swing: the swing composites through a different path with its own torso art.  Each stranded hem pixel is replaced by the pixel directly ABOVE it, so it inherits the shirt's shading and tints with the player's chosen colour -- literally "fill that with the shirt color".  Only a bottom row that is >80% near-black is touched, and only on stand + jog (the poses you move around in): 1022px over 10 sheets.  NOTE this also removes the hem outline when NO leg armour is worn; white-on-green still separates cleanly by colour, but it is a change to the unarmoured look too.  v2.3.1557: the greaves' detached belly keyline removed -- owner: "while only wearing leg armor a line appears on idle south around the belly button: can you fill that with the shirt color".  Measured: legs/steelgreaves/stand-south carries TWO connected components at rows 64-65, 14px and 16px, 79% and 75% near-black, sitting FIVE rows above the greaves proper (which start at row 70) with nothing between them.  A detached dark bar floating above the armour is a keyline remnant, not armour, and because the legs layer draws AFTER the shirt it was painting a black line straight across the shirt at belly height.  Removing it does exactly what the owner asked without special-casing a colour: the shirt's own pixels now show through there and carry the player's tint automatically.  Swept every legs sheet on the same rule -- a component entirely above the main mass, under 40px, at least 60% near-black -- which also clears 1-2px black specks on four jog sheets and mine-south.  57px over 6 sheets; nothing connected to the armour is touched.  v2.3.1556: east collar trimmed off the FACE -- owner: "I'm seeing junk on the character's chin area.  It looks like an overly thick black outline of the shoulder pauldron slivering against the head upon movement".  Direct consequence of v2.3.1553 putting the head BEHIND the armour: the collar's own dark keyline reaches 7-8 rows above the head's bottom on most frames -- into the JAW, not just the neck -- and with the head no longer on top that black line now draws across the chin, moving frame to frame as the collar bobs.  Measured per frame: 22-73px of armour sit inside the head silhouette, 4-33px of it near-black.  Fixed by removing armour ONLY where it overlaps the head silhouette and only above the head's lowest 3 rows -- the chin and jaw are cleared, the collar still overlaps the neck so the head is not left floating.  This is the one cut in this whole sheet that CANNOT open a hole: every removed pixel has the head directly behind it by construction, and the composite silhouette is verified byte-for-byte unchanged (0 pixels lost).  K=4 and K=6 were rendered too and still leave black on the chin; K=3 clears it.  702px removed across 25 frames.  0 seams on all four directions.  v2.3.1554: jog-east back to its ORIGINAL 25-frame cycle -- owner: "I think the original jog cycle probably looked better but would it keep your progress with the pauldron rounding and correcting the head layer?".  It does, because those three fixes are independent of frame selection: the pauldron restore lives in the PIXELS of each frame (verified: +955px still present against the pre-restore sheet, 0 lost), the head-behind-shoulder fix is a DRAW-ORDER change in entityRenderer that never touches the sheets, and the head razor fix is a per-frame re-cut (H=24) that re-applies to whatever frames ship -- bottom-row flat run 3.9px here against 7.7px razored.  Only the frame SELECTION is reverted: v2.3.1550/1551/1553 dropped and re-picked frames to kill an arm bounce, and the owner judged the original cadence better in play.  The measurement work stands and is recorded in those commits if it is ever wanted back; the stride-position map (the board covers only 11 of 14 positions, missing 2, 3 and 12) is the durable finding and is what the ChatGPT template was built from.  v2.3.1553: east frame choice re-decided on the WHOLE FIGURE, and the head moved BEHIND the armour.  Owner: "you also didn't get the frame sequencing right due to a common problem with AI not being able to follow arm strides that alternate layers in that direction" -- correct, and it is a real flaw in what I measured.  v2.3.1551 picked between same-stride-position candidates by the rightmost pixel in the arm band, calling it 'the front fist'.  On a PROFILE that pixel belongs to whichever hand is furthest right, and the near and far hand SWAP across the cycle, so the signal jumps between two different arms and cannot order anything.  Re-deciding by whole-figure IoU against the body frame at that stride position -- which contains both arms and cannot be fooled by the swap -- independently reproduces the same 10 picks, so the selection itself was right; but it also says stride position 4 should NOT have been dropped (f3 scores 0.704 against the body, in range with the rest).  It was dropped only because the bogus fist signal dipped there.  East now ships all 11 stride positions the board draws: frames 0,1,3,5,19,20,8,9,10,11,13, doubled to 22, one frame per position with no duplicates (v2.3.1550's 22 doubled up positions 8 and 11, which was the 'not smooth' report).  Still 11 of 14 positions -- 2, 3 and 12 are simply not drawn on the board.  v2.3.1551: jog-east cadence, rebuilt on STRIDE POSITION -- owner: "do the frames selected need to be in the original sequence or can you reorder them?".  They can, and asking that is what found the real defect.  Matching each armour frame's LEG silhouette against the body's known-smooth 14-frame cycle gives every frame a stride position, and the board's 25 frames do not cover that cycle evenly: they land on only 11 of the 14 positions (2, 3 and 12 are never drawn) and pile 2-4 frames onto others.  Position 1 alone holds f1, f2, f15, f16 with the fist at 89, 84, 88 and 84 -- same legs, arm 5px apart.  Playing those consecutively is exactly the reported bounce: the legs stall while the arm jumps backwards.  v2.3.1550's contiguous drop missed this; its 11 frames still doubled up positions 8 and 11, which is the 'not very smooth' half of the report.  The sheet is now ONE frame per stride position, each chosen as the candidate whose fist best matches the body's at that position, ordered by position: frames 0,1,5,19,20,8,9,10,11,13 -- note 19 and 20 come from the board's second lap, which is legitimate because it is the same cycle and they carry the better arm.  Position 4 is dropped: its only art (f3/f17) has the fist at 85 where the body is at 90, an internal arm/leg mismatch no selection can fix.  Result: 10 poses, fist track 87 89 88 89 86 80 75 71 75 85, 2 reversals at a 2px deadband -- one peak, one trough, no leg stall.  Shipped doubled (20 frames) to hold the body's 2 swings per cycle.  Head sheet and both renderer tables take the identical selection.  CEILING: the board only draws 11 of 14 stride positions, so east can never be as smooth as the body without new art for positions 2, 3, 4 and 12.  v2.3.1550: jog-east cadence -- owner: "the back arm bounces off the back to go all the way behind the character again before swinging in front ... wondering if that can be achieved by just removing frames that don't align with the smooth cycle".  It can, and the frames are identifiable by measurement.  Tracking the front fist's X per frame, the BODY's own 14-frame cycle has exactly 2 direction reversals (one peak, one trough) -- a clean swing.  The 25-frame fullset had 10.  It is ~1.8 laps of that same 14-frame cycle (the body and chest sheets are literally 14 unique frames doubled to 28), and armour frames 2, 3 and 4 are drawn with the fist further back than the body has it at that phase -- 89 -> 84 -> 85 -> 86 -> 88 where the body runs 89 -> 90 -> 90 -> 90 -> 89 -- so the arm visibly retreats and re-advances mid-swing.  That is the bounce.  Dropping exactly {2,3,4} takes all three motion signals (fist X, arm span, leg stride) to 2 reversals; every other combination of drops leaves 4, which is the evidence those three frames are the defect and not a threshold choice.  The sheet ships as that smooth 11-frame cycle DOUBLED -- 22 frames -- because getGearFramePhased spreads a sheet evenly over one cycle, so two laps keeps the armoured run at the body's own 2 swings per cycle rather than the 1.79 the 25-frame sheet was giving.  Armoured and unarmoured now run at the same rate.  jog-east-head.png and FULLSET_CROWN/FULLSET_HEAD_RES east take the identical selection, so every head-to-armour pairing is preserved exactly.  v2.3.1549: east pauldrons restored FROM THE ORIGINAL BOARD -- the owner still had the full-armour jog-east sprite sheet and sent it (archived at assets/armor boards/fullset-steel-jog-east.png).  That is the actual source these figures were imported from in v2.3.1366, helmet and all, so it is the ground truth the chest sheet never was: re-imported through tools/import_fullset_board.py at the board's own 25 frames, it covers the shipped armour frame-for-frame at 0.97-0.99 (mean 0.988).  Restoring the missing armour then needs only to separate pauldron from helmet, and the data does that by itself -- measuring, per column, how far the board rises above the shipped top edge gives a cleanly bimodal split with ZERO columns at 8 or 9px: 473 columns rise 1-7px (the razored shoulder cap) and the rest rise 10px or more (the helmet).  MAXFILL=7 is that gap.  +778px over all 25 frames, 0 removed, and unlike the chest-sheet attempts 751 of those 778 are VISIBLE in play rather than 38, because this is the real outline rather than a cap hidden behind the head.  0 seams on all four directions after.  v2.3.1548: east joins the pauldron restore, on a correspondence that was MEASURED rather than assumed -- owner: "you have the original jog east torso armor sprites still.  Retrieve it" + "what if you took out the 3 frames from the torso sheet?".  Both right.  v2.3.1546 (reverted as v2.3.1547) paired the 25-frame fullset with the 28-frame chest sheet by scoring how much of the torso plate landed INSIDE the fullset -- worthless here, because a small plate scores ~1.00 against any frame it happens to fit inside, and rendered side by side the "matches" were unrelated poses.  The correspondence has to be measured against what BOTH sheets are registered to, the body: the chest sits inside its own body frame at 0.94 index-for-index, and the fullset is that same figure at the same scale, just headless (bbox 63px vs the body's 84, and 84-63 = 21 = exactly the east head height).  Matching the fullset's silhouette against the head-stripped body gives fullset 0..13 -> body 0..13 one-to-one, and fullset 14..24 -> the same cycle WITH THREE FRAMES DROPPED (3, 10, 13) -- the owner's three frames, found rather than guessed.  Mean silhouette agreement 0.94 (worst 0.88) at a constant (0,+2) offset, against 0.93-0.97 for the three directions that restored cleanly.  Still band-limited to the 8 rows below the figure's top edge, because even on the right map the chest sheet's sleeve edges differ by a pixel or two from the fullset's arm: 177px over 15 frames, of which 38 are visible in play (the head overlay covers the rest -- which is also why east never read as broken as north).  v2.3.1545: the jog fullset figures get back the armour the HELMET cuts took (tools/restore_fullset_pauldrons.py) -- owner, on jog north: "the very tips of the shoulder pauldron outlines get cut off in some frames ... the defect is in the standalone torso armor. It is not supposed to have that jagged chunk missing. The original sprite sheet art did not have that for jog north ... or maybe you cut it with the helmet still on it."  That last guess is right.  These figures were baked WITH a helmet and v2.3.1368-1379 cut it back off so the player's own head could show; the cuts were horizontal, so they took the tops of the PAULDRONS with the helmet and the domes came out razored flat with their keyline outline sliced away.  v2.3.1386 already answered one round of this ("pauldrons rounded -- no more razored flat line on jog north/south"), which is the tell that the CUT, not the art, is at fault.  The intact art was never lost: the same plate ships as its own torso sheet under gear/chest/steelplate for a partially-armoured player (v2.3.1372), with whole rounded pauldrons.  Measured, the two sheets are registered -- 93-97% of the torso's pixels land inside the fullset silhouette -- so the missing armour is put back from it.  STRICTLY ADDITIVE: written only where the fullset is transparent and the torso sheet has armour, so nothing else tuned into these sheets can regress and the helmet cannot return (the torso sheet has none in it).  north was losing 77px/frame, southwest 52, south 40.  EAST is skipped: its fullset plays 25 frames against the chest sheet's 28, so frame i is not the same pose in both.  After the restore the only armour outline the head still covers is the collar arch directly behind the neck, which is correct occlusion, and the seal re-check reports 0 seams on all four directions.  v2.3.1540: southwest fullset KEYLINED where it meets the jaw (tools/keyline_jaw.py) -- owner: "his chin turning into metal armor".  Removing the armour there is the instinctive fix and it does clear the jaw, but rendered on magenta it opens holes: the fullset REPLACES the body, so the armour touching the chin is the only thing drawn there.  Nothing is removed -- the armour pixels touching the head, in the jaw half only, are recoloured to the sheet's OWN darkest opaque value, the keyline it is already drawn with everywhere else.  The chin then has a clean dark edge instead of two mid-greys blending; no pixel loses alpha so no hole is possible, and the value is sampled rather than invented.  v2.3.1481: east-jog fullset gorget trimmed on frames 3 and 15 (tools/fix_east_jog_collar.py) — owner: "there's a frame on armor east jog that looks like it rides too high up into the characters face".  Measured with each frame's own crown as the datum so the run bob can't confuse the reading: the collar's top edge sits at crown+19..22 on all 23 other frames and at crown+17 (f3) / crown+18 (f15), 16 columns wide, right across the jaw and past the ear.  Nothing else was wrong — the sheet never rises above the eye line, the head overlay draws ON TOP of the figure, and the FULLSET_HEAD_RES residuals are sub-pixel — so this is two frames of art, not a placement bug.  Trimmed to crown+19, which is also where the head sheet's chin ends on those frames, so no seam opens; the new top row is re-darkened to the sheet's own keyline value. v2.3.1480: NEW shirt/tshirt hit-<dir> (all five base dirs) + mine-south sheets (tools/fit_shirt_art.py, owner-generated art) — the SHIRT slot was the last gap in these two poses, and it is the one most players actually wear, so an unarmoured bro still flashed bare-chested on every hit taken and every ore swing.  Fitted like the plate but with two deliberate differences: the target is the TRUNK ONLY (erode the arms off the skin mask, keep the core that meets the trousers, grow it back geodesically) because a tee that chases the whole upper body ends up sleeved to the wrist; and there is NO seal, because a tee is SUPPOSED to leave the forearms and belly bare.  Head is cut out of every frame, and on mining so are the pickaxe and boulder (they draw in front — see v2.3.1478). v2.3.1478: NEW mine-south chest/legs sheets (tools/fit_mine_armor_art.py, owner-generated art) — the pickaxe swing had never shipped gear either, so the player mined bare-chested whatever they wore (owner: "it looked like there was no chest armor while I was mining the ore").  Same fit/split/seal as the hit sheets, plus two things this pose needs: the pickaxe and the ore boulder are BAKED INTO the body sheet and draw in FRONT of the character, so they are cut back out of the finished plate instead of being swallowed by it; and the pickaxe shaft is skin-coloured to the shared classifier (measured (165,116,70) vs skin (237,133,55)), so the skin rule there carries an extra red-minus-green test. v2.3.1477: NEW hit-<dir> chest/legs sheets for all five base dirs (tools/fit_hit_armor_art.py, owner-generated art). The 250 ms hit-react pose had never shipped gear, so getGearFrame 404'd and a fully plated knight flashed BARE every time they took a hit. The art is keyed, overlap-fitted at one constant scale per direction, split into chest/legs by the body region each pixel sits on, and SEALED: any body pixel below the neck the art misses is filled from the nearest lit armour pixel, so with both pieces worn there is zero uncovered body on all 30 frames (owner: "make sure you remove the body beneath completely ... otherwise AI drift will make the naked body beneath poke out"). v2.3.1471: fish chest/shirt re-placed — v2.3.1461's silhouette-correlation fit left ~2x the original's uncovered skin at the collar and rod hand (owner: "bare hand coming through the armor near the hand"); the plate now rides the body's own motion track (same de-wobble) and the residual exposure is sealed INTO the plate, so zero body skin shows under the armor on all 32 frames. v2.3.1462: stand-south/-northeast waist gaps steel-filled in the chest sheets (patch_stand_gear_gaps.py) — uncovered skin/pants strips between sleeve and cuirass at sword-grip height read as a "hole around the right hand" (owner); neck opening + between-leg shadows deliberately kept. v2.3.1461: fish re-bake take 2 — RIGID integer tracking (owner: v1459's per-row shear read "jittery and wobbly"; a plate is a shell, not rubber): one np.roll'd (dx,dy) per frame from the torso correlation track, median-cleaned, zero resampling; legs fully constant on the feet. v2.3.1459: fish-south chest/shirt/legs re-baked to TRACK the body (rebake_fish_gear.py) — the shipped sheets were ONE stamp translated with ~2.1x the body's sway; the v2.3.1216 runtime chest de-jitter table is deleted with it. v2.3.1457: SW fullset re-cut with the north/south protections — RELIEF 2px, connectivity-gated shelf erase, band-limited round-top (owner: backswing "shoulder ... clipped at the top"); jog-southwest-head.png regenerated from the same rows. v2.3.1456: east fullset edge cleanup — detached flecks + helmet antenna stubs removed, 1px notches filled, staircase corners soft-AA'd (owner: "lines look chewed up in the back"). v2.3.1393: east collar slit-fill under the jaw (fix_east_neck_collar.py). v2.3.1381: south fullset rebuilt on armor-anchored cuts (shoulder slivers). v2.3.1380: SW f1 two-band cut — face clear, pauldron kept (owner). v2.3.1379: north rebuilt on armor-anchored cuts (sliver flicker); SW f1 gray arcs stripped. v2.3.1378: SW f0-f2/f13-f14 helmet-edge leftovers shaved to the armor shelf (owner). v2.3.1377: southwest fullset rebuilt on armor-anchored per-frame neck cuts (owner frame list). v2.3.1373: chest hem belt extended a few px down (south/southwest/
   north) so chest-only wear never flashes tan belly between hem and trousers; east fullset interior
   seam lines lifted toward soft gray ("too thick of black outlines"). */
/* v2.3.1372: hip-skirt (thigh plate) pixels stripped BACK OUT of the
   south/southwest/north jog chest sheets (restored to the v2.3.1345b belt-stripped originals).  The
   v2.3.1348b "restored hip skirt" baked the mannequin's silver skirt into the CHEST sheet, so a player
   wearing ONLY the chest plate showed leg armor on bare thighs (owner report).  Full-set on these dirs
   uses the fullset figure and never draws this sheet; NE/NW full-set gets its thigh cover from the
   LEGS sheet, so nothing else changes. */
/* v2.3.1345: baked jog belts STRIPPED from all five chest sheets — the
   chain belt is now a runtime layer (see getJogBeltTexture + entityRenderer._placeGear); six rounds of
   baking/sealing it into the sheets each produced a new on-device artifact.
   BUMP THIS on EVERY gear-art regen — v2.3.1342c changed the PNGs without bumping, so
   previews served the cached old art and the change was invisible on-device. */

/* `${slot}/${item}/${pose}/${dir}` -> [Texture] | 'loading' | [] (missing) */
const _sheets = {};

/* v2.3.1122: WebP-preferring load (PNG fallback) for the gear sheets. */
function loadImg(url) { return loadWebpOrPng(url); }

/* v2.3.1305: bounded retry on gear-sheet load failure.  A flaked request
   (deploy-day cold CDN edge / dropped mobile request) used to cache []
   permanently and hide that gear slot for that (pose,dir) all session —
   part of the owner's "clothes missing depending on the angle" report.
   The entry stays 'loading' across the backoff so callers keep their
   graceful null fallback; the retry URL appends &r=N to bypass a
   poisoned cache entry.  Deliberately NO crash-telemetry here: partial
   pose sets are by design (fish/pickup ship south only), so a final
   failure is only distinguishable from expected-missing art by eye —
   flip window.__spriteLog = true to see them. */
const _GEAR_RETRY_MS = [2000, 6000];
/* ═══ v2.3.3870: A SHEET GIVEN UP ON IS ASKED FOR AGAIN, LATER ═══
   The owner, 2026-10-29, on a computer, a monkey in a patterned shirt: "west
   and southwest monkey face disappeared ... Oh also the shirt (along with the
   patterns) for that direction also disappeared just for those directions",
   then other facings, then back "if the game reloaded".  The bounded retry
   above was still the end of it: three failed tries (8 s) and the sheet was
   `[]` for the visit -- the slot hidden in that facing until a reload, for the
   plain shirt AND its dressed bake (the same file), so the print went with it.
   v2.3.3606 fixed exactly this for the head pieces (entityRenderer
   _traitGaveUp: a later round while worn); the sheets never had it.  Now a
   sheet given up on is asked for again while something still asks for it:
   a round of three tries 5 s after the one that gave up, then 10, 20, 40, and
   every minute after (the head pieces' times).  Each round's file has its own
   `&g=` bust, so a round is never answered from a cached failure.  A sheet
   that does not ship (a fish or pickup pose that 404s) costs one request a
   minute while drawn, ten rounds at most, nothing otherwise.  mp-speciesgc
   fails the files for a while and checks they come back; `?gearretry=0` (or
   `?retrylooks=0`, the switch every loader that asks again shares,
   docs/specs/retry-looks.md) is the game as it was. */
const GEAR_RETRY_LATER_MS = [5000, 10000, 20000, 40000, 60000];
const GEAR_RETRY_ROUNDS = 10;   /* then the sheet stays given up on: never a request a minute for good */
let _gearRetryOn = true;
if (sw('gearretry')) _gearRetryOn = false;
const _gaveUp = Object.create(null);   /* sheet key -> { at, n, args }; keys built from ids off the wire (rule 4) */
/* the sheet at `key` again, if it was given up on and its time has come; true
   when a new round has started (the caller answers null meanwhile) */
function _retryGivenUp(key) {
  const g = _gaveUp[key];
  if (!g || Date.now() < g.at) return false;
  delete _gaveUp[key];
  _gearRound[key] = g.n;
  delete _sheets[key];
  const [slot, item, pose, dir, stampArt] = g.args;
  buildSheet(key, slot, item, pose, dir, 0, stampArt);
  return true;
}
const _gearRound = Object.create(null);   /* sheet key -> the later round it is on (its &g= bust) */

/* ═══ v2.3.2750: CROPPED GEAR FRAMES ═══
 *
 * Owner: "would it be an improvement to the memory constraints that currently
 * exist equipping armor while running on mobile?"
 *
 * Every gear frame is the body's whole frame -- 128 or 256 square -- and the
 * armour only fills a corner of it.  Measured over every walking-layer sheet
 * (stand/jog/hit/mine/dodge/pickup/fish for chest, legs and shirt, plus the
 * jog belt): 81-90% of those pixels are fully transparent, and they were
 * decoded, uploaded and mipmapped anyway.  ~81 MB of resident texture for
 * those four sets, before mips.  The phone kills the tab around 250 MB
 * (OPTIMIZATION-ROADMAP P7), so that empty space was the single largest thing
 * the armour cost.
 *
 * So each frame is cropped to its own art and the crops are packed side by
 * side into one smaller strip (v2.3.2775: or onto shelves, whichever is
 * smaller -- see packTrimmed).  The Texture keeps the FULL frame as `orig` and
 * where the crop sat inside it as `trim` -- Pixi's own spritesheet contract,
 * which Sprite honours when it builds the quad (updateQuadBounds), so a
 * cropped frame lands on exactly the pixels the uncropped one did and
 * `texture.width` / sprite bounds still report the full frame.  Nothing about
 * where the armour draws changes.
 *
 * What DOES change is `texture.frame`: it is now the crop, not the whole
 * frame.  Every reader of a gear frame's size or pixels was moved to `orig` /
 * drawGearFrame in the same change (entityRenderer _placeGear + the three
 * masked-bake draws, effectsRenderer's stand-in jog legs, belt-harness).  A
 * new consumer that copies gear pixels onto a canvas must go through
 * drawGearFrame -- `drawImage(res, f.x, f.y, f.width, f.height, 0, 0, 256,
 * 256)` on a cropped frame would stretch the crop over the whole frame.
 *
 * Why the numbers are what they are:
 *   - PAD: the crop keeps 4 transparent texels of margin, so linear filtering
 *     at the quad's edge blends toward transparent exactly as it did when the
 *     neighbour texel was the frame's own empty space.
 *   - ALIGN 8: crop origins, crop sizes and strip positions are multiples of
 *     8, and so were the old frame origins (i*128, i*256).  Every 2x2 / 4x4 /
 *     8x8 block the GPU averages for mip levels 1-3 therefore covers the same
 *     texels it did before, so those levels come out identical too -- the
 *     v2.3.1385 lesson was that the phone really does sample them.
 *   - GAP 8: transparent columns between crops, so no mip block reaches from
 *     one frame into its neighbour.
 *
 * NOT cropped HERE: the fullset knight figure (it becomes the BODY sprite's
 * texture, and a great deal of body code reads that frame's size -- ~4 MB is
 * not worth that risk; v2.3.2791: now cropped, see TRIM_SLOTS), and the combat
 * poses (bowshot/swing/chop/cook/fire)
 * when they come through THIS loader -- the only one that does is the blockArm
 * sleeve, which cuts a sub-rectangle out of a bowshot frame by frame offset.
 * v2.3.2774: the combat poses' real, resident copies are the stand-in strips
 * effectsRenderer._gearStripFrame loads, and those ARE cropped, with this
 * same packTrimmed.  Only the slots and poses below are cropped here. */
/* v2.3.2791: + 'fullset'.  The knight figure becomes the BODY sprite's texture,
   and v2.3.2750 left it whole for exactly that reason -- the body readers had
   to learn `orig` first.  They have now (the body sheets are cropped too, see
   sliceCropped), so the figure joins them. */
const TRIM_SLOTS = new Set(['chest', 'legs', 'shirt', 'belt', 'fullset']);
const TRIM_POSES = new Set(['stand', 'jog', 'hit', 'mine', 'dodge', 'pickup', 'fish']);
/* v2.3.4400: the pad, the snap and the gap, with the packer's rules: trimRules.js */
/* QA probe: what cropping has saved so far, in decoded bytes (mips excluded).
   A drawn-shirt re-bake counts again -- it is a real second upload. */
const _trimStats = { sheets: 0, uncropped: 0, fullBytes: 0, packedBytes: 0 };
if (typeof window !== 'undefined') window.__btGearTrim = () => ({ ..._trimStats });
/* v2.3.2750: every frame of the sheet a gear texture belongs to.  A cropped
   frame no longer sits on a grid of equal cells in its source, so a scenario
   that walks "the whole sheet" (mp-shirtjog) cannot slice the resource by
   frame width any more -- it asks for the frames and draws each at its trim. */
if (typeof window !== 'undefined') {
  window.__btGearSheetOf = (tex) => {
    if (!tex || !tex.source) return null;
    for (const k of Object.keys(_sheets)) {
      const e = _sheets[k];
      if (Array.isArray(e) && e.length && e[0].source === tex.source) return e;
    }
    return null;
  };
}

/* Crop each fw x fh frame of `img` to its non-transparent box (plus PAD,
   snapped out to ALIGN) and pack the crops left to right.  Returns
   { canvas, cells: [{ ax, ay, tx, ty, w, h }] } or null if the pixels could not
   be read, in which case the caller uploads the plain strip as before.
   v2.3.2774: exported for the COMBAT stand-in strips (effectsRenderer
   _gearStripFrame), whose frames are 130-402px wide rather than 128/256.
   `n` is the caller's frame count when it has its own (the strips round it).
   A frame size that is not a multiple of ALIGN is fine: the snap is taken in
   the frame's own coordinates and capped at its edge.  What such a sheet
   gives up is only the mip-alignment argument above, and those strips upload
   without mipmaps. */
export function packTrimmed(img, fw, fh, n) {
  /* v2.3.4930: the steps are trimPack.js packTrimmedCore (moved verbatim, a
     worker packs by them too); the witness is the page's */
  const t0 = performance.now();
  const p = packTrimmedCore(img, fw, fh, n);
  /* v2.3.5253 (card P, pack-page; the planning session's review): a pack in
     one go in play -- the combat strips (effectsRenderer.js _gearStrips), a
     stand-in's, a cropped strip's -- noted by its hold's name, as the sliced
     one's turns are, so the field report and mp-heldsweep name it */
  if (_gearInPlay()) noteMade('pack-page', performance.now() - t0, 'pack whole');
  /* v2.3.3574: if Safari empties this canvas while the tab is parked, the
     return's check reads this pixel back empty (canvasWitness.js) */
  if (p && p.witness) witnessCanvas(p.canvas, p.witness[0], p.witness[1]);
  return p ? { canvas: p.canvas, cells: p.cells } : null;
}

/* ═══ v2.3.4400: THE SAME PACK, A FEW MS AT A TIME ═══
   The owner's iPhone: "It noticeably slowed when I rode by the blacksmith
   hammering."  Not the hammer: the Blacksmith stands on the Flame Fields'
   side of the town, and riding up to him is where the fire goblin's look
   starts to load (wheelMonsterArt.js: a monster's look loads as you walk
   toward it) -- fourteen strips, each packed HERE in one go as its file
   arrives, 13 to 39 ms a strip on the test box, 300 ms of the page held in
   about a second.  packTrimmedSliced is packTrimmed by the same rules (the
   three functions above), but reading the strip a cell at a time and asking
   `turn()` between cells: the caller's turn waits for the next frame once
   its few ms are spent (zoneTextures.js stripTurn).  The same canvas and the
   same cells, to the byte (mp-stripgentle compares them). */
export async function packTrimmedSliced(img, fw, fh, n, turn) {
  const W = img.width | 0, H = img.height | 0;
  if (!n) n = Math.max(1, Math.floor(W / fw));
  if (!W || !H || H < fh || fw !== Math.round(fw) || fh !== Math.round(fh) || n * fw > W) return null;
  let rd = null, rctx = null;
  try {
    rd = document.createElement('canvas'); rd.width = W; rd.height = fh;
    rctx = rd.getContext('2d', { willReadFrequently: true });
    rctx.drawImage(img, 0, 0);
  } catch (e) {
    if (rd) { rd.width = 0; rd.height = 0; }
    return null;
  }
  const cells = [];
  let wi = -1, wx = 0, wy = 0;
  try {
    for (let i = 0; i < n; i++) {
      await turn();
      const b = trimScanCell(rctx.getImageData(i * fw, 0, fw, fh).data, fw, 0, fw, fh);
      if (wi < 0 && b.sx >= 0) { wi = i; wx = b.sx; wy = b.sy; }
      cells.push(trimCellOf(b, fw, fh));
    }
  } catch (e) {
    rd.width = 0; rd.height = 0;
    return null;
  }
  const L = trimLayout(cells, fw, fh, n);
  if (!L) { rd.width = 0; rd.height = 0; return null; }
  const cv = document.createElement('canvas');
  cv.width = L.W; cv.height = L.H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if (c.blank) continue;
    await turn();
    ctx.drawImage(rd, i * fw + c.tx, c.ty, c.w, c.h, c.ax, c.ay, c.w, c.h);
  }
  rd.width = 0; rd.height = 0;
  if (wi >= 0) { const c = cells[wi]; witnessCanvas(cv, c.ax + wx - c.tx, c.ay + wy - c.ty); }
  return { canvas: cv, cells };
}

/* ═══ v2.3.4873: A GEAR SHEET PACKED A FEW MS AT A TIME, IN PLAY ═══
   A gear sheet first drawn in play (another player's armour arriving,
   armour just put on) was cropped and packed in one go as its file came:
   21 to 59 ms held on the QA box (held-budget.mjs `pack-page`).  Now, while
   the world is in play, packTrimmedSliced does it -- the same canvas and the
   same cells, to the byte -- with GEAR_SLICE_MS of work and then the next
   frame first, one sheet at a time.  The frame's own slice is fixed, not a
   share of the frame as the monsters' strips are (zoneTextures stripTurn): on
   this box a frame is 200 ms long, and a quarter of it was the hold.
   Behind a loading screen (setGearPackPlay's fn says 0) it packs flat out,
   as before.  `?gearpackgentle=0`: the old way for one tab. */
const GEAR_SLICE_MS = 6, GEAR_SLICE_WAIT_MS = 120;
let _gearPlay = null, _gearLine = Promise.resolve(), _gearT0 = 0, _gearPending = 0;   /* v2.3.5253: + the packs asked for and not done */
const _gearGentleOff = sw('gearpackgentle');
/** zoneTextures.setStripPlay hands the same `fn` here: the frame's length in
 *  ms while the world is in play, 0 behind a loading screen. */
export function setGearPackPlay(fn) { _gearPlay = typeof fn === 'function' ? fn : null; }
/** v2.3.5042: the same signal for anything else the page draws a few ms at a
 *  time while the world is in play (characterPortrait.js): this frame's length
 *  in ms in play, 0 behind a loading screen, before the world is up, in a
 *  hidden tab (BroTown.jsx setStripPlay).  Not `?gearpackgentle=0`'s: that is
 *  the gear pack's own. */
export function playFrameMs() {
  if (!_gearPlay) return 0;
  try { const v = +_gearPlay(); return v > 0 ? v : 0; } catch (e) { return 0; }
}
function _gearInPlay() {
  if (_gearGentleOff || !_gearPlay) return false;
  try { return +_gearPlay() > 0; } catch (e) { return false; }
}
const _gearAfterFrame = () => new Promise((res) => {
  let done = false;
  const go = () => { if (!done) { done = true; res(); } };
  try { requestAnimationFrame(() => setTimeout(go, 0)); } catch (e) { /* the timer below */ }
  setTimeout(go, GEAR_SLICE_WAIT_MS);
});
async function _gearTurn() {
  if (!_gearInPlay()) return;
  const ms = performance.now() - _gearT0;
  if (ms < GEAR_SLICE_MS) return;
  /* v2.3.5251 (card P; card A's sweep): a slice's time on the page, noted
     by its hold's name (debug/madeLog.js, holdNames.js `pack-page`) --
     mp-heldsweep fails a hold of the debt list that leaves no note */
  noteMade('pack-page', ms, 'pack slice');
  await _gearAfterFrame();
  _gearT0 = performance.now();
}
function _gearPack(img, fw, fh, t0) {
  if (!_gearInPlay()) return packTrimmed(img, fw, fh);
  /* v2.3.5253: the first stretch from where the sheet's own work began (its
     frame restored, a shirt dressed) when no other pack is between, so one
     stretch of the page is one note at its whole length */
  const idle = _gearPending === 0;
  _gearPending++;
  const job = () => { _gearT0 = idle && t0 > 0 ? t0 : performance.now(); return packTrimmedSliced(img, fw, fh, 0, _gearTurn); };
  const p = _gearLine.then(job, job);
  const done = () => { _gearPending--; };
  _gearLine = p.then(done, done);
  return p;
}

/** Draw a gear frame onto a 2D canvas as if it were the WHOLE frame, scaled
 *  to (dw x dh) at (dx, dy).  Handles cropped frames (v2.3.2750) and plain
 *  ones alike: for an uncropped texture this is exactly
 *  `drawImage(res, f.x, f.y, f.w, f.h, dx, dy, dw, dh)`.  Any code that copies
 *  gear pixels onto a canvas must use this rather than reading `tex.frame`. */
export function drawGearFrame(ctx, tex, dx, dy, dw, dh) {
  let res = tex && tex.source && tex.source.resource;
  let f = tex && tex.frame;
  /* v2.3.5000: a frame of the walking armour's colour numbers (gearNumbers.js:
     its pixels expanded on the page, for the bakes' fallbacks and QA) */
  if (gearNumbersKey(tex)) {
    const c = gearNumbersCanvas(tex);
    if (!c) return false;
    res = c;
    f = { x: 0, y: 0, width: c.width, height: c.height };
  }
  if (!res) return false;
  const t = tex.trim, o = tex.orig;
  if (!t || !o) {
    ctx.drawImage(res, f.x, f.y, f.width, f.height, dx, dy, dw, dh);
    return true;
  }
  const sx = dw / o.width, sy = dh / o.height;
  ctx.drawImage(res, f.x, f.y, f.width, f.height, dx + t.x * sx, dy + t.y * sy, f.width * sx, f.height * sy);
  return true;
}

/** A rectangle cut out of a frame, given in the WHOLE frame's coordinates
 *  (0..orig.width, 0..orig.height) -- what `new Texture({ frame: new
 *  Rectangle(f.x + x, f.y + y, w, h) })` meant while every frame was whole.
 *  v2.3.2775: on a cropped frame that arithmetic reads the wrong texels (the
 *  crop starts wherever the art does, not at the frame's corner), so the jog
 *  legs' torso trim and the raised shield's arm cut go through this instead.
 *  The result is itself a cropped Texture: `orig` is the w x h rectangle asked
 *  for, and only the part of it that overlaps the art is sampled -- the rest
 *  was transparent in the whole frame and stays transparent here.  For an
 *  uncropped frame it is exactly the old expression. */
/* ═══ v2.3.2776: ONE-SHOT EFFECT STRIPS, CROPPED ═══
 * Owner: "Do all of it" (the memory list).  The splash / rocks / wood-chip /
 * grease bursts, the debris puffs, the four tool gestures (pickaxe, axe, reel,
 * pan) and the stun stars / whirl / fire trail were each an 8-frame strip of
 * 256px cells drawn by a Sprite at a fixed anchor and scale -- and 2-35% of
 * their texels are painted (__btTex measured, 2 MB decoded apiece).
 *
 * loadCroppedStrip(url, n) replaces `Assets.load(url)` + an n-way slice for
 * them: it decodes the file as a plain Image (Assets would keep the full sheet
 * in its cache for the session, beside the crop), cuts n equal frames exactly
 * as the old loops did (width floor(W / n), full height), crops each with
 * packTrimmed and resolves to the frame Textures -- `orig` the whole cell, so
 * a Sprite lands where it always did.  A strip the packer declines comes back
 * as plain slices of the image, i.e. the old behaviour.  Callers push the
 * returned promise wherever they registered the Assets one (the loading-screen
 * gate), so nothing loads on first use.  QA: window.__btFxTrim(). */
const _fxTrimStats = [];
const _fxTrimFrames = new Map();
if (typeof window !== 'undefined') {
  window.__btFxTrim = () => _fxTrimStats.slice();
  window.__btFxTrimFrames = (url) => _fxTrimFrames.get(url) || null;
}
/* v2.3.3580: `opts.only` -- the cells to keep, by number, in the order given
   (the frames come back in that order, as many as it names).  The Wheel's
   townsfolk who never walk there (Diego, Ace: loadWheelNpcArt) keep only the
   cell they stand on, not the eight of their jog: the rest are never cut,
   packed or uploaded.  Without it, every cell, as before. */
export function loadCroppedStrip(url, n, opts) {
  /* v2.3.3728: an effect with a 256-colour twin is packed from the twin, and
     kept as colour numbers (p256.js); every other strip as before */
  let addr = url;
  return p256Address(url).then((a) => { addr = a; return new Promise((res, rej) => {
    const im = new Image();
    /* v2.3.3689: `opts.timeoutMs` -- a picture that neither loads nor fails
       in that time is given up as failed, so the caller's retry asks again:
       a request that never settles left a head piece's facing bald for the
       page (TRAPS §257).  The image is told to stop. */
    let settled = false, timer = 0;
    const finish = (f, v) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      im.onload = im.onerror = null;
      f(v);
    };
    im.onload = () => finish(res, im);
    im.onerror = (e) => finish(rej, e);
    if (opts && opts.timeoutMs > 0) {
      timer = setTimeout(() => {
        if (settled) return;
        try { im.onload = null; im.onerror = null; im.src = ''; } catch (e) { /* gone */ }
        finish(rej, new Error('timeout'));
      }, opts.timeoutMs);
    }
    im.src = addr;
  }); }).then((img) => {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    const fw = Math.floor(W / n);
    const only = opts && Array.isArray(opts.only)
      ? opts.only.filter((i) => Number.isInteger(i) && i >= 0 && i < n) : null;
    let from = img, k = n, cut = null;
    if (only && only.length && fw > 0) {
      /* the kept cells side by side, the strip's own layout, then packed as
         any strip is; this copy goes the moment the pack has read it */
      cut = document.createElement('canvas');
      cut.width = fw * only.length; cut.height = H;
      const cx = cut.getContext('2d');
      cx.imageSmoothingEnabled = false;
      only.forEach((i, j) => cx.drawImage(img, i * fw, 0, fw, H, j * fw, 0, fw, H));
      from = cut; k = only.length;
    }
    let packed = fw > 0 ? packTrimmed(from, fw, H, k) : null;
    // v2.3.7461. A head piece always has pixels. If the scratch canvas
    // read back empty, retain the decoded picture instead of an empty trim.
    // Animation strips can contain intentional blank frames.
    if (opts?.requireInk && k === 1 && packed?.cells[0]?.blank) {
      packed.canvas.width = packed.canvas.height = 0;
      packed = null;
    }
    /* a pack declined keeps the plain cells of what it was given (the kept
       cells' copy then IS the source, and stays) */
    if (packed && cut) { cut.width = 0; cut.height = 0; }
    const packedBytes = packed ? packed.canvas.width * packed.canvas.height * 4 : 0;
    let numSrc = packed && addr !== url ? packedTwinAsNumbers(url, packed.canvas) : null;
    /* v2.3.5252 (card P's backlog, fx-sheets-supplied): a twin whose pack
       was declined (cells too full to crop: the whirlwind's) is read as
       colour numbers whole, where it was kept a picture, four bytes a pixel
       (2 MB at the memory check's fight).  Behind the loading screen, as the
       pack would have been; the copy goes as soon as it is read. */
    if (!numSrc && !packed && !cut && addr !== url && fw > 0) {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
      numSrc = packedTwinAsNumbers(url, cv);
      /* (kept only for QA's comparison: picsNumbers.js __btPicNumVerify) */
      if (!(numSrc && numSrc.__btOrigCanvas === cv)) { cv.width = 0; cv.height = 0; }
    }
    const src = numSrc || Texture.from(packed ? packed.canvas : from).source;
    src.scaleMode = 'linear';
    /* All slices of a packed strip have the same immutable original
       bounds. Only frame and trim vary from cell to cell. */
    const frames = [], orig = packed ? new Rectangle(0, 0, fw, H) : null;
    for (let i = 0; i < k; i++) {
      if (packed) {
        const c = packed.cells[i];
        frames.push(new Texture({ source: src, frame: new Rectangle(c.ax, c.ay, c.w, c.h),
          orig, trim: new Rectangle(c.tx, c.ty, c.w, c.h) }));
      } else {
        frames.push(new Texture({ source: src, frame: new Rectangle(i * fw, 0, fw, H) }));
      }
    }
    /* (a strip cut to `only` is not listed: mp-geartrim checks frame i of
       each listed URL against cell i of its file) */
    if (packed && !cut) {
      _fxTrimStats.push({ url, fullBytes: W * H * 4, packedBytes, numbers: !!numSrc });
      if (typeof window !== 'undefined' && window.__btTrimVerify) _fxTrimFrames.set(url, { frames, fw, fh: H });
    }
    /* v2.3.3702: the packed strip (or the kept cells' copy) as an image of
       itself; a strip left as the file's own Image is one already */
    if (!numSrc) keepPackedAsImage(src);
    return frames;
  });
}

/* ═══ v2.3.2791: THE BODY SHEETS, CROPPED ═══
 * Owner: "Do all of it" -- the last two rows of the memory list: the walking /
 * standing body sheets (playerSprites loadSheet, playerSkins buildBodySheet --
 * 16% of their texels painted) and the fullset knight figures (10%).
 *
 * sliceCropped(cv, fw, fh, n) is the one slicer they share: n frames of fw x fh
 * cut from the canvas exactly as before, each cropped by packTrimmed, `orig`
 * the whole frame.  Every Texture also carries `__btIx`, its frame number --
 * the debug probes used to recover that as frame.x / frame.width, which a
 * packed crop no longer encodes (pixiRenderer bodyFigureProbe's frameIx).
 * A sheet the packer declines comes back as plain slices, as before.  The
 * caller keeps setting scaleMode / mipmaps on the returned source. */
/* ═══ v2.3.2870: THE BOX A CROPPED FRAME WOULD HAVE HAD ═══
 * Pixi bounds a trimmed sprite by its TRIM (updateQuadBounds), not its orig:
 * getBounds() on a cropped frame is the painted art, not the whole cell.
 * Everything that DRAWS is unaffected -- that is the point of orig/trim -- but
 * code that sizes something else off a figure's box (the death crumble's
 * flakes and skeleton, the night glow on a monster, the stun ring over one)
 * would shrink and shift with the crop.  frameBounds is getBounds() grown back
 * out to the whole frame, so those read what they read uncropped.  Flips are
 * honoured (a mirrored sprite's trim sits on the other side); rotation is not
 * (no cropped figure rotates).  Returns {x, y, width, height, minX, minY,
 * maxX, maxY} -- the Bounds fields its callers use. */
export function frameBounds(spr) {
  const b = spr.getBounds();
  const t = spr.texture, tr = t && t.trim, o = t && t.orig;
  if (!tr || !o || !tr.width || !tr.height || !b.width || !b.height) return b;
  const sx = b.width / tr.width, sy = b.height / tr.height;
  const wt = spr.worldTransform;
  const left = wt && wt.a < 0 ? o.width - tr.x - tr.width : tr.x;
  const top = wt && wt.d < 0 ? o.height - tr.y - tr.height : tr.y;
  const x = b.x - left * sx, y = b.y - top * sy, w = o.width * sx, h = o.height * sy;
  return { x, y, width: w, height: h, minX: x, minY: y, maxX: x + w, maxY: y + h };
}

export function sliceCropped(cv, fw, fh, n, opts) {
  /* QA only (mp-geartrim sets __btTrimVerify before load): keep the whole
     sheet so the scenario can prove the crops byte-identical */
  let verify = null;
  try {
    if (typeof window !== 'undefined' && window.__btTrimVerify) {
      verify = document.createElement('canvas');
      verify.width = cv.width; verify.height = cv.height;
      verify.getContext('2d').drawImage(cv, 0, 0);
    }
  } catch (e) { verify = null; }
  const packed = opts?.untrimmed ? null : packTrimmed(cv, fw, fh, n);
  // v2.3.7090: painted bodies have ink in every pose. A lost canvas
  // readback or an empty cell would cache an invisible figure. Let the
  // caller fall back before creating any textures. Gear can be empty.
  if (opts?.requireInk && (!packed || packed.cells.some(c => c.blank))) {
    if (packed) packed.canvas.width = packed.canvas.height = 0;
    throw new Error('Unreadable painted body strip');
  }
  const src = Texture.from(packed ? packed.canvas : cv).source;
  const out = [], orig = packed ? new Rectangle(0, 0, fw, fh) : null;
  for (let i = 0; i < n; i++) {
    let t;
    if (packed) {
      const c = packed.cells[i];
      t = new Texture({ source: src, frame: new Rectangle(c.ax, c.ay, c.w, c.h),
        orig, trim: new Rectangle(c.tx, c.ty, c.w, c.h) });
    } else {
      t = new Texture({ source: src, frame: new Rectangle(i * fw, 0, fw, fh) });
    }
    t.__btIx = i;
    t.__btN = n;   /* ...and how many the sheet has (a probe used to divide widths for it) */
    out.push(t);
  }
  if (packed) {
    _bodyTrimStats.sheets++;
    _bodyTrimStats.fullBytes += cv.width * cv.height * 4;
    _bodyTrimStats.packedBytes += packed.canvas.width * packed.canvas.height * 4;
    if (verify) _bodyTrimFrames.push({ frames: out, full: verify, fw, fh });
    /* v2.3.3702: as an image of itself -- only the packed canvas, which is
       this module's; a sheet the packer declined is the caller's canvas */
    keepPackedAsImage(src);
  }
  return out;
}
const _bodyTrimStats = { sheets: 0, fullBytes: 0, packedBytes: 0 };
const _bodyTrimFrames = [];
if (typeof window !== 'undefined') {
  window.__btBodyTrim = () => ({ ..._bodyTrimStats });
  window.__btBodyTrimFrames = () => _bodyTrimFrames;
}

export function subTexture(tex, x, y, w, h) {
  const f = tex.frame, t = tex.trim;
  if (!t) return new Texture({ source: tex.source, frame: new Rectangle(f.x + x, f.y + y, w, h) });
  const ix0 = Math.max(x, t.x), iy0 = Math.max(y, t.y);
  const ix1 = Math.min(x + w, t.x + t.width), iy1 = Math.min(y + h, t.y + t.height);
  if (ix1 <= ix0 || iy1 <= iy0) {
    /* nothing of the art falls inside: sample one texel of the GAP packTrimmed
       leaves around every crop, which nothing is ever drawn into -- the row
       above it, else the column left of it.  (The top-left crop of a one-frame
       strip has neither; its corner is the best there is.) */
    const gx = f.y >= 1 ? f.x : (f.x >= 1 ? f.x - 1 : f.x);
    const gy = f.y >= 1 ? f.y - 1 : f.y;
    return new Texture({ source: tex.source, frame: new Rectangle(gx, gy, 1, 1),
      orig: new Rectangle(0, 0, w, h), trim: new Rectangle(0, 0, 1, 1) });
  }
  return new Texture({
    source: tex.source,
    frame: new Rectangle(f.x + (ix0 - t.x), f.y + (iy0 - t.y), ix1 - ix0, iy1 - iy0),
    orig: new Rectangle(0, 0, w, h),
    trim: new Rectangle(ix0 - x, iy0 - y, ix1 - ix0, iy1 - iy0),
  });
}
/* v2.3.3577: the first build of each sheet, while it is on its way, so a
   caller can wait for a sheet another caller started (gearSheetLoad).  Gone
   once it lands. */
const _sheetLoads = Object.create(null);
function buildSheet(key, slot, item, pose, dir, attempt = 0, stampArt = null) {
  const p = _buildSheet(key, slot, item, pose, dir, attempt, stampArt);
  if (attempt === 0) {
    _sheetLoads[key] = p;
    p.then(() => { if (_sheetLoads[key] === p) delete _sheetLoads[key]; });
  }
  return p;
}
/** v2.3.3577: a gear sheet loaded -- started now when nobody has asked for it,
 *  else the load already on its way -- resolving when it is in (or given up). */
export function gearSheetLoad(slot, item, pose, dir) {
  item = gearArtSafe(slot, item);
  if (!item) return Promise.resolve();
  const key = slot + '/' + item + '/' + pose + '/' + dir;
  if (_sheets[key] === undefined) return buildSheet(key, slot, item, pose, dir);
  if (_sheets[key] === 'loading' && _sheetLoads[key]) return _sheetLoads[key];
  return Promise.resolve();
}
/** v2.3.5560: a gear sheet's state, asking nothing: 'in', 'loading',
 *  'gone' (given up on: `[]`) or 'none' (never asked for). */
export function gearSheetState(slot, item, pose, dir) {
  item = gearArtSafe(slot, item);
  const v = item ? _sheets[slot + '/' + item + '/' + pose + '/' + dir] : undefined;
  return v === undefined ? 'none' : v === 'loading' ? 'loading' : (v.length ? 'in' : 'gone');
}
/** v2.3.5560: a gear sheet not in yet and on its way (started now when
 *  nobody has asked for it); false once it is in, or given up on (`[]`),
 *  which is never waited for (beltHold.js: the belt's stand-in). */
export function gearSheetWaiting(slot, item, pose, dir) {
  if (gearSheetState(slot, item, pose, dir) === 'none') gearSheetLoad(slot, item, pose, dir);
  return gearSheetState(slot, item, pose, dir) === 'loading';
}
/* ═══ v2.3.3577: THE CHAIN BELT BEFORE A FULL SET IS BAKED ═══
   A full set's jog frames are baked with the chain belt (maskedBake.js), which
   is not a GEAR_SLOT, so preloadGear never loads it: the first getGearFrame
   for it starts its load and answers null, and a frame baked then goes out
   without its belt (`beltPending`) and is NOT KEPT.  The loading screen's
   prewarm met that on the first jog frames of a direction (mp-armourflash:
   two of the northeast run), so they drew the plain body under the armour
   the first time they came up, every login.  entityRenderer waits for these
   before it bakes a full set.  Not for everyone: restored to 256 px frames,
   the five are ~32 MB of canvases a player who never wears both pieces does
   not need. */
export function preloadBeltSheets() {
  /* v2.3.7165: ?newbro=1 -- the belt is painted only into a jog's masked bake,
     and his run has none (beltHold.js beltHoldsJog): never loaded beside it */
  if (newBroPose('jog')) return Promise.resolve([]);
  return Promise.all(['east', 'north', 'northeast', 'south', 'southwest'].map((dir) => gearSheetLoad('belt', 'chainbelt', 'jog', dir)));
}
/* ═══ v2.3.5014: A DRAWN SHIRT DRESSED ON THE BODY BAKE'S WORKER ═══
   The crowd tour's d-prints (held-budget.mjs `gear-sheet`): a drawn shirt was
   composed on the page for each player who wears one, the first time each
   pose was drawn (composeShirt > stampShirtArt), 121 to 192 ms each, 8 to 13
   times as ten players in drawn shirts swung, rolled and mined beside you.
   In play the same steps (gearBake.js gearSheetCanvas, dressShirtSheet, then
   trimPack.js packTrimmedCore, packTrimmed's steps) run on the body bake's
   worker (bodyBake.js, bodyBakeWorker.js type 'shirt'), which hands back the
   packed sheet as an image, decoded off the page's thread, and its cells: the
   page only makes the texture.  The same picture, byte for byte
   (mp-bodyworker 5).  Not a new picture held: the page's own bake ends as an
   image of itself too (keepPackedAsImage).
   Off, and the page dresses it as before: behind a loading screen, wherever
   the body bake's worker is off (bodyBake.js's list: `?bodyworker=0`, a QA
   probe reading the page's bake...), `?shirtworker=0` (this alone), and a job
   the worker could not do (its file, an error: the page's bake, with its own
   retries). */
const _SHIRT_WORKER_OFF = sw('shirtworker');
/* ═══ v2.3.5253: EVERY SHEET PACKED IN PLAY, ON THE WORKER (pack-page) ═══
   Card P's `pack-page` (tools/qa/mp/held-budget.mjs's debt list, line 20):
   a gear sheet first drawn in play was packed on the page a few ms at a time
   (_gearPack), and still held it 25 to 31 ms at the sweep's armour station --
   a cell's getImageData, the texture, the packed canvas handed back as an
   image of itself.  The planning session chose this road (2026-11-14, its
   road B): the plain sheet goes the drawn shirt's way above, to the body
   bake's worker, which restores its frame, packs it (trimPack.js
   packTrimmedCore) and hands back the packed sheet as an image decoded off
   the page; the page makes the texture.  (The worker's shirt job with no
   drawing: gearBake.js dressShirtSheet copies the sheet as it is --
   playerDecal.js composeShirt with nothing to draw -- so the same pixels,
   the copy on the worker.)  The same picture, the same mips,
   the same readers (drawGearFrame, the masked bake by address).  Meanwhile
   the sheet is 'loading', as while the page packed it.  Behind a loading
   screen the page packs it flat out, as before; `?packworker=0` keeps the
   page's own pack in play (and `?shirtworker=0`, `?bodyworker=0` with it).
   (Gear sheets as colour numbers -- the card's first road -- is a memory
   project, not a page-hold one: the backlog's, later.) */
const _PACK_WORKER_OFF = (() => { try { return /(^|[?&])packworker=(0|off|false)(&|$)/.test(pageAddress()); } catch (e) { return false; } })();
/* QA (the planning session's condition): how long a sheet waited for the
   worker, asked to answered -- it may queue behind a fish bake */
const _workerWait = { sheets: 0, maxMs: 0, sumMs: 0, last: [], work: [] };   /* work: each job's own time on the worker */
/* ...and the page's own road for the same sheets (?packworker=0), asked to
   drawable: the same piece hidden as long, so the two compare */
const _pageWait = { sheets: 0, maxMs: 0, sumMs: 0, last: [] };
function _noteWait(W, ms) {
  W.sheets++;
  W.sumMs += ms;
  W.maxMs = Math.max(W.maxMs, ms);
  W.last.push(Math.round(ms));
  if (W.last.length > 40) W.last.shift();
}
if (typeof window !== 'undefined') window.__btGearWorkerWait = () => ({ ..._workerWait, last: _workerWait.last.slice(), work: _workerWait.work.slice(), page: { ..._pageWait, last: _pageWait.last.slice() } });
export function shirtWorkerOff() { return _SHIRT_WORKER_OFF; }   /* effectsRenderer.js's stand-ins ask too */
/* Only the image and URL need to outlive the worker job. A destroy handler
   that closes over the result would also keep its crop cells and job data. */
export function workerSheetSource(img, url) {
  const src = Texture.from(img).source;
  src.scaleMode = 'linear';
  try { src.once('destroy', () => { try { URL.revokeObjectURL(url); } catch (e) { /* gone */ } }); } catch (e) { /* kept */ }
  return src;
}
/* v2.3.5014: a sheet's job while it is on its way.  Ten drawings on screen
   and eight kept (MAX_ART_KEYS): a sheet let go of while it waited was asked
   for again as its player came back (40 sheets, 230 asks in the crowd tour's
   d-prints).  Asked again, it waits for the job already on its way, and that
   job is still wanted (bodyBake.js drops one that is not, when its turn
   comes: the sheet was let go of and not asked for again). */
const _shirtOnWay = new Map();   /* key -> promise */
// Decode a selected fabric once on the page. The worker receives plain
// pixels alongside the print and pattern for either kind of shirt sheet.
export function bakeShirtOnWorker(urls, job, wanted) {
  const opts = job.strip ? job.opts : job.stamp;
  const submit = () => bakeOnWorker('shirt', urls, job, 0, 0, wanted);
  if (!opts?.style) return submit();
  return shirtFabric(opts.style).then(fabric => {
    opts.fabric = fabric;
    return submit();
  }, () => null);
}
function _buildShirtOnWorker(key, slot, item, pose, dir, stampArt) {
  _sheets[key] = 'loading';
  const was = _shirtOnWay.get(key);
  if (was) return was;
  const bust = _gearRound[key] ? `&g=${_gearRound[key]}` : '';
  const job = { slot, pose, stamp: stampArt, pack: TRIM_SLOTS.has(slot) && TRIM_POSES.has(pose) };
  const asked = performance.now();
  const p = bakeShirtOnWorker(spriteUrls(`/sprites/gear/${slot}/${item}/${pose}-${dir}.png?v=${GEAR_VERSION}${bust}`), job,
    () => _sheets[key] === 'loading').then((r) => {
    _shirtOnWay.delete(key);
    /* dropped unwanted, and asked for again since: a job of its own */
    if (r && r.dropped) { if (_sheets[key] === 'loading') return _buildShirtOnWorker(key, slot, item, pose, dir, stampArt); return; }
    if (_sheets[key] !== 'loading') { if (r) { try { URL.revokeObjectURL(r.url); } catch (e) { /* gone */ } } return; }   /* let go of meanwhile (touchArt) */
    /* the file did not load, or anything else: the page's own bake, with its retries */
    if (!r) return _buildSheet(key, slot, item, pose, dir, 0, stampArt, true);
    const t0 = performance.now();
    const waited = t0 - asked;   /* v2.3.5253: the wait, for QA */
    _noteWait(_workerWait, waited);
    _workerWait.work.push(Math.round(r.ms || 0));
    if (_workerWait.work.length > 40) _workerWait.work.shift();
    const fw = r.fw, fh = r.fh;
    if (r.cells) { _trimStats.sheets++; _trimStats.fullBytes += r.fullW * fh * 4; _trimStats.packedBytes += r.W * r.H * 4; }
    else { _trimStats.uncropped++; }
    const src = workerSheetSource(r.img, r.url);
    src.autoGenerateMipmaps = true;   /* v2.3.1385, as the page's */
    try { src.label = String(r.src || ''); } catch (e) { /* label is QA-only */ }
    const out = [], orig = r.cells ? new Rectangle(0, 0, fw, fh) : null;
    for (let i = 0; i < r.frames; i++) {
      if (r.cells) {
        const c = r.cells[i];
        const t = new Texture({ source: src, frame: new Rectangle(c.ax, c.ay, c.w, c.h),
          orig, trim: new Rectangle(c.tx, c.ty, c.w, c.h) });
        t.__btIx = i;
        out.push(t);
        continue;
      }
      out.push(new Texture({ source: src, frame: new Rectangle(i * fw, 0, fw, fh) }));
    }
    if (!stampArt) litDeskTagGear(out, slot, item, pose, dir);   /* v2.3.6975: its look sheet's shape, on a computer (a drawn shirt is not the sheet) */
    _sheets[key] = out;
    if (stampArt) noteWorkerSheet(`shirt ${pose}-${dir}`, performance.now() - t0);
    else noteWorkerSheet('gear-sheet', performance.now() - t0);   /* v2.3.5253: a plain sheet's page part, by its hold's name */
  });
  _shirtOnWay.set(key, p);
  return p;
}
function _buildSheet(key, slot, item, pose, dir, attempt = 0, stampArt = null, onPage = false) {
  /* v2.3.5014: a drawn shirt in play, on the worker (above); v2.3.5253: and
     every sheet the page would pack in play (pack-page, above) */
  const packInPlay = !stampArt && !_PACK_WORKER_OFF && TRIM_SLOTS.has(slot) && TRIM_POSES.has(pose) && _gearInPlay();
  if ((stampArt || packInPlay) && attempt === 0 && !onPage && !_SHIRT_WORKER_OFF && bodyWorkerWanted()) return _buildShirtOnWorker(key, slot, item, pose, dir, stampArt);
  _sheets[key] = 'loading';
  /* v2.3.5253: a sheet the worker would have packed, packed here instead: its wait, for QA */
  const askedOnPage = (attempt === 0 && !stampArt && TRIM_SLOTS.has(slot) && TRIM_POSES.has(pose) && _gearInPlay()) ? performance.now() : 0;
  /* Returns a promise that ALWAYS resolves (missing sheet -> []), so callers
     that want to await a full preload don't hang on a 404. */
  const bust = (attempt > 0 ? `&r=${attempt}` : '') + (_gearRound[key] ? `&g=${_gearRound[key]}` : '');   /* v2.3.3870: + the later round */
  return loadImg(`/sprites/gear/${slot}/${item}/${pose}-${dir}.png?v=${GEAR_VERSION}${bust}`).then(async rawImg => {   /* v2.3.4873: async, for the gentle pack */
    const tJob = performance.now();   /* v2.3.5253: where this stretch of the page began */
    /* v2.3.5014: the sheet restored to its frame, and a drawn shirt dressed:
       gearBake.js (moved there verbatim, with their notes), which the body
       bake's worker runs too */
    const { img: plainImg, fw, fh } = gearSheetCanvas(rawImg, slot);
    if (stampArt?.style && !stampArt.fabric) stampArt.fabric = await shirtFabric(stampArt.style);
    const img = stampArt ? dressShirtSheet(plainImg, fw, fh, pose, stampArt) : plainImg;
    /* v2.3.2750: crop the empty space off every frame before upload -- see
       packTrimmed below.  Falls through to the plain strip for the sheets it
       does not cover, or if the pixels cannot be read. */
    /* v2.3.4873: in play, a few ms at a time (_gearPack): held-budget `pack-page` */
    const packed = TRIM_SLOTS.has(slot) && TRIM_POSES.has(pose) ? await _gearPack(img, fw, fh, tJob) : null;
    if (packed) { _trimStats.sheets++; _trimStats.fullBytes += img.width * fh * 4; _trimStats.packedBytes += packed.canvas.width * packed.canvas.height * 4; }
    else { _trimStats.uncropped++; }
    const src = Texture.from(packed ? packed.canvas : img).source;
    src.scaleMode = 'linear';
    /* v2.3.1385: the v2.3.1384 fullset mips-off (invisible-knight memory
       guess) came RIGHT BACK as "lines are blurry and wobbly behind the
       character while running east" — on a 3x-DPR phone the strip renders
       slightly minified in device pixels, exactly where mips matter.
       Restored; the invisible-knight hunt rides on the v2.3.1384 telemetry
       (gear-sheet-failed / body-sheet-failed + GL caps) instead. */
    src.autoGenerateMipmaps = true;
    /* v2.3.2750: a cropped sheet's resource is our packed canvas, which has no
       URL -- keep the one the art was decoded from, so a QA probe can still ask
       which file (and which ?v= bust) the phone is drawing. */
    /* v2.3.2887: ...and an uncropped one too -- its resource is an upscale
       canvas, just as URL-less (the combat strips, which the raised shield's
       sleeve is cut from).  mp-sheenall finds every metal piece on screen by
       the file it came from. */
    try { src.label = String(rawImg.currentSrc || rawImg.src || ''); } catch (e) { /* label is QA-only */ }
    const frames = packed ? packed.cells.length : Math.max(1, Math.floor(img.width / fw));
    const out = gearFrameViews(src, packed?.cells, frames, fw, fh, Texture, Rectangle, heapTrimOn());
    if (!stampArt) litDeskTagGear(out, slot, item, pose, dir);   /* v2.3.6975: its look sheet's shape, on a computer (a drawn shirt is not the sheet) */
    _sheets[key] = out;
    if (askedOnPage) _noteWait(_pageWait, performance.now() - askedOnPage);   /* v2.3.5253 */
    /* v2.3.3702: the packed sheet (or the upscale / dressed-shirt canvas made
       for this sheet alone) as an image of itself; the file's own Image, for a
       sheet sliced raw and not packed, is one already */
    keepPackedAsImage(src);
    /* v2.3.5253 (the planning session: the notes undercounted, 11 ms noted of
       a 24.5 ms hold): the job's last stretch -- the pack's last cells, the
       texture, the hand-off -- noted at its whole length, as each turn notes
       the stretch before it */
    if (packed && _gearInPlay()) noteMade('pack-page', performance.now() - _gearT0, 'pack rest');
  }).catch(() => {
    if (attempt < _GEAR_RETRY_MS.length) {
      /* v2.3.1398: retry CHAINS into the returned promise so the intro
         gate (preloadGear/preloadFullsetFigures awaiters) waits through
         the backoff instead of passing with a sheet still re-fetching. */
      return new Promise((res) => setTimeout(res, _GEAR_RETRY_MS[attempt]))
        .then(() => buildSheet(key, slot, item, pose, dir, attempt + 1, stampArt));
    }
    _sheets[key] = []; /* missing -> caller hides the slot */
    /* v2.3.3870: ...for now: asked for again later while still drawn */
    if (_gearRetryOn && (_gearRound[key] || 0) < GEAR_RETRY_ROUNDS) {
      const n = (_gearRound[key] || 0) + 1;
      _gaveUp[key] = { at: Date.now() + GEAR_RETRY_LATER_MS[Math.min(n - 1, GEAR_RETRY_LATER_MS.length - 1)], n, args: [slot, item, pose, dir, stampArt] };
    }
    try { if (window.__spriteLog) console.warn('[sprite] gear sheet failed', key); } catch (e) { /* ignore */ }
    /* v2.3.1384: a FINAL failure on a sheet that must exist (the fullset
       knights and their jog belts) is real evidence for an invisible /
       misdressed character — land it in the crash ring so on-device
       reports arrive with facts.  Poses that legitimately 404 (fish/
       pickup non-south) never reach here with these slots. */
    /* v2.3.3870: on the first give-up only, not on each later round (a report a minute a player) */
    if ((slot === 'fullset' || slot === 'belt') && !_gearRound[key]) {
      try { import('../debug/crashTrap.js').then(ct => ct.recordCrash('gear-sheet-failed', key)).catch(() => {}); } catch (e) { /* ignore */ }
    }
  });
}

/** Frame texture for an equipped piece, or null while loading / if missing /
 *  if nothing is equipped in the slot.  Lazy-baked + cached per (slot,item,
 *  pose,dir).  The caller (entityRenderer) passes the BASE dir + body frameIdx
 *  and copies the body sprite's transform, which carries mirror + bodyScale. */
/* v2.3.1757: QA probe — how many distinct sheets have been built.  The
   material pipeline's whole claim is that a recoloured set adds none. */
if (typeof window !== 'undefined') {
  window.__btGearSheets = () => Object.keys(_sheets);
  /* v2.3.2078: and the cache-bust the client is actually asking for.  A
     scenario that fetches a gear sheet by URL had GEAR_VERSION copied into
     it by hand (mp-shirtarm), which silently went stale on every re-bake —
     the fetch still resolved (the ?v= is only a cache-bust on a static
     file), so the test kept measuring art while claiming to prove the bust
     shipped.  Read it from here instead. */
  window.__btGearVersion = () => GEAR_VERSION;
  /* v2.3.5014: QA (mp-bodyworker 5) -- a drawn shirt's sheet dressed on the
     page (_buildSheet's steps: gearSheetCanvas, dressShirtSheet, packTrimmed)
     and on the body bake's worker, compared byte by byte.  `looks`: [{ item,
     pose, dir, art, pattern, tint, mirror }].  Never called by the game. */
  /* a stand-in's strip (effectsRenderer.js _dressedShirtFrame): `L.strip` { file, fw, twin, one, k } */
  const _shirtStripCompare = async (L) => {
    const st = L.strip;
    const p0 = L.pattern ? parsePattern(L.pattern, 'shirt') : null;
    const pat = p0 ? { ...p0, tile: { ...p0.tile, cell: Math.max(1, Math.round(p0.tile.cell * (st.k || 1))) } } : null;
    const opts = { art: L.art || null, pattern: pat, tint: L.tint || null, mirror: !!L.mirror };
    const url = '/sprites/gear/shirt/tshirt/' + st.file + '.png?v=' + GEAR_VERSION;
    const t0 = performance.now();
    const img = await loadImg(url);   /* the lossless twin where there is one, on both sides (spriteUrls below) */
    const d = dressShirtStrip(img, st.fw, st.twin || 0, st.one, opts);
    const packed = packTrimmed(d.cv, d.w, d.H, d.n);
    const pc = packed ? packed.canvas : d.cv;
    const page = pc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, pc.width, pc.height).data;
    const pageMs = performance.now() - t0;
    const w = await window.__btBodyWorkerBytes(spriteUrls(url), { strip: true, fw: st.fw, twin: st.twin || 0, one: st.one != null ? st.one : null, opts }, 0, 0, 'shirt');
    let diff = 0, worst = 0, ink = 0;
    if (w && w.raw && w.W === pc.width && w.H === pc.height) {
      for (let i = 0; i < page.length; i++) {
        const dd = Math.abs(page[i] - w.raw[i]);
        if (dd) { diff++; if (dd > worst) worst = dd; }
      }
    }
    /* a guard: the dressed strip is not the plain one (its colour differs somewhere) */
    const plain = packTrimmed(dressShirtStrip(img, st.fw, st.twin || 0, st.one, { art: null, pattern: null, tint: null, mirror: false }).cv, d.w, d.H, d.n);
    if (plain && plain.canvas.width === pc.width && plain.canvas.height === pc.height) {
      const q = plain.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, pc.width, pc.height).data;
      for (let i = 0; i < q.length; i += 4) if (q[i] !== page[i] || q[i + 1] !== page[i + 1] || q[i + 2] !== page[i + 2]) ink++;
    }
    const pcells = packed ? packed.cells : null;
    return { pose: st.file, dir: '', look: L.name || '', W: pc.width, H: pc.height, wW: w && w.W, wH: w && w.H,
      frames: pcells ? pcells.length : d.n, wFrames: w && w.frames,
      cellsSame: JSON.stringify(pcells) === JSON.stringify((w && w.cells) || null),
      diff, worst, dressedPx: ink, pageMs: Math.round(pageMs), workerMs: Math.round((w && w.ms) || 0), why: w && w.why };
  };
  window.__btShirtWorkerCompare = async (looks) => {
    const out = [];
    for (const L of looks) {
      if (L.strip) { out.push(await _shirtStripCompare(L)); continue; }
      /* v2.3.5253: `L.slot` and `L.plain` -- any slot's sheet, and a plain one
         (no drawing: pack-page's sheets in play, gearSheets.js above) */
      const slot = L.slot || 'shirt', item = L.slot ? L.item : gearArt(L.item || 'tshirt'), pose = L.pose, dir = L.dir;
      const stamp = L.plain ? null : { art: L.art || null, pattern: L.pattern ? parsePattern(L.pattern, 'shirt') : null, tint: L.tint || null, mirror: !!L.mirror };
      const pack = TRIM_SLOTS.has(slot) && TRIM_POSES.has(pose);
      const url = `/sprites/gear/${slot}/${item}/${pose}-${dir}.png?v=${GEAR_VERSION}`;
      const t0 = performance.now();
      const raw = await loadImg(url);
      const g = gearSheetCanvas(raw, slot);
      const cv = stamp ? dressShirtSheet(g.img, g.fw, g.fh, pose, stamp) : g.img;
      const packed = pack ? packTrimmed(cv, g.fw, g.fh) : null;
      let pc = packed ? packed.canvas : cv;
      /* v2.3.5253: a plain sheet left unpacked is the file's own Image: read through a canvas */
      if (typeof pc.getContext !== 'function') { const c = document.createElement('canvas'); c.width = pc.naturalWidth || pc.width; c.height = pc.naturalHeight || pc.height; c.getContext('2d').drawImage(pc, 0, 0); pc = c; }
      const page = pc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, pc.width, pc.height).data;
      const pageMs = performance.now() - t0;
      /* the plain sheet's pixels too: a drawing that changed nothing would compare equal and prove nothing */
      const pl = g.img;
      const plc = document.createElement('canvas'); plc.width = pl.naturalWidth || pl.width; plc.height = pl.naturalHeight || pl.height;
      plc.getContext('2d').drawImage(pl, 0, 0);
      const plain = plc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, plc.width, plc.height).data;
      const dressed = stamp ? cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data : plain;
      let dressedPx = 0;
      if (plain.length === dressed.length) for (let i = 0; i < plain.length; i += 4) if (plain[i] !== dressed[i] || plain[i + 1] !== dressed[i + 1] || plain[i + 2] !== dressed[i + 2]) dressedPx++;
      const w = await window.__btBodyWorkerBytes(spriteUrls(url), { slot, pose, stamp, pack }, 0, 0, 'shirt');
      let diff = 0, worst = 0;
      if (w && w.raw && w.W === pc.width && w.H === pc.height) {
        for (let i = 0; i < page.length; i++) {
          const d = Math.abs(page[i] - w.raw[i]);
          if (d) { diff++; if (d > worst) worst = d; }
        }
      }
      const pcells = packed ? packed.cells : null;
      out.push({ pose, dir, look: L.name || '', W: pc.width, H: pc.height, wW: w && w.W, wH: w && w.H,
        frames: pcells ? pcells.length : Math.max(1, Math.floor(cv.width / g.fw)), wFrames: w && w.frames,
        cellsSame: JSON.stringify(pcells) === JSON.stringify((w && w.cells) || null),
        diff, worst, dressedPx, pageMs: Math.round(pageMs), workerMs: Math.round((w && w.ms) || 0), why: w && w.why });
      try { if (cv !== g.img) cv.width = 0; plc.width = 0; } catch (e) { /* ok */ }
    }
    return out;
  };
}
/* v2.3.4999: the art's version, for the walking armour's role bake
   (lookSets/gearwalk.js reads the art exactly as _buildSheet does) */
export { GEAR_VERSION };
export function getGearFrame(slot, item, pose, dir, frameIdx) {
  if (!item || item === 'none') return null;
  /* v2.3.1757: a recoloured set resolves to its DONOR art here, so the cache
     key — and therefore the TextureSource — is shared with the piece it was
     recoloured from.  Keying on the variant id instead would load a second
     identical copy of every sheet and hand back the memory the tint pipeline
     exists to save.  The colour is applied by the draw site (gearTint). */
  /* v2.3.2303: ...and NULL for an art set that does not ship.  These ids come
     off the wire (a peer's equip), and an unknown one used to be interpolated
     straight into the sheet URL -- see GEAR_ART_SETS. */
  item = gearArtSafe(slot, item);
  if (!item) return null;
  const key = slot + '/' + item + '/' + pose + '/' + dir;
  const entry = _sheets[key];
  if (entry === undefined) { buildSheet(key, slot, item, pose, dir); return null; }
  if (entry === 'loading' || !entry.length) { if (entry !== 'loading') _retryGivenUp(key); return null; }   /* v2.3.3870 */
  return entry[((frameIdx % entry.length) + entry.length) % entry.length];
}

/* ═══ v2.3.1938: DRAWN SHIRTS ═══
 *
 * A drawn shirt is a SECOND bake of the same sheet, keyed by the drawing, so
 * two players wearing the same tee with different prints do not share a texture
 * while everyone with no drawing keeps sharing the original.
 *
 * CAPPED, and that is not optional.  These sheets are keyed by a string that
 * arrives from other players, and this game has a documented history of iOS
 * losing the WebGL context to texture memory (v2.3.1117, v2.3.1434).  Without a
 * bound, a busy town of players with distinct drawings would grow the cache
 * until something died.  Least-recently-used wins; a dropped sheet simply
 * re-bakes if that player is still on screen.
 */
const _artSeen = new Map();          /* artKey -> last use (a counter, not a clock) */
let _artTick = 0;
const MAX_ART_KEYS = 8;              /* distinct drawings kept baked at once */

/* v2.3.1940: the drawing key moved to playerArt.js — the BODY sheet caches by
   it now too (pants prints and tattoos), and one spelling is the point. */

function touchArt(k) {
  _artSeen.set(k, ++_artTick);
  if (_artSeen.size <= MAX_ART_KEYS) return;
  let oldest = null, oldestAt = Infinity;
  for (const [key, at] of _artSeen) if (at < oldestAt) { oldestAt = at; oldest = key; }
  if (oldest === null) return;
  _artSeen.delete(oldest);
  const pre = 'shirtart/' + oldest + '/';
  for (const key of Object.keys(_sheets)) {
    if (!key.startsWith(pre)) continue;
    const entry = _sheets[key];
    if (Array.isArray(entry) && entry[0] && entry[0].source) {
      /* v2.3.3074: the whole release, Cache entry and canvas too (TRAPS §139) */
      releaseCanvasSource(entry[0].source);
    }
    delete _sheets[key];
    delete _gaveUp[key]; delete _gearRound[key];   /* v2.3.3870 */
  }
}

/** A DRESSED shirt frame — colour, pattern and print baked in — or null while
 *  it bakes (the caller falls back to the plain tinted shirt for those frames,
 *  so putting a pattern on never blinks the shirt off).
 *
 *  v2.3.1941: `look` is `{ art, pattern, tint, mirror }`.  Returns null when
 *  there is nothing to bake, i.e. a plain coloured shirt keeps the shared sheet
 *  and the plain sprite tint exactly as before this version. */
export function getShirtLookFrame(item, pose, dir, frameIdx, look) {
  if (!item || item === 'none' || !look) return null;
  if (!look.art && !look.pattern && !look.style) return null;
  item = gearArt(item);
  /* ONE cache identity for the whole dressed look.  The drawing is hashed
     because it is 256 characters; the pattern and the tint are already short,
     so they go in as they are and stay readable in the QA sheet dump.
     The mirror flag is part of it too: a mirrored facing bakes a pre-flipped
     print AND a pre-flipped tile, and the two must not share a texture. */
  const ak = (look.style || 'tee') + '.' + (look.art ? artHash(look.art) : 'x')
    + '.' + (look.pattern ? (look.pattern.id + '-' + look.pattern.colorIdx) : 'x')
    + '.' + (look.tint ? look.tint.join('_') : 'x');
  const key = 'shirtart/' + ak + '/' + (look.mirror && (look.art || look.pattern || asymmetricShirt(look.style)) ? 'm' : 'n') + '/' + item + '/' + pose + '/' + dir;
  const entry = _sheets[key];
  if (entry === undefined) {
    touchArt(ak);
    buildSheet(key, 'shirt', item, pose, dir, 0, {
      style: look.style, dir, art: look.art || null, pattern: look.pattern || null,
      tint: look.tint || null, mirror: !!look.mirror,
    });
    return null;
  }
  touchArt(ak);
  if (entry === 'loading' || !entry.length) { if (entry !== 'loading') _retryGivenUp(key); return null; }   /* v2.3.3870 */
  return entry[((frameIdx % entry.length) + entry.length) % entry.length];
}

/** v2.3.1367: frame by CYCLE PHASE (0..1) instead of a body frame index —
 *  for sheets whose frame count differs from the body cycle's (the east
 *  fullset ships its native 25 frames vs the 28-frame body cycle; owner:
 *  "cut the animation cycle down to the frame count instead of extending
 *  it").  Each sheet frame plays exactly once per cycle, evenly spaced on
 *  the same clock, so there are no held/duplicated frames and no wrap
 *  jump. */
export function getGearFramePhased(slot, item, pose, dir, phase) {
  if (!item || item === 'none') return null;
  item = gearArt(item); /* v2.3.1757: see getGearFrame */
  const key = slot + '/' + item + '/' + pose + '/' + dir;
  const entry = _sheets[key];
  if (entry === undefined) { buildSheet(key, slot, item, pose, dir); return null; }
  if (entry === 'loading' || !entry.length) { if (entry !== 'loading') _retryGivenUp(key); return null; }   /* v2.3.3870 */
  const p = ((phase % 1) + 1) % 1;
  return entry[Math.min(entry.length - 1, Math.floor(p * entry.length))];
}

/* v2.3.1345: the jog chain belt ships as its own gear sheet
   (belt/chainbelt/jog-<dir>.png, generated by tools/gen_jog_belt_table.py,
   clipped to the body silhouette per frame) and loads through the normal
   buildSheet path above — entityRenderer requests
   getGearFrame('belt', 'chainbelt', 'jog', dir, frameIdx) and draws it on a
   dedicated sprite BELOW gearLegs.  A missing sheet degrades gracefully
   (belt hidden; the pants band still covers the seam). */

/** v2.3.1376: preload the pre-composed FULLSET knight figures (jog
 *  south/southwest/north/east) — they replace the whole armored body when
 *  the full steel set is worn, and a lazy first fetch hitched the first
 *  armored jog per direction (animation-preload law, CLAUDE.md v2.3.1358).
 *  Missing dirs (northeast keeps the classic composite) resolve to [] and
 *  cost one 404 at load time. */
export function preloadFullsetFigures() {
  const tasks = [];
  const later = [];
  if (NEWBRO) return Promise.resolve();   /* v2.3.7165: ?newbro=1 -- the knight figure is today's run's */
  for (const dir of ['south', 'southwest', 'north', 'east']) {
    const key = 'fullset/steel/jog/' + dir;
    if (_sheets[key] !== undefined) continue;
    if (_preloadSkip && _preloadSkip(key)) { later.push([key, 'fullset', 'steel', 'jog', dir]); continue; }   /* v2.3.5000 */
    tasks.push(buildSheet(key, 'fullset', 'steel', 'jog', dir));
  }
  return Promise.all(tasks.concat([_afterSkip(later)]));
}

/* ═══ v2.3.5000: SHEETS THE COLOUR NUMBERS REPLACE ARE NOT LOADED ═══
   The walking armour is drawn from the `gearwalk` look set (v2.3.4999) and,
   since v2.3.5000, the masked bakes and the fishing grip read its pixels from
   the numbers too (gearNumbers.js) -- so its RGBA sheets had no reader left
   on a device that draws the numbers, and loading them behind the loading
   screen only held their decoded pixels in the page.  gearWalkFrame.js names
   them (_preloadSkip) and says when it is known whether the numbers are
   drawn (_skipDecided): where they turn out not to be, the sheets skipped
   are loaded then, still behind the loading screen (the preloading law).
   `?gearwalk=0` loads them all, as before. */
let _preloadSkip = null, _skipDecided = null;
export function setGearPreloadSkip(skip, decided) {
  _preloadSkip = typeof skip === 'function' ? skip : null;
  _skipDecided = typeof decided === 'function' ? decided : null;
}
function _afterSkip(later) {
  if (!later.length) return null;
  const decided = _skipDecided ? Promise.resolve().then(_skipDecided) : Promise.resolve(false);
  return decided.then((on) => (on === true ? null
    : Promise.all(later.filter((a) => _sheets[a[0]] === undefined).map((a) => buildSheet(...a)))), () => null);
}

/** Unique TextureSources of every gear sheet baked so far (idle/jog stand sets).
 *  Lets the renderer force-GPU-upload them during the loading screen (mirrors
 *  the masked-body uploadBakedTextures) so a first armored turn doesn't pay a
 *  lazy first-draw upload.  All frames of a sheet share one source. */
/* v2.3.2774: TextureSources gear code OUTSIDE this module built -- the cropped
   combat stand-in strips (effectsRenderer _gearStripFrame) -- so the
   loading-screen GPU upload below covers them.  They used to be reached
   through the Assets cache by URL (uploadGearTextures' combatGearUrls loop);
   a cropped strip is a canvas with no URL, and the full sheet it came from is
   gone. */
const _extraSources = new Set();
export function registerGearSource(source) { if (source) _extraSources.add(source); }
/* v2.3.3074: and its way out -- a strip released (a renderer rebuilt, its
   bakes let go) must not stay in the upload list, holding its canvas. */
export function unregisterGearSource(source) { if (source) _extraSources.delete(source); }

/* ═══ v2.3.4999: SHEETS NEVER DRAWN FROM HERE ARE NOT SENT TO THE CHIP ═══
   The loading screen sends every sheet this module built to the graphics
   chip (uploadGearTextures), so the first armoured turn pays no upload.  Two
   kinds are never drawn from here, and sending them only held their texels
   (and Pixi's mip chain, a third more) on the chip for nothing:
     - the walking armour drawn from the colour numbers (gearWalkFrame.js:
       its predicate, set by that module, says which keys); their RGBA stays
       loaded here for the masked bakes and the fishing grip, which read it
       on the CPU, never on the chip;
     - the jog chain belt, which is never put on a sprite at all (the masked
       bake copies its colours: entityRenderer.js, v2.3.1347).
   `?gearwalk=0` puts the walking armour back on this list (its predicate
   answers false); the belt is left off in every case.
   v2.3.5981 (card P2, the memory backlog): a third kind, the tee standing
   and jogging where it is drawn from the numbers (lookShirtFrame.js sets its
   own predicate).  So a module's predicate is ADDED to the one before, never
   put in its place: a key either says is drawn elsewhere is not sent. */
let _drawnElsewhere = null;
export function setGearDrawnElsewhere(fn) {
  if (typeof fn !== 'function') return;
  const before = _drawnElsewhere;
  _drawnElsewhere = before ? (key) => before(key) || fn(key) : fn;
}
const _upStats = { asked: 0, sent: 0, belt: 0, numbers: 0 };
export function getLoadedGearSources() {
  const sources = new Set(_extraSources);
  _upStats.asked++;
  for (const [key, entry] of Object.entries(_sheets)) {
    if (Array.isArray(entry) && entry.length && entry[0] && entry[0].source) {
      if (key.slice(0, 5) === 'belt/') { _upStats.belt++; continue; }
      if (_drawnElsewhere && _drawnElsewhere(key)) { _upStats.numbers++; continue; }
      sources.add(entry[0].source);
      _upStats.sent++;
    }
  }
  return sources;
}
if (typeof window !== 'undefined') window.__btGearUpload = () => ({ ..._upStats });

/** Pre-bake a slot's spawn-pose sheets (all base dirs) to avoid a first-frame
 *  gap, mirroring playerSkins.prewarmBody. */
export function prewarmGear(slot, item) {
  if (!item || item === 'none') return;
  for (const dir of ['east', 'north', 'northeast', 'south', 'southwest']) {
    const key = slot + '/' + item + '/stand/' + dir;
    if (_sheets[key] === undefined) buildSheet(key, slot, item, 'stand', dir);
  }
}

/** Preload EVERY (pose, dir) sheet for EVERY catalog gear item so the
 *  armoured figure never falls back to the bare body when the player first
 *  turns/jogs in a fresh direction (the gear sheets were previously lazy-
 *  loaded on first use, which read as an armour->unarmoured flicker).
 *  Returns a promise that resolves once all sheets are baked (or 404'd).
 *  Poses limited to those the gear set actually ships to avoid spurious 404s.
 *  v2.3.1477: + 'hit' — the 250 ms recoil now ships chest/legs sheets for all
 *  five base dirs, and a lazy first fetch would drop the armour for the whole
 *  first hit (animation-preload law, CLAUDE.md). */
export function preloadGear() {
  const DIRS = ['east', 'north', 'northeast', 'south', 'southwest'];
  /* (pose, dirs) pairs, not pose x dirs: the gather poses are authored
     south-only, so v2.3.1478's mine sheets would 404 four times per slot on
     every load if they rode the full DIRS loop. */
  /* v2.3.2463: + 'dodge', which v2.3.1573 shipped gear sheets for and never
     added here -- so chest/legs/shirt dodge art was the one pose that loaded
     on FIRST USE, which the animation-preload law (CLAUDE.md) calls a bug.
     It went unnoticed because the masked-body prewarm calls getGearFrame for
     'dodge' and that call KICKS the fetch but returns null on the cold pass:
     the bake is skipped, the sheet lands later, and an armoured roll dropped
     its armour for the first roll of the session.  Rare enough to miss when
     only the contextual dodge could reach it; the sword dash (v2.3.2463) now
     plays this same pose as an opening move, so it is reached constantly.
     south + east only -- the dodge strips are authored on that dominant-axis
     pair (dodgeSheetDir), exactly as prewarmDirs already assumes. */
  /* v2.3.2500 (owner report: "the first item you pick up you are shirtless
     for about half a second"): + 'pickup' and + 'fish', the last two gather
     poses that ship gear art and were never warmed here.  This is the SAME
     bug v2.3.2463 fixed for 'dodge', one pose over: getGearFrame's cold path
     kicks buildSheet and returns NULL for that pass, so the first pickup of
     the session drew the bare body for the whole PICKUP_DURATION_MS (500 ms,
     playerSprites) while the shirt/chest/legs sheets fetched + recoloured +
     sliced -- exactly the first-use load the animation-preload law forbids
     (CLAUDE.md, TRAPS #12).  Both are authored SOUTH-ONLY (the sheets on disk
     are pickup-south / fish-south for chest, legs and shirt alike), so they
     ride the (pose, dirs) pair shape rather than the full DIRS loop, for the
     same 404 reason 'mine' does. */
  const SETS = [['stand', DIRS], ['jog', DIRS], ['hit', DIRS],
    ['mine', ['south']], ['dodge', ['south', 'east']],
    ['pickup', ['south']], ['fish', ['south']]].filter(([pose]) => !newBroPose(pose));   /* v2.3.7165: ?newbro=1 -- none worn over his run, his standing or his getting hit */
  const tasks = [];
  const later = [];   /* v2.3.5000: the sheets the numbers replace, loaded only if they are not drawn */
  for (const slot of GEAR_SLOTS) {
    /* v2.3.1197: preload EVERY catalog item per slot, not just the currently
       equipped one. Equipping owned armour after spawn used to fetch+slice the
       sheet on the main thread (the equip stutter / armour flicker). The gear
       catalog is tiny (one armour set), so this adds little to the loading
       screen and matches what preloadCombatGear() already does for swings. */
    /* v2.3.1757: a recoloured variant preloads its DONOR art, so a new metal
       adds nothing to the loading screen — the sheets are already in flight for
       the piece it borrows from, and the seen-check below drops the duplicate.
       This is what makes the material pipeline free against the preload law
       (CLAUDE.md): there is no new asset to register. */
    for (const c of (GEAR_CATALOG[slot] || [])) {
      const item = c && gearArt(c.id);
      if (!item || item === 'none') continue;
      for (const [pose, dirs] of SETS) {
        for (const dir of dirs) {
          const key = slot + '/' + item + '/' + pose + '/' + dir;
          if (_sheets[key] !== undefined) continue;
          if (_preloadSkip && _preloadSkip(key)) { later.push([key, slot, item, pose, dir]); continue; }   /* v2.3.5000 */
          tasks.push(buildSheet(key, slot, item, pose, dir));
        }
      }
    }
  }
  return Promise.all(tasks.concat([_afterSkip(later)]));
}
