# DEV-TOOLS — session tooling for parallel AI development

v2.3.1201. Countermeasures for the three failure modes the 2026-07-07
post-mortem found in parallel AI sessions: (1) sessions can't see each
other's in-flight work (five claimed the same version tag, two built
the same feature); (2) client code was pushed half-verified, on the belief
that the sandbox blocked npm installs -- it does NOT (verified
2026-08-03; see CLAUDE.md), so client changes can and should be
smoke-tested locally now; (3) the plain-`{}`-keyed-by-client-id bug
class recurred three times in one day.

Both scripts are ZERO-DEPENDENCY (node + git only) so they run before
any install has happened -- which is still worth keeping, because it
makes them usable as a pre-push gate in a cold checkout.  (Note: the
sandbox does NOT block `npm install`, contrary to what this file said
until 2026-08-03; the zero-dependency property is a convenience now,
not a necessity.)

## `tools/dev/session-brief.mjs`  (`npm run session-brief`)

Session-start briefing, auto-run by the SessionStart hook in
`.claude/settings.json`. Prints:

- the highest `v2.3.N` on `origin/main` and a SUGGESTED free tag, one above
  every tag used on main (package.json, every log subject, the tree) and on
  the in-flight branches' own commits (v2.3.4790: a tag only has to be
  unused, `tools/dev/tagRule.mjs`);
- remote `claude/*` branches pushed in the last 72h with head-commit
  subjects — the in-flight-work collision surface;
- the 5-line session protocol.

Fetches `origin` first (7s time-box); falls back to local refs when
offline and says so. Completes in well under 10s.

## `tools/dev/precheck.mjs`  (`npm run precheck`)

Pre-push gate: `node tools/dev/precheck.mjs [baseRef=origin/main]`.
Diffs merge-base(baseRef, HEAD) against the working tree — commit your
work first so new files are seen. Exit 0 = OK to push (WARNs don't
block). Checks:

| # | check | what fails |
|---|---|---|
| 1 | syntax | `node --check` per changed .js/.mjs (via temp .mjs); string/comment-aware brace/paren/bracket balance for .jsx |
| 2 | dup-case | duplicate `case` labels in one switch (v2.3.1176 arena_bet shadowing class) |
| 3 | version-tag | v2.3.4790 (owner, 2026-11-11): a tag only has to be NEW. The added tags used nowhere on the base (its tree, any commit subject, ranges expanded) are the claim; the rest are rule-25 back-references. FAILs when the diff adds tags and claims none (taken on main first: renumber; or only back-references: claim one). WARNs when a branch from the last 48h already carries a claimed number, and lists those branches. Rule and self-test: `tools/dev/tagRule.mjs` |
| 4 | dmg-popup | raw `S.dmgNumbers.push(` in changed client files — use `pushDmgPopup` (v2.3.1188) |
| 5 | storage-keys | literal `storage.put/get('<prefix>:` in changed server/src files not in the ARCHITECTURE-HANDOFF rule-2 registry (GameRoom only; marketplace/arena/leaderboard/feedback DOs exempt) |
| 6 | proto-safety | WARN: `= {}` / `: {}` indexed nearby by an id-shaped bracket key — use `Object.create(null)` or `Map` (duel.away v2.3.1175, party meta v2.3.1185, amulet tiers v2.3.1192). A site triaged SAFE (server-generated key, join-gate-protected player id, or not-a-map) carries an inline `// proto-ok:<reason>` marker and is skipped (v2.3.1214) |
| 7 | server-tests | `cd server && npm test` when server/ or src/ changed (zero-dep, sandbox-safe, ~30 s; src/ since v2.3.3001, as the mirror audits read the client; since v2.3.3302 every suite, four at a time, every failure listed: server/test/run.mjs) |

Known limits: check 5 is literal-only (computed keys aren't extracted —
register them by hand); check 6 is a heuristic, review each hit; the
JSX balance check tolerates prose apostrophes but can't catch every
malformation `vite build` would (CI still runs lint + build).

## `tools/qa/mp/` — headless MULTIPLAYER tests (v2.3.1609)

Two real Chromium browsers driving the real React UI against a real
GameRoom Durable Object. Not mocks: `wrangler dev --local` serves the
actual worker over a real WebSocket, and each browser CONTEXT is a
separate browser profile, so the two players get separate `bp_`
passphrases — the headless equivalent of the manual `?guest=1` trick.

