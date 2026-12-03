# FRM part 8: #2510 and #2526 brought onto main (2026-12-03)

The gatekeeper's sitting 81 (01:54 UTC) could not read FRM 5 (#2510) or FRM 6
(#2526): each conflicted with main (97d8bac6: the shovel #2505, the fish's
weight card #2529, the stall town, the lit-lighting parts). Merge commits
only: no rebase, squash or force-push.

## #2510 (claude/frm-seeplots): origin/main merged in; base re-targeted to main

Its diff against main afterwards is PR 4's own 21 files (the old base
claude/frm-plots is merged as #2500). Conflicts, each a union of both sides:

- `server/test/picture-door.test.mjs` 3d/3e: main's `stallArt.js:loadSetLater`
  and `litDesk.js`, this branch's `townPlots.js:timeLimit`; sorted as the
  check compares.
- `src/rendering/preloadAnimations.js`: both imports (`loadStallArt`,
  `preloadTownPlotArt`); both loaders were already in the gate's map.
- `tools/guards/lib/systems.mjs`, `docs/SYSTEMS.md`: `townPlots` with main's
  `fishCard`, `fishCatchShow`.
- `docs/plan/status/FRM.md`: PRs 2 and 3 now merged; the new bases.

Auto-merged on both sides and read: `src/state/skills.js` (the ledger's rows),
`server/src/wire/out.js` (farm_spots' `at`), `caps-audit.test` (the farmspots
allowlist row comes off, PR 4 reads the cap).

## #2526 (claude/frm-work): claude/frm-seeplots merged in

Its diff against #2510 afterwards is PR 5's own 37 files, nothing under
`server/src` (its merge alone deploys nothing). Conflicts, each a union:
picture-door 3e (the line already held townPlots), preloadAnimations.js
imports (`farmToolsAtLogin` and `loadStallArt`), skills.js ledger rows
(farmTrip `_toolsSeq` and fishCard's four), systems.mjs and SYSTEMS.md
(`townWork`, `farmTools` with `fishCard`, `fishCatchShow`), status/FRM.md.

## Checks

- The merge put `src/ui/BroTown.jsx` at 6917 statements over its four-lines
  line 6916 (base 6912; main +3, PR 5 +2; each side alone fits). Nobody
  raises a line, so PR 5 gives one back: `game/townWork.js tickFarmGround`
  runs `tickFarmWalk` then `tickTownWork` (their order), BroTown's frame step
  `farm` calls it, `frameSteps.js` names it. No behaviour changes.
- #2510 at 3a707711: precheck OK (0 FAIL; WARN: the stacked branch carries
  7004), `town-plots` guard, build. GitHub: test, lint-build, playable,
  memory-budget green (Server CI, Client CI and Memory started by the PR).
- #2526 at e12eb34d (before this note): precheck OK (0 FAIL, 728 server
  suites), farm, farmorders, farmspots, farmwalk, picture-door, after-frame,
  preload-census, frame-steps, four-lines, build.
- `mp-farmwalk` (thawjudge=0): 25/25.
- `mp-farmanywhere` (thawjudge=0), once, 1272 s: 30/32. Part 1 14/14; part 2
  2a to 2g green (the hold's sample is 2c': the first dig behind the tools'
  hold). RED: 2h, its tap search found no point (`pos: null`) though the
  plot is drawn mid-screen sideways (`farmanywhere-C-sideways.png`: "Your
  plot (1 of 6) / Needs Planting", Plant Carrot and Fill in); the scenario
  then timed out (90 s `waitForFunction`) in the step after it, so the
  `wide: true` part with E did not run. A test question first (TRAPS
  §177): 2h's search (`document.elementFromPoint(...) === cv`) never meets
  the canvas sideways. Left for the builder of FRM 6; not a merge effect
  (no tap code is touched here).
- `mp-heldsweep` over the first dig's hold: the sample only (2c' above);
  the full sweep (hours) is offered.
- `docs/plan/census/words.md` and `caps.md`: not rewritten. Precheck does
  not ask, and main's own page is as old (1309 files read against 1593
  today): a rewrite is a 4000-line diff that is not FRM's.

## TRE first (the orchestrator, 03:41 UTC): claude/tre-seen merged in

The order is #2508, #2523 (TRE: the commons' pines), then #2510, #2526: the
two stacks conflicted with each other. `origin/claude/tre-seen` (41e76002,
which holds tre-pines 919b446d) merged into claude/frm-seeplots, and that
into claude/frm-work. TRE's re-bake of both Wheels (wheelspawns.js,
wheelspawns1.js, src/data/wheelDig.js) taken as it is: FRM changes no bake
input, so no re-bake here. #2510's diff on GitHub shows TRE's commits until
TRE lands.

- #2510: systems.mjs and SYSTEMS.md (townPlots beside TRE's nodeSeen).
  BroTown.jsx 6916 (TRE +1 on main's 6915; PR 4 adds none): at its line.
- #2526: effectsRenderer.js imports (TRE's data import without
  `hasGatherTool`, now unused, and its `nodeShown`; FRM's `farmTools`),
  systems.mjs and SYSTEMS.md. BroTown.jsx 6917 again (TRE +1, PR 5's
  townWork import +1): townWork.js passes farmWalk.js's `startFarmStep` on
  and BroTown's farmWalk import line goes (townWork imports farmWalk already:
  no new edge; cycles stay 5). 6916, no behaviour change.
- mp-farmanywhere 2h mended: its tap search asked for the canvas on top,
  which a phone never has (the two touch zones, `[data-joyzone]`, cover it
  and hand the tap on: BroTown.jsx v2.3.2305's note); it takes either now,
  never a button, and names what is on top when it finds no point.
- Checks after TRE: precheck OK on both (0 FAIL); build. #2510 at 9c336d22:
  test, lint-build, playable, memory-budget green on GitHub.
- mp-farmanywhere after TRE: part 1 14/14 again (dug, planted, a stage on
  both without a message, filled in). Part 2 UNPROVEN on this box: three
  tries (the whole run, then `QA_FA_PART=2` twice) each timed out in
  `H.enterWorld` (a 90 s wait); a probe on its own showed the page entering
  at 179 s. So 2h's mend is written and not seen to pass here; GitHub's
  `playable` (a world entered on a faster box) is green on the same code.

## Line A (the PTS stack) on main, dbe35eb1 (part 71, 18:03 UTC)

TRE 3 merged main into its two branches (tre-seen 8be88f76, 18:07, holding
main dbe35eb1, BroTown.jsx folded back to 6916 by TRE itself). That merged
into claude/frm-seeplots with no conflict (BroTown 6916); claude/frm-seeplots
into claude/frm-work with one: effectsRenderer.js's imports, three lines as
the sitting named (main's data import without hasGatherTool and
bowRangeMult, FRM's farmTools, main's bowReachPx; TRE's nodeShown line
below as before): 9716 statements, under 9730. BroTown.jsx 6916 on both:
no new fold (the two named in part 8, e12eb34d tickFarmGround and 9c956fac
startFarmStep, stand). Precheck: OK on both; the first run on frm-work had
blockcost red (a parry timed by the clock, four suites at a time), green
four times alone and in the whole second run.
