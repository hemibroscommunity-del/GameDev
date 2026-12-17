card: KEEP
branch: claude/keep-6-traits
prs: 6740 #2385, 6741 #2388, 6742 #2389, 6743 #2392, 6744 (objects), 6745 (traits; draft)
state: ready

## Done

- 6740 the census; 6741 the build's stamps; 6742 `/sfx/*` kept; 6743 the
  icons through assetUrl (no block); 6744 `/world/objects/*` kept.
- 6745, the traits: every trait loader asks through assetUrl (TRAIT_VER out
  of the six colour catalogs, SPECIES_ART_VER, CAPE_ART_VER, BUILD_INFO on
  the thumbnails; BroTown.jsx's `_thumbSrc` and `_thumbFallback` by the
  orchestrator's leave); the page's table one string a folder (1924 files,
  54.9 KB of script, 0.142 MB of heap in node; it was 763, 33.8 KB, 0.163);
  `/sprites/traits/<kind>/*` kept for all eight kinds but headwear.

## Next

- `/sprites/traits/headwear/*`, then ONE `/sprites/traits/*` block for the
  eight: the hats' hair masks (entityRenderer `_loadHairMaskDir`, TRAIT_VER)
  wait on a server-test PR (loader-retries 5 gives its sandbox `assetUrl`,
  `_bustOn`), with the icons' (owner-icons 8g, bag-icons 2a, 5c,
  achievements 9a, 9f) and the `/icons/*` block.
- The folders already at 0 (`/audio/*`, `/intro/*`, `/world/shapes/*` if 0):
  their blocks, the guard reading every address the code builds for them.
- Then the look families, species' looks, npc heads, `/ui`.

## Found

- traitThumbs.js warms `thumb.png`; the creator's tiles show `thumb-sw.png`
  (BroTown.jsx `_thumbSrc`): the warm-up asks for the fallback, not the tile.
- Asked for and not shipped under /sprites/traits, every load: 42 (facings
  a piece lacks: the beard, eye styles, the gold eyewear).
- BUILD_INFO.version is package.json's 2.3.2324, not the build's: a key on
  it never moves (cc-tile.png in BroTown.jsx, the welcome's cc pictures).

## Needs

- The orchestrator's call: the server-test PR above (since v2.3.6700 a
  merge whose only server files are under server/test/ does not deploy).
