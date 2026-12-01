# OG part 15: ELO, ATK and DEF as badges on the bro; a tap lights what feeds them; the green ground (v2.3.6935)

The owner, 2026-12-01: (a) of the worn slots' two greens, "I like green background better."; (b) "Make tapping on
ATK and DEF instead highlight the items and points contributing to that stat instead of taking to points allocation
screen. Change 3 primary combat stats to icons within bro preview."

## What changed (on screen only)
- Worn slots: the green ground behind the item is the one look (src/game/wornLook.js). The outline and the
  `?wornlook` switch are gone (switch table, docs/SWITCHES.md, the state ledger row, the two UI-review states
  made one).
- Bro's Info: ELO, ATK and DEF are picture badges ON the bro's preview (dash/StatBadges.jsx): ELO top left (the
  Ranks trophy, panel-leaderboard.webp), ATK bottom left (the hero sheet's blade, hero/damage.webp), DEF bottom
  right (the Defense shield, stat/def.png). No new art, no emoji. The "<name> Lv N" line is back over the bro
  (the rows' room freed). Sideways the preview is a sliver, so the three stand in a row beside it.
- A tap on ATK or DEF lights in place (src/game/statTap.js, one state, one transition, a store): the Equipped
  pieces that feed it get a gold ring and glow outside the slot and their own stat on a tag (the cell's first
  row: a weapon's damage, an armour's damage cut); the other slots dim to a third; the Sword/Bow/Staff chips give
  way to the lit points (each spent point that feeds it, its Points picture and +n). A second tap, a tap anywhere
  else (a capture pointerdown), a tab or page change, or the card leaving puts it out.
- Points stays reachable: a chip -> its weapon page -> "Points" (as before), and the lit points row (ATK: that
  weapon's lane; DEF: the shared stats). The unspent dots stay on the Sword, Bow and Staff chips (the ATK badge's
  dot is gone).
- The inspected player's sheet: the same three badges on their bro, read-only, their best style's weapon picture
  by ELO (its word in the spoken label).

## What feeds which (server/src/power.js sheetOf, read, not changed)
- ATK: the hand's weapon; the amulet only when it is flame and the weapon has an element (combat.js); that lane's
  dmg, luck, aspd, special (elem only with an element weapon; range enters no blow); the shared mana (more
  specials in the burst: sideOf).
- DEF: chest and legs armour (_armorDrMult reads those two); shared hp, def, dodge. The shield's block is not in
  the sheet, nor the cape or gem.
- No breakdown comes from the worker, so the number is never split: a piece's "share" is its own stat, a point's
  its count.

## Checks
tools/guards/stat-tap.test.mjs (new), tools/guards/worn-look.test.mjs, server/test/sheet-draw.test.mjs (4b
rewritten), mp-onebro (the badges inside the preview, the light, the clears, Points from the lit row).
