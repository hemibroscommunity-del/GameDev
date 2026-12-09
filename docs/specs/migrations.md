# Save-format migration registry (v2.3.1152)

`server/src/migrations.js` — the run-once, versioned alternative to the
ad-hoc heal-on-load branches that rpg-blob shape changes used to ship as
(lifeSkills corruption heal v2.3.769, leather-armor strip v2.3.249).

## Why

Ad-hoc heals have two structural failures:

1. **They run forever.** Nothing records that a blob is clean, so every
   load pays every heal, and dead defensive code accretes in the hottest
   path in the worker.
2. **They can be bypassed.** The admin restore route writes snapshots
   verbatim; escrow offline paths re-put whole blobs. A blob shaped
   before a heal existed can re-enter storage after the live paths
   stopped defending against that shape.

## Design

- **`_v` stamp** on the blob = highest migration version COMPLETED for
  it. Absent/0 = legacy, run everything.
- **`runRpgMigrations(blob)`** (called from `_loadRpg`) runs pending
  migrations in order, stamping `_v` after each success. Returns
  `{changed, version, failed}`; `_loadRpg` re-puts when `changed`.
  A clean current blob costs **zero** writes; a legacy or restored
  blob converges in **one** re-put and never migrates again.
- **Fail-open:** a throwing migration stops the run WITHOUT stamping
  past the failure — the blob stays playable in its old shape and the
  failed migration retries on the next load (after the bug is fixed).
  `runRpgMigrations` never throws; a save that can't migrate must
  still load.
- **Rule-1 exception** (amended in ARCHITECTURE-HANDOFF): `_saveRpg`
  strips unknown fields by design; `_v` is the one blessed extra field.
  It writes the `RPG_SCHEMA_VERSION` **constant**, never `ps._v` — a
  blob written by current code is current-shape by construction. This
  also means escrow paths and admin restores can't lose the stamp: they
  re-put whole loaded objects (stamp survives), and an unversioned
  restore simply re-migrates on its next load (tested).

## Migration contract

Every migration must be **small**, **idempotent** (a crash can land
between the re-put and the stamp; re-running on a half-migrated blob
must be safe), and **partial-tolerant** (blobs from every historical
version flow through; any field may be missing).

Shipped:

| v | name | what |
|---|---|---|
| 1 | `heal-lifeskills` | pre-v2.3.769 client merge bug: `pets` array spread into an object, `activePet` null into `{}` |
| 2 | `strip-leather-armor` | Leather Armor removed from the game in v2.3.249; old saves still carry it |

## A failed migration stays unfinished; a newer save is refused (v2.3.3303)

Found by the architecture review (2026-10-17), reproduced on the real room.

- **Fail-open was defeated.** `runRpgMigrations` stops at a migration that
  throws and stamps nothing past it, so it "retries on the next load". But
  `_loadRpg` read only its `changed`, and the join that follows every load
  saves through `_saveRpg`, which stamped the CONSTANT `RPG_SCHEMA_VERSION`.
  So a blob one version short whose last migration threw was stored as
  current after one join, silently, and the migration never ran again. That
  is why every shape fix since v2.3.2592 has been a heal at the join instead
  of a migration ("a fail-open blob healed at join is stranded ... with no
  migration left to fix it", prog3.js).
  - Now `_loadRpg` notes the version the load really reached
    (`_rpgSaveVNote`, per player, in memory), and `_saveRpg` stamps that
    (`_rpgSaveVFor`) until a later load gets further. The failure is logged:
    `[migrations] rpg:<pid> stopped at "<name>"`.
  - Once the migration is mended, the next load runs it, and the saves are
    current again. Migrations were always required to be idempotent, so
    running one again on a blob the current code has saved is safe.
- **A newer worker's save was rewritten.** `_v` above `RPG_SCHEMA_VERSION`
  means a newer worker migrated the blob, and this one is a rollback. Joined,
  the character would be read by code that does not know its shape, and
  saved back with this worker's field list and `_v`, so the newer worker
  would migrate it again once it returned. The farm, pets, codex, order
  board and daily rewards all refuse a newer record; the character did not.
  - Now the JOIN refuses it, the way it refuses a read that failed
    (v2.3.3138): the socket closes 1011 ("try again"), nothing is written,
    and the phone keeps reconnecting, so the player is back in as soon as the
    newer worker is.
  - The offline mail's escrow, which puts the blob back whole, still reads
    it.
  - `newersave: false` in the live flags lets the join through. Its saves
    then keep the newer `_v`, so the newer worker does not migrate the blob a
    second time.
  - v2.3.5704 (card SEC PR 5): ...and keep the fields this worker does not
    know. The record as it was read is kept by player at the load
    (`_rpgNewerKept`), and `_saveRpg`'s put spreads it first: every field of
    this worker's list is written from the live state over it, and the
    newer version's own fields go through as they were read (before, the
    save dropped them and the kept `_v` meant no migration put them back).
    Memory only. Kill switch `newerkeep: false`. `newerkeep.test.mjs`.
