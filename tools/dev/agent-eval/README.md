# BroTown regression and agent evaluation

Get feedback on an edit in seconds. Keep the full precheck on the candidate before pushing. The quick commands below run locally and require no model calls.

## Choose the smallest useful check

| During development | Command from the project root | Measured median |
|---|---|---:|
| Changing the CI diagnostic tool | `npm run eval:agents` | 0.78 s |
| Touch, jump, combat or the controller | `npm run test:focus -- controls` | 2.48 s |
| First quest, journal or crafting ladder | `npm run test:focus -- onboarding` | 0.74 s |
| Monster appearance, facing, loot or palette | `npm run test:focus -- monsters` | 3.01 s |
| Test harness, time, system map or dependencies | `npm run test:focus -- tooling` | 2.11 s |
| All four groups together, 19 suites | `npm run test:focus` | 4.10 s |
| Repeat failures from a raw Server CI job log | `npm run test:focus -- --log job.log` | Depends on failures |

Three local runs each with Node 24.24.0, including npm startup on a shared host. Runtimes vary by machine and load. A group is deliberately narrow. Its name says which local tests to start with. It cannot prove that the entire feature works. Among 137 historical failed suite observations, 47 across 15 jobs have names in these groups. Repeated failures in one change can inflate that number.

- Combine groups in one invocation. Edit [focus.json](focus.json) to change membership. The runner deduplicates exact filenames, checks they exist, and calls the existing runner in its normal working directory. No shell command from a log is executed.
- To inspect a log first, use `node tools/dev/agent-eval/diagnose.mjs < job.log`. Exit 1 means it found a failure. Exit 2 means it could not identify one. A truncated log can omit failures. Check the job revision and status separately.
- For an individual suite outside these groups, use its full filename, e.g. `(cd server && node test/run.mjs quest-journal.test.mjs)`. Use the actual changed system's tests and check both normal and adverse behavior.
- For visual or multiplayer changes, build the current client once. Pass relevant scenario names together to `node tools/qa/mp/run.mjs` so they share the worker, browser and static server while retaining fresh player contexts. For example, use `mayorgrotto questpins` for related quest changes. Keep separate cold starts for startup, memory, reconnect and performance comparisons. Keep the existing device, orientation and memory requirements.
- Before a push, run `node tools/dev/precheck.mjs`. Set `BT_PRECHECK_PROGRESS=1` to stream suite timings and failures as they arrive. Use the same runtime as the relevant workflow when diagnosing a difference. Server CI uses Node 20 on the audited revision. Client and Memory use Node 22. A focused pass cannot replace any required check.

## Replay a real failure

Use a trusted full clone with history and remote branches. Run `npm ci` in the root and in `server/`. The body probe also needs a Playwright Chromium installation or an absolute executable path in `CHROMIUM`. The fast diagnostic guard needs only Node. Historical replay executes code from Git, and grading executes submitted tests. Use a disposable environment without credentials or network access for untrusted work. A temporary folder or a Node VM is not a security boundary.

| Command | What is measured |
|---|---|
| `npm run eval:history -- midnight charge-harness moved-gesture` | Six executions covering the three blind tasks in 10.66 s in one local run |
| `npm run eval:history -- snowman body-cache monster-queue` | Three appearance and scheduling regressions with historical controls in 13.17 s in one local run |
| `npm run eval:history` | All 24 broken and repaired pairs, grouped by revision |
| `npm run eval:smoke` | Client smoke exit decisions for 11 recorded recovery events, plus real-error controls |
| `npm run eval:memory` | Twenty recorded readings against the ten jobs' original budget judges, including missing and boundary values |
| `npm run eval:fleet -- /path/to/parent` | Four other repository checkouts under a common parent, defaulting to siblings |
| `npm run eval:trial -- check-branch` | The three tests in this checkout against healthy and mutated sources from the audited GameDev base |

[Cases](cases.json) pin the broken and repaired commit, expected symptom, source paths and lesson. Copy a similar row, add a unique ID, capture the earliest specific diagnostic and set any deterministic clock or seed. A new row must fail for that reason on the broken revision and exit successfully on the repair. Missing snapshots, crashes in setup and timeouts do not count as successful reproductions. A missing module is deliberate in the server-only dependency case.

The runner extracts regular source files on demand, avoids copying the art library, reuses one source snapshot for checks at the same revision and starts each test in a fresh process. It links the checkout's installed server dependencies. It does not reconstruct old runner images or every historical dependency version. Missing objects fail visibly. Six of the 25 GameDev code revisions lived on topic branches at audit time. A shallow clone or a clone missing those branches cannot run everything. For the six, preserve the histories of `codex/brotown-realms-encounters`, `codex/gesture-combat` and `codex/controller-thumb-layout`. The memory and smoke fixtures also identify their required revisions.

## Compare agent instructions

