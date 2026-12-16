# Card LOAD-doorwarm: the world's pictures start at the door

**The owner's words (2026-12-16).** Asked where optimizing pays most, they were told: "Start earlier: download the world's pictures while the player is still on the login screen. Today they start only after the tap into the game; on Nov 26 your phone had spent about 6 s on the login screen by then. The bro's own pictures already get such a head start; the world's roughly 1,000 files do not." The owner: "Go with your recommended". Moving these loads EARLIER is what the owner approved; nothing moves to first use.

**Purpose.** A first-time visitor (a judge on a computer; the owner's first login on 11-27 had the loading screen up 42.5 s) spends the login screen and the character creator with none of the world's roughly 1,000 files loading. They should be there when the player taps in. The owner returning gains the seconds spent at the door (about 6 s on 11-26).

**Tag:** 6764 (LOAD's block; 6762 stays the card's part 3; `git fetch origin` and check it is unused before you claim it). Do not edit `tools/dev/tag-blocks.json`.
**Model and effort:** the strong model, high.

**Measured today by the orchestrator's part 1** (main 9a42541, `npm run build`, 390x844, `world: 'wheel'`, the session's test machine, the browser's own software renderer at 3x): a first visit asks 1,434 files, 31.85 MB; `pictures` at 22.3 to 25.6 s and `world` at 26.2 to 29.5 s in `__btLoadTimes()`; the same 13 groups end last (petSheet, arrowBlast, playerDeath, fxStrips, fx, monsterShots, slime, townPlots, statDemo, levelUpBurst, traits, capes, broBadge). `broBadge` reports `rejected` in `__btPreloadReport` in every plain run on that box and `fulfilled` with animation frames held (not chased: if you learn why, it is a Found line, and see reading 2). The owner's iPhone, 11-26 (`docs/specs/load-times.md`): loading screen up at 6.1 s, pictures ready 18.0 s, screen gone 27.4 s.

**The code today.** `preloadWorldAnimations()` (`src/rendering/preloadAnimations.js:368`) is called only from `preloadPlayerAssets()` (`src/rendering/pixiRenderer.js:157`), which starts at the tap into the game (`src/ui/BroTown.jsx:12496`; `:12601` on the auto-rejoin road). `prewarmBaseSheets()` (`pixiRenderer.js:235`, v2.3.715) runs the bro's own base loaders early, kicked 2.5 s after the welcome screen (`src/game/characterCreatorEffects.js:544`; the delay is v2.3.717's: the warm raced the welcome art, "modal loads slow"). The loading bar (`src/rendering/loadWatch.js`) already counts a file that came before the screen as kept.

