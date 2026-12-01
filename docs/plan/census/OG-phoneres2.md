# Card OG part 10 (v2.3.6931): a phone draws at 2x

Kept here, not in status/OG.md: that file is at its 40-line cap (docs/plan/README.md), and other parts of OG write to it.

- The owner, 2026-12-01: *"Make 2x the default"* (after `?res=2` on their
  phone). `src/game/renderRes.js` `PHONE_RES` 1.5 -> 2; the ladder's floor
  follows (a phone never below 2); `?res=1.5` the way back on one phone;
  `?phoneres=0` the screen's own; tablets and computers untouched.
- The soft mark (`[data-res-soft]`) is the ratio's as before: ON at 2 on a
  3x iPhone (still a 1.5x stretch to the screen: the very picture `?res=2`
  showed the owner), OFF on a phone whose own ratio is 2. render-res §7
  (7a-7c read 2; 7b2 `?res=1.5`; 7g the 2x screen); break proof: 1.5 back ->
  FAIL 7a, 7b, 7c, 7g.
- `mp-membudget` (the test box), main -> this: art 11.2 -> 11.2, gpu 77.5 ->
  78.0, canvases 10.4 -> 10.7, sound 18.1 -> 18.1, heap 42.1 -> 41.6, buffers
  25.5 -> 25.4, workers 19.7 -> 19.7, total 203.2 -> 203.4: no line crossed,
  none raised. Its lines count textures, not the canvas's own drawing
  buffer: by arithmetic 390 x 844 at 2 is 1.32 million pixels against 0.74
  at 1.5, about +2.3 MB at 4 bytes a pixel.
