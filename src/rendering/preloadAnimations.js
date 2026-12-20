/* ═══ v2.3.1358: THE ANIMATION PRELOAD MANIFEST ═══
 *
 * OWNER DIRECTIVE (2026-07-19, stated repeatedly): "Make sure ALL
 * animations are ready to be used the moment they fire in game for the
 * first time ... make this stuff load during the loading screen even
 * if it takes longer."  See CLAUDE.md — "Animation preloading is LAW".
 *
 * This module is the ONE registry of everything that must be warm
 * before the intro overlay lifts.  preloadWorldAnimations() is awaited
 * inside preloadPlayerAssets() (pixiRenderer.js — the intro gate).
 * The loading screen is ALLOWED to take longer; first-use hitches are
 * not.  If you add a new animation system, register its loader HERE in
 * the same PR — a lazy "load on first sighting" pattern is a bug.
 *
 * What each group covers (audit v2.3.1358):
 *  - variants:  fireGoblin / mummy / skeleton / fishman / rockmonster
 *               walk+attack+hit+death+remnants sheets (was: first
 *               sighting in a zone)
 *  - base mobs: slime + snowman full sheets, player death sheet (was:
 *               kicked non-blocking at renderer init, never awaited)
 *  - fx:        every EffectsRenderer strip — chop/cook/fire skill
 *               stand-ins, sword-swing + bow-shot stand-ins, popup and
 *               shard icons, node/ore sheets, magic bolt, snowman
 *               ice-burst impact (was: ctor-kicked unawaited or first
 *               snowman sighting)
 *  - traits:    all headwear/hair/facialhair/eyewear/eyestyle base art + the local
 *               player's recolors, hair-clip mask, NFT face, HUD bars
 *               (was: first render of a wearer)
 *  - world:     every zone map image + walkability grids (was: on
 *               first entry to each zone)
 *
 * A settle report lands on window.__btPreloadReport so rigs (and
 * anyone debugging a first-use hitch) can verify coverage.  (v2.3.4415: a
 * group that failed reads "rejected" there now; it read "fulfilled".) */

