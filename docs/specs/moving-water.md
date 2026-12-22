# The Wheel's water moves (v2.3.3019, v2.3.3021)

> Owner, 2026-10-04: *"Does the water move yet"*. Offered *"glints and slow
> lines of light drifting across the water; the white foam lapping in and out
> at the shore; a gentle drift down the rivers"*, all drawn in code:
> *"Yes"*.
>
> Then, on the first cut, on a phone: *"I don't see the water moving."*

Until now the Wheel's water was the owner's three still pictures (open sea,
shallows, fresh water), laid into the ground pieces like the grass
(WORLD-MAP-PIPELINE: *"Moving water ... is a later round: these are still
pictures"*). The pictures stay exactly as they are. The game now draws the
motion **over** them, on the GPU, and only where water is drawn.

## Sized for a phone

The first cut swayed the pictures about one game px and drew its foam, glints
and streaks one game px wide. On a phone a game px is under two device px,
about a tenth of a millimetre. A line that thin does not read, and a picture
moved that far does not look moved. In the sandbox it measured as motion
(8% of a coast's water px changed in 1.5 s), but the owner could not see it.

So everything is bigger:

- the **swell** moves the picture up to **3 game px**, at about 2 game px a
  second;
- every **line** is 2–3 picture px thick, and the surf's line nearly 4;
- a **sparkle** has a 3 x 3 px heart and arms that grow to 4 game px.

Everything but the swell is worked out a **picture px** at a time (half a game
px, the pictures' own pixel). So it is pixel art at the pictures' own grain,
about one device px a px on the owner's phone, and its edges do not crawl as
the view slides.

## The honeycomb taken out, and a web of light that moves (v2.3.3021)

> Owner, 2026-10-04: *"The water has a honeycomb pattern that needs to change
> to mimic water movement. Is that something I should get from chatGPT or you
> do it using code?"*

**Code, not ChatGPT.** The honeycomb is in the pictures themselves. ChatGPT
drew, into all three water pictures, the light the surface throws onto the
bottom (caustics): a web of light lines round rounded cells. Real light like
that never holds still, and held still it reads as a honeycomb (a pool's
tiled floor), however the picture under it sways. No picture can move, so a
new picture from ChatGPT would have the same trouble. So the game does it in
two steps:

1. **The web comes out of the pictures** (`calmWater`, ground.js CALM WATER),
   in the game's ground worker, once a picture:
   - worked out at half size (2 x 2 px to one): the lines are 4 px wide and more;
   - the web is what is lighter than the water round it: a grey *opening* of
     the picture's lightness (the darkest within `CALM_R` 5 half px, then the
     lightest of those) keeps every light shape wider than that square and
     loses the thin lines; a half px more than `CALM_T` 5 levels lighter than
     its opening is web, and so is every half px touching one (a line's glow);
   - each web px is filled from the water round it: the colours of the half px
     that are not web, smoothed (three box sums of `CALM_BOX` 3 half px, about
     a 7 px Gaussian, in whole numbers), divided by how much of the smoothing
     found water that is not web, then put on the nearest colour the picture
     itself uses outside its web. The cells, the darker depths and the
     picture's own colours stay; nothing new is invented;
   - every step wraps round the tile's edges, so a picture seamless before is
     seamless after.
   - Only where the water is drawn moving: the game tells the worker
     (`moving` on init, from `setWheelWaterMoves`: WebGL2 and not `?nowaves`).
     `?nowaves`, or a phone without WebGL2, keeps the pictures as made.
   - The Ground Studio still shows the pictures as made: the calm is the game's.
2. **The shader draws its own web, moving** (wheelWater.js CAUSTICS):
   - round cells that swell, shrink and re-form: each cell's point circles on
     its own clock, and the line is where the nearest point's distance over
     the next nearest's is near 1. Its lines of equal value round a point are
     circles (Apollonius), so the cells come out round, like the pictures',
     not the straight-sided cells of the usual cellular noise (F2 - F1),
     which would be a honeycomb again;
   - the lines bent by a slow warp and a quicker wobble, so they curve;
   - stretches of web fading out and back as a slow noise drifts over them,
     so it is never a whole honeycomb at once;
   - one size of cell everywhere (42 game px), so the web runs on unbroken where
     the shallows meet the sea;
   - brightest in the shallows, a little less on fresh water, on the open sea
     faint and in pieces (a whole web out there read as cracked glass), and
     none on a running river (its streaks and flecks);
   - two shades a picture px, as the pictures drew theirs: a line and its glow,
     in a pale cyan-white.
   - `?caustics=k` sets its brightness (0 to 2, 1 by default; 0 leaves the
     water calm with no web), `window.__btWaves.caustics(k)` live.

**Cost.** About 140 ms a picture in Node and 400 ms in this sandbox's busy
Chromium worker. Off the main thread, once a session, when the first piece
with that water is laid (four pictures in all). On the GPU the web is a 3 x 3
cell search per water px, the cost of a few more texture reads.

### Worked out only where it shows (v2.3.3448)

The owner, 2026-10-18: *"iterate on what best improves framerate without loss
of quality (or negligible loss) for phone gameplay (iPhone, android)"*.

The web fades in and out in big stretches as a slow noise drifts over it
(`brk`, the shader's "stretches of web fading out and back"). Where it is faded
right out -- `brk` exactly 0, which `smoothstep` gives below its lower edge --
the web was still worked out and then mixed in at 0:

- the bend (two value noises), the wobble (two more) and the nine-cell search,
  by a count of the program's operations about 590 of the ~860 an open-sea px
  costs (an estimate: the chip's own costs per operation differ);
- on about **47% of the open sea** at any moment, and **20% of the shallows and
  fresh water** (the noise sampled over 400,000 points and moments: below
  0.48 on the sea, 0.30 elsewhere).

They are skipped now (`if (brk > 0.0)`). Mixing in 0 leaves a colour exactly as
it is, so **the picture is the same to the bit**. The faded stretches are some
50 game px across (the noise's cell, 42 / 0.9), so a phone's chip skips them
a whole group of pixels at a time -- about a third of the open sea's water work
on average.

- `?webskip=0` in the address is the program as it was;
  `window.__btWaves.webAll(on)` switches every quad drawn, live.
- **Only a phone shows the saving.** This test box draws in software, which
  works out every branch of a program for every pixel, taken or not. The Speed
  test's "still water" step is the moving water's whole cost on a phone.
- `mp-wheelwaves` 4b draws the coast at three moments both ways and wants 0
  px apart, with the web in the picture (its brightness at 0 changes it).

## What you see

| Where | What moves |
|---|---|
| Sea, shallows, ponds, lakes, oases | **Caustics** (v2.3.3021): a web of light that moves and re-forms, round cells swelling and shrinking, stretches of it fading out and back. In place of the still web the pictures had (taken out of them). |
| All water | **Swell**: the picture itself sways and stretches as swells pass under it. Each water px is drawn from up to 3 game px away, along three waves of different length crossing different ways, with a slow noise bending their fronts so they never line up into a grid. The offset never reaches the shore (0.9 of the way at most), so no sand is pulled into the water. |
| All water | **Sparkles**: here and there a star of light flashes and goes. |
| Sea, shallows, still fresh water | **Crests**: short bowed lines of light come up, stretch, drift a few px downwind and go, in staggered rows, each in its own time. |
| The sea's coasts | **Surf**: a line of foam rides in from about 9 game px out, quicker as it comes, with a wash of thin foam behind it. It lands; the shore's foam flares and lets go; a thinner line draws back out as the next comes in. Each stretch of coast gets its wave in its own turn, never all at once, and each wave's line is broken into different lengths. |
| River and pond banks | A shaded waterline and a smaller, broken lap against the bank. |
| The Sweetwater River | Short glints and broad reflections travel downstream with the refraction. They fade at the banks and the river mouth. |
| Ponds, lakes, oases | **Rings**: now and then a ring opens where something rose, with a second after it. |
| The open sea | **Whitecaps**: a short dash of white now and then, carried a few px downwind. |

## How it works

### Freshwater and the Sweetwater current (v2.3.7129)

The moving-water ground worker draws the freshwater tile all the way to
the bank. This removes the continuous white outline under the animated
foam. Sea coasts and pictures made without a water field keep their old
rim. No material IDs, walk cells or field channels change.

In the existing water program, reduce the bed's colour saturation by 18%
at full strength, warm the shelf slightly and shade the last four game px.
Surface reflections and foam are added afterwards. The shader uses the
same two overlapping 2.4-second phases for refraction and glints. Only the
offset from a glint's cell centre turns with the river. Turning an absolute
world position made even a one-byte change of direction break the glint
into speckles. Each phase recentres while fully faded out. No new texture
reads, layers or per-frame objects are needed.

Check the Mill Bridge comparison in `tools/world/test-world-core.mjs` and
the river and caustics cases in `tools/guards/render-hotpaths.test.mjs`.
At both Commons crossings, hold a frame with `__btWaves.hold(41.5)`,
advance by 0.35 s and return to the same time. The water should change
within its existing mask and reproduce the first frame exactly.

### The water field (the ground worker)

The ground worker lays a small **field** with every piece that has water
(`public/tools/world/core/ground.js`, WATER THAT MOVES; asked for with
`composeGround(..., { waterField: { rivers } })`, which only the game's worker
does). It is one texel per art px (1.5 game px), the piece's apron included:
134 x 134 texels, RGBA8.

| Channel | Meaning |
|---|---|
| R | Distance from the texel's middle to the nearest px that is **not water, as drawn** (land, a bridge deck, a rock), in output px x `WF_DIST` (12), up to `WF_CAP` (20 output px = 10 game px). 0 on land. |
| G | Which water the picture there is, as `waterLook` picks it: `WF_KIND` fresh 85, shallows 170, sea 255. On land within `WF_SPREAD` (3) texels of water, the water's kind, so the GPU's smoothing never reads a coast as some other water. |
| B, A | Which way and how fast a river runs there, 128 = still. Along the plan's river line from source to mouth (`waterRivers`, from the blueprint's routes), on fresh water within the river's half-width + `WF_BANK` (18 art px). Fastest mid-channel and upstream, dying away over its last `WF_MOUTH` (160) art px. |

- The distance is **exact**: a Euclidean distance transform (Felzenszwalb and
  Huttenlocher) over the area composeGround already works out, whose margin
  (21 output px) is wider than the cap. Down each column it is two plain
  scans; the full transform runs only along the rows the texels lie on.
- Everything is a function of position, so two pieces laid apart agree on
  every texel they share (test-world-core checks the seams).
- A piece with no water has no field (`null`). A piece of open sea with no
  shore within reach is `uniform` (four numbers, no texels), and the game
  gives all such pieces one shared 1 x 1 texture.
- `?nowaves` in the address: the worker lays no fields at all (`wavesOn`).
- Cost: about 3–6 ms more per coast piece in Node (54.3 to 56.9 ms, the
  quickest of five), nothing on pieces without water.

### The apron is 3 art px

Every ground piece is laid a little past its edges (its **apron**), so the
GPU's smoothing reads the true neighbour at a join. It was 1 art px (1.5 game
px). The swell reads the picture up to 4 game px away, and at a piece's edge
that is the apron: with 1 it would read past the picture's edge. So
`APRON` in `ground-worker.js` is 3 (4.5 game px). That is about 6% more ground
laid and kept per piece. test-world-core checks that the worker's apron holds
the shader's cap.

### The shader (the game)

`src/rendering/wheelWater.js`, `WheelWater`, owned by `WheelGround`:

- One quad per piece that has water, over exactly that piece, in its own
  container above every piece (`wheelGround.js` puts the pieces in
  `pieceRoot` so pieces laid later still draw under it).
- The quad's shader reads two textures through **one** set of texture
  coordinates: the field (a texel per art px) and the piece's own picture
  (three px per art px). Both carry the piece's apron, so 134 texels lie
  exactly over 402 px.
- Its output is the piece's own colours, moved and lit, premultiplied, at
  the alpha of "how much this is water" (from R). Land under the quad costs
  one texture read.
- The light is added and the foam is laid over, in one colour.
- One clock and one strength (`uTime`, `uStrength`) for every piece, in a
  shared uniform group. The clock wraps every two hours.
- `highp` throughout: world positions run to 174,336 game px,
  beyond the range of a half float.
- **WebGL2 only.** The game asks for WebGL, and every iPhone since iOS 15
  gives version 2. On anything else the water stays still, as before.
- The program is built **behind the Wheel's loading screen**
  (`prewarmWheelWater`, called from `worldTrial.js` `preloadWheel`). A WebGL
  program is compiled the first time it is drawn (the v2.3.2904 lesson,
  glint.js), so one small quad is drawn there. It checks the program linked;
  a device where it does not keeps still water.
- A piece laid again (a picture that came late) gets its quad again, with
  the new picture, before the old one is freed. A piece freed frees its quad
  and its field (the ZONE-ASSET rule).
- Memory: 70 KB of GPU texture per piece with a field, about 1–3 MB for the
  pieces standing. The picture it moves is the piece's own, already there.

### Switches and probes

- `?nowaves`: still water (no fields, no quads).
- `?waves=k`: the motion k times as strong, 0.25 to 3 (1 by default). It is
  for trying it bolder or calmer on a phone, where there is no console.
- The trial readout (`?trialhud`, or any `?trial=`) has a **water** line:
  "moving · 24 pieces", or "still" and why (switched off, no WebGL2 here, did
  not build here). A phone screenshot of it says whether the motion runs.
- `window.__btWaves.off()` / `.on()`: hides and shows the motion live.
- `window.__btWaves.strength(k)`: 0 draws the pictures still, through the
  same quads (for before/after pictures of one moment).
- `window.__btWaves.hold(sec)`: holds the clock at a moment (pictures, GIFs);
  `hold(null)` lets it run.
- `window.__btWaves.probe()`: quads, fields, shared open-sea quads, how many
  carry a flow, field bytes, whether the program built.
- `window.__btWaves.extract(x, y, w, h, res)`: the water layer drawn alone
  over a world rectangle, as RGBA px (mp-wheelwaves checks where it draws and
  that it moves with it, free of everything else on screen that moves).

## Tests

- **test-world-core** "the water moves (v2.3.3019)", 14 checks:
  - the river lines;
  - `?nowaves`;
  - only when asked, with the sea coast identical to the last px;
  - the field's shape and range;
  - the distance exact against a brute-force search (4,360 texels, 0 wrong);
  - the kind matching the picture laid (5,617, 0 wrong) and carried onto
    the land beside it;
  - no seams between pieces laid apart (every shared texel of the 3 art px
    apron);
  - the freshwater tile replaces only the baked foam at Mill Bridge;
  - the Sweetwater flowing down its own line (5,659 texels, all of them);
  - a pool far from the river lying still;
  - no field without water, and the open sea as four numbers;
  - the cost;
  - the shader decoding the field exactly as ground.js writes it;
  - the swell's reach held by the worker's apron.
- **test-world-core** "the water's frozen web of light taken out (v2.3.3021)",
  7 checks, on the game's own four water pictures:
  - the web found in each: 38% (sea), 71% (shallows), 58% and 60% (fresh);
  - taken out: the lightest 3% of each picture 117 -> 74, 229 -> 168,
    181 -> 139, 183 -> 142, the middle unmoved;
  - every px changed takes a colour the picture uses outside its web;
  - seamless: the calm of a shifted picture is the calm shifted, 0 px differ;
  - quick enough (under 600 ms a picture in Node);
  - the worker calms only when told `moving`;
  - the two moving bands respond to the caustics control outside rivers.
- **Historical mp-wheelwaves measurements** (phone viewport, real worker):
  - the program built behind the loading screen, and linked (WebGL2);
  - at a coast, 24 quads: 15 with a field of their own, 9 of open sea
    sharing one (1.0 MB of fields), and the readout saying "water moving";
  - the water layer drawn **alone** over the view (`__btWaves.extract`):
    every px it draws lies on drawn water or at its edge (of about 55,000,
    none elsewhere);
  - it moves: of the water's px, 30% change by more than 10 levels in 1.5 s
    at a coast and 63% on the river in 1.2 s (the first cut: 8% and 43%),
    against none with its strength at 0;
  - a frame at the coast in the sandbox's software WebGL: 316 ms with the
    motion, 275 without. That says nothing about a phone's GPU, only that
    the effect is not a cliff;
  - the river carrying a flow on 18 pieces, and nothing drawn off its water;
  - every field let go back in town;
  - v2.3.3021: the water pictures laid at the coast calmed in the worker (4),
    the moving web drawn at its standard brightness; with the calm pictures
    20.7% of the coast's water px change in 1.5 s (30.8% before: less of the
    picture to sway, the web moving instead);
  - `?nowaves` still: no fields laid, nothing drawn, the pictures as made
    (none calmed), and the readout saying so;
  - no page errors;
  - GIFs of the coast and the river in `tools/qa/mp/out/`.

## v2.3.6963: the swell lit (card LIT, PR 4)

The owner, 2026-12-02: *"I want to convert my entire game to higher graphics
using "lit 2d""*. The swell's sway is the slope of a height (three waves
`H = -sum (A / k) cos(phase)` sway the picture by `grad H`; a river's noise
likewise), so the water is lit with no new reading: that slope times
`LIT.WATER_TILT` (0.2), turned by the sun, the moon and the lamps exactly as
the world's things are (`litShape.js litShade`: the same bands and uniforms).
The swells' faces toward the sun step a band lighter, their backs a band
darker, moving with them; the glints, crests and foam are laid after it and
stay bright. Calm water (`amp` 0: the self-test's strength 0, `?nowaves`, the
lanes' still water) is exactly as before.

- Lit copies of the four programs (`bt-wheel-water-lit`, `-all-lit`,
  `-pal-lit`, `-pal-all-lit`), built INSTEAD of the flat ones while the lit
  programs draw (`litOn`, latched at the first build); `?lit=0` builds
  today's text. The flat text has no version (Pixi builds it as GLSL ES
  1.00); the lit copy is 3.00, as the palette twin always was.
- One that does not link, or a splice that missed its line, is built flat
  again once (`__btWaves.probe().litFallback`, `litWhy`), never still water
  for the light's sake.
- Checks: `server/test/lit-ground.test.mjs` §5; `mp-litlook` `ground`.
