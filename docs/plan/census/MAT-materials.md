# MAT: the matter table, notes (card MAT)

## PR 1 (v2.3.7140), 2026-12-03

**Found** (each checked on main dbe35eb1):
- The cape's swing lived inline in `src/rendering/systems/entityRenderer.js _placeCape`: the panels' tilt and slide while jogging (mirrored facings negate), the hood's share by two K's (both 0). Its numbers are in `src/rendering/tables/look.js` (`_CAPE_JOG_TILT`, `_CAPE_JOG_DX`, `_CAPE_PIVOT_Y`, the K's), read through `leaves/entity-look.js _capeTune` (which also takes the QA bench `window.__btCapeTune`).
- The trees' gust: `src/rendering/worldLife.js gustAt(x, y, t, wind)`. `lifeClock.js` and the grass tufts are NOT on main (ART part 7's trial branch).
- The shine: `src/rendering/lightfx/sheenBatch.js`; the glow: `src/rendering/litShape.js HOT_ART` (a regular expression over picture names: the fire goblin, `ember-N`, `town-1`).
- "material" is taken (`src/rendering/traits/traitMaterials.js`, colour families inside a piece), so the code says MATTER.
- The world's objects (`public/tools/objects/catalog.js`) list by kind; "nature" holds trees and rocks. Chosen: a world object's matter is worked out from its id (tree, bush, tuft, grass, crop, flower ... leaf; the hot names fire; the rest solid).

**Chosen**:
- `src/game/matterTable.js`, pure (no imports): `MATTER` (the seven rows), `matterOf(category, id)`, `strengthOf(category, id)` (1 without a note, held to 0..2), `clothSwing(tune, jogging, mirror, sx, strength)` (one reused object, no allocation a frame).
- `_placeCape` calls `clothSwing`; its old four lines are gone (one writer: dodge D1). The cape's strength is read once a cape, kept on the display (`_capeMatterId`, `_capeStrength`: dodge D5).
- No switch in PR 1: nothing drawn changes (pinned). The switch comes with the first new motion (PR 2), OFF by default (`?materials=1`), per the orchestrator's law; the brief's `?materials=0` off-ramp is the later default once the owner has seen it.

