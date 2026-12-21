import { fieldRemains, fieldSkull } from './remains.js';
import { ZONES } from './zones.js';

/* ═══ MONSTER VARIANT REGISTRY ═══
 *
 * Single source of truth for per-zone monster skins.
 *
 * Adding a new monster (cookbook):
 *
 *   1. Drop sprite sheets in public/sprites/monsters/<variantKey>/
 *      Required: walk-<dir>.png
 *      Optional: hit-<dir>.png, attack-<dir>.png, death.png,
 *                remnants.png, projectile.png
 *
 *   2. Create a sprite loader module under src/rendering/ that mirrors
 *      the shape of fireGoblinSprites.js (loadXSprites, getFrame, etc.)
 *
 *   3. Register it in src/rendering/monsterVariantSprites.js — add an
 *      entry to VARIANT_SPRITES with the uniform interface.
 *
 *   4. Add the stat template to ARCHETYPES in gameSystems.js (this is
 *      what the server uses too — same name keeps server in sync).
 *
 *   5. Add an entry below in MONSTER_VARIANTS with the per-variant
 *      tuning (incomingDmgScalar, sprite scales, etc.).
 *
 *   6. Map the variant into one or more zones via ZONE_VARIANT_MAP.
 *
 * The networking layer, renderer, and AI all pick up the variant
 * from this config — adding a new monster touches one config entry
 * plus the sprite module, not 10 inline checks.
 */

/* Per-variant config.  Keys are the archetype name as it appears on
   monster.archetype after applyZoneVariant has been called. */