- `migrations.test.mjs`, the last section, plays both through the real
  load, join and save.

## The boundary-heal rule

A migration fixes STORED blobs once. If an **unmigrated writer** still
exists, the corruption can re-enter after the stamp says "done" — and
pre-fix clients are permanently unmigrated writers (their join payloads
bootstrap fresh blobs). So:

- the join bootstrap keeps its own leather-armor strip, and
- v2.3.1152 ADDED `healLifeSkills` at the bootstrap lifeSkills ingest
  (this hole was real: a pre-v2.3.769 client could seed a corrupted
  fresh blob already stamped past migration v1).

Rule of thumb: **delete the live-path defense a migration replaces only
if no unmigrated writer remains; client-payload ingests always keep
theirs.**

## Adding migration N+1 (recipe)

1. Bump `RPG_SCHEMA_VERSION` to N+1.
2. Append `{v: N+1, name, run}` to `MIGRATIONS` — never reorder or
   renumber shipped entries.
3. Apply the boundary-heal rule to any live-path defense you remove.
4. Add a case to `test/migrations.test.mjs` with a real legacy blob
   (the suite's put-counting mock proves one-re-put convergence).

## The T2-stat cleanup (shipped v2.3.1155 as migration v5)

Handoff item L wanted the five retired T2 stats (`ferocity`,
`elementalMastery`, `fortification`, `restoration`, `influence`)
dropped from wire/save/clamps. That was **not a mechanical blob edit** —
a delete-the-fields migration alone would have silently regressed
because the fields were live in three places. The coordinated edit list
(kept here as the record of what shipped together, v2.3.1155 —
`strip-retired-t2`):

1. **Join RAW_STATS fallback** (index.js join handler): reconnects fall
   back to the join payload for stats the stored blob lacks — deleting
   the fields from the blob would make every reconnect re-inject them
   from the (client-controlled) payload. SHIPPED: the fallback is
   T1-only in the same commit as the migration.
2. **`_handleStatsUpdate` T2 clamp**: SHIPPED — the retired keys are
   now IGNORED (never stored, never rejected; old clients keep sending
   them and their T1 syncs must still land).
3. **`_saveRpg` fixed list**: SHIPPED — the five fields removed; the
   v5 registry migration strips stored blobs.
4. **Two live formulas**: SHIPPED — `restoration`'s heal/regen role is
   succeeded by the HP/Endurance grids' Recovery + Conditioning
   channels (v2.3.1154); `influence`'s vendor discount was retired
   outright (owner decision 2026-07-03 — its live value had been 0 for
   every player since v2.3.910, so removal changed no observable
   price). Client mirrors (regen/mana/collision-restore, vendor panel)
   deleted in lockstep.

The client's `createDefaultRpg` keeps the pinned zeros + `_t2Retired`
one more release as the boundary heal (client payloads are unmigrated
writers).

## v6 + v7: the uniform T2 economy (v2.3.1156–1157)

- **v6 `uniform-t2-caps`**: doubles points in the formerly-50-cap grids
  (defense/HP/endurance — power-neutral, coefficients halved in the same
  release) and refunds the materially-repriced weapon channels (crit
  trio, tempo, cleave, piercing) to `weaponUnspent`. The doubling is not
  re-run idempotent in isolation; re-runs are unreachable because the
  mutation and the `_v` stamp land in ONE atomic put and post-migration
  `_saveRpg` snapshots carry `_v ≥ 6` (analysis in the entry's comment).
  Client twin: `migrateUniformT2` (gameSystems.js), gated on
  `rpg._t2uniform` for the localStorage copy.
- **v7 `uniform-t2-pools`**: recomputes every pool to the canonical
  `max(0, min(200, 2 × level-or-stat) − Σspec)` at the doubled earn
  rate. Idempotent (recompute converges); existing characters only
  gain; forged specs with no recorded skill levels net zero points.
- **v8 `level-is-build`** (v2.3.1342): recomputes
  `level = min(1000, 1 + computeBuildTotal(blob))` once per stored
  blob — combat level IS the number of placed T2 points. Idempotent
  (recompute converges).
- **v9 `bench-locked-t2`** (v2.3.1451): fills `blob.t2Flat` — the
  bench-locked per-channel flat accumulator — by REPLAYING existing
  spent points at benchmark (`t2ReplayFlat`, data.js: uniform
  interleave / midpoint stratification). ABSENT-ONLY fill (the v4
  pattern): a blob already carrying `t2Flat` was priced live by
  `_t2BenchReprice` and must never be re-replayed (the replay is an
  estimate; the live accumulator is the truth). Boundary heal: the
  join bootstrap runs the same replay on fresh client payloads after
  the spec clamps. Spec: `docs/specs/t2-bench-pricing.md`.

## Tests

`server/test/migrations.test.mjs` (16 checks): pure-registry heal +
stamp + idempotency; fail-open ordering with retry-after-fix (a planted
throwing migration); `_loadRpg` economics via a put-counting mock
(legacy = exactly one re-put, current = zero); `_v` surviving the real
`_saveRpg` rewrite; the join bootstrap boundary heal against a
re-corrupting client payload; admin-restore of an unversioned snapshot
re-migrating on next load. v2.3.3303 adds the last section (12 checks): a
failed migration through the real load, join and save (the version held, a
bystander's saves current, the log line, the retry once mended), and a newer
worker's save refused at the join (close 1011, nothing written, the mail's
reader unaffected, `newersave: false`).

## v23: `six-points-redeal` (v2.3.6981, card PTS PR 2)

Six points a level, one pot (`docs/specs/six-points.md`). Every character's
points dealt again once by the new rule (`prog3.js prog3SixRedeal`): the free
pool 6 a level past 1, stamped to the best weapon; each other weapon 3 a level
past 1; every placed point back. The total is the old deal's to the point.
Idempotent by the `sxr` stamp; the sanitizer runs it again at the join (fail
open). It reads no live flag, so it deals by the new rule even with
`sixpoints: false`. A worker rolled back past it refuses the record at the
join (it would drop the free points).

## v24: `arrows-welcome` (v2.3.7200, card ARW PR 1)

The bow needs arrows (`server/src/arrows.js`), and Mayor Bro's `tut_1` pays
its first 100 from now on. A character who handed `tut_1` in before gets
them here: the stack filled UP TO 100 (`ARROWS.WELCOME`) through the bag
door's road `arrow_welcome`. The record's `_v` is the mark (no new field,
handoff rule 1; no row of its own): a new character is saved at 24 and never
comes here. Idempotent by filling up to 100, so a re-run on a restored
snapshot gives nothing the bag holds. Part 3 (sitting 87's sixth): with the
live flag `arrows: false` it WAITS (`MIGRATION_WAIT`; `runRpgMigrations(blob,
ctx)` with `ctx.arrows` from `_loadRpg`): no welcome and no stamp, the run
stops there quietly (`waited`, as a failure stops but with no error), the
saves keep `_v` 23, and it is paid at the first load after the switch is back
on. Part 4 (sitting 88's advice a and b): it waits ONLY for a record owed the
welcome (`tut_1` handed in, fewer than 100 held: `arrowsWelcomeOwed`), asked
first; a record owed nothing is stamped 24 whatever the switch says, so one
that hands `tut_1` in while the switch is off is never paid the quest's 100
AND this top-up, and later migrations are not held behind it. And the switch
turned back on MID-SESSION pays a player online who waited at their join at
once (`arrows.js _arrowsWelcomeWaited`, called by `_arrowsFlagChanged`; who
waited: `persistence.js _rpgSaveVNote`): the fill (`arrowsWelcomePay`, the
same road), their saves' stamp 24 and the put in one run, then their state.
Without it a kept-body takeover never loads the record again, and the bow
stayed dry until a full rejoin. A worker rolled back past it refuses the record at the join, as for
every migration: to undo arrows, switch them off with the flag, never roll
the worker back.
