# Card PERF: the performance pass of December 2026, and its review

**Purpose:** the game does less work on every frame, every tick and every
idle second, and NOTHING a player sees or keeps changes because of it. The
pass itself came before this card was written (nine PRs merged and two
open, by other models; they wrote no card, status file or spec). The card's
own first PR, PR 12, is the review of that pass (the owner, 2026-12-07:
*"see if you can refine their work if it's needed"*): every place where a
saving changed what a player sees, left a hole or broke one of CLAUDE.md's
laws is mended, the saving kept, each mend with a test that was red on the
shipped code.

**Tags:** 7180 to 7199 (`tools/dev/tag-blocks.json`). Used on main: 7180
to 7186, 7189, 7190. Held by open PRs: 7187 (#2635), 7188 (#2636), 7191
(PR 12). Free: 7192 to 7199.
**Model and effort:** the strong model, high (the worker, the two renderers).
**Read:** `CLAUDE.md` parts 5 and 7; `docs/ARCHITECTURE-HANDOFF.md` part 1;
`docs/TRAPS.md` §123, §254, §305, §343 and §344 to §353 (this card's);
`src/game/drawOnChange.js` (its header is the rule for every polled view);
`docs/plan/census/perf-review.md` (all that the review found).
**You hold:** only the files named in a line below.
**Browser:** light: `playable`, `memory-budget` and `xpbar`, one at a time.

## The PRs of the pass (for the record)

| PR | tag | what it did |
|---|---|---|
| 1 (#2628) | 7180 | drawing: text fills set only on a change, pooled effects, the Wheel ground's due flag, the dialogue's backdrop |
| 2 (#2629) | 7181 | the page's networking and loop: lookups by id through an index (`entityIndex.js`), the ground loot compacted in place, the save and the roster written less often |
| 3 (#2630) | 7182 | idle screens: the polled controls drawn only on a change (the band, the top rail, the ability buttons, Block, the Special) |
| 4 (#2631) | 7183 | the worker's hot paths: the regen flush's pools-only fast path, the session index, the Wheel's monster grid, the wire door compiled once, indexes kept by zone |
| 5 (#2632) | 7184 | invisible monsters and running debris |
| 6 (#2633) | 7185 | iPhone memory: 2D canvases and the heap (four budget lines lowered) |
| 7 (#2634) | 7186 | the upload queue: pictures go to the graphics chip a few a frame |
| 8 (#2637) | 7189 | the strip queue let go before a fallback's decode |
| 9 (#2638) | 7190 | bone piles for mummy and skeleton loot |
| 10 (#2635, OPEN) | 7187 | the worker: a block of squares' monsters kept from tick to tick; a dungeon run's monster index dropped at its end |
| 11 (#2636, OPEN) | 7188 | the page: the end-of-swing sweep once a swing, not every frame; the periodic save off the combat frame; a ray's early miss |

PRs 10 and 11 were read with the rest (2026-12-08) and found sound: nothing
to mend. PR 12 is cut so that the three merge in any order: it changes no
line they change (its dungeon and status-list checks are suites of their
own, and it leaves `docs/plan/census/state.md` to PR 11).

## PR 12 (7191): the review's mends. DEPLOYS (it changes `server/src`)

How it was read: eleven readers, one an angle (`/repo-review`'s seven and
four for this pass: drawing, memory and loading, idle views, guards and
docs), then every candidate was tried to DISPROVE before anything was
changed. Only what survived is mended here; the rest is in
`docs/plan/census/perf-review.md`, with what would settle it.

Each line is done when its suite's named checks are RED on the shipped file
and green here, and the plants in that suite's header ("Break proofs") are
red again when the gatekeeper's lane plants them.

### The worker

1. **The XP bar fills as you hit again.** `server/src/persistence.js`
   (`PS_FLUSH`), `prog3.js`, `gear.js`, `shieldwear.js`, `join.js`. The
   regen flush's fast path (7183) compares only the eight pools; the whole
   compare it took the place of was also the echo for whatever the worker
   changes with no send of its own, and a hit's trained XP rode it. Now a
   mover with no send marks the player owed, a session is told whole again
   2.5 s after its last whole compare (a time stamp, never a count: TRAPS
   §202), a session not yet sent its first state takes the whole path, and
   the fast path has a kill switch, `vitalsflush`. Suite: `perf-hotpaths`
   1f to 1k. TRAPS §344.
2. **A finished dungeon run leaves nothing behind.** `server/src/dungeon.js`.
   The two indexes 7183 keeps by zone kept a row for every run for the life
   of the room. Suite: `dungeon-indexes`.
3. **The status pass walks only monsters with a status on them.**
   `server/src/elemental.js` (`hasElementStatus`), `server/src/index.js`.
   7183's list asked for the holder, which every monster that has once died
   keeps. Suite: `status-list`.
4. **The session index says what it leans on.** `server/src/index.js` (its
   note), `server/test/session-door.test.mjs` section 3. The index is right
   only because each writer of the map resets it on its next line; the note
   said "self-validating". The note is true now and a test fails a writer
   that does not reset.
5. **A tick frame taken from another phone's is compared too.**
   `server/src/tick.js` (an `else if (verify)` branch, tests only),
   `server/test/tick-share.test.mjs` section 6. Since 7183 phones with
   nothing of their own in a tick share one frame, and only the first of
   them was ever compared with the old build. The `tickshare` and
   `farplayers` rows list the checks that are their own.

### The page: what a player sees

6. **A pile on the ground is found by its id.**
   `src/networking/entityIndex.js`. 7181's index answered from a stale copy
   after the list lost items in the middle and grew: a twin pile for one
   loot. Suite: `entity-index`. TRAPS §347.
7. **The character list's "Played ... ago" moves again.**
   `src/networking/charRoster.js`. 7181 skipped the roster's write whenever
   nothing but the time had changed, so the time never moved. Suite:
   `roster-stamp`.
8. **The greatsword's fist hole comes back after a swing.**
   `src/rendering/textFill.js`, `src/rendering/leaves/entity-combat.js`.
   7180's "only on a change" cache had a second writer it did not know.
   Suite: `grip-hole`.
9. **Whirlwind, Shield Bash, Block and the Special redraw when they
   change.** `src/game/abilityLook.js` (new), `src/ui/panels/
   AbilityButtons.jsx`, `ShieldButton.jsx`, `SpecialButton.jsx`. 7182's keys
   read fields that do not exist (a constant key) and left the ready flash's
   end and the held face out. Suite: `ability-look`. TRAPS §346.
10. **The character creator's preview stays on a pick.**
    `src/game/characterCreatorEffects.js`. 7185 gave the composite canvas
    back in a cleanup React runs before every re-run of the effect. Suite:
    `creator-portrait`. TRAPS §345.
11. **One monster picture that never loads does not hide the rest.**
    `src/game/lookGate.js` (new), `src/rendering/wheelMonsterArt.js`. 7186
    starts one look at a time, and nothing ended a look whose download never
    answers. A look holds the line `LOOK_GATE.HOLD_MS` and no longer. Suite:
    `look-gate`. TRAPS §123's note.
12. **The Arena window hears the poll again.** `src/game/arenaPoll.js`
    (new), `src/ui/BroTown.jsx`. 7181 compared an answer with the poll's own
    last one: what the window wrote in between was never put right, and
    "Starts in N s" stood still. Suite: `arena-poll`. TRAPS §349.
13. **The ground loot's labels look as they did.**
    `src/rendering/systems/effectsRenderer.js`. 7180 turned eight spreads
    into clones WITH their overrides, which a spread had always lost: the
    names went 7 px bold, the coin count gold, the skull bigger. Each is its
    base's clone again; the sizes the code asked for are the owner's
    question (the status file's "Needs"). Suite: `loot-label-look`. TRAPS
    §254's note.
14. **The dialogue's backdrop keeps its blur.** `src/styles/game.css`. The
    owner's "Keep blur" of 2026-10-19; 7180 took it off. Suite:
    `dialogue-blur`. TRAPS §350.
15. **A piece of ground whose picture comes late still gets it**, and the
    Flame Fields' night light names its picture. `src/rendering/
    wheelGround.js`, `worldFx.js`. Suite: `ground-due`. TRAPS §348.
16. **The band, the top rail and the teaching's route redraw when what they
    show changes.** `src/game/bandLook.js`, `railLook.js`, `teachRoute.js`
    (new), `src/ui/mobile/BottomDashboard.jsx`, `ZoneHeader.jsx`,
    `src/ui/deskTeach.js`. 7182's keys left out bag counts, the stash, the
    quest dot, the TEST MODE tag and more, and three of their terms were
    dead. Suites: `band-look`, `rail-look`, `teach-route`.
17. **The dodge probe follows the renderer that draws.**
    `src/rendering/systems/effectsRenderer.js`. 7180's "install once" was
    once a page: after a black-screen rebuild it answered for, and kept
    alive, the dead renderer. Suite: `dodge-probe`. TRAPS §351.

### Guards, tables and notes

18. `server/test/strip-door.test.mjs` 4b and `strip-slices.test.mjs` 6d
    hold the plain strip door again (7189 had re-spelled 4b so that it held
    nothing of it).
19. `tools/guards/lib/switches.mjs`: `vitalsflush`'s row; `?stripgentle`'s
    row says all it turns off since 7186. `src/state/social.js` made again.
    `tools/guards/lib/systems.mjs`: the new modules' rows.
20. **The draw-on-change rule has an off-ramp, `?drawgate=0`.**
    `src/game/drawOnChange.js`, `tools/guards/draw-on-change.test.mjs` 5.
    7182 put five views behind the rule with no switch; with this address
    every view behind it draws at every look, as before. (Of lines 9 and 16
    the top rail's TEST MODE tag and the teaching's rings were seen on a
    page, the rest in node: with the switch, a view that stands still
    because of its key can be told from one that is right.)
21. The reasons carried back, and notes made true (comments only, the code
    proven the same): `src/rendering/textFill.js`, `systems/
    entityRenderer.js`, `systems/effectsRenderer.js`, `systems/
    wheelMinimap.js`, `src/game/rpgSave.js`, `src/networking/rpgSync.js`,
    `src/ui/BroTown.jsx`, `src/ui/GameApp.jsx`.
22. The record the pass did not write: this card, its status file,
    `docs/plan/census/perf-review.md`, TRAPS §344 to §353 and the notes
    under §123 and §254.
23. **The memory test's arrival is judged without the pictures' pack
    queue, and nothing in the test waits for it.**
    `tools/qa/mp/packQueue.mjs` (new), `tools/qa/mp/mp-membudget.mjs`,
    `src/rendering/p256.js` (the probe's `waitingMB`, nothing else). Found
    from this PR's own `memory-budget` check, whose first attempt was over
    the buffers' line at arrival. 7184 packs the 256-colour pictures'
    numbers one at a time, where they had all been packed at once, and the
    arrival's reading had become the page PLUS however much of that queue
    the runner had not reached: 24.6 or 24.7 MB on nine runs before it,
    25.3 to 28.6 on twelve readings since, over the line (27.5) on #2632's
    first head twice and on PR 12's first attempt. On a page main and PR 12
    hold and pack the same 77 pictures at the same pace, and read 24.7 MB
    once the queue is empty.
    - **The first mend waited for the queue, and was wrong** (this PR's
      second commit). GitHub read the arrival's buffers at 24.8 twice, and
      the tour's heap at 42.1, then 41.8, against its line of 42.0: the
      waits (27 s at the arrival, 3 s a home) moved the last stops 36 s
      on, and the page's heap grows as it plays. Red on a line the mend
      never touched, green by the workflow's retry. TRAPS §353.
    - **So nothing waits.** One look at the page's probe straight after
      each standing stop's reading says what the queue still held. The
      arrival's `buffers` are judged without those numbers, both figures in
      its label; its `total` counts them still; a home is read as it is,
      and says so if the queue is not empty; a fight has no look.
    - **What that loosens, said as the law asks:** one line at one stop.
      The arrival's `buffers` may now read over 27.5 by what the queue
      still holds there (it read 0.6 to 3.9 MB over the page's own on
      GitHub's twelve readings since 7184). The line's highest has always
      been a home's (26.5 to 27.1), read as before. No budget line changed.
    Guard: `pack-queue`. TRAPS §352, §353.

## PR 13 (7192): the off switches the worker's speed-ups never had. NOT STARTED

CLAUDE.md part 5: every new server behaviour has a kill switch. Of 7183's
paths only the regen flush's has one (PR 12). One lower-case flag each, read
where the fast path is chosen so `false` takes the old code: the session
index (`server/src/index.js`), the wire door's compiled rows
(`wire/door.js`), the tick's player memo and its shared frame keys `|*f`
and `|*n` (`tick.js`), the two indexes by zone (`tick.js`,
`eventplace.js`), the send's byte cache and tally (`send.js`). (The Wheel's
kept grid and PR 10's kept squares go off with `tickshare`.) Done when each
has its row in the switch table, its line in `liveops.test` §8, and a case
"flag off: the old answer, byte for byte" (as `tick-share` 2a). DEPLOYS.

## PR 14 (7193): the four budget lines by the file's own method. NOT STARTED

`tools/qa/mp/memory-budget.mjs`: 7185 set `artCache`, `canvases`, `heap`
and `total` from one pair of CI runs; the file's rule is the highest of
three plus scatter. GitHub's six runs since (the memory check on #2633 to
#2638) read `canvases` 7.0 to 8.0, `heap` 39.3 to 41.2, `total` 197.6 to
207.1 and `artCache` 9.3. Three runs on the test box (`node tools/dev/
gatekeeper.mjs --heap --trim`) beside them; then `canvases` lowered to lock
the saving in (about 9 on the reads given). `heap` (0.8 MB of room) and
`total` (2.9) stay unless the reads say they are too tight: then it is the
owner's word, asked once with the reads. The same for `buffers` (27.5, not
one of 7185's four): its highest is at home again, 26.5 to 27.1 on the
pass's 19 runs, 0.4 MB of room. (Its arrival reading no longer moves with
the runner: PR 12's line 23.)

Know this of `heap` before the runs (PR 12, from GitHub's logs): it reads
by the runner's speed and by the tour's length. Since 7185 its highest was
39.0 to 39.6 on the four slow runs (377 to 397 s a tour), 40.2 on the two
middle ones and 40.7 to 41.2 on the three quick (249 to 265 s); the read
the line was set from (39.0) was a slow one. And the page's heap grows as
it stands (TRAPS §353), so a tour made 36 s longer read 41.8 and 42.1.
Three runs on one box do not show that spread: set the line from the quick
runners' reads, and re-read it whenever the tour's length changes.

## PR 15 (7194) — Charge redraws only when its appearance changes

Charge still checks the game every 200 ms and redraws throughout a visible
cooldown. The timer no longer schedules React work while the button is hidden
or unchanged. `?drawgate=0` restores a redraw at every check.

In two 14-second idle samples of the production build in Chromium, the page
went from 70 React commits on `a3e6058` to 2 with this change. The idle test
now allows one commit per second. It checks the React hook at mount so a
quiet sample with zero commits can pass. `tools/guards/charge-look.test.mjs`
also exercises the button with a controlled clock. The old button scheduled
300 renders in a minute while hidden.

## Not yours

- A budget line raised: only the owner's word raises one.
- `.github/`, `server/wrangler.toml`.
- The look of the ground loot's labels and the dialogue's blur: the owner's.
