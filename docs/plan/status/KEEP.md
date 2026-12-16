card: KEEP
branch: claude/keep-6-traits
prs: PR 1 (6740; #2385), PR 2 (6741; #2388), PR 3a (6742, sounds; #2389), PR 3b (6743, icons; #2392), PR 3c (6744, objects), part 6 (6745, traits; draft)
state: working

## Done

- 6740 the census; 6741 the build's stamps; 6742 `/sfx/*` kept; 6743 the
  icons through assetUrl (no block); 6744 `/world/objects/*` kept.
- Part 6 (6745), the traits: every trait loader in this card's files asks
  through assetUrl (TRAIT_VER out of the six colour catalogs, SPECIES_ART_VER,
  CAPE_ART_VER, the thumbnails' BUILD_INFO); '/sprites/traits/' in
  PAGE_FAMILIES; the page's table one string a folder (1924 files, 54.9 KB of
  script, 0.142 MB of heap in node: was 763 files, 33.8 KB, 0.163 MB);
  `/sprites/traits/cape/*` and `/sprites/traits/nft/*` kept; the census rows
  by sub-folder; the guard reads traitDir (a folder function) and a local
  door (`loadImg = (url) => loadTraitImg(assetUrl(url))`).

## Next

- `/sprites/traits/*`: two lines of BroTown.jsx (card LOAD's): `_thumbSrc`
  and `_thumbFallback` through assetUrl, no BUILD_INFO key; then the census's
  /sprites/traits row, and one block replaces cape's and nft's.
- The hats' hair masks (entityRenderer `_loadHairMaskDir`, TRAIT_VER): a
  server-test PR (loader-retries 5 gives its sandbox `assetUrl`, `_bustOn`)
  with the icons' (owner-icons 8g, bag-icons 2a, 5c, achievements 9a, 9f).
- The folders already at 0 (`/audio/*`, `/intro/*`, `/world/shapes/*` if 0):
  their blocks, the guard reading every address the code builds for them.
- Then the look families, species' looks, npc heads, `/ui`.

## Found

- traitThumbs.js warms `thumb.png`; the creator's tiles show `thumb-sw.png`
  (BroTown.jsx `_thumbSrc`): the warm-up asks for the fallback, not the tile.
- The census's "asked for, not shipped" under /sprites/traits (eyewear,
  eyestyle, the beard: facings that do not exist): a cost every load.

## Needs

- The orchestrator: BroTown.jsx's two thumbnail lines (card LOAD holds it).
- The orchestrator's call: a PR of server tests' text (since v2.3.6700 a
  merge whose only server files are under server/test/ does not deploy).
