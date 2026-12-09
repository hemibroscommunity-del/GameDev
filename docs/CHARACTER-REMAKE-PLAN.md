# The character remake plan: a new mannequin, made once and moved by a skeleton (v2.3.7165, card ART)

**Preliminary.** A plan only: no game code, nothing the game loads. Written
2026-12-08 at the owner's request, after this exchange:

- The owner: *"I'm thinking of redesigning the game using the digitally
  painted look combined with the dynamic lighting (lit 2d). A new image
  generation tool just became available and I'm thinking of starting from
  the very beginning by regenerating the mannequin from which all of the art
  assets are anchored (and then regenerate those too) ... I don't want to
  remake exactly each animation because they are ROUGH but each of my
  game's current animations give a good "gist" for what the animation
  should look like. It'll also give me more opportunity to generate
  animations that haven't been done yet (like sword swings per 5
  directional angles)."*
- Then: *"It is nano banana 3 rolling out today. Write a preliminary plan
  with your proposed method and the best alternative fallbacks."*

**What it changes.** `docs/ART-REMAKE-PLAN.md` phases 4, 5 and 6 (the bro,
his armour, hair and hats). Those phases keep today's outline pixel for
pixel, so today's armour still fits, and that keeps today's rough motions
too. This plan replaces his outline with a new mannequin and his drawn
frames with rendered ones. The world's phases (ground, objects, monsters)
are not tied to him and go on as planned: the painted ground of BroTown and
then the Flame Fields keeps going while this is proved. Lit 2D is built and
needs nothing new.

## The one page

> **The owner's decision, 2026-12-08, after the proof's 3D run** (built
> from his views, then a real runner's recorded run, then the action run
> 127_07 he picked): *"This 3d still doesn't look very good. Moving the
> skeleton in a properly animated way is still the bottleneck and finding
> animations without a hassle sounds too rare. I'm thinking nano banana 3
> sprite sheets in 2d would just be better."* So **fallback C is the
> method**: Nano Banana 3 draws the frames, today's animation the gist (the
> mannequin page's step 4 has the prompt). Method A's tools stay in
> `tools/art/figure-render/` (unused by the game; `?newbro=1` shows the 3D
> run until a drawn one replaces it). The cost C carries, said plainly: no
> skeleton, so every armour piece and shirt is drawn per motion (today's
> way), and whether Nano Banana 3 keeps him the same frame to frame is
> the first strip's test.

**The proposed method (A): draw him once, move him with a skeleton, and
let a script make the frames.**

1. **Nano Banana 3 makes the mannequin**: a painted turnaround of the new
   bro in soft, even light, from the game's five facings.
2. **A web tool makes him a 3D figure with a skeleton** (image to 3D, then
   automatic rigging). Each motion is chosen from a motion library, or
   posed by hand, with today's animation as the guide to what it should
   look like.
3. **A script in a session renders every motion in all five facings** into
   the game's 128 px frames, adds the dark outline, cuts each to 256
   colours, and writes out everything the game needs from each frame (where
   the head, eyes, ears, fists and belt are; which pixels are skin,
   trousers, boots or shirt; the depth for the lighting).

Rendering 3D models into small 2D frames is an old way to make game
characters. Diablo II and Dead Cells both did it. Done this way, the figure
cannot flicker, because every frame is the same figure. Armour fits every
frame because it moves on the same skeleton. A new motion is a pick and a
render, not an evening of pictures.

**Tested here on 2026-12-08**: a test figure with a skeleton, legs bending
at the knee, rendered by a script in this box's own browser. It came out
from all five facings, with a see-through background, plus a second pass
showing each pixel's slope (what the lighting needs). The renderer
works here. Whether he *looks painted* is the open question, and only the
proof answers it.

**The fallbacks, best first:**

