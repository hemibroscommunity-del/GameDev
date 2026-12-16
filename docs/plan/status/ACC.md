card: ACC
branch: claude/acc-key-feedback
prs: PR 1 (7420, draft, ready for audit); PR 2 (7421, waits for PR 1 audit)
state: ready

## Done (PR 1, tag 7420)

- `src/game/keyMask.js` (one field `revealed`, one transition `keyReveal`) and its suite `server/test/key-mask.test.mjs`.
- `AccountKeyCard.jsx`: the eight words masked until Reveal; masked again on leaving the page, the band's fold, the app in the background; the hidden Copy field holds no value while masked; Copy works masked.
- `AccountPanel.jsx`: key card first, then Log out (red, set apart), then the continue form: Reveal is the first control.
- `tools/qa/mp/mp-keymask.mjs` (the phone test); `mp-menus3bag.mjs`'s tap scrolls to a control first (Log out is lower now).
- `docs/UI-DESIGN-NOTES.md`: the More section's Account line.

## Next

- PR 2 (7421): Feedback "Submit" tab -> "Write", final action "Send", both panels. Not started: the orchestrator said stop after PR 1 until the audit.

## Needs from other lanes

- Nothing: no line in `BroTown.jsx` is needed.

## Question for the owner

- Should the masked key have a `?` switch to turn the masking off (this PR has none)?
