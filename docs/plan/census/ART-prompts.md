# ART notes: the ground prompts mended (card ART, part 3; v2.3.7082)

The owner, about 19:33 UTC 2026-12-02: *"Upgrading the graphics (especially ground swatches because they're not high resolution and they're the wrong perspective (top down instead of 3/4 view and some of them included props like boulders that look bad standing beside them)."*

Part 1 (`ART-grounds.md`) judged 55 of the 100 ground pictures *make again*. The owner makes each by hand in ChatGPT from the Ground Studio's prompt, so the prompts are mended FIRST: a picture made from today's prompt should come out in the buildings' 3/4 view, flat, with nothing standing on it. No picture, plan geometry, object or placing changes here.

## What changed in the prompts

1. **The ground's style paragraph** (`public/tools/style/bible.js`, `GROUND_STYLE`). Every ground prompt carried HD_STYLE's *"Anything that stands up has a one-pixel outline..."*: an invitation, in a picture that must hold nothing standing. A ground's prompt (the ground, its blend, its edge pieces) now says instead: *"The ground has no outlines, and nothing in it stands up: its stone lies flat and level, like bedrock or paving, so a slab, plate or flagstone shows its top and at most a thin darker lower edge, never a tall side wall, with a thin dark crack where it meets the next."* That last part is aimed at the audit's commonest fault after boulders: slabs drawn with side walls (*mixed* in its table: hollows, ember, sky, thunder). HD_STYLE itself is word for word as before, so the objects', the Style Lab's and the water's prompts do not change.
2. **The water prompt** keeps *"seen from directly above"* and HD_STYLE on purpose (v2.3.6292: water looks right; the three water pictures are *keep*).
3. **The edge pieces** (dormant, `?edgepieces` only): *"each about the size of a person's hand or head"* is now *"each lying flat and no bigger than a person's hand"*, as WALK_OVER says. Words only; still put away.
4. **The briefs** that asked for standing things: the table below.

## The briefs, before and after

