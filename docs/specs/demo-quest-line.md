# The tour: the Mayor's quest, then the whole town (v2.3.3525)

(The order today is v2.3.3924's, the first section below; the older
sections say how it got there.)

The owner, a week before an exposé where reviewers give each game 20-30
minutes:

> "Right now my quest line is almost exclusively going to 4 zones to kill
> monsters and bring their remains back to mayor bro ... I'm trying to think
> of a good cross section of the game ... Mayor bro would hand off the quest
> to the next person etc. Or would it be better for each NPC to just have
> their own quests? ... I think it would be more fun if the quest line was
> more diversified ... I also think the quest dialog could be better. Like
> why is the character doing this? ... Keep the dialog witty and funny (it's
> an unserious game bro)."

## v2.3.6622 / Choose the town jobs in any order

The only fixed first step is Into the Blue. A player who goes straight from
the Mayor to Farmer Bro can finish Carrot Comeback before either the ore
or the fish. In that case Farmer Bro now points to Blacksmith Bro at the
forge. When those jobs are done he points to the Mayor as before.

Six hand-ins use the journal's `afterOf` projection for the last sentence.
The forge, the bench, the fish, both farm jobs and the race can send you to
a person standing in town or back to work you already accepted. They keep
the thanks and reward text if there is no next stop. The quest table marks
these lines with `dialogue.handoff`. This also keeps the next farm offer
from opening over the directions, independent of the words on screen.
A quest's own direct follow-up still opens. No progress, rewards, unlocks
or tracking choices change. The first hunt keeps the Mayor's surprise.

Run `node server/test/quest-lines.test.mjs` for all six orders of the
smith, Diego and the Farmer, a tracked quest and absent givers. Run
`node tools/qa/mp/run.mjs questdetour` after a build for the carrots-first
route with a local worker. The harness supplies the Mayor hand-in and
watering count. It checks the Farmer's dialogue, the worker's acceptance
and completed quest, and the gold road after the claim.

## v2.3.3924: farming before the snowmen; the dungeon says Lv 10+; Diego plainly

The owner's playtest list, 2026-11-02:

> "Instead of the snowmen quest right after completing the 2 cooked fish
> quest make them complete the farming quest first, just make it come from
> mayor bro to talk to the farmer guy to start that quest as normal. Then
> after that's done resume the snowman quest. I wanna make sure the first
> play of the game includes an experience with farming."

> "For the clear dungeon quest from mayor bro put a [lvl 10+ recommended]
> and direct players to other quests around town, starting with the
> woodworker quest."

> "Diego quest line 'open the shop' option is confusing when accepting his
> first quest, his dialog also doesn't make much sense either."

**The new order of a first play**, in plain words: the Mayor's slimes;
Blacksmith Bro's ore, then his forge; Diego's fish; **Farmer Bro's carrots**;
then the Mayor's snowmen and his two lands; then the rest of the town
(Woodworker Bro's logs and bench, Farmer Bro's Zoom Juice, Lil Bro's race,
the Beastmaster's traps). Only the carrots moved: Zoom Juice (farm_2) stays
where it was.

| # | Giver | Quest |
|---|---|---|
| 1 | Mayor Bro | Into the Blue (the slimes) |
| 2 | Blacksmith Bro | Heavy Metal (5 copper ore) |
| 3 | Blacksmith Bro | Some Assembly Required |
| 4 | Diego | Something Fishy (catch and cook 2 fish) |
| 5 | Farmer Bro | Carrot Comeback (plant and water 3 carrots) |
| 6 | Mayor Bro | Cold Reception (4 Snowman Remains) |
| 7-12 | the town | Knock on Wood, Branching Out, Zoom Juice, Race Day, Box Traps, Set and Spring |

- `tut_2` waits on `smith_1`, `fish_1` **and `farm_1`** (`after`, the
  worker's `data.js` and the game's `gameSystems.js`, mirror-audit §5a), so
  the Mayor cannot hand out the snowmen before the farm. `QUEST_TOUR` puts
  `farm_1` fifth and `tut_2` sixth on both sides; the gold road, the quest
  card's "Next:" and the Test panel's "Tour: jump to" follow it.
- The words follow the order: Diego's hand-in ends "Next, go see Farmer Bro
  at the Feed & Seed. He needs help with his crops." (he stands at the Feed &
  Seed, not on your farm), and Farmer Bro's ends "Next, go see Mayor Bro at
  the Town Hall. He has a job for you." The Mayor's first hand-in still says
  "Blacksmith Bro and Diego have work for you" (both still come first).
