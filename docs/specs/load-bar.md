# The loading bar tells the truth (v2.3.7220, card LDB PR 1)

> The owner, 2026-12-08: *"Also loading screen appears to freeze when first
> booting up the game as it loads. Make it loading bar only coincide with
> loading progress and include numbers if you can of how much is left to
> download and percentage done"*.

## Why it looked frozen

The loading screen is the owner's beach clip (`public/intro/`), played by
`src/ui/IntroVideo.jsx`. Since v2.3.1220 the clip carried its own "LOADING..."
caption and a segmented bar painted into its frames, and since v2.3.1347 it
played once and held its last frame, the bar full. So the bar filled in the
clip's six seconds whatever the game was doing, then stood full and still
while the real gates (the pictures and bakes, the world, the server) were
still open: on the owner's iPhone (card LOAD, 2026-11-26) the screen was up
21.3 s.

## What it is now

- **The clip** is the same beach with its caption and bar painted out
  (`public/intro/loading-ashore.mp4` and its poster; the owner's original
  is kept as `loading-ashore-baked.mp4` and `-baked-poster.webp` for the
  switch). Painted out offline with ffmpeg, then re-encoded the same size,
  muted, H.264 yuv420p, faststart (571 KB, was 627 KB):

  ```
  delogo=x=206:y=658:w=192:h=62          the caption and bar's box, filled from its edges
  crop=236:104:184:636, gblur=sigma=9    that patch, blurred (delogo leaves streaks)
  alphamerge with a white 192x60 box,    laid back with feathered edges: no seam
    gblur=sigma=7 (the mask)
  libx264 -preset veryslow -crf 22 -pix_fmt yuv420p -profile:v high -movflags +faststart -an
  poster: the new clip's first frame, libwebp -quality 80
  ```

  The patch reads as a soft dark blur of the sand's corner, under the bar
  the page draws, so the fallback (a panel over the box) was not needed.
  With nothing in it filling any more, the clip loops again.
- **The bar** is drawn by the page in the clip's own place and look (the
  cream pixel lettering in Press Start 2P, which index.html already loads, the brass frame, sixteen segments: `game.css` `.bt-ldb*`).
  Its box is the clip's 400x736 frame contained in the video's box, by
  style alone (a size container and `cqw` units): no layout read, no
  script. The percentage is in the bar; under it "12.4 of 18.0 MB ·
  5.6 MB left"; above it what it is doing: LOADING..., then, once nothing
  is left to download, PREPARING YOUR BRO..., ENTERING BROTOWN...,
  CONNECTING TO BROTOWN... (the server's own longer words still show under
  the clip, as before, v2.3.2439).
- **The fill is a transform** (the dark cover shrunk from the right), the
  words text nodes written only when they read differently; one draw a frame
  at most, and only after a change.

