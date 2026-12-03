# LIT part 8 (v2.3.6967): the portraits lit

The card: `docs/plan/cards/LIT.md`; parts 1 to 5's notes `LIT-1.md` to
`LIT-5.md`. The suite: `server/test/lit-portrait.test.mjs`; the phone test:
`tools/qa/mp/mp-litportrait.mjs` (lane `full`).

The owner, 2026-12-02, about 14:05 UTC, on an iPhone, the live site
(`docs/design/owner-2026-12-02-lit-bro/IMG_3501.png`): *"One issue: I don't
see lit 2d effect on my bro character yet and the lit effect also needs to
apply to the portraits."* This part is the PORTRAITS only; the bro in the
world is part 7's (`claude/lit-bro`).

Picture for the owner: `docs/shots/lit-portrait-owner.webp` (the owner's
look, a red monkey with a white afro and One Eye, flat on the left and lit on
the right, 5x).

**The owner's own look is lit** (LIT part 7's reading: One Eye and checked
shoes make the world's look program refuse his body, which is drawn from a
full-colour copy with no light). The portrait never uses the look program:
the light is put on the finished picture, whatever drew it. `mp-litportrait`
draws his look (a red monkey, a white afro, One Eye, checked shoes) as the
headshot and as the whole figure, flat and lit: both lit on the sun's side.

## What is lit

Every picture of a character made by the portrait compositor
(`src/rendering/characterPortrait.js drawCharacterPortrait`), lit ONCE on the
finished figure, so every caller gets it:

- the head beside the bars (`HudFrame.jsx`, `HudArt.jsx`, `HudBelow.jsx`,
  `CharacterHud.jsx`: all read `portraitStore`, which `BottomDashboard.jsx`
  fills with `portraitDataUrl(..., true)`), the Bro button (`NavRail.jsx`),
  the Bro window's face (`BroCard.jsx`), `HeroExpanded.jsx`, the level-up
  medallion (`LevelUpBurst.jsx`, `levelUpIcons.js`), the trade window's own
  face;
- the Bro window's figure (`CharacterView.jsx`, 3x on an iPhone: it IS a
  canvas of this compositor, not a Pixi view: checked);
- the creator (`NameModal.jsx`), the designers (`BodyInk.jsx`,
  `PlayerPaint.jsx`);
- other players: `friendPortraits.js`, `BoardRow.jsx`, `PlayerIcon.jsx`,
  `InspectPlayerPanel.jsx` (and `DashInspect.jsx`, `rankViews.jsx`, which
  show what those hand them), `CharacterPicker.jsx`, `AceFlipPanel.jsx`,
  `TradeWindowPanel.jsx`.

