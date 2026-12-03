# ART: the first market stall, the open forge, prompt whole (v2.3.7097)

The owner, about 23:05 UTC 2026-12-03: *"Instead of recreating Brotown I
would rather start blank slate and do more of a marker or stall style for
most of the vendors. Help me think of which"* ("marker" read as "market").
The reasons, the split of buildings, tents and stalls, and what it costs
are `docs/ART-REMAKE-PLAN.md` part 13. This page is the proof before any
volume: ONE stall, on a preview, on today's blacksmith plot.

## How it goes

1. Open a NEW chat in ChatGPT.
2. Attach ONE picture: your painted style key. Nothing else, never the bro.
3. Paste the prompt below, whole.
4. Send the picture back as it comes: nothing to cut or resize.

## The prompt

```text
A square picture of TWO things for BroTown, a top-down 2D action RPG set in a frontier boomtown built by Bros, side by side and not touching: on the left, an open-air blacksmith's market stall; on the right, apart from it, one small hanging cloth banner.

The stall: a sturdy open forge with no walls. Four heavy timber posts blackened by soot, braced with iron straps and bolts, hold up a taut canvas awning of soot-stained dark red, sloping down toward us. Under it, from left to right: a fieldstone forge hearth with a bed of bright orange coals and a leather bellows; a big anvil on an oak stump at the back in the middle; a workbench with tongs, and a quenching barrel. The middle of the front is clear and open, wide enough for a person to stand at the anvil. The bro touches, big and easy to read: a rack of hammers hung in a row along the front beam, from tiny to enormous; and beside the anvil a dumbbell made of two anvils on an iron bar.

One small board sign hanging from the front beam reads "FORGE" in chunky capital letters, easy to read at a glance. No other words, letters or numbers anywhere.

The banner: a strip of the same dark red canvas, about as long as a person's arm, hanging straight down from a short wooden rod, with a black hammer shape on it and no words, its lower edge cut in two points. It is drawn flat, still and whole: the game hangs it under the awning and moves it in the wind.

Drawn square-on, the stall's front facing us straight: we see the whole front, and the awning from above at a steep angle, and no side walls. Every upright line runs straight up the picture. Both things fit in the picture with plenty of background all round, nothing cut off. They stand on nothing: no ground, grass, path, floor or shadow under or around them, and the feet of the four posts are plain to see.

Built and used by Bros: well made, a little battered, with a proud repair or a dent here and there. The fire is painted as flat bright shapes: no glow, no sparks and no smoke; the game adds those.

The background is ONE flat magenta colour (#FF00FF) everywhere, with no shading, gradient, texture, shadow or glow, so it can be cut away cleanly. Nothing in the picture is magenta or bright pink. No border.

Style: BroTown painted style: a clean digital painting for a 2D game, made of bold, clear shapes. Not pixel art, not a photograph, not a 3D render. Every shape has a crisp, clean edge: no blur, no haze and no soft fog between shapes. Strong light and dark at the small scale: every plank, board, shingle, stone, hoop and blade is told from the next by a clearly darker gap or lower edge and a clearly lighter top, so the thing reads as solid and textured, never flat or washed out. Each surface is a few broad planes; inside a plane the colour shifts smoothly, with shadows shifted toward cool blue-purple and highlights toward warm yellow. Every material is painted as itself, so it can be told apart at a glance by its own texture and the shape of its highlights: packed earth with a few small stones, stone with hard-edged facets, chips and cracks, wood with grain lines and knots, metal with small, sharp, bright highlights, cloth in broad soft folds. Texture comes from clear shapes, never from noise, speckle or grain. Soft, even daylight from the upper left, kept gentle: the side toward the light is only a little lighter than the far side, and nothing has a dark side. No shadows cast on the ground, and no glow, shine, fog or lighting effects: the game adds those. Anything that stands up has a thin outline in a darker shade of its own colour, never black, lighter on the sunlit side. A small palette: each material is one colour family in five or six tones from dark to light. Moderate saturation. Seen from a steep three-quarter top-down angle, with no perspective.

Attached is the game's painted style key. Match its colours, its brushwork and the way it paints each material exactly, but do not copy its tiles. Scale: a person standing here would be about one fifth as tall as this picture. The stall is about twice as wide as a person is tall, so it fills about two fifths of the picture's width, and the front edge of its awning is a little above a person's head. The banner is about half as tall as a person.
```

A good picture: the stall whole and square-on with no walls, the front middle
clear, the banner apart from it, flat magenta, nothing under them. If the
banner is drawn hanging on the stall, say once: "Same again, but the banner on
its own to the right, not touching the stall."

## Why the banner is its own piece

The awning stays part of the stall, taut and still. The game's cheap sway
(the materials table, plan part 12d) is a lean from where a thing is pinned,
which suits something that HANGS. So the cloth that moves comes as a piece of
its own, the banner, and the game hangs it under the awning's front beam.

## For the builder who lays it on a preview

1. **Two new entries in the object catalog's town group**: the stall (a prop,
   fit 'w', 212 game px wide, a square frame, shown on the yards' ground,
   magenta) and its banner (about 53 game px tall; material cloth, pinned at
   its top). The coals want the picture on the hot list (`litShape.js`
   `HOT_ART`) and a prop's shape for the light.
2. **The plot**: the blacksmith's lot (`plan.js` town lots, north), behind a
   preview switch in place of the building, with no re-bake of the live
   Wheels. Blacksmith Bro (`wheelBuildingDoors.js` `WHEEL_KEEPERS`: door
   'blacksmith', today dx 105, dy 34 from the building) stands in the stall's
   clear front middle; his door and its window do not change.
3. **What the Object Studio's paint setting still lacks** (plan 11c job 3):
   the soft edge kept (it forces every pixel fully solid or clear), the finer
   cut to 256 colours in place of 64 of its own, and no cleaning of stray
   pixels. Until then the picture goes in by a script, as the painted meadow
   did.