Pictures (the test box, an iPhone's 390x844 at deviceScaleFactor 2, `mp-loadbar`):
`load-bar/loadbar-midway.png` (the bar, 82%, preparing the bro) and
`load-bar/loadbar-today.png` (`?loadbar=0`, the baked clip, for comparison).

## What the percentage counts (`src/game/loadBar.js`)

One rule module, no imports, no clock (`server/test/load-bar.test.mjs`):

- **The downloads, four fifths**, weighted by bytes: every file the screen
  asks for, its size known when it is asked (the sizes table, below), done
  when it arrives. A file the phone already keeps (the year-long cache of
  card KEEP, or a 304) is done at once and never "left to download".
- **The steps after them, the last fifth**, a fixed slice each: the bro's
  chain (`_preStep`: `loads`, `masks`, `upload`, `gear`, `done`), the world,
  the server's answer. The spare armour sets (`alt`) bake after the screen
  by default (`?sparelater`) and are not the screen's.
- **Never backwards.** A file added late re-spreads what is left of the bar
  over what is left to download (an anchor re-set at each change of the
  bytes asked). Until the downloads' gates (`loads`, the world) have opened,
  a burst may fill only 85% of what is left of the download share, so a
  quick first burst cannot fill it and leave the rest standing still.
- **Never 100 early.** 99 at most until the screen lifts; 100 as it does.
- **A file never reported** (a picture the page already held in memory) is
  let go at the downloads' gate (`settle`): it stops being "left". If it
  arrives after all it counts as come.

## Which files: one helper (`src/rendering/loadWatch.js`)

No loader keeps a second list of files:

- **Asked**: while the screen is up, an `<img>`'s `src` notes the address as
  it is set (Pixi's own loader is an `<img>` here: `preferCreateImageBitmap`
  off, `pixiRenderer.js`), and is put back as the screen lifts. A file the
  page **fetches** (a sheet's JSON, a sound) is not wrapped: the action door
  keeps `fetch` the page's own (`tools/guards/action-door.test.mjs`), so such
  a file counts when it arrives, on both sides at once: never "left", only
  "come".
- **Arrived**: the browser's own record of each finished request (a
  `PerformanceObserver` of resource entries, made when the module is first
  read): its body's bytes, and whether it came from the cache
  (`transferSize` under its body). An address that arrived before the screen
  came up (the welcome screen's own warm) is kept when asked.
- **Not counted**: the clip itself (`/intro/`), other sites, `data:` and
  `blob:`, and requests made inside the page's workers (the colour-number
  sheets, `png8Worker.js`; the bakes): a worker's requests are its own and
  the page never sees them. A later card could have the workers report theirs.

## The sizes table

The build (`tools/assets/keepVersions.mjs`, `keep-load-sizes`; the table is
`versions.mjs` `sizeTable`) writes every shipped file's bytes on disk, the
sprite bot's twins included, into one JSON file in `/assets/` (its name its
hash: kept a year), and `src/game/loadSizes.js` becomes its address. 3,740
files, **170 KB of JSON, 30 KB over the wire** (compressed): more than the
card's "a few KB", because the bar has to know the size of whichever of the
game's files the screen asks for. It is fetched when the screen comes up and
let go when it lifts (a `Map` for the screen's length only). In `npm run dev`
and in node there is none, and a file is guessed at the screen's mean size
(17 KB) until it arrives.

## Nothing held after the lift

`stopLoadWatch` (as the screen lifts) puts the `<img>` door back, lets go of
the bar, the sizes and the addresses seen, and disconnects the observer. A
road in with no loading screen (a resume) stops it when the world is in
(`whenMarked('world')`). The QA log (`window.__btLoadBar.log`) is 400 small
entries at most.

## The switch

`?loadbar=0`: the clip with its baked bar, as before (played once and held);
nothing is counted, no bar drawn by the page.

## Checks

- `server/test/load-bar.test.mjs`: no clock (30 s of clock with nothing
  arriving reads the same); never 100 before the world or the server, and
  100 only at the lift; never backwards (a late burst, a larger real size, a
  gate, forty random runs); a kept file is never left, a second visit shows
  nothing to download; no timer in the screen's files calls the bar (off the
  syntax tree, with its plant); the words; the wiring.
