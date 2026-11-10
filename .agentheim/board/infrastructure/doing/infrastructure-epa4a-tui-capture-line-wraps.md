---
id: infrastructure-epa4a
title: The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: []
tags: [tui, capture, prompt]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-m70rr]
---

## Why
The capture line on the terminal board is a single footer row cut to the terminal width. Once the
typed prompt is wider than the terminal, the end of it — and the caret — fall off the right edge,
so the builder types blind and cannot review the prompt before sending it. The web board's prompt
bar already grows and wraps; the terminal board should not be worse.

## What
While the capture input is open, its footer grows from one row to as many rows as the prompt
needs at the current terminal width, wrapping at the right edge instead of being cut. The card
body above gives up those rows and gets them back when the input closes (Enter or Esc). Wrapping
is display only: the text sent on Enter is unchanged, with no inserted line breaks.

Today `render.mjs` pushes `fitCells(inputLine(state.input), cols)` as the one footer row, and
`bodyHeight` assumes a one-row footer; `capture.mjs`'s `inputLine` builds the row.

## Acceptance criteria
- [ ] With a prompt wider than the terminal, render shows the whole prompt across consecutive footer rows — every typed character appears on screen, none replaced by an ellipsis.
- [ ] The caret is on screen wherever it sits in the text, including at the very end and after moving left/home into an earlier row.
- [ ] Every rendered row is exactly the terminal width in cells and the screen is exactly `rows` high, with the input open at 1, 2 and 3+ footer rows (wide characters counted by cell width, as the rest of the board does).
- [ ] The card body shrinks by the extra footer rows while the input is open and is back to full height once it closes; the highlighted card is still in view in both states.
- [ ] A prompt that fits on one row renders as it does today (the existing capture tests and snapshots stay green unchanged).
- [ ] Resizing the terminal while the input is open re-wraps the prompt to the new width.
- [ ] When the wrapped prompt needs more rows than the terminal can give (a very small terminal or a very long prompt), the footer is capped so the title, tab bar and at least one body row remain, and the rows shown are the ones containing the caret.
- [ ] Enter still emits exactly one capture effect whose command is identical to the one produced for the same text before this change.

## Notes
- The `(enter send, esc cancel)` hint may stay at the end of the last row or move; it must never push prompt text off screen.
- Mouse events are already ignored while the input is open (`mouse.mjs`), so the row shift needs no hit-testing change.
- Scope is the terminal board only. The web board's prompt bar is a growing textarea and already wraps.