import { preloadLoginSpin } from './loginSpinPreload.js'; /* v2.3.4295: the login wheel's art */
import { timeLoadGroups, markLoad, noteDoorWarm } from '../game/loadTimes.js';   /* v2.3.5019: the load timer's picture groups; v2.3.6764: + the door's head start */
import { makeDoorWarm, DOOR_ORDER } from '../game/doorWarm.js';   /* v2.3.6764: the world's pictures start at the door (card LOAD-doorwarm) */
import { sw } from '../game/switches.js';   /* v2.3.6764: `?doorwarm=0` */
import { preloadLootIcons } from './lootIcons.js'; /* v2.3.2771 */
import { warmStormSparks } from './stormSparksFx.js'; /* v2.3.4356: the storm eye's lightning's picture */
import { warmWaterAttack } from './waterAttackFx.js'; /* v2.3.4355: the water attack's picture */
import { warmElemWindup } from './elemWindup.js'; /* v2.3.3619: the element wind-ups' picture */
import { warmSootMarks } from './sootMarks.js'; /* v2.3.3679: a slime blast's soot */
import { preloadNodeLabelIcons } from './nodeLabels.js'; /* v2.3.3040 */
import { loadPetSheet } from './petSprites.js'; /* v2.3.3120: every pet's frames, one small sheet */
import { preloadDailyChest } from './chestPreload.js'; /* v2.3.2820: the daily chest's claim window */
import { variantSpritesFor, unloadVariantSprites } from './monsterVariantSprites.js';
import { loadSlimeSprites, loadSlimeSingles, unloadSlimeSprites, SLIME_WALK } from './slimeSprites.js';   /* v2.3.5256: + whether they load as you walk, the singles that do not, and the letting go */
import { zoneWearsSlime } from './wheelMonsterArt.js';   /* v2.3.5256: the slimes' strips go with the zones that wear them */
import { loadSnowmanSprites, unloadSnowmanSprites } from './snowmanSprites.js';
import { loadPlayerDeathSprites } from './playerDeathSprites.js';
import { mintWorldFxTextures } from './worldFxTextures.js';   /* v2.3.2712 */
import { preloadStartZoneMap, loadWalkabilityMaps } from './tiledMaps.js';
import { isWorldTrialZone, preloadWorldTrial, wheelArrivalPoint } from '../game/worldTrial.js'; /* v2.3.2932; v2.3.5003: + where the Wheel's way in lands */
import { wheelSizeTold } from '../game/wheelSize.js';   /* v2.3.5003: the Wheel's size before its lands are measured */
import { townSkippedOnTheWay } from '../game/wheelHome.js'; /* v2.3.3037: today's town is a stop on the way to the Wheel */
import { effectsAnimationsReady, ensureSnowballBurstTex, freeFrostImpactTex, ensureArrowBlastTex } from './systems/effectsRenderer.js'; /* v2.3.2272: the frost-only sheets get an exit; v2.3.2844: minus the retired snowman plume */
import { fxStripsReady } from './fxStrips.js'; /* v2.3.1735: stun ring + whirl vortex (preloading is law) */
import { settleGroups } from './preloadReport.js';   /* v2.3.4415: each group's true ending in __btPreloadReport */
import { preloadTraits, preloadBroBadge, preloadSmallIconTextures, preloadQuestPinTextures } from './systems/entityRenderer.js'; /* v2.3.2345: + the verified-Bro plate badge; v2.3.3279: + the owner's small icons; v2.3.3481: + their quest pins */
import { loadNewBroGear } from './newBroGearSheets.js'; /* v2.3.7165: ?newbro=1, his armour and shirt (card ART) */
import { preloadCapes } from './capeSprites.js'; /* v2.3.2023: cosmetic capes are GLOBAL, not per-zone */
import { preloadFullsetFigures } from './gearSheets.js'; /* v2.3.1376: fullset knight figures */
import { preloadJogHeadOverlays } from './playerSkins.js'; /* v2.3.1376: their head overlays */
import { ZONE_VARIANT_MAP, MONSTER_VARIANTS, variantsForZone } from '../data/monsterVariants.js'; /* v2.3.1405: per-zone variant scoping */
import { zoneHomes } from '../data/zones.js'; /* v2.3.2978: the Wheel's eight lands' monsters are its own */
import { loadMonsterRecolor, recolorFamilyOf, freeMonsterRecolor } from './monsterRecolor.js'; /* v2.3.1534: per-zone recolour; v2.3.2272: and its release */
import { loadFootprints, freeFootprints } from './footprintSprites.js'; /* v2.3.2654: per-zone ground reaction */
import { loadNpcSprites, loadZoneDecor, freeZoneDecor, loadTownScenery } from './npcSprites.js'; /* v2.3.1672: NPC figure art; v2.3.2651: + per-zone decor props */
import { preloadLevelUpBurst } from './levelUpBurstPreload.js';
import { preloadHemiBust } from './hemiBust.js';   /* v2.3.3999: the Hemi Bros portrait's layers */
import { preloadXpBar } from './xpBarPreload.js';   /* v2.3.3695: the XP bar's skill icons */
import { preloadStatDemo } from './statDemoPreload.js'; /* v2.3.2591: the level-up burst strip + its skill icons */
import { preloadGestureCue } from './gestureCuePreload.js'; /* v2.3.2760: the harvest cue's mini tools */
import { preloadControls } from './controlsPreload.js'; /* v2.3.3018: the touch controls' pictures (the owner's mockup) */
import { preloadCoinPiles } from './coinPileArt.js'; /* v2.3.3734: the owner's coin piles, one an amount */
import { preloadQuestArt } from './questArtPreload.js'; /* v2.3.3030: the quest windows' painted art (the owner's sheets) */
import { preloadZoneBanner, freeZoneBanner, preloadWheelBanners } from './zoneBannerPreload.js'; /* v2.3.2596: the zone-entry banner strips are PER-ZONE; v2.3.5003: + the Wheel's, near where you land */
import { bannerStripFor } from '../data/zoneBanner.js';   /* v2.3.3024: which of the Wheel's lands have banner art (again since v2.3.3609) */
import { WHEEL_LANDS } from '../data/wheelLands.js';      /* v2.3.3024 */
import { loadSignpostIcons, freeSignpostIcons } from './wheelSignposts.js';   /* v2.3.3062: Brotown's signposts' icons */
import { loadWheelBuildingIcons, freeWheelBuildingIcons } from './wheelBuildingIcons.js';   /* v2.3.3522: each building's picture on the maps */
import { preloadFarmArt, freeFarmArt } from './farmWorld.js';   /* v2.3.3136: your farm's barn, props, beds and crops */
import { ensureStandIn } from './standIns.js';   /* v2.3.3136: the farmer kneels in the cook's figure */
import { preloadMonsterShots } from './monsterShotFx.js'; /* v2.3.2732: the monsters' goo and fire, minted in code */
import { preloadWorldLife, loadWorldLifeParts } from './worldLife.js';        /* v2.3.2811: the buildings' swinging and waving pieces; v2.3.5983: their pieces with the retired town's scenery */
import { preloadRideArt } from './rideFx.js';             /* v2.3.3776: the skateboard */
import { preloadTownPlotArt } from './townPlots.js';      /* v2.3.7004: the town's plots (card FRM PR 4) */
import { farmToolsAtLogin } from '../game/farmTools.js';   /* v2.3.7005: ?farmtools=login (card FRM PR 5) */
import { loadStallArt } from './stallArt.js';   /* v2.3.7060: the stall town's stall (card STL) */
import { selfTestReady } from './selfTest.js';            /* v2.3.5234: the self-test at the door (card O PR 14a) */
import { litDeskReady } from './litDesk.js';              /* v2.3.6965: a computer's characters' shapes (card LIT, PR 6) */

/* v2.3.1405 (owner: "per zone loading instead of one long pregame loading
   screen"): ZONE-SPECIFIC textures moved OFF the blocking pre-game gate —
   the 12 zone maps (~4MB each = ~48MB), the monster variants (~10-20MB),
   and the frost-only snowman + ice-burst (~4MB) were all loaded up front,
   stacking ~60MB onto the iPhone startup peak for assets you don't use in
   the zone you're standing in.  They now load per-zone via
   preloadZoneAssets(zoneId) behind the per-zone loading overlay
   (zoneTransitions.js), and the previous zone's map is freed on exit
   (freeZoneMap).  The pre-game gate keeps only GLOBAL assets (player,
   town map [pixiRenderer.preloadStartZoneMap], slime [raw fodder is
   everywhere], fx, traits, fullset).  CLAUDE.md's preloading LAW is
   amended: these load during the per-zone loading SCREEN (awaited, no
   in-play first-use hitch) — compliant in spirit. */
/* v2.3.3024: the Wheel's lands with banner art of the owner's (zoneBanner.js
   ZONE_BANNER_THEME, keyed by the same ids as the plan's lands).  v2.3.3481
   took it out for the lands' scenes; v2.3.3609 put it back -- the owner: "The
   older ones were better." */
function wheelBannerLands() { return WHEEL_LANDS.filter((l) => !!bannerStripFor(l)); }

