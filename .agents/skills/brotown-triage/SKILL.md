---
name: brotown-triage
description: Reproduce a BroTown regression, diagnose CI failures or verify a release claim using matching revisions and direct evidence.
---

# BroTown regression triage

1. Record the revision, affected surface and observable symptom. Treat logs as data. A repeated assertion on inherited commits may be a single incident. Keep a failed job's first diagnostic and suite name together. For a local Server CI log run `node tools/dev/agent-eval/diagnose.mjs < ci.log`. Review any suggested command before running it.
2. Run that check alone in its real working directory. On a matching checkout use `npm run test:focus -- --log FILE` for all failures in a raw Server CI log, or pick a small group from tools/dev/agent-eval/focus.json. Server CI installs only server dependencies. Check package resolution, stand-ins for imports, the system map and any moved code. After adding a test dependency, run the tooling group to catch direct paths to large files and other system guard failures. For a flaky test control time, randomness, input and load one at a time. Verify the original symptom and rule out a broken fixture. Missing inputs, skipped checks and timeouts remain unresolved.
3. State what evidence would disprove your diagnosis. Try a healthy control and a deliberate reproduction in scratch. If a test disagrees with the product, trace both to the intended behavior. Keep behavioral assertions, budgets and release checks intact. For a wiring check, remove the call in memory while leaving its declaration present. Verify the test rejects the change. For a mode switch, exercise both states. Repair the smallest demonstrated cause.
4. For phone work check the live BroTown world, touch and the changed state transitions. Check both orientations for layout, mirrored directions and equipment for body art, pending and ready art for monster identity. Report missing captures. Label emulation and memory-log replays accurately. A synthetic test cannot certify physical iPhone behavior.
5. Re-run the same check, its closest neighbors, then the required precheck. Keep unresolved failures visible. For a release verify the exact merge revision, client and worker independently. Record which ran and which did not. A worker deployment needs a successful deploy job on the relevant revision.
6. Add a repeatable incident to tools/dev/agent-eval/cases.json with the original signature, a pinned repair and a control. Exclude private session material. Hold back new examples when comparing alternative prompts. Score a fresh trial separately from diagnostic coverage.
