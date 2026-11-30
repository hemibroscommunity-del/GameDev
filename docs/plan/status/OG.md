card: OG
branch: claude/og-harvest
prs: #2462 (merged), PR 1b (working)
state: working

Done:
- PR 1 (tag 6920, #2462, merged): the old dashboard frame is the default (`?ui2=0`; src/game/switches.js FORMER_LOOK); `?ui2=1` the new frame and menus, remembered.
- PR 1b (tag 6922): harvest back on Attack in the two buttons; `?ctxharvest=1` the brass harvest button back; TALK stays; the two-button choice and the ranged stick untouched.

Next:
- PR 1b's checks; then PR 2 (tag 6921, `claude/og-hud`, the HUD).

Found:
- `?ctxbuttons=0` takes TALK away with the harvest button (src/game/contextButton.js ctxPick): why harvest has its own switch.

Needs:
- (none)
