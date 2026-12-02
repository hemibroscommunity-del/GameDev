# OG part 32: Attack's face at a resource (v2.3.6952)

The owner, about 13:43 UTC 2026-12-02, on an iPhone: *"Fix attack button's contextual resource gathering icon and
button depression depending on status of harvested resource. Tree cutting showed depressed button without pushing it
yet and switched to sword icon though I was wielding staff"*.

## Reproduced first (main at ec4644e5, `mp-gatherbtn`, an upright iPhone, `world: 'wheel'`, a staff in hand, a tier-1 tree on the commons)

| moment | main showed | right? |
|---|---|---|
| walking up, out of reach | the staff's raised face (`w-staff`) | yes |
| at the tree, no thumb | the axe on the EMPTY well (`socket.png`: a dark pit) | **no**: reads as pressed in |
| the first press | the SWORD's pressed twin | **no**: the sword |
| cutting (thumb up, the hits; the gesture's window; mid-stroke) | the SWORD's raised face, WAIT over it | **no**: the sword |
| the tree down (not alive), walking away | the staff's raised face | yes |

`S.rpg.activeSlot` stayed `staff` at every moment (the reading's fact 1b: not the cause). `data-latch` was absent
(the default is not the two buttons' latch) and `data-held` too (padHeld.js leaves Attack out): not the cause.

## Why

Both slips are in the controller's art (game.css `.bt-rjoy-base[data-pad]`), not the resolver's picture key:
- **The well**: v2.3.6640 put every picture that is not a weapon's (a tool, a door, a bed) on the EMPTY well,
  deliberately, for the steel set. In the owner's leather set (v2.3.6941) that well is a dark concave pit, the very
  look of a button pushed in.
- **The sword**: during a harvest the resolver writes `data-ricon="none"` (the cue's mini tool is the picture,
  v2.3.3018), and padSkin.js `PAD_ATTACK_ICONS` maps `none` to the sword's face, whatever is in hand.
The two-button latch's plain sword for any weapon (game.css `[data-latch]` `.bt-rjoy-strike`, v2.3.6546, the owner's
"general attack icon") is a deliberate earlier design, and it is NOT drawn in the controller (`[data-pad]` hides it):
left as it is.

## The fix

- `src/game/gatherFace.js` (no imports): `gatherFace({ on, ex, harvest, node, now, skill, act, weapon, slot, thumb })`
  gives `data-ricon` (as before), `data-rweapon` (the weapon in hand's face: sword, bow, staff), `data-rtool` ('1'
  while a tool is the picture or the chop runs) and `data-pressed` (a thumb only); `gatherFaceStamp` writes the two
  new attributes only on a change. BroTown's resolver reads it (two calls, one import).
- game.css: under `data-rtool` the empty well never shows; the weapon in hand's face does, its glyph under a plain cap
  of the face's own red (`.bt-pad-cap`, a span in Attack's face, controlSkin PadSkin; its pressed twin's darker red
  under a thumb). CSS over the owner's art: no new picture, nothing loaded.
- `?toolface=0` (its row in the switch table): no `data-rtool` / `data-rweapon`, the old CSS (the well, the sword).

## Checked

- `tools/guards/gather-face.test.mjs`: 28 checks (the four rows, never the sword over 24 moments, the switch, the
  stamp's writes, the wiring in BroTown, game.css and controlSkin).
- `mp-gatherbtn` on main: 6 red (2b, 2c, 3, 4, 4c, 4d: the well and the sword). On this branch: 16 of 16.
  Pictures: `tools/qa/mp/out/gatherbtn-{2-at-tree,3-pressed,4-cutting,5-tree-down}.png`.

## Left

- Doors, beds and the farm's acts still sit on the empty well (the owner named the resource only): the same rule
  would take them with one more key in `gatherFace`'s tool flag.
- While the chop waits (the hits landing) the face is blank under WAIT: the cue's mini tool comes at the gesture's
  window as before. Showing the axe through the wait too is one line.
