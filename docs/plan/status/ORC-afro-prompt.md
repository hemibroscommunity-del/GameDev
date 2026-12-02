# The grey afro: what to hand the owner on "Grey afro" (from the deliberation session, 23:43 UTC 2026-12-02)

Send him `docs/art/headwear-mannequin.png` (on main; 2966 x 761, the five heads on magenta) with SendUserFile, then this, as it is:

**Your grey afro: one picture, about 15 minutes.**

1. Open a NEW chat in ChatGPT.
2. Attach ONE picture: the five-heads sheet (the wide magenta picture with your character's bare head five times: front, three-quarter, side, three-quarter back, back). Nothing else: not the bro, not the style key, not your afro of today.
3. Paste this:

Draw an afro on each of the five heads, in the direction each cell is labelled: front, three-quarter, side, three-quarter back, back. It is the same afro on all five, sitting where hair grows: over the top and back of the head, down to the ears at the sides, the face left clear. The words on the sheet say "hat": draw hair.
Paint the entire person, head and shoulders, flat solid green #00FF00 with no shading. Keep the magenta background and the labels. Do not resize or re-lay-out the sheet: keep the picture wide, the same shape as the sheet.
Paint the afro in neutral light grey only, like unpainted plaster: light grey as its main tone, mid grey in the gaps between the curls, near-white on the tops of the curls. No colour at all: no brown, no blue, no warm or cool tint. Nothing darker than a mid-dark grey except its outline. The game colours the hair itself.
Make it a big, round afro: about one and a third times as wide as the head, rising about half a head above the top of the skull. Draw it as bold, simple shapes that still read when small: about six to eight round curls across the front view, each with a light top and a darker gap beside it, in the same chunky pixel style as the head, with a clean dark-grey outline round the whole afro.
Shade each curl smoothly and gently. Soft, even light from the upper left, only a little lighter on that side. No shine, no glow, no single stray dots.
Draw only the afro: no eyes, no skin, no hairband, nothing else.

4. What a good picture looks like: five flat green figures on magenta, each wearing the same GREY afro, about the size they were sent at. If a figure comes back narrow and tall, or the afro has colour in it, ask once more: "Same again, but keep each figure exactly the size and shape of the sheet, and the afro pure grey."
5. Send the picture back here. You do not need to cut or resize anything.

## For the builder (not for the owner; CHECK BEFORE YOU RELY)

- The sheet is docs/art/headwear-mannequin.png (made by tools/make_headwear_mannequin.py; five heads SOUTH / SOUTHWEST / EAST / NORTHEAST / NORTH; west, northwest and southeast are mirrors).
- In: tools/import_headwear_green.py --category hair with a NEW id (afro-grey), so today's afro is untouched until he has seen it. It reports a fit score a facing: 0.95 and over is good, under 0.90 regenerate (docs/specs/eyewear.md, step 2).
- Today's afro measured: its box 68 px wide against a head of about 50 (in the 256 frame), rising about 28 px over a head about 45 tall.
- Grey works with TODAY's recolour as it is (the chosen colour times the pixel's brightness over the piece's average); the "Default" swatch shows a piece as drawn, which would be grey, so this piece names a default colour.
- The bounce: a setting in the piece's meta, played where the head piece is placed; a slider on a tool page; nothing moves a head piece on its own today except the cape.
- Judge it in six swatches at least, black, white and blonde among them, standing and running, by day and by night.
