# LIT part 7 (v2.3.6966): the owner's bro lit

The card: `docs/plan/cards/LIT.md` (PR 7); parts 1 to 5's notes `LIT-1.md`
to `LIT-5.md` (the characters: `LIT-3.md`). The suite:
`server/test/lit-bro.test.mjs`; the pictures: `mp-litlook` (`bro` now asks
what the bro on screen is drawn with; `bro-look` and `bro-look-off` wear the
owner's look).

The owner, 2026-12-02, about 14:05 UTC, on the iPhone, the live site, with a
screenshot: *"One issue: I don't see lit 2d effect on my bro character yet
and the lit effect also needs to apply to the portraits"*. The portraits are
LIT part 8's. This part is the bro in the world.

Picture for the owner: `docs/shots/lit-bro-owner-look.webp` (his bro, three
crops of the same place: flat with `?lit=0`; main's lit, which drew his body
exactly as flat; this part's lit, the torso, arms and jeans lighter on the
left and darker on the right).

## The cause

**His look, not the light's strength.** The owner's bro wears the **One
Eye** style and **checked boots** (a red monkey, a white afro, no shirt,
blue jeans). The shared colour numbers refuse both
(`playerSkins.js getLookBodyFrame`): an eye style's erase samples the face
round each eye (`eyeBlankFor`), and a pattern is stamped on a mask measured
from the art (`bodyArtSeg`). Either one alone sends the WHOLE body to the
full-colour copy baked for his look, which Pixi's flat program draws. The
light never reaches it. LIT-3 named this gap ("the few looks the look
program still refuses... a look with a drawing, an eye style that erases");
his look is in it. Seen on the box with his look (`__btSelfSprites`): the
body a `blob:` picture (the copy), the afro `bt-look:heads/hair-afro` (lit:
white barely brightens, so only its shaded side shows), the monkey's face
piece and the eye style `blob:` copies.

Checked and clean, so not the cause: (a) the strength. With a look the
numbers draw, a white tee showed its shaded side on the box. (c) a
fallback: `__btLit()` on, no link or self-test fallback; `__btLookPalette()`
lit, `litFallback` null. (d) an old build: not needed, as (b) explains the
picture.

## The mend

- **While the LIT look program draws** (`lookPalette.js lookLitDrawing`:
  the sheets made for it, latched), a body the numbers refuse only for an
  eye style or a drawing is drawn **from the numbers** (lit, as every other
  look's), and **only what the drawings change** is laid over it.
- **The drawings alone** (`bodyRecolor.js recolorBodyToCanvas`
  `marksOnly`): the same bake, which keeps the picture as the retint left it
  (the retint never reads the drawings), paints the eyes on that kept copy
  as the numbers paint them, stamps the drawings and the eye's erase, then
  makes every pixel they left the same clear (`marksOfDiff`). Its own sheet
  (`MARKS_SEG` `/mk` in the key: `bodySheetKey`), baked by the same worker
  or page as the copy, never cut to one blob a frame (the jog northeast's
  `stripDetachedComponents` would drop a boot's checks). No solid tool:
  the numbers draw it.
- **Laid over the body** by a second sprite on the residue's rule
  (`entityRenderer.js _placeLookMarks`: `_placeLookResidue` with its own
  slot): the body's place, scale and flags, drawn only over the frame it
  belongs to. One sprite made once a player, nothing structural a frame.
- **Where**: the local bro, bare (`_localLookMarks`: under chest or leg
  armour the masked frames read the full copy, as before), not fishing,
  not in a baked shirt, not the south block. While its sheet bakes: the old
  path, as before.
- **Behind the loading screen** (`preloadBodyAll`): once the renderer has
  said lit or flat and the numbers are in, each pose's drawings' sheet
  INSTEAD of its full copy; flat (`?lit=0`, a computer, a software chip) or
  a pose the numbers do not draw: the copy, as before.
- **`?lit=0`**: never asked: the copy, nothing laid over it, today's
  picture (`bro-look-off`: no look sheet for the body, no `_lookMarks`, no
  drawings' sheet).

Probe: `window.__btLookMarks()`: how often the drawings were laid over the
numbers and why not (`notWanted`, `baking`, `noBody`), the drawings' sheets,
their MB and every copy's MB.

## Measured (the box, `mp-litlook`, an upright iPhone, `?lit=1`)

- `bro-look`: the body `bt-look:stand-south` with `_lookMarks` over it; 77
  frames drawn so (4 while the sheet baked at the start: the old path).
  The bro's box, lit against the same instant unlit: 40% of its pixels
  changed, the mean on his left -1.1 and on his right -14.2 (out of 765):
  his left keeps its colour (the lit band, +15%, on a dark red), his right
  side shaded.
- `bro-look-off` (`?lit=0`): the copy, no overlay, nothing baked for it.
- `bro`, `bro-off`: unchanged, and now the bro on screen read too (the
  default look's body a look sheet).

## The MB

His look's drawings' sheets: **6.87 MB** on the chip (29 sheets, RGBA and
their mip chains: stand, jog, hit in five facings and the mirrored three,
dodge, pickup, mine). The full copies they replace in `preloadBodyAll`
saved only **1.2 MB** (34.63 -> 33.44 MB of copies), because the armour's
readiness pass (`entityRenderer.js` alt-worn prewarm, `preloadBodyVariant`,
after the loading screen) still bakes his stand, jog and hit copies so a
first equip does not hitch (the owner's v2.3.1236 directive). Net: about
**+5.7 MB** on the chip, for a look with an eye style or a drawing, lit,
only. The default look (what `mp-membudget` plays) bakes none: no line
moved.

## The frame

`mp-phoneframe` once (the software chip, the default look). Not changed by
this part (the default look never asks: `_lmk` is null when the numbers
draw the body). For his look: the body moved from the one program's sharp
read to the look program, and the drawings' sprite is one more quad in the
one program, beside the head pieces: at most one more batch a figure.

| stop | JS work a frame, mean ms (p95) | frames a second |
|---|---|---|
| BroTown, standing | 8.68 (12.7) | 1.9 |
| BroTown, walking | 9.47 (15.1) | 1.8 |
| Flame Fields, fighting | 7.36 (12.0) | 5.2 |
| Flame Fields, walking | 7.03 (9.6) | 4.7 |

One run on this box's software chip, this branch only (no main run this
sitting: the default look never reaches the new code, so the line is
LIT-3's own numbers' neighbourhood, 7.4 to 9.5). Its guard "reached the
Flame Fields' first monsters" was red (the glide stopped short; every scene
was measured): a question about the test (TRAPS §177), not this part.

## Left (named, not mended here: one family a PR)

- **Hair, hats and beards in their Default colour are drawn flat**: a
  `default` colour has no target (`hairColorCatalog.js`
  `getColoredHairTextures` returns null), so `_placeHair` draws the shipped
  full-colour sheet. `mp-litlook bro-look` reads it (the afro in Default:
  a `blob:` or `.png`, flat). The mend is small: the numbers "as drawn"
  (`lookFrames` `asDrawn`, as the bodies' default look) while lit.
- **The monkey's face piece and the eye style's piece** (`_speciesSprite`,
  `_eyeStyleSprite`) are recoloured full-colour copies: flat. Small, on the
  face; a family of their own.
- **Other players with drawings** (the remote path at entityRenderer's
  `getLookBodyFrame(other...)`): still the copy, flat. The owner is the only
  player; the same `getLookMarksFrame` would serve them, with the peers'
  residue rule.
- **Under armour**: a body with drawings under chest or leg armour keeps its
  masked copy (flat).
- **The strength**: not changed. If the owner wants the bro brighter
  still, a characters' strength (a constant in `litShape.js`) is its own
  small part.

## The checks (PR #2519)

- `playable` ran out of its 15-minute job time once (head 1f9b1fd, 15.3
  min in the questline step), where the same change had passed it in 12.5
  (a53d3ed) and other PRs that hour took 10 to 12: the job's cap, not this
  part (the questline plays the default look, which never reaches the new
  code).
- Main moved six times while the checks ran (LIT 6, OG 33 to 36, LIT 8):
  each merged in, the precheck green each time.
- GitHub's Actions started late, not never: about 14 minutes after each
  push that afternoon (head cac8c8b9 pushed 16:12, its runs began 16:26
  and were all four green by 16:39), while the PR's `mergeable` read null.
  An earlier note here called it a lost push event: it was a queue. No
  empty commit, no close and reopen, no manual dispatch.

## In short, for the next part (LIT part 9 starts from this branch)

- Left flat: hair, hats and beards in their Default colour (the second
  cause: no target, so the shipped full-colour sheet); the monkey's face
  piece and the eye style's piece (recoloured copies); other players with
  drawings (the remote path still takes the copy); a body with drawings
  under chest or leg armour (its masked copy).
- The cost: about +5.7 MB on the chip for a look with an eye style or a
  drawing while lit (6.87 MB of drawings' sheets, 1.2 MB of copies
  saved); none for the default look.
