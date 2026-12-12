# The art remake plan (v2.3.7089, card ART)

A plan only: no game code, nothing the game loads. Written 2026-12-02 by the
deliberation session the owner asked for: *"I want your thoughts on
regenerating the art with digital painting, recoloring, and mobile
performance in mind (particularly memory). Create a separate fable 5.2 extra
session to deliberate the plan on that."*

**The world's look is decided (2026-12-03): painted.** The owner, at 06:19
UTC, on his painted meadow in the game: *"Change now"*. Part 11 has what the
trial measured, the order he makes the world in, what a builder does before a
painted ground lands for good, and the questions now open. Parts 1 to 10 were
written the evening before, while the look was open: where they say "if
painted", that is now the case, and the ground's prompt words in 3c are
corrected by the trial's lesson.

## The one page

**The recommendation.** Yes: remake the art cleanly, a proof before every
phase, with three rules fixed before the first picture. Done this way a
remake costs the phone no memory at all.

1. **Paint the thing, not the sunlight.** A picture is painted in soft, even
   light. The game's own light gives it depth, by day and by night. Measured
   on your painted bro: his sunny side is 19% to 34% lighter than his far
   side (today's bro: 4% to 12%), and the game's light adds about as much
   again on top. That is the "visibly both" look. The fix is words in the
   prompt, and a step in the Studio that measures the painted-in sun and
   levels it.
2. **A part that changes colour is painted in plain light grey.** This is
   your mannequin idea, turned round: hair, hats, cloth and armour are
   painted once in grey, and the game colours them. Every colour then works
   on every piece (today a piece drawn dark cannot be recoloured at all: the
   long black hair takes no colour), and a recolour costs the phone nothing.
3. **Same size, same outline, 256 colours.** A picture of 256 colours costs
   one byte a pixel whatever its style. What costs memory is size, and
   pictures too rich for 256 colours.

**What "painted" has to mean.** Your painted bro is the model: the same
shapes and the same dark stepped outline, with the insides shaded smoothly in
a few broad planes and few colours. Measured at the game's 256 colours he
keeps his shading (1.5 shades of 255 off on average, 16 at worst; the bar is
16). The bag icons' glossy paint is a different thing: measured the same way
one icon is 3 to 7 shades off on average and 21 to 73 at worst. So the world
is painted the bro's way; the bag's icons and the menus keep their gloss,
because they are not drawn by the game's world and cost none of its memory.

**The phases** (an evening here is 6 pictures, 15 minutes each):

| # | what | pictures | evenings | memory |
|---|---|---|---|---|
| 0 | the proofs: your one ground (running), then one object, one grey afro, one run strip | 5 | 1 | 0 |
| 1 | the ground | 55 if the world stays HD pixel; 100 if painted (50 if a script makes each ground's second version) | 9; 17 (8) | +1.0 MB (the 96 colours you chose) |
| 2 | the objects and buildings | 0 to 10; about 50 if painted | 0 to 2; 8 | 0 |
| 3 | the monsters (9 drawn families, 83 strips) | 0; about 60 if painted | 0; 10 | 0, aim 2 MB less |
| 4 | the bro (about 350 frames, made as strips of 6 to 8) | about 55 | 9 | 0 |
| 5 | his armour (3 pieces, 114 sheets) | 114 | 19 | 0 |
| 6 | hair and hats (39 hats, not 778) | your favourites first, about 12; then up to 50 more | 2; then 8 | 0 |
| | bag icons, menus, effects, townsfolk | none: painted already, or they follow the bro | 0 | 0 |
| | **all of it** | about 300 if the world stays HD pixel; about 450 if painted (400 with the script) | about 50; about 74 (66) | +1.0 MB |

**A first finish line worth aiming at:** BroTown's ground and buildings, the
bro standing and running, and his afro. About 55 pictures, about 9 evenings
(an estimate): the first minutes of play are then the new look. He walks in
today's armour until its turn; it still fits, because his outline is held.

**Your decisions, in order** (each comes to you as its own question, one at
a time):

1. The grey afro as the next proof (your mannequin idea and the bounce,
   tested on one hair).
2. The world's look: DECIDED, painted (*"Change now"*, 2026-12-03).
3. Whether a script makes each ground's second version from its first (it
   halves the ground work).
4. Land by land (a land flips whole), or all the ground first.
5. Whether the game's light gets a softer step on painted pictures (after
   you have seen one).
6. How far the hats go: your favourites, or all 39.

Decided since (2026-12-03): a script makes each ground's second version
(*"Go recommended"*); the game gets a materials table (*"Build"*, part 12).

Not a decision: the bro stays the size he is. Sharper costs 20 to 90 MB,
and the phone has none to spare.

**2026-12-08: a new way for the character is proposed** (phases 4 to 6):
`docs/CHARACTER-REMAKE-PLAN.md`, a new mannequin made in Nano Banana 3,
moved by a skeleton and rendered into the frames by a script, with today's
way below as its last fallback. Phases 4 to 6 here stand until the owner's
proof decides.

---

## 1. What is decided already, and what this plan does not redo

- The order: ground, objects, monsters, the bro last.
- A remade ground's pair of pictures keeps 96 shared colours (*"Ok do 96"*).
- Proof before volume (*"Proof first"*, *"See first"*, *"Yes try one"*).
- 256 colours a picture is the standing rule (*"I won't notice at all from
  anything at 256"*), and a memory saver lands on by default.
- Running tonight: the painted style key and one painted ground (the owner
  is making them); the painted standing pose on a preview (`?paintedbro=1`,
  draft #2549); the run frames tool (ART 6); lit 2D nearly finished (card
  LIT).

## 2. What was measured tonight

Small scripts over the files in the repository and the owner's own painted
picture; section 10 says how. Numbers quoted from another session's census
are marked (census).

### 2a. The painted-in sunlight

How much lighter a material's sunny side (upper left) is than its far side,
as a share of its average brightness:

| | skin | trousers | boots |
|---|---|---|---|
| the owner's painted bro | +18.5% | +33.5% | +31.3% |
| today's bro | +9.4% | +3.6% | +12.1% |

The game's light (lit 2D) multiplies a pixel by 1.15 on the lit step and by
0.82 and 0.64 on the two shaded steps. So the painted bro already carries a
sun as strong as the game's own, and by day the two stack: the sunny side is
lifted twice and the far side darkened twice. By night, under a lamp to his
right, the painted sun is on the wrong side. ART 4 saw the same thing by eye:
"painted, then lit in steps on top: it works, and is visibly both".

### 2b. The colours a painted picture needs (no dithering, the game's own reducer)

Average and worst change of a pixel, in shades of 255, and the share of
smooth places that show a step of 8 shades or more (a visible band):

| picture | at 64 colours | at 128 | at 256 |
|---|---|---|---|
| today's bro, his frame | 1.5 / 33 / 0.1% | 1.2 / 33 / 0.1% | 0.7 / 33 / 0.1% |
| the painted bro, his frame (256 px) | 2.7 / 25 / 1.9% | 2.0 / 23 / 0.7% | **1.5 / 16 / 0.0%** |
| a painted bag icon (the log) | 5.9 / 49 / 4.3% | 4.9 / 47 / 5.2% | 4.0 / 31 / 2.3% |
| a painted bag icon (the slime) | 4.6 / 39 / 6.6% | 3.7 / 25 / 2.4% | 3.0 / 21 / 0.9% |
| a painted bag icon (the ore rock) | 9.6 / 70 / 8.7% | 7.5 / 64 / 9.5% | 6.0 / 56 / 8.0% |
| a painted bag icon (the potion) | 12.8 / 92 / 4.4% | 9.6 / 91 / 6.4% | 7.3 / 73 / 10.4% |

What it says:

- Paint in broad planes of a few colour families (the bro: skin, olive, grey,
  the outline) fits 256 colours with nothing to see. It needs about twice
  the colours pixel art needs for the same result: at 64 it shows bands.
- Glossy paint with many colours, glints and sparkles (the potion) does not
  fit 256 colours a picture. (The icons were measured cut out of the key
  picture, each about 200 px: a fair sample, not the game's own files.) In the world it would either band or, worse,
  fall back to four bytes a pixel (the game does that silently to a picture
  past 256 colours).
- So a painted GROUND at 96 colours for its pair is the number to watch on
  the owner's trial picture. If it bands, the fix is in section 5d (one
  palette a land), not 256 colours a ground (+9 to +15 MB, census).

### 2c. What the art holds, from the files

Every PNG's size read from its header. "As numbers" is one byte a pixel, the
form the game holds a picture of 256 colours or fewer in.

| kind | files | as numbers, if all were loaded | what a phone really holds |
|---|---|---|---|
| ground | 100 pictures of 1024 x 1024 | 100 MB | 54 pieces near you, 8.1 to 8.7 MB on the chip (census), and the ground builder's 21 MB |
| objects | 40 pages | 22.1 MB | the pages near you, about 8 MB (census) |
| objects' shapes for the light | 141 | 5.1 MB | a sixteenth of each picture loaded |
| monsters | 83 strips, 9 drawn families | 46.2 MB | the land's monsters only: the fire goblin 6.3 MB (census) |
| the bro's body, every pose | 82 source sheets; held as 67 shared sheets | 11.2 MB | all of it |
| armour and weapons | 114 source sheets of armour; held as 94 shared sheets | 9.1 MB | all of it (the walking set in the page, the rest on the chip) |
| hair, hats, glasses, eye styles; the tee, the species' faces | 59 pieces that recolour | 1.4 MB | all of it |
| **the figure, all told** | | **21.7 MB** | about 25 MB on the chip (census of 2026-11; some is now let go while not drawn) |
| bag icons, menus | about 250 | not in the game's seven lines | only while shown |

Corrections to the facts this session was handed:

- **There are 39 hats, not 778.** The 778 files are each hat's five facings,
  its two sizes, its small pictures and its hair masks. Hair is 8, glasses 8,
  eye styles 5.
- **59 head pieces recolour**, not about 125 (hair 7, hats 39, the beard, 7
  pairs of glasses, 5 eye styles).
- **The monsters are not painted today.** The monster key asks for "chunky,
  bold pixel art with a dark outline"; the newer four were cut from the
  owner's videos. Only the bag's icons are painted.
- **The Studios do not snap to a pixel grid.** What would hurt paint in them
  is three steps: the edge forced hard (no soft pixels), the colours cut to
  64 by a coarse method, and single stray pixels removed. The Style Lab
  already has a smooth setting ("Painterly") that skips all three.
- The fire goblin's folder holds five pictures of 1254 x 1254 (1.5 MB each
  as numbers). To check: whether the game loads them.