export const MONSTER_VARIANTS = {
  /* Mummy -- the desert-winds (sky) fodder variant.  Slow shuffle in
     mummy form; at transformAt HP fraction the bandages shred (see
     transform.png) and the monster swaps to its 'skeleton' archetype
     mid-fight, gaining speed and a chase pose. */
  mummy: {
    baseArchetype: 'fodder',
    incomingDmgScalar: 0.5,   /* ~2 hits to push past transform threshold */
    liveScalePx: 96,          /* user request v2.3.49: ~50 % larger than
                                 the previous 64 to match the desired
                                 on-screen presence of the shuffling
                                 mummy.  Skeleton stays at its own
                                 (already-bigger) liveScalePx 96. */
    walkFrameMs: 90,          /* v2.3.48: walk strip now has 16 frames
                                 (was 8).  Cycle duration stays at
                                 ~1.44 s overall, but the per-frame
                                 dwell halved so the shuffle reads as
                                 smoother instead of choppy. */
    deathMs: 1000,
    remnantsScalePx: 48,
    spd: 0.4,                 /* slower than fodder's 0.5 */
    xpMult: 1,                /* base XP -- the skeleton form pays
                                 the second-hit XP via its own mult */
    /* Mummies are pure melee shamblers -- no ranged slime orb, and
       their loot drop shouldn't render the green slime splat the
       fodder branch falls back to when a variant has no remnants
       art of its own.  Both flags checked at the existing fodder-
       inheritance sites (BroTown.jsx projectile spawn,
       effectsRenderer.js ground-loot fodder branch). */
    noProjectile: true,
    noFodderRemnants: true,
    /* ═══ v2.3.2229: THE FIRST HIT UNWRAPS IT ═══
       Owner: "change it so first hit makes the mummy to skeleton
       transformation."  Was `transformAt: 0.5` -- half its health, which
       with incomingDmgScalar 0.5 took about two hits and made the mummy a
       health bar to chew through before the interesting form showed up.
       `onFirstDamage` fires the moment it has taken ANY damage instead.
       A THRESHOLD CANNOT EXPRESS THIS.  transformAt: 1 with the old `<=`
       test fires at full health, i.e. on spawn, before anyone touches it;
       the condition is "hp < maxHp", which is a different question from
       "hp is below a fraction".  Hence a flag rather than a number.
       transformAt is kept for the shape (and for any future variant that
       does want a threshold) but is no longer read for the mummy.
       MIRRORED in server/src/index.js _variantTransform, the authority. */
    onFirstDamage: true,
    transformAt: 0.5,         /* unread while onFirstDamage is set */
    transformsTo: 'skeleton',
    transformFrameMs: 60,     /* 8 frames * 60 ms = 480 ms shred */
    transformHoldMs: 480,     /* total animation duration */
  },
  /* Skeleton -- the runtime-spawned 'second life' of a mummy.  Faster
     than the mummy, chases the player.  Not in ZONE_VARIANT_MAP since
     it appears only via the mummy -> skeleton transform. */
  skeleton: {
    baseArchetype: 'fodder',  /* AI inherits fodder telegraph/attack,
                                 but spd + clientSideMovement let it
                                 chase locally rather than wander */
    incomingDmgScalar: 0.25,  /* v2.3.49: halved from 0.5 -> 0.25 so
                                 the skeleton effectively has 2x HP.
                                 HP itself is server-authoritative
                                 (server thinks it's still fodder),
                                 so the toughness bump rides on the
                                 client-side damage scalar instead. */
    /* ═══ v2.3.2229: THE SKELETON IS 1.25x ═══
     Owner: "Make the skeleton scale larger for its size.  It looks really
     thin."  MEASURED first, because the obvious cause was not the cause:
     the skeleton's painted figure fills its 256 cell almost exactly as the
     mummy's does (max painted 107x219 vs the mummy's 114x210), and both
     sat at liveScalePx 96 -- so it was not drawn small, it is drawn
     NARROW.  A skeleton is bones where a mummy is bandaged bulk, and no
     amount of correcting a scale bug fixes a silhouette.  So this is the
     owner's design call taken at face value: 96 -> 120, a straight 1.25x,
     the same step its speed takes in the same version.
     THE HITBOXES MOVE WITH IT.  monsterBodyOffsetY and the three hit radii
     are hand-tuned constants keyed to the 96 figure (they are shared with
     the mummy at `mummy || skeleton`), and leaving them behind would put
     the aim point below the drawn chest -- exactly the failure v2.3.1111
     describes, where a feet-aimed shot "rode below the hit circle" and
     locked bow shots systematically missed.  Every one of those four sites
     now splits mummy from skeleton; search v2.3.2229. */
    liveScalePx: 120,
    walkFrameMs: 110,         /* Legacy time-based pacing -- no longer
                                 read by the v2.3.93 distance-driven
                                 walk loop; kept for documentation. */
    /* v2.3.116: explicit walkDistPerFrame doubles the default 1.5 so
       skeleton's chase animation cycles ~0.8 s instead of ~0.4 s --
       50% slower per user feedback ("too frantic"). */
    /* ═══ v2.3.2504: IT WAS STILL SPRINTING IN PLACE ═══
       Owner: the skeleton's legs cycle far faster than it travels.

       ARITHMETIC, not taste.  The walk loop is DISTANCE-driven
       (entityRenderer: frameIdx = floor(_walkDist / walkDistPerFrame) % fc),
       the run strips are 8 frames (skeletonSprites RUN_MAP), and v2.3.2229
       raised the skeleton's speed to 1.75 px per 22ms server tick = ~79 px/s.
       At 3.0 that is 79 / (8 x 3) = ~3.3 full walk loops a second -- about
       three times a human stride rate, which is exactly the "running in place"
       read.  v2.3.116 set 3.0 against the OLD 1.4 speed and the 96px figure;
       the speed went up 25% in v2.3.2229 and this constant did not follow.

       9.0 puts it at 79 / (8 x 9) = ~1.1 loops/s.  The house reference is the
       fire goblin two entries down -- also 8 frames, 1.5 px/tick, 6.0 per
       frame = ~1.4 loops/s -- so a striding skeleton sits just under a
       scurrying goblin, which is the relationship the two silhouettes suggest.
       Client-visual only: nothing on the server or the wire reads this field
       (`spd` is the mirrored one, and it is untouched). */
    walkDistPerFrame: 9.0,
    deathMs: 1200,            /* 16-frame death sheet at ~75 ms/frame =
                                 1.2 s total -- crumble -> dust ->
                                 bone pile settling on the ground. */
    /* The user's death source video was pre-shrunk to keep all
       bones + dust effects inside the 544 x 544 canvas, so the
       figure inside each chroma-keyed cell reads smaller than the
       live skeleton's silhouette.  v2.3.65: 1.5x (was 2x in v2.3.64,
       which read too large per user). */
    deathScalePx: 144,
    remnantsScalePx: 48,
    /* v2.3.2229 (owner: "Increase speed in skeleton phase 25%"):
       1.4 -> 1.75.  MIRRORED in server/src/index.js _variantSpeed, which
       is the authority -- mirror-audit.test.mjs fails the build if the two
       drift, and tick.test.mjs asserts the post-transform value. */
    spd: 1.75,                /* charges the player vs fodder's 0.5 */
    /* Movement is server-authoritative.  The worker applies
       skeleton's spd via _variantSpeed when the mummy -> skeleton
       transform fires server-side (see _tickMonsters); a
       monster_transform event tells the client to swap visuals +
       play the shred animation.  No clientSideMovement override
       needed -- server position is the source of truth. */
    /* Skeleton inherits the no-projectile flag from the mummy form
       so the slime-orb fire doesn't re-arm after the transform.
       v2.3.61: dropped noFodderRemnants -- the skeleton now has its
       own remnants.png (bone pile) so the fodder branch in
       effectsRenderer picks up that texture instead of falling
       through to the slime splat. */
    noProjectile: true,
    /* Outgoing damage scalar -- skeleton is the "danger" form, so
       its melee swings hit 4x.  Applied in BroTown.jsx's monster_attack
       handler (scales payload.dmg by attacker variant's dmgMult
       before defense + final damage are computed).  v2.3.49 bumped
       2 -> 4 per user request. */
    dmgMult: 4,
    /* Block punish -- a successful shield block on a skeleton swing
       stuns it for 5 s.  Reads as a tactical reward: time the block,
       freeze the chase, capitalize.  Applied in BroTown.jsx's local
       melee shielded branch. */
    blockStunMs: 5000,
    xpMult: 2,                /* skeleton form is the harder kill */
  },
  fireGoblin: {
    /* AI dispatch — variant inherits attack/move logic from this
       base archetype.  fodder = telegraphs then fires a projectile. */
    baseArchetype: 'fodder',
    /* Damage taken per hit = pDmg × incomingDmgScalar.  Lower = tougher.
       0.25 -> 3-4 hits to kill at base player damage.  Synced between
       local + server because the scaled value is what we apply to
       m.curHp AND broadcast in monster_damage. */
    incomingDmgScalar: 0.25,
    /* Render hints — sprite is 256 px source, on-screen height is
       liveScalePx (death frames use the same).  remnants/projectile
       scales are absolute on-screen pixel sizes. */
    liveScalePx: 64,
    /* 66 ms/frame -- the v2.3.2 33 ms read too frantic; halved the
       speed (50% slower) per user feedback.  8-frame loop now
       completes in ~528 ms, still snappier than the original 100 ms
       baseline but no longer running.  (Time-based legacy; the walk
       loop is now driven by walkDistPerFrame below.) */
    walkFrameMs: 66,
    /* v2.3.93+ walk frame index is distance-driven.  fireGoblin's
       fast spd (67.5 px/sec at chase) combined with its short
       walkFrameMs source pacing makes the legacy cycle frantic.
       Bumped to 6.0 (was 3.0) so each frame holds for ~90 ms of
       actual travel, halving the on-screen cycle rate again per
       v2.3.96 user feedback ("his run animation needs to be slowed
       down by 2x from here"). */
    walkDistPerFrame: 6.0,
    /* Attack strip plays at a fixed frame rate (8 frames * 50 ms = 400 ms)
       then the renderer holds the last frame until _shootAnimEnd.  Earlier
       v2.3.23 spread the strip across the full telegraph window (480 ms),
       which made the swing read slow and the body looked like it was
       skidding mid-attack -- the goblin's chase motion lingered while the
       swing was still mid-arc.  Decoupling swing speed from telegraph
       length lets the wind-up snap and the body settle on the held pose. */
    attackFrameMs: 50,
    deathMs: 1000,
    /* Source remnants.png is 256x256 and the burnt-stick pile occupies
       maybe 60% of the frame.  At 24 px the pile read as ~14 px on
       screen -- effectively invisible (v2.3.8 bug).  Bumped to 48 px
       so the pile reads at roughly the same on-screen size as the
       slime splat. */
    remnantsScalePx: 48,
    /* Fireball on-screen size.  16 px was a bit small to read against
       the bright zone -- 50% bump per user (v2.3.13). */
    /* v2.3.2504: and 24 still is.  Same complaint, same direction, one more
       step: 24 -> 40.  The goblin himself is drawn at liveScalePx 96, so 40 is
       a fireball a little under half his height -- a thing you flinch from
       rather than a spark.  The field is stated in ON-SCREEN px and the
       renderer divides by the source frame size (effectsRenderer ~3771), so
       this is the only number that moves; no art, no hitbox.  The projectile's
       DAMAGE geometry is the worker's (server-thrown fireballs are
       displayOnly client-side, projectiles.js), so a bigger drawing cannot
       widen what it hits -- it is honest about its own reach only in the sense
       that it never had one to be honest about. */
    projectileScalePx: 40,
    /* v2.3.2732: ...and it is FIRE, drawn in code (rendering/monsterShotArt.js)
       rather than the one still fireball.png.  Every other thrower in the game
       is a slime and throws goo in its own colour; this is the field that says
       otherwise (data/monsterShots.js shotStyleOf). */
    shotStyle: 'fire',
    /* Movement is now server-authoritative.  The worker mirrors
       fireGoblin's spd (1.5) via _variantSpeed in
       brotown-server/src/index.js so server-driven positions move
       at the correct variant pace -- no more clientSideMovement
       escape hatch.  Two players viewing the same fireGoblin now
       see identical positions (closes the v2.3.62-era
       "position diverges slightly between players' views"
       trade-off). */
    /* m.spd to write when applyZoneVariant remaps a server monster.
       Matches createMonster's formula: 0.5 * spdMult.  Without this,
       server-spawned goblins inherit fodder's 0.5 spd and local AI
       chases at fodder speed even with clientSideMovement on. */
    spd: 1.5,
    /* XP awarded per kill is multiplied by this on the client.
       Server uses the base 'fodder' XP value; client doubles it on
       receipt because goblins take 3-4 hits vs slimes' 1 hit. */
    xpMult: 2,
  },
  /* ═══ v2.3.4355: THE WATER FROG -- the Water Caves' brute ═══
     The owner: "I added new monster (water frog) ... I want to replace the
     fish man monster."  The key stays `fishman` (the worker's name for this
     monster, on the wire and in every saved codex); what it is drawn from is
     the frog (rendering/waterFrogSprites.js, cut from the owner's videos by
     tools/art/cut_water_frog.py), the first brute with strips for all it does:
       hopWalk            its walk is a hop: one that is interrupted is played
                          out to its landing, never held in the air
       hopAirFrom         the first hop frame it is off the ground on (0-2
                          are its crouch: stopped there, it waits)
       walkDistPerFrame   12 frames a hop, 1.2 px of travel a frame: a hop
                          every ~14 px (v2.3.4390, below: it was 2.4)
       idleFrameMs        8 frames of breath, ~0.7 s a breath (it was the
                          video's 1.4 s)
       attackRecoverFrames  the last 3 frames of an attack strip play after
                          the blow; the 12 before them are spread over the
                          last attackWindShare of the worker's warning (a
                          swing's 600 ms, a slam's 900)
       attackWindShare    0.5: the wind-up is played over the last half of
                          the warning, the blow still as the blow lands; it
                          breathes through the first half
       v2.3.4390, the owner, having played it: "The frog animation frames
       play too slowly. It needs to be sped up by 2x . And maybe 3x for
       death animation".  So every strip of it goes by twice as fast --
       the breath (170 -> 85 ms a frame), the hop (2.4 -> 1.2 px a frame,
       and 55 -> 28 ms a frame when it finishes one standing), the attack
       (its wind-up over half the warning, its recovery 70 -> 35 ms a
       frame) -- and the death three times (1700 -> 570 ms).  The same
       frames, none dropped.
       telegraphAttack    its specials' warnings (the slam, the tier moves)
                          play the attack strip too, not only its swings
       blowFx             'water': the water its blow throws is drawn in
                          code as the warning ends (the owner: "I intend
                          for you to draw the water attacks in code"; no
                          strip shows water leaving it): a spray the way it
                          faces, a ring for a slam (rendering/waterAttackFx.js)
       deathStripOnly     its death is its own animation on every kill: the
                          sac spins up and bursts (20 frames over deathMs: 570 ms)
       deathScalePx / deathOffsetY   the death strip is cut at its own scale
                          (the burst is three frogs wide): these draw it at
                          the living frog's size, its feet where they were
                          (the numbers the cutting tool prints)
       liveScalePx        120, as the skeleton's: a heavy toad about a bro
                          tall and half again as wide (at the brutes' 96 it
                          read smaller than the townsfolk)
       headTopPx          where its head is at rest, in liveScalePx's measure
                          up from the cell's bottom: its cell has room above
                          it for the hop, and its bar and name sit on its
                          head, not on the top of that room
       feetRow            (v2.3.4493) the row of its 256 px cell its feet stand
                          on at rest -- the first empty row under them (its
                          strips: "feet on row 231", so 232).  The body is
                          anchored at the cell's bottom, 24 rows lower, and
                          its shadow hung from there: "floating shadows"
                          (the owner).  lightfx/casters.js hangs it from
                          this row.
       shadowFlat         (v2.3.4511) a squat look's shadow is its footprint:
                          { s: the share of its picture that is the ground
                          it covers, lift: how high its body stands, px }.
                          Cast as a standing figure's, the frog's whole 97 px
                          was height and its shadow fell "too far south of
                          the sprite" (the owner).  lightfx/shadows.js.
     Client-visual only: nothing on the server or the wire reads these (`spd`
     is the mirrored one, and it is untouched). */
  fishman: {
    baseArchetype: 'brute',
    liveScalePx: 120,
    headTopPx: 80,
    feetRow: 232,
    shadowFlat: Object.freeze({ s: 0.45, lift: 14 }),
    spd: 0.5,
    hopWalk: true,
    walkDistPerFrame: 1.2,
    hopFinishFrameMs: 28,
    hopAirFrom: 3,
    idleFrameMs: 85,
    attackFrameMs: 35,
    attackRecoverFrames: 3,
    attackWindShare: 0.5,
    telegraphAttack: true,
    blowFx: 'water',
    deathStripOnly: true,
    deathMs: 570,
    deathScalePx: 138,
    deathOffsetY: 20,
  },
  /* ═══ v2.3.4356: THE STORM EYE -- the Electric Foundry's monster ═══
     The owner: "Also add this electric eyeball monster instead of the
     stand-in electric slime. You'll use code to make the electric effects".
     The Foundry's monsters were the plain green slime, standing in.  This is
     their look now: the same monster to the worker in every way (a `fodder`
     of the storm element: its health, its spit, its lunge, its drops -- the
     map below is the phone's alone, as the Water Caves' and the Stone
     Hollows' are), drawn as an eye on tentacles (rendering/stormEyeSprites.js,
     cut from the owner's sheet by tools/art/cut_storm_eye.py): one still
     picture a side and its own death.
       hover          it floats: its sprite lifted `px` and bobbing `bob`
                      every `ms` (in liveScalePx's measure; only the picture
                      moves, never where the worker has it)
       sparks         arcs jump over its body, and round its shots, drawn in
                      code (rendering/stormSparksFx.js)
       blowFx         'storm': lightning is thrown off it as a blow of its
                      lands (the end of the worker's warning)
       telegraphAttack  ...its lunge's and its tier moves' warnings too
       shotColor      its spit is the slime's glob in the pale blue of its
                      lightning: with the arcs round it, a ball of it
       deathStripOnly its death is its own 12 frames on every kill: it
                      cracks, tips over and breaks up
       noFodderRemnants  no green splat under what it drops
     liveScalePx 72 puts the ball of it about 50 px across and the whole of
     it, tentacles and all, about 75 tall: bigger than the slime it replaces,
     under a bro.  No `spd`: it moves at the slime's pace, the worker's. */
  stormEye: {
    baseArchetype: 'fodder',
    liveScalePx: 72,
    headTopPx: 60,
    hover: { px: 5, bob: 2.5, ms: 1700 },
    sparks: true,
    blowFx: 'storm',
    telegraphAttack: true,
    shotColor: 0x9fe3ff,
    projectileScalePx: 26,
    deathStripOnly: true,
    deathMs: 900,
    noFodderRemnants: true,
  },
  /* ═══ v2.3.4358: THE ROCK GOLEM -- the Stone Hollows' brute ═══
     The owner: "Also this to replace the rock monster that's there now."
     The key stays `rockmonster` (the worker's name for it, on the wire and
     in every saved codex); what it is drawn from is the owner's golem
     (rendering/rockGolemSprites.js, cut by tools/art/cut_rock_golem.py): four
     frames of it grinding along a side, the same four standing still, and
     its own death on every kill -- its eyes go out, it cracks and falls to
     rubble (`deathStripOnly`).  To the worker it is exactly the monster it
     was.  liveScalePx 108 puts it about 124 px across and 80 tall: a low
     wide heap of boulders where the old one was a tall egg.
     deathScalePx / deathOffsetY: the sheet draws the dying golem a little
     bigger than the walking one (its first frame 212 px wide against 196):
     these draw it at the living one's size, its base where it stood. */
  rockmonster: {
    baseArchetype: 'brute',
    liveScalePx: 108,
    feetRow: 232,    /* v2.3.4493: its strips stand on row 231 too (measured): its shadow hangs from its feet, as the frog's (fishman, above) */
    headTopPx: 66,
    spd: 0.5,
    walkDistPerFrame: 4,
    idleFrameMs: 280,
    deathStripOnly: true,
    deathMs: 1100,
    deathScalePx: 100,
    deathOffsetY: -1,
  },
  /* ═══ v2.3.1147: verdant + mist reskins (the L22-40 zones spawned
     NOTHING -- the mid-band content hole).  All four are TINTED reuses
     of existing sheets: `tint` is a plain Pixi sprite tint consumed by
     entityRenderer where it previously hard-reset 0xffffff.  Fodder
     skins set useSlimeSheets so the renderer's slime branch (idle/
     shoot/hit/death states) picks them up despite arch !== 'fodder'.
     Deliberately NO incomingDmgScalar / xpMult / dmgMult: those are
     client-prediction-only relics (the server rolls its own damage via
     _computeAttackDamage and pays base-archetype XP) -- setting them
     would only desync prediction from monster_hit truth.  Stats come
     entirely from the base archetype + the zone's level band. */
  mossSlime: {
    baseArchetype: 'fodder',
    useSlimeSheets: true,
    tint: 0x55cc44, /* mossy green */
  },
  /* v2.3.1535 (owner: "one fast squishier blue slime and the rest the regular
     green"): the rare one.  Verdant Wilds spawns 7 mossSlime + 1 of these, so
     it is a single standout in the zone rather than a reskin of the whole
     population -- see the spawn table in zones.js / server data.js, which is
     what picks it (this variant is deliberately NOT in ZONE_VARIANT_MAP,
     because that maps a whole ARCHETYPE and would turn every slime blue).
     Two things make it different from every earlier variant:
       1. `recolor` is a luminance RETINT, not the multiplicative `tint` the
          other reskins use.  tint physically cannot make green art blue -- it
          only multiplies, and the slime sheet is saturated green, so a blue
          tint lands at mean RGB (32,94,72), still green-dominant.  See
          slimeRecolor.js.  `tint` below is kept purely as the fallback for
          the frames before the recolour finishes building.
       2. it is the first variant that TRADES A STAT rather than being purely
          visual: fast and squishy.  spd 1.15 is 2.3x the fodder base 0.5 and
          sits under fireGoblin's 1.5, so it reads as genuinely fast without
          being unoutrunnable.  MIRRORS server _variantSpeed.blueSlime -- the
          server drives movement, so a mismatch shows up as rubber-banding.
          The other half (maxHp x0.55) is server-only by design: HP is
          authoritative there and the client renders what it is sent, so
          there is nothing to mirror and nothing to drift. */
  blueSlime: {
    baseArchetype: 'fodder',
    useSlimeSheets: true,
    tint: 0x4488cc,          /* fallback only -- see recolor */
    recolor: [58, 122, 208], /* #3a7ad0 */
    spd: 1.15,
    /* ═══ v2.3.2310: THE BALL YOU CAN SEE COMING ═══
       Owner: "make the blue slime projectiles larger by about 4x."
       It was drawing at EIGHT on-screen px -- not because anything asked for
       eight, but because this variant had no entry here and the shared default
       (16) was divided by a hard-coded 256 while the recoloured orb sheet is
       128.  So it rendered at half of a default that was already well under
       the 25.6 px a PLAIN slime's identical orb gets from the fallback path.
       32 is the owner's 4x against what he was actually looking at, and it
       lands the blue ball a little above the green one -- which is the right
       way round: the blue slime is the fast one, and its shot is the one you
       have least time to read. */
    projectileScalePx: 32,
  },
  /* ═══ v2.3.4357: THE ROTCAP -- the Poison Forest's two monsters ═══
     The owner: "Also this for poison land", and which of the land's two
     stand-ins it replaces: "Both".  The keys stay (`mireWisp`, `bogLurker`:
     the worker's names for the land's fodder and brute, on the wire, in every
     saved codex and pet); what they are drawn from is the owner's mushroom
     (rendering/rotcapSprites.js, cut by tools/art/cut_rotcap.py), at two
     sizes.  Both shuffle (a 4-frame walk, the same four standing still),
     and die their own death on every kill (`deathStripOnly`).
     To the worker each is exactly the monster it was. */
  /* the ordinary one: it spits, as the violet slime did, in the sick green
     of its own spots (`shotColor`: no longer a slime, so it says).  66 puts
     it about 68 px across: a little bigger than the slime it replaces. */
  mireWisp: {
    baseArchetype: 'fodder',
    liveScalePx: 66,
    feetRow: 232,    /* v2.3.4493: its strips stand on row 231 too (measured): its shadow hangs from its feet, as the frog's (fishman, above) */
    headTopPx: 44,
    walkDistPerFrame: 3.2,
    idleFrameMs: 230,
    shotColor: 0x9bd43f,
    projectileScalePx: 26,
    deathStripOnly: true,
    deathMs: 900,
    /* v2.3.4358: the sheet draws the dying mushroom smaller than the walking
       one (its first frame 156 px wide against 176): these draw it at the
       living one's size, its base where it stood (as the frog's and the
       golem's deaths are put back) */
    deathScalePx: 74,
    deathOffsetY: -1,
    noFodderRemnants: true,
  },
  /* (v2.3.4358: the rock golem's pictures in moss green, as it was the old
     rock monster's: the same size, shuffle and death) */
  thornShambler: {
    baseArchetype: 'brute',
    liveScalePx: 108,
    feetRow: 232,    /* v2.3.4493: its strips stand on row 231 too (measured): its shadow hangs from its feet, as the frog's (fishman, above) */
    headTopPx: 66,
    spd: 0.5,        /* mirrored in server _variantSpeed */
    tint: 0x4f9a3f,  /* moss-covered rock golem */
    walkDistPerFrame: 4,
    idleFrameMs: 280,
    deathStripOnly: true,
    deathMs: 1100,
    deathScalePx: 100,
    deathOffsetY: -1,
  },
  /* the big dark one: it walks up and slams, as the bog lurker did.  104
     puts it about 107 px across, half again the ordinary one; its `tint`
     takes it down to the colour of old rot. */
  bogLurker: {
    baseArchetype: 'brute',
    liveScalePx: 104,
    feetRow: 232,    /* v2.3.4493: its strips stand on row 231 too (measured): its shadow hangs from its feet, as the frog's (fishman, above) */
    headTopPx: 68,
    spd: 0.5,        /* mirrored in server _variantSpeed */
    tint: 0x8f86a8,
    walkDistPerFrame: 3.6,
    idleFrameMs: 260,
    deathStripOnly: true,
    deathMs: 1100,
    deathScalePx: 117,   /* v2.3.4358: as the ordinary one's, at its size */
    deathOffsetY: -2,
  },
};