- **Diego, plainly** (the owner's lane G style: one friendly sentence of who
  he is, then exactly what to do): "Hi, I'm Diego! I run the General Store,
  and I'm writing a cookbook, but I've never cooked a fish. Here's a fishing
  rod and 2 pine logs. Catch 2 fish at a fishing spot, cook them on a
  campfire, and bring them to me. To light a campfire, tap a log in your
  Bag." "A fishing spot", as his steps say: the world's town has no pond.
- **No "Open the shop" on his quest line.** `game/tour.js` `questAction` gave
  any giver who keeps a shop that button on his "how's it going" line, which
  is exactly the line shown right after Accept, and his quest buys nothing
  from him (his shelf, `DIEGO_SHELF`, is empty). Every giver checked: Diego is
  the only townsperson who keeps a shop and fish_1 his only quest. The button
  now asks the quest: one whose task is buying from its giver says
  `shopBuy: true` (none does). His shop is a tap on him once his quest is in.
- **Dungeon Delver** (mayor_3) says **"[Lv 10+ recommended]"** on the quest
  and in his offer and progress lines (`GROTTO_REC_LEVEL`, now exported from
  `gameSystems.js`), and "Not level 10 yet? Do the town's quests first,
  starting with Woodworker Bro at the Woodworker." The sentence stays OFF
  his first hand-in (the owner had it removed there in v2.3.3869). The quest
  carries `recLevel: 10`, and below that level (`questWays.js waitsOnLevel`):
  - `tourOffer` suggests the tour's next step past it (the Woodworker's
    first, when the Mayor's line was rushed), so the road and the Mayor's
    "next step" lead somewhere a low level can do;
  - with another quest in hand it leads after the others
    (`levelWaitsLast`), so taking the Woodworker's logs puts the road on the
    trees, not the Grotto;
  - never once it is done (its hand-in leads) or while you track it.
- With no live players there is nothing to migrate, and no cap: the same
  kind of change as v2.3.3533. Deploy order: a new game against the old
  worker offers the snowmen only after the farm, which the old worker takes
  (harmless); a game still open from before, against the new worker, offers
  them before the farm and has the accept refused until the page reloads.
- One thing to know: `tour: false` in the live flags hides Farmer Bro, and
  with him the snowmen (they wait on his carrots), as it already hid Zoom
  Juice. The switch is an emergency lever, not a mode.

Tests: `tour` (§1 the order and the gate, §10 the snowmen refused with any
one of the three missing and taken with all three, the town after them, §11
"Tour: jump to", §12 no shop button on a quest that buys nothing),
`quest-pins`, `mirror-audit` §5a, `quest-route` §8 (a quest above your level
waits), `quest-lines` §6 (the lines say the order, Diego's plain words, the
dungeon's level, none on the first hand-in); phone: `mp-questline` (CI's
"playable") walks the new order, Diego handing on to Farmer Bro and Farmer
Bro to the Mayor; `mp-questprox` §10 finds no shop button on Diego's line.

## v2.3.3533: the snowmen after two

