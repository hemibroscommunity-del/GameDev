# BroTown: private release graph prototype

**Status:** opt-in development feedback only; never a release certification. No GitHub writes, workflow or budget changes. Tested against main 3c44607e41ddd424c93b6d6ec8d4cf1b9c24a069 and a real zoom/HUD branch 7a0deaa64e7013707b57133dc4f5913d3320937d.

## Graph
```mermaid
flowchart LR
  Art --> FocusChecks
  Terrain --> FocusChecks
  UI --> FocusChecks
  Combat --> FocusChecks
  Tooling --> FocusChecks
  FocusChecks --> IntegratedRevision
  IntegratedRevision --> FullPrecheck
  FullPrecheck --> ServerCI
  FullPrecheck --> ClientCI
  FullPrecheck --> MemoryCI
  ServerCI --> HumanReleaseReview
  ClientCI --> HumanReleaseReview
  MemoryCI --> HumanReleaseReview
  HumanReleaseReview --> VerifyDeployment
```

Only selected focus nodes can run here; the other nodes describe explicit release dependencies. The planner never declares release green, even when every focused check passes. Maintain existing project policy for the mandatory full precheck and all required remote jobs. Verify exact merge commit and separate client/worker deployment. If an expected required path-filtered job is absent, it is unverified, not green; run it through the established workflow dispatch if relevant, not by treating its absence as success.

## Audit
- PR #2731 already implements focused 19 suites, log-driven targeted reruns, replay cases, faster frame math and AST scans. Measured session scan 94.7→42.8s; 61 matching results. Server CI 833 suites 574.2s, switch work 532.3s inside that run; Client questline 456s; memory 261s; all parallel workflows done 10m22s. Source: https://github.com/hemibroscommunity-del/GameDev/pull/2731
- Current server runner dynamically discovers suites, starts 16 known expensive ones first, uses up to four local workers. Adding more parallelism on the same shared host can create RAM and CPU contention; recent local full precheck on splash PR #2740 took 577s for standard suites and 121s for switch guard. These numbers are observed, not the prototype's benchmark.
- Server CI already uses per-PR cancellation and documentation-only detection; it runs on every push to main. Client and memory workflows have path trigger lists. They currently build the client separately in lint-build, playable and memory. npm cache is package download cache (lockfile based), not test pass cache. Most promising next optimization is a single immutable built client artifact per exact merge revision, with lint/build → playable/memory fanout **after** proving exact equivalence. Cross-workflow artifact coordination and sharing can increase wall clock, even if compute falls; measure both. Do not alter these workflows in this prototype.
- Existing tests read across trees (server guards inspect client, public, docs) and environment switches, time, Git bases, generated files, and tools. Missing dependencies must not imply unaffected. Unknown paths select *all* development lanes; this is not a substitute for running all actual tests.

## Use
Node + Git only. Run from an isolated GameDev checkout. Existing #2731 focus.json supplies controls/onboarding/monsters/tooling groups; this planner adds affected lane routing and exact deduplication, not a second suite implementation. Use #2731 test:focus -- --log FILE for incident-specific failure reruns.
```sh
node tools/guards/release-graph.test.mjs
node tools/qa/release-graph/release-graph.mjs
node tools/qa/release-graph/release-graph.mjs --base=origin/main --run-focus
```
Default is read-only planning. Includes committed diff from merge-base, staged/unstaged and new untracked nonignored paths. Renames represented by both names. Invalid/unknown base aborts. Empty changes conservatively select all. A selected missing suite aborts before any test starts. Run mode hands exact .test.mjs filenames to the existing server/test/run.mjs runner with --jobs=1. Its original reporting and exit semantics are unchanged; selected suites run once even when multiple lanes depend on them. Nonzero exit, launch errors and process termination are fail. Changed test files that still exist are added explicitly; deleted tests force broad focus without pretending to execute deleted code. No new timeout policy is imposed. Run only on quiet host; no browser, CI dispatch, install, deploy or full precheck invoked.

