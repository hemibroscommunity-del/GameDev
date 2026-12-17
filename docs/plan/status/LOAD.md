card: LOAD
branch: claude/load-readout-pictures (part 5, the readout; card LOAD-readout.md)
prs: #2386 (part 1, 6760: merged); #2401 (part 2, 6761); #2423 (part 3b, 6763); part 5 (6765): the draft PR of this branch
state: ready (part 5: the four checks run on the PR; mp-loadtimes 9/9 on the session's test machine)

## Done
- Part 1 (#2386, 6760, merged): the readout says what the screen waited for and why it lifted.
- Part 2 (#2401, 6761): the masked bakes kept on the phone's disk (`docs/specs/bake-keep.md`).
- Part 3b (6763): the spare armour sets bake after the loading screen (`?sparelater=0` the old order).
- Part 5 (6765, card LOAD-readout): the readout says what the pictures waited for (`loadTimes().waits`,
  DevPanel.jsx `loadWaitLines`): the renderer made, the self-test's verdict, the colour pictures' wait and
  how it ended; frames behind the screen, their rate, the longest gap; the six slowest groups' last file
  beside their ready; the queues at loading, pictures, the lift; the longest hold (long tasks, or the frame
  gaps where the browser has none). Marks and words only. `mp-loadtimes` check 4 mended (spare sets last
  since 6763), checks 6 to 8 new. `src/state/device.js` re-made by machine (the ledger's `_rd` row).

  On the test machine (software renderer): capes' files in 1.3 s, ready 21.6 s; the twins' worker reads end
  as their groups are ready; holds up to 7 s (30 over 200 ms); under 3 frames a second; uploads not "play".
  Plants RED (mp-loadtimes 7, node): a timer in loadTimes.js, an awaited mark in p256.js, a new frame loop,
  a line that throws with no long-task observer, NaN and undefined on the resume road.

## Next
- The gatekeeper's sitting (fast lane: screen only). The owner's paste from the preview.

## Found (not mended: outside the card)
- The card's "loadWatch.js already sees every address a group asks" holds for files the page fetches, but
  not for the colour-number twins (read on the strip worker) nor which group asked: so a twin is noted by
  p256.js when its numbers come back, and a group is matched by its addresses (`GROUP_FILES`, six rows).
- `_tables` / `_bms` not dropped when a sheet of numbers is replaced (maskedBakeWorker.js): the debts' job.
- `prewarmAltWornSets` waits on `_wornPass` with no limit (entityRenderer.js): the debts' job.

## Needs
- One Loading times paste from the owner's iPhone, from the preview (or the live game once it lands).