/* Per-zone overrides — when a monster of base archetype X spawns in
   zone Y, swap its archetype to the variant.  Format:
     ZONE_VARIANT_MAP[zoneId] = { [baseArchetype]: variantKey } */
export const ZONE_VARIANT_MAP = {
  ember: { fodder: 'fireGoblin' },
  tidal: { brute: 'fishman' },
  /* v2.3.4356: the Electric Foundry's slimes are the storm eye.  The phone's
     alone, as tidal's and hollows' are: the worker has no entry (its remains
     and kill keys are the slime's), and mirror-audit §9 holds that. */
  thunder: { fodder: 'stormEye' },
  hollows: { brute: 'rockmonster' },
  /* v2.3.1147: keep in sync with server _variantForArchInZone. */
  /* v2.3.1675 (owner: "make the slimes in verdant wilds blue"): the zone-wide
     fodder skin is BLUE now.  This map remaps a whole ARCHETYPE, and the
     per-spawn `variant` override in zones.js only covers spawns that carry
     it — so leaving mossSlime here would repaint anything the spawn table did
     not explicitly pin, and the zone would go back to green the moment a
     spawn entry is edited.  Both places say blue; neither can drift alone. */
  verdant: { fodder: 'blueSlime', brute: 'thornShambler' },
  mist: { fodder: 'mireWisp', brute: 'bogLurker' },
  /* sky / Desert Winds: every server archetype remaps to 'mummy' so
     MP players see mummies regardless of whether the server seeds
     fodder or stalker/hexer/volatile/etc.  Server AI keeps running
     for the LIVE archetype; the variant is purely a client-side
     visual skin + the mummy->skeleton transform trigger.  Drop
     entries here later if Desert Winds should also feature non-mummy
     enemy types. */
  sky: {
    fodder:   'mummy',
    stalker:  'mummy',
    hexer:    'mummy',
    volatile: 'mummy',
    brute:    'mummy',
    swarm:    'mummy',
    sentinel: 'mummy',
  },
};

