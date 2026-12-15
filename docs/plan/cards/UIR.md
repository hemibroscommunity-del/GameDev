# Card UIR: the UI review photographs the game players get (the owner's request, 2026-12-15)

**The ask, the owner's own words (2026-12-15, to the orchestrator):** *"Can you actually make this a very detailed and labeled screenshot session of every menu for each device comprehensively? It needs a lot of work and I'll be giving it in zip file(s) to ChatGPT preferably one zip folder per device"* (after *"Show me what the character inspect other player screen looks like"*).

**What was wrong (found 2026-12-15, main at v2.3.7243):** `tools/qa/ui-review/capture.mjs` made its player with `H.newPlayer` and no `lookDefault`, so it rode the phone tests' pin to the new frame (`ui2=1`, harness.mjs v2.3.6920) with the old menus (`menus3=0`): a dashboard no player has had since the owner restored the original one (2026-11-29, *"I just want to restore the original dashboard"*). A tap on another player, for one, photographed the pop-up card, not the band's own panels (v2.3.6926) that players see. States that stepped into the former look put `ui2=1` back after themselves. And the upright phone's first world could take longer than the harness's 90 s on a session's box, which stopped the whole view.

**Purpose:** one run of the review gives the owner, for each device, a zip of every screen as a player with nothing remembered sees it, each with its numbered labels, what it is for, its controls and its design notes, ready for ChatGPT.

**Tags:** 7260 to 7279 (this card's block; `nextBlock` 7280). One tag a PR, in order.
**Model and effort:** the middle model is enough for a tool; the run itself needs the box for hours (one view at a time).
**Not yours:** the game (`src/`), the worker, the harness's pins (`tools/qa/mp/harness.mjs`: the phone tests keep the new frame), `.github/`.

## PR 1 (tag 7260): the review plays the default look

- `tools/qa/ui-review/capture.mjs`: `lookDefault` unless `--look=new`; `ctx.look`; a state marked `look: 'new'` is left out of a default run (and one marked `look: 'default'` out of a `--look=new` run), the README naming what was left out; four minutes to enter the world.
- `tools/qa/ui-review/states.mjs`: `backToLook` (a state that steps into `ui2=0` returns to the run's look, never `ui2=1`); the new frame's and the new menus' states marked `look: 'new'`; states mended where the default look draws the same screen another way.
- Done when a default run of every view captures the default dashboard throughout (no "Gear | Menu" row after the first screens), and every state either captures or says why.
