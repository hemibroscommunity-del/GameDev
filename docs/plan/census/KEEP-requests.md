# KEEP: which of the game's requests carry a version (the census, tag 6740)

Card KEEP PR 1 (`docs/plan/cards/KEEP.md`). Made by `tools/qa/mp/mp-keepcensus.mjs` on 2026-12-17, the build of fd827be, on the test box (a headless Chromium, a phone 390 x 844 at dpr 3, touch), against this repository's own worker and build. Not measured on a phone; the counts are the page's requests, which do not depend on the device.

**The tour:** one load (from the navigation), into BroTown; a walk to the Flame Fields' first spawn; a fight there (24 swings, 0 px from the spot); home; three windows (gear, the bro's page, quests); with a bag the worker filled, the item icons' windows (Gear and its bag, the General Store, the Auction House, the Smithy, the Codex), each checked for a missing /icons picture. Then (v2.3.6747, the stage `notwins`) a second phone without the colour-number twins (`?p256=0`), wearing the cowboy-hat (a hat that clips the hair), loads into BroTown: its hat's hair masks asked for as their own files (5 of 5). Every table below counts both phones.

**The columns** (`tools/assets/versions.mjs classify`): **table** asks with `v=` equal to the first 10 characters of the file's SHA-256 in `tools/assets/shipped.json` (the version this card gives every file); **hand** with any other query (a hand-kept key: `GEAR_VERSION`, `TRAIT_VER`, a `?v=2.3.1224` written out, a manifest's date); **bare** with none. A folder is kept a year only when its hand + bare is 0 (the card's rule 2). "Files" counts distinct addresses.

## By folder (3373 requests for 1663 files of the table)

| folder | requests | files | table | hand | bare | kept by this card |
|---|---:|---:|---:|---:|---:|---|
| `/sprites` | 2026 | 1019 | 1165 | 861 | 0 | yes |
| `/ui` | 335 | 159 | 121 | 152 | 62 | yes |
| `/sfx` | 192 | 96 | 192 | 0 | 0 | yes |
| `/icons` | 468 | 228 | 446 | 22 | 0 | yes |
| `/world/objects` | 126 | 47 | 126 | 0 | 0 | yes |
| `/world/farm` | 136 | 68 | 0 | 136 | 0 | only if easy |
| `/world/ground` | 53 | 27 | 0 | 53 | 0 | only if easy |
| `/audio` | 23 | 11 | 23 | 0 | 0 | only if easy |
| `/world/placed5` | 6 | 3 | 0 | 6 | 0 | only if easy |
| `/intro` | 4 | 2 | 4 | 0 | 0 | only if easy |
| `/world/dungeons` | 2 | 1 | 0 | 2 | 0 | only if easy |
| `/world/interiors` | 2 | 2 | 0 | 2 | 0 | only if easy |
| **all** | **3373** | | **2077** | **1234** | **62** | |

## By sub-folder (a family kept by its own block, v2.3.6745)

A sub-folder is kept a year (its own `_headers` block, `/sprites/traits/*` or one folder in it) only when its own hand + bare is 0. "Not shipped" counts the asks for a file the build does not hold (bare, the page's fallback answered): safe under a year's keep, since the file, once added, is asked for at its version.

| sub-folder | requests | files | table | hand | bare | not shipped |
|---|---:|---:|---:|---:|---:|---:|
| `/sprites/traits` | 1105 | 562 | 1105 | 0 | 0 | 75 |
| `/sprites/traits/cape` | 22 | 14 | 22 | 0 | 0 | 0 |
| `/sprites/traits/eyestyle` | 50 | 25 | 50 | 0 | 0 | 30 |
| `/sprites/traits/eyewear` | 96 | 48 | 96 | 0 | 0 | 27 |
| `/sprites/traits/facialhair` | 16 | 5 | 16 | 0 | 0 | 18 |
| `/sprites/traits/hair` | 132 | 56 | 132 | 0 | 0 | 0 |
| `/sprites/traits/headwear` | 637 | 338 | 637 | 0 | 0 | 0 |
| `/sprites/traits/nft` | 12 | 6 | 12 | 0 | 0 | 0 |
| `/sprites/traits/shirt` | 2 | 1 | 2 | 0 | 0 | 0 |
| `/sprites/traits/species` | 138 | 69 | 138 | 0 | 0 | 0 |

## By family (the ranking for PR 3: a family a PR, biggest first)

The family is the file's row in `tools/assets/shipped.json` (`tools/assets/families.mjs`). Sorted by hand + bare.

| family | folder | requests | files | table | hand | bare |
|---|---|---:|---:|---:|---:|---:|
| (a sprite bot twin) | `/sprites` | 176 | 66 | 0 | 176 | 0 |
| world-farm | `/world/farm` | 136 | 68 | 0 | 136 | 0 |
| look-heads | `/sprites` | 118 | 59 | 0 | 118 | 0 |
| look-gearwalk | `/sprites` | 88 | 44 | 0 | 88 | 0 |
| look-gear | `/sprites` | 84 | 42 | 0 | 84 | 0 |
| ui-padart | `/ui` | 62 | 31 | 0 | 62 | 0 |
| ui-quest | `/ui` | 62 | 31 | 0 | 0 | 62 |
| world-ground | `/world/ground` | 51 | 26 | 0 | 51 | 0 |
| npc-heads | `/sprites` | 42 | 21 | 0 | 42 | 0 |
| look-standin | `/sprites` | 42 | 21 | 0 | 42 | 0 |
| look-body | `/sprites` | 40 | 20 | 0 | 40 | 0 |
| look-bodyheads | `/sprites` | 22 | 11 | 0 | 22 | 0 |
| icons-owner | `/icons` | 85 | 46 | 65 | 20 | 0 |
| ui-cc-tabs | `/ui` | 20 | 10 | 0 | 20 | 0 |
| look-manifests | `/sprites` | 20 | 10 | 0 | 20 | 0 |
| look-shirt | `/sprites` | 20 | 10 | 0 | 20 | 0 |
| icons-items | `/icons` | 81 | 39 | 62 | 19 | 0 |
| fx-levelup-numbers | `/sprites` | 16 | 8 | 0 | 16 | 0 |
| gear-combat-supplied | `/sprites` | 16 | 8 | 0 | 16 | 0 |
| look-weapons | `/sprites` | 16 | 8 | 0 | 16 | 0 |
| look-standinlegs | `/sprites` | 16 | 8 | 0 | 16 | 0 |
| ui-hud | `/ui` | 14 | 7 | 0 | 14 | 0 |
| look-skills | `/sprites` | 14 | 7 | 0 | 14 | 0 |
| weapons-wood | `/sprites` | 14 | 7 | 0 | 14 | 0 |
| monster-fire-goblin | `/sprites` | 14 | 14 | 0 | 14 | 0 |
| icons-small | `/ui` | 28 | 14 | 16 | 12 | 0 |
| ui-welcome | `/ui` | 40 | 20 | 30 | 10 | 0 |
| player-sheets | `/sprites` | 10 | 5 | 0 | 10 | 0 |
| player-naked | `/sprites` | 10 | 5 | 0 | 10 | 0 |
| weapons-greatsword | `/sprites` | 10 | 5 | 0 | 10 | 0 |
| tree-tiers | `/sprites` | 10 | 5 | 0 | 10 | 0 |
| ore-tiers | `/sprites` | 10 | 5 | 0 | 10 | 0 |
| icons-owner-world | `/icons` | 17 | 6 | 10 | 7 | 0 |
| ride | `/sprites` | 6 | 3 | 0 | 6 | 0 |
| shields | `/sprites` | 6 | 3 | 0 | 6 | 0 |
| fx-sheets-twins | `/sprites` | 6 | 6 | 0 | 6 | 0 |
| fx-made-twins | `/sprites` | 6 | 6 | 0 | 6 | 0 |
| ui-title | `/ui` | 12 | 6 | 8 | 4 | 0 |
| player-body-tops | `/sprites` | 4 | 1 | 0 | 4 | 0 |
| fx-coinflip | `/sprites` | 4 | 2 | 0 | 4 | 0 |
| weapons-sword-256 | `/sprites` | 4 | 2 | 0 | 4 | 0 |
| wheel-placed | `/world/placed5` | 4 | 2 | 0 | 4 | 0 |
| hud-bars | `/icons` | 8 | 7 | 5 | 3 | 0 |
| hud-bars-twins | `/icons` | 6 | 6 | 3 | 3 | 0 |
| projectile-sheets-twins | `/sprites` | 3 | 3 | 0 | 3 | 0 |
| world-dungeons | `/world/dungeons` | 2 | 1 | 0 | 2 | 0 |
| player-body-anchors | `/sprites` | 2 | 1 | 0 | 2 | 0 |
| skills-crowns | `/sprites` | 2 | 1 | 0 | 2 | 0 |
| wheel-overview | `/world/placed5` | 2 | 1 | 0 | 2 | 0 |
| world-ground-manifest | `/world/ground` | 2 | 1 | 0 | 2 | 0 |
| pets-twins | `/sprites` | 2 | 1 | 0 | 2 | 0 |
| fx-zonebanners | `/sprites` | 2 | 2 | 0 | 2 | 0 |
| monster-stills | `/sprites` | 2 | 2 | 0 | 2 | 0 |
| world-interiors | `/world/interiors` | 2 | 2 | 0 | 2 | 0 |
| world-fish-spot-twins | `/sprites` | 1 | 1 | 0 | 1 | 0 |
| player-death-twins | `/sprites` | 1 | 1 | 0 | 1 | 0 |
| skills-strips-made | `/sprites` | 1 | 1 | 0 | 1 | 0 |
| pets | `/sprites` | 1 | 1 | 0 | 1 | 0 |
| traits-frames | `/sprites` | 616 | 285 | 616 | 0 | 0 |
| traits-meta | `/sprites` | 123 | 61 | 123 | 0 | 0 |
| species-frames | `/sprites` | 106 | 53 | 106 | 0 | 0 |
| traits-thumbs | `/sprites` | 96 | 48 | 96 | 0 | 0 |
| sfx-owner-cuts | `/sfx` | 72 | 36 | 72 | 0 | 0 |
| world-objects-data | `/world/objects` | 64 | 24 | 64 | 0 | 0 |
| world-objects | `/world/objects` | 62 | 23 | 62 | 0 | 0 |
| icons-sheets | `/icons` | 59 | 27 | 59 | 0 | 0 |
| icons-elements | `/icons` | 54 | 18 | 54 | 0 | 0 |
| icons-items-world | `/icons` | 53 | 19 | 53 | 0 | 0 |
| sfx-supplied | `/sfx` | 52 | 26 | 52 | 0 | 0 |
| ui-daily-spin | `/ui` | 42 | 10 | 42 | 0 | 0 |
| sfx-m4a-twins | `/sfx` | 38 | 19 | 38 | 0 | 0 |
| traits-hairmasks | `/sprites` | 35 | 30 | 35 | 0 | 0 |
| traits-thumbs-made | `/sprites` | 34 | 17 | 34 | 0 | 0 |
| traits-hairmasks-twins | `/sprites` | 30 | 30 | 30 | 0 | 0 |
| icons-coins | `/icons` | 28 | 14 | 28 | 0 | 0 |
| icons-points | `/icons` | 27 | 14 | 27 | 0 | 0 |
| sfx-footsteps | `/sfx` | 20 | 10 | 20 | 0 | 0 |
| ui-controls-drawn | `/ui` | 16 | 8 | 16 | 0 | 0 |
| icons-hero | `/icons` | 14 | 7 | 14 | 0 | 0 |
| icons-world-twins | `/icons` | 14 | 14 | 14 | 0 | 0 |
| monster-slime | `/sprites` | 10 | 4 | 10 | 0 | 0 |
| traits-nft | `/sprites` | 10 | 5 | 10 | 0 | 0 |
| cape | `/sprites` | 10 | 5 | 10 | 0 | 0 |
| species-monkey | `/sprites` | 10 | 5 | 10 | 0 | 0 |
| species-alien | `/sprites` | 10 | 5 | 10 | 0 | 0 |
| sfx-hand-cuts | `/sfx` | 10 | 5 | 10 | 0 | 0 |
| sfx-older | `/audio` | 10 | 5 | 10 | 0 | 0 |
| cape-hood | `/sprites` | 9 | 6 | 9 | 0 | 0 |
| projectile-sheets | `/sprites` | 8 | 3 | 8 | 0 | 0 |
| icons-elements-twins | `/icons` | 8 | 8 | 8 | 0 | 0 |
| fx-made | `/sprites` | 8 | 6 | 8 | 0 | 0 |
| icons-owner-items | `/icons` | 7 | 2 | 7 | 0 | 0 |
| ambient-loops | `/audio` | 7 | 3 | 7 | 0 | 0 |
| tool-gestures | `/sprites` | 6 | 3 | 6 | 0 | 0 |
| icons-hero-crit | `/icons` | 6 | 1 | 6 | 0 | 0 |
| icons-small-world | `/icons` | 6 | 2 | 6 | 0 | 0 |
| music | `/audio` | 6 | 3 | 6 | 0 | 0 |
| monster-slime-stills | `/sprites` | 6 | 2 | 6 | 0 | 0 |
| fx-sheets-supplied | `/sprites` | 6 | 6 | 6 | 0 | 0 |
| projectile-arrow | `/sprites` | 5 | 1 | 5 | 0 | 0 |
| icons-ui-unknown | `/icons` | 5 | 3 | 5 | 0 | 0 |
| traits-hi | `/sprites` | 5 | 5 | 5 | 0 | 0 |
| icons-app | `/icons` | 4 | 2 | 4 | 0 | 0 |
| species-meta | `/sprites` | 4 | 2 | 4 | 0 | 0 |
| ui-foldplusminus | `/ui` | 4 | 2 | 4 | 0 | 0 |
| tool-pan | `/sprites` | 3 | 1 | 3 | 0 | 0 |
| icons-from-uploads-world-twins | `/icons` | 3 | 3 | 3 | 0 | 0 |
| cape-hood-twins | `/sprites` | 3 | 3 | 3 | 0 | 0 |
| icons-from-uploads-world | `/icons` | 3 | 2 | 3 | 0 | 0 |
| icons-svg | `/icons` | 2 | 1 | 2 | 0 | 0 |
| icons-frames-3x | `/icons` | 2 | 1 | 2 | 0 | 0 |
| ui-welcome-loop | `/ui` | 2 | 1 | 2 | 0 | 0 |
| traits-shirt-thumb | `/sprites` | 2 | 1 | 2 | 0 | 0 |
| player-anchors | `/sprites` | 2 | 1 | 2 | 0 | 0 |
| weapons-handles | `/sprites` | 2 | 1 | 2 | 0 | 0 |
| traits-nft-meta | `/sprites` | 2 | 1 | 2 | 0 | 0 |
| icons-made-dom | `/icons` | 2 | 1 | 2 | 0 | 0 |
| icons-old-folders | `/icons` | 2 | 1 | 2 | 0 | 0 |
| ui-daily-chest | `/ui` | 2 | 1 | 2 | 0 | 0 |
| intro-poster | `/intro` | 2 | 1 | 2 | 0 | 0 |
| intro-clip | `/intro` | 2 | 1 | 2 | 0 | 0 |
| icons-steel-blocks | `/icons` | 2 | 1 | 2 | 0 | 0 |
| world-fish-spot | `/sprites` | 2 | 1 | 2 | 0 | 0 |
| icons-achievements | `/icons` | 1 | 1 | 1 | 0 | 0 |
| npc-storekeeper | `/sprites` | 1 | 1 | 1 | 0 | 0 |
| player-death | `/sprites` | 1 | 1 | 1 | 0 | 0 |

## By stage of the tour

| stage | table | hand | bare | not a file of the table |
|---|---:|---:|---:|---:|
| load | 949 | 605 | 31 | 80 |
| land | 19 | 33 | 0 | 1 |
| fight | 0 | 0 | 0 | 0 |
| home | 45 | 4 | 0 | 0 |
| windows | 53 | 6 | 0 | 11 |
| notwins | 1011 | 586 | 31 | 63 |

## The hand-kept keys seen (the query's shape, by folder)

A `<10 hex>` is a value the shape of this card's version that is not the file's own. `v=<its own>?v=<key>` (v2.3.6741) is an address the build stamped (PR 2) to which a loader then joined its own hand key: that loader is the card's PR 3.

| folder and query | requests |
|---|---:|
| `/world/farm  ?v=2026-10-06T20%3A38%3A21.449Z&town=1` | 136 |
| `/sprites  ?v=103` | 100 |
| `/ui  ?v=2.3.6948` | 62 |
| `/world/ground  ?v=2026-10-01T19%3A51%3A25.074Z` | 51 |
| `/sprites  ?v=<its own>?v=2.3.3587` | 46 |
| `/sprites  ?v=2.3.3685` | 44 |
| `/ui  ?v=2.3.2324` | 34 |
| `/ui  ?v=2.3.3526` | 28 |
| `/sprites  ?v=2.3.2910` | 28 |
| `/sprites  ?v=<its own>?v=v2.3.3737` | 20 |
| `/sprites  ?v=<10 hex>?v=964` | 20 |
| `/icons  ?v=2.3.4222` | 19 |
| `/sprites  ?v=<its own>?v=<10 hex>` | 17 |
| `/sprites  ?v=2.3.3590` | 16 |
| `/sprites  ?v=2.3.5004` | 16 |
| `/sprites  ?v=1039` | 16 |
| `/sprites  ?v=2.3.26` | 16 |
| `/ui  ?v=2.3.6787` | 14 |
| `/sprites  ?v=<10 hex>?v=1103` | 12 |
| `/sprites  ?v=8` | 10 |
| `/sprites  ?v=<its own>?v=2026-10-18T02%3A43%3A02.602Z` | 10 |
| `/sprites  ?v=<its own>?v=2026-10-18T16%3A38%3A19.485Z` | 10 |
| `/ui  ?v=2.3.3481` | 7 |
| `/sprites  ?v=2.3.3776` | 6 |
| `/sprites  ?v=2.3.1875` | 6 |
| `/world/placed5  ?v=aa6af36e` | 6 |
| `/ui  ?v=2.3.3677` | 4 |
| `/ui  ?v=<its own>?v=<10 hex>` | 3 |
| `/icons  ?v=2.3.68` | 3 |
| `/world/dungeons  ?v=<its own>?v=2026-10-22T17%3A23%3A30.199Z` | 2 |
| `/sprites  ?v=2.3.1715` | 2 |
| `/sprites  ?v=v2.3.3737.f31b12902b6a3c76` | 2 |
| `/sprites  ?v=v2.3.3737.67be4ba5170f11f7` | 2 |
| `/sprites  ?v=v2.3.3737.7c703bde20ed3305` | 2 |
| `/sprites  ?v=v2.3.3737.68dae39d1d35aa87` | 2 |
| `/sprites  ?v=v2.3.3737.88af5dfc59e7a5d8` | 2 |
| `/sprites  ?v=v2.3.3737.7858c08c5bd03ad8` | 2 |
| `/sprites  ?v=v2.3.3737.c0d95c33f61fda56` | 2 |
| `/sprites  ?v=v2.3.3737.da29ac3f12088562` | 2 |
| `/sprites  ?v=v2.3.3737.2f7282ad2b98963e` | 2 |
| (228 more shapes) | |

## Requests for no file of the table

The build's own scripts and styles (`/assets/`, already named by Vite with their hash and kept a year), the page, the world's code under `/tools/` (the ground worker's modules), the server's `/api/`.

| folder | requests |
|---|---:|
| `/tools` | 40 |
| `/assets` | 29 |
| `/api` | 9 |
| `/` | 2 |

### Asked for, and not shipped

Requests for a file that is not in the build: the page's fallback (`index.html`) or a 404 answered. A cost on every load, outside this card (its status file's Found).

| folder | requests |
|---|---:|
| `/sprites/traits/facialhair/beard/*` | 18 |
| `/sprites/traits/eyewear/golden-monocle/*` | 7 |
| `/sprites/traits/eyestyle/sleepy/*` | 6 |
| `/sprites/traits/eyestyle/one-eye/*` | 6 |
| `/sprites/traits/eyestyle/demon/*` | 6 |
| `/sprites/traits/eyestyle/wtf/*` | 6 |
| `/sprites/traits/eyestyle/alien/*` | 6 |
| `/sprites/traits/eyewear/white-glass/*` | 4 |
| `/sprites/traits/eyewear/golden-glasses/*` | 4 |
| `/sprites/traits/eyewear/3d-glasses/*` | 3 |
| `/sprites/traits/eyewear/goggles/*` | 3 |
| `/sprites/traits/eyewear/laser-glasses/*` | 3 |
| `/sprites/traits/eyewear/thug-life/*` | 3 |

### Other sites

Not the game's files, not this card's (this box reaches no outside site, so they fail here).

| host | requests |
|---|---:|
| fonts.gstatic.com | 4 |
| fonts.googleapis.com | 2 |

Every request: `tools/qa/mp/out/keepcensus.json` (not in the repository; 3534 rows).