```
npm run build                    # the tests serve dist/, so build first
node tools/qa/mp/run.mjs         # every scenario
node tools/qa/mp/run.mjs questline membudget   # named ones (v2.3.4674: `trade`, `duel` went with the old map)
node tools/qa/mp/audio-formats.mjs   # every SFX decodes in Chromium
```

Exits non-zero on any failed assertion. Roughly a minute per scenario;
most of that is the loading screen honouring the animation-preloading
law, which is correct behaviour, not slowness to optimise away.

Notes for anyone extending it:

- **Every scenario names its lane** (v2.3.5223, card O PR 3). A scenario
  file exports `export const lane = 'full';` (the `full` lane is today's
  drawing, exactly: `docs/LANES.md`), and `export const govern = true;` to
  ask for the governor (`mp-governor`). `run.mjs` refuses one with no lane,
  or a lane not in the table, before anything boots; the harness puts
  `lane=<it>` (and `govern=1`) on every page `H.newPlayer` opens, so the
  ladder holds still on a test's page. A scenario that opens the game's page
  itself wraps the address in `H.withLane(url)` (another tool:
  `withLane` from `tools/qa/lane.mjs`); `run.mjs` fails a game page a
  scenario loaded with no `lane=`, and `tools/guards/scenario-lanes.test.mjs`
  fails a file with no lane on GitHub. `node tools/dev/name-lanes.mjs`
  writes the line where it is missing (run twice, it changes nothing).

- **The browser's renderer: `BT_QA_RENDERER`** (v2.3.6426, card CK-renderer;
  TRAPS §355). A Claude session's cloud image sets
  `CHROMIUM_WEBGL_RENDERER=swiftshader-llvm-fast`, which compiles the game's
  shaders for about 140 s on EVERY page load (a load is 147 to 170 s, a
  second page the same again, and `H.enterWorld` gives up before the Wheel).
  `H.launch` therefore gives its browser `swiftshader` (what GitHub's checks
  draw with: 22.5 to 30.4 s a load here) unless `BT_QA_RENDERER` says
  otherwise: `BT_QA_RENDERER=box` leaves the machine's own value alone (the
  image's fast frames: 23.5 a second in BroTown against 6.5; use it for a
  frame-rate reading, `phoneframe`, `heldsweep`), and any other value
  (`lavapipe-patched`...) is passed on as the renderer. The choice is
  `tools/qa/mp/renderer.mjs`, held by `tools/guards/renderer-choice.test.mjs`.
  Only `H.launch` calls it: the older one-off launchers under `tools/qa/`
  (`qa-*.mjs` and the rest) still draw with the machine's own value.
- **A slow machine: `BT_QA_PROFILE=<name>`** (v2.3.5860-5861, card O2).
  Two profiles, made only of knobs that already exist
  (`tools/qa/profiles.mjs`): `budget-android` (the processor 4x slowed,
  the whole site down a 250 KB/s line, the `light` lane) and
  `hotel-laptop` (2x, a 120 KB/s line, `light`). The harness sets
  `BT_QA_CPU_THROTTLE`, `BT_QA_SLOW` and the lane from it when it loads; an
  unknown name stops the run, and so does a knob also set by hand to another
  value. Any scenario runs under one; three read it:
  `BT_QA_PROFILE=hotel-laptop node tools/qa/mp/run.mjs desksmooth` plays
  one part, the 1920 x 1080 window under the profile;
  `BT_QA_PROFILE=budget-android QA_DIST=dist-prof node tools/qa/mp/run.mjs
  heldsweep` (or `phoneframe`) writes `out/heldsweep-<profile>.json`
  (`phoneframe-<profile>.json`). The budgets are judged as written: a slowed
  page's holds are longer, and what is over goes in a census
  (`docs/plan/census/O2-profiles.md`), never a raised line.
  `tools/guards/qa-profiles.test.mjs` holds the table.

- **What a frame costs, and what an idle page does** (card PRT, v2.3.6720):
  `QA_DIST=dist-prof BT_PF_DPR=0.5 BT_PF_ALLOC=1 BT_PF_REACT=1 node
  tools/qa/mp/run.mjs phoneframe` adds two windows to each scene: who makes
  the garbage (KB a frame and KB a second, by function) and who draws again
  (React renders a second, by component). `BT_PF_SCENES=fightreal` is a
  fight the blows land in. `BT_PF_DPR=0.5` (about 11 frames a second here)
  or `0.2` (about 30) gives a phone's frame rate: at a phone's own pixels
  this box draws 2 a second. `node tools/qa/mp/run.mjs idlecensus` counts
  what a page standing still does (worker messages, commits, timers,
  socket frames) against its lines: `docs/specs/idle-census.md`.
