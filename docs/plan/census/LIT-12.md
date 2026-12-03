# LIT part 12 (v2.3.6971): a body with drawings lit under armour, and on other players

The card: `docs/plan/cards/LIT.md`; parts 7 and 9's notes `LIT-7.md` (the
owner's bro, his drawings laid over the numbers) and `LIT-9.md` (what it
left). The pictures: `mp-litlook armour-look` and `armour-look-off`.

The owner, 2026-12-02, 15:00 UTC: *"let me know when your character should
be working in lit 2d and when the whole lit 2d thing is finished this is a
big part of the game"*.

Picture for the owner: `docs/shots/lit-armour-owner.webp` (his look, a red
monkey with One Eye, checked boots and a cowboy hat, in iron plate and
greaves, standing in BroTown: on the left `?litmarks=0`, the flat copy as
before this part; on the right lit: his neck and face shaded on his right,
the side away from the sun).

## What this part lit (one system: a body with drawings)

LIT 7 lit the owner's body only when he wore no chest or leg armour. Under
armour his body went back to the full-colour copy, which the light never
reaches (LIT-9's left 2). He wears armour in play.

- **Under armour** (`entityRenderer.js _localLookMarks`, `_marksArmourOk`):
  where the armour is masked from the numbers (`lookArmourOn`, a phone), the
  body with drawings is the numbers' frame, MASKED by the same worker as
  every other look's (`playerSkins.js getLookBodyEntries` with `marks`: the
  two refusals for the drawings are not this body's), lit, and the
  drawings' sprite (`_lookMarks`) goes over the masked frame, under the
  plates. The drawings' sheets are LIT 7's (baked behind the loading screen
  by `preloadBodyAll`, armour or not): no new sheet.
- **Other players with drawings** (LIT-9's left 3; `_peerLookMarks`): the
  same, bare or under armour, with THEIR look and their mirrored drawings.
  A peer's sheet bakes the first time they are drawn so, as every pose of a
  peer's look has always (the preload law's named exception).
- **The residue and the drawings both over the body** now: the drawings
  next to the body, the residue (the chain belt, the steel fill) over them,
  each with its own place, so neither moves the other every frame (TRAPS
  §218; `_placeLookResidue`).
- Not changed: picking up in armour, fishing, the south block, a full-set
  figure (the copy, as before).
- **The off-ramp**: `?litmarks=0` (a row in the switch table): bare only, as
  LIT 7 left it, and other players their copy. `?lit=0`: all flat.
- Probe: `__btSelfSprites()` now says of each piece whether it is drawn from
  the numbers (`look`) and its alpha.

## Measured (the box, `mp-litlook`, an upright iPhone, `?lit=1`)

- `armour-look`: plate and greaves worn; the body a look frame, the
  drawings laid over it (115 frames drawn so, 7 while the sheet baked: the
  old path). The bro's crop lit against the same instant unlit: 51% of its
  pixels changed, his left +3.0, his right -17.5.
- `armour-look-off` (`?litmarks=0`): the full-colour copy, nothing laid
  over it.

## MB and ms

- **MB**: nothing new loaded on the owner's phone: the drawings' sheets are
  LIT 7's, already baked behind the loading screen. The armour's readiness
  pass still bakes his masked full copies (now unused while lit): a saver
  for later, not taken here. The default look (what `mp-membudget` plays)
  wears no drawings: not reached. **No line moved.**
- **ms**: one more quad (the drawings) over an armoured figure with
  drawings; the body moved from Pixi's flat program to the look program.
  The default look never asks.

## Left flat (each a part of its own; hour guesses)

1. **The monkey's face piece and the other species** (`traits/speciesArt.js`,
   `entityRenderer.js _placeSpecies`): recoloured full-colour copies, flat
   on the owner's face. A bake of the species art into numbers with a skin
   role and a shape (a set beside `heads`), then the two halves as the
   heads (phone: the look program; computer: `litDeskTagFacing`). 2 to 3
   hours.
2. **A computer's stand-ins and weapons** (the sword swing's body and torso,
   the bow's, the weapons): their shapes are already baked
   (`public/world/shapes/look/standin.png`, `standinlegs.png`,
   `weapons.png`); they need `DESK_SETS` rows in `litDesk.js` and
   `litDeskTag(frames, 'standin', sheet)` where `effectsRenderer.js` makes
   the strips (the old path's cells must match the manifests' cells: check
   by a `desk-kit` picture). 1 to 2 hours.
3. **A computer's armour** (LIT-10's left 5): drawn by the shine's program
   (`lightfx/sheenBatch.js`), which has no lit form. The armour's shapes
   are baked (`gear.png`, `gearwalk.png`); a lit form of the sheen program
   as `litDesk.js` made of the sharp one (the directory's entry in the
   texture id, the light once after the shine). On a phone the armour is
   already lit (the look program's shine form). 2 to 3 hours.
4. **The armour's unused full copies** for a lit look with drawings (a
   memory saver, not a light): skip `prewarmMaskedBodyFrames` for poses
   `getLookMarksFrame` serves. About 1 hour.
