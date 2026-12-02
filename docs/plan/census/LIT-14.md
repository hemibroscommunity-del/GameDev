# LIT part 14 (v2.3.6973): the world's last pieces

The card: `docs/plan/cards/LIT.md`; part 11's list `LIT-11.md` ("Left flat").
The suite: `server/test/lit-world.test.mjs` §5-§7; the phone tests:
`mp-litlook world` and `world-off` (asked by `BT_QA_LIT_ONLY=world,world-off`),
`mp-recolour` (now lit).

Picture for the owner: `docs/shots/lit-worldlast-trap-arrow.webp` (the box
trap and the pine arrow, each lit by the sun on the left and with no light on
the right, three times their size).

## What this part lit

| piece | how | off-ramp |
|---|---|---|
| **the blue slime's orb and splat** (LIT-11 item 4) | already lit: a colour variant's sheets come through the retint door (`zoneTextures.js loadTrackedStripRetinted`), which has carried the strip's shape since part 2 (v2.3.6961), the orb and the splat among them. Nothing to change; `mp-recolour` now plays lit (`?lit=1`) and checks every sheet of the colour has its shape (6 of 6) | `?lit=0` (`?litfx=0` holds the GREEN slime's singles flat, not the blue's) |
| **the bow's pine arrow** (item 1) | a 256-colour twin (`arrow-pine.p256.png`, 965 colours cut to 256, moved 0.0014 OKLab), read whole on the worker with its shape (`/world/shapes/fx/arrow-pine.png`, the objects' rounded rise: a rod), as the anvil (p256.js `lit-pieces`); the white-hot special's frames read from its colour numbers (`hotArrowFx.js`, `paletteRegionRGBA`: no canvas drawn or read); the arrow sized by its picture, not its source (the shape's two rows would be drawn under it) | `?litfx=0` |
| **the box trap** (item 2) | a 256-colour twin (`trap-box.p256.png`, 252 colours: exact), read whole with its shape (`/world/shapes/fx/trap-box.png`, the objects' dome); its numbers kept in the page (never packed: `KEEP_NUMBERS`), so a missed trap's break is cut from them in play (`wheelShatter.js cutPicture` through `drawSourceRect`, as the Wheel's objects') | `?litfx=0` |

Both twins load only while the world is lit (`litOn()`, decided with the
colour-numbers program every twin waits for): `?litfx=0`, `?lit=0` and a chip
drawn flat load the pictures exactly as before.

## MB and ms

- **MB**: the arrow 16 KB as a picture in the page -> 4.4 KB of numbers (with
  its 2 shape rows); the trap 64 KB -> 18 KB, kept in the page (never packed:
  its break). On the chip a byte a pixel where four were. About 0.06 MB less.
  `mp-membudget` on GitHub (memory-budget, head 77fca687): heap 40.8 of 42.5,
  total 206.1 of 216. No line raised.
- **ms**: nothing new in play. The heat frames were made once behind the
  loading screen from a canvas read back; now from the numbers (4 096 pixels
  looked up). The trap's break cuts as before (a missed trap, rare).

## The phone test (QA box, software chip with `?lit=1`, the night by `__btTod`)

`mp-litlook world`: the arrow and the trap numbers with their shapes; the heat
read from the numbers; a break cut from the trap's numbers after the chip had
it (6 pieces); each lit lighter on its upper left than its lower right (arrow
0.940 / 0.929, trap 0.911 / 0.887; 698 and 5268 pixels changed). `world-off`:
the pictures, the heat from the picture, the break (6 pieces). The guard "a
monster beside the bro" is red on main too (no monster near the Flame Fields'
spot on this box). This box's loading screen takes about 150 s at 3x, so a
first page often misses the scenarios' 90 s wait (main the same): rerun.

## The dodges (each planted once and seen red in `lit-world.test`)

- D5 a lit piece's twin read with the world flat: §6c.
- D6 the white-hot frames read from the arrow's source as a picture: §6d.
- D7 the arrow framed by its source's size (the shape rows under it): §6e.
- D8 the trap's numbers packed like the other twins (its break: planks): §7c.

## FLAGS

- A rotated piece (an arrow flying up or down) is lit in its own picture's
  frame: the program turns the light for a mirrored or upside-down copy only
  (`litShade`'s signs), so an arrow flying straight down is lit on its screen
  right. A thin shaft: barely seen. The other option: the slope turned by the
  texture's full screen direction in the shared lit program (every lit thing,
  a change of its own).
- The trap's break pieces are flat (cut onto a canvas, full colour) for the
  second they fly; the box itself is lit.

## Left flat (files and an estimate)

1. **The farm's ground** (`paletteLoad.js`, `want.kind === 'ground'`: already
   colour numbers, /maps/farm_v2.png): `litColours: true` on its palette
   source, part 4's light by its own colours. About 20 min and a look at the
   farm (its painted ground may streak where the Wheel's swatches do not).
2. **The dungeons' floor** (`tileRenderer.js _floorSprite`, a TilingSprite of
   its land's ground picture): a TilingSprite is drawn by its own program, not
   the palette batcher, so it is full colour and unlit; to a grid of palette
   sprites or the Wheel's ground pieces first. About 1.5 to 2 h.
3. **The skateboard, dropped items, rare loot, coin piles, soot**: flat on
   purpose (part 11's view, the orchestrator's word).
