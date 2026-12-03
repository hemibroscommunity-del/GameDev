# ART part 6: the run frames page (v2.3.7088)

The owner, about 23:00 UTC 2026-12-02: *"I still want to redo some of the run frames since some of them are blurry (it came extracted from a grok imagine video)"*. Offered a page that shows every run frame large so they tap the blurry ones, gives each one's prompt, takes the remade picture, checks he still fits his armour and puts it back in the right place; at 23:06: *"Build it"*.

**The page:** `/tools/run-frames/` (`public/tools/run-frames/`), its own folder (the bro test page, `/tools/bro-test/`, is part 4's and was being changed by part 4's session while this was built: only imported from, never edited). No Vite entry: like the bro test page it is a static page under `public/`, which Pages serves as it is.

## Where the run lives (found first, from the code)

| | |
|---|---|
| The sheets | `public/sprites/player/jog-<dir>.png`, one row of square cells, **128 x 128 px each**, frame 0 at the left. The game doubles them to its 256 frame (nearest: `spriteScale.js upscaleToFrameHeight`), so every number it keeps for a frame (`body-anchors.json`, `body-tops.json`, `eyeMask.json`) is in that 256 space. |
| The frames | **121**: south 26, southwest 20, east 28, northeast 24, north 23 (`playerSprites.js` reads the count off the sheet's width). |
| Mirrored | **west = east, northwest = northeast, southeast = southwest**, drawn flipped (`playerSkins.js` 1431, `entityRenderer.js`). So one remade frame of east, northeast or southwest fixes two facings: 72 of the 121 frames serve two facings, 49 (south, north) one. |
| The loop | `playerSprites.js JOG_DURATION_BY_DIR` at a walk: south 823 ms, southwest 1656, east 900, northeast 877, north 808 (the legs then keep pace with the ground: `legSync.js`). The page plays these, or 4 and 8 times slower. |
| Cut from each frame | `jog-<dir>-legs.png` (all five: the legs without the arms, under a swing or a bow; `tools/build_jog_legs.mjs`) and `jog-<dir>-head.png` (south, southwest, north one for one; **east has 25 frames for the body's 28**, re-timed to the armour by `tools/rebuild_east_head_track.py`; northeast has none). Measured: 99% or more of each layer's pixels are the body frame's own. |
| Armour fitted to each frame | `public/sprites/gear/{legs/steelgreaves, belt/chainbelt, chest/steelplate, shirt/tshirt}/jog-<dir>.png`: the same 128 cells, the same frame count (`gearBake.js` restores them to the 256 frame). The full steel figure (`gear/fullset/steel/`) REPLACES the body and only its head comes from `jog-<dir>-head.png`. |
| The game reads | the `.webp` twin first (`webpImage.js`), the `.png` if there is none. |
| The cache | `playerSprites.js VERSION`: bumped when a sheet changes. |

## What the owner sees and does

1. **Every run frame**, by facing (five buttons with their counts), two to a row, each drawn 4x nearest neighbour inside the box all that facing's frames and their armour fill. **Tap a frame to mark it blurry** (a brass edge and a "blurry" badge; tap again to unmark). **Look closer** opens it.
2. **A frame, open** (a screen of its own, Close at the top): the frame 6x; **Before / Mark it blurry / After**; the frames before and after it beside it; **his run playing** (Very slow, Slow, Real speed; In armour), a brass edge while this frame is on screen.
3. **Remake it**: the frame 8x on flat magenta and **Save this frame's picture** (the share sheet: Save Image); two prompts, each with **Copy the prompt**: **HD pixel art (keeps him as today)** first, **Digitally painted (not decided yet)** second (the page's "The look of the remakes" swaps which comes first); **Load the remade picture**.
4. **The verdict**, at once: "This remake would work" or "It would not, because:" and each reason; when only his place on the picture is off, **Line him up** (the page moves him, in whole frame pixels, and judges again). (a) the line-up (head, feet, outline, where hats are pinned) with today / remake / difference; (b) the recolour on both (as drawn, pale, ebony, red trousers and white boots) and its numbers; (c) **his armour**: the greaves, belt and plate over today's frame and over the remake, and how many pixels of him now show past it; and his run playing with the remake in place beside today's. **Use this one for the game** (only a passing one) / **Remove the remake**.
5. **Your list**: every marked or remade frame with its state; **Download for the game**: one JSON file with each chosen frame (the share sheet: Save to Files), to attach in a chat with Claude.

Kept in the browser only: marks, the look and the chosen frames in `localStorage`, the pictures in IndexedDB `bt-runframes`.

## The prompt

The bro test page's prompt, for one frame: the frame named (facing, its number of the run), "It was cut out of a video, so it is BLURRY. Make it SHARP: the same picture, cleaned up, and nothing else changes", why (the neighbours are not redrawn, the armour is drawn at this outline, the recolour reads his colours), then the same canvas and place, **the same moment of the stride** (every limb where it is), the same outline, the face, his colours (the bro test page's item 5, word for word: measured there on his sheets), nothing added (and no motion lines or blur). The style: HD pixel art (bible.js's grid sentences, "drawn on the same 8 x 8 grid so each block is one solid colour") or the bro test page's painted words; then bible.js's magenta background.

## The checks

The bro test page's (`docs/plan/census/ART-brotest.md`), COPIED into `judge.js` (that page's `app.js` starts itself when imported, so its functions cannot be imported): maskOf, headBox, feetOf, edgesOf, distTo and rolesOf unchanged; the same bars. Run on the frame doubled to 256, as the game recolours it, with the frame's own iris boxes and the jog's flag (`lookSets/body.js run()`); the recolour is the copy part 4's page holds (`public/tools/bro-test/game/`). What differs:

