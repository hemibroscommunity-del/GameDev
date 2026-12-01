# A player's sheet: ATK, DEF and ELO, and inspecting a player (v2.3.6925, card OG part 4)

The owner, 2026-12-01, about a dashboard prototype: *"I really like the
system prototyped here where "bro" is consolidated into one menu and
"inspect" players just changes the dashboard instead of a new overlay menu.
I like the concept of ATK and DEF and ELO. Also the tab to change views to
life skills."* Asked whether ELO should be the strength number or a rating
from wins and losses: *"Build it and yes make elo be your strength number"*.

This is the worker and the wire. The screen is another part's.

## In plain words

- **ELO** is the power index (`docs/specs/power-index.md`), unchanged: a
  score for each style, and the player's ELO is their best style's. Ranks
  keeps calling it "Power" until the owner says otherwise.
- **ATK** is the attacking side of the same pretend fight against the
  control character: how much of your damage lands on it each second, times
  ten. The control reads 482 for melee, 343 for bow and 399 for magic. A
  level-1 character reads about 15, and a strong level-40 one can read
  several thousand.
- **DEF** is the other side, your effective health. It is the health a
  fighter built like the control would need to last as long against the
  control as you do. The control reads 1,800 in every style, which is its
  own health bar. A level-1 character reads about 25, and a level-40 one
  reads tens of thousands.
- The three numbers come from one fight, so they always agree:
  **your odds = (ATK ÷ the control's ATK) × (DEF ÷ 1,800)**, and
  **ELO = 3,000 + 800 × log10(your odds)**.
- If you have no weapon for a style, all three numbers for that style are 0.

## The numbers (`server/src/power.js` `sheetOf`)

| Number | How it is worked out (a style each) | Scale |
| --- | --- | --- |
| ELO | `score(it.ttk / you.ttk)`: the same ratio `ratioOf` makes, so it is `powerOf`'s score | the index's rating (3,000 the control) |
| ATK | the control's bar × 1000 / `you.ttk` (ms): what of your damage lands a second, the burst of specials included | × `SHEET_SCALE.ATK` (10), whole |
| DEF | the control's bar × `it.ttk` / the control's time to beat itself | the control's own health (1,800 it), whole |

`you` is `sideOf(you → control)`, `it` is `sideOf(control → you)`, and the
control's time to beat itself is `sideOf(control → control)`. That makes
nine sides of the fight, about 2.7 ms on the test box, which is three times
one board report. A style's ATK and DEF are at least 1 when its ELO is.
Nothing here is in `hidden.js`, because the index's own constants are not
there either.

## The wire

| Message | Way | What | Gate |
| --- | --- | --- | --- |
| `power_sheet` | worker → you | `{v, power, melee: {atk, def, elo}, bow, magic}`: your own numbers | `caps.sheet` |
| `sheet_ask` | phone → worker | `{id}`: one player in the world (action door row `sheet_ask`, way `alone`) | `caps.sheet` |
| `player_sheet` | worker → the asker | `{id, name, v, power, melee, bow, magic, wl: {sword, bow, staff}, skills: {ten life skills}, worn: {sword, bow, staff, chest, legs, cape, shield, amulet, gem}}`, or `{id, refused: 'gone' \| 'busy' \| 'off' \| 'self'}` | |

- **When your own numbers go.** At the join, then only when they changed.
  The check rides `_sendPlayerState` (persistence.js), which every handler
  that changes a build already calls (an equip, a point, a level). The
  worker keeps a fingerprint of the build: the three weapon levels (not
  their XP), the points placed, and the seven worn pieces. It works the
  numbers out again only when that fingerprint changes, and sends them only
  when they differ from what this session was last sent. Nothing goes on the
  tick and nothing is written. A join clears `session._sheetSent`, so a
  reconnect sends the numbers again.
- **Inspecting.** The asked id must belong to a live session (`gone`
  otherwise, including `__proto__`, a body lingering after its socket went
  and a session in the middle of its leave). No id is answered `gone` too;
  your own id `self` (one OTHER player: your own numbers come as
  `power_sheet`; v2.3.6925, the gatekeeper's sitting 78). The
  asks are paced at 8 at once and then one every 3 s (`SHEET.PACE`, lane
  `sheet`, the ASKER's: nine different players asked still meet it); past
  that the answer is `busy`. A fetch on a tap, never a stamp
  on every peer's blob.
- **The public form of a worn piece** (`publicPiece`) has the words `name`,
  `type`, `gearBase`, `mat`, `quality`, `tier`, `gem`, `element1` and
  `element2`, and the numbers `tierMult` and `hardness`. Nothing else goes:
  no `gid`, no crafter, nothing of the bag or the purse. A grade not yet
  revealed stays hidden (`unrevealed: true`). The cape is `{id}`, the id the
  worker stamps. The gem cell is `{hand, els}`: the gems set in the weapon
  in hand, as Gear's cell shows them.

## The phone (`src/game/playerSheet.js`)

It keeps what arrived and draws nothing.

- `sheetOwn()` returns your own sheet, or null.
- `sheetPeer()` returns the last inspected player's sheet, or their refusal,
  or null. Only one is kept at a time. It is dropped when that player
  leaves (wsClient's `player_leave`) and at every `state_sync`. An answer to
  an older tap is ignored.
- `askSheet(S, id)` sends the ask, only against `caps.sheet`.
- `subscribeSheet(fn)` lets a screen follow both.
- The probe `window.__btSheet()` returns `{own, peer}`.
- `SHEET_STYLES`, `SHEET_WEAPONS` and `SHEET_SLOTS` are the names, in order.

## The switch

`sheet: false` in the live flags un-advertises `caps.sheet`, sends no
`power_sheet`, and answers an ask with `off`. `caps.sheet` is the index's
version, `POWER.V`.

## Tests

`server/test/player-sheet.test.mjs` covers:

1. The numbers: ELO equals powerOf's score over random builds, the three
   numbers agree, and the control reads its own. ATK rises with a better
   blade and with Damage points. DEF rises with Health points, Defense
   points and armour. No weapon gives 0. The fingerprint ignores XP.
2. Your own numbers: sent once at the join, not sent again when nothing
   changed (XP alone works nothing out), and sent once when the blade
   changes.
3. Inspecting: the whole reply, the public form, `gone`, `__proto__`, no id,
   `busy` and then a token again after the refill, and nothing stored.
4. The switch.
5. The wire rows and the phone's keeper.