/* Lookup helpers — used by the renderer, AI dispatch, and damage
   scaling paths. */
export function variantForArchetype(arch) {
  return (arch && MONSTER_VARIANTS[arch]) || null;
}

/* v2.3.4511: how far above its place (the bottom of its cell, where the body hangs) a look's feet are,
   in its own measure (liveScalePx): its `feetRow`'s empty rows, scaled.  0 for a look standing on its
   cell's bottom row.  The renderer multiplies by MONSTER_SIZE_MULT and a boss's size.  Read by the
   ring under a monster in reach (effectsRenderer), which sat as far below the frog's feet as its
   shadow had ("The water frog shadow is too far south of the sprite"). */
export function lookFeetPad(arch) {
  const v = arch && MONSTER_VARIANTS[arch];
  return v && v.feetRow > 0 && v.feetRow < 256 ? (256 - v.feetRow) / 256 * (v.liveScalePx || 64) : 0;
}

/* Returns the base archetype an arch behaves like for AI purposes.
   Variants inherit from their baseArchetype; raw archetypes return
   themselves.  Use this to keep AI dispatch single-line:
     if (baseArchetypeOf(arch) === 'fodder') { ... } */
export function baseArchetypeOf(arch) {
  const v = variantForArchetype(arch);
  return v ? v.baseArchetype : arch;
}