## 3. The look

### 3a. What "digitally painted" means here

The owner's painted bro, looked at closely, is not a soft painting. It is
his pixel figure with its dark stepped outline kept, and each part inside
(chest, trousers, boots) shaded with smooth, gentle colour over a few broad
planes. His own words for it on 2026-12-02: *"high definition characters in
pixel art inspired style"*. So "painted" here means:

- **Shapes first.** Bold, simple shapes with a clean outline. The outline of
  a character or monster is dark and even; an object's is a darker shade of
  its own colour; the ground has none.
- **Planes, then gentle shading.** Each surface is a few broad planes. Inside
  a plane the colour shifts smoothly and a little. Planes meet at crisp
  edges. No airbrush haze, no blur.
- **Few colours.** A material is one colour family in about five close
  tones. A picture has at most four or five families.
- **Gentle light.** The sunny side is only a little lighter. No cast
  shadows, no dark side, no rim light, no glare: the game adds the light.
- **No noise.** No grain, speckle, photographic texture, glow or sparkles.

Each of the five is there for a measured reason: shapes and crisp edges are
what the game's light catches (section 4); planes with few colours are what
survive 256 colours (2b); gentle light is what does not fight the game's sun
(2a); noise shimmers when the camera moves and eats the palette.

### 3b. The same whichever look wins, and what differs

| | the same | differs |
|---|---|---|
| light | gentle, even, upper left; no cast shadows; the game lights it | nothing |
| recolour | a part that changes colour is painted light grey | nothing |
| size | every picture at the size it has today; 2 picture px a game px in the world | nothing |
| colours | 256 a picture at most; a family shares a palette; the Studio says "keeps its colours" or not | HD pixel needs about half the colours (64 a ground works); paint wants 96 or a land's shared palette |
| background | one flat magenta (green for pink things), cut by the Studio | nothing |
| the bro | remade from his own pictures, held to today's outline | nothing: he is the painted kind either way |
| the Studio | the colour check, the light check | HD pixel: hard edges and stray pixels cleaned, as today. Paint: soft edge kept, the finer colour cut, no cleaning |
| shading in the prompt | | HD pixel: "3 to 5 flat tones, hard-edged squares". Paint: "smooth and gentle inside a few broad planes" |
| how much is remade | the 55 grounds of the audit, the bro, his armour, hair and hats | painted also remakes the 45 kept grounds, the objects and the monsters: about 150 more pictures, about 25 more evenings |

**Overturned by the trial (2026-12-03): the owner saw the painted meadow in
the game and chose paint.** What this session leaned to the evening before,
kept as the record: the two looks
are closer than their names. After the cut to 96 colours a painted ground and
an HD pixel ground come out much alike; the game's light on the ground needs
crisp edges either way; the objects were made in HD pixel only weeks ago;
and the owner's painted bro keeps his pixel outline, so he sits naturally on
an HD pixel world. A world kept HD pixel (its 55 poor grounds made again)
under painted figures is about 25 evenings less work. What should change
this: the painted ground, in the game, on the phone, plainly looking better
than the HD pixel ground beside it. Three things to look at when judging it:

1. Are there bands or blotches in its smooth areas?
2. Does the game's light still catch the edges of its stones?
3. Does the bro stand out against it, or sink into it?

### 3c. The prompt words, a paragraph a kind, ready to paste

These are the painted look's words. If HD pixel wins the world, the Studios'
words stay as they are (`HD_STYLE`), and only the lines marked **(both)**
are added to them. Words in [square brackets] are filled in for the picture.
The Studios add their own lines after these as they do today (the size in
words, the style key's line, the background's line).

**Ground** (corrected 2026-12-03 by the trial: the first words here asked
for colour that "shifts gently" in a "calm and quiet" square, and the first
painted meadow came back flat; part 11a)

The Ground Studio's own prompt stays word for word, with its style paragraph
told this way:

