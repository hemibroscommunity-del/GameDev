# The bow needs arrows (v2.3.7200-7201, card ARW)

**The ask** (the owner, about 12:00 UTC 2026-12-08): *"Make it so bow now requires arrows. Each wood log can be carved into 100 arrows (all 100 at once). Maybe reuse firemaking or cooking animation but log cuts showing. Quest from mayor bro awards 100 arrows now too"*.

## What it is

- **The item** is the bag key `arrows` ("Arrows", the Agility stat's arrow picture). It stacks like any bag key, has no cap of its own, and has no shop price: Diego neither buys nor sells it. It is never a `wood_` key, which firemaking and the shop's log price read as a log.
- **A shot costs one.** The worker takes the arrow at each bow shot's `player_projectile` relay (`server/src/arrows.js` `_arrowPay`, road `bow_shot`). That covers the volley's three (one each), a paid retreat's arrow, and a claim whose relay never came (`_arrowLostPay`). A claim on a player needs an arrow paid in the last 4 s, or one from the bag (`_arrowsPvpDry`). An honest shot is never paid twice: a claim of it that misses the shot's reach or path falls to the lost path, which takes no second arrow while an arrow paid at its relay in the last 4 s is still unclaimed (`_arrowsRelayCredit`; part 3). A bow special lands ONE claim an arrow paid (`_arrowsVolleyTake`): loosed with 1 or 2 arrows, the page flies and relays only those (`arrowsVolleyN`), and the worker lands 1 or 2, never 3 for 1 (part 3). The staff, the sword and sparring clones never use arrows. A shot writes nothing and sends nothing: the count rides the regen drain and the player_state the phone already gets (cost-guard §26).
- **With none**, the relay is not passed on and no shot is counted, so the hit is dropped. `arrows_out` is said once per running-out. The page (`src/game/arrows.js`) does not shoot at 0, says once "No arrows: tap a log in your bag, then Details, to carve 100" ("click" on a computer), and plucks dry. It also gates the special's volley above its spend, so a dry special costs no mana. It takes one off its count as each arrow leaves (a prediction the worker's count corrects).
- **Carving**: `carve_arrows {log}`. One log of the Woodworker's five (`TRAPPING.LOGS`) becomes 100 arrows, all at once, anywhere. No skill and no XP. The log and the arrows are one synchronous run of writes, saved at the player's pace before the reply `arrows_carved {log, n, arrows}`. Refusals: `carve_refused {why}`, either `off`, `bad-log` or `no-log`, with nothing changed. On the page the crouch starts at the tap: the firemaking figure without its fire, plus shavings.
- **Mayor Bro's first quest** (`tut_1`) pays 100 arrows. A character who handed it in before gets topped up to 100 once, by the save migration `arrows-welcome` (schema 23 -> 24, `docs/specs/migrations.md`).
- **The count on screen**: a badge on the bow's well in the weapon picker (999 and under whole, then "1.2K"; red at 0), and the bag's "Arrows" stack.

## The switches

- **Cap** `arrows` (join.js, its own line; `CAP_GATES`). The page reads it straight off `S._serverCaps.arrows`. Without it the page draws nothing new and the bow shoots free.
- **Live flag** `arrows: false` is the kill switch. The bow shoots free as before, carving is refused (`off`), no welcome is paid, and the cap goes. It needs `bowshot`: the monster hit's "no arrow, no hit" is bowshot's gate. Thrown live (it or `bowshot`), every connected phone is told at once (`arrows_cap {on}`, as `bowdraw`'s `draw_gather`), so no page stays gated dry while the worker shoots free (part 3).
- **Never roll the worker back past schema 24.** The welcome is a save migration, and a save from a newer worker is refused (`docs/specs/migrations.md`): a rollback locks those saves out. To undo arrows, switch them off with the flag.

## Not now (card ARW part 9)

Arrows in a shop, arrow drops from monsters, arrow tiers by wood, a quiver slot. Other players do not see a carve yet: the `ex` code `'carve'` was not added (a line for later). The flicked bow's own draw (manualCombat) still nocks at 0; only the loose is refused.

## Tests

`server/test/arrows.test.mjs` (the worker; part 3 adds the carve's one run read off the running room and the syntax tree, the volley through a real claim, the honest shot paid once), `server/test/arrows-page.test.mjs` (the page's rules; part 3: the volley's count, the cap taken live), `liveops.test` (the switch thrown live reaches a connected phone), `mirror-audit` (the five logs, the 100, the key), `tools/qa/mp/mp-arrows.mjs` (a phone: tut_1's 100, two shots, a carve, the empty bow, a computer's "click"). `mp-arrows` runs in about a minute with `BT_QA_QUERY=lookpalette=0`.
