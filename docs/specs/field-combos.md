# Regional monster attacks

The Worker picks a signature from the monster's stable spawn ID, home and the target's active quest. The ordinary combo slot becomes available on the second stretch of each land (level 6). Within 145 px, a ready monster can spend that slot on a signature. Its other family moves, rewards and tier scaling are unchanged.

The opening stretch stays familiar. Blue Slime (M000) keeps its spit and death burst. Named quest targets and unturned starter slimes keep their original moves, as do bosses. Monster pictures have a separate client switch. The authoritative attack and its ground warning work with either visual style.

## Reading the warning

The Worker sends one existing monster_ability combo event, including its facing and a list of one to three impact times. Ground marks show the full sequence. Brighter shapes fill toward the next strike, dim shapes wait their turn, and spent shapes disappear. A wind-up uses the same compass heading on every screen. No client can choose a target or write damage.

| Region | Creature | First warning | Attack and escape |
| --- | --- | --- | --- |
| Forest | Acorn Guard | 850 ms | Leave the shield lane and hit from behind the guarded front. |
| Forest | Seed Stinger | 950 ms | Three seeds land 320 ms apart. Move to a spent patch. |
| Forest | Orchid Reaper | 900 ms | Two diagonal cuts cross. Hold the wedge between them. |
| Forest | Hollow Elder | 1200 ms | Escape the open end of the root cage before the centre lands. |
| Fire | Kiln Beetle | 900 ms | Stand between the vents. Its back hardens during the warning. |
| Fire | Cinder Newt | 800 ms | Step inside the hook as the heat travels back along its tail. |
| Fire | Basalt Ram | 1050 ms | A straight hit banks into an angled lane. Step to the opposite side. |
| Fire | Fire Goblin | 1150 ms | Move past a shoulder before the short strip widens into a blast. |
| Frost | Rime Owl | 900 ms | Hold the seam between two quill rows. |
| Frost | Snowman | 950 ms | Cross the two rows of ice and clear the circle before it bursts. |
| Frost | Bell Yak | 1100 ms | Move inside the two expanding rings. |
| Frost | Mirror Fox | 1000 ms | Avoid one print and then the reflected print behind the fox. |
| Desert | Gale Fennec | 800 ms | Cross the angled return lane. |
| Desert | Gale Serpent | 950 ms | Stand in the gap between the two middle gusts, away from the tip. |
| Desert | Dust Devil | 850 ms | The gust hits only the first player in its path. Block for a friend. |
| Desert | Pilot Vulture | 1100 ms | Leave the wedge and its delayed landing circle. |
| Hollows | Drill Mole | 1000 ms | Walk out of the eruption at your previous position. |
| Hollows | Temple Tortoise | 1200 ms | Cross an edge of the square footprint. |
| Hollows | Amethyst Bat | 900 ms | Remain beside the strip through the echo. |
| Hollows | Rock Golem | 1050 ms | Dodge the fists and step off the line between them before the ground splits. |
| Storm | Volt Hare | 850 ms | Wait outside the zigzag and follow its spent segments. |
| Storm | Storm Eye | 1100 ms | Leave the centre after lightning strikes the two flanks. |
| Storm | Arc Eel | 1000 ms | Step inside the conductive ring. |
| Storm | Thunderbird | 1200 ms | Step behind each bolt as the lightning sweeps through a quarter turn. |
| Sea | Skiff Hermit | 1000 ms | Cross the broadside strip and attack from the front or rear. |
| Sea | Volley Puffer | 900 ms | Step from a diagonal into a spent straight ray. |
| Sea | Cannon Claw | 950 ms | Clear the barrel and the delayed burst at its end. |
| Sea | Riptide Octopus | 1200 ms | Stand inside the ring, then slip between the crossing arms. |
| Mire | Blister Toad | 950 ms | Step past the first glob before the other cheek fires. |
| Mire | Lantern Moth | 1000 ms | Back away from the two joined lobes. |
| Mire | Glass Snail | 1150 ms | Follow the clean side of its spiral and hit after its shell opens. |
| Mire | Pitcher Maw | 1050 ms | Retreat to the dry side of the two pads. |

## Resolution and compatibility

The Worker stores the fixed origin and the same rounded circles, annuli and strips the client receives. It measures player positions again at each strike and calls the combo hit path at most once per player per beat. A single strike uses 1.3 times one combo blow. Two strikes use 0.9 each and three use 0.6 each. The ordinary hit cap, roll, safe area, harvest shield, cover, stamina cost and parry still apply. A parry or stun breaks the remainder. No new persistent state, client requests or reward writes.

An ice-blue rim shows the protected side of each of the four shell guards. The protection lasts until the first impact. The Worker compares the attacker's position with those same arcs before applying elemental and fracture calculations. The special attacks use stationary footprints, including the ram's bank and the hare's zigzag. They introduce no forced movement or temporary obstacles.

Old clients see an enclosing ring on the existing combo event. Older Workers keep the original combo warnings on new clients. The existing monstermoves and monstercombo flags control all combos. Set fieldmoves to false to drop the new variants and keep generic combos. A switch thrown in flight cancels damage.

Verify with the field-combos, field-facing, monster-moves and hit-door suites in server/test.

### Field art and warnings (v2.3.7438)

Gale Serpent, Thunderbird and Riptide Octopus have their own painted directions and attacks. To repack one species, run `node tools/art/elemental-poses.mjs M024 Thunderbird.png` with its six-by-six source. The five directional rows run from south to north through east. West uses their reflections. The last row ends in the remains. The tool writes the directional pages and the matching portrait. Stage the new and retired files, refresh the asset inventory with `node tools/assets/shipped.mjs --write` and run `node tools/art/check-painted-world.mjs`.

A released volley leaves landing circles for the duration of its flight. Bash, death and a teammate's parry stop pending attack marks. A ball in flight and a death fuse keep their own deadlines. Each strike's effect uses the impact point the Worker sent. These changes leave damage and collision on the Worker.

## First encounters

Across the seven non-starter lands, the 28 ordinary first-stretch
encounters introduce one damaging part of the same signature move as
the later version. The warning lasts at least 1.15 seconds. One impact
uses 80% of a normal blow with a 7.2-second cooldown. Aimed patterns
can start at 210 pixels and other patterns at 145. Before the first Frost quest is turned in, snowmen keep their snowballs and burrowing. The first meadow,
bosses, named quest encounters and their scripted moves keep their
original behavior. The painted and classic renderers share the warning
geometry, target and timing. A late packet cannot add a second hit.

## Rejoining during a signature (v2.3.6210)

`state_sync.fieldWarnings` is an optional list for the joining socket only.
Each record has the caster ID, original heading, fixed origin and radius,
all beat times and footprints, any still-active guard, elapsed milliseconds
at the next scheduled deadline's pace, and the worker's send timestamp.
Only the monsters in this join snapshot are eligible. No target positions,
new client requests or stored state are involved.

The client replaces its field marks, leaving other warnings alone. It
validates the original sequence, backdates the marker and the creature's
pose, and skips spent beats. A sampled worker clock accounts for extra
network delay. A cold client uses the elapsed time at send until it has
a clock estimate. Empty means no pending fields. Absent retains the
previous behavior for old workers. Old clients ignore this extra list.
There is no replay of a sound, release or hit. The room still resolves
each strike at its original deadline.

Run `node server/test/field-rejoin.test.mjs` for both protocol versions,
the mixed-quest Bell Yak rejoin and the timing matrix.
