card: CK
branch: claude/ck-renderer (from main 9a42541)
prs: this branch's (6426, ready)
state: ready

## Done
- CK's earlier PRs 6420-6425 (the checks' cost) merged.
- (6426) card CK-renderer: renderer.mjs + tools/guards/renderer-choice.test.mjs
  (14 cases, the 4 dodges planted red); `H.launch` gives the browser
  `swiftshader` unless BT_QA_RENDERER (`box` = the machine's own; else passed
  on); DEV-TOOLS, TRAPS 355; card docs/plan/cards/CK-renderer.md.
- Timed on the session's machine, end to end (swiftshader / box = the old way):
  questline 467 s, 187/187 / 478 s, 187/187; doublejump (two pages) 339 s,
  12/13 / 413 s, 13/13. A page, nothing set by hand, reached BroTown (the
  Wheel) in 29.3 s.

## Next
- Push, draft PR, the four checks; the PR body carries the numbers.

## Found
- tools/qa/mp/mp-doublejump.mjs: its step 5 (a flip right after take-off,
  graded 0.39, carried 52 px, expected under 72) is a press-timing check and
  failed once under swiftshader's slow frames (6.5/s); it passed with `box`.
  A frame-rate-sensitive pick for the two-page timing; not CK's file.
- ~58 one-off launchers under tools/qa/ (qa-*.mjs, and probes in
  tools/qa/mp with a hardcoded chromium-1194 path) call chromium.launch
  themselves and keep the machine's renderer; H.launch is the only phone
  test's. Left alone.

## Needs
- None.
