# OG part 34: the owner's plus and minus on the dashboard's fold button (v2.3.6954)

The owner, about 14:15 UTC 2026-12-02 (to part 58, with a picture): "Swap out
arrows for expanded minimize icons of plus and minus. Art attached. Swap out
references to the dashboard arrows to these in quests and whatever". Then,
about 14:30, with a second picture: "This has the transparent background use
this version instead from part 58".

## What changed

- `public/ui/dashboard/fold-plus.png` (10.9 kB) and `fold-minus.png`
  (10.5 kB): 144 x 144, 128 colours each, cut from
  `docs/design/owner-2026-12-02-plusminus/plus-minus-transparent.png` by
  `tools/art/cut-plusminus.mjs`. Each half of the sheet is cut by its own
  button's alpha bounds over 32 (the specks above the buttons are alpha 1 to
  15), squared round its centre, everything outside the button's bounds
  cleared, area-scaled, `reduce256`, read back by `verifyPng`. Family row
  `ui-foldplusminus`; `tools/assets/shipped.json` rewritten.
- `dash/foldArrowSwitch.js`: `foldPlusMinusOn()` (`?plusminus=0` the arrow),
  `foldFace()`, `foldPicture(min)`, `foldPictureUrls()`, the two URLs.
- `BandClose` (`dash/BandGrip.jsx`): its img is `foldPicture(min)`'s src and
  turn; new hook `data-fold-face="plus|minus|arrow"`; `data-fold-arrow` keeps
  up (folded) / down (open), so mp-brocard and mp-bandshots read it as before.
- `controlsPreload.js`: warms `foldPictureUrls()` (both pictures; the arrow
  under `?plusminus=0`; nothing under `?foldarrow=0`).
- `guideArrow.js`: the CLOSE lesson says "Tap the minus to see more of the
  world" ("Click" on a computer, through `deskWords`); "the arrow" under
  `?plusminus=0`; "Tap CLOSE" under `?foldarrow=0` and on the old side
  column's chip (`[data-land-fold]`). Pinned in `server/test/desk-teach`
  (1d, 1d2; it imports only `src/`), `band-grip` 7i, `mp-deskteach` 1.
- The switch `?plusminus` (table row, `docs/SWITCHES.md`, `switches.js`).
- Tests: `tools/guards/band-grip.test.mjs` 7a2, 7b2, 7c, 7d (three files),
  7e2, 7f, 7f2, 7g2, 7i, plant G7 / G8 moved; `mp-bandgrip` step 5 plays the
  plus and minus upright and sideways (844 x 390), the arrow under
  `?plusminus=0`, the words under `?foldarrow=0`.
- Docs: `docs/UI-DESIGN-NOTES.md` (the bullet after the arrow's),
  `docs/specs/desk-teaching.md` 1.
- The owner's picture: `docs/shots/og-plusminus-390.webp` (folded, the plus |
  open, the minus; 390 x 844, the Wheel's BroTown).
- `mp-bandgrip` step 5 on this box: 14 of 16; the 2 reds were my own
  sideways line asking 44 px of a chip the band draws 40 px tall there (its
  row's height, the same for the arrow and the words; upright 44): the line
  now asks 40 sideways (measured 40). Not run again after that one-line change.

## Left alone, on purpose

- The computer's folded strip (`BottomDashboard.jsx` `data-desk-foldarrow`):
  drawn only under `?oneband=0` (the old side column; a computer's default
  band is the one band, whose chip is `BandClose` and shows the plus and
  minus). Its chevron points into the world from a 30 x 44 slot on a grey
  strip that is itself the button; a framed plus there would be a button
  drawn inside a button. Kept.
- The coach's "Open your dashboard." and the guide's "Tap to open": they name
  no picture. QuestCoach's "Tap the arrow." is the old side column's chip and
  the computer strip's chevron, both still arrows.
- `src/ui/onboardingPace.js:7` and QuestCoach's OPEN mentions are history
  comments.
- The aria-labels ("Expand dashboard" / "Minimize dashboard" / "Close").
- `fold-arrow.png` and `cut-foldarrow.mjs` stay (the off-ramp).

## Memory

Two 144 x 144 pictures instead of one: about 83 kB decoded each, at most
both decoded once warmed: about 0.08 MB more than the arrow. No line moved.