/* True if arch behaves like 'fodder' (either the raw archetype or a
   variant of it).  Convenience wrapper used by the legacy inline
   checks in BroTown.jsx. */
/* ═══ v2.3.2224: IS THIS MONSTER INTANGIBLE RIGHT NOW? ═══
   Owner: attacking the burrow phase should "not send any combat messages"
   and projectiles should "travel right through it".

   So the pile is not a target that refuses damage -- it is a target that is
   not there.  The IMMUNE popup and its beep were the right call for a boss
   phase, where the message IS the mechanic ("wait for the opening"); they
   are the wrong call here, where the mound already reads as untouchable and
   a popup on every swing turns a quiet moment into a wall of grey text.

   Deliberately keyed on the burrow phase and NOT on `_invulnerable`: bosses
   keep their IMMUNE feedback exactly as it was.  One predicate so the melee
   sweep and the projectile pass cannot drift apart -- a sword that ignores
   the pile and an arrow that stops dead on it would read as a bug in one of
   the two. */
export function isIntangible(m, now) {
  if (!m) return false;
  /* v2.3.2226: ...and a slime mid-death-swell.  Owner: "it shows dozens of
     slimes in my bag then fixes the amounts."

     The swell leaves the slime ALIVE with 0 hp for the length of its fuse,
     which is a state nothing on the client had ever seen.  The melee sweep
     saw a live monster, registered a hit, and fell straight into the local
     kill block -- `if (m.curHp <= 0)` -- which spawns ground loot.  Every
     swing during the fuse spawned another pile; the server ignored the
     damage entirely and granted loot once, so the bag filled with phantom
     drops until the next authoritative inventory sync corrected it.

     Treating it as intangible fixes the cause rather than the symptom: the
     server already denies all damage during the swell, so the client
     agreeing that there is nothing to hit is what the two should have
     matched on from the start.  A monster mid-death-throes is not a target. */
  if (m._burPhase === 'pile') return true;
  /* v2.3.4403: ...on its own clock.  It read `_burstUntil` for being SET, and
     only the blast's event zeroes it, so a phone that missed the blast held
     the slime's next life untouchable (the sweep's V7).  The fuse is 1.6 s;
     the grace covers the blast's event arriving a little after this phone's
     clock says the fuse is out (the boss's split's the same way). */
  if (!m._burstUntil) return false;
  return (now === undefined ? Date.now() : now) < m._burstUntil + SWELL_GRACE_MS;
}
export const SWELL_GRACE_MS = 2000;

