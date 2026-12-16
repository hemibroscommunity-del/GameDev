# Card CK-renderer: a phone test's page loads in seconds on a session's machine

**Purpose.** On a Claude session's cloud machine every page a phone test opens
waits about two and a half minutes before the game draws, so a test with two
pages pays five, `H.enterWorld` gives up waiting for the Wheel, and sessions
read reds that GitHub never sees. A session should draw with the renderer
GitHub's checks draw with.

**Found by the orchestrator's part 1, 2026-12-16** (a debugger on the graphics
process; all numbers on the session's machine, main 9a42541): this cloud image
sets `CHROMIUM_WEBGL_RENDERER=swiftshader-llvm-fast` (the image's default: the
owner's environment holds no variables), and
`/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` is a wrapper that then
draws WebGL with `/opt/swiftshader-llvm-fast/libvk_swiftshader.so`. On EVERY
page load that library's `swsf-build-0` thread runs about 140 s compiling the
game's shader programs while the page waits (no drawing call and no animation
frame from about 10 s to 150 s).
- page loads with the default: 147 to 170 s over nine runs; `H.enterWorld`
  returns in zone `town`, about 8 s before the Wheel arrives (its 60 s wait for
  the clip times out silently);
- with `CHROMIUM_WEBGL_RENDERER=swiftshader` (the browser's own, what GitHub's
  runners have): 22.5 to 30.4 s, returning in zone `wheel`; `lavapipe-patched`
  the same;
- frames a second standing in BroTown: the default 23.5 at 1x and 8.6 at 3x;
  the browser's own 6.5 and 2.6;
- `node tools/qa/mp/run.mjs questline` end to end: 442 s with `swiftshader`,
  472 s with the default, 187 of 187 passed both times (one page: about even);
- 175 of the 492 scenarios call `newPlayer` twice or more: each extra page
  costs about two minutes with the default.

**Tag:** 6426 (CK's block). **Model and effort:** the middle model, high.
**You hold:** `tools/qa/mp/harness.mjs` (`launch`, and nothing else in it), a
NEW small pure module beside it (the choice of renderer: no imports, node tests
it) and its suite (under `tools/guards/`, importing no worker code, so its
merge does not deploy and the fast lane can take it), `docs/DEV-TOOLS.md`, a
new entry in `docs/TRAPS.md` (the next number; it carries the numbers above),
`CLAUDE.md` section 6 only if one line there is made false, this card and the
status. If another launcher of Chromium under `tools/qa/` needs the same
choice, it calls the same module: name each in the PR; a launcher left alone is
a Found line. NOT `.github/`, NOT `server/src/`, no game code.

## The reading chosen

`H.launch` gives the browser `CHROMIUM_WEBGL_RENDERER=swiftshader` in its
environment UNLESS `BT_QA_RENDERER` is set: `BT_QA_RENDERER=box` leaves the
machine's own value untouched; any other value of `BT_QA_RENDERER` is passed on
as the renderer. So a session draws with the renderer GitHub's checks draw
with, and one who wants the fast frames of the image's default (a frame-rate
reading) says `BT_QA_RENDERER=box`.

**Dodges to plant (each a case of the suite, red when planted):** a caller's own
value must win (`BT_QA_RENDERER=lavapipe-patched` reaches the browser as that);
`box` must change nothing (the browser gets exactly the environment the process
has); the rest of the environment is passed whole (Playwright's `env` REPLACES
the process's: PATH, HOME, the proxy's variables must still be there); a
machine with no wrapper is untouched in what it draws (GitHub's runner ignores
the variable: `playable` and `memory-budget` green on the PR is the proof).

## Done when

- `questline` and ONE two-page scenario (one that calls `newPlayer` twice, in
  the Wheel; named) are timed before and after, end to end, with their PASS
  counts, in the PR body, "on the session's machine";
- after the change, a page enters in zone `wheel` with no variable set by hand
  (say the page's load time);
- the suite is green and each dodge planted went red; `node
  tools/dev/precheck.mjs` passes;
- the four checks are green on the PR's head (`test`, `playable`,
  `memory-budget`, `lint-build`).

Four phone-test runs, one at a time, each in the background with its output to
a file; no repeats (a repeat is a helper's, on `haiku`). When done: ONE ready
message to the orchestrator (the PR, its head, the four checks, the four times).