- **CLAUDE.md says the sandbox blocks `npm install`. That is stale** —
  it succeeds for both the client and `server/`, which is the only
  reason any of this is possible.
- **The scenarios play the OLD combat unless they ask** (v2.3.4396; noted
  here v2.3.4794). The game attacks by hand now (a sword's swipe, a bow's
  flick, no tap lock: `docs/specs/manual-combat.md`), but about 120
  scenarios drive the held attack and the tap lock (`S.autoAttack`,
  `S.lockedTarget`, a press of the disc), so `H.newPlayer` adds `manual=0`
  to every address that does not name `manual=` itself
  (`tools/qa/mp/harness.mjs`). A new scenario about fighting plays what a
  new player gets by passing `query: 'manual=default'` (since v2.3.4655 the
  free-swing sword and the perfect strike, and since v2.3.4800 the sword's
  feel -- the blade's glint, the cut that follows the thumb; `manual=3` is
  the same), as `mp-swordfeel` does. `manual=1` is the plain swipes and
  `manual=2` the slingshot bow (`mp-manualcombat`). `swordfeel=0` is the
  sword without its feel. (The timing bar and `mp-timingbar` are gone,
  v2.3.4800.) The feel's probes: `window.__btWeaponFeel()` (readiness, the
  glint, the last cut's turn; `.tick()` runs the loop's frame now,
  `.contact(m, ang)` a contact) and `window.__btWeaponFeelFx()` (its layer).
- `window._gameState` is a **ref**; the live state is `.current`.
  Reading the ref yields `undefined` for every field and looks exactly
  like "the player never joined".
- Join **sequentially** (`joinPair`): open B's context only once A is
  fully in-world. Opening both first left `S.others` empty every time.
- A player who never moves is never marked dirty, so per-player tick
  deltas never mention them and a peer waits forever — `waitMutualSight`
  nudges both.
- Actions go through the DOM (that is the point), but three shipped
  bridges save the tests from pixel-accurate canvas taps:
  `__broInspectPlayer(id)` opens the real inspect card,
  `__broLegacyUI.chat()/.clan()` toggle those panels, and the operator
  endpoint `POST /api/admin/grant` seeds gold and items through
  `_creditPlayer` — the same path market, mail and duel payouts use.
- Aim from the **camera**, not the window centre: `worldX = screenX +
  camera.x`, and the camera clamps at map edges. A swing aimed at the
  middle of the window can be tens of degrees off, and the server's arc
  check (`±arc/2`, default ±34°) then drops it — which reads exactly
  like a broken duel.
- **Melee reach is 50px, checked against the SERVER's copy of both
  positions.** `waitMutualSight` nudges the two players apart to make
  them dirty, which leaves them ~58px apart — every swing was dropped
  as out of range while the client's stale mirror of the peer still
  read 8px. Anything geometric: walk into range and confirm the
  distance via `serverPlayer()` before asserting.
- **Damage popups expire.** The renderer destroys them a beat after
  they spawn, so a single read after the fact is a coin flip — the same
  build gave `["Hit! -4"]` on one run and `[]` on the next. Sample
  continuously and accumulate.
- Anything the server owns (hp, coins, inventory, position) should be
  read from the server (`serverPlayer` / `adminPlayer`), not from a
  one-shot client read that races the echo. Assert the client too when
  the point is that the PLAYER can see it — but as a separate check, so
  "the server didn't do it" and "the screen didn't show it" stay
  distinguishable.
- Ports are OS-assigned per run, and the worker is spawned detached and
  killed by process group. Both exist because a leaked wrangler used to
  poison the next run before a single assertion ran.
- **The pictures draw a fallback font** (v2.3.3030). The game loads
  Source Sans 3 from Google Fonts, and the scenarios' browser does not
  trust this sandbox proxy's certificate (`net::ERR_CERT_AUTHORITY_INVALID`),
  so every word in a scenario's screenshot is DejaVu Sans, about 30% wider:
  text that fits on a phone looks cramped, and a width check measures the
  wrong font. Before taking pictures for the owner, install the real one:
  curl the TTF links from `fonts.googleapis.com/css2?family=Source+Sans+3:...`
  (a plain user agent gets TTFs) into `~/.local/share/fonts` and run
  `fc-cache -f`. A family whose `@font-face` never loaded matches an
  installed font of that name. (`tools/qa/quest-sheet-shot.mjs` opens its
  harness pages with `ignoreHTTPSErrors`, which lets the stylesheet load.)