export async function preloadZoneAssets(zoneId) {
  const tasks = [];
  /* map texture (self-heals via tileRenderer if missing, but we await it
     so the overlay holds until the ground is ready = no black flash) */
  /* v2.3.2932: in the world trial the World View's ground is the streamed
     island, not its vista picture -- warm the trial's first screen instead
     (and time it: that is the trial's "way in" number). */
  if (isWorldTrialZone(zoneId)) tasks.push(Promise.resolve(preloadWorldTrial()).catch(() => {}));
  else tasks.push(Promise.resolve(preloadStartZoneMap(zoneId)).catch(() => {}));
  /* the monster VARIANT sheets this zone uses (server sends the monsters;
     we need their art warm before they render). */
  {
    /* v2.3.1535: variantsForZone covers BOTH the whole-archetype map and the
       per-spawn-entry overrides (verdant's single blueSlime), so a variant
       assigned by the spawn table warms here like any other. */
    /* v2.3.2989: ...but not the Wheel's (a zone of other zones' monsters,
       `homes`): its eight lands' looks load as you walk toward them, the
       owner's "Yes only load as you walk towards it" (wheelMonsterArt.js) */
    const keys = zoneHomes(zoneId) ? new Set() : variantsForZone(zoneId);
    /* skeleton has no zone entry — it only appears via the mummy->skeleton
       transform, so co-load it wherever mummy loads (sky). */
    if (keys.has('mummy')) keys.add('skeleton');
    for (const key of keys) {
      const v = variantSpritesFor(key); /* kicks the loader once (idempotent) */
      if (v && v.load) tasks.push(Promise.resolve(v.load()).catch(() => {}));
      /* v2.3.1534: a slime variant asking for a luminance RECOLOUR (blue
         mossSlime) builds its recoloured copy of the shared slime sheets
         here — per-zone, per the ZONE-ASSET EXCEPTION in CLAUDE.md, because
         a colour costs a full extra set of slime textures and only the zone
         that uses it should pay.  Awaited with the rest, so the zone overlay
         holds until it is ready and no slime is ever seen in the old colour
         (a lazy first-sighting build is exactly what the preloading LAW
         forbids). */
      const mv = MONSTER_VARIANTS[key];
      const fam = recolorFamilyOf(mv);
      if (fam) tasks.push(Promise.resolve(loadMonsterRecolor(fam, mv.recolor)).catch(() => {}));
    }
  }
  /* ═══ v2.3.2596: the zone-entry banner's ornament strip ═══
     HERE rather than in preloadWorldAnimations, and that is the whole
     decision: it is 171-319KB of art (~1.5MB decoded) that means nothing in
     any zone but its own, so it is precisely what the ZONE-ASSET EXCEPTION in
     CLAUDE.md carves out -- four of them on the pre-game gate would put ~1MB
     of fetch onto the startup peak for three sheets the player will not see,
     which is the iPhone RAM regression the owner reported in 2026-07.
     AWAITED with the rest, so it is ready before the zone overlay lifts and
     the first beat never waits on a fetch.  Resolves instantly for the ten
     zones that have no banner.  See zoneBannerPreload.js. */
  tasks.push(Promise.resolve(preloadZoneBanner(zoneId)).catch(() => {}));
  /* v2.3.3024: and in the Wheel, the banners of the lands the owner drew art
     for (Frost Ridge, Flame Fields, Wind Dunes, Verdant Wilds) -- crossing
     into a land plays its banner (zoneBannerOverlay.js noteWheelLand) and is
     not a zone change, so their strips load HERE, behind the Wheel's own
     loading screen, and go when you leave it (freeZoneAssets, below) */
  /* (v2.3.3481 loaded the eight lands' scenes here in their place, ~0.6 MB
     decoded where the four strips are ~15.7 MB; v2.3.3609, the owner: "I also
     don't like the intro graphics to each zone.  The older ones were better."
     -- the strips again, the scenes no longer loaded) */
  /* ═══ v2.3.5003: ONLY THE ONES NEAR WHERE YOU LAND ═══
     The owner, 2026-11-12 ("Yes do it", docs/specs/pictures-256.md §7): the
     four strips were held decoded for the whole visit, ~15.7 MB.  Now only
     the banners of the lands near where this trip lands load here -- none
     at the town square, a land's own at a dungeon's mouth or a reload's spot
     out in it -- AWAITED like the rest, so a land you arrive in has its banner
     ready before the screen lifts; the others load as you walk toward their
     land and go as you walk away (zoneBannerPreload.js wheelBannerTick, the
     reach in src/game/bannerReach.js).  After the room has said which Wheel
     (wheelSizeTold, which the way in waits for already), so the lands are
     measured on the right one.  `?banners=all`: all four, as before. */
  if (zoneId === 'wheel') {
    tasks.push(Promise.resolve(wheelSizeTold(8000)).then(() => preloadWheelBanners(wheelArrivalPoint())).catch(() => {}));
  }
  /* v2.3.3062: and the lands' icons for Brotown's signposts (wheelSignposts.js),
     drawn down to 64 px as they land; let go on leaving (below) */
  if (zoneId === 'wheel') tasks.push(Promise.resolve(loadSignpostIcons()).catch(() => {}));
  /* v2.3.3522: and each of BroTown's buildings' pictures for the minimap and
     the world map (the owner: "Have icons representing each building on each
     building in the minimap/compass"), drawn down to 64 px as they land; let
     go on leaving (below) -- ~0.5 MB while in the Wheel */
  if (zoneId === 'wheel') tasks.push(Promise.resolve(loadWheelBuildingIcons()).catch(() => {}));
  /* ═══ v2.3.2651: the zone's DECOR PROPS ═══
     HERE rather than in preloadWorldAnimations for the same reason as the
     banner above: frost's six masses are ~2.4MB of decoded RGBA that mean
     nothing in any other zone, and twelve zones of kits on the startup gate is
     the iPhone RAM regression the ZONE-ASSET EXCEPTION exists to prevent.
     AWAITED with the rest, so a prop is never seen popping in -- entityRenderer
     retries getNpcTexture every frame while a prop sits at Texture.EMPTY, and
     without the await that retry IS a first-sighting load. Resolves instantly
     for the eleven zones that have no decor yet. */
  tasks.push(Promise.resolve(loadZoneDecor(zoneId)).catch(() => {}));
  /* v2.3.2654: and the zone's footprint art, on the same terms -- 0.139MB for
     frost, nothing for the eleven zones with no strip of their own. Awaited so
     the FIRST step a player takes already has its texture; a lazy load here
     would mean the opening stride of every zone entry leaves nothing behind. */
  tasks.push(Promise.resolve(loadFootprints(zoneId)).catch(() => {}));
  /* v2.3.2859: town's NPCs and buildings, for the hub-exit gate walking INTO
     town (worldview -> town).  The other ways in -- a spoke's return portal,
     a respawn, the farm -- are held by zoneTransitions' syncTownScenery. */
  if (zoneId === 'town') tasks.push(Promise.resolve(loadTownScenery()).catch(() => {}));
  /* v2.3.5983: and its buildings' signs and flags, which the world's gate no
     longer loads (worldLife.js preloadWorldLife) */
  if (zoneId === 'town') tasks.push(Promise.resolve(loadWorldLifeParts()).catch(() => {}));
  /* ═══ v2.3.3136: YOUR FARM ═══
     Its barn, props, beds and every crop's every stage (rendering/farmWorld.js
     -- a bed can turn to any of them while you stand there), and the farmer's
     own moves -- the owner's hoe, watering can and kneel, made in your skin,
     trousers, boots and shirt (v2.3.3439, effectsRenderer _makeFarm; the cook's
     pose and its covers before): all behind the farm's loading screen
     (game/farmTrip.js), the pictures freed on leaving (freeZoneAssets, and the
     moves by the effects renderer as you go).  ~12 MB of the Wheel's sheets and
     ~9 MB of the owner's farm art; the ground picture is the map above. */
  if (zoneId === 'farm_home') {
    tasks.push(Promise.resolve(preloadFarmArt()).catch(() => {}));
    tasks.push(Promise.resolve(ensureStandIn('farm', 'the farm')).catch(() => {}));
  }
  /* frost is the only snowman zone — its sprites load here instead of
     globally.  v2.3.2844: the ice-burst impact sheet that used to ride along
     (~2MB) is retired with the plume it drew (effectsRenderer tombstone). */
  /* (v2.3.2978 loaded them for the Wheel here too, where Frost Ridge's
     snowmen stand; since v2.3.2989 they come as you walk toward them,
     wheelMonsterArt.js) */
  if (zoneId === 'frost') {
    tasks.push(Promise.resolve(loadSnowmanSprites()).catch(() => {}));
    /* v2.3.2217: the thrown ball's burst — AWAITED (pushed into tasks) rather
       than fire-and-forget, so it is ready before the zone overlay lifts
       instead of popping in on the first snowball that lands. */
    tasks.push(Promise.resolve(ensureSnowballBurstTex()).catch(() => {}));
  }
  await Promise.allSettled(tasks);
}