> BroTown painted style: a clean digital painting for a 2D game, made of
> bold, clear shapes. Not pixel art, not a photograph, not a 3D render. Every
> shape has a crisp, clean edge: no blur, no haze and no soft fog between
> shapes. Strong light and dark at the small scale: every clump, blade,
> stone, board and crack has a clearly darker base, gap or lower edge and a
> clearly lighter tip or top, so the surface reads as raised and textured,
> never flat or washed out. The darkest gaps are much darker than the
> lightest tips. Inside a shape the colour shifts smoothly, with shadows
> shifted toward cool blue-purple and highlights toward warm yellow. [Every
> material painted as itself: the Studio's own line.] Even at the large
> scale: the whole square is one overall tone, with no big patches lighter
> or darker than the rest and no light falling across it from one side. No
> shadows cast on the ground, and no glow, fog or lighting effects: the game
> adds those. [The ground has no outlines and nothing in it stands up: the
> Studio's own line.] A small palette: three or four colour families, each
> in five or six tones from dark to light. Moderate saturation and mid-toned
> overall, so characters stand out. Seen from a steep three-quarter top-down
> angle, with no perspective.

and its quiet line this way ("broad, smooth areas of the base tones" is
gone: it asked for flat):

> The texture is even and clean: the same small shapes all over the square,
> with accents of another colour covering no more than about a tenth of the
> area, and no noise, speckle or grain.

BroTown's seven grounds are written out whole, ready to paste, in
`docs/plan/census/ART-first-evening.md`.

**Object (a tree, a rock, a prop; several to a sheet)**

> [The objects], each drawn whole and apart from the others, seen from a
> steep three-quarter top-down angle with no perspective. BroTown painted
> style: clean digital painting of bold, simple shapes. Each surface is a
> few broad planes; inside a plane the colour shifts smoothly and gently;
> planes meet at crisp edges. A thin outline in a darker shade of the
> thing's own colour, never black. A small palette: each material one colour
> family in about five close tones. Every material is drawn as itself: wood
> with a few clear grain lines, stone in facets, leaves in clumps. **(both)**
> Lit by soft, even daylight from the upper left, kept gentle: the side
> toward the light is only a little lighter than the far side. No shadow on
> the ground, no dark side, no rim light, no shine, glow or sparkles: the
> game adds the light and the shadows. No blur, haze, noise or grain.

**Building**

> [The building], drawn whole, seen from a steep three-quarter top-down
> angle with no perspective, its front toward us. BroTown painted style:
> clean digital painting of bold, simple shapes. Walls and roof are broad
> flat planes with crisp edges; inside a plane the colour shifts smoothly
> and gently. A thin outline in a darker shade of each part's own colour.
> A small palette: wood, stone, roof and one accent colour, each in about
> five close tones. Its windows are dark, not lit: the game lights them at
> night. **(both)** Soft, even daylight from the upper left, kept gentle. No
> shadow on the ground, no glow, no lamps shining, no sparkles: the game
> adds the light. No blur, haze, noise or grain. [Built by Bros: the
> Studio's own paragraph, word for word.]

**Monster**

> [The monster], whole body, [facing], standing on nothing, in the style of
> the attached monster key. BroTown painted style: a bold, readable shape
> with a clean dark outline of even thickness. Each part is a few broad
> planes; inside a plane the colour shifts smoothly and gently; planes meet
> at crisp edges. A small palette: no more than four colour families, each
> in about five close tones. **(both)** Soft, even daylight from the upper
> left, kept gentle. No shadow under it, no rim light, no glow, no sparks or
> smoke: the game adds those. Fire on it is painted as flat bright shapes
> with no glow. No blur, haze, noise or grain.

(A painted monster key has to exist first: today's key is pixel art. For a
move made as a video, these are the first lines of the video's prompt.)

**The bro (one frame, or a strip of frames)**

> Attached is my game character [a strip of N frames of my game character],
> four times its size on magenta. Repaint this exact picture. Keep every
> outline, every proportion, the pose and the place of everything exactly
> where it is, and keep the dark stepped outline as it is. [Keep every frame
> in its place: do not move, add or remove one.] Change only the insides:
> shade each part smoothly and gently in a few broad planes, in the colour
> it has now, with that colour as its middle tone. Each part stays inside
> its own colour: no white or near-white highlights, no black shadows, no
> new details, no texture. Soft, even light from the upper left, kept
> gentle: the lit side only a little lighter than the far side. No shadow on
> the ground. The magenta background (#FF00FF) stays flat and untouched.

**Armour (drawn on him)**

> Attached is [the steel chest plate] as it sits on my game character, four
> times its size: the armour in colour, the person flat bright green, the
> background magenta. Repaint the armour only. Keep its outline and its
> place exactly. Paint it as plain bare steel in neutral light grey: light
> grey as its middle tone, mid grey in the folds, near-white only on the top
> edges, no colour at all, no rust, no gold, no leather: the game colours
> the metal and adds the shine. A few broad planes with crisp edges, shaded
> smoothly and gently, and a clean dark-grey outline. Soft, even light from
> the upper left, kept gentle. The green person and the magenta stay flat
> and untouched.

**Hair and hats (the five heads of the mannequin sheet)**

> Attached is a sheet of five heads of my game character, each facing a
> different way: the person flat bright green, the background magenta. Draw
> [an afro] on every head, the same one on all five, seated where it would
> sit. Paint the part that takes the player's colour in neutral light grey
> only, like unpainted plaster: mid grey in the deep parts, near-white on
> the tops, no colour at all and nothing darker than a mid-dark grey: the
> game colours it. [Trim that keeps its own colour (a gold buckle, a red
> feather, a leather band) is painted in its real colour, strong and clear;
> nothing else on it is grey.] Bold, simple shapes big enough to read when
> small: [about six to eight curls across]. A clean darker-grey outline.
> Shaded smoothly and gently, soft even light from the upper left. The green
> person and the magenta stay flat and untouched.

**Bag icons** (unchanged: they are painted already and it works)

> [The item], one object, centred, in exactly the style of the attached
> reference: glossy hand-painted item icons, clean dark outline, soft
> shading, small bright highlights, lit from the upper left. One flat
> magenta background (#FF00FF), nothing else in the picture, no words.

**Menu art** (the menus keep their own system, `docs/LANTERN-SLATE-SPEC.md`;
this is only the style line for a new piece)

> [The panel, button or badge], seen flat from the front with no
> perspective, in the style of the attached reference: hand-painted, clean
> dark outline, soft shading, small bright highlights, lit from the upper
> left. No words or numbers in the picture: the game writes those. Its
> middle is plain, so it can stretch. One flat magenta background (#FF00FF).

## 4. Paint under the game's light

### 4a. Why "even light" is a rule and not a taste

The game's light does not read the painter's light. It makes a shape for
each picture from its outline (a rounded rise from the edge) and from the
picture's fine light and dark (bark, tiles), and it deliberately ignores the
painter's big light. Then it darkens or lightens the picture's own colours
in four hard steps. So whatever sun is painted in stays in, under the game's
sun. Section 2a measured it: on the painted bro the two are the same size.

Three ways to make them agree:

| | chosen | the other way |
|---|---|---|
| where the light comes from | the picture is painted gentle, and the Studio levels what sun is left | the game's light is turned down on painted pictures: then night and lamps do less, and every picture needs a mark saying which kind it is |
| how gentle | about today's bro: the sunny side up to about 10% lighter | flat, no light at all: dull wherever the game does not light it (the creator, portraits, a computer with the light off) |
| buildings | keep their painted light: their walls do not turn, and the game's shape for a building is nearly flat | level them too: a building with no light side looks like cardboard |

**The Studio's light check (a builder's job, the same whichever look wins).**
For a character, monster, tree, rock or prop the Studio measures the
painted-in sun as section 2a did (each material's brightness against its
place along the sun's line), shows it in plain words ("light: gentle" or
"light: strong, levelled"), and levels it to the standing strength by
dividing that slope out. It is arithmetic on brightness only, offline, and it
makes ChatGPT's uneven light the same on every picture. A proof first: the
painted standing pose with and without it, side by side under the game's
light, by day and by night.

### 4b. The four hard steps on smooth paint

Hard steps of 15% to 18% across a smooth plane are what reads as "both". Two
things help, and neither costs memory:

1. With the painted sun levelled (4a) the steps have less to fight.
2. **A trial for the lit builders: softer steps.** The same range of light
   in eight half-steps (or with no steps at all) is one number in the
   program, and the same cost on the phone. Asked for as a switch, off by
   default, so the owner can judge it on the painted pictures on his phone
   after the ground trial. Not proposed: dithering the step's edge (it
   shimmers when things move, the reason the game's colour cut does not
   dither either).

### 4c. The ground

The ground is lit by its own colours: a step of brightness between
neighbours is read as a small edge, and a step under a set size is read as
no edge at all (so the sand's speckle is not lit). A softly painted ground
has few steps over that size, so **a soft painted ground would be lit less
than today's**: its stones would lose the light on their rims. That is why
the ground's prompt above says "each has a crisp, clear edge". For the lit
builders, on the owner's trial ground: count how much of it takes a step of
light against today's same ground, and if it is much less, measure the edge
over a few pixels instead of one.

## 5. Recolour by design

### 5a. Today, in one paragraph

A recolour multiplies the chosen colour by each pixel's own brightness.
Which pixels take the colour is worked out by colour tests: fixed tests for
the body's skin, trousers and boots; for a hair or hat, its brightness
against that piece's own reference. Two faults come with it. A dark material
cannot be coloured (anything times nearly nothing is nearly nothing: long
black hair goes to a black band, TRAPS section 93). And a highlight or shadow
that leaves its part's colour family is missed (the painted bro: about 1
boot pixel in 10 stays grey under a boot colour).

### 5b. The ways, and the one chosen

| way | for | against |
|---|---|---|
| **A. Painted grey, coloured by the game** (chosen for hair, hats, beards, glasses, cloth, capes, armour) | every colour works on every piece, a light colour on what would have been drawn dark too; ONE rule for every piece (is it grey?) where today each piece has its own reference; the owner can still judge the picture by eye; nothing more on the phone | ChatGPT's grey drifts a little warm or cool: the bake takes the tint out. A trim that is itself grey (a steel buckle) needs a tap to say "keeps its colour" |
| B. Marker colours (the part in loud blue, say) | no doubt which part is which | ChatGPT shades a marker toward white and black, where its colour is lost: the missed highlights again. The picture looks wrong until baked |
| C. A second picture as a map of the parts | exact, if it lined up | ChatGPT cannot redraw the same picture pixel for pixel: the map drifts off its picture |
| D. As today (final colours, colour tests) (kept for the body) | the body is remade from his own picture in his own colours, and the game's tests already find 91% to 96% of it | misses highlights; cannot do dark materials |

And under all of them, already built and kept: on a phone a recolour never
makes a copy of a picture. A character's look is a handful of colours the
graphics chip multiplies in as it draws; a monster's recolour is one row of
256 colours. Remade art keeps that, so a new colour is free.

### 5c. How the owner's mannequin idea maps

- **The mannequin he draws on** (today: the person flat green, five heads to
  a sheet) stays. It is what seats a hat on the head, and it becomes the one
  way every worn thing is made: hair, hats, glasses, capes, and armour on the
  whole figure.
- **The mannequin as the colour-neutral thing** is way A: not the body
  painted grey, but every worn piece painted grey.
- **The body itself stays in his colours** (way D), with one fix in the bake:
  a pixel inside a part that the colour tests did not explain takes the part
  round it (a highlight inside a boot is boot). That closes the 1 in 10.
- **Armour is already this**: steel is drawn once and copper and iron are a
  tint. The remake makes it true of everything.

Which pieces: every one that is remade. The 59 that recolour today, the cape
(which cannot today), the three armour pieces and the tee. Nothing is
remade only to be made grey.

### 5d. What the owner does differently, per picture

1. For a worn piece, he attaches the mannequin sheet and pastes the prompt
   of section 3c: the only new words are "neutral light grey, the game
   colours it".
2. In the Studio he sees the piece in grey, and beside it in six of the
   game's colours with black and white among them, at once.
3. If a part took colour that should not (or kept grey that should), he taps
   it. That is all.

He never makes a second picture, never names a colour by number, and never
judges a marker-coloured picture.

### 5e. What must exist first (builders)

1. **The grey rule in the head pieces' bake**: a pixel is "takes colour" when
   it is grey (its tint under a small bar, which the bake then removes), with
   the fill of 5c. One reference for every piece.
2. **A default colour a piece**: a grey piece's "as drawn" colour is grey, so
   each names the colour it wears when the player has chosen none.
3. **A tap-to-fix page** on the phone: the parts shown as flat colours over
   the picture; a tap moves a part from "takes colour" to "keeps".
4. **The proof**: the owner's afro, grey, through all of it, in the game in
   every hair colour.

A later nicety, not needed for the plan: the chip could lean a coloured
part's shadows a little cool and its highlights a little warm (three colours
a part where it holds one), so a grey piece shades like paint and not like a
tinted photograph. No memory; one small change to the look program.

### 5f. The afro: detail, and the bounce

(2026-12-03: the bounce is no longer a setting of its own. The owner chose a
materials table, part 12: the afro bounces because it is HAIR, with a strength
number of its own. The table below is kept as the record of why the game
moves the one picture and does not draw extra frames.)

**Detail.** In the world his afro is a small picture: about 34 picture px
across (its box in the hair's 128 px frame). Detail that reads there is
shape: six to eight clear curls across, each 4 or 5 px, with a light top and
a dark gap. Finer
curls turn to noise, and noise is what the colour cut and the camera punish.
The creator and the portraits use the piece's 256 px picture, where finer
detail does show: the prompt asks for the bold curls, and the big picture
carries the fine ones for free.

**The bounce.**

| | chosen | the other way |
|---|---|---|
| how | a setting saved with the hair: how far it lags, how springy, how much it squashes. The game moves and squashes the ONE picture in step with the head's own rise and fall, which it already knows for every frame | extra frames: the hair drawn squashed and stretched, for five facings |
| the owner's work | a slider on his phone, judged by eye | 10 to 15 more pictures a hair, each drifting from the last |
| memory | none | three times that hair |
| reach | every pose at once, and any piece: a hat's brim, a ponytail, a cape's hem | only the poses drawn |

Today a head piece follows the head exactly, with no motion of its own (the
cape is the one exception: the game already swings it from the shoulders).
A builder adds the setting, the few lines that play it, and a Bounce slider
on a tool page. It is a move of a picture, not a change to the scene's
structure, so it is free for the phone's frame. If one picture bouncing
looks stiff, the second step is the afro in two pictures (the crown and the
sides) a beat apart; not before it is seen.

## 6. Memory on a phone, in numbers

### 6a. Where the phone stands

The memory check's highest reading is 207.8 MB against its line of 216.0,
and iPhone Safari dies at about 250 (which also has to hold Safari's own
share). The 8 MB between the reading and the line is the run-to-run scatter,
not room to spend. **So the budget for the whole remake is: nothing, save
the +1.0 MB of the ground's 96 colours the owner already chose.**

### 6b. The rule that makes it possible

The game holds a picture of 256 colours or fewer as one byte a pixel and one
row of colours. Style does not enter into it. Three things do:

1. **Size.** Pixels are bytes.
2. **Past 256 colours.** Such a picture silently falls back to four bytes a
   pixel. A ground piece too: where the grounds meeting in a piece hold more
   than 256 colours between them, that piece (404 x 402) costs 0.46 MB more.
3. **Rows.** Every palette is a row of one sheet of 256 rows. A remake that
   gives every object its own palette could run out, and the pictures after
   that fall back to four bytes. A family shares a row.

### 6c. Each kind: today, remade the same size, remade sharper

| kind | holds today (phone) | remade, same size | remade sharper | note |
|---|---|---|---|---|
| ground | 8.1 to 8.7 MB of pieces; the builder 21 MB | **+0.6 standing, +1.0 on the move** (measured by ART 5 at 96 a pair) | it is already at 2 picture px a game px: no | 128 a pair: +1.7 / +2.9; 256 a ground: +9 / +15 (census) |
| objects | about 8 MB near you; shapes a sixteenth more | 0 | no: already 2 px | a page of objects shares one row of 256 colours: paint may want pages of fewer objects (rows, not MB) |
| monsters | the land's own: the fire goblin 6.3 MB | 0 | no | fewer frames saves: see 6e |
| the bro, armour, heads | 21.7 MB as numbers (measured from the files) | 0 | **as sharp as the phone draws him (about 130 px tall): 1.9 times, about +20 MB. Twice as sharp: 4 times, +65 MB. The world's own sharpness (212 px): 5.1 times, +89 MB** | there is no room |
| hair and hats alone | 0.3 MB for all 59 | 0 | twice as sharp: +1 MB | affordable, and wrong: sharp hair on a softer head |
| bag icons, menus | outside the seven lines, only while shown | 0 | 0 | they stay full colour; nothing to cut |

### 6d. The bro's size

He is held at 94 picture px tall and drawn at about 130 on the phone (106
game px, at the sharpness of 1.5 the owner chose), so he is drawn a little
soft: sharper WOULD show. It cannot be paid for: the figure's sheets are
shared by his body, every pose, his armour and his stand-ins, all of which
must be the same sharpness, and together they are the 21.7 MB above. The
smallest step that shows (to 130 px) is about +20 MB; it could be looked at
again only if 20 MB is first won back somewhere else. One lead worth a builder's hour, because it may be free:
the five standing sheets already hold twice the pixels each way (they are
averaged down as they are drawn). A bro sharper only while he stands still
would use pixels the phone already holds. To check, not promised.

### 6e. Where a remake can SAVE memory

| saving | how much | how |
|---|---|---|
| one palette a land for its grounds | every ground piece fits 256 colours (3 in 300 do not today: 0.46 MB each when it happens), and a painted ground gets up to about 200 colours where a pair has 96, at no cost | the lands are apart (sea between), so a piece almost never holds two lands. A script cuts a land's grounds to one palette when they are laid in |
| monsters with fewer frames | 1 to 3 MB at a fight | a remade move keeps 12 frames at most; today's strips run to 20. The fire goblin's 21 strips are 15.1 MB as numbers |
| one palette a monster family | already so (kept) | |
| armour drawn once in grey | already so (kept) | |
| the five 1254 px pictures in the fire goblin's folder | up to 7.5 MB if they load | to check |
| the stand-in figures (sword and bow) | 4.5 MB | only if the bro's combat poses were redrawn as one body: a redesign, not proposed |

### 6f. The line for each phase

| phase | may add | checked by |
|---|---|---|
| 0, the proofs | 0 (a proof REPLACES its picture; it never loads beside it) | the memory check on its PR |
| 1, ground | +1.0 MB on the chip, already said | the memory check; the count of ground pieces past 256 colours stays where it is |
| 2, objects | 0; the palette rows' "full" count stays 0 | the memory check |
| 3, monsters | 0, and the fire goblin's line lowered by what fewer frames save | the memory check at the Flame Fields' fight (it is the check's own fight) |
| 4 and 5, the bro and armour | 0: same cells, same sheets | the memory check; the look sheets' sizes unchanged |
| 6, hair and hats | 0 | the memory check |

A phase that would rise says so in its PR with the MB and the why, as the
memory law has it; this plan gives no phase leave to.

## 7. The order and the work

### 7a. Phase 0: the proofs (before any volume)

One picture of each kind goes through the WHOLE pipeline into the real game,
as the painted standing pose did tonight.

| proof | what it settles | pictures | waits for |
|---|---|---|---|
| the painted ground (running) | the world's look; whether 96 colours hold paint; whether the light still catches it | 2 (the key, the ground) | nothing |
| the grey afro | recolour by design; the bounce | 1 | the grey rule in the bake (5e) |
| one object, in the winning look | the Object Studio's paint rules; the light check | 1 | the look's decision |
| one run strip of the bro (8 frames, facing the camera) | **the real test of the bro: does he flicker when he moves?** | 1 | the run frames tool |

**Finish line:** each proof seen by the owner on his phone, in play, and a
yes or no.

### 7b. Phase 1: the ground

- **Pictures:** the audit's 55 whichever look wins. If the world goes
  painted, the 45 kept ones would sit beside paint, so all 100.
- **A script instead of him:** every ground has two versions, A and B, which
  the game mixes. A script can make B from A (mirrored left to right and
  shifted, its seams healed). Ground has no direction, so a mirror is safe;
  not flipped top to bottom, because pebbles show a lit top. That halves the
  ground to 50 pictures, and the pair then needs only A's colours. The
  owner still paints a real B for the few grounds that cover the most
  (grass).
- **Land by land** (recommended): BroTown first, then each land, its ground
  and then its objects. A land flips whole, and the sea between lands hides
  the join. The other way (all ground first) has every land half and half
  for weeks.
- **Builders, before:** the Ground Studio's paint setting if paint wins (the
  soft edge, the finer colour cut, no cleaning); the colour check on its
  cards; the B-from-A script if chosen; the land palette only if 96 bands.
- **After each batch:** a session lays the zip in and re-bakes both Wheels
  (it deploys the worker).
- **Finish line:** every land walked on a phone; no land half and half; the
  memory check within +1.0 MB.

### 7c. Phase 2: the objects and buildings

- **Pictures:** 86 kinds, packed several to a sheet, each building alone:
  about 50 pictures if the world is painted. If it stays HD pixel, only what
  looks wrong beside the new ground (0 to 10).
- **Builders, before:** the Object Studio's paint setting; the light check
  and leveller (4a); pages that share a palette row.
- **By script:** the shape for the light, the cut, the palette, the sizes.
- **Finish line:** with its land's ground, each land whole.

### 7d. Phase 3: the monsters

- **Pictures:** only if the world is painted. 9 drawn families, 83 strips; a
  family is a key picture and a video a move: about 60 makes, about 10
  evenings.
- **Builders, before:** a painted monster key (the owner makes it); the run
  frames tool taking a monster's video; 12 frames a move at most.
- **By script:** every strip of a family on one palette; recoloured kinds are
  a row of colours, never a picture.
- **Finish line:** a land's monsters with their land.

### 7e. Phases 4 and 5: the bro, then his armour

- **Pictures:** about 350 frames in 82 sheets. Made as strips of 6 to 8
  frames a picture, not one frame at a time: about 55 pictures. Armour is 3
  pieces (plate, greaves, tee) of 35 sheets each, a set and a belt: 114.
- **The order inside:** standing (5), then running (the 121 frames he is
  seen in most), then being hit and dodging, then the sword and the bow, then
  work (mining, fishing, picking up). Armour follows the same order, so the
  walking armour is done when the walking bro is.
- **Builders, before:** the run frames tool, which must do three things to
  every frame: hold it to today's outline (as tonight's tool did for the one
  pose: 270 edge pixels filled, 118 dropped, none more than 2 px); lock its
  colours to the standing pose's (each part's light and dark matched to the
  key's, so 350 frames are one palette); and say which frames it could not
  hold. Then the two bakes a sheet, as today.
- **By script:** the head's anchor points, the armour's fit (unchanged while
  the outline is held), the light's shapes, the townsfolk (they wear the
  bro's own sheets: they change with him, for nothing).
- **Finish line:** every pose of his in the game from the remade sheets, the
  ghost audit's sample passed, the memory check unchanged.

### 7f. Phase 6: hair and hats

- **Pictures:** one sheet of five heads a piece. His own afro is phase 0.
  Then his favourites (about a dozen), then only pieces that look wrong
  beside the new bro.
- **Why not all 39 hats first:** they are small on screen, they cost no
  memory either way, and each can be remade on any later evening without
  touching anything else.
- **Finish line:** every piece the owner wears; the rest as he likes.

### 7g. What is NOT remade, and why

| what | why |
|---|---|
| the bag's icons (about 130) | painted already; full colour; not lit |
| the menus' art (about 120) | their own system and plan; not in the world |
| effects, fire, glows, the water | the game makes them; the light plan owns them |
| the townsfolk | they are creator looks on the bro's sheets: remade with him |
| copper and iron armour, monsters' coloured kinds | a tint or a row of colours |
| night versions of anything | the light does it |
| the 45 kept grounds, the objects, the monsters | only if the world stays HD pixel |

### 7h. What a script cannot do for him

- **Upscaling.** A picture blown up has no more detail and four times the
  bytes.
- **Turning pixel art into paint by a filter.** The bro proof tried two
  (tidied, rounded); the owner: *"The others deteriorated the lines"*.
- **Frames in between.** Blending two frames smears them.

## 8. The risks, honestly

1. **Drift across 350 frames.** ChatGPT redraws a face a little differently
   every time; in motion that is flicker. The outline hold and the colour
   lock take out the two biggest parts. What is left (the shading itself
   changing frame to frame) is unknown until one run strip is seen moving in
   the game: that proof decides whether the bro's remake goes on. The way
   back is cheap: any pose that flickers keeps today's frames.
2. **The outline, for 114 armour pictures.** While a body frame is held to
   today's outline, the armour's fit is untouched: proved on one pose. A NEW
   frame (a redone blurry run frame from a video) has a new outline: its
   head points can be found by script, but armour drawn for the old frame
   will not fit it. So a frame that armour is drawn on is repainted in
   place, never replaced, unless its armour is redrawn with it.
3. **Mixed looks while half is remade.** Land by land; a proof replaces a
   picture and never rides beside it. The bro changing as he moves between a
   remade pose and an old one is the same risk in small: a move's whole set
   of facings lands together.
4. **The art law would need rewording**, once, when the owner has decided:
   WORLD-BIBLE section 6's rules 2 (the frozen palette), 5 ("hard pixels
   only: no blur, no soft brushes, no smooth gradients") and 11 ("hard-edged
   facets"), its "Decided: HD pixel art", the style paragraph in `bible.js`,
   and CLAUDE.md's line "HD pixel art at 2 px a game px". Rule 10 (never
   attach the bro) is already broken on purpose for remaking the bro from
   his own picture; it still holds for the world.
5. **What would bring the black screens back:**
   - a sharper bro (6d);
   - glossy, many-coloured paint in the world: past 256 colours a picture
     falls back to four bytes a pixel, silently (2b);
   - painted grounds given 256 colours each (+9 to +15 MB);
   - a ground or object made bigger "for detail";
   - palette rows running out (6b);
   - a preview that loads a second look beside the first for a whole family
     (tonight's one pose adds 7 KB; a whole second body would add about 3 MB);
   - raw ChatGPT pictures left in a folder the game loads (the fire goblin's
     five, to check).
   The Studio's colour check and the memory check on every PR catch each of
   these before a phone does.
6. **The owner's evenings.** About 50 to 74 of them. The first finish line
   (about 9 evenings) is there so the game looks new long before the last
   hat.
7. **ChatGPT changing under him.** Over three months its pictures will
   shift. The style key and a kept set of best pictures a kind are attached
   to every chat; land by land keeps any shift at a land's edge.
8. **The game's light on soft ground** (4c): a soft ground is lit less.
   Crisp edges in the prompt; a measure for the lit builders.
9. **Grey that is not grey.** ChatGPT tints its greys. The bake removes a
   small tint; a strong one fails the piece in the Studio, with the words to
   ask again.

## 9. What a builder must build, in the order it is needed

| # | what | needed before | size |
|---|---|---|---|
| 1 | the colour check on the Studios' cards ("keeps its colours" at 256, with the number) | any volume, either look | small, a tool page |
| 2 | the grey rule in the head pieces' bake, a default colour a piece, the tap-to-fix page | the grey afro | medium |
| 3 | the materials table (part 12), which replaces the bounce setting of its own | the grey afro's bounce | its own card: four small PRs, on screen only |
| 4 | the Studios' paint setting (soft edge, the finer cut, no cleaning) | painted ground or objects in volume | small: the Style Lab's smooth setting brought to the two Studios |
| 5 | the light check and leveller | objects, monsters, the bro | medium, a tool page and a script |
| 6 | the run frames tool with the outline hold, the colour lock and its report | the bro's run strip | building (ART 6) |
| 7 | B from A for the ground | phase 1, if chosen | small, a script |
| 8 | one palette a land | phase 1, only if 96 bands | medium: the Ground Studio and a re-bake |
| 9 | the fill inside a part, in the body's bake | the bro in volume | small |
| 10 | the softer step of light, as a switch | the owner's look at painted pictures | small: the lit builders' |
| 11 | the art law's new words | the look's decision | docs and `bible.js` |

## 10. How the numbers were made

- **Sizes:** every PNG's header under `public/` read by a small script
  (width, height, whether it is a palette picture), summed by folder; one
  byte a pixel as numbers.
- **Colours:** the picture cut from its background, brought to the size
  named, and reduced by the game's own reducer (`quant256.js`: no dithering)
  to 64, 128 and 256 colours; the change of each solid pixel measured as the
  largest change of its red, green or blue; a band counted where two
  neighbours a shade or two apart before came out 8 or more apart.
- **The painted-in sun:** for each material (found by its colour), its
  brightness fitted against its place along the game's own sun line (upper
  left); the rise across the middle 90% of the material, as a share of its
  average brightness.
- **The painted bro:** the owner's own picture of 22:44 UTC 2026-12-02
  (1254 x 1254 on magenta), from the branch `claude/art-painted`.
- **Quoted, not measured here:** the memory check's readings and line
  (`tools/qa/mp/memory-budget.mjs`); what the chip holds by kind
  (`docs/plan/census/P2-memory.md`); the ground's colours against memory
  (`docs/plan/census/ART-shared128.md`, `ART-prompts.md`); the painted
  pose's outline and recolour counts (`docs/plan/census/ART-painted.md` on
  its branch); the audit's 45 and 55 (`docs/plan/census/ART-grounds.md`).
- **Estimates, to be replaced by counts:** the pictures a phase (how many
  objects share a sheet, how many strips a monster's video gives), and so
  the evenings.

## 11. After the decision: the world is painted (2026-12-03)

### 11a. What the trial measured, and what it changes here

The owner's painted meadow went into the game on a trial (ART part 7, draft
#2563, `docs/plan/census/ART-paintedground.md`). His words on it: *"It looks
better than the other way. Fine but still looks flat"*; with wind and tufts
of grass added, *"Looks pretty good"*; then, asked paint or pixel for the
whole world, *"Change now"*.

| | today's grass | the painted meadow |
|---|---|---|
| colours after the cut | 64 | 94 of the 96 |
| what the cut to 96 moved a pixel | | 2.9 shades on average |
| light and dark (brightness spread) | 0.11 | **0.04** |
| the share of it that takes a step of the game's light | 35% | **1.6%** |

What that settles:

- **96 colours hold a painted ground.** The worry of 2b is closed, and so is
  the fallback of 6e (one palette a land): not needed.
- **The Studio's own road works for a painted ground as it stands** (the
  hard seam, the cut, the cleaning of stray pixels): nothing to build there
  for the ground.
- **4c was right, and the ground's prompt was wrong.** A soft ground is lit
  hardly at all. This plan's own words for the ground ("shifts gently",
  "calm and quiet") and the Studio's ("broad, smooth areas of the base
  tones") asked for exactly that. The rule is now two lines: **strong light
  and dark at the small scale, even at the large scale** (3c). It does not
  break the first rule of the one page: a dark gap under a light tip is the
  thing's own shape; a bright side and a dark side is the sunlight.
- **This session's lean (keep the world HD pixel) is overturned** by the
  owner's eye. The work is the larger count of the one page: about 450
  pictures, or about 400 if a script makes each ground's second version.

### 11b. The order he makes the world in

The rule: **a place flips whole.** Until it is whole he sees it on a preview
link; the game itself changes a place at a time, so where he plays is never
half one way and half the other. An evening is 6 pictures.

| step | what | pictures | evenings | lands together as |
|---|---|---|---|---|
| 1 | BroTown's ground: the meadow again (with the new words), the yards, Main Street, the town square, the road, the boardwalk; then the railway bed | 7 | 1, and the first picture of the next | one landing: the whole town's ground |
| 2 | what stands in BroTown: since part 13, 4 buildings, 2 tents and 10 stalls (it was 16 buildings), and the town's props | about 12 (it was about 21) | about 2 | one landing: everything standing in town |
| 3 | the land he plays in most: its two built stretches of ground, the ground of its passes, its trees, rocks and props | about 8 | 1 to 2 | one landing a land |
| 4 | the other seven lands, one at a time, the same way | about 56 | about 10 | one landing a land |
| 5 | the waters (sea, shallows, fresh water) and the lava | 4 | 1 | one landing |
| 6 | the lands' far halves (levels 41 to 80, not built yet): 16 grounds | 16 | 3 | with those levels, when they are built |

(Counts assume a script makes each ground's second version; without it every
ground is two pictures. The objects a land are an estimate: several share a
sheet.)

Why BroTown first: every session starts there, and it is where he judged the
trial. Why the meadow again: it is the ground he sees most, the one picture
that proves the new words before fifty more are made from them, and its
first version reads flat by measure. Why ground before buildings in town: he
has already seen painted grass under today's buildings on the trial and
liked it.

Each landing of ground re-bakes both Wheels and deploys the worker, so a
place's pictures land together, never one a PR.

### 11c. What a builder does before a painted ground lands for good

One line a job, in the order needed:

1. **The art law says paint**: CLAUDE.md part 2's line "HD pixel art at 2 px
   a game px", WORLD-BIBLE section 6 (its "Decided: HD pixel art", rules 2, 5
   and 11), and the ART card, each quoting *"Change now"*, 06:19 UTC
   2026-12-03. Sizes do not change: 2 picture px a game px stays.
