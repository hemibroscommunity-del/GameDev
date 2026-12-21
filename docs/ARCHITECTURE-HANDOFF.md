# ARCHITECTURE HANDOFF — read this before touching the server

Written 2026-07-02 at the end of the heavy-systems build-out (v2.3.1116–
v2.3.1123, PRs #178–#185). This is the charter for whoever continues the
work — human or model. It exists because the conventions below are
load-bearing: each one closes a specific incident class, and code that
ignores one usually looks correct while destroying player value later.

Status refreshed 2026-07-07 (v2.3.1191), after the P4 GameRoom
decomposition (v2.3.1162–1175) finished: the rules in Part 1 stand
unchanged. Later the same day, v2.3.1208 rewrote Part 2 as
**successor backlog v2** — the v1 items A–L all shipped and are kept
as a letter-frozen "Shipped" list, because `docs/TRAPS.md` and the
spec docs cite them by letter. The server module map lives in
`docs/OPTIMIZATION-ROADMAP.md` §P4 — that is the one place it's
maintained.

Companion docs: `docs/specs/*.md` (one per shipped system, each with its
wire surface and attach points), `docs/WIRE-PROTOCOL.md` (message
reference), `docs/BALANCE-PLAN.md` (combat/economy numbers + phase plan),
`CLAUDE.md` (repo orientation). The GDD (`gdd.md`/`README.md`) is design
intent ONLY — never a description of what's built; code is truth.

---

## Part 1 — The hard rules (violate none of these)

### Rule zero — this is a 100% server-based multiplayer game

**There is no single-player mode and never will be (owner directive,
2026-07-02).** Every piece of client-local game logic you find —
localStorage-first flows, client-side spawning, self-credited rewards,
comments about "SP players" in the bootstrap caps — is a LEGACY REMNANT
of the prototype era, not a mode to preserve.  (Since v2.3.3138 the
bootstrap trusts none of it: a character with no `rpg:` record starts from
the server's own defaults, every `rpg*` claim in its first join dropped,
and a READ that fails ends the join rather than passing for a new
character — `join.js`, `docs/specs/fresh-start.md`.) The migration direction is
always client→server. The only legitimate reasons for client-side game
logic are: (a) prediction for responsiveness (server echo overwrites),
and (b) legacy-worker fallbacks behind `caps`/`settled` flags for
deploy-order safety (rule 19) — and those fallbacks exist to be deleted
once every worker in production advertises the capability, not to be
extended.

### Storage

1. **Never add a field to the rpg blob.** `_saveRpg` (server/src/index.js)
   rewrites `rpg:<playerId>` from a fixed field list; any foreign field is
   silently dropped on the next save. New persistent state gets its own
   storage key. ONE blessed exception (v2.3.1152): `_v`, the save-format
   schema stamp — `_saveRpg` writes the `RPG_SCHEMA_VERSION` constant and
   `_loadRpg` runs `runRpgMigrations` against it (server/src/migrations.js,
   spec docs/specs/migrations.md). Shape changes to the blob now ship as
   registry migrations, not ad-hoc heal-on-load branches. v2.3.3303: a
   migration that fails really retries (the join's save stamps the
   version the load reached, not the constant), and a blob a newer worker
   saved is refused at the join (close 1011) rather than rewritten by an
   older one; `newersave: false` lets it in.
   A SECOND blessed exception (v2.3.5083, the grand plan's step 4.4, card E):
   `_econ`, the character's running minted and burned -- `_saveRpg` writes
   `econClean(ps._econ)` from the fixed list and the `econ-field` migration
   (schema 21) gives every record one (server/src/migrations.js `ECON`). It
   rides the purse's own put because what the world's sum reads must be
   written with what it counts (the plan's rule 5), and a record of its own
   would be a second row on every save. Card Q's sitting card goes INSIDE
   it, under a key of its own. There is no third: `migrations.test` §econ
   holds `_saveRpg`'s field list whole and fails a new field.
2. **Storage-key registry** (all GameRoom DO storage; prefix + `:` + id,
   enumerable via `storage.list({prefix})`):

   | Prefix | Value | Owner (spec) |
   |---|---|---|
   | `rpg:<playerId>` | the player blob (fixed field list) — v2.3.2523 adds the five GEAR STASHES (`armorStash`, `legsStash`, `shieldStash`, `gearStash`, `amuletStash`) + the `gearStashCaptured` adoption stamp; they are blob fields, not their own prefix. v2.3.2531 makes the store a WRITER of them (escrow). v2.3.2552 RETIRES the `_sv` mark it used to stamp: provenance is `gear_prov:` below, and both branches of `_gearProvResolve` and `sanitizeGearPiece` sweep the dead field off stored blobs on the next join (no migration). v2.3.3895 (schema 19): no weapon is a one-handed sword any more; a converted one carries `was` {t, name, gearBase, tierMult} on the weapon itself (sword-to-greatsword.md). v2.3.4012: a `weaponStash` / `armorStash` / `legsStash` entry may carry `unrevealed: 1` beside its `quality` -- a mystery pickup still a "?" in the bag; only the worker writes it, every echo strips the grade from a marked entry, and an optional field needs no migration (reveal-in-bag.md). v2.3.5083 (schema 21): + `_econ`, the character's running minted and burned, rule 1's second exception (migrations.js `ECON`) | core (gear-stash.md, auction-house.md, reveal-in-bag.md) |
   | `gear_prov:<playerId>` | `{_v, seq, forgotten, list:[{id, slot, src, at, p}]}` — the GEAR PROVENANCE ledger (v2.3.2534): one row per piece of gear this server minted for this player, holding the server-assigned `gid` and a verbatim copy of the minted blob. The row is the ownership proof; an inbound `gid` is looked up here and the piece rebuilt from `p`, never trusted from the wire. FIFO-capped at 256 with `forgotten` counting what aged out. v2.3.2551: it is also the STORE'S SELL GATE (`_gearSellable`) — a listing takes the row out of the ledger and escrows it inside `store_listing:<id>` as `gearRow`, so the store's own wake-time rebuild recovers it. v2.3.4012: a row's `p` may carry `unrevealed: 1` (a "?" armour piece: the row is the only copy of its grade the phone lacks), and the FIFO cap never ages out such a row while an open one is left (`capProvLedger`); `_v` stays 1, the field is optional (reveal-in-bag.md) | gear-provenance.md, reveal-in-bag.md |
   | `auth:<playerId>` | `{pfHash, createdAt}` SHA-256 of `btv1\|phrase`; v2.3.3344: + `devs: [{d, at}]`, the devices this character's key is honoured from (12 at most, the oldest added dropped; written only when one is added, never by a join from a known one), `pass: {until, at}` the owner's one-time pass for one new device, `sealed` after the owner's forget until a pass breaks it (devicelock.js); v2.3.3355: + `keys: [{h, d, at, ok}]` new Login Keys as fingerprints (SHA-256 of `btk2\|key`, one a device, 12 at most), `fresh` a new character's first key (retired at its new key's first use), `oldGone` the old key retired (loginkeys.js) | identity.md, device-lock.md, login-keys.md |
   | `keyidx:<h>` | `{id, at}` — a new Login Key's character, by the key's fingerprint, for the login door (v2.3.3355): written in the same put as the record holding the key, deleted when the key is taken back; a stale one finds nothing (the record decides) | login-keys.md |
   | `devlock:filled` | `{at, chars, devices}` — the one-time fill of every character's `devs` from the `device:` and `botstat:` records (v2.3.3344): present, a worker never scans again. A single key, never a prefix | device-lock.md |
   | `pets:<playerId>` | `{v, cap, active, moved, list:[{id, kind, look, home, stage, gold, size, name, lv, xp, at, caughtBy, owners, tradeAfter, legacy?}], journal:{'<kind>.<stage>': {tries, n, gold, big}}}` — the PETS RECORD (v2.3.3120, petbook.js): the only proof a pet is yours, written only by the worker. Ids `p_...` are the worker's and never change. One GET at join; a catch and every Pets-page action write at once, a miss's try only in memory (written at most once a minute and on disconnect); v2.3.3121: so is a pet's XP from kills (`lv`, `xp`), except a level-up, written at once. A newer `v` is left whole and untouched (a rollback must not destroy it). Old `lifeSkills.pets` move in once (`moved`), from a stored blob only, as `legacy`. v2.3.3123: `cap` grows by 10 for gold (`pet_house_buy`, 30 to 120), the gold off `rpg:` and the place on this record in one synchronous run; the pet out with you is mirrored onto playerState as `_petWire` (memory only, the tick's `pw`). Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | trapping.md |
   | `codex:<playerId>` | `{v, k: {<kind>: [kills, killsPastLevel20]}}` — the MONSTER CODEX (v2.3.3209, codex.js): each of the nine kinds (petbook.js PET_KINDS) this player has helped kill, counted at the kill's choke point for every XP recipient. One GET at join, cached for the session; a kill that crosses a threshold (`CODEX.TIERS`, a new fact on the Codex page) or a first second-stage kill is written at once, any other kill at most once a minute and on disconnect (a deploy loses at most a minute of counting, never a fact). A newer `v`, or a failed read, LOCKS it: never counted into or overwritten. Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | monster-codex.md |
   | `fishlog:<playerId>` | `{v, u: {<raw fish key>: catches not weighed}, b: {<species>: best grams}}` -- the FISH LOG (v2.3.4036, fishlog.js): per player, the catches of each fish key (`fish_trout`, `fish_trout_albino`, `fish_pike_large`...; 15 keys at most) still to weigh, and the heaviest weighed of each species. One GET at join, cached for the session; a catch counts in memory, written at most once a SAVE_MS (a minute) and on disconnect; a weigh-in written at once, before its answer (a lost one would be a second roll). A newer `v`, or a failed read, LOCKS it: never counted into, weighed from or overwritten. Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | fish-variants.md |
   | `achv:<playerId>` | `{v, got: {<id>: at}, n: {<id>: times}, dg: {<land>: 1}, t?: <id>}` — the ACHIEVEMENTS (v2.3.3527, achievements.js): which this player has earned and when, how many times on the rows that count (a second Gladiator crown), the Wheel's dungeons cleared (Delver), and the title they chose for their card (`t`, kept only while it is one they have; `achv_title`, one row a change, paced by PACE.ACHVT). Ids only from `ACHV.LIST` (append-only). One GET at join, BEFORE the mail drains (the arena's `achv` credit waits there); every change written at once in the same synchronous run as the `_saveRpg` carrying its points (`got` is the stamp: present, it never pays again). A newer `v`, or a failed read, LOCKS it: never paid into or overwritten. AP itself stays the rpg blob's `achievementPoints`. Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | achievements.md |
   | `life:<playerId>` | `{v, phase: 'dying', until, keepsBag: 0/1, cause}` — a DEATH'S OWN NOTES (v2.3.4902, life.js `LIFE_NOTE`): put by `_handlePlayerDeath` in the same synchronous run as the death's `rpg:` save (one write: a restart finds both or neither); read ONLY by a join whose stored record is at 0 health, and then a death whose `until` has not passed comes back as the same death (dying for the seconds left, `player_died` again, then the ordinary respawn); a passed `until` reads as nothing and the join stands up (v2.3.4374). Never deleted at the respawn (no write there: the next death writes over it). A newer `v` reads as nothing and is written over by the next death (a transient note). `lifesave: false` writes and reads none. Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | life-door.md |
   | `aponce:<playerId>` | `{arena: 1}` — the ACHIEVEMENT POINTS PAID ONCE A CHARACTER (v2.3.3488, inbox.js `AP_ONCE`): a key is set the first time a credit carrying `apOnce: '<key>'` pays its AP (the arena champion's 500, gladiator.js), and a later such credit pays its gold alone. Read at the join BEFORE the inbox drains (`_apOnceLoadOnJoin`); written by `_saveRpg` in the same synchronous run as the rpg blob whose points it paid (`ps._apOnceDirty`), so a crash keeps both or neither; a failed read pays no once-AP that session (`_apOnceFailed`) and is never written over. Only the keys in `AP_ONCE` are kept (`cleanApOnce`). v2.3.3527: the GLADIATOR ACHIEVEMENT pays the arena's points now (achievements.js `AP_ONCE_OF`): it pays only while `arena` is unset and sets it when it pays, so the mark stays the one word on whether a character was paid them, by either road. Deleted by `_resetCharacterData`; not in the daily `rpgsnap:` | arena.md |
   | `char:<playerId>` | `{name, look, createdAt}` the PERMANENT name + appearance; first write wins and a stored record beats the join payload. v2.3.4545: `artWipedAt` when the owner removed its drawings (charwatch.js `_watchWipe`: the nine drawing keys leave `look`, nothing else) | identity.md, char-watch.md |
   | `inbox:<playerId>` | pending credit entries (offline mail); v2.3.3122: a `pet` entry (`{pet, from}`) STAYS QUEUED while the recipient's pets record is not loaded or full, and the join loads `pets:` before it drains; v2.3.5085: an entry MERGED at 200 (`_inboxAppend`) carries `payload.minted`, the part of it minted (the merged payouts' own classes, gold.js `mailMinted`: card E's world's sum) | inbox-escrow.md |
   | `oplog:<opId>` | timestamp; idempotency journal, pruned >48h (but `oplog:risechest:`, kept for good: the chest's once, v2.3.5802) | inbox-escrow.md |
   | `mkt_order:<orderId>` | resting order w/ escrowed item. v2.3.3895: an order for a one-handed sword is rewritten ONCE at the wake-time rebuild -- a sell's weapon converted, the subtype 'sword' -> 'greatsword' (a wood one's tier -> copper), and re-filed in the book (swordconvert.js). v2.3.3980: and one for a wooden (or base-less) greatsword, its weapon copper and its tier 'wood' -> 'copper' (gscopper.js). v2.3.4505: a MATCHED order mid-sale carries a `settle` note (`v` 1: the taker, its bid, the price, every leg to whom and how much), written with the taker's escrow save and deleted once every `settle:<id>:<leg>` stamp is on file; the rebuild and the wake scan finish one, never re-list it (an older worker ignores the field: a leg stamped deletes it, none re-lists it, never a second payment) | marketplace.md, sword-to-greatsword.md, greatsword-copper.md |
   | `mkt_hist:<indexKey>` | rolling last-50 executed prices | marketplace.md |
   | `bank:<playerId>` | `{_v, gold, items:[{key, n}], ops:[opId]}` -- the BANK'S VAULT (v2.3.3785, bank.js): bag stackables (at most 48 kinds) and gold the worker holds for the player, out of a death's reach. Written only by a deposit or a withdrawal, in ONE synchronous run with the `rpg:` put it pairs with (rules 5 and 7); the op's id rides inside it (the last 32), so a replay moves nothing. Read once a session on the first bank message, never on the join path; deleted with the character on a restart | bank-vault.md |
   | `store_listing:<listingId>` | one auction-house listing: the escrowed goods (stackable, stash weapon, or — v2.3.2531 — a piece of GEAR plus the stash field it came out of and, v2.3.2551, its detached `gear_prov:` row as `gearRow`; v2.3.3122: or a PET, `kind: 'pet'`, the whole pet as `pet`, out of its owner's `pets:` record until it sells or comes back), ask price, the live bid, and the in-flight sale/bid/releasing marker the wake-time rebuild converges on v2.3.3895: a listing escrowing a one-handed sword is rewritten ONCE at the wake-time rebuild as the greatsword it now is, weapon and `disp` (swordconvert.js). v2.3.3980: and one escrowing a wooden (or base-less) greatsword as the copper one, in the same put (gscopper.js) | auction-house.md, sword-to-greatsword.md, greatsword-copper.md |
   | `store_thread:<listingId>` | `{t: {<buyerId>: [{f,n,x,ts}, ...]}, at}` — the message threads on ONE auction-house listing (v2.3.2621). Keyed by the LISTING, not by the pair: a listing has one seller and N interested buyers, so `t` holds one conversation per buyer. One key rather than `store_thread:<listingId>:<buyerId>` because the seller's own view wants every conversation at once (one read, not THREADS_MAX — rule 9's second edge) and cleanup is one delete. Bounded on both axes (THREADS_MAX 5, MSGS_MAX 20, TEXT_MAX 200). DELETED with the listing, before the listing record, at all three ends | store-chat.md |
   | `duelEscrow:<duelId>` | `{a, b, wager, startedAt}` | duels.md |
   | `clan:<clanId>` / `clan_by_player:<pid>` / `clan_war:<warId>` | clan registry + war snapshots.  v2.3.3321: RETIRING -- with `clanparty` on (the default) every clan becomes a stored party at the first `_clansEnsure` (clanparty.js), its `clan:` and `clan_by_player:` rows deleted in the same run as the party's writes, and nothing makes new ones; a clan at war converts after its war's own writes.  `clanparty: false` keeps them as they were | clans.md, alliance.md "Step 3" |
   | `party:<partyId>` / `party_by_player:<pid>` | the PARTY THAT LASTS (v2.3.3284, party.js): `{v, id, leader, members: [pid, oldest first], meta: {pid: {name, level, at, seen}}, ts}`, and each member's own word for which party they are in -- the index is the truth, a record that lists someone whose index names another party loses them at its next load. Written only when the roster changes (and a member's `seen` at a join at most every 6 h), fire-and-forget; read at a member's join; a newer `v` is left whole and its reader unknown (no invite either way). Deleted with the character (`_partyOnReset`) and when the party is down to one. Not read or written with `partykeep: false`. v2.3.3313: a party that has been an ALLIANCE carries `ally: {on, since, name, tag, renamedAt}` and is shape `v: 2` (one that never was stays 1, so a rollback reads it) | party.md, alliance.md |
   | `ally:<partyId>` / `ally_war:<warId>` | the ALLIANCE (v2.3.3313, alliance.js): the board's row of a party that has been one -- `{v, id, on, name, tag, since, members, act: [[seen + 7 days, level], ...]}`, written WITH its party record (`_partyStore`, the same run, one write batch) and deleted with it, so a name lives as long as its party; read once a worker's life (`_allyEnsure`: the board, a rename's uniqueness check, a war, a clan's creation, an alliance member's join).  A war: `{v, id, status, startTime, endTime, a/b: {pid, tag, name, score, members, fought}, kills, paid}`, written at its declaration, each kill and its end, kept `WAR_RETENTION` 48 h after (its end is both sides' hour of rest); its pay by `_creditPlayer`, opIds `allywar:<warId>:<pid>`.  Nothing with `alliance: false` or `partykeep: false` but a party's end deleting its row | alliance.md |
   | `arena_entry:<tid>:<pid>` | escrowed 100g tournament entry | arena.md |
   | `arena_stake:<tid>:<mid>:<pid>` | escrowed sponsorship stake (v2.3.5089: never rewritten by its settlement: the plan is its own record, below) | sponsorship.md |
   | `arena_settle:<tid>:<mid>` | `{v, tid, matchId, winnerId, legs: [{to, amount, stake?, kind, id, note}], keys, ts}` -- AN ARENA MATCH'S SETTLEMENT PLAN (v2.3.5089, gladiator.js `_arenaSettleStakes`): the whole settlement, written in ONE run with the losers' stamps before a coin moves (two rows a match, its put and its delete; cost-guard §17; on since v2.3.5095, the owner's yes: `arenasettleplan: false` turns it off; the oplog prune waits while one is open, `_arenaSettleWait`); each leg pays once by `arenastake<kind>:<id>` (a win leg whose stake was refunded pays only its share); then the match's stakes (`keys`) and the plan go in one run. The sweep FINISHES a plan on file (`_arenaStakeFinish`) and never refunds its stakes; a plan it cannot read is kept for the owner. An older worker ignores it (its sweep reads the losers' stamps, as before). `arenasettleplan: false` in the live flags puts back the old order | sponsorship.md |
   | `arena_house` | `{hour, used}` — the gold the house has added to arena champions' prizes in the current UTC clock hour (`hour` = ms / 3,600,000), at most `ARENA.HOUSE_GOLD_PER_HOUR` (v2.3.3178). Read once at the first join after a start; written BEFORE the prize is paid. A single bounded key, never a prefix | arena.md |
   | `guild_claims:<pid>` | `{skillKey: completedCount}` quest-ladder claims | guild-quests.md |
   | `gearlock:<pid>` | guard gear-lock expiry timestamp | threats.md |
   | `nml_state:<pid>` | `{red, white, whiteBy, forfeit, from?, lock?}` — No man's land (v2.3.3058): the skulls' time LEFT in ms (it counts down only while the player is connected, so it is time in the game, not on the clock), who gave the white one, and the ids of gear pieces forfeited by a death there, refused if a client offers them again on join; since v2.3.3530 `from`, `[[id, ms left], ...]`, every attacker's own right to be hit back (a group's), optional; since v2.3.3770 `lock`, `[[id, until]]`, `until` a ms epoch: the players this one may not attack after one of them killed them as a red skull, at most 16. Unlike the skulls it is REAL time, running while they are logged out, and an `until` more than 30 minutes ahead is cut back to 30 on load (v2.3.3818). Deleted when all of them are empty | no-mans-land.md |
   | `bounty:<pid>` | `{amount, by, ts}` escrowed Call-Guards fine on this head, paid to the killer | threats.md |
   | `farm:<pid>` | `{v, beds, plots:[{s, crop, plantedAt, readyAt, water, feed}], room?} (v2.3.7471 adds six optional furniture slots inside the v4 deed)` — the player's farm (v2.3.3127): how many beds they own and, per bed, rough / tilled / planted with what and the server-clock moment it ripens. Read lazily (on opening the window, on every action, on join), never ticked, so crops grow while the owner is offline and the room is empty (rule 12). Written in the same synchronous run as `_saveRpg` when an action also changes the bag (rule 8). Created on first use with the free six-bed deed | farm.md |
   | `farmorders:<pid>` | `{v, day, ids:[id x3], done:[0/1 x3]}` — the player's Feed & Seed order board for one UTC day (v2.3.3134): which three orders were drawn (ids into farmorders.js `FARM_ORDERS.POOL`) and which are delivered. Drawn on the first read of a day and written then, so it stays put; an earlier day is simply replaced on the next read (rule 12), a later one never is. Read fail-closed: `v` above `FARM_ORDERS.V` closes the board and is never overwritten, a done flag that is not 0 reads as done. A delivery writes it in the same synchronous run as `_saveRpg`, the board first (rule 8). A character restart keeps it (its done flags are the day's limit) | farm-orders.md |
   | `farmhub:<long>:<n>` | `{v, plots: {"<c>": {p, s, crop?, plantedAt?, readyAt?, water?, feed?}}}` — THE TOWN'S PLOTS (v2.3.7002, farmspots.js; card FRM): farming anywhere in BroTown. `long` the Wheel's size (5 the live one, 1 the short: a room playing the other Wheel reads none of these), `n` 0 to 15, the dig grid (WHEEL_DIG) cut 4 x 4; each plot's cell `c`, its owner `p` and the farm's own fields. A room's own records, never `farm:<pid>` (everyone sees everyone's plots, and rebuilding the town from every farm record would list a prefix: rule 9). All sixteen read in ONE bounded `get` once a room's life, then memory (a copy: rule 11); a sector put in the same synchronous run as the `rpg:` save it pairs with (rules 7, 8: one row a dig, water or fill; two a plant, feed or harvest). `v` the farm's shape number (`FARM.V`): a newer sector is refused whole. A character restart puts that player's sectors in its own run (their plots back to grass) | farm-anywhere.md |
   | `trade2wpn:<pid>:<seq>` | `{pid, sid, seq, weapon, ts}` weapon escrowed into a live trade window; v2.3.4795: `+ {to, note}` once the trade committed and the weapon is OWED to `to` (its stash was full, so it goes by mail after the swap's write): the sweep delivers an owed record, never refunds it | trading.md |
   | `death_pile:<lootId>` | `{v, id, owner, zone, x, y, name, recipients, ts, open, end, items:[{key, qty}]}` -- a DEAD PLAYER'S PILE ON THE GROUND (v2.3.4384, deathpile.js): one row a death pile, so a deploy inside its two minutes no longer destroys the bag. Put in the same synchronous run as the death's `_saveRpg` that leaves the items out of the bag; deleted in the same run as the taker's `_saveRpg` that puts them in (the delete is the credit's stamp: a pile is taken whole), when it runs out (`_tickLoot`) or its dungeon run closes. Read once a worker's life, one page of `DEATHPILE.READ_MAX`, at the first join: a pile inside its time back with its own times and `recipients` (the owner's minute, No man's land's killer), one past it deleted; a newer `v` left whole. Never a dropped item's or a monster's pile. `deathpilesave: false` in the live flags writes none (rows already written are still restored, taken and swept) | death-pile-saved.md |
   | `harden_ledger:<pid>` | last 50 hardening attempts (§17.5) | hardening.md |
   | `harden_h5_log` | global H5-mint timestamps, 90-day window (INV-27) | hardening.md |
   | `shop_stock` | Shopkeeper Bro's ONE public pile: `{itemKey: qty}`; his buy price decays with the qty held | shop.js (v2.3.2047) |
   | `botstat:<playerId>` | anti-bot evidence: counters, hour caps, replay-hash tail, shadow flags; v2.3.3731: + `sig`, the SERVER'S OWN signals (botsig.js: counter pairs, two small log histograms, the route's last 64 hashes, the network's AS number, the re-check owed), written at the same pace, never per message | anticheat-botfp.md, server-botsig.md |
   | `device:<deviceId>` | identity list per device nonce (fleet correlation) | anticheat-botfp.md |
   | `frozen:<pid>` | `{ts, note}` operator freeze — join gate | admin.md |
   | `silenced:<pid>` | `{until, note, at}` (v2.3.5621) the owner's silence: the character's chat lanes reach nobody until `until` (0: until lifted); all loaded into memory once a room's life, checked by the router's silence door | silence.md |
   | `ownerdev:<deviceId>` | `{pid, at}` (v2.3.5627) a device one of the owner's own characters (test mode) joined from: written once a device, at a join that is in; a freeze's device rule never holds it (botfp's `device:` record forgets after 8 characters or 30 days) | silence.md |
   | `testmode:<pid>` | `{v, on: true, at, name}` — the owner's TEST MODE for one character (v2.3.3430, testmode.js): present is on, deleted is off. Written only by the admin route (POST /api/admin/dev/testmode, the Test panel; `on` only for a character who is online); read once at a join, BEFORE the reconnect's place is judged, kept as `ps._testMode` (memory only, never the rpg blob); a failed read is off. Deleted by `_resetCharacterData`. `testmode: false` in the live flags turns every one off without touching the records | test-mode.md |
   | `rpgsnap:<pid>:<yyyymmdd>` | daily rpg-blob snapshot (ring of 7) | admin.md |
   | `rpgsnap:<pid>:prereset-<ts>` | parachute snapshot before a self-service character restart | character-restart.md |
   | `rpgsnap:<pid>:prerestore-<ts>` | parachute snapshot of the stored rpg blob taken BEFORE an operator restore (admin.js); pruned as its own ring with `prereset-` (`PARACHUTE_TAGS`), never with the dailies. Registered v2.3.3373: written since the restore route, never listed here. v2.3.5285 (card R PR 6): it covers EVERY record the restore overwrites -- the rpg blob at its top (none: `_norpg: true`) and each other restored record under `_with` (`{'bank:': vault or null, 'pets:': ...}`), the same shape a full daily snapshot has (`fullsnap: true`: the daily copy carries the vault and the pets under `_with`); written in the restore's own run of writes | admin.md, specs/restore.md |
   | `rpgsnap_at:<pid>` | snapshot throttle timestamp (20h) | admin.md |
   | `econ_gone` | `{v, g: {m, b}, i: {key: {m, b}}, n}` -- the count of every character a restart deleted (v2.3.5285, card R PR 6; worldsum.js `goneAdd`): what each held booked as burned under `b`, its own minted and burned (`_econ`) kept, `n` how many; the world's sum reads its net (`NET_READERS`) so a restart is not value gone unexplained. One key, written in the restart's own run of writes (the character's and the vault's deletes). Written with `resetbook` on in the live flags (ON by default since v2.3.6000, card CS, the owner's word; `resetbook: false` off: a new row and a write a restart, the owner's call) | specs/restore.md |
   | `admin_log` | capped ring (100) of mutating admin ops | admin.md |
   | `lspin:<d:device or p:character>` | `{day, pid, idx, coins, paid}` (v2.3.4393: + `nm`, `lv`, the spinner's name and level, for the spin boards' row of a pot paid after they left) the login wheel's stamp: the UTC day the ACCOUNT (the device, up to 10 characters) spun, by which character, and whether the gold was paid. Written before the credit (opId `loginspin:<acct>:<day>`), then `paid` | specs/login-wheel.md |
   | `cadence:<scope>:<subject>` | `{period, streak, ts}` lazy daily/weekly settle. v2.3.3140: the `login` scope pays nothing now and carries the forgiving streak, `{period, streak, fz, saved, best, ts}` -- `fz` streak freezes held (max 2), `saved` freezes spent at the last settle | cadence.md, daily-rewards.md |
   | `daily_rewards:<pid>` | `{_v, sp: {day, free, open, pot, k, i, run, extra}, dq: {day, list: [{t, p, g, n, d, c}], rr, all}, se: {s, st, cl, ov}}` — the free daily spin's open pot (money at rest, paid once a run by `spinpot:<pid>:<run>`) and banked bonus spins, the day's three daily quests, the season's stars and claimed tiers (v2.3.3140). Cached while online; value-bearing changes written at once, counted progress every 30 s and on close. One bounded key per player, never listed | daily-rewards.md |
   | `jackpot:draw` | `{period, pool, entries}` weekly pool (escrowed) | cadence.md |
   | `liveflags` | `{name: bool\|num}` live-ops flags (kill switches, xp_mult) | liveops.md |
   | `seats` | `{ v: 2, in: [playerId, ...], held: [[playerId, until], ...] }` (v2.3.5612; `[playerId, ...]` before, still read) -- THE ROOM'S ROSTER FOR A RESTART (v2.3.5606, seathold.js, card OPS): the joined ids and the seats held with their ends (at most 240 each, sorted), written by the tick at most every 15 s and only when they changed, and once as the room empties (its tick stops), and only with `seathold` on (ON by default since v2.3.6000, card CS, the owner's word; `seathold: false`: never written); read once at a room's first request after a start, each joined id then holding a seat for 30 s and each held one to its own end. Never deleted (the next write replaces it) | seat-hold.md |
   | `hidden_settings` | `{v, s: {NAME: number}, at}` — the HIDDEN SETTINGS (v2.3.3723, hidden.js): the owner's private values for server-only numbers (the anti-bot's thresholds, weights, flag scores and fleet limits; the hour caps), merged over the code's public placeholders (`HIDDEN_SPEC`). Read once a worker's life before its first socket; written only by the admin route (`/api/admin/dev/hidden`, the Test panel), the whole record in one put. Validated both ways: an unknown name, a non-number, a value out of range is dropped on read and refused on write; a newer `v` reads as empty and is never written over. NEVER sent to a phone, and NOT in `liveflags` (which is spread over every phone's caps). `hidden_off` in the live flags reads every placeholder without touching it. A single key, never a prefix | hidden-settings.md |
   | `ace_board` | `{wins:[], losses:[]}` — Ace's hall of fame (v2.3.2619): the ten biggest single WINS and ten biggest single LOSSES at his coin flip, each `{pid, name, amount, kind, at, look}`. `look` is a snapshot of `char:<pid>`'s cosmetics so the client can draw the player's portrait with its own shared recipe — no image bytes here, and the face stays the one that took the bet. One entry per player per board (best only), so one rich player cannot fill all ten rows. A single bounded key, never a prefix | ace-coin-flip.md |
   | `fish_board` | `{v, b: {<species>: [{pid, name, g, v?, at}]}}` -- the BIGGEST-FISH BOARDS (v2.3.4036, fishlog.js): one a species, the ten heaviest weighed, ONE row a player (their best), the name and the grams, `v` 'albino' or 'large' for a rare one; ties keep the earlier row above. Read once a worker's life (this room is the only writer), written in a weigh-in's run when it takes a place. A newer `v`, or a failed read, is shown as read and never written. A single bounded key, never a prefix; a character restart leaves its rows (a record of a moment, as `ace_board`'s) | fish-variants.md |
   | `spin_board` | `{v, w: [...], l: [...]}` -- THE DAILY SPIN'S RECORDS (v2.3.4393, boards.js): `w` the ten biggest pots PAID from the daily spin (the login wheel and the Gambling Den's, both `dailyspin`), `l` the ten biggest LOST to a double or nothing; ONE row a player a list (their best), each `{pid, name, n, k, at, lv, look, gone?}` -- `n` gold, `k` the doubles behind it, `lv` and `look` the level and the face it was set with (`look` only the short ids a bust is drawn from, boards.js `FACE_KEYS`: never a drawing). Read once a worker's life (this room is the only writer); written only when a spin takes a place (at most one row a spin, fire-and-forget: a record, never money). A newer `v`, or a failed read, LOCKS it: shown as unavailable, never written. A character deleted for good (`_resetCharacterData`) has its rows RETIRED, not removed: the row's `pid` becomes `<pid>#<when>` and `gone` is set, here and on `fish_board` and `ace_board` (their rows carry `lv`, and the fish rows `look`, since the same version). Kill switch `boards2: false` | specs/leaderboards.md |
   | `acc:<playerId>` | `{v, w: {melee, ranged, staff: {s, h, r}}, at}` -- ACCURACY (v2.3.4545, accuracy.js): a character's basic shots and the hits the worker accepted, a weapon, for good, and `r` the last four buckets of fifty `[shots, hits]`. Written at most every 5 min while it fights and as it leaves; deleted with the character (`_resetCharacterData`). The shots are the phone's count (bounded), the hits the worker's: a stat to look at, never a payout. | accuracy.md |
   | `accday:<yyyymmdd>` | `{v, melee, ranged, staff: [shots, hits]}` -- every player's accuracy, a UTC day, for the owner (`GET /dev/accuracy`); test-mode characters left out; 60 days kept. | accuracy.md |
| `daybook:<yyyymmdd>` | `{v, day, at, econ, room, dev, speed, over?}` -- THE DAY'S BOOK (v2.3.5080, daybook.js; step 10.4 of the grand plan, SHAPES part 7): one record a UTC day, in parts, each a tree of sums its one writer adds through ONE door (`bookAdd`): `econ` minted and burned by road class (card E), `room`, `dev` and `speed` (card A: the room's own row, the phones' smoothness by cell, the Speed test's cards); `over` counts what a full part refused. The door keeps the day in memory and puts it at most once a `DAYBOOK.PACE_MS` (5 min) while anything is added (read, add, put; a failed put's sums kept for the next): a restart loses at most a pace of counts. A newer `v` is left whole, never written over. Kept 60 days, the oldest pruned a page at a time (rule 9). Read by `bookRead` (the owner's card in the Test panel). `daybook: false` in the live flags adds, writes and prunes nothing. v2.3.5085: the `econ` part RIDES (`DAYBOOK.RIDES`): its adds start no put of their own, written by another part's paced put or the last one out's (roomrow.js); `econ: false` counts nothing into it or a character's `_econ`. v2.3.5287: the `size` part rides. v2.3.5193: the `send` part (the send door's frames by type, send.js) rides too | daybook.js (its header) | v2.3.5093/5094: the `econ` part's `r: {g, n, m}` is a character's restart (held less made, the count, their minted to date: econcard.js econResetBook); a restart in an empty room writes the day at once, in the delete's own run (one put; on since v2.3.5095, the owner's yes: `econresetput: false` turns it off).
   | `xfer:<yyyymmdd>:<id>` | `{v, at, day, road, from, to, gold, goods, ids, price: {gold, goods, ids}, by, cut?}` -- THE TRANSFER LEDGER (v2.3.5092, xfer.js; step 10.3 of the grand plan, SHAPES part 7): one row each time value settles between two players on a `move` road that writes one (`XFER.ROADS`: the trade window, the gift trade; a kill, `nml_loss`, writes none), put in the settlement's OWN run (rule 5); `price` what came back the other way; `by` the player whose tap settled it (SHAPES part 1's actor joins under one key once built); `id` the settlement's own (`t2-<window>`, `gift-<offer>`). The key begins with the day; kept 90 days, the oldest pruned a page at a row's write (rule 9). A newer `v` is read whole, never rewritten. `xfer: false` in the live flags writes no row. v2.3.5290 (card R PR 11): with `xferescrow` on (ON by default since v2.3.6000, card CS, the owner's word; `xferescrow: false` off) a wagered duel's pot writes its row too, `duel_pot`, id `duel-<duelId>`, in the pot's own run (inbox.js `_creditWith`); v2.3.5292 (card R PR 13): and a match's sponsorship stakes, `arena_stakes`, one row a LOSING stake (its sponsor to the winning fighter, the winning sponsors' parts in `ids` as `share:<sponsorId>:<n>`), id `as-<matchId without hyphens>-<sponsorId>`, in the stakes plan's own run (gladiator.js `_arenaSettleStakes`); v2.3.5293 (card R PR 17): and a market cross (`market`, id `mkt-<maker order>`, beside the order's put) and an Auction House sale (`auction_sale` in the buy-now's debit run, `auction_bid`, `auction_offer` beside the listing's put; id `ah-<listing>`), the goods from seller to buyer, the price the gold (market.js, store.js, storeoffer.js via `xferMarketSale`, `xferAuctionSale`) | xfer.js (its header) |
   | `play_trace:<playerId>:<slot>` | `{v, label, pid, sid, at, act, cut, wr, wt, trace: {v, name, what, kind, recorded, by, start, events}}` -- A RECORDING OF PLAY (v2.3.6482, playtrace.js; step 10.8 of the grand plan, SHAPES part 7): the first ten active minutes of a TEST-MODE sitting (the owner's characters: the owner's yes, call 13), labelled `human` (`TRACE.LABELS`, a closed list), `trace` in the league's own form (tools/league/replay.mjs reads it: moves as what changed, a strike's `after`); `wr`/`wt` what test mode's checks, run in shadow, would have refused. `slot` is the sitting's id (`sid`, its stint) in seconds modulo `TRACE.KEEP` (8): a character keeps at most 8, a newer sitting may take an older's slot. Put at each leave while it records (the row so far) and once at the end (ten active minutes, or `TRACE.MAX_BYTES` full, 96 KB): never a write a move, no timer, no read, no delete; nothing a player not in test mode ever writes. `playtrace: false` records and writes nothing (rows written stay) | playtrace.js (its header) |
   | `artwatch_seen` | `{at}` -- the owner's "I have looked at these" mark for the Test panel's Player drawings page (v2.3.4545, charwatch.js): a character made after it is NEW. One key. | char-watch.md |
   | `motd` | `{text, ts}` sticky announcement, delivered on join | liveops.md |
   | `metrics:<yyyymmdd>` | daily economy snapshot (ring of 30); v2.3.5093: + `world: {v, held, net, minted, richest: [[pid, coins, minted]], gone: {day, g, n, m}}` (`gone`: the day's restarts the count had seen, v2.3.5093/5094), the world's one sum (worldsum.js) through the same paged walk (card E PR 12: the owner's card's unexplained gold and share to the richest; `econ: false` walks none of it) | liveops.md |
   | `friends:<pid>` | `{list, reqIn, reqOut}` mutual-friend graph + pending requests | friends.md |
   | `capegrant:<capeId>` | `{issued, redeemed, off?}` event-cape ticket ledger: the cap, who holds a ticket, and who redeemed. ALSO the ownership record — rule 1 forbids a cape field on the rpg blob — and, since v2.3.5422, `off`: the redeemers who took it off (only ever ids in `redeemed`; absent means worn; kill switch `capeoffkept`) | cape-and-contest.md §4.4 |
   | `cape_start_id` | the `EVENT_START_ID` of the cape contest whose start was last seen (eventcapes.js `_capeStartFresh`): a contest's start clears an old contest's `disable_event_capes` and `event_cape_rate` live flags ONCE, then this is written so a later join leaves the owner's new settings alone. One unprefixed key. Registered v2.3.3373 | cape-and-contest.md |
   | `friend_msg:<pid>` | offline DM backlog, capped 50, cleared on join delivery | friends.md |
   | `chat_mute:<pid>` | `{list: {mutedId: {name, at}}, at}` the muter's own chat-mute list; loaded into a null-proto map + a Set on join and enforced on the FAN-OUT (tick.js), so a muted line never reaches the socket | chat-moderation.md |
   | `chat_report:<id>` | one abuse report: `{at, reason, by, byName, target, targetName, zone, targetOnline, lines}` — `lines` is the SERVER's copy of the recent chat, never the reporter's claim. Pruned past `CHATMOD.RETAIN_MS` on the admin read | chat-moderation.md |
   | `bro_link:<pid>` | `{address, ts, count, tokenId?}` last verified Hemi Bro link (v2.3.3255: + `count`, the wallet's balanceOf; `tokenId` only when the worn Bro is theirs); a stale one is READ again in the background at join, never re-signed | broverify.js |
   | `chain_score:<pid>` | `{milestone, nonce, level, series, kills, txHash, at}` last score attestation written to the BroTownScores contract on Hemi. `series` (v2.3.1671) is the `{skillName: level}` map that was written, so the next checkpoint can send only what CHANGED | progression-onchain.md |

   Naming convention going forward: **lowercase_snake prefixes**
   (`duelEscrow:` predates the rule; don't imitate it). Register every
   new prefix in this table.
3. **A give past a stash's cap is refused at the door** (v2.3.5281: was
   "`_saveRpg` truncates `weaponStash` at cap"). The stashes' door
   (`stash.js` `stashGive`, rule 29b) answers false and adds nothing when
   the weapon bag or a gear list is full; anything delivering a piece
   answers that (`_applyCreditToPs` returns false, so the mail keeps it).
   The save and the equip no longer cut the weapon bag. The cuts that
   remain: the join's (`_sanitizeWeaponList` cuts a stored bag over its cap
   at the next join), the phone's copy (sent capped), and the gear lists'
   at the save (`capStash`) and the join (gearstash.js). No kill switch:
   one would only bring back a cut that destroys weapons.
   **v2.3.5703 (card SEC PR 4): the cuts that remain run at the NORMAL caps
   (140 weapons, 48 of each gear list), whatever `disable_bigbags` says**
   (`gear.js` `_sanitizeWeaponList` for a stored bag, `persistence.js`
   `keepStash` at the save, `gearstash.js` `gearStashKeepCap()` at the join
   and the migration). Under the switch they ran at 8 and 32, and a
   player's 140 weapons became 8 on file at their next login. The switch
   now lowers only what a give (the door) or a phone's claim may fill, and
   the phone's copy (the echo); nothing stored is cut by it. No kill switch,
   for the reason above. Suite: `server/test/bagkeep.test.mjs`.
4. **The regen tick's durable write is COALESCED, and that is deliberate**
   (v2.3.1619). `_tickPlayerRegen` runs every ~670 ms but calls `_saveRpg`
   at most once per `REGEN_SAVE_MS` (10 s); the skipped ticks set
   `ps._regenDirty`, which `webSocketClose` flushes. It still calls
   `_queuePlayerStateFlush` every tick, so the **wire** cadence is
   unchanged — only the storage write is throttled. Measured: 5,455 → 341
   rows written per player-hour (−93.7%), which is the difference between
   ~18 and ~135 player-hours/day on the free tier's 100k-rows/day limit
   (rows bind before requests, and cost $1.00/M vs $0.15/M when paid).
   Do NOT "restore" the per-tick save — regen is deterministic and
   recomputes from maxima, so it is the one thing that is cheap to lose.
   `_regenSaveAt` / `_regenDirty` are in-memory scratch, stamped centrally
   in `_saveRpg` so that ANY value-bearing write also satisfies the regen
   tick; they are not in the fixed field list and are never persisted.
   Money-at-rest is untouched: every value-bearing path still saves
   immediately on its own.

### Settlement and idempotency

4. **All payouts go through `_creditPlayer`.** It applies to live
   playerState when online (+ `inbox_delivered`) and parks in
   `inbox:<id>` when offline — every producer gets offline-safe payment
   for free. Never hand-roll an inbox write or credit coins directly in
   a settlement path.
5. **Every settlement op carries a deterministic opId** (`settle:<id>:leg`,
   `refund:<orderId>`, `duelpot:<id>`, `clanwar:<warId>:<pid>`), stamped
   in `oplog:`. A crash-retry finds the stamp and converges instead of
   double-paying; duplicate debits return `{ok:true, dup:true}`.
   **A stamp is issued in the same synchronous run as the write it stands
   for** (v2.3.3165 for debits, v2.3.3294 for `_creditPlayer`'s credits):
   stamped and awaited first, a restart in between leaves "paid" with
   nothing paid, and every retry believes the stamp (TRAPS #147, #184).
6. **Sweeps never refund over a stamped payout.** Any orphan-escrow sweep
   must check the payout's oplog stamp first (`_duelEscrowSweep` is the
   reference implementation) — a crash between pot-credit and
   record-delete must not become a double-pay.
7. **Escrow-at-placement vs validate-at-commit** — choose by whether value
   must survive a deploy:
   - Money **at rest** (market listings, wagers, entry fees): escrow at
     placement, record in storage, sweep-refund orphans.
   - **Instantaneous** two-party swaps (trades) or single-event mutations
     (gambling): validate-at-commit inside one input-gated event; nothing
     escrowed, a deploy loses nothing -- **only if every debit, credit and
     stamp of the swap goes out in ONE synchronous run** (v2.3.3294,
     `_creditLiveTogether`). The input gate keeps other events out of the
     middle; it does not make the writes one. Each await between two writes
     is a place a restart can land (TRAPS #184). The same holds for a claim
     and its pay: a guild rung's claim and a daily quest's "done" go out with
     their gold in one run (v2.3.3369).
8. **Single-mutation over two-phase where possible.** If an operation can
   settle in one event on live state (gamble: roll, then one coins
   delta), do that — a debit…credit sequence creates a crash window that
   then needs a sweep.

### Durable Object concurrency (why the above is safe)

9. **One event at a time; interleaving only at awaits. Storage awaits
   keep the input gate CLOSED; any other await (cross-DO fetch, timers)
   opens it.** Therefore: **no cross-DO await between a validation and
   the commit that depends on it.** This is why the order book was folded
   INTO the GameRoom rather than living in its own DO.
   **The same rule has a second edge (v2.3.2438): a handler that awaits
   storage holds the gate for its WHOLE duration, so an unbounded
   `storage.list()` on the join path or a tick slot is a room-wide stall —
   nothing is answered, not the join that started it, not the next player's,
   not the admin HTTP surface, until it finishes.** On 2026-09-10 the oplog
   prune (every stamp ever written, serial deletes, awaited before
   state_sync) and the daily economy snapshot (every `rpg:` blob with
   values, on join and every 60s, retried every 60s on throw) did exactly
   that, and the client walked into its offline legacy game while the room
   was busy. Housekeeping that walks a prefix must be a JOB: one bounded
   page per tick slot, a cursor in memory, batched deletes, never on the
   join path (`_opPruneMaybe`, `_metricsMaybe`). A single `list()` with no
   `limit` over a prefix that grows without bound is a bug on any hot path.
   (v2.3.3368: `_metricsMaybe` still listed `inbox:` and `mkt_order:` whole
   on its last page, every mailbox in memory at once; every table it reads
   is paged now, the mailboxes 50 at a time.)
   **And a third edge (v2.3.3291): the gate keeps EVENTS apart, not
   messages.** A bundle (v2.3.3254) is up to 24 messages in ONE event. A
   handler the router starts without awaiting runs beside the bundle's next
   part, and both read the same record before either writes it back: 24
   harvests of one ripe bed in one bundle paid 48 carrots, and one stack of
   ore sold 24 times paid 24 times. Every case in `_onMessage` awaits (or
   returns) its handler in the statement that calls it; `quiet-phone.test`
   §9 scans for any that does not (TRAPS #182).
10. **Fire-and-forget `_saveRpg` is correct** — output gates hold
    outbound messages until prior writes durably commit, so clients can
    never observe state that later rolls back.
11. **A worker deploy restarts the DO and wipes ALL memory** (sessions,
    tick loop, in-memory maps). In-memory state is acceptable only when a
    wipe loses nothing of value (pending trade offers, duel challenges,
    brackets); anything holding escrowed value must be in storage.
12. **There are NO alarms in this codebase, and the tick loop stops when
    the room empties.** Anything time-based (expiries, war endings,
    weekly draws) must resolve lazily: check on tick AND on next activity
    (join, relevant handler). Never assume a timer fires in an empty room.

### Trust boundary

13. **Every server-emitted event type goes in `PRIVILEGED_EVENTS`**
    (server/src/index.js ~line 122). The default branch rebroadcasts
    unknown types; an unlisted server event is a forgery surface.
    (`player_respawned` is deliberately omitted — documented there.)
    v2.3.1151: mechanically enforced by `test/wire-audit.test.mjs`
    (emission-site extraction; the four legitimate relay-echo types
    live in its allowlist — see docs/specs/conformance-audit.md).
    Mirror-table drift (server/src/data.js vs client tables) is
    likewise pinned by `test/mirror-audit.test.mjs`.
    v2.3.3304: and the default branch relays only `RELAY.TYPES`
    (server/src/relay.js), each rebuilt in the sender's name (the
    payload's `id`, `from`, `fromName`... are the worker's). A new
    client->client relay goes on that list or it reaches no one;
    `test/relay.test.mjs` holds the list to every broadcast in src/.
14. **Handshake halves are validated per-sender-session.** An accept is
    honored only against a live challenge/offer recorded from the OTHER
    side's own connection (trades, duels, threat, clan invites). The
    challenge's numbers are authoritative — an edited accept can't
    inflate the opponent's stake.
15. **An accept with no matching live offer is DROPPED, not relayed** —
    relaying it triggers legacy client-side minting on the other side.
    Intercepts return `null` to mean "don't relay."
16. **Never trust client-supplied value blobs.** The marketplace ignores
    the request's `item` and takes from the server's own stash by index;
    imitate this shape (server's copy by reference, never the wire blob).
    **v2.3.1627 — `join` was a SECOND, larger instance of the same
    primitive, and the v2.3.1465 pass did not reach it.** `_handleJoin`
    built authoritative state as `{...defaults, ...msg.data}` and set
    `session.data = msg.data`, so every unreviewed field survived into
    `playerState` — and, because `getAllPlayerData()` spreads `...s.data`
    LAST, into the `state_sync` every other player receives. A forged
    `_zoneEntryGraceUntil` bought permanent immunity to all damage
    (`_applyDamage` short-circuits on it) on an id needing no passphrase.
    Closed with the same allowlist shape as `track`
    (`_sanitizeJoinData`, join.js), pinned by `anticheat.test.mjs` §8.
    The lesson generalises: when you close a trust hole, grep for OTHER
    handlers with the same WRITE shape before declaring the class shut.
    **v2.3.1465 — the first violation was `track`.** Its handler
    `Object.assign`-ed the raw client blob into authoritative
    `playerState`, so one crafted message forged coins/power/level,
    minted a weapon past `_sanitizeWeapon`'s tierMult ceiling, and
    teleported the sender (the same jump via `move` was correctly
    rejected by the anti-teleport cap) — all persisted by the next
    `_saveRpg`. Closed with an ALLOWLIST (`TRACK_COSMETIC_KEYS` /
    `TRACK_STATE_EXCLUDED` in index.js): unknown keys are dropped, and
    position stays `move`'s alone. It survived this long because the
    message is *named* like telemetry, so nobody re-read it as an
    input — audit by what a handler WRITES, not by what it is called
    (TRAPS #13). Same pass moved the leaderboard's rank to the server's
    `ps.level`, finishing the forge closure v2.3.1178 started on the
    HTTP route.
17. **PvP fails closed**: `_pvpAllowed` requires `ZONES[zone].lawless`
    (server/src/data.js) or a live consent pair. Town and unknown zones
    deny by default.
18. **`_questKills` is server-sole-writer** (client sites gated on
    `caps.questTrack`), which is what makes its wholesale echo safe.
    **Do NOT make the server write `_questFlags` mid-session** — the
    client keeps live counters there (crits, blocks, zones visited) that
    the server never sees after the join snapshot; a server write
    re-echoes the whole map and resets them. Verify flag-based quests
    only after their signals move into a server-owned structure.

### Deploy-order safety (both sides shippable in either order)

19. **WS flows advertise capabilities in `state_sync.caps`**
    (`{trade, questTrack, ...}`); clients store `S._serverCaps` and run
    their legacy self-credit paths only when the server hasn't claimed
    the job. **HTTP flows use a per-response `settled: true`.** Relayed
    accepts carry `settled` on the message.
20. **The authoritative `player_state` echo is the tiebreaker**: old
    client + new worker double-applies locally, but echoed
    coins/inventory overwrite it. Preserve this property on both sides —
    it is what makes every deploy order safe.
21. **Protocol v1/v2 dual support is untouchable** (see CLAUDE.md wire
    section). Phraseless joins on unregistered ids stay allowed — that IS
    the legacy-client path.

### Code and test shape

22. **New GameRoom subsystems are mixin modules** (`market.js`,
    `trade.js`, `duel.js`): export a `*Methods` object, mix in via
    `Object.assign(GameRoom.prototype, …)` at the bottom of index.js,
    hook via named integration points (default-branch intercepts, death
    hooks like `_duelOnDeath`, join hooks, `_tick*` calls). Keeps a
    future room re-shard mechanical. As of v2.3.1162–1175 (P4) the
    WHOLE GameRoom works this way — index.js (~2.6k lines) keeps only
    the router switch, monster spawn/AI, loot piles, death/respawn/
    regen, PvP consent bookkeeping, and the weapon channel helpers;
    everything else is a mixin (module map: OPTIMIZATION-ROADMAP §P4).
    Extraction discipline if you move more: byte-identical hoist,
    one slice per commit, all suites green per slice, tombstone
    comment at the old site.
23. **Do not rename or repurpose behavior-frozen files.**
    `server/src/arena.js` / `marketplace.js` keep exporting their DO
    classes for the wrangler bindings even though they're retired from
    routing. New logic gets a new module.
24. **Every PR ships: a test suite + a spec doc.** Test harness shape
    (see any `server/test/*.test.mjs`): stateful Map-backed storage mock
    with prefix `list`, `fakeWs` collecting sent JSON, `check()`
    counters, a real `webSocketMessage` join helper, exit 1 on failure,
    named `server/test/<name>.test.mjs` -- since v2.3.3302 `npm test`
    (test/run.mjs) runs every such file, so nothing else registers it.
    Spec docs go in `docs/specs/<system>.md` with the wire surface tabled.
25. **Comment discipline**: every change carries a `v2.3.NNNN:` tag
    explaining WHY, often with incident history; constants live in
    ALL-CAPS config objects (`MARKET`, `DUEL`). This is the project's
    institutional memory — keep it.
26. **The build sandbox may have no node_modules and a blocked npm
    registry.** Local verification = `node --check` on plain JS (copy to
    .mjs first), a string-first bracket-balance script for JSX, and the
    server test suite (zero deps). Lint/build/smoke run in CI. Validate
    new mixins pre-wiring with a "premix" wrapper that
    `Object.assign`s the methods and imports the test file.
27. **What a player's own taps may write is paced** (v2.3.3274,
    flood.js, docs/specs/one-socket.md). A handler that saves the record
    because the CLIENT asked (equip, unequip, the active slot, a stat
    change, a cape toggle -- v2.3.3293: and which shield is on the arm,
    `shield_wear`, the one left on the full save) calls `_saveRpgPaced`,
    never `_saveRpg`: a burst of 30 at once, then one every 10 s, the rest
    riding the regen drain (`_regenDirty`) or the close flush. A tap whose
    writes must stay durable (v2.3.3293: a trade window's weapon, value at
    rest) has its MESSAGES paced instead, past the lane refused
    (`PACE.T2WPN`). A handler that writes any
    other key on a client's word writes nothing when nothing changed, and
    either paces the write (`_paced`, the mute list) or drops it past the
    lane (`_paceTake`, the offer's mark) -- never holds a copy of a record
    another path may delete. Rule 10's "no visible rollback" keeps the
    10 s window the pools already have. Every message a socket sends
    counts against its budget (`_floodMsgOk`); a new client->server type
    needs no limit of its own for the flood case, only for what it writes.
28. **Every monster hit on a player goes through ONE door** (v2.3.3296,
    `hits.js` `_monsterHit`, docs/specs/hit-door.md). A new way for a
    monster to hurt a player is a row in `MONSTER_HITS` -- its harvest
    shield, safe ground, roll, rock, shield (cost, parry), rail, element and
    after-effects (v2.3.3300: the owner's nine decisions, hit-door.md
    "Decided") -- and a wrapper that works out who is hit and
    for how much. It never calls `_applyDamage` itself: `hit-door.test` §10d
    fails a fourth file that does (the other two are a player's hits,
    combat.js and pvpextras.js). Changing what a way of being hit does is
    changing its cell and the test's row with it.
29. **Every change to a player's gold goes through ONE door** (v2.3.4670,
    `gold.js` `_goldGive` / `_goldTake` / `_goldSet`, docs/specs/gold-door.md).
    A new way to change gold is a row in `GOLD_ROADS` (its verb and sum) and
    one call that names it; nothing else writes `.coins`, a live purse or a
    stored record's (`gold-door.test` fails a second writer, a road nobody
    calls and a road two places call). Rule 4 is unchanged: a settlement
    still PAYS through `_creditPlayer`, whose live landing is the door's
    `mail_gold` road.
29b. **Every change to a player's stashes goes through ONE door** (v2.3.5281,
    card R PR 2; `stash.js` `stashGive` / `stashTake` / `stashSet`,
    docs/specs/stash-door.md): the weapon bag (`weaponStash`) and the five
    gear lists. A new way to change one is a row in `STASH_ROADS` (its verb,
    the stashes it touches, its class: a mint, a burn, a move within one
    player (`other: 'self'`) or an escrow into a place that holds) and one
    call that names it; nothing else pushes, splices, sets or cuts a stash
    (`stash-door.test` fails a second writer, a road nobody calls and a road
    two places call). The gear helpers that hand the door their caller's
    road (`_gearStashLiveAdd`, `_gearStashLiveTake`, shieldwear.js `bagIt`)
    take it as their last argument. A give past the cap is refused (rule 3,
    with the cuts that remain).

---

## Part 2 — Successor backlog v2 (2026-07-07)

Rewritten v2.3.1208. The 2026-07-07 push moved main v2.3.1174 →
v2.3.1207 in 22 merged PRs (#215–#238): the economy is now fully
server-authoritative (amulet forge v2.3.1192, gem income v2.3.1198,
pet loot v2.3.1200, market crash-window closed v2.3.1181–84, HTTP
economy auth v2.3.1177–80), dungeons fight back (boss abilities
v2.3.1194 + enrage v2.3.1199), parties (v2.3.1185) and threat skulls
(v2.3.1193) shipped, the client was de-monolithed (gameSystems split,
pushDmgPopup, eslint debt zeroed — v2.3.1186–90), displays conform to
server math (`calcDisplayDps`/`calcDisplayHeal` in
`src/data/gameSystems.js`, pinned by the 33-assertion
`server/test/display-dps.test.mjs`), and session tooling exists
(SessionStart auto-brief, precheck gate, `/repo-review`,
`docs/TRAPS.md`, caps/opId conformance audits). Server deploys on any
merge to main touching `server/**`; client via Pages.

Each entry: what, why, the shape to build, and dangers. Higher =
sooner. The shipped v1 backlog is collapsed at the end of this part —
its letters are frozen (TRAPS.md and the specs cite them).

**Standing posture (v2.3.1342–1344, owner directive 2026-07-16):
imbalance is POLICY.** Level = 1 + T2 points placed (cap 1000,
`caps.t2simple`); all 30 channels repriced kid-simple with the
balance-sim parity gates (UN-01/02/03, CH-03, HP-01) retired ON
PURPOSE — the sim is a trap-audit now (UN-04 stays law), not a parity
enforcer. Do NOT "restore balance" or re-derive level from stat sums;
that reverts an owner decision. Anticheat ceilings (_maxWeaponDmg
flat term, crit ceiling, 210ms cadence floor, π×1.41 arc clamp) are
sized to the new caps and MUST move with any future reprice.
Details: BALANCE-PLAN §4c, docs/specs/build-skill-progression.md.

### A. Gem-slot consume settlement
Gem EXTRACTION shipped v2.3.1209 (amulet.js `op:'extract'`,
`caps.gemExtract`): ForgePanel's two Extract buttons — the four
equipped gearBase slots (weapon/rangedWeapon/staffWeapon/shield) and
stash weapons — now strip the SERVER blob, credit polished gems, and
charge coins server-side, name-rebuilt from mirror-pinned label tables
(amulet-forge.md "Gem extraction"). The amulet extract button is dead
code (gearBase filter), so it's excluded per the dormant-content rule. The
SHIELD half of the slot shipped v2.3.3187 (`shieldgem.js`, `shield_gem` →
`shield_gem_result`, `caps.shieldgem`; docs/specs/shield-gems.md): the gem
comes off the worker's count, the shield it holds takes it, and the ledger
row follows, so Take out works. What remains is the **EnchantPanel weapon
gem-SLOT consume**: still a
client-local `lifeSkills.gems` edit, echo-restored. Blocked, not just
unbuilt — non-flame gem bonuses are client-side point-of-use effects
(v2.3.1139 posture), so the server has nothing authoritative to
validate at the slot yet; it migrates ALONGSIDE the slots' stat
migration (fold the gem consume into that slice, on the
`op:'extract'`/gem-op template — validate/consume from SERVER state,
gate on a narrow caps flag). Danger: the shield and weapon slot paths
differ (elements vs a single gem — check both consume sites); the
amulet gem slot is already server-settled (the v2.3.1192 gem op).
v2.3.3504: the "nothing authoritative to validate" reason no longer holds.
The worker applies a weapon's status, collision and DoT on every hit
(v2.3.1114), taking the element from the hit's CLAIM (combat.js
`_handleMonsterDamage`, pvpextras.js `_pvpClaimElement`), while the burst,
the abilities and the flame amulet read its own copy, which no server path
ever gives an element. The plan for this item, and for shards becoming
gems, is decided (the owner took every recommended answer, 2026-10-20):
docs/GEM-PLAN.md (its Phase 1 is this item).
v2.3.3513: DONE -- the weapon gem slot is server-settled (weapongem.js
`weapon_gem`, caps.weapongem), the fight reads the worker's copy of the weapon
instead of the claim, and the monsters' hold rule ships with it
(docs/specs/weapon-gems.md).  Backlog A has no slot left on the phone.
v2.3.3516: the plan's Phase 2 -- gems are BAG items (`gem_raw_<e>`,
`gem_<e>`; every spend and payment through server/src/gems.js), shards are
cracked and raw gems combined on the worker (shardcrack.js, caps.shardcrack),
and the once-a-gem Enchanting XP counts the gems a player MADE
(`lifeSkills.gemsUnpaid`), since a gem that trades breaks a came-back count
(TRAPS §242; docs/specs/shard-crack.md).
v2.3.3518: the plan's Phase 4 -- a gem that beats the monster's element
lands 1.25x, a soaked monster hits 0.8x (the door's `soak` column, hits.js),
a hit on a shocked monster sparks to the nearest other (combat.js
`_shockSpark`).  UP rides beside fracture, AFTER the attacker's ceiling: a
fact the worker stamped about the target, not the attacker's roll, so the
ceiling did not move (docs/specs/gem-weight.md).

### B. Spectator stake board
Old item A's residue: sponsorship stakes are private — spectators see
nothing. Shape: a server-owned feed (a PRIVILEGED event or a
state_sync section), display-only client, caps-gated. Danger:
TRAPS #1 — do NOT revive the legacy `arena_bet` relay for this; its
consumers were proven unsafe in #220's adversarial review.

### C. Threat bounty pool — SHIPPED v2.3.1211
The Call-Guards 10% fine no longer evaporates: it escrows into
`bounty:<pid>` (registered above) and pays the killer of that
threatener, via `_bountyOnDeath` hung off the `_handlePlayerDeath`
choke point (threat.js; threats.md "Bounty board"). Fed only by the
server's own `pvp:<killerId>` cause, so the killer can't be forged;
self / non-PvP (monster) / consensual-duel / same-clan kills are all
excluded (the `_warOnDeath` anti-farm posture), leaving the bounty in
place for a legit hunter. `_creditPlayer` opId `bountypay:<victim>:<ts>`
is the double-pay guard; `_bountySweep` (join-path, rate-limited)
deletes bounties gone stale past `THREAT.BOUNTY_STALE_MS`. No caps flag
(server-only, the threat-machine posture).

### D. Party follow-ups
**Party chat SHIPPED v2.3.1212** (`_handlePartyChat`, party.js;
party.md "Party chat") — its own validated `party_chat` case (rule 13,
NOT the room rebroadcast), server-stamped unforgeable sender, delivered
to party members only, `/p <msg>` client route. **Group dungeon entry
SHIPPED v2.3.1218:** a party LEADER starting a dungeon pulls their
co-located members into the same instance — `_dungeonPullPartyMembers`
(dungeon.js) re-sends the SAME `dungeon_started` to each connected,
alive member standing in the leader's zone, so their client runs the
existing entry path (no new client code, no teleport primitive, no caps
flag — an old client already enters on `dungeon_started`, so it's
deploy-order safe both ways). Members in another zone (or their own
dungeon) are left where they are; a non-leader start pulls nobody.
Instances were already shared by design (rewards + boss HP scale to
everyone present), so this just gives parties an entry path. **Map
markers SHIPPED v2.3.3277** (docs/specs/party-on-maps.md): no new channel
was needed after all -- presence v2 (v2.3.3250) sends a v2 phone its party
WHOLE wherever they are in the Wheel on every roster, so the minimap draws
each member in the party's blue (the UI's Info blue, ringed light) and,
off the box, on its edge toward them; the world map at every zoom, named;
the dungeons' and farm's small box blue and ringed (`src/game/partyMarks.js`).
Still open: an in-world arrow at the screen's edge. Danger: do not touch the
§7 share math (TRAPS #3; party.md's danger note stands).

**A party that lasts SHIPPED v2.3.3284** (party.md "A party that lasts"): stored (`party:` / `party_by_player:`), offline members kept, up to 50, dungeons still four (the leader pulls the three nearest), the strip six rows -- step 1 of the owner's party -> alliance plan (2: the alliance at 20+ active members; 3: clans retire into it).

**The alliance SHIPPED v2.3.3313** (alliance.md): a party of 20 active members (played in the last 7 days, level 5+) is an alliance until below 15 -- a name and tag (the leader's, once a day, unique across alliances and clans) on every member's plate (`allyTag`, worker-set only), 30-minute wars between alliances scored on No man's land kills and paying only who fought, and a board by active members then levels (`ally:` rows written with the party record; `ally_war:`). Step 2 of 3; step 3 retires clans into parties.

### E. Trade2 weapon lane — SHIPPED v2.3.1213
Weapons trade in the two-sided window now (trading.md addendum "Weapon
lane"): escrow-at-STAGE (`trade2_stage_weapon` → storage-backed
`trade2wpn:<pid>:<seq>`, registered above), commit delivers to the
other side, and cancel/disconnect/idle/deploy all refund — every leg
`_creditPlayer(kind:'weapon')` (stash or inbox if full, rule 3),
opId-idempotent, sweep checks the deliver stamp before refunding
(rule 6). Gated on its own narrow `caps.trade2Weapons` (rule 19 /
TRAPS #9). The item/gold path stays memory-only validate-at-commit.

### F. Promote the report-only CI trio — REVIEWED v2.3.2067, none promoted
qa-gear-smoke, qa-party-smoke, qa-combat-predict run
`continue-on-error` in `.github/workflows/client-ci.yml`; the
promotion criteria live as comments on those steps (~10 consecutive
green runs — including the built-in retry — then delete that
harness's `continue-on-error` line). Check the Actions history per
harness; promote individually. Danger: a flaky BLOCKING check is
worse than none — if one still flakes, tune it first (v2.3.1196b,
commit 4d31448f, is the tuning pattern).

**v2.3.2067 — all three run against a real local stack, none promoted.**
Two things about the criterion itself, before the per-harness state:

1. **The Actions history cannot answer it.** A `continue-on-error` step
   that FAILS is reported as `conclusion: success` by the UI and the
   API. Run 1431 (2026-08-26) is a green `smoke` job whose log says
   `6 GEAR-SMOKE CHECK(S) FAILED`. Count green runs from step OUTPUT
   or the count is fiction.
2. **There is almost no history to count.** The job left the PR path in
   v2.3.1333 and has been dispatched 7 times ever, 3 of them since — so
   "~10 consecutive CI runs" is, at the current rate, years away.
   Promotion here is really a judgement on locally gathered evidence;
   whoever promotes should say which evidence.

Per harness:

- **qa-combat-predict — BLOCKED, needs a rewrite, not a tune.** Its
  v2.3.1190 route (town → worldview → ember) is shut by two HARD gates
  added since: the Mayor gate (v2.3.1676 — quest `tut_1` must be
  accepted before you may leave town) and the per-zone quest unlock
  (v2.3.1817, enforced server-side in `movement.js`). It fails on
  assertion one, identically in CI and locally, having ghost-hopped
  onto the exit tile; its three reconciliation checks — the point of
  the file — have never executed. Fixing it means giving it the
  questline prologue `tools/qa/mp/mp-questline.mjs` already drives.
- **qa-gear-smoke — REPAIRED, 12/12, still report-only.** It was
  failing on itself, not on the game: a localStorage key the module
  renamed (v2.3.1665), a sprite URL the renderer stopped requesting
  (recolours draw their donor's sheets, v2.3.1757/1772), and a crop
  that mapped world→screen without `S._worldScaleX/Y`, so at
  WORLD_ZOOM it sampled ground 130px away from the bro — identical
  bare and armoured, which is what its "armor does not render" verdict
  was really reporting. All three fixed; the gating metric went
  0.0034 → 0.2229 against a 0.0161 noise floor, stable over four
  consecutive local runs. Left report-only because that sampling code
  has zero CI runs behind it: the next step is a stabilization series
  on the dispatched job, then delete the line.
- **qa-party-smoke — BLOCKED by a live UI regression.** All 11 of its
  own checks pass; it then dies clicking Leave, because the World Chat
  feed (v2.3.2037) is drawn over the party roster and takes the tap.
  At 844x390 with `--dash-h` 265px the feed sits at y 84..117 and the
  Leave button at y 98..122 — a panel anchored `bottom: calc(--dash-h
  + 8px)` is in the top-left HUD column, not the lower left, once the
  band is two thirds of the screen. It covers the quest tracker and
  the roster (zLayers: feed 25, roster 16, tracker 17-19). Where the
  feed should go instead is an owner/design call, so it is reported
  rather than guessed at — see `src/ui/mobile/WorldChatFeed.jsx`,
  whose own header says "IT DOES NOT EAT TAPS".

### G. PNG → WebP conversion — `public/icons` SHIPPED v2.3.2068
**The "no lossless encoder here" claim was false.** Pillow in this
sandbox is built with libwebp (`PIL.features.check('webp')` is true),
so lossless VP8L encodes run locally — no `cwebp`, no CI round trip,
no Chromium canvas. `tools/webp_convert.mjs` (the canvas driver) is
only needed on a machine without Pillow, and its WebP is lossy.

`public/icons` is done: 27 PNGs, 1,041,647 → 415,394 bytes (60.1%),
by `python3 tools/webp_icons.py --convert` (run it with no flag to
re-print the measurement). Alpha came back bit-identical on every
file at every quality — libwebp compresses the alpha plane losslessly
at its default `alpha_quality=100`, and the tool asserts it and
refuses to write if it ever moves. Painted item art ships LOSSLESS
(lossy q90 costs it 2.6–6.9/255 mean on opaque pixels — visible
banding on those gradients); the `-3x` UI frames ship q90, judged at
the 1/3 they are drawn at, where it costs 0.5–0.9/255 and 10–25× the
bytes. Two traps found doing it, both invisible to a filename grep:
- `metalIconPath()` (`traits/materialTints.js`) BUILDS the per-metal
  icon name by concatenation, so `sword-copper` / `chest-plate-iron`
  had no literal anywhere. It, and the two generators that write by
  the same rule (`tools/gear/make-metal-icons.mjs`,
  `make-pine-wood.mjs`, plus `tools/build-verified-badge.mjs`), now
  end in the convert pass so the rule and the files cannot drift.
- `public/icons/shards/*.png` must NOT be converted: a
  `shard_<zone>.webp` of the same name already sits there and is the
  LIVE art (256px, `effectsRenderer` + `data/shards.js`). The .png
  twins are stale 128px sources from `tools/shards/build_shards.py`
  that nothing references; converting them would overwrite live art
  with an older picture at half the size. `webp_icons.py` skips that
  directory by name.

Remaining: `public/sprites` (~290 PNGs, ~19MB) and `public/ui`. Those
are the ones `loadWebpOrPng` (`src/rendering/webpImage.js`) already
prefers .webp for per-file, so they can convert without a reference
edit — generate the .webp, verify, then delete the .png twins.
Danger: sprites/player + sprites/gear MUST be lossless — the tint
pipeline (playerSkins.js brightness-ratio retint) reads exact RGB.
Monsters were tried and REVERTED once already (lossless saved ~8%,
lossy q90 came out LARGER than the PNG — see `tools/optimize-sprites.mjs`).

### H. Proto-WARN triage — SHIPPED v2.3.1214
All 16 flagged plain-`{}` sites triaged; the whole-tree sweep
(`node tools/dev/precheck.mjs <root-commit>`) is now quiet. One was a
GENUINE hole: `quests.js` validated `questId` with a truthiness lookup
(`QUEST_REWARDS[questId]`), so an inherited key (`'constructor'`,
`'toString'`, …) passed and farmed the unconditional AP reward at
turn-in + polluted `_quests` — fixed with the amulet.js own-property
guard (`hasOwnProperty.call`) in both quest handlers, `_quests`/
`_questKills` made null-proto, pinned by quests.test §7. The rest were
safe (server monster/zone keys, not-a-map payload structs, or
join-gate-protected player ids v2.3.1202); each carries an inline
`// proto-ok:<reason>` marker that precheck now honors (so a triaged
site stops WARNing without churning a safe map). Adding a new plain
`{}` id-keyed map still WARNs until you fix or mark it.

### I. Boss ability extensions — per-archetype kits SHIPPED v2.3.1215
`BOSS_ABILITIES.KITS` (`server/src/dungeon.js`): each boss archetype
now leads with a SIGNATURE ability from level 1 (swarm summons,
sentinel/hexer sweep, stalker charges) via `_dungeonBossKit`; the
legacy summon/sweep level gates still layer the full rotation on at
depth, so `bossArchetype` finally changes behaviour, not just stats.
Archetype-distinct boss glyph too (rides the monster emoji wire, no
client code). All EXISTING ability kinds — no new wire surface; every
hit still routes through the MAX_HIT_PCT clamp. **New ability kind
SHIPPED v2.3.1217:** `siphon` (`BOSS_ABILITIES.SIPHON`, dungeon.js) —
hexer's signature life-drain, a single-target clamped hit that heals
the boss `HEAL_PCT` of maxHp ONLY on a landed hit (block denies both
hit and heal); reuses `dungeon_boss_ability` with a new `ability`
string + a `_dbaLabels`/`_dbaColors` whitelist entry (gameEvents.js,
graceful-degrades on old clients — no caps flag, like enrage). To add
the NEXT ability kind, follow the same seam: a new execute branch in
`_dungeonTickBossAbilities`, a kit entry, and a client whitelist pair.
`_dungeonBossHitPlayer` now returns the landed damage (0 on
block/dodge/grace) for drain-style gating. Remaining follow-ups:
telegraph variety (per-ability wind-up) and standard-zone minibosses.
Danger unchanged: MAX_HIT_PCT stays authoritative over EVERYTHING.

### J. Hard zone entry gating + collectibles — owner calls
Soft gating shipped v2.3.1147 (zone-progression.md); hard gating
remains optional. Collectibles are dormant content — confirm with the
owner before building on either (CLAUDE.md doc-trust note).

### K. Arena economics check-in
The house faucet is deliberate: CHAMPION_REWARD 2000g vs ≤800g of
entries (gladiator.js economics note; STAKE_MULT carries the same
posture). `metrics:<yyyymmdd>` snapshots (liveops.md) give the owner
the data; when they decide, it's a one-constant change.

### L. index.js residue
~2.7k lines: the router switch, monster spawn/AI, loot piles,
death/respawn/regen, PvP consent bookkeeping, weapon channel helpers.
Only extract if a clean seam appears — the P4 mixin pattern (rule 22)
is the template; don't force it.

### M. Client test growth
Extend `server/test/display-dps.test.mjs` whenever a new display
formula ships (the conformance pattern: the client prints what the
server settles). Use the qa-gear-sheet contact boards during the art
blitz; wire qa-combat-predict learnings back into the harness.

### N. Consumables caps flag (low)
v2.3.1207's mobile eat fix gates `eat_request` on connection presence
— `if (S._serverMonsters && S.channel)` in BroTown.jsx's eatBus
handler — not on a caps flag. Consider an explicit `caps.consume` for
strict deploy-order symmetry (rule 19). Danger: the current gate is
adequate (local heal is prediction, the echo is the tiebreaker,
rule 20) — this is symmetry polish, not a hole.

### O. The supporter pass — waits on the repo lock-down (docs/REPO-SAFETY.md) (v2.3.3256, rewritten v2.3.3490)
$2 worth of ETH on Hemi for 30 days, 30 days from ACTIVATION, sharable
later with the owner's other characters (up to 10).  v2.3.3490 (owner,
2026-10-19: no wallet signatures; USDC on Hemi is Stargate-bridged, so ETH):
NO CONTRACT and NO SIGNATURE -- each character gets its own payment address
from an address book made by an offline tool and signed by the owner's
HARDWARE WALLET (the server and the phone accept only addresses in a signed
book); the server holds no key and no watch key, and credits from balance +
the sends it built itself, read at a FINALIZED block from two providers, with
tripwires on any send it did not build.  Two independent reviewers attacked
the first draft; their fixes are in, and they found the repo itself must be
locked down first (AI sessions act as the owner's admin account, `main` is
unprotected, any branch can deploy the worker, previews reach the live
server): the plan's "Before anything else".  NO PLAY CAPS (owner: "Dont ship
any caps yet").  Plan, 41-row attack table, checks and build order:
`docs/SUPPORTER-PASS-PLAN.md`.

### Shipped (v1 backlog — letters frozen, cited elsewhere)
TRAPS.md and the spec docs cite these as "handoff item X"; the full
design notes live in each item's spec.

- **A. Arena sponsorship** — v2.3.1128 (sponsorship.md; `_arenaWire`
  emits a SUPERSET of both tournament shapes — keep it that way).
  Residue → v2 item B.
- **B. Guild-quest verification** — v2.3.1128 (guild-quests.md;
  count-based objectives still need a server counter).
- **C. Threat machine** — v2.3.1129; skull rendering v2.3.1193
  (threats.md). Residue → v2 item C.
- **D. Parties** — v2.3.1185 (party.md). Residue → v2 item D.
- **E. Hardening v1 + quality grades** — v2.3.1131; server weapon
  drops v2.3.1141 (hardening.md).
- **F. Dungeon instancing** — v2.3.1127; boss abilities v2.3.1194,
  enrage v2.3.1199 (dungeons.md). Residue → v2 item I.
- **G. Pet capture validation** — v2.3.1130; pet loot vacuum
  v2.3.1200 (pets.md).
- **H. Two-sided trade window** — v2.3.1132 (trading.md addendum).
  Residue → v2 item E.
- **I. Elemental completion** — v2.3.1139; amulet forge v2.3.1192;
  gem income v2.3.1198 (elemental-completion.md, amulet-forge.md).
  Residue → v2 item A; status FX still cosmetic/unported.
- **J. Jackpot draw + cadence framework** — v2.3.1149 (cadence.md;
  daily quests / weekend events are one cadence scope each).
- **K. Zone-level unpinning** — v2.3.1140; soft entry gating
  v2.3.1147 (zone-progression.md). Residue → v2 item J.
- **L. Smaller items** — all resolved by v2.3.1191: cook outcome =
  documented trust posture (cooking.md), event-buffer overflow
  delayed not dropped v2.3.1163, duplicate arena_bet case removed
  v2.3.1176 (the full story now lives in TRAPS #1), duel away map
  v2.3.1175 (duels.md), T2 retirement v2.3.1155, P4 decomposition
  v2.3.1162–1191. Remaining line item — "client has no unit suite" —
  graduated to v2 items F and M.

### GDD contradictions (resolved: code is truth)
- AP "deleted" in GDD §27.3 but still awarded by §42/§43 and by code —
  code keeps AP; a titles migration is a future product decision.
- Furniture has no buffs (§41) vs `furniture.json buffs` (§21.4) — no
  buffs.
- "Betting" vs "sponsorship" naming — the mechanic is §44 sponsorship
  (3×); the client's old `arena_bet` relay is display-only.
- GDD marketplace said both 1h and 48h listings — shipped: 24h
  (owner-approved deviation, marketplace.md).

---

## Part 3 — How to work here (process)

- Sessions start with the auto-brief: a SessionStart hook runs
  `tools/dev/session-brief.mjs` (version high-water, next free
  `v2.3.N` tag, in-flight `claude/*` branches). Claim ONE tag unused on
  main (v2.3.4790: unused, not higher) and check the branch list for your topic before building
  — on 2026-07-07 five parallel sessions claimed one tag and two
  built the same feature.
- Run `node tools/dev/precheck.mjs` before EVERY push. The sandbox
  blocks npm install, so it is the only local gate (syntax, dup
  switch cases, tag collisions, storage-key registry, proto-safety,
  server suite). It PARSES the rule-2 registry table above — breaking
  that table's format fails the gate.
- Before merging a risky diff, run `/repo-review`
  (`.claude/commands/repo-review.md` — adversarial multi-angle
  protocol). When a fix feels obviously right, check `docs/TRAPS.md`
  first — it is the registry of plausible-but-wrong moves, each one
  attempted by a competent session. Details on all of the tooling:
  `docs/DEV-TOOLS.md`.
- One system per PR; each PR independently valuable; extend the test
  suite and write/update the spec doc in the same PR.
- The owner is new to coding: PR bodies in plain language, no terminal
  steps, one-button merge. Merge authorization patterns: ask, or rely on
  an explicit standing authorization if the owner has given one.
- Never deploy the worker locally (see CLAUDE.md incident). Server
  deploys happen via merge to main touching `server/**`.
- Primary platform is iPhone Safari — touch first. Two tabs in one
  browser share one identity by design; test multiplayer with `?guest=1`.
- When in doubt about a convention, the spec docs in `docs/specs/` are
  the precedent library — find the nearest shipped analog and copy its
  shape.
