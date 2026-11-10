---
id: infrastructure-t4v8n
title: Terminal board done cards cannot be selected and show no checkbox
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: []
tags: [tui, selection, kanban]
related_adrs: [0086]
related_research: []
prior_art: [infrastructure-p9d4m]
---

## Why
Selection on the terminal board exists to feed an action (work, refine, promote, dismiss). No action
applies to a done task, so a checkbox on a done card is a control that does nothing — and a ticked
done card only ever ends up as "not eligible, still selected" noise on the action line.

## What
- **Done cards cannot be selected.** Every gesture that adds a card to the selection skips done
  cards: the toggle key on a highlighted done card, the select/clear-column key on the done tab,
  and a mouse click if a click toggles selection.
- **Done cards show no checkbox.** A done card renders blank cells where `[ ]` / `[*]` would be, so
  the dependency mark, id, type and title stay in the same columns as on every other tab.
- **Done cards stay highlightable and readable.** Moving the highlight over done cards, the
  dependency marks relative to the highlighted card, and opening the reader on a done card are all
  unchanged. Only selection is removed.
- **A selected task that becomes done drops out of the selection** on the next live refresh (today
  the selection only drops ids that vanish from the board).
- Update the help box (`dashboard/tui/help.mjs`) so it says in plain words that done cards have no
  checkbox; the fail-closed help-coverage test stays green.

## Acceptance criteria
- [ ] Pressing the toggle-select key on a highlighted done card leaves the selection unchanged (reducer test).
- [ ] Pressing the select/clear-column key on the done tab leaves the selection unchanged (reducer test).
- [ ] If a mouse click toggles selection, a click on a done card does not select it; it still moves the highlight (test), or OUTCOME states that a click never toggles selection.
- [ ] A done card's row renders no `[ ]` / `[*]`; its dependency mark, id, type and title sit in the same columns as a card on another tab (render test).
- [ ] After a refresh in which a selected task has moved to done, that id is no longer in the selection (reducer test).
- [ ] A done card can still be highlighted and opened in the reader (existing tests stay green).
- [ ] The help box says done cards have no checkbox.
- [ ] Existing selection, launch, reader and dependency tests stay green; adjust only what this change legitimately alters, and say which in OUTCOME. Regenerate snapshots deliberately if a done-tab snapshot exists.

## Notes
Selection logic: `dashboard/tui/reducer.mjs` (the `space` and `column` key branches, and the
refresh path that filters `selection` to ids still present). Row rendering: `dashboard/tui/render.mjs`
/ `layout.mjs`.

Update the infrastructure README terminal-board bullets via README_DELTA `replace` ops (copy each
current bullet verbatim into `expected`, including any trailing marker): "Card layout (terminal
board)" (every card starts with the checkbox) and "Board selection (terminal board)".

## Verifier note (iteration 1)
REASONS:
- Check 1 (acceptance criteria coverage) fails on criterion 3: "If a mouse click toggles selection, a click on a done card does not select it; it still moves the highlight (test), or OUTCOME states that a click never toggles selection." A click does toggle selection: dashboard/tui/mouse.mjs sends a second click on the highlighted card to `reduce(..., key: 'space')`, and the OUTCOME says so itself. So the criterion needs a test. The diff has no mouse test: dashboard/test/tui-done-unselectable.test.mjs only drives keys and does not exercise `reduceMouse`, so it would not catch a later change to the click path. It also does not check that a click on a done card still moves the highlight.
- No other check was reached. The other criteria map to tests in the diff; the README_DELTA `expected` strings for all three ops match the current README bullets verbatim.
SUGGESTED_FIX: Add a test that calls `reduceMouse` (dashboard/tui/mouse.mjs) with SGR left-click reports on a done card on the done tab. Assert that the first click moves the highlight (`rows.done`) to that card and that a second click leaves `selection` unchanged. Then re-run `cd dashboard && node --test`.
ITERATION_HINT: likely-fixable

## Outcome

Done cards are now unselectable on the terminal board. In dashboard/tui/reducer.mjs the space and column keys are no-ops on the done tab, and applyTree drops from the selection any id not present in a non-done column, so a selected task that becomes done leaves the selection on the next refresh. A mouse click toggles selection by delegating to the space key (mouse.mjs); a real reduceMouse test now clicks a done card on the done tab (first click moves the highlight, second click leaves the selection empty). layout.mjs cardText takes a done flag and renders three blank cells in place of the checkbox, so dependency mark, id, type and title keep their columns; render.mjs passes done for the done tab. help.mjs MARK_ITEMS now says done cards have no checkbox and cannot be selected (help-coverage test green). New tests: dashboard/test/tui-done-unselectable.test.mjs (7). Legitimately altered existing test: tui-board.test.mjs long-column scroll test (done tab) now expects no checkbox on the done row. No done-tab snapshot existed, so no snapshots regenerated. Dashboard suite: 1220 tests, 0 failing.