The briefs are the plan's (`public/tools/world/plan.js`), and the plan's words are in its fingerprint (`core/worldblocks.js planFingerprint` hashes the whole plan): one word changed makes `bake-wheel-world --check` fail on `placed.js`, whose re-bake rewrites only its four hashes (proved here with "chips" -> "flat chips": objects.bin, overview.png, lands.png and the detail tiles byte-identical, `bake-wheel-spawns --check` still matching, nothing under `server/`). So the ten (eleven with the steam fields) go in their own PR, **v2.3.7086**, for the gatekeeper (the orchestrator's call: one place says the ground). The railway bed's brief is the Studio's own (`core/ground.js`, not hashed) and is mended here in 7082.

| Ground | Before | After |
|---|---|---|
| `hollows-1` the quarry | packed grey gravel and stone dust with chips of cut stone | packed grey gravel and stone dust, with small flat chips of cut stone lying in it |
| `hollows-2` the badlands | cracked grey flagstone rock with loose rubble and pale moss | cracked grey flagstone rock lying flat and level, with grit in the cracks and thin patches of pale moss |
| `thunder-3` the coil fields | scorched iron plating and cracked slate, with loose loops of copper wire | scorched iron plating and cracked slate, flat and level, with copper rivets and green copper stains |
| `tidal-2` the lagoons | wet pale sand with small tide pools | wet pale sand, darker in shallow damp dips, with a few small flat shells |
| `tidal-3` the sea caves | dark wet rock with barnacles and faintly glowing teal algae | smooth, level dark wet rock with thin flat films of faintly glowing teal algae |
| `tidal-4` the drowned reef | pale coral rubble and wet sand | wet sand strewn with small flat chips of pale broken coral and tiny shells |
| `mist-1` the blighted farm | sickly yellow grass and patchy clumps of withered crops on grey soil | short, sickly yellow grass and bare patches of grey soil, strewn with fallen, withered crop leaves |
| `mist-3` the mangrove marsh | dark mud laced with tangled roots and green scum | dark mud laced with thin roots sunk flat into it and patches of green scum |
| `verdant-2` the vine jungle | dark green jungle floor of ferns and moss with fallen petals | dark green jungle floor of low moss, with fallen fern fronds and petals lying flat on it |
| `verdant-3` the waterfall cliffs | wet mossy stone and fern-covered earth | wet mossy stone set flat and level into dark earth, with small fallen fern leaves |
| `border-ember-frost` the steam fields (7086, the orchestrator's call: water in a ground) | wet black rock and slushy melting snow, with small steaming puddles | flat, level wet black rock and slushy melting snow, with dark damp patches where the snow has melted away |
| `gravel` the railway bed (7082, the Studio's) | coarse grey ballast gravel | grey ballast gravel of small, even stones, packed down flat and level |

Found beside them: `border-ember-frost` asked for "small steaming puddles" (water in a ground, against QUIET_GROUND's "no water"; its pictures are *make again*): reworded in 7086 too, the orchestrator's call. NOT changed: `verdant-1` asks for "tall green grass" (WALK_OVER: nothing taller than an ankle; its pictures are *keep*, so rewording it would mark two good pictures to make again).

## 64 colours a ground against 256: measured

The owner has said new art is 256 colours a picture at most, and *"I won't notice at all from anything at 256"*. A ground swatch keeps its own 64 (`PIXEL.ownColours`). What 256 would cost:

- **The swatch itself: nothing.** The ground worker holds a swatch as one colour number a pixel either way (1024 x 1024 = 1 MB unpacked; a 256-entry palette row is 768 bytes more than a 64-entry one). Squeezed at rest (~0.31 MB today) it would grow with the file, about 1.5 times.
- **The pieces on the graphics chip: a lot.** The game draws the ground in pieces (192 game px, 402 x 402 px with their apron). A piece goes to the chip as colour numbers (one byte a pixel, 162 KB) only while it holds **256 colours or fewer**; past that it goes as full colour (four bytes a pixel, 646 KB) (`core/piecePalette.js`). A piece mixes a ground's A and B and its neighbours', so its colours add up. Measured with the game's own composer (`composeGround`, the live long Wheel, the real pictures) on 300 random land pieces (scratch script, not kept):

  | each picture keeps | pieces that fit in 256 | median colours a piece | pieces sent as full colour |
  |---|---|---|---|
  | 64 (today) | 297 of 300 | 118 | 1% |
  | 128 | 238 of 300 | 234 | 21% |
  | 256 | 101 of 300 | 457 | 66% |

  A phone holds about 28 pieces standing and up to about 48 on the move (`wheelGround.js`). Each piece sent as full colour costs 484 KB more, so **256 colours: about +9 MB standing, +15 MB on the move; 128: about +3 MB and +5 MB.** Against the iPhone's ~250 MB, and the memory check's lines.
- **The wire: about 1.5 times the files.** The same eight pictures, softened back toward full colour and cut again (PIL median cut, optimised PNG): 2.8 MB at 64 colours, 4.4 MB at 256 (x1.55). The 100 ground files are 34 MB today; remade at 256 they would be about 53 MB (each picture about 200 KB more to download, once, then cached).

**So nothing was changed** (`PIXEL.ownColours` stays 64): the cost is well over 1 MB. It is a question for the owner (below).

The other route to more colours at no memory cost: the Studio cuts a ground's A and B to ONE shared palette of 128 (two grounds meeting in a piece would then hold 256 at most, as today). That is a Studio change, not built.

## One corrected prompt, read whole

The Ground Studio at 390 x 844 in the box's Chromium (served from `public/`), the card of the **Town square** (`plaza`, one of the worst five), *The prompt*, copied from the page (the audit page's copy is the same text, checked by the script; 29 cards carry the audit's note, 55 prompts on the audit page, no page errors, no sideways scroll):

```
A seamless, tileable square texture of ground for BroTown, a 2D action RPG, seen from a steep three-quarter top-down angle, the same view as the game's buildings, with no perspective: packed pale gravel with a few flat flagstones. The texture is quiet and clean: broad, smooth areas of the base tones, with small details covering no more than about a tenth of the area, and no noise, speckle or grain. The whole square is this one surface, edge to edge: no grass verge, no objects and no water. Only flat detail a person would step over: pebbles no bigger than a hand, small flat stones set into the ground, fine cracks and dips. Nothing that stands up: no rocks, boulders, logs, plants taller than an ankle, or objects of any kind; the game places those as objects of their own. Seen at this angle, each pebble or stone shows a lit top, a thin darker lower edge and a small shade where it meets the ground. Nothing in it runs one way: no ruts, tracks, footprints, rows, long planks, stripes, streaks or ripples that point in a direction. This square is laid the same way up everywhere, whichever way a road or a shore runs, so every detail must look right from any side. Every edge must continue seamlessly into the opposite edge. No border, no text and no shadows cast on it.

Style: BroTown HD pixel art: crisp, modern high-definition pixel art on one clean square pixel grid, like Eastward or Sea of Stars. Every pixel is a hard-edged square: no blur, no anti-aliasing, no soft brushes and no smooth gradients. Each colour is shaded with 3 to 5 flat tones, in clusters of pixels rather than single stray ones, with shadows shifted toward cool blue-purple and highlights toward warm yellow. Every material is drawn as itself, so it can be told apart at a glance by its own texture and the shape of its highlights: grass in soft clumps of blades, packed earth with a few small stones, stone with hard-edged facets, chips and cracks, wood with grain lines and knots, metal with small, sharp, bright highlights, snow and ice in cool blues with crisp edges, and sand in soft, fine drifts. Texture comes from a few clear shapes and soft shading, never from noise, speckle or grain. Highlights are small clusters of pixels, never single stray ones. Soft, even daylight from the upper left. No shadows cast on the ground, and no glow, fog or lighting effects: the game adds those. The ground has no outlines, and nothing in it stands up: its stone lies flat and level, like bedrock or paving, so a slab, plate or flagstone shows its top and at most a thin darker lower edge, never a tall side wall, with a thin dark crack where it meets the next. Moderate saturation, with the ground calm and mid-toned so characters stand out. Seen from a steep three-quarter top-down angle, with no perspective.

Attached is the game's style key. Match its pixel size, colours, shading and the way it draws each material exactly, but do not copy its tiles. Scale: a person standing here would be about one fifth as tall as this picture, so draw every blade, pebble and board at that size.
```

## What the owner will see and do

**Where:** the Ground Audit, `https://claude-art-prompts.gamedev-aix.pages.dev/tools/ground/audit.html` on this PR's preview (on the game's own site once merged: `/tools/ground/audit.html`); it is linked from the top of the Ground Studio (`/tools/ground/`).

**To make one ground again** (the page says the same under *How to make it again* on each red card):
1. On the audit, tap **Make again**, open a red card, tap **Copy prompt** under its steps.
2. A new ChatGPT chat: paste it and attach the style key only (the Studio's **Save style key**). Never the bro.
3. Look before saving: no rocks, boulders, slabs with sides, ferns or crystals standing up; ask again if there are.
4. In the Ground Studio, the same ground's card (it now says *"The ground audit says make ... again"*), under that version tap **Replace…** (or **Add picture**) and choose the picture; **See it on the map** to check it beside the bro.
5. When some are in: **Download for the game**, upload the parts on GitHub, and tell Claude; a session lays them in and re-bakes both worlds.

**Best done after 7086 lands** for the eleven grounds whose descriptions it rewords (quarry, badlands, coil fields, lagoons, sea caves, drowned reef, blighted farm, mangrove marsh, vine jungle, waterfall cliffs, and the steam fields where Flame Fields meet Frost Ridge): until then their prompts still name rubble, ferns and the like. Every other make-again picture can be made now.

**The question for the owner** (sent through the orchestrator): keep 64 colours a ground (my pick), or 256 at about 9 to 15 MB more on the phone's graphics chip.

## The plan PR's tag

The plan PR was given 7083, but 7082's own words on main named it ahead of time (the Studio's reason check, the card, these notes), and precheck counts any number on main as used; 7084 then went to part 4 (the bro remake test), which landed first. So it claims **v2.3.7086** (7085 is part 5's), and puts main's forward references to it in the same change.