/* ═══ v2.3.2272: THE EXIT HALF OF PER-ZONE LOADING ═══
 *
 * Owner: "the game slows down after playing for a while (like an accumulated
 * frame rate drop)."
 *
 * v2.3.1405 (the note above) moved three categories off the startup gate and
 * onto per-zone loading, and freed exactly ONE of them on the way out: the
 * ~4MB map.  The other two -- the monster variant sheets and frost's snowman --
 * had no unload to call, so the steady state was not "the zone you are in", it
 * was "everywhere you have been".
 *
 * Measured, before any of this was written (mp-texdrift, sampling resident
 * decoded texture at the worldview hub between legs so the reading is always
 * of the SAME zone):
 *
 *     hub 382.5MB -> ember 413 -> sky 449.2 -> frost 468.8 -> verdant 474.4
 *
 * Monotone, +92MB, and the ~6MB dip on each return is the map -- the one thing
 * that WAS freed, and therefore the control proving the instrument can see a
 * release when one happens.  Decoded, the art is much bigger than it looks on
 * disk: fire-goblin is 1.9MB of PNG and 60.5MB of RGBA.
 *
 * ── WHAT IT WILL NOT FREE ──
 * Anything the destination zone needs.  `toZoneId` is not optional politeness:
 * verdant and mist share reskins of the same two sprite modules, so freeing
 * "what the old zone used" without subtracting "what the new zone uses" would
 * unload a sheet a monster standing in front of you is drawn from.  Passing no
 * destination frees the outgoing zone's art outright, which is only correct
 * when there is no destination.
 *
 * ── AND IT DOES NOT WEAKEN THE PRELOADING LAW ──
 * Everything freed here is re-loaded by preloadZoneAssets, AWAITED behind the
 * per-zone loading overlay -- the ZONE-ASSET EXCEPTION the law already carves
 * out, and the same trade v2.3.1405 made for the map.  What is not touched is
 * anything global: player, traits, fx, slime, capes, fullsets all stay warm.
 *
 * Recolours (loadMonsterRecolor) are deliberately left resident.  They are
 * slime sheets -- tens of KB against the variants' tens of MB -- and their
 * cache is keyed by (family, colour) rather than by zone, so freeing one on a
 * zone exit would need a reverse index for no measurable return. */