## Results / limits
Fixture regression passed: graph ordering, node dedup, unknown/empty fallback, Git rename, staged and untracked, invalid base, missing suite, exact runner arguments, failure and process termination. Existing runner will auto-discover the new guard. Baseline main and zoom branch were used to validate the preceding prototype; the repo-ready revision adds the existing focus config and runner integration. No full suite or game QA run during other releases.
Representative routing counts: one sprite 10; terrain 17; UI component 27; combat helper 21; unknown server file 39; terrain + UI 34 distinct (vs 17+27=44 separately, 10 duplicate invocations gone). These are **suite selection and invocation counts**, not guaranteed speedup. Full gate unchanged; no real timing claim for focused tests.
No persistent successful test cache is enabled. A Git hash alone is unsafe for these nonhermetic tests. Future cache eligibility must be explicit per node, with a complete declared dependency closure (including transitive imported and read files; exact bytes, modes, symlink targets, generated outputs; base/HEAD; command, cwd; architecture, OS, runtime binaries including browser/tool versions; dependency installation content or reproducible attestation; all relevant environment and switches; network/time inputs either excluded or pinned). Any unknown dependency or environment, altered worktree during execution, missing output, failure, timeout, stale schema or artifact checksum invalidates reuse. Store only an immutable successful record bound to those exact inputs, never the release gate or flaky/timing/browser checks. A cache miss should run the original command, not skip it. Dedup within the plan requires no test-result cache at all.
For larger parallel projects, assign exclusive file ownership; a single candidate integration commit runs full precheck once before publication. Separate CI jobs retain original semantics. Do not merge unrelated work into a mega-PR only to save a run.

## Adoption, in one release cycle
1. Orchestrator assigns file-disjoint lanes (art, terrain, UI, combat). Each checks overlapping cards and branches with session-brief first. Use the graph planner after the edits; add its selected suites to the task-specific checks that actually prove the request (e.g. directional traits in live phone world, or actual touch UI).
2. Use --run-focus on a quiet shared host, never in parallel with another local full precheck. Save the runner output if it fails. Fix/rerun the exact failure with #2731 test:focus -- --log FILE. This replaces repetitive shotgun focus requests, not incident-specific triage.
3. When the candidate is integrated, run full precheck from its exact revision. Every existing mandatory CI/deploy workflow remains. A green focused plan is never release authorization.
4. For a fresh incident or a cross-system path, use the broader fallback and a direct behavioral repro before trusting any result.

## Adaptive telemetry roadmap (not enabled)
The planner reports real planningMs, revision/base, selected and unknown paths, Node/platform/architecture, and one-worker count; --run-focus reports measured total elapsed time and requested count. Existing runner already logs per-suite ms and failures; collect those logs separately. This is observation, not cached evidence.
- First collect at least 20 representative runs: art-only, UI, combat, terrain, and integrated, with cold/warm install state and host concurrency separately recorded. Compare total suite invocations, summed CPU time where available, wall time (median/p90), first failure latency, peak RSS, unknown-path rate and false-negative rate revealed by final full gates. No speedup estimate until these measurements.
- Learn duration and failure likelihood from these observations, not pass status: prioritize likely-failing or long critical checks while preserving every selected check, use conservative worker limits (one on shared cloud, existing scheduler on isolated CI). Evaluate a held-out week against current slow-first runner; reject any higher false-negative rate or memory pressure. This is a scheduling recommendation only until approved.
- For the larger CI build duplication experiment, measure three current builds vs one build + artifact upload/download/cold-runner setup. Bind artifact to exact Git merge tree, lockfiles, Node/Vite/toolchain, validated full build and checksum. Verify lint, questline and memory identical on both paths. Full release gates must execute as before. No cross-run pass reuse; do not let failed, incomplete, or stale artifacts certify anything.
