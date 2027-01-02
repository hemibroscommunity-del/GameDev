# Card ART: the owner's art upgrade (2026-12-02)

**The ask, the owner, about 19:33 UTC 2026-12-02:** *"I wanted the players to
look like high definition characters in pixel art inspired style ... I'm
wanting this game to reach its full potential. Upgrading the graphics
(especially ground swatches because they're not high resolution and they're
the wrong perspective (top down instead of 3/4 view and some of them included
props like boulders that look bad standing beside them)."*

**Tags:** 7080 to 7099, one a PR, in order; a second block, 7160 to 7179,
since v2.3.7160 (the first is spent).
**Read:** `CLAUDE.md` (the art law); `docs/WORLD-BIBLE.md` part 6;
`public/tools/style/bible.js`; `docs/WORLD-MAP-PIPELINE.md`.
**Not yours without asking the orchestrator:** a ground picture, the plan,
the object catalog or the placing (each re-bakes both Wheels and deploys the
worker); the owner makes the art itself in ChatGPT from the studios' prompts.

## Part 1 (tag 7080): the ground audit

Every picture in `public/world/ground/` looked at and judged, keep or make
again: `docs/plan/census/ART-grounds.md` (the table, the totals, the flags)
and the owner's page `/tools/ground/audit.html` (linked from the Ground
Studio). Docs and a tool page only: the fast lane.

## Part 2 (tag 7081): the bro proof

The owner, asked "a proof first, or regenerate everything?": *"Proof first"*.
The page `/tools/bro-proof/` shows the bro standing and facing the camera on
the BroTown Commons grass, at his size in play and up close: (A) today, (B1,
B2) today's sprite cleaned by `tools/art/bro-proof.py`, (C) HD pixel and (D)
painted, made by the owner in ChatGPT from the page's prompts (the style key
the only picture attached) and chosen from their photos. Nothing in the game
changes; notes `docs/plan/census/ART-proof.md`. A tool page, a script and
docs only: the fast lane.

## Part 3 (tags 7082 and 7086): the ground prompts mended before the remake

7082 (the fast lane): a ground's prompt says its stone lies flat with no side
walls and no longer invites outlines of standing things (`GROUND_STYLE` in
`bible.js`; objects and water word for word as before); the dormant
edge-piece words; the railway bed's brief; the audit's verdicts on the
Ground Studio's cards and each picture's prompt, with Copy, on the audit
page; 64 against 256 colours a ground measured (256: about +9 to +15 MB on
the graphics chip, so unchanged, a question for the owner). 7086 (the
gatekeeper's, its own PR): the ten plan briefs that asked for standing
things reworded, both Wheels re-baked (`placed.js`'s hashes only). Notes:
`docs/plan/census/ART-prompts.md`.

## Part 4 (tag 7084): the one-pose remake test

The owner, after part 2's page: the bro as he is today looks best; could
his exact sheets be remade as HD pixel art or painted, "and it would need to
work with recoloring and the trait picker"?  Offered a one-pose test:
*"Test"*.  The page `/tools/bro-test/` (linked from the bro proof) hands over
`stand-south.png` itself (and the same 4x on magenta to attach), two prompts
that remake HIM from his own picture, takes ChatGPT's result back and judges
it at once against the game's own numbers, today's bro as the control: (a)
the head box (derive_body_anchors.py's, ported), the feet and the outline;
(b) the game's own recolour (bodyRecolor.js and its imports copied byte for
byte by `tools/art/bro-test-sync.mjs`) finding skin, trousers, boots and the
eyes as on today's; (c) a hair, a hat and the monkey's face at the game's
anchor points.  Nothing in the game changes; notes
`docs/plan/census/ART-brotest.md`.  The fast lane.

## Part 5 (tag 7085): a ground's A and B on one shared palette

The owner, 21:38 UTC, asked how many colours the remade grounds keep:
*"Shared 128"*. Measured first with the game's composer on 300 pieces of
the live Wheel: at a shared 128, 261 of 300 pieces fit in 256 colours (297
today), about +1.7 MB standing and +2.9 MB on the move; shown that, with 96
(286 of 300, +0.6 / +1.0 MB) and 80 (free), the owner, about 22:40 UTC:
*"Ok do 96"*. The Ground Studio now cuts a ground's A and B, saved from now
on, to ONE palette of 96 (`process.js` `pairPalette`,
`PIXEL.groundPairColours`); a version not made again keeps its colours
exactly, and every picture saved before is cut as it always was. Studio, a
node pin and docs only: the fast lane. Notes:
`docs/plan/census/ART-shared128.md`; the measure
`tools/art/ground-pair-measure.mjs`; the picture
`docs/shots/ground-shared96-before-after.png`.

## Part 6 (tag 7088): the run frames page

The owner, about 23:00 UTC: *"I still want to redo some of the run frames
since some of them are blurry (it came extracted from a grok imagine
video)"*; offered a page for it, at 23:06: *"Build it"*.  `/tools/run-frames/`
(its own folder: the bro test page is part 4's and moving) shows every frame
of his run (the game's jog: 121 frames, five sheets of 128 px cells; west,
northwest and southeast are east, northeast and southwest flipped) large and
sharp by facing; a tap marks a blurry one; a frame opens beside its
neighbours and plays in the run, slowly, in armour or not.  For a frame: its
picture 8x on magenta, two prompts (HD pixel art first: it keeps him as
today; painted is not decided) that ask for the same frame made sharp and
nothing else; the remake taken back, brought to 128 keeping hard pixels,
judged with part 4's checks (copied: `judge.js`; the neck's tie mended
against today's neck) at the frame's own eye boxes and crown, held to
today's outline (part 4's painted-bro rule), its colours locked role by
role to the ones today's run sheet uses (the remake plan's part 9), shown in the steel set fitted
to that frame and inside his run.  "Download for the game" gives one JSON file; a session lays it in with
`tools/art/runframes-layin.mjs` (only the remade cells, their -legs and
-head layers carried over, stale .webp twins removed, the bakes named;
`tools/guards/runframes.test.mjs` pins every other pixel).  Nothing in the
game changes in this part: the fast lane.  Notes:
`docs/plan/census/ART-runframes.md`.

## Part 8 (tag 7095): does a ground picture take the game's light?

The owner's first painted meadow read flat in the game (part 7: *"Fine but
still looks flat"*); `docs/ART-REMAKE-PLAN.md` 11c job 4. The Ground Studio
now says, on each picture made in it, its light and dark, the share of it
that takes a step of the game's light (LIT's own gate), and "takes the light"
or "too flat: ask again" (under 0.08 or 20%), and notes a grain that runs
sideways or diagonally (`public/tools/style/groundMeasure.js`; the files:
`tools/art/ground-measure.mjs`; the suite `ground-measure`). Studio, a tool
and a suite: nothing in the game changes. Notes:
`docs/plan/census/ART-groundmeasure.md`.

## Part 9 (tag 7093): a ground's second version, from its first

The owner, 2026-12-03, asked whether a script may make each ground's second
version: *"Go recommended"* (`docs/ART-REMAKE-PLAN.md` 7b, 11c job 6). The
Ground Studio's "Make B from A" makes B from A's seamless tile mirrored left
to right and shifted with a wrap (`style/process.js secondVersionPixels`):
as seamless as A (every pair of neighbouring pixels kept), no colour added,
never flipped top to bottom (a lit top stays on top). Made again when A is
replaced, and from A on a reload's remake or a restore; a painted B replaces
it with Add picture. Studio, a suite (`ground-second`) and a browser check:
nothing in the game changes. Notes: `docs/plan/census/ART-secondversion.md`.

## Part 10 (tag 7094): the art law says paint

The owner, 06:19 UTC 2026-12-03: *"Change now"* (the whole world becomes
painted). The words only (`docs/ART-REMAKE-PLAN.md` 11c jobs 1 and 2):
CLAUDE.md part 2's art law, WORLD-BIBLE §6 (renamed "BroTown painted"; the
decision, and what it changes in rules 1, 2, 5 and 11, above the HD pixel
rules kept for their reasons), and `bible.js`'s painted ground words
(`PAINTED_GROUND_STYLE` and its quiet and key lines), which the Ground
Studio's ground prompts now carry: six of BroTown's seven exactly as
`docs/plan/census/ART-first-evening.md` has them, and the meadow as
`ART-brotown-evenings.md` has it, the trial's lessons in it (the Studio's
own line for that ground, never the plan's brief; the suite
`ground-prompts`). The water, objects and buildings keep their HD words
until they are remade. The sizes do not change. Nothing in the game changes.

## Part 11 (tag 7096): the forge stall's place in the stall town, ready for his picture

The owner, about 23:05 UTC 2026-12-03: *"Instead of recreating Brotown I
would rather start blank slate and do more of a marker or stall style for
most of the vendors"*; the proof first (`docs/ART-REMAKE-PLAN.md` 13f,
`docs/plan/census/ART-forge-stall.md`). In the stall-town preview
(`?stalltown`, card STL) a keeper may have his own stall picture
(`src/game/stallTown.js STALL_ART`): Blacksmith Bro's forge, 160 game px
wide, with its banner hung under the awning's beam as cloth (the materials
table's matter, read once) that sways in the gusts that sway the trees
(`rendering/stallArt.js`; `?stallsway=0` holds it still). Stand-ins until
his picture (`tools/art/forge-stall-standin.py`); his picture in by
`tools/art/forge-stall.mjs` at the same paths. Blacksmith Bro and Gavel Greg
change places so the forge stands in a row clear of the top bar. The gust
fronts moved verbatim to `game/timeOfDay.js` (worldLife exports them still).
Nothing live changes, nothing is re-baked. Notes:
`docs/plan/census/ART-forgestall.md`.

## Part 12 (tag 7162): the grass line in every grassy ground's prompt

The meadow's two grass sentences (the trial's lessons 1 and 2: a clear
step of tone between a clump and its gap; blades every which way, no lean),
true of any grass, are the Ground Studio's line for every grassy ground:
`ember-1`, `verdant-1`, `mist-1`, `sky-1`, `tidal-1`, `frost-1` and the
alpine border (`border-frost-verdant`); not the town's yards (packed earth,
its subject the earth). The deliberation's pages ask for the same words
(the Flame Fields' `ember-1`). `public/tools/ground/prompts.js`
`GRASS_LINE`, the suite `ground-prompts` §5. Studio words only.

## Part 13 (tag 7163): the five who keep no building stand free in the stall town

The owner's split (`docs/ART-REMAKE-PLAN.md` 13b, decided about 00:33 UTC
2026-12-04): four buildings (Town Hall, Tavern, Bank, Hotel), two big tents
(Guild Hall, Gambling Den), ten stalls (Blacksmith, Woodworker, Gem Works,
Cookhouse, Feed & Seed, General Store, Auction House, Post Office, Land
Office, Sheriff); the five who keep no building (Beastmaster Bro, Lil Bro,
Bean, Tourist Terry, Old Man Reel) stand in the square with no stall. In
the stall-town preview (`?stalltown`) those five now keep their places and
lose the stall behind them (`src/data/stallTownRows.js STALL_FREE`,
`src/game/stallTown.js hasStall`, `stallTownPage.js folkHasStall`): 15
stalls and the Mayor. Half of 13e item 2; the buildings and tents at the
square's edge are the other half. Suites: `stall-town` §1 and §6;
`mp-stalltown` check 1 counts 15.

## Part 14 (tag 7164): the four buildings and two tents at the market's edge

