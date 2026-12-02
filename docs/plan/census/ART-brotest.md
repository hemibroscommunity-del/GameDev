# ART part 4: the one-pose remake test (v2.3.7084)

The owner, about 21:10 UTC 2026-12-02, after judging part 2's proof page: *"Definitely the bro as he is today is the best looking. The others deteriorated the lines around the character or messed with the proportions in an odd way. I would need the exact sprite sheets you use in your engine to recreate the art as HD pixel art or digitally painted and you would need to give me the prompts and it would need to work with recoloring and the trait picker. Is that possible?"* Offered a one-pose test first, at about 21:16: *"Test"*.

**The page:** `/tools/bro-test/` (`public/tools/bro-test/`), linked from `/tools/bro-proof/`. Four steps:

1. **The exact picture**: `public/sprites/player/stand-south.png` itself (256 x 256, one frame, see-through), shown and saveable (press and hold, or a button that opens the share sheet: Save Image), and the same picture blown up 4x (nearest, no pixel changed) on flat magenta, the one to attach (ChatGPT sees a 1024 square at the size it draws, on the background it must give back). The 4x one is made in the browser: no new picture file ships.
2. **Two prompts**, HD pixel art and digitally painted, each with Copy. The bro's own picture is the reference this time. They ask for the same 1024 square canvas, the same place and size, the same outline, pose, proportions and face, nothing added, a flat magenta background (bible.js `objectBackground`), and name his colours from the sheet and the code: skin middle #C68048 (the game's reference tan #CD864B, DEFAULT_SKIN_TARGET 205,134,75, brightness 149 = SKIN_REF), lit #D58B4D, shadow #A66E3C, deepest #6B4628; trousers #66724E / #787843 / #5F6037 / #232413; boots #4C4C4C / #464646 / #2F2E2E / #151415 (measured: the 3rd, 15th, 50th, 90th, 99th brightness percentiles of the pixels the recolour's own tests call skin, trousers and boots). The rules the recolour reads are said in words (skin: red well above green, green above blue, never pale; trousers: green at least red, never blue). Style words: bible.js HD_STYLE's first two sentences (the grid, the hard-edged pixel), imported, bible.js unchanged; the rest written here, because HD_STYLE's outline line ("never black") would change his near-black outline.
3. **Choose picture** (one slot a style): cut out with the studios' own key (`process.js keyOut`), the whole picture scaled to 256 x 256 (a picture that is not square: its middle square, said on the page). Kept in the browser only (IndexedDB `bt-bro-test`, the file as chosen), judged again after a reload, a Remove button.
4. **The verdict**, at once, with pictures, today's beside the remake. The same checks run first on today's bro as the control: it must pass, or the page says the checks are wrong.

**Memory:** the remake is judged at today's size (the 256 frame, held at half size as today), which costs no more than today's bro; the page says so (step 3, and the passing verdict). Only a sharper, bigger bro would cost more (the orchestrator's answer to the owner at 21:19).

## The checks and their bars

| | What | Bar | Why |
|---|---|---|---|
| (a) head | the head box found by `tools/derive_body_anchors.py` `head_box()`, ported line for line (the control must give body-anchors.json's stand-south-0 exactly: 96 to 159 across, 33 to 93 down; it does) | each side within 2 px | hats, hair and faces are pinned to it; 2 px of the 256 frame is 1 px of the half-size texture the game holds |
| (a) feet | the soles' row; the boots' outer sides over the last 16 rows | within 2 px | the same |
| (a) outline | every outline pixel of each, against the other's outline (distance) | 90% within 2 px | a redraw moves edges a little; more and gear sheets drawn on him (114 of them) no longer fit |
| (b) skin, trousers, boots | the game's OWN recolour (below) finds each pixel's role, as `tools/art/role-bake.mjs` does (two probe looks, which rule explains each pixel); the overlap (Dice) of each role with today's | 85% each | the pickers recolour by these roles |
| (b) eyes | of the pixels the eye-colour picker paints (eyeMask.json's fixed boxes), the share on a dark pupil | 80% | the boxes are fixed: moved eyes get a coloured patch of cheek |
| (b) unexplained | pixels no rule explains | 0.5% | role-bake fails a sheet on any |
| (c) head pieces | Wavy hair, the Beanie and the monkey's face drawn as `entityRenderer.js _placeTrait` places them for a standing south frame (body-tops.json's crown 127,33, the piece's anchor, crownNudge, scale, 256 / texture width); the crown and head width measured | crown within 2 px, width within 3 px | |

Then one line: *"This remake would work"* with the numbers, or *"It would not, because:"* and each failing check in words. When (a) fails, a bounding-box fit (move and resize the whole picture to today's) is measured too, and said: whether it is only where he stands on the picture (a tool could fix it, the same for every frame) or his shape.

**Checked in headless Chromium at an iPhone 13's size** (390 wide, no sideways scroll, no errors): the control passes (head box exact, 0 unexplained, skin 4207 px, trousers 1775, boots 873, eyes 42 all on the pupils); today's picture sent back through the whole path (4x on magenta, cut out, shrunk) passes (head within 1 px, every role 99.8%+); a copy moved 4 px right and 6 down FAILS (head 7 px off, feet 5, outline 26%, the roles 57 to 72%) and says a tool's fit would line him up; an off-colour copy (paler, greyer skin; bluish trousers) FAILS (skin 0%, trousers 0%: "the skin picker would recolour only 0% ..."); a copy with the head raised 4 px FAILS (head, outline 78%, eyes) and says even a tool's fit would not match his shape. Remembered after a reload; Remove clears it.

## The recolour: the game's own, copied

A static page cannot import `src/` (Pages serves the build). `tools/art/bro-test-sync.mjs` copies `src/rendering/bodyRecolor.js` and the 8 modules it imports byte for byte into `public/tools/bro-test/game/src/` (their own relative imports unchanged), and writes `game/tables.js`: the skin, trouser and boot catalogs read out of `playerSkins.js` (which imports Pixi, so it cannot be copied), DEFAULT_SKIN_TARGET, stand-south's iris boxes from `eyeMask.json`, and every source file's hash. The page calls `recolorBodyToCanvas` argument for argument as `src/rendering/lookSets/body.js run()` does for a standing sheet. `node tools/art/bro-test-sync.mjs --check` says whether the copies are current; it is not a precheck rule, so a change to the bake does not stop other work (if the bake changes, run the tool and the page follows).

## Flags

- **WORLD-BIBLE §6 rule 10** ("never attach the bro to a ChatGPT prompt: it copies him") is about OTHER art drifting to his simpler look; it has no ruling on remaking the bro himself, which is what attaching him is for here. The owner should know the rule exists and that this test attaches him on purpose.
- **The recolour is a copy**, not an import (the other option: a Vite entry for the page, a change to the game's build config).
- **The fit is strict**: the remake must keep the same place on the canvas. ChatGPT rarely keeps a picture's exact placement; when only placement is off the page says so (a tool could move every frame the same way), but the verdict still reads "would not".
- **The prompts' outline**: his near-black outline is kept, against bible.js's "never black" for objects.
- **No new picture ships** (the 4x picture is made in the browser), so no asset-door rows.

## What is left

The owner makes a remake in ChatGPT from each prompt and chooses it; the verdict decides whether the whole set (about 80 body sheets, some 350 frames, plus the gear drawn on him) is worth attempting.