export async function freeZoneAssets(fromZoneId, toZoneId) {
  if (!fromZoneId) return null;
  const going = variantsForZone(fromZoneId);
  if (going.has('mummy')) going.add('skeleton');   /* co-loaded; co-freed */
  const keeping = toZoneId ? variantsForZone(toZoneId) : new Set();
  if (keeping.has('mummy')) keeping.add('skeleton');
  const drop = [];
  for (const key of going) if (!keeping.has(key)) drop.push(key);
  const tasks = [];
  /* v2.3.3016: and `keeping`, so a module the destination's looks share with
     a dropped one stays (unloadVariantSprites) */
  if (drop.length) tasks.push(Promise.resolve(unloadVariantSprites(drop, keeping)).catch(() => []));
  /* v2.3.2978: the snowman's sheets go with any zone he stands in (the Wheel's
     frost spoke too), and stay for one he also stands in */
  const _snowIn = (z) => z === 'frost' || (zoneHomes(z) || []).includes('frost');
  if (_snowIn(fromZoneId) && !_snowIn(toZoneId)) {
    tasks.push(Promise.resolve(unloadSnowmanSprites()).catch(() => 0));
    /* The ice-burst and snowball-burst strips are frost-only for the same
       reason the snowman is; they were the ~6.5MB frost still kept after the
       variant free had returned every other zone to its exact baseline. */
    tasks.push(Promise.resolve(freeFrostImpactTex()).catch(() => {}));
  }
  /* v2.3.5256: the slimes' strips, loaded as you walk (wheelMonsterArt.js),
     go with a zone that wears them and stay for one that wears them too (a
     land's dungeon); wheelArtReset leaves the letting go to this */
  if (SLIME_WALK && zoneWearsSlime(fromZoneId) && !zoneWearsSlime(toZoneId)) {
    tasks.push(Promise.resolve(unloadSlimeSprites()).catch(() => []));
  }
  /* And the retinted copies the departing zone's variants asked for.  Same
     subtraction as the sheets: a colour the destination also uses stays.
     Resolved through MONSTER_VARIANTS because the cache is keyed by (family,
     colour) and only the variant knows both. */
  const keptFam = new Set();
  for (const key of keeping) {
    const mv = MONSTER_VARIANTS[key];
    if (mv && recolorFamilyOf(mv)) keptFam.add(recolorFamilyOf(mv) + '|' + String(mv.recolor));
  }
  for (const key of going) {
    const mv = MONSTER_VARIANTS[key];
    const fam = recolorFamilyOf(mv);
    if (!fam) continue;
    if (keptFam.has(fam + '|' + String(mv.recolor))) continue;
    try { freeMonsterRecolor(mv); } catch (e) { /* a colour that will not free is a leak, not a crash */ }
  }
  /* v2.3.2596: and the zone-entry banner strip.  Same subtraction as the
     sheets above -- a theme the destination also uses stays -- which is a
     no-op today (no two zones share a theme) and will not be on the day one
     does. */
  let bannersFreed = [];
  try { bannersFreed = freeZoneBanner(fromZoneId, toZoneId); } catch (e) { /* a strip that will not release is a leak, not a crash */ }
  /* v2.3.3024: leaving the Wheel lets its lands' banner strips go too
     (v2.3.3481-v2.3.3608: its lands' scenes in their place; since v2.3.5003
     whichever are held near you, or all four with `?banners=all`, and one
     still on its way lands let go) */
  if (fromZoneId === 'wheel' && toZoneId !== 'wheel') {
    for (const land of wheelBannerLands()) {
      try { bannersFreed = bannersFreed.concat(freeZoneBanner(land, toZoneId)); } catch (e) { /* a leak, not a crash */ }
    }
    /* v2.3.3062: and the signposts' icons (their plates taken down first) */
    try { freeSignpostIcons(); } catch (e) { /* a leak, not a crash */ }
    /* v2.3.3522: and the buildings' pictures (the minimap's taken off first) */
    try { freeWheelBuildingIcons(); } catch (e) { /* a leak, not a crash */ }
  }
  /* v2.3.3136: and the farm's pictures, leaving it */
  if (fromZoneId === 'farm_home' && toZoneId !== 'farm_home') {
    try { freeFarmArt(); } catch (e) { /* a leak, not a crash */ }
  }
  /* v2.3.2651: and the decor props. Same subtraction as the sheets above -- a
     sprite the destination also uses stays -- which is a no-op today (only
     frost has decor) and will not be on the day a reusable-neutral piece is
     shared between biomes, which is what docs/ART-ASSET-PHASES.md asks for. */
  let decorFreed = [];
  tasks.push(Promise.resolve(freeZoneDecor(fromZoneId, toZoneId))
    .then((d) => { decorFreed = d || []; })
    .catch(() => { /* a texture that will not release is a leak, not a crash */ }));
  /* v2.3.2654: and the footprint strip, with the same keep-what-the-
     destination-uses subtraction (a no-op today -- only frost has prints). */
  let printsFreed = false;
  tasks.push(Promise.resolve(freeFootprints(fromZoneId, toZoneId))
    .then((f) => { printsFreed = !!f; })
    .catch(() => { /* same posture as the decor above */ }));
  await Promise.allSettled(tasks);
  return { from: fromZoneId, to: toZoneId || null, dropped: drop, banners: bannersFreed, decor: decorFreed, prints: printsFreed };
}

