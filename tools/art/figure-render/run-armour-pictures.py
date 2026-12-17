#!/usr/bin/env python3
"""v2.3.7165: the pictures the mannequin page's step 11 hands the owner to
attach in Gemini for HIS ARMOUR ON HIS RUN, one facing at a time (card ART;
?newbro=1; the prompts are public/tools/mannequin/app.js runArmourPrompts).

The owner, of his standing in steel and copper (2026-12-12): "Yeah those look
good".  The card's plan then (docs/plan/cards/ART.md, the armour test): each
motion gets the same edits, the standing armour attached so the design stays
the same.  The run first (the motion seen most), one facing first as a test.

  - public/tools/mannequin/run-strip-<dir>.jpg: the owner's own Gemini run
    strip for the facing (docs/design/owner-2026-12-08-mannequin/
    run-<dir>-gemini.png), THE picture his run in the game was cut from
    (newbro-strip.py), on white, at its own size: Gemini edits it, so each
    armoured frame lands on the frame it was cut from;
  - public/tools/mannequin/armour-design.jpg: the design, the fourth try's
    whole set on him (gear-full4-gemini.jpg, the owner's own Gemini picture
    the game's standing armour was fitted from), copied as it is.

v2.3.7167: and step 12's, HIS ARMOUR ON HIS SWORD SWING AND HIS GETTING HIT
(the owner, told his armour leaves him for each swing and flinch: "Yes add
step 12 for swing and hit armour"): public/tools/mannequin/
swing-strip-<dir>.jpg and hit-strip-<dir>.jpg, the owner's own Gemini swing
and hit strips (swing-<dir>-gemini.png, hit-<dir>-gemini.png: THE pictures
./newbro-swing.py and ./newbro-hit.py cut the game's from), on white at their
own size, as the run's; the design the same picture.

JPEG, as step 10's pictures (made, not shipped to the game: the tool page
only).  The page never makes them.

  python3 tools/art/figure-render/run-armour-pictures.py
"""
import os
import shutil

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SRC = os.path.join(REPO, 'docs', 'design', 'owner-2026-12-08-mannequin')
OUT = os.path.join(REPO, 'public', 'tools', 'mannequin')
DIRS = ('south', 'southwest', 'east', 'northeast', 'north')
QUALITY = 92


MOTIONS = ('run', 'swing', 'hit')   # v2.3.7167: + step 12's swing and getting hit


def main():
    for m in MOTIONS:
        for d in DIRS:
            im = Image.open(os.path.join(SRC, f'{m}-{d}-gemini.png')).convert('RGBA')
            white = Image.new('RGBA', im.size, (255, 255, 255, 255))
            white.alpha_composite(im)
            out = os.path.join(OUT, f'{m}-strip-{d}.jpg')
            white.convert('RGB').save(out, quality=QUALITY, optimize=True)
            print(f'{out}: {im.size[0]}x{im.size[1]}, {os.path.getsize(out) // 1024} KB')
    out = os.path.join(OUT, 'armour-design.jpg')
    shutil.copyfile(os.path.join(SRC, 'gear-full4-gemini.jpg'), out)
    print(f'{out}: copied, {os.path.getsize(out) // 1024} KB')


if __name__ == '__main__':
    main()