| | method | when it is used | what it costs |
|---|---|---|---|
| **A** | the skeleton and the render (proposed) | first | ~10 to 14 evenings for the whole character family (estimate) |
| **B** | the render as a guide, Nano Banana 3 paints over it | A moves well but reads "3D", not painted | a picture a strip (about 5 a motion); flicker held down by locking each frame to the render's outline and one set of colours |
| **C** | Nano Banana 3 draws the frames directly, today's frame as the "gist" | the 3D step fails (no usable model of him) | ~230 pictures (~38 evenings, the art plan's count) plus the new facings; flicker unknown |
| **D** | a video tool animates his picture; frames cut out | one motion C cannot do | how the run was made; blurry (the owner's own finding) |
| **E** | today's plan: his frames repainted in place | the floor, always there | keeps today's rough motions |

Looked at and not proposed: a 2D cut-out puppet (painted limbs moved by
bones in the game). It saves memory, but it looks stiff in the game's
three-quarter view, and it means rebuilding how the game draws him.

**The proof decides it (phase 0)**: the new mannequin running one cycle,
facing south and east, in the game on the owner's phone, by day and by
night. Made with A, and the same run made with C beside it so the two can
be compared. About 2 evenings of the owner's and one session's build. Nothing
in the game changes until he has seen it.

**The owner's decisions, in order** (part 10 has each as a full question):
1. Go on the proof.
2. A new design for the bro, or his own painted bro (draft #2549) as the
   starting look.
3. Today's head size kept (the 39 hats re-seat by script) or free (the hats
   are redrawn).
4. Which web 3D tool (its price and its licence are his to accept).

---

## 1. What he is made of today (read from the files)

The five facings drawn are south, southwest, east, northeast and north. West,
northwest and southeast are east, northeast and southwest flipped.

| motion | facings drawn | frames | how it was made, and what is odd |
|---|---|---|---|
| standing | 5 | 1 each, 256 px cells | his main picture |
| run (jog) | 5 | 121 (20 to 28 a facing), plus head and legs layers | cut from a Grok Imagine video; some frames blurry (card ART part 6) |
| hit | 5 | 6 each, plus a head layer | |
| attack | 5 | 2 each | |
| sword | **3** (north, east, south) | own cell sizes (123, 160, 227 px tall) | a separate stand-in figure: body, torso, weapon and armoured layers |
| bow | 5 | own cell sizes | a separate stand-in figure, the same four layers |
| dodge | **2** (east, south) | 9 each, 256 px cells | |
| fishing | **1** (south) | 32 | |
| mining | **1** (south) | 14, plus a head layer | |
| picking up | **1** (south) | 29, plus a head layer | |
| woodcutting, cooking, fire-lighting, farming | south | strips | separate gathering figures again (`public/sprites/skills/`) |

What hangs off his body, and has to be redone for a new one:

- **Points a frame**: `public/sprites/player/anchors.json`,
  `body-anchors.json`, `body-tops.json`, `handles.json`;
  `src/rendering/earAnchors.json`, `eyeMask.json`, `eyeBlankMask.json`;
  fist and crown tables (`tools/art/fit-fist-anchors.mjs`,
  `headCrowns.js`). Today these are measured off the drawn pictures by
  scripts (`tools/derive_body_anchors.py`, `derive_body_tops.py`, ...).
- **Repair scripts**: about 30 one-off tools in `tools/` exist because the
  body is drawn by hand and pieces did not line up (`fill_gear_gaps.py`,
  `refit_jog_belt.py`, `nudge_headwear.py`, `strip_belt_shadow.py`,
  `patch_stand_gear_gaps.py`, ...). A rendered body does not need this kind
  of repair.
- **Armour**: 3 pieces (chest plate, greaves, tee) plus a full set and a
  belt, 114 source sheets, each drawn to fit each frame. Copper and iron
  are a tint of the steel.
- **Head pieces**: 8 hairs, 39 hats, 8 glasses, 5 eye styles, the beard,
  the monkey's and alien's faces: seated on the head at its points.
- **The player's drawings** (shirt, chest, face, arm, trousers) place
  themselves by measuring each frame's own shirt or skin
  (`src/rendering/playerDecal.js`), so they follow a new body with no new
  numbers.
- **The townsfolk** wear his sheets, so they change when he does
  (re-baked by `tools/qa/npc-looks.mjs`).
- **Lit 2D** makes one shape for each body pose, and what he wears uses the
  same shape. It is re-made by its bake from whatever art is there.
- **Memory**: the whole figure is 21.7 MB as colour numbers; the sword and
  bow stand-ins are 4.5 MB of it (ART-REMAKE-PLAN 2c, 6e).

## 2. The tool: Nano Banana 3

Google released it on 2026-12-08. **What is reported** (from search
summaries of Google's announcement and the news coverage; the pages
themselves cannot be opened from a session's box, so every item is to
confirm on first use):

- it can separate a picture into **layers** and isolate one object to edit
  it alone;
- it makes pictures with **transparent backgrounds** (no more magenta to
  key out);
- **custom styles**;
- upscaling up to 8K;
- it is in the Gemini app, Google AI Studio, Search, and in Adobe's and
  Figma's tools.

Its predecessor (Nano Banana Pro) was reported to take up to 14 reference
pictures and keep up to 5 characters the same across pictures (guides, not
Google).

**What it is good for here:** the mannequin's design, a clean turnaround,
worn pieces in plain grey, a see-through background, and perhaps a hat
lifted off a head by its layers (today a script does that:
`strip_body_from_headwear.py`).

**What no image tool has shown yet** is the same figure frame after frame
while he moves. In a still picture small redraws do not show; in motion
they flicker (ART-REMAKE-PLAN risk 1). That is why method A never asks the
image tool to draw a frame.

## 3. Method A, step by step

### A1. The mannequin (the owner, in Nano Banana 3)

- **The front first** (facing south). Then the turnaround: the five facings
  and his back, in one picture or one each, all with the front attached as
  the reference.
- **What to ask for** (the prompt words go on a tool page, ready to copy):
  - the painted style key attached;
  - **soft, even light**: the game's own light gives him depth (ART-REMAKE-PLAN
    rule 1);
  - **arms a little away from the body, feet apart** (an "A pose"): the 3D
    and rigging tools need to see the arms and legs apart;
  - bare head, no hair, no loose clothing, so hair and hats stay separate
    pieces;
  - skin, trousers and boots each one clear colour family, so their parts
    can be marked once on the model;
  - a see-through background.