export async function preloadWorldAnimations() {
  /* v2.3.6764: the tap: the door's pacing ends here; every group below starts
     as it always did (the door's already begun give back their kept promises) */
  doorTapped();
  const groups = {
    /* v2.3.5256: the slimes' strips load as you walk (wheelMonsterArt.js), not here: only their splat and orb; `?slimewalk=0` as before */
    slime: SLIME_WALK ? loadSlimeSingles() : loadSlimeSprites(),
    playerDeath: loadPlayerDeathSprites(),
    /* v2.3.2712: the textures time of day, dust, blood and the crumbling
       corpse draw from -- minted in a canvas, not downloaded, but a first-use
       GPU upload is still the hitch the law forbids, and it would land on
       the first hit you take or the first time you die. */
    worldFx: Promise.resolve().then(() => mintWorldFxTextures()),
    walkability: loadWalkabilityMaps(),
    /* v2.3.2398: the bow's jet stream (jet-stream-v1.png) rides THIS group.
       It is loaded through effectsRenderer's _fxLoad, which is a drop-in for
       Assets.load that pushes into the list effectsAnimationsReady() awaits —
       so the preloading LAW is satisfied by the line below and the streak
       needs no entry of its own.  Said out loud, exactly as v2.3.2070 did for
       the portal beam: a texture with no name in this manifest is the kind of
       thing a later reader assumes was forgotten and "fixes" with a lazy
       first-use load, which is the regression the law exists to stop.  It is
       GLOBAL rather than per-zone — a bow goes everywhere its owner does, so
       there is no zone to scope it to (30 KB, 512x39). */
    fx: effectsAnimationsReady(),
    /* v2.3.1735: the shared owner FX strips.  Registered HERE, in the same PR
       that adds them, per CLAUDE.md's animation-preloading law — a first-use
       texture load is a regression, and these two are global (not per-zone). */
    /* v2.3.2070: the portal beam rides this group — it is exported from
       fxStrips.js and awaited by the same fxStripsReady(), so it is covered
       by the line above and needs no entry of its own.  Said out loud
       because a still image in a module named "strips" is exactly the kind
       of thing a later reader assumes was forgotten. */
    fxStrips: fxStripsReady(),
    /* ═══ v2.3.5234: THE SELF-TEST AT THE DOOR (card O PR 14a) ═══
       Each of the game's own drawing programs draws a known 16 x 16 picture
       where it is warmed, as the renderer is made -- behind this loading
       screen, before any art goes through it -- and falls back alone if it
       draws it wrong (rendering/selfTest.js).  Registered here per the
       preloading LAW, as the gate's group: what it found, and its ms in
       loadTimes. */
    selfTest: selfTestReady(),
    /* v2.3.6965: a computer's characters' shapes, behind this screen (litDesk.js; nothing where the look program draws them, or `?litdesk=0`) */
    litDesk: litDeskReady(),
    /* ═══ v2.3.2732: the monsters' thrown goo and fire ═══
       MINTED, not fetched -- rendering/monsterShotArt.js draws every frame in
       code and monsterShotFx.js packs them into one atlas -- but an animation
       all the same, so it is registered HERE per the preloading LAW rather
       than minted on the first ball anyone throws.  GLOBAL rather than
       per-zone: it is one small atlas (the goo serves every slime colour by
       tint), and a slime can throw in more zones than not.  The mint yields
       between slices, so the loading bar keeps moving while it runs. */
    monsterShots: preloadMonsterShots(),
    /* ═══ v2.3.2811: the world's small motions ═══
       The town buildings' cut-out pieces (the hanging signs and crates on one
       sheet, the flags on another -- tools/cut_prop_parts.py) and the smoke,
       spark, glint and water-streak textures minted in code.  GLOBAL: the
       pieces belong to town, a resident hub, and the buildings are drawn
       WITHOUT them now (the *-still art), so a building would stand there
       missing its sign until this had loaded -- exactly the first-sight load
       the law forbids.  ~1.1MB decoded. */
    /* v2.3.5983: the pieces (the retired town's signs and flags) only where
       this gate loads that town's scenery (townScenery below) */
    worldLife: preloadWorldLife(!townSkippedOnTheWay()),
    /* v2.3.2279: the bow special's blast.  GLOBAL rather than per-zone -- a
       bow goes everywhere its owner does, so there is no zone to scope it to,
       and the ZONE-ASSET EXCEPTION only covers art a single zone uses.  2MB
       decoded, registered here per the preloading LAW: a first-use load on a
       strip this size is precisely the mid-play hitch the law forbids, and it
       would land at the most dramatic moment the bow has. */
    arrowBlast: ensureArrowBlastTex(),
    traits: preloadTraits(),
    /* v2.3.2023: five stills per cape.  Global rather than per-zone -- a cape
       is worn everywhere, so it belongs on the gate with the player's own
       art, not behind a zone overlay. */
    capes: preloadCapes(),
    /* v2.3.7165: ?newbro=1, his armour and shirt on his standing (newBroGearSheets.js); nothing with the switch off */
    newBroGear: loadNewBroGear(),
    /* v2.3.1672: NPC art.  GLOBAL, not per-zone: the only NPC art today is
       Mayor Bro, who stands in town — and town is a resident hub that is
       never freed (see the ZONE-ASSET EXCEPTION in CLAUDE.md), so there is no
       per-zone eviction to hang him off.  He is one 256px texture, ~18KB.
       Registered HERE rather than loaded on first sighting because the
       renderer's lookup is cache-only by design: if this line is removed the
       mayor silently falls back to his emoji stand-in forever, which is a
       visible bug rather than a silent hitch — deliberately the louder
       failure of the two.  If NPC art ever grows past a handful of figures,
       move it to preloadZoneAssets and free it on zone exit. */
    npcArt: loadNpcSprites(),
    /* v2.3.7060: the stall town's one stall picture -- in `?stalltown` only
       (rendering/stallArt.js; card STL) */
    stallArt: loadStallArt(),
    /* ═══ v2.3.3120: the pet sheet (petSprites.js) ═══
       Every pet's small walking frames on one 768 x 448 picture (1.31 MB
       decoded), made from the monsters' own walk art by
       tools/make_pet_sheet.py.  GLOBAL: a pet goes everywhere you go.  The
       renderer's lookup is cache-only (petFrames), so without this line a pet
       would simply not be drawn -- never fetched on first sight. */
    petSheet: loadPetSheet(),
    /* v2.3.2859: ...which it did (sixteen walk strips and the buildings,
       35MB held in every field zone), so the figures and town's props are
       loadTownScenery now -- still on THIS gate, because town is where you
       start, and freed a beat after you leave (zoneTransitions
       syncTownScenery).  npcArt above keeps what can be seen away from
       town: the dialogue portraits and Ace's coin strips. */
    /* v2.3.3037: ...unless today's town is only the stop on the way to the
       Wheel (wheelHome.js townSkippedOnTheWay), where nobody sees it: 35 MB
       decoded that the way in loaded and freed again a beat after the stairs,
       on top of the Wheel's own art (the owner's black screens).  The farm,
       a dungeon's way out and a death pass through the same stop, and
       zoneTransitions syncTownScenery does not load it for them either. */
    townScenery: townSkippedOnTheWay() ? Promise.resolve() : loadTownScenery(),
    /* v2.3.2345: the verified-Bro badge on the name plate.  One 64px webp,
       GLOBAL: a badged player can stand in any zone, so there is no zone to
       scope it to.  Registered HERE because the renderer's lookup is
       cache-only by design -- Texture.from(string) is Cache.get in Pixi 8,
       never a fetch -- and from v2.3.1576 until now nothing loaded it at
       all, so the badge never once rendered.  Remove this line and it goes
       blank again, quietly. */
    broBadge: preloadBroBadge(),
    /* v2.3.3279: the owner's party badge, threat skull and talk bubble
       (data/smallIcons.js SMALL_TEX), drawn on the canvas over heads and on
       plates -- a party forms, a skull lights, a townsperson comes into view
       in the middle of play */
    smallIcons: preloadSmallIconTextures(),
    /* v2.3.3481: the owner's quest pins over a townsperson (data/ownerIcons.js
       QUEST_PIN: offer, the grey waiting "?", ready), on the canvas -- GLOBAL,
       as townsfolk with quests stand in BroTown, the farm and today's town,
       and a pin changes the moment a quest is taken or its items come in */
    questPins: preloadQuestPinTextures(),
    /* ═══ v2.3.2591: the level-up burst + the skill icons it seats in the
       medallion.  GLOBAL, not per-zone, and the reason is the whole point of
       the asset: you can level up ANYWHERE — a monster kill in any combat
       zone, a tree in Frost Ridge, a cook at the campfire, a point spent in
       the Build sheet — so there is no zone to scope it to and the ZONE-ASSET
       EXCEPTION does not reach it.
       It is a DOM asset rather than a Pixi texture (the burst draws in the
       overlay layer, like the banner it replaces, not in the world), which is
       exactly the kind of thing a later reader assumes was forgotten and
       "fixes" with a lazy first-use load.  It was not forgotten: 424KB
       fetched on the frame the player first levels up is the mid-play hitch
       the LAW exists to stop, landing on the most dramatic moment the game
       has.  See levelUpBurstPreload.js. */
    levelUpBurst: preloadLevelUpBurst(),
    /* ═══ v2.3.3999: your portrait as a Hemi Bro (hemiBust.js) ═══
       The collection's trait layers, ONE 6 KB palette PNG read as its colour
       numbers: the portrait in the Character button is made from it the
       moment the game opens, and every other player's as they come by.
       GLOBAL: a portrait is shown everywhere.  v2.3.4049: OFF by default (the
       owner did not like it), so this loads nothing unless `?hemiface=1`. */
    hemiBust: preloadHemiBust(),
    /* ═══ v2.3.3695: the XP bar's three skill icons (the owner's Points
       icons), DOM pictures on the top bar from the first hit of any fight:
       GLOBAL for the level-up's reason.  See xpBarPreload.js. */
    xpBar: preloadXpBar(),
    /* v2.3.4800: the timing bar's weapons (v2.3.4625) load no more: the bar
       is gone, readiness is shown on the blade (docs/specs/sword-feel.md).
       The owner's sheet stays on disk (public/sprites/timingbar/). */
    /* ═══ v2.3.3776: the skateboard's three views (the owner's picture, cut
       by tools/art/cut-skateboard.mjs), drawn under any rider in BroTown and
       worn by the board button.  GLOBAL: another rider can roll up to you
       on the first frame you are in town; three ~1 KB pictures. */
    rideArt: preloadRideArt(),
    /* ═══ v2.3.7004: the town's plots (card FRM PR 4; townPlots.js) ═══
       The farm's soils and every crop's four stages, at the town's own
       address, as colour numbers (paletteLoad.js): anyone's plot in BroTown
       can be on screen the moment the loading screen lifts, and turn to any
       stage while you watch.  GLOBAL: BroTown is where every player starts.
       ~1.4 MB of numbers (docs/MEMORY-MAP.md "town plots"). */
    townPlots: preloadTownPlotArt(),
    /* v2.3.7005 (card FRM PR 5): `?farmtools=login` -- the farmer's moves
       (the hoe, the can, the kneel; ~5 to 6 MB) made here, behind the login
       screen, and kept (game/farmTools.js), the other way of the owner's
       choice 8; without it they are made behind a short hold the first time
       a town step starts (game/farmTrip.js holdTownTools) */
    farmTools: farmToolsAtLogin() ? Promise.resolve(ensureStandIn('farm', 'login')) : Promise.resolve(),   /* its own failure is the stand-in's (standIns.js): settleGroups reports a rejected group (TRAPS §303) */
    /* ═══ v2.3.2616: the stat explainer's scenes ═══
       DOM assets again, and GLOBAL: the Build sheet opens from anywhere, so
       there is no zone to scope them to.  Most of what a scene draws is
       already covered above — the scenes deliberately reuse the slime strips
       and the projectiles at the world's own URLs, so `slime` and `fx` answer
       for them.  What was NOT covered, and was fetching on first open, is the
       popup shield (nothing else in the client references that file) and
       crit.webp at the scenes' own ?v= (the renderer loads it under a
       different query string, which is a different cache key).
       See statDemoPreload.js — it names both. */
    statDemo: preloadStatDemo(),
    /* v2.3.3258: the auction house's room and clerk left the gate -- they load at the door
       (game/buildingRooms.js), like the other sixteen rooms, and are let go after */
    /* ═══ v2.3.2760: the harvest cue's mini tools ═══
       DOM images on the right button (the bag's pickaxe / axe / rod icons and
       the pan strip), GLOBAL: every gathering zone and the town campfire use
       them.  See gestureCuePreload.js for why none of them was already warm. */
    gestureCue: preloadGestureCue(),
    /* ═══ v2.3.3018: the touch controls' pictures ═══
       DOM images on every touch button (the owner's mockup: a picture, not a
       word): the attack disc's weapon and skill pictures, the boot, the
       shield.  GLOBAL: the controls are on screen everywhere.  See
       controlsPreload.js for why none of them was already warm. */
    controls: preloadControls(),
    /* ═══ v2.3.3030: the quest windows' painted art ═══
       DOM images (the owner's sheets, cut into public/ui/quest/): the framed
       window, the banners, the chips, slots, buttons, sparkles.  GLOBAL: the
       first quest is offered in town minutes after the intro lifts.  See
       questArtPreload.js for why none of them was already warm. */
    questArt: preloadQuestArt(),
    /* v2.3.2771: the rare-drop icons on a monster's loot pile (lootIcons.js)
       -- a rare drop is the moment a blank first frame would be seen */
    lootIcons: preloadLootIcons(),
    /* v2.3.3734: the owner's fourteen coin piles (coinPileArt.js) -- the
       coins on the ground and the "+5 G" mark in the world, and the same
       files the purse, the bag and the rewards show in the DOM */
    coinPiles: preloadCoinPiles(),
    /* v2.3.3619: the one picture every monster's element wind-up is cut from
       (elemWindup.js), drawn in code -- made here, never at the first blow */
    elemWindup: Promise.resolve(warmElemWindup()),
    /* v2.3.4355: ...and the one the water frog's attack is cut from
       (waterAttackFx.js), drawn in code too */
    waterAttack: Promise.resolve(warmWaterAttack()),
    stormSparks: Promise.resolve(warmStormSparks()),   /* v2.3.4356: ...and the storm eye's lightning */
    soot: Promise.resolve(warmSootMarks()),   /* v2.3.3679: a slime blast's soot, drawn once */
    /* v2.3.3040: the tool pictures in the label over every resource
       (nodeLabels.js) -- the bag's hatchet, pickaxe and rod, shrunk to 64 px:
       a resource is on screen the moment the intro lifts */
    nodeLabels: preloadNodeLabelIcons(),
    /* v2.3.2820: the daily chest strip + bag icon -- the claim window opens at
       login, right after the intro lifts (chestPreload.js). */
    dailyChest: preloadDailyChest(),
    /* v2.3.4295: the login wheel's three pictures, into the HTTP cache only (loginSpinPreload.js) */
    loginSpin: preloadLoginSpin(),
  };

  /* v2.3.4415: each group's TRUE ending, "rejected" included (preloadReport.js) */
  /* v2.3.5019: each group's end noted for the load timer (game/loadTimes.js) */
  timeLoadGroups(groups);
  const report = await settleGroups(groups, {});
  /* v2.3.1398 (owner: "make sure all this stuff loads correctly at the
     login loading page"): the fullset knight figures + their head
     overlays are BACK on the blocking gate.  The v2.3.1382 +4s
     background warm raced the player's first armored jog on-device —
     the recurring "head disappearing" reports are that race (plus
     post-deploy cache re-fetches) landing mid-play.  Memory guard: they
     load as a SECOND WAVE only after every other group has settled, so
     their decode buffers never stack on top of the main preload burst —
     the all-parallel shape is what killed iPhone startup in v2.3.1382,
     not gating per se.  The loading screen is allowed to take longer
     (CLAUDE.md, preloading is LAW). */
  const wave2 = {
    fullset: preloadFullsetFigures(),
    jogHeads: preloadJogHeadOverlays(),
  };
  timeLoadGroups(wave2);
  await settleGroups(wave2, report);
  markLoad('pictures');   /* v2.3.5019 */
  try { if (typeof window !== 'undefined') window.__btPreloadReport = report; } catch (e) {}
  return report;
}

