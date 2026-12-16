card: UIF
branch: claude/bdg-skill-badges
prs: 7281 (Bro Info weapons lying level, no lines; carries #2669): working
state: working

## Done

- 7281: #2669's change (v2.3.7245: the Sword, Bow and Staff pictures fill
  their squares, each level a gold-rimmed badge) plus the owner's two
  tweaks (2026-12-16: "remove the visible separators and turn all of the
  icons horizontal so there's more room for the number"): no line between
  or around the three (the sideways left panel's line over them too, its
  room the row's); each weapon's own art turned 45 degrees to lie level in
  a short band, its level under it in the plate, 18 px on a 390 phone (13
  under #2669). `?flatlevels=0` is #2669. Suite `bro-show` part 7; phone
  test `mp-broshow` (every device, before and after pictures).

## Next

- The audit's findings (the owner's audit rule), then the gatekeeper.

## Found

- The turned bow is near square (its arc stands across the arrow), so it
  reads smaller than the sword and the staff in the same band. No new art
  (the art law): the owner's call if it should change.

## Needs

- When 7281 merges, #2669 can be closed (this PR carries its change).