- **His size does not change**: about 94 picture px tall in a 128 px cell,
  drawn about 130 px on the phone. His proportions can change. A sharper
  bro is still not affordable (about +20 MB; ART-REMAKE-PLAN 6d).

### A2. The 3D figure (the owner, in a web tool)

- **Image to 3D** from the turnaround. The tools whose names keep coming up
  are Meshy, Tripo, Rodin and Hunyuan3D. The proof tries two of them and
  keeps the better. Two things to check before paying: the price, and that
  the licence allows a commercial game.
- **Automatic rigging** (the same tools, or Mixamo): a skeleton and its
  weights. Export: one GLB file. The file goes into the repository like
  any other art the owner hands over.
- **Or built here, free** (2026-12-08; the owner: *"Are [they] paid
  services? Can you do it?"*): `tools/art/figure-render/build.js` builds his
  figure from his front, side and back views alone. Each part (head, neck,
  body, arms, legs, ears, nose) is a stack of rings read off the front and
  side outlines; its colours come from the views that face it; the bones go
  where his joints sit, read off the views; the run is made there, today's
  run as the guide, his lower boot planted on the ground each moment. One
  command: `node tools/art/figure-render/render.mjs --views
  docs/design/owner-2026-12-08-mannequin --out <folder>` (the figure, its
  GLB and the frames in about 7 seconds). Simpler than a web tool's model
  (no fingers, no cloth folds beyond the painted ones), but nothing to pay,
  no licence to check, and rebuilt in seconds from new views.
- If the face comes out poor, that is all right. At his size the face is a
  few pixels, and the eyes are the game's own pieces (eye styles) placed
  at points the render writes out.

### A3. The motions (the owner chooses by eye; a session does the rest)

- **A motion page**: today's animation plays beside a candidate from a
  motion library, both at the game's size, in all five facings. The owner
  taps the one that has the right "gist". A session then makes its timing
  match the game's (a sword swing's hit frame lands where the server
  expects it).
- **Built for the run** (2026-12-08, part 9 job 5b): a recording is put on
  his figure by `tools/art/figure-render/mocap.js` (`render.mjs --motion
  <file>.bvh`). The free CMU database (free for commercial use) has runs
  and walks; Mixamo (free with an Adobe account) has the sword swings.