- a frame whose eyes do not show (no iris box: north, northeast, some east frames) has no eye check;
- where hats are pinned: measured against today's head as well as `body-tops.json` (some crowns there are from an earlier cut: what must hold is that the remake moves no further than today's frame does); the head pieces are not drawn (on the run they take per-facing tunes the page does not copy);
- **the head box's neck** (its bottom row), the orchestrator's finding from ART 4 at 23:15 UTC: the bro test page takes the first row of the least width, so a row a pixel narrower lower down (or a jaw tapering into the neck) takes the bottom on a one-pixel change; ART 4 saw it jump 24 px on the owner's painted picture with every other number passing. Here (`frames.js headBoxOf`) today's frame keeps that rule exactly, and a REMAKE's rows within 2 px (of 256) of its least width resolve to the one nearest today's neck; a row more than that narrower still takes it (a real change is still seen). A first try (the first row within the tie, without today's neck) failed today's own frame sent back through the page (the jaw tied with the neck: 4 px), so it was dropped. Pinned by the guard's 6, both ways;
- **pixels the recolour cannot read** must be NONE, not 0.5%: `role-bake.mjs` refuses a sheet with any. Each takes the commonest colour of its readable neighbours (the v2.3.2174 de-fringe's rule) before the verdict, and the page says how many.

**The control**: all 121 of today's frames pass their own checks with 0 unreadable pixels (headless Chromium, 1.1 s for all).

## Held to today's outline

A remake whose shape passes is then HELD to today's outline (`frames.js holdToOutline`, ART 4's rule from `tools/art/painted-bro.mjs` on claude/art-painted, where the real bakes accepted the result): it keeps its colours and takes today's silhouette and alpha exactly; a pixel outside today's is dropped, an edge it left is filled from its nearest drawn pixel; the page says how many. So the armour cut for the frame, its -legs and -head layers, the hats' crown and the eye boxes fit exactly as today. The verdict's (a) judges the remake as ChatGPT drew it; the recolour (no unreadable pixel) is checked again on the held frame, which is what the download carries. Measured: the round trip's legs layer then leaves out 6 pixels (no new skin) instead of 103.

## Colours locked to today's

The art remake plan's deliberation (draft #2551, `docs/ART-REMAKE-PLAN.md` part 9, relayed by the orchestrator at 23:41 UTC; not yet the owner's decision): a remade frame whose skin, trouser and boot colours drift from the frames beside it recolours a shade off and flickers in the run. So after the hold, each pixel of the frame takes the NEAREST colour that today's run sheet of that facing already uses FOR THE SAME ROLE (`frames.js lockColours`: skin to his skin colours, trousers to trousers', boots to boots', the outline and the eyes to what the recolour keeps; the roles are the game's own recolour's, read off today's frames). The page says how many pixels moved and how far. Then the recolour is read once more (and mended if need be). Measured on the round trip of south frame 6: 85 pixels moved (the edge the hold filled), mean move 19 of 441, 1,345 colours; it still passes. The guard's 8 pins it: today's frame locked to its own sheet is unchanged; a frame a shade off ends with every pixel in its role's colours.

## Bringing ChatGPT's picture to the frame

