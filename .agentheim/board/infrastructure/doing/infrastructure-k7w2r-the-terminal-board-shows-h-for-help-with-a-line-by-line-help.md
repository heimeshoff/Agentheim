---
id: infrastructure-k7w2r
title: The terminal board shows h for help with a line-by-line help box, visible dependency cues, spacing between tasks and wrapped multi-line titles
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: []
tags: [tui, help, dependencies, layout, kanban]
related_adrs: [0086, 0038]
related_research: []
prior_art: [infrastructure-rch2v, infrastructure-a79w7, infrastructure-c6q8x, infrastructure-fq5hh, infrastructure-m70rr]
---

## Why
The builder tried the terminal board and could not read its bottom two lines. The legend
(`! blocked  < held by highlight  ) waits on highlight  +n off-screen`) and the shortcut line
(`move  spc sel  a col  esc clr ...`) are cryptic abbreviations. The dependency cues are a
single character at the far right edge of a card, so even with dependencies present the builder
saw "nothing highlighted". Long task titles are cut off, and cards sit flush against each other.

## What
- **Footer:** replace the legend line AND the shortcut line with ONE short footer line: `h for help`
  (the action line with selection counts — `N selected  work a of N ...` — and status messages
  still appear when relevant; the capture input line still replaces the footer while open).
- **Help box:** `h` toggles a centred, bordered overlay box listing, ONE ITEM PER LINE, in plain
  words, every shortcut and every dependency mark. E.g. "Arrow keys — move between cards and
  columns", "Space — select / unselect the card", "a — select / unselect the whole column",
  "Esc — clear the selection", "Enter — read the task", "w — start a work session for the selected
  tasks", "r / p / x — refine / promote / dismiss the selected tasks", "c — capture a new idea",
  "q — quit", and for marks: "! — this task is blocked: something it depends on is not done",
  "the highlighted task depends on this one", "this task depends on the highlighted one",
  "+n — n related tasks are scrolled out of view". Esc, q or h closes it; while it is open no
  other board key is interpreted. Ctrl-C still exits.
- **Keys:** `h` no longer moves left. Builder decision: drop vim-style movement entirely — j, k
  and l no longer move either; the arrow keys are the only movement keys.
- **Visible dependency cues:** put the mark at the START of the card (next to the `>`/`*`
  markers), not the far right edge. With colour on, also colour the whole card line(s) of the
  highlighted card's blockers and dependents (two distinct colours from the 16-colour palette)
  and blocked cards. Under NO_COLOR the glyphs alone must still distinguish all states. Keep
  importing dependency logic from `dashboard/app/board-dependencies.js` via
  `dashboard/tui/dependencies.mjs`.
- **Spacing:** one blank line between consecutive cards in a column (BC group headers keep their
  own line). Scrolling and keeping the highlight visible must account for the extra lines.
- **Wrapping:** a card title that does not fit the column width wraps onto as many lines as
  needed (word-wrap, hard-break only a word longer than the width) instead of being truncated.
  A multi-line card is one navigation stop; its markers sit on its first line; the highlight
  covers all its lines. Scrolling must keep the whole highlighted card visible when it fits.

## Acceptance criteria
- [ ] The rendered footer (no selection, no message, input closed) is exactly one line reading `h for help`; the old legend and abbreviated shortcut lines are gone (render snapshots at 80x24 and 120x40).
- [ ] Pressing h opens a help box listing every shortcut and every dependency mark one per line in plain words; a test asserts every key the reducer handles appears in it, so a future key can't go undocumented.
- [ ] Esc, q and h close the help box; while it is open, board keys (e.g. space, w, arrows) change nothing and emit no effect (reducer test).
- [ ] h, j, k, l no longer move the cursor; arrow keys still do (reducer + key-decoder tests).
- [ ] The dependency mark sits at the start of the card line; with colour on, the highlighted card's blockers and dependents and blocked cards carry distinct SGR colours; with NO_COLOR they are still distinguishable by glyph (snapshot / render tests).
- [ ] Consecutive cards are separated by one blank line; navigation and scrolling keep the highlighted card fully visible (reducer/render tests including a long column).
- [ ] A title longer than the column width wraps onto multiple lines with no characters lost (render test at a narrow width); a multi-line card is a single navigation stop.
- [ ] The capture prompt line, the reader view and the selection action line keep working (existing tests stay green; adjust only what the new layout legitimately changes, and say which in OUTCOME).
- [ ] The help box and the new layout read clearly in a real Herdr pane. [human-eye]

## Notes
Builder feedback 2026-11-10 after trying the board. Update the infrastructure README's terminal
board vocabulary (Terminal board, Dependency cues, Board selection bullets) via README_DELTA —
the "h/j/k/l" key mention and the "right edge" cue placement become stale.
