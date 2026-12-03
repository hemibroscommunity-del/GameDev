# LIT part 25 (v2.3.7125): picking up in armour, and the head over the plates, lit

The card: `docs/plan/cards/LIT.md`; the job is from LIT-24's "still flat"
list (picking up in armour). The suite: `server/test/lit-pickup.test.mjs`;
Picture for the owner: `docs/shots/lit-pickup.webp` (in a plate, lit and unlit; in plate and greaves, lit, unlit and by night).
The phone check: `mp-bodysheets pickup` (`BT_QA_SHEETS_ONLY=pickup`, with
`BT_QA_SHEETS_QUERY=litpickup=0` for today's picture). Below, the shield's
south block, looked at and left flat (the orchestrator's call, part 70).

## What this part lit

The owner's look (One Eye, checked boots) in armour:

- **Picking up, his body** (`leaves/entity-look.js _marksArmourOk`): LIT 12
  left the drawings off pickup under armour; the pickup body is never masked
  (both draw sites), so it is drawn as bare: the numbers' frame with his
  drawings over it. In a full set the body is hidden (the head overlay shows
  over the plates), as before.
- **The head over the plates** (picking up, a hit taken, mining, a full
  set's jog: `getPickupHeadFrame`): the numbers draw it for most looks
  (v2.3.4961) but refuse an eye style's erase and a face drawing, so his was a
  full-colour copy, flat over his lit body in every one of those poses. While
  lit it is now the numbers' own head with its drawings alone laid over it
  (`playerSkins.js getHeadMarks`; `entity-look.js headFrameLit`, `headShow`:
  the overlay on the head it belongs to, hidden over any other, its own place).
- **The bake** (`bodyRecolor.js bakeHeadFull` `marks`): the head's drawings
  alone (the erase's fill kept by the diff, a face drawing's ink stamped after
  it), by the head key's MARKS_SEG, on the worker and the page.
- **Behind the loading screens** (`preloadBodyAll`'s pickup head,
  `_preloadJogHeads`' jog, hit and mining heads): lit or flat known first
  (`whenMarksDecidable`), then a refused head bakes its drawings alone
  INSTEAD of the copy.
- `?litpickup=0`: both as before (a row in the switch table).
- `entityRenderer.js` stays at its four-lines line (8008): the two helpers
  are in the leaf; `_placePickupHead` changed two lines in place.

## Measured (the box, an upright iPhone, `?lit=1`, the owner's look, the pickup freeze held on the page)

A pragmatic sample (CLAUDE.md part 6): picking up facing south, in a chest
plate alone, then in plate and greaves (`__btGearSet`); the head's hit,
mining and jog overlays are the same code (not photographed).

| | `?litpickup=0` (as before) | lit (this part) |
|---|---|---|
| in a chest plate: his body | the copy (flat) | `bt-look:pickup-south` with his drawings over it |
| the head over the plates | its full-colour copy | `bt-look:bodyheads/pickup-south-head` with its drawings (the One Eye) over it |
| his crop lit against unlit by day | plate 17.5%, set 18.4% (his body and head flat; the plates and ground lit) | plate 21.2%, set 15.9% (his body and head lit too) |

The same run's head-sheet probe (`__btHeadSheets`, the existing one): with
his look the jog heads (south, southwest, east) and the pickup head were
copies ("bake") and the hit, mining and north-jog heads already the numbers'
("look": no eye style on those sheets). Lit, the refused ones are now the
numbers' head with the drawings over it.

- **MB**: small: a head sheet is a downscaled crop (HEAD_DS); the drawings
  alone replace the copy, so the held size moves by kilobytes. No
  memory-budget line moved.

## The dodges (each planted once and seen red in `lit-pickup.test`)

- D1 the head's drawings asked flat: §2a.
- D2 the head bake whole (a flat copy over the lit head): §3a.
- D3 the copy still baked beside the drawings: §4a.
- D4 the overlay left over another head: §5.

## FLAGS

- A face drawing (the owner has none) is stamped onto the clear drawings'
  picture after the diff (`stampHeadInk`); not photographed. The other
  option: the drawings alone without the face ink, the copy for a face.
- The head's drawings sheet not baked yet: the copy draws meanwhile.

## The shield's south block: looked at, left flat (part 70's call)

Shield raised facing south, walking, the body is two BANDS of one figure:
the standing frame above the jog frame's waist row, the jog frame below
(`_placeSouthBlockLegs`, `_placeBand`, `_bandTex`; v2.3.1872, the owner's
"frozen torso half so jogging while blocking doesn't look weird"). Both read
the full-colour copies. Lighting it takes, read in the code:

1. the body bands cut from the numbers' frames: a cut routes to the look
   program by its SOURCE and finds its shape by its place in the sheet, but
   its colours are the TEXTURE's (`packedId` reads `t._btLook.row`), so each
   band texture must carry `_btLook`/`_btLookMirror`, cached per look frame
   and dropped with the look's sweep (about 1 h);
2. the jog half under armour from `lookArmourFrame`, with its pending and
   fallback states (about 1 h);
3. the armour's RESIDUE (the chain belt, the steel fill) is placed over the
   body sprite and hides with it: in band mode it would vanish; two bands of
   it (about 45 min);
4. the drawings' overlay hides with the body too: two bands of the drawings
   (about 45 min);
5. a full set: the top band is the full set's figure, the legs the masked
   copy (30 min to look);
6. sparing the south facings' copies (`fullSheetSpared` keeps them for this)
   and the masked jog copies (30 min);
7. a phone scene: a shield worn, `S._shieldUp`, walking south (mp-blockface's
   scaffolding), four bands in step (1 h+).

5 to 6 hours, for 1.35 to 1.5 MB and one pose; a mistake shows two pairs of
legs, a missing half or a vanished belt each time he blocks facing south
walking. Left flat; the shield itself is lit (LIT 20).

## Left

Fishing dressed (LIT-24); the south block (above).