Cut out with the studios' key (`process.js keyOut`), its middle square if not square, then brought to 128 by `frames.js blockDown`: each frame pixel takes the **commonest colour of its 8 x 8 block** (grouped 16 levels a channel) and is solid or see-through by most of the block. A smooth shrink (the bro test page's, 4 to 1) would blend every edge at 8 to 1: the blur the owner wants gone, and colours the recolour cannot read. A picture drawn on the 8x grid comes back exactly (the guard's 4). The painted look uses the block's average instead.

**Checked** (headless Chromium, 390 x 844, touch, no sideways scroll, no errors): today's south frame 6 saved 8x on magenta and loaded back passes (head within 2 of 256, outline 99.6%, skin 99%, trousers 99%, boots 95%, eyes all on the pupils); moved 3 px right and 2 down it FAILS (head 8 px off, outline 19%) and offers Line him up, which brings it back to the same pass; a south picture loaded on an east frame FAILS on everything and shows the armour sitting wrong. Marked, used and downloaded; remembered after a reload.

## Putting it back: `tools/art/runframes-layin.mjs`

`node tools/art/runframes-layin.mjs <file.json>` (`--dry` says what it would do). For each frame of the file: refuses it if its sheet's frame no longer has the signature the page took (only alpha and solid colours: a browser rounds a half see-through pixel's colour); writes the 128 cell into `jog-<dir>.png`; carries `jog-<dir>-legs.png` and the one-for-one `-head.png` over (`frames.js carryLayer`: the old layer's shape filled from the new frame, its own drawn pixels kept, no new skin in the legs); leaves `jog-east-head.png` as it is and says so; deletes each changed sheet's `.webp` twin (optimize-assets.yml mints it on the push); then names the follow-ups: bump `playerSprites.js VERSION`, re-bake what `role-bake.mjs --hashes` calls stale (the body set at least; needs the browser), `runframes-sync.mjs`, precheck, mp-ghostaudit. Proved end to end: the browser's own download laid into a copy changed only cell 5 of `jog-south.png`, `-legs` and `-head`. `tools/guards/runframes.test.mjs` pins it on a copy: the remade cells exact, every other pixel of every run sheet and layer identical, an untouched sheet not rewritten, the stale twin gone and the others kept, a re-signed frame refused, `--dry` writes nothing, the file's form (`__proto__` included), and every layer carried onto its own frame giving itself back exactly (190 of 190).

## Flags

- **Its own folder**, not the bro test page grown: that page is one pose and part 4's; this imports its recolour copy and style tools and edits none of it. The other option: one page with a tab for the run.
- **The checks are copied**, not imported (that page starts itself on import). The other option: move them into a module both pages import, which means editing part 4's page.
- **Bringing the picture down: the commonest colour of each block**, not the bro test page's smooth shrink (which at 8 to 1 is blur). The painted look averages. Chosen by the page's look setting, not by the picture.
- **Held to today's outline** (ART 4's rule), not the remake's own: the other option is the remake's silhouette, which would mean re-cutting the armour and layers.
- **Colours locked to today's run sheet of that facing** (by role), not to the standing pose's. `docs/ART-REMAKE-PLAN.md` (landed at 00:00 UTC, after this was built) asks the tool to lock to the STANDING pose's colours "so 350 frames are one palette": right when every frame is remade, but while the owner redoes only a few blurry frames among today's, the run's own colours are what the frames beside each one are recoloured from, and the standing pose's would make the remade frame the odd one out (the flicker the lock is for). The other option, for the whole-set remake: the standing pose's palette by role (a small change in `runPalettes`: the stand sheet's roles need its eye boxes in `tables.js`).
- **The report the plan asks for** ("say which frames it could not hold"): each downloaded frame carries how it was held (edge pixels filled, dropped, the farthest) and locked; the file lists the frames left out (not held, or no longer passing); the lay-in prints both. A frame whose shape fails is never held and cannot be chosen.
- **The neck's tie** is mended in this page's copy only; the bro test page (part 4's) still has the first-row rule.
- **Unreadable pixels are mended** (a neighbour's colour) before judging, because the bake refuses any; the page says how many. The other option: fail the frame and ask for another remake.
- **Line him up** is offered when only his place is off (the bro test page only reports it): ChatGPT rarely keeps a picture's exact placement.
- **The layers are carried over, not cut again**: their cutters are marked "do not rerun as is" (`build_jog_legs.mjs` still slices at 256). The other option: mend the cutters first.
- **jog-east-head is left as it was** for a remade east frame (re-timed to the armour: 25 frames for 28). Its frame then shows the old head over the full steel set; re-cut it with the east track rebuild if the owner sees it.
- **body-anchors.json, body-tops.json, eyeMask.json are not re-derived**: a passing frame keeps them within 2 px of 256 (1 sheet pixel), and re-deriving would move every hat on every frame.
- **The 256-colour law** is for new art; the run sheets already hold 16,000 to 29,000 colours each and the game holds them as colour numbers with their own tables (`role-bake.mjs`). A remade frame adds its colours to its sheet's table; the lay-in does not quantise. If a session must, it is the owner's call.
- **WORLD-BIBLE §6 rule 10** (never attach the bro): this page attaches his frame on purpose, as part 4 does.
- `tables.js` is made by `tools/art/runframes-sync.mjs` (`--check`), not a precheck rule (part 4's reason); the guard checks only that its frame counts are the sheets'.

## What is left

The owner marks and remakes; a session lays the file in (the script, the VERSION bump, the role bake in a browser, then the phone checks). Not done here: a remade frame's east head layer; the tee shirt (`gear/shirt/tshirt`) is not drawn in the armour check (it is recoloured and printed per player).
