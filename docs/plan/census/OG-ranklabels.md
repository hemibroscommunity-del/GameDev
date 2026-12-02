# OG part 24: the Ranks drum's labels (v2.3.6944)

The owner, about 04:09 UTC 2026-12-02, upright on an iPhone: *"The ranks aren't
appearing right the category Column labels are too small"*
(`docs/design/owner-2026-12-02-ranks-labels/IMG_3490.png`).

Measured by `mp-ranksdrum` 1c on a 390 x 844 touch phone, drum 104 x 181 px,
Overall chosen (glyph px as drawn = font size x the drum's own scale):

| label | before | after |
|---|---|---|
| CORE (heading) | 7.3 | 11.5 |
| Overall (chosen) | 10.5 | 14.5 |
| Melee | 9.5 | 13.5 |
| Magic | 7.0 | 13.5 |
| Bow | 3.7 | 13.5 |
| Level | 0.5 (faded out) | 13.5 |

Chosen (the card's recommendations, flagged):
- the 3D barrel became flat rows on whole slots (no foreshortening; far rows fade
  by opacity only). Other option: keep the barrel with a shallower curve.
- the chosen board 14.5 px, the others 13.5 px (93%), the heading 11.5 px.
- at the list's ends the view stops and the pill moves (no blank half column).
- a row the drum's edge would cut is hidden.
- sideways (drum 231 x 190, the tab scrolls inside as before) and the computer's
  layout (drum 129 x 181) looked at once: same sizes, nothing cut.
- `mp-ranksdrum` 6b now waits for the board's rows on the way back from a sheet
  (it showed page 1 of 1 while they reloaded; earlier runs had you on page 1).
