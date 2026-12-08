card: ARW
branch: claude/arw-worker (PR 1, tag 7200); claude/arw-page (PR 2, tag 7201) next
prs: PR 1 (working)
state: working

Done:
- (nothing merged yet)

Next:
- PR 1 (7200), `claude/arw-worker`: the worker's arrows -- `server/src/arrows.js` (the carve, the spend, `arrows_out`), the spend at the bow's relay (`bowshot.js`), the four bag roads, tut_1's 100, the welcome (save migration `arrows-welcome`, schema 24), the wire rows, cap and flag `arrows`, suite `arrows.test` and cost-guard §26.

Found:
- (none yet)

Needs:
- Told the orchestrator (2026-12-08): the card's reading 7 puts the welcome's stamp in the rpg record, which handoff rule 1 forbids; it is a save migration instead (`migrations.js` `arrows-welcome`, 23 to 24: fills a tut_1-finished bag up to 100 once; the record's `_v` is the stamp; no new field, no new row). Files outside the card for it: `server/src/migrations.js`, one pin in `server/test/six-points.test.mjs` (`=== 23` to `>= 23`); and `server/src/combat.js` (two lines: a bow special's claims and a bow claim on a player need their arrows, reading 4). No shop change: `arrows` has no price (no SHOP.BASE family), so it is not sellable.
