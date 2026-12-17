card: KEEP
branch: claude/keep-8-headwear
prs: 6740 #2385, 6741 #2388, 6742 #2389, 6743 #2392, 6744, 6745 #2681, 6746 #2682, 6747 (draft)
state: ready

## Done

- 6740 census; 6741 build stamps; 6742 `/sfx/*`; 6743 icons via assetUrl;
  6744 `/world/objects/*`; 6745 traits via assetUrl, 8 kinds kept; 6746 the
  guard's holes (keep-sfx 8 block to code, 9 real assetUrl, 10 slash-less).
- 6747: a hat's hair mask asks through traitUrl.js hairMaskUrl (TRAIT_VER
  only for /sprites/player now); loader-retries 5 runs the real door (text
  only); ONE `/sprites/traits/*` block for the eight; guard FAMILIES one
  row, LEFT row struck, 8's break proof; census lane `notwins` (`?p256=0`,
  a clipping hat: the masks asked as their own files).

## Next

- (6748) icons' last hand requests: server tests' text (owner-icons 8g,
  bag-icons 2a and 5c, achievements 9a and 9f), then the `/icons/*` block.
- Then `/audio/*`, `/intro/*`, `/world/shapes/*`.
- Then the look families, species' looks, npc heads, `/ui`.

## Found

- traitThumbs.js warms `thumb.png`, the tiles show `thumb-sw.png`; 42 asks
  a load for unshipped /sprites/traits files; BUILD_INFO.version is stale.
- Studios (bro-test/app.js 37-43) ask kept files unversioned (listed).
- Guard NEXT JOBS (part 7 review, green on #2682; not mended): `immutable`
  in the `/*` block (OLD_BLOCKS' lines unread: the widest); an address
  `['', 'sprites', 'traits', ...].join('/')` in a new src/rendering file; a
  root const with no trailing slash (`'/sprites'` + template); `url(/sprites
  /traits/..)` set from JS and in src/styles/game.css; `<link rel=preload
  href=/sprites/traits/..>` in src/index.html; a bare ABSOLUTE kept address
  in bro-test/app.js (10 counts slash-less only); TOOLS_KNOWN, OLD_BLOCKS
  "never raise" by comment only; 9's plants match exact assetUrl.js lines.

## Needs

- The orchestrator's call: 6747's road (it changes loader-retries.test.mjs).