- `node tools/qa/mp/run.mjs loadbar`: a first visit (the bar drawn, only
  rising, 100 once at the lift, the MB left falling to 0, a picture mid-way
  at deviceScaleFactor 2), the clip's frames read at the bar's box (no brass;
  the baked clip's read high), a second visit in the same browser through a
  door that keeps what the real host keeps (almost nothing downloaded),
  `?loadbar=0` (the baked clip, no page bar, a picture), a broken clip (the
  bar still drawn, the screen held until the pictures or its 20 s limit).
  `BT_LB_HOLDS=1` profiles the first visit and lists the holds over 12 ms.

## Measured on the test box (2026-12-08)

The first visit: 18.0 MB came over the line (0.3 MB more from the warm
before the screen); the most ever left at once 8.7 MB. The second visit in
the same browser: 0.7 MB came over the line, 14.4 MB from the keep. On the
owner's iPhone: not yet measured.

## The holds while the screen is up (card item 4)

Profiled on the test box (`QA_DIST=dist-prof BT_LB_HOLDS=1 node tools/qa/mp/run.mjs
loadbar`, an unminified build; 2026-12-08, a first visit, the screen up 165.6 s on
this slow box): **71 holds over 12 ms, 4.8 s in all**; the page's thread was free
for the rest, so the bar painted throughout. The longest, with their causes:

| hold | when (s into the screen) | what ran | what becomes of it |
|---|---|---|---|
| 1324 ms, 475 ms, 214 ms, 190 ms | 4.6, 1.2, 162.9, 161.1 | Pixi compiling a shader program at a draw (`generateProgram` < `_setProgram` < the batcher's `start`): the world's first frames drawn behind the screen | this box draws in software, where a compile is slow; on a phone it is the graphics driver's. A later card: compile the programs once at the door (the warm step already does it for four: `prewarmDmgFontPipe`, `warmSheenBatch`, `warmFillBatch`, `prewarmGlintPipe`) |
| 143, 141, 134, 117, 95, 88, 84, 63, 58, 45 ms | 156 to 161 | the bro's body sheets baked ON THE PAGE (`playerSkins.js _buildBodySheetPage` < `bakeBodyFull` < `recolorBodyToCanvas`, `getImageData`), one sheet a task | each sheet is its own task already (the image's load), so the bar paints between them: no yield to add in `_preStep`'s chain. Each bake over 12 ms is work a worker can do (`bodyBakeWorker.js` runs the same `bakeBodyFull`): a later card, to find why these took the page's road |
| 124 ms | 1.7 | the game's frame (`gameLoop` < `renderFrame` < updates, `measureText`) | the world's first frame, behind the screen |
| 114 ms | 0.0 | the guide arrow's first tick reading a style (`startGuideArrow` < `getPropertyValue`) as the screen mounted | a later card (a layout read in a React effect at the screen's start) |
| 64, 59, 46 ms | 156 to 157 | the shirt's sheet composed (`composeShirt`, `getImageData`), a look's sheet unpacked (`buildSheet`, `unpackNumbers`) | page work on pixels: the palette or a worker, a later card |
| 64, 42 ms | 4.1, 4.2 | the stand-in body strips (`EffectsRenderer._bakeBodyStrip`) | as above |
| 47 ms | 163.8 | the minimap's rebuild on the zone change (`rebuild` < `onZoneChange`) | as the screen lifts |
| 47 ms | 0.6 | a tool's key mask (`loadSheet` < `bakeDisplayCanvas`) | page work on pixels |

The chain's steps after the downloads were quick here (`loads` to `done`: 141 ms,
the broken-clip run).

**The minutes-long wait on the session boxes, found.** The list above counted only
holds with JavaScript in them. A second profile counting the profiler's
`(program)` time (native code, no script on the stack) found the rest: from 6.2 s
to 156 s ONE unbroken native wait of 149.8 s, while Chrome's GPU process (the
software renderer, SwiftShader) ran at 103 to 143% CPU the whole time and the
page's own process, the worker and the servers stood near idle. Requests begun
just before it (crowns.json, png8Worker.js, /api/arena/status) completed only
after it; nothing waited on an outside host. So the page's thread is blocked at a
sync point with the GPU process, busy for two and a half minutes: **the session
boxes' GPU-process stall, not the game** (GitHub's runners pass the same
scenarios). Not the one sprite program: this box already draws with the three
(`paletteTex.js` `oneBatchChoice`). What in SwiftShader (a heavy upload, or the
box's CPU) is the orchestrator's later card. The whole list: `tools/qa/mp/out/loadbar-holds.json` (not
kept in the repository). The throttled lane (`BT_QA_CPU_THROTTLE`) was not run in
this PR.