- **What the libraries have** (Mixamo and the 3D tools' own): runs, sword
  slashes, dodge rolls, being hit, picking up, mining swings, casting a
  line. Anything they lack is posed by hand in a web tool or by a session
  from a few key poses, with today's frames as the reference.
- **Frames a motion**: a skeleton moves smoothly, so a run reads well at
  about 12 frames a facing (today: 20 to 28). That is half the run's frames,
  and less memory (part 7). The monsters already keep 12 a move at most.

### A4. The render (a session's script)

The script runs three.js in the box's own Chromium, as the test of
2026-12-08 did. It writes, for every motion and every facing:

- **colour**: the painted picture of the model, lit flat (the painting
  carries its own soft shading; the game adds the light);
- **depth**: the true shape of every pixel, for lit 2D. It replaces the
  shape today's bake guesses from the outline, in the same format, so
  nothing new runs on the phone;
- **parts**: which pixels are skin, trousers, boots, shirt or armour. These
  are the recolour roles, exact. Today's colour tests find 91% to 96% of
  them (ART-REMAKE-PLAN 5);
- **points**: the head's crown, eyes, ears, fists, belt, weapon grip and
  feet, written into the same JSON files the game reads today;
- **layers**: head, legs, torso, weapon and armour drawn apart where the
  game draws them apart (the run's head and legs layers, for example).
  Each layer is the same render with only those parts shown, so every
  layer lines up with every other one.

He is rendered large and brought down to 128 px cells with hard pixels, as
the run frames tool does today.

### A5. The paint finish (the same script)

- The dark stepped outline, the same weight on every frame.
- One set of 256 colours for the whole figure, so no frame's colours drift
  from another's.
- The colour check: a frame that would need more than 256 colours is named,
  never silently held at four bytes a pixel.

### A6. Laying it in (a session, one motion a PR)

- The same file names wherever the shape allows. A motion whose frame
  count or cell size changes (the run's 121 frames, the sword's odd cells)
  changes the game's table for it. That is renderer code, one motion a PR,
  on screen only.
- The bakes re-run: the look sheets, lit 2D's shapes, the head points, the
  townsfolk.
- **The laws**: the sheets load behind the loading screen as today (the
  preloading law); each new motion goes through the ghost audit's sample;
  the memory check reads each PR.

### What A buys

- **No flicker**, one palette: every frame is the same figure.
- **Every motion in all five facings**: the sword (3 today), the dodge (2),
  and fishing, mining and picking up (1) if he wants them. Using a new
  facing in play is a small change to the game's choice of pose.
- **Armour on the skeleton**: the chest plate, greaves, tee, full set and
  belt made once each as 3D pieces (from a Nano Banana 3 picture, the same
  way as his body), then rendered with every motion. The 114 sheets become
  one render. Copper and iron stay a tint. The cape too, and the materials
  table (ART-REMAKE-PLAN part 12) still moves cloth and hair in the game.
- **Hats and hair stay 2D pieces**, painted grey as the art plan decided,
  and seated at the head's exact point in each frame.
- **The stand-ins fold into the one body**: the sword and bow figures (4.5
  MB) and the gathering figures become motions of the same bro.
- **Better lit 2D**: true depth, not a shape guessed from the outline.
- **A new motion later costs minutes**: a kick, a shield bash, a two-handed
  swing, an emote.

### The risks of A, honestly

1. **He may look like a 3D render, not a painting.** Three things push
   against it: the painted texture comes from Nano Banana 3's own picture,
   he is lit flat with the painting's own shading, and he gets the outline
   and the 256-colour cut. At 94 px most of what reads is his outline and
   his colours. If he still reads as 3D, that is method B, and the
   skeleton, points and parts are all kept.
2. **Image to 3D on a stylised figure**: hands, the face, a big head. The
   proof tries two tools. A poor face matters little at his size.
3. **Two new web tools for the owner.** A tool page walks through each
   step with pictures. The owner never runs a command.
4. **The motions' timing must match the server's** (when a swing hits, how
   long a dodge lasts). The session that lays a motion in sets its frames
   to the game's numbers, never the other way round.
5. **Untested at scale**: one skeleton and five facings were tested on a
   stick figure, not a painted, skinned bro. The proof is that test.

## 4. The fallbacks, in more detail

**B. The render as a guide, painted over by Nano Banana 3.** It keeps A's
skeleton, points, parts and armour fit. For each strip of 6 to 8 frames,
Nano Banana 3 gets the rendered strip, the mannequin and the style key, and
paints the strip in the painted style. The run frames page (card ART part 6)
already holds a frame to an outline and locks its colours role by role. It
holds each painted frame to the render's outline, so the points and the
armour still fit, and to the figure's one palette. Flicker can only come
from the shading inside the outline. About 5 pictures a motion.

**C. Nano Banana 3 draws the frames directly.** Today's frame (the "gist")
and the mannequin go in; a strip comes out, judged on the run frames page.
Its points are measured off the picture, as today. Every armour piece is
drawn for each new frame, which is the big cost: the art plan's ~230
pictures (~38 evenings) for the character family, plus the new facings.
Whether Nano Banana 3 holds him steady through a run is what the proof's
second half measures.

**D. A video tool.** His picture animated by a video model, frames cut out
and cleaned on the run frames page. It is how the run was made, and why
some of it is blurry. Only for a motion C cannot do.

**E. The art plan as it stands.** His frames repainted in place, today's
outline held, today's armour still fitting (ART-REMAKE-PLAN 7e). It keeps
the rough motions. Nothing done in A to D takes it away.

## 5. The proof (phase 0)

| step | who | what |
|---|---|---|
| 1 | the owner, Nano Banana 3 | the mannequin from the front, then his turnaround (about 1 evening; the prompts on a tool page) |
| 2 | the owner, a web tool | his 3D model and skeleton, from two tools (about 1 evening; the page walks him through) |
| 3 | a session | the render script, the paint finish and the points; his run facing south and east at 12 frames |
| 4 | the owner, Nano Banana 3 | the same run, south, drawn directly (method C), today's frames as the gist. v2.3.7165: the owner's first strip came from ChatGPT (8 frames, south), in the game behind `?newbro=1` by `tools/art/figure-render/newbro-strip.py` (card ART, "the first drawn facing"); then all five from ChatGPT; then the owner moved to Gemini, its south strip first (card ART, "Gemini") |
| 5 | a session | both in the game behind a switch (`?newbro=1`), each REPLACING today's run while on, never loaded beside it; on a preview link |

**Finish line:** the owner watches both on his phone, in BroTown, running
and turning, by day and by night (lit), and says A, B, C or none. He also
says whether the new mannequin is the one to build everything on.

## 6. The order after the proof

A motion lands with all its facings together, never half (a bro changing
style mid-turn is the art plan's "mixed looks" risk).

1. **The mannequin standing**, five facings: the points, the parts, lit 2D's
   shapes; the hats and hair re-seated by script on the new head.
2. **The run**, the motion he is seen in most.
3. **Hit and dodge**, the dodge now in all five facings.
4. **The sword** in all five facings (new), retiring its stand-in; then **the
   bow**, retiring its own; then the attack.
5. **The work**: mining, fishing, picking up, then the gathering figures
   (woodcutting, cooking, fire-lighting, farming).
6. **Armour** as 3D pieces on the skeleton, re-rendered with every motion
   already landed; **the cape**.
7. **Hair and hats** painted grey (the art plan's phase 6), his favourites
   first.

The townsfolk change with every step, for free.

## 7. Memory (the memory law)

- **The same per frame**: 128 px cells, 256 colours, one byte a pixel.
- **Adds**: the new facings. The sword's two new facings, the dodge's three,
  and four more for each work pose that gets them.
- **Saves**: the sword and bow stand-ins (4.5 MB, ART-REMAKE-PLAN 6e); the
  run at 12 frames a facing (60 frames where there are 121); every new
  motion capped at 12 frames a facing.
- Each landing's PR reads the memory check and says its MB. No line is
  raised silently. The aim: the whole remake at or under today's 21.7 MB
  for the figure.

## 8. The owner's evenings (estimates, replaced by counts after the proof)

| | pictures | evenings |
|---|---|---|
| today's plan for the character (phases 4 to 6) | ~230 | ~38 |
| method A: the proof | ~3 pictures and the 3D tool | ~2 |
| method A: the rest | armour pieces, the cape, grey hats and hair (his favourites first), and choosing motions on the page | ~8 to 12 |
| method B on top of A, if needed | ~5 a motion, about 12 motions | ~10 more |

## 9. What a builder must build, in order

| # | what | needed for | size |
|---|---|---|---|
| 1 | the mannequin's prompts on a tool page (copy buttons) | the proof, step 1 | small. **Built**: `/tools/mannequin/` (2026-12-08) |
| 2 | the 3D tool's walkthrough page (which buttons, which export) | the proof, step 2 | small. **Built**, on the same page |
| 3 | the render script: colour, depth, parts, points and layers, five facings, cells of 128 (three.js in the box's Chromium; tested 2026-12-08) | the proof, step 3 | medium. **Built, first form** (`tools/art/figure-render/`, 2026-12-08): colour, normal pass, points, five facings, 128 px cells, on the spot; proved on a stand-in. Left: the parts pass, the depth in lit 2D's form, the layers |
| 4 | the paint finish: outline, one 256-colour palette, the colour check | the proof, step 3 | small. **Built** with job 3: the outline outside and at a jump in depth, one palette by the game's reducer |
| 4b | his figure built from his views, with a skeleton and a run (in place of the web tool) | the proof, step 2 | medium. **Built** (`tools/art/figure-render/build.js`, 2026-12-08): his run in five facings, 12 frames, beside today's |
| 5 | the proof's switch `?newbro=1` (its row in the switch table), replacing the run, never beside it | the proof, step 5 | small, on screen only. **Built** (2026-12-08): `src/rendering/newBro.js`, laid in by `tools/art/figure-render/newbro-lay-in.py`; the phone test `mp-newbro` |
| 5b | a real runner's motion on his figure (motion capture, retargeted), in place of the run keyed by hand (the owner: *"very very rough. Not a production grade animation"*) | the proof, step 5 | medium. **Built** (2026-12-08): `tools/art/figure-render/mocap.js` (`render.mjs --motion`), the CMU database's action run 127_07, the owner's pick of three (`motions/`, `CREDITS.md`); the same retarget takes any recording with the same joints (Mixamo's included) |
| 6 | the motion page: today's animation beside a library candidate | phase 2 on | medium |
| 7 | each motion's lay-in: the game's frame table, retiring its stand-in | each motion | one PR a motion |
| 8 | the art law's words for the character: the mannequin and the style key are the references (CLAUDE.md part 2 says never attach the bro; that rule was written for the world's art). The owner approves the wording | before volume | docs |

## 10. The questions for the owner, in order

Each comes to him on its own, when it is needed, with its context.

1. **The proof.** Go on part 5: about 2 evenings of his (the mannequin
   in Nano Banana 3, then a web 3D tool), one session's build, and both
   runs (A and C) on his phone behind a switch. Recommended: yes.
2. **The look of the new bro.** A fresh design in Nano Banana 3, or his
   own painted bro (draft #2549) given to it as the starting look.
   Recommended: his painted bro as the start, so the game keeps its face.
3. **The head's size.** Kept as today (the 39 hats and 8 hairs re-seat by
   script), or free (the hats are redrawn on the new head).
   Recommended: kept within a few pixels.
4. **The web 3D tool.** Two tried on the proof; he picks on price and
   licence (his money). No recommendation until both are seen.
5. **The work poses in five facings** (fishing, mining, picking up).
   Recommended: yes, once the sword is in.

## 11. How this was made

- **His sheets**: every PNG's size in `public/sprites/player/` read from
  its header on 2026-12-08; frames counted from the cell sizes.
- **The render test**: three.js (latest from npm) in the box's Chromium
  (WebGL 2 on SwiftShader). A stick figure on a bone tree with skinned
  legs (each leg one mesh bent by a thigh and a shin bone), an
  orthographic camera looking down, rendered at the five facings, four
  frames of a stride each, in colour and as a normal pass, with a
  see-through background. 8% to 13% of each strip's pixels were the
  figure, the rest transparent. The script was a scratch file, not kept in
  the repository.
- **Nano Banana 3**: search summaries of Google's announcement
  (blog.google, "Nano Banana 3 brings precise creative control to your
  images"), TechCrunch, Bloomberg and Android Central, 2026-12-08. The
  pages could not be opened from the box.
- **The 3D tools**: search summaries, mostly the vendors' own pages. Prices
  and licences not checked.
- **Quoted from `docs/ART-REMAKE-PLAN.md`**: the figure's 21.7 MB, the
  stand-ins' 4.5 MB, the ~230 pictures, the recolour's 91% to 96%, the
  sharper bro's +20 MB.
