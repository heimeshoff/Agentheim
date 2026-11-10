---
id: infrastructure-rch2v
title: agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board
status: doing
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: []
blocks: [infrastructure-d060v, infrastructure-c6q8x, infrastructure-zxv5y, infrastructure-a79w7]
tags: [tui, walking-skeleton, kanban, keyboard]
related_adrs: [0086, 0002, 0017, 0006, 0070, 0079]
related_research: []
prior_art: []
---

## Why
Working in Herdr, the builder does not want to start the browser dashboard to see the board. A
terminal program in a pane should show the tasks in their kanban states and be driven from the
keyboard.

## What
- A `board` verb (alias `tui`) on `agentheim-dashboard`, dispatched in `dashboard/launch.mjs`,
  running in the foreground. It never starts the HTTP server.
- `dashboard/tui/`: a pure `reduce(state, event) -> { state, effects }`, a pure
  `render(state, { cols, rows }) -> string[]`, and a thin tty shell (raw mode, alternate screen,
  clean restore). Raw ANSI on Node stdlib only (ADR-0086 §1).
- Columns backlog / todo / doing / done, cards grouped by BC, read in-process through
  `dashboard/tree.mjs` and rebuilt on watcher events.
- Arrow keys and h/j/k/l move the highlight between columns and cards; a long column scrolls;
  q and Ctrl-C quit.
- A 16-colour SGR palette that honours NO_COLOR.

## Acceptance criteria
- [ ] Render snapshots of a fixture board at 80x24 and 120x40 match.
- [ ] Reducer tests cover every navigation key, including moving into an empty column and past the ends of a column.
- [ ] The tty shell restores cooked mode and the main screen on q, on Ctrl-C and on an uncaught error (fake tty).
- [ ] A test asserts the verb opens no HTTP listener and writes nothing under .agentheim/.
- [ ] An injected watcher event causes a tree rebuild and a re-render.
- [ ] With NO_COLOR set, the output contains no SGR colour codes.
- [ ] The whole suite runs under node --test with no pty.
- [ ] The board is readable and navigation feels direct in a real Herdr pane. [human-eye]

## Notes
ADR-0086 is still status proposed — the builder's acceptance is the gate for this task.
No /setup change is needed: the installed shim already resolves the plugin cache (ADR-0079).
The done column can be long; show the newest first and scroll.