export function isFodderLike(arch) {
  return baseArchetypeOf(arch) === 'fodder';
}

/* ═══ v2.3.2200: WHAT A MONSTER IS MADE OF (hit-feedback material) ═══
 *
 * Owner: "Every successful damage taken plays a brief feedback effect
 * (snow that flies off the monster, snow on the ground)."  Every hit
 * spawns a debris burst and a ground decal keyed by THIS table — the
 * one place a monster's physical substance is written down.  Values are
 * DEBRIS_BURSTS keys (effectsRenderer) plus the decal tint.  Keyed by
 * variant first, then base archetype, so a reskin can override its
 * base (skeleton is bone even though its base brute would be stone).
 * Unknown anything falls through to goo — the least wrong default in a
 * game whose default monster is a slime. */
/* ═══ v2.3.2843: `fx`, WHAT THE HIT LOOKS LIKE, APART FROM `kind` ═══
 * Owner: "snow effects for snowman, slime for slime, little blood and char
 * from fire goblin, ashy dust from mummy and bone fragments from skeleton".
 * `kind` stays exactly what it was because it also picks the HIT SOUND
 * (gameDisplay HIT_KEY_BY_MATERIAL, owner-chosen: "Bony is mummy", the goblin
 * "fleshy"), and the owner's new look for those two disagrees with their
 * sound on purpose -- a mummy SOUNDS dry and bony and LOOKS like dust.  So
 * the look reads `fx` (rendering/hitMaterialFx.js) and falls back to `kind`:
 * snow, goo, bone, stone, ember, plus the two new ones, 'ash' (mummy) and
 * 'goblin' (a little blood, char and embers). */
/* ═══ v2.3.3001: `sound`, WHAT THE HIT SOUNDS LIKE, WHERE IT DIFFERS ═══
 * Owner: "modify hit sound effects based on material type ... against
 * monsters (arrow, melee, magic hit sound for snowmen vs slime etc should all
 * sound like their material type)".  The hit SOUND is a layered voice per
 * material now (gameDisplay.js BT_AUDIO.HIT_VOICES): snow crunches, goo
 * squelches, a fire goblin sizzles, stone takes the pickaxe.  `kind` still
 * names both the voice and the look for almost everyone; `sound` is the one
 * field to write when a monster SOUNDS unlike what its pieces look like --
 * the fishman throws goo but is a wet slap ('wet'), the bog lurker throws
 * goo but is a squelch of mud ('mud').  Read it through hitSoundOf() below,
 * never as `.kind`, so the two can never drift.  The mummy keeps 'bone': the
 * owner chose "Bony is mummy" (v2.3.2452) and v2.3.2843 kept it on purpose. */
const HIT_MATERIALS = {
  snowman:       { kind: 'snow',  tint: 0xe8f4ff, decal: '#dbeafe' },
  skeleton:      { kind: 'bone',  tint: 0xe6ddc8, decal: '#c9bfa5' },
  mummy:         { kind: 'bone',  fx: 'ash', tint: 0xd8cdb4, decal: '#b8ad90' },
  fireGoblin:    { kind: 'ember', fx: 'goblin', tint: 0xea580c, decal: '#7c2d12' },
  rockmonster:   { kind: 'stone', tint: 0x8a8a8a, decal: '#5b5b5b' },
  thornShambler: { kind: 'stone', tint: 0x6b8f4e, decal: '#3f5e2c' },
  brute:         { kind: 'stone', tint: 0x8a8a8a, decal: '#5b5b5b' },
  sentinel:      { kind: 'stone', tint: 0x9aa4b0, decal: '#565e68' },
  fodder:        { kind: 'goo',   tint: 0x3dd497, fxTint: 0x5ca84c /* v2.3.2843: the slime sheet's own green, sampled */, decal: '#1f7a55' },
  mossSlime:     { kind: 'goo',   tint: 0x4cbf6b, decal: '#2a6e3e' },
  blueSlime:     { kind: 'goo',   tint: 0x4c9fdc, decal: '#28567e' },
  mireWisp:      { kind: 'goo',   tint: 0x7d4a9c, decal: '#3f2a52' },   /* v2.3.4357: the rotcap: soft and wet, in its cap's purple */
  bogLurker:     { kind: 'goo',   sound: 'mud', tint: 0x5b4470, decal: '#2f2440' },   /* v2.3.3001: a bog's mud; v2.3.4357: the great rotcap's dark purple */
  fishman:       { kind: 'goo',   sound: 'wet', tint: 0x62b8c7, decal: '#2f6570' },   /* v2.3.3001: a wet slap */
  stormEye:      { kind: 'goo',   sound: 'wet', tint: 0xd9c8e8, decal: '#6f5a86' },   /* v2.3.4356: an eye: wet, in its own pale lilac */
  swarm:         { kind: 'goo',   tint: 0x8a6dc0, decal: '#4c3a70' },
  volatile:      { kind: 'ember', tint: 0xf59e0b, decal: '#78350f' },
  stalker:       { kind: 'goo',   tint: 0x94a3b8, decal: '#475569' },
  hexer:         { kind: 'bone',  tint: 0xb8a9d9, decal: '#5b4a80' },
};
const HIT_MATERIAL_DEFAULT = { kind: 'goo', tint: 0x3dd497, decal: '#1f7a55' };
export function hitMaterialOf(archOrVariant) {
  return HIT_MATERIALS[archOrVariant]
    || HIT_MATERIALS[baseArchetypeOf(archOrVariant)]
    || HIT_MATERIAL_DEFAULT;
}

/** v2.3.3001: the material a hit on this monster SOUNDS like -- the key of
 *  its voice in BT_AUDIO.HIT_VOICES (gameDisplay.js): its `sound` where it
 *  has one, else its `kind`.  The one lookup every hit sound reads (melee,
 *  lunge, arrow, bolt and the worker's echo of a hit nobody here played). */
export function hitSoundOf(archOrVariant) {
  const m = hitMaterialOf(archOrVariant);
  return m.sound || m.kind;
}