- **`pkill -f workerd` inside a command that mentions `workerd` kills that
  command's own shell** (v2.3.3033). `-f` matches the whole command line, which
  includes the text of the `bash -c` you are typing, so the shell dies (exit 144)
  before or after the real work, with no output. Put the cleanup in a script file
  (the QA wrapper `each.sh` does) or match by pid.
- **A screenshot waits for the game's next frame** (v2.3.3030). On the
  software renderer at dpr 3 a frame takes most of a second, and
  `page.screenshot` came back 2.5-3 s after it was called, so anything on
  screen for about 2 s (a banner, a confirmation) was gone from the picture.
  mp-questwin's `shot()` holds the page's `requestAnimationFrame` while it
  shoots, which brings it to about 1.3 s.

## `public/tools/draw.html` — the prize draw (v2.3.2030)

A standalone page (no build step, same pattern as `anchor.html` and
`deploy-scores.html`) that picks the merch winner from a Bitcoin block hash.
Open it, set the event window, load the entrants, lock, and it draws by itself
when the block is mined.

Two things about it are load-bearing rather than cosmetic, and both are tested:

* **It refuses to draw against a block that already exists.** Locking requires
  a target height strictly above the current chain tip, and the tip at lock
  time is recorded in the commitment. If you can pick the block *after* seeing
  the hash you can fish for a winner, which makes the whole exercise theatre.
  The refusal is the product; the modulo is not.
* **Entrants read `series.kills` and `level`, never the top-level
  `kills`/`playtime`/`goldEarned`/`ap`.** Those ride the client-reported
  `rpgData` blob (see the comment at `leaderboard.js:56`) and are forgeable by
  a modified client. Entrant ordering is by row id, not by the order the
  server returned rows, so two people drawing from the same data number the
  list identically and get the same winner.

**The event window is pinned as absolute UTC** (v2.3.2031: 2026-08-28
16:00–18:00 UTC, i.e. 9–11am PDT) and rendered into whatever timezone the
viewer is in. The page is shared outside the team, and a hardcoded "09:00
local" would read as 9am to everyone regardless of where they are, quietly
selecting the wrong two hours of players. The panel prints the window back in
both UTC and the viewer's own zone, because the two readings of this event's
time were once given two hours apart (9am PDT is 16:00 UTC, not 14:00).

**Entry needs a minimum level** (v2.3.2032, default 5, editable on the page).
This is anti-Sybil, not elitism: identity here is deliberately cheap — a silent
passphrase per browser, no email, `?guest=1` mints another in the same tab — so
with presence alone as the qualification a fake entry costs about ten seconds
in an incognito window. Level cannot be faked (character level is the sum of
the three trained skill levels, all awarded server-side from damage actually
dealt, `prog3.js`). A fresh character is already level **3**, so level 5 is two
level-ups — measured at roughly **37–41 starter slimes** (~38 HP each,
XP = damage × 0.4, 560–605 XP needed), i.e. real minutes per throwaway account.

The threshold is an input rather than a constant because it has a real cost: a
genuine latecomer may not clear it. The page names everyone it excluded and
their level, so a shortened list never looks like a complete one.

`node tools/qa/draw-page.mjs` drives the page in a real browser with both the
leaderboard and the block explorers stubbed — no internet, no live worker
needed. 48 assertions. Every browser context is pinned to `Europe/London` on
purpose: run the suite in `America/Los_Angeles` and a page hardcoding "09:00
local" would pass everything. That pinning immediately caught a bug in the
suite itself, where fixture dates were formatted in node's timezone and parsed
in the browser's — an hour's drift that silently swapped one entrant for
another that should have been excluded. Both properties above were mutation-checked: reading
the forgeable field, or committing to the current tip instead of a future
block, each turns the suite red.

Not on the CI path (same as `deploy-page.mjs`) — run it when the page changes.

## `.claude/settings.json`

Holds the SessionStart hook wiring only. If you add settings, keep the
hook intact — it is how every future session learns the current tag
high-water before claiming one.
