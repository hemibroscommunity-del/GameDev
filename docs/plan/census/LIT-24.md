# LIT part 24 (v2.3.7124): the owner fishing, lit (and his fish copy freed)

The card: `docs/plan/cards/LIT.md`; the job is the second of LIT-22.md's
"still drawn from full copies" list. The suite: `server/test/lit-fish.test.mjs`;
the phone check: `mp-bodysheets fish` (`BT_QA_SHEETS_ONLY=fish`, with
`BT_QA_SHEETS_QUERY=litfish=0` for today's picture).

Picture for the owner: `docs/shots/lit-fish.webp` (his cast, cropped above the knees: by day before,
`?litfish=0`; after, lit; and the night).

## What this part lit

His fishing pose was his full-colour fish sheet (`getFishFrame`: the rod in
pine, his drawings unmirrored, his colours), which the light never reached:
the numbers refuse it for his drawings, and LIT 7 kept the drawings alone away
from fishing (`bakeBodyFull`'s `!!marks && pose !== 'fish'`).

- **The draw** (`leaves/entity-look.js _localLookMarks`): fishing BARE (no
  chest, legs or shirt) and lit, his cast is the numbers' fish frame (the rod
  is in it) with his drawings alone laid over it
  (`playerSkins.js getFishMarksFrame`). Dressed (`_placeFishHead` reads the
  copy's pixels to lift his hand over the plate or tee), in the south block,
  flat, `?litfish=0`, or the drawings' sheet not in: the copy, as before.
- **The bake** (`bodyRecolor.js bakeBodyFull`): the drawings alone for
  fishing too; the rod's pine then finds nothing (the file's key pixels are
  left clear by the diff).
- **Behind the loading screen** (`_fishPrewarm`, from `preloadBodyAll` and a
  change of look): lit or flat known first (`whenMarksDecidable`), then bare,
  his drawings' sheet INSTEAD of the copy; dressed, the copy. A change of
  dress in play (chest, legs or shirt) bakes the copy then
  (`_fishDressFollows`), as an equip's armour bakes.
- **The armour readout** (`__btMaskedCoverage`, read at every loading
  screen's lift) peeks at the fish sheet (`peekFishFrame`): it built the copy
  on every page, armour or not.
- `?litfish=0`: as before (a row in the switch table).

## Measured (the box, an upright iPhone, `?lit=1`, the owner's look fishing bare, the pose held on the page)

| | `?litfish=0` (as before) | lit (this part) |
|---|---|---|
| his fish sheets held | the copy, 1.92 MB | his drawings alone, **0.33 MB** (no copy) |
| drawn from (any visible sprite) | the copy | the numbers' fish frame (`bt-look:fish-south`) with his drawings over it |
| his crop lit against unlit by day | 30% changed (the ground round him; his body flat) | 22% changed, darker on his right (left -14k, right -55k) |

- **Saved: 1.59 MB** while he is bare (the owner's usual dress). Dressed
  (armour or a shirt) the copy is baked and drawn as before: no saving there,
  and that cast stays flat.
- No memory-budget line moved (the default look does not fish there).

## The dodges (each planted once and seen red in `lit-fish.test`)

- D1 the drawings laid over a dressed fisher: §1a.
- D2 the fish bake still whole (a flat copy over the lit body): §2a.
- D3 decided before lit is known (the copy baked): §2b.
- D4 the readout baking the copy: §3.

## FLAGS

- Lit only bare: dressed fishing reads the copy's pixels for the hand over
  the plate (`_placeFishHead`) and stays the flat copy. The other option: a
  numbers-drawn head overlay for fishing (a part of its own).
- LIT 7's rule "the drawings alone never for fishing" is changed
  (`lit-bro.test` §1e moved with it): asked only for a bare fisher while lit.
- Putting a shirt or armour on in play bakes the copy at that equip; a cast
  in the very next second may show the shipped frame while it bakes. The
  other option: keep the copy always (the 1.6 MB back).
- Other players fishing are not changed (their copy, as before).

## Left

Of LIT-22's list: the shield's south block (about 1.5 MB).