/* ═══ v2.3.2844: A SLIME SHEDS THE COLOUR IT IS DRAWN IN ═══
 * Owner: "I have the slimes recolored to blue in the actual game runtime.
 * Will this apply to its remnants too?"  Roughly: a hit's goo took the table's
 * `tint` above, a hand-picked value from v2.3.2200 that nobody measured against
 * the sprite (fodder's was minty teal on a grass-green sheet until v2.3.2843
 * sampled the real one).  blueSlime's 0x4c9fdc is a paler sky blue than the
 * slime you actually see.
 * Every slime variant draws the SAME sheets (useSlimeSheets) through one of
 * two colour paths, so its goo is DERIVED from that path rather than written
 * down a second time:
 *   - `recolor` [r,g,b] (monsterRecolor.js, a brightness-ratio retint).
 *     Measured on slime-idle-v5 (reference luminance 132.55), the retint lands
 *     the goo's base green on the target within 2% (k = 1.017), so the
 *     recolour IS the goo colour.
 *   - `tint`, Pixi's multiplicative tint: the drawn pixel is sheet x tint, so
 *     the goo is the sampled green times the same tint (moss 0x1f8614, the mire
 *     wisp a murky 0x2c3f32 -- what those two really look like on screen).
 * Recolour a slime in MONSTER_VARIANTS and what its hits throw follows, with no
 * second number to forget.  Anything that is not a slime-sheet variant keeps
 * its table entry: `fxTint` when one was sampled, else `tint`. */
