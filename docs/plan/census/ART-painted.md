# ART: the painted bro, one pose, in the game (v2.3.7087)

The owner, 2026-12-02: on the one-pose remake test (`/tools/bro-test/`, ART part 4), at 21:47 UTC: *"Yes the digitally painted version I liked and it passed."* At 21:56: *"Would the painted digital type graphics upgrade still work with the lit 2d lighting?"* Asked whether to see it in the game first, at 22:43: *"See first"*.

**A trial, a preview, never the default.** `?paintedbro=1` (OFF unless thrown; a lever in the switch table) draws the owner's painted picture of the bro standing and facing the camera in place of today's, in the real game: lit by the look program, recoloured, under armour. **Only that one pose and facing is painted**: every other pose (walking, swinging, the other four facings) is today's, so he swaps back to today's look as soon as he moves or turns.

## How it gets into the game

1. `tools/art/painted-bro.mjs --from <picture>` cuts the magenta (the test page's cut), brings the square to the 256 x 256 frame (a box filter), and **holds it to today's outline**: everything fitted to the body (the armour's masks, the gear's per-frame fit, the head pieces' anchors, the look sheet's cells) was measured on today's silhouette, and the picture passed the test within 2 px, so its colours are kept and its silhouette is today's (a pixel today's frame does not draw is dropped; one it draws and the picture left clear takes the colour of the picture's nearest drawn pixel; today's soft rim alpha). The counts are in `assets/painted-bro/report.json`. Writes `assets/painted-bro/stand-south.png` (full colour, a supplied source outside `public/`: the game never loads it).
2. `node tools/art/role-bake.mjs --set paintedbody` (`src/rendering/lookSets/paintedbody.js`: lookSets/body.js with the file swapped): the game's OWN recolour finds each pixel's role (skin, trousers, boots, iris, kept); a pixel no rule explains FAILS the bake. Then the 8-bit cut (`tools/art/lookCut.mjs`): 255 colours at most, no dithering. Writes `public/sprites/look/paintedbody/`.
3. `node tools/art/shape-bake.mjs`: the light's heights for every look set, the new one included (`public/world/shapes/look/paintedbody.png`); every other set's file unchanged.
4. In the game (`src/rendering/lookPalette.js`): with the switch thrown, the set `paintedbody` is loaded beside the body, and once both are in, the body's `stand-south` sheet IS the painted one (the same cells, so every look's row, the armour's book and the light's shape reach it as they reach today's). Today's sheet stays loaded; the switch adds 7 KB.

Not reached by the switch (today's picture there): a computer's characters (`litDesk.js`, the full-colour copies: `?lookpalette=0` and Windows or Mac), the portraits and the creator, the townsfolk's own looks where they are not drawn from the body's numbers. The owner plays on an iPhone, which draws from the numbers.

## Findings (the owner's picture, `painted-bro-standing.png`, 1254 x 1254 RGB on magenta, attached 22:44 UTC)

1. **The test page, under either option.** The page's two slots ("HD pixel art", "Digitally painted") run IDENTICAL checks: the option is only a label, so the owner's choosing the other slot changed nothing. But on this box the page reads "would not" for this file. The cause is ONE fragile measure: the head box's bottom (the neck row, `derive_body_anchors.py`'s "narrowest row past the head's widest", ported as is) jumped 24 px, because on his picture a row lower down ties within a pixel. Every other line-up number passes: outline 99.6% within 2 px, feet 1 px, crown 0 px, head 1 px wider; a tool's fit of 1 px gives the head within 1 px. Recolour: skin 96%, trousers 91%, boots 93% of the same pixels, the eye colour 100% on the pupils, 0 unexplained. The owner's phone (Safari's own scaling) may well have read green. A fix to the page's neck measure is its own change (not here).
2. **The real bakes accept it.** `role-bake` 0 unexplained pixels and 0 ambiguous (no painted pixel refused); `shape-bake` made its light heights; the cut-out held to today's outline with 9,184 pixels kept, 270 edge pixels filled and 118 dropped, 2 px at most (`assets/painted-bro/report.json`).
3. **256 colours** (the art law; the bake's cut, `lookCut.mjs`, no dithering): 4,610 colours cut to 256, a pixel moved 1.97 levels on average and 10 at most (the bar 16; today's sheet 2,534 to 255, 1.35 and 8). His soft shading survives as fine steps; no banding to the eye at his size.
4. **Lit.** The look program's light multiplies each pixel in up to 4 hard steps (`litShape.js` BAND_K 4.2, LIFT 0.15, SINK 0.18) over his painted soft shading: he reads as painted, lit in steps on top. It works and is visibly both; his painted light (upper left) agrees with the sun's side, so the two do not fight. The night's hold changes the light on him, not the world's darkness, in the phone run.
5. **Recolours** (the game's own rules, via the bake's roles): skin 4,102 pixels (today 4,207), trousers 1,761 (1,775), boots 779 (873). About 1 boot pixel in 10 keeps its painted grey under a boot colour (its highlights fall outside the boot rule); skin and trousers follow almost entirely.
6. **Armour.** Fits exactly as on today's: his outline is today's, so the armour's masks (the sheet's cells are the same 96 x 224) and the gear's per-frame fit reach him unchanged (phone run: iron plate and greaves, `paintedbro-painted-armour-crop.png`).
7. **What a full remake would need**: every pose and facing (about 80 body sheets, some 350 frames) made to today's outline frame by frame (ChatGPT drifts: each would need this tool's hold, and the walk cycles a fit per frame), then the same two bakes a sheet; the 114 gear sheets drawn on him stay today's style unless remade too.

### Before the picture came: the stand-in

Made from today's frame (softened and shaded by a dome lit from the upper left: `painted-bro.mjs --stand-in`), so the path could be built first: role bake 0 unexplained; 2,525 colours cut to 256 (1.35 levels on average, 7 at most). Replaced by the owner's picture before any preview.

## Pictures

`docs/shots/art-painted-grid.png` (phone crops at 3x, BroTown by day, lit): top row the painted bro, today's, the painted bro recoloured (brown skin, blue trousers, brown boots); bottom row today's recoloured, the painted bro in iron plate and greaves, today's by night.  Twice a phone run here did not get into the world ("Still connecting": this box's local worker, the same today's runs met), and the shot passed on the next try.

`tools/qa/mp/out/paintedbro-{painted,today}-{day,unlit,night,colours,armour}{,-crop}.png` from `node tools/qa/mp/run.mjs paintedbro` (with `BT_QA_QUERY=thawjudge=0` on these boxes).