**Left flat** (not this compositor's):

- the Hemi Bro headshot (`hemiBust.js`, `?hemiface=1` only: off by default
  since v2.3.4049), its own 32 x 32 compositor;
- the old NFT picture a face falls back to (`S.myAvatar`) and the static
  placeholder before the first portrait is made;
- the townsfolk's dialogue heads (shipped pictures; not a player).

## How

- **The light is the world's, imported** (`litPortrait.js` imports `LIT` and
  `slope9` from `litShape.js`; never a copy: `lit-portrait.test` §2b fails a
  number of the light written in it): the sun `LIT.SUN` (from the upper
  left) at full weight, the bands `st = clamp(floor(d * BAND_K + 0.5), -2,
  1)`, x (1 + LIFT) lit, x (1 - SINK), x (1 - 2 SINK) shaded (`bandOf`, the
  program's `litShade` for the sun alone; §2c holds the program's text to
  the same rule), the slope with no staircase (`slope9`, part 5's). No moon,
  no lamp, no night tint, no glow (no flame on a character, LIT-5).
- **The shape is the bake's rule for a character** (`shape-bake.mjs
  lookShapeOf`: a quarter-circle rise from the edge, `RISE x R`, `R` the
  figure's widest held to 5..24; the art's own light and dark as grain,
  not on the brightest; a byte a 4 x 4 block), made at the moment from the
  finished figure's own silhouette, on a grid of the figure's ART pixels (a
  stand sheet's display texel: two of the body sheet's 256 frame, read off
  the transform the body is drawn with, so the zoom, the build and the
  device scale all land a band where the world's would). The numbers
  (`PORTRAIT_SHAPE`) and the distance and blur steps are the bake's, held
  equal by `lit-portrait.test` §1 (the bake is a node tool that reads
  files; the page cannot import it).
- **Nothing loaded, nothing kept**: no shape file (so nothing to preload),
  no canvas made (the compositor's own offscreen canvas is read and written
  back), no cache; the arrays go when the draw ends.
- **Five steps, each a piece of the compositor's slicing** (v2.3.5042's
  `_turn`: in play a frame is let in after a piece of 1 ms or more): the
  canvas read, the grid (a band of rows a piece: `portraitBandRows`, a 256
  portrait in one, the Bro window's 768 in nine), the shape (over the
  figure's box alone: §3f, the same bands as the whole grid), the colours
  (a band of rows a piece), the canvas written. Out of play (the creator,
  the login) one go, as the compositor already draws.
- **The switches**: `?lit=0` (with the world) and `?litportrait=0` (the
  portraits alone): not a pixel read or written, today's picture exactly
  (the phone test: `?litportrait=0`'s HUD head byte for byte `?lit=0`'s).
  Lit on every device, a computer and a software chip too: the canvas work
  asks nothing of the graphics chip.
- Probes: `window.__btLitPortrait()` (on, the draws, each step's worst ms in
  play and out, the last draw's cells in each band); QA only
  `window.__btLitPortraitAB(look, headshot)` (one look flat and lit).

## The ms (THE PAGE'S ONE THREAD)

`mp-litportrait` on the QA box (4 vCPUs, the world drawn in software, so
slower than an iPhone), an upright phone at 3x, the HUD head and then the Bro
window's 768 x 768 figure:

| | the read | the grid (a band) | the shape | the colours (a band) | the write |
|---|---|---|---|---|---|
| the Bro window's figure | 2.4 | 0.5 | 1.3 | 0.7 | 0.6 |
| the page's worst in play | 2.4 | 0.5 | 5.6 | 0.7 | 0.6 |
| again, on main with LIT 6 merged | 6.1 | 0.6 | 7.6 | 0.5 | 0.5 |

No step over 12 ms in play (the test's own check, both runs); the worst out
of play (behind the loading screen, one go) 10.5 and 14.9 ms. On numbers (node, this box): a
256 portrait 1.6 ms all five together, the 768 figure 5.3 ms. A ranks page of
portraits (each a 256 headshot, about 2 ms of light, a piece of its own) adds
no step longer than one portrait's. `tools/qa/mp/held-budget.mjs`: not
touched.

First cut, for the record: three steps of whole pictures read 17 and 33 ms
in play on this box (the shape over the whole grid, `Math.hypot` in the
cell loop); the bands of rows, the figure's box and a plain square root
brought them to the table above.

## Memory

No MB: nothing kept, no canvas, no texture, no file. A draw holds its
picture's pixels once more while it runs (a 256 portrait 256 KB, the Bro
window's figure 2.3 MB) and lets go at its end. `mp-membudget` not run here:
the PR's own check runs it.

## FLAGS

| what I did | the other option |
|---|---|
| The shape made at the moment from the finished figure's silhouette, by the bake's rule | The world's baked look shapes (`public/world/shapes/look/*.png`) mapped onto the portrait's layers: the portrait draws the 256 sheets and hi-res traits by anchors the look sheets do not share, the monkey's fur has no look shape, and the shapes would be a file to fetch and preload |
| One silhouette for the whole figure (hair, hat, fur, cape and weapon shaped with the body) | The world's split: the hair, hats and weapons by their own silhouettes (an edge where the afro meets the face). Would need the compositor to keep each layer's alpha apart |
| Lit on every device, a computer and a software chip included | Follow the world's `litOn()` (flat where the world's characters are still flat: a computer until part 6, a software chip) |
| The designers (BodyInk, PlayerPaint) and the creator lit too | Flat where a colour is chosen, so the swatch reads as the colour picked |
| The bake's numbers held equal by the suite (a copy in `litPortrait.js`, the suite fails on a drift) | Moved into one module both read: would edit `shape-bake.mjs`, which part 7 may re-tune |
| `?litportrait=0` its own off-ramp, plus `?lit=0` | Only `?lit=0` |

A flat afro on a lit head (the hair of colour 'default' has no look texture
in the world: `headLook.js`) is the WORLD's question, part 7's: in the
portrait the afro is lit with everything else.

## What is left

- The Hemi Bro headshot flat (off by default).
- If part 7 re-tunes the bake's numbers for a character (`LOOK_SHAPE`),
  `lit-portrait.test` §1a fails until `PORTRAIT_SHAPE` follows: one line.

## Part 26 (v2.3.7126, its own PR): the townsfolk's heads, and the faces' fallbacks

Asked by the orchestrator (part 70): this part's "Left flat" items 2 and 3.
The Hemi Bro headshot (item 1) is not touched: dormant, nobody has seen it
(`?hemiface=1`), the owner's question (TRAPS §305).

- **The townsfolk's heads, lit** (`src/rendering/litHead.js`, the windows'
  `LitHeadImg`, `src/ui/panels/useLitHead.js`): the head in every window where
  a townsperson talks (the dialogue, `NpcDialogue.jsx`; the shopkeeper's
  header; Ace's; the quest's done card) is lit by the portraits' light, the
  same functions (`litPortrait.js lightPortrait`). The heads are cards, the
  figure on a flat colour: the card's colour (its corner, joined to the edge)
  is read as see-through for the shape and never lit; the shape's cells are
  the art's own pixels, read from the picture (6 for the 32-pixel heads; the
  storekeeper's painting a 32nd of its width). Made when a window asks for
  it, in one go (the Mayor's: 7.7 and 9.7 ms on the QA box in two runs, 192
  px; under the page's 12 ms line), from the HTTP
  cache the loading screen warmed (`npcSprites.js`); kept as a blob address,
  six at most, the oldest let go. Until it is made the head is hidden (at
  most 0.4 s), never flat and then lit. Behind `?litportrait=0` (the
  portraits' own) and `?lit=0`. Suite: `server/test/lit-head.test.mjs`
  (every shipped head lighter on its upper left; its dodges D1 to D3 planted
  and seen red); the phone test: `mp-litportrait` step 6 (the lit page:
  his dialogue's head the lit picture, made once). Picture:
  `docs/shots/lit-heads-mayor.webp` (the file as `?litportrait=0` shows it,
  left; lit in the game, right). The `?lit=0` and `?litportrait=0` pages of
  the phone test did not enter the world in the harness's time on this box
  (the page froze about 175 s on its first world frames, then its idle
  logout): the off-ramp is held by the suite (§4a, §4b: nothing read while
  flat), not photographed.
- **The old NFT picture a face falls back to (`S.myAvatar`): left flat, not
  worth it.** Nothing sets it for a character made today: the NFT lookup
  (`BroTown.jsx lookupNftById`) is never called and the avatar picker's
  choice (`selectedAvatar`) is never set; only an old saved record carries
  one (`characterRecord.js`, `rec.look.avatar`). It shows only until the
  first portrait is drawn (`portraitStore.js portraitSrc`: the compositor's
  lit head wins the moment it exists), and it is a picture on another host
  (wsrv), whose pixels a page reads only with that host's leave. Lighting a
  flat NFT illustration for the instant before the lit portrait replaces it
  is work nobody sees.
- **The placeholder before the first portrait: flat on purpose.** It is the
  Hero window's Overview menu icon (`/icons/ui/hero/tab-overview.webp`, a
  generic knight beside a list), not his character: the menus' icons are
  not lit anywhere. Picture: `docs/shots/lit-heads-placeholder.webp`.
- **MB**: at most six lit heads kept as PNG blobs (about 30 KB each, 0.2 MB at
  most); a window's <img> decodes the one it shows, as it did the file.
  Nothing at load.
