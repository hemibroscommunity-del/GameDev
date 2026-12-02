# LIT part 17 (v2.3.6976): the armour's unused full copies (a memory saver)

The card: `docs/plan/cards/LIT.md`; the job is LIT 12's left 4
(`docs/plan/census/LIT-12.md`), repeated in LIT-13 and LIT-15. The suite:
`server/test/lit-bro.test.mjs` §6; the phone check: `mp-litlook armour-look`
and its twin `armour-look-copies` (`?litcopies=0`).

The owner, 2026-12-02, 15:00 UTC: *"let me know when your charger should be
working in lit 2d and when the whole lit 2d thing is finished"*. This part
changes nothing on screen: it is memory.

## What I found (checked, not taken from the notes)

- Since LIT 12, under chest or leg armour, lit, a body with drawings (the
  owner's One Eye and checked boots) is drawn as the numbers' MASKED frame
  with its drawings over it (`entity-look.js _localLookMarks`, the mask
  asked with `marks`: `getLookBodyEntries(..., true)`).
- The armour's readiness pass (`entityRenderer.js prewarmMaskedBodyFrames`,
  and the worn set in `prewarmAltWornSets`) asked `_localLookEntries`, which
  refuses such a body, so it took the old road for every frame of it: the
  body's full-colour sheet (`getBodyFrame`) and a masked full-colour copy
  (`_prewarmBake`) -- never drawn while lit.
- And it never decided the masked frames the lit body IS drawn with: those
  were made one by one in play, the plain body under the armour for the
  frame or two each took (`_lookArmourBody` pending). So the swap is also a
  small preloading fix: the frames drawn are now the frames made behind the
  loading screen.
- For the owner's look every facing is refused (the checks show from every
  side), so this is every armoured frame but fishing's and picking up's.

## What I did

- `playerSkins.js lookMarksServes`: would `getLookMarksFrame` draw this frame
  now (asked for, the drawings' sheet in, the numbers in)? The same steps,
  nothing counted (`mp-litlook` reads the counts as frames drawn).
- `entity-look.js _prewarmLookEntries(pose, dir, art, f)`: the numbers'
  entries for a look they draw whole (as before); for a body with drawings
  the lit look draws under armour, its `marks` entries; else null (the
  copy). The renderer's own gate (`_marksArmourOk`: `?litmarks=0`,
  `lookArmourOn`, not picking up), not fishing, and `lookMarksServes`.
- The worn pass, the spare sets' pass and QA's `__btMaskedCoverage` ask it
  instead of `_localLookEntries`. Where it answers: `lookArmourPrewarm` (the
  numbers' masked frame) and no copy. A spare set of a drawn look is decided
  when it goes on, as every numbers-drawn look's already was (v2.3.3752).
- `?litcopies=0`: the copies, as before (a row in the switch table).

The copies stay wherever they are still drawn: `?litcopies=0`,
`?litmarks=0`, `?lit=0`, a computer (lookArmourOn false: LIT 15's lanes), a
software chip, fishing, picking up, and any frame whose drawings' sheet is
not baked yet (the renderer draws the copy then, so the copy is baked).

## Measured (the box, `mp-litlook`, an upright iPhone, the owner's look with the cowboy hat, iron plate and greaves)

MEASURED_HERE

The default look (what `mp-membudget` plays) wears no drawings and no
armour: it never reaches this path. **No line moved.**

## Found on the way (not this part's)

- `mp-litlook`'s kit (`/dev/kit`) answered "player not online" for a fresh
  character in the Wheel on this box (the page in the world, its id the
  worker's); the armour scenes now wear the plate by the page's own lever
  (`__btGearSet`) when the kit does not land, and say so in the log.
- A second scenario in one `mp-litlook` run often fails "in the world" on
  this box; one at a time passes.

## Left

Nothing of this job. Lit 2D after this part: LIT 14's farm ground and the
dungeons' floor (#2546, in flight) and LIT 15's computer gathering figures
(tag 6978, in flight).