const SLIME_GOO_BASE = 0x5ca84c;   /* = HIT_MATERIALS.fodder.fxTint, sampled from slime-idle-v5 */
function _mulRgb(a, b) {
  const ch = (s) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
export function hitFxTintOf(archOrVariant) {
  const v = MONSTER_VARIANTS[archOrVariant];
  if (v && v.useSlimeSheets) {
    const rc = v.recolor;
    if (Array.isArray(rc) && rc.length === 3) return ((rc[0] & 255) << 16) | ((rc[1] & 255) << 8) | (rc[2] & 255);
    if (typeof v.tint === 'number') return _mulRgb(SLIME_GOO_BASE, v.tint);
  }
  const mat = hitMaterialOf(archOrVariant);
  return mat.fxTint != null ? mat.fxTint : mat.tint;
}

/* v2.3.1535: every variant key a zone can put on screen.
 *
 * Two sources, because there are two ways to assign a variant: the
 * whole-ARCHETYPE map (ZONE_VARIANT_MAP: "every fodder here is a mossSlime")
 * and a per-SPAWN-ENTRY override (zones.js spawns[].variant: "one of these
 * eight is a blueSlime").  Anything that has to warm a zone's variant art --
 * preloadZoneAssets -- must see BOTH, or the per-entry ones load lazily on
 * first sighting, which is exactly what the preloading LAW forbids. */
export function variantsForZone(zoneId) {
  const keys = new Set(Object.values(ZONE_VARIANT_MAP[zoneId] || {}));
  const z = ZONES[zoneId];
  for (const s of (z && z.spawns) || []) {
    if (s && s.variant) keys.add(s.variant);
  }
  /* v2.3.2978: a zone of other zones' monsters (the Wheel, `homes`) wears
     all of their skins -- loaded together on its way in, freed together on
     its way out, by the same two callers (preloadAnimations.js) */
  for (const h of (z && Array.isArray(z.homes)) ? z.homes : []) {
    if (h !== zoneId) for (const k of variantsForZone(h)) keys.add(k);
  }
  return keys;
}

/* v2.3.1535: the archetype whose HITBOX SHAPE this thing renders with.
 *
 * Every hit test in the game -- melee reach, the arrow/bolt collision, the
 * body-centre table monsterBodyOffsetY -- keys off `m.archetype || m.type`
 * and compares it to a literal like 'fodder'.  applyZoneVariant overwrites
 * BOTH of those fields with the variant key, so a Verdant Wilds slime arrives
 * as 'mossSlime', matches NOTHING, and falls to the default: body offset 0 and
 * no radius bonus.  Body offset 0 means the hitbox sits at m.y -- the feet --
 * so you had to aim at the slime's SHADOW to hit it (owner: "slimes are
 * hitting way too low, the hitbox is at their shadow").  The same miss is why
 * arrows planted at the feet before v2.3.1534.
 *
 * The rule is deliberately about SHEETS, not stats: a variant that renders
 * with the slime sheets IS a slime for collision purposes, whatever its name
 * or speed.  Everything else returns its own key unchanged, so the named
 * cases that already exist (fireGoblin, mummy, skeleton, snowman) keep their
 * hand-tuned numbers, and mummy/skeleton do NOT collapse to their 'fodder'
 * base -- they render as 96px upright figures and have their own entries.
 *
 * Use this ANYWHERE a hitbox is chosen by archetype.  A new variant then
 * inherits a correct hitbox for free instead of silently getting a
 * feet-anchored one. */
export function hitShapeOf(archOrType) {
  const v = MONSTER_VARIANTS[archOrType];
  if (v && v.useSlimeSheets) return 'fodder';
  return archOrType;
}

/* Mutate a monster object in-place so its archetype/type/arch reflect
   the per-zone variant AND its level is clamped to the zone's
   level range.  Idempotent — calling twice is harmless.
   Returns the same monster reference for chaining.
   Also overrides m.spd with the variant's spd when set, so client-
   authoritative AI runs at the variant's pace instead of the server's
   base-archetype speed.

   The level clamp is the client-side defense against server-sent
   monsters that exceed the zone's spec (e.g. elemental zone 1 caps
   at [1, 2] — see zones.js).  Runs first so it applies to every
   per-zone monster regardless of whether a variant remap follows. */
export function applyZoneVariant(monster, zoneId) {
  if (!monster || !zoneId) return monster;
  const zone = ZONES[zoneId];
  /* v2.3.3013: ...but never a Wheel monster's (it carries `home`).  It is
     skinned by its home zone (zoneId here IS that home), and the home's range
     is the old zone's levels 1-2; the worker sets each Wheel monster's level by
     the stretch of its land it stands in, 6-20 past the first
     (server/src/wheelzone.js), and that is the level its stats were built at.
     Clamped, a level-18 snowman showed "Lv 2" and a calm nameplate. */
  const fromWheel = typeof monster.home === 'string';
  if (!fromWheel && zone && Array.isArray(zone.level) && zone.level.length === 2 && typeof monster.level === 'number') {
    const minLv = zone.level[0];
    const maxLv = zone.level[1];
    if (maxLv > 0 && monster.level > maxLv) monster.level = maxLv;
    /* v2.3.1147: floor clamp relaxed to minLv-4 -- the server's
       entrance ramp legitimately spawns up to 4 levels below the band
       floor in the shallowest 15% of a zone; clamping those back up
       would desync the displayed level from the authoritative stats. */
    if (monster.level < minLv - 4) monster.level = Math.max(1, minLv - 4);
  }
  /* v2.3.1535: the SERVER's per-monster variant wins when it sent one.
     ZONE_VARIANT_MAP maps a whole ARCHETYPE, so it can only say "every
     fodder in this zone is a mossSlime" -- it cannot express Verdant Wilds'
     7 green slimes + 1 blue one.  The server picks the variant per spawn and
     now ships it (join.js), so trust it and skip the archetype map.  A
     monster from an OLD worker has no variant field and falls through to the
     map below exactly as before. */
  const sent = monster.variant;
  if (sent && MONSTER_VARIANTS[sent]) {
    monster.archetype = sent;
    monster.type = sent;
    if (monster.arch !== undefined) monster.arch = sent;
    const sv = MONSTER_VARIANTS[sent];
    if (sv && sv.spd != null) monster.spd = sv.spd;
    return monster;
  }
  const overrides = ZONE_VARIANT_MAP[zoneId];
  if (!overrides) return monster;
  const baseArch = monster.archetype || monster.type || monster.arch;
  const variantKey = overrides[baseArch];
  if (!variantKey) return monster;
  monster.archetype = variantKey;
  monster.type = variantKey;
  if (monster.arch !== undefined) monster.arch = variantKey;
  const v = MONSTER_VARIANTS[variantKey];
  if (v && v.spd != null) monster.spd = v.spd;
  return monster;
}

/* Scale incoming damage for the variant's armor.  Returns the
   monster's incomingDmgScalar (1 if no variant).  Centralized so
   melee, ranged, and any future damage path use the same source. */
export function incomingDmgScalarFor(monster) {
  const arch = monster && (monster.archetype || monster.type);
  const v = variantForArchetype(arch);
  return v ? v.incomingDmgScalar : 1;
}

/* True if this monster's variant overrides server-driven movement
   with local AI.  Used by BroTown.jsx to bypass the
   _serverMonsters position lock for specific variants (see fireGoblin
   notes).  Returns false for raw archetypes and any variant without
   the flag explicitly set. */
export function usesClientSideMovement(monster) {
  const arch = monster && (monster.archetype || monster.type);
  const v = variantForArchetype(arch);
  return !!(v && v.clientSideMovement);
}

/* True if a loot drop's skull tag should be treated as a "remnant
   pile" -- persists forever (no 60s expiry), excluded from magnetism,
   and has a brief pickup delay so the splat/pile lands on the ground
   before the player can vacuum it.  Covers every monster that has
   dedicated remnants art:
     - 'fodder'    -> slime splat
     - 'snowman'   -> snowman wreck
     - any variant -> variant.remnants texture (e.g. fireGoblin debris)
   Used by both the tick/monster_kill loot-drop guard (so the pile
   actually spawns in MP where the local hit code never fires) and the
   loot-filter logic (persistence, magnetism, pickup delay). */
export function isRemnantSkull(skull) {
  return skull === 'fodder' || skull === 'snowman' || !!fieldRemains(skull)
      || !!(skull && MONSTER_VARIANTS[skull]);
}

/* Only for local fights. Network piles carry their server-selected skull. */
export function localSkull(S, monster) {
  return S.currentZone === 'wheel' ? fieldSkull(monster, S.rpg, monster.type) : monster.type;
}

/* v2.3.1673: which inventory key a skull's remnants stack into.
 *
 * MIRRORS server _invKeyForSkull.  The server owns the inventory, so a
 * mismatch here shows up as the bag briefly showing one thing and then being
 * corrected by the next player_state — confusing, and the reason this is one
 * function rather than an inline chain in the pickup handler.
 *
 * The base-archetype fallback is the fix: every zone-flavoured slime reskin
 * (mossSlime, blueSlime, mireWisp) is a `fodder` underneath and stacks into
 * the same 'slime-remnants'.  Before this they fell through to their own
 * variant name, so Verdant Wilds slime drops landed under a 'mossSlime' key
 * that nothing in the game reads — and the SERVER dropped nothing at all.
 */
export function remnantInvKey(skull) {
  if (!skull) return null;
  const field = fieldRemains(skull);
  if (field) return field.key;
  if (skull === 'fireGoblin') return 'fire-goblin-remnants';
  if (skull === 'mummy' || skull === 'skeleton') return 'skeleton-remnants';
  const base = (MONSTER_VARIANTS[skull] && MONSTER_VARIANTS[skull].baseArchetype) || skull;
  if (skull === 'fodder' || base === 'fodder') return 'slime-remnants';
  if (skull === 'snowman' || base === 'snowman') return 'snowman';
  return skull;
}

/* Per-kill XP multiplier for a variant.  Server-mode XP rolls
   through the base archetype, so the client scales it on receipt
   in the monster_kill handler.  Returns 1 for raw archetypes and
   variants without xpMult set. */
export function xpMultFor(monster) {
  const arch = monster && (monster.archetype || monster.type);
  const v = variantForArchetype(arch);
  return v && v.xpMult ? v.xpMult : 1;
}

/* Mid-fight transform check.  Variants with transformAt + transformsTo
   (currently just 'mummy' -> 'skeleton') swap archetype client-side
   when m.curHp / m.maxHp drops below the threshold.  Idempotent:
   already-transformed monsters short-circuit on the !current.transformsTo
   guard.  Stamps m._transformStart so the renderer can play the
   variant's transform animation over the existing walk frames before
   the new archetype's walk loop takes over.

   The server doesn't know about variants -- this is a purely
   client-side visual + behavior swap.  m.spd updates so the variant's
   clientSideMovement chase kicks in immediately; the renderer keeps
   showing the bandage shred for transformHoldMs ms before the
   skeleton walk-cycle replaces it.

   Returns true on the tick we actually fire the transform (one-shot). */
export function maybeTransformMonster(m) {
  if (!m || !m.alive) return false;
  if (m._transformStart) return false; /* already transforming or done */
  const arch = m.archetype || m.type;
  const v = MONSTER_VARIANTS[arch];
  if (!v || !v.transformsTo) return false;
  const maxHp = m.maxHp || m.hp || 1;
  const curHp = m.curHp != null ? m.curHp : m.hp;
  if (curHp == null) return false;
  /* Allow the transform to fire on the death tick (curHp <= 0) so an
     overkill hit from above transformAt doesn't skip the skeleton phase
     entirely -- without this, mummies that get one-shotted from full
     HP have no death sheet of their own and just pop out (v2.3.135). */
  /* v2.3.2229: onFirstDamage -- any damage at all, rather than a fraction.
     The `curHp > 0` allowance below still stands and still matters: an
     overkill from full health has to fire too, or the mummy pops out of
     existence instead of playing the skeleton's death sheet. */
  if (v.onFirstDamage) {
    if (curHp > 0 && curHp >= maxHp) return false;
  } else if (curHp > 0 && curHp / maxHp > v.transformAt) return false;
  /* Trigger -- stamp the start time so the renderer plays the
     transform strip, then swap archetype/spd to the new form. */
  m._transformStart = Date.now();
  m._transformHoldMs = v.transformHoldMs || 480;
  m._transformFromArch = arch; /* renderer reads this to pick the
                                  source variant's transform frames */
  m.archetype = v.transformsTo;
  m.type = v.transformsTo;
  if (m.arch !== undefined) m.arch = v.transformsTo;
  const next = MONSTER_VARIANTS[v.transformsTo];
  if (next && next.spd != null) m.spd = next.spd;
  return true;
}
