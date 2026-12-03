# ART part 2: the bro proof page (v2.3.7081)

The owner, about 19:33 UTC 2026-12-02: *"I wanted the players to look like high definition characters in pixel art inspired style. Maybe it's digitally painted maybe it's just pixelated. But right now it's essentially a flat basic cartoon ..."*. Asked "a proof first, or regenerate everything?", at about 19:52: *"Proof first"*.

**The page:** `/tools/bro-proof/` (`public/tools/bro-proof/`). The bro standing, facing the camera, five ways on the BroTown Commons grass (`public/world/ground/commons-A.png`, marked "keep" by ART part 1's check), at his size in play and up close (the phone's own pixels, blown up with no smoothing; a tap opens one bigger):

| | What | Made by |
|---|---|---|
| A | today's `public/sprites/player/stand-south.png`, drawn the game's way: held at half size (DISPLAY_DS 2), sampled "sharp bilinear" (whole-number blow-up, then a smooth shrink) | the page |
| B1 | today's sprite tidied: 20 flat tones (median cut over his own colours), patches of 4 px or fewer taken into the colour round them, a hard edge | `tools/art/bro-proof.py` -> `tidy.png` |
| B2 | B1 brought down to 2 x 2 blocks (the outline's colour wins a block that holds it), then Scale2x (EPX) back up | `tools/art/bro-proof.py` -> `smooth.png` |
| C | redrawn in HD pixel art, by the owner in ChatGPT from the page's prompt | the owner |
| D | redrawn, digitally painted, same | the owner |

Nothing enters the game: no sprite, loader, rule (bible.js) or ground changed. The page imports bible.js's words (HD_STYLE, KEY_MATCH, PIXEL, objectBackground) and process.js's key (keyOut, trim). A chosen picture is keyed out and kept in that browser's IndexedDB (`bt-bro-proof`), never uploaded. The prompts attach ONLY the style key (WORLD-BIBLE §6 rule 10, v2.3.2939): the bro is described in words.

**Sizes.** His play height (PLAY_CSS in app.js) is 60 CSS px, the middle of the game's own measurements on a 390 x 844 phone (53 to 67: `src/game/worldViewport.js`, FIGURE_SCALE_FLOOR's table and VIEW_OUT's note). It was NOT measured live: on 2026-12-02 this box's phone runs did not join the local worker (a temporary scenario timed out in `enterWorld`, and `questline` failed 67 checks from its first step, though `wrangler dev` answered a WebSocket by hand), so (A) is the sprite drawn the game's way by the page, not a phone screenshot. The redrawn ones are held either at the world's art law (2 picture px a game px: 212 px tall, about 5x the texels of today's 94) or at today's 94 px (the same memory).

**Memory, in the page's words:** B costs the same as today; C and D at today's size cost the same, at the world's sharpness about five times the memory for his pictures, with the game at about 208 of its 216 MB.

**Pictures:** `docs/shots/art-proof-top.png` (390 x 844 at device scale 3, halved), `docs/shots/art-proof-big.png` (a slot opened bigger, with a stand-in picture chosen).
