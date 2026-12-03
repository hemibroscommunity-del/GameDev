# LIT part 22 (v2.3.7120): the full copies the lit bro never draws (a memory saver)

The card: `docs/plan/cards/LIT.md`; the question is LIT 17's flag 4
(`docs/plan/census/LIT-17.md`): with the owner's look, lit, 33.9 MB of
full-colour body sheets held, bare or armoured. The orchestrator (part 69):
*"the phone has about 8 MB of room"*. The suite:
`server/test/lit-sheets.test.mjs`; the census: `mp-bodysheets` (new).

Nothing changes on screen.

## How it was measured

`mp-bodysheets` (an upright iPhone on the box, `?lit=1`, the Wheel's
BroTown): every body sheet held (`playerSkins.js _bodySheets`: its key, its
MB as RGBA with mips, the way `__btLookMarks` counts), and whether ANY visible
sprite on the stage drew from it at any of about 80 samples
(`__btBodySheetsDrawn`, pixiRenderer.js): standing, walking the eight
facings, then in iron plate and greaves (worn by the page's lever) walking
them again. Two looks: the owner's (red monkey, One Eye, checked boots,
cowboy hat) and the default. The probe proves itself: the owner's drawings'
sheets (`/mk`) read DRAWN.

## Whose they were (before)

| | owner's look | default look |
|---|---|---|
| full-colour sheets held | 32.72 MB, none drawn | 23.11 MB, none drawn |
| ...the bro's own | about 16.4 MB (jog every facing and flip 8.2, hit 2.5, dodge 0.9, mine 0.7, stand 0.2, fish 1.9) | 4.82 MB (fish 1.9, hit 1.6, mine 0.7, dodge 0.6) |
| ...the townsfolk's (four refused looks: eye styles, a stripe) | about 16.3 MB | about 18.3 MB |

Who built the bro's own (a stack recorded at each sheet's first build, a
throwaway probe on an unminified build):

1. **The loading screen's armour readout.** `loadTimes.js markLift` (since
   v2.3.6760) reads `window.__btMaskedCoverage` at every lift, and that QA
   probe asked `getBodyFrame` for every frame of every pose it counted, armour
   or none, which BUILDS each sheet it asks for. Every jog, hit, dodge and
   mine sheet of a drawn look came from here.
2. **The spare sets' pass** (`prewarmAltWornSets` opens with
   `preloadBodyVariant`: stand, jog and hit, every facing and flip), after the
   loading screen, armour or none.
3. **`preloadBodyAll`** for a look the numbers draw whole (the default's hit,
   mine and dodge in his walking skin, v2.3.2861).

While lit, on a phone, the bro is drawn from the colour numbers in all of
those poses (`getLookBodyFrame`; a drawn look with its drawings laid over,
`getLookMarksFrame`), bare and, where the armour is masked from the numbers
(`lookArmourOn`), in armour.

## What I did

- `playerSkins.js fullSheetSpared(pose, dir, art, eyeStyle)`: true where this
  page will never draw the bro's full copy: the LIT look program drawing
  (`lookLitDrawing`), the numbers having the pose, `lookArmourOn`, and the body
  the numbers' whole or (a drawn look) their marks with `?litmarks` on.
  KEPT: every facing **south** (the shield's south block draws the copy, in
  any pose), **fishing** (its own sheet and rod), **picking up** (in armour,
  the copy), flat, a computer, a software chip, a pose the numbers lack.
