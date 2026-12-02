# LIT part 11 (v2.3.6970): the world's pieces part 10 left flat

The card: `docs/plan/cards/LIT.md`; part 10's list `LIT-10.md` ("Left for
part 11"). The suite: `server/test/lit-world.test.mjs`; the phone test:
`mp-litlook world` and `world-off` (asked by `BT_QA_LIT_ONLY=world,world-off`).

Picture for the owner: `docs/shots/lit-world-fields-night.webp` (the Flame
Fields at night: `?litfx=0` on the left, lit on the right; the land glows warm
under the night where it went dull before).

## What this part lit

| piece | how | off-ramp |
|---|---|---|
| **the slime's orb and splat** (the splat is every monster's remains that has none of its own) | both files were 256 colours already and their shapes already baked with the monsters' (`/world/shapes/monsters/slime-{projectile,remnants}-v1.png`); only their way in was flat (`Assets.load`, a full-colour picture). Now through the strip door (`slimeSprites.js loadSingleLit`, `loadTrackedStrip` in a bundle of their own, `slime-singles`, never let go, as before), once the colour-numbers program is decided (`whenPaletteDecided`: they load behind the first loading screen) | `?litfx=0` |
| **the snowman's snowball** | a 256-colour twin (`snowball.p256.png`, `tools/art/reduce256.mjs`: 308 colours to 256, moved 0.0005 OKLab), its shape baked (`shape-bake.mjs`, the monsters' dome: a ball), read through the strip door with his strips (`snowmanSprites.js`), freed with them | `?litfx=0` |
| **the Flame Fields at night** | a warm light in the night's light map over each Flame Fields piece in view (`wheelGround.js forEachEmberPiece`, `worldFx.js _renderLightMap`), at most 96, breathing slowly; the night's map only (no halo, no lamp of the lit program) | `?litfx=0`; `?lit=0` none |
| **part 5's hot ground in the Flame Fields** (a bug mended) | `emberPiece` read the safe ring as tiles (`safeR x 32`) while it is world px (trapping.js, questWays.js): the whole Wheel was "safe", so no ground piece was ever marked hot. Part 5's lava and ember glow on the ground now shows as it was built to | `?lit=0` |
| **the campfire's and a burning building's logs** (one atlas, `campfireArt.js`) | lit as cylinders by the world's sun and bands (`litPortrait.js bandOf`, the portraits' rule), once, as the atlas is made: across a log the height is RISE x r x sqrt(1 - s^2), its slope along the log's up-screen normal; the bark and its char only (never the end grain, which faces the camera, nor the glowing cracks) | `?litfx=0`; `?lit=0` or a chip drawn flat |

## MB and ms

- **MB**: the orb and the splat are a byte a pixel now (2 x 48 KB less in the
  page, plus their shape rows: 2 x 8 rows of 128 bytes, 2 KB); the snowball
  36 x 36, a few KB either way. No line of `mp-membudget` raised.
- **ms**: the reads are the strip door's (the reader's worker); the logs' light
  is a multiply on about 600 log pixels as the atlas is made (well under a ms,
  once). The night's light map gains up to 96 sprites in its own quarter-size
  scene (not a big layer: no draw list of the world rebuilt), drawn only by
  night; each piece's land worked out once and kept (`_emberKnown`, capped).
  No new program, no texture slot.

## The phone test (QA box, software chip with `?lit=1`, the night set by `__btTod`)

`mp-litlook world`: the splat and the orb colour numbers with their shapes
(`__btSlimeSingles`); in the Flame Fields at night, 48 ember lights at the
first try (the cap then; raised to 96). `world-off`: the splat and the orb
pictures, no ember light. 8 of 8.

## The dodges (each planted once and seen red in `lit-world.test`)

- D1 the singles' bundle let go with the slime's strips: §2c.
- D2 the ember lights with the world flat: §3b.
- D3 the logs' light on the wrong side (the normal's sign): §4b.
- D4 the safe ring read as tiles (the bug part 5 shipped): §3d.

## Left flat (files and an estimate)

1. **The arrow** (`effectsRenderer.js ARROW_PINE`, `arrow-pine.png`, 965
   colours): its white-hot special's frames are made from its pixels on the
   page (`buildHotArrowArt`), so as colour numbers it would need those moved
   first. A thin line in flight: a shape adds little. About 45 min if wanted.
2. **The box trap** (`icons/items/trap-box.webp`): a missed trap breaks into
   pieces cut from its pixels (`trapFx.js _missBreak`, `wheelShatter
   cutPicture`), why the gatekeeper's sitting 9 kept it a picture. About 1 h
   (the break read from the numbers first).
3. **The farm's and the dungeons' ground** (`farmWorld.js`,
   `systems/tileRenderer.js`): Tiled tilesets loaded whole, full colour; to
   colour numbers first, then part 4's ground colours. About 2 h, a part of
   its own.
4. **The recoloured slimes' orb and splat** (`monsterRecolor.js`, the blue and
   moss slimes): a variant's singles come from its own retint, still flat.
   About 20 min (`loadTrackedStripRetinted` carries the shape already).
5. **The skateboard, dropped items, rare loot, coin piles, soot**: left flat
   on purpose (a flat plank whose wheels glint by their own spots; small icons;
   the coins' soft glow is their look). My view: leave them.
