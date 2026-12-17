card: TCH
branch: claude/tch-touch-floor
prs: PR 1 #2677 (tag 7380, the creator): draft, the audit's fixes pushed; waits for the auditor's re-check
state: ready (PR 1 waits for the re-audit; PR 2 not started)

- **Done**
  - PR 1 (7380), the creator: the floor module `src/game/touchFloor.js` and its suite `touch-floor`; ink cells 36 upright / 32 sideways / 44 tablet, round, scrolling; Default a 36 px box as wide as its four colours, the well quiet inside it; shoe patterns equal cells at the floor both ways (three a row upright); the name field and the die two columns of one framed well; Back a 44 px box in its old 34 px of column; `?touchfloor=0` (switch table row); phone test `mp-cctouch` (six screens; section 7 plays the switch thrown); `mp-ccsize` follows the die into the well.
  - The audit's fixes (one commit, same tag): Flip back over the frame's foot as the owner's mockup draws it (55% below the pane's edge, 42% before), the chest, shirt and leg tap boxes ending above it and reaching up to stay 44 tall, never into the face's (the editor's column ~2 px taller, not 28: `mp-ccink`); the options keep one whole row of tiles, the colours giving way on Shirt (320x568, the 1366x768 laptop); two rows of ink sideways (844x390, 667x375) and at 390x664; the tablet card's cap +47 px; the editor's sixteen round, a 2 px column gap sideways; Back's box behind the switch.
- **Next**
  - The auditor re-checks PR 1. Then PR 2 (7381: the Bro card, the party, the inspect card's Close), on top of the BDG branch for `OneBroCard.jsx`.
- **Found**
  - On this loaded box (seven lanes) suites with a time limit can go red in the full run and pass alone: `session-door` (180 s, `dungeonground` thrown, in `switches-thrown`) and `open-hand` (precheck at 10:31; alone, exit 0). Not this card's.
  - On a 320 phone the editor's picture is 103 px: face, chest and Flip cannot stack at 44 each, so the chest's tap box is ~30 px tall there (between the face's and Flip, sharing no point with either).
  - The editor's colours cannot reach 32 px sideways at 667x375 without growing the editor (eight across want 270 px of a 243 px column): 28.6 there.
- **Needs**
  - Nothing.