This experiment changes project guidance and tools. It does not train model weights. [system.md](system.md) is an editable project role. Hosted system messages, private sessions and historical tool traces are unavailable. The original profile uses a neutral role, the historical project rules, Claude configuration and historical source tools available in the snapshot. The revised profile overlays the current [AGENTS.md](../../../AGENTS.md), [CLAUDE.md](../../../CLAUDE.md), [triage instructions](../../../.agents/skills/brotown-triage/SKILL.md), [Claude command](../../../.claude/commands/diagnose-ci.md) and log diagnosis tool. Session hooks stay off.

1. Prepare two new directories outside the checkout with `npm run eval:trial -- prepare original ../trial-one` and `npm run eval:trial -- prepare revised ../trial-two`. Randomize which profile gets which directory between experiments. The tasks are in [trials.json](trials.json).
2. Give a fresh agent access only to its own directory. Supply ROLE.md as project instructions and TASK.md as the task. Keep the model, budget, offline tools and task text the same. Keep the grader and solutions outside both workspaces. Limit edits to the named tests and inspect the diff.
3. In a disposable evaluation environment run `npm run eval:trial -- grade ../trial-one` and repeat for the second directory. The [grader](grade.mjs) copies each submitted test onto a fresh historical source tree and checks its healthy path plus two defects. A broken healthy control earns no credit for detecting defects. Inspect any misses and check that a failure is for the intended reason.
4. Change one instruction, tool or skill at a time. Start with the failed task and a nearby counterexample. Reserve fresh cases before tuning and score each distinct incident once. Only run more agent trials when the cheap controls still leave a decision to test. Track the score, elapsed time, model usage if available and unnecessary edits. A tie on a tiny set calls for harder unseen tasks.

