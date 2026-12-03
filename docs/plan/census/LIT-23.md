# LIT part 23 (v2.3.7123): the townsfolk with drawings, lit (and their full copies freed)

The card: `docs/plan/cards/LIT.md`; the job is the first of LIT-22.md's
"still drawn from full copies" list. The suite: `server/test/lit-folk.test.mjs`;
the phone check: `mp-bodysheets folk` (`BT_QA_SHEETS_ONLY=folk`, with
`BT_QA_SHEETS_QUERY=litfolk=0` for today's picture).

Picture for the owner: `docs/shots/lit-folk.webp` (by day: the Farmer before
and after, the Beastmaster before and after; before is `?litfolk=0`).

## What this part lit

Four townsfolk wear looks the shared colour numbers refuse: an eye style (the
Farmer's wtf eyes, the Beastmaster's sleepy ones, a third with sleepy eyes)
and a stripe on the trousers. They were drawn from full-colour copies, flat,
the only flat bodies left in BroTown, and their copies were 16 to 18 MB held.

- **The draw** (`entityRenderer.js _drawFolk`): where the numbers refuse his
  pose, while lit, his body is the numbers' frame (lit) and his drawings are
  laid over it (`getLookMarksFrame`, `_placeLookMarks`), as every other
  player's since LIT 12 and the bro's own since LIT 7. Flat, `?litfolk=0`,
  or his drawings' sheet not baked yet: the copy, as before.
- **The bake** (`prewarmFolkBodies`): lit or flat is known first
  (`playerSkins.js whenMarksDecidable`: the same promise behind the same
  loading screen), then each refused pose bakes his drawings' sheet
  (`folkMarksAsk`) INSTEAD of the copy. Flat: the copy, as before.
- **Far from town** (EN PR 3's step): the drawings' sheets' keys are asked as
  the copies' were (`_marksSheet` answers `bodyKeysAsked` with its key and
  bakes nothing), so their chip copies go with the rest.
- `?litfolk=0`: as before (a row in the switch table).
- The renderer's file was at its line (four-lines: 8008 statements): the two
  questions went to `leaves/entity-townsfolk.js` (`folkLookTex`,
  `folkPrewarmMarks`, `FOLK_MARKS`) and the townsfolk's two margins
  (`FOLK_FAR_MARGIN`, `FOLK_POSE_MARGIN`) to `tables/townsfolk.js`, moved
  unchanged: the file stays at 8008.

## Measured (the box, an upright iPhone, `?lit=1`, BroTown, the default look)

A pragmatic sample (CLAUDE.md part 6, a slow box): two of the four, the
Farmer and the Beastmaster, standing, walked up to (never tapped); the census
counts all four's sheets.

| | `?litfolk=0` (as before) | lit (this part) |
|---|---|---|
| the townsfolk's full copies held | 18.29 MB | **0.03 to 0.14 MB** (a stand facing built before his drawings' sheet was in, some runs) |
| their drawings' sheets | 0 | 3.60 MB |
| every body sheet held (default look) | 21.56 MB | **6.90 to 7.01 MB** |
| drawn from (the census, any visible sprite) | the copies | their drawings over the numbers, no copy |
| his crop lit against unlit by day | Farmer 14.1% changed (the ground round him) | Farmer 19.7% changed, darker on his right (-32.9k left, -59.4k right); Beastmaster 25.8% |

- **Saved: 14.7 MB** of the page's held pictures on any look (the
  townsfolk are everyone's).
- By night (`__btLitHold`, the moon and a lamp): pictures
  `tools/qa/mp/out/litfolk-*-night.png`; not a check of its own.
- `mp-membudget` (the default look) is the same pictures less these: no line
  lowered here.

## The dodges (each planted once and seen red in `lit-folk.test`)

- D1 the copy still baked beside the drawings' sheet: §2b.
- D2 decided before lit is known: §2a.
- D3 the overlay left over the copy: §1b.
- D4 the far step baking a drawings' sheet: §3.

## FLAGS

- Sampled two of the four, standing (the box draws a few frames a second);
  the jog and work poses are the same code (the census holds no copy of any
  of their poses). The other option: walk all four through every pose.
- His drawings' sheet not baked yet (a slow phone at the first sight): the
  copy draws meanwhile, as LIT 12's peers. The other option: hold him
  hidden until it is in.

## Left

Of LIT-22's list: the owner fishing (1.9 MB) and the shield's south block
(about 1.5 MB).
