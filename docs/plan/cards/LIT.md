# Card LIT: lit 2D, every thing in the world shaded by light as if it had depth

Tags: 6960 to 6979 (`tools/dev/tag-blocks.json`), one a PR. Written by the orchestrator (part 52), 2026-12-02; committed by PR 1 (v2.3.6960) with the corrections the code proved, marked **[corrected]**.

The owner, 2026-12-02, about 04:05 UTC: *"I want to convert my entire game to higher graphics using "lit 2d" where objects appear 3 dimensional through use of lighting and I don't know if I need to reprocess all of the game art"*; about 04:11 UTC, told what it costs: *"It needs to be done and efficiently. Graphics not good enough to sustain player base"*. Standing: *"Also do minimum necessary checks after making changes. Too much checking hurts iteration speed and this is still demo"*; *"If you haves questions go recommended and I'll address them tomorrow morning. Begin building immediately"*.

PURPOSE: every thing in the world is shaded by light as if it had depth (lit 2D): each picture keeps its art and gains a SHAPE (a height, from which the light's angle on each pixel is worked out), made by a tool from the art the game has. No picture is redrawn. It stays pixel art: the light falls in a few bands (stepped), never a smooth plastic gradient.

## The PRs, in order, one session each, all on screen only (the fast lane's)

1. **6960**: the engine, and the world's OBJECTS (trees, rocks, ore, props, buildings of BroTown and the lands). **Landed whole** (notes: `docs/plan/census/LIT-1.md`).
2. **6961**: the monsters (strips that load as you walk). **Built whole** (notes: `docs/plan/census/LIT-2.md`).
3. **6962**: the characters (the bro's body, armour, gear, look pieces, traits, the townsfolk): one shape a body pose shared by what is worn over it, not one a piece. **Built** for everything the look program draws; not on a Windows or Mac computer (no look program there) nor for the few looks still drawn from full-colour copies (notes: `docs/plan/census/LIT-3.md`).
4. **6963**: the ground and the water (detail only; no stored shape if the program can work it out). **Built**: the Wheel's ground lit by its own colours in the palette programs (no shape stored, nothing more on the chip), the water's swell lit by its own slope; not the farm's or the dungeons' ground, nor the Wheel's small overview under the pieces (notes: `docs/plan/census/LIT-4.md`).
5. **6964**: what casts light (spells, fire, loot beams, the torch), day and night tuned, and the clean-up. **Built** (notes: `docs/plan/census/LIT-5.md`): fire glows (the goblin's flame hair, torch and fireball, the Flame Fields' embers and lava, the lamp posts' glass: a hot flag a row of the colours' atlas, the colour deciding which pixels), the shade's edge without the 4 px staircase (the white tee), the trees' star ridges rounded (34 object shapes re-baked), remains and the fireball through the strip door (lit), the water's bands calmer, the night lighter, the Wheel's lamp posts in the night's light, and **the night back on** (`?night=0` holds the daylight).
6. **6965**: a Windows or Mac computer's characters, lit as part 5 lit them on phones. **Built for the body** (notes: `docs/plan/census/LIT-6.md`): a small lit form of the figure program (`batch-sharp-lit`, `src/rendering/litDesk.js`), the light read once after the slot chain, never in it (ANGLE inlines every slot: the minutes-long program again); each body frame finds its look sheet's shape (the same bytes the phones read) through a directory of frames; the bro, every other player and the townsfolk in every body pose, the tee baked in. `?litdesk=0` the off-ramp. Not yet: the heads and hats, the armour, the stand-ins and weapons.
7. **6966**: the owner's bro (2026-12-02: *"I don't see lit 2d effect on my bro character yet"*). **Built** (notes: `docs/plan/census/LIT-7.md`): his look (the One Eye style, checked boots) sent his whole body to a full-colour copy the light never reached; now, while lit, such a body is drawn from the numbers and its drawings alone are laid over it. Not yet: hair, hats and beards in their Default colour, the monkey's face piece and the eye style's piece, other players with drawings.

9. **6968**: a character's head pieces (the owner, 2026-12-02: *"let me know when your character should be working in lit 2d"*). **Built** (notes: `docs/plan/census/LIT-9.md`): on a phone, hair, hats, beards, glasses and eye styles in their OWN colours (the Default swatch, the owner's afro and One Eye) drawn from the numbers as drawn, lit; on a computer every head piece lit by the figure program's lit form (the heads' shapes beside the body's). `?litheads=0` the off-ramp. Left for part 11: the monkey's face piece, the body under armour with drawings, other players with drawings, a computer's stand-ins and weapons (armour's shine: part 10).