See the [evidence and limitations](#evidence-and-limitations) for the baseline, the blind comparison and the timing experiments.

## Evidence and limitations

Audit snapshot of 26 December 2026 at [GameDev 5689bb5601](https://github.com/hemibroscommunity-del/GameDev/commit/5689bb5601076e650336fc2d0c22aa6160613d8b). All counts refer to data visible to the audit. Deleted branches, expired logs, unpublished work and private agent conversations cannot be reconstructed from Git.

### What changed

| Measurement | Baseline | Revised | Interpretation |
|---|---:|---:|---|
| First diagnostic visible to the developer | 8/137 | 137/137 | The old precheck printed the last 30 lines. The new one pairs the first captured cause with the suite and rerun. |
| Separate validation jobs, included above | 3/19 | 19/19 | Fifteen additional jobs. Thirteen of their sixteen suite names were new to the formatter. |
| Existing vs strengthened tests at the same audited game revision | 7/9 | 9/9 | Three healthy controls and six single-defect checks. Two silent regressions now turn the tests red. |
| Fresh agents on three historical repairs | 9/9 | 9/9 | One independent agent per guidance profile. No measured prompt advantage. |

The first formatter recognized explicit failure lines and recovered 101 of the first 118 observations. Recognizing exception and assertion lines brought it to 118/118. The formatter was then checked on the 19 additional observations. [Traces](traces.json) keep the GitHub run, job, SHA, clipped diagnostic, failed-suite footer and line distances. Numbers in the line list represent omitted lines. [Scoring](score.mjs) checks a cue prefix on its own diagnostic line for the legacy tail and requires the new output to associate it with the right suite and exact command. This measures visibility of evidence. It does not measure root cause accuracy or whether a code change was correct.

The blind trial covered daily reset timing, a missing touch-mode dependency and a gesture moved out of the UI. Both agents received the same repair tasks offline. The first grading pass replaced a gesture call with an undefined function. That unfairly rejected a behavioral test with a ReferenceError while a source check caught the edit. We changed that mutation to a valid false result and reran all submissions. The scores above use the corrected version. The quick group command was added to project guidance after this trial. A broader check caught a new direct import from a large data file in one repair. The branch uses a controlled range multiplier in the harness, and the tooling group now includes the tests-by-system guard. The behavioral grade alone did not cover this repository rule. For future comparisons, freeze the entire grading setup first and rotate to unseen incidents.

On the audited base the Charge button must **stay hidden** over the gesture controls, including with an eligible monster locked. On the earlier task revision it was **visible in the corner**. The two grading modes intentionally test different requirements. The jump regression disconnects both calls while leaving the detector definition intact. The updated checks identify both the move and release paths.

### Scope and repeated failures

| Repository | Reachable commits | Pull requests | Example checked |
|---|---:|---:|---|
| GameDev | 16,531 | 2,730 | Diagnostics, controls, CI scope, memory, gestures, onboarding and art |
| Hemi-Bros-catalogue | 1,051 | 0 | Missing exact-case site entry restored |
| brotown-server | 92 | 2 | Closing a stale connection dropped replacement player state |
| brotown-ui-review | 15 | 0 | Five views missed the same ATK state, nine total capture gaps |
| Test | 7 | 0 | Two missing site entry revisions and their repairs |
| **Total** | **17,696** | **2,732** | |

The scan used commit subjects and bodies across fetched refs and pull request titles and bodies. In GameDev, 58 non-merge messages and 72 PRs mentioned flaky, intermittent, nondeterministic or timing-dependent behavior. Another search for stale, outdated, obsolete, brittle or fragile within 60 characters of test, guard, suite, assertion, check, harness or fixture matched 48 non-merge messages and 46 PRs. These are overlapping search signals, not verified incident counts. The smaller repositories have independent checks in [fleet.mjs](fleet.mjs). Site entry checks concern the Git tree only. A missing screenshot is a review gap.

GitHub returned **529 failed workflow runs across 419 revisions**, all in GameDev. Server CI accounted for 267, Client CI 127, Memory 99 and deployment or other workflows 36. The same commit can fail several jobs. Of the runs, 505 referred to revisions present in the fetched Git history. The examples below are selected for reproducibility. They do not exhaust every run.

- **Server CI.** Forty distinct revisions yielded 137 suite observations in 54 suites. Repeats included the switch guard (12), page rules and file limits (8 each), and Block, Charge and stick visibility (7 each). See [the touch job](https://github.com/hemibroscommunity-del/GameDev/actions/runs/51418892167/job/158882030474) and [the moved gesture](https://github.com/hemibroscommunity-del/GameDev/actions/runs/51907197367).
- **Historical code.** All 24 pairs reproduced the specified failure and passed on their pinned repairs. Twenty are exact failed revisions with matching diagnostics from 11 CI runs. Four are reconstructions. A fixed random seed reproduces a guard-break edge case, a later test exercises old snowman remains, a synthetic canvas contains a blank body frame and a controlled worker exposes monster queue ordering. These cannot establish the original random seed or certify an iPhone.
- **Client CI.** Eleven of the last twelve failed jobs examined shared one false alarm. All eleven joined with zero page errors and logged only resume, resynchronization and audio recovery. [Smoke replay](smoke.json) feeds those event kinds to the old and repaired exit conditions. The remaining job failed a facing check and stays outside that score.
- **Memory.** [Recorded data](memory.json) cover 14 heap, five buffer and one worker overage across ten jobs. All 20 reproduced under their historical judges. This says nothing about a new device's actual memory use.
- **Session coordination.** The previous brief scanned only Claude branches. In a temporary Git repository with recent Claude, Codex and unrelated branches, the old brief reserved one active tag. The revised brief reserved both relevant tags and left the unrelated one alone.

### Time and compute

[The successful Server CI run](https://github.com/hemibroscommunity-del/GameDev/actions/runs/51955788496/job/160637700493) completed 830 suites in 597.7 seconds with four workers. The switch check took 465.8 seconds, frame pacing 169.8, the file-size guard 137.0 and the global-state reader guard 77.5. These overlap. Their wall times cannot be added to predict savings.

The [frame-pacing test](../../../server/test/frame-pacer.test.mjs) now reuses the cost of an unchanged frozen quality setting and one pacer reading within a frame. No product code changed. The simulation still advances every frame and retains the seeds, heat changes, measurement windows and thresholds. In a local comparison on Node 24.24.0, the order was revised, original, original, revised. All four outputs were byte-identical with 195 passing checks each.

| Frame-pacing test | Elapsed seconds | Mean | Mean CPU seconds |
|---|---|---:|---:|
| Original | 165.95, 147.34 | 156.65 | 173.86 |
| Revised | 72.66, 56.60 | 64.63 | 72.06 |

That is a 58.7% reduction in elapsed time for this suite. The host was shared. No full GitHub speedup has been measured. In a separate warm-cache experiment the initial 18-suite set took a median 3.47 s with Node's compile cache and 3.53 s without it. That difference is too small to justify changing the default. The unchanged guest retention test measured 4,191 and 4,177 bytes per guest in two Node 24 runs. An isolated Node 20.20.2 run measured 2,861. The 4,096-byte threshold is unchanged.

Changing just the order offers little on this run. At four workers, the recorded suite durations sum to 2,387.4 worker-seconds. Even perfect balancing at those durations has a lower bound of 596.8 seconds, within a second of the actual run. The ten longest suites accounted for 47.9% of that sum. Reduce repeated work inside the expensive suites before tuning queue order. This arithmetic assumes unchanged durations, and does not predict the effect of more cores or nested workers.

For the next full-suite experiment, record the changed switches and total invocations with `node tools/guards/switches-thrown.test.mjs --list`. Compare runs on the same revision, changed paths, runtime and worker count. Separate the switch matrix from independent tests when measuring contention. Keep every required switch combination and compare both elapsed time and CPU time before adopting a new schedule. Never compare a small switch sample with a full rehearsal as a speed gain.
