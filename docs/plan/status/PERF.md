card: PERF
branch: claude/brave-hamilton-hzenln (carries the card, this file and PR 12)
prs: merged before the card was written: #2628 to #2634, #2637, #2638 (7180 to 7186, 7189, 7190); open, not this session's: #2635 (7187), #2636 (7188); PR 12 (7191): this branch, a draft
state: ready (PR 12 waits for the gatekeeper: it changes `server/src`, so it deploys)

Done:
- PR 12 (tag 7191): THE REVIEW OF THE PASS (the owner, 2026-12-07: "see if you can refine their work if it's needed"). Eleven readers, then every candidate tried to disprove; what survived is mended, the saving kept, each mend with a suite red on the shipped file: the card's lines 1 to 22 (the XP bar on a hit, the two dungeon indexes, the status list, a twin loot pile, "Played ... ago", the greatsword's fist hole, the ability buttons, the creator's preview, a monster look that never loads, the Arena's poll, the loot labels, the dialogue's blur, late ground, the band, the top rail, the teaching's route, the dodge probe, two test pins).
  - New suites: `dungeon-indexes`, `status-list`, `entity-index`, `roster-stamp`, `grip-hole`, `ability-look`, `creator-portrait`, `look-gate`, `arena-poll`, `loot-label-look`, `dialogue-blur`, `ground-due`, `band-look`, `rail-look`, `teach-route`, `dodge-probe`; grown: `perf-hotpaths` 1f to 1k, `session-door` 3, `tick-share` 6, `strip-door` 4b, `strip-slices` 6d, `draw-on-change` 5. Every plant named in a header was run and was red.
  - New switches: `vitalsflush` (the worker's kill switch) and `?drawgate=0` (the page: every view behind the draw-on-change rule drawn at every look). No cap, message, storage key or budget line changed. TRAPS §344 to §351.
  - Checks: precheck OK TO PUSH (the whole suite, every guard, `switches-thrown`); the trial merge with #2635 and #2636 has no conflict and its whole suite is green. On a page, on this session's box (`docs/plan/census/perf-review.md` part 4): `questline` 187 of 187; `idlecensus` 15 of 15; `testmode` 24 of 25 (main 22: the TEST MODE tag comes and goes again); `xpbar` 43 of 45 (the same two before the pass); `apchip` 4 of 4; `deskteach` 7 of 9 (the same two on main and before the pass: Found); a scratch scenario of the teaching's route (a quest changed while standing: main names no tree in 12 s, PR 12 rings six after 0.1 s); `membudget` red there on every build, the one before the pass among them (Found). Not on a real iPhone.
- #2635 and #2636 read with the rest: sound, nothing to mend. PR 12 changes no line they change; the three merge in any order.

Next:
- PR 13 (7192): the off switches the worker's other speed-ups never had (the card).

Found:
- All of it, with what would settle each: `docs/plan/census/perf-review.md` parts 2 and 4. Those that matter most:
- No kill switch for six of 7183's speed-ups (`server/src/index.js`, `tick.js`, `wire/door.js`, `eventplace.js`, `send.js`): card PR 13.
- Four budget lines of 7185 were not set by the file's own method (`tools/qa/mp/memory-budget.mjs`). GitHub's six runs since read `heap` up to 41.2 of 42.0 and `total` up to 207.1 of 210.0, so a run's scatter alone can turn a PR red; on this session's box main itself is over three of the four: card PR 14.
- The Charge button redraws five times a second at rest, the one control 7182 left out (`src/ui/panels/ChargeButton.jsx`): card PR 15.
- Older than the pass: the palette's 256 rows are nearly all taken in ordinary play (237 to 247 at a fight in the Flame Fields; 68 of them the farm's pictures, a row each), and a Wheel object page that finds none loads as a picture at four times its memory (`src/rendering/paletteTex.js` `takeRow`, `wheelObjects.js` `asPicture`). It is what makes `membudget`'s art line jump on a slow box. A card of its own.
- A session's box holds every page about 150 s in loading, so no phone scenario enters the world there as written (the same before the pass; GitHub's runners enter in seconds).
- Older than the pass: the big arrow's CLOSE lesson has nothing to point at under the new frame (`src/ui/guideArrow.js` aims at `[data-dash-close="open"]`, worn only under `?ui2=0`), so upright and on a computer it shows to no one. `mp-deskteach` check 1 is red for it on main and before the pass; check 3 is red because the test stands within 160 px of a live tree, where the road stops by rule. A card of its own (a selector, and words: the lesson says "the minus", the frame's control is an x).
- `mp-testmode` check 2 and `mp-xpbar` check 5 (the top bar at 320 px wide) are red on main too; `mp-xpbar` check 8 races a second gain on a slow page.
- The 256-colour twins may reach the graphics chip after the loading screen lifts (`src/rendering/p256.js` `drainPack`): not settled, that box's timing is no witness.
- `docs/plan/census/state.md` is stale on main since the pass; #2636 makes it again (PR 12 leaves it alone so the two do not collide).

Needs (the owner's, through the orchestrator):
- The ground loot's labels. 7180 changed how eight of them are drawn (item names 7 px and bold, the coin count gold, the death pile's skull bigger) without saying so. PR 12 draws them as before the pass. Keep that look, or take the new one? (Recommended: keep. Reply "keep" or "change".)
