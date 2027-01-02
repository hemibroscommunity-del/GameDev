# BroTown project instructions

Read the relevant rules in CLAUDE.md before editing. It is shared by all coding clients. Run `node tools/dev/session-brief.mjs` once in a full checkout, check overlapping work and keep unrelated changes intact. An offline brief can be stale.

For a failed check, repeated player report or release question, use [.agents/skills/brotown-triage/SKILL.md](.agents/skills/brotown-triage/SKILL.md). For a review follow [.claude/commands/repo-review.md](.claude/commands/repo-review.md). Check the active implementation and the system's own tests. A captured screen, a player report and a passing suite each support different conclusions.

During edits run the smallest relevant check or a focused group via `npm run test:focus -- controls` (also onboarding, monsters or tooling). For a raw Server CI log from the same revision, use `npm run test:focus -- --log FILE`. Always run `node tools/dev/precheck.mjs` before pushing. Report the tested revision, the evidence, any skipped checks and the remaining uncertainty in plain language. Release only within the owner's authorization. Local tests, remote checks, a merge and a verified deployment are separate outcomes.

For offline 3D-to-painted-2D art work, read [docs/ART-AUTHORING-PIPELINE.md](docs/ART-AUTHORING-PIPELINE.md) before choosing tools. Its pinned optional toolchain and checkpoint verifier are for art authoring only; never auto-install tools or add them to runtime.
