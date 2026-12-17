# Card UIF: the menu review, built as system fixes (the owner's request, 2026-12-16; v2.3.7280)

**The ask, the owner's own words (2026-12-16, about 14:30 UTC, to the orchestrator):**
*"Attached is ChatGPT review of all menu UI. I had Gemini review the review. I want you to begin building this out. I'm ok with allowing taller overlay on sideways phone"*, then *"split your work into lanes you choose model and effort level for those. You are orchestrator"*.

The two reviews are in `docs/design/ui-review-2026-12-15/`: `chatgpt-review.txt` (the 77-page review of card UIR's run, 140 screens on five devices) and `gemini-critique.md` (the second opinion the owner asked for). Gemini's answer is the plan: build four shared fixes instead of 656 per-screen tweaks, plus the map's pin header and a few word and safety fixes. The owner answered Gemini's one question: **on a sideways phone the reference menus (Codex, Quests, More's pages, Life Skills, Bro's reading pages) may open taller than the band's third; the world stays visible above them.** The fight menus (bag, gear) keep the band.

**Purpose:** every "First" case of the review is fixed or retested, by shared pieces that fix the other screens of the same kind at once, without hand-made layouts per device.

## The lanes (each a card, each its own branch and pull requests)

| Card | What | Screens | Model, effort |
|---|---|---|---|
| PRM | One layer for the world's prompts (Dig, Plant, Fill in, "Need a shovel"): above the controls on every device, hidden while a card, trade or window is open | 31, 149, 150, 151, 183, 188, 189 | strong, high (holds `BroTown.jsx`) |
| HUDC | The status frame capped on a sideways phone (about 240 x 84) and a tablet (about 300 x 104); the cards that sit under it read its measured bottom | 16, 75, 35, 179, 180, 182, 185 | strong, high |
| SHL | One window shell: stacked upright, two columns sideways, actions pinned at the foot; the item card's price stays above the keyboard | 137, 141, 142, 147, 152 to 160, 162, 163, 173, 175, 26 | strong, high |
| SHT | The taller reading sheet on a sideways phone, and the pages that use it | 42, 48 to 55, 72, 122 to 125, 131, 133, 134, 143 | strong, high |
| TCH | The touch floor: no tab, close or member action under 36 to 40 px where the review measured one | 02, 06, 07, 10 to 13, 28, 64, 67, 68, 186, 187, 188 (Close) | middle, high |
| PIN | The world map: pin changes in the header, zoom on its own rail | 176 to 178 | middle, high |
| ACC | Words and safety: the Login Key masked until Reveal; Feedback's "Write" tab and "Send" | 132, 135 | middle, high |

Test helpers (phone-test runs only, no files): the cheapest model, low effort.

## What is NOT built, and why (Gemini's critique, the orchestrator agreeing)

- **Layout study 02, the level badges over the weapon icons (66):** kept as it is. The number is what a player reads; a badge over the art reads worse and a three-digit level would cover the icon.
- **Layout study 01's two 39 px rows in the 82 px strip:** replaced by the taller sheet (SHT), the owner's answer.
- **Ranks (73, 74, 146)** and the **upright bell over Close (165, 166, 170, 171):** retest first, on a filled board and the joined upright HUD.
- **Per-device polish of quiet screens** (About's line length, owner tools 205 to 209, the computer's chat width 181, most "Polish" rows): not worth the CSS; the shared pieces cover what matters.
- **Saloon or Tavern (165):** the owner named it Tavern (v2.3.7061); only the painted sign says Saloon. Repainting a sign is an art job under the art law: the owner's call, not done here.

## Rules every lane keeps

- **Files are the limit.** Each card lists the files it owns. A file another card owns is not touched; a lane that needs a line there writes the logic in its own module and says, in its status file and its report, the exact line it needs. **Only PRM edits `src/ui/BroTown.jsx`**; nobody edits the two renderers in `src/rendering/systems/`. Shared files (`docs/UI-DESIGN-NOTES.md`, `tools/qa/ui-review/states.mjs`, the switch table) are edited only in the lane's own sections or rows.
- **A change lands ON, with its `?name=0` off-ramp** and its row in the switch table (`tools/guards/lib/switches.mjs`, then `node tools/guards/switches.test.mjs --write`).
- **The rules are modules under `src/game/`** with suites that test what they do (finish.md part 5, rule 5); components gain calls, not logic.
- **No server, no wire, no money, no bag:** every lane is screen-only (the fast lane's kind, finish.md part 8), so its PRs need no worker deploy.
- **The box has two processors.** Every build, phone test and full precheck runs under one lock: `flock /tmp/brotown-heavy.lock <command>`, so two lanes never run a browser at once. Reap only inside the lock.
- **Tags:** bare numbers from the card's block (`tag 7300`), one a PR, never written as a range in a commit title. A comment carries its PR's tag and WHY, in the house style.
- **Read before changing a screen:** its section of `docs/UI-DESIGN-NOTES.md` and `docs/TRAPS.md`; update the section in the same PR.
- **Pull requests:** pushed as drafts, explained in plain words for the owner (what changed on the phone, how to turn it off). Nobody merges: the gatekeeper and the owner do.
- **Status:** `docs/plan/status/<card>.md`, riding the work's commits.
