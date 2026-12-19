card: ACC
branch: codex/account-logout-7422
prs: #2673 (7420, merged), #2686 (7421, merged), #2688 (7422, merged)
state: done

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

## Log out (7422)

- Reproduced the missing confirmation at 390 × 844. The scroll mask clipped the buttons even though they had full layout boxes. Both menus now render the confirmation above the dashboard with two 44 px buttons.
- `node tools/qa/account-logout.mjs` checks the Account controls offline, including Cancel, backdrop dismissal, the login address after reload, and the saved character list request. Key storage and login are unchanged.

## Needs from other lanes

- Nothing: no line in `BroTown.jsx` is needed.

## Decided

- No `?keymask=0` switch: the orchestrator's decision (a safety default).