12. **6971**: a body with drawings (the owner's One Eye and checked boots) lit under chest and leg armour, and other players with drawings, bare or armoured. **Built** (notes: `docs/plan/census/LIT-12.md`). `?litmarks=0` the off-ramp. Left: the monkey's face piece, a computer's stand-ins, weapons and armour.

13. **6972**: the monkey's face piece and the other species' (the alien's), on a phone: baked once into colour numbers with the fur on the body's own skin role (`tools/art/species-bake.mjs`, the set `species`, loaded only where the lit program draws) and drawn lit by the look program, standing and in every pose's overlay. **Built** (notes: `docs/plan/census/LIT-13.md`). `?litspecies=0` the off-ramp. Left: a computer's species piece, stand-ins, weapons and armour; the armour's unused full copies (a memory saver).

14. **6973**: the world's last pieces (part 11's list). **Built** (notes: `docs/plan/census/LIT-14.md`): the bow's pine arrow and the box trap read whole as 256-colour twins with their shapes while the world is lit (p256.js `lit-pieces`), the white-hot special's frames read from the arrow's colour numbers, the trap's numbers kept in the page for its break; the blue slime's orb and splat were lit already (the retint carries the shape; `mp-recolour` now checks it). `?litfx=0` the off-ramp. Left: the farm's ground (about 20 min) and the dungeons' floor (a TilingSprite: about 1.5 to 2 h).

15. **6974**: a computer's species piece, stand-ins and weapons (the owner, 2026-12-02: *"let me know when your charger should be working in lit 2d and when the whole lit 2d thing is finished"*; the judges play on computers). **Built** (notes: `docs/plan/census/LIT-15.md`): on a Windows or Mac computer the monkey's and alien's face piece (`?litspecies=0` both halves now), the sword's and bow's stand-in figures (body, torso, the jog's legs) and the bow's draw lit by the figure program's lit form, their shapes beside the body's (`?litdeskkit=0` the off-ramp). Left: a computer's armour and a sword in a metal (both drawn by the shine's program, which has no lit form); the armour's unused full copies (a memory saver).

15b. **6975**: a computer's armour (its own PR, on top of 6974). **Built** (notes: `docs/plan/census/LIT-15.md`, part 15b): the shine's program (`lightfx/sheenBatch.js`) has a lit form on a computer, the light once after the shine; the chest plate, greaves and full set, walking and in the combat and work poses, told their sheet in `gear` or `gearwalk`; a sword in a metal lit with them. `?litdeskarmour=0` the off-ramp. Left: a computer's gathering figures; the armour's unused full copies (a memory saver).

16. **6977**: the farm's ground and the dungeons' floor (part 14's left). **Built** (notes: `docs/plan/census/LIT-16.md`): the farm's ground lit by its own colours (as the Wheel's, part 4); a Wheel dungeon's floor read as colour numbers while lit and laid as a grid of sprites the programs can draw, lit the same way. `?litfx=0` the off-ramp. Left of the world's ground: nothing.

17. **6976**: the armour's unused full copies (a memory saver, nothing on screen). **Built** (notes: `docs/plan/census/LIT-17.md`): under armour, lit, the armour's readiness pass decides the masked frames a body with drawings is drawn with (the numbers' `marks` mask) instead of baking his full-colour copies, never drawn while lit (`entity-look.js _prewarmLookEntries`). `?litcopies=0` the copies, as before. Left of lit 2D: the fire-lighter on a computer (part 18's left).

18. **6978**: a computer's gathering figures. **Built** (notes: `docs/plan/census/LIT-15.md`, part 18): the woodcutter, the cook and the farmer (and his hoe and can) told their sheet in `skills` where their bakes cut them, lit by the figure program's lit form. `?litdeskskills=0` the off-ramp. Left: the fire-lighter on a computer (no look set: a bake first); the armour's unused full copies (a memory saver).

19. **6979**: a computer's fire-lighter and the shield. **Built** (notes: `docs/plan/census/LIT-15.md`, part 19): the fire-lighter baked as his own set `fire` (his strip through his own recolour; not a sheet of `skills`, which phones load) and his strips told it, lit by the figure program's lit form (`?litdeskskills=0`); the shield, found flat slung and raised, its three views baked as the set `shield` and told it as they load (`?litdeskkit=0`). Nothing on a phone. Left flat: the weapon carried at rest and the cape (phone and computer), the shield on a phone, a look with drawings fishing, picking up in armour, in the south block or a full set (phone), LIT 8's three.

DONE WHEN (each PR): its family is lit on an upright iPhone by day and by night; `mp-membudget` within its lines (a line raised only with the MB and the why in the PR body); a phone's frame no slower than before by more than 1 ms (`mp-phoneframe`, once); `?lit=0` gives today's picture exactly.

## Where the shape lives (decided in PR 1, measured)

**[corrected]** The card offered three ways (a quarter-size height with taps; one shape atlas in one texture slot; the shape riding in the art's own texture). The batcher decides it: the one program binds 15 pictures and the colours' atlas, ALL 16 of an iPhone's texture units, so a shape atlas in a slot of its own would cost a picture slot in every batch. PR 1 took the third: a height a 4 x 4 block (a quarter each way, a byte each), laid in rows UNDER the picture's own rows in the same R8 texture (`src/rendering/litLayout.js`). No unit, no batch broken, a sixteenth more of the picture; the program finds the shape from the texture's height alone. Every family after it does the same where its art is colour numbers.

## Corrections the code proved (PR 1)

- **[corrected again by PR 5]** the night is back (`timeOfDay.js nightHeld`, `?night=0` the daylight hold): the note below is how it stood for PRs 1 to 4.
- **[corrected] There is no night in the world.** The Wheel is held at daylight (`timeOfDay.js setAlwaysDay`, the owner 2026-10-01: *"Yeah make it daylight only for now"*), and it wins over `?tod=` and `window.__btTod`. The night's light is built (the moon, your lantern and the lamps the light map places) and photographed with a QA lever (`window.__btLitHold`, `mp-litlook`), but no player sees it until the owner lifts the daylight hold: their question, not a lit PR's.
- **[corrected] The painted lamps are the old map's.** `worldFx.js` PROP_LIGHTS lights `er.propDisplays`, the old town's props; the Wheel's objects carry no lamp table, so at night in the world the lit program's lamps are the lanterns (yours first, then the nearest players').
- **[corrected] OG part 23's `public/tools/lit/shape.js`** was not on the remote when PR 1 began (no `claude/og-lit` branch): the method is in `tools/art/shape-bake.mjs`.
- **[corrected] A software renderer stays flat by its own check** (`litChoice`, `softRenderer`), not as a row of the switch table's fallbacks (that list only shrinks: the gatekeeper's to add). `?lit=1` lights it anyway; the QA box's pictures use it.
- **[corrected] The Settings window has no list of such toggles** (its Screen rail holds the menu's side, full screen, the controls' lesson, the quest path and debug): "Lit graphics" is not added there; `?lit=0` is the way off.
- **[corrected] The lit variants are programs of their own** (`bt-one-batch-lit`, `bt-palette-batch-lit`, in `src/game/drawLanes.js` PROGRAMS), built INSTEAD of the flat ones, so the flat text is never touched and `?lit=0` draws exactly today.

## The dodges for PR 4 (each red: `server/test/lit-ground.test.mjs`, `mp-litlook ground`)

Written the ways a tired programmer would write them, planted one by one in PR 4 and each seen red:

- D1: the ground's mark packed while the flat programs draw (`?lit=0` reads a row past 255: a wrong colour). §1.
- D2: the mark kept beside a shape (a picture read as shaped AND coloured). §2.
- D3: the flat programs' texts touched (`?lit=0` no longer today's picture). §3.
- D4: the slope read with no gate (the swatches' grain streaks the stones and speckles the sand). §4.
- D5: the water lit where it is calm (the self-test's strength 0 no longer exactly the picture). §5.
- D6: the light on the wrong side (the slope's sign flipped): `mp-litlook ground`, the lighter pixels on the sun's side of their edges (0.664 right, 0.539 flipped, the line 0.55: thin, as the crop holds the town's objects, lit right).

## Rules for PR 2 to 5

Read `docs/plan/census/LIT-1.md` first: the program, the flag, the uniforms, the bake and what looked poor. ONE family a PR; `?lit=0` stays exact; no structural change in the big layers; nothing measured on the page; a shape that loads is 256 colours or fewer, behind its family's loading screen, freed with its art.
