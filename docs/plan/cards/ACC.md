# Card ACC: the account key and the feedback words (card UIF's lane 7)

**Purpose:** two small fixes with real stakes. The Account page shows the eight-word Login Key in plain view and puts Log out first (132): anyone looking at the screen, or a screenshot, has the key. And Feedback's "Submit" is a tab, which reads like the final send (135). Screens 132, 135 (`docs/design/ui-review-2026-12-15/`).

**Tags:** 7420 to 7439, one a PR, in order. **Model and effort:** the middle model, high. **Browser:** one phone-test run a PR, under the heavy lock.

**Yours:** `src/ui/mobile/dash/AccountPanel.jsx`, `src/ui/account/AccountKeyCard.jsx`, `src/ui/mobile/dash/FeedbackPanel.jsx`, `src/ui/panels/FeedbackPanel.jsx`, their `src/data/say/` files, a module under `src/game/` and its suite if a rule appears.
**Not yours:** the login itself (`src/ui/account/AccountLoginForm.jsx`, `LoginScreen.jsx`, `DeviceScreen.js`, `src/networking/**`, `server/**`, `loginkeys.js`, `devicelock.js`): the key is shown differently, never fetched, stored or sent differently. `BroTown.jsx` (PRM; say the exact line you need).

## PR 1 (tag 7420): the key, masked until revealed

- The key's words are masked when the page opens; a deliberate Reveal shows them (numbered); leaving the page, closing the band or the app going to the background masks them again.
- Log out is set apart from the key and is never the first focus; Reveal and Log out never look alike.
- Switch: none (a safety default with no off-ramp is the owner's call: ask in the status file if one is wanted).
- `docs/UI-DESIGN-NOTES.md`: the Account section.
- Done when a phone scenario opens Account, finds no key word in the page's text, presses Reveal, finds them, leaves and returns, and finds them masked again.

## PR 2 (tag 7421): Feedback's words

- The tab that writes is "Write"; the final action is "Send"; Browse stays. Both Feedback panels.
- Upright, the draft stays above the keyboard if it does not already.
- `docs/UI-DESIGN-NOTES.md`: the Feedback section.
- Done when the feedback scenario (find it) is green with the new words.
