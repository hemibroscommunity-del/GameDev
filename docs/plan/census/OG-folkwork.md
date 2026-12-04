# OG part 35: the townsfolk's work against what is drawn beside them (v2.3.6955)

The owner, 2026-12-02: *"the tasks NPCs currently do don't match. Fishing in
the ground. Hammering an anvil in thin air. Stuff like that."*

The look-over: every work stop of every day (`src/game/townsfolkWalk.js`
`FOLK_DAYS`) in the LIVE world's BroTown (the long Wheel), what is drawn
within reach of the tool (the baked water, the placed objects with a
picture, the ground), and the picture of each on an upright phone
(`mp-folkwork` part 9; the card TF pictures, `docs/specs/townsfolk-work/`).
Every work pose is drawn FACING SOUTH (you), so a thing on a building's porch
is BEHIND him.

| Who | Pose at the stop | What is beside him (live Wheel) | Wrong? | Mend |
| --- | --- | --- | --- | --- |
| Old Man Reel | fish (cast) | the river 224 px west-north-west of his spot; his line fell on dry yard | **yes**: "fishing in the ground" | (a) his cast moved to the river's bank (-126, -176 from his spot), his line in the water; his spot stays a stop of his loop |
| Blacksmith Bro | mine (the swing), twice | the forge's anvil is drawn on its PORCH, behind him; in front of him only street | **yes**: "hammering an anvil in thin air" | (c) he stands at his forge; the art is the owner's list |
| Chef Blaze | cook (the pan) | the Cookhouse's oven is on its porch, behind him; nothing burns in front | **yes**: a pan over bare ground | (b) the pickup at his counter (card TF PR 1's); a fire is the owner's list |
| Woodworker Bro | chop (the axe falls west) | the Woodworker's chopping stump is on its porch, behind him; nothing to his west | **yes**: an axe at nothing | (b) the pickup (a plank off the pile on his porch, PR 1's) |
| Farmer Bro | kneel, hoe, water | the yard's bare dirt (`town-yard`) by the Feed & Seed | no: dirt under the hoe and the can | kept |
| Diego, Sterling, Glint, Postmaster Pete, Deed Dave, Benny, Gavel Greg | pickup | anything: a crouch and a lift, empty hands | no | kept |
| everyone else | none (walk, stand) | | no | kept |

The rule now: `src/game/folkWorkPlaces.js` names what each pose needs where
its tool lands; `tools/world/test-world-core.mjs` asks it of every work stop
on the live Wheel, `server/test/townsfolk-walk.test.mjs` §2l holds every
pose to a row.

The short Wheel (the previews `?bigtown`, `?plaintown`, `?placing=2`) has the
river 240 px further west of the town: there Old Man Reel's new stop is on
the commons' grass with no water beside it. The previews are not the world.

Found on the way, not this card's: **Diego** walks to his pickup stop by the
General Store and is drawn STANDING there (his figure never plays the
pickup; his day and drawing are unchanged here, so the same on main). He
stands at a stop, which matches nothing wrong; `mp-folkwork` part 9 reads it
as known.

**Settled v2.3.7107 (card OG, 2026-12-04):** on main he plays the pickup at
that stop (3 of 3 runs of part 9: the crouch and the lift, in pictures). The
old miss is not reproduced; the likeliest cause is the day's own rule: Diego
gives a quest, and a giver stops and faces you within `FOLK_GIVER_NEAR`
(200 px), as anyone does within `FOLK_TALK_NEAR` (300 px) while a window of
yours is up (a walk past his door opens his shop). Part 9 now passes a
townsperson standing at a work stop only for those reasons, read live
(`__btFolkWalk` gives `talking`); any other standing is red.

## Art the owner could supply (nothing drawn for these now)

1. **An anvil in front of the blacksmith** (or the blacksmith hammering
   facing north, at the forge's porch anvil). Today the player's own
   smithing draws `fx/smith-anvil` under the same swing: drawing it under
   Blacksmith Bro too is a rendering change (and his tool would still be a
   pickaxe, not a hammer).
2. **A cookfire or stove in front of Chef Blaze** (the Cookhouse's oven is
   drawn on its porch, behind him). The player's firemaking strip exists but
   glows and is 384 x 512 a frame (card TF left it for the owner).
3. **A chopping block or log beside Woodworker Bro** (his porch's stump is
   behind him).