**Proved**: `server/test/matter-table.test.mjs` (the rows, the tags, 1,120 cape cases equal to the old inline code with Object.is, the dodges D1 and D5 on the renderer's text; each planted and seen red, and a NaN slide seen red); `tools/qa/mp/mp-matter.mjs` (the cape on a phone in BroTown: 0 standing, +0.75 rad jogging east, -0.75 west, the hood 0, back to 0 when stopped).

**Left**: PR 2 hair, PR 3 leaf, PR 4 metal and fire (card MAT).

## PR 2 (v2.3.7141), 2026-12-03: hair bounces

**Found**: hair is placed in `entityRenderer.js _placeHair` through `_placeTrait` (the crown from body-tops, the y and scale set fresh every frame), for the bro, other players and the townsfolk alike; a hat's hair clip (`_clipHairToHat`) and the hood's (`_capeHoodMask._btReady`) follow it. Being hit is the pose `hit`; a roll or jump is `dodge` (the head pieces ride the flip's own carry). The placement's y is in the figure's own space, so walking does not move the pin (seen: running north keeps the offset within its 6 px).

**Chosen**:
- `matterTable.js`: `mattersOn()` (`?materials=1`, OFF by default, a row of the switch table; `setMattersOn` for the Test panel), `bounceStep` (a spring: 220/s², damped 15/s, held to 6 px of the 256 art, a squash of 3% a px; a hit kicks it up, a landing from `dodge` down), `moveByMatter` (the renderer asks the piece's matter what it does: dodge D2), `restMatter`, a strength override for the Test panel. Strengths in `PIECE_NOTES`: the afro 1.5, long 1.2, wavy 1, blonde 0.8, split 0.6, slick-back and flat top 0.3.
- `_placeHair`: one call after the placement; under a hat or the cape's hood the hair rests (dodge D6).
- At rest the spring is exactly 0 and `bounceStep` returns at once: a standing figure is not written at all (no redraw; dodge D4).
- The Test panel's Hair bounce row (`src/ui/panels/MatterRow.jsx`): on/off and the strength (Its own, 0.3, 0.6, 1, 1.5, 2) until the page reloads; the owner's pick goes into `PIECE_NOTES`.

**Proved**: `matter-table.test` §6 (off writes nothing; the lag, the bound, the rest at exactly 0, the hit, the landing's squash, strength 0, the hat (D6), a hat never bouncing (D2), only y and scale written (D3)); `mp-matter` 16/16 (on: offset off 0 running east and north, within 6, back to 0 standing, the afro's 1.5 read; off: no spring at all; the cape's 8 as before); the ghost audit's sample (jog and hit, east and south, the afro, `?materials=1`): 12/12.

**The owner's verdict** (2026-12-03 ~22:20, on the preview: *"Hair bounce 1 looks good. Merge now and continue recommended"*): the afro's strength is 1 and the others keep part 12c's proportions to it (each divided by 1.5: long 0.8, wavy 0.67, blonde 0.53, split 0.4, slick-back and flat top 0.2); the bounce is ON by default (`?materials=0` the off-ramp; CLAUDE.md part 7: a trial the owner likes becomes everyone's default). For everyone that means: other players' hair and the townsfolk's hair bounce too, each by this phone's view of their moves (no wire), never under a hat or hood; a standing figure costs nothing.

**Left**: a bend (tip moving more than the root) only if the tilt looks stiff; PR 3 leaf, PR 4 metal and fire.

## PR 3 (v2.3.7142), 2026-12-03: leaf sways by the table

**Found**: the world already had its own "what an object is made of" (`src/data/wheelMaterials.js`, v2.3.2995: a Wheel object's `mat` for hit sounds and pieces, and its `canopy`, a tree's crown). Who sways was `wheelObjects.js swayKindOf` (a crown or one of six shrubs), how was `worldLife.js SWAY` (five kinds' spring numbers). The grass tufts and meadow wind are still only on ART part 7's trial branch.

**Chosen**: the leaf rule owns both, moved verbatim: `matterTable.js LEAF_SWAY` (the numbers, with their notes) and `leafSwayKind(id)` (sways if its matter is leaf; pine for snow or char, tree for leaves or slime, shrub for the shrubs). `matterOf('object', id)` now asks `wheelMaterials.js` first for a catalog object (a crown or a shrub is leaf), the id's words only for names the catalog does not know. `worldLife.js` keeps `const SWAY = LEAF_SWAY`; `wheelObjects.js` calls `leafSwayKind` once a sprite. Nothing drawn changes, so no switch.

**Proved**: `matter-table.test` §7 (every number equal; every catalog object sways or not as before; both world files keep no copy: D1); `mp-matter` 19/19 (in BroTown: 18 objects drawn near him, the 5 that sway (flowers, orchard trees) exactly the table's, each leaning 0.035 to 0.075 in skew over 3 s with its foot still).

**Left**: the tufts and meadow wind when ART part 7 lands; PR 4 metal and fire.

## PR 4 (v2.3.7143), 2026-12-03: metal and fire as rows

**Found**: which armour art is metal: `lightfx/glint.js METAL_ART` (steel plate and greaves; the metal's shine colour `METAL_SHINE`, its program `sheenBatch.js`); which pictures hold fire: `litShape.js HOT_ART` (the fire goblin, the embers, BroTown's lamp posts; the hot row and the glow in the lit programs).

**Chosen**: the table says which: `matterTable.js FIRE_ART` / `fireArt(label)` and `metalArt(art)`, both moved verbatim with their notes; `litShape.js hotArt` and `glint.js armourMetal` ask them. How the shine and glow are drawn stays where it is (the rows point at it). Nothing drawn changes, so no switch.

**Proved**: `matter-table.test` §8 (FIRE_ART the old pattern verbatim, `fireArt` and `metalArt` equal to the old on every label and art, both files keep no copy); the suites that read the shine and the glow (armorgrade, glint-peer-slots, ladder-passes, lit-ground, lit-lights, lit-portrait, lit-rest, lit-world, mirror-audit) pass; `mp-matter` as PR 3.

**Left of card MAT** (each its own question for the owner, part 12g): grass and bushes leaning as he walks through them; a flame's flicker; a sound a material; the tufts and meadow wind when ART part 7 lands; the afro's strength (the owner's pick) and turning `?materials` on for everyone once he likes it.

## v2.3.7144 (tests only), 2026-12-04: the bounce timed on for everyone

`mp-phoneframe` (BroTown standing and walking, a phone page at 3x) with the bounce on (the default) against `?materials=0`: drawing the figures 0.99 / 0.97 ms standing, 0.99 / 1.11 walking; the whole frame's mean 5.57 / 5.79 standing, 5.94 / 6.56 walking: noise, inside the 1 ms line. `mp-idlecensus` with it on: every line (standing still, nothing drawn again). Both scenarios now wait 240 s to join (`BT_ENTER_MS`), and the phone frame's page counts as touched from its first moment (the idle logout on the loading screen); the idle census's second page (an older baseline) did not reach the world on this box.

## v2.3.7145, 2026-12-04: bushes and flowers bend as someone walks through

The owner's "continue recommended" on the LOOK's row 1. `matterTable.js walkBendOn` (`?walkbend=1`, OFF by default until he has seen it; off with `?materials=0`), `walkersOf` (him, other players, the townsfolk: their feet, once a frame, into one reused array of at most 64), `walkPush` (away from each walker within 40 px across and 22 px up or down, up to 9 degrees, more the nearer). `worldLife.js _updateWheelSway` adds it to the wind's lean for the `shrub` kind only (bushes and flowers; a tree's trunk does not bend) and widens the clamp by the push; the leaf rule's spring springs it back. Proved: `matter-table.test` §9; `mp-matter` 25/25 (flowers, him standing 22 px west then east: the mean skew west minus east −0.143 with the switch, 0.008 without).

## v2.3.7146, 2026-12-04: fire's light flickers at night

The owner's "continue recommended" on the LOOK's row 2, built NIGHT ONLY (the LOOK's correction, part 72's go: by day the fire pictures glow inside the lit programs, one strength for all, so a day flicker is a change to the lighting and its own question). `matterTable.js flickerOn` (`?flicker=1`, OFF by default until he has seen it; off with `?materials=0`) and `fireFlicker(now, x, y)` (three waves out of step, each fire on a phase from its place, 0.86 to 1). `worldFx.js` reads the switch once a frame and, by night, flickers the light map's pools of the Wheel's lamp posts and the Flame Fields' embers (brightness, and their reach by 6% with it); without it, the old slow breath. A probe for QA: `__btWorldFx().fire` (the first fire light this frame). Proved: `matter-table.test` §10; `mp-matter` 29/29 (night set on the page beside BroTown's nearest lamp post, since the harness holds every page at noon: with the switch the lamp's light reads 0.86 to 0.97 and moves each read; without it the old breath).

## v2.3.7148, 2026-12-04: the cape in the wind

The LOOK "MAT NEXT", row 1, part 72's go. `matterTable.js capeWindOn` (`?capewind=1`, OFF by default; off with `?materials=0`), `capeWindAt(x, y, now, wall)` (the trees' gust fronts and wind, timeOfDay.js: a 1.2-degree breeze at 0.3 Hz and up to 6 degrees downwind in a full gust, phased by place) and `capeWind(holder)` (the figure's display, world px). `clothSwing` takes the wind as a sixth number: while not running the panels lean by it (the hood's share is hoodTiltK, 0: it stays on his head); running, today's trailing swing; a wind of 0 keeps the still cape exactly (§3's pin holds). `entityRenderer.js _placeCape`: one argument more, no statement. Proved: `matter-table.test` §12; `mp-matter` 31/31 (the crimson cape, standing south: the panels' rotation -0.035 to +0.020 over 3 s, the hood 0). Facing north or north-east the cape is one picture (no separate hood): there the whole garment leans the same few degrees. `mp-matter` now presses "I'm back" if the worker's idle sweep logs a cold page out on the loading screen (twice seen here).

## v2.3.7149, 2026-12-04: hair in the wind

The LOOK "MAT NEXT", row 2 (plan part 12c's "a small sway in a gust"), part 72's go. `matterTable.js hairWindOn` (`?hairwind=1`, OFF by default; off with `?materials=0`) and `hairWindAt` (the trees' gusts and wind: a 0.8-degree breeze at 0.4 Hz, up to 3.5 degrees downwind in a full gust; the hair stands above its pin, so the same wind turns it the other way round from the cape's: both lean downwind). `moveByMatter` sets the hair's rotation about the crown, times its strength, while not running or rolling; under a hat or the hood nothing (D6). With it on a standing figure's hair is written each frame (its rotation only); off, the rest of §6 holds. Proved: `matter-table.test` §13; `mp-matter` 35/35 (the afro, standing: rotation -0.013 to +0.030 rad over 3 s with the switch, 0 without).

## WHERE IT STOPPED (2026-12-04 ~04:45 UTC, the owner's "Stop development for now", the usage limit)

The four-effects measurement (all four ON against all off, the owner's look, `BT_PF_OWNER=1`, `?ambience`): three of four runs done before the stop. BroTown by day, standing: mean 5.94 ms off / 6.37 on (entity 1.13 / 1.06); walking: 7.10 / 7.47 (entity 1.30 / 1.34). At night, all off: standing 5.61, walking 6.76. Night with all on was cut off. Inside this box's noise so far. NEXT: (1) re-run the night all-on run (`BT_PF_OWNER=1 BT_PF_NIGHT=1 BT_PF_SCENES=town,townwalk BT_PF_QUERY='walkbend=1&flicker=1&capewind=1&hairwind=1&ambience' node tools/qa/mp/run.mjs phoneframe`); read each run's rebuild census (the "why Pixi rebuilds" lines in the log) for a hair or cape cause (TRAPS §218); the idle census with them on; then this branch's PR (tests and notes only; precheck NOT yet run on it). (2) Four "on by default" branches are pushed, NOT PRs, each waiting on the owner's word for its effect: `claude/mat-on-walkbend` (7151), `-flicker` (7152), `-capewind` (7153), `-hairwind` (7154). (3) Then row 3 of LOOK "MAT NEXT" (a bush sheds a leaf).