The other half of 13e item 2, in the stall-town preview (`?stalltown`), on
the page only: no plot in `plan.js`, so nothing re-bakes and the worker does
not change (the orchestrator's LOOK, part 72). `src/data/stallTownRows.js
STALL_EDGE`: the Town Hall north of the market behind the Mayor (he stays in
the square's middle, his first quest); the Guild Hall (tent) and the Bank
west; the Tavern (the Saloon's plot), the Gambling Den (tent) and the Hotel
east. Each is drawn behind its keeper as a stall is (`stallTown.js
STALL_ART`, built from the table), from TODAY's building pictures, the
Wheel's object sheets, as stand-ins until he paints the four and the two
tents; read as colour numbers where the renderer draws so (`stall=1` in
`paletteLoad.js`, the farm's road), at the page's version (`assetUrl`).
Their keepers leave the rows for the buildings' doors: the rows hold ten
stalls and the five free. Suites: `stall-town` §1, §2, §6 and §7 (the split,
the sheets' frames and widths, no picture over another or over the market);
`mp-stalltown` check 1 counts 16 pictures, 2c the six loaded behind the
loading screen and the Town Hall drawn; its measurement stands at the
square's middle (from the Mayor). Shot: `docs/shots/art-stalltown-edge.webp`.

Status (04:45 UTC 2026-12-04, stopped at the owner's word, usage limit): built and pushed as draft #2625 on `claude/art-marketedge`, precheck OK, stall-town 27/27, mp-stalltown 12/12, test-world-core --check: no re-bake (its 3 failures are main's too); next: its CI, then READY to the orchestrator.

## Next parts (not started)

The owner makes the ground again from the audit; a session lays the zip in
and re-bakes both Wheels. The flags in the census (briefs that ask for
standing things, 256 colours a ground) are each a question for the owner
first.

## The remake plan (tag 7089)

The owner, 23:36 UTC 2026-12-02: *"I want your thoughts on regenerating the
art with digital painting, recoloring, and mobile performance in mind
(particularly memory)"*. A plan only, no game code: `docs/ART-REMAKE-PLAN.md`
(the look in prompt words, recolour by grey parts, memory by kind and phase,
the order and its proofs, the risks; what is the same whichever look wins).

## After the decision (tag 7091)

The owner, 06:19 UTC 2026-12-03, on his painted meadow in the game (part 7's
trial): *"Change now"*: the whole world becomes painted. Docs only:
`docs/ART-REMAKE-PLAN.md` part 11 (what the trial measured, the order he
makes the world in, the builder's jobs before a painted ground lands for
good, the open questions in order) and its ground words corrected by the
trial's lesson (strong light and dark at the small scale, even at the large);
BroTown's seven ground prompts whole in `docs/plan/census/ART-first-evening.md`.
Since, the owner to the plan's session: a script makes each ground's second
version (*"Go recommended"*); and the game gets a materials table, one rule a
material for how a thing moves, takes the light and takes colour (*"Build"*):
the builder's brief is the plan's part 12 (it needs a card of its own).

## BroTown's buildings, props and tufts, prompts whole (tag 7092)

The owner, 22:27 UTC 2026-12-03: *"I don't want to have you idle"*. Docs
only: `docs/plan/census/ART-brotown-evenings.md`, evenings two to five of the
painted world: the 16 buildings and the 2 sheets of town props (the Object
Studio's own prompts with the style paragraph and the key's line told the
painted way), the grass tufts' sheet in the form `grassTufts.js` takes, and
the meadow's prompt checked against the trial's four lessons.

## BroTown as a market: the first stall (tag 7097)

The owner, about 23:05 UTC 2026-12-03: *"Instead of recreating Brotown I
would rather start blank slate and do more of a marker or stall style for
most of the vendors."* Docs only: the plan's part 13 (nobody goes inside a
building, so a stall with its keeper does the same job; the working split of
4 buildings, 2 tents and 10 stalls; what it costs and saves; the builder's
jobs) and the proof before any volume, ONE stall's prompt whole:
`docs/plan/census/ART-forge-stall.md`. The 16 building prompts are on hold.

## The market town's stall sheets, held until the forge is seen (tag 7098)

Docs only: `docs/plan/census/ART-stall-sheets.md`, the prompts for the split
as it stands (three sheets of stalls, the gem table on green, the two tents;
the four buildings' prompts are those of `ART-brotown-evenings.md`), each
stall carrying its building's jokes and sign, what hangs from it a piece of
its own. Marked NOT for handing over until the owner has seen the forge and
said "Good split" or his own.

## The stall town as the live town: the jobs in order (tag 7099)

Docs only: `docs/plan/census/ART-stalltown-live.md`, written ahead for the
day the owner says go: each place the worker or the page reads from the old
town (the Bank's door, the Hotel's rest, the race's lap, the dig map, the
noticeboard, the keepers' table), eight jobs in the order a builder would do
them, what each must prove, and which three deploy the worker.

## The market town's split decided; the Saloon a Tavern (tag 7160)

The owner, about 00:33 UTC 2026-12-04: *"Merge when done. That split looks
good except change saloon to tavern"*. Docs only (and this card's second tag
block in `tools/dev/tag-blocks.json`): the split marked decided in the plan's
parts 11 and 13 and its pages; `docs/plan/census/ART-market-buildings.md`,
the four buildings that stay (Town Hall, Tavern, Bank, Hotel), prompts whole
and off hold, the Tavern's look rewritten from a western saloon front to a
stone-and-timber tavern (its id unchanged; the game's words are card STL's);
the twelve other building prompts retired.

## The Flame Fields' grounds, the land after BroTown (tag 7161)

Docs only: `docs/plan/census/ART-flame-fields-grounds.md`, seven painted
ground prompts for the land painted after BroTown: the burn line, the ash
plains, its two passes and the lava (one evening, the land's ground as far as
the game is built), and its two far stretches for later. The owner, about
00:37 UTC 2026-12-04, asked which land comes next with the Flame Fields as
the pick: *"Go with your pick"*. Handed over after BroTown's six grounds.

## The character remake plan, preliminary (tag 7165)

The owner, 2026-12-08: starting the character over from a new mannequin
made in Nano Banana 3 (released that day), every motion redone with today's
as the "gist", and motions not yet made (the sword in all five facings);
then *"Write a preliminary plan with your proposed method and the best
alternative fallbacks."* Docs only: `docs/CHARACTER-REMAKE-PLAN.md`. The
proposed method: the mannequin painted once, made a 3D figure with a
skeleton in a web tool, and every motion rendered by a session's script into
the game's 128 px frames in all five facings, with its outline, one palette
of 256, the depth for lit 2D, the recolour parts and the head's points (a
render of a skinned test figure in the box's Chromium was proved that day).
Its fallbacks, in order: the render painted over by Nano Banana 3; frames
drawn directly; a video; the remake plan's phases 4 to 6 as they stand. It
replaces those phases only if the owner's proof (part 5 of the new plan)
says so; the world's phases go on.

## The character proof, its first page (tag 7165)

The owner, 2026-12-08, asked to start the new plan's proof (part 5): *"Proof"*.
His painted bro (draft #2549) is the starting look, the plan's
recommendation. `/tools/mannequin/` is the owner's half: the Nano Banana 3
prompts with Copy for his front, side and back (eye level, an A pose, soft
even light, no outline: what a 3D tool needs) and for his run drawn
straight (method C, today's run facing south as the guide, 8 of its 26
frames read from the game's own file); his painted bro cut from its magenta
to attach; his other side flipped in the browser; the 3D tool's steps in
plain words (image to 3D, texture, rig, a run, GLB), with the licence his
call; and what to send back. A tool page only: nothing in the game changes.
Next, a session's: the render script (plan part 9, job 3 and 4) and the
proof's switch `?newbro=1` (job 5), once his 3D file is in.

## The character proof, the render (tag 7165)

`tools/art/figure-render/render.mjs` (plan part 9, jobs 3 and 4, first
form): a GLB or FBX with a skeleton in, every motion out in the five facings
as 128 px cells (94 px tall, feet on row 110, as today's bro), drawn 4x and
brought down with hard pixels, lit flat, the outline drawn outside and at
each jump in depth, one palette of 256 for the whole figure by the game's
reducer, a normal pass, each frame's points from the skeleton
(`points.json`), a contact sheet. three.js (a dev dependency) in the
sandbox's pinned Chromium. `--standin` makes a stick figure with a
skeleton and a run and renders it: 12 frames x 5 facings in under 2 s.
Writes only to its `--out` folder. Left for when his model is in: the
parts pass, the depth in lit 2D's form, the layers, the lay-in and the
proof's switch.

## The character proof, his first views (tag 7165)

The owner, 2026-12-08, before Nano Banana 3 reached him: his front, side
and back from an image tool, smooth and toy-like, his game face kept, arms
clear of his body. Kept in `docs/design/owner-2026-12-08-mannequin/`, made
solid by `tools/art/figure-render/clean-views.py` (the side and back were
faintly see-through, alpha 250 to 254, in a halo of red specks; the front
on light grey), his other side the side flipped. The three line up: 1808
to 1814 px tall, head and boots on the same rows. Next: his 3D figure in a
web tool (the mannequin page's step 3).

## The character proof, his figure built from his views (tag 7165)

The owner, 2026-12-08, of Meshy and Tripo: *"Are [they] paid services? Can
you do it?"* (both have small free tiers; Meshy's free models are CC BY, so
credit is owed; Tripo's free terms unclear). So his figure is built in the
box, from his own three views, by `tools/art/figure-render/build.js` (run
by `render.mjs --views <folder>`):

- the shape: rings read off the front and side outlines a part at a time
  (head a rounded box, his ears and nose their own parts); the colours:
  each point from the views that face it (his hand in front of his trousers
  in the side view never paints his legs; the side view's eye is drawn only
  in the east facing, so he never has three eyes at three-quarters);
- the bones where his joints sit, found in the views (nothing written in by
  hand), with Mixamo's names, so a library motion can be put on him later;
- the run made there, today's run as the guide (the stride, the lean, the
  fists at the chest), his lower boot on the ground each moment.

Two traps met on the way (kept in the file's comments): vertex colours are
LINEAR in glTF (stored as read, he came out washed pale), and a part's
left-or-right number must not share a name with its side-view reader (both
legs followed the left leg's bones). Next: the proof's switch `?newbro=1`
in the game (plan part 9, job 5).

## The character proof, his run in the game (tag 7165)

`?newbro=1` (plan part 9, job 5): his run IN PLACE of today's, for every
figure the page draws (you, other players, townsfolk walking: all walk on
the bro's run), and today's run never loaded beside it: its body sheets,
its colour-number sheets, its head overlays, the walking armour's run
sheets and the knight figure are not asked for (`src/rendering/newBro.js`,
one gate in each loader; `mp-newbro` reads the page's fetches). Laid in by
`tools/art/figure-render/newbro-lay-in.py` from the render: the five sheets
(`public/sprites/newbro/run-<dir>.png`, 12 frames of 128, 256 colours, 21 KB
each) and what the game measures off a run per frame
(`src/rendering/newBroRun.js`, made by the tool): the head boxes and crowns
by the same tools as today's run, his fists from the figure's own fist
bones, one size for every facing (as tall as today's bro standing south),
the frames his boots land on, and his loop at the walk (981 ms) from the
ground's pace under his planted boot. Left out on purpose (the owner judges
the motion and the look): no recolour, no shirt or armour over him while he
runs, no drawings or eye styles; hair, hats, beards and a weapon ride his
frames. Standing, the hit and the swing are today's art.

## The character proof, a real runner's run (tag 7165)

The owner, on the preview: *"It works but it's very very rough. Not a
production grade animation."* The run was keyed here from a few curves
(arms stuck at the chest, a body that never turns, no weight). It is now a
real runner's: motion capture, the Carnegie Mellon University Motion
Capture Database (*"free for use in research and commercial projects
worldwide"*; credited in `CREDITS.md`), subject 9 trial 1, in Bruce
Hahne's BVH conversion (`tools/art/figure-render/motions/cmu-09_01.bvh`),
put on his figure by `tools/art/figure-render/mocap.js` (`render.mjs
--motion`). Five recorded runs were tried on him (16_35, 35_17, 09_01,
16_36, 143_01); 09_01 has the longest stride and the most arm. How it
fits him: his limbs point where the runner's do, each twisted as the
runner's is; his hips, chest, neck, head and feet turn as the runner's
turned from standing (pointing the neck bowed his head to the ground);
the turns are read from the recording's T pose, save the head's (read
from it he ran chin up). The loop is the stride the recording repeats
most closely, its last quarter faded into the stride before; his boot is
planted on the ground when the runner's is, and lifted as high as the
runner's (scaled to his legs) between steps; the footfalls are the
runner's own landings (frames 4 and 10). His loop at the walk: 708 ms
(the hand-made run's was 981: a shorter, quicker stride). The figure is
the same; the run made by hand stays the build's default without
`--motion`.

The owner, on it: *"Somehow it still doesn't look right. Is there a
different run model that is more dramatic"*. The library's runs were tried
on him (its "action adventure" runs, subject 127, among them) and a
**push** added (`render.mjs --push 1.35`: each bone swings that much
further from its average over the stride, an animator's exaggeration; not
the feet or the head). Three were sent to the owner to pick by eye: A the
action run 127_07 (819 ms a loop at the walk), B the same pushed 1.35
(1080 ms: the longer stride plays slower at the walk), C the fast run
16_55 pushed 1.35 (656 ms). The trade: the game moves him at about 1.4 of
his heights a second, a jog's pace, so a bigger stride means slower legs
(his boots never slide).

The owner: *"option A is best"*, and *"there seems to be a hole in his
pants like a gray mark on his hip"*. A is in the game: the action run
127_07 as recorded (`motions/cmu-127_07.bvh`; 09_01 removed), 738 ms a loop
at the walk, his boots landing on frames 1 and 8. The mark was his hand
in the side view: its skin was kept off his trousers, but not its rim (the
shadow between the fingers, the edge where skin and olive mix to a
grey-brown); every side-view pixel within 10 px of skin is now the
trousers' own colour, the median of the front view's thighs (`build.js`
`skinNear`, `TROUSERS`). The landings needed each foot's own ground,
read over the stride itself: this run is not on the spot, and its left
foot came lower the stride before, so in this one it never touched.

## The character remake: method C chosen (tag 7165)

The owner, after run A on the phone: *"This 3d still doesn't look very
good. Moving the skeleton in a properly animated way is still the
bottleneck and finding animations without a hassle sounds too rare. I'm
thinking nano banana 3 sprite sheets in 2d would just be better."* The
plan's fallback C is now the method (`docs/CHARACTER-REMAKE-PLAN.md`, the
note at its top): Nano Banana 3 draws his frames, today's animation as the
gist; the mannequin page's step 4 already holds the run's prompt. Next: the
owner's first strip (the run facing the viewer), cut, lined up and laid in
behind `?newbro=1` in place of the 3D run, by a 2D lay-in tool built on
that first real strip. The 3D tools stay, unused.


## The character proof, the first drawn facing (tag 7165)

The owner's first strip, from ChatGPT (*"I'm gonna use ChatGPT for now"*):
8 frames of him running toward the viewer, on a clear ground
(`docs/design/owner-2026-12-08-mannequin/run-south-chatgpt.png`). Laid in
behind `?newbro=1` as the south facing by a new tool,
`tools/art/figure-render/newbro-strip.py STRIP --dir south --feet 2,6`:
it cuts the figures apart by their columns, sizes them all by one scale
(the cycle's median height as tall as today's run south), centres each on
its head (the strip's own rows kept, so the bob is as drawn), makes them
small premultiplied with a hard edge, 255 colours and one clear, and
rewrites that facing's rows in `newBroRun.js`; the other four facings stay
the 3D run's until their strips come. What it measures:

- the head box by its own measure (`head_box_drawn`): today's `head_box`
  takes the widest row in the top 90 as the head's, right for today's bro
  (his head IS his widest part), but on this man that row is his
  shoulders: it boxed head and chest together, the chin at his navel.
  The 3D facings' boxes have the same fault (laid in with `head_box`):
  moot while they wait for their drawings;
- his fists: a drawing has no skeleton, so today's run's fists at the same
  moment (the landings matched), moved with his head's crown and sized to
  him: within about 10 px of his drawn fists, one frame further (a weapon
  in his hand may sit a little off it);
- the landings: read off the strip (frames 2 and 6, a boot down flat),
  so `FOOT_FRAMES` and `FRAMES` are now by facing (`jogFootFrames` reads
  the facing's; the mirrored facings their source's).

`newbro-lay-in.py` (the render's) now refuses to write over a drawn
facing unless told (`--over-drawn`). `mp-newbro` 6 of 6, its frame check
by each facing's own count.

## The character proof, all five facings drawn (tag 7165)

The owner asked for the full prompts for the other facings (*"It looks
good but I need the full prompts"*): one a facing, with its pose guide,
today's run from its first landing over one cycle in 8 frames (south-west
over its first cycle of two: its loop has four landings). The owner sent
all four from ChatGPT; with the south they are the run in every facing,
the 3D sheets gone from the game (the 3D tools and the recording stay).

- **Size:** each strip as tall as today's run in its facing, as the
  south. ChatGPT drew the side and three-quarter views at about 0.82 of
  the front's size (head width 83-85 against 99, crown to waistband
  160-168 against 202); sizing by the height makes up for it: crown to
  waistband laid in, every facing 95-99 units.
- **The head box:** in profile and three-quarters his shoulder meets his
  jaw with no pinch, so the pinch measure ran to his waist; there his head
  is as tall as the front's (REF, south) and as wide as its top four
  fifths.
- **His fists:** today's for the guide's frame (no longer shifted by the
  landings: the drawing was made from frame i of the guide), and moved
  onto him where they miss.
- **The landings,** read off each strip: the frame a boot comes down after
  he was off the ground (his lowest point back on the line): south 2, 6;
  south-west 0, 4 (no frame off the ground: the guide's landings); east
  1, 5; north-east 0, 3; north 2, 7.
- **East repeats itself:** ChatGPT drew its first four frames twice (the
  last four differ by under 4 levels in 255), so the same leg leads every
  step. Told the owner; a second step with the other leg is theirs to ask
  for.

**The owner on the phone:** *"Southwest frame character jumps around the
time of the arm backswing"*. Running down-left, his back fist swings up
beside his head in frame 8; the head's centre was read from every solid
column under the crown, so the fist counted as head and that frame sat 17
strip px (5 cell px) off: the jump. Now the head alone (`head_mid`: row by
row the run through the crown). No other frame of any facing moved.

**The owner, next:** *"I think east run needs fixed the arms and legs are
doing something weird. Also maybe a slight bounce when the leg lifts off
the ground? It's perfectly straight when running like the character glides
around"*.

- **The bounce:** the strips carry only the bob the image maker drew (0-4
  px; none running away), so `newbro-strip.py --bounce` (default 4 cell
  px) lifts each frame between landings: none on the frame a boot lands,
  highest midway to the next (a half cosine a step), on top of the drawn
  bob. The rows the game stands him on (ROWS, NECK_ROWS) are measured
  without it; the per-frame head box, crown and fists with it. His head's
  path now swings 4-5 px a step facing you, away and down-left, 8 right
  and up-right (their drawn bob adds to it).
- **East:** not fixable in code: ChatGPT drew one step and repeated it
  (the same leg leads every step), and his chest turns to us in frames 4
  and 8 and away in the others. The owner has a strict prompt for a new
  strip, its 8 poses named frame by frame (the near leg's step, then the
  far leg's; arms opposite; his right side to us in every frame).

**The owner's new running-right strip** (*"Is this better"*): better. 8
different poses, his back turned to us in every one (the chest no longer
flips), and real time in the air: frames 4 and 8 have both boots off the
ground (their soles 43-46 strip px over the others'), so a boot lands on
frames 1 and 5 (`--feet 0,4`). Still one step drawn twice: frames 5-8
are frames 1-4 again (the same arm and the same leg forward), which may
read as a skip on the phone; the owner judges it there. The old strip is
replaced (it is in git).

- **The bounce, moved:** lowest a quarter step after a boot lands (his
  foot flat under him) and highest three quarters on (in the air), no
  longer lowest on the landing frame itself: this strip shows him in the
  air the frame before each landing, and a runner is highest there.
- **The bounce, even:** 4 px added to every facing bobbed him 4 px
  running away (that strip is drawn level) and 8 running right (the new
  strip already rises 5 px into its frames in the air). The world's up
  and down is the same whichever way he faces, so `--bounce` (default 5
  cell px) is now his head's WHOLE rise and fall, and `top_up()` adds the
  least lift that reaches it: south 4.25 px added, southwest 2.55, east
  0.15, northeast 1.05, north 5.25. His head swings 5 px a step in every
  facing (the newBroRun.js notes say what was added).

**Gemini** (the owner: *"Change of plan here's Geminis first south run
strip"*). Running toward you now comes from Gemini
(`run-south-gemini.png`); the other four stay ChatGPT's until Gemini's
come. The ChatGPT south strip stays beside it, unused, to compare.

- **Clear already:** the strip looks like it is on grey concrete, but the
  concrete is only the colour kept under see-through pixels (the picture
  is 86% fully clear, its edges clean). That colour was blanked, which
  changes nothing visible (checked pixel for pixel) and takes the file
  from 4.6 MB to 1.2 MB. No change to newbro-strip.py was needed.
- **Two real steps:** unlike ChatGPT's, its two steps are mirror images
  (his right knee up, then his left), each with real time in the air: a
  boot reaches down in frames 2 and 6 and lands in 3 and 7 (`--feet
  2,6`, as ChatGPT's south). It already rises 2.6 px into the air, so
  the even bounce adds 3.45 px (newBroRun.js's notes).
- **Credits:** a Gemini row in CREDITS.md. Its terms were not read here
  (no open internet): the owner checks them before a commercial release.

**All five from Gemini.** The owner sent Gemini's other four strips
(down-left, right, up-right, up), all see-through like the first (the
colour under clear pixels blanked: 1.0-1.3 MB each). The ChatGPT strips
stay beside them, no longer laid in. Read off the strips:

| facing | boots land (0-based) | its own bob | added | what the strip does |
|---|---|---|---|---|
| south | 2, 6 | 2.6 px | 3.45 | two real steps, right then left |
| southwest | 0, 4 | 6.6 px | none | two real steps; square to us in frames 1-2 and 7-8, turned left in 3-6 (he twists) |
| east | 1, 5 | 4.7 px | 2.85 | frames 5-8 COPY 1-4 (a colour difference of 4 in 255): one step drawn twice; his back to us in 1-2, his chest in 3-4 |
| northeast | 3, 7 | 7.0 px | none | two real steps; three-quarters in 1-5, nearly his whole back in 6-8 |
| north | 2, 7 | 1.5 px | 4.4 | his left boot down 4 frames, his right 2: an uneven stride |

Southwest and northeast hop more than the 5 px the others share (Gemini
drew them so; the tool only adds, never takes away). A landing is the
first frame a boot is back on the line after both were off it.

- **A raised fist beside his head:** running down-left, frame 8, his
  back fist is up beside his head and touches it, and the head box took
  it in (92 px wide, not 44): a hat would sit off his head there.
  `head_box_drawn` now cuts back a side that jumps out more than 6 px in
  a row above the neck. No other frame's box moved (checked over all
  forty).

**Running right, redone** (the owner: *"Redo right (east run)"*). Why it
went wrong twice: the guide the image makers were given was today's game
bro running right, a small pixel figure whose two legs look alike, so its
two steps read as one step twice (and his chest turns to us halfway); both
ChatGPT and Gemini copied that. The new guide,
`tools/art/figure-render/pose-guide.py` (its picture
`docs/design/owner-2026-12-08-mannequin/run-right-pose-guide.png`): 8 stick
figures, his near arm and leg blue, his far ones orange, each pose named
frame by frame in the prompt (the second step the first's mirror, never a
copy; side on in every frame). Gemini's strip from it replaces
`run-east-gemini.png`:

- every frame redrawn (against the one four on: a colour difference of
  12-25 in 255, where the last strip's was 4: a copy); his near or his far
  arm swung back by turns; side on throughout;
- both feet off the ground in frames 4 and 8, as the guide asks: a boot
  lands on 1 and 5 (`--feet 0,4`); drawn level, so the bounce adds 5.6 px
  (his head's rise and fall 5 px, highest in the air).

A guide like it, for the next motion, is a change of LEG (and LIFT) in
pose-guide.py; the other facings' guides are still today's run.

**Running right, the second step to be drawn** (the owner, of three more
strips: *"Is there a way you can just take frames and stitch them together
to make a full run cycle with proper run pose with alternating arms and
legs?"*). No: every strip drawn so far (ChatGPT's two, Gemini's four,
strips A, B and C among them) holds ONE step drawn twice, frames 5-8 with
frames 1-4's outlines exactly. Side on, a run's two steps share their
outline; only which arm and leg are nearer changes, so no choice of frames
makes a cycle. Shading the far arm and leg to make the second step was
tried and turned down (*"No the shadow doesn't look right. Just try to
continue the sequence with placeholders for what needs to be redrawn"*).

`tools/art/figure-render/step-placeholders.py` makes
`docs/design/owner-2026-12-08-mannequin/run-east-gemini-a-placeholders.png`:
strip A's (`run-east-gemini-a.png`) frames 1-4 as drawn, then frames 5-8
as the same four poses with the other arm and leg near, each limb that
changes painted flat (near blue, far yellow: orange read as his skin; the
boots darker), the head and chest as drawn. Which leg strip A has near is
the owner's reading: the one swinging through, so frame 4's forward leg is
near and comes down in frame 5 (*"Frame 4 in the placeholder sheet is drawn
closest to what the next frame should be with the blue leg coming down in
the next frame"*; the first sheet had read the overlap at his hip the other
way and painted frame 5's forward leg far). Read so, strip A is a run (the
near arm swings against the near leg), and the placeholders swap both, so
arms and legs alternate from step to step. Where two legs cross, the
placeholders keep the drawn overlap: the redraw puts the blue leg in front.
Gemini is asked to redraw frames 5-8 only; the filled strip lays in for
east with `--feet 1,5` (frame 2's boot is down; frame 1's is still
reaching).

**Running right, a real cycle** (the owner, from the placeholder sheet and
two frames Gemini drew one at a time: *"Ok I think I did it. Here is
east"*). The first strip of running right with two different steps: his
trouser pocket, on the outside of his near thigh, shows which leg is near,
and it changes legs from one half to the other (on the trailing leg in
frame 1, the raised front knee in 4, the landing leg in 5, the trailing leg
in 8). Frames 5-8 keep frames 1-4's outlines (a colour difference of 10-21
in 255 from the frame four on, where the copies were 4), as a side-on run's
two steps do. It replaces `run-east-gemini.png` (the guide-based redo is in
the history). A boot is on the ground in every frame (the back boot's toe
in 4 and 8); a boot lands on 1 and 5 (`--feet 0,4`); the drawing already
bobs his head 8 px (more than the 5 then asked: `top_up()` only adds), so
the bounce adds nothing. His head box is 54-56 px
wide in frames 5 and 6, against 50 (it reaches further back there): a hat
there would sit 1-2 game px back.

**A bigger bob** (the owner: *"Try bigger bob"*). `BOUNCE` in
`newbro-strip.py` is 8 cell px, not 5: his head's whole rise and fall in a
run, every facing re-laid (`--feet` as before). Before, it was 5 running
toward and away from you, 6 down-left, 7 up-right and 8 running right (the
drawing's own bob: the tool adds lift, never takes it away); now 8 in all
five, added: south 6.45 px, southwest 1.9, east 0, northeast 1.05, north
7.7. Running right and left are unchanged.

**Running right, slower frame to frame, the heel strike quick** (the
owner: *"Can you slow down east jog a bit just the frame to frame not the
run speed. Maybe quicker transition specifically for just when heel strikes
ground and transitions to next frame where foot is flat too"*).
`src/rendering/newBro.js` gives a facing its own loop at the walk
(`LOOP_AT_WALK`, east 1100 ms against the others' 738: 900 first, then
the owner: *"Slow down east frame to frame by about 50%"*) and a short
frame where a boot lands (`HEEL_SHARE`, east 0.6 of an even frame): at the
walk the heel strikes (frames 1 and 5) show 83 ms, the other frames 156
(all 92 before). His speed over the ground is the move's, untouched; the loop
still follows it. The renderer's two jog clocks (yours, other players')
ask `newBroFrameAt` for the frame; any facing without times of its own,
and the switch off, keep the even frames. Running left is the mirror, the
same. `tools/guards/newbro-frame-times.test.mjs` holds the shares.

**Back to the 5 px bob; running right's footsteps at running down's pace**
(the owner: *"Go back to the 5 point bob. Just time the footsteps of east
consistently with the footsteps of south. Frames should be sped up a bit.
It's hard for me to eyeball it."*). `BOUNCE` is 5 again (the sheets and
measures are exactly as before the 8). The loop: `newBro.js` no longer
gives a facing a loop by hand (`LOOP_AT_WALK` is gone): every facing's loop
is `STEP_MS` (south's loop over its landings, 369 ms at the walk) for each
boot it lands, so footsteps fall at the same pace whichever way he runs.
Every facing lands twice a loop, so all five loop in 738 ms; running right
is back from 1100. The quick heel strike stays (0.6 of an even frame: 55
ms at the walk, the other frames 105). `newbro-frame-times.test` check 6
holds the pace. A GIF of south and east side by side with each footstep
marked, east shifted to land with south, showed the markers together.

**Running right, the torso corrected** (the owner: *"Correction: run
mechanics for east were incorrect on torso. Here is the corrected
version"*). A new strip of running right, the same eight frames and legs,
his torso now leaning and turning with each stride. It came as a picture on
white, not a see-through one: the white joined to the picture's edge is cut
out, and a 3 px band round it unmixed from white (colour to alpha), so his
dark outline keeps its soft edge and no white rim (the white of his eye,
inside the outline, stays). It replaces `run-east-gemini.png` (the earlier
one is in the history), laid in as before (`--feet 0,4`): his head still
bobs 8 cell px as drawn (crowns 34, 40, 38, 24 twice over, in the game's
256 frame: within 2 of before), the neck row 85 (86 before). The timing is
unchanged: footsteps at running down's pace, the heel strike quick.

**Running right, every frame alike** (the owner: *"Actually just let each
frame progress at the same speed on east. I want to see what that feels
like now"*). `HEEL_SHARE` in `newBro.js` is empty: running right's heel
strikes (frames 1 and 5) no longer show briefly, every frame 92 ms at the
walk, as in every other facing. The footsteps stay at running down's pace
(a 738 ms loop). The shares stay in the code for a facing given one again
(`east: 0.6` was the row); `newbro-frame-times.test` still holds them.

**Running right in twelve frames** (the owner: *"Try this instead for east
run"*, a grid: two rows of six under "Frame 1" to "Frame 12" labels and a
title, on white). `tools/art/figure-render/grid-strip.py` (new) makes the
grid one see-through strip for `newbro-strip.py`: the white joined to the
edge cut out, and any white pocket shut in by his limbs of 60 px or more
(the gaps between arm and body in frames 5, 9 and 11 were 90-346 px; the
white of his eye is 23 at most, and stays); a 3 px band round them unmixed
from white; the rows found by what is drawn in them, the short bands (the
title, the labels) cleared; each row stood on one ground, the median of
its figures' lowest rows (the two rows' grounds were 500 px apart, the
labels 503). The grid is `run-east-gemini-grid.jpg`; the strip from it is
`run-east-gemini.png` (the eight-frame ones before it are in the history).
Laid in with `--feet 0,6`: a boot lands on frames 1 and 7, after frames 12
and 6 with both boots in the air (about 30 px over the ground in the grid).
The loop stays 738 ms (two footsteps at running down's pace), so each of
the twelve frames shows 62 ms at the walk, against 92 for the eight of
every other facing; every frame alike (`HEEL_SHARE` empty). His head bobs
8 cell px as drawn (crowns 32, 38, 36, 22, 22, 22, 30, 38, 36, 34, 22, 22
in the game's 256 frame: the second step's passing frame, 10, is 6 px
lower than the first's, 4, as drawn). His head box is 56-58 px wide in
frames 1 and 2, against 50 (his back shoulder runs into it there): a hat
there would sit a game px or two back. The grid's skin is a more orange
tone than the other facings' strips.

**His head pieces on his run** (the owner: *"East run still looks a little
weird I think objects like hats sit a little small on it? Maybe it's just a
specific one that I chose for my character but it looks off."*). Not one
hat: every hat, hair, beard, glasses and eye style on his run was fitted to
TODAY's run (`scaleByPose.jog`, `poseNudge.jog`, the per-hat
`JOG_EW_HAT_TUNE`, the hair's 1.40 and the blanket 0.67 running right and
left, which cancelled today's 1.25 body there). Measured against how each
sits standing, over his head running against standing, the 39 hats were a
median 13% small running right (21% the sombrero, 19% the wizard hat), 23%
big running down-left, and within 7% the other three ways. Now, on his run
(`newBro.js traitPose`, `newBroHeadFit`; `entityRenderer _placeTrait`,
`_hatTune`, `hairPoseTune`), a head piece is fitted as STANDING in that
facing (its own owner-dialled size, nudges and tunes), sized by his running
head over his standing head (`newBroRun.js HEAD_FIT`: south 0.98,
down-left 0.815, right 1.02, up-right 0.938, up 0.936, written by
`newbro-strip.py head_fit()`: the median of the run's head boxes over
today's `stand-<dir>.png`'s, by the same measure), and pinned to his run's
crown as before. `mp-newbro` wears a cowboy hat now: check 5 holds the
hat's size running over standing to his head's within 3% in all five
facings (1.00 in each; before, running right was 0.87), with a picture of
him standing after each run (`stand-<dir>.png`); a diagonal's two keys are
let go in one go, or he stood facing a straight way.

**Running right keeps its 8 px bob; standing next** (the owner: *"Keep
current Bob and yes let's do standing next"*). Running right stays as
drawn, 8 cell px of rise and fall, the other facings 5. Standing is drawn
straight, as the run was: the mannequin page's step 5 (`/tools/mannequin/
#stand`, `public/tools/mannequin/app.js` `p-stand`) asks Gemini for one
still pose a facing, as the game stands him today (`STAND_FRAMES` 1), the
five facings in one row. Two pictures to attach, both made here, not in
the page: `his-run-look.png` (how he looks: the narrowest frame of each of
the owner's five run strips, each made 420 px tall, on white, 256 colours)
and `stand-guide.png` (the pose and the turn: today's `stand-<dir>.png` in
the five facings, 3x with hard pixels, on white). The prompt names each
turn in words and says to copy the guide's pose and turn, never its look,
the skin to be the first figure's (running right's grid is a more orange
tone). What comes back goes through `grid-strip.py` (labels and white are
fine); its lay-in, one frame a facing in place of today's standing, is the
next change.

**His standing, laid in** (the owner, with Gemini's five figures: *"How
about this"*). Five figures in one row on a textured grey ground, no
words. `grid-strip.py` now reads the ground off the picture's edge: white
as before, or a grey, cut out as what looks like the edge (grey, as light
as the edge's darkest to lightest, widened), joined to the edge or shut in
by his limbs if it looks like the edge's ground (the gaps between his arms
and body go: 2,807-4,164 px and a 207 px sliver; his boot soles, darker,
and the whites of his eyes, warmer, stay), plus the image maker's halo
warmed by his skin (light, and less saturated than skin), and the ground's
darker specks; the white grid cuts byte for byte as before.
`docs/design/owner-2026-12-08-mannequin/stand-gemini-sheet.png` is his
picture, `stand-gemini.png` the cut. `tools/art/figure-render/
newbro-stand.py` lays each facing in as ONE frame of 128
(`public/sprites/newbro/stand-<dir>.png`, 256 colours): as tall as today's
standing (200 game px in every facing) at his one scale, his head's middle
on the frame's middle and his lowest row on the run's feet row, measured as
his run is (crown, head box, rows, neck), his fists FOUND (the skin below
his belt) rather than carried over from today's, and a head piece's fit,
his standing head over today's (`newBroStand.js HEAD_FIT`: 0.74-0.86; his
head is a little smaller standing than running, as Gemini drew it).
In the game (`newBro.js` HIS STANDING): his standing in place of today's,
for everyone this page draws, on the run's terms. Nothing fitted to today's
standing is drawn over him or loaded: no recolour or skin bake (the
warm-up bake too), no shirt or armour (`gearDrawFrame`, the gear preload,
the colour-number sets `body`, `shirt`, `gearwalk`), no cape, eye style,
fist mask, grip hole or species frame overlay, no south-block splice, and
not today's bare figure. His measures are kept under keys of their own
(`newstand-<dir>`), read only while his standing is the frame drawn
(`newBroKeyPose`): today's `stand-<dir>` keys are the reference other poses
read while today's art is drawn (the roll's hat, a pose with no crown of
its own, a cape's fit), and a pose that borrows the standing's rows (the
flinch, a swing) borrows today's (`entity-look _borrowsTodayStand`). Found
by a read of every standing path, and by `mp-newbro` counting the page's
requests (a worker's too): that also caught the monkey's and the alien's
frame overlays of today's run still loading under his run, now not.
`mp-newbro` check 6: his five standing sheets fetched, today's not by the
world's figure, and standing after each run the frame drawn is his
(`playerSprites` marks his frames). Left as it is: the login screen's and
the menus' portrait (`characterPortrait.js`), a picture-maker of its own
with today's standing, its gear, recolour and drawings: it still loads and
draws today's five facings (listed by the test, not failed).

### His standing in the menus (v2.3.7165, `?newbro=1`)

The owner, offered the menus' figure or the next motion: *"Go recommended. I'd
like to get as much done as possible with this art rework"*. The figure the
menus draw (`characterPortrait.js`: the login screen's creator, the Bro
window, the Equipment screen, the stat explainer, the codex) is now his
standing as the world draws it (`newBro.js newBroPortrait`): his own picture
on his crown and feet, the head pieces sized by his head (`HEAD_FIT`), a
weapon in his fist; no recolour, shirt, armour, cape, drawings, eye style or
species on him, none of them loaded. From a menus' copy made by
`newbro-stand.py` beside the world's: `public/sprites/newbro/portrait/
stand-<dir>.png`, the same box at the 256 frame's own size (the menus draw on
a canvas, as they draw today's traits from their `hi/` art: nothing on the
graphics chip; today's five 256 standing sheets are no longer loaded in their
place). One zoom for every facing (his figure is one size in all five). The
two drawing screens (PlayerPaint, BodyInk) keep today's body (`todaysBody`):
they paint on it, and the drawings are not worn over his. Then the owner, of
the five pictures: *"Move frame 3 to Show blade handle slightly overlapping his
hand. Frame 4 the sword should be in front of his body (occluded) same with
frame 5"*: facing right his fist's grip point moves up and back 5 units
(`newbro-stand.py HAND_NUDGE`; the middle of his skin below the belt was his
wrist's end of the fist), in the world too; facing away (up, up-right and
their mirror) the weapon is drawn behind him in the menus, and his standing's
greatsword facing up-right goes behind him in the world too (`entity-combat.js
heldWeaponInFront`; facing up it was behind already). `mp-newbro` check 7:
the menus' figure is his in every facing, from its five 256 pictures, and
today's standing is fetched by nothing (check 6 counts the menus' too).

### His fist over the grip (v2.3.7165, `?newbro=1`)

The owner (2026-12-10), of his greatsword: *"I want to fix the way the sword
fits in his hand. It's just resting on top of his wrist"*. Two causes. His
standing's fist point was the middle of ALL his skin below the belt, which
reaches up his forearm: his wrist (and facing right `HAND_NUDGE` had moved it
5 units further up and back, for the earlier ask). And the hole today's fist
cuts in a held greatsword's handle (v2.3.2911, the owner then: *"The hand is
actually supposed to rest over the grip, not beneath it"*) was off for him,
being cut to today's fists. Now `newbro-stand.py fist_parts()` finds each
fist below its wrist (the patch's narrowest row 8 to 16 units above its foot)
on the menus' 256 copy: its middle is the point (anchors: facing right
(116.4, 138.4) became (120.7, 145.7), facing you 3 units lower), and its own
pixels, skin and outline, are its hole (`newBroStand.js FISTS`, fistMasks.js's
form, from his 128 frame; `FISTS_HI` from the 256 copy): facing you and
down-left the creases between his fingers are left out, a sliver of grip
showing (today's, as the owner asked of it), facing right none. The world cuts
it where today's is cut, standing with a greatsword, in the facings he holds it
in front (`entity-combat.js gripHoleWanted`, `newBro.js newBroGripHole`:
right, down-right (down-left's left hand, mirrored), down, down-left); the
menus draw his fist again over the grip (`characterPortrait.js`). `HAND_NUDGE`
is empty. Both his fists' points moved, so a shield in his left hand sits a few
units lower too. `mp-newbro` check 10: a greatsword in hand, the handle cut by
his own fist in those facings and by none facing up; in the menus his fist drawn
over it facing you, down-left and right.

### His beard (v2.3.7165, `?newbro=1`)

The owner, of the menus' figure: *"Beard needs replaced to fit new character
and be occluded in frame 4 and 5 (just doesn't exist)"*. Today's beard is
drawn for today's face and has no back views, so his is not drawn alone: the
mannequin page's step 6 hands the owner his own standing picture
(`public/tools/mannequin/his-standing.png`, `stand-gemini.png` on white at half
size, made by `stand-prompt-pictures.py`) and asks Gemini to EDIT a beard into
it, changing nothing else (`app.js p-beard`). `newbro-beard.py` cuts the beard
out as the difference between the two: the edit lined up (the whole picture,
then each figure over his body below the head) and its colours matched there;
the changed pixels in the top of each figure, only those touching his head,
holes closed, specks dropped; laid into his standing's own cells by
`newbro-stand.py placements` (the same boxes), so it sits on his face as drawn,
and from behind only what Gemini showed past his head (a facing with nothing,
his back, has no picture: hidden there by design). Its files are
`public/sprites/newbro/beard/` (128, and `hi/` 256 for the menus) and a
`meta.json` placing it as any beard (his standing crown, sized 1 on his
standing head, by his running head on his run); `src/rendering/newBroBeard.js`
lists its facings. The game wears it as `newbro-beard` in place of `beard`
wherever his body is drawn (`newBro.js newBroBeard`, `traitDir`; a pose still
on today's art keeps today's beard), in its own colour (no beard colour on him
yet: its colour numbers are not baked). Until the owner's edit is laid in
(`FACINGS` empty) nothing changes. `mp-newbro` check 8: his beard's art fetched,
worn running and standing in each facing it has, none from behind.

Laid in (2026-12-10): the owner's edit is
`docs/design/owner-2026-12-08-mannequin/stand-beard-gemini.jpg`. Gemini sent
it back reframed, 16:9 for a 1.6:1 picture, each figure at one scale but moved
sideways on its own, so `newbro-beard.py fitted` lines it up by its figures,
not the whole picture: one scale and height from every figure's crown and
boots, then each figure's own sideways shift from its legs (left lined up
within half a pixel, no nudge needed). All five facings have a picture: the
whole beard facing you, three-quarters to your left and in profile; its edge
past his cheek three-quarters away; from behind only its sides past his neck.

The grey edge (owner, 2026-12-10: *"There's still a small grayish outline on
his beard"*): where the beard hangs past his face, its outermost pixels were
greys, the edit's light ground blended into its edge (and the change, found
blurred, reached a pixel past it). `newbro-beard.py washed()` drops a pixel
past his outline that is both lighter and greyer than his beard (under 0.85 of
its darkness and under half its colour): his beard's dark lines and light
brown strands each fail one test and stay. 115 to 199 edge pixels a facing at
the source's size.

### Getting hit, the next motion: its prompt (v2.3.7165)

After his standing (and while his beard waits on the owner's edit), the
mannequin page's step 7 asks Gemini for his getting hit as his run was drawn:
one picture a direction, 6 frames in a row (today's hit is 6 frames, 250 ms:
`playerSprites.js HIT_FRAMES`, `HIT_DURATION_MS`). For each of the five
directions, two pictures (`tools/art/figure-render/hit-prompt-pictures.py`):
his own standing figure that way round (`hit-look-<dir>.png`, cut from
`stand-gemini.png` by `newbro-stand.py placements`) and today's six frames that
way round (`hit-guide-<dir>.png`), with words that change with the direction
picked (`app.js hitPrompt`, the turns `STAND_TURNS`'): copy the poses, never
the guide's look; no dust or sparks (the game adds its own). Laying them in
waits for the owner's strips: `newbro-strip.py`'s way, a third pose.

### His getting hit, laid in (v2.3.7165, `?newbro=1`)

The owner sent the five strips (2026-12-10), six frames each:
`docs/design/owner-2026-12-08-mannequin/hit-<dir>-gemini-sheet.png` (north-east's
`.jpg`), cut off their grounds by `grid-strip.py` (`hit-<dir>-gemini.png`) and
laid in by `tools/art/figure-render/newbro-hit.py STRIP --dir <dir>`:
`public/sprites/newbro/hit-<dir>.png` (six frames of 128, 256 colours) and
`src/rendering/newBroHit.js` (made; never by hand).

- **His size**: the first frame's head as wide as his standing head that way
  round. Not by height: down-left starts bent over (as today's guide does), and
  today's hit frames are no guide either (drawn 9% bigger than today's standing
  facing you, and running right shorter than its own standing). Facing you his
  first frame comes out exactly his standing.
- **Where he stands**: the first frame as his standing (head on the frame's
  middle, feet on the line), every later frame with its boots where the first
  frame's are: he flinches on the spot.
- **His head**: he turns it up to 65 degrees as he flinches, and a raised fist
  is often his highest point (from behind, frames 4-6), so the crown is never
  the topmost pixel. The tool finds his STANDING head in each frame, moved and
  turned (matched with the clear ground round it: by his head's pixels alone
  it slid onto his chest and back, the same skin), and records it as the roll's
  head is recorded (`newBroHit.js HEAD`, `flipHead.js`'s form). The game
  carries his head pieces with it the roll's way (`entityRenderer _placeTrait`,
  `newBro.js newBroHitHead`): the hat, hair, beard, glasses and the hat's hair
  mask are placed as they sit on his standing, then moved and turned with his
  head.
- **No fists**: today's hit has none, so a weapon is drawn where it is today
  while he flinches.
- **In place of today's**, on the same terms as his run and standing
  (`newBro.js newBroHit`, all five facings laid in): today's hit sheets, their
  head overlays (`playerSkins getPickupHeadFrame`), colour numbers and the hit's
  armour are never fetched; nothing fitted to today's frames is drawn over him.
- `mp-newbro` check 9: his five sheets fetched, today's hit not; in each
  facing, a hit with the page's clock held on each frame (as `mp-ghostaudit`
  plays it): his frame drawn, the one the clock says, his hat and beard turned
  as his head; a picture of every frame (`test-results/newbro/hit-<dir>-<i>.png`).

### His sword swing, the next motion: its prompt (v2.3.7165)

After his getting hit, the mannequin page's step 8 asks Gemini for his sword
swing, the fight's most-seen motion, as getting hit was drawn: one picture a
direction, 8 frames in a row, all five directions (the owner: "The swing
originally was in 3 directions. I want it in all 8 directions"; the other
three are mirrors, as his run, standing and getting hit). For each, two
pictures: his own standing figure that way round (step 7's
`hit-look-<dir>.png`, saved under a swing name) and the motion
(`swing-guide-<dir>.png`), with words that change with the direction (`app.js
swingPrompt`, the turns `HIT_TURN`'s).

- **One swing, not today's three.** Today's three swing strips
  (`sword-<dir>.png`: south 14 frames, east 11, north 9) are three different
  swings, not one seen from three sides: facing you a diagonal cut, right an
  overhead lift and a thrust, away a sideways sweep; and the diagonals have
  none (`effectsRenderer _swordFacing` serves south-west with the south strip,
  north-east with the north). Copied, the cut would change as he turned. A
  first version of the step did copy them (8 frames each, the diagonals told
  to turn him); the owner, shown both: "Yes I'll wait". The guide is now ONE
  swing keyed on a plain figure and filmed from the five facings by
  `tools/art/figure-render/swing-guide.mjs` (headless Chromium, three.js):
  the figure is posed by points (`KEYS`: the top hand on the grip, the
  blade's direction, the shoulders' and hips' turn, how low he sits, his
  lean), his arms reach the grip and his legs the planted feet by two-bone
  IK, drawn as capsules; his right arm and leg blue and his left orange
  (`pose-guide.py`'s colours, which got Gemini to draw the run to the right
  frame by frame), a nose and boots so his facing reads, the sword magenta.
  The cut: raised over his right shoulder, pulled back, across his body (the
  blade level out in front at frame 4), past his left hip, back to a guard.
  The camera looks down 20 degrees, as `render.mjs`'s.
- **The sword in one key colour.** The words ask for the whole sword (blade,
  crossguard, grip and pommel) in bright magenta, shaded but magenta all over,
  as the guide's is. The cut keys the magenta into its own layer, made grey
  at its own lightness and drawn in each sword's metal as today's swing's
  weapon layer is (`weaponTint`); everything else is his body's layer, his
  fingers over the grip included. The weapon layer holds only the sword's
  VISIBLE pixels, so it is right drawn in front of him or behind
  (`_swingBehind`).
- Laying it in waits for the owner's strips: today's swing is a layered
  stand-in (body, torso for the jogging legs, chest, legs, shirt, weapon,
  traits by crown key), so his swing is its own pose there, not a swap of one
  file; and five facings where today's has three (`_swordFacing`, and the cut
  that follows the thumb, `SWORD_FEEL_FLIP`, which mirrors the front and back
  views and runs the side view backwards).

### His sword swing, laid in (v2.3.7165, `?newbro=1`)

The owner's five Gemini strips (2026-12-10: *"Ok here try these"*), 8 frames
each, the sword magenta. Laid in by `tools/art/figure-render/newbro-swing.py`
after `grid-strip.py SHEET OUT --whole` (a new mode: the picture keyed and
written as it is; the column cut could not take them: a blade reaching out
joins two figures, and one near the top broke it).

- **His figures by their bodies.** The strip less its magenta, the eight
  largest pieces left to right; a piece of him the blade cut off (his face
  behind an upright blade, his chest behind a level one) goes to the nearest.
  A sword piece goes to the figure holding it: the WIDER end of a piece of
  blade is its hilt (or where his body hides the rest), and the body nearest
  that end holds it. By nearness alone, a point that reached into the next
  figure's elbow went to the next figure. Where a neighbour's blade crossed
  him in the picture (south frames 5 to 7: a shin, an arm), the gap is
  filled from the colours round it.
- **His size and place as his getting hit's**: his head as wide as standing
  (the median of the frames his head reads clear in), the first frame's head
  on his standing frame's middle, every frame's boots where the first's are,
  his lowest row on `FEET_AT`. The sheet's frame is his standing's 128 grown
  to hold the sword (`newBroSwing.js SHEET`), so the game draws his body
  exactly as big as standing, anchored at his standing's middle and feet.
- **Body and sword decided together** when made small: a pixel is solid where
  the two cover half of it between them, the sword's where the sword covers
  more, so no seam opens between them. The sword is made grey (its magenta's
  brightness) and tinted in game as today's blade (`weaponTint`), always over
  him: its sheet has only what of it shows.
- **His head in each frame** as his getting hit's (his standing head matched,
  moved and turned), with the sword's pixels left out of the match (south's
  last frame, the blade upright before his face, slid onto his shoulder): his
  crown carried with it is where his hat goes (`CROWNS`).
- **In the game** (`src/rendering/newBroSwingFx.js`, called from the effects'
  swing stand-in): by the swing's own 8-way facing (five drawn, three
  mirrored), where today's picks one of three sheets by the aim's main axis;
  his hat, hair and beard (his own) on his crown, no cape or eye style (as on
  his run and standing); the cut that follows the thumb by his own turn
  (`SWEEP`: the mirror facing you or away, the frames run back otherwise);
  other players' swings his too. Today's swing (its body, torso and blade
  strips, their colour numbers, the swing's armour and shirt) is never loaded
  beside it. No armour or shirt is drawn over him while he swings, as on his
  run and standing.
- **The sword before his beard** (the owner: *"Sword needs to be in front of
  beard"*): his hat, hair and beard are pieces laid over him, so at first they
  covered the blade wherever it passed his face. The tool now marks the
  frames whose strip has the sword over his head (a blade before his face, or
  over his crown) or, facing you, down-left or right, over his chest under
  his chin where his beard hangs (`before_him`, `FRONT`); the game draws the
  sword over his head pieces in those frames and under them in the rest (a
  blade up behind his head stays under his hat). Seen from behind, his fists
  beside his head are not his head: the sword there stays under his hat.
  Frames over: facing you 1, 3, 4, 5, 8; down-left 1, 5, 8; right 2 to 4;
  up-right 2 (counted from 1).
- Check: `mp-newbro` part 11 (the ten sheets fetched and none of today's; the
  eight ways, each frame his, the sword over him, his hat and beard on, the
  sword over or under his head pieces as `FRONT` says; a picture of each
  frame).

### His dodge roll, the next motion: its prompt (v2.3.7165)

After his sword swing, the mannequin page's step 9 asks Gemini for his dodge
roll (the owner, offered the roll or the bow shot next: *"Go recommended"*),
drawn as the swing was: one picture a direction, 8 frames in a row, all five
directions. For each, two pictures: his standing figure that way round
(step 7's `hit-look-<dir>.png`, saved under a roll name) and the motion
(`roll-guide-<dir>.png`), with words that change with the direction (`app.js
rollPrompt`, the turns `HIT_TURN`'s).

- **One forward roll on the spot**, keyed on the swing's plain figure (right
  arm and leg blue, left orange, a nose and boots) by
  `tools/art/figure-render/roll-guide.mjs` and filmed from the five facings:
  crouched, the dive onto his hands, his shoulders down, over his back in a
  ball, onto his feet, crouched, rising, standing. Each frame is a pose in
  his body's frame (`KEYS`: his back's curl, his chin's tuck, his hips and
  knees, where his hands go, by two-bone IK, or holding his shins), the
  whole body then turned forward by `roll` degrees and set down on the
  ground, centred front to back: the game moves him along the roll
  (6 px a frame), so the art stays on the spot.
- **Nothing in his hands**: the game hides the sword while he rolls (v2.3.2925:
  *"When dodge rolling hide the great sword"*). Its last frame is his
  standing, as today's roll's last frame is (`dodge-<dir>.png`, 9 frames,
  played once over the roll's window).
- Laying it in waits for the owner's strips. Today's roll has two sheets
  (`dodgeSheetDir`: south's for south and north, east's for the sides), so his
  is five facings where today's has two, and the roll faces where it goes.

### His armour and shirt, a test on his standing: its prompts (v2.3.7165)

The owner, offered the roll or an armour test first: *"Armor first"*; then:
*"This is an opportunity to much improve the armor (and shirt) I don't want it
looking like a badly drawn cartoon"*. So the mannequin page's step 10 asks
Gemini for NEW armour and a new shirt, described as real, well-made armour in
his painted style; today's pieces are never attached or described. Each is an
EDIT of his standing (`his-standing.png`), as his beard was, so it fits him
and is cut out as the difference (`newbro-beard.py`'s way of lining an edit
up with the picture):

- **A, the legs** (a new chat): steel thigh plates, knee guards and greaves
  over his trousers, his boots showing. Its cut: A less his picture.
- **B, the chest** (the same chat, on A's picture, so they match): a
  breastplate and backplate, shoulder plates, arm plates, gauntlets and a
  short mail skirt over the leg armour. Its cut: B less A, so the legs' layer
  is whole under the skirt and the chest's is drawn over it.
- **C, the shirt** (a new chat, on his picture): a plain light grey T-shirt,
  tinted in the game to the picked colour as today's white tee is.
- **Steel, made copper in the game**: today's copper set is the steel art in
  another metal (`gearVariants.js`; one tier in the game at a time,
  `gearCatalog.js`), so a later metal is the same drawing.
- **A test on his standing first**: if it comes out well, each motion gets the
  same edits, with the standing armour attached so the design stays the same.
  The cost then: about three edits a strip (legs, chest, shirt) for each
  motion's five strips.

### His armour and shirt laid in on his standing (v2.3.7165, `?newbro=1`)

The owner sent the three edits (2026-12-11), each five facings in a row
(`docs/design/owner-2026-12-08-mannequin/gear-{legs,chest,shirt}-gemini.jpg`).
`tools/art/figure-render/newbro-gear.py` cuts them:

- **Lining up**: one scale for each picture from the crowns and boots, each
  figure's place from its legs (B's figures touch at the pauldrons, so they
  are found by their legs, not as separate shapes), nudged over his head,
  its colours matched there.
- **The cut**: what changed, by colour more than brightness (the mail in
  shade is close in brightness to his olive trousers), and by each pixel's
  own difference (the mail's texture); the picture's white ground and a
  light edge past his outline removed; holes filled; specks dropped; any
  skin or trouser colour over his own skin or trousers (or his boots) left
  out. The layers hold metal and cloth only.
- **Out**: `public/sprites/newbro/gear/<layer>/<dir>.png` (128, the world's)
  and `<layer>/hi/<dir>.png` (256, the menus'), 256 colours each, in his
  standing's cells; `src/rendering/newBroGear.js` the facings found. The tee
  is made a grey tint base (its 95th-percentile light at white), so a picked
  shirt colour multiplies over it as today's white tee.
- **In the game** (`src/rendering/newBroGearSheets.js`): on his standing a
  worn greave, plate or tee is his piece, placed as today's (the body's
  transform; legs, then the tee, then the plate; the tee hidden under a
  plate, the owner's rule for today's), the metal coloured by today's tint
  (copper a multiply over the steel). Asked for at the draw
  (`entityRenderer.js _placeGear`), never inside `gearDrawFrame`: the masked
  bakes read that and cut the body under a piece, and his is drawn whole.
  The menus' figure draws the same pieces from their 256 copies. Loaded
  behind the loading screen; 15 pictures of 128 held.
- **Today's chain belt**: it is painted only into a run's masked bake, and
  his run has none, so with the switch on its five run sheets are no longer
  loaded (`gearSheets.js preloadBeltSheets`) or waited for
  (`beltHold.js beltHoldsJog`, which held his run as standing while they
  came). The phone test caught them loading once he wore a plate and
  greaves.
- **Not yet**: his run, getting hit and swing wear none (as before, and
  today's never); no pattern or print on his tee; no shoulders or helmet
  of his. If the owner likes the standing, each motion's strips get the same
  three edits.
- **Checks**: `tools/guards/newbro-gear.test.mjs` (the files, their form and
  size, the tee a tint base, where they are asked for, the preload) and
  `mp-newbro` check 12 (each set and facing standing: his pieces, on his
  body; copper a tint steel is not; none running; the menus; pictures
  `gear-<set>-<dir>.png`, `menu-gear-<dir>.png`).
- **Seeing it without the Test panel: `?tryon=copper`** (iron, steel,
  blacksteel too). The owner pressed the panel's kit and no armour came:
  its line read "Key rejected (401)", the key saved on the preview's page
  refused. They asked: *"Is there a better way to do this? Feels like
  wasting time"*. With `?tryon=<metal>` in the address he is DRAWN in that
  metal's plate and greaves, nothing owned: `gearCatalog.js TRYON`, asked
  first in `syncArmorLayers` (the drawn layers' one writer), so the world,
  the menus' figure and other phones agree; the bag, the stats and the
  worker are untouched. A phone run (`newbro=1&tryon=copper`, today's
  default look) saw him standing in his copper pieces, the menus' figure
  too, with an empty bag; the guard's check 7 holds the read.
- **The owner's word on it, and a second try** (seen through `?tryon`):
  *"I think the armor is too small on the screen. It needs to be larger.
  I also done like the hole in the back so you can see the pants of the
  character"*. The first prompts asked for plates *"shaped to his legs ...
  not chunky, not bulky"*: at the game's size it read as little more than a
  colour on him, and from behind his trousers showed at the seat and
  between the leg plates' straps. The page's step 10 now has a second try:
  A2 and B2, Gemini's edits OF the two pictures the armour was cut from
  (`newbro-gear.py --page` hands them back as
  `public/tools/mannequin/armour-{legs,full}-now.jpg`), bigger and standing
  out from him, closed all round, the mail skirt to mid-thigh; the cut is
  unchanged (legs = A2 less his picture, chest = B2 less A2), the tee kept.
- **The second try, laid in** (`docs/design/owner-2026-12-08-mannequin/
  gear-{legs2-gemini-front,legs2-gemini-back,torso2-gemini,chest2-gemini}.jpg`):
  Gemini REDREW him rather than edited the pictures: A2 came back in two
  pictures (three figures facing you, two from behind), the owner added a
  torso-only one (*"I also included just torso on if helpful too"*), and
  B2 (the whole set) is kept as the reference. Gemini drew A2's down-left
  figure facing down-RIGHT; laid over his down-left figure it doubled his
  face, which the owner caught in the first rough cut (*"It looks like
  you're confusing Southwest with southeast on some of your
  placeholders"*). `newbro-gear.py` now: joins the pictures and whitens
  their stray bottom lines (they had put the boots at the edge and the fit
  3% out: 9 px off, now 3); flips the turned figure back (`--flip
  legs:southwest`); cuts the chest from the torso picture against HIS
  picture (`--chest-on him`); and for a redrawn picture (`--redrawn`) keeps
  only the armour's own colours (none of Gemini's skin, lit trousers, head
  or boots; its pale haze by the legs is ground), evens the steel to one
  grey all round (the views from behind were bluer), and fills wherever his
  trousers would show between the leg plates with a dark padding (the
  owner's "hole in the back"). The shirt is unchanged. The command is in
  the tool's header.
- **The cleaner cut** (the owner, of that laying-in: *"The cuts aren't very
  clean"*: white slivers by the armpits, red scraps of Gemini's arm, a
  ragged edge). A piece is now the SHAPE of its plates, not the pixels that
  happened to differ from him: the plates joined over their seams, their
  spikes and slivers opened away (`PIECE_CLOSE`, `PIECE_OPEN`); a light
  patch touching the ground is ground (`SOFT_WHITE`); inside the shape,
  what is not armour is the padding's grey (`dressed()`); and round it one
  fresh outline colour, one pixel wide at each sheet's own size
  (`outlined()`), as his own outline is. Before and after, world and menus,
  went to the owner.
- **His feet** (the owner, of the cleaner cut: *"It looks better but the
  feet stick out and aren't aligned"*). Gemini's greaves flare out over ITS
  boots, which are not where his are, so the flares landed beside and
  across his feet (and the padding caught his boots' olive specks as
  trousers). A greave now ends on HIS boot (`on_his_feet()`,
  `legs_room()`): in his boots' rows no wider than his boot's shaft and
  `FOOT_SIDE`, down over it `FOOT_OVER` of its height (a column by his
  sole's flare or toe is not the shaft: it set the spurs of the first
  try), its bottom edge smoothed (`FOOT_SMOOTH`). His own boots show whole
  below in every facing, and the padding keeps off them.
- **The third try, in the game** (the owner: *"Use these instead. The armor
  cuts looked really bad. These should be better"*; `gear-legs3-gemini.jpg`,
  `gear-chest3-gemini.jpg`, `gear-full3-gemini.jpg`, 2026-12-11). This time
  each picture is a faithful EDIT of his standing (his proportions, only the
  armour changed): the leg armour alone with armoured feet over his boots,
  the chest alone over his own trousers, and the whole set (a reference).
  So the plain difference cut again (no `--redrawn`), with three fixes:
  the chest stops at his waist (`CHEST_ROWS`: Gemini repainted his trousers
  darker from behind, and the cut took them); no skin, trousers colour or
  green in any armour (the waistband's dark-green shade under the chest
  plate, which is drawn over the hip plates); and an armour keeps Gemini's
  OWN colours (`lined_up` shifts an edit's colours to match his skin, which
  turned the steel blue: blue less red 20, Gemini's 0), the cut still judged
  in the matched ones (judged in Gemini's own, its dark lines read green
  and their gaps showed his trousers). The second try's `--redrawn` path
  stays for a redrawn picture.
- **The fourth try, bulked up, in the game** (the owner: *"Actually I'd
  prefer if you use this bulked up version. I don't like the dainty armor
  look"*, then *"Let me see if this works better. I had it extract just the
  armor"*; `gear-{legs,chest,full}4-gemini.jpg` and the armour alone,
  `gear-{legs,chest,full}5-gemini.jpg`, 2026-12-11). Gemini redrew him
  bulkier on a wider picture, then gave the armour alone on white, standing
  exactly where it stands in those (offset 0, 0). `--alone LAYER:PATH`: a
  piece's shape and colours come from the armour-only picture (its white
  ground cut away: its own clean outline, no body to tell apart), its fit
  from the bulked picture (`fitted_as`), and where that picture shows
  Gemini's skin (his neck in the collar, his arm before the breastplate
  side on) is a hole. Two more: a layer is looked for out to halfway to ITS
  picture's neighbours (`their_rooms`: at his own midpoints the bulky
  shoulders were cut off flat), and his picture has white margins
  (`PAD_X`), as the end figures' plates reach past its edges. The armoured
  feet cover his boots (`--shod` keeps them on a redrawn layer).
- **Behind his arm** (the owner: *"On east, behind the arm armor got
  erased"*): Gemini's bulked arm is thicker than his, so cutting an
  armour-alone piece wherever ITS arm hung left a hole behind his thinner
  arm side on (the back plate, the shoulder guard's lower rings, the hip
  plate behind his hand). An armour drawn alone is now cut only where his
  own skin is there too: his arm in front of it, the plate filled in behind.
- **His arms bulked too** (the owner, of it on him: *"Arms look too
  skinny"*): his own thin arms under the bulky plate. Gemini's bulked arms
  are cut off the fourth try's chest picture as their own layer
  (`gear/arms/`, `newbro-gear.py --arms`), each bent so its fist lands on
  HIS fist (the sword's grip is cut round his: `NEWBRO_FISTS`), and drawn
  OVER the chest piece save their top share (`ARM_TUCK`), tucked under the
  shoulder guard. They are skin, so they take the player's skin as his body
  does (their palette rows: `newbro-roles.py --only gear/`), never a metal's
  tint, and are drawn only while his chest piece is (`placeNewBroArms`, in
  `leaves/entity-look.js`: entityRenderer.js sits at its size line, so the
  arms add no statement there; the menus' figure the same; held by
  `newbro-gear.test` 8 and `mp-newbro`).
- **The owner's yes** (shown him in steel and copper, the world's six ways
  through `?tryon=steel` and the menus' five, after *"I don't know if the
  armor looks good or not the test panel never works for me to get armor"*):
  *"Yeah those look good"*. The standing armour is done; the motions next.
- **Side on, less round** (the owner, after: *"Actually east idle armor
  looks a bit fat. Like a rounded body"*): Gemini bulked his whole figure up
  for the armour, deeper side on than he is, so the pieces fitted to it stood
  out a body's depth past his front and back (east, the menus' 256: a 56 px
  breastplate over his 34, 49 px of thigh over his 28). Side on, an armour
  drawn alone is now squeezed front to back (`side_squeezed`,
  `SIDE_SQUEEZE` east 0.78 a side, around his middle), each side less where
  that would bare what of him it covered (`SIDE_COVER`: his boots under the
  sabatons), smoothed down the figure: the breastplate 44 px, the thigh 39,
  about a quarter over him as the other facings' plates are over him. Only
  east (and its mirror, west) changed; the arms' shoulder tuck re-cut with it.
  The owner, shown it: *"Looks good. What's next"*.

### His armour on his run, a test facing you first: its prompts (v2.3.7165)

The card's plan once the standing was liked: each motion gets the same
edits, the standing armour attached so the design stays the same. The run
first (the motion seen most). The mannequin page's step 11, one direction at
a time, facing you first as a test, the others once it comes out well:

- **Two pictures**: the owner's own Gemini run strip for the direction, on
  white (`run-strip-<dir>.jpg`, THE picture `newbro-strip.py` cut his run
  from, so each armoured frame lands on the frame it was cut from), and the
  design, the fourth try's whole set on him (`armour-design.jpg`, a copy of
  `gear-full4-gemini.jpg`); both by
  `tools/art/figure-render/run-armour-pictures.py`.
- **Four edits** (`app.js runArmourPrompts`, the frame count and the turn
  changing with the direction: running right 12 frames, the rest 8):
  A, the armour on him with his arms as thick as the design's (the fit,
  and his arms); B, in the same chat, the chest armour alone; C, the leg
  armour alone (their shapes and colours, `newbro-gear.py`'s `--alone`
  way, as the owner made them for his standing: *"I had it extract just the
  armor"*); D, in a new chat, the plain grey tee.
- **Laying it in waits for the owner's pictures**: a run's armour is a
  sheet a layer a facing, a frame for each of his run's, drawn over his run
  frame by frame (today his run wears none). The arms there follow his run's
  hands frame by frame (the weapon held running is placed by its hand,
  `getJogForwardHand`).
- **Facing you, laid in** (the owner: *"Run"*, then the four edits: the tee,
  the leg armour alone, the chest armour alone, the armour on him;
  `docs/design/owner-2026-12-08-mannequin/run-south-arm-*-gemini.jpg`).
  `newbro-gear.py --run south` cuts them on his run strip's own frame
  places (`newbro-strip.py placements`, the frames found in Gemini's strip
  by their legs), every layer one strip, 8 frames of 128
  (`public/sprites/newbro/gear/<layer>/run-south.png`). His arms in the
  armour are Gemini's own as drawn (`arms_run`: no bend onto his fists;
  his run's fists move every frame). `newBroGear.js RUN_FACINGS` names
  what is drawn; a piece is the body's frame at the body's index
  (`newBroGearFrame`, pose `jog`), and the other facings run bare until
  theirs come. The tee holds only greys and darks (Gemini's smaller run
  picture left warm edges by his ears, neck and fists that took the
  shirt's colour; `newbro-gear.test` 9).
- **Frame 8** (the owner, shown the preview: *"Frame 8 of armor run might
  need nudged down a few pixels it armor covers his chin"*): Gemini drew
  that frame's collar higher than the rest; its plate and the arms cut with
  it moved down 3 px (`RUN_NUDGE`), sitting as frame 4's. Step 11's first
  prompt now asks for the breastplate's top at the base of his neck in
  every frame, for the other four facings (the owner: *"Can you give me
  more prompts meanwhile to finish armor run"*: they are step 11's
  direction buttons).
- **All five facings** (the owner's four other sets, down-left, right,
  up-right and away, after *"Can you give me more prompts meanwhile to
  finish armor run"*): cut the same way. Three things the cut learned:
  - **The chin** (`chin_nudge`, `CHIN_FACES`): where his face shows (facing
    you, down-left, right), a frame's plate and arms move down until the
    collar sits no more than a row over his chin line (the dark outline
    closing his face, in his head's middle columns), at most `CHIN_MAX` 6;
    Gemini drew the collar up over his chin in most down-left frames, and
    facing you in frames 2 and 6 (3 px each) as well as 8. From behind the
    backplate's collar meets his skull, as drawn.
  - **Loose specks** (`RUN_SPECK` 12): the collar's top, cut round Gemini's
    neck, left a few loose pixels that, once lowered, read as stubble under
    his chin; a plate's or arm's patch under 12 px apart from it is dropped.
  - **Running right's twelve** (`run_figures`): Gemini's twelve runners
    stand so close their legs overlap, and finding them by their legs found
    7. A run edit is Gemini's of his own strip with the frames where they
    were, so its figures are then his own, scaled to the edit, and each is
    lined up on his head as before. Side on, the plate and leg armour are
    squeezed front to back as his standing's are (`SIDE_SQUEEZE` east).
  - **Its memory** (only with `?newbro=1`): the 20 strips are drawn as full
    colour pictures, about 15 MB on the graphics chip (estimated: 4 bytes a
    pixel and the mip chain), where today's walking armour is never on the
    chip (MEMORY-MAP's armour row). Putting his pieces on colour numbers is
    the next memory step for his armour, before the switch could become
    everyone's.

### His colours: a player's skin, trousers and boots on him (v2.3.7165, `?newbro=1`)

The owner asked whether he *"can be recolored and used with other art traits"*
(the proof had drawn him in his own colours), then, of the first test
pictures: *"Black character idle east and southwest has eyes getting
recolored. Also spot on south and southwest boot when jogging identified for
recoloring when it should just be black outline of boot"*.

- **By his palette, never his pixels**: every sheet of his is a 256-colour
  PNG, and `tools/art/figure-render/newbro-roles.py` gives each palette colour
  a role offline (keep, skin, trousers, boots), written to
  `src/rendering/newBroRoles.js` with a hash of the palette it was made for.
  In the game a look is the same file with its PLTE colours changed
  (`src/rendering/newBroLook.js`): no pixel read or written on the page.
- **The roles**: by colour first (skin's and trousers' hues, the greys and
  blacks kept), then by where the pixels are: a colour used almost only on
  his boots (the dull olive glints) a boot's; a few pixels of a colour drawn
  where it does not belong moved to the nearest colour that does (the tool
  rewrites the PNG then: 0 to 150 pixels a sheet).
- **His eyes** (the owner, after the first fix: *"Dark skin east still needs
  the whites of his eyes fixed"*): an eye's white (and a tooth) is a fifth
  role. His whites are painted warm, a pale orange in the east facing's
  shade, so kept as drawn they read as an orange eye on a dark skin; in any
  skin but his own they are now a white at their own shading
  (`newBroLook.js` `EYE_WHITE`), in his own drawn as drawn. A white is found
  from the pupil (dark and grey: his other dark lines are red-brown): light
  and less orange than his skin, in the pupil's rows (on the portrait a
  little past its ends, inside the lid lines), in the east facing only
  behind the pupil (in front is his cheek's light), never in a facing that
  shows the back of his head. His olive irises are kept too (before, a
  player's red trousers reddened them). A colour used both in an eye and
  elsewhere (his crown's light) is copied into a free palette entry, so no
  pixel of his own look changes colour for it.
  Run it again after any sheet of his is redrawn: a sheet whose palette no
  longer matches its hash is drawn in his own colours.
- **The maths** is today's recolour's (brightness over the role's ref, times
  the picked colour); his refs are today's scaled to his own art.
- **Who wears it**: you and the other players, on his run, standing, getting
  hit, sword swing and in the menus. Townsfolk keep his own colours: their
  twenty-odd looks would hold about 40 MB. Yours is made behind the loading
  screen; up to six looks are held, a look nobody has drawn for 2 seconds
  freed for a new one.
- **Checks**: `tools/guards/newbro-look.test.mjs` (the files and their roles
  agree, the maths, the PNG's check number, the cap) and the phone test
  `mp-newbrolook` (the darkest skin, black trousers and red boots: his frame
  in the look running, standing, getting hit and swinging, darker than his
  own; townsfolk in his own; the menus' figure; pictures in
  `test-results/newbrolook/`).

### After it landed: the sword hand and running right (v2.3.7166, `?newbro=1`)

PR #2648 landed on `main` by the fast lane (the owner: *"Push to main"*).
Then, on his phone:

- **A red blob at the sword hand** (the owner, his south run, a greatsword
  out, a red skin and dark plate: *"On South run there's a big reddish blob
  by his hand where he holds sword"*; then *"It's just a badly cropped hole
  for the hand holding the sword so it's showing through his armor"*).
  Today's hand cap draws a circle of the BODY's own picture over a sword's
  grip so the fist wraps it (v2.3.185), and the arm capsule the body's arm
  over a slung shield running right (v2.3.200). His armour is layers over
  his bare body, as the tee is (the cap was already off under the tee,
  v2.3.749), so over his plate the cap stamped bare skin. Neither copy is
  drawn while a piece of his armour is on him (`newBro.js` `newBroDressed`;
  `entityRenderer` `handCapEligible`, `useArmCapsule`); bare, as before.
  `mp-newbro` 12 reads it standing and running.
- **Running right, each frame half as long again** (the owner: *"I think
  east jog can be better by just removing some frames from that run. It
  looks silly"*). Its twelve drawn frames were cut to eight, then to nine
  (frames 2, 6 and 8, the owner's pick), and the owner: *"No the before
  looks better"*, then *"I think the problem isn't with the animation I
  think it's with the speed it's set per frame. Try slowing down east frame
  speed by 50%"*. All twelve are kept (the cutting tool went with them);
  `newBro.js` `FRAME_SLOW` gives a facing's frames a length of their own:
  running right and left, 1.5. Its twelve frames over two footsteps at
  south's pace showed 62 ms each, south's eight 92; now 92 too, a loop of
  1107 ms. His speed over the ground is still the move's, so his footsteps
  running right now fall slower than south's (`newbro-frame-times` 6 holds
  the exception to east alone).
- **Found**: `newbro-roles.py` run on `main` today rewrites three sheets it
  did not write last (`portrait/stand-east`, `swing-north`, `swing-south`:
  the eye-white copy into free palette entries), the portrait's hash with
  them, and the trousers' ref by 0.1; all left as they are here (the game
  draws each sheet as its hash says).

### His armour swinging and getting hit: its prompts (v2.3.7167)

His armour is drawn on his standing and his run only (`newBroGearSheets.js`
`newBroGearFrame`: `stand` and `jog`), so in a fight it came off him for
every swing and every flinch. Offered the dodge roll's armour or this next,
the owner: *"Yes add step 12 for swing and hit armour"*.

- **Step 12 on the tool page** (`public/tools/mannequin/`, `#act-armour`):
  step 11's four edits (A, the armour on him with the design attached; B,
  the chest armour alone, and C, the legs alone, in the same chat; D, the
  tee, in a new one) on each motion's own strip, picked by motion (sword
  swing, getting hit) and direction. Its words: `app.js`
  `actArmourPrompts`; its pictures: `swing-strip-<dir>.jpg` and
  `hit-strip-<dir>.jpg`, the owner's own Gemini strips the game's were cut
  from (`newbro-swing.py`, `newbro-hit.py`), on white at their own size, by
  `tools/art/figure-render/run-armour-pictures.py` (the run's unchanged).
- **The swing's sword stays magenta**: it is the colour `newbro-swing.py`
  keys the sword's own sheet by (the game draws a sword of the worn metal in
  front of him). A keeps it untouched and in front of the armour; B and C
  leave it out and paint the armour whole behind it; D keeps it.
