# Card OG part 9 (tag 6930, `claude/og-hudframe`, PR #2472): no top bar; the framed HUD; your plate back

The status notes of this part (docs/plan/status/OG.md is at its 40-line cap; the orchestrator's word).

- The owner, 2026-12-01, with one picture: "remove the whole top bar and move its controls into More ... Use this for the player HUD and just fill the resource bars. Put the player name and level back as the name plate below your character ... use the old one"; then, 04:45 UTC: "Keep the numbers on the bars".
- Under the former look (the default): no bar. ZoneHeader.jsx runs and draws only src/ui/hud/NoTopBar.jsx (the notch's edge the minimap and the death strip measure, the zone's name off the Wheel, TEST MODE, the Test panel).
- The HUD is the owner's frame (src/ui/hud/HudFrame.jsx; cut by tools/art/cut-hudframe.mjs into public/ui/hud/frame.png, its holes in src/data/hudFrameArt.js): the face in the window, HP, MP, EN filled with their numbers on them (no words or pictures: no room). Warmed on the loading screen in place of the ring's seven pieces.
- Your plate (the old one) under your feet (game/ownPlate.js `framed`, rendering/ownPlateFx.js ownPlateBelow).
- More: the Free daily spin, a tile first while one is ready (+1 on More's badge); Account's door always "Log out". The Test panel: a 1.2 s hold on the HUD (src/ui/hud/devDoor.js).
- `?topbar=1`: all of today's (the bar, v2.3.6923's HUD, no plate). `?hudbelow=0` / `?topgear=0` mean something only with it; `?tapaway=0` either way. The new frame (`?ui2=1`) unchanged.
- Rules src/game/topBar.js; suite tools/guards/hud-frame.test.mjs; phone test mp-hudframe; states.mjs `hud-frame`; UI-DESIGN-NOTES "No top bar, the framed HUD and your name plate".
- Flags: the weapon's XP bar has no place on screen (Bro's chips show it); off the Wheel the zone's name is a small label at the top's middle.