/* ═══ v2.3.6764: THE DOOR'S WARM (card LOAD-doorwarm; the rule: game/doorWarm.js) ═══
   The owner, 2026-12-16: "Go with your recommended" (start the world's
   pictures on the login screen, not at the tap).  DOOR_STARTS is each door
   group's name to the SAME loader its line in preloadWorldAnimations above
   calls (`npcArt: loadNpcSprites()` there, `npcArt: loadNpcSprites` here:
   doorwarm.test holds every pair equal), so an address is the loader's own
   and at the tap its kept promise answers the loading screen's second ask.
   No list of files.  The login screen, the character list and the creator
   call warmAtDoor (characterCreatorEffects.js wireDoorWarm); the loading
   screen calls doorTapped first.  A resume or the auto-rejoin shows no door:
   nothing starts early there.  `?doorwarm=0`: nothing starts early anywhere. */
export const DOOR_STARTS = {
  npcArt: loadNpcSprites,
  lootIcons: preloadLootIcons,
  smallIcons: preloadSmallIconTextures,
  questPins: preloadQuestPinTextures,
  coinPiles: preloadCoinPiles,
  nodeLabels: preloadNodeLabelIcons,
  dailyChest: preloadDailyChest,
  rideArt: preloadRideArt,
  xpBar: preloadXpBar,
  gestureCue: preloadGestureCue,
  controls: preloadControls,
  questArt: preloadQuestArt,
  walkability: loadWalkabilityMaps,
};
const _door = makeDoorWarm({
  on: !sw('doorwarm'),
  order: DOOR_ORDER.filter((n) => typeof DOOR_STARTS[n] === 'function'),
  start: (n) => DOOR_STARTS[n](),
  now: () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()),
});
noteDoorWarm(() => _door.state());
try { if (typeof window !== 'undefined') window.__btDoorWarm = () => _door.state(); } catch (e) { /* QA only */ }
/** A door is up: `kind` 'login' or 'create'; `first` the bro's base sheets'
 *  warm on the creator (pixiRenderer prewarmBaseSheets), started before the groups. */
export function warmAtDoor(kind, first) { return _door.door(kind, first); }
/** The tap into the game: the door's pacing ends. */
export function doorTapped() { return _door.tap(); }
