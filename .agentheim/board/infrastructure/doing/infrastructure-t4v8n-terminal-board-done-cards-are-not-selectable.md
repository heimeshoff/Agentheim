---
id: infrastructure-t4v8n
title: Terminal board done cards cannot be selected and show no checkbox
status: doing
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