The owner, 2026-10-21, a week before the review: *"I value SIMPLICITY and
INTELLIGIBILITY it's far more important for me that the player understands
the game than to have precise finely tuned details."* Before this, the
Mayor's snowmen waited for the whole town: ten quests, carrots that grow for
six minutes among them. A reviewer with 20-30 minutes met the game's
showpiece monsters last, or never.

Now the snowmen wait on two quests: Blacksmith Bro's ore and Diego's fish,
whose ten cooked clownfish are the food for the fight. The rest of the town
stays open the whole time; it just comes after. The gold road suggests:

| # | Giver | Quest |
|---|---|---|
| 1 | Mayor Bro | Into the Blue (the slimes) |
| 2 | Blacksmith Bro | Heavy Metal (5 copper ore) |
| 3 | Blacksmith Bro | Some Assembly Required (forge one thing; he offers it at the hand-in) |
| 4 | Diego | Something Fishy (catch and cook 2 fish) |
| 5 | Mayor Bro | Cold Reception (4 Snowman Remains) |
| 6 | Farmer Bro | Carrot Comeback |
| 7 | Woodworker Bro | Knock on Wood |
| 8 | Woodworker Bro | Branching Out |
| 9 | Farmer Bro | Zoom Juice (the carrots grew while you worked the wood) |
| 10 | Lil Bro | Race Day |
| 11 | Beastmaster Bro | Box Traps |
| 12 | Beastmaster Bro | Set and Spring |

