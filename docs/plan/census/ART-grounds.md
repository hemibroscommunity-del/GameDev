# ART census: the ground pictures (card ART, part 1; v2.3.7080)

The owner, about 19:33 UTC 2026-12-02: *"Upgrading the graphics (especially ground swatches because they're not high resolution and they're the wrong perspective (top down instead of 3/4 view and some of them included props like boulders that look bad standing beside them)."*

Every picture in `public/world/ground/` looked at, one by one: on contact sheets of twelve, then the doubtful ones at game size beside the game's own rocks, bush and crystal from `public/world/objects/` (both drawn at 2 picture px a game px). Nothing was changed: no picture, no prompt, no plan. The page for the owner's phone: `/tools/ground/audit.html`.

## Totals

- **100 pictures** (51 grounds; 49 have an A and a B, the open sea and the shallows only an A).
- **45 keep, 55 make again** (29 grounds have at least one picture to make again).
- **When made: all 100 on 2026-10-02** (commit `fa4f31993`, v2.3.2990, the Ground Studio's zip), seven weeks **before** the rule `7d2a59e77` (v2.3.6292, 2026-11-20) put GROUND_VIEW and WALK_OVER in `public/tools/style/bible.js`. Every one was made from a prompt that said *"a top-down 2D action RPG, seen from directly above"* and never said *"nothing that stands up"*. Not one ground has been made under today's prompt.
- **Colours:** every picture is already on its own 64 colours or fewer (the studio's finalize, `PIXEL.ownColours`); the game's objects hold about 190 a sheet.
- **Seven pairs are the very same file** under two names (byte-identical): `sky-1` A and B = `tidal-1` A and B; `mist-2` A and B = `verdant-4` A and B; `ember-3-A` = `ember-3-B`; `town-yard-B` = `street-B`; `border-hollows-sky-B` = `thunder-1-B`. The sage flats show the dune grass, the bog shows the jungle, and the yards show Main Street.

## How each was judged

- **View.** *Steep three-quarter* (the art law: stones and slabs show a lit top, a thin side and a shade where they meet the ground) / *from above* (flat shapes seen straight down: the town square's flagstones) / *mixed* (slabs drawn from above but given side walls, so they stand up like boulders) / *cannot tell* (grass, sand, snow, water, planks: a flat texture has no view).
- **Make again** when it holds things that stand up beside the game's real rocks (boulders, heaped slabs, rocks bigger than a hand, ferns, crystals, ice spikes, coral), when it is drawn from above where it shows (flagstones), when it is another ground's copy, or when its pattern runs one way (diagonal bands: NO_DIRECTION). **Keep** when it is flat ground a foot steps over.
- **Sharpness.** Next to a tree or rock from `public/world/objects/`, at the same 2 px a game px, every ground reads coarser: its drawn pixels are 3 to 6 picture px wide with stair-stepped edges, where the objects draw 1 to 2 px detail with clean outlines. *crisp* below means hard-edged; *soft* means few edges; notes name blocky patterns.

## The table, the worst first

| Picture | Ground | Verdict (why) | View | Things standing in it | Colours; sharpness |
|---|---|---|---|---|---|
| `hollows-3-A.png` | Stone Hollows: the granite canyons | **make again**: heaped slabs, standing crystals | mixed: slabs from above with side walls | heaped granite slabs, standing blue crystal clusters | 63; crisp, coarser than the game's rocks |
| `hollows-3-B.png` | Stone Hollows: the granite canyons | **make again**: heaped slabs, standing crystals | mixed: slabs from above with side walls | heaped granite slabs, standing blue crystal clusters | 64; crisp, coarser than the game's rocks |
| `tidal-3-A.png` | Water Caves: the sea caves | **make again**: boulders heaped over everything | three-quarter lumps | wet boulders heaped over the whole square, barnacle clusters | 64; crisp |
| `tidal-3-B.png` | Water Caves: the sea caves | **make again**: boulders heaped over everything | three-quarter lumps | wet boulders heaped over the whole square, barnacle clusters | 64; crisp |
| `border-ember-frost-A.png` | Flame Fields and Frost Ridge | **make again**: boulders and snow mounds | from above, rocks with sides | black boulders and cobbles everywhere, snow mounds, steaming puddles | 64; crisp |
| `border-ember-frost-B.png` | Flame Fields and Frost Ridge | **make again**: boulders and snow mounds | from above, rocks with sides | black boulders and cobbles everywhere, snow mounds, steaming puddles | 64; crisp |
| `verdant-3-A.png` | Verdant Wilds: the waterfall cliffs | **make again**: mossy boulders and big ferns | three-quarter rocks | mossy boulders, big ferns | 64; crisp |
| `verdant-3-B.png` | Verdant Wilds: the waterfall cliffs | **make again**: mossy boulders and big ferns | three-quarter rocks | mossy boulders, big ferns | 64; crisp |
| `plaza-A.png` | Town square | **make again**: flagstones seen from overhead | straight from above | flat flagstones drawn from overhead, pebbles, diagonal bands | 64; coarse beside the buildings |
| `plaza-B.png` | Town square | **make again**: flagstones seen from overhead | straight from above | flat flagstones drawn from overhead, pebbles, diagonal bands | 64; coarse beside the buildings |
| `ember-3-A.png` | Flame Fields: the lava fields | **make again**: lumpy rocks; A and B identical | three-quarter lumps | black basalt lumps standing all over, diagonal ash bands | 64; crisp |
| `ember-3-B.png` | Flame Fields: the lava fields | **make again**: lumpy rocks; A and B identical | three-quarter lumps | black basalt lumps standing all over, diagonal ash bands | 64; crisp |
| `hollows-4-A.png` | Stone Hollows: the deep roots | **make again**: raised slate blocks, rubble | mixed | raised slate blocks, rubble | 64; crisp |
| `hollows-4-B.png` | Stone Hollows: the deep roots | **make again**: raised slate blocks, rubble | mixed | raised slate blocks, rubble | 64; crisp |
| `ember-4-A.png` | Flame Fields: the volcano flanks | **make again**: slabs read as heaped rocks | mixed: slabs with side walls | heaped basalt slabs between lava seams | 64; crisp |
| `ember-4-B.png` | Flame Fields: the volcano flanks | **make again**: slabs read as heaped rocks | mixed: slabs with side walls | heaped basalt slabs between lava seams | 64; crisp |
| `gravel-A.png` | Railway bed | **make again**: ballast rocks up to knee | three-quarter rocks | fist- to knee-high rocks all over | 64; crisp |
| `gravel-B.png` | Railway bed | **make again**: ballast rocks up to knee | three-quarter rocks | fist- to knee-high rocks all over | 64; crisp |
| `hollows-1-A.png` | Stone Hollows: the quarry | **make again**: cut stone blocks stand up | mixed | blocks of cut stone, rubble | 64; crisp |
| `hollows-1-B.png` | Stone Hollows: the quarry | **make again**: cut stone blocks stand up | mixed | blocks of cut stone, rubble | 64; crisp |
| `verdant-2-A.png` | Verdant Wilds: the vine jungle | **make again**: big ferns stand up | from above | ferns knee- to waist-high, flowers, roots | 64; crisp |
| `verdant-2-B.png` | Verdant Wilds: the vine jungle | **make again**: big ferns stand up | from above | ferns knee- to waist-high, flowers, roots | 64; crisp |
| `lava-A.png` | Lava | **make again**: crust lumps read as rocks | mixed: crust from above, lumps with dark sides | raised black crust lumps | 64; crisp |
| `lava-B.png` | Lava | **make again**: crust lumps read as rocks | mixed: crust from above, lumps with dark sides | raised black crust lumps | 64; crisp |
| `sky-4-A.png` | Wind Dunes: the storm heights | **make again**: raised slabs in diagonal rows | mixed | raised pale rock slabs in diagonal rows | 64; crisp |
| `sky-4-B.png` | Wind Dunes: the storm heights | **make again**: raised slabs in diagonal rows | mixed | raised pale rock slabs in diagonal rows | 64; crisp |
| `sky-3-A.png` | Wind Dunes: the red mesas | **make again**: raised slabs, diagonal bands | mixed: slabs with side walls | raised sandstone slabs, pebbles, diagonal bands | 64; crisp |
| `sky-3-B.png` | Wind Dunes: the red mesas | **make again**: raised slabs, diagonal bands | mixed: slabs with side walls | raised sandstone slabs, pebbles, diagonal bands | 64; crisp |
| `thunder-3-A.png` | Electric Foundry: the coil fields | **make again**: raised chunks, wire loops | mixed | raised rusty plates and slate chunks, loops of wire | 64; crisp |
| `thunder-3-B.png` | Electric Foundry: the coil fields | **make again**: raised chunks, wire loops | mixed | raised rusty plates and slate chunks, loops of wire | 64; crisp |
| `tidal-4-A.png` | Water Caves: the drowned reef | **make again**: coral and rocks in rows | mixed | coral branches, round grey rocks, in diagonal rows | 64; crisp |
| `tidal-4-B.png` | Water Caves: the drowned reef | **make again**: coral and rocks in rows | mixed | coral branches, round grey rocks, in diagonal rows | 64; crisp |
| `frost-4-B.png` | Frost Ridge: the frozen crown | **make again**: B: ice spikes stand up | from above (ice cells) | A: small snow-capped stones (fine). B: standing ice spikes, snow-capped rocks | 64; crisp |
| `frost-2-B.png` | Frost Ridge: the snowbound taiga | **make again**: B: twig bushes, capped rocks | three-quarter drifts | A: none. B: dead twig bushes, snow-capped rocks | 60; soft, fine |
| `hollows-2-A.png` | Stone Hollows: the badlands | **make again**: raised slabs and rubble | from above (slabs) | raised flagstone slabs, rubble, moss tufts | 64; crisp |
| `hollows-2-B.png` | Stone Hollows: the badlands | **make again**: raised slabs and rubble | from above (slabs) | raised flagstone slabs, rubble, moss tufts | 64; crisp |
| `thunder-1-A.png` | Electric Foundry: the smelter yards | **make again**: coal lumps and boulders | from above | A: head-sized coal lumps. B: big round boulders (B is the same file as border-hollows-sky B) | 64; crisp |
| `thunder-1-B.png` | Electric Foundry: the smelter yards | **make again**: coal lumps and boulders | from above | A: head-sized coal lumps. B: big round boulders (B is the same file as border-hollows-sky B) | 64; crisp |
| `border-hollows-sky-A.png` | Stone Hollows and Wind Dunes | **make again**: rocks stand up | from above | grey rocks up to knee-high, orange stones, diagonal bands | 64; crisp |
| `border-hollows-sky-B.png` | Stone Hollows and Wind Dunes | **make again**: rocks stand up | from above | grey rocks up to knee-high, orange stones, diagonal bands | 64; crisp |
| `border-hollows-thunder-A.png` | Stone Hollows and Electric Foundry | **make again**: rocks stand up | from above (stone cells) | grey rocks, rust flakes | 64; crisp |
| `border-hollows-thunder-B.png` | Stone Hollows and Electric Foundry | **make again**: rocks stand up | from above (stone cells) | grey rocks, rust flakes | 64; crisp |
| `border-ember-sky-A.png` | Flame Fields and Wind Dunes | **make again**: stones too big, diagonal bands | from above | head-sized grey stones in clusters, diagonal bands | 64; crisp |
| `border-ember-sky-B.png` | Flame Fields and Wind Dunes | **make again**: stones too big, diagonal bands | from above | head-sized grey stones in clusters, diagonal bands | 64; crisp |
| `tidal-2-A.png` | Water Caves: the lagoons | **make again**: rocks in pools, diagonal | from above | tide pools with rocks and plants in them, diagonal bands | 64; crisp |
| `tidal-2-B.png` | Water Caves: the lagoons | **make again**: rocks in pools, diagonal | from above | tide pools with rocks and plants in them, diagonal bands | 64; crisp |
| `mist-3-A.png` | Poison Forest: the mangrove marsh | **make again**: grey rocks stand up | from above | flat roots (fine), clover, head-sized grey rocks | 64; crisp |
| `mist-3-B.png` | Poison Forest: the mangrove marsh | **make again**: grey rocks stand up | from above | flat roots (fine), clover, head-sized grey rocks | 64; crisp |
| `sky-1-A.png` | Wind Dunes: the sage flats | **make again**: a copy of the dune grass | cannot tell (sand and grass) | dune-grass tufts, small stones (same file as `tidal-1`) | 63; crisp |
| `sky-1-B.png` | Wind Dunes: the sage flats | **make again**: a copy of the dune grass | cannot tell (sand and grass) | dune-grass tufts, small stones (same file as `tidal-1`) | 64; crisp |
| `mist-2-A.png` | Poison Forest: the slime woods | **make again**: a copy of the elder grove | from above | moss, roots, low leafy plants: a jungle floor, not a bog (same file as `verdant-4`) | 64; crisp |
| `mist-2-B.png` | Poison Forest: the slime woods | **make again**: a copy of the elder grove | from above | moss, roots, low leafy plants: a jungle floor, not a bog (same file as `verdant-4`) | 64; crisp |
| `town-yard-B.png` | Brotown yards | **make again**: B: a copy of Main Street | cannot tell (flat earth) | A: grass sprouts, pebbles. B: straw and pebbles, no grass (same file as `street`) | 64; A: diamond-shaped cells show |
| `border-thunder-tidal-A.png` | Electric Foundry and Water Caves | **make again**: jagged bands run one way | from above | small pebbles; ash in jagged diagonal bands | 64; blocky jagged edges |
| `border-thunder-tidal-B.png` | Electric Foundry and Water Caves | **make again**: jagged bands run one way | from above | small pebbles; ash in jagged diagonal bands | 64; blocky jagged edges |
| `frost-4-A.png` | Frost Ridge: the frozen crown | **keep** | from above (ice cells) | A: small snow-capped stones (fine). B: standing ice spikes, snow-capped rocks | 63; crisp |
| `frost-2-A.png` | Frost Ridge: the snowbound taiga | **keep** | three-quarter drifts | A: none. B: dead twig bushes, snow-capped rocks | 63; soft, fine |
| `town-yard-A.png` | Brotown yards | **keep** | cannot tell (flat earth) | A: grass sprouts, pebbles. B: straw and pebbles, no grass (same file as `street`) | 55; A: diamond-shaped cells show |
| `ember-2-A.png` | Flame Fields: the ash plains | **keep** | from above, low bevels | cracked basalt plates, a few small lumps, embers (low enough) | 64; crisp |
| `ember-2-B.png` | Flame Fields: the ash plains | **keep** | from above, low bevels | cracked basalt plates, a few small lumps, embers (low enough) | 64; crisp |
| `frost-1-A.png` | Frost Ridge: the thaw line | **keep** | cannot tell | snow patches over grass, pebbles | 64; snow edges blocky |
| `frost-1-B.png` | Frost Ridge: the thaw line | **keep** | cannot tell | snow patches over grass, pebbles | 64; snow edges blocky |
| `frost-3-A.png` | Frost Ridge: the glacier | **keep** | from above (ice plates) | snow puffs | 64; crisp |
| `frost-3-B.png` | Frost Ridge: the glacier | **keep** | from above (ice plates) | snow puffs | 64; crisp |
| `thunder-2-A.png` | Electric Foundry: the foundry works | **keep** | straight from above (a plate floor) | rivets only | 64; crisp |
| `thunder-2-B.png` | Electric Foundry: the foundry works | **keep** | straight from above (a plate floor) | rivets only | 64; crisp |
| `thunder-4-A.png` | Electric Foundry: the storm plateau | **keep** | from above (a plate floor) | rivets, glass bits | 64; crisp |
| `thunder-4-B.png` | Electric Foundry: the storm plateau | **keep** | from above (a plate floor) | rivets, glass bits | 64; crisp |
| `boardwalk-A.png` | Boardwalk | **keep** | cannot tell (flat planks) | none | 63; crisp |
| `boardwalk-B.png` | Boardwalk | **keep** | cannot tell (flat planks) | none | 64; crisp |
| `commons-A.png` | Brotown Commons | **keep** | cannot tell (grass) | short grass, small flowers, pebbles | 64; crisp |
| `commons-B.png` | Brotown Commons | **keep** | cannot tell (grass) | short grass, small flowers, pebbles | 64; crisp |
| `street-A.png` | Main Street | **keep** | cannot tell (flat dirt) | pebbles, wisps of straw | 64; crisp |
| `street-B.png` | Main Street | **keep** | cannot tell (flat dirt) | pebbles, wisps of straw | 64; crisp |
| `road-A.png` | Road | **keep** | cannot tell (flat dirt) | pebbles, tiny tufts | 62; crisp |
| `road-B.png` | Road | **keep** | cannot tell (flat dirt) | pebbles, tiny tufts | 64; crisp |
| `ember-1-A.png` | Flame Fields: the burn line | **keep** | cannot tell (grass) | grass clumps, a few pebbles | 64; crisp |
| `ember-1-B.png` | Flame Fields: the burn line | **keep** | cannot tell (grass) | grass clumps, a few pebbles | 64; crisp |
| `sky-2-A.png` | Wind Dunes: the dunes | **keep** | cannot tell (sand) | small pebbles | 59; soft |
| `sky-2-B.png` | Wind Dunes: the dunes | **keep** | cannot tell (sand) | small pebbles | 62; soft |
| `tidal-1-A.png` | Water Caves: the dune grass | **keep** | cannot tell (sand and grass) | dune-grass tufts, small stones | 63; crisp |
| `tidal-1-B.png` | Water Caves: the dune grass | **keep** | cannot tell (sand and grass) | dune-grass tufts, small stones | 64; crisp |
| `mist-1-A.png` | Poison Forest: the blighted farm | **keep** | cannot tell | moss clumps, sprouts, pebbles | 64; crisp |
| `mist-1-B.png` | Poison Forest: the blighted farm | **keep** | cannot tell | moss clumps, sprouts, pebbles | 64; crisp |
| `mist-4-A.png` | Poison Forest: the spore depths | **keep** | cannot tell (fungal mat) | spore bulbs, sprouts | 64; crisp |
| `mist-4-B.png` | Poison Forest: the spore depths | **keep** | cannot tell (fungal mat) | spore bulbs, sprouts | 64; crisp |
| `verdant-1-A.png` | Verdant Wilds: the overgrown orchards | **keep** | cannot tell (grass) | grass clumps, leaves, flowers | 64; crisp |
| `verdant-1-B.png` | Verdant Wilds: the overgrown orchards | **keep** | cannot tell (grass) | grass clumps, leaves, flowers | 64; crisp |
| `verdant-4-A.png` | Verdant Wilds: the elder grove | **keep** | from above | moss, flat roots, low leafy plants, flowers, small stones | 64; crisp |
| `verdant-4-B.png` | Verdant Wilds: the elder grove | **keep** | from above | moss, flat roots, low leafy plants, flowers, small stones | 64; crisp |
| `border-frost-verdant-A.png` | Frost Ridge and Verdant Wilds | **keep** | cannot tell (grass) | grass tufts, small flowers, a few pebbles | 64; crisp |
| `border-frost-verdant-B.png` | Frost Ridge and Verdant Wilds | **keep** | cannot tell (grass) | grass tufts, small flowers, a few pebbles | 64; crisp |
| `border-mist-tidal-A.png` | Poison Forest and Water Caves | **keep** | cannot tell (grass and mud) | grass tufts, a few small stones | 64; mud in square cells |
| `border-mist-tidal-B.png` | Poison Forest and Water Caves | **keep** | cannot tell (grass and mud) | grass tufts, a few small stones | 64; mud in square cells |
| `border-mist-verdant-A.png` | Poison Forest and Verdant Wilds | **keep** | cannot tell | grass tufts, clover, small stones, grey petals | 64; crisp |
| `border-mist-verdant-B.png` | Poison Forest and Verdant Wilds | **keep** | cannot tell | grass tufts, clover, small stones, grey petals | 64; crisp |
| `fresh-A.png` | Fresh water | **keep** | water: no view | none | 64; crisp |
| `fresh-B.png` | Fresh water | **keep** | water: no view | none | 64; crisp |
| `sea-A.png` | Open sea | **keep** | water: no view | none | 63; crisp |
| `shallows-A.png` | Shallows | **keep** | water: no view | none | 64; crisp |

## The five worst

1. **Stone Hollows: the granite canyons** (`hollows-3` A, B): granite slabs heaped with side walls, blue crystals standing in the cracks.
2. **Water Caves: the sea caves** (`tidal-3` A, B): wet boulders heaped over the whole square.
3. **Flame Fields and Frost Ridge** (`border-ember-frost` A, B): black boulders and snow mounds edge to edge.
4. **Verdant Wilds: the waterfall cliffs** (`verdant-3` A, B): mossy boulders and ferns.
5. **Town square** (`plaza` A, B): the flagstones the owner named on 2026-11-20, drawn from straight above in the middle of BroTown, the place every player stands.

## Flags (found, not fixed)

1. **The water prompt still says "seen from directly above"** (`public/tools/ground/prompts.js` line 38, `waterPromptFor`). Kept on purpose by v2.3.6292 (*"Water keeps its view (flat either way)"*) and the three water pictures look right: no change needed unless the owner wants the sea's glints in the buildings' view.
2. **Ten ground briefs in the plan still ask for standing things**, against WALK_OVER in the same prompt (`public/tools/world/plan.js`): `hollows-1` "chips of cut stone" (669), `hollows-2` "loose rubble" (673), `thunder-3` "loose loops of copper wire" (712), `tidal-2` "small tide pools" (742; water inside ground), `tidal-3` "barnacles" (745), `tidal-4` "coral rubble" (748), `mist-1` "clumps of withered crops" (773), `mist-3` "tangled roots" (779), `verdant-2` "ferns" (809), `verdant-3` "fern-covered earth" (812). ChatGPT reads two rules that disagree. What could be done: a plan session rewrites those briefs to things that lie flat ("rubble" to "grit and flat chips", "ferns" to "fern fronds lying flat") before the owner makes them again; a brief change is the plan's, and re-bakes nothing on its own.
3. **The edge-piece prompt** (`edgePromptFor`, `?edgepieces` only, put away since v2.3.2948) asks for pieces "about the size of a person's hand or head", where WALK_OVER says no bigger than a hand. Dormant; only if edge pieces come back.
4. **HD_STYLE says "Anything that stands up has a one-pixel outline"** in every ground prompt: harmless, but it names standing things in a picture that must hold none. Could say it only in the Object Studio's prompts.
5. **Seven byte-identical pairs** (above): `sky-1`, `mist-2` and `town-yard-B` are the wrong ground under their names; `ember-3` has one picture, not two. Counted as *make again* here.
6. **Where the low definition is: in the pictures, not in how the game draws them.** The game lays every swatch at full size (`ground-worker.js`: 1024 px over 512 game px, 2 px a game px, the same as the objects; one picture px a ground px, no shrink, `K = 3` ground px a plan px). But each picture came from ChatGPT at about 1254 px, was shrunk to 1024 (not a whole step, which softens its drawn pixels) and cut to its own 64 colours with stray pixels cleaned (`mapPixels`, `ownPalette`): the stair-stepped edges and 3 to 6 px blocks are in the files. The full-colour originals are not in the repository (only the 64-colour copies), so raising `PIXEL.ownColours` to 256 (the owner: *"I won't notice at all from anything at 256"*) helps only pictures made or restored from the studio's backup zip after the change. What could be done: when the owner makes them again, the studio keeps 256 colours (one line in `bible.js`, a memory question for `docs/MEMORY-MAP.md`: about 1 MB a swatch unpacked either way, as one number a pixel).

## After the owner makes them again

The owner makes each in the Ground Studio (`/tools/ground/`: copy the card's prompt, a new ChatGPT chat with the style key only, *Replace...* under its version) and sends **Download for the game** to GitHub. Then a session puts the zip into `public/world/ground/`, re-bakes **both** Wheels in the same PR (`tools/world/bake-wheel-world.mjs`, `tools/world/bake-wheel-spawns.mjs`; test-world-core's `--check`) and the merge deploys the worker. This audit runs none of that.
