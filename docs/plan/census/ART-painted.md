# ART: the painted bro, one pose, in the game (v2.3.7087)

The owner, 2026-12-02: on the one-pose remake test (`/tools/bro-test/`, ART part 4), at 21:47 UTC: *"Yes the digitally painted version I liked and it passed."* At 21:56: *"Would the painted digital type graphics upgrade still work with the lit 2d lighting?"* Asked whether to see it in the game first, at 22:43: *"See first"*.

**A trial, a preview, never the default.** `?paintedbro=1` (OFF unless thrown; a lever in the switch table) draws the owner's painted picture of the bro standing and facing the camera in place of today's, in the real game: lit by the look program, recoloured, under armour. **Only that one pose and facing is painted**: every other pose (walking, swinging, the other four facings) is today's, so he swaps back to today's look as soon as he moves or turns.

## How it gets into the game

1. `tools/art/painted-bro.mjs --from <picture>` cuts the magenta (the test page's cut), brings the square to the 256 x 256 frame (a box filter), and **holds it to today's outline**: everything fitted to the body (the armour's masks, the gear's per-frame fit, the head pieces' anchors, the look sheet's cells) was measured on today's silhouette, and the picture passed the test within 2 px, so its colours are kept and its silhouette is today's (a pixel today's frame does not draw is dropped; one it draws and the picture left clear takes the colour of the picture's nearest drawn pixel; today's soft rim alpha). The counts are in `assets/painted-bro/report.json`. Writes `assets/painted-bro/stand-south.png` (full colour, a supplied source outside `public/`: the game never loads it).
2. `node tools/art/role-bake.mjs --set paintedbody` (`src/rendering/lookSets/paintedbody.js`: lookSets/body.js with the file swapped): the game's OWN recolour finds each pixel's role (skin, trousers, boots, iris, kept); a pixel no rule explains FAILS the bake. Then the 8-bit cut (`tools/art/lookCut.mjs`): 255 colours at most, no dithering. Writes `public/sprites/look/paintedbody/`.
3. `node tools/art/shape-bake.mjs`: the light's heights for every look set, the new one included (`public/world/shapes/look/paintedbody.png`); every other set's file unchanged.
4. In the game (`src/rendering/lookPalette.js`): with the switch thrown, the set `paintedbody` is loaded beside the body, and once both are in, the body's `stand-south` sheet IS the painted one (the same cells, so every look's row, the armour's book and the light's shape reach it as they reach today's). Today's sheet stays loaded; the switch adds 7 KB.

Not reached by the switch (today's picture there): a computer's characters (`litDesk.js`, the full-colour copies: `?lookpalette=0` and Windows or Mac), the portraits and the creator, the townsfolk's own looks where they are not drawn from the body's numbers. The owner plays on an iPhone, which draws from the numbers.

## Findings

(Filled in when the owner's picture lands: the stand-in's are below.)

### The stand-in (today's frame softened and shaded by a dome lit from the upper left: `painted-bro.mjs --stand-in`)

- Role bake: 0 unexplained pixels; 2,525 colours cut to 256 (a pixel moved 1.35 levels on average, 7 at most; today's sheet: 2,534 to 255, 1.35 and 8); the same 96 x 224 cells as today's.
