---
id: infrastructure-m70rr
title: A capture prompt line on the terminal board launches a modeling session from typed text
status: done
type: feature
context: infrastructure
created: 2026-11-10
completed:
depends_on: [infrastructure-c6q8x]
blocks: []
tags: [tui, capture, prompt]
related_adrs: [0086, 0017]
related_research: []
prior_art: []
---

## Why
An idea that comes up while looking at the board should be capturable from the board, as the web
board's prompt bar allows.

## What
A key opens a one-line input with the usual editing keys. Enter emits one
`/agentheim:modeling <text>` launch effect through the shared command builder and the board's
effect interpreter; Esc cancels. While the input is open, board keys are not interpreted.

## Acceptance criteria
- [ ] Reducer tests cover typing, backspace, cursor movement and Esc.
- [ ] Enter emits exactly one capture effect carrying the typed text verbatim, including quotes.
- [ ] An empty line emits nothing.
- [ ] The command text is identical to what the web board produces for the same input.
- [ ] Typing q or space in the input does not quit or toggle selection.

## Notes
Launches through whichever interpreter exists when this is worked (clipboard, or Herdr once the
beside-the-board slice has shipped).

## Outcome
Capture prompt line added to the terminal board. `c` opens `state.input` ({text, cursor}); new `dashboard/tui/capture.mjs` holds the input reducer, footer line and the shell's input-mode key decoder (printable runs become `text` events). The reducer routes every key/text event to the input while it is open (board and reader keys ignored, so q/space are typed). Enter emits one `launch` effect with action `capture` and command from the web board's `modelingCommandFor` (imported from `app/modeling-command.js`, pinned by test); empty/blank emits nothing. Shell: Ctrl-C still exits from the input. Tests in `dashboard/test/tui-capture-prompt.test.mjs` (reducer, render, shell end-to-end). Snapshots board-80x24, board-120x40, dependency-cues-120x24 were intentionally regenerated: footer hint gained `c capture`. Suites: dashboard 1168 pass, lib 886 pass. Left for builder [human-eye]: caret look (plain `|`) and footer width on narrow terminals.