**You hold:** `src/rendering/preloadAnimations.js`, `src/rendering/pixiRenderer.js` (the preload functions only), `src/game/characterCreatorEffects.js` and the doors' mounts, a NEW module under `src/game/` (the door's rule) and its suite, `src/game/loadTimes.js` and the Test panel's Loading times readout, the switch's rows (`src/game/switches.js`, `tools/guards/lib/switches.mjs` by `--write`, `tools/guards/lib/systems.mjs` if the guard asks), a new `tools/qa/mp/mp-doorwarm.mjs`, `docs/specs/load-times.md`, this card and the status. NOT `server/`, NOT `.github/`, NOT `src/networking/`, NOT `public/_headers` (card KEEP's).
**Held by others today (open drafts, not yours to touch):** `src/ui/panels/NameModal.jsx` and `src/styles/game.css` (#2677, the creator's touch floor); `src/ui/BroTown.jsx` near the farm prompt (#2674): in `BroTown.jsx` you add calls only, a line or two, nowhere near it. Eight drafts (#2671 to #2678) each add rows to `src/game/switches.js`, `tools/guards/lib/switches.mjs` and `systems.mjs`: your row goes on a line of its own, and you merge `main` once before the last push.
**Laws:** CLAUDE.md §7 PRELOADING (the loading screen awaits the same promises as today), MEMORY (`mp-membudget` holds its lines; nothing is held that was not held at the end of loading today), THE PAGE'S ONE THREAD (the door answers: done-when 3), the switch table, §6 (phone tests in the Wheel, `world: 'wheel'`, a `lane`), finish.md part 5 rule 5 (the rule is a module under `src/game/`, the big files gain calls, not logic).

## Readings chosen for you

1. **THE SAME LOADERS, NO LIST OF FILES.** The door runs the world's groups' own loaders (as `prewarmBaseSheets` runs the bro's), so every address is the loader's own and nothing is downloaded twice. A second list of addresses is refused: addresses are a mix of hand-versioned, table-stamped and bare (card KEEP is moving them), and a warm that asks a different address downloads the file twice. `preloadAnimations.js` gains an exported table of its groups (name to the function that starts it), which `preloadWorldAnimations()` itself is then made from; the door's rule (when to start, the order, how many at once, when to stop) is the new module under `src/game/`, with a suite of what it DOES.
2. **A group's loader must give back its kept promise when the loading screen asks again.** One that does not (it starts a second download or a second decode when called twice) is LEFT OUT of the door's warm and NAMED in the status, never patched in a hurry. The same for a group that rejects at the door.
3. **GENTLE.** After the door has dressed (2.5 s is the floor; "the door's own pictures have arrived" may replace the clock), the bro's base sheets first as today, then the world's groups a few at a time. The warm decides only WHEN a loader starts, never what it does. A group found to hold the door (done-when 3) stays behind the loading screen and is named. At the tap the pacing ends at once: everything not yet started starts as it does today.
4. **THE LAW HOLDS.** The loading screen awaits the same promises as today; nothing moves to first use.
5. **On by default, `?doorwarm=0` the game as it was**: its row in the switch table, and a suite or scenario that throws it (`switches-thrown` holds a line on page switches with neither).
6. **It runs on every door** (the login screen, the character list, the creator), not only where `characterCreatorEffects.js` mounts; the roads with no door (a resume, the auto-rejoin) are unchanged.
7. **A visitor who never taps in has downloaded the world's files**: accepted; write it in `docs/specs/load-times.md`.
8. Zone art and the Wheel's walk-loaded monsters are not the door's: only what `preloadWorldAnimations()` holds today.

## Done when (on the session's test machine, the browser's own renderer, and said so)

1. A new phone test in the Wheel (`mp-doorwarm`, with its lane): after 30 s at the door, the time from `loading` to `pictures` in `__btLoadTimes()` is under half of the same run's `?doorwarm=0`.
2. No address is requested twice in a visit because of the warm: the request counts with it on and off are equal (by address).
3. The door answers: with `BT_QA_CPU_THROTTLE` at the slow phone's setting, the longest hold of the page at the door with the warm on is within a stated margin of the warm off, and a tap in the creator still lands.
4. `mp-membudget` holds its lines (a line raised only with its MB and why in the PR body).
5. `preload-census` and the law's tests are unchanged.
6. The Test panel's Loading times says the door's head start (seconds before the tap, groups ready at the tap), so the owner's next copy shows it; `mp-loadtimes` still passes.

**Dodges to plant** (each must turn a check red; say which): a group that is not idempotent started at the door (two downloads); the warm running under `?doorwarm=0`; the warm starting before the door's own art; a group that rejects at the door poisoning the loading screen's await; the gentle pacing still throttling groups after the tap.

**The PR's words carry, for the owner (the orchestrator passes it on): PREVIEW:** open the preview address in a private tab, stay about 30 s on the login screen or in the creator, tap in: the loading screen should be clearly shorter; then Test panel, Loading times, Copy.

## LATER lines to write at the end of `docs/plan/cards/LOAD.md`, not to start

- (i) Packing the head pieces into sheets: about 547 requests, 1.6 MB (headwear 287, species 69, hair 66, eyewear 64, eyestyle 45, facialhair 16; 889 requests under 8 KB are 2.55 MB; measured 12-16 on the test machine). It is in `entityRenderer.js`; it waits for this line's and KEEP's numbers and the phone's paste.
- (ii) What the phone's own 12 s of picture work is (the card's part 3; needs the owner's paste).
- (iii) #2666's body claims 42 requests for missing head-piece files on a cold load: not verified.
- (iv) The page's first request is Google Fonts' stylesheet, a third-party host before first paint: a note.

## As built (part 4's session, 2026-12-16; the orchestrator: "SHIP as it is")

- **Done-when 1 is NOT met** (a base, not ticked as its purpose): loading to pictures 19.8 s with the warm against 20.9 s with `?doorwarm=0` (an earlier run 18.6 against 20.4), the session's test machine, the browser's own software renderer, 30 s at the door. Why: the slowest groups (pet sheet, arrow blast, death strip, capes, slimes, town plots, the head pieces' hair masks) wait for the renderer's word on colour numbers (`p256.js whenPaletteDecided`), and the renderer is made only after the door; started at the door they wait 20 s and take the full-colour original (a second address, four times the memory: measured). They are left out and named (`doorWarm.js` DOOR_LEFT_OUT, `twin`); the 13 groups that never wait start at the door. LOAD.md LATER (v).
- **Reading 1, taken this way** (the orchestrator agreed): the loading screen's list in `preloadWorldAnimations` is unchanged word for word (ten of the preloading law's suites read its lines: done-when 5); the door has its own table `DOOR_STARTS` of the very same loader functions, and `doorwarm.test` 7d holds each pair equal.
