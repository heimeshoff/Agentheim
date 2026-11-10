---
id: infrastructure-rch2v
title: agentheim-dashboard board shows the kanban columns in the terminal with keyboard navigation and live refresh — the walking skeleton of the terminal board
status: done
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

## Verifier note (iteration 1)

**REASONS:**
- Check 1 (acceptance criteria coverage) fails on "With NO_COLOR set, the output contains no SGR colour codes." No test in the diff ever sets NO_COLOR. The only related test, `NO_COLOR output has no SGR codes; colour output does` (dashboard/test/tui-board.test.mjs:119), passes `color: false` / `color: true` straight to `render()`, bypassing `colorEnabled(env)` (dashboard/tui/palette.mjs:18) as called from `runBoard` (dashboard/tui/shell.mjs:44). All four shell tests pass `env: {}`. If `colorEnabled` ignored NO_COLOR and always returned true, all 16 tests would still pass — the criterion is unpinned.
- Context: every other machine-checkable criterion maps to a passing test; the [human-eye] criterion stays a builder eye-check.

**SUGGESTED_FIX:** Add a test that runs `runBoard` with a fake tty and `env: { NO_COLOR: '1' }` and asserts the stdout buffer contains no SGR match (`ESC[...m`), plus a matching `env: {}` case that does emit SGR. Optionally unit-test `colorEnabled` for NO_COLOR unset / empty / set.

**ITERATION_HINT:** likely-fixable

## Verifier note (iteration 2)

**REASONS:**
- Checks 1, 1b, 2, 3, 7 now pass (NO_COLOR gap closed via runBoard + colorEnabled tests; lib 870/870, dashboard 1123/1123).
- Check 5 fails: README_DELTA is `[]`, but the diff adds a new user-facing CLI verb `agentheim-dashboard board` (alias `tui`, dashboard/launch.mjs:198) and a new read-only UI surface (`dashboard/tui/`) that reads `tree.mjs`/`watcher.mjs` in-process, bypassing the HTTP transport, with the invariants "opens no HTTP listener" and "writes nothing under `.agentheim/`" (ADR-0086 §2/§4). The infrastructure README's `Launch / Stop` ubiquitous-language bullet (README.md:45) lists only `agentheim-dashboard` / `stop` / `status`; "the terminal board" is never defined; `## Owned mechanisms` says nothing about a UI surface running without the transport.

**SUGGESTED_FIX:** Return a non-empty README_DELTA for the infrastructure README: a ubiquitous-language bullet defining the terminal board (`agentheim-dashboard board`/`tui`, foreground, no HTTP server; `dashboard/tui/` layers — pure reducer/render, thin tty shell; in-process read via `tree.mjs`/`watcher.mjs`; read-only / no-listener invariant; NO_COLOR palette; ADR-0086), and amend the `Launch / Stop` verb list to include `board`/`tui`. No code change needed.

**ITERATION_HINT:** likely-fixable

## Outcome

Walking skeleton of the terminal board (ADR-0086 §1/§2/§4/§7). `agentheim-dashboard board|tui` is dispatched in `dashboard/launch.mjs` and runs in the foreground via `dashboard/tui/index.mjs`; it never starts the HTTP server and writes nothing under `.agentheim/`.

Layers under `dashboard/tui/` (Node stdlib only, raw ANSI): `model.mjs` (tree -> four BC-grouped columns via the web board's `treeToColumns`/`sortTickets`, newest first), `reducer.mjs` (pure `reduce(state, event) -> {state, effects}`; up/down/left/right/quit, clamping, empty-column entry, scroll, selection kept across tree rebuilds), `render.mjs` (pure `render(state, {cols, rows, color}) -> string[]`), `palette.mjs` (16-colour SGR, honours NO_COLOR), `shell.mjs` (injectable tty shell: raw mode, alt screen, key decode, watcher-driven rebuild, restore on q / Ctrl-C / error / uncaughtException).

Tests: `dashboard/test/tui-board.test.mjs` (18, no pty, incl. runBoard NO_COLOR and colorEnabled tests; snapshots at 80x24 and 120x40 in `dashboard/test/fixtures/tui-snapshots/`, regenerate with UPDATE_SNAPSHOTS=1). Full dashboard suite: 1123 pass, 0 fail; lib 870 pass.

Left for the builder: the [human-eye] criterion (readable and direct navigation in a real Herdr pane) was not checked. Mouse reporting, selection, launch effects, task reading are out of scope (later tasks in the ADR-0086 decomposition).
