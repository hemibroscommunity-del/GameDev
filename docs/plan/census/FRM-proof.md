# FRM, the proof (v2.3.7006, 2026-12-03)

What card FRM's READYs left open, on main 30f3fec2 (#2510 and #2526 landed
22:23 UTC). Tests and documents only.

- `mp-farmanywhere`: the world's door waits up to 240 s (`ENTER_MS`, as
  mp-desksmooth, mp-loadlift and mp-sparelater). A session's 4-vCPU box
  entered at 179 s with a second Chromium beside it; the harness's 90 s
  took that for a failure, so part 2 never ran (FRM part 8, three tries).
  Part 2 here: 19/19, 893 s, step 2h (sideways, a tap on the plot plants it)
  and 2i (a computer: E digs, Fill in fills) included.
- `mp-farmwalk` 25/25 and `mp-gatherbtn` 16/16 on main's code. Both timed
  out at the same 90 s door on this box first; green with the door at 240 s
  (a local change of the harness's default for the run, not committed).
- The UI review: `town-plot-noshovel` ("Dig: needs a shovel", no square)
  and `town-plot-mine` (a real dig through the worker: dug soil, "Your plot
  (1 of 6) / Needs Planting", Plant and Fill in; filled in again after),
  in UI-DESIGN-NOTES' section and the doors packet (nine). The capture
  itself was not run here (the notes check is).
- `docs/plan/census/words.md` (1614 files) and `caps.md` (`farmspots` a
  count, read in two files) written again. caps.md was made in a
  blob-less clone (it reads every version of join.js and index.js; this
  checkout is shallow).
- `mp-heldsweep`, a `dig` station asked for only (`BT_HS_STATIONS=stand,dig`;
  unminified build). The first dig: tap to plot 2.0 s. ONE HOLD OVER THE
  LINE: `standin-bake` 85.3 ms once (`recolorStandInSkin > _standInBake`: a
  tool's stand-in recoloured on the page, the farmer's moves made behind
  "Getting your tools…"), against 12 ms. It is behind the hold's own
  loading screen (the owner's choice 8), and the whole tour does not play
  the station, so no line moves here. Options for the owner's list: name
  it on held-budget.mjs's debt list as the hold's own, or bake the tools'
  stand-ins offline or on a worker (THE PAGE'S ONE THREAD's order).
  Everything else at `dig` under the line (the frame 32.7 ms over 5 frames,
  132 ms in all, the dig's own frames).