- `preloadBodyAll`: a look the numbers draw whole waits for lit or flat (as
  LIT 7's drawn looks already did), behind the same loading screen, then
  builds only what is not spared. Flat or no look palette: at once, as
  before.
- `preloadBodyVariant` (the spare sets' pass): skips a spared sheet.
- `__btMaskedCoverage` reads with `peekBodyFrame` (what is built, never a
  bake); a frame whose sheet is not built has no masked copy, so it counts
  missing (its answer for anything drawn is unchanged).
- The townsfolk's sheets are untouched: they ARE drawn whenever one of the
  four is near (the samples here just had none in view), and LIT's lit path
  for them is not built (their full copy is their only picture; EN PR 3
  already lets their chip copies go far from town).
- `?litsheets=0`: as before (a row in the switch table).

## Measured after (the same box, the same scenario)

| | owner's look before (main) | owner's look after | default before (main) | default after |
|---|---|---|---|---|
| full-colour sheets held | 32.72 MB | **21.83 MB** | 23.11 MB | **21.56 MB** |
| ...the bro's own | about 16.4 MB | **3.54 MB** (fish 1.92, jog south 1.14, hit south 0.34, stand 0.14) | 4.82 MB | **3.27 MB** |
| drawn at any sample | none | none (his drawings' sheets: drawn) | none | none |

- **Saved: 10.9 MB on the owner's look, 1.55 MB on the default look**
  (the hit and dodge facings that are not south; the default never built
  his jog or stand copies).
- In iron plate and greaves (`mp-litlook armour-look`): full-colour sheets
  26.02 MB against 33.91 MB (LIT 17's runs); every one of the 177 armoured
  frames ready, the masked copies 32 (fishing's), the body lit with his
  drawings over it. 5 of 5.
- Control (`?lookpalette=0`, the bro drawn from his full copies): the probe
  reads his jog sheets DRAWN (8.24 MB), so "none drawn" above is a reading,
  not a blind probe.
- `?litsheets=0` restores main's path by construction (the gate answers
  false: every builder as before); its census run did not enter the world
  in three tries on this box (the first page of a run often does not), so
  the "before" column is main's build, the same scenario.
- `mp-membudget` (the default look) reads the same pictures less 1.55 MB of
  the page's own memory: no line lowered here (the check's lines are the
  chip's and the heap's; see the PR).

## The dodges (each planted once and seen red in `lit-sheets.test`)

- D1 south spared (the south block's copy gone): §1.
- D2 spared flat (`?lit=0`, a computer): §1.
- D3 the readout still baking: §2.
- D4 `preloadBodyAll` deciding before lit or flat is known: §3.

## FLAGS

- A frame asked for anyway in play (the armour's masks falling back for lack
  of a palette row, a south-facing pose not kept) bakes on the spot, as every
  peer's and townsperson's look always has: the first frame of it is the
  shipped picture for the moment the bake takes. The other option: keep every
  facing's copy for the armour's fallback (the 10 MB back).
- The townsfolk's 16 to 18 MB: drawn, flat, whenever one of the four refused
  looks is near. A lit path for them (their drawings over the numbers, as
  other players since LIT 12) would let their full copies go too: a part of
  its own (about 2 hours), not this one.

## Still drawn from full copies (a list for later parts; from the census)

What is still held after this part, and what lighting it from the numbers
would free (`mp-bodysheets`; MB as held, RGBA with mips):

| family | held now | lit from the numbers would free |
|---|---|---|
| the townsfolk whose looks the numbers refuse (four: two with eye styles, one with a stripe, one with the wtf eyes) | 16.3 MB (owner's run) to 18.3 MB (default's) | most of it: their drawings over the numbers, as other players since LIT 12 (`_peerLookMarks`) and his own since LIT 7; the biggest share. About 2 hours |
| the owner fishing | 1.92 MB (fish, south) | 1.92 MB: the fish sheet carries the rod and his drawings unmirrored (getLookBodyFrame and the marks both refuse it). About 1 to 2 hours |
| the shield's south block (raised facing south) | owner 1.52 MB (jog 1.14, hit 0.34, stand 0.03); default 1.35 MB (hit 0.34, dodge 0.29, mine 0.72) | the same: the south block cuts the body in bands from the copy (`_placeSouthBlockLegs`). About 1 to 2 hours |
| picking up in armour (a drawn look) | nothing held (built on the spot when it happens) | nothing held; the picture itself stays flat |
| a baked shirt colour | nothing held (no caller passes a shirt since v2.3.756) | nothing |
| a full set (the knight figures) | not body sheets (the full set's own figures) | not this store |

## Left

Nothing of this job.