- `tut_2` waits on `smith_1` and `fish_1` (`after`, server `data.js` and the
  game's `gameSystems.js`, mirror-audit §5); nothing else changed when a
  quest can be taken.
- `QUEST_TOUR` is the order above on both sides (mirror-audit §5a), so the
  road and the quest card lead the Mayor, Blacksmith Bro, Diego, the Mayor,
  then the town. The Test panel's "Tour: jump to" follows it too.
- Four lines said the old order and now say the new one: the Mayor's
  first hand-in ("See Blacksmith Bro and Diego first, then come back"), his
  snowmen's offer and hand-in (no longer "the whole town's singing your
  name"; the rest of the town after), Diego's hand-in (on to the Mayor), and
  Farmer Bro's carrots (true whether or not you can cook yet).
- With no live players there is nothing to migrate. Deploy order: a new
  game against the old worker would offer the snowmen early and have the
  accept refused until the worker deploys, minutes after on a merge.

Tests: `tour` (§1 the order and the gate, §10 the snowmen refused with
either step missing and taken with both, the town still there after, §11
"Tour: jump to" in the new order), `quest-pins`, `tutorial`, `mirror-audit`
§5a; the phone check `mp-questline` (CI's "playable") walks the new order,
the road naming each next giver (187 checks). It found one thing, in the
test: with the snowmen fifth the Mayor has his next quest to offer by Lil
Bro's turn ("Welcome Home", after tut_4), and the harness's "step back, then
walk up" spot east of Lil Bro stood beside the Mayor, whose window opened and
stayed over Lil Bro's. The scenario now puts away a window that is not the
one it walked up to, and a claim that fails says what was on screen.

The tables below are the tour as v2.3.3525 shipped it.

## The call: the Mayor first, then the whole town

The first cut handed one line from giver to giver. Then the owner:

> "Maybe mayor bro is the only quest available for the first quest then
> after completing that other NPCs begin having quest icons appear above
> their head"

So **the Mayor's slimes are the only quest a new player is offered**, and
once they are handed in **six townsfolk offer their quests at once**, each
wearing the gold "!" over his head, on the minimap and on the world map. Each
giver's second step follows his first. The Mayor's snowmen, the finale, wait
until the whole town is done. The gold road still suggests one giver at a
time, in the order below, so a reviewer who just follows it sees everything;
one who wanders can take any of them.

| # | Giver | Quest | What you do | You get |
|---|---|---|---|---|
| 1 | Mayor Bro | Into the Blue | 4 Slime Remains from the Earth Forest (the exploding blue slimes, first: "they almost always get a good reaction") | sword + shield on accept; bow + staff, 25 gold |
| 2 | Farmer Bro | Carrot Comeback | plant and water 3 carrots on your farm | 3 carrot seeds + 3 compost on accept; 40 gold |
| 3 | Blacksmith Bro | Heavy Metal | 5 copper ore (the rocks just outside town) | pickaxe on accept; **5 copper bars**, 20 gold |
| 4 | Blacksmith Bro | Some Assembly Required | forge one thing from the bars: a greatsword, a chest plate or greaves ("your choice"; the forge makes greatswords only since v2.3.3524) | 60 gold |
| 5 | Woodworker Bro | Knock on Wood | 5 pine logs | axe on accept; **5 hardened pine**, 20 gold |
| 6 | Woodworker Bro | Branching Out | make a bow or a staff at his bench, then swap him a pine one | your pine bow or staff **becomes softwood**, 60 gold |
| 7 | Diego | Something Fishy | catch and cook 2 fish | fishing rod on accept; **10 cooked clownfish**, 40 gold |
| 8 | Farmer Bro | Zoom Juice | pick 3 carrots, cook Zoom Juice at the Cookhouse | 60 gold (and the juice) |
| 9 | Lil Bro | Race Day | beat Lil Bro round the town square | 50 gold |
| 10 | Beastmaster Bro | Box Traps | make 3 box traps at the Woodworker | 3 pine logs on accept; 2 traps, 40 gold |
| 11 | Beastmaster Bro | Set and Spring | spring 3 traps on monsters | 5 traps, 100 gold |
| 12 | Mayor Bro | Cold Reception | 4 Snowman Remains from Frost Ridge (the burrowing snowmen, the finale) | 200 gold, 50 XP |

When each can be taken:

- 1 first and alone.
- 2, 3, 5, 7, 9 and 10 the moment 1 is handed in, all at once.
- 4 after 3, 6 after 5, 11 after 10 (each giver's own next step).
- 8 (Zoom Juice) after 2 **and** 7: Diego's fish is where you learn to cook,
  and by then the carrots have grown (about six minutes, watered).
- 12 after 4, 6, 7, 8, 9 and 11: the whole town.

Diego hands over two pine logs with his rod, for the cooking fire: the town
opens all at once, so the Woodworker's axe may not be yours yet.

Then the Mayor's Wind Dunes and Flame Fields (tut_3, tut_4) and the
Beastmaster's Trapping 6 and first pet (beast_3, beast_4).

The Mayor's old "Learn a Trade" and "Rock Bottom" (fish for a pickaxe, ore for
a torso) are **retired**: their errands and tools belong to the men whose
trades they are now. A save that already holds one keeps it and can hand it in.

### The story (why everyone wants these things)

Slimes are exploding near town. The Mayor wants proof for the insurance guy,
and warns you they explode only AFTER you have met one (the owner's own joke,
kept). A slime blew up Farmer Bro's carrots. Blacksmith Bro hurt his back
lifting a sandwich ("Officially it takes 25 ore. Unofficially, I like you").
Woodworker Bro collects pine bows ("It's a whole wall. Don't make it weird").
Diego is writing a cookbook and has never cooked a fish, and his clownfish
won't stop telling jokes. Lil Bro beat Farmer Bro's scarecrow in a race. The
Beastmaster says pets are caught with boxes, not by running. And the snowmen
have learned to burrow toward the Mayor's office. Every line is in
`src/data/gameSystems.js` QUEST_CHAINS (the `dialogue` of each quest).

## How it works

- **The worker decides.** `server/src/data.js` QUEST_REWARDS has every step:
  its objective, its pay, `after` (the quest, or the list of quests, that
  must all be handed in before this one can be taken: `_questBarred` on the
  worker, `getNpcQuest` and `questAfterMet` on the phone) and `next` (only
  within a giver's own line: a `next` opens its step at once, past any
  `after`, so it never crosses to another giver). `QUEST_TOUR` is the order
  the road suggests. The phone's QUEST_CHAINS and QUEST_TOUR mirror it
  (mirror-audit checks `after`, the retired list, the trade and the order).
- **New objective types** the worker counts (quests.js `QUEST_COUNTED`):
  `farm` (beds worked, by act: farm.js), `craft` (a piece made at the forge
  or the bench: gear.js, armorforge.js), `cook` (a dish by what it makes:
  cooking.js) and `race` (race.js).
- **The swap** (wood_2's `trade`): at the hand-in the worker takes one pine
  bow or staff (the one you pick on the claim window; the one in your hands
  before one in the bag) and remakes it in softwood, its grade, gems and
  hardening kept (quests.js `_questTradePick`, `_questTradeApply`).
- **The road** (src/game/questRoute.js): with no quest in hand it leads to
  the giver of the first step of QUEST_TOUR he offers now (`tourOffer`);
  during the race, to the next flag; otherwise each step's WAY (main's
  v2.3.3522, src/game/questWays.js, merged in at v2.3.3525): the farm steps
  to the Feed & Seed's door (its Visit Your Farm), Zoom Juice to the
  Cookhouse's, the forging to the forge's, the bow or staff to the bench's,
  the race to Lil Bro (`way: 'giver'`, added for it), the ore, logs and fish
  to their nearest resource. A giver's "how's it going" line still has a
  button that opens his building (game/tour.js `opens`).
  server/test/quest-route.test.mjs §3g holds every one.
- **The pinned quest card** says "Next: <quest>" and who to talk to, where,
  when no quest is in hand, and "+5 more: look for a gold ! on your map" when
  others have work too (BroTown.jsx, `tourOffer`'s `more`).

### The quest pins on the maps

The owner: "Make the quest icons appear on the minimap and map too". The pin
over a townsperson's head (his `_questMarker`: a gold "!" to take, the grey
"?" waiting on you, the green check to hand in, in the owner's own pictures)
is drawn on the Wheel's minimap for everyone the box shows (and, smaller, on
the box's edge toward anyone just off it: from where you arrive the box holds
about half the town), and on the world
map at every zoom, bigger and named once the town's buildings are, with "has
a quest" in the key (`src/game/questPins.js`, `wheelMinimap.js`,
`WorldMapOverlay.jsx`). One source, the head's own mark, so a map never
disagrees with the head. The minimap's pictures are the heads' (loaded on
the loading screen); the world map loads its copies as it opens and lets go
of them as it closes, as a window does.

### The gear the tour hands out

- **Copper swords at Smithing 1** (iron 5, black steel 10): the levels the
  armour forge already asked for the same bars. And the forge now asks what
  WEARING the piece asks (gear.js), so a new player can make the copper sword
  their bars are for (it used to need Melee 5 to make and nothing to wear).
- **Bows and staffs are made from hardened wood**: five of their tier's
  hardened wood (the owner: "Bows/staffs should require 5 hard wood before
  making them (5 logs in that tier make 1 hard wood). It should mirror the
  cost of making armor"); each at the Woodworking level its hardened wood is
  made at (1 / 5 / 10 / 15 / 20); the woods past maple keep their logs.
- **So the metal side mirrors it: five bars** for a sword, a greatsword, a
  torso or greaves (four since v2.3.3141). 25 ore or 25 logs a piece, and
  the tour's five bars and five hardened pine make exactly one each. The XP
  moves with the bars (200 / 300 / 400 a bar: 1,000 / 1,500 / 2,000 a piece;
  a bow or staff 1,000 to 3,000). Salvage still gives two bars back (half,
  rounded down, so a forge and a salvage never pay).
- **Softwood is free to wear** at any level, like iron: the owner's "the tier
  after pine should still be wearable at lvl 1 magic/staff and lvl 1 bow but
  the gate to create those items is lvl 5 woodworking".
- `caps.tourgear` tells the phone's forge and bench windows the new rules.

### Zoom Juice

Recipe row 9 at the Cookhouse: 3 carrots, Cooking 1, makes `zoomJuice`, a
bottle drunk from the bag: run 25% faster for 5 minutes (data.js SHOP_ITEMS
`zoomJuice`: spdBuff x1.25, 300 s; the worker's move bound widens by as
much). Never sold.

### Lil Bro's race

A lap of the Town Hall's square: four corner flags and back to Lil Bro's
spot. The worker owns it (`server/src/race.js`): `race_start` answers with
the course and a 3-second countdown; every move it accepts is tested against
the next flag along the step (no hopping over one); a lap begun away from the
line is a false start; finishing before Lil Bro's time is a win and counts
for race_1. Lil Bro runs 165 px a second (a walk is 150, a sprint 200, Zoom
Juice walking 187): walking you lose by about 1.6 s, sprinting or with the
juice you win (tour.test.mjs §1 works it out on the real course).

The phone (`src/game/race.js`, `ui/mobile/RaceHud.jsx`,
`rendering/raceFlags.js`) holds you on the line through the countdown, runs
Lil Bro along the worker's path at the worker's speed (his four straight walk
strips load with the Wheel's cast, about 1 MB), draws the flags (gold next,
green touched, a chequered finish) and the countdown, the clock and the
result card with "Race again".

### The two new townsfolk

**Woodworker Bro** (west of the Woodworker's steps) and **Farmer Bro** (by
the Feed & Seed) stand in the Wheel's BroTown against a worker that says
`caps.tour`, each the keeper of his building (his quests done, talking to him
opens it). Their pictures are stand-ins made by
`tools/make_tour_townsfolk.py` from art the game already has, until the
owner's own (docs/ART-WISHLIST.md has the prompts). Blacksmith Bro and Diego
now give quests too; walking past them to their doors does not stop you with
"how's it going" (`quietProgress`).

### "Remains", not "remnants"

Everywhere a player reads it: the quests, the bag, the trade window, the
market, the codex, the mail (`src/data/remains.js`, one table). The item keys
(`slime-remnants`...) stay, as they are in every saved bag.

## Switches and levers

- `tour: false` in the live flags hides the two new townsfolk (the quests
  stay the worker's); `race: false` hides the Race! button and starts no race.
- Test panel: **Tour: jump to** puts your character at any step (the steps
  before it handed in, no rewards paid) -- for rehearsing a step
  (`/dev/tour {at}`). `/dev/questcount {quest, n}` sets a counted step's
  count (the phone scenario uses it).

## Tests

- `tour` suite (server): the table (the Mayor alone, then six at once, the
  finale on the whole town, no `next` past an `after`), the order, every
  step through its real handler, the swap, softwood, five bars and five
  hardened wood, Zoom Juice, every race rule, the levers.
- `quest-pins` suite: the phone's side -- who offers what at each point
  (getNpcQuest), `questAfterMet`, and the pins.
- `mirror-audit`: the two tables agree on `after` (lists too), the trade,
  the retired quests, and QUEST_TOUR.
- `test-world-core`: the two new townsfolk's spots and keepers; the race
  starts at Lil Bro's spot and its flags and his line are clear of every
  building and prop.
- `mp-questline` (CI's "playable"): the whole tour on a phone, giver to giver,
  through the real dialogues, the road and the card checked at every hand-off;
  after the Mayor's first quest, the six pins over heads, on the minimap and
  on the world map, and the card's "+5 more".
- `mp-race`: the race on a phone, a win and a false start.

## Not done

- The stand-in pictures of Woodworker Bro and Farmer Bro (the owner's own
  pictures replace them).
- A race against a "clone of you": Lil Bro races instead (an NPC with walk
  strips already, where a clone would be a fake player every system reading
  players must ignore).
