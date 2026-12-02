# OG part 21: the owner's controller art (v2.3.6941)

The owner, about 02:20 UTC 2026-12-02, with two pictures: *"Also replace the controller housing and buttons with these."*
Originals: `docs/design/owner-2026-12-02-controller/` (not shipped). Cut by `tools/art/cut-padart.mjs` into
`public/ui/padart/` (the steel set's names and sizes, plus `-down` twins), measured in `src/data/padArt2.js`.
`?padart=0` gives the steel set of 2026-11-26 back. Held by `tools/guards/padart.test.mjs`; played by `mp-padskin` 10.

## The mapping (what each control IS)

| Control | Piece | Owner's button (UP / PRESSED) |
|---|---|---|
| Stick base | `stick-base` | blue-grey leather with gold arrows (the housing's one at rest; the pressed one while a thumb drives) |
| Stick knob | `stick-thumb` | knurled metal cap, cut inside its grey ring (share 0.8) |
| Attack, sword | `attack-sword` | red, sword |
| Attack, bow | `attack-bow` | red, bow (the stick's knob with a bow: moves with the thumb as before) |
| Attack, staff | `attack-staff` | red, staff (the same) |
| Attack, unavailable | `attack-off` | the red sword greyed (made; no twin) |
| Jump | `jump` | green, leaping figure |
| Block (the big button in a fight) | `shield` | blue, shield |
| Special | `special` | gold, four-point star |
| Skate | `skate` | purple, skateboard |
| Charge | `charge` | purple, sword with speed lines (the dash attack) |
| Weapon well | `slot` | blank slate |
| Weapon well, in hand | `slot-on` | blank in a gold ring (the lit slot) |
| Weapon icons | `icon-sword/bow/staff` | the weapon lifted off its red face (made; no twin) |
| Empty well (a hidden control) | `socket` | blank slate, PRESSED (sunk) |
| Whirlwind, Shield Bash (the tier) | `slot` (CSS) | blank slate with their own glyph over it |

Left as they were (not on the controller): Quick eat, the trap, Element Burst, the TALK/CHOP button, and every button on a computer.

## Sizes and memory

- 2 px a CSS px at the biggest drawn (the owner's 430 px phone), the steel's own: plate 860 x 262, big faces 131, the stick base 166, knob 80, small faces 75, wells 82.
- 128 colours a picture; 30 files, 237 kB (the steel set 138 kB). Decoded at most 2.3 MB if every piece were drawn at once (the steel set 1.7 MB); the browser decodes what it draws; only the set in use is warmed.
- The plate drawn in six horizontal pieces so every well sits inside it (left lobe about 0.8 as wide as tall): no control moved, no touch box changed.