2. **The painted words in `bible.js`** (the ground's style paragraph and
   quiet lines of 3c, beside the HD ones), used by `ground/prompts.js`: the
   Ground Studio's cards then show the painted prompt with Copy.
3. **`process.js`: nothing for the ground.** For objects, before the first
   painted object: the soft edge kept and the finer colour cut (part 9, job
   4).
4. **The Ground Studio shows two numbers on a new picture's card**, as the
   trial measured them: its light and dark, and the share of it that takes
   the game's light, with a plain verdict ("takes the light", or "too flat:
   ask again"). Today's grass reads 0.11 and 35%; the first painted meadow
   0.04 and 1.6%; under about 0.08 and 20% is flat.
5. **The game's light on painted ground** (the lit builders): decided with
   the new meadow in hand. If it takes the light as today's grass does,
   nothing; if not, the edge read over a few pixels for the ground.
6. **The second version by script**, if the owner says yes: A mirrored left
   to right and shifted, its seams healed. Until then the game lays A in
   both places, as the trial does.
7. **The landing itself**: the painted file takes its ground's own names
   (nothing rides beside; the trial's switch retires); both Wheels re-baked;
   the edges and blends then come from the painted picture (under the trial
   they are still the pixel one's); the ten reworded briefs (#2538) in
   first.
8. **The memory check**: the 96 colours were measured at +0.6 MB standing
   and +1.0 on the move; the PR that lands the town's ground reads the check
   and says its MB.
9. **The audit page**: its 45 "keep" verdicts become "make again".

The wind and the tufts of grass are the trial's own two switches and their
own decision; a tuft sheet painted by the owner replaces the stand-in.

### 11d. The questions, one at a time, in this order

Closed: the world's look (painted); whether 96 colours hold a painted ground
(yes).

1. **May a script make each ground's second version from its first?**
   ANSWERED, 2026-12-03: yes (*"Go recommended"*; built, card ART part 9).
   It halves the ground (51 pictures where there would be 100); he paints a
   real second version only for the grounds that cover the most (the meadow
   first).
2. **Which land after BroTown?** ANSWERED, about 00:37 UTC 2026-12-04:
   the Flame Fields (the pick put to him: five ground pictures, about one
   evening; *"Go with your pick"*). Its prompts:
   `docs/plan/census/ART-flame-fields-grounds.md`, handed over after
   BroTown's six grounds.
3. **The grey afro** as the next proof for hair, hats and armour (asked
   2026-12-02, still open).
4. **Are the monsters painted too?** The decision named the ground and the
   objects. Asked when the first land's ground and objects are in, with a
   monster standing on them.
5. **A softer step for the game's light**, after the new meadow is seen.
6. **How far the hats go.**

## 12. Materials: one table for how things behave (2026-12-03)

The owner, to this session: *"Instead of piecemeal fixes like "make the afro
bounce" I'm thinking larger like game engine behavior. If things were
identified by material like "hair" etc it would be easier to just make a rule
about how they should animate automatically or under certain conditions"*.
Asked "shall the game get a materials table, proven first on hair, cloth and
leaf?": *"Build"*.

This part is the builder's brief. It needs a card and a tag block from the
orchestrator. No game code is in this document.

### 12a. The idea

Every picture that is drawn in the world has ONE material from a short list.
One table says, for each material, how it moves, how it takes the light, and
whether it takes the player's colour. A new hat, hair or bush then behaves
correctly the moment it is tagged, and a change to a rule changes every thing
of that material at once.

### 12b. What the game does piecemeal today (what the table gathers)

| what | where | how it is decided today |
|---|---|---|
| the cape swings from the shoulders as he runs | `src/rendering/systems/entityRenderer.js`, "THE CAPE TRAILS WHEN HE RUNS" (v2.3.2024; `_capeTune`, `_placeCape`) | written for the cape alone |
| the trees sway as gusts pass | `src/rendering/worldLife.js` (`gustAt` and the trees' own sway) | written for the trees |
| the meadow's wind and the tufts' lean (the trial) | `wheelWind.js`, `grassTufts.js` on `claude/art-paintedground` | written for the commons' grass |
| armour and a metal sword shine | `src/rendering/lightfx/sheenBatch.js`; copper and iron a tint | by which sheet set a picture is in |
| fire glows and is never shaded | `src/rendering/litShape.js` (`HOT_ART`, a bit a row of the colours' atlas) | by a list of picture names |
| hair and hats do not move at all | `entityRenderer.js` `_placeTrait`: pinned to the crown each frame | nothing to decide |
| a part takes the player's colour | part 5: painted grey | by the piece's own reference |

### 12c. The table

| material | moves | takes the light | takes the player's colour | its tag comes free from |
|---|---|---|---|---|
| hair | bounces (lags behind the head and squashes); a small sway in a gust | as drawn | yes, where painted grey | the hair and beard categories |
| cloth | sways from where it is pinned; trails behind a runner | as drawn | yes, where painted grey | the cape; a flag or banner |
| leaf | sways from its root in a gust | as drawn | no | trees, bushes, tufts, crops |
| metal | does not move | shines | a tint (copper, iron) | armour, a sword in a metal |
| fire | does not move (a flicker later) | glows, never shaded | no | the pictures marked hot today |
| skin | does not move | as drawn | yes (the body's own parts) | the body |
| solid | does not move | as drawn | no | everything else: stone, wood, buildings, hats |

- A hat is solid unless the owner taps another (a floppy hat: cloth).
- Each piece may carry ONE strength number (0 to 2, 1 if it has none): the
  afro about 1.5, short hair about 0.3. A slider on a tool page sets it by
  eye on his phone.
- Water is not in the table: the game draws it.
- The world's objects are listed by kind ("nature" holds trees AND rocks), so
  an object needs its own tag, or one worked out from what it is: the
  builder's call, said in the PR.

### 12d. The two motions, and when

On a phone a whole picture can be moved in two cheap ways. Both are a change
to where and how the one picture is drawn, each frame: no new picture, no
extra frames, no memory.

1. **Bounce**: the picture follows the point it is pinned to on a spring. It
   lags, overshoots a little, and squashes as it lands. What drives it: the
   pin's own movement from frame to frame (the game already knows the head's
   rise and fall for every frame of every pose), and events.
2. **Sway**: the picture leans from its root, the root staying put. What
   drives it: the gust at its place (`gustAt`, the clock and wind the trees
   already use), and for cloth the runner's speed and direction.

When: standing (still, save a gust), walking, running, landing from a jump or
a roll, being hit, a gust passing. No other conditions in the first build.

A lean is a tilt of the whole picture about its root, as the cape's swing is
today. A true bend (the tip moving more than the middle) needs the picture
drawn as a strip of pieces or by the program: only if the tilt looks stiff on
the owner's phone, and as its own PR.

### 12e. The laws it must keep

- **The frame.** Arithmetic for the figures drawn, a few multiplies each; a
  piece's material and strength are read once when it is placed, never from a
  dictionary every frame. `mp-phoneframe` once: no slower by more than 1 ms.
- **Nothing structural.** A rule moves, scales or tilts a sprite. It never
  changes visible, zIndex, a texture or a mask in the big layers.
- **A standing crowd drawn as one picture** (`peerImpostor.js`) stays still,
  as today: a rule never forces a calm standing figure out of its picture.
- **Hair under a hat.** The hair is clipped to the hat's own shape. Hair
  under a hat does not bounce on its own: it moves with the hat or not at
  all.
- **The light's shape** rides with its picture; a moved picture is lit as it
  is today.
- **No server, no wire.** Another player's hair moves by what this phone sees
  that player do. On screen only: the fast lane's.
- **A way off**: `?materials=0` draws exactly today's picture (a row of the
  switch table). The same rules on a computer.
- **Memory**: nothing. `mp-membudget` unchanged.
- **A name already taken.** `src/rendering/traits/traitMaterials.js` uses
  "material" for the colour families inside ONE piece (which pixels take a
  swatch). This table is a different thing: give it its own name in the code
  (a pure module under `src/game/`, so node can test it), and say so in its
  header.

### 12f. The proof, and its finish line

Three materials moved onto the one table, on a preview:

1. **Cloth**: the cape, by the table. A node test pins it: for the same
   inputs the table gives the cape exactly the swing it has today.
2. **Hair**: the owner's afro bounces as he runs, lands and is hit, with its
   strength slider.
3. **Leaf**: the trees' sway read through the table (and the tufts, when the
   meadow trial lands).

Then metal and fire as rows that point at the shine and the glow the game
already has: the table becomes the one place that says so, with no change to
what is drawn.

**Done when**: the three move by one table; `?materials=0` is today's picture
exactly; the phone's frame and memory are within the lines above; the ghost
audit's sample passes for hair (a new motion on a body piece); the owner has
seen it on his phone and set the afro's strength.

**The dodges** (each planted and seen red before the PR is ready):

- D1: the table exists and the cape's old code still runs beside it (two
  writers of one sprite).
- D2: hair's rule written as an "if it is hair" in the renderer, not read
  from the table.
- D3: a rule that changes zIndex or visible each frame.
- D4: a rule that moves a figure held in the one-picture crowd.
- D5: the material looked up by name every frame.
- D6: hair moving under a hat, so the hat's clip no longer fits.

### 12g. The PRs, in order (each on screen only)

1. The table, the tags taken from each category, and cloth: the cape moved
   onto it, pinned equal to today.
2. Hair: the bounce, the strength number in a piece's own notes, the slider.
3. Leaf: the trees through the table; the tufts and the meadow's wind when
   the trial lands.
4. Metal and fire as rows over what exists.

Later, each its own question for the owner: grass and bushes leaning as he
walks through them; a flame's flicker; a sound a material (the footsteps
already change with the ground underfoot).

