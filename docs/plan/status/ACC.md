card: ACC
branch: codex/feedback-keyboard-7421
prs: #2673 (7420, merged), Feedback (7421, in review)
state: in review

## Done (PR 1, tag 7420)

- `src/game/keyMask.js` (one field `revealed`, one transition `keyReveal`) and its suite `server/test/key-mask.test.mjs`.
- `AccountKeyCard.jsx` (state, listeners) and `AccountKeyView.jsx` (what it draws): the eight words masked until Reveal; masked again on leaving the page, the band's fold, the app in the background (flushSync); the hidden Copy field is controlled and empty; Copy works masked.
- `AccountPanel.jsx`: one compact row first, [Reveal key] [Copy] then Log out (red) set apart at its end; the cells under it; then the continue form. Reveal is the first control.
- The audit's fixes (second commit): the row at the top (sideways in the default look the page is 50 px tall); the continue form's confirm no longer prints the key (`AccountLoginForm.jsx`, its display line only, by the orchestrator's leave); no aria-pressed; the brass focus ring (`game.css .bt-keycard-btn`); `key-mask.test` draws the view instead of matching its source; `MASKING_EVENTS` only the two sent.
- `tools/qa/mp/mp-keymask.mjs` (the default look, the new frame, a computer, the new menus; the first view read before any scroll; a rejoin when the key is slow); `mp-menus3bag.mjs`'s tap scrolls to a control first.
- `docs/UI-DESIGN-NOTES.md`: the More section's Account lines (v2.3.4172's marked superseded); `states.mjs` `more-account`.

## Feedback (7421)

- Both panels use Write, Browse and Send. Editing a draft tracks the visible part of the screen while the phone keyboard is up. Switching tabs preserves the text. Use `?feedbackfit=0` to turn off repositioning.
- Tested both forms with an offline board and simulated keyboard sizes. A physical Safari keyboard remains to be checked.

## Needs from other lanes

- Nothing: no line in `BroTown.jsx` is needed.

## Decided

- No `?keymask=0` switch: the orchestrator's decision (a safety default).
