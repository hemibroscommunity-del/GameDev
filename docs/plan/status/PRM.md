card: PRM
branch: claude/prm-prompt-layer (PR 1, tag 7300)
prs: (PR 1 opening as a draft)
state: working

## PR 1 (tag 7300): the prompt layer

- `src/game/promptLayer.js` (no imports; system `ui` in `systems.mjs`): `controlBoxes` (the controller's
  nine wells and both thumbs' lobes from `padSkin.js padLayout`, or a
  computer's pill), `placePrompt` (6 px over the centre weapon well, inside
  the frame, rising over any box it meets, under half the column),
  `promptHidden` (a window, a building, the pet house, a player's card or the
  band's inspect, the Inspect card, a trade, a duel), `promptArmed` (no press
  for 450 ms after coming back).
- `FarmBedPrompt.jsx` places and hides itself by the layer; its size from its
  own ResizeObserver (no layout read); Plant and Fill in in one row, Fill in
  16 px apart with a plain rim; "Need a shovel".
- `BroTown.jsx`: one expression (the mount's `hide`), no new statement
  (6389 in `BroTown`, its line 6399).
- `?promptlayer=0`: the old place and the old hiding (switch table row).
- Suite `server/test/prompt-layer.test.mjs` (129 checks; the five review
  devices' boxes as fixtures: the old place meets a control on each, the
  layer's meets none). Phone test `tools/qa/mp/mp-promptlayer.mjs`.
- Words: "Need a shovel" in `mp-farmanywhere` 2a and `town-plot-noshovel`.

## Notes

- 189's "swallow the release": the trade drawer's Decline closes on its
  click (TradeWindowPanel.jsx, not this card's), so the same tap cannot fall
  through (TRAPS §247: a window that closes on a click needs nothing); the
  prompt's side is `promptArmed`, a press in the 450 ms after it comes back
  is eaten (the phone test's 1f; pressed inside the page the moment the
  button is back: a tap from the test came 450+ ms late on the test box and
  dug for real, the first run's only red).
- Upright at 390 px the rail between the controller's two sides holds about
  100 px: Dig sits on it; "Need a shovel" and the Plant / Fill in row rise
  just over the controller's top (125 px over the band).
- `?padskin=0` (no controller): only the pill is a box.

## PR 2 (tag 7301): waits for the audit's go-ahead (orchestrator, 2026-12-16)