## 13. BroTown as a market: stalls for most vendors (2026-12-03)

The owner, about 23:05 UTC: *"Instead of recreating Brotown I would rather
start blank slate and do more of a marker or stall style for most of the
vendors. Help me think of which"* ("marker" read as "market").

**The split is DECIDED** (about 00:33 UTC 2026-12-04): *"Merge when done. That split looks good except change saloon to tavern"*. So 13b stands, with
the Saloon a TAVERN in what he paints and in the words players read. The
four buildings' prompts are ready (`docs/plan/census/ART-market-buildings.md`);
the twelve other building prompts are retired; the stall sheets wait only on
his seeing the forge.

### 13a. The fact that decides it

Nobody goes inside a building. In the world each one is a backdrop behind its
keeper, and a tap on the keeper opens its window (the owner's own choice,
v2.3.3258: *"interacting with the building's NPC instead of having the
building interiors"*). A stall with its keeper at it does the same job, so
the change costs nothing in how the game plays.

### 13b. The split (decided)

| | which | why |
|---|---|---|
| stays a building (4) | Town Hall, Tavern (the Saloon that was), Bank, Hotel | the landmark the town is named by; where players gather; safekeeping should look solid; where you come back after a fall, so it must be found from anywhere |
| a big tent (2) | Guild Hall (a banner pavilion), Gambling Den (a card tent) | a place a crowd goes into, but not a permanent one |
| a stall (10) | Blacksmith (open forge), Woodworker (workbench), Gem Works (gem table), Cookhouse (cook's wagon), Feed & Seed (seed cart), General Store (goods wagon), Auction House (the block), Post Office (kiosk and pole), Land Office (surveyor's table), Sheriff (bounty board and desk) | a trade or a craft, done in the open |

### 13c. What it costs and saves

Computed from the catalog's sizes, not measured.

- **Pictures**: 4 buildings, 2 tents, and 10 stalls at three or four a sheet:
  about 9, where there were 16. About one evening less.
- **Memory**: a building is about 0.5 MB of picture (386 game px wide at 2
  picture px a game px), a stall about 0.1 MB: about 5 MB less held in town.
- **The ground**: BroTown's seven grounds all hold as pictures. What changes
  is how much of each is laid: more square, less Main Street; the boardwalk
  is still every bridge.
- **Lost**: twelve of the sixteen building prompts (retired 2026-12-04).
- **Gained for the materials table**: awnings, banners and pennants are cloth.
  What hangs can sway (12d); a taut awning stays still.

### 13d. A stall town already exists as a preview (card STL)

Found after this part was first written (the orchestrator's facts lane): the
owner said yes to a stall-town PREVIEW on 2026-12-02 and it is on main:
`?stalltown`, card `docs/plan/cards/STL.md`, notes
`docs/plan/census/STL-stalltown.md`. So "blank slate" has a start.

What it is: BroTown on the short preview world with NO buildings; the 21
townsfolk standing still in six rows of four on the square, Mayor Bro in the
middle; ONE plain stall picture (112 x 84 game px) drawn behind each; a tap
on a keeper opens his building's window, his stall standing in for its door.

What it measured on an upright phone (the test box): all 21 fit, a clean tap
apart (stalls 190 game px apart); but the top bar and the controls cover two
of the six rows, and a tap only reaches 300 game px, so from the middle only
the Mayor answers.

What it shows cannot be done on a preview: the WORKER checks the live town's
places. The Bank's deposits, the Hotel's rest, Lil Bro's race, where you may
dig, and the noticeboard all answer to where the live buildings stand.

How this part's split sits against it:

| | the preview (STL) | this part |
|---|---|---|
| buildings | none (its other way: keep the Town Hall) | four kept as landmarks at the square's edge |
| stalls | 21, all the same picture | 10 with pictures of their own, 2 tents |
| those who keep no building (the Beastmaster, Lil Bro, Bean, Tourist Terry, Old Man Reel) | a stall each | no stall: they stand in the square |
| things on the square | 21 | 17, which eases the two hidden rows |

### 13e. What it needs from builders

Answered already by the preview: a plan with no plots (`plan.js`
`stallTownPlan`), who stands where and whose stall is whose door
(`src/data/stallTownRows.js`, `src/game/stallTown.js`), the stall drawn
behind its keeper (`src/rendering/stallArt.js`), a phone test that measures
it (`mp-stalltown`).

Still to build, for the look:

1. A picture a stall: `stallArt.js` draws one picture for all; it needs a
   table of whose stall is which picture, each at its own size.
2. The four buildings and two tents placed at the square's edge, and the
   five with no stall placed in the square. (Done in the preview, on the
   page only: the five, v2.3.7163, ART part 13, `stallTownRows.js
   STALL_FREE`; the four buildings and two tents, v2.3.7164, ART part 14,
   `STALL_EDGE`, today's building pictures as stand-ins until he paints
   them. The live town's plots and the worker's places are items 4 to 6.)
3. The light's shapes for stalls (posts and an awning, not walls), and what
   hangs from them as cloth for the materials table.

Still to build, before a stall town can be the LIVE town (not the fast
lane: the worker, a re-bake and a deploy):

4. The worker's places: the Bank's door, the Hotel's rest, the race's start,
   the dig map, the noticeboard, moved to where the stalls stand.
5. The live plan and the placing, and both Wheels re-baked.
6. The maps, the quest pointers and the phone tests that walk to a building.

### 13f. The proof first

ONE stall, the open forge, in the stall-town preview (`?stalltown`) behind
Blacksmith Bro in place of the plain stall, before anything else is made:
`docs/plan/census/ART-forge-stall.md`. The orchestrator took this as the
recommended first step on the owner's standing "continue recommended"; he
can say "Whole town" instead.

