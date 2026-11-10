---
id: infrastructure-epa4a
title: The terminal board's capture line wraps onto further rows so a long prompt stays fully visible while typing
status: done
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

## Verifier note (iteration 1)
REASONS:
- Check 1, criterion 4 ("...the highlighted card is still in view in both states"): no test asserts this. The test `footer is capped on a tiny terminal and shows the caret rows; highlighted card stays in view` (dashboard/test/tui-capture-prompt.test.mjs) says it covers it, but its assertions only check the row count, `bodyHeight(s) >= 1`, the title row and that the caret is present. It never looks at the selected ticket, and the selection stays on the first card, so the card is in view either way. The `ensureAll` wrapper in `reduce` (dashboard/tui/reducer.mjs) is the production code that makes this criterion true, and it could be deleted without any test failing. Run by hand the behaviour looks right; what is missing is a test that would catch a regression.
- Check 1, criterion 3 ("every rendered row is exactly the terminal width... with the input open at 1, 2 and 3+ footer rows"): nothing asserts the 2-row case. In the wrap test, 80 cols gives 1 footer row, 30 cols gives 3 and 20 cols gives 4; the wide-character test at 21 cols gives 3. The only setup that reaches 2 rows is the resize test (71 chars at 80 cols), and it never checks row widths or the screen height.
- Context: the dashboard suite ran green from the worktree (1218 pass, 0 fail). Criteria 1, 2, 5, 6, 7 and 8 each map to a passing test. Checks 2 to 8 were not judged.
SUGGESTED_FIX: Add a test that moves the highlight to a card near the bottom of a full column, opens the capture input with a prompt that wraps to several rows, and asserts the selected card's title is in the rendered body both while the input is open and after Esc. Add a 2-footer-row case (for example 80 cols with a prompt of about 70-140 chars) to the width/height assertions, so every row is checked to be exactly `cols` cells and the screen exactly `rows` high.
ITERATION_HINT: likely-fixable

## Outcome

The terminal board's capture input now wraps. `inputRows(input, cols, maxRows)` in `dashboard/tui/capture.mjs` wraps ` capture> text|` by cell width (wide characters counted) into rows exactly `cols` wide, appends the hint only if it fits on the last row, and when capped shows the window of rows containing the caret. `render.mjs` pushes those rows as the footer; `reducer.mjs` gained `footerRowCount` so `bodyHeight` shrinks by the extra rows (capped to leave title, tab bar, rules and one body row), and `reduce` re-runs `ensureAll` around input changes so the highlighted card stays in view when the input opens, grows, shrinks, resizes or closes. Enter's command is untouched. Seven new tests in `dashboard/test/tui-capture-prompt.test.mjs` (iteration 2 added: highlighted card near the bottom of a full column stays rendered while the wrapped input is open and after Esc, verified to fail when the `ensureAll` wrapper is removed; exact cols/rows with 1, 2 and 3+ footer rows). Existing capture tests and snapshots unchanged. Dashboard suite: 1220 pass, 0 fail.