- **The swing facing you first, as a test**: once its four pictures lay in
  well, the other nine (two motions by five directions, less the first).
  Laying them in needs `newbro-gear.py` to learn the swing (its frames are
  wider than his standing's, the sword's layer) and the hit (six frames),
  and `newBroGearFrame` to draw them on those poses.

### Copying the references for Gemini (v2.3.7168)

Steps 11 and 12 of the [mannequin tool](https://brotown.net/tools/mannequin/#act-armour)
have Copy and Save controls under each picture. Select a motion and direction,
then paste picture 1, picture 2 and prompt A into Gemini in order. Paste each
before copying the next. For B and C, stay in the same chat. For D, start
a new chat with picture 1 only.

The browser copies the full strip as a PNG at its original dimensions. Save
keeps the original JPEG and filename when image copying is unavailable.
Changing direction clears the old confirmation. The page does not send
pictures to Gemini or change any game assets.

Run `node tools/qa/art/mannequin-copy.mjs` from the repository root to
check the three motions, five directions, four prompts, both references
and the Save fallback in Chromium.

### Step 12 sword and hit equipment (v2.3.7169)

The five sword directions are complete. Each has eight poses. The three
mirrors use the same frame as the body, including when a cut plays in
reverse. Preview with `?newbro=1&tryon=steel`. The hit set has six poses
in each of the same five directions and uses the same three mirrors.

- The 20 source JPEGs live in `docs/design/owner-2026-12-08-mannequin/`
  as `swing-<direction>-arm-{a,chest,legs,shirt}-gemini.jpg`. A shows
  where the chin and arms pass in front of the plates. B and C provide
  the two metal pieces, and D supplies the tintable shirt. The four
  additional bare reference strips matched the mannequin inputs.
- Run `node tools/art/figure-render/newbro-swing-gear.mjs` with Node 22+
  and ImageMagick 7 to rebuild the 15 indexed sheets. Append `--check`
  for a byte comparison. The per-pose registration matches the existing
  swing body. Recheck those anchors if the base strips change.
- `newBroSwingFx.js` loads the equipment with the painted swing and
  reuses the effects renderer's sprites for both local and remote
  players. A chest plate hides the shirt. Greaves are independent.
  The blade retains the weapon tint and passes behind the gear on
  the far side of the body.
- Run `node tools/guards/newbro-gear.test.mjs` for coverage and palette
  checks. After a build, `node tools/qa/mp/run.mjs newbro` captures
  the eight directions under `test-results/newbro/`.

The 20 hit originals sit beside the sword originals as
`hit-<direction>-arm-{a,chest,legs,shirt}-gemini.jpg`. Each 3×2 grid reads
left to right across the top row, then the bottom row. Northeast uses the
owner's corrected armor set and the matching northeast shirt.

- `node tools/art/figure-render/newbro-hit-gear.mjs` maps all four passes
  together onto the six existing hit frames. Use `--check` to compare
  all 20 indexed sheets without writing them. Recheck registration against
  the body if the sources change.
- The exposed arms in A keep fingers in front of the plate. The first
  two south poses bring the wider armored fists back to the body's wrists.
  Regenerate the skin palette metadata after a rebuild with
  `python3 tools/art/figure-render/newbro-roles.py --only gear/arms/hit-`.
- Chest armor hides the shirt. The greaves remain independent. All pieces
  follow the body's frame, mirror and scale throughout the 250 ms reaction.

## Part: grounded hybrid land art (tag 7540)

The owner approved quiet digitally painted eight-land terrain with biome-matched rooted terrain contact and ankle-low detail at the existing camera. Native ground uses 84 indexed land/transition A/B swatches, existing swatch IDs, no change to water or hub. Painted objects preserve the exact existing silhouettes and alpha map. Ground contacts occupy spare cells in each existing primary biome page; no new texture size, colliders, placed objects, projection changes, or interactive weed behavior. The old material route remains an explicit comparator. ART takes its third block after recording the already-used HUDC continuation; version tags remain nonoverlapping.
